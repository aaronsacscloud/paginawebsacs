/**
 * PRUEBA GRATIS AUTOMÁTICA — lo que el registro deja en el CRM y lo que manda.
 *
 * Separado de `registro.ts` para que el simulador y la firma de la ficha no
 * arrastren Supabase/Kapso/SendGrid. Todas las funciones de aquí se llaman SOLO
 * cuando `config().escribirCrm` es verdadero (nunca en modo simulado).
 *
 * El código del CORREO lo manda sacs5 (es el único que crea la cuenta); aquí
 * solo sale el de WhatsApp, con la plantilla de autenticación.
 *
 * NO usa `altaCuentaPrueba` de lib/crm/prueba.ts: esa crea la cuenta en sacs3,
 * que está descontinuado. La cuenta la crea sacs5; aquí solo se registra.
 */
import { supabase } from '../supabase';
import { notificar } from '../crm/notificaciones';
import { iniciarPrueba } from '../crm/prueba';
import { enviarPlantilla, kapsoConfigurado, enContexto } from '../whatsapp/kapso-api';
import { enviar } from '../email/proveedor';
import { columnasUtm, bloqueAtribucion, type Atribucion } from '../atribucion-marketing';
import { DIAS_PRUEBA_AUTO, PLANTILLA_CODIGO, FIRMA_VENTAS } from './registro';

const tel10 = (t?: string | null) => String(t || '').replace(/\D/g, '').slice(-10);
const URL_FICHA = (id: string) => `https://www.sacscloud.com/admin/crm?tab=pipeline&lead=${id}`;

async function actividad(contactId: string, companyId: string | null, tipo: string, titulo: string, metadata: any, descripcion?: string) {
  const { error } = await supabase.from('activities').insert({
    contact_id: contactId, company_id: companyId, tipo, titulo,
    descripcion: descripcion || null, automatico: true, metadata,
  });
  if (error) console.error('[prueba] no se pudo dejar la actividad:', error.message);
}

// ── Límite en la BD: solicitudes de código por IP en la última hora ───────
// Complementa el límite en memoria (que es por instancia). Se cuenta con las
// actividades que ya deja cada solicitud, sin tabla nueva.
export async function limiteEnCrm(ip: string, max = 8): Promise<boolean> {
  if (!ip) return false;
  const desde = new Date(Date.now() - 3_600_000).toISOString();
  const { count, error } = await supabase.from('activities')
    .select('id', { count: 'exact', head: true })
    .eq('tipo', 'prueba_codigo_solicitado')
    .gte('created_at', desde)
    .eq('metadata->>ip', ip);
  if (error) { console.error('[prueba] no se pudo contar intentos:', error.message); return false; }
  return (count || 0) >= max;
}

export type DatosRegistro = {
  nombre: string; negocio: string; giro: string; whatsapp: string; correo: string;
  huella: any; origen: any; ip: string; ua: string; ref?: string | null;
  atribucion: Atribucion | null; request: Request;
  /** La solicitud de sacs5: con ella se encuentra el contacto cuando la persona vuelve por el enlace del correo. */
  verificacionId?: string | null;
};

/**
 * Crea o actualiza el CONTACTO (y su empresa) del que pidió la prueba.
 * Anti-duplicado por correo y por los 10 dígitos del teléfono, como el resto
 * de capturas del CRM. A un contacto existente NO se le pisa lo que ya tenía:
 * solo se le llenan los huecos.
 */
