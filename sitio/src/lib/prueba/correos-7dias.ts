/**
 * Los correos de la secuencia «Prueba gratis · 7 días» (SOP-158532, lote 4). Bloques del editor de correos del CRM
 * (lib/email/plantillas.ts): se dan de alta en `email_templates` con `scripts/prueba-7dias-sql.ts` y desde ahí se pueden
 * editar en la pantalla de plantillas como cualquier otro. Todos firmados por Fernanda, del área de ventas de Sacscloud.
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

export const CORREOS_7DIAS: CorreoDef[] = [
  {
    nombre: 'Prueba gratis 7 días (0) — Tu cuenta está lista',
    asunto: '{{nombre|Hola}}, tu cuenta de Sacs ya está lista',
    preview_text: 'Entra hoy: AXO te recibe y lo tienes ilimitado estos 7 días.',
    bloques: [
      { id: 't1', tipo: 'texto', texto: '{{nombre|Hola}}, ya quedó lista tu cuenta de **{{empresa|tu negocio}}** en Sacs. 🎉' },
      { id: 't2', tipo: 'texto', texto: 'Tiene tu sucursal, tu caja, formas de pago e impuestos, y **12 productos de ejemplo** para que practiques sin miedo a romper nada.' },
      { id: 'b1', tipo: 'boton', texto: 'Entrar a mi cuenta', align: 'center', href: '{{link_app|' + APP_URL + '}}', sub: 'Entras con tu correo. Si no recuerdas la contraseña, usa «olvidé mi contraseña».' },
      { id: 's0', tipo: 'separador' },
      { id: 'h1', tipo: 'encabezado', nivel: 2, texto: 'AXO te acompaña los 7 días' },
      { id: 't3', tipo: 'texto', texto: 'AXO es la inteligencia de Sacs. Al entrar te saluda y te pregunta por dónde empezar. Estos 7 días lo tienes **sin límite**: pídele lo que necesites, como se lo pedirías a una persona.' },
      { id: 'l1', tipo: 'lista', items: ['🛍️ «Quiero hacer una venta de prueba»', '📦 «Te mando mi Excel de productos, súbelos»', '🧾 «Pon mi logo y mi dirección en el ticket»'] },
      { id: 'a1', tipo: 'aviso', texto: 'Arriba de la pantalla verás cuántos días te quedan y el panel **Mi prueba** con los 5 pasos para dejar tu tienda lista.' },
      { id: 'pd', tipo: 'texto', texto: '¿Prefieres que te acompañe una persona? Respóndeme este correo o escríbeme por WhatsApp al **55 9302 7234**.' },
      firma,
    ],
  },
  {
    nombre: 'Prueba gratis 7 días (2) — Sube tus productos con AXO',
    asunto: 'Tus productos, sin capturarlos uno por uno',
    preview_text: 'Mándale a AXO tu Excel, tus fotos o tu Instagram.',
    bloques: [
      { id: 't1', tipo: 'texto', texto: '{{nombre|Hola}}, hoy el paso que más cambia tu prueba: que en la cuenta estén **tus** productos, no los de ejemplo.' },
      { id: 't2', tipo: 'texto', texto: 'No los captures a mano. Dale a AXO lo que ya tienes:' },
      { id: 'l1', tipo: 'lista', items: ['📄 **Tu Excel o tu lista de precios** — los sube de un jalón.', '📸 **Fotos de tus productos** — saca nombre y descripción de la foto y tú solo pones el precio.', '📱 **El link de tu Instagram o tu tienda en línea** — toma de ahí tu catálogo.'] },
      { id: 'a1', tipo: 'aviso', texto: '📍 **Dónde:** abre el chat de AXO (abajo a la derecha) y escríbele «Quiero subir mis productos». Con **5 productos tuyos** se palomea el paso en **Mi prueba**.' },
      { id: 'b1', tipo: 'boton', texto: 'Subir mis productos con AXO', align: 'center', href: '{{link_app|' + APP_URL + '}}' },
      { id: 't3', tipo: 'texto', texto: 'Cuando ya estén, los de ejemplo se quitan con un botón desde **Mi prueba**.' },
      firma,
    ],
  },
  {
    nombre: 'Prueba gratis 7 días (4) — Así lo usa un negocio como el tuyo',
    asunto: '{{caso_titulo|Así lo usa un negocio como el tuyo}}',
    preview_text: 'Tres cosas que puedes probar hoy en tu cuenta.',
    bloques: [
      { id: 't1', tipo: 'texto', texto: '{{nombre|Hola}}, vas a la mitad de tu prueba. Te cuento cómo le sacan provecho los negocios de tu giro.' },
      { id: 'h1', tipo: 'encabezado', nivel: 2, texto: '{{caso_titulo|Así lo usa un negocio como el tuyo}}' },
      { id: 't2', tipo: 'texto', texto: '{{caso_texto|Lo que más pesa es saber qué tienes, dónde y cuánto te deja.}}' },
      { id: 'l1', tipo: 'lista', items: ['{{caso_1|Cada producto con su existencia y su costo.}}', '{{caso_2|Cada venta descuenta el inventario sola.}}', '{{caso_3|Pídele a AXO el reporte que necesites.}}'] },
      { id: 'a1', tipo: 'aviso', texto: 'Pruébalo con tus productos, no con los de ejemplo: así ves rápido si te sirve.' },
      { id: 'b1', tipo: 'boton', texto: 'Probarlo en mi cuenta', align: 'center', href: '{{link_app|' + APP_URL + '}}', sub: '¿Lo vemos juntos? Aparta una llamada de 30 minutos: ' + AGENDA_URL },
      firma,
    ],
  },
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
