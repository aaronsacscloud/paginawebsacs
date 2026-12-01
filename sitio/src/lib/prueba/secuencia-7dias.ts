/**
 * SECUENCIA «Prueba gratis · 7 días» (SOP-158532, lote 4) — la definición y sus reglas, en un solo archivo PURO.
 *
 * Por qué es puro (sin Supabase, sin Kapso): lo importan tres caminos y los tres tienen que decir lo mismo:
 *   1. el motor de secuencias (`pages/api/cron/leads-cadencia.ts`) para decidir si un paso toca HOY;
 *   2. `scripts/prueba-7dias-sql.ts`, que genera el SQL que da de alta la secuencia, sus pasos y sus correos;
 *   3. `scripts/simular-prueba-7dias.ts`, que simula la semana con fechas falsas y pinta la línea de tiempo.
 *
 * Cómo se cuelga del motor que ya existe (no es un motor nuevo):
 *   · ancla `prueba_inicio` (la sella iniciarPrueba): día 1 del motor = día 0 de la prueba;
 *   · `entrada.incluir_fuentes: ['prueba_gratis_web']`: solo los que se registraron solos en la página;
 *   · `entrada.avance: 'sacs5'`: el motor le pide a sacs5 el avance REAL de cada cuenta (edge registro-prueba, acción
 *     `avance`) y con eso evalúa `entrada.pasos_cond[orden]` — la condición de cada paso — y corta si ya convirtió;
 *   · `entrada.solo_aprobadas`: un WhatsApp cuya plantilla aún no está APROBADA cae a su genérica (prueba_terminada_v1
 *     → ti_seguimiento_marketing_v1) en vez de quedarse reintentando.
 * Los pasos 7 a 11 no dependen del día sino de los días que le QUEDAN y de si ya venció: si el lote 3 le da 7 días más,
 * «te quedan 2 días», «mañana termina» y «tu prueba terminó» se recorren solos al nuevo fin.
 *
 * Desde la guía de AXO (SOP-158532, 1-dic): solo quedan los CORREOS comerciales del fin de la prueba (ver PASOS_7DIAS).
 *
 * Interruptor: la secuencia nace con `activa = false` (crm_secuencias). Se prende desde la pantalla de Secuencias del CRM
 * (o con el UPDATE del SQL) cuando sacs5 ya responda la acción `avance`. Sin avance, los pasos con condición NO salen.
 */

export const NOMBRE_SECUENCIA_7 = 'Prueba gratis · 7 días';
export const NOMBRE_SECUENCIA_14 = 'Prueba gratis · 14 días';
export const FUENTE_PRUEBA_WEB = 'prueba_gratis_web';
export const FIRMA = 'Fernanda, del área de ventas de Sacscloud';
export const APP_URL = 'https://sacs5.sacscloud.com';
/**
 * «Contratar» SIEMPRE dentro de la sesión (Aaron, 30-nov-2026: «que no me saque de ahí»): abre sacs5 y ahí mismo el modal
 * de planes y pago. Sin sesión, el login de sacs5 lo deja en el mismo modal al entrar. /contratar de la página queda solo
 * como respaldo.
 */
export const CONTRATAR_URL = `${APP_URL}/?contratar=1`;
/** Llamada de 30 min (Aaron, 30-nov-2026): «Demo personalizada» del CRM (event_types slug `demo`, 30 min, Google Meet). */
export const AGENDA_URL = 'https://www.sacscloud.com/agendar/demo';
/** Plantilla propia de seguimiento con la llamada de 30 min y el link de agenda en {{3}}. Mientras Meta no la apruebe, cada
 *  paso cae a su genérica (`solo_aprobadas`): las genéricas viejas dicen «15 minutos» en su texto fijo. */
export const PLANTILLA_SEGUIMIENTO = 'prueba_seguimiento_v1';
export const WA_VENTAS = '525593027234';

