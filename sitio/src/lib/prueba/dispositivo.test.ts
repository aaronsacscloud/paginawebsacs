/**
 * Pruebas de «prueba gratis en el teléfono»: teléfono → mobile.sacscloud.com; tableta y computadora → la web.
 *
 * Correr:  node --experimental-strip-types src/lib/prueba/dispositivo.test.ts
 */
import { anotarDestino, destinoDe, destinoParaSacs5, esTelefono, tipoPorUA } from './dispositivo.ts';

let ok = 0; const fallas: string[] = [];
const es = (a: unknown, e: unknown, q: string) => {
  if (JSON.stringify(a) === JSON.stringify(e)) { ok++; return; }
  fallas.push(`${q}\n    esperaba ${JSON.stringify(e)}\n    obtuvo   ${JSON.stringify(a)}`);
};

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const ANDROID_TEL = 'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const ANDROID_TAB = 'Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const IPAD = 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';
const WIN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

es(tipoPorUA(IPHONE), 'telefono', 'iPhone');
es(tipoPorUA(ANDROID_TEL), 'telefono', 'Android con Mobile');
es(tipoPorUA(ANDROID_TAB), 'tableta', 'Android sin Mobile = tableta');
es(tipoPorUA(IPAD), 'tableta', 'iPad (aunque diga Mobile/)');
es(tipoPorUA(MAC), 'computadora', 'Mac');
es(tipoPorUA(WIN), 'computadora', 'Windows');
es(tipoPorUA(''), null, 'sin UA');

es(esTelefono({ ua: IPHONE }), true, 'iPhone → teléfono');
es(esTelefono({ ua: IPAD }), false, 'iPad → web');
es(esTelefono({ ua: ANDROID_TAB, chMobile: '?0' }), false, 'tableta Android con CH ?0 → web');
es(esTelefono({ ua: ANDROID_TEL, chMobile: '?1' }), true, 'Android teléfono con CH ?1');
es(esTelefono({ ua: WIN, chMobile: '?1' }), true, 'el Client Hint manda sobre el UA');
es(esTelefono({ ua: MAC, pista: 'tableta' }), false, 'iPad que se anuncia como Mac (pista del navegador) → web');
es(esTelefono({ ua: IPHONE, pista: 'computadora' }), false, '«Abrir versión web» manda');
es(esTelefono({ ua: '', pista: 'telefono' }), true, 'sin UA: decide la pista');
es(esTelefono({ ua: '', pista: 'xx' }), false, 'pista desconocida no cuenta');

const req = (ua: string, ch?: string) => new Request('https://www.sacscloud.com/api/prueba/registro', { headers: { 'user-agent': ua, ...(ch ? { 'sec-ch-ua-mobile': ch } : {}) } });
es(destinoDe(req(IPHONE), 'telefono', false), 'web', 'interruptor apagado → siempre web');
es(destinoDe(req(IPHONE), 'telefono', true), 'movil', 'iPhone con interruptor → móvil');
es(destinoDe(req(IPAD), 'tableta', true), 'web', 'iPad con interruptor → web');
es(destinoDe(req(WIN), 'computadora', true), 'web', 'computadora → web');
es(destinoDe(req(IPHONE), 'computadora', true), 'web', 'eligió versión web desde el teléfono');

const ctx = {};
es(destinoParaSacs5(ctx), {}, 'sin anotar no se manda destino');
anotarDestino(ctx, 'movil');
es(destinoParaSacs5(ctx), { destino: 'movil' }, 'anotado móvil');
const ctx2 = {}; anotarDestino(ctx2, 'web');
es(destinoParaSacs5(ctx2), {}, 'web = como siempre (no se manda)');

if (fallas.length) { console.error(`✗ ${fallas.length} fallas\n  ` + fallas.join('\n  ')); process.exit(1); }
console.log(`✓ dispositivo: ${ok} comprobaciones`);
