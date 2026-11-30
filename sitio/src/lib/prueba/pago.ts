/**
 * PRUEBA GRATIS · PAGAR Y QUE LA CUENTA SE REACTIVE SOLA (sacs5, SOP-158532 lote 3).
 *
 * DESDE EL 30-NOV-2026 el camino principal es DENTRO de sacs5: el modal «Contratar» cobra con el Card Payment Brick por el
 * puente servidor-a-servidor /api/pagar/prueba-puente (ver «Pago DENTRO de sacs5» abajo). Esta página /contratar queda
 * como respaldo. Ambos caminos terminan igual: solo el webhook convierte la cuenta.
 *
 * El botón «Contratar» de sacs5 (barra de la prueba y pantalla del día 7) lleva a
 * `/contratar?prueba=<slug>`. Esa página muestra los planes y, al elegir uno, el
 * servidor arma el cobro de Mercado Pago LIGADO a la cuenta:
 *
 *   external_reference = prueba:<slug>:<plan>:<ciclo>
 *
 * Cuando Mercado Pago confirma el pago (webhook `payment` → `approved`), el
 * webhook CONSULTA el pago a la API de Mercado Pago por su id (obtenerPago) y toma
 * cuenta, plan y ciclo SOLO de la external_reference de ese pago (nunca del navegador);
 * luego llama a `procesarPagoPrueba`, que primero exige que el monto cobrado sea el
 * precio de ese plan y ciclo calculado aquí, y después:
 *   1. anota el cobro en crm_cobros_mp (idempotente por mp_payment_id),
 *   2. le pide a sacs5 convertir la prueba (`registro-prueba`, acción `convertir`,
 *      con su secreto PROPIO REGISTRO_PRUEBA_PAGO_SECRET): desbloquea la cuenta y termina el AXO sin topes. sacs5 es
 *      idempotente por la referencia del pago, así que un aviso repetido no hace nada,
 *   3. marca al contacto como cliente en el CRM (como `convertirPrueba` de
 *      lib/crm/prueba.ts, pero SIN el puente a sacs3: la cuenta vive en sacs5).
 *
 * El PRECIO sale siempre de data/plans.ts en el servidor; del navegador solo
 * llegan el slug, el plan y el ciclo.
 *
 * MODO SIMULADO (nunca cobra): `SACS5_REGISTRO_URL=simulado` o `PAGO_PRUEBA_SIMULADO=1`.
 * No se crea preferencia en Mercado Pago: el «link de pago» es una página local que
 * confirma el pago de mentira y corre el MISMO `procesarPagoPrueba` (sin escribir en
 * el CRM cuando sacs5 también es simulado).
 */
import crypto from 'node:crypto';
import { planesPublicos, type Plan } from '../../data/plans';
import { supabase } from '../supabase';
import { notificar } from '../crm/notificaciones';
import { config, llamarSacs5 } from './registro';

export type Ciclo = 'mensual' | 'anual';
export const CICLOS: Ciclo[] = ['mensual', 'anual'];
export const SLUG_CUENTA = /^[a-z0-9][a-z0-9-]{1,62}$/;

const ENV = (k: string): string => {
  const v = (typeof process !== 'undefined' ? process.env?.[k] : undefined) ?? ((import.meta as any).env?.[k]);
  return String(v ?? '').trim();
};

/** ¿Se cobra de mentira? (nunca llama a Mercado Pago). */
export const pagoSimulado = () => config().simulado || ENV('PAGO_PRUEBA_SIMULADO') === '1';

export const ORIGEN = () => ENV('PUBLIC_SITE_ORIGIN') || 'https://www.sacscloud.com';

export function planDe(id: string): Plan | null {
  return planesPublicos.find((p) => p.id === id) || null;
}

/** Monto en pesos del plan y ciclo, desde data/plans.ts (nunca del navegador). */
export function precio(plan: Plan, ciclo: Ciclo): number {
  return ciclo === 'anual' ? plan.annualTotal.mxn : plan.monthly.mxn;
}

