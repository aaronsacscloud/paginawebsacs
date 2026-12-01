/**
 * PRUEBA GRATIS AUTOMÁTICA (7 días) — el lado del SITIO.
 *
 * El navegador NUNCA habla con sacs5. Habla con `/api/prueba/registro` (este
 * sitio), y esa API reenvía a la edge function `registro-prueba` de sacs5 con
 * el secreto compartido. Así el secreto, el código de verificación y la IP real
 * del visitante se quedan del lado del servidor.
 *
 * Contrato con sacs5 (lo construye otra sesión en sacs5):
 *   POST ${SACS5_REGISTRO_URL}
 *   headers: x-registro-secret, x-visitante-ip (OBLIGATORIA), x-visitante-ua
 *   Contrato completo: sacs5 docs/prueba-gratis/contrato-registro.md (rama nube/prueba-gratis-lote1).
 *   {accion:'codigo', …, canal_codigo:'pagina', axo_whatsapp:true|false}  (axo_whatsapp: casilla «Quiero que AXO me guíe por
 *     WhatsApp»; solo con true sacs5 liga ese WhatsApp a la cuenta en el número de AXO — guía de 7 días, SOP-158532)
 *     → {ok:true, verificacion_id, vence_en, correo_enviado, codigo}  (codigo = el de WhatsApp;
 *       el del CORREO lo manda sacs5 y nunca sale) | {ok:false, motivo:'datos'|'limite'|'ya_tuvo_prueba'|'revision'}
 *     Reenviar = volver a llamar 'codigo' con el mismo WhatsApp y correo (máx. 5).
 *   {accion:'crear', verificacion_id, codigo, password}
 *     → {ok:true, estado:'creada'|'creando'|'revision', tenant_slug, login_url, prueba_fin, acceso, canal}; además codigo | vencido |
 *       ya_tiene_cuenta | datos. Los DOS códigos crean la cuenta (sacs5 20270501579500, Aaron 30-nov): con el de WhatsApp
 *       llega canal:'whatsapp' + correo_por_confirmar:true (sacs5 le manda «Confirma tu correo»; hasta confirmarlo no contrata).
 *   {accion:'confirmar_correo', verificacion_id, token} → {ok, estado, ya_confirmado, nombre, correo, acceso}
 *     (enlace «Confirmar mi correo»: /prueba-gratis/confirmar?r=<verificacion_id>&t=<token>)
 *   {accion:'estado', verificacion_id} → {ok, estado, pasos:{sucursal, productos, axo}}
 *   Enlace del correo (sacs5 «Enlace del correo»): /prueba-gratis/continuar?r=<verificacion_id>&c=<código del correo>.
 *     La página llama `crear` con ese par (sin ficha: el par ya prueba el correo). `crear` trae además `nombre` y `correo`.
 *   {accion:'cuenta', tenant_slug} → {ok, negocio, estado:'activa'|'vencida'|'convertida', fin, nombre, correo}   (lote 3)
 *   {accion:'convertir', tenant_slug, referencia, plan, ciclo, monto, moneda, pasarela}
 *     → {ok, resultado:'convertida'|'ya_convertida'|'sin_prueba', desbloqueada, axo_plan, repetida?}  (lote 3, ver lib/prueba/pago.ts)
 *
 * Interruptores (variables de entorno):
 *   PRUEBA_GRATIS_AUTO=1         → /prueba-gratis muestra el formulario (si no, sigue yendo a WhatsApp).
 *   SACS5_REGISTRO_URL=simulado  → no llama a sacs5: responde como él (correo 123456, WhatsApp 654321: los dos crean en 3 s)
 *                                  y NO escribe nada en el CRM ni manda WhatsApp/correo.
 *   PRUEBA_CRM_ESCRIBIR=0        → contra sacs5 real, pero sin tocar el CRM (para ensayos).
 */
import crypto from 'node:crypto';

