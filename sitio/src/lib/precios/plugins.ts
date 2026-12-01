// PRECIOS DE PLUGINS — el único lugar donde vive lo que cuesta cada plugin.
//
// Orden del dueño (30-nov-2026): «vamos a meter los precios reales de todo
// dentro de Sacs y que sea más fácil vender los plugins». Lo leen la página
// pública de cada plugin, el catálogo del CRM (/api/crm/arr/plans pisa con esto
// las filas de `plans`), el selector de plugins de la cotización y los accesos
// rápidos del portal de partners. Si un precio cambia, cambia AQUÍ y en ningún
// otro lado.
//
// Todos los precios son en pesos mexicanos, MÁS IVA — la misma convención que
// los planes de AXO (src/data/axo-planes.ts) y que la cotización, que suma el
// IVA encima por omisión.
//
// Un plugin sin entrada aquí NO tiene precio público confirmado por el dueño:
// sigue «a la medida» y se cotiza a mano. No se inventan precios.

/** Cómo se dice el IVA en todo lo que enseña un precio de plugin. */
export const IVA_NOTA = 'más IVA';

/** IVA de México. TODOS los precios de plugins y de AXO son MÁS IVA (dueño, 1-dic-2026) y se enseñan
 *  con su total con IVA al lado: «$700 + IVA al mes ($812 con IVA)». */
export const IVA = 0.16;
/** El precio con IVA, al centavo: 5,460 → 6,333.60. */
export const conIva = (n: number) => Math.round(n * (1 + IVA) * 100) / 100;

/** $5,460 — pesos sin centavos, con comas (lo que se lee en la página). */
export const pesos = (n: number) => '$' + Math.round(n).toLocaleString('en-US');

/** Pesos con centavos solo si los hay: 812 → «$812», 6333.6 → «$6,333.60». */
export const pesosExactos = (n: number) => {
  const c = Math.round(n * 100) / 100;
  const entero = Number.isInteger(c);
  return '$' + c.toLocaleString('en-US', { minimumFractionDigits: entero ? 0 : 2, maximumFractionDigits: 2 });
};

/** «$812 con IVA» del precio antes de IVA. */
export const totalConIva = (n: number) => `${pesosExactos(conIva(n))} con IVA`;

/** La forma única de decir un precio de plugin: «$700 + IVA al mes ($812 con IVA)». `periodo` va tal cual: «al mes», «al año», «por foto». */
export const precioMasIva = (n: number, periodo = '') =>
  `${pesosExactos(n)} + IVA${periodo ? ' ' + periodo : ''} (${totalConIva(n)})`;

/** Descuento del pago anual: el mismo 35 % de los planes (×7.8 = 12 × 0.65). */
export const DESCUENTO_ANUAL = 0.35;

// ─── Staff ───
// «Staff lo vamos a cobrar en $70 pesos por persona en la empresa; si pagan
// anual se da un descuento del 35%; el mínimo de usuarios para su uso son 10
// usuarios: esa es la base de la cobranza y de ahí lo que sea de acuerdo a la
// cantidad de usuarios» (Aaron, 30-nov-2026).
export const STAFF_PRECIO = {
  slug: 'plugin_staff',
  nombre: 'Staff',
  porUsuarioMes: 70,
  minimoUsuarios: 10,
} as const;

export interface CotizaStaff {
  /** Los que el cliente dijo que tiene (limpio: entero ≥ 0). */
  usuarios: number;
  /** Los que se cobran: nunca menos del mínimo. */
  usuariosCobrados: number;
  /** Lo que paga al mes si paga mes a mes. */
  mensual: number;
  /** Doce meses sin descuento: la referencia del ahorro. */
  anualSinDescuento: number;
  /** Lo que paga si paga el año por adelantado (35 % menos). */
  anual: number;
  /** Lo que se ahorra pagando anual. */
  ahorroAnual: number;
  /** El anual dividido entre 12: «te sale en $X al mes». */
  anualPorMes: number;
}

/** El precio de Staff para un número de usuarios. Menos de 10 se cobran 10. */
export function precioStaff(usuarios: number): CotizaStaff {
  const u = Math.max(0, Math.floor(Number(usuarios) || 0));
  const cobrados = Math.max(STAFF_PRECIO.minimoUsuarios, u);
  const mensual = cobrados * STAFF_PRECIO.porUsuarioMes;
  const anualSinDescuento = mensual * 12;
  const anual = Math.round(anualSinDescuento * (1 - DESCUENTO_ANUAL));
  return {
    usuarios: u,
    usuariosCobrados: cobrados,
    mensual,
    anualSinDescuento,
    anual,
    ahorroAnual: anualSinDescuento - anual,
    anualPorMes: Math.round((anual / 12) * 100) / 100,
  };
}

