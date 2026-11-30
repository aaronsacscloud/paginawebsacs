// WHATSAPP · El inbox del CRM, edición "WOW" (paridad con sacs_inbox):
// sidebar de vistas custom | lista PRO | hilo | detalle. Polling deliberado
// (15 s lista, 5 s hilo, focus; pausa con pestaña oculta). Este componente es
// el dueño de los datos y de todas las acciones.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, lazy, Suspense } from 'react';
import { IcoBurbuja, IcoReloj, IcoInbox, IcoUsuario, IcoCheck, IcoEmbudo, IcoTelefono } from './Iconos';
import { hayBorrador, leerBorrador } from '../../../../lib/crm/borradores';
import { lazySeguro } from '../../../../lib/ui/lazySeguro';
import { S, Aviso } from '../email/ui';
import Cargando from '../ui/Cargando';
import { EsqueletoChat, EsqueletoLista, EsqueletoPanel } from './Esqueletos';
import ActionSheet from '../ui/ActionSheet';
import FilaDeslizable from '../ui/FilaDeslizable';
import { useJalarParaRefrescar } from '../../../../lib/ui/jalarParaRefrescar';
import JalarIndicador from '../ui/JalarIndicador';
import Sheet from '../ui/Sheet';
import { useIsMobile, useDrawerHistory } from '../../../../lib/ui/mobile';
import { C, L, CSS_INBOX } from './estilo';
import { telefonoLegible } from '../../../../lib/telefono';
import AvisoNuevo from './AvisoNuevo';
import { ticListo } from '../../../../lib/ui/tacto';
import { putConProgreso, postConProgreso } from '../../../../lib/crm/subir-con-progreso';
import { agregarACola, quitarDeCola, actualizarEnCola, leerCola, colaDe, suscribirCola, marcaUnica, type EnCola } from '../../../../lib/crm/cola-envio';
import SidebarInbox, { useCamposFiltro } from './SidebarInbox';
// REGLA DE VELOCIDAD: lo que no se ve al pintar la bandeja baja después.
const ListaConversaciones = lazySeguro(() => import('./ListaConversaciones'));
import { nombreParaMostrar } from './nombre-conversacion';
const Llamadas = lazySeguro(() => import('./Llamadas'));
const Hilo = lazySeguro(() => import('./Hilo'));
const PanelDetalle = lazySeguro(() => import('./PanelDetalle'));
const NuevoChat = lazySeguro(() => import('./NuevoChat'));
const Cabina = lazySeguro(() => import('./Cabina'));
import type { Condicion } from '../../../../lib/whatsapp/filtros';
import { leerSnap, guardarSnap } from '../../../../lib/crm/snapshot';
import { cerrarAviso, tagAviso } from '../../../../lib/ui/cerrar-aviso';

export type Filtros = { filtro: string; etapa: string; search: string };
export const FILTROS_BASE: Filtros = { filtro: 'todas', etapa: '', search: '' };

