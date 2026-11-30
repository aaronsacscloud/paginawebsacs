/**
 * La búsqueda del Inbox (reporte del dueño, 30-nov-2026: «no me funciona el
 * buscador»). Casos sacados de lo que medimos en la bandeja real.
 *
 * Correr:  node --experimental-strip-types src/lib/whatsapp/buscar-inbox.test.ts
 */
import { empiezaPalabra, digitosDeBusqueda, patronHistorial, nivelCoincidencia, filtrarPorBusqueda } from './buscar-inbox.ts';

let ok = 0; const fallas: string[] = [];
const es = (dado: unknown, esperado: unknown, porque: string) => {
  if (JSON.stringify(dado) === JSON.stringify(esperado)) { ok++; return; }
  fallas.push(`${porque}\n      esperaba ${JSON.stringify(esperado)}, salió ${JSON.stringify(dado)}`);
};
const fila = (nombre: string, extra: any = {}) => ({ id: nombre, contacto: { nombre }, telefono: extra.tel || '+520000000000', ultimo_mensaje_texto: extra.ultimo || '', empresa: extra.empresa ? { nombre: extra.empresa } : null });

// Inicio de palabra: «Ana» no es «semana».
es(empiezaPalabra('Nos vemos la semana que entra', 'ana'), false, '«ana» dentro de «semana» no cuenta');
es(empiezaPalabra('Ana Lucía', 'ana'), true, 'nombre que empieza con lo buscado');
es(empiezaPalabra('María Ana', 'ana'), true, 'segunda palabra');
es(empiezaPalabra('María Concepción Godínez', 'godinez'), true, 'sin acentos: Godinez encuentra Godínez');

// Teléfono: solo con 4 dígitos o más, y nunca si trae letras.
es(digitosDeBusqueda('55'), '', '«55» no es teléfono');
es(digitosDeBusqueda('+52 487 110 6958'), '524871106958', 'teléfono con formato');
es(digitosDeBusqueda('Juan 2024'), '', 'texto con números no busca por teléfono');

// Patrón para la base.
es(patronHistorial('Ana'), '\\mana', 'patrón de inicio de palabra');
es(patronHistorial('precio, (urgente)'), '\\mprecio urgente', 'sin comas ni paréntesis (rompen el or= de PostgREST)');
es(patronHistorial('a'), '', 'una letra no busca en el historial');

// Niveles.
es(nivelCoincidencia(fila('Ana Pérez'), 'ana', false), 0, 'nombre empieza → nivel 0');
es(nivelCoincidencia(fila('Mariana'), 'ana', false), null, '«ana» (3 letras) en medio de «Mariana» no entra: es ruido');
es(nivelCoincidencia(fila('Alan cabañas'), 'ana', false), null, '«cabañas» sin acento trae «ana»: tampoco');
es(nivelCoincidencia(fila('Mariana'), 'iana', false), 2, 'con 4 letras o más sí entra lo que va en medio → nivel 2');
es(nivelCoincidencia(fila('Luis', { empresa: 'Ana Boutique' }), 'ana', false), 1, 'empresa → nivel 1, detrás del nombre');
es(nivelCoincidencia(fila('Luis', { ultimo: 'Ana me pasó tu número' }), 'ana', false), 3, 'último mensaje → nivel 3');
es(nivelCoincidencia(fila('Luis', { ultimo: 'hasta la semana' }), 'ana', false), null, '«semana» en el último mensaje NO entra');
es(nivelCoincidencia(fila('Luis'), 'ana', true), 4, 'historial → nivel 4');
es(nivelCoincidencia(fila('X', { tel: '+524871106958' }), '487 110 6958', false), 0, 'teléfono con espacios');
es(nivelCoincidencia(fila('X', { tel: '+525555555555' }), '55', false), null, '«55» no entra por teléfono');
es(nivelCoincidencia(fila('WhatsApp 2527', { empresa: 'Tortillerías El Progreso' }), 'tortillerias', false), 1, 'empresa sin acento');

// Orden: lo buscado arriba aunque sea más viejo; fecha dentro de cada nivel.
const lista = [fila('Manuel', { ultimo: 'la semana' }), fila('Luis'), fila('Pedro', { empresa: 'Ana Boutique' }), fila('Ana Vieja'), fila('Ana Nueva')];
// La lista llega ya por fecha (la más nueva primero): dentro de cada nivel ese orden se respeta.
es(filtrarPorBusqueda(lista, 'Ana', c => c.id === 'Luis').map(c => c.id), ['Ana Vieja', 'Ana Nueva', 'Pedro', 'Luis'], 'nombre primero, luego empresa, luego historial; «semana» fuera');

if (fallas.length) { console.error(`✗ ${fallas.length} fallas (${ok} bien)\n  - ` + fallas.join('\n  - ')); process.exit(1); }
console.log(`✓ buscar-inbox: ${ok} casos`);
