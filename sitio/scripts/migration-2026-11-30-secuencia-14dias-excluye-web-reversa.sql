-- REVERSA de migration-2026-11-30-secuencia-14dias-excluye-web.sql: deja la entrada como estaba (foto del 30-nov-2026).
begin;
update crm_secuencias set entrada = entrada - 'excluir_fuentes' where nombre = 'Prueba gratis · 14 días';
commit;