const ENV = (k: string): string => {
  const v = (typeof process !== 'undefined' ? process.env?.[k] : undefined) ?? ((import.meta as any).env?.[k]);
  return String(v ?? '').trim();
};

export const DIAS_PRUEBA_AUTO = 7;
export const PLANTILLA_CODIGO = 'codigo_prueba_sacs';
export const FIRMA_VENTAS = 'Fernanda, del área de ventas de Sacscloud';

export function config() {
  const url = ENV('SACS5_REGISTRO_URL');
  const simulado = url.toLowerCase() === 'simulado';
  return {
    auto: ENV('PRUEBA_GRATIS_AUTO') === '1',
    url,
    simulado,
    secreto: ENV('REGISTRO_PRUEBA_SECRET'),
    /** Simulado nunca escribe; contra sacs5 real se puede apagar con PRUEBA_CRM_ESCRIBIR=0. */
    escribirCrm: !simulado && ENV('PRUEBA_CRM_ESCRIBIR') !== '0',
  };
}

/** ¿Está prendido el formulario automático? Lo lee la página. */
export const pruebaAutoActiva = () => config().auto;

// ── IP real del visitante (Vercel) ────────────────────────────────────────
export function ipDe(request: Request, clientAddress?: string | null): string {
  const xff = request.headers.get('x-forwarded-for') || '';
  const primera = xff.split(',')[0]?.trim();
  return (primera || request.headers.get('x-real-ip') || clientAddress || '').slice(0, 64);
}

// ── Límite propio por IP (en memoria de la instancia) ─────────────────────
// Es la primera barrera y la más barata; la de verdad la pone sacs5 y, para
// 'codigo', además se cuenta en la BD del CRM (ver `limiteEnCrm`). En
// serverless cada instancia tiene su mapa: alcanza para frenar una ráfaga
// desde un solo navegador, que es el caso que se quiere cortar aquí.
const VENTANAS: Record<string, { max: number; ms: number }> = {
  codigo: { max: 5, ms: 15 * 60_000 },
  whatsapp: { max: 4, ms: 15 * 60_000 },   // «Mejor mándamelo por WhatsApp» (cada uno manda una plantilla real)
  crear: { max: 10, ms: 15 * 60_000 },
  estado: { max: 120, ms: 5 * 60_000 },
  pagar: { max: 10, ms: 10 * 60_000 },   // lote 3: /api/pagar/prueba (cada uno crea una preferencia real de MP)
  'puente-pagar': { max: 8, ms: 10 * 60_000 },   // pago dentro de sacs5: intentos con tarjeta POR CUENTA
};
const golpes = new Map<string, number[]>();

export function limiteLocal(ip: string, accion: string): boolean {
  const v = VENTANAS[accion] || VENTANAS.codigo;
  const clave = `${accion}:${ip || 'sin-ip'}`;
  const ahora = Date.now();
  const lista = (golpes.get(clave) || []).filter(t => ahora - t < v.ms);
  if (lista.length >= v.max) { golpes.set(clave, lista); return true; }
  lista.push(ahora);
  golpes.set(clave, lista);
  if (golpes.size > 5000) for (const [k, l] of golpes) if (!l.some(t => ahora - t < 3_600_000)) golpes.delete(k);
  return false;
}

// ── Enlace del correo: ¿la `r` tiene forma de solicitud? ───────────────────
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function verificacionValida(r: unknown): r is string {
  if (typeof r !== 'string') return false;
  return UUID.test(r) || (config().simulado && /^sim_[0-9a-f]{12}$/.test(r));
}

// ── Ficha firmada: lo que el navegador guarda entre el paso 1 y el 2 ──────
// Lleva el contacto del CRM y los datos que se capturaron, firmado con el
// secreto del registro. Sin ella `crear` no sabe a qué contacto colgar la
// prueba, y con ella firmada nadie puede colgar la prueba de otro contacto.
const SECRETO_SIM = crypto.randomBytes(32).toString('hex');
const secretoFicha = () => config().secreto || SECRETO_SIM;
const b64 = (b: Buffer) => b.toString('base64url');

