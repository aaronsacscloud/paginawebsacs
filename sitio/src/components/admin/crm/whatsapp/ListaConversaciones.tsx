// WHATSAPP · Lista de conversaciones PRO (portada de sacs_inbox):
// controles Mostrar/Ordenar con radios custom, chips de estado con activo
// NEGRO, lupa desplegable, filtros avanzados con el builder, y la fila con
// avatar+badge de canal, 3 líneas y border-l de selección.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { hayBorrador, leerBorrador } from '../../../../lib/crm/borradores';
import { C, L, horaRelativa } from './estilo';
import { useLineas, numeroCorto } from './useLineas';
import { IcoBuscar, IcoChevronAbajo, IcoUsuarioMas, IcoPuntos, IcoMegafono } from './Iconos';
import { BadgeWhatsApp, BadgeCorreo } from './Iconos';
import EstadoEntrega from './EstadoEntrega';
import { lifecycleDe } from '../../../../lib/crm/lifecycle';
import { telefonoLegible, telefonoWhatsApp } from '../../../../lib/telefono';
import { nombreParaMostrar } from './nombre-conversacion';
import { BuilderCondiciones } from './VistaModales';
import type { CampoFiltro, Condicion } from '../../../../lib/whatsapp/filtros';
import type { Filtros } from './InboxPro';

const AVATAR_EMOJIS = ['🦊', '🐨', '🦁', '🐯', '🐸', '🐙', '🦄', '🐳', '🦉', '🐝'];
const AVATAR_COLORES = [['#EEECFE', '#5B4BD6'], ['#E3EDFD', '#2C5FC4'], ['#ECFDF5', '#047857'], ['#FEF3C7', '#B45309'], ['#FCE7F3', '#BE185D']];

function hashDe(s: string): number { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; }

