/**
 * Los correos de la secuencia «Prueba gratis · 7 días» (SOP-158532, lote 4). Bloques del editor de correos del CRM
 * (lib/email/plantillas.ts): se dan de alta en `email_templates` con `scripts/prueba-7dias-sql.ts` y desde ahí se pueden
 * editar en la pantalla de plantillas como cualquier otro. Todos firmados por Fernanda, del área de ventas de Sacscloud.
 *
 * Guía de 7 días con AXO (SOP-158532, Aaron 30-nov/1-dic): los correos que ENSEÑAN el tema del día (bienvenida «tu cuenta está
 * lista», «sube tus productos con AXO», «así lo usa un negocio como el tuyo») salieron de aquí: ahora los manda AXO desde sacs5
 * (remitente «AXO de Sacs», uno por día según el avance real de cada tema). Aquí quedan SOLO los comerciales del fin de la
 * prueba (mañana termina / terminó / tu cuenta sigue guardada). Sus nombres viejos están en CORREOS_7DIAS_RETIRADOS: el SQL
 * generado los apaga (activo = false) sin borrarlos.
 *
 * Variables que llena el motor para esta secuencia (`contextoPrueba`): {{link_app}}, {{link_contratar}} (sacs5 con el modal de contratar abierto), {{link_agenda}}, {{cuenta}},
 * {{pasos_hechos}}, {{dias_restantes}}, {{caso_titulo}}, {{caso_texto}}, {{caso_1..3}}, {{wa_fernanda}}, {{wa_mas_dias}},
 * {{wa_contratar}}; y las de siempre ({{nombre}}, {{empresa}}). Todas con respaldo, como pide el editor.
 */
import type { Bloque } from '../email/plantillas';
import { APP_URL, AGENDA_URL, CONTRATAR_URL, WA_VENTAS } from './secuencia-7dias';

export type CorreoDef = { nombre: string; asunto: string; preview_text: string; bloques: Bloque[] };

const firma: Bloque = { id: 'fi', tipo: 'firma', nombre: 'Fernanda', puesto: 'del área de ventas de Sacscloud', propia: true };
const WA = `https://wa.me/${WA_VENTAS}`;

/** Correos de esta secuencia que ya no salen (los sustituye la guía de AXO desde sacs5). El SQL los deja con activo = false. */
export const CORREOS_7DIAS_RETIRADOS = [
  'Prueba gratis 7 días (0) — Tu cuenta está lista',
  'Prueba gratis 7 días (2) — Sube tus productos con AXO',
  'Prueba gratis 7 días (4) — Así lo usa un negocio como el tuyo',
];

export const CORREOS_7DIAS: CorreoDef[] = [
  {
    nombre: 'Prueba gratis 7 días (6) — Mañana termina tu prueba',
    asunto: 'Mañana termina tu prueba de Sacs',
    preview_text: 'Lo que cargaste se queda guardado. Así sigues.',
    bloques: [
      { id: 't1', tipo: 'texto', texto: '{{nombre|Hola}}, **mañana termina tu prueba gratis**. Llevas {{pasos_hechos|0}} de 5 pasos de tu tienda lista.' },
      { id: 't2', tipo: 'texto', texto: 'Tus productos, tus ventas y lo que configuraste **se quedan guardados**. Si contratas, sigues exactamente donde vas.' },
      { id: 'b1', tipo: 'boton', texto: 'Elegir mi plan', align: 'center', href: '{{link_contratar|' + CONTRATAR_URL + '}}', sub: 'Se abre en tu cuenta: eliges tu plan y pagas ahí mismo. ¿Dudas? Respóndeme este correo.' },
      { id: 'a1', tipo: 'aviso', texto: '¿Te faltó algo por probar? Dímelo hoy y lo vemos juntos antes de que termine.' },
      firma,
    ],
  },
  {
    nombre: 'Prueba gratis 7 días (7) — Tu prueba terminó',
    asunto: 'Tu prueba terminó — tu cuenta sigue guardada',
    preview_text: 'Tres caminos: contratar, 7 días más o platicarlo.',
    bloques: [
      { id: 't1', tipo: 'texto', texto: '{{nombre|Hola}}, terminaron tus 7 días de prueba. Tu cuenta quedó **en pausa con todo guardado**: no se borra nada.' },
      { id: 'h1', tipo: 'encabezado', nivel: 2, texto: 'Tres caminos' },
      { id: 'b1', tipo: 'boton', texto: '🚀 Contratar y seguir', align: 'center', href: '{{link_contratar|' + CONTRATAR_URL + '}}', sub: 'Se abre en tu cuenta: eliges tu plan, pagas ahí mismo y se reactiva al momento.' },
      { id: 'b2', tipo: 'boton', texto: '📅 Pedir 7 días más', align: 'center', href: '{{wa_mas_dias|' + WA + '}}', sub: 'Si te faltó tiempo para probarlo con tu operación, dímelo.' },
      { id: 'b3', tipo: 'boton', texto: '💬 Hablar con Fernanda', align: 'center', href: '{{wa_fernanda|' + WA + '}}', sub: 'Si tienes dudas, las resolvemos por WhatsApp.' },
      firma,
    ],
  },
  {
    nombre: 'Prueba gratis 7 días (9) — Tu cuenta sigue guardada',
    asunto: '¿Seguimos con tu cuenta de Sacs?',
    preview_text: 'Todo lo que cargaste sigue ahí.',
    bloques: [
      { id: 't1', tipo: 'texto', texto: '{{nombre|Hola}}, solo paso a recordarte que tu cuenta de **{{empresa|tu negocio}}** sigue guardada con todo lo que cargaste.' },
      { id: 't2', tipo: 'texto', texto: 'Si el momento no era este, no pasa nada. Y si algo no te convenció, me sirve mucho saber qué fue: respóndeme este correo con una línea.' },
      { id: 'b1', tipo: 'boton', texto: 'Retomar mi cuenta', align: 'center', href: '{{link_contratar|' + CONTRATAR_URL + '}}', sub: 'Entras a tu cuenta y la reactivas ahí mismo con tu plan.' },
      firma,
    ],
  },
];