export type Ficha = {
  v: string;            // verificacion_id de sacs5
  c: string | null;     // contact_id del CRM
  n: string; g: string; gi: string; t: string; e: string;  // nombre, negocio, giro, whatsapp, correo
  x: number;            // vence (ms)
  w?: string;           // código de WhatsApp CIFRADO (cifrarCodigo): el navegador lo guarda pero no lo puede leer
};

// ── Código de WhatsApp guardado en la ficha, cifrado ──────────────────────
// La ficha la guarda el navegador y solo va FIRMADA: si el código de WhatsApp viajara en claro, cualquiera lo leería sin
// tener el WhatsApp. Se cifra (AES-256-GCM, llave derivada del secreto del registro) para que «Mejor mándamelo por WhatsApp»
// lo mande cuando la persona lo pida, sin volver a pedirle otro código a sacs5 (eso invalidaría el del correo).
const llaveCodigo = () => crypto.createHash('sha256').update('codigo-wa:' + secretoFicha()).digest();
export function cifrarCodigo(codigo: string): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', llaveCodigo(), iv);
  const cuerpo = Buffer.concat([c.update(codigo, 'utf8'), c.final()]);
  return b64(Buffer.concat([iv, c.getAuthTag(), cuerpo]));
}
export function descifrarCodigo(tok: unknown): string | null {
  if (typeof tok !== 'string' || tok.length > 200) return null;
  try {
    const b = Buffer.from(tok, 'base64url');
    const d = crypto.createDecipheriv('aes-256-gcm', llaveCodigo(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    const s = Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
    return /^[0-9]{6}$/.test(s) ? s : null;
  } catch { return null; }
}

export function firmarFicha(f: Ficha): string {
  const cuerpo = b64(Buffer.from(JSON.stringify(f)));
  const firma = b64(crypto.createHmac('sha256', secretoFicha()).update(cuerpo).digest());
  return `${cuerpo}.${firma}`;
}

export function leerFicha(tok: unknown): Ficha | null {
  if (typeof tok !== 'string' || tok.length > 4000) return null;
  const [cuerpo, firma] = tok.split('.');
  if (!cuerpo || !firma) return null;
  const esperada = b64(crypto.createHmac('sha256', secretoFicha()).update(cuerpo).digest());
  try { if (!crypto.timingSafeEqual(Buffer.from(firma), Buffer.from(esperada))) return null; } catch { return null; }
  try {
    const f = JSON.parse(Buffer.from(cuerpo, 'base64url').toString('utf8')) as Ficha;
    if (!f?.v || (f.x && f.x < Date.now())) return null;
    return f;
  } catch { return null; }
}

/** Contraseña inicial: la genera el servidor. El cliente entra por el enlace
 *  mágico y la cambia cuando quiera; nunca tiene que inventarse una. */
export function generarPassword(): string {
  const alfabeto = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = crypto.randomBytes(14);
  let s = '';
  for (const b of bytes) s += alfabeto[b % alfabeto.length];
  return `${s.slice(0, 4)}-${s.slice(4, 9)}-${s.slice(9, 14)}`;
}

// ── Llamada a sacs5 (o al simulador) ──────────────────────────────────────
/** `ciudad/region/pais`: lo que Vercel deduce de la IP (x-vercel-ip-city…, codificado para URL). Va a sacs5 tal cual para el
 *  aviso de Discord («Ciudad aprox.»); sacs5 lo decodifica. */
export type Ctx = { ip: string; ua: string; ciudad?: string | null; region?: string | null; pais?: string | null };

export function ubicacionDe(request: Request): Pick<Ctx, 'ciudad' | 'region' | 'pais'> {
  const h = (k: string) => (request.headers.get(k) || '').slice(0, 120) || null;
  return { ciudad: h('x-vercel-ip-city'), region: h('x-vercel-ip-country-region'), pais: h('x-vercel-ip-country') };
}

export async function llamarSacs5(body: Record<string, any>, ctx: Ctx, timeoutMs = 55_000): Promise<any> {
  const cfg = config();
  if (cfg.simulado) return simular(body, ctx);
  // `convertir` (pagó) va con el secreto PROPIO de pagos (REGISTRO_PRUEBA_PAGO_SECRET, cabecera x-pago-secret); el de
  // registro no convierte cuentas en sacs5. Solo lo usa el webhook de pagos (lib/prueba/pago.ts).
  const esPago = body?.accion === 'convertir';
  const secreto = esPago ? ENV('REGISTRO_PRUEBA_PAGO_SECRET') : cfg.secreto;
  if (!cfg.url || !secreto) {
    console.error(`[prueba] falta SACS5_REGISTRO_URL o ${esPago ? 'REGISTRO_PRUEBA_PAGO_SECRET' : 'REGISTRO_PRUEBA_SECRET'}`);
    return { ok: false, motivo: 'servicio', mensaje: 'El registro automático no está disponible ahorita.' };
  }
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(cfg.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(esPago ? { 'x-pago-secret': secreto } : { 'x-registro-secret': secreto }),
        'x-visitante-ip': ctx.ip,
        'x-visitante-ua': ctx.ua.slice(0, 400),
        'user-agent': ctx.ua.slice(0, 400),
        ...(ctx.ciudad ? { 'x-visitante-ciudad': ctx.ciudad } : {}),
        ...(ctx.region ? { 'x-visitante-region': ctx.region } : {}),
        ...(ctx.pais ? { 'x-visitante-pais': ctx.pais } : {}),
      },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    const j: any = await r.json().catch(() => null);
    if (!j || typeof j !== 'object') {
      console.error('[prueba] sacs5 respondió sin JSON', r.status);
      return { ok: false, motivo: 'servicio', mensaje: 'No pudimos completar el registro. Intenta de nuevo en un momento.' };
    }
    return j;
  } catch (e: any) {
    console.error('[prueba] sacs5 no respondió:', e?.message || e);
    return { ok: false, motivo: 'servicio', mensaje: 'No pudimos completar el registro. Intenta de nuevo en un momento.' };
  } finally { clearTimeout(t); }
}

// ── Simulador (SACS5_REGISTRO_URL=simulado) ───────────────────────────────
// Responde con la forma del contrato de sacs5 (docs/prueba-gratis/contrato-registro.md,
// rama nube/prueba-gratis-lote1) para probar la página en local sin sacs5.
//   · Dos códigos: el del CORREO (123456, lo «manda» sacs5) y el de WhatsApp (654321, vuelve en
//     `codigo`). Los dos crean la cuenta; con el de WhatsApp el correo queda por confirmar
//     (canal 'whatsapp', correo_por_confirmar) y `confirmar_correo` con el token 'ab'×32 lo confirma.
//   · Reenvío: mismo WhatsApp y correo → misma verificacion_id, códigos nuevos
//     (en el simulador siguen siendo los mismos), máx. 5 reenvíos (el 6.º → limite).
//   · 5 intentos por código: los equivocados descuentan; al agotarse → vencido.
//   · Reintento de `crear` ya creada: solo 15 min, da un enlace nuevo.
// Disparadores por el CORREO del formulario:
//   «limite» → limite · «yatuvo» → ya_tuvo_prueba · «enrevision» → revision en `codigo`
//   «revision» → `crear` responde estado 'revision' · «cuenta» → `crear` responde ya_tiene_cuenta
//   «lento» → `crear` responde estado 'creando' y `estado` termina a los 3 s
//   «vencido» → `crear` responde vencido (para probar el enlace del correo vencido)
// Por el SLUG en `cuenta`: «porconfirmar…» → correo_sin_confirmar (entró solo con WhatsApp).
const SIM_CORREO = '123456';
const SIM_WHATSAPP = '654321';
type SimVer = { correo: string; whatsapp: string; negocio: string; nombre?: string; giro?: string; reenvios: number; intentos: number; creada?: number; inicio?: number; canal?: 'correo' | 'whatsapp'; confirmado?: boolean };
export const SIM_TOKEN_CONFIRMAR = 'ab'.repeat(32);
const simVerificaciones = new Map<string, SimVer>();

function slugDe(s: string) {
  return (s || 'mi-tienda').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '').slice(0, 30) || 'mitienda';
}

