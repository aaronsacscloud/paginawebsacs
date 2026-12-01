/**
 * Pruebas de la secuencia «Prueba gratis · 7 días» (SOP-158532, lote 4; desde la guía de AXO del 1-dic solo los correos comerciales
 * del fin): condiciones de cada paso, salida al convertir y la semana completa simulada con fechas falsas (tres casos).
 *
 * Correr:  node --experimental-strip-types --import ./scripts/de-registrar-hooks.mjs src/lib/prueba/secuencia-7dias.test.ts
 */
import { PASOS_7DIAS, SECUENCIA_7DIAS, evaluaCondicion, salidaPorAvance, casoGiro, contextoPrueba, mapaWa, CONTRATAR_URL } from './secuencia-7dias.ts';
import { CORREOS_7DIAS, CORREOS_7DIAS_RETIRADOS } from './correos-7dias.ts';
import { simular, avanceFalso } from './simulador-7dias.ts';

let ok = 0; const fallas: string[] = [];
const es = (a: unknown, e: unknown, q: string) => {
  if (JSON.stringify(a) === JSON.stringify(e)) { ok++; return; }
  fallas.push(`${q}\n    esperaba ${JSON.stringify(e)}\n    obtuvo   ${JSON.stringify(a)}`);
};

const INICIO = new Date('2026-12-01T16:00:00Z');   // 10:00 CDMX
const av = (t: Date, o: Parameters<typeof avanceFalso>[2]) => avanceFalso(INICIO, t, o);
const paso = (orden: number) => PASOS_7DIAS.find((p) => p.orden === orden)!;
const enDia = (d: number, h = 12) => new Date(INICIO.getTime() + (d - 1) * 86400e3 + (h - 10) * 3600e3);

// ── Definición ──────────────────────────────────────────────────────────────────────────────────────────────────
es(new Set(PASOS_7DIAS.map((p) => p.orden)).size, PASOS_7DIAS.length, 'órdenes únicos');
es(SECUENCIA_7DIAS.activa, false, 'la secuencia nace apagada');
es(SECUENCIA_7DIAS.entrada.incluir_fuentes, ['prueba_gratis_web'], 'solo la fuente de la página');
es(SECUENCIA_7DIAS.entrada.ancla, 'prueba_inicio', 'cuenta desde prueba_inicio');
// Guía de 7 días con AXO (SOP-158532, 1-dic): AXO manda desde sacs5 la bienvenida, la guía diaria y los WhatsApp.
es(PASOS_7DIAS.filter((p) => p.canal === 'wa').length, 0, 'ya no sale ningún WhatsApp de Fernanda (los sustituye AXO)');
es(PASOS_7DIAS.map((p) => p.orden), [9, 11, 12], 'solo los correos comerciales del fin, con su orden de siempre');
es(Object.keys(SECUENCIA_7DIAS.entrada.pasos_cond).sort(), ['11', '12', '9'], 'pasos con condición');
es(PASOS_7DIAS.every((p) => CORREOS_7DIAS.some((c) => c.nombre === p.plantilla)), true, 'cada paso tiene su correo');
es(CORREOS_7DIAS.map((c) => c.nombre).filter((n) => CORREOS_7DIAS_RETIRADOS.includes(n)), [], 'ningún correo retirado sigue en la lista');
es(CORREOS_7DIAS_RETIRADOS.length, 3, 'tres correos de tema retirados (bienvenida, productos, caso de giro)');
es(/karina|valeria/i.test(JSON.stringify(SECUENCIA_7DIAS) + JSON.stringify(PASOS_7DIAS) + JSON.stringify(CORREOS_7DIAS)), false, 'nombres prohibidos');

// ── Condiciones ─────────────────────────────────────────────────────────────────────────────────────────────────
es(evaluaCondicion(paso(9).cond, { dias: 7, horaCdmx: 10, avance: av(enDia(7), { entraDesdeDia: 0 }) }), true, 'le queda 1 día → «mañana termina»');
es(evaluaCondicion(paso(9).cond, { dias: 7, horaCdmx: 10, avance: av(enDia(7), { entraDesdeDia: 0, extiendeDias: 7 }) }), 'le_quedan_8', 'extendida → «mañana termina» espera al nuevo fin');
es(evaluaCondicion(paso(11).cond, { dias: 8, horaCdmx: 10, avance: av(enDia(8), { entraDesdeDia: 0 }) }), true, 'vencida → «tu prueba terminó»');
es(evaluaCondicion(paso(11).cond, { dias: 8, horaCdmx: 10, avance: av(enDia(8), { entraDesdeDia: 0, convierteDia: 5 }) }), 'ya_contrato', 'contrató → nada');
es(evaluaCondicion(paso(11).cond, { dias: 8, horaCdmx: 10, avance: null }), 'sin_avance_de_sacs5', 'sin avance de sacs5 → falla cerrado');
es(salidaPorAvance(av(enDia(6), { convierteDia: 5 })), 'convertido', 'contrató → sale de la secuencia');
es(salidaPorAvance(null), null, 'sin avance no saca a nadie');

