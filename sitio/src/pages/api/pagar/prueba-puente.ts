// POST /api/pagar/prueba-puente — el pago de la prueba gratis DENTRO de sacs5 (orden de Aaron, 30-nov-2026).
//
// SERVIDOR A SERVIDOR: solo lo llama la edge `contratar-plan` de sacs5, con la cabecera `x-puente-secret` =
// SACS5_PAGO_PUENTE_SECRET (comparada en tiempo constante; sin el secreto configurado responde 503). La cuenta (`prueba`,
// el slug) la pone sacs5 desde la SESIÓN del usuario (dueño o administrador de esa cuenta), nunca el navegador.
//
//   {accion:'planes', prueba}                                → {ok, planes, publicKey, modo, simulado, ivaIncluido}
//   {accion:'pagar', prueba, plan, ciclo, clave, tarjeta}     → {ok, estado:'aprobado'|'en_proceso', pagoId, monto}
//                                                              | {ok:false, estado:'rechazado'|'error', mensaje}
//
// El precio sale de data/plans.ts aquí. El cobro NO convierte la cuenta: la convierte el webhook de Mercado Pago al ver
// el pago aprobado (lib/prueba/pago.ts → procesarPagoPrueba), como con /contratar. Ver lib/prueba/pago.ts.
import type { APIRoute } from 'astro';
import crypto from 'node:crypto';
import {
  CICLOS, cobrarTarjetaPrueba, cuentaPrueba, intentoPrevio, pagoSimulado, planDe, planesParaSacs5, publicKeyPrueba, SLUG_CUENTA,
  type Ciclo,
} from '../../../lib/prueba/pago';
import { limiteLocal } from '../../../lib/prueba/registro';

export const prerender = false;
const json = (o: any, s = 200) => new Response(JSON.stringify(o), {
  status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
});

const ENV = (k: string): string => {
  const v = (typeof process !== 'undefined' ? process.env?.[k] : undefined) ?? ((import.meta as any).env?.[k]);
  return String(v ?? '').trim();
};

function secretoValido(recibido: string | null, esperado: string): boolean {
  if (!recibido) return false;
  const a = crypto.createHash('sha256').update(recibido).digest();
  const b = crypto.createHash('sha256').update(esperado).digest();
  return crypto.timingSafeEqual(a, b);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CORREO = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const txt = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export const POST: APIRoute = async ({ request }) => {
  const esperado = ENV('SACS5_PAGO_PUENTE_SECRET');
  if (!esperado) return json({ ok: false, estado: 'error', mensaje: 'El pago en línea no está disponible ahorita.' }, 503);
  if (!secretoValido(request.headers.get('x-puente-secret'), esperado)) return json({ ok: false }, 401);

  let b: any; try { b = await request.json(); } catch { return json({ ok: false, mensaje: 'Solicitud inválida.' }, 400); }
  const slug = txt(b?.prueba, 63).toLowerCase();
  if (!SLUG_CUENTA.test(slug)) return json({ ok: false, mensaje: 'Cuenta inválida.' }, 400);

  if (b?.accion === 'planes') {
    let pk: Awaited<ReturnType<typeof publicKeyPrueba>> = { publicKey: null, modo: null };
    try { pk = await publicKeyPrueba(); } catch (e: any) { console.error('[prueba-puente] public key:', e?.message || e); }
    return json({
      ok: true, planes: planesParaSacs5(), publicKey: pk.publicKey, modo: pk.modo, simulado: pagoSimulado(),
      ivaIncluido: true, moneda: 'MXN',
    });
  }

  if (b?.accion !== 'pagar') return json({ ok: false, mensaje: 'Acción desconocida.' }, 400);
  const plan = planDe(txt(b?.plan, 30));
  const ciclo = txt(b?.ciclo, 10) as Ciclo;
  const clave = txt(b?.clave, 40);
  const t = b?.tarjeta && typeof b.tarjeta === 'object' ? b.tarjeta : {};
  const tarjeta = {
    token: txt(t.token, 200),
    payment_method_id: txt(t.payment_method_id, 40),
    issuer_id: txt(t.issuer_id, 40) || null,
    payer_email: txt(t.payer_email, 120),
    doc_tipo: txt(t.doc_tipo, 20) || null,
    doc_numero: txt(t.doc_numero, 30) || null,
  };
  if (!plan || !CICLOS.includes(ciclo) || !UUID.test(clave)) return json({ ok: false, mensaje: 'Elige un plan.' }, 400);
  if (!tarjeta.token || !tarjeta.payment_method_id || !CORREO.test(tarjeta.payer_email)) {
    return json({ ok: false, estado: 'error', mensaje: 'Revisa los datos de la tarjeta.' }, 400);
  }

  // Freno por cuenta (además del de la edge por usuario): una tarjeta probada a ciegas se corta aquí.
  if (limiteLocal(slug, 'puente-pagar')) {
    return json({ ok: false, estado: 'error', mensaje: 'Demasiados intentos. Espera un momento.' }, 429);
  }

  // Reintento con la MISMA clave (el puente tardó o falló después de cobrar): se devuelve lo que ya pasó con ese intento,
  // nunca un segundo cobro. Va antes de «ya contratada»: si el webhook ya la convirtió, el modal debe ver «aprobado».
  const previo = await intentoPrevio({ slug, plan, ciclo, clave });
  if (previo) return json({ ...previo, repetido: true }, 200);

  const cuenta = await cuentaPrueba(slug);
  if (cuenta.motivo === 'correo_sin_confirmar')
    return json({ ok: false, estado: 'error', mensaje: 'Confirma tu correo con el botón que te mandamos para poder contratar.' }, 409);
  if (!cuenta.ok) return json({ ok: false, estado: 'error', mensaje: 'No encontramos tu cuenta. Escríbele a Fernanda.' }, 404);
  if (cuenta.estado === 'convertida') return json({ ok: false, estado: 'error', mensaje: 'Tu cuenta ya está contratada.' }, 409);

  const r = await cobrarTarjetaPrueba({ slug, plan, ciclo, tarjeta, clave });
  return json(r, r.ok || r.estado === 'rechazado' ? 200 : 502);
};
