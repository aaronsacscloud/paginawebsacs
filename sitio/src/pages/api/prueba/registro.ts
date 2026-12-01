// PRUEBA GRATIS AUTOMÁTICA · API pública del formulario /prueba-gratis.
//
//   POST /api/prueba/registro   (sin sesión; JSON)
//   {accion:'codigo', nombre, negocio, giro, whatsapp, correo, huella, origen, tiempo_llenado_ms, axo_whatsapp}
//     → {ok:true, ficha, correo_enviado, whatsapp_disponible, whatsapp_enviado, vence_en} | {ok:false, motivo, mensaje, campo?}
//     (también es el REENVÍO: mismos WhatsApp y correo → misma solicitud, máx. 5). El código va al CORREO; el de WhatsApp
//     queda CIFRADO en la ficha y sale solo si la persona toca «Mejor mándamelo por WhatsApp» (o si el correo no salió).
//   {accion:'whatsapp', ficha}      → {ok, whatsapp_enviado}  manda el código de WhatsApp (plantilla codigo_prueba_sacs)
//   {accion:'crear', ficha, codigo} → {ok:true, estado:'creada'|'creando'|'revision', entrar_url?, login_url?, password?,
//     correo_por_confirmar?}  Cualquiera de los dos códigos crea la cuenta (Aaron 30-nov); con el de WhatsApp el correo
//     queda por confirmar (sacs5 le manda «Confirma tu correo»; sin confirmarlo no contrata).
//   {accion:'confirmar', r, t}      → enlace «Confirmar mi correo» (/prueba-gratis/confirmar?r=…&t=…), tras un toque:
//     {ok, estado, entrar_url?, nombre?, ya_confirmado} | {ok:false, motivo:'enlace_invalido'|'vencido'|'liberado'…}
//   {accion:'estado', ficha}        → {ok, listo, pasos:{sucursal, productos, axo}}
//   {accion:'saludo', r}            → {ok, nombre?}  solo el primer nombre para «Hola …, confirma»; NO crea nada
//   {accion:'continuar', r, c}      → lo mismo que 'crear' + {ficha, nombre, negocio, giro}
//     (la página lo llama solo cuando la persona toca «Crear mi cuenta»: los escáneres de correo abren enlaces)
//     ENLACE DEL CORREO (/prueba-gratis/continuar?r=…&c=…): la persona cerró la ventana o abrió el
//     correo en otro equipo. No hay ficha del navegador: el par solicitud + código del correo ya
//     prueba que el correo es suyo (es lo mismo que escribir el código). Mismo límite por IP que
//     'crear'. Si venció → {motivo:'vencido', prefill?} para pedir otro código con sus datos; si la
//     cuenta ya estaba creada → {motivo:'ya_creada'}; si pidió otro código → {motivo:'enlace_viejo'}.
//
// Reenvía a la edge function `registro-prueba` de sacs5 (lib/prueba/registro.ts).
// El código y el secreto NUNCA salen hacia el navegador. El middleware no la
// gatea (no cuelga de /api/crm ni de los prefijos admin) y como es JSON el
// candado CSRF de formularios tampoco aplica; su candado propio es el límite
// por IP de aquí más el de sacs5.
import type { APIRoute } from 'astro';
import {
  config, ipDe, ubicacionDe, limiteLocal, llamarSacs5, firmarFicha, leerFicha, generarPassword,
  normalizarEstado, limpio, correoValido, consentimientoAxo, verificacionValida, datosSimulados, cifrarCodigo, descifrarCodigo,
  type Ctx, type Ficha,
} from '../../../lib/prueba/registro';
import { telefonoWhatsApp } from '../../../lib/telefono';
import { resolverAtribucion } from '../../../lib/atribucion-marketing';
import { WHATSAPP_NUMBER } from '../../../lib/whatsapp';
import { anotarDestino, destinoDe, destinoParaSacs5 } from '../../../lib/prueba/dispositivo';