// ── Variables ───────────────────────────────────────────────────────────────────────────────────────────────────
es(casoGiro('zapaterias').titulo, 'Así lo usa una zapatería', 'caso calzado');
es(casoGiro('tiendas-de-ropa').titulo, 'Así lo usa una tienda de ropa', 'caso por omisión');
const ctx = contextoPrueba({ prueba_cuenta: 'zapateriapasofirme', giro: 'zapaterias' }, av(enDia(4), { entraDesdeDia: 0, pasosPorDia: [1, 1, 1, 1] }));
es(ctx.pasos_hechos, '1', 'pasos hechos al contexto');
es(mapaWa(['texto:van {{pasos_hechos}}'], ctx), ['texto:van 1'], 'mapaWa interpola (lo usa el motor para otras secuencias)');
es(JSON.stringify(PASOS_7DIAS).match(/15 minutos|llamada corta/g), null, 'ningún texto de la secuencia ofrece 15 min');

// ── La semana simulada ──────────────────────────────────────────────────────────────────────────────────────────
const contacto = { nombre: 'Lucía Ramos', giro: 'zapaterias', prueba_cuenta: 'zapateriapasofirme' };
const APROBADAS = new Set<string>();
// A) va lenta y no contrata: solo los tres correos del fin
const A = simular({ inicio: INICIO, contacto, aprobadas: APROBADAS,
  avanceEn: (t) => avanceFalso(INICIO, t, { entraDesdeDia: 2, pasosPorDia: [0, 0, 0, 1, 1, 2, 2, 2] }) });
es(A.envios.map((e) => e.paso.orden), [9, 11, 12], 'A: los 3 correos del fin, en orden');
es(A.envios.every((e) => e.canal === 'correo'), true, 'A: ningún WhatsApp');
es(A.salida?.motivo, 'corte', 'A: termina por corte');
// B) contrata el día 4: nada
const B = simular({ inicio: INICIO, contacto, aprobadas: APROBADAS,
  avanceEn: (t) => avanceFalso(INICIO, t, { entraDesdeDia: 0, pasosPorDia: [1, 2, 3, 3, 4], convierteDia: 4 }) });
es(B.envios.map((e) => e.paso.orden), [], 'B: contrata antes del fin → no le llega nada de aquí');
es(B.salida?.motivo, 'convertido', 'B: sale al convertir');
// C) le dan 7 días más: los avisos del fin siguen al nuevo fin
const C = simular({ inicio: INICIO, contacto, aprobadas: APROBADAS,
  avanceEn: (t) => avanceFalso(INICIO, t, { entraDesdeDia: 0, pasosPorDia: [1, 1, 1, 1, 1, 1, 2], extiendeDias: 7 }) });
const diaDe = (o: number) => C.envios.find((e) => e.paso.orden === o)?.diaMotor;
es([diaDe(9), diaDe(11)], [14, 15], 'C: «mañana termina» y «terminó» en el día 14 y 15 del motor (fin extendido)');

// ── «Contratar» dentro de la sesión (Aaron, 30-nov): los correos abren sacs5 con el modal, no la página ──────────────
es(CONTRATAR_URL, 'https://sacs5.sacscloud.com/?contratar=1', 'el deep link de contratar es de sacs5');
es(contextoPrueba({ prueba_cuenta: 'botasnorte' }, null).link_contratar, CONTRATAR_URL, 'el motor llena {{link_contratar}}');
es(JSON.stringify(CORREOS_7DIAS).includes('sacscloud.com/contratar'), false, 'ningún correo manda a la página de contratar');
es(CORREOS_7DIAS.map((c) => JSON.stringify(c.bloques).includes('{{link_contratar|' + CONTRATAR_URL + '}}')),
  [true, true, true], 'los botones de contratar de los correos abren el modal en la sesión');

console.log(`secuencia-7dias: ${ok} bien, ${fallas.length} mal`);
if (fallas.length) { console.error(fallas.join('\n')); process.exit(1); }
