// PRUEBA GRATIS AUTOMÁTICA · API pública del formulario /prueba-gratis.
//
//   POST /api/prueba/registro   (sin sesión; JSON)
//   {accion:'codigo', nombre, negocio, giro, whatsapp, correo, huella, origen, tiempo_llenado_ms, via?:'whatsapp'|'correo'}
//     → {ok:true, ficha, via, destino, vence_en} | {ok:false, motivo, mensaje}
//   {accion:'crear', ficha, codigo} → {ok:true, estado:'creada'|'revision', entrar_url?, login_url?, password?}
//   {accion:'estado', ficha}        → {ok, listo, pasos:{sucursal, productos, axo}}
//
// Reenvía a la edge function `registro-prueba` de sacs5 (lib/prueba/registro.ts).
// El código y el secreto NUNCA salen hacia el navegador. El middleware no la
// gatea (no cuelga de /api/crm ni de los prefijos admin) y como es JSON el
// candado CSRF de formularios tampoco aplica; su candado propio es el límite
// por IP de aquí más el de sacs5.
import type { APIRoute } from 'astro';
import {
  config, ipDe, limiteLocal, llamarSacs5, firmarFicha, leerFicha, generarPassword,
  normalizarEstado, limpio, correoValido, mascaraTel, mascaraCorreo, type Ctx,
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
      mensaje: 'Hoy ya recibimos varios registros desde tu conexión. Escríbele a Fernanda de ventas y te activa tu prueba en unos minutos.',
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
    case 'codigo': return { mensaje: mensaje || 'El código no es correcto. Revísalo e intenta otra vez.' };
    case 'vencido': return { mensaje: 'Tu código ya venció. Pide uno nuevo.' };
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

const error = (motivo: string, mensaje?: string | null, s = 200) => json({ ok: false, motivo, ...mensajeAmable(motivo, mensaje) }, s);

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
  const ctx: Ctx = { ip: ipDe(request, ipFallback), ua: request.headers.get('user-agent') || '' };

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
      if (cfg.escribirCrm && ['revision', 'ya_tuvo_prueba', 'ya_tiene_cuenta'].includes(motivo)) {
        const m = await crm();
        const c = await m.asegurarContacto(datos, motivo);
        if (motivo === 'revision') await m.pruebaEnRevision(c?.contactId || null, datos, String(r?.mensaje || motivo), 'codigo');
      }
      if (motivo === 'revision') return json({ ok: true, estado: 'revision' });
      return error(motivo, r?.mensaje);
    }

    let contactId: string | null = null;
    let via: 'whatsapp' | 'correo' = b.via === 'correo' ? 'correo' : 'whatsapp';
    if (cfg.escribirCrm) {
      const m = await crm();
      const c = await m.asegurarContacto(datos);
      contactId = c?.contactId || null;
      if (r.codigo) {
        const codigo = String(r.codigo);
        let salio = false;
        if (via === 'whatsapp') salio = await m.codigoPorWhatsApp(whatsapp, codigo);
        // Sin plantilla aprobada (o si WhatsApp falla) cae a correo.
        if (!salio) { via = 'correo'; salio = await m.codigoPorCorreo(correo, nombre, codigo); }
        if (!salio) return error('envio');
      }
      // Sin `codigo` en la respuesta, sacs5 lo mandó por su cuenta.
    }

    const ficha = firmarFicha({
      v: String(r.verificacion_id), c: contactId, n: nombre, g: negocio, gi: giro, t: whatsapp, e: correo,
      x: Date.now() + 2 * 3_600_000,
    });
    return json({
      ok: true, ficha, via, vence_en: r.vence_en || null,
      destino: via === 'whatsapp' ? mascaraTel(whatsapp) : mascaraCorreo(correo),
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
    if (!r?.ok) return error(String(r?.motivo || 'servicio'), r?.mensaje);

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
    return json({
      ok: true, estado: 'creada', tenant_slug: slug || null,
      entrar_url: magic || loginUrl, login_url: loginUrl, correo: ficha.e,
      ...(mostrarPassword ? { password: mostrarPassword } : {}),
    });
  }

  // ── Paso 3: avance de la creación ───────────────────────────────────────
  const r = await llamarSacs5({ accion: 'estado', verificacion_id: ficha.v }, ctx, 10_000);
  return json(normalizarEstado(r));
};
