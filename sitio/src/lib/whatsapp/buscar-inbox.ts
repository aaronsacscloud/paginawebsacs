/**
 * La búsqueda del Inbox: qué filas entran y en qué orden.
 *
 * Reporte del dueño (30-nov-2026): «no me funciona el buscador en el inbox».
 * El servidor sí filtraba, pero de una forma que en pantalla se leía como si
 * no hiciera nada:
 *
 *  1. Buscaba el texto COMO PEDAZO en todo el historial de mensajes. «Ana»
 *     encontraba «semana», «mañana» y «ventana»: 170 de 541 conversaciones.
 *     «Sol» traía 107 y ninguna se llamaba Sol.
 *  2. Y las devolvía por fecha, como sin búsqueda. Las primeras filas eran
 *     las mismas de antes de buscar; las que de verdad se llamaban Ana
 *     quedaban en el lugar 30 o más abajo. Escribías y la lista no cambiaba.
 *  3. «Godinez» no encontraba a «Godínez»: los acentos contaban.
 *  4. Cualquier par de dígitos («55») entraba por teléfono a cientos de filas.
 *
 * La regla ahora: busca por INICIO DE PALABRA (el historial también, con
 * `\m` en la base), sin acentos, y ordena por qué tan buena es la
 * coincidencia — primero el nombre, luego el último mensaje, al final el
 * historial—, respetando el orden de fecha dentro de cada grupo.
 */

export const sinAcentos = (s: unknown) =>
  String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** ¿Alguna palabra de `texto` empieza con `q`? (los dos sin acentos). */
export function empiezaPalabra(texto: unknown, q: string): boolean {
  const t = sinAcentos(texto);
  if (!q || !t) return false;
  let i = t.indexOf(q);
  while (i !== -1) {
    if (i === 0 || !/[a-z0-9ñ]/.test(t[i - 1])) return true;
    i = t.indexOf(q, i + 1);
  }
  return false;
}

/** Lo que se busca como teléfono: solo si el texto es de dígitos (con +,
 *  espacios o guiones) y trae al menos 4. «55» no es un teléfono. */
export function digitosDeBusqueda(search: string): string {
  if (/[a-zñáéíóú]/i.test(search)) return '';
  const d = search.replace(/\D/g, '');
  return d.length >= 4 ? d : '';
}

/** Patrón para el historial en la base (`imatch`): inicio de palabra. Se
 *  quedan solo letras, dígitos y espacios: lo demás no se puede mandar dentro
 *  del filtro `or=(…)` de PostgREST sin escaparlo. Vacío = no buscar. */
export function patronHistorial(search: string): string {
  const limpio = String(search || '').toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();
  return limpio.length >= 2 ? `\\m${limpio}` : '';
}

/**
 * Nivel de coincidencia de una fila (menor = mejor), o null si no entra.
 *   0 · una palabra del nombre empieza con lo buscado, o el teléfono lo trae
 *   1 · una palabra de la empresa empieza así, o el correo empieza así
 *   2 · nombre, empresa o correo lo traen en medio (solo con 4 letras o más:
 *       con menos, «ana» entra por «cabañas» y por «Alazanas»)
 *   3 · el último mensaje tiene una palabra que empieza así
 *   4 · algún mensaje del historial (lo dice `enHistorial`)
 */
export function nivelCoincidencia(c: any, search: string, enHistorial: boolean, telNormalizado = ''): number | null {
  const q = sinAcentos(search).trim().replace(/\s+/g, ' ');
  if (!q) return 0;
  const nombre = c?.contacto?.nombre, empresa = c?.empresa?.nombre, correo = c?.contacto?.email;
  const tel = digitosDeBusqueda(search);
  if (tel) {
    const suyo = String(c?.telefono || '').replace(/\D/g, '');
    const alterno = telNormalizado.replace(/\D/g, '');
    if (suyo.includes(tel) || (alterno.length >= 4 && suyo.includes(alterno))) return 0;
  }
  if (empiezaPalabra(nombre, q)) return 0;
  if (empiezaPalabra(empresa, q) || sinAcentos(correo).startsWith(q)) return 1;
  if (q.length >= 4 && [nombre, empresa, correo].some(x => sinAcentos(x).includes(q))) return 2;
  if (empiezaPalabra(c?.ultimo_mensaje_texto, q)) return 3;
  if (enHistorial) return 4;
  return null;
}

/** Filtra y ordena por nivel. El orden previo (fecha, A-Z…) se conserva
 *  dentro de cada nivel porque `sort` es estable. */
export function filtrarPorBusqueda<T>(lista: T[], search: string, enHistorial: (c: T) => boolean, telNormalizado = ''): T[] {
  const conNivel: Array<{ c: T; n: number }> = [];
  for (const c of lista) {
    const n = nivelCoincidencia(c, search, enHistorial(c), telNormalizado);
    if (n != null) conNivel.push({ c, n });
  }
  return conNivel.sort((a, b) => a.n - b.n).map(x => x.c);
}
