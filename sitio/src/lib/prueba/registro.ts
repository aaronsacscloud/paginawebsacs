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
 *   headers: x-registro-secret, x-visitante-ip, user-agent
 *   {accion:'codigo', nombre, negocio, giro, whatsapp, correo, huella, origen, tiempo_llenado_ms, canal_codigo:'pagina'}
 *     → {ok:true, verificacion_id, vence_en, codigo?} | {ok:false, motivo, mensaje}
 *   {accion:'crear', verificacion_id, codigo, password}
 *     → {ok:true, estado:'creada'|'revision', tenant_slug, login_url, acceso?:{magic_link}}
 *   {accion:'estado', verificacion_id} → avance de creación
 *
 * Interruptores (variables de entorno):
 *   PRUEBA_GRATIS_AUTO=1         → /prueba-gratis muestra el formulario (si no, sigue yendo a WhatsApp).
 *   SACS5_REGISTRO_URL=simulado  → no llama a sacs5: responde como él (código 123456, crea en 3 s)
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
  crear: { max: 10, ms: 15 * 60_000 },
  estado: { max: 120, ms: 5 * 60_000 },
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
};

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
export type Ctx = { ip: string; ua: string };

export async function llamarSacs5(body: Record<string, any>, ctx: Ctx, timeoutMs = 55_000): Promise<any> {
  const cfg = config();
  if (cfg.simulado) return simular(body);
  if (!cfg.url || !cfg.secreto) {
    console.error('[prueba] falta SACS5_REGISTRO_URL o REGISTRO_PRUEBA_SECRET');
    return { ok: false, motivo: 'servicio', mensaje: 'El registro automático no está disponible ahorita.' };
  }
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(cfg.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-registro-secret': cfg.secreto,
        'x-visitante-ip': ctx.ip,
        'user-agent': ctx.ua.slice(0, 400),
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
// Responde con la forma del contrato para probar la página en local sin sacs5.
// Disparadores para los estados de error, por el CORREO del formulario:
//   contiene «limite»   → {ok:false, motivo:'limite'}
//   contiene «yatuvo»   → {ok:false, motivo:'ya_tuvo_prueba'}
//   contiene «cuenta»   → {ok:false, motivo:'ya_tiene_cuenta'}
//   contiene «revision» → el código pasa, pero `crear` responde estado 'revision'
// El código bueno siempre es 123456; la cuenta tarda 3 s en quedar.
const SIM_CODIGO = '123456';
const simVerificaciones = new Map<string, { correo: string; negocio: string; inicio?: number }>();

function slugDe(s: string) {
  return (s || 'mi-tienda').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'mi-tienda';
}

const espera = (ms: number) => new Promise(r => setTimeout(r, ms));

async function simular(b: Record<string, any>): Promise<any> {
  await espera(500);
  if (b.accion === 'codigo') {
    const correo = String(b.correo || '').toLowerCase();
    if (correo.includes('limite')) return { ok: false, motivo: 'limite', mensaje: 'Hoy ya se hicieron muchos registros desde esta conexión.' };
    if (correo.includes('yatuvo')) return { ok: false, motivo: 'ya_tuvo_prueba', mensaje: 'Este negocio ya tuvo una prueba gratis.' };
    if (correo.includes('cuenta')) return { ok: false, motivo: 'ya_tiene_cuenta', mensaje: 'Este correo ya tiene una cuenta de Sacs.' };
    const id = 'sim_' + crypto.randomBytes(6).toString('hex');
    simVerificaciones.set(id, { correo, negocio: String(b.negocio || '') });
    return { ok: true, verificacion_id: id, vence_en: new Date(Date.now() + 10 * 60_000).toISOString(), codigo: SIM_CODIGO };
  }
  if (b.accion === 'crear') {
    const v = simVerificaciones.get(String(b.verificacion_id));
    if (!v) return { ok: false, motivo: 'vencido', mensaje: 'El código ya venció. Pide uno nuevo.' };
    if (String(b.codigo) !== SIM_CODIGO) return { ok: false, motivo: 'codigo', mensaje: 'El código no es correcto.' };
    if (v.correo.includes('revision')) return { ok: true, estado: 'revision', tenant_slug: null, login_url: null };
    v.inicio = Date.now();
    await espera(3000);
    const slug = slugDe(v.negocio);
    return {
      ok: true, estado: 'creada', tenant_slug: slug,
      login_url: 'https://sacs5.sacscloud.com/login',
      acceso: { magic_link: `https://sacs5.sacscloud.com/login?simulado=${slug}` },
    };
  }
  if (b.accion === 'estado') {
    const v = simVerificaciones.get(String(b.verificacion_id));
    const ms = v?.inicio ? Date.now() - v.inicio : 0;
    return { ok: true, estado: ms >= 3000 ? 'creada' : 'creando', pasos: { sucursal: ms > 800, productos: ms > 1800, axo: ms >= 3000 } };
  }
  return { ok: false, motivo: 'datos', mensaje: 'Acción desconocida.' };
}

/** El avance de `estado`, en una forma que la página entiende venga como venga. */
export function normalizarEstado(j: any) {
  const p = j?.pasos || j?.avance || {};
  const estado = String(j?.estado || '');
  const listo = estado === 'creada' || j?.listo === true;
  return {
    ok: !!j?.ok,
    estado: estado || null,
    listo,
    pasos: {
      sucursal: listo || !!(p.sucursal ?? p.sucursal_caja ?? p.caja),
      productos: listo || !!(p.productos ?? p.productos_ejemplo),
      axo: listo || !!(p.axo),
    },
  };
}

// ── Utilidades de datos ───────────────────────────────────────────────────
export const limpio = (v: unknown, max = 120) => String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
export const correoValido = (c: string) => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(c) && c.length <= 120;

/** «+52 55 1234 5678» → «+52 •• •••• 5678». */
export function mascaraTel(t: string) {
  const d = t.replace(/\D/g, '');
  return d.length < 4 ? t : `+${d.slice(0, d.length - 10) || ''} •• •••• ${d.slice(-4)}`.replace('+ ', '+');
}
export function mascaraCorreo(c: string) {
  const [u, dom] = c.split('@');
  if (!dom) return c;
  return `${u.slice(0, 2)}${'•'.repeat(Math.max(1, Math.min(6, u.length - 2)))}@${dom}`;
}
