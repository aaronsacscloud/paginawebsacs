// Ficha del lead.
//
// Misma arquitectura que la del cliente —un cajón sobre la lista, con su X y
// sus pestañas— y, desde ahora, también sus mismas REGLAS. Se apartaba de las
// cuatro y por eso se sentía otra cosa:
//
//   1. La primera pestaña es "quién es", no un revoltijo. Abría en un "Resumen"
//      que mezclaba etapa, evaluación, prueba, agenda, atribución y actividad.
//   2. Nada se dibuja FUERA de las pestañas. La tarjeta Etapa estaba suelta y
//      salía igual en Cotizaciones, en Reuniones y en Señales.
//   3. El contorno dice si se toca: morado lo que se captura, azul lo que solo
//      se mira porque se calcula solo. Estaba al revés en media ficha.
//   4. El secundario es MORADO. El azul es el tercer acento que la ficha del
//      cliente ya se quitó por competir con el color del sistema.
//
// La ruta —llegó → contactado → demo → cotizado → cliente— sigue mandando, pero
// ahora vive en Seguimiento, que es su pestaña. Un lead rara vez se enfría por
// falta de interés; se enfría porque nadie supo cuál era el siguiente paso.
import { useEffect, useMemo, useState } from 'react';
import { lifecycleDe } from '../../../lib/crm/lifecycle';
import { ORIGENES, GRUPOS_ORIGEN, origenDe, origenDeRegistro } from '../../../lib/crm/origenes';
import { minutaLlena, normalizaEstado, siguientes } from '../../../lib/crm/reuniones';
import ReporteLead from './ReporteLead';
import MinutaLead from './MinutaLead';
import CuentaSacs from './CuentaSacs';
import Cargando, { Corazones } from './ui/Cargando';
import SenalesContacto from './email/SenalesContacto';
import { useIsMobile, useDrawerHistory } from '../../../lib/ui/mobile';
import ActionSheet from './ui/ActionSheet';
import { etapaDeLead, siguientePaso as pasoDeEtapa, ETAPA_LABEL, type Etapa } from '../../../lib/crm/lead-etapa';
import { pintaEstatus } from '../../../lib/crm/estatus-lead';
import { agendaDeEtapa, SLUGS_DE_LEAD } from '../../../lib/crm/lead-agenda';
import { HISTORIAL_ETIQUETA } from '../../../lib/crm/lead-historial';
import { CANALES, RESULTADOS, resultadoDe, tipoActividad, tituloToque, quienLoHizo, esRuido, MEDIOS_FUERA, medioFuera, esFueraCrm, type Canal } from '../../../lib/crm/lead-toques';
import { confirmar } from '../../../lib/ui/confirmar';

const fmtDate = (d?: string | null) => d ? new Date(String(d).slice(0, 10) + 'T12:00:00').toLocaleDateString('es-MX', { day: '2-digit', month: 'short' }).replace(/\./g, '').replace('-', ' ') : '';
const fmtLargo = (d?: string | null) => d ? new Date(String(d).slice(0, 10) + 'T12:00:00').toLocaleDateString('es-MX', { day: 'numeric', month: 'long' }) : '';
const dias = (d?: string | null) => d ? Math.floor((Date.now() - Date.parse(d)) / 86400000) : null;
const hoy = () => new Date().toISOString().slice(0, 10);
/* A NUESTRA bandeja, no a wa.me.
 *
 * El botón abría WhatsApp Web, que escribe desde el teléfono personal de quien
 * le dio clic: el mensaje no queda en el hilo del CRM, no lo ve el equipo y no
 * cuenta como toque. Y en un contacto recién agregado ni siquiera se podía
 * empezar la conversación desde el inbox, porque sin conversación previa no
 * salía en la búsqueda — parecía que el contacto no estaba.
 *
 * `wa_nuevo=1` le dice al inbox que, si no hay hilo todavía, lo arranque con
 * plantilla en vez de dejar una búsqueda vacía. Una conversación nueva no tiene
 * ventana de 24 h: la plantilla es la única forma de abrirla. */
/** El link de "Cotizar", con lo que el CRM ya sabe.
 *  Llevaba SOLO el nombre de la empresa, así que el formulario abría con correo
 *  y WhatsApp vacíos — y esos dos campos rebotaban la cotización ya capturada.
 *  Pedir dos veces un dato que ya está es lo que hacía perder el trabajo. */
const urlCotizar = (c: any) => {
  const q = new URLSearchParams({ nueva: '1' });
  if (c?.companies?.nombre) q.set('empresa', c.companies.nombre);
  const nom = [c?.nombre, c?.apellido].filter(Boolean).join(' ').trim();
  if (nom) q.set('contacto', nom);
  if (c?.email) q.set('email', c.email);
  const tel = c?.whatsapp || c?.telefono;
  if (tel) q.set('whatsapp', tel);
  // Directo al CRM: Revenue vive dentro desde que se unificaron, y pasar por
  // /admin/revenue es un salto de más.
  q.set('tab', 'cotizaciones');
  return '/admin/crm?' + q.toString();
};

const waLink = (p?: string | null) => p
  ? `/admin/crm?tab=whatsapp&wa_nuevo=1&wa_search=${encodeURIComponent(String(p).replace(/[^\d+]/g, ''))}`
  : '';

