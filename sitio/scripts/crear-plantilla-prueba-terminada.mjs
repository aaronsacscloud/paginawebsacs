// PLANTILLA «prueba_terminada_v1» (SOP-158532, lote 4 · 30-nov-2026) — PREPARADA, NO ENVIADA A META.
//
// La usa el paso 10 de la secuencia «Prueba gratis · 7 días» (lib/prueba/secuencia-7dias.ts): el día que vence la prueba,
// con tres botones — contratar, 7 días más o hablar con Fernanda —. Mientras no esté APROBADA en `wa_plantillas`, la
// secuencia manda en su lugar la genérica ya aprobada `ti_seguimiento_marketing_v1` con el mismo mensaje en su {{2}}
// (la secuencia tiene `entrada.solo_aprobadas`).
//
// {{1}} = primer nombre · {{2}} = link de agenda (llamada de 30 min, /agendar/demo) · {{3}} = la firma («Fernanda, del área de
// ventas de Sacscloud»), que pone la secuencia. El cuerpo no termina en variable (Meta lo rechaza).
// 30-nov-2026 (Aaron): la llamada que se ofrece es de 30 minutos, con link de agenda del CRM.
//
//   KAPSO_API_KEY=… KAPSO_BUSINESS_ACCOUNT_ID=… SUPABASE_URL=… SUPABASE_SERVICE_KEY=… \
//     node scripts/crear-plantilla-prueba-terminada.mjs            # muestra lo que mandaría (no envía)
//   … node scripts/crear-plantilla-prueba-terminada.mjs --enviar   # la crea en Meta y la registra (lo decide Aaron)
//
// Por omisión NO envía nada a Meta: hay que pedirlo con --enviar a propósito.
const ENVIAR = process.argv.includes('--enviar');

const CUERPO = 'Hola {{1}}, tu prueba gratis de 7 días en Sacs terminó. Tu cuenta quedó en pausa y todo lo que cargaste sigue guardado.\n\n'
  + 'Puedes contratar para seguir justo donde ibas, pedirnos 7 días más si te faltó tiempo, o verlo juntos en una llamada de 30 minutos: {{2}}\n\n'
  + 'Te escribe {{3}}. Elige una opción abajo o respóndeme por aquí.';
const EJEMPLOS = ['Lucía', 'https://www.sacscloud.com/agendar/demo', 'Fernanda, del área de ventas de Sacscloud'];

const PLANTILLA = {
  nombre: 'prueba_terminada_v1',
  idioma: 'es_MX',
  categoria: 'UTILITY',
  components: [
    { type: 'BODY', text: CUERPO, example: { body_text: [EJEMPLOS] } },
    { type: 'BUTTONS', buttons: [
      { type: 'QUICK_REPLY', text: 'Quiero contratar' },
      { type: 'QUICK_REPLY', text: 'Quiero 7 días más' },
      { type: 'QUICK_REPLY', text: 'Hablar con Fernanda' },
    ] },
  ],
};

if (!ENVIAR) {
  console.log('Modo revisión (sin --enviar): esto es lo que se mandaría a Meta.\n');
  console.log(JSON.stringify({ name: PLANTILLA.nombre, language: PLANTILLA.idioma, category: PLANTILLA.categoria, components: PLANTILLA.components }, null, 2));
  console.log('\nY se registraría en wa_plantillas con variables_map [primer_nombre, libre:Agenda, libre:Firma], grupo \'prueba_gratis\'.');
  process.exit(0);
}

const { SUPABASE_URL, SUPABASE_SERVICE_KEY, KAPSO_API_KEY, KAPSO_BUSINESS_ACCOUNT_ID } = process.env;
if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY || !KAPSO_API_KEY || !KAPSO_BUSINESS_ACCOUNT_ID) {
  console.error('Faltan KAPSO_API_KEY, KAPSO_BUSINESS_ACCOUNT_ID, SUPABASE_URL o SUPABASE_SERVICE_KEY');
  process.exit(1);
}
const META = 'https://api.kapso.ai/meta/whatsapp/v24.0';
const sb = async (ruta, init = {}) => {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${ruta}`, {
    ...init,
    headers: { apikey: SUPABASE_SERVICE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`, 'Content-Type': 'application/json', Prefer: 'return=minimal', ...(init.headers || {}) },
  });
  if (!r.ok) throw new Error(`supabase ${r.status}: ${(await r.text()).slice(0, 300)}`);
  return r.status === 204 || r.status === 201 ? null : r.json();
};

const ya = await sb(`wa_plantillas?select=status&nombre=eq.${PLANTILLA.nombre}&idioma=eq.${PLANTILLA.idioma}`);
if (ya.length) { console.log(`= ${PLANTILLA.nombre}: ya existe (${ya[0].status}), no se vuelve a crear`); process.exit(0); }

const r = await fetch(`${META}/${KAPSO_BUSINESS_ACCOUNT_ID}/message_templates`, {
  method: 'POST', headers: { 'X-API-Key': KAPSO_API_KEY, 'Content-Type': 'application/json' },
  body: JSON.stringify({ name: PLANTILLA.nombre, language: PLANTILLA.idioma, category: PLANTILLA.categoria, components: PLANTILLA.components }),
});
const creada = await r.json().catch(() => ({}));
if (!r.ok) { console.error(`✗ ${PLANTILLA.nombre}: Meta ${r.status} ${JSON.stringify(creada).slice(0, 400)}`); process.exit(1); }

await sb('wa_plantillas', {
  method: 'POST',
  body: JSON.stringify({
    meta_template_id: creada.id ? String(creada.id) : null,
    nombre: PLANTILLA.nombre, idioma: PLANTILLA.idioma, categoria: creada.category || PLANTILLA.categoria,
    cuerpo: CUERPO, header_tipo: 'TEXT', variables: 3, status: creada.status || 'PENDING', status_at: new Date().toISOString(),
    ejemplos: EJEMPLOS, variables_map: ['primer_nombre', 'libre:Agenda', 'libre:Firma'],
    botones: PLANTILLA.components[1].buttons.map((b) => ({ tipo: 'QUICK_REPLY', texto: b.text, url: null, telefono: null })),
    grupo: 'prueba_gratis',
  }),
});
console.log(`✓ ${PLANTILLA.nombre}: ${creada.status || 'PENDING'} (id ${creada.id || '—'}). Al aprobarse, la secuencia de 7 días la usa sola.`);