export async function asegurarContacto(d: DatosRegistro, motivoSacs5?: string | null): Promise<{ contactId: string; companyId: string | null; nuevo: boolean } | null> {
  try {
    let existente: any = null;
    const campos = 'id, nombre, email, whatsapp, company_id, giro, fuente, utm_source, propiedades';
    ({ data: existente } = await supabase.from('contacts').select(campos).eq('email', d.correo).is('archived_at', null).limit(1).maybeSingle());
    if (!existente && tel10(d.whatsapp).length === 10) {
      const { data } = await supabase.from('contacts').select(campos).is('archived_at', null)
        .or(`whatsapp.ilike.%${tel10(d.whatsapp)},telefono.ilike.%${tel10(d.whatsapp)}`).limit(1).maybeSingle();
      existente = data;
    }

    const utm = columnasUtm(d.atribucion);
    // Lo que trajo la página explícito gana sobre la cookie (es la misma fuente, más fresca).
    const utmPagina = {
      utm_source: d.origen?.utm_source || utm.utm_source || null,
      utm_medium: d.origen?.utm_medium || utm.utm_medium || null,
      utm_campaign: d.origen?.utm_campaign || utm.utm_campaign || null,
    };
    const registro = {
      cuando: new Date().toISOString(), ip: d.ip, huella: d.huella, origen: d.origen,
      ref: d.ref || null, negocio: d.negocio, giro: d.giro, motivo_sacs5: motivoSacs5 || null,
      verificacion_id: d.verificacionId || null,
    };

    let contactId: string, companyId: string | null, nuevo = false;
    if (existente) {
      contactId = existente.id;
      companyId = existente.company_id || null;
      const cambios: Record<string, any> = {
        propiedades: { ...(existente.propiedades || {}), prueba_registro: registro },
      };
      if (!existente.nombre) cambios.nombre = d.nombre;
      if (!existente.email) cambios.email = d.correo;
      if (!existente.whatsapp) cambios.whatsapp = d.whatsapp;
      if (!existente.giro && d.giro) cambios.giro = d.giro;
      if (!existente.utm_source && utmPagina.utm_source) Object.assign(cambios, utmPagina);
      const { error } = await supabase.from('contacts').update(cambios).eq('id', contactId);
      if (error) console.error('[prueba] no se pudo actualizar el contacto:', error.message);
    } else {
      const { data, error } = await supabase.from('contacts').insert({
        nombre: d.nombre, email: d.correo, whatsapp: d.whatsapp,
        tipo: 'lead', lifecycle_stage: 'lead',
        fuente: 'prueba_gratis_web', origen_alta: 'prueba_gratis_web',
        giro: d.giro || null,
        ...utmPagina,
        utm_content: utm.utm_content || null,
        estatus_lead: 'nuevo', estatus_lead_at: new Date().toISOString(),
        propiedades: { atribucion: bloqueAtribucion(d.atribucion, d.request), prueba_registro: registro },
      }).select('id').single();
      if (error || !data) { console.error('[prueba] no se pudo crear el contacto:', error?.message); return null; }
      contactId = data.id; companyId = null; nuevo = true;
    }

    // La empresa: si el contacto no tiene, se crea con el nombre del negocio.
    if (!companyId && d.negocio) {
      const { data: co, error } = await supabase.from('companies').insert({
        nombre: d.negocio.slice(0, 80), giro: d.giro || null, tipo_cuenta: 'prospecto',
      }).select('id').single();
      if (error) console.error('[prueba] no se pudo crear la empresa:', error.message);
      else if (co) {
        companyId = co.id;
        const { error: e2 } = await supabase.from('contacts').update({ company_id: companyId }).eq('id', contactId);
        if (e2) console.error('[prueba] no se pudo ligar la empresa:', e2.message);
      }
    }

    await actividad(contactId, companyId, 'prueba_codigo_solicitado',
      motivoSacs5 ? `Pidió su prueba gratis en la página · sacs5: ${motivoSacs5}` : 'Pidió su prueba gratis en la página',
      { ip: d.ip, huella: d.huella, origen: d.origen, motivo: motivoSacs5 || null, automatico: true });

    if (nuevo) {
      await notificar({
        clave: `prueba_solicitud:${contactId}`, tipo: 'lead_nuevo', nivel: 'info',
        titulo: `Pidió prueba gratis en la página: ${d.nombre} · ${d.negocio}`,
        detalle: motivoSacs5 ? `sacs5 respondió «${motivoSacs5}».` : 'Falta que confirme su código.',
        company_id: companyId, metadata: { contact_id: contactId },
      });
    }
    return { contactId, companyId, nuevo };
  } catch (e: any) {
    console.error('[prueba] asegurarContacto:', e?.message || e);
    return null;
  }
}

// ── Envío del código ──────────────────────────────────────────────────────
let cachePlantilla: { ok: boolean; idioma: string; at: number } | null = null;

