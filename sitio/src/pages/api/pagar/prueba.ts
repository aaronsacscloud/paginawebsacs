// POST /api/pagar/prueba — arma el cobro de una cuenta en PRUEBA GRATIS de sacs5 (SOP-158532 lote 3).
// PÚBLICO (lo llama /contratar). Del navegador solo llegan la cuenta, el plan y el ciclo: el precio sale de
// data/plans.ts aquí, y la cuenta se valida contra sacs5. Ver lib/prueba/pago.ts.
import type { APIRoute } from 'astro';
import { CICLOS, crearPagoPrueba, cuentaPrueba, planDe, SLUG_CUENTA, type Ciclo } from '../../../lib/prueba/pago';
import { ipDe, limiteLocal } from '../../../lib/prueba/registro';

export const prerender = false;
const json = (o: any, s = 200) => new Response(JSON.stringify(o), {
  status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
});

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const ip = ipDe(request, clientAddress);
  if (limiteLocal(ip, 'pagar')) return json({ ok: false, mensaje: 'Demasiados intentos. Espera un momento.' }, 429);
  let b: any; try { b = await request.json(); } catch { return json({ ok: false, mensaje: 'Solicitud inválida.' }, 400); }
  const slug = String(b?.prueba || '').trim().toLowerCase();
  const plan = planDe(String(b?.plan || ''));
  const ciclo = String(b?.ciclo || '') as Ciclo;
  if (!SLUG_CUENTA.test(slug) || !plan || !CICLOS.includes(ciclo)) return json({ ok: false, mensaje: 'Elige un plan.' }, 400);

  const cuenta = await cuentaPrueba(slug);
  if (cuenta.motivo === 'correo_sin_confirmar')
    return json({ ok: false, mensaje: 'Confirma tu correo con el botón que te mandamos para poder contratar.' }, 409);
  if (!cuenta.ok) return json({ ok: false, mensaje: 'No encontramos tu cuenta. Escríbenos por WhatsApp y te ayudamos.' }, 404);
  if (cuenta.estado === 'convertida') return json({ ok: false, mensaje: 'Tu cuenta ya está contratada.' }, 409);
  try {
    const r = await crearPagoPrueba({ slug, plan, ciclo });
    return json({ ok: true, link: r.link, monto: r.monto, simulado: r.simulado });
  } catch (e: any) {
    console.error('[pagar/prueba]', e?.message || e);
    return json({ ok: false, mensaje: 'No pudimos abrir el pago. Intenta de nuevo o escríbenos por WhatsApp.' }, 502);
  }
};
