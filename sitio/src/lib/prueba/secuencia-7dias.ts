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

const T = (s: string) => `texto:${s}`;
const SOY = 'soy Fernanda, del área de ventas de Sacscloud.';

export const PASOS_7DIAS: Paso[] = [
  { orden: 1, dia: 1, canal: 'correo', plantilla: 'Prueba gratis 7 días (0) — Tu cuenta está lista',
    que: 'Bienvenida: tu cuenta está lista, entra a sacs5, AXO ilimitado 7 días' },
  { orden: 2, dia: 1, canal: 'wa', plantilla: 'prueba_lista_v1',
    wa_mapa: ['primer_nombre', T('Fernanda, del área de ventas'), T(APP_URL)],
    que: 'Bienvenida por WhatsApp con el link de la cuenta' },
  { orden: 3, dia: 2, canal: 'wa', plantilla: PLANTILLA_SEGUIMIENTO, generica: 'ti_seguimiento_marketing_v1',
    wa_mapa: ['primer_nombre', T(`${SOY} Vi que todavía no entras a tu prueba: tu cuenta ya tiene sucursal, caja y productos de ejemplo. Entra en ${APP_URL} con tu correo y AXO te guía paso a paso.`), T(AGENDA_URL)],
    wa_mapa_generica: ['primer_nombre', T(`${SOY} Vi que todavía no entras a tu prueba: tu cuenta ya tiene sucursal, caja y productos de ejemplo. Entra en ${APP_URL} con tu correo y AXO te guía paso a paso.`)],
    cond: { no_entro: true, desde_hora: 16, hasta_dia: 2 },
    que: 'Día 1 en la tarde, solo si no ha entrado' },
  { orden: 4, dia: 3, canal: 'correo', plantilla: 'Prueba gratis 7 días (2) — Sube tus productos con AXO',
    cond: { paso_pendiente: 'productos', hasta_dia: 4 },
    que: 'Sube tus productos con AXO (si aún no tiene 5 propios)' },
  { orden: 5, dia: 4, canal: 'wa', plantilla: PLANTILLA_SEGUIMIENTO, generica: 'ti_seguimiento_utility_v1',
    wa_mapa: ['primer_nombre', T(`${SOY} Vas en el día 3 de tu prueba con {{pasos_hechos}} de 5 pasos listos. Lo que falta lo dejamos listo juntos.`), T(AGENDA_URL)],
    // Genérica: la de «utility» porque no trae duración fija (la de marketing dice «15 minutos» y aquí se ofrece la de 30).
    wa_mapa_generica: ['primer_nombre', T(`Soy Fernanda, del área de ventas. Vas en el día 3 de tu prueba con {{pasos_hechos}} de 5 pasos listos; lo que falta lo dejamos listo juntos en una llamada de 30 minutos. Aparta tu horario aquí: ${AGENDA_URL}`)],
    cond: { ritmo_en: ['atorada', 'lenta'], hasta_dia: 5 },
    que: 'Si va atorado: llamada de 30 minutos con link de agenda' },
  { orden: 6, dia: 5, canal: 'correo', plantilla: 'Prueba gratis 7 días (4) — Así lo usa un negocio como el tuyo',
    que: 'Caso de su giro' },
  { orden: 7, dia: 6, canal: 'wa', plantilla: PLANTILLA_SEGUIMIENTO, generica: 'ti_seguimiento_marketing_v1',
    wa_mapa: ['primer_nombre', T(`${SOY} Te quedan 2 días de prueba y llevas {{pasos_hechos}} de 5 pasos. Si algo te falta, lo terminamos contigo antes de que se acabe.`), T(AGENDA_URL)],
    wa_mapa_generica: ['primer_nombre', T(`${SOY} Te quedan 2 días de prueba y llevas {{pasos_hechos}} de 5 pasos. Si algo te falta, lo terminamos contigo antes de que se acabe.`)],
    cond: { estado: 'activa', dias_restantes: 2 },
    que: 'Te quedan 2 días (la barra de días ya lo dice dentro de sacs5)' },
  { orden: 8, dia: 7, canal: 'wa', plantilla: PLANTILLA_SEGUIMIENTO, generica: 'ti_seguimiento_marketing_v1',
    wa_mapa: ['primer_nombre', T(`${SOY} Mañana termina tu prueba de Sacs. Todo lo que cargaste se queda guardado; si quieres seguir, contratas desde tu cuenta en ${CONTRATAR_URL} o te ayudo a elegir tu plan hoy mismo.`), T(AGENDA_URL)],
    wa_mapa_generica: ['primer_nombre', T(`${SOY} Mañana termina tu prueba de Sacs. Todo lo que cargaste se queda guardado; si quieres seguir, contratas desde tu cuenta en ${CONTRATAR_URL} o te ayudo a elegir tu plan hoy mismo.`)],
    cond: { estado: 'activa', dias_restantes: 1 },
    que: 'Mañana termina (WhatsApp)' },
  { orden: 9, dia: 7, canal: 'correo', plantilla: 'Prueba gratis 7 días (6) — Mañana termina tu prueba',
    cond: { estado: 'activa', dias_restantes: 1 },
    que: 'Mañana termina (correo)' },
  { orden: 10, dia: 8, canal: 'wa', plantilla: 'prueba_terminada_v1', generica: 'ti_seguimiento_marketing_v1',
    wa_mapa: ['primer_nombre', T(AGENDA_URL), T(FIRMA)],
    wa_mapa_generica: ['primer_nombre', T(`${SOY} Tu prueba de 7 días terminó y tu cuenta queda en pausa con todo guardado. Puedes contratar desde tu cuenta en ${CONTRATAR_URL}, pedirme 7 días más o platicarlo conmigo por aquí.`)],
    cond: { estado: 'vencida' },
    que: 'Tu prueba terminó: contratar / 7 días más / hablar con Fernanda (WhatsApp)' },
  { orden: 11, dia: 8, canal: 'correo', plantilla: 'Prueba gratis 7 días (7) — Tu prueba terminó',
    cond: { estado: 'vencida' },
    que: 'Tu prueba terminó (correo con los 3 caminos)' },
  { orden: 12, dia: 10, canal: 'correo', plantilla: 'Prueba gratis 7 días (9) — Tu cuenta sigue guardada',
    cond: { estado: 'vencida', vencida_hace_min: 2 },
    que: 'Seguimiento suave (día 9)' },
  { orden: 13, dia: 15, canal: 'wa', plantilla: PLANTILLA_SEGUIMIENTO, generica: 'ti_cierre_marketing_v1',
    wa_mapa: ['primer_nombre', T(`${SOY} Tu cuenta de prueba sigue guardada con todo lo que cargaste, por si quieres retomarla.`), T(AGENDA_URL)],
    wa_mapa_generica: ['primer_nombre', T(`${SOY} Tu cuenta de prueba sigue guardada con todo lo que cargaste, por si quieres retomarla.`)],
    cond: { estado: 'vencida', vencida_hace_min: 7 },
    que: 'Seguimiento suave y cierre (día 14)' },
];

/** Lo que va en crm_secuencias. Corte: 7 + 7 de extensión + 8 de seguimiento. */
export const SECUENCIA_7DIAS = {
  nombre: NOMBRE_SECUENCIA_7,
  descripcion:
    'Prueba gratis automática de 7 días (registro en la página, cuenta en sacs5). Bienvenida, empujones solo si hace falta '
    + 'según el avance REAL de la cuenta (entró, pasos x/5, ritmo), aviso de fin y seguimiento suave. Firma Fernanda de ventas. '
    + 'Corta sola si contrató o ya hizo el paso.',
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