export function referenciaPrueba(slug: string, plan: string, ciclo: Ciclo): string {
  return `prueba:${slug}:${plan}:${ciclo}`;
}

/** Lee `prueba:<slug>:<plan>:<ciclo>`. null si no es un cobro de prueba. */
export function leerReferenciaPrueba(ref: string): { slug: string; plan: string; ciclo: Ciclo } | null {
  const m = /^prueba:([a-z0-9][a-z0-9-]{1,62}):([a-z_]{2,30}):(mensual|anual)$/.exec(String(ref || ''));
  if (!m) return null;
  return { slug: m[1], plan: m[2], ciclo: m[3] as Ciclo };
}

export type CuentaPrueba = {
  ok: boolean; motivo?: string; tenant_slug?: string; negocio?: string;
  estado?: 'activa' | 'vencida' | 'convertida'; fin?: string; nombre?: string | null; correo?: string | null;
};

/** La cuenta en prueba según sacs5 (o el simulador). */
export async function cuentaPrueba(slug: string): Promise<CuentaPrueba> {
  if (!SLUG_CUENTA.test(slug)) return { ok: false, motivo: 'no_existe' };
  return llamarSacs5({ accion: 'cuenta', tenant_slug: slug }, { ip: 'servidor', ua: 'sacscloud-contratar' }, 15_000);
}

// ── Firma de la página de pago simulado (para que nadie confirme «pagos» a mano) ──
const SECRETO_SIM = crypto.randomBytes(32).toString('hex');
const firmar = (s: string) => crypto.createHmac('sha256', config().secreto || SECRETO_SIM).update(s).digest('base64url');

export function tokenSimulado(ref: string, monto: number): string {
  const cuerpo = Buffer.from(JSON.stringify({ ref, monto, x: Date.now() + 30 * 60_000 })).toString('base64url');
  return `${cuerpo}.${firmar(cuerpo)}`;
}

export function leerTokenSimulado(tok: unknown): { ref: string; monto: number } | null {
  if (typeof tok !== 'string' || tok.length > 1000) return null;
  const [cuerpo, firma] = tok.split('.');
  if (!cuerpo || !firma) return null;
  const a = Buffer.from(firma), b = Buffer.from(firmar(cuerpo));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const j = JSON.parse(Buffer.from(cuerpo, 'base64url').toString('utf8'));
    if (!j?.ref || !(j.x > Date.now())) return null;
    return { ref: String(j.ref), monto: Number(j.monto) };
  } catch { return null; }
}

/**
 * Arma el cobro. Real: preferencia de Mercado Pago (sandbox si la conexión está en
 * modo prueba). Simulado: link a la página local de pago simulado.
 */
export async function crearPagoPrueba(o: { slug: string; plan: Plan; ciclo: Ciclo }):
  Promise<{ link: string; monto: number; simulado: boolean }> {
  const monto = precio(o.plan, o.ciclo);
  const ref = referenciaPrueba(o.slug, o.plan.id, o.ciclo);
  const concepto = `Sacs · Plan ${o.plan.name} · ${o.ciclo === 'anual' ? 'anual' : 'mensual'}`;
  const vuelta = `/contratar?prueba=${encodeURIComponent(o.slug)}&pago=`;

  if (pagoSimulado()) {
    const t = tokenSimulado(ref, monto);
    return { link: `/contratar?prueba=${encodeURIComponent(o.slug)}&simulado=${encodeURIComponent(t)}`, monto, simulado: true };
  }

  const { conexionActiva, mpFetch } = await import('../pagos/mercadopago');
  const cx = await conexionActiva();
  if (!cx) throw new Error('El pago en línea no está disponible ahorita.');
  const o2 = ORIGEN();
  const pref = await mpFetch('/checkout/preferences', {
    method: 'POST',
    body: JSON.stringify({
      items: [{ title: concepto, description: `Cuenta ${o.slug}`, quantity: 1, currency_id: 'MXN', unit_price: monto }],
      external_reference: ref,
      notification_url: o2 + '/api/revenue/mercadopago-webhook',
      back_urls: { success: o2 + vuelta + 'listo', pending: o2 + vuelta + 'pendiente', failure: o2 + vuelta + 'fallo' },
      auto_return: 'approved',
      statement_descriptor: 'SACSCLOUD',
      expires: true,
      expiration_date_to: new Date(Date.now() + 3 * 86400000).toISOString(),
      metadata: { prueba_slug: o.slug, plan: o.plan.id, ciclo: o.ciclo },
    }),
  }, cx);
  const link = cx.modo === 'prueba' ? (pref.sandbox_init_point || pref.init_point) : pref.init_point;
  if (!link) throw new Error('Mercado Pago no devolvió un link de pago.');
  return { link, monto, simulado: false };
}

