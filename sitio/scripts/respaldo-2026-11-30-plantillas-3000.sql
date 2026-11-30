-- Respaldo 30-nov-2026 (foto ANTES) de las 3 plantillas de correo del CRM que decían «3,000+ marcas».
-- Es la REVERSA: correr este archivo devuelve cada plantilla exactamente a como estaba.
-- Se aplica con: bash docs/prospeccion/barrido/sql.sh sitio/scripts/respaldo-2026-11-30-plantillas-3000.sql
update email_templates set bloques=$r$[{"id":"portada","alt":"","tipo":"portada","imagen":"https://www.sacscloud.com/email/portadas/vitrina-noche.jpg","titulo":"Mi último correo","etiqueta":"Último correo · 8 de 8"},{"id":"t1","tipo":"texto","texto":"Este es mi último correo — no te voy a llenar la bandeja.\n\nSolo quiero dejarte claro qué queda abierto para ti, porque no es una demo de pantallas."},{"id":"t2","tipo":"texto","texto":"Es una sesión consultiva sin costo donde vemos TU boutique: tu catálogo con tallas y colores, tus apartados, tus sucursales, tu venta en línea. Lo ejecutamos en el sistema en tiempo real y te llevas un plan de implementación de inicio a fin."},{"id":"f1","tipo":"firma","nombre":"Andrea Gutiérrez Araujo","puesto":"Tu consultora en Sacs","foto_url":"https://www.sacscloud.com/images/andrea-consultora.jpg"},{"id":"t3","tipo":"texto","texto":"Quedo a un WhatsApp de distancia. Cuando sea tu momento — la colección nueva, la segunda sucursal, el cierre de temporada — retomamos en 5 minutos justo donde quedamos."},{"id":"bt","sub":"Y si hoy no es el momento, no pasa nada — aquí seguimos.","href":"https://www.sacscloud.com/agendar/demo?utm_source=cadencia_leads&utm_medium=email&utm_campaign=seguimiento&utm_content=dia8","tipo":"boton","align":"center","texto":"Agendar mi sesión consultiva →"},{"id":"pd","tipo":"texto","texto":"P.D. Si te llevas una sola idea de estos correos, que sea esta: la prenda que se agota en una tienda y sobra en otra sí tiene solución — y verla con tus números toma 20 minutos."},{"id":"m1","tipo":"metricas","items":[{"cifra":"+14 años","texto":"acompañando al retail"},{"cifra":"★ 4.8/5","texto":"en Google Reviews"},{"cifra":"3,000+ marcas","texto":"han operado con nosotros"}]}]$r$::jsonb, html_compilado=null, texto_plano=null, updated_at=$r$2026-09-13 02:26:24.926254+00$r$::timestamptz where id=$r$8bfeaaa3-a21c-4f92-8561-c437ec98d314$r$; -- Cadencia 7 · Mi último correo
update email_templates set bloques=$r$[{"id":"portada","alt":"","tipo":"portada","imagen":"https://www.sacscloud.com/email/portadas/consultora.jpg","titulo":"Soy Andrea, tu consultora en Sacs","etiqueta":"Para empezar"},{"id":"t1","tipo":"texto","texto":"¿Cuántas horas se te fueron esta semana en averiguar qué tallas quedan en cada tienda?\n\nSoy Andrea, tu consultora asignada en Sacs — el sistema especializado en retail de moda: boutiques, ropa, calzado y accesorios."},{"id":"t2","tipo":"texto","texto":"Mi trabajo no es darte un tour por un sistema. Es implementar TU operación contigo, de inicio a fin: catálogo con tallas y colores, apartados, sucursales y venta en línea."},{"id":"f1","tipo":"firma","nombre":"Andrea Gutiérrez Araujo","puesto":"Tu consultora en Sacs","foto_url":"https://www.sacscloud.com/images/andrea-consultora.jpg"},{"id":"a1","tipo":"aviso","texto":"📲 También te escribo por WhatsApp desde nuestro número oficial. Puedes responderme por aquí o por allá — como te acomode."},{"id":"h1","tipo":"encabezado","nivel":2,"texto":"El mejor primer paso"},{"id":"t3","tipo":"texto","texto":"Una sesión consultiva sin costo. Vemos tu boutique, cargamos algunas de tus prendas con sus tallas y colores, y sales viendo tu operación funcionando en tiempo real. No es un tour: es tu negocio, en vivo."},{"id":"bt","sub":"20 minutos · sin costo · con tu boutique","href":"https://www.sacscloud.com/agendar/demo?utm_source=cadencia_leads&utm_medium=email&utm_campaign=seguimiento&utm_content=dia1","tipo":"boton","align":"center","texto":"Agendar mi sesión consultiva →"},{"id":"pd","tipo":"texto","texto":"P.D. Si hoy vendes por WhatsApp o Instagram y el inventario vive en una libreta, no llegas tarde: justo ahí es donde más rápido se nota el cambio."},{"id":"m1","tipo":"metricas","items":[{"cifra":"+14 años","texto":"acompañando al retail"},{"cifra":"★ 4.8/5","texto":"en Google Reviews"},{"cifra":"3,000+ marcas","texto":"han operado con nosotros"}]}]$r$::jsonb, html_compilado=null, texto_plano=null, updated_at=$r$2026-09-13 02:26:24.926254+00$r$::timestamptz where id=$r$085c5aee-cdf8-44b3-adff-610b246d5077$r$; -- Cadencia 1 · Tu consultora
update email_templates set bloques=$r$[{"id":"b0","alt":"Sacs","src":"https://www.sacscloud.com/images/sacs-wordmark.png","href":"https://www.sacscloud.com","tipo":"imagen","align":"left","ancho":"88"},{"id":"b1","tipo":"texto","texto":"Hola {{nombre|hola}}, ¡qué gusto saludarte!\n\nVimos tu registro en TikTok y queremos presentarnos bien: Sacs no es un punto de venta tradicional — es la evolución de los sistemas de retail."},{"id":"b2","tipo":"texto","texto":"Es la forma moderna de operar tu marca: vendes en tienda, en línea y hasta en TikTok Shop con todo sincronizado, y controlas inventarios, administración y equipo desde un solo lugar — desde 1 tienda hasta cientos, en varios países o continentes. No hay límite a lo que quieras crecer y crear con Sacs."},{"id":"b3","tipo":"texto","texto":"Y el sistema se adapta a ti, no al revés: flujos avanzados según el giro en que te encuentres — eso hace posible la verdadera automatización — con IA integrada que te ayuda dentro del sistema todos los días. Lo implementamos contigo paso a paso, para que tu operación crezca sin saturarte."},{"id":"b4","alt":"Una venta completa en Sacs: catálogo, cobro y ticket por WhatsApp en 11 segundos","pie":"Una venta completa, en 11 segundos — así de simple se opera con Sacs.","src":"https://www.sacscloud.com/images/posdemo-email.gif","href":"https://www.sacscloud.com/contacto","tipo":"imagen"},{"id":"b5","tipo":"aviso","texto":"📲 En unos minutos te va a llegar un WhatsApp de tu asesor, desde nuestro número oficial. Por ahí te acompañamos en todo — respóndele con confianza."},{"id":"b6","tipo":"texto","texto":"El mejor siguiente paso es una demo en vivo: vemos TU negocio, entendemos tus procesos y los ejecutamos en el sistema en tiempo real — sales viendo tu operación ya funcionando y con un plan claro de implementación."},{"id":"b7","sub":"20 minutos · sin costo · con tu propio negocio","href":"https://www.sacscloud.com/contacto","tipo":"boton","align":"center","texto":"Agendar mi demo →"},{"id":"b8","tipo":"texto","texto":"P.D. Si prefieres, responde este correo contándonos de tu negocio y te atendemos por aquí — lo leemos personalmente."},{"id":"b9","tipo":"metricas","items":[{"cifra":"+14 años","texto":"acompañando al retail"},{"cifra":"★ 4.8/5","texto":"en Google Reviews"},{"cifra":"3,000+ marcas","texto":"han operado con nosotros"}]}]$r$::jsonb, html_compilado=$r$<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml"><head>
<meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<meta name="color-scheme" content="light dark" />
<meta name="supported-color-schemes" content="light dark" />
<title>Sacscloud</title>
<style type="text/css">
  :root { color-scheme: light dark; supported-color-schemes: light dark; }
  @media (prefers-color-scheme: dark) {
    .em-fondo   { background:#14131A !important; }
    .em-tarjeta { background:#1E1C27 !important; }
    .em-tinta   { color:#ECEAF3 !important; }
    .em-suave   { color:#A9A4B8 !important; }
    .em-linea   { border-color:#332F40 !important; }
    .em-cita    { background:#231F30 !important; }
  }
  @media only screen and (max-width:620px) {
    .em-pad  { padding-left:20px !important; padding-right:20px !important; }
    .em-h1   { font-size:23px !important; }
    .em-col  { display:block !important; width:100% !important; padding:0 0 14px 0 !important; }
    .em-btn  { display:block !important; text-align:center !important; }
  }
</style>
</head>
<body class="em-fondo" style="margin:0;padding:0;background:#F4F3F7;">

<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="em-fondo" style="background:#F4F3F7;">
<tr><td align="center" style="padding:24px 12px;">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" class="em-tarjeta" style="width:100%;max-width:600px;background:#fff;border-radius:14px;overflow:hidden;">
    <tr><td class="em-pad" style="padding:0 32px;"><div class="em-tinta" style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.65;color:#333;padding-top:12px;white-space:pre-line;">Hola Ana, ¡qué gusto saludarte!

Vimos tu registro en TikTok y queremos presentarnos bien: Sacscloud no es un punto de venta tradicional — es la evolución de los sistemas de retail.</div></td></tr>
<tr><td class="em-pad" style="padding:0 32px;"><div class="em-tinta" style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.65;color:#333;padding-top:12px;white-space:pre-line;">Es la forma moderna de operar tu marca: vendes en tienda, en línea y hasta en TikTok Shop con todo sincronizado, y controlas inventarios, administración y equipo desde un solo lugar — desde 1 tienda hasta cientos, en varios países o continentes. No hay límite a lo que quieras crecer y crear con Sacscloud.</div></td></tr>
<tr><td class="em-pad" style="padding:0 32px;"><div class="em-tinta" style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.65;color:#333;padding-top:12px;white-space:pre-line;">Y el sistema se adapta a ti, no al revés: flujos avanzados según el giro en que te encuentres — eso hace posible la verdadera automatización — con IA integrada que te ayuda dentro del sistema todos los días. Lo implementamos contigo paso a paso, para que tu operación crezca sin saturarte.</div></td></tr>
<tr><td class="em-pad" style="padding:0 32px;"><div style="padding-top:16px;"><a href="https://www.sacscloud.com/contacto"><img src="https://www.sacscloud.com/images/posdemo-email.gif" alt="Una venta completa en Sacscloud: catálogo, cobro y ticket por WhatsApp en 11 segundos" width="536" style="display:block;width:100%;max-width:536px;height:auto;border:0;border-radius:10px;"></a><div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;font-weight:600;color:#8a8590;margin-top:8px;text-align:center;">Una venta completa, en 11 segundos — así de simple se opera con Sacscloud.</div></div></td></tr>
<tr><td class="em-pad" style="padding:0 32px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:18px;"><tr>
        <td style="background:#EEECFE;border-radius:12px;padding:14px 18px;">
          <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:14.5px;line-height:1.6;font-weight:600;color:#9B8CFA;">📲 En unos minutos te va a llegar un WhatsApp de tu asesor, desde nuestro número oficial. Por ahí te acompañamos en todo — respóndele con confianza.</div>
        </td></tr></table></td></tr>
<tr><td class="em-pad" style="padding:0 32px;"><div class="em-tinta" style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.65;color:#333;padding-top:12px;white-space:pre-line;">El mejor siguiente paso es una demo en vivo: vemos TU negocio, entendemos tus procesos y los ejecutamos en el sistema en tiempo real — sales viendo tu operación ya funcionando y con un plan claro de implementación.</div></td></tr>
<tr><td class="em-pad" style="padding:0 32px;"><table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:20px;" align="center"><tr>
        <td style="background:#9B8CFA;border-radius:9px;">
          <a href="https://www.sacscloud.com/contacto" class="em-btn" style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;display:inline-block;padding:13px 26px;color:#fff;font-size:15px;font-weight:700;text-decoration:none;">Agendar mi demo →</a>
        </td></tr></table><div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;font-weight:600;color:#8a8590;margin-top:9px;text-align:center;">20 minutos · sin costo · con tu propio negocio</div></td></tr>
<tr><td class="em-pad" style="padding:0 32px;"><div class="em-tinta" style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.65;color:#333;padding-top:12px;white-space:pre-line;">P.D. Si prefieres, responde este correo contándonos de tu negocio y te atendemos por aquí — lo leemos personalmente.</div></td></tr>
<tr><td class="em-pad" style="padding:0 32px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:16px;border-top:1px solid #f0eff5;"><tr>
        <td align="center" style="padding-top:16px;width:33%;">
          <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:17px;font-weight:800;color:#9B8CFA;">+14 años</div>
          <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:11px;line-height:1.4;font-weight:600;color:#8a8590;margin-top:4px;">acompañando al retail</div>
        </td>
        <td align="center" style="padding-top:16px;width:33%;">
          <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:17px;font-weight:800;color:#9B8CFA;">★ 4.8/5</div>
          <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:11px;line-height:1.4;font-weight:600;color:#8a8590;margin-top:4px;">en Google Reviews</div>
        </td>
        <td align="center" style="padding-top:16px;width:33%;">
          <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:17px;font-weight:800;color:#9B8CFA;">3,000+ marcas</div>
          <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:11px;line-height:1.4;font-weight:600;color:#8a8590;margin-top:4px;">han operado con nosotros</div>
        </td></tr></table></td></tr>
    <tr><td style="height:28px;line-height:1px;font-size:1px;">&nbsp;</td></tr>
  </table>
</td></tr></table>
</body></html>$r$, texto_plano=$r$Hola Ana, ¡qué gusto saludarte!

Vimos tu registro en TikTok y queremos presentarnos bien: Sacscloud no es un punto de venta tradicional — es la evolución de los sistemas de retail.
Es la forma moderna de operar tu marca: vendes en tienda, en línea y hasta en TikTok Shop con todo sincronizado, y controlas inventarios, administración y equipo desde un solo lugar — desde 1 tienda hasta cientos, en varios países o continentes. No hay límite a lo que quieras crecer y crear con Sacscloud.
Y el sistema se adapta a ti, no al revés: flujos avanzados según el giro en que te encuentres — eso hace posible la verdadera automatización — con IA integrada que te ayuda dentro del sistema todos los días. Lo implementamos contigo paso a paso, para que tu operación crezca sin saturarte.
📲 En unos minutos te va a llegar un WhatsApp de tu asesor, desde nuestro número oficial. Por ahí te acompañamos en todo — respóndele con confianza.
El mejor siguiente paso es una demo en vivo: vemos TU negocio, entendemos tus procesos y los ejecutamos en el sistema en tiempo real — sales viendo tu operación ya funcionando y con un plan claro de implementación.
Agendar mi demo →: https://www.sacscloud.com/contacto
P.D. Si prefieres, responde este correo contándonos de tu negocio y te atendemos por aquí — lo leemos personalmente.
+14 años acompañando al retail · ★ 4.8/5 en Google Reviews · 3,000+ marcas han operado con nosotros$r$, updated_at=$r$2026-08-30 13:40:01.38799+00$r$::timestamptz where id=$r$3239c5cc-4206-4e0d-ac7f-3589692f7c8b$r$; -- Bienvenida a leads de TikTok

-- Foto ANTES de «Reactivación» y «Bienvenida»: su liga de entrar iba a app.sacscloud.com (sacs3).
update email_templates set bloques=$r$[{"type":"header","padding":"28px 32px","logo_url":"https://www.sacscloud.com/images/sacs-logo-white.svg","background":"#4B7BE5","logo_width":130,"logo_height":44},{"type":"spacer","height":"12px"},{"bold":true,"type":"text","align":"center","content":"Te extrañamos, {{contact.nombre}}","padding":"28px 32px 12px 32px","font_size":"24px"},{"type":"text","align":"center","color":"#555555","content":"Notamos que llevas un tiempo sin entrar a SACS. Sabemos que administrar un negocio es demandante, por eso queremos ponerte las cosas fáciles.","padding":"0 32px 20px 32px","font_size":"16px"},{"type":"divider","color":"#F0F0F0","padding":"0 48px"},{"type":"text","align":"center","content":"Como gesto especial, te ofrecemos un <strong style=\"color:#2AB5A0;\">30% de descuento</strong> en tu primer mes si reactivas tu cuenta antes del <strong>{{offer.fecha_limite}}</strong>.","padding":"20px 32px 8px 32px","font_size":"16px"},{"type":"text","content":"Además, hemos agregado nuevas funciones desde tu última visita:","padding":"8px 32px 4px 32px","font_size":"15px"},{"type":"text","content":"✨ <strong>Reportes avanzados</strong> con gráficas interactivas<br/>✨ <strong>App móvil</strong> para consultar ventas desde tu celular<br/>✨ <strong>Integraciones</strong> con Mercado Libre y Shopify","padding":"4px 32px 24px 32px","font_size":"15px","line_height":"1.8"},{"href":"https://app.sacscloud.com?utm_source=email&utm_campaign=reactivacion","type":"button","color":"#2AB5A0","label":"Regresar a SACS","padding":"8px 32px 32px 32px","text_color":"#FFFFFF"},{"type":"text","align":"center","color":"#999999","content":"Si necesitas ayuda para retomar tu cuenta, responde a este correo o llámanos al <strong>(81) 8333-1741</strong>.","padding":"0 32px 24px 32px","font_size":"14px"},{"type":"footer","address":"Monterrey, Nuevo León, México","content":"SACS Cloud &middot; Software de Punto de Venta e Inventario"}]$r$::jsonb, html_compilado=$r$<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Te extrañamos, {{contact.nombre}}</title>
  <!--[if !mso]><!-->
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet">
  <!--<![endif]-->
  <style>
    @media only screen and (max-width: 480px) {
      .email-container { width: 100% !important; }
      .stack-column { display: block !important; width: 100% !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:#FAFAF8;font-family:'Plus Jakarta Sans', 'Helvetica Neue', Arial, sans-serif;">
  <center>
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#FAFAF8;">
      <tr><td align="center" style="padding:24px 16px;">
        <table role="presentation" class="email-container" cellpadding="0" cellspacing="0" border="0" width="600" style="max-width:600px;background-color:#FFFFFF;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.04);">
<tr><td align="center" style="background-color:#4B7BE5;padding:28px 32px;"><img src="https://www.sacscloud.com/images/sacs-logo-white.svg" alt="SACS" width="130" height="44" style="display:block;border:0;" /></td></tr>
<tr><td style="height:12px;font-size:1px;line-height:1px;">&nbsp;</td></tr>
<tr><td style="padding:28px 32px 12px 32px;"><p style="margin:0;font-family:'Plus Jakarta Sans', 'Helvetica Neue', Arial, sans-serif;font-size:24px;line-height:1.6;color:#1A1A1A;text-align:center;font-weight:700;">Te extrañamos, {{contact.nombre}}</p></td></tr>
<tr><td style="padding:0 32px 20px 32px;"><p style="margin:0;font-family:'Plus Jakarta Sans', 'Helvetica Neue', Arial, sans-serif;font-size:16px;line-height:1.6;color:#555555;text-align:center;font-weight:400;">Notamos que llevas un tiempo sin entrar a SACS. Sabemos que administrar un negocio es demandante, por eso queremos ponerte las cosas fáciles.</p></td></tr>
<tr><td style="padding:0 48px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%"><tr><td style="border-top:1px solid #F0F0F0;font-size:1px;line-height:1px;">&nbsp;</td></tr></table></td></tr>
<tr><td style="padding:20px 32px 8px 32px;"><p style="margin:0;font-family:'Plus Jakarta Sans', 'Helvetica Neue', Arial, sans-serif;font-size:16px;line-height:1.6;color:#1A1A1A;text-align:center;font-weight:400;">Como gesto especial, te ofrecemos un <strong style="color:#2AB5A0;">30% de descuento</strong> en tu primer mes si reactivas tu cuenta antes del <strong>{{offer.fecha_limite}}</strong>.</p></td></tr>
<tr><td style="padding:8px 32px 4px 32px;"><p style="margin:0;font-family:'Plus Jakarta Sans', 'Helvetica Neue', Arial, sans-serif;font-size:15px;line-height:1.6;color:#1A1A1A;text-align:left;font-weight:400;">Además, hemos agregado nuevas funciones desde tu última visita:</p></td></tr>
<tr><td style="padding:4px 32px 24px 32px;"><p style="margin:0;font-family:'Plus Jakarta Sans', 'Helvetica Neue', Arial, sans-serif;font-size:15px;line-height:1.8;color:#1A1A1A;text-align:left;font-weight:400;">✨ <strong>Reportes avanzados</strong> con gráficas interactivas<br/>✨ <strong>App móvil</strong> para consultar ventas desde tu celular<br/>✨ <strong>Integraciones</strong> con Mercado Libre y Shopify</p></td></tr>
<tr><td align="center" style="padding:8px 32px 32px 32px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;"><tr><td align="center" style="background-color:#2AB5A0;border-radius:8px;"><!--[if mso]><v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="https://app.sacscloud.com?utm_source=email&utm_campaign=reactivacion" style="height:48px;v-text-anchor:middle;width:220px;" arcsize="17%" strokecolor="#2AB5A0" fillcolor="#2AB5A0"><w:anchorlock/><center style="color:#FFFFFF;font-family:'Plus Jakarta Sans', 'Helvetica Neue', Arial, sans-serif;font-size:16px;font-weight:700;">Regresar a SACS</center></v:roundrect><![endif]--><!--[if !mso]><!--><a href="https://app.sacscloud.com?utm_source=email&utm_campaign=reactivacion" target="_blank" style="display:inline-block;padding:14px 32px;font-family:'Plus Jakarta Sans', 'Helvetica Neue', Arial, sans-serif;font-size:16px;font-weight:700;color:#FFFFFF;text-decoration:none;background-color:#2AB5A0;border-radius:8px;line-height:1;text-align:center;">Regresar a SACS</a><!--<![endif]--></td></tr></table></td></tr>
<tr><td style="padding:0 32px 24px 32px;"><p style="margin:0;font-family:'Plus Jakarta Sans', 'Helvetica Neue', Arial, sans-serif;font-size:14px;line-height:1.6;color:#999999;text-align:center;font-weight:400;">Si necesitas ayuda para retomar tu cuenta, responde a este correo o llámanos al <strong>(81) 8333-1741</strong>.</p></td></tr>
<tr><td style="background-color:#FAFAF8;padding:24px 32px;border-top:1px solid #F0F0F0;"><p style="margin:0 0 8px 0;font-family:'Plus Jakarta Sans', 'Helvetica Neue', Arial, sans-serif;font-size:13px;line-height:1.5;color:#555555;text-align:center;">SACS Cloud &middot; Software de Punto de Venta e Inventario</p><p style="margin:0 0 8px 0;font-family:'Plus Jakarta Sans', 'Helvetica Neue', Arial, sans-serif;font-size:12px;line-height:1.4;color:#999999;text-align:center;">Monterrey, Nuevo León, México</p><p style="margin:0;font-family:'Plus Jakarta Sans', 'Helvetica Neue', Arial, sans-serif;font-size:12px;line-height:1.4;color:#999999;text-align:center;"><a href="{{unsubscribe_url}}" style="color:#4B7BE5;text-decoration:underline;">Cancelar suscripción</a></p></td></tr>
        </table>
      </td></tr>
    </table>
  </center>
</body>
</html>$r$, texto_plano=$r$=== SACS ===

Te extrañamos, {{contact.nombre}}

Notamos que llevas un tiempo sin entrar a SACS. Sabemos que administrar un negocio es demandante, por eso queremos ponerte las cosas fáciles.

---

Como gesto especial, te ofrecemos un 30% de descuento en tu primer mes si reactivas tu cuenta antes del {{offer.fecha_limite}}.

Además, hemos agregado nuevas funciones desde tu última visita:

✨ Reportes avanzados con gráficas interactivas✨ App móvil para consultar ventas desde tu celular✨ Integraciones con Mercado Libre y Shopify

Regresar a SACS: https://app.sacscloud.com?utm_source=email&utm_campaign=reactivacion

Si necesitas ayuda para retomar tu cuenta, responde a este correo o llámanos al (81) 8333-1741.

SACS Cloud &middot; Software de Punto de Venta e Inventario
Monterrey, Nuevo León, México
Cancelar suscripción: {{unsubscribe_url}}$r$, updated_at=$r$2026-08-30 13:40:01.38799+00$r$::timestamptz where id=$r$33a5976e-08c0-417c-b8b2-0570d4a22398$r$; -- Reactivación
update email_templates set bloques=$r$[{"type":"header","padding":"28px 32px","logo_url":"https://www.sacscloud.com/images/sacs-logo-white.svg","background":"#4B7BE5","logo_width":130,"logo_height":44},{"type":"spacer","height":"8px"},{"bold":true,"type":"text","align":"center","color":"#1A1A1A","content":"Bienvenido a SACS, {{contact.nombre}}","padding":"32px 32px 8px 32px","font_size":"26px"},{"type":"text","align":"center","color":"#555555","content":"Tu prueba gratuita de 7 días ya está activa. Estos son los tres pasos para sacarle el máximo provecho a tu sistema de punto de venta e inventario.","padding":"0 40px 24px 40px","font_size":"16px"},{"type":"divider","color":"#F0F0F0","padding":"0 32px"},{"type":"text","content":"<strong style=\"color:#4B7BE5;\">Paso 1 — Configura tu negocio</strong><br/>Agrega el nombre de tu tienda, logo y datos fiscales. Solo toma 2 minutos.","padding":"20px 32px 4px 32px","font_size":"15px"},{"type":"text","content":"<strong style=\"color:#4B7BE5;\">Paso 2 — Sube tu catálogo</strong><br/>Importa tus productos desde Excel o agrégalos uno por uno. Incluye precios, códigos de barras y stock inicial.","padding":"12px 32px 4px 32px","font_size":"15px"},{"type":"text","content":"<strong style=\"color:#4B7BE5;\">Paso 3 — Haz tu primera venta</strong><br/>Abre tu punto de venta, escanea o busca un producto y cobra. Así de fácil.","padding":"12px 32px 8px 32px","font_size":"15px"},{"type":"spacer","height":"8px"},{"href":"https://app.sacscloud.com","type":"button","color":"#4B7BE5","label":"Empezar mi prueba gratis","padding":"16px 32px 32px 32px","text_color":"#FFFFFF","border_radius":"8px"},{"type":"text","align":"center","color":"#999999","content":"¿Tienes dudas? Responde a este correo o escríbenos por <a href=\"https://wa.me/525593027234\" style=\"color:#2AB5A0;text-decoration:underline;\">WhatsApp</a>. Estamos para ayudarte.","padding":"0 32px 24px 32px","font_size":"14px"},{"type":"footer","address":"Monterrey, Nuevo León, México","content":"SACS Cloud &middot; Software de Punto de Venta e Inventario"}]$r$::jsonb, html_compilado=$r$<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Bienvenido a SACS, {{contact.nombre}} 🎉</title>
  <!--[if !mso]><!-->
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet">
  <!--<![endif]-->
  <style>
    @media only screen and (max-width: 480px) {
      .email-container { width: 100% !important; }
      .stack-column { display: block !important; width: 100% !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:#FAFAF8;font-family:'Plus Jakarta Sans', 'Helvetica Neue', Arial, sans-serif;">
  <center>
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#FAFAF8;">
      <tr><td align="center" style="padding:24px 16px;">
        <table role="presentation" class="email-container" cellpadding="0" cellspacing="0" border="0" width="600" style="max-width:600px;background-color:#FFFFFF;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.04);">
<tr><td align="center" style="background-color:#4B7BE5;padding:28px 32px;"><img src="https://www.sacscloud.com/images/sacs-logo-white.svg" alt="SACS" width="130" height="44" style="display:block;border:0;" /></td></tr>
<tr><td style="height:8px;font-size:1px;line-height:1px;">&nbsp;</td></tr>
<tr><td style="padding:32px 32px 8px 32px;"><p style="margin:0;font-family:'Plus Jakarta Sans', 'Helvetica Neue', Arial, sans-serif;font-size:26px;line-height:1.6;color:#1A1A1A;text-align:center;font-weight:700;">Bienvenido a SACS, {{contact.nombre}}</p></td></tr>
<tr><td style="padding:0 40px 24px 40px;"><p style="margin:0;font-family:'Plus Jakarta Sans', 'Helvetica Neue', Arial, sans-serif;font-size:16px;line-height:1.6;color:#555555;text-align:center;font-weight:400;">Tu prueba gratuita de 7 días ya está activa. Estos son los tres pasos para sacarle el máximo provecho a tu sistema de punto de venta e inventario.</p></td></tr>
<tr><td style="padding:0 32px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%"><tr><td style="border-top:1px solid #F0F0F0;font-size:1px;line-height:1px;">&nbsp;</td></tr></table></td></tr>
<tr><td style="padding:20px 32px 4px 32px;"><p style="margin:0;font-family:'Plus Jakarta Sans', 'Helvetica Neue', Arial, sans-serif;font-size:15px;line-height:1.6;color:#1A1A1A;text-align:left;font-weight:400;"><strong style="color:#4B7BE5;">Paso 1 — Configura tu negocio</strong><br/>Agrega el nombre de tu tienda, logo y datos fiscales. Solo toma 2 minutos.</p></td></tr>
<tr><td style="padding:12px 32px 4px 32px;"><p style="margin:0;font-family:'Plus Jakarta Sans', 'Helvetica Neue', Arial, sans-serif;font-size:15px;line-height:1.6;color:#1A1A1A;text-align:left;font-weight:400;"><strong style="color:#4B7BE5;">Paso 2 — Sube tu catálogo</strong><br/>Importa tus productos desde Excel o agrégalos uno por uno. Incluye precios, códigos de barras y stock inicial.</p></td></tr>
<tr><td style="padding:12px 32px 8px 32px;"><p style="margin:0;font-family:'Plus Jakarta Sans', 'Helvetica Neue', Arial, sans-serif;font-size:15px;line-height:1.6;color:#1A1A1A;text-align:left;font-weight:400;"><strong style="color:#4B7BE5;">Paso 3 — Haz tu primera venta</strong><br/>Abre tu punto de venta, escanea o busca un producto y cobra. Así de fácil.</p></td></tr>
<tr><td style="height:8px;font-size:1px;line-height:1px;">&nbsp;</td></tr>
<tr><td align="center" style="padding:16px 32px 32px 32px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;"><tr><td align="center" style="background-color:#4B7BE5;border-radius:8px;"><!--[if mso]><v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="https://app.sacscloud.com" style="height:48px;v-text-anchor:middle;width:220px;" arcsize="17%" strokecolor="#4B7BE5" fillcolor="#4B7BE5"><w:anchorlock/><center style="color:#FFFFFF;font-family:'Plus Jakarta Sans', 'Helvetica Neue', Arial, sans-serif;font-size:16px;font-weight:700;">Empezar mi prueba gratis</center></v:roundrect><![endif]--><!--[if !mso]><!--><a href="https://app.sacscloud.com" target="_blank" style="display:inline-block;padding:14px 32px;font-family:'Plus Jakarta Sans', 'Helvetica Neue', Arial, sans-serif;font-size:16px;font-weight:700;color:#FFFFFF;text-decoration:none;background-color:#4B7BE5;border-radius:8px;line-height:1;text-align:center;">Empezar mi prueba gratis</a><!--<![endif]--></td></tr></table></td></tr>
<tr><td style="padding:0 32px 24px 32px;"><p style="margin:0;font-family:'Plus Jakarta Sans', 'Helvetica Neue', Arial, sans-serif;font-size:14px;line-height:1.6;color:#999999;text-align:center;font-weight:400;">¿Tienes dudas? Responde a este correo o escríbenos por <a href="https://wa.me/528183331741" style="color:#2AB5A0;text-decoration:underline;">WhatsApp</a>. Estamos para ayudarte.</p></td></tr>
<tr><td style="background-color:#FAFAF8;padding:24px 32px;border-top:1px solid #F0F0F0;"><p style="margin:0 0 8px 0;font-family:'Plus Jakarta Sans', 'Helvetica Neue', Arial, sans-serif;font-size:13px;line-height:1.5;color:#555555;text-align:center;">SACS Cloud &middot; Software de Punto de Venta e Inventario</p><p style="margin:0 0 8px 0;font-family:'Plus Jakarta Sans', 'Helvetica Neue', Arial, sans-serif;font-size:12px;line-height:1.4;color:#999999;text-align:center;">Monterrey, Nuevo León, México</p><p style="margin:0;font-family:'Plus Jakarta Sans', 'Helvetica Neue', Arial, sans-serif;font-size:12px;line-height:1.4;color:#999999;text-align:center;"><a href="{{unsubscribe_url}}" style="color:#4B7BE5;text-decoration:underline;">Cancelar suscripción</a></p></td></tr>
        </table>
      </td></tr>
    </table>
  </center>
</body>
</html>$r$, texto_plano=$r$=== SACS ===

Bienvenido a SACS, {{contact.nombre}}

Tu prueba gratuita de 7 días ya está activa. Estos son los tres pasos para sacarle el máximo provecho a tu sistema de punto de venta e inventario.

---

Paso 1 — Configura tu negocioAgrega el nombre de tu tienda, logo y datos fiscales. Solo toma 2 minutos.

Paso 2 — Sube tu catálogoImporta tus productos desde Excel o agrégalos uno por uno. Incluye precios, códigos de barras y stock inicial.

Paso 3 — Haz tu primera ventaAbre tu punto de venta, escanea o busca un producto y cobra. Así de fácil.

Empezar mi prueba gratis: https://app.sacscloud.com

¿Tienes dudas? Responde a este correo o escríbenos por WhatsApp. Estamos para ayudarte.

SACS Cloud &middot; Software de Punto de Venta e Inventario
Monterrey, Nuevo León, México
Cancelar suscripción: {{unsubscribe_url}}$r$, updated_at=$r$2026-09-13 01:09:32.377481+00$r$::timestamptz where id=$r$689a565b-59cd-48ee-827b-bf7a16ee0326$r$; -- Bienvenida
