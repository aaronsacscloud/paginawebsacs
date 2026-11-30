// Simula la secuencia «Prueba gratis · 7 días» (SOP-158532, lote 4) con FECHAS FALSAS para un contacto ficticio y pinta la
// línea de tiempo de envíos. No toca la base ni manda nada: usa las reglas del motor (lib/prueba/simulador-7dias.ts).
//
//   PATH=<node22>/bin:$PATH node --experimental-strip-types --import ./scripts/de-registrar-hooks.mjs scripts/simular-prueba-7dias.ts [--json]
//
// Los cuerpos de WhatsApp son los de las plantillas APROBADAS en wa_plantillas (leídas del CRM el 30-nov-2026).
import { simular, avanceFalso } from '../src/lib/prueba/simulador-7dias.ts';
import { CORREOS_7DIAS } from '../src/lib/prueba/correos-7dias.ts';
import { contextoPrueba } from '../src/lib/prueba/secuencia-7dias.ts';

export const CUERPOS_WA: Record<string, string> = {
  prueba_lista_v1: 'Hola {{1}}, ¿cómo estás? Soy {{2}}, de Sacscloud. Tu prueba gratis de Sacs ya quedó lista y registrada.\n\nEl sistema lo abres aquí: {{3}}\n\nRespóndeme este mensaje y por aquí mismo te comparto tus datos para entrar.',
  ti_seguimiento_marketing_v1: 'Hola {{1}}, {{2}} ¿Te late que lo veamos en 15 minutos con un consultor, con tus propios productos?',
  ti_cierre_marketing_v1: 'Hola {{1}}, {{2}} Es mi último mensaje sobre esto: si no es el momento, lo dejamos aquí sin problema; si sí, dime y buscamos 15 minutos esta semana.',
  prueba_terminada_v1: 'Hola {{1}}, tu prueba gratis de 7 días en Sacs terminó. Tu cuenta quedó en pausa y todo lo que cargaste sigue guardado.\n\nPuedes contratar para seguir justo donde ibas, pedirnos 7 días más si te faltó tiempo, o platicarlo con nosotros por aquí.\n\n{{2}}',
};
export const llenar = (cuerpo: string, valores: string[]) => cuerpo.replace(/\{\{(\d+)\}\}/g, (_m, n) => valores[Number(n) - 1] ?? '');

const INICIO = new Date('2026-12-01T16:00:00Z');   // martes 1-dic, 10:00 CDMX
const contacto = { nombre: 'Lucía Ramos', giro: 'zapaterias', prueba_cuenta: 'zapateriapasofirme' };
const APROBADAS = new Set(['prueba_lista_v1', 'ti_seguimiento_marketing_v1', 'ti_cierre_marketing_v1']);
const cdmx = (d: Date) => new Date(d.getTime() - 6 * 3600e3).toISOString().slice(0, 16).replace('T', ' ');
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const diaSem = (d: Date) => DIAS[new Date(d.getTime() - 6 * 3600e3).getUTCDay()];

const casos = [
  { titulo: 'A) Lucía no entra el día 0, entra el día 2, va lenta y no contrata (prueba_terminada_v1 aún sin aprobar)',
    aprobadas: APROBADAS, o: { entraDesdeDia: 2, pasosPorDia: [0, 0, 0, 1, 1, 2, 2, 2] } },
  { titulo: 'B) Entra el mismo día, buen ritmo y contrata el día 4',
    aprobadas: APROBADAS, o: { entraDesdeDia: 0, pasosPorDia: [1, 2, 3, 3, 4], convierteDia: 4 } },
  { titulo: 'C) Lenta, pide 7 días más (lote 3) y la plantilla prueba_terminada_v1 ya aprobada',
    aprobadas: new Set([...APROBADAS, 'prueba_terminada_v1']), o: { entraDesdeDia: 0, pasosPorDia: [1, 1, 1, 1, 1, 1, 2], extiendeDias: 7 } },
];

const salida: any[] = [];
for (const c of casos) {
  const r = simular({ inicio: INICIO, contacto, aprobadas: c.aprobadas, avanceEn: (t) => avanceFalso(INICIO, t, c.o) });
  console.log(`\n${c.titulo}\nAlta de la cuenta: ${cdmx(INICIO)} (CDMX) · contacto ficticio «${contacto.nombre}», cuenta ${contacto.prueba_cuenta}\n`);
  console.log('Fecha y hora (CDMX)    | Día prueba | Canal  | Paso | Plantilla                                  | Qué');
  console.log('-----------------------|------------|--------|------|--------------------------------------------|---------------------------------------------');
  for (const e of r.envios) {
    const a = avanceFalso(INICIO, e.cuando, c.o);
    console.log(`${diaSem(e.cuando)} ${cdmx(e.cuando)} | día ${String(e.diaMotor - 1).padEnd(6)} | ${e.canal === 'wa' ? 'WhatsApp' : 'correo  '} | ${String(e.paso.orden).padStart(4)} | ${e.plantilla.slice(0, 42).padEnd(42)} | ${e.paso.que} [pasos ${a.pasos_hechos}/5, ${a.ritmo}, quedan ${a.dias_restantes}]`);
  }
  console.log(r.salida ? `\n→ Sale de la secuencia ${cdmx(r.salida.cuando)}: ${r.salida.motivo}` : '\n→ Sigue en la secuencia');
  salida.push({ caso: c.titulo, envios: r.envios.map((e) => ({ cuando: e.cuando.toISOString(), dia_prueba: e.diaMotor - 1, canal: e.canal, paso: e.paso.orden, plantilla: e.plantilla,
    texto: e.canal === 'wa' ? llenar(CUERPOS_WA[e.plantilla] || '', e.valores || []) : CORREOS_7DIAS.find((x) => x.nombre === e.plantilla)?.asunto })), salida: r.salida });
}
if (process.argv.includes('--json')) console.log(JSON.stringify(salida, null, 2));
// contexto de ejemplo para las vistas previas
export const CTX_EJEMPLO = contextoPrueba(contacto, avanceFalso(INICIO, new Date(INICIO.getTime() + 3 * 86400e3), casos[0].o));