// ── Pago DENTRO de sacs5 (orden de Aaron, 30-nov: «que no me saque de ahí») ────────────────────────────────────
// sacs5 abre un modal con los planes y cobra ahí mismo con el Card Payment Brick de Mercado Pago. El navegador solo
// tokeniza la tarjeta (con la public key); el cobro lo crea ESTE servidor por el puente servidor-a-servidor
// `/api/pagar/prueba-puente` (secreto SACS5_PAGO_PUENTE_SECRET, que solo tiene la edge `contratar-plan` de sacs5). La
// cuenta (slug) la pone sacs5 desde la sesión; el monto sale de aquí; y la cuenta la CONVIERTE SOLO EL WEBHOOK, igual
// que con /contratar (external_reference prueba:<slug>:<plan>:<ciclo>, monto revisado contra este mismo precio).

/** Los precios públicos de los planes ya traen el IVA: el desglose se saca del total (lo cobrado no cambia). */
export const TASA_IVA = 0.16;
const r2 = (n: number) => Math.round(n * 100) / 100;

export function desglose(total: number): { subtotal: number; iva: number; total: number } {
  const subtotal = r2(total / (1 + TASA_IVA));
  return { subtotal, iva: r2(total - subtotal), total };
}

export type PlanSacs5 = {
  id: string; nombre: string; descripcion: string; destacado: boolean; etiqueta: string | null;
  mensual: { subtotal: number; iva: number; total: number };
  anual: { subtotal: number; iva: number; total: number };
  /** Lo que sale al mes pagando el año. */
  anualAlMes: number;
};

/** Los planes que se venden hoy, con su desglose. Lo lee el modal de sacs5 por el puente. */
export function planesParaSacs5(): PlanSacs5[] {
  return planesPublicos.map((p) => ({
    id: p.id, nombre: p.name, descripcion: p.description, destacado: !!p.highlighted, etiqueta: p.badge || null,
    mensual: desglose(precio(p, 'mensual')),
    anual: desglose(precio(p, 'anual')),
    anualAlMes: p.annual.mxn,
  }));
}

/**
 * La public key de Mercado Pago del MISMO entorno que la credencial activa (prueba o producción). No es secreta (va al
 * navegador), pero tiene que ser del par del token: un token de prueba con una key de producción no cobra. null = no
 * configurada o en modo simulado (el modal de sacs5 usa entonces el pago simulado).
 */
export async function publicKeyPrueba(): Promise<{ publicKey: string | null; modo: 'prueba' | 'produccion' | null }> {
  if (pagoSimulado()) return { publicKey: null, modo: null };
  const { conexionActiva } = await import('../pagos/mercadopago');
  const cx = await conexionActiva();
  if (!cx) return { publicKey: null, modo: null };
  const key = ENV(cx.modo === 'produccion' ? 'MP_PUBLIC_KEY_PRODUCCION' : 'MP_PUBLIC_KEY_PRUEBA');
  // Mismo candado que el token: la key de un entorno empieza con su prefijo (TEST- / APP_USR-).
  const esDePrueba = key.startsWith('TEST-');
  if (!key || (cx.modo === 'produccion') === esDePrueba) return { publicKey: null, modo: cx.modo };
  return { publicKey: key, modo: cx.modo };
}

