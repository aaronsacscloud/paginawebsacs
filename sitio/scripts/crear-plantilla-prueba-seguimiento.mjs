// PLANTILLA «prueba_seguimiento_v1» (SOP-158532 · 30-nov-2026) — seguimiento de la prueba de 7 días con la llamada de 30 min.
//
// Aaron (30-nov-2026): la llamada de seguimiento es de 30 minutos, con link de agenda del CRM. Las genéricas aprobadas que
// usaba la secuencia (ti_seguimiento_marketing_v1, ti_cierre_marketing_v1) dicen «15 minutos» en su texto fijo, así que
// esta es la propia: la usan los pasos 3, 5, 7, 8 y 13 de lib/prueba/secuencia-7dias.ts y, mientras Meta no la apruebe,
// cada paso cae a su genérica (`entrada.solo_aprobadas`).
//
// {{1}} = primer nombre · {{2}} = el mensaje del paso (firmado por Fernanda) · {{3}} = link de agenda (/agendar/demo).
// El cuerpo no termina en variable (Meta lo rechaza).
//
//   KAPSO_API_KEY=… KAPSO_BUSINESS_ACCOUNT_ID=… SUPABASE_URL=… SUPABASE_SERVICE_KEY=… \
//     node scripts/crear-plantilla-prueba-seguimiento.mjs            # muestra lo que mandaría (no envía)
//   … node scripts/crear-plantilla-prueba-seguimiento.mjs --enviar   # la crea en Meta y la registra (lo decide Aaron)
//
// Por omisión NO envía nada a Meta: hay que pedirlo con --enviar a propósito.
const ENVIAR = process.argv.includes('--enviar');

const CUERPO = 'Hola {{1}}, {{2}}\n\n'
  + 'Si te ayuda, lo vemos juntos en una llamada de 30 minutos con tus propios productos. Aparta el horario que te acomode aquí: {{3}}\n\n'
  + 'O si prefieres, respóndeme por aquí.';
const EJEMPLOS = ['Lucía', 'soy Fernanda, de ventas de Sacscloud. Vas en el día 3 con 2 de 5 pasos listos.', 'https://www.sacscloud.com/agendar/demo'];

const PLANTILLA = {
  nombre: 'prueba_seguimiento_v1',
  idioma: 'es_MX',
  categoria: 'MARKETING',
  components: [
    { type: 'BODY', text: CUERPO, example: { body_text: [EJEMPLOS] } },
  ],
};

if (!ENVIAR) {
  console.log('Modo revisión (sin --enviar): esto es lo que se mandaría a Meta.\n');
  console.log(JSON.stringify({ name: PLANTILLA.nombre, language: PLANTILLA.idioma, category: PLANTILLA.categoria, components: PLANTILLA.components }, null, 2));
  console.log('\nY se registraría en wa_plantillas con variables_map [primer_nombre, libre:Mensaje, libre:Agenda], grupo \'prueba_gratis\'.');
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
    ejemplos: EJEMPLOS, variables_map: ['primer_nombre', 'libre:Mensaje', 'libre:Agenda'],
    botones: null,
    grupo: 'prueba_gratis',
  }),
});
console.log(`✓ ${PLANTILLA.nombre}: ${creada.status || 'PENDING'} (id ${creada.id || '—'}). Al aprobarse, los pasos de seguimiento de la secuencia de 7 días la usan solos.`);