export const prerender = false;

const json = (o: any, s = 200) => new Response(JSON.stringify(o), {
  status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
});

const WA_VENTAS = (txt: string) => `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(txt)}`;
const LOGIN_SACS5 = 'https://sacs5.sacscloud.com';

/** Lo que ve el cliente por cada `motivo` de sacs5: sin tecnicismos y con salida. */
function mensajeAmable(motivo: string, mensaje?: string | null) {
  switch (motivo) {
    case 'datos': return { mensaje: mensaje || 'Revisa tus datos: algo no quedó bien escrito.' };
    case 'limite': return {
      mensaje: 'Ya recibimos varios intentos desde tu conexión o ya te mandamos varios códigos. Escríbele a Fernanda de ventas y te activa tu prueba en unos minutos.',
      accion: { texto: 'Escribir por WhatsApp', url: WA_VENTAS('Hola, quiero activar mi prueba gratis de Sacs.') },
    };
    case 'ya_tuvo_prueba': return {
      mensaje: 'Tu negocio ya tuvo su prueba gratis. Fernanda de ventas te ayuda a retomarla o a contratar.',
      accion: { texto: 'Hablar con Fernanda', url: WA_VENTAS('Hola, ya tuve mi prueba gratis de Sacs y quiero retomarla.') },
    };
    case 'ya_tiene_cuenta': return {
      mensaje: 'Ese correo ya tiene una cuenta de Sacs. Entra con tu usuario o recupera tu contraseña.',
      accion: { texto: 'Entrar a mi cuenta', url: LOGIN_SACS5 },
    };
    case 'codigo': return { mensaje: 'El código no es correcto. Revisa el que te llegó e intenta otra vez.' };
    case 'falta_correo': return { mensaje: 'Ese es el código de WhatsApp: tu número quedó confirmado. Para crear tu cuenta escribe el código que te llegó a tu correo.' };
    case 'vencido': return { mensaje: 'Tu código ya venció o se acabaron los intentos. Pide uno nuevo con «Reenviar código».' };
    // Solo por el enlace del correo:
    case 'enlace_vencido': return {
      mensaje: 'Los enlaces del correo duran 10 minutos. Pide un código nuevo y te llega otro correo al momento.',
      accion: { texto: 'Pedir un código nuevo', url: '/prueba-gratis' },
    };
    case 'enlace_viejo': return {
      mensaje: 'Este enlace ya no sirve porque después pediste un código nuevo. Abre el correo más reciente que te mandamos, o pide otro código.',
      accion: { texto: 'Pedir un código nuevo', url: '/prueba-gratis' },
    };
    case 'enlace_invalido': return {
      mensaje: 'Este enlace está incompleto. Ábrelo directo desde el correo o pide un código nuevo.',
      accion: { texto: 'Pedir un código nuevo', url: '/prueba-gratis' },
    };
    case 'ya_creada': return {
      mensaje: 'Tu cuenta ya está creada. Entra con tu correo; si no tienes contraseña, toca «¿Olvidaste tu contraseña?» y te llega una al momento.',
      accion: { texto: 'Entrar a mi cuenta', url: LOGIN_SACS5 },
    };
    case 'revision': return {
      mensaje: 'Ya tenemos tu solicitud. Fernanda de ventas te escribe en unos minutos para activar tu prueba.',
      accion: { texto: 'Escribir por WhatsApp', url: WA_VENTAS('Hola, me registré para la prueba gratis de Sacs.') },
    };
    // Solo por el enlace «Confirmar mi correo»:
    case 'enlace_invalido_confirmar': return {
      mensaje: 'Este enlace está incompleto o ya no es el más reciente. Ábrelo directo desde el correo «Confirma tu correo».',
      accion: { texto: 'Escribir por WhatsApp', url: WA_VENTAS('Hola, no pude confirmar mi correo de la prueba gratis de Sacs.') },
    };
    case 'vencido_confirmar': return {
      mensaje: 'Este enlace ya venció. Escríbele a Fernanda y te manda otro.',
      accion: { texto: 'Escribir por WhatsApp', url: WA_VENTAS('Hola, mi enlace para confirmar mi correo de Sacs venció.') },
    };
    case 'liberado': return {
      mensaje: 'Este correo ya se usó para crear otra cuenta de Sacs. Escríbele a Fernanda y te ayuda.',
      accion: { texto: 'Escribir por WhatsApp', url: WA_VENTAS('Hola, quiero ayuda con mi prueba gratis de Sacs.') },
    };
    case 'whatsapp_no_salio': return {
      mensaje: 'No pudimos mandarte el código por WhatsApp. Usa el que te llegó a tu correo o escríbele a Fernanda.',
      accion: { texto: 'Escribir por WhatsApp', url: WA_VENTAS('Hola, quiero activar mi prueba gratis de Sacs.') },
    };
    case 'envio': return {
      mensaje: 'No pudimos mandarte el código. Escríbele a Fernanda de ventas y te activa tu prueba.',
      accion: { texto: 'Escribir por WhatsApp', url: WA_VENTAS('Hola, quiero activar mi prueba gratis de Sacs.') },
    };
    default: return {
      mensaje: mensaje || 'No pudimos completar el registro. Intenta de nuevo en un momento.',
      accion: { texto: 'Escribir por WhatsApp', url: WA_VENTAS('Hola, quiero activar mi prueba gratis de Sacs.') },
    };
  }
}

