/**
 * PRUEBA GRATIS · PAGAR Y QUE LA CUENTA SE REACTIVE SOLA (sacs5, SOP-158532 lote 3).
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
    const definitivo = s5?.motivo === 'referencia_de_otra_cuenta' || s5?.motivo === 'no_existe' || s5?.motivo === 'datos';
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