/** El avance de una cuenta, tal como lo devuelve sacs5 (`admin.svc_prueba_avance`). */
export type Avance = {
  tenant_slug: string;
  negocio?: string | null;
  giro?: string | null;
  estado_prueba: 'activa' | 'vencida' | 'convertida';
  prueba_inicio?: string;
  prueba_fin?: string;
  dia: number;
  dias_restantes: number;
  termina_hoy?: boolean;
  entro: boolean;
  ultimo_acceso?: string | null;
  pasos: { venta: boolean; productos: boolean; ticket: boolean; equipo: boolean; corte: boolean };
  pasos_hechos: number;
  pasos_total: number;
  ventas: number;
  productos_propios: number;
  mensajes_con_axo: number;
  ritmo: 'buen_ritmo' | 'lenta' | 'atorada' | 'vencida' | 'convertida';
};

/** La condición de un paso. Todas las que estén puestas se tienen que cumplir. */
export type Condicion = {
  /** Hora de CDMX desde la que sale (p. ej. 16 = «en la tarde»). */
  desde_hora?: number;
  /** Último día del motor en que todavía tiene sentido; después se salta para siempre. */
  hasta_dia?: number;
  /** Solo si todavía no ha entrado a su cuenta. */
  no_entro?: boolean;
  /** Solo si ese paso de «Tu tienda lista» sigue pendiente. */
  paso_pendiente?: keyof Avance['pasos'];
  /** Solo con uno de estos ritmos. */
  ritmo_en?: Avance['ritmo'][];
  /** Solo cuando le quedan exactamente N días (sigue al fin real aunque se extienda). */
  dias_restantes?: number;
  /** activa | vencida. */
  estado?: 'activa' | 'vencida';
  /** Vencida hace al menos N días. */
  vencida_hace_min?: number;
};

export type Paso = {
  orden: number;
  /** Día del MOTOR (1 = el día que nació la cuenta). El paso no sale antes de este día. */
  dia: number;
  canal: 'correo' | 'wa';
  /** Correo: nombre en email_templates. WhatsApp: nombre en wa_plantillas. */
  plantilla: string;
  /** WhatsApp: la APROBADA que sale si `plantilla` todavía no lo está. */
  generica?: string;
  /** WhatsApp: con qué se llena {{1}}..{{n}} (campos de variables-plantilla o `texto:` con {{variables}} del avance). */
  wa_mapa?: string[];
  /** WhatsApp: el mismo mapa para la genérica (si tiene otras variables). */
  wa_mapa_generica?: string[];
  cond?: Condicion;
  /** Para leer la línea de tiempo. */
  que: string;
};


/**
 * Guía de 7 días con AXO (SOP-158532, Aaron 30-nov/1-dic): la bienvenida, los empujones y los temas de cada día los manda AXO
 * DESDE SACS5 (WhatsApp del número de AXO + correo + aviso dentro del sistema, remitente «AXO de Sacs», según el avance real
 * de cada tema). Por eso aquí:
 *   · salieron TODOS los WhatsApp de Fernanda (antes órdenes 2, 3, 5, 7, 8, 10 y 13: bienvenida, «no has entrado», llamada si va
 *     atorado, te quedan 2 días, mañana termina, terminó y cierre). Dos mensajes por WhatsApp el mismo día confundían, y el
 *     número de ventas es el mismo que el de AXO;
 *   · salieron los correos que enseñan el tema del día (órdenes 1, 4 y 6);
 *   · quedan solo los correos COMERCIALES del fin de la prueba. Conservan su número de orden para no mover a quien ya esté en la
 *     secuencia. Si mañana vuelve un WhatsApp de ventas, que sea desde la guía de AXO (sacs5), no desde aquí.
 */
export const PASOS_7DIAS: Paso[] = [
  { orden: 9, dia: 7, canal: 'correo', plantilla: 'Prueba gratis 7 días (6) — Mañana termina tu prueba',
    cond: { estado: 'activa', dias_restantes: 1 },
    que: 'Mañana termina (correo)' },
  { orden: 11, dia: 8, canal: 'correo', plantilla: 'Prueba gratis 7 días (7) — Tu prueba terminó',
    cond: { estado: 'vencida' },
    que: 'Tu prueba terminó (correo con los 3 caminos)' },
  { orden: 12, dia: 10, canal: 'correo', plantilla: 'Prueba gratis 7 días (9) — Tu cuenta sigue guardada',
    cond: { estado: 'vencida', vencida_hace_min: 2 },
    que: 'Seguimiento suave (día 9)' },
];