const error = (motivo: string, mensaje?: string | null, s = 200, extra: Record<string, any> = {}) =>
  json({ ok: false, motivo, ...mensajeAmable(motivo, mensaje), ...extra }, s);

// Solo se cargan Supabase/Kapso/SendGrid cuando de verdad se va a escribir.
const crm = () => import('../../../lib/prueba/crm');

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const cfg = config();
  if (!cfg.auto) return error('servicio', 'El registro automático no está activo.', 404);

  let b: any;
  try { b = await request.json(); } catch { return error('datos', 'Solicitud inválida.', 400); }
  const accion = String(b?.accion || '');
  let ipFallback: string | null = null;
  try { ipFallback = clientAddress; } catch { /* en dev puede no existir */ }
  const ctx: Ctx = { ip: ipDe(request, ipFallback), ua: request.headers.get('user-agent') || '', ...ubicacionDe(request) };
  // Prueba gratis en el teléfono: teléfono → la app del teléfono; tableta y computadora → la web (PRUEBA_MOVIL_REDIRECT).
  anotarDestino(ctx, destinoDe(request, b?.dispositivo));

  if (!['codigo', 'crear', 'estado', 'continuar', 'saludo', 'whatsapp', 'confirmar'].includes(accion)) return error('datos', 'Acción desconocida.', 400);
  // `continuar` (enlace del correo) y `confirmar` (enlace «Confirmar mi correo») comparten la ventana de `crear`. `saludo` solo lee.
  if (limiteLocal(ctx.ip, accion === 'continuar' || accion === 'confirmar' ? 'crear' : accion === 'saludo' ? 'estado' : accion)) return error('limite', null, 429);

  // ── Enlace «Confirmar mi correo» (entró solo con WhatsApp), tras el toque ──
  if (accion === 'confirmar') {
    const r = String(b.r || '').trim();
    const tok = String(b.t || '').trim().toLowerCase();
    if (!verificacionValida(r) || !/^[0-9a-f]{64}$/.test(tok)) return error('enlace_invalido_confirmar');
    const s = await llamarSacs5({ accion: 'confirmar_correo', verificacion_id: r, token: tok }, ctx, 20_000);
    if (!s?.ok) {
      const m = String(s?.motivo || 'servicio');
      return error(m === 'enlace_invalido' ? 'enlace_invalido_confirmar' : m === 'vencido' ? 'vencido_confirmar' : m, s?.mensaje,
        200, cfg.simulado ? { simulado: true } : {});
    }
    if (cfg.escribirCrm) {
      const c = await (await crm()).contactoDeVerificacion(r, s.correo ? String(s.correo) : null);
      if (c?.contactId) await (await crm()).correoConfirmado(c.contactId);
    }
    const magic = s.acceso?.magic_link ? String(s.acceso.magic_link) : null;
    return json({
      ok: true, estado: String(s.estado || 'creada'), ya_confirmado: !!s.ya_confirmado,
      entrar_url: magic || String(s.login_url || LOGIN_SACS5), con_enlace: !!magic,
      nombre: primerNombre(String(s.nombre || '')), correo: s.correo ? String(s.correo) : null,
      ...(cfg.simulado ? { simulado: true } : {}),
    });
  }

  // ── Enlace del correo, antes del toque: solo el primer nombre para saludar ──
  if (accion === 'saludo') {
    const r = String(b.r || '').trim();
    if (!verificacionValida(r)) return json({ ok: false });
    const c = cfg.escribirCrm ? await (await crm()).contactoDeVerificacion(r) : null;
    const sim = cfg.simulado ? datosSimulados(r) : null;
    const nombre = primerNombre(c?.nombre || sim?.nombre || '');
    return json({ ok: true, ...(nombre ? { nombre } : {}), ...(cfg.simulado ? { simulado: true } : {}) });
  }

  // ── Paso 1: datos → código ──────────────────────────────────────────────
  if (accion === 'codigo') {
    // Trampa para bots: un campo oculto que una persona nunca llena.
    if (limpio(b.empresa_web)) return error('datos', 'Revisa tus datos.');

    const nombre = limpio(b.nombre, 80);
    const negocio = limpio(b.negocio, 80);
    const giro = limpio(b.giro, 60);
    const correo = limpio(b.correo, 120).toLowerCase();
    const whatsapp = telefonoWhatsApp(limpio(b.whatsapp, 30));
    if (nombre.length < 2) return error('datos', 'Escribe tu nombre.');
    if (negocio.length < 2) return error('datos', 'Escribe el nombre de tu negocio.');
    if (!giro) return error('datos', 'Elige el giro de tu negocio.');
    if (!whatsapp) return error('datos', 'Revisa tu número de WhatsApp: deben ser 10 dígitos.');
    if (!correoValido(correo)) return error('datos', 'Revisa tu correo.');

    if (cfg.escribirCrm && await (await crm()).limiteEnCrm(ctx.ip)) return error('limite', null, 429);

    const h = b.huella || {};
    const huella = {
      dispositivo_id: limpio(h.dispositivo_id, 64), idioma: limpio(h.idioma, 20),
      zona: limpio(h.zona, 60), pantalla: limpio(h.pantalla, 20),
    };
    const o = b.origen || {};
    const ref = limpio(o.ref, 60) || null;
    const origen = {
      pagina: limpio(o.pagina, 300), referrer: limpio(o.referrer, 300),
      utm_source: limpio(o.utm_source, 100) || null, utm_medium: limpio(o.utm_medium, 100) || null,
      utm_campaign: limpio(o.utm_campaign, 150) || null, ...(ref ? { ref } : {}),
    };
    const tiempo = Math.max(0, Math.min(Number(b.tiempo_llenado_ms) || 0, 3_600_000));
    // SOP-158532 · Guía de 7 días con AXO: la casilla «Quiero que AXO me guíe por WhatsApp» (marcada por omisión). Solo con
    // `true` sacs5 liga este WhatsApp a la cuenta en el número de AXO; cualquier otro valor cuenta como «no».
    const axoWhatsapp = consentimientoAxo(b.axo_whatsapp);

    const r = await llamarSacs5({
      accion: 'codigo', nombre, negocio, giro, whatsapp, correo, huella, origen,
      tiempo_llenado_ms: tiempo, canal_codigo: 'pagina', axo_whatsapp: axoWhatsapp,
    }, ctx);

    const datos = {
      nombre, negocio, giro, whatsapp, correo, huella, origen, ip: ctx.ip, ua: ctx.ua, ref,
      verificacionId: r?.verificacion_id ? String(r.verificacion_id) : null,
      atribucion: resolverAtribucion(request, { utm_source: origen.utm_source, utm_medium: origen.utm_medium, utm_campaign: origen.utm_campaign }),
      request,
    };

    if (!r?.ok) {
      const motivo = String(r?.motivo || 'servicio');
      // Aunque no pase, es un lead que levantó la mano: se registra (menos límite y datos).
      if (cfg.escribirCrm && ['revision', 'ya_tuvo_prueba'].includes(motivo)) {
        const m = await crm();
        const c = await m.asegurarContacto(datos, motivo);
        if (motivo === 'revision') await m.pruebaEnRevision(c?.contactId || null, datos, String(r?.mensaje || motivo), 'codigo');
      }
      if (motivo === 'revision') return json({ ok: true, estado: 'revision' });
      return error(motivo, r?.mensaje, 200, r?.campo ? { campo: String(r.campo) } : {});
    }

    // Dos códigos y DOS opciones (Aaron, 30-nov): el del CORREO lo manda sacs5 siempre; el de WhatsApp vuelve en `codigo`
    // y NO se manda solo: queda cifrado en la ficha y sale cuando la persona toca «Mejor mándamelo por WhatsApp» (acción
    // `whatsapp`, plantilla codigo_prueba_sacs). Cualquiera de los dos crea la cuenta. Si el correo no salió, se manda el de
    // WhatsApp de una vez para que pueda seguir.
    let contactId: string | null = null;
    const correoEnviado = r.correo_enviado !== false;
    const codigoWa = r.codigo ? String(r.codigo) : '';
    let whatsappEnviado = false;
    if (cfg.escribirCrm) {
      const m = await crm();
      const c = await m.asegurarContacto(datos);
      contactId = c?.contactId || null;
      if (!correoEnviado && codigoWa) whatsappEnviado = await m.codigoPorWhatsApp(whatsapp, codigoWa);
    } else if (cfg.simulado && !correoEnviado && codigoWa) whatsappEnviado = true;
    // Sin correo ni WhatsApp no hay forma de seguir sola.
    if (!correoEnviado && !whatsappEnviado) return error('envio');

    const ficha = firmarFicha({
      v: String(r.verificacion_id), c: contactId, n: nombre, g: negocio, gi: giro, t: whatsapp, e: correo,
      x: Date.now() + 2 * 3_600_000, ...(codigoWa ? { w: cifrarCodigo(codigoWa) } : {}),
    });
    return json({
      ok: true, ficha, vence_en: r.vence_en || null,
      correo_enviado: correoEnviado, whatsapp_enviado: whatsappEnviado, whatsapp_disponible: !!codigoWa,
      ...(cfg.simulado ? { simulado: true } : {}),
    });
  }

  // ── Enlace del correo: r + c, sin ficha ─────────────────────────────────
  if (accion === 'continuar') {
    const r = String(b.r || '').trim();
    const codigo = String(b.c || '').replace(/\D/g, '');
    if (!verificacionValida(r) || codigo.length !== 6) return error('enlace_invalido');
    return await crearCuenta(r, codigo, null, ctx, cfg, true);
  }

  // Los pasos 2 y 3 necesitan la ficha firmada del paso 1.
  const ficha = leerFicha(b.ficha);
  if (!ficha) return error('vencido');

  // ── Paso 2: «Mejor mándamelo por WhatsApp» ──────────────────────────────
  if (accion === 'whatsapp') {
    const cod = descifrarCodigo(ficha.w);
    if (!cod) return error('whatsapp_no_salio');
    const enviado = cfg.simulado ? true : cfg.escribirCrm ? await (await crm()).codigoPorWhatsApp(ficha.t, cod) : false;
    if (!enviado) return error('whatsapp_no_salio');
    return json({ ok: true, whatsapp_enviado: true, ...(cfg.simulado ? { simulado: true } : {}) });
  }

  // ── Paso 2: código → crear la cuenta ────────────────────────────────────
  if (accion === 'crear') {
    const codigo = String(b.codigo || '').replace(/\D/g, '');
    if (codigo.length !== 6) return error('codigo', 'El código tiene 6 números.');
    return await crearCuenta(ficha.v, codigo, ficha, ctx, cfg, false);
  }

  // ── Paso 3: avance de la creación ───────────────────────────────────────
  const r = await llamarSacs5({ accion: 'estado', verificacion_id: ficha.v }, ctx, 10_000);
  return json(normalizarEstado(r));
};

