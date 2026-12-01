/**
 * Pruebas del puente de pago de sacs5 (`/api/pagar/prueba-puente`, orden de Aaron 30-nov-2026: contratar sin salir de
 * sacs5). Corre en MODO SIMULADO (nunca llama a Mercado Pago ni a sacs5): secreto, planes con su desglose de IVA, cobro
 * aprobado, rechazo, entradas inválidas y que el monto lo pone el servidor.
 *
 * Correr (Node 22+):  SUPABASE_URL=http://localhost SUPABASE_SERVICE_KEY=x SACS5_REGISTRO_URL=simulado \
 *   SACS5_PAGO_PUENTE_SECRET=s3creto node --experimental-strip-types --import ./scripts/de-registrar-hooks.mjs \
 *   src/lib/prueba/pago-puente.test.ts
 */
import { POST } from '../../pages/api/pagar/prueba-puente.ts';
import { desglose, mensajeRechazo, planesParaSacs5, precio, planDe } from './pago.ts';

let ok = 0; const fallas: string[] = [];
const es = (a: unknown, e: unknown, q: string) => {
  if (JSON.stringify(a) === JSON.stringify(e)) { ok++; return; }
  fallas.push(`${q}\n    esperaba ${JSON.stringify(e)}\n    obtuvo   ${JSON.stringify(a)}`);
};

const llama = async (body: unknown, secreto: string | null = process.env.SACS5_PAGO_PUENTE_SECRET || '') => {
  const r = await POST({
    request: new Request('http://x/api/pagar/prueba-puente', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(secreto ? { 'x-puente-secret': secreto } : {}) },
      body: JSON.stringify(body),
    }),
  } as any);
  return { status: r.status, j: await r.json() };
};
const tarjeta = { token: 'tok-simulado', payment_method_id: 'visa', payer_email: 'dueno@botasnorte.mx' };
const clave = () => crypto.randomUUID();

// ── Desglose (los precios ya traen IVA; lo cobrado no cambia) ──────────────────────────────────────────────────────
es(desglose(810), { subtotal: 698.28, iva: 111.72, total: 810 }, 'desglose de $810');
const planes = planesParaSacs5();
es(planes.length > 0, true, 'hay planes a la venta');
es(planes.every((p) => Math.abs(p.mensual.subtotal + p.mensual.iva - p.mensual.total) < 0.011), true, 'subtotal + IVA = total');
es(planes.every((p) => p.mensual.total === precio(planDe(p.id)!, 'mensual') && p.anual.total === precio(planDe(p.id)!, 'anual')), true,
  'el total es el MISMO precio que revisa el webhook');
es(mensajeRechazo('cc_rejected_insufficient_amount'), 'La tarjeta no tiene saldo suficiente. Prueba con otra.', 'rechazo sin tecnicismos');

// ── Secreto ─────────────────────────────────────────────────────────────────────────────────────────────────────────
es((await llama({ accion: 'planes', prueba: 'botasnorte' }, null)).status, 401, 'sin secreto: 401');
es((await llama({ accion: 'planes', prueba: 'botasnorte' }, 'otro')).status, 401, 'secreto equivocado: 401');

// ── Planes ──────────────────────────────────────────────────────────────────────────────────────────────────────────
const P = await llama({ accion: 'planes', prueba: 'botasnorte' });
es([P.status, P.j.ok, P.j.simulado, P.j.publicKey, P.j.ivaIncluido, P.j.planes.length], [200, true, true, null, true, planes.length],
  'planes: simulado, sin public key');
es((await llama({ accion: 'planes', prueba: 'NO VALE' })).status, 400, 'slug inválido: 400');

// ── Pagar ───────────────────────────────────────────────────────────────────────────────────────────────────────────
const plan = planes[0];
const A = await llama({ accion: 'pagar', prueba: 'botasnorte', plan: plan.id, ciclo: 'mensual', clave: clave(), tarjeta, monto: 1 });
es([A.status, A.j.ok, A.j.estado, A.j.monto, A.j.simulado], [200, true, 'aprobado', plan.mensual.total, true],
  'pago simulado aprobado con el monto del servidor (el monto del cuerpo se ignora)');