/** Lo que va en crm_secuencias. Corte: 7 + 7 de extensión + 8 de seguimiento. */
export const SECUENCIA_7DIAS = {
  nombre: NOMBRE_SECUENCIA_7,
  descripcion:
    'Prueba gratis automática de 7 días (registro en la página, cuenta en sacs5). Solo los correos comerciales del fin de la '
    + 'prueba (mañana termina, terminó, sigue guardada). La bienvenida y la guía diaria las manda AXO desde sacs5. Firma Fernanda '
    + 'de ventas. Corta sola si contrató.',
  activa: false,
  corte_dias: 23,
  objetivo: 'convertido',
  dias_envio: [1, 2, 3, 4, 5, 6, 7],
  hora_inicio: 9,
  hora_fin: 20,
  entrada: {
    ancla: 'prueba_inicio',
    lifecycle: ['prueba_gratis'],
    estatus: ['nuevo', 'contactado', 'respondio', 'agendado', 'sin_respuesta'],
    incluir_fuentes: [FUENTE_PRUEBA_WEB],
    avance: 'sacs5',
    solo_aprobadas: true,
    // los correos salen como «Fernanda de Sacs» (corto: Gmail cortaba «Sacscloud») (mismo dominio verificado del inquilino; si no, el del inquilino)
    remitente_nombre: 'Fernanda de Sacs',
    remitente_email: 'fernanda@news.sacscloud.com',
    salir_al_convertir: true,
    pasos_cond: Object.fromEntries(
      PASOS_7DIAS.filter((p) => p.cond || p.wa_mapa).map((p) => [String(p.orden), {
        ...(p.cond ? { si: p.cond } : {}),
        ...(p.wa_mapa ? { wa_mapa: p.wa_mapa } : {}),
        ...(p.wa_mapa_generica ? { wa_mapa_generica: p.wa_mapa_generica } : {}),
      }]),
    ),
  },
};

// ── Reglas ───────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Lo que el motor sabe al evaluar un paso. */
export type Momento = { dias: number; horaCdmx: number; avance: Avance | null; ahora?: Date };

/** Días desde que venció (0 el día que venció). */
export function diasVencida(a: Avance, ahora = new Date()): number {
  if (!a.prueba_fin) return 0;
  return Math.max(0, Math.floor((ahora.getTime() - Date.parse(a.prueba_fin)) / 86_400_000));
}

/**
 * ¿Sale este paso ahora? Devuelve `true`, o el motivo por el que NO (para la bitácora y la simulación).
 * Sin avance de sacs5, un paso que lo necesita NO sale (mejor callar que mandar «no has entrado» a quien ya entró).
 */
export function evaluaCondicion(cond: Condicion | null | undefined, m: Momento): true | string {
  if (!cond) return true;
  if (cond.hasta_dia != null && m.dias > cond.hasta_dia) return 'ya_paso_su_dia';
  if (cond.desde_hora != null && m.horaCdmx < cond.desde_hora) return `antes_de_las_${cond.desde_hora}`;
  const pideAvance = cond.no_entro || cond.paso_pendiente || cond.ritmo_en || cond.dias_restantes != null || cond.estado || cond.vencida_hace_min != null;
  if (!pideAvance) return true;
  const a = m.avance;
  if (!a) return 'sin_avance_de_sacs5';
  if (a.estado_prueba === 'convertida') return 'ya_contrato';
  if (cond.no_entro && a.entro) return 'ya_entro';
  if (cond.paso_pendiente && a.pasos?.[cond.paso_pendiente]) return `ya_hizo_${cond.paso_pendiente}`;
  if (cond.ritmo_en && !cond.ritmo_en.includes(a.ritmo)) return `ritmo_${a.ritmo}`;
  if (cond.estado && a.estado_prueba !== cond.estado) return `prueba_${a.estado_prueba}`;
  if (cond.dias_restantes != null && a.dias_restantes !== cond.dias_restantes) return `le_quedan_${a.dias_restantes}`;
  if (cond.vencida_hace_min != null && diasVencida(a, m.ahora) < cond.vencida_hace_min) return `vencida_hace_${diasVencida(a, m.ahora)}`;
  return true;
}

