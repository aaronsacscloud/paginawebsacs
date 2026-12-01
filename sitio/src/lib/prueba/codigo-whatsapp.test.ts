/**
 * Pruebas de «Mejor mándamelo por WhatsApp»: el código de WhatsApp viaja en la ficha del navegador CIFRADO (no se puede
 * leer ni cambiar) y el simulador crea la cuenta con cualquiera de los dos códigos (con el de WhatsApp, correo por confirmar).
 *
 * Correr:  SACS5_REGISTRO_URL=simulado node --experimental-strip-types src/lib/prueba/codigo-whatsapp.test.ts
 */
import { cifrarCodigo, consentimientoAxo, descifrarCodigo, firmarFicha, leerFicha, llamarSacs5, SIM_TOKEN_CONFIRMAR } from './registro.ts';

let ok = 0; const fallas: string[] = [];
const es = (a: unknown, e: unknown, q: string) => {
  if (JSON.stringify(a) === JSON.stringify(e)) { ok++; return; }
  fallas.push(`${q}\n    esperaba ${JSON.stringify(e)}\n    obtuvo   ${JSON.stringify(a)}`);
};

// ── cifrado del código en la ficha ──
const c1 = cifrarCodigo('654321');
const c2 = cifrarCodigo('654321');
es(descifrarCodigo(c1), '654321', 'se descifra');
es(c1 === c2, false, 'cada cifrado es distinto (IV aleatorio)');
es(c1.includes('654321'), false, 'el código no se ve en la ficha');
const b = Buffer.from(c1, 'base64url'); b[b.length - 1] ^= 1;
es(descifrarCodigo(b.toString('base64url')), null, 'alterado → no se acepta');
es(descifrarCodigo('basura'), null, 'basura → null');
es(descifrarCodigo(undefined), null, 'sin código → null');
const f = leerFicha(firmarFicha({ v: 'sim_0123456789ab', c: null, n: 'Ana', g: 'X', gi: 'ropa', t: '+525520000001', e: 'a@b.mx', x: Date.now() + 60_000, w: c1 }));
es(descifrarCodigo(f?.w), '654321', 'la ficha firmada lo conserva');

// ── simulador: los dos códigos crean la cuenta ──
const ctx = { ip: '127.0.0.1', ua: 'prueba' };
const pide = (correo: string) => llamarSacs5({ accion: 'codigo', nombre: 'Ana', negocio: 'Zapatería', whatsapp: '5520000001', correo, canal_codigo: 'pagina' }, ctx);
const wa = await pide('wa@ejemplo.mx');
const crearWa = await llamarSacs5({ accion: 'crear', verificacion_id: wa.verificacion_id, codigo: wa.codigo, password: 'x-x-x-x-x' }, ctx);
es([crearWa.ok, crearWa.estado, crearWa.canal, crearWa.correo_por_confirmar], [true, 'creada', 'whatsapp', true], 'con el código de WhatsApp: creada, correo por confirmar');
const co = await pide('co@ejemplo.mx');
const crearCo = await llamarSacs5({ accion: 'crear', verificacion_id: co.verificacion_id, codigo: '123456', password: 'x-x-x-x-x' }, ctx);
es([crearCo.ok, crearCo.canal, crearCo.correo_por_confirmar], [true, 'correo', undefined], 'con el código del correo: sin pendiente');
const cl = await pide('cuenta@ejemplo.mx');
const crearCl = await llamarSacs5({ accion: 'crear', verificacion_id: cl.verificacion_id, codigo: cl.codigo, password: 'x-x-x-x-x' }, ctx);
es([crearCl.ok, crearCl.estado, crearCl.motivo], [true, 'revision', undefined], 'por WhatsApp nunca «ya tiene cuenta»');
const conf = await llamarSacs5({ accion: 'confirmar_correo', verificacion_id: wa.verificacion_id, token: SIM_TOKEN_CONFIRMAR }, ctx);
es([conf.ok, conf.ya_confirmado, !!conf.acceso?.magic_link], [true, false, true], 'confirmar: la primera vez da acceso');
const conf2 = await llamarSacs5({ accion: 'confirmar_correo', verificacion_id: wa.verificacion_id, token: SIM_TOKEN_CONFIRMAR }, ctx);
es([conf2.ok, conf2.ya_confirmado, !!conf2.acceso?.magic_link], [true, true, false], 'confirmar otra vez: sin acceso');
const malo = await llamarSacs5({ accion: 'confirmar_correo', verificacion_id: wa.verificacion_id, token: 'cd'.repeat(32) }, ctx);
es(malo.motivo, 'enlace_invalido', 'token malo');
const cuenta = await llamarSacs5({ accion: 'cuenta', tenant_slug: 'porconfirmarana' }, ctx);
es(cuenta.motivo, 'correo_sin_confirmar', 'contratar sin confirmar');

// ── SOP-158532 · casilla «Quiero que AXO me guíe por WhatsApp»: solo un sí explícito liga el WhatsApp ──
es([true, 'true', 'on', '1'].map(consentimientoAxo), [true, true, true, true], 'consentimiento: sí');
es([false, undefined, null, '', 'false', 0, 1, 'si', {}].map(consentimientoAxo), [false, false, false, false, false, false, false, false, false], 'consentimiento: ausente u otro valor es no');

if (fallas.length) { console.error(`✗ ${fallas.length} fallas\n  ` + fallas.join('\n  ')); process.exit(1); }
console.log(`✓ codigo-whatsapp: ${ok} comprobaciones`);