const R = await llama({ accion: 'pagar', prueba: 'modasur', plan: plan.id, ciclo: 'anual', clave: clave(), tarjeta: { ...tarjeta, token: 'simulado-rechazo' } });
es([R.status, R.j.ok, R.j.estado], [200, false, 'rechazado'], 'tarjeta rechazada');
// Reintento con la MISMA clave (veredicto #10411): devuelve el mismo pago, no cobra otra vez, aunque la cuenta ya esté
// convertida por ese mismo cobro.
const claveA = clave();
const A1 = await llama({ accion: 'pagar', prueba: 'repite', plan: plan.id, ciclo: 'mensual', clave: claveA, tarjeta });
const A2 = await llama({ accion: 'pagar', prueba: 'repite', plan: plan.id, ciclo: 'mensual', clave: claveA, tarjeta: { ...tarjeta, token: 'tok-otro' } });
es([A2.status, A2.j.ok, A2.j.estado, A2.j.pagoId, A2.j.repetido], [200, true, 'aprobado', A1.j.pagoId, true],
  'misma clave: el mismo pago, sin cobrar otra vez');
es((await llama({ accion: 'pagar', prueba: 'repite', plan: plan.id, ciclo: 'mensual', clave: clave(), tarjeta })).status, 409,
  'otra clave con la cuenta ya contratada: 409 (no cobra)');
es((await llama({ accion: 'pagar', prueba: 'repite', plan: plan.id, ciclo: 'anual', clave: claveA, tarjeta })).status, 409,
  'la misma clave con otro ciclo no reusa el pago de otro cobro');
es((await llama({ accion: 'pagar', prueba: 'botasnorte', plan: 'inventado', ciclo: 'mensual', clave: clave(), tarjeta })).status, 400, 'plan inexistente: 400');
es((await llama({ accion: 'pagar', prueba: 'botasnorte', plan: plan.id, ciclo: 'semanal', clave: clave(), tarjeta })).status, 400, 'ciclo inválido: 400');
es((await llama({ accion: 'pagar', prueba: 'botasnorte', plan: plan.id, ciclo: 'mensual', clave: 'x', tarjeta })).status, 400, 'sin clave de intento: 400');
es((await llama({ accion: 'pagar', prueba: 'botasnorte', plan: plan.id, ciclo: 'mensual', clave: clave(), tarjeta: { ...tarjeta, payer_email: 'no' } })).status, 400, 'correo inválido: 400');
es((await llama({ accion: 'pagar', prueba: 'noexiste-x', plan: plan.id, ciclo: 'mensual', clave: clave(), tarjeta })).status, 404, 'cuenta que no existe: 404');
// La cuenta ya convertida (el simulador la recuerda) no se vuelve a cobrar.
es((await llama({ accion: 'pagar', prueba: 'botasnorte', plan: plan.id, ciclo: 'mensual', clave: clave(), tarjeta })).status, 409, 'cuenta ya contratada: 409');
// Freno por cuenta: 8 intentos en 10 minutos.
const rafaga: number[] = [];
for (let i = 0; i < 9; i++) rafaga.push((await llama({ accion: 'pagar', prueba: 'rafaga', plan: plan.id, ciclo: 'mensual', clave: clave(), tarjeta: { ...tarjeta, token: 'simulado-rechazo' } })).status);
es(rafaga.slice(-2), [200, 429], 'el noveno intento de la misma cuenta se frena');
es((await llama({ accion: 'borrar', prueba: 'botasnorte' })).status, 400, 'acción desconocida: 400');

console.log(`pago-puente: ${ok} bien, ${fallas.length} mal`);
if (fallas.length) { console.error(fallas.join('\n')); process.exit(1); }
