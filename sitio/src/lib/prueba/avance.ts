/**
 * El avance REAL de las cuentas de prueba, leído de sacs5 (SOP-158532, lote 4).
 *
 * Lo pide el motor de secuencias para la «Prueba gratis · 7 días»: ¿entró?, ¿cuántos de los 5 pasos lleva?, ¿va atorada?,
 * ¿cuántos días le quedan?, ¿ya contrató? Es la acción `avance` de la edge `registro-prueba` de sacs5 (misma URL y mismo
 * secreto que el registro: SACS5_REGISTRO_URL + REGISTRO_PRUEBA_SECRET). Contrato: sacs5
 * docs/prueba-gratis/contrato-registro.md, «Acción avance».
 *
 * Falla CERRADO: si sacs5 no contesta, devuelve `null` y el motor no manda ningún paso que dependa del avance (mejor callar
 * que decirle «no has entrado» a quien ya entró). En modo simulado (SACS5_REGISTRO_URL=simulado) contesta un avance fijo.
 */
import { config } from './registro';
import type { Avance } from './secuencia-7dias';

export async function avanceDeCuentas(slugs: string[], timeoutMs = 15_000): Promise<Map<string, Avance> | null> {
  const lista = [...new Set(slugs.filter((s) => /^[a-z0-9][a-z0-9-]{0,62}$/.test(String(s || ''))))];
  const mapa = new Map<string, Avance>();
  if (!lista.length) return mapa;
  const cfg = config();
  if (cfg.simulado) {
    for (const s of lista) mapa.set(s, avanceSimulado(s));
    return mapa;
  }
  if (!cfg.url || !cfg.secreto) {
    console.error('[prueba-avance] falta SACS5_REGISTRO_URL o REGISTRO_PRUEBA_SECRET');
    return null;
  }
  try {
    for (let i = 0; i < lista.length; i += 200) {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), timeoutMs);
      try {
        const r = await fetch(cfg.url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-registro-secret': cfg.secreto },
          body: JSON.stringify({ accion: 'avance', tenant_slugs: lista.slice(i, i + 200) }),
          signal: ctrl.signal,
        });
        const j: any = await r.json().catch(() => null);
        if (!r.ok || !j?.ok || !Array.isArray(j.cuentas)) {
          console.error('[prueba-avance] sacs5 respondió', r.status, j?.motivo || '');
          return null;
        }
        for (const c of j.cuentas) if (c?.tenant_slug) mapa.set(String(c.tenant_slug), c as Avance);
      } finally {
        clearTimeout(t);
      }
    }
    return mapa;
  } catch (e: any) {
    console.error('[prueba-avance] sacs5 no respondió:', e?.message || e);
    return null;
  }
}

/** Avance fijo para el modo simulado: día 2, entró, 1 de 5 pasos, lenta. */
export function avanceSimulado(slug: string): Avance {
  const inicio = new Date(Date.now() - 2 * 86_400_000);
  return {
    tenant_slug: slug, negocio: slug, giro: null, estado_prueba: 'activa',
    prueba_inicio: inicio.toISOString(), prueba_fin: new Date(inicio.getTime() + 7 * 86_400_000).toISOString(),
    dia: 2, dias_restantes: 5, termina_hoy: false, entro: true, ultimo_acceso: new Date().toISOString(),
    pasos: { venta: true, productos: false, ticket: false, equipo: false, corte: false },
    pasos_hechos: 1, pasos_total: 5, ventas: 1, productos_propios: 0, mensajes_con_axo: 4, ritmo: 'lenta',
  };
}