export type Tarjeta = {
  token: string; payment_method_id: string; issuer_id?: string | null;
  payer_email: string; doc_tipo?: string | null; doc_numero?: string | null;
};

export type ResultadoCobro =
  | { ok: true; estado: 'aprobado' | 'en_proceso'; pagoId: string; monto: number; simulado: boolean }
  | { ok: false; estado: 'rechazado' | 'error'; mensaje: string; detalle?: string };

/** Lo que Mercado Pago dice de una tarjeta rechazada, dicho sin tecnicismos. */
export function mensajeRechazo(detalle: string): string {
  const d = String(detalle || '');
  if (d.includes('insufficient_amount')) return 'La tarjeta no tiene saldo suficiente. Prueba con otra.';
  if (d.includes('bad_filled_security_code')) return 'Revisa el código de seguridad de la tarjeta.';
  if (d.includes('bad_filled_date')) return 'Revisa la fecha de vencimiento de la tarjeta.';
  if (d.includes('bad_filled')) return 'Revisa los datos de la tarjeta.';
  if (d.includes('call_for_authorize')) return 'Tu banco pide que autorices el pago. Llámale y vuelve a intentarlo.';
  if (d.includes('card_disabled')) return 'La tarjeta está desactivada. Actívala con tu banco o usa otra.';
  if (d.includes('duplicated_payment')) return 'Ya hiciste un pago igual hace un momento. Espera la confirmación.';
  if (d.includes('max_attempts')) return 'Llegaste al límite de intentos con esta tarjeta. Usa otra.';
  if (d.includes('high_risk') || d.includes('blacklist')) return 'El pago no fue aprobado. Usa otra tarjeta o escríbele a Fernanda.';
  return 'El banco no aprobó el pago. Prueba con otra tarjeta.';
}

/** Lo que Mercado Pago dice de un pago, en la forma que entiende el modal (mismo criterio para el cobro y el repetido). */
export function resultadoDePago(pago: any, monto: number): ResultadoCobro {
  const estado = String(pago?.status || '');
  const id = String(pago?.id || '');
  if (estado === 'approved') return { ok: true, estado: 'aprobado', pagoId: id, monto, simulado: false };
  if (estado === 'in_process' || estado === 'pending' || estado === 'authorized') {
    return { ok: true, estado: 'en_proceso', pagoId: id, monto, simulado: false };
  }
  return { ok: false, estado: 'rechazado', mensaje: mensajeRechazo(pago?.status_detail), detalle: String(pago?.status_detail || estado) };
}

// Intentos ya resueltos en esta instancia, por cuenta+plan+ciclo+clave (el reintento más común llega a la misma).
const intentos = new Map<string, ResultadoCobro>();
const llaveIntento = (ref: string, clave: string) => `${ref}#${clave}`;
function recuerdaIntento(ref: string, clave: string, r: ResultadoCobro) {
  if (r.ok || r.estado === 'rechazado') intentos.set(llaveIntento(ref, clave), r);
  if (intentos.size > 2000) intentos.delete(intentos.keys().next().value as string);
}

/**
 * REINTENTO CON LA MISMA CLAVE (veredicto de la Nube, #10411): si el puente tardó o falló DESPUÉS de que Mercado Pago
 * cobró, el modal reintenta con la misma clave. Antes de cobrar otra vez se busca ese intento: primero en esta instancia
 * y luego en Mercado Pago (pagos de esta cuenta, plan y ciclo — external_reference — con `metadata.clave` igual). Si
 * existe, se devuelve su resultado y NO se cobra. Si la búsqueda falla, se cobra con la misma X-Idempotency-Key (Mercado
 * Pago devuelve el mismo pago). null = no hay intento previo con esa clave.
 */
