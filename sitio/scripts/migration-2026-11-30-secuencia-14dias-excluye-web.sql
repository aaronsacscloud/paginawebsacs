-- SOP-158532 lote 4 (30-nov-2026): la secuencia «Prueba gratis · 14 días» deja fuera a la prueba automática de la página
-- (fuente prueba_gratis_web), que tiene la suya de 7 días. A las demás fuentes no les cambia nada. GENERADO por scripts/prueba-7dias-sql.ts.
-- Foto de antes (entrada): {"ancla":"prueba_inicio","estatus":["nuevo","contactado","respondio","agendado"],"lifecycle":["prueba_gratis"],"salir_al_convertir":true}  ·  activa = false (no se toca).
-- Reversa: scripts/migration-2026-11-30-secuencia-14dias-excluye-web-reversa.sql
begin;
update crm_secuencias
   set entrada = coalesce(entrada, '{}'::jsonb) || jsonb_build_object('excluir_fuentes', jsonb_build_array('prueba_gratis_web'))
 where nombre = 'Prueba gratis · 14 días';
commit;