const D = {
  overlay: { position: 'fixed' as const, inset: 0, background: 'rgba(0,0,0,.42)', zIndex: 900 },
  // El mismo ancho que la ficha del cliente. A 940 la ficha del lead era la
  // única angosta de la app, y con dos columnas de campos se apretaba igual.
  panel: { position: 'fixed' as const, top: 0, right: 0, bottom: 0, width: 'min(1240px, 97vw)', background: '#fafafa', zIndex: 901, overflowY: 'auto' as const, boxShadow: '-12px 0 40px rgba(0,0,0,.18)' },
  head: { position: 'sticky' as const, top: 0, zIndex: 5, background: '#fff', borderBottom: '1px solid #ececec', padding: '16px 22px 0' },
  tab: (act: boolean) => ({
    flexShrink: 0, minHeight: 42, padding: '9px 15px', border: 'none',
    background: act ? '#EEECFE' : 'transparent', borderRadius: act ? '9px 9px 0 0' : 0,
    borderBottom: act ? '2px solid #9B8CFA' : '2px solid transparent',
    color: act ? '#5B4BD6' : '#666', cursor: 'pointer', fontWeight: act ? 800 : 500,
    fontSize: '0.83rem', whiteSpace: 'nowrap' as const, marginBottom: -1, fontFamily: 'inherit',
  }) as const,
  body: { padding: '18px 22px 40px' } as const,
  // Morado = se captura y se gestiona. Azul = solo se mira, se calcula solo.
  // Es la regla de la ficha del cliente; el color contesta "¿esto se toca?"
  // antes de leer una palabra.
  cardM: { background: '#fff', border: '1.5px solid #ddd6fb', borderRadius: 12, padding: '15px 16px', marginBottom: 14 } as const,
  cardA: { background: '#fff', border: '1.5px solid #cfe0fa', borderRadius: 12, padding: '15px 16px', marginBottom: 14 } as const,
  // Título en negro: el contorno ya dice si se captura; teñirlo también eran
  // dos señales para lo mismo.
  h: { fontSize: '0.64rem', fontWeight: 800, color: '#1a1a1a', textTransform: 'uppercase' as const, letterSpacing: '0.9px', marginBottom: 11, display: 'flex', alignItems: 'center', gap: 8 } as const,
  hr: { marginLeft: 'auto', fontSize: '0.66rem', fontWeight: 500, textTransform: 'none' as const, letterSpacing: 0, color: '#a5a2af' } as const,
  fl: { fontSize: '0.62rem', fontWeight: 800, color: '#a5a2af', textTransform: 'uppercase' as const, letterSpacing: '.05em', marginBottom: 3 } as const,
  fi: { border: '1.5px solid #e4dffb', borderRadius: 9, padding: '7px 10px', fontSize: '0.78rem', background: '#fdfcff', width: '100%', boxSizing: 'border-box' as const, fontFamily: 'inherit', outline: 'none' } as const,
  btnP: { border: 'none', borderRadius: 9, padding: '7px 13px', background: '#9B8CFA', color: '#fff', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', textDecoration: 'none' } as const,
  /* Secundario: fondo blanco, BORDE y LETRA morados — igual que en la ficha del
     cliente. Estaba en azul, que es el tercer acento que allá ya se quitó por
     competir con el color del sistema. */
  btnA: { border: '1.5px solid #9B8CFA', borderRadius: 9, padding: '6px 12px', background: '#fff', fontSize: '0.74rem', fontWeight: 700, color: '#5B4BD6', cursor: 'pointer', fontFamily: 'inherit', textDecoration: 'none' } as const,
  /* Gris: para lo que no es acción de venta (cancelar, cerrar, "otro tipo"). */
  btnG: { border: '1px solid #ddd', borderRadius: 9, padding: '6px 12px', background: '#fff', fontSize: '0.74rem', fontWeight: 600, color: '#333', cursor: 'pointer', fontFamily: 'inherit', textDecoration: 'none' } as const,
  btnW: { border: '1.5px solid #cdeadd', borderRadius: 9, padding: '6px 12px', background: '#EAF8F2', fontSize: '0.74rem', fontWeight: 700, color: '#1E8A63', cursor: 'pointer', fontFamily: 'inherit', textDecoration: 'none' } as const,
  chip: (bg: string, fg: string) => ({ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.7rem', fontWeight: 700, background: bg, color: fg, borderRadius: 20, padding: '3px 10px' }) as const,
};

// El mismo catálogo de puestos que en la ficha del cliente. En texto libre, el
// mismo puesto acaba como "Dueño", "dueño" y "propietario", y después no se
// puede filtrar ni saber con quién se está hablando.
const ROLES = ['Dueño', 'Gerente', 'Facturación', 'Sistemas', 'Compras', 'Otro'];

// El mismo catálogo de giro que la ficha del cliente. Se lee de las propiedades
// del CRM para no tener dos listas que se separen con el tiempo; el subgiro
// depende del giro y sus opciones vienen del padre.
function useGiros() {
  const [g, setG] = useState<{ giros: any[]; subs: Record<string, any[]> }>({ giros: [], subs: {} });
  useEffect(() => {
    fetch('/api/crm/propiedades?entidad=company').then(r => r.json()).then((j: any) => {
      const l = j.data || j.propiedades || [];
      const giro = l.find((x: any) => x.key === 'giro_negocio');
      const sub = l.find((x: any) => x.key === 'subgiro');
      setG({ giros: giro?.opciones || [], subs: sub?.opciones_por_padre || {} });
    }).catch(() => {});
  }, []);
  return g;
}

/* Del catálogo COMPARTIDO. Este mapa tenía cinco de las nueve etapas y caía
   en `|| ETAPAS.lead`: la pastilla junto al nombre pintaba «Nuevo» a un lead
   descalificado. El mismo bug que tenía la tabla, en la ficha. */
const ETAPA_DE = (id?: string | null) => {
  const e = lifecycleDe(id);
  if (e) return { l: e.label, bg: e.bg, fg: e.fg };
  return { l: id ? String(id) : '—', bg: '#f4f4f6', fg: '#6B7280' };
};

/* Colores de la etapa DEDUCIDA, la de la ruta.
 *
 * La pastilla del encabezado salía de `lifecycle_stage`, que es una columna
 * capturada y se queda vieja: un lead con dos cotizaciones encima seguía
 * anunciándose como "Nuevo" mientras la ruta lo tenía en Cotizado y la agenda
 * ya le ofrecía la reunión de cotización. Tres lugares contando tres historias
 * del mismo lead. Ahora los tres leen lo mismo. */
const COLOR_ETAPA: Record<Etapa, { bg: string; fg: string }> = {
  nuevo: { bg: '#f4f4f6', fg: '#6B7280' },
  contactado: { bg: '#EEECFE', fg: '#5B4BD6' },
  calificado: { bg: '#EEECFE', fg: '#5B4BD6' },
  agendado: { bg: '#E3EDFD', fg: '#2C5FC4' },
  demo_hecha: { bg: '#E3EDFD', fg: '#2C5FC4' },
  cotizado: { bg: '#FFF4E5', fg: '#9a6a10' },
  negociando: { bg: '#FFF4E5', fg: '#9a6a10' },
  cliente: { bg: '#EAF8F2', fg: '#1E8A63' },
  perdido: { bg: '#FEF0EF', fg: '#C0554E' },
};

// `embebido`: la ficha se monta DENTRO de la hoja (VistaRapida), que ya pone
// superficie, asa, identidad y acciones. Aquí solo se apaga el cascarón propio
// —velo, panel fijo, «Volver» y el bloque de identidad— para no duplicarlo.
export default function LeadDrawer({ contactId, onClose, onChanged, onAbrirOtro, embebido }: any) {
  // ⚠️ Hooks SIEMPRE antes de los returns tempranos de carga/error — si van
  // después, React truena con "Rendered more hooks than during the previous
  // render" en cuanto la ficha pasa de 'cargando' a 'con datos'.
  const esMovil = useIsMobile();
  useDrawerHistory(esMovil && !embebido, onClose);
  // Abre en "quién es", no en un revoltijo. Es el orden de la conversación con
  // el lead, el mismo criterio con el que están ordenadas las pestañas del
  // cliente: quién es · en qué va · cuándo lo tocamos · cuándo lo vimos · qué
  // le ofrecimos · qué está haciendo él.
  // Actividad dejó de ser pestaña: registrar el toque y la historia van DENTRO
  // de Seguimiento, porque son la misma conversación. Verlas aparte obligaba a
  // cambiar de pestaña para contestar "¿ya le hablé?" mientras leías la etapa.
  const [tab, setTab] = useState<'info' | 'seguimiento' | 'reuniones' | 'conversaciones' | 'cotizaciones' | 'llegada' | 'senales'>('info');
  // La minuta que se está levantando o consultando. Vive aquí y no dentro del
  // renglón para que al guardar se pueda refrescar la ficha entera.
  const [minutaDe, setMinutaDe] = useState<any>(null);
  // La junta de la que se está sacando el reporte para el lead.
  const [reporteDe, setReporteDe] = useState<any>(null);
  const [c, setC] = useState<any>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [registrando, setRegistrando] = useState(false);
  const [uniendo, setUniendo] = useState(false);
  // Cambiar de pestaña o cerrar con algo a medio escribir tira lo capturado sin
  // avisar. Cada sección reporta si tiene cambios pendientes.
  const [sucio, setSucio] = useState<Record<string, boolean>>({});
  // Se queda con el confirm del navegador A PROPÓSITO: lo llama un guard de
  // navegación que necesita respuesta SÍNCRONA. Una hoja devuelve promesa, y
  // para cuando resuelve la salida ya ocurrió.
  const confirmarSalida = () => !Object.values(sucio).some(Boolean) || window.confirm('Hay cambios sin guardar en esta ficha.\n\n¿Salir y perderlos?');
  const irA = (t: any) => { if (confirmarSalida()) { setSucio({}); setTab(t); } };
  const cerrar = () => { if (confirmarSalida()) onClose(); };

  const cargar = () => fetch(`/api/crm/contacts/${contactId}`).then(r => r.json())
    .then(j => { if (j.error) setErr(j.error); else setC(j); }).catch(() => setErr('No se pudo cargar el lead.'));
  useEffect(() => { setC(null); setErr(''); cargar(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [contactId]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') cerrar(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, [onClose, sucio]);

  function flash(t: string) { setMsg(t); setTimeout(() => setMsg(''), 2400); }

  async function guardar(patch: any) {
    setGuardando(true);
    const r = await fetch('/api/crm/contacts', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: contactId, ...patch }),
    }).then(x => x.json()).catch(() => null);
    setGuardando(false);
    if (!r || r.error) { flash(r?.error || 'No se pudo guardar'); return false; }
    // Devuelve la RESPUESTA, no un true: el servidor adjunta `tiktok` cuando el
    // guardado disparó una señal, y quien cambió la etapa necesita ver eso.
    // Los llamadores que hacen `if (await guardar(...))` siguen funcionando
    // porque un objeto es truthy.
    await cargar(); onChanged?.(); return r;
  }

  // ── La etapa ─────────────────────────────────────────────────────────────
  // Cada peldaño se DEDUCE de un hecho, no de una casilla que alguien palomeó:
  // hay toque, hay reunión, hay cotización, pagó. Una etapa capturada a mano se
  // queda vieja; un hecho no. Lo capturado solo puede ADELANTAR (ver
  // lib/crm/lead-etapa.ts, que además está probado aparte).
  const evaluacion = useMemo(() => {
    if (!c) return null;
    const acts: any[] = c.activities || [];
    const books: any[] = (c.bookings || []).map((b: any) => ({ estado: normalizaEstado(b.estado), fecha: b.fecha }));
    const cuenta = (t: string) => acts.filter((a: any) => a.tipo === t).length;
    const esfuerzo = { llamadas: cuenta('llamada'), correos: cuenta('email_enviado'), whatsapp: cuenta('whatsapp_enviado') };
    const toques = esfuerzo.llamadas + esfuerzo.correos + esfuerzo.whatsapp;
    const r = etapaDeLead({
      lifecycle_stage: c.lifecycle_stage, calificacion: c.calificacion, desenlace: c.desenlace,
      toques, last_contact_at: c.last_contact_at, reuniones: books,
      cotizaciones: (c.quotes || []).length, etapa_manual: c.etapa_manual,
    });
    return { ...r, esfuerzo, toques };
  }, [c]);

  const RUTA_VISIBLE: Etapa[] = ['nuevo', 'contactado', 'calificado', 'agendado', 'demo_hecha', 'cotizado', 'negociando', 'cliente'];


  if (err) return embebido
    ? (<div style={{ color: '#C0554E', fontSize: '0.85rem', padding: '18px 0' }}>{err}</div>)
    : (<><div style={D.overlay} onClick={onClose} /><div style={{ ...D.panel, padding: 24 }}><div style={{ color: '#C0554E', fontSize: '0.85rem' }}>{err}</div><button style={{ ...D.btnA, marginTop: 12 }} onClick={onClose}>Cerrar</button></div></>);
  if (!c) return embebido
    ? (<Cargando texto="Cargando lead…" alto={240} />)
    : (<><div style={D.overlay} onClick={onClose} /><div style={D.panel}><Cargando texto="Cargando lead…" alto={240} /></div></>);

  // La pastilla dice la etapa DEDUCIDA, la misma que la ruta y la que decide
  // qué reunión toca. `lifecycle_stage` solo entra si todavía no hay evaluación.
  const eta = evaluacion?.etapa as Etapa | undefined;
  const et = eta
    ? { l: ETAPA_LABEL[eta], ...COLOR_ETAPA[eta] }
    : ETAPA_DE(c.lifecycle_stage);
  // Select con el acabado del input: el chevron nativo del navegador
  // desentonaba junto a los campos de texto.
  const selE = { ...D.fi, appearance: 'none' as const, WebkitAppearance: 'none' as const,
    backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M1 1l4 4 4-4' stroke='%23a5a2af' stroke-width='1.6' fill='none' stroke-linecap='round'/%3E%3C/svg%3E\")",
    backgroundRepeat: 'no-repeat', backgroundPosition: 'right 10px center', paddingRight: 26 };
  const tel = c.whatsapp || c.telefono;
  const o = origenDe(origenDeRegistro(c));
  const demo = (c.bookings || []).slice().sort((a: any, b: any) => String(a.fecha).localeCompare(String(b.fecha)))[0];
  const sinContacto = dias(c.last_contact_at || c.created_at);

  return (
    <>
      {!embebido && <div style={D.overlay} onClick={onClose} />}
      <div style={embebido
        ? { background: 'transparent' }
        : (esMovil ? { ...D.panel, width: '100%', boxShadow: 'none' } : D.panel)}>
        {esMovil && !embebido && (
          <div style={{ background: '#fff', padding: '6px 12px 0' }}>
            <button onClick={cerrar} style={{ display: 'inline-flex', alignItems: 'center', gap: 2, border: 'none', background: 'none', padding: '8px 12px 8px 8px', fontSize: '0.95rem', fontWeight: 700, color: '#5B4BD6', cursor: 'pointer', fontFamily: 'inherit' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="15 18 9 12 15 6" /></svg>
              Volver
            </button>
          </div>
        )}
        <div style={embebido ? { position: 'sticky' as const, top: 0, zIndex: 5, background: '#fff', padding: '0' } : D.head}>
          {!embebido && <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '1.15rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: 9, flexWrap: 'wrap' }}>
                {[c.nombre, c.apellido].filter(Boolean).join(' ') || 'Sin nombre'}
                <span style={D.chip(et.bg, et.fg)}>{et.l}</span>
              </div>
              <div style={{ fontSize: '0.78rem', color: '#8a8a8a', marginTop: 2 }}>
                {/* En Info general el héroe ya cuenta quién es: repetir correo y
                    teléfono a 10 px era el mismo dato dos veces. En las demás
                    pestañas el header sí carga la identidad completa. */}
                {/* En Info general el héroe ya lleva la empresa: dejarla también
                    aquí la escribía dos veces con dos centímetros de distancia.
                    En las demás pestañas el header sí carga la identidad. */}
                {(tab === 'info' ? [] : [c.companies?.nombre, c.email, tel]).filter(Boolean).join(' · ')}
              </div>
            </div>
            <div style={{ marginLeft: 'auto', display: 'flex', gap: 7, alignItems: 'center', flexShrink: 0 }}>
              {!esMovil && tel && <a style={D.btnW} href={waLink(tel)}>WhatsApp</a>}
              {/* LLAMAR, desde la ficha. En el teléfono ya existía —la fila al
                  pulgar de abajo— pero en escritorio no: había que copiar el
                  número o irse al inbox a buscar la conversación. Pedido del
                  dueño (17-sep-2026) para acortar ese camino.
                  Dispara `tel-llamar`, el mismo evento que ya escucha
                  Telefonia.tsx, así que la barra de llamada, la grabación y la
                  minuta salen igual que desde cualquier otro lado. */}
              {!esMovil && tel && <button style={D.btnA}
                title={`Llamar a ${c.nombre || tel} ahora`}
                onClick={() => document.dispatchEvent(new CustomEvent('tel-llamar', { detail: { telefono: tel, nombre: [c.nombre, c.apellido].filter(Boolean).join(' ') || null } }))}>
                Llamar
              </button>}
              {!esMovil && c.email && <a style={D.btnA} href={`mailto:${c.email}`}>Correo</a>}
              {!esMovil && <button style={D.btnP} onClick={() => window.open(urlCotizar(c), '_blank', 'noopener')}>Cotizar</button>}
              {!esMovil && <button onClick={cerrar} aria-label="Cerrar"
                style={{ width: 32, height: 32, border: '1px solid #e6e6ea', borderRadius: 9, background: '#fff', color: '#9c99a6', cursor: 'pointer', fontSize: '1.05rem', fontFamily: 'inherit' }}>✕</button>}
            </div>
          </div>}
          {/* ══ M3 · Fila de acciones al pulgar (solo móvil): WhatsApp primaria
              en morado, llamar y cotizar con targets ≥44px. Embebida en la hoja
              NO se pinta: la hoja ya trae esa misma fila, fija arriba. ══ */}
          {esMovil && !embebido && (
            <div style={{ display: 'flex', gap: 8, padding: '10px 0 2px' }}>
              {tel && <a href={waLink(tel)} style={{ flex: 1, minHeight: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#5B4BD6', color: '#fff', borderRadius: 12, fontWeight: 700, fontSize: '0.82rem', textDecoration: 'none' }}>WhatsApp</a>}
              {tel && <a href={'tel:' + String(tel).replace(/\D/g, '')} style={{ flex: 1, minHeight: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#fff', color: '#1a1a1a', border: '1px solid #dddce3', borderRadius: 12, fontWeight: 700, fontSize: '0.82rem', textDecoration: 'none' }}>Llamar</a>}
              <button onClick={() => window.open(urlCotizar(c), '_blank', 'noopener')} style={{ flex: 1, minHeight: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#fff', color: '#1a1a1a', border: '1px solid #dddce3', borderRadius: 12, fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer', fontFamily: 'inherit' }}>Cotizar</button>
            </div>
          )}
          {/* El orden es el de la conversación con el lead —quién es, en qué va,
              cuándo lo tocamos, cuándo lo vimos, qué le ofrecimos, qué hace él—
              igual que las pestañas del cliente. Señales va al final: se
              consulta cuando ya sabes qué buscas, no al abrir la ficha. */}
          <div style={{ display: 'flex', gap: 2, marginTop: 12, flexWrap: 'nowrap', overflowX: 'auto', WebkitOverflowScrolling: 'touch', WebkitMaskImage: 'linear-gradient(90deg, #000 calc(100% - 28px), transparent)', maskImage: 'linear-gradient(90deg, #000 calc(100% - 28px), transparent)' }}>
            {([
              ['info', 'Info general', null],
              ['seguimiento', 'Seguimiento', null],
              ['reuniones', 'Reuniones', (c.bookings || []).length],
              /* Lo que se habló por fuera. Va pegado a Reuniones porque las dos
                 contestan lo mismo —qué se le dijo y qué quedó— y no al final
                 con lo que se consulta una vez. */
              ['conversaciones', 'Conversaciones', (c.activities || []).filter(esFueraCrm).length],
              ['cotizaciones', 'Cotizaciones', (c.quotes || []).length],
              /* CÓMO LLEGÓ. Es de lectura única: se mira antes de la primera
                 llamada y casi nunca más. Vivía dentro de Info general, que es
                 la pestaña que se abre cada vez, y ahí competía con lo que sí
                 se consulta a diario. */
              ['llegada', 'Cómo llegó', null],
              ['senales', 'Señales', null],
            ] as const).map(([k, l, n]) => (
              <button key={k} style={D.tab(tab === k)} onClick={() => irA(k)}>
                {l}{n ? ` (${n})` : ''}
              </button>
            ))}
          </div>
        </div>

        <div style={embebido ? { padding: '14px 0 26px' } : D.body}>
          {msg && <div style={{ background: '#EAF8F2', color: '#1E8A63', borderRadius: 8, padding: '8px 12px', marginBottom: 12, fontSize: '0.8rem', fontWeight: 700 }}>{msg}</div>}

          {/* ── ¿Ya lo conocíamos? ──
              Si este lead ya paga o ya fue cliente, es lo primero que cambia lo
              que haces con él — tres llevaban meses en la lista sin que nada lo
              dijera. Va arriba de Info general, que es la pestaña que se abre:
              suelto sobre las seis pestañas repetía el aviso hasta en
              Cotizaciones, que es justo lo que se está corrigiendo. */}
          {tab === 'info' && c.historial && (() => {
            const h = HISTORIAL_ETIQUETA[c.historial.tipo as keyof typeof HISTORIAL_ETIQUETA];
            return (
              <div style={{ background: h.bg, border: `1px solid ${h.fg}33`, borderRadius: 11, padding: '12px 15px', marginBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 9, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.55rem', fontWeight: 800, borderRadius: 20, padding: '3px 9px', textTransform: 'uppercase', letterSpacing: '.05em', background: '#fff', color: h.fg }}>{h.label}</span>
                  <b style={{ fontSize: '0.82rem', color: h.fg }}>{c.historial.titulo}</b>
                </div>
                {c.historial.detalle && <div style={{ fontSize: '0.77rem', color: h.fg, opacity: .88, marginTop: 5, lineHeight: 1.55 }}>{c.historial.detalle}</div>}
                {/* Detectar el duplicado sin poder resolverlo es medio trabajo:
                    el aviso decía "conviene fusionarlas" y no había con qué. */}
                {(c.historial.tipo === 'ficha_repetida' || c.historial.tipo === 'volvio_a_escribir') && (
                  <button style={{ ...D.btnP, marginTop: 10 }} onClick={() => setUniendo(true)}>Unir las fichas</button>
                )}
              </div>
            );
          })()}

          {/* ── Seguimiento: por dónde va, registrar, y todo lo que ha pasado ── */}
          {tab === 'seguimiento' && <RielEtapas c={c} evaluacion={evaluacion} ruta={RUTA_VISIBLE} sinContacto={sinContacto} />}
          {/* La prueba gratis va ARRIBA, no al final: es un reloj corriendo. Al
              fondo de la pestaña, debajo de la línea de tiempo, había que
              acordarse de bajar para enterarse de que vencía pasado mañana. */}
          {tab === 'seguimiento' && <PruebaGratis c={c} recargar={cargar} flash={flash} />}
          {/* Debajo de la prueba a propósito: la secuencia real es
              prueba → se acaba → se revoca, y así se lee en ese orden.
              No se pinta si no hay cuenta ligada. */}
          {tab === 'seguimiento' && <CuentaSacs contactId={c.id} companyId={c.company_id} alCambiar={cargar} />}
          {tab === 'seguimiento' && <RegistrarToque c={c} recargar={cargar} flash={flash} />}
          {tab === 'seguimiento' && <LineaDeTiempo c={c} />}
          {tab === 'seguimiento' && <Evaluacion c={c} evaluacion={evaluacion} guardar={guardar} guardando={guardando} setSucio={setSucio} />}

          {/* ── Info general: quién es y cómo alcanzarlo. Nada más. ── */}
          {tab === 'info' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 14, alignItems: 'start' }}>
              <div>
                {/* Lo PRIMERO de la ficha: en qué punto del ciclo está y
                    poder moverlo de un toque. Antes había que salir a otra
                    pantalla, así que desde el teléfono nadie lo actualizaba —
                    y es el dato que alimenta la señal de TikTok. */}
                <CicloDeVida c={c} guardar={guardar} guardando={guardando} flash={flash} />
                <Campos c={c} guardar={guardar} guardando={guardando} setSucio={setSucio} />
                {/* Quién más está metido en este negocio. Va debajo de los datos
                    del que llegó, no arriba: primero quién es, luego con quién
                    más hay que hablar. */}
                <Personas c={c} flash={flash} recargar={cargar} onChanged={onChanged} />
              </div>
              <div>
                {/* «De dónde llegó» se mudó a su pestaña: aquí estorbaba. */}
                <SiguientePaso c={c} guardar={guardar} guardando={guardando} />
                <LoUltimo c={c} />
              </div>
            </div>
          )}

          {/* ── Cómo llegó: todo lo de adquisición, junto ── */}
          {tab === 'llegada' && <ComoLlego c={c} />}

          {/* ── Lo que se habló fuera del CRM ── */}
          {tab === 'conversaciones' && <Conversaciones c={c} recargar={cargar} flash={flash} />}

          {/* Señales: el puntaje de intención y la historia completa de las
              cinco fuentes. Es lo que se lee antes de llamar. */}
          {tab === 'senales' && <div style={{ padding: '4px 0' }}><SenalesContacto contactId={c.id} /></div>}

          {/* ── Reuniones: agendar y lo que ya hubo, juntos ──
              Estaban partidos en dos: el botón de agendar vivía en "Resumen" y
              la lista en su propia pestaña. Son la misma cosa. */}
          {tab === 'reuniones' && (
            <>
              <Agendar c={c} etapa={evaluacion?.etapa} flash={flash} onRegistrarPasada={() => setRegistrando(true)} />
              {/* El historial de un vistazo. Antes había que contar los renglones
                  a ojo para saber si a alguien se le habían caído dos citas.
                  Sale de las columnas de contacts, que un trigger mantiene. */}
              {(c.reuniones_total || 0) > 0 && (
                <div style={{ ...D.cardA, display: 'flex', gap: 18, flexWrap: 'wrap' }}>
                  {([
                    ['Total', c.reuniones_total, '#4b4560'],
                    ['Asistió', c.reuniones_completadas, '#1E8A63'],
                    ['No asistió', c.reuniones_no_asistio, '#C0554E'],
                    ['Canceladas', c.reuniones_canceladas, '#9a6a10'],
                    ['Reagendadas', c.reuniones_reagendadas, '#5B4BD6'],
                  ] as [string, number, string][]).filter(([, v]) => (v || 0) > 0).map(([l, v, col]) => (
                    <div key={l}>
                      <div style={{ fontSize: '1.35rem', fontWeight: 750, lineHeight: 1.1, color: col }}>{v}</div>
                      <div style={{ fontSize: '0.68rem', color: '#8a8796', letterSpacing: '.04em', textTransform: 'uppercase' }}>{l}</div>
                    </div>
                  ))}
                  {(c.reuniones_reagendadas || 0) > 0 && (
                    <div style={{ flexBasis: '100%', fontSize: '0.72rem', color: '#8a8796' }}>
                      Reuniones de verdad: {Math.max(0, (c.reuniones_total || 0) - (c.reuniones_reagendadas || 0))} — las reagendadas dejan el registro viejo y crean uno nuevo.
                    </div>
                  )}
                </div>
              )}
              <div style={D.cardA}>
                <div style={D.h}>Las que ya hubo<span style={D.hr}>{(c.bookings || []).length}</span></div>
                {(c.bookings || []).length === 0 && <div style={{ fontSize: '0.8rem', color: '#a5a2af' }}>Ninguna todavía.</div>}
                {(c.bookings || []).map((b: any) => (
                  <RenglonReunion key={b.id} b={b} onMinuta={() => setMinutaDe(b)} onReporte={() => setReporteDe(b)} onCambio={cargar} />
                ))}
              </div>
            </>
          )}

          {tab === 'cotizaciones' && (
            <div style={D.cardA}>
              <div style={D.h}>Cotizaciones<span style={D.hr}>{(c.quotes || []).length}</span></div>
              {(c.quotes || []).length === 0 && <div style={{ fontSize: '0.8rem', color: '#a5a2af' }}>Todavía no se le ha cotizado nada.</div>}
              {(c.quotes || []).map((q: any) => (
                <div key={q.id} style={{ display: 'flex', gap: 11, padding: '10px 0', borderTop: '1px solid #f5f4f8', alignItems: 'center' }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '0.82rem', fontWeight: 700 }}>{q.numero}</div>
                    <div style={{ fontSize: '0.7rem', color: '#a5a2af' }}>{fmtDate(q.created_at)} · {q.estado}</div>
                  </div>
                  <b style={{ marginLeft: 'auto' }}>${Math.round(Number(q.total || 0)).toLocaleString('es-MX')}</b>
                  <a style={D.btnA} href={`/cotizacion/${q.id}`} target="_blank" rel="noreferrer">Abrir</a>
                </div>
              ))}
            </div>
          )}
        </div>
        {uniendo && (
          <UnirFichas c={c} onCerrar={() => setUniendo(false)}
            onListo={(n: number, principalId: string) => {
              setUniendo(false); onChanged?.();
              // Si la que se quedó es OTRA, este cajón está mostrando una ficha
              // que se acaba de archivar: se queda leyendo algo que ya no
              // existe, con el aviso de duplicado todavía puesto. Hay que
              // saltar a la que sobrevivió, que es donde está la historia.
              if (principalId && principalId !== contactId && onAbrirOtro) onAbrirOtro(principalId);
              else { cargar(); flash(`Se unieron ${n} fichas`); }
            }} />
        )}
        {minutaDe && (
          <MinutaLead reunion={minutaDe} lead={c}
            soloLectura={normalizaEstado(minutaDe.estado) !== 'asistio'}
            onClose={() => setMinutaDe(null)}
            onGuardado={() => { setMinutaDe(null); cargar(); }} />
        )}
        {reporteDe && <ReporteLead reunion={reporteDe} lead={c} onCerrar={() => setReporteDe(null)} />}
        {registrando && (
          <ReunionPasada c={c} onCerrar={() => setRegistrando(false)} onListo={() => { setRegistrando(false); flash('Reunión registrada'); cargar(); }} />
        )}
      </div>
    </>
  );
}

/* ═══ Las personas del negocio ═══
 *
 * Vino de un caso real: la dueña mandó por WhatsApp la tarjeta de su encargado
 * de sucursales —"El es. Le puedes decir como opera"— y no había dónde ponerlo.
 * O se perdía, o entraba como lead aparte y la lista decía 2 donde hay 1.
 *
 * El papel no es decoración: "a quien se le enseña" es el invitado por default
 * a la demo y "quien paga" es a quien le llega la cotización. Sin eso, las dos
 * cosas se le mandan siempre al primero que escribió — que en este caso es
 * justo quien pidió que se lo explicaran a otro.
 */
const PAPELES = [
  { v: 'decide', l: 'Quien decide', bg: '#EEECFE', fg: '#5B4BD6' },
  { v: 'usuario', l: 'A quien se le enseña', bg: '#E3EDFD', fg: '#2C5FC4' },
  { v: 'paga', l: 'Quien paga', bg: '#EAF8F2', fg: '#1E8A63' },
  { v: 'otro', l: 'Otro', bg: '#f4f4f6', fg: '#6B7280' },
];
const papelDe = (v?: string | null) => PAPELES.find(p => p.v === v) || null;
const iniciales = (n?: string | null, a?: string | null) =>
  ([n, a].filter(Boolean).join(' ').trim().split(/\s+/).slice(0, 2).map(x => x[0]).join('') || '?').toUpperCase();

function Personas({ c, flash, recargar, onChanged }: any) {
  const [d, setD] = useState<any>(null);
  const [abierto, setAbierto] = useState(false);
  const [f, setF] = useState<any>({ nombre: '', whatsapp: '', email: '', puesto: '', papel: 'usuario' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const cargar = () => fetch(`/api/crm/leads/personas?lead_id=${c.id}`).then(r => r.json())
    .then(j => setD(j.error ? { principal: null, personas: [] } : j)).catch(() => setD({ principal: null, personas: [] }));
  useEffect(() => { cargar(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [c.id]);

  async function agregar() {
    setBusy(true); setError('');
    const r = await fetch('/api/crm/leads/personas', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lead_id: c.id, ...f }),
    }).then(x => x.json()).catch(() => null);
    setBusy(false);
    if (!r || r.error) { setError(r?.error || 'No se pudo agregar.'); return; }
    setAbierto(false); setF({ nombre: '', whatsapp: '', email: '', puesto: '', papel: 'usuario' });
    // "Traído" y "agregado" no son lo mismo: uno ya existía y dejó de ser un
    // lead suelto. Decirlo evita que después alguien lo busque en la lista.
    flash(r.traido ? 'Ya existía como lead: se trajo a este negocio' : 'Persona agregada');
    cargar(); recargar?.(); onChanged?.();
  }

  async function cambiarPapel(id: string, papel: string) {
    await fetch('/api/crm/leads/personas', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, papel }),
    }).catch(() => {});
    cargar();
  }

  async function soltar(id: string, nombre: string) {
    if (!await confirmar(`¿Sacar a ${nombre} de este negocio?\n\nNo se borra: vuelve a la lista como lead por su cuenta.`)) return;
    await fetch(`/api/crm/leads/personas?id=${id}`, { method: 'DELETE' }).catch(() => {});
    flash('Salió de este negocio'); cargar(); recargar?.(); onChanged?.();
  }

  const personas: any[] = d?.personas || [];
  const pri = d?.principal || c;
  const esSecundario = !!c.contacto_de;

  const fila = (x: any, principal: boolean) => {
    const p = papelDe(principal ? (x.papel || 'decide') : x.papel);
    const tel = x.whatsapp || x.telefono;
    return (
      <div key={x.id} style={{ display: 'flex', gap: 11, alignItems: 'flex-start', padding: '11px 0', borderTop: '1px solid #f4f4f4' }}>
        <div style={{ width: 34, height: 34, borderRadius: 10, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.78rem', color: '#fff', background: principal ? 'linear-gradient(135deg,#9B8CFA,#7DA6F5)' : 'linear-gradient(135deg,#7DA6F5,#4FBF95)' }}>
          {iniciales(x.nombre, x.apellido)}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: '0.84rem', fontWeight: 700 }}>
            {[x.nombre, x.apellido].filter(Boolean).join(' ') || 'Sin nombre'}
            {p && <span style={{ ...D.chip(p.bg, p.fg), fontSize: '0.55rem', marginLeft: 7, padding: '2px 8px', textTransform: 'uppercase', letterSpacing: '.05em' }}>{p.l}</span>}
            {x.id === c.id && <span style={{ fontSize: '0.6rem', color: '#b3afbd', marginLeft: 6 }}>· esta ficha</span>}
          </div>
          <div style={{ fontSize: '0.72rem', color: '#8a8a8a', marginTop: 1, overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {[tel, x.email].filter(Boolean).join(' · ') || 'sin forma de contacto'}
          </div>
          {(x.puesto || x.rol) && <div style={{ fontSize: '0.7rem', color: '#a5a2af' }}>{x.puesto || x.rol}</div>}
          {!principal && (
            <div style={{ display: 'flex', gap: 5, marginTop: 6, flexWrap: 'wrap' }}>
              {PAPELES.filter(o => o.v !== 'otro').map(o => (
                <button key={o.v} onClick={() => cambiarPapel(x.id, o.v)}
                  style={{ border: '1px solid', borderColor: x.papel === o.v ? o.fg : '#e6e3ef', background: x.papel === o.v ? o.bg : '#fff', color: x.papel === o.v ? o.fg : '#9c99a6', borderRadius: 20, padding: '2px 9px', fontSize: '0.62rem', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>{o.l}</button>
              ))}
              <button onClick={() => soltar(x.id, x.nombre)}
                style={{ border: 'none', background: 'none', color: '#c9c4dc', fontSize: '0.62rem', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', padding: '2px 4px' }}>sacar</button>
            </div>
          )}
        </div>
        {tel && <a style={D.btnW} href={waLink(tel)}>WhatsApp</a>}
      </div>
    );
  };

  return (
    <div style={D.cardM}>
      <div style={D.h}>
        Personas
        <span style={D.hr}>{personas.length + 1} en este negocio</span>
      </div>

      {/* Si estás parado en el encargado, la ficha tiene que decir de quién es
          — si no, se lee como un lead suelto que llegó de la nada. */}
      {esSecundario && (
        <div style={{ background: '#E3EDFD', border: '1px solid #2C5FC433', borderRadius: 9, padding: '8px 11px', fontSize: '0.75rem', color: '#2C5FC4', marginBottom: 4, lineHeight: 1.5 }}>
          Esta persona se agregó dentro del lead de <b>{[pri.nombre, pri.apellido].filter(Boolean).join(' ')}</b>, por eso no sale en la lista por su cuenta.
        </div>
      )}

      {!d && <div style={{ fontSize: '0.78rem', color: '#a5a2af' }}>Cargando…</div>}
      {d && fila(pri, true)}
      {d && personas.map(x => fila(x, false))}

      {abierto ? (
        <div style={{ borderTop: '1px solid #f4f4f4', paddingTop: 12, marginTop: 4 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 9 }}>
            <div><div style={D.fl}>Nombre</div><input autoFocus style={D.fi} value={f.nombre} onChange={e => setF({ ...f, nombre: e.target.value })} placeholder="Amado Jr" /></div>
            <div><div style={D.fl}>WhatsApp</div><input style={D.fi} value={f.whatsapp} onChange={e => setF({ ...f, whatsapp: e.target.value })} placeholder="+52 812 601 9086" /></div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 9, marginTop: 9 }}>
            <div><div style={D.fl}>Correo <span style={{ color: '#b3b1bb' }}>· opcional</span></div><input style={D.fi} value={f.email} onChange={e => setF({ ...f, email: e.target.value })} placeholder="— agregar" /></div>
            <div><div style={D.fl}>Puesto</div><input style={D.fi} value={f.puesto} onChange={e => setF({ ...f, puesto: e.target.value })} placeholder="Encargado de sucursales" /></div>
          </div>
          <div style={{ marginTop: 10 }}>
            <div style={D.fl}>¿Qué papel tiene?</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {PAPELES.map(o => (
                <button key={o.v} onClick={() => setF({ ...f, papel: o.v })}
                  style={{ border: '1.5px solid', borderColor: f.papel === o.v ? o.fg : '#e2e2e8', background: f.papel === o.v ? o.bg : '#fff', color: f.papel === o.v ? o.fg : '#3f3b4d', borderRadius: 10, padding: '6px 12px', fontSize: '0.74rem', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>{o.l}</button>
              ))}
            </div>
            <div style={{ fontSize: '0.71rem', color: '#a5a2af', marginTop: 7, lineHeight: 1.5 }}>
              <b>A quien se le enseña</b> es el que va invitado a la demo; <b>quien paga</b>, a quien le llega la cotización.
            </div>
          </div>
          {error && <div style={{ marginTop: 10, background: '#FEF0EF', border: '1px solid #f7c9c5', borderRadius: 9, padding: '8px 11px', fontSize: '0.75rem', color: '#C0554E' }}>{error}</div>}
          <div style={{ display: 'flex', gap: 8, marginTop: 11 }}>
            <button style={{ ...D.btnP, opacity: busy || !f.nombre.trim() ? .5 : 1 }} disabled={busy || !f.nombre.trim()} onClick={agregar}>{busy ? 'Guardando…' : 'Agregar'}</button>
            <button style={D.btnG} onClick={() => { setAbierto(false); setError(''); }}>Cancelar</button>
          </div>
        </div>
      ) : (
        <div style={{ marginTop: 11 }}>
          <button style={D.btnA} onClick={() => setAbierto(true)}>+ Agregar persona</button>
        </div>
      )}
    </div>
  );
}

/* ═══ Unir fichas duplicadas ═══
 *
 * El aviso ya sabía decir "conviene fusionarlas" y no había con qué: detectar
 * el duplicado sin poder resolverlo es medio trabajo.
 *
 * Lo que motivó el diseño salió de mirar los duplicados reales: casi todos son
 * el MISMO correo con distinta mayúscula —Riverosbrayan154@ y
 * riverosbrayan154@, o los tres OETDALAG/oetdalag de Ronaldo—, y la historia
 * está partida entre las fichas: la de Brayan que tiene la reunión agendada no
 * es la que tiene las actividades. Por eso unir no es limpiar, es recuperar la
 * mitad de la historia que no estabas viendo.
 */
function UnirFichas({ c, onCerrar, onListo }: any) {
  const [grupo, setGrupo] = useState<any[] | null>(null);
  const [principal, setPrincipal] = useState('');
  const [ensayo, setEnsayo] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`/api/crm/leads/unir?id=${c.id}`).then(r => r.json())
      .then(j => { setGrupo(j.grupo || []); setPrincipal(j.sugerida || ''); })
      .catch(() => setError('No se pudo cargar el grupo de fichas.'));
  }, [c.id]);

  // El ensayo lo calcula la MISMA función que después une, en modo dry_run: si
  // la vista previa la hiciera el navegador por su cuenta, podría prometer algo
  // distinto de lo que acaba pasando.
  const otras = (grupo || []).filter(f => f.id !== principal).map(f => f.id);
  useEffect(() => {
    if (!principal || !otras.length) { setEnsayo(null); return; }
    fetch('/api/crm/leads/unir', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ principal_id: principal, otras_ids: otras, ensayo: true }),
    }).then(r => r.json()).then(j => setEnsayo(j.resumen || null)).catch(() => setEnsayo(null));
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, [principal, grupo]);

  async function unir() {
    setBusy(true); setError('');
    const r = await fetch('/api/crm/leads/unir', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ principal_id: principal, otras_ids: otras }),
    }).then(x => x.json()).catch(() => null);
    setBusy(false);
    if (!r || r.error) { setError(r?.error || 'No se pudieron unir.'); return; }
    onListo(otras.length + 1, principal);
  }

  const laPrincipal = (grupo || []).find(f => f.id === principal);

  return (
    <div onClick={e => { if (e.target === e.currentTarget) onCerrar(); }}
      style={{ position: 'fixed', inset: 0, background: 'rgba(16,24,40,.35)', zIndex: 962, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div style={{ background: '#fff', borderRadius: 14, boxShadow: '0 22px 54px rgba(16,24,40,.24)', width: 'min(660px, 96vw)', maxHeight: '92vh', overflowY: 'auto' }}>
        <div style={{ padding: '15px 19px', background: '#faf8ff', borderBottom: '1px solid #e6ddfa', display: 'flex', alignItems: 'center' }}>
          <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, flex: 1 }}>
            Unir las fichas de {[c.nombre, c.apellido].filter(Boolean).join(' ') || 'este lead'}
          </h3>
          <button onClick={onCerrar} style={{ border: 'none', background: 'none', color: '#9c99a6', cursor: 'pointer', fontSize: '1rem' }}>✕</button>
        </div>
        <div style={{ padding: '17px 19px 19px' }}>
          {!grupo && <Cargando texto="Buscando las fichas repetidas…" alto={140} />}
          {grupo && grupo.length < 2 && (
            <div style={{ fontSize: '0.82rem', color: '#6b6b74', lineHeight: 1.6 }}>
              Ya no hay otra ficha con este correo ni con este teléfono. Puede que alguien las haya unido antes.
            </div>
          )}

          {grupo && grupo.length >= 2 && (
            <>
              <div style={D.fl}>¿Cuál se queda?</div>
              <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(230px, 1fr))`, gap: 11 }}>
                {grupo.map(f => {
                  const sel = f.id === principal;
                  return (
                    <button key={f.id} onClick={() => setPrincipal(f.id)}
                      style={{
                        textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit', position: 'relative',
                        border: `1.5px solid ${sel ? '#9B8CFA' : '#e6e3ef'}`, borderRadius: 11, padding: '12px 13px',
                        background: sel ? '#fcfbff' : '#fff', boxShadow: sel ? '0 0 0 3px rgba(155,140,250,.13)' : 'none',
                      }}>
                      <b style={{ fontSize: '0.82rem', display: 'block', wordBreak: 'break-all' }}>{f.email || f.whatsapp || 'Sin correo'}</b>
                      <div style={{ fontSize: '0.71rem', color: '#8a8a8a', marginTop: 3 }}>
                        Llegó el {fmtLargo(f.created_at)}
                        {f.id === c.id ? ' · la que estás viendo' : ''}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: '#3f3b4d', marginTop: 8, paddingTop: 7, borderTop: '1px solid #f3f1f8' }}>
                        {f.historia === 0 ? 'Sin historia' : [
                          f.actividades ? `${f.actividades} ${f.actividades === 1 ? 'actividad' : 'actividades'}` : null,
                          f.reuniones ? `${f.reuniones} ${f.reuniones === 1 ? 'reunión' : 'reuniones'}` : null,
                          f.cotizaciones ? `${f.cotizaciones} ${f.cotizaciones === 1 ? 'cotización' : 'cotizaciones'}` : null,
                        ].filter(Boolean).join(' · ')}
                      </div>
                    </button>
                  );
                })}
              </div>

              {ensayo && (
                <div style={{ ...D.cardA, marginTop: 15, marginBottom: 0 }}>
                  <div style={D.h}>Cómo queda la ficha</div>
                  {[
                    ['Correo', laPrincipal?.email, 'de la que se queda'],
                    ['Llegó', fmtLargo(ensayo.llego), 'la más vieja de las dos'],
                    ['Actividades', `+${ensayo.actividades}`, 'se suman'],
                    ['Reuniones', `+${ensayo.reuniones}`, 'se suman'],
                    ['Cotizaciones', `+${ensayo.cotizaciones}`, 'se suman'],
                  ].filter(([, v]) => v && v !== '+0').map(([k, v, de]: any) => (
                    <div key={k} style={{ display: 'flex', gap: 10, fontSize: '0.78rem', padding: '6px 0', borderTop: '1px solid #f4f4f4', alignItems: 'center' }}>
                      <span style={{ color: '#a5a2af', minWidth: 108, flexShrink: 0 }}>{k}</span>
                      <span style={{ color: '#241d43', minWidth: 0, wordBreak: 'break-all' }}>{v}</span>
                      <span style={{ marginLeft: 'auto', fontSize: '0.66rem', color: '#a5a2af', flexShrink: 0 }}>{de}</span>
                    </div>
                  ))}
                  {(ensayo.campos_llenados || []).length > 0 && (
                    <div style={{ fontSize: '0.75rem', color: '#1E8A63', marginTop: 9, paddingTop: 8, borderTop: '1px solid #f4f4f4', lineHeight: 1.5 }}>
                      Se llenan campos que estaban vacíos: {[...new Set(ensayo.campos_llenados)].join(', ')}.
                    </div>
                  )}
                  {(ensayo.correos_alternos || []).length > 0 && (
                    <div style={{ fontSize: '0.75rem', color: '#9a6a10', marginTop: 8, lineHeight: 1.5 }}>
                      El otro correo no se pierde, se guarda como alterno: {ensayo.correos_alternos.join(', ')}.
                    </div>
                  )}
                </div>
              )}

              <div style={{ marginTop: 13, background: '#FFF4E5', border: '1px solid #f0d9ab', borderRadius: 10, padding: '10px 13px', fontSize: '0.76rem', color: '#9a6a10', lineHeight: 1.55 }}>
                {otras.length === 1 ? 'La otra ficha' : `Las otras ${otras.length} fichas`} no se {otras.length === 1 ? 'borra' : 'borran'}: se {otras.length === 1 ? 'archiva' : 'archivan'} apuntando a esta. Dejan de salir en la lista y en los conteos, pero si esto sale mal se pueden devolver.
              </div>

              {error && (
                <div style={{ marginTop: 11, background: '#FEF0EF', border: '1px solid #f7c9c5', borderRadius: 9, padding: '9px 12px', fontSize: '0.77rem', color: '#C0554E' }}>{error}</div>
              )}

              <div style={{ display: 'flex', gap: 9, marginTop: 14, alignItems: 'center' }}>
                <button style={{ ...D.btnP, opacity: busy || !principal ? .6 : 1 }} disabled={busy || !principal} onClick={unir}>
                  {busy ? 'Uniendo…' : `Unir ${otras.length + 1} fichas`}
                </button>
                <button style={D.btnG} onClick={onCerrar}>Cancelar</button>
                <span style={{ marginLeft: 'auto', fontSize: '0.71rem', color: '#a5a2af' }}>Queda en la historia de la ficha.</span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* Agendar: el tipo NO se elige, lo pone la etapa.
 *
 * El botón estaba fijo en `/agendar/demo`, y por eso las tres únicas reuniones
 * que hay en la base son las tres «Demo personalizada» — no porque solo se den
 * demos, sino porque era lo único que la ficha sabía ofrecer. A un lead ya
 * cotizado se le seguía proponiendo la demo que ya tuvo.
 *
 * De los siete tipos configurados, cuatro son de cliente firmado
 * (capacitación, consultoría, personalización, configuración) y aquí ni
 * aparecen: ofrecerle una capacitación a alguien que no ha comprado es ruido.
 */
function Agendar({ c, etapa, flash, onRegistrarPasada }: any) {
  const [tipos, setTipos] = useState<any[]>([]);
  // A quién se invita. Si el dueño puso a alguien como "a quien se le enseña",
  // la demo es para ese: el link salía siempre con los datos del que escribió
  // primero, que es justo quien pidió que se lo explicaran a otro.
  const [invitado, setInvitado] = useState<any>(null);
  useEffect(() => {
    fetch(`/api/crm/leads/personas?lead_id=${c.id}`).then(r => r.json())
      .then(j => setInvitado((j.personas || []).find((p: any) => p.papel === 'usuario') || null))
      .catch(() => {});
  }, [c.id]);
  const [otro, setOtro] = useState(false);
  const [manual, setManual] = useState('');

  useEffect(() => {
    fetch('/api/scheduling/event-types?activo=true').then(r => r.json())
      .then(j => setTipos(Array.isArray(j) ? j : (j?.data || []))).catch(() => {});
  }, []);

  const sugerido = agendaDeEtapa(etapa);
  const deLead = tipos.filter((t: any) => SLUGS_DE_LEAD.includes(t.slug));
  const slug = manual || sugerido.slug;
  const tipo = tipos.find((t: any) => t.slug === slug);
  // Sin catálogo cargado todavía el slug sigue sirviendo: /agendar/<slug> es
  // una página pública y no depende de que esta petición haya vuelto.
  const nombre = tipo?.nombre || sugerido.slug;

  const url = (abs: boolean) => {
    const base = (abs && typeof window !== 'undefined' ? window.location.origin : '') + '/agendar/' + slug;
    const q = new URLSearchParams();
    const quien = invitado || c;
    if (quien.email) q.set('email', quien.email);
    if (quien.nombre) q.set('nombre', [quien.nombre, quien.apellido].filter(Boolean).join(' '));
    return q.toString() ? `${base}?${q}` : base;
  };

  return (
    <div style={D.cardM}>
      <div style={D.h}>Agendar<span style={D.hr}>el tipo lo pone la etapa</span></div>
      <div style={{ display: 'flex', gap: 9, alignItems: 'baseline', flexWrap: 'wrap' }}>
        <span style={{ fontSize: '0.62rem', fontWeight: 800, color: '#a5a2af', textTransform: 'uppercase', letterSpacing: '.05em' }}>Toca</span>
        <b style={{ fontSize: '0.88rem' }}>{nombre}</b>
        {tipo?.duracion_minutos ? <span style={{ fontSize: '0.72rem', color: '#a5a2af' }}>· {tipo.duracion_minutos} min</span> : null}
        {!manual && <span style={{ fontSize: '0.58rem', fontWeight: 800, background: '#FFF4E5', color: '#9a6a10', borderRadius: 5, padding: '2px 8px' }}>POR DEFAULT</span>}
      </div>
      <div style={{ fontSize: '0.75rem', color: '#8a8a8a', lineHeight: 1.55, marginTop: 6 }}>
        {manual ? 'Elegido a mano para este lead.' : `Porque ${sugerido.porque}.`}
      </div>
      {invitado && (
        <div style={{ fontSize: '0.75rem', color: '#2C5FC4', background: '#E3EDFD', borderRadius: 9, padding: '8px 11px', marginTop: 9, lineHeight: 1.5 }}>
          Va para <b>{[invitado.nombre, invitado.apellido].filter(Boolean).join(' ')}</b>{invitado.puesto ? ` · ${invitado.puesto}` : ''}, que es a quien hay que enseñarle. El link lleva sus datos.
        </div>
      )}

      {otro && (
        <div style={{ marginTop: 10 }}>
          <div style={D.fl}>Otro tipo</div>
          <select style={D.fi} value={manual} onChange={e => setManual(e.target.value)}>
            <option value="">— el que toca por la etapa —</option>
            {deLead.map((t: any) => <option key={t.id} value={t.slug}>{t.nombre}</option>)}
          </select>
        </div>
      )}

      <div style={{ display: 'flex', gap: 6, marginTop: 11, flexWrap: 'wrap' }}>
        <a style={D.btnP} href={url(false)} target="_blank" rel="noreferrer">Agendar</a>
        <button style={D.btnA} onClick={() => { navigator.clipboard?.writeText(url(true)); flash('Link de agenda copiado'); }}>Mandarle el link</button>
        {!otro && <button style={D.btnG} onClick={() => setOtro(true)}>Otro tipo</button>}
        {/* Muchas reuniones ya ocurrieron cuando alguien se acuerda de
            apuntarlas. Registrarla después vale igual: la etapa avanza y deja
            de pedir algo que ya pasó. */}
        <button style={D.btnG} onClick={onRegistrarPasada}>Registrar una que ya pasó</button>
      </div>
    </div>
  );
}

/* Registrar una reunión que YA ocurrió: la que se acordó por WhatsApp, se dio,
 * y nadie alcanzó a agendar en el sistema. */
function ReunionPasada({ c, onCerrar, onListo }: any) {
  const [tipos, setTipos] = useState<any[]>([]);
  const [tipoId, setTipoId] = useState('');
  const [fecha, setFecha] = useState(hoy());
  const [hora, setHora] = useState('10:00');
  const [asunto, setAsunto] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/scheduling/event-types?activo=true').then(r => r.json())
      .then(j => {
        const todos = Array.isArray(j) ? j : (j?.data || []);
        // Solo los tres de lead: los otros cuatro son de cliente firmado y
        // registrar una "capacitación" de alguien que no compró es basura.
        const l = todos.filter((t: any) => SLUGS_DE_LEAD.includes(t.slug));
        setTipos(l.length ? l : todos);
        const inicial = (l.length ? l : todos)[0];
        if (inicial) setTipoId(inicial.id);
      })
      .catch(() => {});
  }, []);

  async function guardar() {
    if (!tipoId) { setError('No hay tipos de reunión activos.'); return; }
    setBusy(true); setError('');
    const r = await fetch('/api/scheduling/reuniones', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event_type_id: tipoId, fecha, hora_inicio: hora, asunto: asunto || null,
        contact_id: c.id, company_id: c.company_id || null,
        invitee_nombre: [c.nombre, c.apellido].filter(Boolean).join(' '), invitee_email: c.email || null,
        estado: 'asistio',
      }),
    }).then(x => x.json()).catch(() => null);
    setBusy(false);
    if (!r || r.error) { setError(r?.error || 'No se pudo registrar.'); return; }
    onListo();
  }

  return (
    <div onClick={e => { if (e.target === e.currentTarget) onCerrar(); }}
      style={{ position: 'fixed', inset: 0, background: 'rgba(16,24,40,.35)', zIndex: 962, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div style={{ background: '#fff', borderRadius: 14, boxShadow: '0 22px 54px rgba(16,24,40,.24)', width: 400 }}>
        <div style={{ padding: '14px 17px', background: '#faf8ff', borderBottom: '1px solid #e6ddfa', display: 'flex', alignItems: 'center' }}>
          <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, flex: 1 }}>Registrar reunión que ya pasó</h3>
          <button onClick={onCerrar} style={{ border: 'none', background: 'none', color: '#9c99a6', cursor: 'pointer', fontSize: '1rem' }}>✕</button>
        </div>
        <div style={{ padding: '14px 17px 17px' }}>
          <div style={D.fl}>Tipo</div>
          <select style={D.fi} value={tipoId} onChange={e => setTipoId(e.target.value)}>
            {tipos.map((t: any) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
          </select>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 9, marginTop: 9 }}>
            <div><div style={D.fl}>Cuándo fue</div><input type="date" style={D.fi} value={fecha} max={hoy()} onChange={e => setFecha(e.target.value)} /></div>
            <div><div style={D.fl}>Hora</div><input type="time" style={D.fi} value={hora} onChange={e => setHora(e.target.value)} /></div>
          </div>
          <div style={{ marginTop: 9 }}><div style={D.fl}>De qué se habló</div>
            <input style={D.fi} value={asunto} onChange={e => setAsunto(e.target.value)} placeholder="Demo del punto de venta" /></div>
          <div style={{ fontSize: '0.68rem', color: '#a5a2af', marginTop: 7, lineHeight: 1.45 }}>
            Queda marcada como <b>se presentó</b> y la etapa avanza sola. Después puedes levantar su minuta desde Reuniones.
          </div>
          {error && <div style={{ background: '#FEF0EF', border: '1px solid #f7c9c5', borderRadius: 8, padding: '8px 10px', fontSize: '0.75rem', color: '#C0554E', marginTop: 9 }}>{error}</div>}
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <button style={{ ...D.btnP, opacity: busy ? .6 : 1 }} disabled={busy} onClick={guardar}>{busy ? 'Guardando…' : 'Registrar'}</button>
            <button style={D.btnA} onClick={onCerrar}>Cancelar</button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* La frase que dice qué falta y el botón que lo resuelve. */
/**
 * Evaluación: los tres campos que un humano SÍ tiene que llenar, y el esfuerzo
 * que se cuenta solo.
 *
 * Es a mano a propósito. La etapa se deduce de hechos, pero si el lead vale la
 * pena solo lo sabe quien habló con él — y el próximo paso es el campo que hoy
 * está en 0 de 105 leads y el que convierte la lista en trabajo.
 */
function Evaluacion({ c, evaluacion, guardar, guardando, setSucio }: any) {
  const [motivos, setMotivos] = useState<any[]>([]);
  const [f, setF] = useState<any>({});
  const v = (k: string) => (f[k] !== undefined ? f[k] : (c[k] ?? '')) as any;
  const set = (k: string, val: any) => setF((p: any) => ({ ...p, [k]: val }));
  const sucio = Object.keys(f).length > 0;
  useEffect(() => { setSucio?.((p: any) => ({ ...p, evaluacion: sucio })); }, [sucio, setSucio]);

  useEffect(() => {
    fetch('/api/crm/leads/motivos?activos=1').then(r => r.json())
      .then(j => setMotivos(j.motivos || [])).catch(() => {});
  }, []);
  const deDescarte = motivos.filter(m => m.tipo === 'descarte');
  const deDesenlace = motivos.filter(m => m.tipo === 'desenlace');

  const CAL = [
    { k: 'sin_calificar', l: 'Sin calificar' },
    { k: 'bueno', l: 'Bueno' },
    { k: 'a_futuro', l: 'A futuro' },
    { k: 'no_califica', l: 'No califica' },
  ];
  const cal = v('calificacion') || 'sin_calificar';
  const pideMotivo = cal === 'a_futuro' || cal === 'no_califica';

  async function aplicar() {
    const patch: any = {};
    for (const [k, val] of Object.entries(f)) patch[k] = val === '' ? null : val;
    // Calificar sin decir por qué, cuando el veredicto es negativo, es lo que
    // impide aprender después qué canal trae curiosos y cuál compradores.
    if (pideMotivo && !(patch.calificacion_motivo ?? c.calificacion_motivo)) return;
    if (patch.calificacion) { patch.calificacion_at = new Date().toISOString(); }
    if (patch.desenlace) { patch.desenlace_at = new Date().toISOString(); }
    if (await guardar(patch)) setF({});
  }

  const e = evaluacion?.esfuerzo || { llamadas: 0, correos: 0, whatsapp: 0 };
  const kpi = (t: string, n: number) => (
    <div style={{ flex: 1, minWidth: 78, border: '1px solid #f0eff3', borderRadius: 10, padding: '9px 11px' }}>
      <div style={{ fontSize: '0.58rem', fontWeight: 800, color: '#a5a2af', textTransform: 'uppercase', letterSpacing: '.06em' }}>{t}</div>
      <div style={{ fontSize: '1.2rem', fontWeight: 800, marginTop: 2, color: n ? '#1a1a1a' : '#C0554E' }}>{n}</div>
    </div>
  );

  return (
    <div style={D.cardM}>
      <div style={D.h}>Evaluación<span style={D.hr}>lo que sí se captura a mano</span></div>

      <div style={{ fontSize: '0.62rem', fontWeight: 700, color: '#9c99a6', marginBottom: 5 }}>¿Vale la pena trabajarlo?</div>
      <div style={{ display: 'inline-flex', border: '1px solid #e2e4e9', borderRadius: 9, overflow: 'hidden', flexWrap: 'wrap' }}>
        {CAL.map(x => (
          <button key={x.k} onClick={() => set('calificacion', x.k)}
            style={{ padding: '6px 13px', fontSize: '0.73rem', fontWeight: 700, border: 'none', borderRight: '1px solid #f1f0f6', cursor: 'pointer', fontFamily: 'inherit',
              background: cal === x.k ? '#EEECFE' : '#fff', color: cal === x.k ? '#5B4BD6' : '#6b7280' }}>{x.l}</button>
        ))}
      </div>

      {pideMotivo && (
        <div style={{ marginTop: 9 }}>
          <div style={D.fl}>Motivo <span style={{ color: '#C0554E' }}>· obligatorio</span></div>
          <select style={D.fi} value={v('calificacion_motivo')} onChange={ev => set('calificacion_motivo', ev.target.value)}>
            <option value="">— elige el motivo —</option>
            {deDescarte.map(m => <option key={m.id} value={m.clave}>{m.label}</option>)}
          </select>
          <div style={{ fontSize: '0.66rem', color: '#b3b1bb', marginTop: 4 }}>¿Falta uno? Se agregan en Configuración → Leads.</div>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 130px', gap: 9, marginTop: 11 }}>
        <div><div style={D.fl}>Próximo paso</div><input style={D.fi} placeholder="Llamar y confirmar giro…" value={v('proximo_paso')} onChange={ev => set('proximo_paso', ev.target.value)} /></div>
        <div><div style={D.fl}>Cuándo</div><input type="date" style={D.fi} value={String(v('next_followup') || '').slice(0, 10)} onChange={ev => set('next_followup', ev.target.value)} /></div>
      </div>

      {(evaluacion?.etapa === 'cotizado' || evaluacion?.etapa === 'negociando' || c.desenlace) && (
        <div style={{ marginTop: 9 }}>
          <div style={D.fl}>Desenlace <span style={{ color: '#a5a2af' }}>· solo al cerrar</span></div>
          <select style={D.fi} value={v('desenlace')} onChange={ev => set('desenlace', ev.target.value)}>
            <option value="">— sigue abierto —</option>
            {deDesenlace.map(m => <option key={m.id} value={m.clave}>{m.label}</option>)}
          </select>
        </div>
      )}

      {evaluacion?.etapa === 'cotizado' && !c.etapa_manual && (
        <button onClick={() => set('etapa_manual', 'negociando')} style={{ ...D.btnA, marginTop: 9 }}>Marcar que ya están negociando</button>
      )}

      <div style={{ marginTop: 13, paddingTop: 11, borderTop: '1px solid #f4f3f7' }}>
        <div style={{ fontSize: '0.62rem', fontWeight: 700, color: '#9c99a6', marginBottom: 6 }}>Esfuerzo de contacto <span style={{ fontWeight: 500, color: '#b3b1bb' }}>· se cuenta solo</span></div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {kpi('Llamadas', e.llamadas)}{kpi('Correos', e.correos)}{kpi('WhatsApp', e.whatsapp)}
        </div>
        {evaluacion?.toques === 0 && (
          <div style={{ fontSize: '0.71rem', color: '#C0554E', marginTop: 8, lineHeight: 1.55 }}>Nadie lo ha tocado todavía. La etapa avanza sola en cuanto se registre el primer intento.</div>
        )}
      </div>

      {sucio && (
        <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          <button onClick={aplicar} disabled={guardando || (pideMotivo && !(f.calificacion_motivo ?? c.calificacion_motivo))} style={D.btnP}>{guardando ? 'Guardando…' : 'Guardar'}</button>
          <button onClick={() => setF({})} style={{ ...D.btnA, borderColor: '#e2e4e9', color: '#666' }}>Cancelar</button>
        </div>
      )}
    </div>
  );
}

/**
 * La prueba gratis, de punta a punta y sin salir de la ficha.
 *
 * Antes esto solo capturaba dos fechas en `propiedades`, con 3 días por
 * omisión — y esas fechas NO eran las que miraba la cadencia de onboarding, que
 * lee la columna. Quien registraba aquí una prueba creía haberla registrado y
 * el cliente no recibía ninguno de los 14 correos. Nada fallaba: simplemente
 * no pasaba nada.
 *
 * Ahora escribe donde se lee, y las tres acciones que faltaban —crear la cuenta
 * en SACS, extenderla, cerrarla con su aviso— viven aquí y dejan rastro en la
 * línea de tiempo, que es la misma que pinta el inbox.
 */
function PruebaGratis({ c, recargar, flash }: any) {
  const [modo, setModo] = useState<'' | 'crear' | 'extender' | 'reabrir'>('');
  const [cuenta, setCuenta] = useState('');
  const [dias, setDias] = useState(14);
  const [ocupado, setOcupado] = useState(false);
  const [acceso, setAcceso] = useState<any>(null);   // se enseña UNA vez

  const estado: string | null = c.prueba_estado || null;
  const restan = c.prueba_fin ? Math.ceil((Date.parse(c.prueba_fin) - Date.now()) / 86400000) : null;
  const activa = estado === 'activa';
  const vencida = activa && restan != null && restan < 0;
  const urge = activa && restan != null && restan >= 0 && restan <= 3;

  /* El identificador se PROPONE, no se inventa: es visible para el cliente
     (vive en su acceso) y una heurística que se equivoca deja un nombre feo
     para siempre. Se sugiere y quien lo crea lo corrige. */
  const sugerido = String(c.companies?.nombre_comercial || c.companies?.nombre || c.nombre || '')
    .toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '').slice(0, 24);

  const accion = async (a: string, extra?: any) => {
    setOcupado(true);
    const r = await fetch('/api/crm/prueba-accion', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contact_id: c.id, accion: a, ...extra }),
    }).then(x => x.json()).catch(() => ({ error: 'Sin conexión' }));
    setOcupado(false);
    if (r.error) { flash(r.error); return; }
    setModo('');
    flash(a === 'extender' ? 'Prueba extendida' : a === 'reactivar' ? 'Prueba reabierta'
        : a === 'convertir' ? 'Marcada como cliente' : 'Prueba cerrada');
    recargar?.();
  };

  const crear = async () => {
    setOcupado(true);
    const r = await fetch('/api/crm/sacs-prueba', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contact_id: c.id, cuenta: cuenta.trim().toLowerCase(), dias }),
    }).then(x => x.json()).catch(() => ({ error: 'Sin conexión' }));
    setOcupado(false);
    if (r.error) { flash(r.error); return; }
    setAcceso(r);          // la contraseña se enseña una vez y no se guarda
    setModo('');
    flash('Cuenta creada y prueba iniciada');
    recargar?.();
  };

  const tono = vencida ? { borderColor: '#f0c4bd', background: '#fffbfa' }
             : urge ? { borderColor: '#f5dfae', background: '#fffdf7' } : null;

  return (
    <div style={{ ...D.cardM, ...(tono || {}) }}>
      <div style={D.h}>
        Prueba gratis
        {activa && restan != null && (
          <span style={{ ...D.chip(restan < 0 ? '#FBECEA' : urge ? '#FFF4E5' : '#EAF8F2', restan < 0 ? '#C0554E' : urge ? '#9a6a10' : '#1E8A63'), letterSpacing: 0, textTransform: 'none' }}>
            {restan < 0 ? `venció hace ${Math.abs(restan)} d` : restan === 0 ? 'termina hoy' : `quedan ${restan} d`}
          </span>
        )}
        {estado === 'terminada' && <span style={{ ...D.chip('#f1f0f4', '#6b6b74'), letterSpacing: 0, textTransform: 'none' }}>terminada</span>}
        {estado === 'cancelada' && <span style={{ ...D.chip('#FBECEA', '#C0554E'), letterSpacing: 0, textTransform: 'none' }}>cancelada</span>}
        {estado === 'convertida' && <span style={{ ...D.chip('#EAF8F2', '#1E8A63'), letterSpacing: 0, textTransform: 'none' }}>se volvió cliente</span>}
      </div>

      {/* Los datos de acceso se enseñan UNA vez, para dictarlos. No se guardan
          en el CRM: una contraseña almacenada «por comodidad» es una fuga
          esperando su turno, y el cliente la cambia en su primer acceso. */}
      {acceso && (
        <div style={{ background: '#F3F0FF', border: '1.5px solid #ddd6fb', borderRadius: 10, padding: '11px 13px', marginBottom: 11 }}>
          <div style={{ fontSize: '0.68rem', fontWeight: 800, color: '#5B4BD6', marginBottom: 6 }}>DÍCTALE ESTO — no se vuelve a mostrar</div>
          <div style={{ fontSize: '0.78rem', lineHeight: 1.7 }}>
            <div>Entra en <b>sacs5.sacscloud.com</b></div>
            <div>Cuenta: <b>{acceso.cuenta}</b></div>
            <div>Correo: <b>{acceso.email}</b></div>
            <div>Contraseña: <b style={{ fontFamily: 'ui-monospace, monospace' }}>{acceso.password_temporal}</b></div>
          </div>
          <button style={{ ...D.btnG, marginTop: 8 }} onClick={() => setAcceso(null)}>Ya la dicté</button>
        </div>
      )}

      {modo === 'crear' ? (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 9 }}>
            <div>
              <div style={D.fl}>Identificador de la cuenta</div>
              <input value={cuenta} onChange={e => setCuenta(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                placeholder={sugerido || 'mimarca'} style={D.fi} />
            </div>
            <div><div style={D.fl}>Días</div>
              <input type="number" min={1} max={60} value={dias} onChange={e => setDias(Number(e.target.value))} style={D.fi} /></div>
          </div>
          <div style={{ fontSize: '0.68rem', color: '#a5a2af', marginTop: 6, lineHeight: 1.6 }}>
            Se entra siempre por <b>sacs5.sacscloud.com</b>: el identificador es el nombre de la cuenta, <b>no un subdominio</b>. Dictarlo como dirección manda al cliente a una página que no existe.
          </div>
          <div style={{ display: 'flex', gap: 6, marginTop: 9 }}>
            <button style={{ ...D.btnP, opacity: cuenta.trim().length >= 3 && !ocupado ? 1 : .5 }}
              disabled={cuenta.trim().length < 3 || ocupado} onClick={crear}>
              {ocupado ? 'Creando…' : 'Crear cuenta y arrancar'}
            </button>
            <button style={D.btnG} onClick={() => setModo('')}>Cancelar</button>
          </div>
        </>
      ) : modo === 'extender' || modo === 'reabrir' ? (
        <>
          <div style={D.fl}>{modo === 'extender' ? 'Días extra' : 'Días de la nueva prueba'}</div>
          <input type="number" min={1} max={60} value={dias} onChange={e => setDias(Number(e.target.value))} style={{ ...D.fi, maxWidth: 120 }} />
          <div style={{ display: 'flex', gap: 6, marginTop: 9 }}>
            <button style={D.btnP} disabled={ocupado}
              onClick={() => accion(modo === 'extender' ? 'extender' : 'reactivar', { dias })}>
              {ocupado ? 'Guardando…' : modo === 'extender' ? 'Extender' : 'Reabrir la cuenta'}
            </button>
            <button style={D.btnG} onClick={() => setModo('')}>Cancelar</button>
          </div>
        </>
      ) : estado ? (
        <>
          <div style={{ fontSize: '0.82rem', fontWeight: 700 }}>
            {c.prueba_cuenta ? <>Cuenta <span style={{ fontFamily: 'ui-monospace, monospace' }}>{c.prueba_cuenta}</span></> : 'Sin cuenta de SACS ligada'}
          </div>
          <div style={{ fontSize: '0.75rem', color: vencida ? '#C0554E' : '#6b6b74', marginTop: 3 }}>
            {activa
              ? (restan != null && restan >= 0 ? `Termina el ${fmtLargo(c.prueba_fin)} · ${restan} ${restan === 1 ? 'día' : 'días'}` : `Venció el ${fmtLargo(c.prueba_fin)}`)
              : `Empezó el ${fmtLargo(c.prueba_inicio)} · ${c.prueba_dias || '—'} días`}
          </div>

          {/* Vencida ≠ terminada. Vencida es que la fecha pasó; terminada es que
              ya se asumió y se bloqueó la cuenta. Esta franja es esa ventana. */}
          {vencida && (
            <div style={{ marginTop: 9, background: '#FBECEA', border: '1px solid #f7c9c5', borderRadius: 9, padding: '9px 12px', fontSize: '0.76rem', color: '#C0554E', lineHeight: 1.5 }}>
              Ya venció y la cuenta sigue abierta. El cron la cierra de madrugada; si quieres el aviso hoy, ciérrala aquí.
            </div>
          )}
          {(estado === 'terminada' || estado === 'cancelada') && (
            <div style={{ marginTop: 9, background: c.prueba_bloqueada_at ? '#f7f6fb' : '#FBECEA', border: `1px solid ${c.prueba_bloqueada_at ? '#e7e4f2' : '#f7c9c5'}`, borderRadius: 9, padding: '9px 12px', fontSize: '0.75rem', color: c.prueba_bloqueada_at ? '#6b6b74' : '#C0554E', lineHeight: 1.55 }}>
              {c.prueba_bloqueada_at
                ? 'La cuenta muestra el aviso de fin de prueba, con su botón de WhatsApp para contratar.'
                : 'La cuenta NO tiene el aviso puesto. El cron lo reintenta cada madrugada.'}
            </div>
          )}

          <div style={{ display: 'flex', gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
            {activa && <button style={D.btnA} onClick={() => { setDias(7); setModo('extender'); }}>Extender</button>}
            {activa && <button style={D.btnG} disabled={ocupado} onClick={() => accion('terminar')}>Cerrar ya</button>}
            {!activa && estado !== 'convertida' && <button style={D.btnA} onClick={() => { setDias(7); setModo('reabrir'); }}>Reabrir</button>}
            {estado !== 'convertida' && <button style={D.btnG} disabled={ocupado} onClick={() => accion('convertir')}>Ya compró</button>}
            {c.whatsapp && (
              <a style={D.btnG} target="_blank" rel="noreferrer"
                href={`https://wa.me/${String(c.whatsapp).replace(/\D/g, '')}`}>WhatsApp</a>
            )}
          </div>
        </>
      ) : (
        <>
          <div style={{ fontSize: '0.78rem', color: '#6b6b74', lineHeight: 1.55 }}>
            Sin prueba. Al crearle la cuenta, el lead pasa a la etapa <b>Prueba gratis</b> y entra solo a la cadencia de onboarding de 14 días.
          </div>
          <div style={{ marginTop: 9 }}>
            <button style={D.btnP} onClick={() => { setCuenta(sugerido); setModo('crear'); }}>Crear cuenta de prueba</button>
          </div>
        </>
      )}
    </div>
  );
}

/* Los campos, agrupados por PARA QUÉ sirven: para llamarle, o para venderle. */
/**
 * De dónde llegó este lead.
 *
 * El origen ya se pintaba como una etiqueta suelta ("Página de agenda"), que
 * es de dónde LLENÓ el formulario, no de dónde VENÍA. La atribución completa
 * se guarda desde que agenda (propiedades.atribucion) y esto la muestra: la
 * campaña que lo trajo, la página donde cayó y con qué dispositivo.
 */
/* El siguiente paso es LA pregunta al abrir una ficha: qué sigue y cuándo.
   Vivía solo en Seguimiento; aquí es una captura de dos campos sin salir. */
function SiguientePaso({ c, guardar, guardando }: any) {
  const [paso, setPaso] = useState<string | null>(null);
  const [fecha, setFecha] = useState<string | null>(null);
  const vPaso = paso !== null ? paso : (c.proximo_paso || '');
  const vFecha = fecha !== null ? fecha : (c.next_followup || '');
  const sucio = paso !== null || fecha !== null;
  const vencido = c.next_followup && c.next_followup < new Date().toISOString().slice(0, 10);
  return (
    <div style={D.cardM}>
      <div style={D.h}>Siguiente paso{vencido && <span style={{ ...D.hr, background: '#FEF0EF', color: '#C0554E' }}>vencido</span>}</div>
      {/* Captura rápida a propósito (la excepción a "se lee escrita"): el
          siguiente paso se apunta en caliente, sin entrar a editar. La fecha
          NO usa el date nativo del navegador (mm/dd/yyyy gringo, fuera de
          tokens): chips de atajo + dd/mm/aaaa escrito. */}
      <div style={D.fl}>Qué sigue</div>
      <input style={D.fi} value={vPaso} onChange={e => setPaso(e.target.value)} placeholder="ej. mandarle la cotización…" />
      <div style={D.fl}>Para cuándo</div>
      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginBottom: 7 }}>
        {[['Mañana', 1], ['En 3 días', 3], ['Próx. semana', 7]].map(([l, n]) => {
          const d = new Date(); d.setDate(d.getDate() + (n as number));
          const iso = d.toISOString().slice(0, 10);
          const on = vFecha === iso;
          return <button key={l as string} onClick={() => setFecha(iso)} style={{
            border: `1px solid ${on ? '#9B8CFA' : '#e6e5ec'}`, background: on ? '#EEECFE' : '#fff',
            color: on ? '#5B4BD6' : '#5c5966', borderRadius: 999, padding: '4px 11px',
            fontSize: '0.7rem', fontWeight: on ? 800 : 600, cursor: 'pointer', fontFamily: 'inherit',
          }}>{l}</button>;
        })}
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <input style={{ ...D.fi, width: 130 }} placeholder="dd/mm/aaaa" inputMode="numeric"
          value={vFecha ? vFecha.split('-').reverse().join('/') : ''}
          onChange={e => {
            const m = e.target.value.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/);
            if (!e.target.value) setFecha('');
            else if (m) {
              const y = m[3] ? (m[3].length === 2 ? '20' + m[3] : m[3]) : String(new Date().getFullYear());
              setFecha(`${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`);
            } else setFecha(vFecha);   // no rompe lo ya elegido mientras teclea
          }} />
        <button style={{ ...D.btnP, opacity: sucio ? 1 : .45 }} disabled={!sucio || guardando}
          onClick={async () => { if (await guardar({ proximo_paso: vPaso || null, next_followup: vFecha || null })) { setPaso(null); setFecha(null); } }}>
          {guardando ? '…' : 'Guardar paso'}</button>
      </div>
    </div>
  );
}

/* Lo último que pasó: la ficha responde "¿en qué quedamos?" sin cambiar de
   pestaña. La historia completa sigue viviendo en Seguimiento. */
function LoUltimo({ c }: any) {
  const acts = (c.activities || []).filter((a: any) => !esRuido(a))
    .sort((a: any, b: any) => String(b.created_at).localeCompare(String(a.created_at))).slice(0, 6);
  const tel = c.whatsapp || c.telefono;
  // El vacío con propósito: si no ha pasado nada, la tarjeta empuja el
  // primer toque en vez de quedarse callada.
  if (!acts.length) return (
    <div style={D.cardA}>
      <div style={D.h}>Lo último</div>
      <div style={{ fontSize: '0.78rem', color: '#8a8590', lineHeight: 1.5 }}>
        Aún no hay actividad con este lead.
        {tel && <> El primer toque es el que abre todo — <a href={waLink(tel)} style={{ color: '#5B4BD6', fontWeight: 700, textDecoration: 'none' }}>mándale el primer WhatsApp →</a></>}
      </div>
    </div>
  );
  return (
    <div style={D.cardA}>
      <div style={D.h}>Lo último</div>
      {acts.map((a: any) => (
        <div key={a.id} style={{ display: 'flex', gap: 10, alignItems: 'baseline', padding: '5px 0', borderTop: '1px solid #f7f7fa' }}>
          <span style={{ fontSize: '0.66rem', color: '#a5a2af', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{fmtDate(a.created_at)}</span>
          <span style={{ fontSize: '0.78rem', color: '#3f3b4d', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={a.titulo || ''}>{a.titulo || tipoActividad(a.tipo)}</span>
        </div>
      ))}
    </div>
  );
}

/* La pastilla de «esto pasó fuera del CRM»: el degradado lila→rosa de la casa,
   el mismo de «sin fecha» en el taller. No es una alarma —que una conversación
   haya pasado por otro teléfono no tiene nada de malo—, es una marca de
   procedencia. */
const SIN_CRM = {
  background: 'linear-gradient(100deg,#EEECFE,rgba(244,168,205,.42))',
  color: '#9c3d70',
  border: '1px solid rgba(217,83,142,.16)',
} as const;

/* ── CÓMO LLEGÓ ───────────────────────────────────────────────────────────
   Todo lo de adquisición, junto y en su pestaña: de dónde vino, cuánto miró
   antes de escribir, y con qué puntaje entró.
   Estaba partido en dos sitios —la tarjeta «De dónde llegó» dentro de Info
   general y la franja del héroe— y ninguno de los dos es donde se busca: esto
   se lee UNA vez, antes de la primera llamada, y después estorba en la pestaña
   que se abre cada día. */
function ComoLlego({ c }: any) {
  const a = c?.propiedades?.atribucion;
  const paginas = c.page_count || a?.paginas_vistas || 0;
  const cifra = (l: string, v: any, sub?: string, color?: string) => (
    <div style={{ minWidth: 92 }}>
      <div style={{ fontSize: '1.35rem', fontWeight: 750, lineHeight: 1.1, color: color || '#4b4560' }}>{v}</div>
      <div style={{ fontSize: '0.62rem', color: '#8a8796', letterSpacing: '.04em', textTransform: 'uppercase' }}>{l}</div>
      {sub && <div style={{ fontSize: '0.68rem', color: '#a5a2af', marginTop: 2 }}>{sub}</div>}
    </div>
  );
  const min = Math.round(Number(c.total_time_on_site || 0) / 60);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 14, alignItems: 'start' }}>
      <div>
        <DeDondeLlego c={c} forzar />
      </div>
      <div>
        <div style={D.cardA}>
          <div style={D.h}>Lo que miró antes de escribir</div>
          <div style={{ display: 'flex', gap: 22, flexWrap: 'wrap' }}>
            {cifra('Señal web', c.lead_score ? `${c.lead_score}/100` : '—', 'qué tan caliente entró', c.lead_score >= 60 ? '#1E8A63' : c.lead_score ? '#5B4BD6' : undefined)}
            {cifra('Páginas', paginas || '—', paginas ? 'del sitio, antes de dejar sus datos' : undefined)}
            {min > 0 && cifra('En el sitio', `${min} min`)}
          </div>
          {/* El puntaje se explica: «50/100» sin contexto no le dice nada a
              quien va a llamar, y es el número que más se mira aquí. */}
          <div style={{ fontSize: '0.73rem', color: '#8a8796', lineHeight: 1.55, marginTop: 11, paddingTop: 10, borderTop: '1px solid #f5f4f8' }}>
            La señal web sube con lo que hizo solo: páginas de producto, precios, volver al sitio, abrir un correo.
            Lo que hacemos nosotros —llamarle, escribirle— no la mueve. El detalle de las cinco fuentes está en <b>Señales</b>.
          </div>
        </div>
        <div style={D.cardA}>
          <div style={D.h}>Cómo nos encontró</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 11 }}>
            {([['Fuente', c.utm_source], ['Medio', c.utm_medium], ['Campaña', c.utm_campaign],
               ['Contenido', c.utm_content], ['Cómo se dio de alta', c.origen_alta], ['Partner', c.referrer_partner_id ? 'sí' : null]] as [string, any][])
              .map(([l, v]) => (
                <div key={l} style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '0.58rem', fontWeight: 800, letterSpacing: '.07em', textTransform: 'uppercase', color: '#a5a2af' }}>{l}</div>
                  <div title={v ? String(v) : 'sin dato'} style={{ fontSize: '0.82rem', fontWeight: v ? 700 : 500, marginTop: 2, color: v ? '#241d43' : '#c9c7d0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{v || '—'}</div>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── CONVERSACIONES FUERA DEL CRM ─────────────────────────────────────────
   Lo que se habló desde el celular de alguien, un grupo o un número que no
   está conectado. Antes se perdía en ese teléfono y seis semanas después nadie
   podía reconstruir por qué el lead dijo que sí o que no.
   Se guarda como una actividad más —mismo `tipo` del canal—, así que cuenta
   como toque para la etapa y para el esfuerzo. No es una gestión paralela: es
   la misma gestión, hecha por otro teléfono. */
function Conversaciones({ c, recargar, flash }: any) {
  const [medio, setMedio] = useState('wa_otro');
  const [cuando, setCuando] = useState(new Date().toISOString().slice(0, 10));
  const [donde, setDonde] = useState('');
  const [nota, setNota] = useState('');
  const [yendo, setYendo] = useState(false);

  const lista = (c.activities || []).filter(esFueraCrm)
    .sort((x: any, y: any) => String(y.metadata?.ocurrio || y.created_at).localeCompare(String(x.metadata?.ocurrio || x.created_at)));

  async function guardar() {
    if (!nota.trim()) return;
    setYendo(true);
    const m = medioFuera(medio);
    const ocurrio = new Date(cuando + 'T12:00:00').toISOString();
    const r = await fetch('/api/crm/activities', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contact_id: c.id, company_id: c.company_id || null,
        tipo: m.tipo,
        titulo: `${m.l}${donde.trim() ? ' · ' + donde.trim() : ''}`,
        descripcion: nota.trim(),
        metadata: { fuera_crm: true, medio, donde: donde.trim() || null, ocurrio },
      }),
    }).then(x => x.json()).catch(() => null);
    setYendo(false);
    if (!r || r.error) { flash?.(r?.error || 'No se pudo guardar'); return; }
    // El último contacto se mueve solo desde el API con los tipos de toque;
    // aquí solo se refresca para que la ficha lo muestre al instante.
    setNota(''); setDonde('');
    flash?.('Queda registrada · cuenta como contacto');
    await recargar?.();
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(330px, 1fr))', gap: 14, alignItems: 'start' }}>
      <div style={D.cardA}>
        <div style={D.h}>Conversaciones<span style={D.hr}>{lista.length}</span></div>
        {lista.length === 0 && (
          <div style={{ fontSize: '0.78rem', color: '#8a8590', lineHeight: 1.55 }}>
            Nada registrado todavía. Aquí va lo que se habló por fuera —el celular de alguien, un grupo,
            un número que no está conectado—, para que la siguiente gestión no arranque a ciegas.
          </div>
        )}
        {lista.map((a: any) => {
          const m = medioFuera(a.metadata?.medio);
          return (
            <div key={a.id} style={{ padding: '10px 0', borderTop: '1px solid #f5f4f8' }}>
              <div style={{ display: 'flex', gap: 9, alignItems: 'baseline', flexWrap: 'wrap' }}>
                <span style={{ ...SIN_CRM, borderRadius: 20, padding: '2px 9px', fontSize: '0.64rem', fontWeight: 800, whiteSpace: 'nowrap' }}>{m.corto}</span>
                <b style={{ fontSize: '0.82rem' }}>{fmtDate(a.metadata?.ocurrio || a.created_at)} · {m.l}</b>
                {a.metadata?.donde && <span style={{ fontSize: '0.72rem', color: '#8a8796' }}>{a.metadata.donde}</span>}
                {a.created_by && <span style={{ marginLeft: 'auto', fontSize: '0.7rem', color: '#a5a2af' }}>lo registró {a.created_by}</span>}
              </div>
              {a.descripcion && <div style={{ fontSize: '0.8rem', color: '#3f3b4d', lineHeight: 1.55, marginTop: 4 }}>{a.descripcion}</div>}
            </div>
          );
        })}
      </div>

      <div style={D.cardA}>
        <div style={D.h}>Registrar una conversación</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
          <div><div style={D.fl}>Cuándo</div><input type="date" style={D.fi} value={cuando} onChange={e => setCuando(e.target.value)} /></div>
          <div><div style={D.fl}>Por dónde</div>
            <select style={D.fi} value={medio} onChange={e => setMedio(e.target.value)}>
              {MEDIOS_FUERA.map(m => <option key={m.v} value={m.v}>{m.l}</option>)}
            </select>
          </div>
        </div>
        <div style={{ marginTop: 10 }}>
          <div style={D.fl}>Número o medio</div>
          <input style={D.fi} value={donde} onChange={e => setDonde(e.target.value)} placeholder="55 1234 5678 · grupo «Sacs · Jeen»" />
        </div>
        <div style={{ marginTop: 10 }}>
          <div style={D.fl}>Qué se habló</div>
          <textarea style={{ ...D.fi, minHeight: 74, resize: 'vertical' }} value={nota} onChange={e => setNota(e.target.value)}
            placeholder="Lo que hay que recordar para la siguiente gestión." />
        </div>
        <div style={{ display: 'flex', gap: 9, alignItems: 'center', marginTop: 11, flexWrap: 'wrap' }}>
          <button style={{ ...D.btnP, opacity: yendo || !nota.trim() ? .5 : 1 }} disabled={yendo || !nota.trim()} onClick={guardar}>
            {yendo ? 'Guardando…' : 'Guardar'}
          </button>
          <span style={{ fontSize: '0.72rem', color: '#8a8796' }}>
            Queda en «Lo último» y en la línea de tiempo, marcada como fuera del CRM, y cuenta como contacto.
          </span>
        </div>
      </div>
    </div>
  );
}

function DeDondeLlego({ c, forzar }: any) {
  const a = c?.propiedades?.atribucion;
  const oBase = origenDe(origenDeRegistro(c));
  // Mismo problema que en el chip de Reuniones: si el utm_source no está
  // catalogado (newsletter, bing, un partner), `origenDeRegistro` cae al
  // genérico por `fuente` y el encabezado dice "Página de agenda" tapando el
  // canal real. Cuando eso pasa y sí hay un utm_source, se muestra tal cual.
  const crudoUtm = String(c?.utm_source || '').trim();
  // Y solo si NADIE lo capturó a mano: `propiedades.origen_cuenta` también
  // produce 'agenda'/'sitio_web', y la regla del catálogo (origenes.ts) es que lo
  // capturado gana. Sin este guard, un vendedor que corrige el origen a "Sitio
  // web" veía la tarjeta seguir diciendo "Partner_x".
  const capturadoAMano = !!c?.propiedades?.origen_cuenta;
  const generico = !capturadoAMano && (!oBase.v || oBase.v === 'agenda' || oBase.v === 'sitio_web');
  const o = generico && crudoUtm
    ? { ...oBase, l: crudoUtm.charAt(0).toUpperCase() + crudoUtm.slice(1) }
    : oBase;
  const p = a?.primer_toque, u = a?.ultimo_toque;
  // El encabezado sale de `c.utm_source`, que se escribió con toqueDeOrigen():
  // el primer toque CON CANAL. Las filas leían el primer toque CRUDO, y con una
  // 1ª visita directa + un anuncio después la tarjeta se contradecía sola:
  // "TikTok" en grande y justo debajo "Llegó sin campaña identificable", con
  // Campaña y Medio vacíos y la campaña real escondida en "Volvió por".
  // `org` es el mismo toque que alimentó las columnas utm_*.
  const conCanal = (t: any) => !!(t?.fuente || t?.campana || (t?.click_ids && Object.keys(t.click_ids).length));
  const org = conCanal(p) ? p : (conCanal(u) ? u : p);
  const hayCampana = !!(org?.fuente || org?.campana || org?.referrer);

  const fila = (l: string, v: any) => v ? (
    <div style={{ display: 'flex', gap: 10, padding: '6px 0', borderTop: '1px solid #f5f4f8', fontSize: '0.75rem' }}>
      <span style={{ color: '#a5a2af', flexShrink: 0, minWidth: 92 }}>{l}</span>
      <span style={{ color: '#3f3b4d', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }} title={String(v)}>{String(v)}</span>
    </div>
  ) : null;

  // En móvil, si el origen es "Sin definir" y no hay campaña ni actividad,
  // la card entera es redundante: los chips de arriba ya lo dicen.
  const esMovilO = useIsMobile();
  if (!forzar && esMovilO && o.l === 'Sin definir' && !hayCampana && !a?.paginas_vistas) return null;
  return (
    /* Azul: nada de esto se captura, todo lo escribió la atribución al llegar. */
    <div style={D.cardA}>
      <div style={D.h}>De dónde llegó{a?.paginas_vistas ? <span style={D.hr}>{a.paginas_vistas} páginas vistas</span> : null}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingBottom: 4 }}>
        <span style={{ width: 8, height: 8, borderRadius: 99, background: o.color, flexShrink: 0 }} />
        <span style={{ fontSize: '0.85rem', fontWeight: 800 }}>{o.l}</span>
      </div>
      {!hayCampana && (
        <div style={{ fontSize: '0.72rem', color: '#a5a2af', lineHeight: 1.5, paddingTop: 4 }}>
          Llegó sin campaña identificable (tráfico directo o referrer oculto).
        </div>
      )}
      {fila('Campaña', org?.campana)}
      {fila('Medio', org?.medio)}
      {fila('Contenido', org?.contenido)}
      {fila('Cayó en', org?.landing)}
      {fila('Referido de', org?.referrer)}
      {u && u !== org && (u.fuente !== org?.fuente || u.campana !== org?.campana) && fila('Volvió por', [u.fuente, u.campana].filter(Boolean).join(' · '))}
      {/* Cuando gana el ÚLTIMO toque (1ª visita orgánica + anuncio después, el
          caso típico), todas las filas de arriba cuentan esa segunda visita y la
          primera desaparecía de la tarjeta por completo: una tarjeta que se
          titula "De dónde llegó" acababa contando solo por dónde volvió. */}
      {org === u && p && fila('Primer contacto', [p.campana, p.referrer, p.landing].filter(Boolean).join(' · '))}
      {fila('Dispositivo', [a?.dispositivo, a?.navegador].filter(Boolean).join(' · '))}
      {/* El bloque crudo de TikTok: el anuncio y el formulario EXACTOS que lo
          trajeron, y la fecha real del lead (la del anuncio, no la del import).
          Si entró por hoja sin fecha, se dice — adivinar es peor. */}
      {c.propiedades?.tiktok?.anuncio ? fila('Anuncio', c.propiedades.tiktok.anuncio) : null}
      {c.propiedades?.tiktok?.formulario ? fila('Formulario', c.propiedades.tiktok.formulario) : null}
      {c.propiedades?.tiktok ? fila('Registro real', c.propiedades.tiktok.creado
        ? new Date(c.propiedades.tiktok.creado).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' })
        : 'sin fecha original (entró por hoja)') : null}
      {c.lead_score ? fila('Puntaje', `${c.lead_score}/100`) : null}
    </div>
  );
}

