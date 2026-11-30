/**
 * Pruebas de la secuencia «Prueba gratis · 7 días» (SOP-158532, lote 4): condiciones de cada paso, salida al convertir,
 * el `texto:` de variables-plantilla y la semana completa simulada con fechas falsas (tres casos).
 *
 * Correr:  node --experimental-strip-types --import ./scripts/de-registrar-hooks.mjs src/lib/prueba/secuencia-7dias.test.ts
 */
import { PASOS_7DIAS, SECUENCIA_7DIAS, evaluaCondicion, salidaPorAvance, casoGiro, contextoPrueba, mapaWa, type Avance } from './secuencia-7dias.ts';
import { simular, avanceFalso } from './simulador-7dias.ts';
import { valoresPlantilla } from '../whatsapp/variables-plantilla.ts';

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
es(Object.keys(SECUENCIA_7DIAS.entrada.pasos_cond).sort(), ['10', '11', '12', '13', '2', '3', '4', '5', '7', '8', '9'], 'pasos con condición o mapa');
es(PASOS_7DIAS.filter((p) => p.canal === 'wa').every((p) => p.wa_mapa?.length), true, 'todo WhatsApp declara su mapa');
es(PASOS_7DIAS.filter((p) => p.canal === 'wa').every((p) => JSON.stringify(p.wa_mapa).includes('Fernanda')), true, 'todo WhatsApp lo firma Fernanda');
es(/karina|valeria/i.test(JSON.stringify(SECUENCIA_7DIAS) + JSON.stringify(PASOS_7DIAS)), false, 'nombres prohibidos');

// ── Condiciones ─────────────────────────────────────────────────────────────────────────────────────────────────
const sinEntrar = av(enDia(2, 17), { pasosPorDia: [0, 0] });
es(evaluaCondicion(paso(3).cond, { dias: 2, horaCdmx: 17, avance: sinEntrar }), true, 'día 1 tarde sin entrar → sale');
es(evaluaCondicion(paso(3).cond, { dias: 2, horaCdmx: 11, avance: sinEntrar }), 'antes_de_las_16', 'día 1 en la mañana → espera la tarde');
es(evaluaCondicion(paso(3).cond, { dias: 2, horaCdmx: 17, avance: av(enDia(2, 17), { entraDesdeDia: 0 }) }), 'ya_entro', 'ya entró → no sale');
es(evaluaCondicion(paso(3).cond, { dias: 3, horaCdmx: 17, avance: sinEntrar }), 'ya_paso_su_dia', 'pasado su día no sale tarde');
es(evaluaCondicion(paso(3).cond, { dias: 2, horaCdmx: 17, avance: null }), 'sin_avance_de_sacs5', 'sin avance de sacs5 → falla cerrado');
es(evaluaCondicion(paso(4).cond, { dias: 3, horaCdmx: 10, avance: av(enDia(3), { entraDesdeDia: 0, pasosPorDia: [2, 2, 2] }) }), 'ya_hizo_productos', 'ya subió productos → no le pide subirlos');
es(evaluaCondicion(paso(5).cond, { dias: 4, horaCdmx: 10, avance: av(enDia(4), { entraDesdeDia: 0, pasosPorDia: [1, 2, 3, 3] }) }), 'ritmo_buen_ritmo', 'buen ritmo → no lo empuja');
es(evaluaCondicion(paso(5).cond, { dias: 4, horaCdmx: 10, avance: av(enDia(4), { entraDesdeDia: 0, pasosPorDia: [0, 0, 0, 0] }) }), true, 'atorado → llamada');
es(evaluaCondicion(paso(7).cond, { dias: 6, horaCdmx: 10, avance: av(enDia(6), { entraDesdeDia: 0 }) }), true, 'le quedan 2 días → sale');
es(evaluaCondicion(paso(7).cond, { dias: 6, horaCdmx: 10, avance: av(enDia(6), { entraDesdeDia: 0, extiendeDias: 7 }) }), 'le_quedan_9', 'extendida → «te quedan 2 días» espera al nuevo fin');
es(evaluaCondicion(paso(10).cond, { dias: 8, horaCdmx: 10, avance: av(enDia(8), { entraDesdeDia: 0 }) }), true, 'vencida → «tu prueba terminó»');
es(evaluaCondicion(paso(10).cond, { dias: 8, horaCdmx: 10, avance: av(enDia(8), { entraDesdeDia: 0, convierteDia: 5 }) }), 'ya_contrato', 'contrató → nada');
es(salidaPorAvance(av(enDia(6), { convierteDia: 5 })), 'convertido', 'contrató → sale de la secuencia');
es(salidaPorAvance(null), null, 'sin avance no saca a nadie');