export async function intentoPrevio(o: { slug: string; plan: Plan; ciclo: Ciclo; clave: string }): Promise<ResultadoCobro | null> {
  const ref = referenciaPrueba(o.slug, o.plan.id, o.ciclo);
  const guardado = intentos.get(llaveIntento(ref, o.clave));
  if (guardado) return guardado;
  if (pagoSimulado()) return null;
  try {
    const { conexionActiva, mpFetch } = await import('../pagos/mercadopago');
    const cx = await conexionActiva();
    if (!cx) return null;
    const r = await mpFetch(
      `/v1/payments/search?external_reference=${encodeURIComponent(ref)}&sort=date_created&criteria=desc&limit=50`, {}, cx);
    const pago = (Array.isArray(r?.results) ? r.results : []).find((p: any) => p?.metadata?.clave === o.clave);
    if (!pago) return null;
    const res = resultadoDePago(pago, Number(pago.transaction_amount) || precio(o.plan, o.ciclo));
    recuerdaIntento(ref, o.clave, res);
    return res;
  } catch (e: any) {
    console.error('[prueba-puente] no se pudo buscar el intento previo:', e?.message || e);
    return null;
  }
}

/**
 * Cobra con la tarjeta tokenizada por el Brick. NO convierte la cuenta: eso lo hace el webhook al recibir el aviso del
 * pago aprobado (mismo camino ya revisado). En modo simulado no hay webhook, así que se corre aquí `procesarPagoPrueba`
 * como lo hace /api/pagar/prueba-simulada (la misma regla del monto).
 */
export async function cobrarTarjetaPrueba(o: { slug: string; plan: Plan; ciclo: Ciclo; tarjeta: Tarjeta; clave: string }):
  Promise<ResultadoCobro> {
  const monto = precio(o.plan, o.ciclo);
  const ref = referenciaPrueba(o.slug, o.plan.id, o.ciclo);

  if (pagoSimulado()) {
    // Tarjeta de prueba del modo simulado: el token «simulado-rechazo» enseña la pantalla de rechazo.
    if (o.tarjeta.token === 'simulado-rechazo') {
      return { ok: false, estado: 'rechazado', mensaje: mensajeRechazo('cc_rejected_insufficient_amount'), detalle: 'simulado' };
    }
    const id = 'sim-' + crypto.createHash('sha256').update(ref + ':' + o.clave).digest('hex').slice(0, 16);
    const res = await procesarPagoPrueba({ slug: o.slug, plan: o.plan.id, ciclo: o.ciclo },
      { id, monto, moneda: 'MXN', metodo: 'simulado', fecha: new Date().toISOString(), email: o.tarjeta.payer_email });
    if (!res.ok) return { ok: false, estado: 'error', mensaje: 'No pudimos activar tu cuenta. Escríbele a Fernanda.', detalle: res.error };
    const aprobado: ResultadoCobro = { ok: true, estado: 'aprobado', pagoId: id, monto, simulado: true };
    recuerdaIntento(ref, o.clave, aprobado);
    return aprobado;
  }

  const { conexionActiva, mpFetch } = await import('../pagos/mercadopago');
  const cx = await conexionActiva();
  if (!cx) return { ok: false, estado: 'error', mensaje: 'El pago en línea no está disponible ahorita.' };
  const identificacion = o.tarjeta.doc_tipo && o.tarjeta.doc_numero
    ? { identification: { type: o.tarjeta.doc_tipo, number: o.tarjeta.doc_numero } } : {};
  let pago: any;
  try {
    pago = await mpFetch('/v1/payments', {
      method: 'POST',
      // Mismo intento (doble clic, reintento de red) = el mismo cobro en Mercado Pago, nunca dos.
      headers: { 'X-Idempotency-Key': `sacs5-prueba-${o.clave}` },
      body: JSON.stringify({
        transaction_amount: monto,
        token: o.tarjeta.token,
        description: `Sacs · Plan ${o.plan.name} · ${o.ciclo}`,
        installments: 1,
        payment_method_id: o.tarjeta.payment_method_id,
        ...(o.tarjeta.issuer_id ? { issuer_id: o.tarjeta.issuer_id } : {}),
        payer: { email: o.tarjeta.payer_email, ...identificacion },
        external_reference: ref,
        notification_url: ORIGEN() + '/api/revenue/mercadopago-webhook',
        statement_descriptor: 'SACSCLOUD',
        // `clave`: con ella `intentoPrevio` encuentra este cobro si el modal reintenta tras una falla del puente.
        metadata: { prueba_slug: o.slug, plan: o.plan.id, ciclo: o.ciclo, origen: 'sacs5-modal', clave: o.clave },
      }),
    }, cx);
  } catch (e: any) {
    console.error('[prueba-puente] Mercado Pago no creó el pago:', e?.message || e);
    return { ok: false, estado: 'error', mensaje: 'No pudimos procesar el pago. Revisa los datos o intenta con otra tarjeta.' };
  }
  const res = resultadoDePago(pago, monto);
  recuerdaIntento(ref, o.clave, res);
  return res;
}