/** Una línea para la cotización: «25 usuarios × $70 al mes (mínimo 10) · anual con 35% de descuento». */
export function detalleStaff(usuarios: number, periodo: 'mensual' | 'anual'): string {
  const c = precioStaff(usuarios);
  const minimo = c.usuarios < STAFF_PRECIO.minimoUsuarios
    ? ` (se cobran ${STAFF_PRECIO.minimoUsuarios}, el mínimo)` : ` (mínimo ${STAFF_PRECIO.minimoUsuarios})`;
  const base = `${c.usuariosCobrados} usuarios × $${STAFF_PRECIO.porUsuarioMes} al mes${minimo}`;
  return periodo === 'anual'
    ? `${base} · pago anual con ${Math.round(DESCUENTO_ANUAL * 100)}% de descuento: ${precioMasIva(c.anual, 'al año')}`
    : `${base}: ${precioMasIva(c.mensual, 'al mes')}`;
}

// ─── Sacs en tu IA · MCP ───
// «El plugin MCP cuesta $14,900 pesos al año» (dueño, 30-nov-2026).
export const MCP_PRECIO = {
  slug: 'plugin_mcp',
  nombre: 'Sacs en tu IA · MCP',
  anual: 14900,
} as const;

// ─── AXO, la IA de Sacs ───
// Presentación «AXO · Planes y habilidades» (nov-2026), páginas 38-40, y la app
// de sacs5 (apps/back-office/src/modules/axo/lib/axo-planes.ts). Precio de
// inauguración; el pago anual lleva 20 % de descuento (NO el 35 % de las
// licencias y de Staff). Usuario extra: $1,500 al mes, en cualquier plan.
export const AXO_DESCUENTO_ANUAL = 0.2;
export const AXO_USUARIO_EXTRA_MES = 1500;

export interface PrecioAxo {
  id: 'axo_starter' | 'axo_pro' | 'axo_super_power' | 'axo_super_power_20x' | 'axo_corporativo_50x';
  /** Como se lee en tablas: «Super Power 20x». */
  corto: string;
  capacidad: string;
  usuarios: number;
  mensual: number;
}

export const AXO_PRECIOS: readonly PrecioAxo[] = [
  { id: 'axo_starter', corto: 'Starter', capacidad: '1x', usuarios: 1, mensual: 1500 },
  { id: 'axo_pro', corto: 'Pro', capacidad: '2x', usuarios: 3, mensual: 3000 },
  { id: 'axo_super_power', corto: 'Super Power', capacidad: '10x', usuarios: 5, mensual: 10500 },
  { id: 'axo_super_power_20x', corto: 'Super Power 20x', capacidad: '20x', usuarios: 5, mensual: 19000 },
  { id: 'axo_corporativo_50x', corto: 'Corporativo 50x', capacidad: '50x', usuarios: 15, mensual: 46000 },
];

/** Anual, lo que equivale al mes y lo que se ahorra, del precio mensual de un plan de AXO. */
export function precioAxo(id: string) {
  const p = AXO_PRECIOS.find((x) => x.id === id);
  if (!p) return null;
  const anual = Math.round(p.mensual * 12 * (1 - AXO_DESCUENTO_ANUAL));
  return { ...p, anual, equivaleMes: Math.round(anual / 12), ahorroAnual: p.mensual * 12 - anual };
}

/** Lo que se paga por uso, aparte del plan de AXO (dueño, 30-nov-2026; voz $10 por llamada completada). `precio` null = se cotiza. */
export interface ExtraAxo { id: string; concepto: string; detalle: string; precio: number | null; unidad: string }
export const AXO_EXTRAS: readonly ExtraAxo[] = [
  { id: 'usuario_extra', concepto: 'Usuario extra', detalle: 'En cualquier plan de paga.', precio: AXO_USUARIO_EXTRA_MES, unidad: 'al mes' },
  { id: 'foto_alta', concepto: 'Foto editada por AXO · alta calidad', detalle: 'Foto de producto lista para tu catálogo y tu tienda en línea.', precio: 3, unidad: 'por foto' },
  { id: 'foto_super_alta', concepto: 'Foto editada por AXO · súper alta calidad', detalle: 'Para portadas, campañas y marketplaces.', precio: 5, unidad: 'por foto' },
  { id: 'voz', concepto: 'Voz', detalle: 'Llamadas de cobranza, confirmación y seguimiento (Super Power 20x y Corporativo 50x).', precio: 10, unidad: 'por llamada completada' },
];


// ─── Catálogo del CRM ───
// Lo que /api/crm/arr/plans pone encima de la fila de `plans`. `porUsuario`
// avisa al editor de cotizaciones que el monto sale de cuántos usuarios tiene.