// ── Variables ───────────────────────────────────────────────────────────────────────────────────────────────────
es(casoGiro('zapaterias').titulo, 'Así lo usa una zapatería', 'caso calzado');
es(casoGiro('joyerias').titulo, 'Así lo usa una joyería o tienda de accesorios', 'caso joyería');
es(casoGiro('tiendas-de-ropa').titulo, 'Así lo usa una tienda de ropa', 'caso por omisión');
const ctx = contextoPrueba({ prueba_cuenta: 'zapateriapasofirme', giro: 'zapaterias' }, av(enDia(4), { entraDesdeDia: 0, pasosPorDia: [1, 1, 1, 1] }));
es(ctx.pasos_hechos, '1', 'pasos hechos al contexto');
const mapa = mapaWa(paso(5).wa_mapa, ctx)!;
es(mapa[1].includes('con 1 de 5 pasos listos'), true, 'el texto del paso se interpola con el avance');
const v = valoresPlantilla({ nombre: 'Lucía Ramos' }, mapa, 2);
es(v.ok && v.valores[0], 'Lucía', 'texto: → {{1}} nombre');
es(v.ok && v.valores[1].startsWith('soy Fernanda, del área de ventas de Sacscloud.'), true, 'texto: → {{2}} literal firmado');
es(valoresPlantilla({ nombre: 'L' }, ['primer_nombre', 'texto:'], 2), { ok: false, falta: 'Texto del paso' }, 'texto vacío no se manda');

// ── La semana simulada ──────────────────────────────────────────────────────────────────────────────────────────
const APROBADAS = new Set(['prueba_lista_v1', 'ti_seguimiento_marketing_v1', 'ti_cierre_marketing_v1']);
const contacto = { nombre: 'Lucía Ramos', giro: 'zapaterias', prueba_cuenta: 'zapateriapasofirme' };

// A) no entra el día 0, entra el día 1 en la noche, va lenta y no contrata
const A = simular({ inicio: INICIO, contacto, aprobadas: APROBADAS,
  avanceEn: (t) => avanceFalso(INICIO, t, { entraDesdeDia: 2, pasosPorDia: [0, 0, 0, 1, 1, 2, 2, 2] }) });
es(A.envios.map((e) => e.paso.orden), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], 'A: los 13 pasos en orden');
es(A.envios.filter((e) => e.paso.orden === 10)[0].plantilla, 'ti_seguimiento_marketing_v1', 'A: prueba_terminada sin aprobar → genérica');
es(A.salida?.motivo, 'corte', 'A: termina por corte');
const porDia: Record<string, { c: number; w: number }> = {};
for (const e of A.envios) { const k = new Date(e.cuando.getTime() - 6 * 3600e3).toISOString().slice(0, 10); porDia[k] = porDia[k] || { c: 0, w: 0 }; e.canal === 'correo' ? porDia[k].c++ : porDia[k].w++; }
es(Object.values(porDia).every((x) => x.c <= 1 && x.w <= 1), true, 'A: máximo un correo y un WhatsApp por día');
es(A.envios.find((e) => e.paso.orden === 3)!.cuando.getTime() >= enDia(2, 16).getTime(), true, 'A: el «no has entrado» sale en la tarde');

// B) entra el día 0, buen ritmo, contrata el día 4
const B = simular({ inicio: INICIO, contacto, aprobadas: APROBADAS,
  avanceEn: (t) => avanceFalso(INICIO, t, { entraDesdeDia: 0, pasosPorDia: [1, 2, 3, 3, 4], convierteDia: 4 }) });
es(B.envios.map((e) => e.paso.orden), [1, 2], 'B: solo la bienvenida (va bien y contrata)');
es(B.salida?.motivo, 'convertido', 'B: sale al convertir');

// C) le dan 7 días más: «te quedan 2 días» y «terminó» siguen al nuevo fin
const C = simular({ inicio: INICIO, contacto, aprobadas: new Set([...APROBADAS, 'prueba_terminada_v1']),
  avanceEn: (t) => avanceFalso(INICIO, t, { entraDesdeDia: 0, pasosPorDia: [1, 1, 1, 1, 1, 1, 2], extiendeDias: 7 }) });
const diaDe = (o: number) => C.envios.find((e) => e.paso.orden === o)?.diaMotor;
es([diaDe(7), diaDe(8), diaDe(10)], [13, 14, 15], 'C: avisos de fin en el día 13, 14 y 15 del motor (fin extendido)');
es(C.envios.find((e) => e.paso.orden === 10)!.plantilla, 'prueba_terminada_v1', 'C: aprobada → sale la propia');

console.log(`secuencia-7dias: ${ok} bien, ${fallas.length} mal`);
if (fallas.length) { console.error(fallas.join('\n')); process.exit(1); }