export type PagoAprobado = {
  id: string; monto: number; moneda?: string | null; metodo?: string | null; fecha?: string | null; email?: string | null;
};

/**
 * Pagó (aprobado): cobro anotado, cuenta convertida en sacs5 y contacto como
 * cliente en el CRM. Seguro de repetir. `ok:false` = sacs5 no la pudo convertir
 * (el webhook contesta 500 para que Mercado Pago lo reintente).
 */
export async function procesarPagoPrueba(r: { slug: string; plan: string; ciclo: Ciclo }, pago: PagoAprobado):
  Promise<{ ok: boolean; resultado?: string; repetida?: boolean; error?: string; definitivo?: boolean }> {
  const cfg = config();
  const escribir = cfg.escribirCrm;
  const ref = referenciaPrueba(r.slug, r.plan, r.ciclo);

  // El monto cobrado tiene que ser el precio de ESE plan y ciclo calculado aquí (data/plans.ts), en pesos. Si no cuadra
  // no se convierte nada (alguien armó un cobro a mano o con otro precio): aviso urgente y fin, sin reintento.
  const plan = planDe(r.plan);
  const esperado = plan ? precio(plan, r.ciclo) : null;
  const moneda = String(pago.moneda || 'MXN').toUpperCase();
  if (esperado == null || moneda !== 'MXN' || Math.abs(Number(pago.monto) - esperado) > 1) {
    const error = `el pago no cuadra: ${moneda} ${pago.monto} para ${r.plan} ${r.ciclo} (esperado ${esperado ?? 'plan inexistente'})`;
    if (escribir) {
      await notificar({
        clave: `prueba_pago_no_cuadra:${pago.id}`, tipo: 'prueba_pago_no_cuadra', nivel: 'urgente',
        titulo: `⚠️ Pago de prueba que no cuadra: cuenta ${r.slug}`,
        detalle: `${error}. No se reactivó la cuenta: revisa el cobro ${pago.id} en Mercado Pago.`,
        monto: Number(pago.monto) || 0, destino: 'cobros', metadata: { mp_payment_id: pago.id, cuenta: r.slug, plan: r.plan, ciclo: r.ciclo },
      });
    }
    return { ok: false, error, definitivo: true };
  }

  let contacto: any = null;
  if (escribir) {
    const { data } = await supabase.from('contacts')
      .select('id, nombre, company_id, prueba_estado, lifecycle_stage')
      .eq('prueba_cuenta', r.slug).is('archived_at', null).order('created_at', { ascending: false }).limit(1).maybeSingle();
    contacto = data || null;
    let companyId = contacto?.company_id || null;
    if (!companyId) {
      const { data: co } = await supabase.from('companies').select('id').eq('sacs_account', r.slug).limit(1).maybeSingle();
      companyId = co?.id || null;
    }
    const { anotarCobro } = await import('../pagos/cobros-mp');
    await anotarCobro({
      mp_payment_id: pago.id, company_id: companyId, payer_email: pago.email || null,
      monto: pago.monto, moneda: pago.moneda || 'MXN', estado: 'approved', metodo: pago.metodo || null,
      fecha: pago.fecha || null, external_reference: ref,
    } as any);
    if (contacto && !contacto.company_id && companyId) contacto.company_id = companyId;
  }

  const s5 = await llamarSacs5({
    accion: 'convertir', tenant_slug: r.slug, referencia: pago.id, plan: r.plan, ciclo: r.ciclo,
    monto: pago.monto, moneda: pago.moneda || 'MXN', pasarela: 'mercadopago',
  }, { ip: 'servidor', ua: 'sacscloud-webhook-mp' }, 20_000);

  if (!s5?.ok) {
    const error = String(s5?.mensaje || s5?.motivo || 'sin respuesta');
    // Respuestas de negocio (no se arreglan reintentando): la referencia es de otra cuenta, o la cuenta no existe.
    // correo_sin_confirmar: entró solo con WhatsApp y no confirmó su correo (sacs5 no convierte; el equipo lo revisa).
    const definitivo = s5?.motivo === 'referencia_de_otra_cuenta' || s5?.motivo === 'no_existe' || s5?.motivo === 'datos'
      || s5?.motivo === 'correo_sin_confirmar';
    if (escribir) {
      await notificar({
        clave: `prueba_pago_sin_reactivar:${pago.id}`, tipo: 'prueba_pago_sin_reactivar', nivel: 'urgente',
        titulo: `💳 Pagó su prueba y la cuenta ${r.slug} no se reactivó sola`,
        detalle: `sacs5 respondió: ${error}. Mercado Pago lo reintenta; si sigue, reactívala a mano.`,
        monto: pago.monto, company_id: contacto?.company_id || null, destino: 'cobros',
        metadata: { mp_payment_id: pago.id, cuenta: r.slug, plan: r.plan, ciclo: r.ciclo },
      });
    }
    return { ok: false, error, definitivo };
  }

  if (escribir && contacto) {
    if (contacto.prueba_estado !== 'convertida' || contacto.lifecycle_stage !== 'cliente') {
      const { error } = await supabase.from('contacts').update({
        prueba_estado: 'convertida', prueba_bloqueada_at: null, lifecycle_stage: 'cliente',
      }).eq('id', contacto.id);
      if (error) console.error('[prueba-pago] no se pudo marcar como cliente:', error.message);
      const { error: e2 } = await supabase.from('activities').insert({
        contact_id: contacto.id, company_id: contacto.company_id || null, tipo: 'prueba_convertida', automatico: true,
        titulo: `Pagó su plan ${r.plan} (${r.ciclo}) y la prueba se volvió cliente`,
        descripcion: s5.desbloqueada ? 'La cuenta de sacs5 se abrió sola al confirmarse el pago.' : 'La cuenta de sacs5 quedó contratada.',
        metadata: { cuenta: r.slug, plan: r.plan, ciclo: r.ciclo, monto: pago.monto, mp_payment_id: pago.id, sacs5: s5.resultado, quien: 'pago_en_linea' },
      });
      if (e2) console.error('[prueba-pago] no se pudo dejar la actividad:', e2.message);
    }
    if (contacto.company_id) {
      const { error } = await supabase.from('companies').update({ tipo_cuenta: 'cliente' }).eq('id', contacto.company_id).eq('tipo_cuenta', 'prospecto');
      if (error) console.error('[prueba-pago] no se pudo marcar la empresa:', error.message);
    }
  }
  if (escribir) {
    await notificar({
      clave: `prueba_pagada:${pago.id}`, tipo: 'prueba_convertida', nivel: 'info',
      titulo: `💚 Pagó su prueba en línea: ${contacto?.nombre || r.slug} · Plan ${r.plan} ${r.ciclo} · $${pago.monto.toLocaleString('es-MX')}`,
      detalle: `La cuenta ${r.slug} se reactivó sola en sacs5. Falta dar de alta su suscripción en el CRM para que cuente en el ARR.`,
      monto: pago.monto, company_id: contacto?.company_id || null, destino: 'cobros',
      metadata: { mp_payment_id: pago.id, cuenta: r.slug, plan: r.plan, ciclo: r.ciclo, contact_id: contacto?.id || null },
    });
  }
  return { ok: true, resultado: s5.resultado, repetida: !!s5.repetida };
}
