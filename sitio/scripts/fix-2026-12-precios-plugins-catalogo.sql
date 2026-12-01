-- ═══ Precios de plugins en el catálogo del CRM: Staff y MCP (30-nov-2026) — PREPARADO, SIN APLICAR ═══
--
-- Orden del dueño: Staff = $70 por usuario al mes, mínimo 10 usuarios, anual con 35 % de descuento;
-- MCP («Sacs en tu IA») = $14,900 al año. Todo más IVA.
--
-- La FUENTE ÚNICA es el código: src/lib/precios/plugins.ts. /api/crm/arr/plans ya pisa con ella la fila
-- de Staff y agrega MCP aunque no exista en la tabla, así que la cotización funciona SIN este script.
-- Este script solo deja la tabla `plans` diciendo lo mismo (Configuración → Planes y plugins y los
-- reportes que leen la tabla directo) y le da a MCP un `id` para ligar suscripciones.
--
-- ⚠️ Aplicarlo DESPUÉS de subir el código: con el código viejo en producción, la fila de Staff en
-- $700/mes se cotizaría como precio fijo sin contar usuarios.
--
-- Correr con: bash docs/prospeccion/barrido/sql.sh sitio/scripts/fix-2026-12-precios-plugins-catalogo.sql

-- ── FOTO (respaldo) de cómo estaba, tomada el 30-nov-2026 23:5x ──
-- plugin_staff: {"id":"a5e7cb48-9708-4b7d-a4ef-2a4f2096ef45","slug":"plugin_staff","orden":102,"activo":true,
--   "nombre":"Plugin Staff","categoria":"plugin","a_la_medida":true,"descripcion":"Gestión de Personal.",
--   "modalidades":["mensual","anual","vitalicio"],"precio_anual":null,"vigente_desde":"2026-08-23",
--   "actualizado_at":"2026-08-23T16:09:12.570789+00:00","precio_mensual":null,"precio_vitalicio":null}
-- plugin_mcp: no existía.
-- Respaldo en tabla, por si acaso (se crea al aplicar):
create table if not exists _respaldo_plans_20261130 as select * from plans where slug in ('plugin_staff', 'plugin_mcp');

begin;

update plans
   set precio_mensual = 700,          -- 10 usuarios (el mínimo) × $70
       precio_anual = 5460,           -- 700 × 12 × 0.65
       precio_vitalicio = null,
       modalidades = array['mensual','anual']::text[],
       a_la_medida = false,
       descripcion = 'Checador, horarios, vacaciones, expedientes, actas y prenómina de tu equipo. $70 por usuario al mes, mínimo 10 usuarios; pago anual con 35% de descuento. Precios más IVA.',
       vigente_desde = '2026-11-30',
       actualizado_at = now()
 where slug = 'plugin_staff';

insert into plans (slug, nombre, descripcion, categoria, modalidades, precio_mensual, precio_anual, precio_vitalicio, a_la_medida, activo, orden, vigente_desde)
select 'plugin_mcp', 'Plugin Sacs en tu IA · MCP',
       'Conecta tu Sacs a Claude, ChatGPT, Grok y otras IA con un servidor MCP: consultas, reportes y operaciones desde el chat de tu IA. $14,900 al año, más IVA.',
       'plugin', array['anual']::text[], null, 14900, null, false, true, 103, '2026-11-30'
 where not exists (select 1 from plans where slug = 'plugin_mcp');

commit;

-- ── REVERSA ──
-- update plans p set precio_mensual = r.precio_mensual, precio_anual = r.precio_anual,
--        precio_vitalicio = r.precio_vitalicio, modalidades = r.modalidades, a_la_medida = r.a_la_medida,
--        descripcion = r.descripcion, vigente_desde = r.vigente_desde, actualizado_at = r.actualizado_at
--   from _respaldo_plans_20261130 r where p.slug = r.slug and p.slug = 'plugin_staff';
-- delete from plans where slug = 'plugin_mcp'
--    and not exists (select 1 from subscriptions s where s.plan_id = plans.id);   -- solo si nadie lo usa
-- drop table _respaldo_plans_20261130;