export default function InboxPro() {
  const isMobile = useIsMobile();
  const isCompact = useIsMobile(1200);
  const [yo, setYo] = useState<any>(null);
  const [equipo, setEquipo] = useState<any[]>([]);
  const [filtros, setFiltros] = useState<Filtros>(FILTROS_BASE);
  const [vistaActiva, setVistaActiva] = useState<any | null>(null);
  const [filtrosAdHoc, setFiltrosAdHoc] = useState<{ logica: 'AND' | 'OR'; condiciones: Condicion[] } | null>(null);
  const [orden, setOrden] = useState('recientes');
  const [mostrar, setMostrar] = useState('conversaciones');
  // Llamadas inteligentes: la cabina ocupa el lugar de la lista + el hilo.
  const [cabina, setCabina] = useState(false);

  /* ══ TOCAR UN FILTRO TE SACA DE LA CABINA ════════════════════════════════
     Reporte del dueño (17-sep-2026): «cuando estoy en llamadas inteligentes
     pero le doy click a cualquier filtro no me lleva al inbox, se queda en
     llamadas inteligentes».
     Pasaba porque la cabina y los filtros comparten pantalla: el filtro sí
     cambiaba, pero encima seguía la cabina —con la lista que se armó ANTES— así
     que parecía que el clic no había hecho nada. Peor: la lista de la cabina y
     el filtro elegido decían cosas distintas.
     Elegir un filtro es querer ver esa bandeja. Se cierra la cabina y se va al
     inbox, que es lo que uno esperaría de cualquier menú. */
  const filtrarYSalirDeCabina = (f: any) => { if (cabina) setCabina(false); setFiltros(f); };
  const [filtrosMobile, setFiltrosMobile] = useState(false);
  /* Lo que llegó MIENTRAS mirabas, en el teléfono. Es donde más falta hace:
     en escritorio la lista entera está a la vista, aquí caben cuatro filas.
     Mismo trato que en el menú de escritorio — un punto que late 12 s junto al
     chip que subió— para no inventar dos lenguajes para lo mismo. */
  const previosM = useRef<Record<string, number>>({});
  const [nuevosM, setNuevosM] = useState<Record<string, boolean>>({});

  const [buscarAbierto, setBuscarAbierto] = useState(false);   // móvil: buscador de la cabecera
  // ══ Móvil v5 (mockup Inbox): chips Abiertas/Mías/Resueltas y lista seccionada ══
  // «No contestadas» = el cliente escribió y nadie respondió: es la cola de
  // trabajo real, por eso abre el inbox. «Sin respuesta» es el espejo: yo
  // escribí y no me han contestado, para dar seguimiento de corrido.
  const [chipWa, setChipWa] = useState<'todas' | 'nocontestadas' | 'abiertas' | 'sinrespuesta' | 'mias' | 'resueltas'>('nocontestadas');
  /* ══ CADA PESTAÑA LE PIDE SU BANDEJA AL SERVIDOR (30-nov-2026) ════════════
     Reporte del dueño: «en mobile la sección de no contestadas me aparece
     vacía» — y en web decía 36.
     Las pestañas del teléfono pedían SIEMPRE la misma lista («abiertas», por
     fecha, 50 por página) y luego filtraban en el teléfono. «No contestadas»
     era entonces «las que esperan respuesta DENTRO de las 50 más recientes»:
     bastaba un masivo de la tarde —50 salientes nuevas encima— para que la
     página trajera 1 de las 36 (medido) y la pestaña saliera vacía. El número
     de la pestaña salía de la misma página, así que también mentía.
     Ahora cada pestaña pide la bandeja del servidor que usa el escritorio
     (la misma regla y el mismo número que el menú de la web), y la página de
     50 ya viene con lo que toca. «Todas» (pedido del dueño, mismo día) es
     todo, abiertas y resueltas, por último mensaje: para ver rápido quién
     acaba de contestar. */
  useEffect(() => {
    if (!isMobile) return;
    setMostrar(chipWa === 'resueltas' ? 'resueltas' : chipWa === 'abiertas' || chipWa === 'mias' ? 'abiertas' : 'conversaciones');
    const filtro = chipWa === 'mias' ? 'mias' : chipWa === 'nocontestadas' ? 'no_leidas' : chipWa === 'sinrespuesta' ? 'sin_respuesta' : 'todas';
    setFiltros(f => ({ ...f, filtro }));
  }, [isMobile, chipWa]);
  const [lista, setLista] = useState<any[] | null>(null);
  const [counts, setCounts] = useState<any>({});
  const [activa, setActiva] = useState<{ id: string; wa: string | null; email: string | null } | null>(null);
  const [hilo, setHilo] = useState<any>(null);
  const [detalleMobile, setDetalleMobile] = useState(false);
  // `true` abre el buscador de contactos; un string abre directo el arranque
  // con plantilla para ESE teléfono. Es lo que hace que el botón de WhatsApp de
  // una ficha caiga aquí y no en wa.me: si el contacto nunca ha escrito no hay
  // conversación que abrir, y quedarse en una búsqueda vacía se lee como que el
  // contacto "no está".
  const [nuevoChat, setNuevoChat] = useState<boolean | string>(false);
  /* Plegado del panel derecho: se recuerda entre sesiones porque quien trabaja
     leyendo hilos largos lo quiere cerrado siempre, no una vez. */
  const [detallePlegado, setDetallePlegado] = useState<boolean>(() => {
    try { return localStorage.getItem('wa_detalle_plegado') === '1'; } catch { return false; }
  });
  useEffect(() => { try { localStorage.setItem('wa_detalle_plegado', detallePlegado ? '1' : '0'); } catch { /* privado */ } }, [detallePlegado]);
  /* El riel de la ficha pide plegar con el segundo clic en la pestaña activa:
     el ancho lo manda esta pantalla, no el panel. */
  useEffect(() => {
    const h = () => setDetallePlegado(true);
    document.addEventListener('wa-plegar-ficha', h);
    return () => document.removeEventListener('wa-plegar-ficha', h);
  }, []);
  const [error, setError] = useState('');
  const campos = useCamposFiltro(equipo);

  useDrawerHistory(isMobile && !!activa, () => setActiva(null));
  // REGLA DE VELOCIDAD: la bandeja pinta el snapshot de la sesión al instante;
  // el polling de siempre trae lo fresco enseguida.
  useEffect(() => {
    const j: any = leerSnap('inbox-lista');
    if (j && Array.isArray(j.conversaciones)) {
      setLista(l => l === null ? j.conversaciones : l);
      setCounts((c: any) => Object.keys(c || {}).length ? c : (j.counts || {}));
    }
  }, []);

  // ── Query de la lista: bandeja + mostrar + vista custom / filtros ad-hoc ──
  const armarQS = useCallback((f: Filtros) => {
    const p = new URLSearchParams();
    p.set('filtro', mostrar === 'pospuestas' ? 'pospuestas' : f.filtro);
    // La vista «Descalificados» ES un filtro de ciclo: manda sobre el que
    // hubiera puesto el menú, porque se entró a propósito a verlos.
    if (mostrar === 'descalificados') p.set('etapa', 'descalificado');
    else if (f.etapa) p.set('etapa', f.etapa);
    if (f.search) p.set('search', f.search);
    if (mostrar === 'abiertas') p.set('estado', 'abierta');
    if (mostrar === 'resueltas') p.set('estado', 'resuelta');
    const vista = vistaActiva?.config
      || (filtrosAdHoc ? { modo: mostrar === 'todas' ? 'todas' : mostrar === 'solo_contactos' ? 'solo_contactos' : 'con_conversacion', ...filtrosAdHoc } : null)
      || (mostrar === 'todas' ? { modo: 'todas' } : mostrar === 'solo_contactos' ? { modo: 'solo_contactos' } : null);
    if (vista) p.set('vista', JSON.stringify(vista));
    p.set('orden', orden);
    return p.toString();
  }, [mostrar, vistaActiva, filtrosAdHoc, orden]);

  const [totalLista, setTotalLista] = useState(0);
  /* La búsqueda que describe la lista que se VE. Mientras no coincide con la
     que se pidió, la pantalla dice «Buscando…»: la respuesta tarda 1-2 s y,
     sin nada que lo dijera, escribir y ver la misma lista se leía como que el
     buscador no hacía nada (reporte del dueño, 30-nov-2026). */
  const [busquedaLista, setBusquedaLista] = useState('');
  const [hayMasLista, setHayMasLista] = useState(false);
  const paginasRef = useRef(1);   // cuántas páginas de 50 hay cargadas (el polling las conserva)
  const filtroCambio = useRef(false);   // el ÚLTIMO cambio vino de un filtro/vista (no del polling)
  /* ══ EL ORDEN SE FIJA MIENTRAS TRABAJAS ═══════════════════════════════════
     Pedido del dueño (14-sep-2026): «al enviar un mensaje normal o de una
     plantilla, que la lista me mantenga ahí donde estoy para ir con el
     siguiente contacto; ahorita me sube hasta arriba y pierdo el hilo de a
     quién contactar».

     La lista va por «más reciente primero», así que en cuanto le contestas a
     alguien esa fila se va al primer lugar y todo lo de abajo recorre un
     renglón. Trabajando una bandeja de 130 hacia abajo, eso es perder el sitio
     en cada envío — y volver a buscar por dónde ibas.

     La regla: al primer envío, el orden de ESA lista se congela. Las filas se
     quedan donde están aunque cambie su hora. Se suelta solo al cambiar de
     bandeja, de vista, de filtro o de búsqueda —ahí la lista es otra— o
     cuando tú lo pides. Lo que entre nuevo mientras tanto se va al final y se
     dice cuántas son: moverlas arriba sería empujar otra vez lo que estás
     leyendo. */
  const ordenFijo = useRef<{ clave: string; pos: Map<string, number> } | null>(null);
  const [ordenFijoN, setOrdenFijoN] = useState(0);        // nuevas que esperan abajo (y bandera de que está fijo)
  const claveOrden = (f: Filtros) => armarQS(f);
  const fijarOrden = () => {
    const clave = claveOrden(filtrosRef.current);
    if (ordenFijo.current?.clave === clave) return;
    const pos = new Map<string, number>();
    (listaRef.current || []).forEach((c: any, i: number) => pos.set(c.id, i));
    if (!pos.size) return;
    ordenFijo.current = { clave, pos };
    setOrdenFijoN(0);
  };
  const soltarOrden = () => { ordenFijo.current = null; setOrdenFijoN(0); cargarLista(filtrosRef.current); };

  /* ══ SE SUELTA SOLO ═══════════════════════════════════════════════════════
     Reporte del dueño (16-sep-2026): «deja de ser dinámico y estar apretando un
     botón es muy incómodo». Tenía razón, y el problema no era congelar: era que
     una vez congelado se quedaba así hasta que alguien apretara «Reordenar».
     Si contestas veinte conversaciones seguidas en la misma bandeja, la lista
     envejece toda la sesión.

     La regla nueva: el orden se congela al contestar —que es cuando estorba que
     se mueva— y se suelta SOLO en cuanto dejas de trabajar la lista unos
     segundos. Mientras tecleas, envías o navegas, no se mueve nada; en la
     primera pausa se pone al día sin que toques un botón.

     22 s: menos se sentía un parpadeo entre mensajes; más y vuelve a envejecer. */
  const ultimaActividad = useRef<number>(Date.now());
  const marcarActividad = () => { ultimaActividad.current = Date.now(); };
  /* El reloj se monta UNA vez (deps vacías) y por eso no puede llamar a
     `soltarOrden` directo: capturaría la versión del primer render, con el
     `cargarLista` de entonces —que depende de `isMobile`—. Al girar el teléfono,
     el auto-soltado recargaría la lista con el tamaño de página equivocado.
     Con el ref siempre llama a la versión de hoy. */
  const soltarRef = useRef(soltarOrden);
  soltarRef.current = soltarOrden;
  useEffect(() => {
    const t = setInterval(() => {
      if (!ordenFijo.current) return;
      if (Date.now() - ultimaActividad.current < 22000) return;
      soltarRef.current();
    }, 4000);
    return () => clearInterval(t);
  }, []);

  /* ══ EN EL TELÉFONO, LA MISMA ANCLA ═══════════════════════════════════════
     Aquí no hay carril con scroll propio: la lista es la página. Se guarda cuál
     es la primera fila que se ve y a qué altura, y después de cada refresco se
     devuelve la página a donde esa misma fila vuelve a quedar. Chrome trae algo
     parecido de fábrica (`overflow-anchor`); Safari en iPhone no, que es
     justo donde se trabaja la bandeja con el pulgar. */
  const anclaMovil = useRef<{ ids: string[]; top: number } | null>(null);
  useEffect(() => {
    if (!isMobile) return;
    const recordar = () => {
      const y = window.scrollY || 0;
      if (y < 8) { anclaMovil.current = null; return; }
      const filas = [...document.querySelectorAll<HTMLElement>('[data-conv]')];
      const visibles = filas.filter(f => f.getBoundingClientRect().bottom > 0).slice(0, 4);
      if (!visibles.length) { anclaMovil.current = null; return; }
      anclaMovil.current = { ids: visibles.map(f => f.dataset.conv!).filter(Boolean), top: visibles[0].getBoundingClientRect().top };
    };
    window.addEventListener('scroll', recordar, { passive: true });
    return () => window.removeEventListener('scroll', recordar);
  }, [isMobile]);
  useLayoutEffect(() => {
    if (!isMobile) return;
    const a = anclaMovil.current; if (!a) return;
    for (const id of a.ids) {
      const f = document.querySelector<HTMLElement>(`[data-conv="${CSS.escape(id)}"]`);
      if (!f) continue;
      const delta = f.getBoundingClientRect().top - a.top;
      if (Math.abs(delta) > 2) window.scrollBy(0, delta);
      return;
    }
  }, [lista, isMobile]);

  const seqLista = useRef(0);
  const aplicadaLista = useRef(0);
  // Qué consulta describe la lista que se VE (ver «UN FILTRO QUE FALLÓ…»).
  const [qsAplicada, setQsAplicada] = useState<string | null>(null);
  const qsAplicadaRef = useRef<string | null>(null);
  const reintentosLista = useRef(0);
  const timerReintento = useRef<any>(null);
  const cargarListaRef = useRef<((f: Filtros) => Promise<void>) | null>(null);
  const cargarLista = useCallback(async (f: Filtros, paginas = paginasRef.current) => {
    /* ══ 🔴 LA LISTA QUE NO CUADRABA CON EL FILTRO (20-sep-2026) ════════════
       Reporte del dueño, con la captura: «Nuevo lead 68» en el menú y «No hay
       conversaciones» en la lista, y sólo se arreglaba dándole a refrescar.

       Es una carrera, y por eso era intermitente. Aquí conviven tres cosas que
       piden la lista: el cambio de filtro, el refresco automático cada 6 s y el
       que dispara volver a la pestaña. Ninguna miraba si su respuesta seguía
       siendo la buena, así que bastaba con que la petición VIEJA —la del filtro
       anterior— llegara después de la nueva para pintar encima sus resultados.
       Con el servidor respondiendo en 370 ms casi siempre y en 8 s de vez en
       cuando (ya medido), ese adelantamiento pasa seguido.

       El mismo candado que la cabina: cada petición toma un número, y la que
       vuelve con un número más viejo que el ya aplicado se tira. Refrescar
       «arreglaba» el síntoma porque dejaba una sola petición en el aire.

       La QS entera es la identidad: si cambió el filtro, la vista o el orden,
       lo que vuelve de la anterior ya no describe esta pantalla. */
    const base = armarQS(f);
    const qs = `${base}&limit=${50 * paginas}`;
    const n = ++seqLista.current;
    const j = await fetch(`/api/crm/whatsapp/inbox?${qs}`, { cache: 'no-store' }).then(r => r.json()).catch(() => null);
    if (n < aplicadaLista.current) return;          // llegó tarde: ya hay una respuesta más nueva
    /* ══ UN FILTRO QUE FALLÓ NO SE QUEDA CALLADO (30-nov-2026) ══════════════
       Reporte del dueño: «intento hacer cualquier filtro y tampoco funciona»
       — eligió «Calificado» (6) y la lista siguió con clientes y leads.
       El API aplica bien todos los filtros (medido uno por uno). Lo que pasa
       es que el servidor tiene ratos de 10 a 45 s (medido en producción el
       mismo día: 504 a los 27 y 47 s, y después 1.6 s), y cuando la petición
       del filtro volvía con 504 se conservaba la lista ANTERIOR sin decir
       nada: el error solo se pintaba con la lista vacía. Con lista en
       pantalla, nunca. Se veía exactamente como un filtro que no hace nada.
       Ahora: (1) la lista sabe si describe el filtro elegido (`qsAplicada`)
       y, si no, lo dice y se atenúa; (2) un fallo con la lista vieja se
       reintenta a los 2 s en vez de esperar al refresco de 6 s —la respuesta
       que tardó suele quedar en la micro-caché del servidor y el reintento
       la recoge—; (3) un error ya no «gasta» el turno: si una respuesta
       buena más vieja llega después, se puede aplicar. */
    if (!j || j.error || !Array.isArray(j.conversaciones)) {
      if (base !== qsAplicadaRef.current && reintentosLista.current < 5) {
        reintentosLista.current++;
        clearTimeout(timerReintento.current);
        timerReintento.current = setTimeout(() => { cargarListaRef.current?.(filtrosRef.current); }, 2000);
      }
    }
    if (!j) { setError('Sin conexión — revisa tu internet'); return; }
    // ⚠️ UN ERROR NO ES UNA LISTA VACÍA.
    // El servidor se cuelga de forma intermitente (medido en producción: /inbox
    // responde en ~370 ms casi siempre, pero cada tantas peticiones se va a 8 y
    // hasta 30 s). Cuando pasa, el candado de 9 s de conMicroCache devuelve un
    // 504 con JSON VÁLIDO: {error:'El servidor tardó demasiado'}. Eso pasaba de
    // largo el `if (!j)` de arriba y caía en `setLista(j.conversaciones || [])`
    // → la lista se ponía en CERO delante del usuario. Y peor: dos líneas más
    // abajo ese vacío se guardaba en el snapshot, así que la siguiente visita
    // también arrancaba vacía. Un cuelgue de infra dejaba el inbox en blanco de
    // forma pegajosa.
    // Ahora: si la respuesta no trae un arreglo de conversaciones, NO se toca ni
    // lo que se ve ni el snapshot. Se conserva lo último bueno y se avisa bajito.
    if (j.error || !Array.isArray(j.conversaciones)) {
      setError(typeof j.error === 'string' && j.error ? j.error : 'No se pudo actualizar — se muestra lo último cargado');
      return;
    }
    aplicadaLista.current = n;
    reintentosLista.current = 0; clearTimeout(timerReintento.current);
    qsAplicadaRef.current = base; setQsAplicada(base);
    // REGLA DE VELOCIDAD: snapshot para la primera pintura de la próxima visita
    guardarSnap('inbox-lista', { conversaciones: j.conversaciones, counts: j.counts || {} });
    // ── E2.2 · ¿entró algo mientras trabajaba? ──────────────────────────
    // Se compara contra lo que ya teníamos: una conversación con mensaje
    // entrante más nuevo (o que aparece de golpe) es un lead escribiendo.
    // La conversación ABIERTA no avisa: ahí el mensaje simplemente se pinta
    // (E2.4).
    const antes = ultimoAtRef.current;
    const nuevas: any[] = [];
    (j.conversaciones || []).forEach((c: any) => {
      const at = String(c.ultimo_mensaje_at || '');
      const prev = antes.get(c.id);
      if (prev != null && at > prev && c.ultima_direccion === 'entrante' && c.id !== activaRef.current?.id) nuevas.push(c);
      if (at) antes.set(c.id, at);
    });
    if (nuevas.length) setAviso({ conv: nuevas[0], mas: nuevas.length - 1 });

    /* El orden fijo se aplica AQUÍ, no en la pantalla: así lo respetan por
       igual el escritorio, el teléfono y el refresco automático de 6 s. */
    let filas = j.conversaciones as any[];
    const fijo = ordenFijo.current;
    if (fijo && fijo.clave === claveOrden(f)) {
      const conocidas = filas.filter(c => fijo.pos.has(c.id)).sort((a, b) => fijo.pos.get(a.id)! - fijo.pos.get(b.id)!);
      const nuevas = filas.filter(c => !fijo.pos.has(c.id));
      filas = [...conocidas, ...nuevas];
      setOrdenFijoN(nuevas.length);
    } else if (fijo) {
      // Cambió la bandeja, la vista o la búsqueda: es otra lista, y se suelta.
      ordenFijo.current = null; setOrdenFijoN(0);
    }
    setError(''); setLista(filas); setCounts(j.counts || {});
    setTotalLista(j.total_filtrado || 0); setHayMasLista(!!j.hay_mas); setBusquedaLista(f.search || '');
    /* Cambió la vista/filtro y el chat abierto ya no pertenece a la lista →
       se cierra el hilo. Sin esto quedaba un spinner eterno (peor con filas
       virtuales, que no tienen hilo que cargar).

       DOS CANDADOS, porque este guardia cerraba hilos que sí pertenecían:

       1. La lista viene PAGINADA (50 por página). Que una conversación no esté
          en la página no prueba que el filtro la excluya — solo que está más
          abajo. Si la página vino llena, no hay prueba de nada y no se cierra.
       2. La que se abrió por liga (una notificación, un push) se respeta la
          primera vez. Al entrar, `armarQS` cambia solo —la bandeja por omisión
          se aplica después de montar— y este guardia corría contra una lista
          que todavía no era la definitiva: el hilo abría y se cerraba UN
          SEGUNDO después. Medido así: HH........ */
    if (filtroCambio.current) {
      filtroCambio.current = false;
      const act = activaRef.current;
      const paginaLlena = (j.conversaciones || []).length >= 50;
      if (porLink.current) porLink.current = false;
      else if (act && !paginaLlena && !(j.conversaciones || []).some((c: any) => c.id === act.id)) {
        /* La conversación abierta no está en la vista que acaban de elegir.
           Antes se dejaba el panel EN BLANCO: dabas clic en una vista y la
           pantalla se vaciaba, como si no hubiera cargado nada. Ahora se abre
           la primera de la vista, que es lo que uno espera al elegirla.

           En el teléfono NO: ahí la lista ES la pantalla, y abrir sola una
           conversación te mete a un chat que no pediste. */
        const primera: any = (j.conversaciones || [])[0];
        if (primera && !isMobile) setActiva({ id: primera.id, wa: primera.wa_id ?? null, email: primera.email_id ?? null });
        else setActiva(null);
      }
    }
    /* `isMobile` entra en las dependencias: sin él, el callback se quedaría con
       el valor del primer render y en un cambio de tamaño decidiría con el
       dato viejo. */
  }, [armarQS, isMobile]);
  cargarListaRef.current = cargarLista;
  useEffect(() => () => clearTimeout(timerReintento.current), []);
  const cargarMasLista = async () => { paginasRef.current += 1; await cargarLista(filtrosRef.current, paginasRef.current); };
  useEffect(() => { paginasRef.current = 1; filtroCambio.current = true; reintentosLista.current = 0; }, [armarQS, filtros.filtro, filtros.etapa, filtros.search]);

  /* Elegir una bandeja o una vista es decir «enséñame esto». Los filtros
     sueltos del panel se quedaban puestos por encima y la lista seguía
     mostrando una conversación mientras el menú decía 278: se leía como que la
     pantalla se trabó. La búsqueda NO se toca aquí — esa sí se ve en su barra
     y a veces se busca dentro de una bandeja a propósito. */
  const primerRender = useRef(true);
  useEffect(() => {
    if (primerRender.current) { primerRender.current = false; return; }
    setFiltrosAdHoc(null);
  }, [filtros.filtro, filtros.etapa, vistaActiva?.id]);

  const activaRef = useRef(activa); activaRef.current = activa;

  /* Al abrir un hilo, se apaga su aviso del teléfono. El push se queda en la
     pantalla de bloqueo hasta que alguien lo toca; si ya entraste y leíste, ese
     aviso dejó de ser aviso —es basura que te hace revisar dos veces lo mismo—.
     El tag es el mismo que puso quien mandó el push (push-reglas → tagDe). */
  useEffect(() => { if (activa?.id) cerrarAviso(tagAviso.conversacion(activa.id)); }, [activa?.id]);
  // Última marca de tiempo conocida por conversación (E2.2). Empieza vacío a
  // propósito: en la primera carga no se avisa de nada, solo se toma la foto.
  const ultimoAtRef = useRef<Map<string, string>>(new Map());
  const [aviso, setAviso] = useState<{ conv: any; mas: number } | null>(null);
  const [nuevosAlAbrir, setNuevosAlAbrir] = useState(0);
  // Con una conversación abierta en el teléfono, la barra de pestañas se va:
  // la CSS del CRM la esconde con este atributo y pone su alto reservado en 0.
  useEffect(() => {
    if (!isMobile) return;
    const raiz = document.documentElement;
    // La altura reservada la escribe BottomNav como estilo EN LÍNEA sobre
    // <html>, así que una regla CSS no la gana: se pone a 0 aquí y se repone
    // al salir del hilo.
    // 56 px + safe-area es lo que escribe BottomNav; se repone tal cual al
    // salir del hilo (quitar la variable dejaría el respaldo de 64 y sobraría
    // una franja).
    const alturaNav = 'calc(56px + env(safe-area-inset-bottom))';
    const reponer = () => { delete raiz.dataset.crmHilo; raiz.style.setProperty('--crm-bottomnav-h', alturaNav); };
    if (activa) { raiz.dataset.crmHilo = '1'; raiz.style.setProperty('--crm-bottomnav-h', '0px'); }
    else reponer();
    return reponer;
  }, [isMobile, !!activa]);
  const hiloRef = useRef<any>(null);
  // E1.1 · Hilos ya cargados. Se guardan los últimos 30 (una jornada completa
  // de inbox cabe de sobra) para que volver a cualquiera sea instantáneo.
  const cacheHilos = useRef<Map<string, any>>(new Map());
  const guardarEnCache = (id: string, j: any) => {
    cacheHilos.current.delete(id);
    cacheHilos.current.set(id, j);
    while (cacheHilos.current.size > 30) cacheHilos.current.delete(cacheHilos.current.keys().next().value as string);
  };
  const cargarHilo = useCallback(async (a: { wa: string | null; email: string | null }) => {
    if (!a.wa && !a.email) return;   // fila virtual: no hay hilo que cargar
    const qs = a.wa ? `id=${a.wa}` : `email_id=${a.email}`;
    // marcar=1: esta es la apertura DE VERDAD (el usuario entró al chat). La
    // precarga usa la misma ruta sin el parámetro justamente para no marcar
    // como leído —ni mandarle palomitas azules al cliente— algo que nadie vio.
    const j = await fetch(`/api/crm/whatsapp/hilo?${qs}&marcar=1`, { cache: 'no-store' }).then(r => r.json()).catch(() => null);
    // Respuesta tardía de OTRA conversación (el usuario ya cambió de chat):
    // se descarta, si no pisa el hilo nuevo y el composer manda al chat equivocado.
    const act = activaRef.current;
    if (!act || (a.wa && act.wa !== a.wa) || (!a.wa && a.email && act.email !== a.email)) return;
    if (j && !j.error) {
      hiloRef.current = j;
      // E1.1: se guarda para que volver a esta conversación sea instantáneo.
      const id = a.wa || a.email;
      if (id) guardarEnCache(id, j);
    } 
    if (j && !j.error) setHilo((prev: any) => {
      // Conserva los ecos optimistas que el servidor todavía no refleja (evita
      // que tu mensaje "parpadee" si el poll llega antes que el espejo).
      const ecos = (prev?.mensajes || []).filter((m: any) => m._eco && !(j.mensajes || []).some((s: any) => s.cuerpo === m.cuerpo && s.direccion === 'saliente' && Math.abs(new Date(s.created_at).getTime() - new Date(m.created_at).getTime()) < 60e3));
      return ecos.length ? { ...j, mensajes: [...j.mensajes, ...ecos] } : j;
    });
  }, []);

  useEffect(() => {
    const h = () => { if (activaRef.current) cargarHilo(activaRef.current); };
    document.addEventListener('wa-refrescar-hilo', h);
    return () => document.removeEventListener('wa-refrescar-hilo', h);
  }, [cargarHilo]);

  useEffect(() => {
    fetch('/api/auth/yo').then(r => r.json()).then(setYo).catch(() => {});
    fetch('/api/crm/whatsapp/equipo').then(r => r.json()).then(j => setEquipo(j.equipo || [])).catch(() => {});
  }, []);

  const filtrosRef = useRef(filtros); filtrosRef.current = filtros;
  useEffect(() => { cargarLista(filtros); }, [filtros, cargarLista]);
  const [tick, setTick] = useState(0);
  const guardarVistaRef = useRef<((cfg: any) => void) | null>(null);
  // E2.1 · El poll se adapta: 6 s con la pestaña a la vista —para enterarse
  // de un lead casi al instante— y 30 s en segundo plano, que es solo para
  // que el contador esté al día cuando vuelvas.
  useEffect(() => {
    let t: any;
    const armar = () => {
      clearInterval(t);
      t = setInterval(() => { cargarLista(filtrosRef.current); setTick(x => x + 1); }, document.hidden ? 30000 : 6000);
    };
    armar();
    const onFocus = () => { armar(); cargarLista(filtrosRef.current); if (activaRef.current) cargarHilo(activaRef.current); };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => { clearInterval(t); window.removeEventListener('focus', onFocus); document.removeEventListener('visibilitychange', onFocus); };
  }, [cargarLista]);

  useEffect(() => {
    if (!activa) { setHilo(null); return; }
    // E1.1 · Si el hilo ya está en memoria NO se borra la pantalla: se deja lo
    // que `abrir` ya pintó y el fetch de abajo solo lo refresca. Borrarlo aquí
    // era lo que hacía parpadear en blanco cada conversación ya visitada.
    const enMemoria = cacheHilos.current.get((activa.wa || activa.email) as string);
    if (enMemoria) { hiloRef.current = enMemoria; setHilo(enMemoria); } else setHilo(null);
    if (activa.wa || activa.email) cargarHilo(activa);
    const t = setInterval(() => {
      if (!document.hidden && activaRef.current) {
        cargarHilo(activaRef.current);
        if (activaRef.current.wa) fetch('/api/crm/whatsapp/presencia', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ conversation_id: activaRef.current.wa }) }).catch(() => {});
      }
    }, 3000);
    return () => clearInterval(t);
  }, [activa?.id, cargarHilo]);

  // ── Tiempo real percibido: beep + título + Notification ──
  const prevNoLeidas = useRef<number | null>(null);
  useEffect(() => {
    const n = counts?.no_leidas ?? null;
    if (n == null) return;
    if (prevNoLeidas.current != null && n > prevNoLeidas.current) {
      try {
        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const o = ctx.createOscillator(); const g = ctx.createGain();
        o.frequency.value = 880; g.gain.value = 0.04;
        o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.12);
      } catch { /* sin audio */ }
      // E7.3 · Vibración corta con la app abierta. Es lo que hace que te
      // enteres con el teléfono en la mano y en silencio. Va por el vocabulario
      // común (lib/ui/tacto) y no suelto: así respeta «menos movimiento» y
      // suena igual que el resto de confirmaciones del CRM.
      ticListo();
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted' && document.hidden) {
        try { new Notification('WhatsApp · CRM SACS', { body: 'Tienes mensajes nuevos en el inbox' }); } catch { /* nada */ }
      }
    }
    prevNoLeidas.current = n;
    document.title = n > 0 ? `(${n}) Inbox — Amby CRM` : 'Amby CRM';
    // E7.2 · El número en el ícono de la PWA: se ve sin abrir la app.
    try {
      const nav: any = navigator;
      if (n > 0) nav.setAppBadge?.(n); else nav.clearAppBadge?.();
    } catch { /* navegador sin badge */ }
  }, [counts?.no_leidas]);

  // Permiso de notificaciones: se pide en el primer gesto del usuario (el
  // navegador lo exige); sin esto la rama de Notification era código muerto.
  useEffect(() => {
    if (typeof Notification === 'undefined' || Notification.permission !== 'default') return;
    const pedir = () => { Notification.requestPermission().catch(() => {}); window.removeEventListener('pointerdown', pedir); };
    window.addEventListener('pointerdown', pedir, { once: true });
    return () => window.removeEventListener('pointerdown', pedir);
  }, []);

  // Atajos globales — SIEMPRE con ⌘ (Ctrl en Windows), decisión del dueño 2-sep:
  // una letra suelta se disparaba con el foco en un botón y cambiaba de chat
  // mientras la gente escribía. ⌘J = siguiente sin responder · ⌘↓ / ⌘↑ =
  // bajar / subir en la lista · Escape cierra el hilo (en móvil, vuelve).
  // No se usan ⌘N ni ⌘K: ⌘N lo reserva el navegador (ventana nueva) y ⌘K ya
  // es el buscador del CRM.
  const listaRef = useRef<any[] | null>(null); listaRef.current = lista;
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === 'Escape') {
        if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
        if (activaRef.current && !document.querySelector('[role="dialog"]')) setActiva(null);
        return;
      }
      const cmd = e.metaKey || e.ctrlKey;
      if (!cmd || e.altKey || e.shiftKey) return;
      const l = listaRef.current || [];
      if (e.key === 'j' || e.key === 'J') {
        if (!activaRef.current) return;
        e.preventDefault();
        const sig = l.filter((c: any) => c.ultima_direccion === 'entrante' && c.estado_crm !== 'resuelta' && c.id !== activaRef.current?.id)[0];
        if (sig) abrir(sig);
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const i = l.findIndex((c: any) => c.id === activaRef.current?.id);
        const n = e.key === 'ArrowDown' ? Math.min(l.length - 1, i + 1) : Math.max(0, i - 1);
        if (l[n]) abrir(l[n]);
      }
    };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, []);

  /* En un EFECTO, no dentro del render: contar es mirar la lista, pero
     encender el punto es cambiar estado, y hacerlo mientras React pinta es
     justo lo que rompe el render. */
  useEffect(() => {
    if (!isMobile || !lista) return;
    // Del servidor, igual que el número de la pestaña: contando la página
    // cargada, el punto se encendía o no según lo que cupiera en 50 filas.
    const vivas = lista.filter((c: any) => !c.virtual && c.estado_crm !== 'resuelta');
    const vals: Record<string, number> = {
      nocontestadas: typeof counts?.no_leidas === 'number' ? counts.no_leidas : vivas.filter((c: any) => c.ultima_direccion === 'entrante').length,
      sinrespuesta: typeof counts?.sin_respuesta === 'number' ? counts.sin_respuesta : vivas.filter(sinRespuestaDeEllos).length,
    };
    const sig: Record<string, boolean> = {};
    for (const k of Object.keys(vals)) {
      const antes = previosM.current[k];
      if (antes != null && vals[k] > antes) sig[k] = true;
      previosM.current[k] = vals[k];
    }
    if (!Object.keys(sig).length) return;
    setNuevosM(v => ({ ...v, ...sig }));
    const t = setTimeout(() => setNuevosM(v => {
      const q = { ...v }; for (const k of Object.keys(sig)) delete q[k]; return q;
    }), 12000);
    return () => clearTimeout(t);
  }, [lista, isMobile]);

  // Deep-links: ?wa_conv=<id> | ?wa_search=<tel> (una sola vez).
  const deepLink = useRef(false);
  /* La liga compartida puede venir anclada a un mensaje (`?wa_msg=`): el hilo
     abre ahí y lo resalta. Se guarda en estado porque el parámetro se consume
     y se va de la URL en cuanto se lee. */
  const [ancla, setAncla] = useState<string | null>(null);
  /* Se abrió por liga: el guardia de «ya no pertenece a la lista» tiene que
     dejarla en paz la primera vez (ver cargarLista). */
  const porLink = useRef(false);
  useEffect(() => {
    if (deepLink.current || lista === null) return;
    deepLink.current = true;
    try {
      const p = new URLSearchParams(window.location.search);
      const conv = p.get('wa_conv');
      const tel = p.get('wa_search');
      const msg = p.get('wa_msg');
      if (conv && msg) setAncla(msg);
      if (conv) {
        // Llegar por link (la campana, un push) también tiene que enseñar
        // dónde empieza lo no leído: sin esto la marca solo salía al abrir
        // desde la lista.
        const fila = (lista || []).find((c: any) => c.wa_id === conv || c.id === conv);
        setNuevosAlAbrir(Number(fila?.no_leidos || 0));
        porLink.current = true;
        /* Una fila que vive SOLO en el correo no tiene id de WhatsApp: abrirla
           como si lo tuviera dejaba el hilo cargando para siempre y sin ninguno
           de sus controles. Se abre por el canal que de verdad tiene. */
        setActiva(fila && !fila.wa_id && fila.email_id
          ? { id: fila.id, wa: null, email: fila.email_id }
          : { id: fila?.id || conv, wa: conv, email: null });
      }
      else if (tel) {
        const limpio = tel.replace(/\D/g, '');
        // Con menos de 10 dígitos NO se busca por teléfono. `endsWith('')` es
        // cierto para todos: un `wa_search=Amado` hacía "match" con la primera
        // conversación de la lista y abría el chat de otra persona.
        const hit = limpio.length >= 10
          ? lista.find((c: any) => String(c.telefono || '').replace(/\D/g, '').endsWith(limpio.slice(-10)))
          : null;
        if (hit) { porLink.current = true; setNuevosAlAbrir(Number(hit.no_leidos || 0)); setActiva({ id: hit.id, wa: hit.wa_id, email: hit.email_id }); }
        // Sin conversación previa no hay nada que buscar: se arranca. Un
        // contacto recién agregado NUNCA tiene conversación, y dejar la
        // búsqueda vacía hacía parecer que el contacto no existía.
        else if (p.get('wa_nuevo') === '1') setNuevoChat(tel);
        else setFiltros(f => ({ ...f, search: tel }));
      }

      /* ⚠️ EL PARÁMETRO SE CONSUME Y SE VA DE LA URL.
         Una liga profunda es una instrucción para LLEGAR, no un estado
         permanente. `?wa_search=524871106958` se quedaba pegado en la barra
         del navegador para siempre: la lista mostraba una conversación, el
         menú decía «Todas 278», y quitar la búsqueda desde la pantalla no
         servía de nada porque al refrescar la URL la volvía a aplicar. Se
         sentía como que el filtro no se podía quitar — y no se podía.

         `replaceState` en vez de `pushState`: no es un paso del historial,
         así que el botón Atrás no debe devolverte a la búsqueda. */
      if (conv || tel || p.get('wa_nuevo')) {
        p.delete('wa_conv'); p.delete('wa_search'); p.delete('wa_nuevo'); p.delete('wa_msg');
        const q = p.toString();
        window.history.replaceState({}, '', `${window.location.pathname}${q ? `?${q}` : ''}`);
      }
    } catch { /* SSR o URL rara */ }
  }, [lista]);

  // ══ Abrir rápido ══════════════════════════════════════════════════════
  // Abrir una conversación costaba ~3.6 s porque hasta ese momento se
  // descargaban los chunks del hilo y del composer (137 KB) Y se pedía el
  // hilo al servidor. Ahora las dos cosas pasan ANTES: el código se precarga
  // en cuanto hay lista, y el hilo de la conversación se trae al primer
  // contacto del dedo (pointerdown) o al asomarse la fila.
  // Catálogo de etapas del ciclo de vida, para pintar la pastilla de cada fila.
  // Se pide UNA vez: son ~10 filas que casi no cambian, y sin ellas la lista no
  // puede decir en qué punto va cada prospecto sin abrirlo.
  const [etapasCiclo, setEtapasCiclo] = useState<Record<string, { nombre: string; emoji?: string; color?: string }>>({});
  // El menú de todas las vistas (las 3 rayas y el «Más» de las pestañas abren
  // el mismo). Se carga SOLO al abrirlo: la mayoría de las veces el usuario
  // trabaja con las tres pestañas y nunca lo necesita, así que pagarlo al
  // entrar sería gastar dos peticiones por nada.
  // ?bandeja=... — de dónde llega quien tocó un aviso de Inicio. Se lee UNA vez
  // al montar: después manda lo que el usuario elija con los chips.
  useEffect(() => {
    const b = new URLSearchParams(window.location.search).get('bandeja');
    if (b && ['todas', 'nocontestadas', 'sinrespuesta', 'abiertas', 'mias', 'resueltas'].includes(b)) setChipWa(b as any);
  }, []);

  const [menuVistas, setMenuVistas] = useState(false);
  /* ── ETIQUETAR LO QUE SE RESOLVIÓ DESLIZANDO ──────────────────────────────
     El gesto resuelve rápido y con «Deshacer», y eso está bien. Lo que faltaba
     es lo que pasa DESPUÉS: se cerraban conversaciones sin decir por qué —220
     de 220 sin motivo— así que el catálogo de cierre existía y nadie lo
     alimentaba, y de paso nadie se enteraba de que había resuelto algo si el
     dedo se le fue al deslizar.
     Esta hoja abre cuando la acción YA se mandó (pasada la ventana de
     deshacer): dice qué se cerró, deja ponerle motivo de un toque, y ofrece
     reabrirla si fue sin querer. Elegir motivo es opcional: cerrarla la deja
     como antes, sin fricción añadida al gesto. */
  const [cerrada, setCerrada] = useState<{ waId: string; nombre: string } | null>(null);
  const [motivos, setMotivos] = useState<{ id: number; nombre: string }[]>([]);
  useEffect(() => {
    if (!cerrada || motivos.length) return;
    fetch('/api/crm/whatsapp/cierre-categorias').then(r => r.json())
      .then(j => setMotivos((j.categorias || j || []).filter((c: any) => c.activo !== false))).catch(() => {});
  }, [cerrada]); // eslint-disable-line react-hooks/exhaustive-deps
  const marcarCierre = async (waId: string, cambios: any) => {
    await fetch('/api/crm/whatsapp/hilo', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: waId, ...cambios }) }).catch(() => {});
    setCerrada(null); cargarLista(filtrosRef.current);
  };
  const [vistasGuardadas, setVistasGuardadas] = useState<any[] | null>(null);
  const [contVistas, setContVistas] = useState<Record<string, number>>({});
  useEffect(() => {
    if (!menuVistas || vistasGuardadas !== null) return;
    fetch('/api/crm/vistas').then(r => r.json()).then((j: any) => {
      const vs = Array.isArray(j?.vistas) ? j.vistas : Array.isArray(j) ? j : [];
      setVistasGuardadas(vs);
      if (!vs.length) return;
      // Los contadores de TODAS las vistas en UN viaje (el modo ?vistas= del
      // endpoint). Pedirlos de a uno era lo que hacía lento el inbox de
      // escritorio: 25 peticiones para leer 25 números.
      const defs = vs.map((x: any) => ({ id: x.id, config: x.config || {} }));
      fetch(`/api/crm/whatsapp/inbox?vistas=${encodeURIComponent(JSON.stringify(defs))}`)
        .then(r => r.json()).then((k: any) => { if (k?.contadores) setContVistas(k.contadores); }).catch(() => {});
    }).catch(() => setVistasGuardadas([]));
  }, [menuVistas, vistasGuardadas]);
  useEffect(() => {
    fetch('/api/crm/lifecycle-etapas').then(r => r.json()).then((j: any) => {
      const m: any = {};
      (j?.etapas || []).forEach((e: any) => { m[e.id] = { nombre: e.nombre, emoji: e.emoji, color: e.color }; });
      setEtapasCiclo(m);
    }).catch(() => {});
  }, []);

  const precargados = useRef<Set<string>>(new Set());
  // Últimos mensajes de las 50 recientes, traídos de un viaje por /precarga.
  // No es el hilo completo (sin notas, eventos ni presencia): es lo que hace
  // falta para que el chat APAREZCA al instante mientras /hilo trae el resto.
  //
  // Se HIDRATA de sessionStorage al montar y se guarda tras cada precarga. Sin
  // esto, salir del inbox y volver tiraba los mensajes y la primera apertura
  // volvía a pagar /hilo completo — que en producción se cuelga de forma
  // intermitente hasta 30 s. Con el snapshot, volver y abrir es instantáneo
  // aunque el servidor esté teniendo un mal momento.
  const mensajesPre = useRef<Map<string, any[]>>((() => {
    // 12 h: pasado ese punto los mensajes viejos ya no ayudan a nadie y solo
    // ocupan cuota. Igual /hilo refresca al abrir.
    const g = leerSnap<Record<string, any[]>>('inbox-mensajes', 12 * 3600e3);
    return new Map<string, any[]>(g ? Object.entries(g) : []);
  })());
  const guardarPre = () => {
    // Solo las 50 más recientes: el snapshot no es un archivo histórico.
    const obj: Record<string, any[]> = {};
    [...mensajesPre.current.entries()].slice(-50).forEach(([k, v]) => { obj[k] = v; });
    guardarSnap('inbox-mensajes', obj);
  };
  const precargarHilo = useCallback((c: any) => {
    const id = c?.wa_id || c?.email_id;
    if (!id || precargados.current.has(id)) return;
    // Si ya vino en la precarga masiva, NO se pide el hilo completo: abrirla ya
    // pinta al instante desde esos mensajes y /hilo llega solo al abrirla de
    // verdad. Sin este corte, abrir una conversación disparaba /hilo por sus
    // cuatro vecinas —medido: una ráfaga de 5 peticiones por cada apertura—
    // trayendo notas, eventos y 150 mensajes de chats que nadie pidió.
    if (c?.wa_id && mensajesPre.current.has(c.wa_id)) return;
    precargados.current.add(id);
    const qs = c.wa_id ? `id=${c.wa_id}` : `email_id=${c.email_id}`;
    fetch(`/api/crm/whatsapp/hilo?${qs}`, { cache: 'no-store' }).then(r => r.json())
      .then(j => { if (j && !j.error) guardarEnCache(id, j); }).catch(() => {});
  }, []);

  const abrir = (c: any) => {
    // Cambiar de conversación tira el ancla de la liga: ese mensaje era de la
    // conversación anterior y perseguirlo aquí no tiene sentido.
    setAncla(null);
    // Si el hilo ya se cargó antes, se pinta AL INSTANTE y el fetch de siempre
    // solo lo refresca detrás. Es lo que hace que moverse entre conversaciones
    // no tenga espera después de la primera.
    const id = c?.wa_id || c?.email_id;
    const listo = id ? cacheHilos.current.get(id) : null;
    const pre = id ? mensajesPre.current.get(id) : null;
    if (listo) { hiloRef.current = listo; setHilo(listo); }
    else if (pre && pre.length) {
      // Provisional: se pintan los mensajes YA y el resto llega con /hilo.
      //
      // La `conversacion` NO puede ir en null: Hilo.tsx lee `conv.telefono` sin
      // encadenamiento opcional y reventaba con «Cannot read properties of null
      // (reading 'telefono')» — lo cazó la verificación en escritorio. Se arma
      // con lo que la LISTA ya tiene en memoria (teléfono, contacto, empresa),
      // que es justo lo que pinta la cabecera.
      //
      // Y va A PROPÓSITO sin `id`: media docena de controles se activan con
      // `conv.id &&` (llamar, ventana de 24 h, asignar). Sin id no se pintan, y
      // así no se enseña un estado inventado durante el segundo que tarda /hilo
      // en traer el de verdad. Aparecen completos cuando llega.
      const prov = {
        conversacion: {
          telefono: c.telefono || null,
          contacts: c.contacto || null,
          companies: c.empresa || null,
          asignado_a: c.asignado_a || null,
          estado_crm: c.estado_crm || null,
        },
        mensajes: pre, notas: [], eventos: [], precargado: true,
      };
      hiloRef.current = prov; setHilo(prov);
    }
    else { hiloRef.current = null; setHilo(null); }
    // E6.1 · Se apunta cuántos traía sin leer ANTES de ponerlos en cero: es lo
    // que dice dónde va la marca «Mensajes nuevos».
    setNuevosAlAbrir(Number(c?.no_leidos || 0));
    setActiva({ id: c.id, wa: c.wa_id ?? null, email: c.email_id ?? null });
    setLista(l => (l || []).map(x => x.id === c.id ? { ...x, no_leidos: 0 } : x));
    // E1.3: las vecinas de la lista son las que se abren enseguida.
    const arr = (listaRef.current || []).filter((x: any) => !x.virtual);
    const i = arr.findIndex((x: any) => x.id === c.id);
    [arr[i - 2], arr[i - 1], arr[i + 1], arr[i + 2]].forEach(v => { if (v) precargarHilo(v); });
  };

  // El código del hilo pesa 137 KB entre Hilo y Composer: se trae mientras el
  // usuario mira la lista, no cuando ya tocó una conversación.
  useEffect(() => {
    if (!lista || !lista.length) return;
    const traer = () => { import('./Hilo'); import('./Composer'); import('./PanelDetalle'); };
    const w: any = window;
    const t = w.requestIdleCallback ? w.requestIdleCallback(traer, { timeout: 2500 }) : setTimeout(traer, 900);
    return () => { if (w.cancelIdleCallback && w.requestIdleCallback) w.cancelIdleCallback(t); else clearTimeout(t as any); };
  }, [!!(lista && lista.length)]);

  // Y los datos de las primeras conversaciones de la cola: son las que se
  // abren en el 90% de los casos.
  useEffect(() => {
    if (!lista || !lista.length) return;
    const w: any = window;
    // E1: la primera pantalla puede tardar un poco más — lo que no puede
    // tardar es abrir. Se traen las 5 primeras en cuanto el hilo principal
    // tiene un respiro.
    // Ojo: la lista se PINTA en otro orden que el arreglo (en móvil arranca
    // en «No contestadas»), así que se precargan los dos frentes: las
    // primeras del arreglo y las primeras que esperan respuesta, que son las
    // que el usuario ve arriba.
    const vivas = (lista as any[]).filter(c => !c.virtual);
    // UNA petición para las 50 más recientes, no una por conversación.
    // Antes esto llamaba a /hilo diez veces (5 que esperan respuesta + 5 del
    // arreglo). Medido al entrar: 7 llamadas, 4.9 s de red, compitiendo con la
    // lista que el usuario está esperando ver — y cada /hilo trae notas,
    // eventos, presencia y 150 mensajes cuando para PINTAR bastan los últimos.
    // /precarga resuelve las 50 de un golpe con una window function: 11.5 ms.
    const traer = () => {
      // Solo lo que AÚN no está en memoria, y ordenado: la lista se recarga
      // varias veces al entrar (filtros, refresco) y sin esto se volvían a
      // pedir las mismas 50 conversaciones en cada pasada — medido: 3 viajes
      // y 467 KB para traer tres veces lo mismo. Ordenar los ids además hace
      // que el micro-caché del servidor reconozca la petición repetida.
      const ids = vivas.map(c => c.wa_id).filter(Boolean)
        .filter(id => !mensajesPre.current.has(id)).slice(0, 50).sort();
      if (!ids.length) return;
      fetch(`/api/crm/whatsapp/precarga?ids=${ids.join(',')}&k=15`)
        .then(r => r.json())
        .then(j => {
          if (!j?.mensajes) return;
          for (const [id, msjs] of Object.entries(j.mensajes)) mensajesPre.current.set(id, msjs as any[]);
          guardarPre();
        }).catch(() => {});
    };
    const t = w.requestIdleCallback ? w.requestIdleCallback(traer, { timeout: 1200 }) : setTimeout(traer, 600);
    return () => { if (w.cancelIdleCallback && w.requestIdleCallback) w.cancelIdleCallback(t); else clearTimeout(t as any); };
  }, [lista, precargarHilo]);

  const refrescar = () => { if (activaRef.current) cargarHilo(activaRef.current); cargarLista(filtrosRef.current); };
  // Jalar hacia abajo para actualizar. En la PWA instalada no hay barra del
  // navegador, así que sin este gesto NO hay forma de forzar un refresco: toca
  // esperar al polling o cerrar la app.
  const jalar = useJalarParaRefrescar(async () => { await cargarLista(filtrosRef.current); }, isMobile && !activa);

  // ══ E3 · Cola de envío ═══════════════════════════════════════════════════
  // Un mensaje sale de la cola solo cuando el servidor confirma. Si no hubo
  // respuesta (sin señal, pestaña muerta a medias) se queda y se reintenta.
  const [colaTick, setColaTick] = useState(0);
  const mandarDeLaCola = useCallback(async (it: EnCola) => {
    const r = await fetch('/api/crm/whatsapp/enviar', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      // `idem` es el candado del servidor: si este mensaje ya se espejó, no
      // se manda otra vez aunque el reintento llegue tarde.
      body: JSON.stringify({ conversation_id: it.conv, texto: it.texto, cita: it.cita || undefined, idem: it.id }),
    }).then(x => x.json()).catch(() => null);
    if (r === null) {   // no hubo respuesta: es la red, no el mensaje
      const n = it.intentos + 1;
      actualizarEnCola(it.id, { intentos: n, error: n >= 5 ? 'No se pudo enviar. Toca Reintentar cuando tengas señal.' : null });
      setColaTick(x => x + 1);
      return { ok: true, encolado: true };
    }
    /* SALIÓ BIEN: la burbuja se queda hasta que el hilo traiga el mensaje de
       verdad. Quitarla aquí la hacía desaparecer y reaparecer medio segundo
       después —el parpadeo que se ve al mandar—. Con su wamid guardado, el
       hilo sabe cuál es la misma y cambia una por otra sin que se note. */
    if (r?.ok && r?.message_id) {
      // El endpoint lo llama `message_id`; es el wamid con el que el espejo lo
      // guardó, y por eso sirve para reconocerlo cuando el hilo lo traiga.
      // Sin wamid no hay forma de reconocerlo: entonces sí se quita ya (abajo),
      // que es como funcionaba antes — un parpadeo es mejor que dos burbujas.
      actualizarEnCola(it.id, { wamid: r.message_id, enviado_at: Date.now(), error: null });
      setColaTick(x => x + 1);
      return r;
    }
    // Error del servidor (ventana cerrada, plantilla, número): reintentarlo a
    // ciegas no lo arregla — se saca de la cola y el composer lo explica.
    quitarDeCola(it.id); setColaTick(x => x + 1);
    return r;
  }, []);

  const vaciando = useRef(false);
  const vaciarCola = useCallback(async () => {
    if (vaciando.current) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    vaciando.current = true;
    try {
      for (const it of leerCola()) {
        if (it.intentos >= 5) continue;   // ya no insiste solo: espera el toque
        await mandarDeLaCola(it);
      }
    } finally { vaciando.current = false; }
    if (activaRef.current) cargarHilo(activaRef.current);
  }, [mandarDeLaCola, cargarHilo]);

  useEffect(() => {
    const unir = suscribirCola(() => setColaTick(x => x + 1));
    const alVolverLaRed = () => vaciarCola();
    window.addEventListener('online', alVolverLaRed);
    const t = setInterval(() => { if (leerCola().length) vaciarCola(); }, 20000);
    if (leerCola().length) vaciarCola();   // lo que quedó de la sesión anterior
    return () => { unir(); window.removeEventListener('online', alVolverLaRed); clearInterval(t); };
  }, [vaciarCola]);
  const waId = () => activaRef.current?.wa || null;

  const api = {
    /* Avisos de lo que el sistema hizo SOLO a raíz de una acción tuya (sacar de
       cadencias al cambiar de etapa, por ejemplo). Va por el mismo carril que
       los errores porque es el único lugar del inbox donde el usuario ya mira
       cuando algo pasó — un toast nuevo sería otra convención que aprender. */
    avisar: (m: string) => setError(m),
    quitarDeMasivo: async (broadcastId: string) => {
      const tel = (listaRef.current || []).find((c: any) => c.id === activaRef.current?.id)?.telefono || hiloRef.current?.conversacion?.telefono;
      const r = await fetch('/api/crm/whatsapp/broadcasts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ accion: 'quitar_destinatario', id: broadcastId, telefono: tel }) }).then(x => x.json()).catch(e => ({ error: String(e) }));
      if (!r?.error) refrescar();
      return r;
    },
    enviarTexto: async (texto: string, cita?: string | null) => {
      marcarActividad(); fijarOrden();   // no se te mueve la lista debajo del dedo
      // E3 · El mensaje entra a la cola ANTES de salir a la red. Así, si la
      // red falla o el navegador se muere a media petición, el texto sigue
      // ahí: se ve pendiente en el hilo y se reintenta solo.
      const conv = waId();
      if (!conv) return { error: 'Esta conversación no tiene WhatsApp' };
      /* La burbuja se pinta AQUÍ, antes de tocar la red: en cuanto se encola,
         el hilo ya la enseña. Lo que tarde el viaje deja de verse. */
      const it = agregarACola({ id: marcaUnica(), conv, texto, cita: cita || null, autor: yo?.nombre || null });
      setColaTick(x => x + 1);
      const r = await mandarDeLaCola(it);
      refrescar();
      return r;
    },
    escribiendo: () => {
      const a = activaRef.current; if (!a?.wa) return;
      fetch('/api/crm/whatsapp/presencia', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ conversation_id: a.wa, escribiendo: true }) }).catch(() => {});
    },
    programar: async (o: { tipo: 'envio' | 'recordatorio'; ejecutar_at: string; payload: any }) => {
      const r = await fetch('/api/crm/whatsapp/programados', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ conversation_id: waId(), ...o }) })
        .then(x => x.json()).catch(e => ({ error: String(e) }));
      refrescar(); return r;
    },
    cancelarProgramado: async (id: string) => {
      await fetch('/api/crm/whatsapp/programados', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) }).catch(() => {});
      refrescar();
    },
    listarProgramados: async () => fetch(`/api/crm/whatsapp/programados?conversation_id=${waId()}`).then(x => x.json()).then(j => j.programados || []).catch(() => []),
    reenviar: async (m: any, destinoConvId: string) => {
      const body: any = { conversation_id: destinoConvId };
      if (m.media_url) Object.assign(body, { media_url: m.media_url, clase: m.tipo === 'sticker' ? 'image' : m.tipo, nombre: m.filename || m.cuerpo || 'archivo', caption: m.filename ? undefined : m.cuerpo, mime: m.mime });
      else body.texto = m.transcript || m.cuerpo;
      if (!body.texto && !body.media_url) return { error: 'Este mensaje no se puede reenviar (la media vive solo en Meta)' };
      return fetch('/api/crm/whatsapp/enviar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(x => x.json()).catch(e => ({ error: String(e) }));
    },
    listaActual: () => lista || [],
    yo: () => yo,
    accionKapso: async (o: any) => {
      const r = await fetch('/api/crm/whatsapp/contacto-kapso', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ conversation_id: waId(), ...o }) }).then(x => x.json()).catch(e => ({ error: String(e) }));
      if (o.accion === 'gdpr' && !r?.error) { setActiva(null); setHilo(null); }
      refrescar(); return r;
    },
    enviarInteractivo: async (interactivo: any) => {
      marcarActividad(); fijarOrden();   // no se te mueve la lista debajo del dedo
      const r = await fetch('/api/crm/whatsapp/enviar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ conversation_id: waId(), interactivo }) }).then(x => x.json()).catch(e => ({ error: String(e) }));
      refrescar(); return r;
    },
    reaccionar: async (wamid: string, emoji: string) => {
      const r = await fetch('/api/crm/whatsapp/enviar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ conversation_id: waId(), reaccion: { wamid, emoji } }) }).then(x => x.json()).catch(e => ({ error: String(e) }));
      refrescar(); return r;
    },
    siguienteSinResponder: () => {
      const l = (lista || []).filter((c: any) => c.ultima_direccion === 'entrante' && c.estado_crm !== 'resuelta' && c.id !== activaRef.current?.id);
      if (l[0]) abrir(l[0]);
      return !!l[0];
    },
    cargarMasHilo: async (before: string) => {
      const a = activaRef.current; if (!a?.wa) return;
      const j = await fetch(`/api/crm/whatsapp/hilo?id=${a.wa}&before=${encodeURIComponent(before)}`, { cache: 'no-store' }).then(r => r.json()).catch(() => null);
      if (!j || j.error) return;
      setHilo((h: any) => h ? { ...h, mensajes: [...(j.mensajes || []), ...(h.mensajes || [])], hay_mas: !!j.hay_mas } : h);
    },
    reintentar: async (m: any) => {
      // De la cola: se reintenta el mismo mensaje con su marca, así que si el
      // envío anterior sí había salido, el servidor no lo duplica.
      if (m?._cola) {
        const it = leerCola().find(x => x.id === m._cola);
        if (!it) { refrescar(); return { ok: true }; }
        actualizarEnCola(it.id, { intentos: 0, error: null });
        const r = await mandarDeLaCola({ ...it, intentos: 0 });
        refrescar(); return r;
      }
      // Vuelve a mandar el mismo contenido como mensaje nuevo (Meta no reintenta por wamid).
      const body: any = { conversation_id: waId() };
      if (m.tipo === 'text' || m.tipo === 'template') body.texto = m.cuerpo;
      else if (m.media_url) Object.assign(body, { media_url: m.media_url, clase: m.tipo, nombre: m.filename || m.cuerpo || 'archivo', caption: m.filename ? undefined : m.cuerpo, mime: m.mime });
      else return { error: 'Este mensaje no se puede reintentar' };
      const r = await fetch('/api/crm/whatsapp/enviar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
        .then(x => x.json()).catch(e => ({ error: String(e) }));
      refrescar(); return r;
    },
    enviarPlantilla: async (plantilla: any, telefono?: string, phoneNumberId?: string) => {
      marcarActividad(); fijarOrden();   // no se te mueve la lista debajo del dedo
      const r = await fetch('/api/crm/whatsapp/enviar', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(telefono ? { telefono, plantilla, ...(phoneNumberId ? { phone_number_id: phoneNumberId } : {}) } : { conversation_id: waId(), plantilla }),
      }).then(x => x.json()).catch(e => ({ error: String(e) }));
      if (r.conversation_id && r.conversation_id !== activaRef.current?.wa) setActiva({ id: r.conversation_id, wa: r.conversation_id, email: null });
      refrescar(); return r;
    },
    refrescar,
    // `onProgreso` es opcional a propósito: quien no lo pase se comporta
    // exactamente igual que antes, así que ningún otro consumidor cambia.
    enviarArchivo: async (file: File, caption?: string, voz?: boolean, cita?: string | null, onProgreso?: (pct: number | null) => void) => {
      marcarActividad(); fijarOrden();   // no se te mueve la lista debajo del dedo
      const esAudio = voz || file.type.startsWith('audio/');
      // Archivos grandes (> 4 MB): directo del navegador a Storage con URL
      // firmada y luego se manda por link — la función serverless no los aguanta.
      if (!esAudio && file.size > 4 * 1024 * 1024) {
        const firma = await fetch('/api/crm/whatsapp/subir-url', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ nombre: file.name, mime: file.type, conversation_id: waId() }),
        }).then(x => x.json()).catch(e => ({ error: String(e) }));
        if (firma?.error || !firma?.signed_url) return { error: firma?.error || 'No se pudo preparar la subida' };
        // Por XHR y no por fetch: fetch no expone el progreso de SUBIDA, y este
        // es justo el camino de los archivos grandes — donde la espera duele.
        const up = await putConProgreso(firma.signed_url, file,
          { 'Content-Type': file.type || 'application/octet-stream', 'x-upsert': 'false' }, onProgreso);
        if (!up.ok) return { error: `La subida directa falló (${up.status || 'sin red'})` };
        const clase = file.type.startsWith('image/') ? 'image' : file.type.startsWith('video/') ? 'video' : 'document';
        const r = await fetch('/api/crm/whatsapp/enviar', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ conversation_id: waId(), media_url: firma.public_url, clase, nombre: file.name, mime: file.type, caption: caption || undefined, cita: cita || undefined }),
        }).then(x => x.json()).catch(e => ({ error: String(e) }));
        refrescar(); return r;
      }
      const fd = new FormData();
      fd.append('file', file); fd.append('conversation_id', waId() || '');
      if (caption) fd.append('caption', caption);
      if (voz) fd.append('voz', '1');
      if (cita) fd.append('cita', cita);
      const r = await postConProgreso('/api/crm/whatsapp/enviar', fd, onProgreso);
      refrescar(); return r;
    },
    crearNota: async (texto: string) => {
      const r = await fetch('/api/crm/whatsapp/notas', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conversation_id: waId(), texto }),
      }).then(x => x.json()).catch(e => ({ error: String(e) }));
      refrescar(); return r;
    },
    enviarCorreo: async (o: { texto: string; asunto?: string }) => {
      marcarActividad(); fijarOrden();   // no se te mueve la lista debajo del dedo
      const r = await fetch('/api/crm/whatsapp/enviar-correo', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          wa_id: waId(),
          email_conversation_id: hilo?.canales?.correo?.conversation_id || activaRef.current?.email || null,
          texto: o.texto, asunto: o.asunto || undefined,
        }),
      }).then(x => x.json()).catch(e => ({ error: String(e) }));
      refrescar(); return r;
    },
    ia: async (o: { accion: string; canal?: string; texto?: string; instruccion?: string }) => {
      return fetch('/api/crm/whatsapp/ia', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...o, wa_id: waId(), email_id: waId() ? null : activaRef.current?.email }),
      }).then(x => x.json()).catch(e => ({ error: String(e) }));
    },
    patchConversacion: async (cambios: any) => {
      /* Si la fila vive SOLO en el correo no hay id de WhatsApp que mandar: va
         el del hilo de correo, que tiene su propio estado. Sin esto, cerrar un
         correo mandaba `id: null` y el servidor contestaba «Falta id». */
      const wa = waId();
      const r = await fetch('/api/crm/whatsapp/hilo', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(wa ? { id: wa, ...cambios } : { email_id: hiloRef.current?.conversacion?.email_only_id || activaRef.current?.email || null, ...cambios }),
      }).then(x => x.json()).catch(e => ({ error: String(e) }));
      if (Array.isArray(r?.avisos) && r.avisos.length) setError(r.avisos.join(' · '));
      refrescar(); return r;
    },
    guardarContacto: async (contactId: string, cambios: any) => {
      const r = await fetch('/api/crm/contacts', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: contactId, ...cambios }),
      }).then(x => x.json()).catch(e => ({ error: String(e) }));
      refrescar(); return r;
    },
    crearContacto: async (datos: { empresa: string; contacto: string; email?: string }) => {
      const tel = hilo?.conversacion?.telefono;
      const r = await fetch('/api/crm/buscar-cliente', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...datos, whatsapp: tel }),
      }).then(x => x.json()).catch(e => ({ error: String(e) }));
      if (r.ok && (r.contact_id || r.company_id)) {
        await api.patchConversacion({ contact_id: r.contact_id || null, company_id: r.company_id || null });
      }
      return r;
    },
    marcarUsoRespuesta: async (id: string) => {
      fetch('/api/crm/whatsapp/respuestas', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uso: id }),
      }).catch(() => {});
    },
  };

  // E3.2 · Lo que está en la cola se ve EN el hilo, con su estado: reloj
  // mientras espera, error rojo con «Reintentar» cuando ya insistió 5 veces.
  const hiloConCola = useMemo(() => {
    const pend = colaDe(activa?.wa || null);
    if (!hilo || !pend.length) return hilo;
    /* El relevo. Un eco desaparece cuando su mensaje ya está en el hilo —se
       reconocen por el wamid— o, como red de seguridad, a los 45 segundos de
       haber salido: si el hilo nunca lo trajo, mejor un hueco que un fantasma
       pegado para siempre. */
    const yaEnElHilo = new Set((hilo.mensajes || []).map((m: any) => m.kapso_message_id).filter(Boolean));
    const vivos = pend.filter(it => {
      if (it.wamid && yaEnElHilo.has(it.wamid)) { quitarDeCola(it.id); return false; }
      if (it.enviado_at && Date.now() - it.enviado_at > 45000) { quitarDeCola(it.id); return false; }
      return true;
    });
    if (!vivos.length) return hilo;
    const burbujas = vivos.map(it => ({
      id: `cola-${it.id}`, kapso_message_id: null, direccion: 'saliente', tipo: 'text',
      cuerpo: it.texto,
      // Ya salió → una palomita, como cualquier mensaje enviado. Todavía en la
      // cola → reloj. A los cinco intentos → rojo con «Reintentar».
      status: it.intentos >= 5 ? 'failed' : it.wamid ? 'sent' : 'pending',
      error: it.intentos >= 5 ? (it.error || 'No se pudo enviar') : null,
      created_at: it.creado_at, enviado_at: it.creado_at, autor: it.autor || null,
      metadata: it.cita ? { cita: { wamid: it.cita } } : null, _eco: true, _cola: it.id,
    }));
    return { ...hilo, mensajes: [...(hilo.mensajes || []), ...burbujas] };
  }, [hilo, activa?.wa, colaTick]);

  if (error && lista === null) return <div style={S.wrap}><Aviso tono="malo">{error}</Aviso></div>;
  // Esqueleto en vez de spinner: adelanta la forma de la bandeja, así que
  // cuando llegan las conversaciones nada salta de sitio.
  // alInstante: esto es el ARRANQUE, no la apertura de un chat. Aquí se sabe
  // que va a tardar, y esperar 120 ms deja la pantalla con solo la barra de
  // navegación sobre el vacío — el "menú en blanco que aparece y desaparece".
  if (lista === null) return <EsqueletoLista filas={9} alInstante />;
  /* La lista en pantalla NO es la del filtro elegido: o viene en camino o el
     servidor falló y se está reintentando. Se dice y se atenúa, en vez de
     enseñar la bandeja anterior como si fuera la nueva. */
  const listaVieja = qsAplicada !== null && qsAplicada !== armarQS(filtros);

  const conv = hilo?.conversacion || null;
  const filaActiva = (lista || []).find(c => c.id === activa?.id) || null;


  const propsLista = {
    lista, counts, filtros, setFiltros, activaId: activa?.id || null, onAbrir: abrir,
    equipo, yo, onNuevo: () => setNuevoChat(true), orden, setOrden, mostrar, setMostrar,
    campos, filtrosAdHoc, setFiltrosAdHoc,
    onMasivo: () => { window.location.href = '/admin/crm?tab=wa-masivos'; },
    totalLista, hayMasLista, cargarMasLista, busquedaLista,
    listaVieja, avisoLista: listaVieja && error ? 'El servidor está lento. Reintentando…' : listaVieja ? 'Cargando…' : '',
    onGuardarVista: (cfg: any) => guardarVistaRef.current?.(cfg),
    ordenFijo: !!ordenFijo.current, ordenFijoN, onSoltarOrden: soltarOrden,
    /* CERRAR VARIAS. Se van de una en una al servidor —no hay endpoint en lote y
       tampoco hace falta: son unas decenas— pero con `forzar`, porque la
       selección la hizo una persona a mano y eso ES la confirmación que pide el
       candado de «último mensaje sin leer». */
    onResolverVarias: async (ids: string[], categoria: string, nota: string) => {
      const filas = (listaRef.current || []).filter((c: any) => ids.includes(c.id) && c.wa_id);
      let ok = 0, ultimoError = '';
      for (const c of filas) {
        const r = await fetch('/api/crm/whatsapp/hilo', {
          method: 'PUT', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: c.wa_id, estado_crm: 'resuelta', cierre_categoria: categoria, cierre_nota: nota, forzar: true }),
        }).then(x => x.json()).catch(e => ({ error: String(e) }));
        if (r?.error) ultimoError = r.error; else ok++;
      }
      refrescar();
      /* Si alguna no se pudo, se dice cuántas sí y cuántas no: un «listo» con
         tres a medias es peor que el error. */
      return ok === filas.length ? { ok } : { ok, error: `Se cerraron ${ok} de ${filas.length}. La última falló: ${ultimoError}` };
    },
    onAsignar: async (c: any, asignadoA: string | null) => {
      await fetch('/api/crm/whatsapp/hilo', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: c.wa_id, asignado_a: asignadoA }) }).catch(() => null);
      refrescar();
    },
  };

  // ── Móvil: lista → hilo apilado; sidebar y detalle en Sheets ──

  // ── Llamadas inteligentes ───────────────────────────────────────────────
  const BANDEJA_LABEL: Record<string, string> = { accion: 'Requiere mi acción', todas: 'Todas', mias: 'Míos', sin_asignar: 'Sin asignar', no_leidas: 'No contestadas', sin_respuesta: 'Sin respuesta de ellos', con_reunion: 'Con reunión próxima', programados: 'Cola del agente', pospuestas: 'Pospuestas', internas: 'Fuera del inbox' };
  const descripcionLista = [
    vistaActiva?.nombre ? `Vista ${vistaActiva.nombre}` : (BANDEJA_LABEL[filtros.filtro] || filtros.filtro),
    filtros.etapa ? `etapa ${filtros.etapa}` : null,
    filtros.search ? `«${filtros.search}»` : null,
    filtrosAdHoc?.condiciones?.length ? `${filtrosAdHoc.condiciones.length} filtros` : null,
  ].filter(Boolean).join(' · ');
  const cabinaEl = cabina ? (
    <Suspense fallback={<Cargando texto="Abriendo la cabina…" alto={200} />}>
      <Cabina qs={armarQS(filtros)} descripcion={descripcionLista} total={totalLista} yo={yo} movil={isMobile}
        onCerrar={() => setCabina(false)}
        onAbrirConversacion={id => { setCabina(false); setActiva({ id, wa: id, email: null }); }} />
    </Suspense>
  ) : null;

  /* Los dos números de las bandejas de trabajo. Viven aquí y no dentro de la
     lista porque los usan dos sitios que ya no están juntos: las pestañas y la
     hoja de «Ir a». Es un filtro sobre lo que ya está en memoria. */
  /* ══ UNA RESPUESTA AUTOMÁTICA NO ES UN CONTACTO (19-sep-2026) ════════════
     Pedido del dueño: «cuando el prospecto responde algún mensaje automático no
     debe manejarse como no contestadas, ya que no hay nada que responder; debe
     seguir donde esté el contacto en ese momento, porque eso no representa
     ningún tipo de contacto real».

     Es el tercer caso de la misma familia y el más engañoso: aquí SÍ entra un
     mensaje del otro lado, sólo que no lo escribió nadie — su WhatsApp Business
     contesta «gracias por contactarnos, nuestro horario es…» a los dos segundos
     de escribirle, y con eso la conversación saltaba al tope de la única
     bandeja que sirve para trabajar. El mensaje se sigue viendo en el hilo: lo
     único que cambia es que deja de pedir tu atención. */
  const esperaRespuesta = (c: any) => c.ultima_direccion === 'entrante' && c.estado_crm !== 'resuelta' && !c.ultimo_entrante_auto;
  /* ══ «SIN RESPUESTA DE ELLOS» ERA MEDIO REGISTRO DE PROSPECCIÓN (19-sep-2026)
     El dueño lo dijo de «No contestadas» y aplica igual aquí, que es donde el
     efecto es mayor: «como le llamo a muchos leads en frío se ensucia la
     sección y ya no logro ver lo verdaderamente relevante».

     Medido: 160 conversaciones en esa bandeja, y 64 de ellas —el 40%— son de
     gente que NUNCA nos ha escrito ni una vez. Son dos cosas distintas
     metidas en la misma lista:

       · «hablamos y se enfrió» (96) → eso sí es seguimiento, y es la lista.
       · «le escribimos en frío y nunca contestó» (64) → eso es el registro de
         la prospección, no una bandeja de trabajo. Aparecen ahí por existir,
         no por haber hecho nada.

     `ultimo_entrante_at` ya distingue las dos: es la marca de la ventana de 24
     h de Meta, o sea la última vez que ESA persona escribió. En null = nunca
     abrió la boca. No hace falta un campo nuevo ni otra consulta.

     Los 64 no se pierden: siguen en «Todas» y en su etapa del ciclo de vida,
     que es donde se trabaja la prospección en frío. */
  const sinRespuestaDeEllos = (c: any) => c.ultima_direccion === 'saliente' && c.estado_crm !== 'resuelta'
    && (!!c.ultimo_entrante_at || c.ultimo_canal === 'email');   // el correo no tiene ventana de 24 h: entra como antes
  const sinVirtuales = (lista || []).filter((c: any) => !c.virtual);
  /* Los números de las pestañas son los del SERVIDOR (toda la bandeja), no
     los de la página cargada: contando la página, «No contestadas» decía 1
     cuando eran 36. Sin conteo todavía (primer pintado), se cae a la página. */
  const nPendientes = typeof counts?.no_leidas === 'number' ? counts.no_leidas : sinVirtuales.filter(esperaRespuesta).length;
  const nSinResp = typeof counts?.sin_respuesta === 'number' ? counts.sin_respuesta : sinVirtuales.filter(sinRespuestaDeEllos).length;

  if (isMobile) {
    return (
      <div className="m-lienzo" style={{ background: '#fff', minHeight: 'calc(100dvh - 64px - var(--crm-bottomnav-h, 64px))', position: 'relative' }}>
        <style>{CSS_INBOX}</style>
        {cabina && !activa ? (
          <div style={{ display: 'flex', flexDirection: 'column', minHeight: 'calc(100dvh - 64px - var(--crm-bottomnav-h, 64px))' }}>{cabinaEl}</div>
        ) : !activa ? (
          (() => {
            // Espera respuesta: el último mensaje es del cliente y no está
            // resuelta. Es el indicador que pidió el usuario para saber de un
            // vistazo a quién le debe contestación. (Los contadores se calculan
            // arriba, en la pantalla: los comparten las pestañas y la hoja.)
            const todas = sinVirtuales;
            const convs = chipWa === 'nocontestadas' ? todas.filter(esperaRespuesta)
              : chipWa === 'sinrespuesta' ? todas.filter(sinRespuestaDeEllos)
              : todas;
            const horaV5 = (iso: string | null) => {
              if (!iso) return '';
              const d = new Date(iso); const hoy = new Date();
              const dd = (x: Date) => x.toISOString().slice(0, 10);
              const ayer = new Date(hoy); ayer.setDate(hoy.getDate() - 1);
              if (dd(d) === dd(hoy)) return d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: false });
              if (dd(d) === dd(ayer)) return 'ayer';
              return d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }).replace(/\./g, '');
            };
            // En «Abiertas» lo que espera respuesta va ARRIBA: es la única
            // sección accionable; lo demás es historial que ya se atendió.
            const pendientes = chipWa === 'abiertas' ? convs.filter(esperaRespuesta) : [];
            const resto = chipWa === 'abiertas' ? convs.filter((c: any) => !esperaRespuesta(c)) : convs;
            const sinLeer = resto.filter((c: any) => c.no_leidos > 0);
            const previas = resto.filter((c: any) => !(c.no_leidos > 0));
            // En «Todas» no se parte en secciones: es la lista por último
            // mensaje, tal cual, para ver de un vistazo quién acaba de escribir.
            const conSec = chipWa !== 'resueltas' && chipWa !== 'todas' && sinLeer.length > 0;
            const fila = (c: any) => {
              const noLeida = c.no_leidos > 0;
              // Un número sin contacto se lee mejor separado, y es el mismo
              // formato que usa la cabecera del hilo.
              const nom = nombreParaMostrar(c.contacto, c.empresa, c.telefono);
              const emp = c.empresa?.nombre || c.contacto?.empresa_nombre || c.contacto?.companies?.nombre || null;
              const suc = Number(c.empresa?.sucursales) || 0;
              const etq = etapasCiclo[String(c.contacto?.lifecycle_stage || '')] || null;
              const stop = ['de', 'del', 'la', 'los', 'las', 'para', 'y', 'e'];
              const ws = String(nom).split(/\s+/).filter((w: string) => w && !stop.includes(w.toLowerCase()));
              // Un teléfono sin contacto no tiene iniciales: icono de persona.
              const esTel = /^\+?\d/.test(String(nom));
              const ini = esTel
                ? <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#8f8d98" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>
                : (ws.length >= 2 ? ws[0][0] + ws[1][0] : String(nom).slice(0, 2)).toUpperCase();
              return (
                <FilaDeslizable key={c.id} marca={c.id}
                  izquierda={c.wa_id && c.estado_crm !== 'resuelta' ? {
                    etiqueta: 'Resuelta', color: '#1E8A63', fondo: '#EAF8F2',
                    onAccion: async () => {
                      // Se manda 4 s después del gesto (el componente sostiene
                      // el «Deshacer»). Si el usuario se arrepiente, esto no
                      // llega a correr.
                      await fetch('/api/crm/whatsapp/hilo', {
                        method: 'PUT', headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ id: c.wa_id, estado_crm: 'resuelta' }),
                      }).catch(() => {});
                      cargarLista(filtrosRef.current);
                      // Ya quedó resuelta. Ahora se ofrece ponerle motivo —o
                      // reabrirla, si el deslizamiento fue un accidente.
                      setCerrada({ waId: c.wa_id, nombre: c.contacto?.nombre || c.telefono || 'la conversación' });
                    },
                  } : undefined}>
                <div className="m-row m-conv" onPointerDown={() => precargarHilo(c)} onClick={() => abrir(c)}>
                  <div className="m-ini">{ini}</div>
                  <div className="m-tx">
                    {/* El NOMBRE solo. Antes iba "Nombre · Empresa" en el mismo
                        renglón y con el ancho del teléfono se comían el uno al
                        otro; la empresa baja a su propia línea, chica, donde se
                        lee sin pelear. */}
                    <div className="m-cab">
                    <div className="m-n1" style={noLeida ? { fontWeight: 700 } : undefined}>
                      {nom}
                      {/* E8.1 · Alguien del equipo dejó una nota interna aquí.
                          Hay que saberlo ANTES de abrir, no después de leer
                          toda la conversación. */}
                      {/* El nombre viene del perfil de WhatsApp, no del CRM:
                          se enseña —es mejor que un número pelón— pero se dice
                          de dónde salió, igual que en escritorio. */}
                      {c.contacto?.de_perfil && (
                        <span title="Nombre de su perfil de WhatsApp — todavía no es contacto del CRM"
                          style={{ marginLeft: 6, fontSize: '0.6rem', fontWeight: 700, background: '#ECFDF5', color: '#047857', borderRadius: 999, padding: '1px 6px', verticalAlign: 'middle', flexShrink: 0 }}>de WhatsApp</span>
                      )}
                    </div>
                    {/* La hora sube a la línea del nombre. Estaba en su propia
                        columna a la derecha, tan arriba que no se leía junto a
                        nadie; aquí "quién" y "cuándo" se leen de una vez. */}
                    <span className="m-hora" style={noLeida ? { color: '#5B4BD6', fontWeight: 700 } : undefined}>{horaV5(c.ultimo_mensaje_at)}</span>
                    </div>
                    {/* Empresa y tamaño: con cuántas sucursales trata uno es lo
                        que cambia el tono de la conversación, y tenerlo aquí
                        evita abrir la ficha solo para saberlo. */}
                    {/* Boolean() a propósito: con `emp` nulo y `suc` en 0, la
                        expresión valía 0 — y React PINTA el cero. Salía un "0"
                        suelto bajo el teléfono en las filas sin empresa. */}
                    {/* Empresa, tamaño y ETAPA en el mismo renglón. La etapa
                        venía como pastilla de color al pie de la fila: un
                        cuarto renglón, y el elemento con más peso visual de
                        toda la lista puesto en el dato menos urgente de todos.
                        Aquí se lee igual —dice en qué punto va— pero como
                        contexto, que es lo que es, y la fila baja un renglón. */}
                    {Boolean(emp || suc > 0 || etq) && (
                      <div className="m-emp">
                        {[emp, suc ? `${suc} ${suc === 1 ? 'sucursal' : 'sucursales'}` : null].filter(Boolean).join(' · ')}
                        {etq && (emp || suc > 0) && <span className="m-sep" aria-hidden="true"> · </span>}
                        {etq && <span className="m-ciclo" style={etq.color ? { color: etq.color } : undefined}>{etq.nombre}</span>}
                      </div>
                    )}
                    <div className="m-n2" style={!c.ultimo_mensaje_texto ? { fontStyle: 'italic' } : undefined}>
                      {/* Un borrador a medias es trabajo empezado: si la lista no
                          lo dice, se olvida y el cliente se queda esperando. */}
                      {hayBorrador(c.id) ? <span className="m-txt" style={{ color: '#a06600', fontWeight: 600 }}>Borrador: {leerBorrador(c.id)}</span>
                        : c.ultimo_mensaje_texto ? (<>
                            {/* Quién habló al final, en una flecha. Antes solo
                                lo saliente llevaba "Tú: " —tres caracteres del
                                ancho útil— y lo entrante no decía nada, así que
                                había que deducirlo por ausencia. La flecha se
                                lee sin leer y ocupa lo mismo en los dos casos. */}
                            <span className="m-dir" aria-hidden="true" style={{ color: c.ultima_direccion === 'saliente' ? '#5B4BD6' : '#1E8A63' }}>
                              {c.ultima_direccion === 'saliente' ? '↗' : '↙'}
                            </span>
                            <span className="m-txt">{c.ultimo_mensaje_texto}</span>
                          </>)
                        : <span className="m-txt">Sin mensajes</span>}
                    </div>
                    {/* (La etapa subió a la línea de la empresa.) */}
                  </div>
                  <div className="m-fin">
                    {/* La hora se fue a la línea del nombre: aquí solo
                        quedan las señales que piden acción. */}
                    {/* Ventana de 24 h por cerrarse: pasado ese punto ya solo se
                        puede mandar plantilla, así que se avisa ANTES. */}
                    {(() => {
                      if (c.ultima_direccion !== 'entrante' || !c.ultimo_mensaje_at) return null;
                      const restan = 24 * 3600e3 - (Date.now() - new Date(c.ultimo_mensaje_at).getTime());
                      if (restan <= 0 || restan > 2 * 3600e3) return null;
                      const h = Math.floor(restan / 3600e3), m = Math.round((restan % 3600e3) / 60000);
                      return <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#a06600', whiteSpace: 'nowrap' }}>cierra en {h > 0 ? `${h} h` : `${m} min`}</div>;
                    })()}
                    {/* Punto morado = te toca contestar. Es la señal que se
                        busca al abrir el inbox, y por eso va a la derecha,
                        donde el pulgar ya está mirando la hora. */}
                    {esperaRespuesta(c) && <span className="m-pend" title="Espera tu respuesta" />}
                  </div>
                </div>
                </FilaDeslizable>
              );
            };
            return (
              <div>
                <JalarIndicador {...jalar} />
                <div className="m-hdr">
                  {/* Las tres rayas: todas las vistas del inbox de un toque, sin
                      tener que ir a escritorio para cambiar de bandeja. */}
                  {/* 44×44 y despegado del borde, a propósito. Medido en el
                      teléfono del usuario: el botón salía de 30×36 px empezando
                      en x=24, o sea por debajo del mínimo táctil Y dentro de la
                      franja de ~20 px que iOS reserva para el gesto de volver
                      atrás. Resultado: los toques se perdían y el menú "no
                      hacía nada". No era el menú —que abre bien— era que el
                      dedo no le pegaba. */}
                  <button className="m-cta" aria-label="Todas las vistas" onClick={() => setMenuVistas(true)}
                    style={{ minWidth: 44, minHeight: 44, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: 0, marginLeft: 4, marginRight: 4 }}>
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                      <path d="M3 6h18M3 12h18M3 18h18" />
                    </svg>
                  </button>
                  <div className="m-tt">Inbox</div>
                  {/* Dos acciones y ninguna más: buscar (por número, nombre o
                      texto del mensaje) y abrir conversación. Lo demás vive en
                      la propia conversación. */}
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <button className="m-cta" aria-label="Buscar conversación"
                      onClick={() => { setBuscarAbierto(v => !v); if (buscarAbierto) setFiltros(f => ({ ...f, search: '' })); }}
                      style={{ padding: '0 6px' }}>
                      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                        <circle cx="11" cy="11" r="7" /><path d="M20 20l-3.2-3.2" />
                      </svg>
                    </button>
                    <button className="m-cta" onClick={() => setNuevoChat(true)}>＋ Nuevo</button>
                  </span>
                </div>
                {buscarAbierto && (
                  <div style={{ padding: '0 24px 8px' }}>
                    <input autoFocus value={filtros.search}
                      onChange={e => setFiltros(f => ({ ...f, search: e.target.value }))}
                      placeholder="Número, contacto o texto del mensaje…"
                      className="m-buscar"
                      style={{ width: '100%', minHeight: 44, padding: '0 14px', borderRadius: 12, border: '1px solid #dddce3', background: '#fff', color: '#1a1a1a', fontSize: '0.92rem', fontFamily: 'inherit', outline: 'none' }} />
                  </div>
                )}
                {/* Lo que está filtrando, dicho. Aquí el buscador ya se limpia
                    al cerrarlo, pero una búsqueda puede llegar de otra pantalla
                    o quedarse con la caja recogida: sin esto, la lista aparece
                    con dos filas y no hay forma de saber por qué. */}
                {!!filtros.search && !buscarAbierto && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '0 24px 8px', padding: '9px 12px', borderRadius: 10, background: '#f7f4ff', border: '1px solid #EEECFE' }}>
                    <span style={{ flex: 1, minWidth: 0, fontSize: '0.8rem', fontWeight: 700, color: '#5B4BD6', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      Buscando «{filtros.search}»
                    </span>
                    <button onClick={() => setFiltros(f => ({ ...f, search: '' }))}
                      style={{ border: 'none', background: 'none', cursor: 'pointer', fontFamily: 'inherit', fontSize: '0.8rem', fontWeight: 800, color: '#5B4BD6', textDecoration: 'underline', minHeight: 44, padding: '0 2px', flexShrink: 0 }}>
                      Ver todas
                    </button>
                  </div>
                )}

                {/* Tres pestañas, no cinco. Con cinco no cabían y había que
                    deslizar para descubrir que existían; estas tres son las de
                    trabajo diario y el resto vive detrás de «Más», que abre la
                    hoja con TODAS las vistas. */}
                <div className="m-chips m-chips-4">
                  {/* «Todas» va primero (pedido del dueño, 30-nov-2026): todo
                      por último mensaje, incluidas las que el cliente ya
                      contestó, a un toque. */}
                  {([['todas', 'Todas'], ['nocontestadas', 'No contestadas'], ['sinrespuesta', 'Sin respuesta'], ['abiertas', 'Abiertas']] as const).map(([v, l]) => {
                    const on = chipWa === v;
                    // El conteo de las dos vistas de trabajo se ve SIEMPRE, no
                    // solo cuando están activas: es el número que dice si hay
                    // algo que hacer sin tener que tocar nada.
                    // «Todas» va sin número: 541 no dice nada que hacer y es el
                    // ancho que le faltaba al carril para que quepan las cuatro.
                    const n = v === 'nocontestadas' ? nPendientes : v === 'sinrespuesta' ? nSinResp : v === 'abiertas' && on && lista ? (totalLista || convs.length) : null;
                    return (
                      <button key={v} className={'m-chip' + (on ? ' on' : '') + (v === 'nocontestadas' && nPendientes > 0 && !on ? ' urge' : '')} onClick={() => setChipWa(v)}>
                        {nuevosM[v] && <span className="wa-pulso" style={{ display: 'inline-block', width: 6, height: 6, borderRadius: 999, background: '#5B4BD6', marginRight: 5, verticalAlign: 'middle' }} />}
                        {l}{n ? <span className="m-chip-n">{n}</span> : null}
                      </button>
                    );
                  })}
                  {/* El pill «Más ›» se quitó: duplicaba exactamente lo que ya
                      hace el botón de las tres rayas, dos dedos más a la
                      derecha y detrás de un scroll horizontal. Dos puertas a la
                      misma habitación solo obligan a decidir cuál usar. */}
                </div>
                {/* Lo mismo en el teléfono: si el orden está quieto, se dice. */}
                {!!ordenFijo.current && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '0 24px 6px', padding: '7px 11px', borderRadius: 10, background: '#F3F1FE' }}>
                    <span style={{ flex: 1, minWidth: 0, fontSize: '0.74rem', fontWeight: 700, color: '#5B4BD6', lineHeight: 1.35 }}>
                      Quieta mientras contestas{ordenFijoN ? ` · ${ordenFijoN} nueva${ordenFijoN === 1 ? '' : 's'} al final` : ''}
                      <span style={{ display: 'block', fontWeight: 500, opacity: .75 }}>Se acomoda sola al hacer una pausa</span>
                    </span>
                    <button onClick={soltarOrden}
                      style={{ flexShrink: 0, minHeight: 32, border: 'none', background: '#fff', color: '#5B4BD6', borderRadius: 999, padding: '0 12px', fontSize: '0.74rem', fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit' }}>
                      Ya
                    </button>
                  </div>
                )}
                {lista === null && <EsqueletoLista filas={7} mobile alInstante />}
                {lista !== null && convs.length === 0 && (
                  <div style={{ padding: '28px 24px', color: '#8f8d98', fontSize: '0.86rem' }}>
                    {/* Decir que está vacío no basta: cuando la bandeja de
                        trabajo se acaba, lo útil es ofrecer la siguiente. Desde
                        «No contestadas» vacía se manda a «Abiertas», que es
                        donde queda el seguimiento; desde «Mías», a todas. */}
                    <div>{chipWa === 'todas' ? 'Todavía no hay conversaciones.'
                      : chipWa === 'mias' ? 'Nada asignado a ti. Bandeja limpia.'
                      : chipWa === 'resueltas' ? 'Aún no hay conversaciones resueltas.'
                      : chipWa === 'nocontestadas' ? 'Nadie espera respuesta. Bandeja limpia.'
                      : 'Sin conversaciones abiertas. Bandeja limpia.'}</div>
                    {chipWa !== 'abiertas' && chipWa !== 'resueltas' && chipWa !== 'todas' && (
                      <button onClick={() => setChipWa('abiertas')}
                        className="m-chip"
                        style={{ marginTop: 12, minHeight: 44, padding: '0 16px', borderRadius: 10, fontWeight: 700, fontSize: '0.84rem', color: 'var(--m-acc)' }}>
                        Ver todas las abiertas ›
                      </button>
                    )}
                  </div>
                )}
                {/* Mismo aviso que en escritorio: la pestaña elegida todavía no
                    llega (o se reintenta) y lo de abajo es la anterior. */}
                {listaVieja && (
                  <div role="status" style={{ margin: '8px 24px 4px', padding: '8px 12px', borderRadius: 10, background: '#F3F1FE', color: '#5B4BD6', fontSize: '0.78rem', fontWeight: 700 }}>
                    {error ? 'El servidor está lento. Reintentando…' : 'Cargando…'}
                  </div>
                )}
                <div style={{ opacity: listaVieja ? 0.45 : 1, transition: 'opacity .15s' }}>
                {pendientes.length > 0 && <div className="m-sec">Esperan tu respuesta</div>}
                {pendientes.map(fila)}
                {conSec && <div className="m-sec">Sin leer</div>}
                {(conSec ? sinLeer : resto).map(fila)}
                {conSec && previas.length > 0 && <div className="m-sec">Anteriores</div>}
                {conSec && previas.map(fila)}
                </div>
              </div>
            );
          })()
        ) : (
          <Suspense fallback={<EsqueletoChat mobile />}>
            <Hilo hilo={hiloConCola} nuevosAlAbrir={nuevosAlAbrir} filaActiva={filaActiva} equipo={equipo} api={api} ancla={ancla} mobile
              onBack={() => setActiva(null)} onVerDetalle={() => setDetalleMobile(true)} />
            <Sheet open={detalleMobile} onClose={() => setDetalleMobile(false)} title="Detalle del cliente" width={420}>
              {conv && <PanelDetalle hilo={hilo} api={api} />}
            </Sheet>
          </Suspense>
        )}
        {/* ══ LAS HOJAS VIVEN EN LA RAÍZ, NO DENTRO DE LAS PESTAÑAS ══
            Estaban escritas dentro de `.m-chips`, el carril de pestañas, que
            hace scroll horizontal (`overflow-x:auto` + `-webkit-overflow-
            scrolling:touch`). En iOS eso recorta a sus hijos `position:fixed`:
            la hoja y su velo salían, sí, pero encogidos a la franja de las
            pestañas — se veía un borrón de 40 px encima de los chips y nada
            más. Desde fuera parecía que el botón de las tres rayas no hacía
            nada. Aquí, colgando de la raíz de la pantalla, nada las recorta. */}
        {/* Qué se cerró, y qué puedes hacer con eso. Se abre sola
            cuando el gesto ya mandó la acción. */}
        <ActionSheet
          open={!!cerrada} onClose={() => setCerrada(null)}
          title={`Resuelta: ${cerrada?.nombre || ''} · ¿por qué se cierra?`}
          items={[
            ...motivos.map(m => ({
              label: m.nombre,
              onClick: () => cerrada && marcarCierre(cerrada.waId, { estado_crm: 'resuelta', cierre_categoria: m.nombre }),
            })),
            {
              label: 'Fue sin querer — reabrirla',
              onClick: () => cerrada && marcarCierre(cerrada.waId, { estado_crm: 'abierta' }),
            },
          ]}
        />
        <ActionSheet
          open={menuVistas} onClose={() => setMenuVistas(false)} title="Ir a"
          items={[
            // Primero las bandejas de trabajo, con su número: son las
            // que se usan todos los días.
            /* Cada bandeja con su icono. No es adorno: en una lista
               de trece renglones el icono es lo que deja saltar al
               que buscas sin leer los otros doce. */
            ...([['todas', 'Todas', null, <IcoInbox size={17} />],
                 ['nocontestadas', 'No contestadas', nPendientes, <IcoBurbuja size={17} />],
                 ['sinrespuesta', 'Sin respuesta', nSinResp, <IcoReloj size={17} />],
                 ['abiertas', 'Abiertas', null, <IcoInbox size={17} />],
                 ['mias', 'Mías', null, <IcoUsuario size={17} />],
                 ['resueltas', 'Resueltas', null, <IcoCheck size={17} />]] as const)
              .map(([v2, l, n2, ico]) => ({
                icon: ico,
                label: <span style={{ display: 'flex', justifyContent: 'space-between', gap: 12, width: '100%' }}>
                  <span>{l}</span>{n2 ? <span style={{ opacity: .55, fontVariantNumeric: 'tabular-nums' }}>{n2}</span> : null}
                </span>,
                active: chipWa === v2,
                onClick: () => { setChipWa(v2 as any); setMenuVistas(false); },
              })),
            // Llamadas inteligentes: la cabina marca la lista que
            // esté filtrada ahora (bandeja + ciclo + vista).
            { icon: <IcoTelefono size={17} />, label: 'Llamadas inteligentes', active: cabina,
              onClick: () => { setCabina(true); setActiva(null); setMenuVistas(false); } },
            /* EL CICLO DE VIDA. El filtro `etapa` y el conteo
               `counts.por_etapa` ya existían en el API desde siempre;
               lo único que faltaba era esta puerta. Sin ella, para ver
               solo las conversaciones de oportunidades había que
               salirse del inbox.
               Solo se listan las etapas que TIENEN conversaciones: un
               menú con seis renglones en cero enseña a no leerlo. */
            ...(() => {
              const porEtapa = (counts?.por_etapa || {}) as Record<string, number>;
              const ETAPAS: [string, string][] = [
                ['lead', 'Leads'], ['lead_calificado', 'Calificados'], ['oportunidad', 'Oportunidades'],
                ['cliente', 'Clientes'], ['rezagado', 'Rezagados'], ['churned', 'Bajas'],
                /* Descalificados: la ÚNICA puerta para verlos. En el
                   resto de las vistas ya no salen —ni siquiera en
                   «todas»—, porque alguien ya decidió que no y
                   tenerlos en medio obliga a volver a decidirlo cada
                   vez que se abre el inbox. */
                ['descalificado', 'Descalificados'],
              ];
              const vivas = ETAPAS.filter(([k]) => (porEtapa[k] || 0) > 0);
              if (!vivas.length) return [];
              return [
                { label: <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: '.05em', textTransform: 'uppercase', color: '#a5a2af' }}>Por ciclo de vida</span>,
                  disabled: true, onClick: () => {} },
                ...(filtros.etapa ? [{
                  label: 'Quitar el filtro de ciclo',
                  onClick: () => { setFiltros(f => ({ ...f, etapa: '' })); setMenuVistas(false); },
                }] : []),
                ...vivas.map(([k, l]) => ({
                  icon: <IcoEmbudo size={17} />,
                  label: <span style={{ display: 'flex', justifyContent: 'space-between', gap: 12, width: '100%' }}>
                    <span>{l}</span><span style={{ opacity: .55, fontVariantNumeric: 'tabular-nums' }}>{porEtapa[k]}</span>
                  </span>,
                  active: filtros.etapa === k,
                  /* Se abre la bandeja ANCHA al elegir un ciclo. Si
                     no, el ciclo se aplica ENCIMA de la bandeja
                     actual: estando en «No contestadas» (2 filas),
                     pedir Oportunidades daba 0 aunque el menú
                     anunciara 6. Quien elige «Oportunidades» quiere
                     las oportunidades, no la intersección. */
                  onClick: () => { setChipWa('abiertas'); setFiltros(f => ({ ...f, etapa: k })); setMenuVistas(false); },
                })),
              ];
            })(),
            // Y las vistas guardadas, con el conteo que trajo el viaje
            // único. Si todavía no llegan, se dice; una lista que
            // aparece a medias se lee como que no hay más.
            ...(vistasGuardadas === null ? [{ label: 'Cargando vistas…', disabled: true, onClick: () => {} }]
              : vistasGuardadas.map((x: any) => ({
                label: <span style={{ display: 'flex', justifyContent: 'space-between', gap: 12, width: '100%' }}>
                  <span>{x.emoji ? x.emoji + '  ' : ''}{x.nombre}</span>
                  {contVistas[x.id] != null ? <span style={{ color: '#8f8d98', fontVariantNumeric: 'tabular-nums' }}>{contVistas[x.id]}</span> : null}
                </span>,
                active: vistaActiva?.id === x.id,
                onClick: () => { setVistaActiva?.(x); setMenuVistas(false); },
              }))),
          ]}
        />

        {nuevoChat && <Suspense fallback={<Cargando texto="Abriendo…" alto={180} />}><NuevoChat lista={lista} api={api} telefono={typeof nuevoChat === 'string' ? nuevoChat : undefined} onAbrir={abrir} onClose={() => setNuevoChat(false)} /></Suspense>}
        {aviso && (
          <AvisoNuevo conv={aviso.conv} mas={aviso.mas} movil={true}
            onAbrir={() => { abrir(aviso.conv); setAviso(null); }} onCerrar={() => setAviso(null)} />
        )}
        <Sheet open={filtrosMobile} onClose={() => setFiltrosMobile(false)} title="Vistas y filtros" width={320}>
          <SidebarInbox counts={counts} filtros={filtros} setFiltros={filtrarYSalirDeCabina} yo={yo} tick={tick}
            cabina={cabina} onCabina={v => { setCabina(v); setActiva(null); setFiltrosMobile(false); }}
            vistaActiva={vistaActiva} onVista={v => { setVistaActiva(v); setFiltrosMobile(false); }} equipo={equipo} onGuardarVistaExterna={fn => { guardarVistaRef.current = fn; }} />
        </Sheet>
      </div>
    );
  }

  // ── Escritorio: 4 zonas + railito del detalle ──
  return (
    <div style={{ width: '100%' }}>
      <style>{CSS_INBOX}</style>
      <div style={{
        display: 'flex', background: '#fff', borderTop: `1px solid ${C.g200}`,
        overflow: 'hidden', height: '100dvh', minHeight: 480,
      }}>
        <Suspense fallback={null}>
        <Llamadas onAbrir={(id) => setActiva({ id, wa: id, email: null })} />
        </Suspense>
        <SidebarInbox counts={counts} filtros={filtros} setFiltros={filtrarYSalirDeCabina} yo={yo} tick={tick}
          cabina={cabina} onCabina={setCabina}
          vistaActiva={vistaActiva} onVista={setVistaActiva} equipo={equipo} onGuardarVistaExterna={fn => { guardarVistaRef.current = fn; }} />
        {cabina ? cabinaEl : (<>
        <div data-lista-wa style={{ display: 'contents' }}><Suspense fallback={<EsqueletoLista filas={9} alInstante />}><ListaConversaciones {...propsLista} /></Suspense></div>
        {activa ? (
          <Suspense fallback={<EsqueletoChat />}><Hilo hilo={hiloConCola} nuevosAlAbrir={nuevosAlAbrir} filaActiva={filaActiva} equipo={equipo} api={api} ancla={ancla}
            onVerDetalle={isCompact ? () => setDetalleMobile(true) : undefined} /></Suspense>
        ) : (
          <VacioHilo onNuevo={() => setNuevoChat(true)} total={totalLista} conFiltro={!!(vistaActiva || filtros.etapa || filtros.search || (filtrosAdHoc?.condiciones?.length))} onLimpiar={() => { setVistaActiva(null); setFiltrosAdHoc(null); setFiltros(f => ({ ...f, etapa: '', search: '', filtro: 'todas' })); }} />
        )}
        {/* ══ EL DETALLE SE PLIEGA (19-sep-2026) ═══════════════════════════
            Pedido del dueño: «que pueda igual colapsar esta sección, por si
            quiero hacer más grande la sección de conversación».

            Plegado deja una pestaña de 30 px con el mismo icono de la ficha:
            no desaparece —eso obligaría a buscar dónde volver a abrirlo— y esos
            330 px se los queda la conversación entera. Se recuerda en el
            navegador, porque quien trabaja leyendo hilos largos lo quiere
            cerrado SIEMPRE, no una vez. */}
        {!isCompact && (detallePlegado ? (
          <button onClick={() => setDetallePlegado(false)} title="Abrir la ficha del cliente" aria-label="Abrir la ficha del cliente"
            style={{ width: 30, flexShrink: 0, borderLeft: `1px solid ${C.g200}`, borderTop: 'none', borderRight: 'none', borderBottom: 'none',
              background: '#fff', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, paddingTop: 13, fontFamily: 'inherit' }}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden><path d="M15 6l-6 6 6 6" stroke={C.g400} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            <span style={{ writingMode: 'vertical-rl', fontSize: 10, fontWeight: 800, letterSpacing: '.08em', textTransform: 'uppercase', color: C.g400 }}>Ficha</span>
          </button>
        ) : (
          /* `flex: 0 1 auto` + `minWidth`: el detalle CEDE antes que la
             conversación cuando la ventana se estrecha. Antes era
             `flexShrink: 0` —intocable— así que el único que se apretaba era el
             hilo, justo al revés de lo que hay que proteger. */
          <div className="wa-scroll" style={{ width: L.detalle, flex: `0 1 ${L.detalle}px`, minWidth: L.detalleMin, borderLeft: `1px solid ${C.g200}`, overflowY: 'auto', background: '#fff', position: 'relative' }}>
            {/* El botón de ocultar vive DENTRO del panel, en su barra de
                pestañas: aquí flotaba encima de ellas y no se encontraba. */}
            {conv || filaActiva?.virtual ? <Suspense fallback={<EsqueletoPanel />}><PanelDetalle hilo={hilo} api={api} filaActiva={filaActiva} /></Suspense>
              : <div style={{ padding: 18, color: C.g400, fontSize: 12 }}>El detalle del cliente aparece aquí.</div>}
          </div>
        ))}
        </>)}
      </div>
      {isCompact && (
        <Sheet open={detalleMobile} onClose={() => setDetalleMobile(false)} title="Detalle del cliente" width={420}>
          {conv && <Suspense fallback={<EsqueletoPanel />}><PanelDetalle hilo={hilo} api={api} /></Suspense>}
        </Sheet>
      )}
      {nuevoChat && <Suspense fallback={<Cargando texto="Abriendo…" alto={180} />}><NuevoChat lista={lista} api={api} telefono={typeof nuevoChat === 'string' ? nuevoChat : undefined} onAbrir={abrir} onClose={() => setNuevoChat(false)} /></Suspense>}
      {aviso && (
        <AvisoNuevo conv={aviso.conv} mas={aviso.mas}
          onAbrir={() => { abrir(aviso.conv); setAviso(null); }} onCerrar={() => setAviso(null)} />
      )}
    </div>
  );
}