const espera = (ms: number) => new Promise(r => setTimeout(r, ms));

async function simular(b: Record<string, any>, ctx: Ctx): Promise<any> {
  await espera(400);
  if (!ctx.ip) return { ok: false, motivo: 'datos', mensaje: 'No pudimos validar tu conexión.' };
  if (b.accion === 'codigo') {
    const correo = String(b.correo || '').toLowerCase();
    const whatsapp = String(b.whatsapp || '').replace(/\D/g, '');
    if (correo.includes('limite')) return { ok: false, motivo: 'limite', mensaje: 'Por ahora no podemos recibir más registros desde tu conexión.' };
    if (correo.includes('yatuvo')) return { ok: false, motivo: 'ya_tuvo_prueba', mensaje: 'No pudimos activar tu prueba automáticamente.' };
    if (correo.includes('enrevision')) return { ok: false, motivo: 'revision', mensaje: 'Ya tenemos tu solicitud; te escribimos pronto.' };
    // Reenvío: la solicitud que espera código con el mismo WhatsApp y correo.
    for (const [id, v] of simVerificaciones) {
      if (!v.creada && v.correo === correo && v.whatsapp === whatsapp) {
        if (v.reenvios >= 5) return { ok: false, motivo: 'limite', mensaje: 'Ya te mandamos varios códigos. Escríbenos y te ayudamos.' };
        v.reenvios += 1; v.intentos = 5;
        return { ok: true, verificacion_id: id, vence_en: new Date(Date.now() + 10 * 60_000).toISOString(), correo_enviado: true, codigo: SIM_WHATSAPP };
      }
    }
    const id = 'sim_' + crypto.randomBytes(6).toString('hex');
    simVerificaciones.set(id, { correo, whatsapp, negocio: String(b.negocio || ''), nombre: String(b.nombre || ''), giro: String(b.giro || ''), reenvios: 0, intentos: 5 });
    return { ok: true, verificacion_id: id, vence_en: new Date(Date.now() + 10 * 60_000).toISOString(), correo_enviado: true, codigo: SIM_WHATSAPP };
  }
  if (b.accion === 'crear') {
    const v = simVerificaciones.get(String(b.verificacion_id));
    if (!v) return { ok: false, motivo: 'vencido', mensaje: 'Tu código ya venció. Pide uno nuevo.' };
    if (v.intentos <= 0) return { ok: false, motivo: 'vencido', intentos_agotados: true, mensaje: 'Se acabaron los intentos. Pide un código nuevo.' };
    const cod = String(b.codigo || '');
    if (v.correo.includes('vencido') && !v.creada) return { ok: false, motivo: 'vencido', mensaje: 'El código ya venció. Pide uno nuevo.' };
    if (cod !== SIM_CORREO && cod !== SIM_WHATSAPP) {
      v.intentos -= 1;
      if (v.intentos <= 0) return { ok: false, motivo: 'vencido', intentos_agotados: true, mensaje: 'Se acabaron los intentos. Pide un código nuevo.' };
      return { ok: false, motivo: 'codigo', intentos_restantes: v.intentos, mensaje: 'El código no es correcto.' };
    }
    const slug = slugDe(v.negocio);
    const fin = new Date(Date.now() + 7 * 86_400_000).toISOString();
    const acceso = { magic_link: `https://sacs5.sacscloud.com/#simulado=${slug}` };
    const quien = { nombre: v.nombre || null, correo: v.correo };
    if (v.creada) {
      if (Date.now() - v.creada > 15 * 60_000) return { ok: false, motivo: 'vencido', mensaje: 'Tu cuenta ya está creada. Entra con tu correo.' };
      if (cod === SIM_CORREO) v.confirmado = true;   // el código del correo confirma el correo
      const porConfirmar = v.canal === 'whatsapp' && !v.confirmado;
      return { ok: true, estado: 'creada', canal: v.canal, correo_por_confirmar: porConfirmar, tenant_slug: slug, login_url: 'https://sacs5.sacscloud.com', prueba_fin: fin, productos_demo: 12, acceso, ...quien };
    }
    v.canal = cod === SIM_WHATSAPP ? 'whatsapp' : 'correo';
    const wa = v.canal === 'whatsapp' ? { canal: 'whatsapp', correo_por_confirmar: true, correo_confirmacion_enviado: true } : { canal: 'correo' };
    // por WhatsApp nunca se dice «ya tiene cuenta»: va a revisión como cualquier otra
    if (v.correo.includes('cuenta')) return v.canal === 'whatsapp'
      ? { ok: true, estado: 'revision', mensaje: 'Recibimos tu solicitud.', ...quien }
      : { ok: false, motivo: 'ya_tiene_cuenta', mensaje: 'Ese correo ya tiene una cuenta de Sacs.' };
    if (v.correo.includes('revision')) return { ok: true, estado: 'revision', mensaje: 'Revisamos tu registro y te escribimos pronto.', ...quien, ...wa };
    v.inicio = Date.now();
    if (v.correo.includes('lento')) {
      v.creada = Date.now();
      return { ok: true, estado: 'creando', tenant_slug: slug, login_url: 'https://sacs5.sacscloud.com', prueba_fin: fin, acceso, ...quien, ...wa };
    }
    await espera(3000);
    v.creada = Date.now();
    return { ok: true, estado: 'creada', tenant_slug: slug, login_url: 'https://sacs5.sacscloud.com', prueba_fin: fin, productos_demo: 12, acceso, ...quien, ...wa };
  }
  if (b.accion === 'confirmar_correo') {
    const id = String(b.verificacion_id || '');
    const v = simVerificaciones.get(id);
    // Sin la solicitud en memoria (p. ej. el enlace se abre directo para probar la página): con el token de prueba confirma.
    if (String(b.token || '') !== SIM_TOKEN_CONFIRMAR) return { ok: false, motivo: 'enlace_invalido', mensaje: 'Este enlace no es válido.' };
    if (v?.correo.includes('liberado')) return { ok: false, motivo: 'liberado', mensaje: 'Este correo ya se usó para otra cuenta.' };
    const ya = !!v?.confirmado;
    if (v) v.confirmado = true;
    return { ok: true, estado: 'creada', ya_confirmado: ya, nombre: v?.nombre || 'Lucía Ramos', correo: v?.correo || 'lucia@ejemplo.mx',
      tenant_slug: slugDe(v?.negocio || 'Zapatería Paso Firme'), login_url: 'https://sacs5.sacscloud.com',
      acceso: ya ? {} : { magic_link: 'https://sacs5.sacscloud.com/#simulado=confirmado' } };
  }
  if (b.accion === 'estado') {
    const v = simVerificaciones.get(String(b.verificacion_id));
    if (!v) return { ok: false, motivo: 'no_existe' };
    const ms = v.inicio ? Date.now() - v.inicio : 0;
    const lento = v.correo.includes('lento');
    const total = 3000;
    return {
      ok: true, estado: v.inicio && ms >= total ? 'creada' : 'creando',
      pasos: { sucursal: ms > 800, productos: ms > (lento ? 2600 : 1800), axo: ms > 1200 },
      tenant_slug: slugDe(v.negocio),
    };
  }
  // Lote 3 (pagar): `cuenta` y `convertir`. Cualquier slug existe y está vencida, salvo «noexiste…» (no_existe)
  // y «normal…» (sin_prueba). `convertir` es idempotente por referencia, como sacs5.
  if (b.accion === 'cuenta') {
    const slug = String(b.tenant_slug || '').toLowerCase();
    if (!/^[a-z0-9][a-z0-9-]{1,62}$/.test(slug) || slug.startsWith('noexiste')) return { ok: false, motivo: 'no_existe' };
    if (slug.startsWith('normal')) return { ok: false, motivo: 'sin_prueba' };
    if (slug.startsWith('porconfirmar')) return { ok: false, motivo: 'correo_sin_confirmar', mensaje: 'Confirma tu correo con el botón que te mandamos para poder contratar.' };
    const negocio = slug.charAt(0).toUpperCase() + slug.slice(1);
    return { ok: true, tenant_slug: slug, negocio, estado: simConvertidas.has(slug) ? 'convertida' : 'vencida',
      fin: new Date(Date.now() - 3_600_000).toISOString(), nombre: 'Cliente', correo: `du•••@${slug}.mx` };
  }
  if (b.accion === 'convertir') {
    const slug = String(b.tenant_slug || '').toLowerCase();
    const ref = String(b.referencia || '');
    if (!slug || ref.length < 3) return { ok: false, motivo: 'datos', mensaje: 'Faltan la cuenta o la referencia del pago.' };
    const previa = simPagos.get(ref);
    if (previa && previa.tenant_slug !== slug) return { ok: false, motivo: 'referencia_de_otra_cuenta', mensaje: 'Esa referencia ya se usó para otra cuenta.' };
    if (previa) return { ...previa, repetida: true };
    if (slug.startsWith('normal')) return { ok: true, resultado: 'sin_prueba', tenant_slug: slug };   // no se guarda
    const resultado = simConvertidas.has(slug) ? 'ya_convertida' : 'convertida';
    if (resultado === 'convertida') simConvertidas.set(slug, new Date().toISOString());
    const r = { ok: true, resultado, tenant_slug: slug, convertida_en: simConvertidas.get(slug), desbloqueada: resultado === 'convertida', axo_plan: 'gratis' };
    simPagos.set(ref, r);
    return r;
  }
  return { ok: false, motivo: 'datos', mensaje: 'Acción desconocida.' };
}
const simConvertidas = new Map<string, string>();