export interface PrecioCatalogo {
  slug: string;
  nombre: string;
  descripcion: string;
  modalidades: ('mensual' | 'anual' | 'vitalicio')[];
  /** Para un plugin por usuario es el precio del MÍNIMO (10 usuarios). */
  precio_mensual: number | null;
  precio_anual: number | null;
  precio_vitalicio: number | null;
  porUsuario?: { unitarioMes: number; minimo: number };
  /** Cómo se lee el precio en una línea, para los selectores. */
  etiqueta: string;
}

const staffMin = precioStaff(STAFF_PRECIO.minimoUsuarios);

export const PRECIOS_CATALOGO: Record<string, PrecioCatalogo> = {
  [STAFF_PRECIO.slug]: {
    slug: STAFF_PRECIO.slug,
    nombre: 'Plugin Staff',
    descripcion: `Checador, horarios, vacaciones, expedientes, actas y prenómina de tu equipo. ${precioMasIva(STAFF_PRECIO.porUsuarioMes, 'por usuario al mes')}, mínimo ${STAFF_PRECIO.minimoUsuarios} usuarios; pago anual con ${Math.round(DESCUENTO_ANUAL * 100)}% de descuento.`,
    modalidades: ['mensual', 'anual'],
    precio_mensual: staffMin.mensual,
    precio_anual: staffMin.anual,
    precio_vitalicio: null,
    porUsuario: { unitarioMes: STAFF_PRECIO.porUsuarioMes, minimo: STAFF_PRECIO.minimoUsuarios },
    etiqueta: `${precioMasIva(STAFF_PRECIO.porUsuarioMes, 'por usuario al mes')} · mínimo ${STAFF_PRECIO.minimoUsuarios}`,
  },
  [MCP_PRECIO.slug]: {
    slug: MCP_PRECIO.slug,
    nombre: 'Plugin Sacs en tu IA · MCP',
    descripcion: `Conecta tu Sacs a Claude, ChatGPT, Grok y otras IA con un servidor MCP: consultas, reportes y operaciones desde el chat de tu IA. ${precioMasIva(MCP_PRECIO.anual, 'al año')}.`,
    modalidades: ['anual'],
    precio_mensual: null,
    precio_anual: MCP_PRECIO.anual,
    precio_vitalicio: null,
    etiqueta: precioMasIva(MCP_PRECIO.anual, 'al año'),
  },
};

/** El precio de catálogo de un plugin por su slug, o null si no tiene precio fijado. */
export function precioDePlugin(slug?: string | null): PrecioCatalogo | null {
  return PRECIOS_CATALOGO[String(slug || '')] || null;
}

/**
 * Pone los precios de aquí encima de las filas del catálogo del CRM. Las filas
 * que no tienen precio fijado pasan tal cual. Si el plugin con precio no tiene
 * fila todavía (MCP antes de su alta en `plans`), se agrega sin `id` para que
 * se pueda cotizar; `agregarFaltantes` en false lo evita (Configuración, que
 * edita filas reales).
 */
export function aplicaPreciosPlugins<T extends Record<string, any>>(filas: T[], agregarFaltantes = true): T[] {
  const vistos = new Set<string>();
  const out = filas.map((f) => {
    const p = precioDePlugin(f.slug);
    if (!p) return f;
    vistos.add(p.slug);
    return {
      ...f,
      precio_mensual: p.precio_mensual,
      precio_anual: p.precio_anual,
      precio_vitalicio: p.precio_vitalicio,
      modalidades: p.modalidades,
      a_la_medida: false,
      descripcion: p.descripcion,
      por_usuario: p.porUsuario || null,
      precio_etiqueta: p.etiqueta,
      precio_en_codigo: true,
    };
  });
  if (agregarFaltantes) {
    for (const p of Object.values(PRECIOS_CATALOGO)) {
      if (vistos.has(p.slug)) continue;
      out.push({
        slug: p.slug, nombre: p.nombre, descripcion: p.descripcion, categoria: 'plugin',
        precio_mensual: p.precio_mensual, precio_anual: p.precio_anual, precio_vitalicio: p.precio_vitalicio,
        modalidades: p.modalidades, a_la_medida: false, activo: true, orden: 999,
        por_usuario: p.porUsuario || null, precio_etiqueta: p.etiqueta, precio_en_codigo: true,
      } as unknown as T);
    }
  }
  return out;
}

/** El monto de un renglón de plugin en la cotización (lo que se cobra en el periodo). */
export function montoPlugin(slug: string, periodo: 'mensual' | 'anual' | 'vitalicio' | 'unico', usuarios?: number): number | null {
  const p = precioDePlugin(slug);
  if (!p) return null;
  if (p.porUsuario) {
    const c = precioStaff(usuarios ?? p.porUsuario.minimo);
    return periodo === 'anual' ? c.anual : periodo === 'mensual' ? c.mensual : null;
  }
  const v = periodo === 'anual' ? p.precio_anual : periodo === 'mensual' ? p.precio_mensual : p.precio_vitalicio;
  return v ?? null;
}
