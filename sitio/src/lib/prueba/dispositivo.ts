/**
 * PRUEBA GRATIS EN EL TELÉFONO (SOP-158532, orden de Aaron 30-nov): «cuando llega directo de la página web pero en móvil, al
 * registrarse debe redirigirlo a mobile.sacscloud.com si está en un teléfono; si está en tableta, la misma versión web».
 *
 * Teléfono → la app del teléfono (mobile.sacscloud.com). Tableta (iPad, Android sin «Mobile») y computadora → la web
 * (sacs5.sacscloud.com). Todo detrás de PRUEBA_MOVIL_REDIRECT=1 (apagado por omisión) hasta que la app móvil esté publicada.
 *
 * Sin imports: lo usan el servidor (API de registro, Nav en el build) y el navegador (formulario y botones de entrar).
 */

export const URL_MOVIL = 'https://mobile.sacscloud.com';
export const URL_WEB = 'https://sacs5.sacscloud.com';

export type Pista = 'telefono' | 'tableta' | 'computadora';
export type Destino = 'web' | 'movil';

const ENV = (k: string): string => {
  const v = (typeof process !== 'undefined' ? process.env?.[k] : undefined) ?? ((import.meta as any).env?.[k]);
  return String(v ?? '').trim();
};

/** ¿Está prendido el envío a la app del teléfono? (PRUEBA_MOVIL_REDIRECT=1). */
export const movilRedirectActivo = (): boolean => ENV('PRUEBA_MOVIL_REDIRECT') === '1';

/**
 * Lo que dice el navegador de sí mismo: `null` = no se sabe. iPad (también el que se anuncia como Mac: eso solo lo sabe
 * el navegador por `maxTouchPoints`) y Android sin «Mobile» son tabletas.
 */
export function tipoPorUA(ua: string | null | undefined): Pista | null {
  const u = String(ua || '');
  if (!u) return null;
  if (/iPad|Tablet|PlayBook|Silk|Kindle/i.test(u)) return 'tableta';
  if (/iPhone|iPod|Windows Phone|IEMobile|BlackBerry|Opera Mini/i.test(u)) return 'telefono';
  if (/Android/i.test(u)) return /Mobile/i.test(u) ? 'telefono' : 'tableta';
  if (/Mobi/i.test(u)) return 'telefono';
  if (/Windows NT|Macintosh|X11|Linux x86_64|CrOS/i.test(u)) return 'computadora';
  return null;
}

const pistaValida = (v: unknown): Pista | null =>
  v === 'telefono' || v === 'tableta' || v === 'computadora' ? v : null;

/**
 * ¿Es un teléfono? Manda, en orden:
 *  1. La persona eligió «¿Estás en computadora? Abrir versión web» → pista `computadora`: web, sin discutir.
 *  2. Client Hint `Sec-CH-UA-Mobile` (Chrome/Edge en Android y escritorio): `?1` teléfono, `?0` no (las tabletas Android
 *     mandan `?0`).
 *  3. El user-agent (Safari/Firefox no mandan Client Hints).
 *  4. Si nada de lo anterior decide, la pista del navegador (ancho y puntero, ver `pistaDelNavegador`).
 * Además, si el UA dice computadora pero el navegador dice tableta (iPad que se anuncia como Mac), es tableta.
 */
export function esTelefono(op: { chMobile?: string | null; ua?: string | null; pista?: unknown }): boolean {
  const pista = pistaValida(op.pista);
  if (pista === 'computadora' || pista === 'tableta') return false;
  const ch = String(op.chMobile || '').trim();
  if (ch === '?1') return true;
  if (ch === '?0') return false;
  const porUa = tipoPorUA(op.ua);
  if (porUa) return porUa === 'telefono';
  return pista === 'telefono';
}

/** A dónde entra quien se acaba de registrar. Con el interruptor apagado, siempre la web (como hoy). */
export function destinoDe(request: Request, pista: unknown, activo = movilRedirectActivo()): Destino {
  if (!activo) return 'web';
  return esTelefono({
    chMobile: request.headers.get('sec-ch-ua-mobile'),
    ua: request.headers.get('user-agent'),
    pista,
  })
    ? 'movil'
    : 'web';
}

/**
 * La pista del navegador (solo en el navegador). iPadOS se anuncia como Mac: se reconoce por la pantalla táctil. Un
 * teléfono: puntero grueso y el lado corto de la pantalla menor a 600 px.
 */
export function pistaDelNavegador(): Pista {
  try {
    const nav = navigator as Navigator & { userAgentData?: { mobile?: boolean } };
    const ua = nav.userAgent || '';
    const touch = (nav.maxTouchPoints || 0) > 1;
    if (/Macintosh/.test(ua) && touch) return 'tableta';
    const porUa = tipoPorUA(ua);
    if (nav.userAgentData?.mobile === true) return 'telefono';
    if (porUa === 'telefono' || porUa === 'tableta') return porUa;
    const corto = Math.min(screen.width || 0, screen.height || 0);
    const grueso = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    if (grueso && corto > 0 && corto < 600) return 'telefono';
    if (grueso && corto >= 600) return 'tableta';
    return 'computadora';
  } catch {
    return 'computadora';
  }
}

/* El destino viaja con la llamada sin cambiar el tipo `Ctx` de registro.ts: se cuelga del objeto de esa petición. */
const destinos = new WeakMap<object, Destino>();
export function anotarDestino(ctx: object, destino: Destino): void {
  destinos.set(ctx, destino);
}
/** Lo que se agrega al cuerpo de `crear` para sacs5 (`destino`, lista fija). Sin anotar = web (no se manda nada). */
export function destinoParaSacs5(ctx: object): { destino?: Destino } {
  return destinos.get(ctx) === 'movil' ? { destino: 'movil' } : {};
}