/** Simulador: los datos de una solicitud, para rellenar el formulario cuando el enlace del correo ya venció. */
export function datosSimulados(id: string): { nombre: string; negocio: string; giro: string; whatsapp: string; correo: string } | null {
  const v = simVerificaciones.get(id);
  return v ? { nombre: v.nombre || '', negocio: v.negocio, giro: v.giro || '', whatsapp: v.whatsapp ? '+' + v.whatsapp : '', correo: v.correo } : null;
}
const simPagos = new Map<string, any>();

/** El avance de `estado`, en una forma que la página entiende venga como venga. */
export function normalizarEstado(j: any) {
  const p = j?.pasos || j?.avance || {};
  const estado = String(j?.estado || '');
  const listo = estado === 'creada' || j?.listo === true;
  return {
    ok: !!j?.ok,
    motivo: j?.ok ? null : String(j?.motivo || 'servicio'),
    estado: estado || null,
    listo,
    revision: estado === 'revision',
    pasos: {
      sucursal: listo || !!(p.sucursal ?? p.sucursal_caja ?? p.caja),
      productos: listo || !!(p.productos ?? p.productos_ejemplo),
      axo: listo || !!(p.axo),
    },
  };
}

// ── Utilidades de datos ───────────────────────────────────────────────────
/** SOP-158532 · Guía de 7 días con AXO: el consentimiento de la casilla. Solo `true` (o 'true'/'1'/'on' de un formulario) es «sí»;
 *  ausente o cualquier otra cosa es «no» (sacs5 no liga el WhatsApp sin consentimiento explícito). */
export function consentimientoAxo(v: unknown): boolean {
  if (v === true) return true;
  if (typeof v === 'string') return ['true', '1', 'on'].includes(v.trim().toLowerCase());
  return false;
}

export const limpio = (v: unknown, max = 120) => String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
export const correoValido = (c: string) => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(c) && c.length <= 120;