/** ¿Está aprobada la plantilla de autenticación? Se cachea 5 min. */
export async function plantillaCodigoLista(): Promise<{ ok: boolean; idioma: string }> {
  if (cachePlantilla && Date.now() - cachePlantilla.at < 300_000) return cachePlantilla;
  const { data } = await supabase.from('wa_plantillas').select('idioma, status')
    .eq('nombre', PLANTILLA_CODIGO).eq('status', 'APPROVED').limit(1).maybeSingle();
  cachePlantilla = { ok: !!data && kapsoConfigurado(), idioma: (data as any)?.idioma || 'es_MX', at: Date.now() };
  return cachePlantilla;
}

export async function codigoPorWhatsApp(telefono: string, codigo: string): Promise<boolean> {
  const p = await plantillaCodigoLista();
  if (!p.ok) return false;
  try {
    enContexto('sistema', 'prueba_gratis');
    await enviarPlantilla(telefono.replace(/\D/g, ''), PLANTILLA_CODIGO, p.idioma, [], { otp: codigo });
    return true;
  } catch (e: any) {
    console.error('[prueba] el código no salió por WhatsApp:', e?.message || e);
    return false;
  }
}

const REMITENTE = () => ({
  email: String((import.meta as any).env?.PRUEBA_CORREO_REMITENTE || process.env.PRUEBA_CORREO_REMITENTE || 'fernanda@news.sacscloud.com').trim(),
  nombre: 'Fernanda de Sacs',
});

const plantillaCorreo = (titulo: string, cuerpoHtml: string) => `
<div style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#16181d">
  <div style="font-weight:800;font-size:20px;margin-bottom:18px">Sacs</div>
  <h1 style="font-size:20px;margin:0 0 12px">${titulo}</h1>
  ${cuerpoHtml}
  <p style="font-size:14px;color:#4b5563;margin-top:28px">Saludos,<br>${FIRMA_VENTAS}</p>
</div>`;

/** El cliente escribió el código de WhatsApp: su número es suyo. Señal extra, no requisito. */
export async function whatsappVerificado(contactId: string) {
  const { data } = await supabase.from('contacts').select('company_id').eq('id', contactId).maybeSingle();
  await actividad(contactId, (data as any)?.company_id || null, 'prueba_whatsapp_verificado',
    'Confirmó su WhatsApp con el código de la prueba gratis', { automatico: true });
}

/** Confirmó su correo con «Confirmar mi correo» (entró solo con WhatsApp, sacs5 20270501579500). */
export async function correoConfirmado(contactId: string) {
  const { data } = await supabase.from('contacts').select('company_id').eq('id', contactId).maybeSingle();
  await actividad(contactId, (data as any)?.company_id || null, 'prueba_correo_confirmado',
    'Confirmó su correo de la prueba gratis', { automatico: true });
}

/** Cuando sacs5 no da enlace mágico: el acceso por correo para que nunca se quede fuera. */
export async function accesoPorCorreo(correo: string, nombre: string, loginUrl: string, password: string): Promise<boolean> {
  const r = REMITENTE();
  const primer = (nombre || '').split(' ')[0] || 'hola';
  const html = plantillaCorreo('Tu prueba de Sacs está lista', `
  <p style="font-size:15px;line-height:1.55">Hola ${primer}, tu cuenta ya quedó lista para vender. Tienes 7 días gratis y AXO te acompaña desde el primer minuto.</p>
  <p style="font-size:15px;line-height:1.7">Entra aquí: <a href="${loginUrl}">${loginUrl}</a><br>Usuario: <b>${correo}</b><br>Contraseña: <b>${password}</b></p>
  <p style="font-size:13px;color:#6b7280">Te recomendamos cambiar la contraseña al entrar.</p>`);
  const res = await enviar({
    para: correo, asunto: 'Tu prueba de Sacs está lista', html,
    texto: `Hola ${primer}, tu cuenta ya quedó lista.\nEntra: ${loginUrl}\nUsuario: ${correo}\nContraseña: ${password}\n\nSaludos,\n${FIRMA_VENTAS}`,
    fromEmail: r.email, fromNombre: r.nombre, categorias: ['prueba_acceso'],
  }).catch((e: any) => ({ ok: false, error: String(e?.message || e) } as any));
  return !!res.ok;
}

// ── Enlace del correo: de la solicitud de sacs5 al contacto ─────────────
export type ContactoPrueba = { contactId: string; nombre: string; negocio: string; giro: string; whatsapp: string; correo: string };