export function Avatar({ nombre, telefono, size = 44, canal }: {
  nombre?: string | null; telefono: string; size?: number; canal?: 'wa' | 'email' | 'crm' | null;
}) {
  const base = (nombre || telefono || '?').trim();
  const h = hashDe(base);
  const [bg, fg] = AVATAR_COLORES[h % AVATAR_COLORES.length];
  const contenido = nombre
    ? nombre.split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase()
    : AVATAR_EMOJIS[h % AVATAR_EMOJIS.length];
  return (
    <span style={{ position: 'relative', flexShrink: 0, display: 'inline-block' }}>
      <span style={{
        width: size, height: size, borderRadius: 999, background: bg, color: fg,
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        fontSize: nombre ? size * 0.34 : size * 0.5, fontWeight: 700,
      }}>{contenido}</span>
      {canal && (
        <span style={{ position: 'absolute', bottom: -1, right: -1, background: '#fff', borderRadius: 999, padding: 1, display: 'inline-flex' }}>
          {canal === 'wa' ? <BadgeWhatsApp size={12} /> : canal === 'email' ? <BadgeCorreo size={12} /> : (
            <span style={{ width: 12, height: 12, borderRadius: 999, background: C.g300, color: '#fff', fontSize: 8, fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>C</span>
          )}
        </span>
      )}
    </span>
  );
}

// Compat: iconito de canal suelto (lo usa el Hilo en burbujas de correo).
export const IconoCanal = ({ canal, size = 12 }: { canal: string; size?: number }) =>
  canal === 'email' ? <BadgeCorreo size={size} /> : <BadgeWhatsApp size={size} />;

const MOSTRAR = [
  { v: 'todas', l: 'Todas + contactos' },
  { v: 'solo_contactos', l: 'Solo contactos sin conversación' },
  { v: 'div', l: '' },
  { v: 'conversaciones', l: 'Todas las conversaciones' },
  { v: 'abiertas', l: 'Abiertas' },
  { v: 'resueltas', l: 'Resueltas' },
  { v: 'pospuestas', l: 'Pospuestas' },
  { v: 'div', l: '' },
  /* La ÚNICA puerta en escritorio para ver los descalificados. En el resto de
     las vistas ya no salen —ni en «Todas»—: alguien los revisó y los descartó,
     y tenerlos en medio obliga a volver a decidirlo cada vez que se abre el
     inbox. Aquí abajo, separados, porque no son una bandeja de trabajo: son un
     archivo al que se entra a propósito. */
  { v: 'descalificados', l: 'Descalificados' },
];
const ORDEN = [
  { v: 'recientes', l: 'Más recientes' }, { v: 'antiguas', l: 'Más antiguas' },
  { v: 'az', l: 'Nombre A-Z' }, { v: 'za', l: 'Nombre Z-A' },
];

function RadioFila({ activo, label, onClick }: { activo: boolean; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', textAlign: 'left', border: 'none', background: 'none', cursor: 'pointer', fontFamily: 'inherit', padding: '5px 4px', fontSize: 12, color: activo ? C.g900 : C.g500, fontWeight: activo ? 600 : 400 }}>
      <span style={{ width: 14, height: 14, borderRadius: 999, border: `1.5px solid ${activo ? C.morado : C.g300}`, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        {activo && <span style={{ width: 6, height: 6, borderRadius: 999, background: C.morado }} />}
      </span>
      {label}
    </button>
  );
}

export default function ListaConversaciones({ lista, filtros, setFiltros, activaId, onAbrir, mobile, equipo, yo, onNuevo, onFiltros, orden, setOrden, mostrar, setMostrar, campos, filtrosAdHoc, setFiltrosAdHoc, onMasivo, totalLista, hayMasLista, cargarMasLista, onAsignar, onGuardarVista, ordenFijo, ordenFijoN, onSoltarOrden, onResolverVarias, busquedaLista, listaVieja, avisoLista }: {
  lista: any[]; filtros: Filtros; setFiltros: (f: Filtros) => void;
  activaId: string | null; onAbrir: (c: any) => void; mobile?: boolean; equipo: any[]; yo: any;
  onNuevo?: () => void; onFiltros?: () => void;
  /** El orden está congelado porque estás contestando: las filas no se mueven. */
  ordenFijo?: boolean; ordenFijoN?: number; onSoltarOrden?: () => void;
  /** Cerrar varias de un golpe. Devuelve cuántas se pudieron. */
  onResolverVarias?: (ids: string[], categoria: string, nota: string) => Promise<{ ok: number; error?: string }>;
  orden: string; setOrden: (o: string) => void;
  mostrar: string; setMostrar: (m: string) => void;
  campos: CampoFiltro[];
  filtrosAdHoc: { logica: 'AND' | 'OR'; condiciones: Condicion[] } | null;
  setFiltrosAdHoc: (f: { logica: 'AND' | 'OR'; condiciones: Condicion[] } | null) => void;
  onMasivo?: () => void;
  counts?: any;
  totalLista?: number; hayMasLista?: boolean; cargarMasLista?: () => Promise<void>;
  busquedaLista?: string;   // la búsqueda que describe la lista que se ve (InboxPro)
  listaVieja?: boolean; avisoLista?: string;   // la lista aún no es la del filtro elegido (InboxPro)
  onAsignar?: (c: any, asignadoA: string | null) => Promise<void>;
  onGuardarVista?: (cfg: any) => void;
}) {
  const { lineas, def: lineaDef } = useLineas();
  const [popover, setPopover] = useState(false);
  const [menuFila, setMenuFila] = useState<{ id: string; x: number; y: number } | null>(null);
  const [cargandoMas, setCargandoMas] = useState(false);
  useEffect(() => {
    if (!menuFila) return;
    const cerrar = () => setMenuFila(null);
    window.addEventListener('click', cerrar); window.addEventListener('keydown', cerrar);
    return () => { window.removeEventListener('click', cerrar); window.removeEventListener('keydown', cerrar); };
  }, [menuFila]);
  const [buscando, setBuscando] = useState(false);
  const [modalFiltros, setModalFiltros] = useState(false);
  const [menu, setMenu] = useState(false);
  const [q, setQ] = useState(filtros.search);
  const deb = useRef<any>(null);
  const popRef = useRef<HTMLDivElement>(null);
  useEffect(() => { setQ(filtros.search); }, [filtros.search]);
  useEffect(() => {
    const fuera = (e: MouseEvent) => { if (popRef.current && !popRef.current.contains(e.target as any)) setPopover(false); };
    document.addEventListener('mousedown', fuera); return () => document.removeEventListener('mousedown', fuera);
  }, []);
  const buscar = (v: string) => {
    setQ(v); clearTimeout(deb.current);
    deb.current = setTimeout(() => setFiltros({ ...filtros, search: v }), 300);
  };

  const chips = [
    { v: 'conversaciones', l: 'Todas' }, { v: 'abiertas', l: 'Abiertas' }, { v: 'resueltas', l: 'Resueltas' },
  ];
  const chipActivo = ['todas', 'solo_contactos', 'pospuestas', 'descalificados'].includes(mostrar) ? 'conversaciones' : mostrar;
  const mostrarLabel = MOSTRAR.find(m => m.v === mostrar)?.l || 'Todas';
  const ordenLabel = ORDEN.find(o => o.v === orden)?.l || '';
  const nCond = filtrosAdHoc?.condiciones?.length || 0;

  const ordenada = useMemo(() => {
    const arr = [...lista];
    if (orden === 'antiguas') arr.reverse();
    if (orden === 'az' || orden === 'za') {
      arr.sort((a, b) => String(a.contacto?.nombre || a.telefono).localeCompare(String(b.contacto?.nombre || b.telefono), 'es'));
      if (orden === 'za') arr.reverse();
    }
    return arr;
  }, [lista, orden]);

  /* ══ DONDE ESTABAS, TE QUEDAS ══════════════════════════════════════════════
     Pedido del dueño (14-sep-2026): «si ya hice scroll y estoy abajo, que no me
     suba hasta arriba; que pueda seleccionar al siguiente contacto».

     Fijar el ORDEN no alcanzaba: la lista se refresca sola cada seis segundos y,
     cuando una fila cambia de sitio, aparece o deja de pertenecer a la bandeja
     —contestar saca la conversación de «No contestadas»—, el contenido se mueve
     por debajo del carril y lo que estabas mirando se va de la pantalla.

     Esto ancla la vista a una fila: se recuerda cuál es la primera que se ve y a
     qué altura está, y después de cada cambio se devuelve el scroll a donde esa
     misma fila vuelve a quedar. Si esa fila desapareció, se prueba con la
     siguiente que se estaba viendo. Es lo que hacen los lectores de correo, y
     por eso no se siente: la lista cambia y tu sitio no. */
  /* ══ SELECCIÓN MÚLTIPLE ══════════════════════════════════════════════════
     Pedido del dueño (15-sep-2026): «con cmd en Mac que pueda seleccionar
     varias y hacer acciones masivas, como cerrar y dejar como resueltas varias
     al mismo tiempo».

     Cmd (o Ctrl en Windows) agrega y quita de una en una; Shift toma el rango
     desde la última que tocaste — las dos teclas que ya trae aprendidas
     cualquiera que haya usado un explorador de archivos. Un clic normal sigue
     abriendo la conversación y limpia la selección: lo de siempre no cambia. */
  const [sel, setSel] = useState<Set<string>>(new Set());
  const ancla2 = useRef<string | null>(null);
  const [cierreVarias, setCierreVarias] = useState(false);
  const carrilRef = useRef<HTMLDivElement>(null);
  const ancla = useRef<{ ids: string[]; top: number } | null>(null);

  const recordarAncla = () => {
    const el = carrilRef.current; if (!el) return;
    if (el.scrollTop < 8) { ancla.current = null; return; }   // arriba del todo: no hay nada que anclar
    const filas = [...el.querySelectorAll<HTMLElement>('[data-conv]')];
    const visibles = filas.filter(f => f.offsetTop + f.offsetHeight > el.scrollTop).slice(0, 4);
    if (!visibles.length) { ancla.current = null; return; }
    ancla.current = {
      ids: visibles.map(f => f.dataset.conv!).filter(Boolean),
      top: visibles[0].offsetTop - el.scrollTop,   // a qué altura de la pantalla está
    };
  };

  useLayoutEffect(() => {
    const el = carrilRef.current, a = ancla.current;
    if (!el || !a) return;
    for (const id of a.ids) {
      const f = el.querySelector<HTMLElement>(`[data-conv="${CSS.escape(id)}"]`);
      if (!f) continue;                    // esa ya no está: se prueba con la siguiente que veías
      const destino = Math.max(0, f.offsetTop - a.top);
      if (Math.abs(el.scrollTop - destino) > 2) el.scrollTop = destino;
      return;
    }
  }, [ordenada]);

  return (
    <div style={{ width: mobile ? '100%' : L.lista, flexShrink: 0, minHeight: 0, borderRight: mobile ? 'none' : `1px solid ${C.g200}`, background: '#fff', display: 'flex', flexDirection: 'column' }}>
      {/* Cabecera h-44 */}
      <div style={{ height: L.header, flexShrink: 0, display: 'flex', alignItems: 'center', padding: '0 12px', gap: 4, borderBottom: `1px solid ${C.g100}` }}>
        <b style={{ fontSize: 13, flex: 1 }}>Conversaciones</b>
        {onFiltros && (
          <button onClick={onFiltros} style={{ border: `1px solid ${C.g200}`, background: '#fff', borderRadius: 8, padding: '3px 9px', fontSize: 11, fontWeight: 700, color: C.moradoTinta, cursor: 'pointer', fontFamily: 'inherit' }}>Vistas</button>
        )}
        {onNuevo && (
          <button onClick={onNuevo} title="Nuevo chat"
            style={{ border: 'none', background: 'none', cursor: 'pointer', padding: 6, borderRadius: 8, color: C.g400 }}
            onMouseEnter={e => { (e.currentTarget.style.color = C.emerald600); (e.currentTarget.style.background = C.emerald50); }}
            onMouseLeave={e => { (e.currentTarget.style.color = C.g400); (e.currentTarget.style.background = 'none'); }}>
            <IcoUsuarioMas size={17} />
          </button>
        )}
        <span style={{ position: 'relative' }}>
          <button onClick={() => setMenu(m => !m)} style={{ border: 'none', background: 'none', cursor: 'pointer', padding: 6, color: C.g400 }}><IcoPuntos size={16} /></button>
          {menu && (<>
            <span onClick={() => setMenu(false)} style={{ position: 'fixed', inset: 0, zIndex: 940 }} />
            <span style={{ position: 'absolute', right: 0, top: '110%', zIndex: 941, background: '#fff', border: `1px solid ${C.g200}`, borderRadius: 12, boxShadow: '0 12px 30px rgba(0,0,0,.12)', minWidth: 200, display: 'block', overflow: 'hidden' }}>
              <button onClick={() => { setMenu(false); onMasivo?.(); }}
                style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', border: 'none', background: 'none', cursor: 'pointer', fontFamily: 'inherit', padding: '9px 12px', fontSize: 12, color: C.emerald700, fontWeight: 600 }}>
                <IcoMegafono size={15} /> Masivo a esta lista
              </button>
            </span>
          </>)}
        </span>
      </div>

      {/* Fila de controles */}
      <div style={{ display: 'flex', alignItems: 'center', padding: '6px 12px', gap: 6, position: 'relative' }} ref={popRef}>
        <button onClick={() => setPopover(p => !p)}
          style={{ display: 'flex', alignItems: 'center', gap: 4, border: 'none', background: 'none', cursor: 'pointer', fontFamily: 'inherit', fontSize: 11, color: C.g500, padding: 0, minWidth: 0, overflow: 'hidden' }}>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{mostrarLabel}, {ordenLabel}</span>
          <span style={{ transform: popover ? 'rotate(180deg)' : 'none', transition: 'transform .15s', display: 'inline-flex' }}><IcoChevronAbajo size={12} /></span>
        </button>
        <span style={{ flex: 1 }} />
        {/* Cerrar la lupa LIMPIA la búsqueda. Antes solo escondía la caja y el
            término seguía aplicado: la lista se quedaba en una conversación,
            sin nada en pantalla que dijera por qué, y ni actualizando se
            quitaba. Si cierras el buscador es que ya terminaste de buscar.
            (Escape ya lo hacía; el icono no.) */}
        <button onClick={() => { if (buscando || q) { buscar(''); setBuscando(false); } else setBuscando(true); }}
          title={buscando || q ? 'Cerrar la búsqueda' : 'Buscar en la lista'}
          style={{ border: 'none', background: 'none', cursor: 'pointer', padding: 4, color: buscando || q ? C.moradoTinta : C.g400 }}><IcoBuscar size={15} /></button>
        <button onClick={() => setModalFiltros(true)}
          style={{ border: 'none', background: 'none', cursor: 'pointer', fontFamily: 'inherit', fontSize: 11, fontWeight: 600, color: nCond ? C.moradoTinta : C.g500, padding: 0 }}>
          Filtros{nCond ? ` (${nCond})` : ''}
        </button>
        {popover && (
          <div style={{ position: 'absolute', top: '100%', left: 8, zIndex: 945, width: 240, background: '#fff', border: `1px solid ${C.g200}`, borderRadius: 12, boxShadow: '0 12px 30px rgba(0,0,0,.12)', padding: 12 }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: C.g400, textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 4 }}>Mostrar</div>
            {MOSTRAR.map((m, i) => m.v === 'div'
              ? <div key={i} style={{ height: 1, background: C.g100, margin: '5px 0' }} />
              : <RadioFila key={m.v} activo={mostrar === m.v} label={m.l} onClick={() => { setMostrar(m.v); setPopover(false); }} />)}
            <div style={{ fontSize: 10, fontWeight: 700, color: C.g400, textTransform: 'uppercase', letterSpacing: '.05em', margin: '10px 0 4px' }}>Ordenar por</div>
            {ORDEN.map(o => <RadioFila key={o.v} activo={orden === o.v} label={o.l} onClick={() => { setOrden(o.v); setPopover(false); }} />)}
          </div>
        )}
      </div>

      {/* La caja de búsqueda va EN la columna, no flotando encima: flotando
          tapaba el aviso de abajo, que es justo el que dice si ya buscó y
          cuántas encontró. */}
      {buscando && (
        <div style={{ padding: '0 12px 8px' }}>
          <span style={{ position: 'relative', display: 'block' }}>
            <input autoFocus value={q} onChange={e => buscar(e.target.value)}
              onKeyDown={e => { if (e.key === 'Escape') { buscar(''); setBuscando(false); } }}
              placeholder="Buscar nombre, teléfono o texto…"
              style={{ width: '100%', boxSizing: 'border-box', border: `1px solid ${C.g200}`, borderRadius: 10, padding: '8px 30px 8px 12px', fontSize: 12, fontFamily: 'inherit', background: '#fff' }} />
            {q && (
              <button onClick={() => { buscar(''); setBuscando(false); }} aria-label="Limpiar la búsqueda" title="Limpiar la búsqueda"
                style={{ position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)', border: 'none', background: 'none', cursor: 'pointer', color: C.g400, fontSize: 15, lineHeight: 1, padding: '2px 5px', fontFamily: 'inherit' }}>×</button>
            )}
          </span>
        </div>
      )}

      {/* ══ LO QUE ESTÁ FILTRANDO, A LA VISTA ═══════════════════════════
          Un filtro suelto o una búsqueda dejaban la lista en una o dos
          conversaciones mientras el menú de la izquierda seguía diciendo
          «Todas 278». La única pista era un «Filtros (2)» en letra chica y una
          lupa un poco más morada — y desde ahí se lee como que la pantalla se
          trabó, no como que hay un filtro puesto. Ahora se dice, y se quita de
          un clic. */}
      {(q || nCond > 0) && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '0 12px 8px', padding: '7px 11px', borderRadius: 9, background: C.moradoSuave, border: `1px solid ${C.moradoAgua}` }}>
          <span style={{ fontSize: 11.5, color: C.moradoTinta, fontWeight: 700, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {/* Mientras la respuesta no llega se dice; cuando llega, cuántas
                hay. Antes solo decía «Buscando» siempre, y con la lista igual
                que antes durante 1-2 s parecía que no buscaba. */}
            {q ? (busquedaLista !== undefined && (q.trim() !== (filtros.search || '').trim() || (filtros.search || '') !== busquedaLista)
              ? <>Buscando «{q}»…</>
              : <>«{q}» · {totalLista ?? lista.length} resultado{(totalLista ?? lista.length) === 1 ? '' : 's'}</>) : null}
            {q && nCond > 0 ? ' · ' : null}
            {nCond > 0 ? <>{nCond} filtro{nCond > 1 ? 's' : ''} puesto{nCond > 1 ? 's' : ''}</> : null}
          </span>
          <button onClick={() => { buscar(''); setBuscando(false); setFiltrosAdHoc(null); }}
            style={{ border: 'none', background: 'none', cursor: 'pointer', fontFamily: 'inherit', fontSize: 11.5, fontWeight: 800, color: C.moradoTinta, textDecoration: 'underline', textUnderlineOffset: 3, padding: 0, flexShrink: 0 }}>
            Ver todas
          </button>
        </div>
      )}

      {/* Chips de estado: activo NEGRO */}
      <div style={{ display: 'flex', gap: 6, padding: '2px 12px 8px' }}>
        {chips.map(c => (
          <button key={c.v} onClick={() => setMostrar(c.v)}
            style={{
              flex: 1, border: 'none', borderRadius: 8, padding: '6px 0', fontSize: 11, fontWeight: 700,
              cursor: 'pointer', fontFamily: 'inherit',
              background: chipActivo === c.v ? C.g900 : C.g100,
              color: chipActivo === c.v ? '#fff' : C.g500,
            }}>{c.l}</button>
        ))}
      </div>

      {/* Que el orden esté quieto se DICE. Una lista que deja de reordenarse sin
          avisar se lee como que no se está actualizando; y al revés, quien no
          sabe que está fija no entiende por qué lo que acaba de contestar sigue
          en medio. Una línea, con la salida a la derecha. */}
      {ordenFijo && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 12px', borderBottom: `1px solid ${C.g100}`, background: C.moradoSuave }}>
          <span style={{ flex: 1, minWidth: 0, fontSize: 11, color: C.moradoTinta, fontWeight: 600, lineHeight: 1.4 }}>
            Quieta mientras contestas{ordenFijoN ? ` · ${ordenFijoN} nueva${ordenFijoN === 1 ? '' : 's'} al final` : ''}
            <span style={{ fontWeight: 400, opacity: .8 }}> · se acomoda sola al hacer una pausa</span>
          </span>
          <button onClick={onSoltarOrden} title="Acomodar la lista ahora, sin esperar la pausa"
            style={{ flexShrink: 0, border: `1px solid ${C.moradoAgua}`, background: '#fff', color: C.moradoTinta, borderRadius: 999, padding: '3px 10px', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
            Ya
          </button>
        </div>
      )}

      {/* La barra de lo seleccionado. Sale solo cuando hay algo elegido y dice
          cuántas son: sin el número, «resolver» sobre una selección invisible
          da miedo tocarlo. */}
      {sel.size > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 12px', borderBottom: `1px solid ${C.g100}`, background: '#EEF1FE' }}>
          <span style={{ flex: 1, minWidth: 0, fontSize: 11.5, fontWeight: 700, color: C.azulTinta }}>
            {sel.size} seleccionada{sel.size === 1 ? '' : 's'}
          </span>
          {onResolverVarias && (
            <button onClick={() => setCierreVarias(true)}
              style={{ flexShrink: 0, border: 'none', background: C.emerald600, color: '#fff', borderRadius: 999, padding: '4px 12px', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
              Marcar resueltas
            </button>
          )}
          <button onClick={() => setSel(new Set())}
            style={{ flexShrink: 0, border: `1px solid ${C.azulBorde}`, background: '#fff', color: C.azulTinta, borderRadius: 999, padding: '4px 10px', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
            Quitar
          </button>
        </div>
      )}

      {cierreVarias && onResolverVarias && (
        <CierreVarias n={sel.size} onCerrar={() => setCierreVarias(false)}
          onResolver={async (categoria, nota) => {
            const r = await onResolverVarias([...sel], categoria, nota);
            if (!r.error) { setCierreVarias(false); setSel(new Set()); }
            return r;
          }} />
      )}

      {/* Filas */}
      {/* El filtro elegido todavía no llega (o el servidor falló y se reintenta):
          se dice aquí y la lista de abajo se atenúa, porque es la ANTERIOR. */}
      {listaVieja && !!avisoLista && (
        <div role="status" style={{ margin: '0 12px 6px', padding: '6px 10px', borderRadius: 8, background: C.g100, color: C.g500, fontSize: 11.5, fontWeight: 700 }}>{avisoLista}</div>
      )}
      <div ref={carrilRef} onScroll={recordarAncla} className="wa-scroll" style={{ overflowY: 'auto', flex: 1, minHeight: 0, opacity: listaVieja ? 0.45 : 1, transition: 'opacity .15s' }}>
        {!ordenada.length && (
          <div style={{ textAlign: 'center', padding: '48px 24px' }}>
            <div style={{ width: 48, height: 48, borderRadius: 999, background: C.g100, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>💬</div>
            {/* Buscar aquí y no encontrar a alguien se leía como "ese contacto
                no existe", y no es eso: esta lista son CONVERSACIONES, y quien
                nunca ha escrito no tiene ninguna. Se dice, y se ofrece la
                salida —arrancarla— en vez de dejar el hueco. */}
            {filtros.search ? (
              <>
                <p style={{ fontSize: 13, fontWeight: 600, color: C.g700, margin: '10px 0 2px' }}>Nadie ha escrito con «{filtros.search}»</p>
                <p style={{ fontSize: 11, color: C.g400, lineHeight: 1.6 }}>
                  Aquí solo salen conversaciones. Si es un contacto nuevo, todavía no tiene una.
                </p>
                {onNuevo && (
                  <button onClick={onNuevo} style={{ marginTop: 12, border: 'none', borderRadius: 9, padding: '8px 14px', background: C.morado, color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                    Buscarlo en contactos y escribirle
                  </button>
                )}
              </>
            ) : (
              <>
                <p style={{ fontSize: 13, fontWeight: 600, color: C.g700, margin: '10px 0 2px' }}>No hay conversaciones</p>
                <p style={{ fontSize: 11, color: C.g400 }}>Ajusta los filtros o espera un mensaje nuevo.</p>
              </>
            )}
          </div>
        )}
        {ordenada.map(c => {
          const etapa = lifecycleDe(c.contacto?.lifecycle_stage);
          const activa = c.id === activaId;
          const canal = c.virtual ? 'crm' : (c.ultimo_canal === 'email' ? 'email' : 'wa');
          const resuelta = c.estado_crm === 'resuelta';
          return (
            <button key={c.id} data-conv={c.id} className="wa-fila-hover"
              onClick={e => {
                if (e.metaKey || e.ctrlKey) {
                  e.preventDefault();
                  setSel(prev => { const n = new Set(prev); n.has(c.id) ? n.delete(c.id) : n.add(c.id); return n; });
                  ancla2.current = c.id;
                  return;
                }
                if (e.shiftKey && ancla2.current) {
                  e.preventDefault();
                  const ids = ordenada.map((x: any) => x.id);
                  const a = ids.indexOf(ancla2.current), b = ids.indexOf(c.id);
                  if (a >= 0 && b >= 0) {
                    const rango = ids.slice(Math.min(a, b), Math.max(a, b) + 1);
                    setSel(prev => new Set([...prev, ...rango]));
                  }
                  return;
                }
                setSel(new Set()); ancla2.current = c.id; onAbrir(c);
              }}
              onContextMenu={e => { if (!c.wa_id || !onAsignar) return; e.preventDefault(); setMenuFila({ id: c.id, x: e.clientX, y: e.clientY }); }}
              style={{
                display: 'flex', gap: 10, width: '100%', textAlign: 'left', border: 'none',
                borderBottom: `1px solid ${C.g50}`, cursor: 'pointer', fontFamily: 'inherit',
                /* Más aire por renglón: con 11px cabían trece conversaciones en
                   pantalla y entrar al inbox era encontrarse un muro. Con 17px
                   caben la mitad, cada una se distingue y el resto sigue a un
                   scroll. Decisión del dueño (2-sep-2026). */
                padding: '17px 14px', alignItems: 'flex-start', position: 'relative',
                background: sel.has(c.id) ? '#EEF1FE' : activa ? 'rgba(238,236,254,.6)' : resuelta ? 'rgba(249,250,251,.4)' : '#fff',
                borderLeft: sel.has(c.id) ? `3px solid ${C.azulTinta}` : activa ? `3px solid ${C.morado}` : '3px solid transparent',
              }}>
              <Avatar nombre={c.contacto?.nombre} telefono={String(c.telefono || '?')} canal={canal as any} />
              <span style={{ flex: 1, minWidth: 0 }}>
                {/* ── RENGLÓN 1 · ES DEL NOMBRE ────────────────────────────
                    Aquí llegaron a pelearse trece cosas —nombre, «de
                    WhatsApp», línea, Pendiente, nota, Resuelta, asignado,
                    hora, @, dos puntos de alerta, llamar y asignar— en una
                    columna de 300 px. El nombre traía `maxWidth: 140` y era
                    el único que cedía: quedaba en «Ce…», «Xi…», «G…», y el
                    chip de asignado se cortaba a «→ …», que no dice nada.

                    Regla: el nombre SIEMPRE se ve. Es lo único flexible de
                    este renglón (`flex: 1`), todo lo demás es `flexShrink: 0`
                    y se queda del tamaño que le toca. Lo descriptivo —los
                    chips que cuentan CÓMO está la conversación, no CON QUIÉN—
                    se fue al renglón de abajo, donde había espacio de sobra.
                    Solo queda arriba lo que se lee de un vistazo: la hora y
                    las señales que piden acción. */}
                <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <b title={nombreParaMostrar(c.contacto, c.empresa, c.telefono)}
                    style={{ flex: '1 1 auto', minWidth: 0, fontSize: 13.5, color: resuelta ? C.g400 : C.g900, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {nombreParaMostrar(c.contacto, c.empresa, c.telefono)}
                  </b>
                  <span style={{ fontSize: 11, color: c.no_leidos ? C.moradoTinta : C.g400, fontWeight: c.no_leidos ? 700 : 400, flexShrink: 0 }}>
                    {c.virtual ? <span style={{ fontSize: 9, fontWeight: 700, background: C.g100, color: C.g500, borderRadius: 999, padding: '1px 6px' }}>CRM</span> : horaRelativa(c.ultimo_mensaje_at)}
                  </span>
                  {c.mencion && <span title="Te mencionaron en una nota" style={{ fontSize: 9, fontWeight: 800, background: C.moradoAgua, color: C.moradoTinta, borderRadius: 999, padding: '1px 5px', flexShrink: 0 }}>@</span>}
                  {/* ══ EL PUNTO ROJO SE FUE (20-sep-2026) ══════════════════
                      Pedido del dueño: «quita los puntos rojos que aparecen a
                      la derecha, confunden». Y confunden por lo que son: un
                      círculo de 8 px sin una palabra al lado. En la misma
                      esquina hay puntos de otros colores —el morado de no
                      leídos, el ámbar de la ventana— y ninguno dice qué
                      significa salvo si dejas el ratón encima, cosa que en un
                      teléfono no existe.

                      Marcaba `alerta`: que el último envío a ese número falló.
                      Eso NO se pierde: se sigue viendo al abrir la
                      conversación, en la burbuja del mensaje que no salió y con
                      su explicación. Ahí sí se puede hacer algo; en la lista
                      sólo servía para inquietar. */}
                  {c.ventana_expira_at && c.ultima_direccion === 'entrante' && (() => { const r = new Date(c.ventana_expira_at).getTime() - Date.now(); return r > 0 && r < 4 * 3600e3; })() && (
                    <span title={`La ventana de 24 h cierra en ${Math.max(1, Math.round((new Date(c.ventana_expira_at).getTime() - Date.now()) / 60000))} min`} style={{ width: 8, height: 8, borderRadius: 999, background: C.ambar400, flexShrink: 0, display: 'inline-block' }} />
                  )}
                </span>

                {/* ── RENGLÓN 2 · ETAPA, EMPRESA Y LOS CHIPS DE ESTADO ──────
                    El texto es lo flexible y los chips no se encogen: si algo
                    tiene que cortarse, que sea el nombre de la empresa y no
                    un chip que quede en «→ …». */}
                {(etapa || c.contacto?.de_perfil || c.estado_crm === 'pendiente' || resuelta) && (
                  <span style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 4 }}>
                    {etapa && <span style={{ width: 6, height: 6, borderRadius: 999, background: etapa.fg, opacity: .6, flexShrink: 0 }} />}
                    {/* La etapa NO se encoge y la empresa SÍ. Yendo juntas en
                        un solo texto flexible, «Rezagado · Los 3 garcia» se
                        quedaba en «Re…» y se perdían las dos. Separadas, la
                        etapa —que son cuatro palabras contadas— siempre cabe
                        entera y lo que cede es el nombre de la empresa, que
                        al menos se entiende a medias. */}
                    {etapa && <span style={{ fontSize: 11, color: C.g400, flexShrink: 0, whiteSpace: 'nowrap' }}>{etapa.label}</span>}
                    <span style={{ flex: '1 1 auto', minWidth: 0, fontSize: 11, color: C.g400, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {c.empresa?.nombre ? `${etapa ? '· ' : ''}${c.empresa.nombre}` : ''}
                    </span>
                    {/* El nombre viene del perfil de WhatsApp, no del CRM: se
                        enseña —es mejor que un número pelón— pero se dice de
                        dónde salió. No es lo mismo un nombre que alguien
                        capturó que el que el cliente puso en su teléfono. */}
                    {c.contacto?.de_perfil && (
                      <span title="Nombre de su perfil de WhatsApp — todavía no es contacto del CRM"
                        style={{ fontSize: 9, fontWeight: 700, background: C.emerald50, color: C.emerald700, borderRadius: 999, padding: '1px 6px', flexShrink: 0 }}>de WhatsApp</span>
                    )}
                    {/* ══ EL NÚMERO DE LÍNEA SE FUE DE LA LISTA (19-sep-2026) ══
                        Pedido del dueño: «quita el teléfono que aparece, ensucia
                        mucho ese espacio, lo satura». Y en su captura se ve por
                        qué: «+1 ···0417» salía en casi todos los renglones —la
                        mayoría de las conversaciones van por la segunda línea—,
                        robándole sitio al nombre de la empresa, que es lo que sí
                        cambia de fila a fila.

                        Por qué línea va el chat sigue estando a un clic: se lee
                        en la cabecera del hilo, junto al composer, que es donde
                        importa — justo antes de escribir. */}
                    {c.estado_crm === 'pendiente' && <span style={{ fontSize: 9, fontWeight: 700, background: C.ambar100, color: C.ambar700, borderRadius: 999, padding: '1px 6px', flexShrink: 0 }}>Pendiente</span>}
                    {/* ══ LA PÍLDORA DE LA CITA TAMBIÉN SE FUE (19-sep-2026) ══
                        La puse yo esta tarde al hacer la bandeja «Con reunión
                        próxima», dando por hecho que ver la fecha en cada fila
                        ayudaba. El dueño: «quita este pill que aparece como de
                        una fecha de una agenda, sólo mete ruido, no va ahí».

                        Tiene razón y el error de criterio es el mismo que llevo
                        corrigiendo todo el día: la lista es para ELEGIR a quién
                        abrir, y para eso bastan quién es, en qué etapa está y
                        qué dijo. La fecha de la cita se necesita cuando ya estás
                        dentro —o en la bandeja que existe justo para eso, donde
                        van ordenadas por hora—, no repetida en el renglón.
                        El dato sigue viajando: lo usa esa bandeja para filtrar
                        y ordenar. Lo que se quita es pintarlo aquí. */}
                    {/* ══ LA PÍLDORA «NOTA» SE FUE (19-sep-2026) ══════════════
                        Pedido del dueño: «quítala de aquí, satura demasiado la
                        pantalla». Y es cierto: la llevaban CASI TODAS las
                        filas, porque cualquier llamada deja su comentario
                        interno. Una marca que sale en todos lados no distingue
                        nada — sólo mete una etiqueta gris en cada renglón,
                        compitiendo con la etapa y la empresa, que sí cambian de
                        fila a fila. Las notas se ven al abrir la conversación,
                        que es donde se leen. */}
                    {resuelta && <span style={{ fontSize: 9, fontWeight: 700, background: C.g100, color: C.g500, borderRadius: 999, padding: '1px 6px', textTransform: 'uppercase', flexShrink: 0 }}>Resuelta</span>}
                    {/* ══ LA PÍLDORA «→ AGENTE» SE FUE (19-sep-2026) ══════════
                        Pedido del dueño: «quita las pills que aparecen aquí a la
                        derecha, no son relevantes». Y no lo son: casi todas las
                        conversaciones están asignadas al Agente IA, así que la
                        píldora salía en fila tras fila diciendo siempre lo
                        mismo. Una marca que no distingue no informa — sólo le
                        quita sitio a la etapa y a la empresa, que sí cambian.
                        A quién está asignada se ve en la cabecera del hilo, en
                        su selector, que además deja cambiarla. */}
                  </span>
                )}
                {/* Flotan sobre la hora: ver `.wa-fila-acciones`. El fondo va
                    inline porque tiene que tapar exactamente el de ESTA fila,
                    que cambia si está activa o resuelta. */}
                <span className="wa-fila-acciones" style={{ background: activa ? '#EFEDFE' : resuelta ? '#FAFBFC' : '#fff' }}>
                    {/* ☎ LLAMAR DESDE LA FILA · un clic y marca, sin abrir el
                        chat. La validación va aquí y no en el clic: si el
                        teléfono de la conversación no se puede normalizar a
                        E.164 el ícono NO se pinta, porque un botón que solo
                        sirve para enseñar un error es peor que no tenerlo. */}
                    {(() => {
                      const e164 = telefonoWhatsApp(c.telefono);
                      if (!e164) return null;
                      const nombre = c.contacto?.nombre || null;
                      return (
                        <span role="button" className="wa-fila-accion wa-fila-llamar"
                          title={`Llamar a ${telefonoLegible(e164)}`} aria-label={`Llamar a ${nombre || telefonoLegible(e164)}`}
                          onClick={e => {
                            e.stopPropagation(); e.preventDefault();
                            // En el celular manda el marcador del sistema: ya trae
                            // micrófono, red y altavoz resueltos.
                            if (window.matchMedia('(hover: none) and (pointer: coarse)').matches) { window.location.href = `tel:${e164}`; return; }
                            document.dispatchEvent(new CustomEvent('tel-llamar', { detail: { telefono: e164, nombre } }));
                          }}
                          style={{ width: 20, height: 20, borderRadius: 6, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: C.g400, flexShrink: 0 }}>
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" /></svg>
                        </span>
                      );
                    })()}
                    {c.wa_id && onAsignar && (
                      <span role="button" className="wa-fila-accion" title="Asignar" aria-label="Asignar"
                        onClick={e => { e.stopPropagation(); const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); setMenuFila({ id: c.id, x: r.left, y: r.bottom + 4 }); }}
                        style={{ width: 18, height: 18, borderRadius: 6, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: C.g400, flexShrink: 0, fontSize: 13, lineHeight: 1 }}>⋯</span>
                    )}
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 3 }}>
                  <span style={{
                    /* El preview es para saber si vale la pena abrir: en 12px y
                       cortado a 180px no se alcanzaba a leer de qué iba. */
                    flex: 1, minWidth: 0, fontSize: 12.5, lineHeight: 1.45, color: c.no_leidos ? C.g700 : C.g500,
                    fontWeight: c.no_leidos ? 600 : 400, fontStyle: c.virtual ? 'italic' : 'normal',
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 230,
                  }}>
                    {/* Un borrador a medias es trabajo empezado: si la lista no
                        lo dice, se olvida. Igual que en el teléfono. */}
                    {hayBorrador(c.id)
                      ? <span style={{ color: '#a06600', fontWeight: 600 }}>Borrador: {leerBorrador(c.id)}</span>
                      : c.virtual ? 'Sin conversación' : <>{c.programado_at && (() => {
                      /* La hora sola MENTÍA: 40 conversaciones decían «Programado
                         09:56» y solo una iba a salir. El resto esperaba un clic o
                         se iba a volver sugerencia. Una hora es una promesa; si el
                         mensaje no sale a esa hora, no se enseña como si saliera. */
                      const hora = new Date(c.programado_at).toLocaleTimeString('es-MX', { timeZone: 'America/Mexico_City', hour: 'numeric', minute: '2-digit' });
                      const E: Record<string, { txt: string; bg: string; fg: string; tit: string }> = {
                        sale:      { txt: `Sale ${hora}`, bg: '#EEECFE', fg: '#4c1d95', tit: `Aprobado: sale solo a las ${hora}` },
                        espera_ok: { txt: 'Espera tu OK', bg: '#fff8e8', fg: '#9a6a10', tit: 'Está listo pero NO sale hasta que lo apruebes en Trabajo inteligente' },
                        propuesta: { txt: 'Propuesta', bg: '#f2f2f5', fg: '#6b6b76', tit: 'El agente está en sombra: esto no sale solo, se vuelve sugerencia para que un consultor la decida' },
                      };
                      const e = E[c.programado_estado || 'sale'] || E.sale;
                      return <span title={`${e.tit} · origen: ${c.programado_origen || 'respuesta'}`} style={{ display: 'inline-block', marginRight: 6, fontSize: 10, fontWeight: 800, background: e.bg, color: e.fg, borderRadius: 999, padding: '1px 7px', verticalAlign: 'middle' }}>{e.txt}</span>;
                    })()}{`${c.ultima_direccion === 'saliente' ? 'Tú: ' : ''}${c.ultimo_mensaje_texto || '—'}`}</>}
                  </span>
                  {/* Espera tu respuesta: el cliente escribió y nadie contestó. */}
                  {c.ultima_direccion === 'entrante' && c.estado_crm !== 'resuelta' && !c.no_leidos && (
                    <span title="Espera tu respuesta" style={{ width: 8, height: 8, borderRadius: 99, background: C.morado, flexShrink: 0 }} />
                  )}
                  {c.no_leidos > 0 && (
                    <span style={{ background: C.morado, color: '#fff', fontSize: 10, fontWeight: 800, minWidth: 18, height: 18, borderRadius: 999, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '0 5px', flexShrink: 0 }}>
                      {c.no_leidos}
                    </span>
                  )}
                </span>
              </span>
            </button>
          );
        })}
        {(hayMasLista || (totalLista || 0) > 0) && lista.length > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '10px 12px', fontSize: 11, color: C.g400 }}>
            <span>{lista.length} de {totalLista || lista.length}</span>
            {hayMasLista && cargarMasLista && (
              <button disabled={cargandoMas} onClick={async () => { setCargandoMas(true); await cargarMasLista(); setCargandoMas(false); }}
                style={{ border: `1px solid ${C.g200}`, background: '#fff', borderRadius: 999, padding: '4px 12px', fontSize: 11, fontWeight: 700, color: C.g700, cursor: 'pointer', fontFamily: 'inherit' }}>
                {cargandoMas ? 'Cargando…' : 'Cargar más'}
              </button>
            )}
          </div>
        )}
      </div>
      {menuFila && (() => {
        const c = lista.find(x => x.id === menuFila.id); if (!c) return null;
        return (
          <div role="menu" onClick={e => e.stopPropagation()}
            style={{ position: 'fixed', left: Math.min(menuFila.x, window.innerWidth - 220), top: Math.min(menuFila.y, window.innerHeight - 260), width: 208, background: '#fff', border: `1px solid ${C.g200}`, borderRadius: 10, boxShadow: '0 10px 30px rgba(0,0,0,.15)', zIndex: 70, padding: 6 }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: C.g400, textTransform: 'uppercase', letterSpacing: '.05em', padding: '4px 8px' }}>Asignar a</div>
            {[{ id: '', nombre: 'Sin asignar' }, ...equipo].map((m: any) => (
              <button key={m.id || 'nadie'} onClick={() => { onAsignar?.(c, m.id || null); setMenuFila(null); }}
                style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', textAlign: 'left', border: 'none', background: c.asignado_a === (m.id || null) ? C.moradoAgua : 'none', borderRadius: 6, padding: '6px 8px', fontSize: 12, cursor: 'pointer', fontFamily: 'inherit', color: C.g700 }}>
                <span style={{ width: 18, height: 18, borderRadius: 999, background: m.id ? C.morado : C.g200, color: '#fff', fontSize: 9, fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>{m.id ? m.nombre[0] : '—'}</span>
                {m.nombre}{yo && m.id === yo.id ? ' (yo)' : ''}
              </button>
            ))}
          </div>
        );
      })()}

      {/* Filtros avanzados */}
      {modalFiltros && (
        <div onClick={() => setModalFiltros(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.4)', zIndex: 960, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div onClick={e => e.stopPropagation()} style={{ background: '#fff', borderRadius: 16, width: 'min(672px, 94vw)', maxHeight: '80dvh', display: 'flex', flexDirection: 'column', boxShadow: '0 24px 60px rgba(0,0,0,.2)' }}>
            <div style={{ padding: '14px 20px', borderBottom: `1px solid ${C.g100}` }}><b style={{ fontSize: 15 }}>Filtros avanzados</b></div>
            <div className="wa-scroll" style={{ padding: 20, overflowY: 'auto', flex: 1 }}>
              <FiltrosAdHocEditor campos={campos} inicial={filtrosAdHoc} onListo={(f) => { setFiltrosAdHoc(f); setModalFiltros(false); }} onLimpiar={() => { setFiltrosAdHoc(null); setModalFiltros(false); }} onCancelar={() => setModalFiltros(false)}
                onGuardarVista={onGuardarVista ? (f) => { setModalFiltros(false); onGuardarVista({ ...f, modo: mostrar === 'todas' ? 'todas' : mostrar === 'solo_contactos' ? 'solo_contactos' : 'con_conversacion' }); } : undefined} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function FiltrosAdHocEditor({ campos, inicial, onListo, onLimpiar, onCancelar, onGuardarVista }: {
  campos: CampoFiltro[]; inicial: { logica: 'AND' | 'OR'; condiciones: Condicion[] } | null;
  onListo: (f: { logica: 'AND' | 'OR'; condiciones: Condicion[] }) => void; onLimpiar: () => void; onCancelar: () => void;
  onGuardarVista?: (f: { logica: 'AND' | 'OR'; condiciones: Condicion[] }) => void;
}) {
  const [logica, setLogica] = useState<'AND' | 'OR'>(inicial?.logica || 'AND');
  const [condiciones, setCondiciones] = useState<Condicion[]>(
    inicial?.condiciones?.length ? inicial.condiciones : [{ campo: campos[0].id, op: campos[0].ops[0].id, valor: campos[0].valores?.[0]?.v || '' }]);
  return (
    <div>
      <BuilderCondiciones campos={campos} condiciones={condiciones} logica={logica} onCambio={(c, l) => { setCondiciones(c); setLogica(l); }} />
      <div style={{ display: 'flex', gap: 8, marginTop: 18 }}>
        <button onClick={onLimpiar} style={{ border: 'none', background: 'none', cursor: 'pointer', fontFamily: 'inherit', fontSize: 12, color: C.g400, fontWeight: 600 }}>Limpiar filtros</button>
        {onGuardarVista && <button onClick={() => onGuardarVista({ logica, condiciones })} style={{ border: 'none', background: 'none', cursor: 'pointer', fontFamily: 'inherit', fontSize: 12, color: C.moradoTinta, fontWeight: 700 }}>Guardar como vista</button>}
        <span style={{ flex: 1 }} />
        <button onClick={onCancelar} style={{ border: `1px solid ${C.g200}`, borderRadius: 8, padding: '8px 16px', background: '#fff', fontSize: 13, fontWeight: 600, color: C.g700, cursor: 'pointer', fontFamily: 'inherit' }}>Cancelar</button>
        <button onClick={() => onListo({ logica, condiciones })} style={{ border: 'none', borderRadius: 8, padding: '8px 16px', background: C.morado, color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>Aplicar</button>
      </div>
    </div>
  );
}

/**
 * Cerrar VARIAS conversaciones de una vez.
 *
 * Es el mismo trámite que el de una sola —categoría y nota, que es lo que
 * alimenta las métricas de por qué se cierra— pero dicho en plural y con el
 * número delante: cerrar dieciocho de golpe no puede parecerse a cerrar una.
 *
 * Aquí no hay candado de «último mensaje sin leer»: en una selección hecha a
 * mano, una por una, la decisión ya está tomada — que es justo lo que ese
 * candado pedía cuando frenaba el cierre de una.
 */
function CierreVarias({ n, onCerrar, onResolver }: {
  n: number; onCerrar: () => void;
  onResolver: (categoria: string, nota: string) => Promise<{ ok: number; error?: string }>;
}) {
  const [cats, setCats] = useState<{ id: number; nombre: string }[]>([]);
  const [cat, setCat] = useState('');
  const [nota, setNota] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    fetch('/api/crm/whatsapp/cierre-categorias').then(r => r.json()).then(j => setCats(j.categorias || [])).catch(() => {});
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onCerrar(); };
    window.addEventListener('keydown', esc); return () => window.removeEventListener('keydown', esc);
  }, []);
  return (
    <div onClick={onCerrar} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.4)', zIndex: 960, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div onClick={e => e.stopPropagation()} style={{ background: '#fff', borderRadius: 14, width: 'min(440px, 100%)', padding: 20, boxShadow: '0 20px 60px rgba(0,0,0,.25)' }}>
        {/* «conversación» + «es» daba «conversaciónes»: el plural pierde el
            acento. Se escribe la palabra entera. */}
        <b style={{ fontSize: 14, display: 'block' }}>Resolver {n} {n === 1 ? 'conversación' : 'conversaciones'}</b>
        <p style={{ fontSize: 12, color: C.g500, margin: '4px 0 14px' }}>
          La misma categoría y la misma nota para todas. Salen de todas las bandejas.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
          {cats.map(c => (
            <button key={c.id} onClick={() => setCat(c.nombre)}
              style={{ border: `1px solid ${cat === c.nombre ? C.emerald500 : C.g200}`, background: cat === c.nombre ? C.emerald50 : '#fff', color: cat === c.nombre ? C.emerald700 : C.g700, borderRadius: 999, padding: '5px 12px', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>{c.nombre}</button>
          ))}
        </div>
        <textarea value={nota} onChange={e => setNota(e.target.value)} rows={2} placeholder="Nota de cierre (opcional), la misma para todas"
          style={{ width: '100%', boxSizing: 'border-box', border: `1px solid ${C.g200}`, borderRadius: 10, padding: '8px 10px', fontSize: 12, fontFamily: 'inherit', resize: 'vertical', outline: 'none' }} />
        {error && <p style={{ color: C.rojo500, fontSize: 11, margin: '6px 0 0' }}>{error}</p>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
          <button onClick={onCerrar} style={{ border: `1px solid ${C.g200}`, background: '#fff', borderRadius: 8, padding: '7px 14px', fontSize: 12, cursor: 'pointer', fontFamily: 'inherit' }}>Cancelar</button>
          <button disabled={!cat || ocupado} onClick={async () => {
            setOcupado(true); setError('');
            const r = await onResolver(cat, nota.trim());
            setOcupado(false);
            if (r.error) setError(r.error);
          }}
            style={{ border: 'none', background: !cat ? C.g200 : C.emerald600, color: '#fff', borderRadius: 8, padding: '7px 16px', fontSize: 12, fontWeight: 700, cursor: !cat ? 'default' : 'pointer', fontFamily: 'inherit' }}>
            {ocupado ? `Cerrando ${n}…` : `Marcar ${n} resuelta${n === 1 ? '' : 's'}`}
          </button>
        </div>
      </div>
    </div>
  );
}