function Campos({ c, guardar, guardando, setSucio }: any) {
  const esMovilC = useIsMobile();
  const [verVacios, setVerVacios] = useState(false);
  // La ficha se LEE escrita (patrón de la ficha del cliente): héroe con chips,
  // la franja de lo derivado, y los datos como texto. Los inputs solo salen al
  // pedir Editar — ocho cajas abiertas para venir a LEER eran puro ruido.
  const [f, setF] = useState<any>({});
  const [editando, setEditando] = useState(false);
  const [accion, setAccion] = useState<'' | 'pausa' | 'descarte'>('');
  const [pausaHasta, setPausaHasta] = useState('');
  const [pausaRazon, setPausaRazon] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [motivoDesc, setMotivoDesc] = useState('');
  const [equipo, setEquipo] = useState<any[]>([]);
  const [cfg, setCfg] = useState<Record<string, { v: string; l: string }[]>>({});
  const [copiado, setCopiado] = useState('');
  const giros = useGiros();
  const v = (k: string) => (f[k] !== undefined ? f[k] : (c[k] ?? '')) as any;
  const set = (k: string, val: any) => setF((p: any) => ({ ...p, [k]: val }));
  const prop = (k: string) => (f[`p_${k}`] !== undefined ? f[`p_${k}`] : (c.propiedades?.[k] ?? '')) as any;
  const sucio = Object.keys(f).length > 0;
  useEffect(() => { setSucio?.((p: any) => ({ ...p, campos: sucio })); }, [sucio, setSucio]);
  useEffect(() => {
    fetch('/api/crm/whatsapp/equipo').then(r => r.json()).then(j => setEquipo(j.equipo || [])).catch(() => {});
    fetch('/api/crm/campos-config').then(r => r.json()).then(j => setCfg(j.campos || {})).catch(() => {});
  }, []);
  const opciones = (campo: string, def: { v: string; l: string }[]) => (cfg[campo]?.length ? cfg[campo] : def);
  const etiqueta = (campo: string, val: any) => opciones(campo, []).find(o => o.v === val)?.l || null;

  async function aplicar() {
    const patch: any = {};
    Object.entries(f).forEach(([k, val]) => { if (!k.startsWith('p_')) patch[k] = val === '' ? null : val; });
    const props = { ...(c.propiedades || {}) };
    Object.entries(f).forEach(([k, val]) => { if (k.startsWith('p_')) props[k.slice(2)] = val || null; });
    if (Object.keys(f).some(k => k.startsWith('p_'))) patch.propiedades = props;
    if (await guardar(patch)) setF({});
  }

  const copiar = (txt: string, k: string) => {
    navigator.clipboard?.writeText(txt).then(() => { setCopiado(k); setTimeout(() => setCopiado(''), 1400); }).catch(() => {});
  };

  /* Un dato escrito, no una caja. Lo vacío se dice ("sin capturar") en gris. */
  // Lo vacío es un guion quieto (title dice "sin capturar"): seis letreros de
  // "sin capturar" en gris eran una letanía. Lo largo (correo) se corta con
  // puntos suspensivos y el valor completo vive en el title y en "copiar".
  const leido = (k: string, val: any, extra?: any) => (
    <div style={{ minWidth: 0 }}>
      <div style={{ fontSize: '0.58rem', fontWeight: 800, letterSpacing: '.07em', textTransform: 'uppercase' as const, color: '#a5a2af' }}>{k}</div>
      <div style={{ fontSize: '0.88rem', fontWeight: val ? 700 : 500, marginTop: 3, color: val ? '#241d43' : '#c9c7d0', display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
        <span title={val ? String(val) : 'sin capturar'} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' as const }}>{val || '—'}</span>
        {extra}
      </div>
    </div>
  );
  const dato = (k: string, val: any, color?: string, sub?: string) => (
    <div>
      <div style={{ fontSize: '0.58rem', fontWeight: 800, textTransform: 'uppercase' as const, letterSpacing: '.07em', color: '#9c99a6' }}>{k}</div>
      <div style={{ fontSize: '0.95rem', fontWeight: 800, marginTop: 3, color: color || '#241d43' }}>{val}</div>
      {sub && <div style={{ fontSize: '0.66rem', color: '#8a8590' }}>{sub}</div>}
    </div>
  );
  const chip = (txt: any, bg = '#f4f3f7', col = '#6b7280', title?: string) => (
    <span title={title} style={{ fontSize: '0.66rem', fontWeight: 700, borderRadius: 20, padding: '3px 10px', background: bg, color: col, whiteSpace: 'nowrap' as const }}>{txt}</span>
  );
  const btnCopiar = (txt: string, k: string) => (
    <button onClick={() => copiar(txt, k)} title="Copiar"
      style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: '0.62rem', fontWeight: 800, color: copiado === k ? '#1E8A63' : '#b3b1bb', fontFamily: 'inherit', padding: 0, whiteSpace: 'nowrap' }}>
      {copiado === k ? 'copiado ✓' : 'copiar'}
    </button>
  );

  // ── Lo que el héroe cuenta ──
  const estP = pintaEstatus(c.estatus_lead, c.retenido_hasta);
  const llegoRealF = c.propiedades?.tiktok?.creado || c.created_at;
  const o = origenDe(origenDeRegistro(c));
  const toques = (c.activities || []).filter((a: any) => ['llamada', 'email_enviado', 'whatsapp_enviado'].includes(a.tipo)).length;
  const sinC = dias(c.last_contact_at || c.created_at);
  const iniciales = String([c.nombre, c.apellido].filter(Boolean).join(' ') || c.email || '?').trim().split(/\s+/).slice(0, 2).map((w: string) => w[0]).join('').toUpperCase();
  const giroTxt = (giros.giros.find((x: any) => x.v === (prop('giro_negocio') || c.giro))?.l) || null;
  const dueno = equipo.find(m => m.id === c.owner_id)?.nombre || null;
  const rejilla = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '14px 16px' } as const;
  const separador = { marginTop: 14, borderTop: '1px solid #f4f3f7', paddingTop: 12 } as const;
  // Select con el acabado del input: el chevron nativo del navegador
  // desentonaba junto a los campos de texto.
  const selE = { ...D.fi, appearance: 'none' as const, WebkitAppearance: 'none' as const,
    backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M1 1l4 4 4-4' stroke='%23a5a2af' stroke-width='1.6' fill='none' stroke-linecap='round'/%3E%3C/svg%3E\")",
    backgroundRepeat: 'no-repeat', backgroundPosition: 'right 10px center', paddingRight: 26 };
  const tel = c.whatsapp || c.telefono;
  const pausaActiva = c.retenido_hasta && new Date(c.retenido_hasta) > new Date();

  return (
    <>
      <div style={D.cardM}>
        {/* ── Héroe: quién es, en una mirada ── */}
        <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          {!esMovilC && <div style={{ width: 44, height: 44, borderRadius: 12, background: '#EEECFE', color: '#4536BE', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: '1.05rem', flexShrink: 0 }}>{iniciales}</div>}
          <div style={{ flex: 1, minWidth: 190 }}>
            {/* El nombre ya está en la cabecera, dos centímetros arriba: aquí
                se decía por tercera vez en la misma pantalla. El héroe se queda
                con lo suyo, que es el negocio del que hablamos. */}
            {!esMovilC && (
            <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#241d43', letterSpacing: '-.015em', lineHeight: 1.2 }}>
              {c.companies?.nombre || 'sin empresa capturada'}
              {giroTxt && <span style={{ display: 'block', fontSize: '0.76rem', fontWeight: 500, color: '#8a8590', marginTop: 3 }}>{giroTxt}</span>}
            </div>
            )}
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: esMovilC ? 0 : 8, alignItems: 'center' }}>
              {chip(estP.label, estP.fondo, estP.tinta, 'Estatus del lead (derivado de hechos)')}
              {o.l === 'Sin definir'
                ? <span title="Por dónde llegó" style={{ fontSize: '0.72rem', color: '#a5a2af' }}>origen sin definir</span>
                : chip(o.l, '#E3EDFD', '#2C5FC4', 'Por dónde llegó')}
              {/* La campaña ya vive en "De dónde llegó": repetirla aquí era ruido. */}
              {pausaActiva && c.retenido_razon ? chip(`pausa: ${c.retenido_razon}`, '#FFF4E5', '#9a6a10') : null}
            </div>
          </div>
          <div className="ficha-acciones" style={{ display: 'flex', gap: 6, flexShrink: 0, flexWrap: 'wrap' }}>
            {/* El mismo lugar en los dos modos: Editar se vuelve Guardar/Cancelar
                y nada se recorre. El commit es inequívoco. */}
            {/* Tres botones del mismo peso encima de la ficha hacían que ninguno
                se leyera como el que sigue. Editar es el único con caja; pausar
                y descartar bajan a texto: se hacen una vez y cierran el lead. */}
            {!editando ? (<>
              <button style={D.btnA} onClick={() => setEditando(true)}>Editar</button>
              <span style={{ display: 'flex', gap: 12, alignItems: 'center', width: '100%', marginTop: 2 }}>
                <button onClick={() => {
                  const d = new Date(); d.setDate(d.getDate() + 14);
                  setAccion(accion === 'pausa' ? '' : 'pausa'); setPausaHasta(d.toISOString().slice(0, 10)); setPausaRazon('');
                }} style={{ border: 'none', background: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit', fontSize: '0.76rem', fontWeight: 600, color: '#9a6a10' }}>Pidió tiempo</button>
                {c.calificacion !== 'no_califica' && (
                  <button onClick={() => { setAccion(accion === 'descarte' ? '' : 'descarte'); setCatDesc(''); setMotivoDesc(''); }}
                    style={{ border: 'none', background: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit', fontSize: '0.76rem', fontWeight: 600, color: '#C0554E' }}>No le interesa</button>
                )}
              </span>
            </>) : (<>
              {/* Mismo rincón en los dos modos; a media captura las acciones de
                  estatus no aplican y solo estorbarían. */}
              <button style={{ ...D.btnP, opacity: sucio ? 1 : .45 }} disabled={!sucio || guardando}
                onClick={async () => { await aplicar(); setEditando(false); }}>{guardando ? 'Guardando…' : 'Guardar'}</button>
              <button style={D.btnA} onClick={() => { setF({}); setEditando(false); }}>Cancelar</button>
            </>)}
          </div>
        </div>

        {/* ── Acciones inline (sin modal sobre el cajón) ── */}
        {accion === 'pausa' && (
          <div style={{ ...separador, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <div><div style={D.fl}>Volver a marcarle el</div><input type="date" style={{ ...D.fi, width: 160 }} value={pausaHasta} onChange={e => setPausaHasta(e.target.value)} /></div>
            <div style={{ flex: '1 1 200px' }}><div style={D.fl}>Razón</div><input style={D.fi} value={pausaRazon} onChange={e => setPausaRazon(e.target.value)} placeholder="ej. abre sucursal en octubre…" /></div>
            <button style={{ ...D.btnP, background: '#E8A838' }} onClick={async () => {
              if (await guardar({ retenido_hasta: pausaHasta + 'T12:00:00Z', retenido_razon: pausaRazon.trim() || null })) setAccion('');
            }}>Pausar</button>
            {c.retenido_hasta && <button style={D.btnA} onClick={async () => { if (await guardar({ retenido_hasta: null, retenido_razon: null })) setAccion(''); }}>Quitar pausa</button>}
          </div>
        )}
        {accion === 'descarte' && (
          <div style={{ ...separador, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <div><div style={D.fl}>¿Por qué?</div>
              <select style={{ ...selE, width: 210 }} value={catDesc} onChange={e => setCatDesc(e.target.value)}>
                <option value="">— elegir categoría —</option>
                {opciones('descarte_categoria', []).map(x => <option key={x.v} value={x.v}>{x.l}</option>)}
              </select>
            </div>
            <div style={{ flex: '1 1 200px' }}><div style={D.fl}>Motivo</div><input style={D.fi} value={motivoDesc} onChange={e => setMotivoDesc(e.target.value)} placeholder="una frase basta…" /></div>
            <button style={{ ...D.btnP, background: '#EF7A72' }} onClick={async () => {
              if (await guardar({ calificacion: 'no_califica', calificacion_motivo: motivoDesc.trim() || null, calificacion_at: new Date().toISOString(), descarte_categoria: catDesc || 'otro', estatus_lead: 'descartado', estatus_lead_at: new Date().toISOString() })) setAccion('');
            }}>Confirmar descarte</button>
          </div>
        )}

        {/* ── La franja derivada: números que NO se capturan ── */}
        <div style={{ display: 'flex', gap: 26, flexWrap: 'wrap', ...separador }}>
          {dato('Llegó', fmtDate(llegoRealF), undefined, c.propiedades?.tiktok?.creado ? 'fecha real del anuncio' : undefined)}
          {dato('Último contacto', c.last_contact_at ? (sinC === 0 ? 'hoy' : sinC === 1 ? 'ayer' : `hace ${sinC} d`) : 'nunca', c.last_contact_at && sinC != null && sinC > 14 ? '#C0554E' : undefined)}
          {dato('Toques', toques || '—')}
          {dato('Reuniones', (c.bookings || []).length || '—')}
          {dato('Cotizaciones', (c.quotes || []).length || '—')}
          {/* La señal web y las páginas vistas se mudaron a «Cómo llegó»: son
              de adquisición y se leen una vez, no cada que abres la ficha. */}
        </div>

        {/* ── Los datos, ESCRITOS (los inputs salen al Editar) ── */}
        {!editando ? (() => {
          /* ── TRES TARJETAS, LAS MISMAS DE LA FICHA DEL CLIENTE ──
             El negocio · Quién decide · Qué necesita. Antes era una rejilla
             plana de diez campos donde el correo, el giro y la urgencia pesaban
             igual, y ninguno era el que le pedimos a un cliente. Así, lo que se
             captura de lead sirve tal cual el día que compra: no se recaptura
             nada y las dos fichas se leen igual.
             La tercera es la de «Facturación» del cliente cambiada por lo que
             sí aplica antes de comprar: qué plan quiere, para cuándo y con
             cuánto. */
          const tarjeta = (titulo: string, campos: [string, any, any?][]) => {
            const hay = campos.filter(x => x[1]);
            // En móvil solo se pintan los que tienen algo: nueve guiones en
            // una columna son nueve renglones de nada.
            const ver = (esMovilC && !verVacios) ? (hay.length ? hay : campos.slice(0, 1)) : campos;
            return (
              /* `minWidth: 0` o las tres tarjetas no caben: un correo largo le
                 impone al track su ancho mínimo de contenido y la rejilla se
                 rompe a dos columnas aunque el espacio alcance. */
              <div style={{ background: '#fff', border: '1px solid #efedf5', borderRadius: 12, padding: '13px 15px', display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                <div style={{ fontSize: '0.6rem', fontWeight: 800, letterSpacing: '.09em', textTransform: 'uppercase' as const, color: '#a5a2af', marginBottom: 9 }}>{titulo}</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(118px, 1fr))', gap: '10px 14px' }}>
                  {ver.map(([l2, v2, extra]) => <span key={l2} style={{ minWidth: 0 }}>{leido(l2, v2, extra)}</span>)}
                </div>
              </div>
            );
          };
          const vacios = [c.companies?.nombre, giroTxt, c.sucursales_interes, c.telefono, c.rol || c.puesto, dueno].filter(x => !x).length;
          return (
          <div style={separador}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 12, alignItems: 'stretch' }}>
              {tarjeta('El negocio', [
                ['Empresa', c.companies?.nombre],
                ['Giro', giroTxt],
                ['Sucursales', c.sucursales_interes || c.companies?.sucursales],
                ['Modelo', c.modelo_negocio],
                ['Sistema actual', etiqueta('sistema_actual', prop('sistema_actual'))],
              ])}
              {tarjeta('Quién decide', [
                ['Correo', c.email, c.email && btnCopiar(c.email, 'email')],
                ['WhatsApp', c.whatsapp, c.whatsapp && <>{btnCopiar(c.whatsapp, 'wa')}<a href={waLink(c.whatsapp)} style={{ fontSize: '0.62rem', fontWeight: 800, color: '#5B4BD6', textDecoration: 'none', whiteSpace: 'nowrap' }}>abrir</a></>],
                ['Teléfono', c.telefono, c.telefono && btnCopiar(c.telefono, 'tel')],
                ['Puesto', c.rol || c.puesto],
                ['Dueño en el CRM', dueno],
              ])}
              {tarjeta('Qué necesita', [
                ['Plan de interés', c.plan_interes],
                ['Urgencia', etiqueta('urgencia', prop('urgencia'))],
                ['Presupuesto', etiqueta('presupuesto', prop('presupuesto')) || prop('presupuesto')],
                ['Qué sigue', c.proximo_paso],
              ])}
            </div>
            {esMovilC && vacios > 0 && (
              <button onClick={() => setVerVacios(x => !x)} style={{ border: 'none', background: 'none', padding: '8px 0 0', textAlign: 'left', fontSize: '0.78rem', fontWeight: 700, color: '#5B4BD6', cursor: 'pointer', fontFamily: 'inherit' }}>
                {verVacios ? 'Ocultar campos vacíos' : `Mostrar campos vacíos (${vacios})`}
              </button>
            )}
          </div>
          );
        })() : (
          <div style={separador}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
              <div><div style={D.fl}>Nombre</div><input style={D.fi} value={v('nombre')} onChange={e => set('nombre', e.target.value)} /></div>
              <div><div style={D.fl}>Apellido</div><input style={D.fi} value={v('apellido')} onChange={e => set('apellido', e.target.value)} /></div>
              <div><div style={D.fl}>Correo</div><input style={D.fi} value={v('email')} onChange={e => set('email', e.target.value)} /></div>
              <div><div style={D.fl}>WhatsApp</div><input style={D.fi} value={v('whatsapp')} onChange={e => set('whatsapp', e.target.value)} placeholder="— agregar" /></div>
              <div><div style={D.fl}>Teléfono</div><input style={D.fi} value={v('telefono')} onChange={e => set('telefono', e.target.value)} placeholder="— agregar" /></div>
              <div><div style={D.fl}>Puesto</div>
                <select style={selE} value={v('rol') || v('puesto') || ''} onChange={e => { set('rol', e.target.value); set('puesto', e.target.value); }}>
                  <option value="">— sin definir —</option>
                  {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
              <div><div style={D.fl}>Empresa</div><input style={D.fi} value={f.empresa !== undefined ? f.empresa : (c.companies?.nombre || '')} onChange={e => set('empresa', e.target.value)} placeholder="sin empresa" /></div>
              <div><div style={D.fl}>Sucursales</div><input style={D.fi} value={v('sucursales_interes')} onChange={e => set('sucursales_interes', e.target.value)} /></div>
              <div><div style={D.fl}>Giro</div>
                <select style={selE} value={prop('giro_negocio') || v('giro') || ''} onChange={e => { set('p_giro_negocio', e.target.value); set('giro', e.target.value); set('p_subgiro', ''); }}>
                  <option value="">— sin definir —</option>
                  {giros.giros.map((x: any) => <option key={x.v} value={x.v}>{x.l}</option>)}
                </select>
              </div>
              {(giros.subs[prop('giro_negocio') || v('giro')] || []).length > 0 && (
                <div><div style={D.fl}>Subgiro</div>
                  <select style={selE} value={prop('subgiro')} onChange={e => set('p_subgiro', e.target.value)}>
                    <option value="">— sin definir —</option>
                    {(giros.subs[prop('giro_negocio') || v('giro')] || []).map((x: any) => <option key={x.v} value={x.v}>{x.l}</option>)}
                  </select>
                </div>
              )}
              {/* Los dos campos que CALIFICAN de verdad: qué usa hoy y para
                  cuándo quiere. Sus opciones viven en crm_campos_config (se
                  agregan más desde la tabla de Leads, ⚙ Configurar). */}
              <div><div style={D.fl}>Sistema actual</div>
                <select style={selE} value={prop('sistema_actual')} onChange={e => set('p_sistema_actual', e.target.value)}>
                  <option value="">— sin definir —</option>
                  {opciones('sistema_actual', []).map(x => <option key={x.v} value={x.v}>{x.l}</option>)}
                </select>
              </div>
              <div><div style={D.fl}>Urgencia</div>
                <select style={selE} value={prop('urgencia')} onChange={e => set('p_urgencia', e.target.value)}>
                  <option value="">— sin definir —</option>
                  {opciones('urgencia', []).map(x => <option key={x.v} value={x.v}>{x.l}</option>)}
                </select>
              </div>
              <div><div style={D.fl}>Dueño</div>
                <select style={selE} value={v('owner_id') || ''} onChange={e => set('owner_id', e.target.value)}>
                  <option value="">— sin dueño —</option>
                  {equipo.map(m => <option key={m.id} value={m.id}>{m.nombre}</option>)}
                </select>
              </div>
            </div>
            <details style={separador}>
              <summary style={{ cursor: 'pointer', listStyle: 'none', fontSize: '0.74rem', fontWeight: 700, color: '#5B4BD6' }}>Corregir el origen</summary>
              <div style={{ marginTop: 10, maxWidth: 320 }}>
                <select style={selE} value={prop('origen_cuenta')} onChange={e => set('p_origen_cuenta', e.target.value)}>
                  <option value="">— sin definir —</option>
                  {GRUPOS_ORIGEN.map(g => (
                    <optgroup key={g} label={g}>
                      {ORIGENES.filter(x => x.grupo === g).map(x => <option key={x.v} value={x.v}>{x.l}</option>)}
                    </optgroup>
                  ))}
                </select>
              </div>
            </details>

          </div>
        )}
      </div>

      {sucio && (
        <div style={{ position: 'sticky', bottom: 12, display: 'flex', gap: 8, alignItems: 'center', background: '#EEECFE', border: '1px solid #ddd6fb', borderRadius: 10, padding: '9px 12px' }}>
          <span style={{ fontSize: '0.76rem', fontWeight: 700, color: '#5B4BD6' }}>Hay cambios sin guardar</span>
          <button style={{ ...D.btnP, marginLeft: 'auto' }} disabled={guardando} onClick={aplicar}>{guardando ? 'Guardando…' : 'Guardar'}</button>
          <button style={D.btnA} onClick={() => setF({})}>Descartar</button>
        </div>
      )}
    </>
  );
}

/* ═══ El riel de etapas ═══
 *
 * Eran ocho puntitos en fila con una etiqueta de 11 px debajo. Decían DÓNDE va
 * el lead y nada más; para saber por qué estaba en "Cotizado" había que salirse
 * a Cotizaciones, y para saber quién lo contactó, a Actividad.
 *
 * Ahora cada peldaño enseña el HECHO que lo movió y cuándo. Deja de ser una
 * barra de progreso y se vuelve el expediente: se lee de arriba abajo como la
 * historia del lead, que es como se cuenta en voz alta.
 */
function pruebaDeHito(k: Etapa, c: any): { cuando?: string | null; porque?: string | null } {
  const acts: any[] = c.activities || [];
  const books: any[] = c.bookings || [];
  const quotes: any[] = c.quotes || [];
  // El más VIEJO de cada clase: el peldaño lo movió el primero, no el último.
  const primero = (l: any[], f: (x: any) => boolean, fecha: (x: any) => any) =>
    l.filter(f).sort((a, b) => String(fecha(a)).localeCompare(String(fecha(b))))[0];

  switch (k) {
    case 'nuevo': {
      const o = origenDe(origenDeRegistro(c));
      return { cuando: c.created_at, porque: o?.l ? `Entró por ${o.l}` : 'Entró al CRM' };
    }
    case 'contactado': {
      const a = primero(acts, x => ['llamada', 'whatsapp_enviado', 'email_enviado'].includes(String(x.tipo)), x => x.created_at);
      if (a) return { cuando: a.created_at, porque: a.titulo || 'Primer toque' };
      // `last_contact_at` sin actividad detrás: alguien lo tocó antes de que
      // esto se registrara. Se dice así en vez de inventar el canal.
      return c.last_contact_at ? { cuando: c.last_contact_at, porque: 'Marcado como contactado' } : {};
    }
    case 'calificado':
      return c.calificacion === 'bueno' ? { cuando: c.calificacion_at, porque: 'Lo marcaste como «Bueno»' } : {};
    case 'agendado': {
      const b = primero(books, () => true, x => x.fecha);
      return b ? { cuando: b.fecha, porque: b.event_types?.nombre || b.asunto || 'Reunión agendada' } : {};
    }
    case 'demo_hecha': {
      const b = primero(books, x => normalizaEstado(x.estado) === 'asistio', x => x.fecha);
      return b ? { cuando: b.fecha, porque: `Se presentó · ${b.event_types?.nombre || b.asunto || 'reunión'}` } : {};
    }
    case 'cotizado': {
      const q = primero(quotes, () => true, x => x.created_at);
      return q ? { cuando: q.created_at, porque: `${q.numero} · $${Math.round(Number(q.total || 0)).toLocaleString('es-MX')}` } : {};
    }
    case 'negociando':
      return c.etapa_manual === 'negociando' ? { porque: 'Lo marcaste a mano' } : {};
    case 'cliente':
      return c.lifecycle_stage === 'cliente' ? { porque: 'Ya paga' } : {};
    default: return {};
  }
}

function RielEtapas({ c, evaluacion, ruta, sinContacto }: any) {
  const idx = ruta.indexOf(evaluacion?.etapa as Etapa);
  const perdido = evaluacion?.etapa === 'perdido';
  // El peldaño "ahora" es el SIGUIENTE al de la etapa actual.
  //
  // Se marcaba con la etapa misma, y la etapa deducida ES el último hito
  // cumplido: las dos condiciones no coinciden nunca, así que nadie quedaba en
  // "ahora" y la línea de qué falta —la única de la ficha que dice qué hacer—
  // desaparecía justo después de trabajar el lead.
  //
  // Y tampoco es "el primer peldaño pendiente": un lead que se saltó la demo y
  // ya está cotizado tiene "Calificado" pendiente, y ahí la frase quedaba
  // contando lo que toca hacer con una cotización. Lo que sigue es lo que sigue
  // a donde está.
  const idxAhora = idx >= 0 ? idx + 1 : -1;
  return (
    <div style={D.cardA}>
      <div style={D.h}>
        Por dónde va
        <span style={D.hr}>
          se mueve sola con los hechos · llegó hace {dias(c.created_at)} días{sinContacto != null ? ` · ${sinContacto} sin contacto` : ''}
        </span>
      </div>
      <div style={{ position: 'relative', paddingLeft: 30 }}>
        <span style={{ position: 'absolute', left: 9, top: 6, bottom: 12, width: 2, background: '#efedf5' }} />
        {ruta.map((k: Etapa, i: number) => {
          const paso = !!evaluacion?.hitos?.[k];
          const est = perdido ? 'off' : paso ? 'ok' : i === idxAhora ? 'now' : i < idx ? 'saltado' : 'off';
          const { cuando, porque } = paso ? pruebaDeHito(k, c) : {};
          // El peldaño que un humano adelantó se marca: así se distingue lo que
          // pasó de lo que alguien dijo que pasó.
          const aMano = evaluacion?.manual === k && evaluacion?.porHechos !== k;
          const esUltimo = i === ruta.length - 1;
          return (
            <div key={k} style={{ position: 'relative', paddingBottom: esUltimo ? 0 : 15 }}>
              <div style={{
                position: 'absolute', left: -30, top: 1, width: 20, height: 20, borderRadius: 99,
                display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.6rem', fontWeight: 800,
                background: est === 'ok' ? '#4FBF95' : '#fff',
                border: est === 'saltado' ? '2px dashed #ded9ea' : `2px solid ${est === 'ok' ? '#4FBF95' : est === 'now' ? '#9B8CFA' : '#e8e5f0'}`,
                color: est === 'ok' ? '#fff' : est === 'now' ? '#5B4BD6' : '#c4bfd4',
                boxShadow: est === 'now' ? '0 0 0 4px rgba(155,140,250,.16)' : 'none',
              }}>{est === 'ok' ? '✓' : i + 1}</div>
              {cuando && <span style={{ float: 'right', fontSize: '0.7rem', color: '#b6b2c2', fontWeight: 600 }}>{fmtDate(cuando)}</span>}
              <div style={{ fontSize: '0.85rem', fontWeight: 800, color: est === 'ok' ? '#241d43' : est === 'now' ? '#5B4BD6' : '#c0bccd' }}>
                {ETAPA_LABEL[k]}
                {aMano && <span style={{ fontSize: '0.6rem', fontWeight: 600, color: '#b3afbd', marginLeft: 7 }}>a mano</span>}
                {est === 'saltado' && <span style={{ fontSize: '0.6rem', fontWeight: 600, color: '#c9c4dc', marginLeft: 7 }}>se saltó</span>}
              </div>
              {/* En el peldaño ACTUAL no va el hecho —todavía no hay— sino lo
                  que falta para el siguiente. Es la única línea de la ficha que
                  dice qué hacer. */}
              {est === 'now' && evaluacion?.etapa && pasoDeEtapa(evaluacion.etapa) && (
                <div style={{ fontSize: '0.76rem', color: '#5B4BD6', opacity: .85, marginTop: 2, lineHeight: 1.5 }}>{pasoDeEtapa(evaluacion.etapa)}</div>
              )}
              {est !== 'now' && porque && <div style={{ fontSize: '0.76rem', color: '#8a8a8a', marginTop: 2 }}>{porque}</div>}
            </div>
          );
        })}
      </div>
      {perdido && (
        <div style={{ marginTop: 12, background: '#FBECEA', border: '1px solid #C0554E33', borderRadius: 9, padding: '9px 12px', fontSize: '0.77rem', color: '#C0554E' }}>
          Cerrado{c.desenlace ? ` · ${c.desenlace}` : ''}{c.calificacion_motivo ? ` · ${c.calificacion_motivo}` : ''}
        </div>
      )}
    </div>
  );
}

/* ═══ Registrar un toque ═══
 *
 * Era una pastilla de tipo, una caja de texto y un botón. No guardaba lo único
 * que importa de una llamada: si contestaron. Marcarle cuatro veces y que
 * siempre mande a buzón se veía IGUAL que hablar cuatro veces con el dueño,
 * porque las dos cosas eran "llamada" con una nota escrita a mano — y esa nota
 * no se puede contar ni filtrar.
 *
 * Ahora se captura canal, cuándo, resultado y nota (opcional). El resultado es
 * lo que convierte el historial en un dato: "le marqué 3 veces, 2 a buzón".
 */
function RegistrarToque({ c, recargar, flash }: any) {
  const [canal, setCanal] = useState<Canal>('llamada');
  const [resultado, setResultado] = useState('');
  const [cuando, setCuando] = useState(() => {
    // Local, no UTC: `toISOString` en México adelanta seis horas y una llamada
    // de las 8 de la noche se guardaba al día siguiente.
    const d = new Date(Date.now() - new Date().getTimezoneOffset() * 60000);
    return d.toISOString().slice(0, 16);
  });
  const [nota, setNota] = useState('');
  const [busy, setBusy] = useState(false);

  const opciones = RESULTADOS[canal] || [];
  const r = resultadoDe(canal, resultado);

  // Cuántas veces se le ha marcado y cómo acabó cada vez. Es el dato que
  // convierte "no contesta" en una decisión: a la quinta, ya no es el horario.
  const intentos = useMemo(() => {
    const tipo = tipoActividad(canal);
    const l = (c.activities || []).filter((a: any) => a.tipo === tipo);
    const porResultado: Record<string, number> = {};
    for (const a of l) {
      const v = a.metadata?.resultado;
      if (v) porResultado[v] = (porResultado[v] || 0) + 1;
    }
    return { total: l.length, porResultado, ultima: l[0]?.metadata?.ocurrio_at || l[0]?.created_at || null };
  }, [c.activities, canal]);

  async function registrar() {
    if (!resultado) return;
    setBusy(true);
    const ocurrio = new Date(cuando).toISOString();
    await fetch('/api/crm/activities', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contact_id: c.id, company_id: c.company_id,
        // El tipo canónico, el que SÍ cuenta como toque. La ficha guardaba
        // `whatsapp` y `email`, que no los cuenta nadie: registrar un WhatsApp
        // no movía la etapa ni subía el contador de esfuerzo.
        tipo: tipoActividad(canal),
        titulo: tituloToque(canal, resultado),
        descripcion: nota || null,
        metadata: { canal, resultado, ocurrio_at: ocurrio, hablamos: !!r?.hablamos },
      }),
    }).catch(() => {});
    // Registrar un toque ES contactarlo: si no se apunta, el lead aparece "sin
    // seguimiento" al día siguiente de haberle marcado. Cuenta el intento, haya
    // contestado o no — el esfuerzo se hizo.
    await fetch('/api/crm/contacts', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: c.id, last_contact_at: ocurrio }),
    }).catch(() => {});
    setBusy(false); setNota(''); setResultado('');
    flash(r?.hablamos ? 'Contacto registrado' : 'Intento registrado');
    recargar();
  }

  const pastilla = (act: boolean, color = '#9B8CFA'): any => ({
    border: '1.5px solid', borderColor: act ? color : '#e2e2e8',
    background: act ? color : '#fff', color: act ? '#fff' : '#3f3b4d',
    borderRadius: 10, padding: '7px 13px', fontSize: '0.77rem', fontWeight: 700,
    cursor: 'pointer', fontFamily: 'inherit',
  });

  return (
    <div style={D.cardM}>
      <div style={D.h}>Registrar contacto<span style={D.hr}>lo que pasó, no solo que pasó</span></div>

      <div style={D.fl}>Cómo lo contactaste</div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {CANALES.map(x => (
          <button key={x.v} onClick={() => { setCanal(x.v); setResultado(''); }} style={pastilla(canal === x.v)}>{x.l}</button>
        ))}
      </div>

      {/* El contador va aquí y no al final: antes de apuntar la quinta llamada,
          saber que ya van cuatro a buzón cambia lo que haces. */}
      {intentos.total > 0 && (
        <div style={{ marginTop: 10, background: '#f8f7fc', borderRadius: 9, padding: '8px 11px', fontSize: '0.75rem', color: '#6b6b74', lineHeight: 1.5 }}>
          <b style={{ color: '#241d43' }}>
            {CANALES.find(x => x.v === canal)?.verbo} {intentos.total} {intentos.total === 1 ? 'vez' : 'veces'}
          </b>
          {Object.keys(intentos.porResultado).length > 0 && (
            <> · {Object.entries(intentos.porResultado)
              .map(([v, n]) => `${n} ${(resultadoDe(canal, v)?.l || v).toLowerCase()}`).join(' · ')}</>
          )}
          {intentos.ultima ? <> · la última hace {dias(intentos.ultima)} días</> : null}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '220px 1fr', gap: 12, marginTop: 12, alignItems: 'start' }}>
        <div>
          <div style={D.fl}>Cuándo fue</div>
          <input type="datetime-local" style={D.fi} value={cuando} onChange={e => setCuando(e.target.value)} />
        </div>
        <div>
          <div style={D.fl}>Qué pasó <span style={{ color: '#C0554E' }}>· obligatorio</span></div>
          <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
            {opciones.map(o => (
              <button key={o.v} onClick={() => setResultado(o.v)}
                style={pastilla(resultado === o.v, o.hablamos ? '#4FBF95' : o.malDato ? '#EF7A72' : '#E8A838')}>
                {o.l}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* El dato malo no es desinterés: el lead está muerto por el teléfono, y
          eso se arregla buscando otro, no insistiendo. */}
      {r?.malDato && (
        <div style={{ marginTop: 10, background: '#FEF0EF', border: '1px solid #f7c9c5', borderRadius: 9, padding: '9px 12px', fontSize: '0.76rem', color: '#C0554E', lineHeight: 1.5 }}>
          Con el dato malo no hay por dónde. Búscale otro teléfono o correo antes de seguir insistiendo — o márcalo como «No califica» en la evaluación.
        </div>
      )}

      <div style={{ marginTop: 11 }}>
        <div style={D.fl}>Notas <span style={{ color: '#b3b1bb' }}>· opcional</span></div>
        <textarea value={nota} onChange={e => setNota(e.target.value)} rows={2}
          placeholder="Se le marcó dos veces y mandó directo a buzón…"
          style={{ ...D.fi, resize: 'vertical', fontFamily: 'inherit' }} />
      </div>

      <div style={{ display: 'flex', gap: 9, marginTop: 11, alignItems: 'center' }}>
        <button style={{ ...D.btnP, opacity: busy || !resultado ? .5 : 1 }} disabled={busy || !resultado} onClick={registrar}>
          {busy ? 'Guardando…' : 'Registrar'}
        </button>
        {!resultado && <span style={{ fontSize: '0.72rem', color: '#b3b1bb' }}>Falta decir qué pasó.</span>}
      </div>
    </div>
  );
}

/* ═══ Todo lo que ha pasado ═══
 *
 * Una sola línea de tiempo. Eran dos, en dos pestañas: la que escribe una
 * persona (Actividad) y la que se escribe sola (las visitas y clics de
 * Señales). Ninguna de las dos contestaba por separado la pregunta de antes de
 * llamar —¿quién movió la última ficha, él o yo?— porque para eso hay que ver
 * las dos en el mismo orden.
 */
function LineaDeTiempo({ c }: any) {
  const eventos = useMemo(() => {
    const l = (c.activities || []).filter((a: any) => !esRuido(a));
    return l.map((a: any) => ({
      id: a.id,
      quien: quienLoHizo(a),
      // De quién es. Viene del endpoint solo cuando NO es de la ficha que
      // estás viendo: si el encargado contestó, la línea del negocio lo dice.
      persona: a.persona || null,
      titulo: a.titulo || a.tipo,
      detalle: a.descripcion || null,
      // `ocurrio_at` es cuándo pasó de verdad; `created_at`, cuándo se apuntó.
      // Una llamada del lunes registrada el jueves va el lunes.
      cuando: a.metadata?.ocurrio_at || a.created_at,
    })).sort((x: any, y: any) => String(y.cuando).localeCompare(String(x.cuando)));
  }, [c.activities]);

  const marca = (quien: string) => ({
    width: 24, height: 24, borderRadius: 7, flexShrink: 0, display: 'flex',
    alignItems: 'center', justifyContent: 'center', fontSize: '0.6rem', fontWeight: 800,
    background: quien === 'el' ? '#E3EDFD' : '#EEECFE', color: quien === 'el' ? '#2C5FC4' : '#5B4BD6',
  });

  let diaAnterior = '';
  return (
    <div style={D.cardA}>
      <div style={D.h}>Todo lo que ha pasado<span style={D.hr}>lo tuyo y lo del negocio, en una sola línea</span></div>
      {eventos.length === 0 && <div style={{ fontSize: '0.79rem', color: '#a5a2af' }}>Todavía no hay nada registrado.</div>}
      <div style={{ maxHeight: 420, overflowY: 'auto' }}>
        {eventos.map((e: any) => {
          const dia = fmtLargo(e.cuando);
          const nuevoDia = dia !== diaAnterior;
          diaAnterior = dia;
          return (
            <div key={e.id}>
              {nuevoDia && (
                <div style={{ fontSize: '0.6rem', fontWeight: 800, color: '#b6b2c2', letterSpacing: '.06em', textTransform: 'uppercase', padding: '11px 0 3px' }}>{dia}</div>
              )}
              <div style={{ display: 'flex', gap: 11, padding: '7px 0', alignItems: 'flex-start' }}>
                <span style={marca(e.quien)}>{e.quien === 'el' ? 'ÉL' : 'TÚ'}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                    {e.titulo}
                    {e.persona && <span style={{ fontSize: '0.63rem', fontWeight: 700, color: '#2C5FC4', background: '#E3EDFD', borderRadius: 20, padding: '1px 8px', marginLeft: 7 }}>{e.persona}</span>}
                  </div>
                  {e.detalle && <div style={{ fontSize: '0.72rem', color: '#8a8a8a', marginTop: 1, lineHeight: 1.5 }}>{e.detalle}</div>}
                </div>
                <span style={{ fontSize: '0.69rem', color: '#b6b2c2', whiteSpace: 'nowrap' }}>
                  {new Date(e.cuando).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            </div>
          );
        })}
      </div>
      {eventos.length > 0 && (
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: '0.72rem', color: '#8a8a8a', marginTop: 11, paddingTop: 10, borderTop: '1px solid #f5f4f8' }}>
          <span><span style={{ ...marca('tu'), display: 'inline-flex', width: 19, height: 19, marginRight: 6, verticalAlign: '-4px' }}>TÚ</span>lo que hiciste tú</span>
          <span><span style={{ ...marca('el'), display: 'inline-flex', width: 19, height: 19, marginRight: 6, verticalAlign: '-4px' }}>ÉL</span>lo que hizo él solo</span>
        </div>
      )}
    </div>
  );
}

/* Un renglón de la lista de reuniones del lead.
 *
 * Antes solo pintaba el estado. El problema es que la reunión de un lead casi
 * siempre se marca DESPUÉS —nadie abre el CRM mientras está en la llamada—, y
 * sin poder marcarla aquí no había manera de llegar a la minuta.
 *
 * En cuanto se marca "se presentó" aparece el botón de levantar la minuta:
 * es el momento en que la persona todavía se acuerda de qué se habló. */
function RenglonReunion({ b, onMinuta, onReporte, onCambio }: any) {
  const [guardando, setGuardando] = useState(false);
  const e = normalizaEstado(b.estado);
  const esFutura = String(b.fecha || '') > new Date().toISOString().slice(0, 10);
  const tieneMinuta = minutaLlena(b.minuta);

  /* Demo o consultoría. Se lee del nombre del tipo de evento, que es donde de
     verdad está: «Demo personalizada», «Consultoría», «Descubrimiento». Lo que
     no cae en ninguno se queda como «reunión» y no se inventa una categoría. */
  const nom = `${b.event_types?.nombre || ''} ${b.asunto || ''}`.toLowerCase();
  const clase = /demo|demostra/.test(nom) ? { l: 'Demo', bg: '#EEECFE', fg: '#5B4BD6' }
    : /consultor|descubr|diagn/.test(nom) ? { l: 'Consultoría', bg: '#E3EDFD', fg: '#2C5FC4' }
    : /entrega|seguimiento/.test(nom) ? { l: 'Seguimiento', bg: '#EAF8F2', fg: '#1E8A63' }
    : { l: 'Reunión', bg: '#f4f4f6', fg: '#6B7280' };

  /* De la minuta: `acuerdos` y `siguiente` son los dos campos que se llenan
     siempre (45 y 37 de las 45 minutas guardadas los traen). */
  const corta = (t: any, max = 150) => {
    const x = String(t || '').replace(/\s*\n+\s*/g, ' · ').replace(/\s{2,}/g, ' ').trim();
    return x ? (x.length > max ? x.slice(0, max - 1).trimEnd() + '…' : x) : '';
  };
  const acuerdos = corta(b.minuta?.acuerdos);
  const siguiente = corta(b.minuta?.siguiente, 110);

  async function marcar(nuevo: string) {
    setGuardando(true);
    try {
      await fetch('/api/scheduling/reuniones', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: b.id, estado: nuevo }),
      });
      await onCambio?.();
    } finally { setGuardando(false); }
  }

  return (
    <div style={{ display: 'flex', gap: 11, padding: '11px 0', borderTop: '1px solid #f5f4f8', alignItems: 'flex-start', flexWrap: 'wrap' }}>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
          {/* DE QUÉ FUE. Una demo y una consultoría no se trabajan igual, y
              hasta hoy el renglón decía la fecha y poco más. Sale del tipo de
              evento que ya se agenda; no hay que capturar nada. */}
          <span style={D.chip(clase.bg, clase.fg)}>{clase.l}</span>
          <div style={{ fontSize: '0.82rem', fontWeight: 700 }}>{b.asunto || b.event_types?.nombre || 'Reunión'}</div>
        </div>
        <div style={{ fontSize: '0.7rem', color: '#a5a2af', marginTop: 2 }}>
          {fmtLargo(b.fecha)} · {String(b.hora_inicio || '').slice(0, 5)}{b.event_types?.nombre ? ` · ${b.event_types.nombre}` : ''}
        </div>
        {/* QUÉ QUEDÓ. Lo acordado y el siguiente paso salen de la minuta que ya
            se guarda; sin esto había que abrirla para saber en qué quedó. */}
        {acuerdos && (
          <div style={{ fontSize: '0.75rem', color: '#3f3b4d', lineHeight: 1.5, marginTop: 5 }}>
            <b style={{ color: '#55505f' }}>Se acordó:</b> {acuerdos}
          </div>
        )}
        {siguiente && (
          <div style={{ fontSize: '0.75rem', color: '#3f3b4d', lineHeight: 1.5, marginTop: 2 }}>
            <b style={{ color: '#55505f' }}>Siguiente:</b> {siguiente}
          </div>
        )}
        {tieneMinuta && Array.isArray(b.minuta?.requerimientos) && b.minuta.requerimientos.length > 0 && (
          <div style={{ fontSize: '0.69rem', color: '#5B4BD6', fontWeight: 700, marginTop: 5 }}>
            {b.minuta.requerimientos.filter((r: any) => r.incluir).length} concepto(s) para cotizar
          </div>
        )}
      </div>
      <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
        <span style={D.chip(e === 'asistio' ? '#EAF8F2' : e === 'no_asistio' ? '#FEF0EF' : '#f4f4f6',
                            e === 'asistio' ? '#1E8A63' : e === 'no_asistio' ? '#C0554E' : '#6B7280')}>
          {e === 'asistio' ? 'se presentó' : e === 'no_asistio' ? 'no se presentó' : e}
        </span>
        {/* Sin marcar y ya pasó: es el caso normal, por eso los dos botones
            están a la mano y no escondidos en un menú. */}
        {!esFutura && (e === 'agendada' || e === 'confirmada') && (
          <>
            <button style={{ ...D.btnA, padding: '5px 10px', fontSize: '0.7rem', opacity: guardando ? .6 : 1 }} disabled={guardando} onClick={() => marcar('asistio')}>Sí llegó</button>
            <button style={{ ...D.btnG, padding: '5px 10px', fontSize: '0.7rem', opacity: guardando ? .6 : 1 }} disabled={guardando} onClick={() => marcar('no_asistio')}>No llegó</button>
          </>
        )}
        {e === 'asistio' && !tieneMinuta && (
          <button style={{ ...D.btnP, padding: '5px 11px', fontSize: '0.7rem' }} onClick={onMinuta}>Levantar minuta</button>
        )}
        {tieneMinuta && (
          <button style={{ ...D.btnA, padding: '5px 11px', fontSize: '0.7rem' }} onClick={onMinuta}>Ver minuta</button>
        )}
        {/* El reporte para el lead sale de la minuta: sin ella no hay qué
            devolverle. Verde → rosa, la piel del documento. */}
        {tieneMinuta && (
          <button style={{ ...D.btnP, padding: '5px 11px', fontSize: '0.7rem', background: 'linear-gradient(100deg,#1E8A63,#4FBF95 40%,#D9538E)' }} onClick={onReporte}>Generar reporte</button>
        )}
      </div>
    </div>
  );
}


