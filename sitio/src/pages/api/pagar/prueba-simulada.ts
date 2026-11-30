// POST /api/pagar/prueba-simulada — SOLO en modo simulado (SACS5_REGISTRO_URL=simulado o PAGO_PRUEBA_SIMULADO=1):
// «confirma» el pago de mentira de /contratar y corre lo MISMO que el webhook de Mercado Pago (procesarPagoPrueba).
// Fuera de modo simulado responde 404: nunca convierte una cuenta sin un pago real.
import type { APIRoute } from 'astro';
import crypto from 'node:crypto';
import { leerReferenciaPrueba, leerTokenSimulado, pagoSimulado, procesarPagoPrueba } from '../../../lib/prueba/pago';

export const prerender = false;
const json = (o: any, s = 200) => new Response(JSON.stringify(o), {
  status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
});

export const POST: APIRoute = async ({ request }) => {
  if (!pagoSimulado()) return json({ ok: false }, 404);
  let b: any; try { b = await request.json(); } catch { return json({ ok: false }, 400); }
  const t = leerTokenSimulado(b?.token);
  const r = t ? leerReferenciaPrueba(t.ref) : null;
  if (!t || !r) return json({ ok: false, mensaje: 'El pago simulado venció. Elige tu plan otra vez.' }, 400);
  // Mismo id de pago si se repite el clic (como un webhook repetido): sale del token.
  const id = 'sim-' + crypto.createHash('sha256').update(String(b.token)).digest('hex').slice(0, 16);
  const res = await procesarPagoPrueba(r, { id, monto: t.monto, moneda: 'MXN', metodo: 'simulado', fecha: new Date().toISOString() });
  return json(res, res.ok ? 200 : 502);
};