const primerNombre = (n: string) => {
  const p = (n || '').trim().split(/\s+/)[0] || '';
  const base = p === p.toLowerCase() || p === p.toUpperCase() ? p.toLowerCase() : p;
  return base.charAt(0).toUpperCase() + base.slice(1);
};

/**
 * `crear` en sacs5 y lo que sigue (CRM, enlace mágico o contraseña). Lo usan el paso 2 (con la ficha del
 * navegador) y el enlace del correo (`desdeEnlace`, sin ficha: el contacto se busca por la solicitud y, al
 * terminar, se firma una ficha nueva para que el navegador siga el avance con `estado`).
 */
async function crearCuenta(
  verificacionId: string, codigo: string, ficha: Ficha | null, ctx: Ctx, cfg: ReturnType<typeof config>, desdeEnlace: boolean,
): Promise<Response> {
  const password = generarPassword();
  const r = await llamarSacs5({ accion: 'crear', verificacion_id: verificacionId, codigo, password, ...destinoParaSacs5(ctx) }, ctx, 120_000);

  // Por el enlace: quién es (CRM por la solicitud; en simulado, el simulador; si no, lo que diga sacs5).
  let quien: { contactId: string | null; nombre: string; negocio: string; giro: string; whatsapp: string; correo: string } | null = ficha
    ? { contactId: ficha.c, nombre: ficha.n, negocio: ficha.g, giro: ficha.gi, whatsapp: ficha.t, correo: ficha.e }
    : null;
  if (!quien) {
    const deCrm = cfg.escribirCrm ? await (await crm()).contactoDeVerificacion(verificacionId, r?.correo ? String(r.correo) : null) : null;
    const sim = cfg.simulado ? datosSimulados(verificacionId) : null;
    const base = deCrm || (sim ? { contactId: null, ...sim } : null);
    quien = {
      contactId: base?.contactId || null,
      nombre: base?.nombre || (r?.nombre ? String(r.nombre) : ''),
      negocio: base?.negocio || '',
      giro: base?.giro || '',
      whatsapp: base?.whatsapp || '',
      correo: base?.correo || (r?.correo ? String(r.correo) : ''),
    };
  }

  if (!r?.ok) {
    let motivo = String(r?.motivo || 'servicio');
    if (desdeEnlace) {
      if (motivo === 'vencido') {
        // ¿Venció porque la cuenta ya se creó (pasó la ventana de 15 min)? Entonces solo falta entrar.
        const est = await llamarSacs5({ accion: 'estado', verificacion_id: verificacionId }, ctx, 10_000);
        if (est?.ok && est.estado === 'creada') return error('ya_creada');
        if (est?.ok && est.estado === 'revision') return json({ ok: true, estado: 'revision' });
        // Con sus datos se rellena el formulario para pedir otro código en un toque (no si agotó intentos).
        const prefill = !r?.intentos_agotados && quien.correo
          ? { nombre: quien.nombre, negocio: quien.negocio, giro: quien.giro, whatsapp: quien.whatsapp, correo: quien.correo }
          : null;
        return error('enlace_vencido', null, 200, prefill ? { prefill } : {});
      }
      if (motivo === 'codigo') motivo = 'enlace_viejo';
      return error(motivo, r?.mensaje);
    }
    // (falta_correo ya no existe en sacs5 desde 20270501579500; se deja por si llega de una versión anterior)
    if (motivo === 'falta_correo' && cfg.escribirCrm && quien.contactId) await (await crm()).whatsappVerificado(quien.contactId);
    return error(motivo, r?.mensaje, 200, {
      ...(r?.intentos_restantes != null ? { intentos_restantes: Number(r.intentos_restantes) } : {}),
      ...(r?.intentos_agotados ? { intentos_agotados: true } : {}),
      ...(r?.campo ? { campo: String(r.campo) } : {}),
      ...(motivo === 'falta_correo' ? { whatsapp_verificado: true } : {}),
    });
  }

  const datos = { nombre: quien.nombre, negocio: quien.negocio, whatsapp: quien.whatsapp, correo: quien.correo };
  if (r.estado === 'revision') {
    if (cfg.escribirCrm && quien.contactId && r.canal === 'whatsapp') await (await crm()).whatsappVerificado(quien.contactId);
    if (cfg.escribirCrm) await (await crm()).pruebaEnRevision(quien.contactId, datos, String(r.motivo || r.mensaje || 'revisión antifraude'), 'crear');
    return json({ ok: true, estado: 'revision' });
  }

  const slug = String(r.tenant_slug || '');
  const loginUrl = String(r.login_url || LOGIN_SACS5);
  const magic = r.acceso?.magic_link ? String(r.acceso.magic_link) : null;
  // Entró con el código de WhatsApp: su correo queda por confirmar (sacs5 ya le mandó «Confirma tu correo»).
  const porConfirmar = r.canal === 'whatsapp' && r.correo_por_confirmar !== false;
  if (cfg.escribirCrm && quien.contactId && slug) await (await crm()).pruebaCreada(quien.contactId, slug, { vence: r.prueba_fin || r.vence || null });
  if (cfg.escribirCrm && quien.contactId && r.canal === 'whatsapp') await (await crm()).whatsappVerificado(quien.contactId);

  // Sin enlace mágico, la contraseña se le muestra una vez y se le manda por correo. Con el correo por confirmar no:
  // sacs5 no deja entrar con contraseña hasta confirmarlo (entra con el enlace de «Confirma tu correo»).
  let mostrarPassword: string | null = null;
  if (!magic && !porConfirmar) {
    mostrarPassword = password;
    if (cfg.escribirCrm && quien.correo) await (await crm()).accesoPorCorreo(quien.correo, quien.nombre, loginUrl, password);
  }
  // 'creando' = la cuenta ya existe y los productos se siembran en segundo plano:
  // la página sigue consultando `estado` hasta 'creada' y entonces muestra el botón.
  return json({
    ok: true, estado: r.estado === 'creando' ? 'creando' : 'creada', tenant_slug: slug || null,
    entrar_url: magic || loginUrl, login_url: loginUrl, correo: quien.correo,
    ...(destinoParaSacs5(ctx).destino ? { destino: 'movil' } : {}),
    ...(porConfirmar ? { correo_por_confirmar: true, con_enlace: !!magic } : {}),
    ...(mostrarPassword ? { password: mostrarPassword } : {}),
    ...(desdeEnlace ? {
      // Ficha nueva para seguir el avance con `estado`, y lo justo para saludarlo.
      ficha: firmarFicha({
        v: verificacionId, c: quien.contactId, n: quien.nombre, g: quien.negocio, gi: quien.giro, t: quien.whatsapp, e: quien.correo,
        x: Date.now() + 2 * 3_600_000,
      }),
      nombre: primerNombre(quien.nombre), negocio: quien.negocio, giro: quien.giro,
      ...(cfg.simulado ? { simulado: true } : {}),
    } : {}),
  });
}
