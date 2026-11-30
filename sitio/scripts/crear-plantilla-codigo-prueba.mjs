// PLANTILLA DE AUTENTICACIÓN «codigo_prueba_sacs» (30-nov-2026).
//
// La usa /api/prueba/registro para mandar por WhatsApp el código de 6 números
// de la PRUEBA GRATIS AUTOMÁTICA (lib/prueba/crm.ts → codigoPorWhatsApp).
// Mientras no esté APROBADA en `wa_plantillas`, el código cae a correo solo.
//
// Categoría AUTHENTICATION: el texto lo pone Meta («*123456* es tu código de
// verificación. Por tu seguridad, no lo compartas.» + «Este código caduca en
// 10 minutos.») y lleva el botón «Copiar código». No admite texto propio ni
// nombre de quien escribe; por eso no lleva firma.
//
// Se envía con enviarPlantilla(tel, 'codigo_prueba_sacs', 'es_MX', [], { otp }).
//
//   KAPSO_API_KEY=… KAPSO_BUSINESS_ACCOUNT_ID=… SUPABASE_URL=… SUPABASE_SERVICE_KEY=… \
//     node scripts/crear-plantilla-codigo-prueba.mjs            # muestra lo que mandaría (no envía)
//   … node scripts/crear-plantilla-codigo-prueba.mjs --enviar   # la crea en Meta y la registra
//
// Por omisión NO envía nada a Meta: hay que pedirlo con --enviar a propósito.
const ENVIAR = process.argv.includes('--enviar');

const PLANTILLA = {
  nombre: 'codigo_prueba_sacs',
  idioma: 'es_MX',
  categoria: 'AUTHENTICATION',
  expiraMin: 10,
  components: [
    { type: 'BODY', add_security_recommendation: true },
    { type: 'FOOTER', code_expiration_minutes: 10 },
    { type: 'BUTTONS', buttons: [{ type: 'OTP', otp_type: 'COPY_CODE', text: 'Copiar código' }] },
  ],
  // Lo que se guarda en wa_plantillas.cuerpo para pintarla en el CRM (Meta pone el texto real).
  cuerpo: '*{{1}}* es tu código de verificación. Por tu seguridad, no lo compartas.',
};

if (!ENVIAR) {
  console.log('Modo revisión (sin --enviar): esto es lo que se mandaría a Meta.\n');
  console.log(JSON.stringify({ name: PLANTILLA.nombre, language: PLANTILLA.idioma, category: PLANTILLA.categoria, components: PLANTILLA.components }, null, 2));
  console.log('\nY se registraría en wa_plantillas con tipo_especial=\'otp\', grupo=\'prueba_gratis\'.');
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
    cuerpo: PLANTILLA.cuerpo, footer: `Este código caduca en ${PLANTILLA.expiraMin} minutos.`,
    header_tipo: 'TEXT', variables: 1, status: creada.status || 'PENDING', status_at: new Date().toISOString(),
    ejemplos: ['123456'], variables_map: ['libre:Código'], grupo: 'prueba_gratis', tipo_especial: 'otp',
  }),
});
console.log(`✓ ${PLANTILLA.nombre}: ${creada.status || 'PENDING'} (id ${creada.id || '—'}). Cuando Meta la apruebe, la sincronización de plantillas la marca APPROVED y el registro empieza a usarla.`);