/* ── CICLO DE VIDA: la etapa DECLARADA, y su señal a TikTok ────────────────
 *
 * Ojo con no confundirla con la etapa que enseña el encabezado. Son dos cosas
 * distintas a propósito:
 *
 *  · la del encabezado se DEDUCE de hechos (hay toque, hay reunión, hay
 *    cotización, pagó) y contesta "¿dónde va este lead de verdad?";
 *  · esta es la que un humano DECLARA, y es la única que viaja a TikTok.
 *
 * Por eso TikTok necesita la declarada y no la deducida: el algoritmo aprende
 * de juicio humano. Un lead sin trabajar no es un descalificado, y una señal
 * negativa falsa hace más daño que una positiva que falta, porque se usa para
 * EXCLUIR a quién parecerse.
 *
 * Móvil: hoja de acciones con filas grandes, que es como se elige con el dedo.
 * Escritorio: el mismo listado en un desplegable en línea. Misma escritura, la
 * presentación que le toca a cada aparato.
 */
function CicloDeVida({ c, guardar, guardando, flash }: any) {
  const esMovilCV = useIsMobile();
  const [etapas, setEtapas] = useState<any[] | null>(null);
  const [hoja, setHoja] = useState(false);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);

  useEffect(() => {
    fetch('/api/crm/lifecycle-etapas').then(r => r.json())
      .then((j: any) => setEtapas(Array.isArray(j?.etapas) ? j.etapas : []))
      .catch(() => setEtapas([]));
  }, []);

  const actual = (etapas || []).find((e: any) => e.id === c.lifecycle_stage);
  const deTikTok = !!c.propiedades?.tiktok || c.fuente === 'tiktok-lead-form' || /tiktok/i.test(String(c.utm_source || ''));

  async function poner(id: string) {
    setHoja(false);
    if (id === c.lifecycle_stage) return;
    const r: any = await guardar({ lifecycle_stage: id });
    if (!r) return;
    // El servidor contesta si la señal salió, no salió, o ni aplicaba. Se dice
    // tal cual: "no aplica" y "falló" son cosas muy distintas para quien acaba
    // de tocar el botón, y callarlo deja al usuario sin saber si su anuncio
    // aprendió algo o no.
    if (r.tiktok) setAviso({ ok: !!r.tiktok.mando, texto: r.tiktok.motivo });
    else flash('Etapa actualizada');
  }

  const items = (etapas || []).map((e: any) => ({
    label: `${e.emoji ? e.emoji + '  ' : ''}${e.nombre}`,
    active: e.id === c.lifecycle_stage,
    onClick: () => poner(e.id),
  }));

  return (
    <div style={{ ...D.cardA, paddingTop: 12, paddingBottom: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: '0.6rem', fontWeight: 800, letterSpacing: '.07em', textTransform: 'uppercase', color: '#a5a2af' }}>Ciclo de vida</div>
          <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#241d43', marginTop: 3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {/* Sin el emoji de la etapa: la interfaz del CRM va sin iconos
                decorativos, y el select de al lado ya dice lo mismo. */}
            {etapas === null ? '…' : (actual ? actual.nombre : 'Sin etapa')}
          </div>
        </div>
        {esMovilCV ? (
          <button onClick={() => setHoja(true)} disabled={guardando || !etapas?.length}
            style={{ ...D.btnA, minHeight: 44, paddingInline: 16, flexShrink: 0 }}>Cambiar</button>
        ) : (
          <select value={c.lifecycle_stage || ''} disabled={guardando || !etapas?.length}
            onChange={(ev) => poner(ev.target.value)}
            style={{ border: '1px solid #e2e0e8', borderRadius: 9, padding: '8px 10px', fontSize: '0.82rem', fontFamily: 'inherit', background: '#fff', minWidth: 190, cursor: 'pointer' }}>
            {!actual && <option value="">Sin etapa</option>}
            {(etapas || []).map((e: any) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
          </select>
        )}
      </div>

      {/* Que se sepa ANTES de tocar nada que este lead reporta a TikTok: mover
          la etapa aquí gasta (o ahorra) presupuesto de anuncios. */}
      {deTikTok && !aviso && (
        <div style={{ marginTop: 9, fontSize: '0.72rem', color: '#8a8590', lineHeight: 1.45 }}>
          Vino de TikTok: al cambiar la etapa se le avisa para que el anuncio aprenda.
        </div>
      )}
      {aviso && (
        <div style={{ marginTop: 9, fontSize: '0.75rem', lineHeight: 1.45, borderRadius: 8, padding: '8px 10px',
          background: aviso.ok ? '#EAF8F2' : '#F6F5F9', color: aviso.ok ? '#1E8A63' : '#6b6875' }}>
          {aviso.texto}
        </div>
      )}

      {esMovilCV && <ActionSheet open={hoja} onClose={() => setHoja(false)} title="Ciclo de vida" items={items} />}
    </div>
  );
}
