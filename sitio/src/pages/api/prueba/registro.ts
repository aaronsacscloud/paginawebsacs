// PRUEBA GRATIS AUTOMÁTICA · API pública del formulario /prueba-gratis.
//
//   POST /api/prueba/registro   (sin sesión; JSON)
//   {accion:'codigo', nombre, negocio, giro, whatsapp, correo, huella, origen, tiempo_llenado_ms}
//     → {ok:true, ficha, correo_enviado, whatsapp_enviado, vence_en} | {ok:false, motivo, mensaje, campo?}
//     (también es el REENVÍO: mismos WhatsApp y correo → misma solicitud, máx. 5)
//   {accion:'crear', ficha, codigo} → {ok:true, estado:'creada'|'creando'|'revision', entrar_url?, login_url?, password?}
//     SOLO el código del CORREO crea la cuenta; el de WhatsApp da {ok:false, motivo:'falta_correo'}.
//   {accion:'estado', ficha}        → {ok, listo, pasos:{sucursal, productos, axo}}
//
// Reenvía a la edge function `registro-prueba` de sacs5 (lib/prueba/registro.ts).
// El código y el secreto NUNCA salen hacia el navegador. El middleware no la
// gatea (no cuelga de /api/crm ni de los prefijos admin) y como es JSON el
// candado CSRF de formularios tampoco aplica; su candado propio es el límite
// por IP de aquí más el de sacs5.
import type { APIRoute } from 'astro';
import {
  config, ipDe, ubicacionDe, limiteLocal, llamarSacs5, firmarFicha, leerFicha, generarPassword,
  normalizarEstado, limpio, correoValido, type Ctx,
} from '../../../lib/prueba/registro';
import { telefonoWhatsApp } from '../../../lib/telefono';
import { resolverAtribucion } from '../../../lib/atribucion-marketing';
import { WHATSAPP_NUMBER } from '../../../lib/whatsapp';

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
    case 'codigo': return { mensaje: 'El código no es correcto. Revisa el que te llegó a tu correo e intenta otra vez.' };
    case 'falta_correo': return { mensaje: 'Ese es el código de WhatsApp: tu número quedó confirmado. Para crear tu cuenta escribe el código que te llegó a tu correo.' };
    case 'vencido': return { mensaje: 'Tu código ya venció o se acabaron los intentos. Pide uno nuevo con «Reenviar código».' };
    case 'revision': return {
      mensaje: 'Ya tenemos tu solicitud. Fernanda de ventas te escribe en unos minutos para activar tu prueba.',
      accion: { texto: 'Escribir por WhatsApp', url: WA_VENTAS('Hola, me registré para la prueba gratis de Sacs.') },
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

  if (!['codigo', 'crear', 'estado'].includes(accion)) return error('datos', 'Acción desconocida.', 400);
  if (limiteLocal(ctx.ip, accion)) return error('limite', null, 429);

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

    const r = await llamarSacs5({
      accion: 'codigo', nombre, negocio, giro, whatsapp, correo, huella, origen,
      tiempo_llenado_ms: tiempo, canal_codigo: 'pagina',
    }, ctx);

    const datos = {
      nombre, negocio, giro, whatsapp, correo, huella, origen, ip: ctx.ip, ua: ctx.ua, ref,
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

    // Dos códigos: el del CORREO lo manda sacs5 (y es el único que crea la cuenta);
    // el de WhatsApp vuelve en `codigo` y lo manda la página con su plantilla. Es
    // una señal extra (confirma el número), no un requisito para entrar. Sin
    // plantilla aprobada simplemente no sale: NO se manda por correo, porque ese
    // código no crea la cuenta y confundiría al cliente.
    let contactId: string | null = null;
    const correoEnviado = r.correo_enviado !== false;
    let whatsappEnviado = cfg.simulado && !!r.codigo;
    if (cfg.escribirCrm) {
      const m = await crm();
      const c = await m.asegurarContacto(datos);
      contactId = c?.contactId || null;
      if (r.codigo) whatsappEnviado = await m.codigoPorWhatsApp(whatsapp, String(r.codigo));
    }
    // El correo es lo único que crea la cuenta: si no salió, no hay forma de seguir sola.
    if (!correoEnviado) return error('envio');

    const ficha = firmarFicha({
      v: String(r.verificacion_id), c: contactId, n: nombre, g: negocio, gi: giro, t: whatsapp, e: correo,
      x: Date.now() + 2 * 3_600_000,
    });
    return json({
      ok: true, ficha, vence_en: r.vence_en || null,
      correo_enviado: correoEnviado, whatsapp_enviado: whatsappEnviado,
      ...(cfg.simulado ? { simulado: true } : {}),
    });
  }

  // Los pasos 2 y 3 necesitan la ficha firmada del paso 1.
  const ficha = leerFicha(b.ficha);
  if (!ficha) return error('vencido');

  // ── Paso 2: código → crear la cuenta ────────────────────────────────────
  if (accion === 'crear') {
    const codigo = String(b.codigo || '').replace(/\D/g, '');
    if (codigo.length !== 6) return error('codigo', 'El código tiene 6 números.');
    const password = generarPassword();
    const r = await llamarSacs5({ accion: 'crear', verificacion_id: ficha.v, codigo, password }, ctx, 120_000);
    if (!r?.ok) {
      const motivo = String(r?.motivo || 'servicio');
      if (motivo === 'falta_correo' && cfg.escribirCrm && ficha.c) await (await crm()).whatsappVerificado(ficha.c);
      return error(motivo, r?.mensaje, 200, {
        ...(r?.intentos_restantes != null ? { intentos_restantes: Number(r.intentos_restantes) } : {}),
        ...(r?.intentos_agotados ? { intentos_agotados: true } : {}),
        ...(r?.campo ? { campo: String(r.campo) } : {}),
        ...(motivo === 'falta_correo' ? { whatsapp_verificado: true } : {}),
      });
    }

    const datos = { nombre: ficha.n, negocio: ficha.g, whatsapp: ficha.t, correo: ficha.e };
    if (r.estado === 'revision') {
      if (cfg.escribirCrm) await (await crm()).pruebaEnRevision(ficha.c, datos, String(r.motivo || r.mensaje || 'revisión antifraude'), 'crear');
      return json({ ok: true, estado: 'revision' });
    }

    const slug = String(r.tenant_slug || '');
    const loginUrl = String(r.login_url || LOGIN_SACS5);
    const magic = r.acceso?.magic_link ? String(r.acceso.magic_link) : null;
    if (cfg.escribirCrm && ficha.c && slug) await (await crm()).pruebaCreada(ficha.c, slug, { vence: r.prueba_fin || r.vence || null });

    // Sin enlace mágico, la contraseña se le muestra una vez y se le manda por correo.
    let mostrarPassword: string | null = null;
    if (!magic) {
      mostrarPassword = password;
      if (cfg.escribirCrm) await (await crm()).accesoPorCorreo(ficha.e, ficha.n, loginUrl, password);
    }
    // 'creando' = la cuenta ya existe y los productos se siembran en segundo plano:
    // la página sigue consultando `estado` hasta 'creada' y entonces muestra el botón.
    return json({
      ok: true, estado: r.estado === 'creando' ? 'creando' : 'creada', tenant_slug: slug || null,
      entrar_url: magic || loginUrl, login_url: loginUrl, correo: ficha.e,
      ...(mostrarPassword ? { password: mostrarPassword } : {}),
    });
  }

  // ── Paso 3: avance de la creación ───────────────────────────────────────
  const r = await llamarSacs5({ accion: 'estado', verificacion_id: ficha.v }, ctx, 10_000);
  return json(normalizarEstado(r));
};