/** Salida total de la secuencia por el avance de sacs5 (la de «pagó licencia» del CRM sigue aparte). */
export function salidaPorAvance(a: Avance | null): string | null {
  return a?.estado_prueba === 'convertida' ? 'convertido' : null;
}

/** El caso del giro para el correo del día 4 (sin inventar clientes: cómo lo usa un negocio así). */
export function casoGiro(giro?: string | null): { titulo: string; texto: string; pasos: string[] } {
  const g = String(giro || '').toLowerCase();
  if (/zapat|calzad|tenis|bota|western|vaquer/.test(g)) return {
    titulo: 'Así lo usa una zapatería',
    texto: 'En calzado el problema casi nunca es vender: es saber qué número te queda de cada modelo sin ir a la bodega.',
    pasos: ['Cada modelo con sus números (22, 22.5, 23…) y su existencia por número.', 'En el punto de venta eliges el número y la existencia baja sola.', 'Pídele a AXO «qué números se me están acabando» y te arma la lista para resurtir.'],
  };
  if (/joyer|bolsa|accesor|piel|óptic|optic/.test(g)) return {
    titulo: 'Así lo usa una joyería o tienda de accesorios',
    texto: 'Con piezas de valor lo que más pesa es saber dónde está cada una y cuánto te dejó.',
    pasos: ['Cada pieza con su costo y su precio: el margen sale solo en cada venta.', 'Apartados y pagos parciales sin libreta.', 'Pídele a AXO «qué piezas llevan más de 60 días sin venderse» para moverlas.'],
  };
  return {
    titulo: 'Así lo usa una tienda de ropa',
    texto: 'En ropa una blusa no es un producto: son todas sus tallas y colores, y cada una se vende distinto.',
    pasos: ['Un modelo con su matriz de tallas y colores, y la existencia de cada combinación.', 'En caja eliges talla y color; el inventario de esa combinación baja solo.', 'Pídele a AXO «qué tallas se agotaron esta semana» y te dice qué resurtir.'],
  };
}

/** Variables que el motor le agrega al correo y a los textos de WhatsApp de esta secuencia. */
export function contextoPrueba(c: { prueba_cuenta?: string | null; giro?: string | null }, a: Avance | null): Record<string, string> {
  const caso = casoGiro(a?.giro || c.giro);
  const wa = (t: string) => `https://wa.me/${WA_VENTAS}?text=${encodeURIComponent(t)}`;
  return {
    link_app: APP_URL,
    link_contratar: CONTRATAR_URL,
    link_agenda: AGENDA_URL,
    cuenta: String(a?.tenant_slug || c.prueba_cuenta || ''),
    pasos_hechos: String(a?.pasos_hechos ?? 0),
    dias_restantes: String(a?.dias_restantes ?? ''),
    caso_titulo: caso.titulo,
    caso_texto: caso.texto,
    caso_1: caso.pasos[0], caso_2: caso.pasos[1], caso_3: caso.pasos[2],
    wa_fernanda: wa('Hola Fernanda, tengo una duda de mi prueba de Sacs'),
    wa_mas_dias: wa('Hola Fernanda, terminó mi prueba de Sacs y quiero pedir 7 días más'),
    wa_contratar: wa('Hola Fernanda, terminó mi prueba de Sacs y quiero contratar'),
  };
}

/** Sustituye {{variable}} en un texto de WhatsApp (sin respaldo: si falta, cadena vacía). */
export function interpolarTexto(t: string, ctx: Record<string, string>): string {
  return t.replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/gi, (_m, k) => ctx[String(k).toLowerCase()] ?? '');
}

/** El mapa de variables de un paso de WhatsApp ya con los `texto:` interpolados. */
export function mapaWa(mapa: string[] | undefined, ctx: Record<string, string>): string[] | undefined {
  return mapa?.map((x) => (x.startsWith('texto:') ? `texto:${interpolarTexto(x.slice(6), ctx)}` : x));
}