/** El contacto de una solicitud: por la `verificacion_id` que guardó el paso 1 y, si no está (solicitud de antes de
 *  guardarla), por el correo que devolvió sacs5. Solo lo usa `continuar` (la persona probó su correo con el enlace). */
export async function contactoDeVerificacion(verificacionId: string, correo?: string | null): Promise<ContactoPrueba | null> {
  try {
    const campos = 'id, nombre, email, whatsapp, giro, propiedades, companies(nombre)';
    let { data, error } = await supabase.from('contacts').select(campos).is('archived_at', null)
      .eq('propiedades->prueba_registro->>verificacion_id', verificacionId).order('updated_at', { ascending: false }).limit(1).maybeSingle();
    if (error) console.error('[prueba] contacto por solicitud:', error.message);
    if (!data && correo) {
      ({ data, error } = await supabase.from('contacts').select(campos).is('archived_at', null).eq('email', correo.toLowerCase()).limit(1).maybeSingle());
      if (error) console.error('[prueba] contacto por correo:', error.message);
    }
    if (!data) return null;
    const c: any = data;
    const reg = c.propiedades?.prueba_registro || {};
    return {
      contactId: c.id, nombre: c.nombre || '', negocio: reg.negocio || c.companies?.nombre || '', giro: reg.giro || c.giro || '',
      whatsapp: c.whatsapp || '', correo: c.email || correo || '',
    };
  } catch (e: any) {
    console.error('[prueba] contactoDeVerificacion:', e?.message || e);
    return null;
  }
}

// ── Resultado de `crear` ──────────────────────────────────────────────────
export async function pruebaCreada(contactId: string, slug: string, o: { vence?: string | null } = {}) {
  const { data: c } = await supabase.from('contacts').select('id, nombre, company_id').eq('id', contactId).maybeSingle();
  if (!c) return;
  // Etapa `prueba_gratis` + prueba_inicio/fin/estado/cuenta (el trigger sella el inicio).
  const { fin } = await iniciarPrueba(c, { cuenta: slug, dias: DIAS_PRUEBA_AUTO, fin: o.vence || null, quien: 'pagina' });
  if (c.company_id) {
    const { error } = await supabase.from('companies').update({ sacs_account: slug }).eq('id', c.company_id).is('sacs_account', null);
    if (error) console.error('[prueba] no se pudo ligar la cuenta a la empresa:', error.message);
  }
  await notificar({
    clave: `prueba_creada:${contactId}:${slug}`, tipo: 'prueba_iniciada', nivel: 'info',
    titulo: `Prueba gratis creada sola: ${c.nombre || 'sin nombre'} · ${slug}`,
    detalle: `Se registró desde la página. Termina el ${new Date(fin).toLocaleDateString('es-MX', { day: 'numeric', month: 'long' })}.`,
    company_id: c.company_id || null, metadata: { contact_id: contactId, cuenta: slug, origen: 'pagina' },
  });
}

/** sacs5 mandó la prueba a revisión (antifraude): Fernanda decide. */
export async function pruebaEnRevision(contactId: string | null, d: { nombre: string; negocio: string; whatsapp: string; correo: string }, motivo: string, etapa: 'codigo' | 'crear') {
  let companyId: string | null = null;
  if (contactId) {
    const { data } = await supabase.from('contacts').select('company_id').eq('id', contactId).maybeSingle();
    companyId = (data as any)?.company_id || null;
    await actividad(contactId, companyId, 'prueba_revision', `Prueba gratis en revisión (${motivo})`,
      { motivo, etapa, automatico: true }, 'sacs5 no creó la cuenta sola. Ventas revisa y le escribe para activarla.');
  }
  await notificar({
    clave: `prueba_revision:${contactId || d.correo}:${etapa}`, tipo: 'prueba_revision', nivel: 'alerta',
    titulo: `Prueba gratis en revisión: ${d.nombre} · ${d.negocio}`,
    detalle: `Motivo: ${motivo}. ${d.whatsapp} · ${d.correo}. Escríbele en unos minutos para activar su prueba.${contactId ? ` ${URL_FICHA(contactId)}` : ''}`,
    company_id: companyId, metadata: { contact_id: contactId, motivo, etapa },
  });
}
