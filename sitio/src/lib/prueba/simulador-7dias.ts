/**
 * Simulador de la secuencia «Prueba gratis · 7 días» con fechas falsas (SOP-158532, lote 4). PURO: no toca la base ni
 * manda nada. Recorre el reloj hora por hora como el cron (leads-cadencia corre cada hora) con las MISMAS reglas que usa
 * el motor para esta secuencia: día desde `prueba_inicio`, ventana de horas, un correo y un WhatsApp por día, paso no
 * marcado si su condición no se cumple (se vuelve a evaluar), salida al convertir y corte.
 */
import { PASOS_7DIAS, SECUENCIA_7DIAS, evaluaCondicion, salidaPorAvance, contextoPrueba, mapaWa, type Avance, type Paso } from './secuencia-7dias';

export type Envio = { cuando: Date; diaMotor: number; paso: Paso; canal: 'correo' | 'wa'; plantilla: string; valores?: string[] };
export type Resultado = { envios: Envio[]; salida: { cuando: Date; motivo: string } | null };

/** Hora de CDMX (UTC-6, sin horario de verano). */
const horaCdmx = (d: Date) => new Date(d.getTime() - 6 * 3600e3).getUTCHours();
const diaCdmx = (d: Date) => new Date(d.getTime() - 6 * 3600e3).toISOString().slice(0, 10);

export function simular(o: {
  inicio: Date;
  avanceEn: (t: Date) => Avance | null;
  contacto: { nombre: string; giro?: string | null; prueba_cuenta: string };
  /** Plantillas de WhatsApp aprobadas (las demás caen a su genérica). */
  aprobadas: Set<string>;
}): Resultado {
  const s = SECUENCIA_7DIAS;
  const enviados = new Set<number>();
  const envios: Envio[] = [];
  const hoy: Record<string, { correo?: boolean; wa?: boolean }> = {};
  // la primera corrida es la hora en punto siguiente al alta
  let t = new Date(Math.ceil(o.inicio.getTime() / 3600e3) * 3600e3);
  const fin = new Date(o.inicio.getTime() + (s.corte_dias + 2) * 86400e3);
  for (; t < fin; t = new Date(t.getTime() + 3600e3)) {
    const dias = Math.floor((t.getTime() - o.inicio.getTime()) / 86400e3) + 1;
    const a = o.avanceEn(t);
    const motivo = salidaPorAvance(a) || (dias > s.corte_dias ? 'corte' : null);
    if (motivo) return { envios, salida: { cuando: t, motivo } };
    const h = horaCdmx(t);
    if (h < s.hora_inicio || h >= s.hora_fin) continue;
    const dk = diaCdmx(t);
    const cupo = (hoy[dk] = hoy[dk] || {});
    let correoHecho = false, waHecho = false;
    for (const p of PASOS_7DIAS) {
      if (p.dia > dias || enviados.has(p.orden)) continue;
      if (evaluaCondicion(p.cond, { dias, horaCdmx: h, avance: a, ahora: t }) !== true) continue;
      if (p.canal === 'correo' && (correoHecho || cupo.correo)) continue;
      if (p.canal === 'wa' && (waHecho || cupo.wa)) continue;
      let plantilla = p.plantilla;
      let mapa = p.wa_mapa;
      if (p.canal === 'wa' && !o.aprobadas.has(plantilla)) {
        if (!p.generica || !o.aprobadas.has(p.generica)) continue;
        plantilla = p.generica;
        mapa = p.wa_mapa_generica || p.wa_mapa;
      }
      const ctx = contextoPrueba({ prueba_cuenta: o.contacto.prueba_cuenta, giro: o.contacto.giro }, a);
      const valores = p.canal === 'wa'
        ? (mapaWa(mapa, ctx) || []).map((x) => (x === 'primer_nombre' ? o.contacto.nombre.split(/\s+/)[0] : x.replace(/^texto:/, '')))
        : undefined;
      envios.push({ cuando: t, diaMotor: dias, paso: p, canal: p.canal, plantilla, valores });
      enviados.add(p.orden);
      if (p.canal === 'correo') { correoHecho = true; cupo.correo = true; } else { waHecho = true; cupo.wa = true; }
    }
  }
  return { envios, salida: null };
}

/** Avance armado a mano para una simulación: lo que importa a las condiciones. */
export function avanceFalso(inicio: Date, t: Date, o: {
  entraDesdeDia?: number; pasosPorDia?: number[]; convierteDia?: number; extiendeDias?: number; slug?: string; giro?: string;
}): Avance {
  const dia = Math.floor((t.getTime() - inicio.getTime()) / 86400e3);
  const finMs = inicio.getTime() + (7 + (o.extiendeDias || 0)) * 86400e3;
  const convertida = o.convierteDia != null && dia >= o.convierteDia;
  const vencida = !convertida && t.getTime() >= finMs;
  const hechos = Math.min(5, (o.pasosPorDia || [])[Math.min(dia, (o.pasosPorDia || []).length - 1)] ?? 0);
  const entro = o.entraDesdeDia != null && dia >= o.entraDesdeDia;
  const restan = Math.max(0, Math.ceil((finMs - t.getTime()) / 86400e3));
  const ritmo: Avance['ritmo'] = convertida ? 'convertida' : vencida ? 'vencida'
    : (dia >= 1 && !entro) || (dia >= 2 && hechos === 0) ? 'atorada'
    : entro && hechos >= Math.floor(dia * 5 / 7) ? 'buen_ritmo' : 'lenta';
  return {
    tenant_slug: o.slug || 'zapateriapasofirme', negocio: 'Zapatería Paso Firme', giro: o.giro || 'zapaterias',
    estado_prueba: convertida ? 'convertida' : vencida ? 'vencida' : 'activa',
    prueba_inicio: inicio.toISOString(), prueba_fin: new Date(finMs).toISOString(),
    dia, dias_restantes: restan, termina_hoy: false, entro, ultimo_acceso: entro ? t.toISOString() : null,
    pasos: { venta: hechos >= 1, productos: hechos >= 2, ticket: hechos >= 3, equipo: hechos >= 4, corte: hechos >= 5 },
    pasos_hechos: hechos, pasos_total: 5, ventas: hechos >= 1 ? 3 : 0, productos_propios: hechos >= 2 ? 8 : 0,
    mensajes_con_axo: entro ? 6 * (dia + 1) : 0, ritmo,
  };
}