/** Empty state del hilo con atajos en <kbd> (portado). */
function VacioHilo({ onNuevo, total = -1, conFiltro = false, onLimpiar }: { onNuevo: () => void; total?: number; conFiltro?: boolean; onLimpiar?: () => void }) {
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key.toLowerCase() === 'n') onNuevo();
    };
    window.addEventListener('keydown', tecla); return () => window.removeEventListener('keydown', tecla);
  }, [onNuevo]);
  const kbd: React.CSSProperties = {
    background: '#F3F4F6', border: '1px solid #E5E7EB', borderRadius: 5, minWidth: 22, height: 20,
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700,
    color: C.g500, padding: '0 5px', fontFamily: 'inherit',
  };
  return (
    <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: C.g50, borderLeft: `1px solid ${C.g200}` }}>
      <div style={{
        width: 80, height: 80, borderRadius: 999, display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'linear-gradient(135deg, rgba(155,140,250,0.10), rgba(125,166,245,0.14))',
        border: '1.5px solid rgba(155,140,250,0.18)', fontSize: 30,
      }}>💬</div>
      {total === 0 ? (
        <>
          <p style={{ fontSize: 17, fontWeight: 600, letterSpacing: '-0.02em', margin: '14px 0 4px', color: C.g900 }}>
            {conFiltro ? 'Esta vista no tiene contactos' : 'Aún no hay conversaciones'}
          </p>
          <p style={{ fontSize: 12, color: C.g400, marginBottom: 14, maxWidth: 340, textAlign: 'center', lineHeight: 1.5 }}>
            {conFiltro ? 'Ningún contacto cumple los filtros de esta vista en este momento. Ajusta los filtros o vuelve a Todas.' : 'Cuando un cliente te escriba (o inicies un chat) aparecerá aquí.'}
          </p>
          {conFiltro && onLimpiar && (
            <button onClick={onLimpiar} style={{
              padding: '8px 16px', borderRadius: 8, border: 'none', cursor: 'pointer', fontFamily: 'inherit',
              background: '#9B8CFA', color: '#fff', fontSize: 12, fontWeight: 700,
            }}>Ver todas las conversaciones</button>
          )}
        </>
      ) : (
        <>
          <p style={{ fontSize: 17, fontWeight: 600, letterSpacing: '-0.02em', margin: '14px 0 4px', color: C.g900 }}>Ningún contacto seleccionado</p>
          <p style={{ fontSize: 12, color: C.g400, marginBottom: 14, maxWidth: 340, textAlign: 'center', lineHeight: 1.5 }}>
            {total > 0 ? `Elige uno de los ${total === 1 ? 'contactos' : total + ' contactos'} de la lista para ver su conversación y su información.` : 'Elige un contacto de la lista o empieza una conversación nueva.'}
          </p>
        </>
      )}
      <p style={{ display: 'flex', gap: 14, fontSize: 11, color: C.g500, marginTop: 4, flexWrap: 'wrap', justifyContent: 'center' }}>
        <span><span style={kbd}>⌘J</span>&nbsp; Siguiente sin responder</span>
        <span><span style={kbd}>⌘↓</span> <span style={kbd}>⌘↑</span>&nbsp; Moverse en la lista</span>
        <span><span style={kbd}>Esc</span>&nbsp; Cerrar el chat</span>
      </p>
    </div>
  );
}
