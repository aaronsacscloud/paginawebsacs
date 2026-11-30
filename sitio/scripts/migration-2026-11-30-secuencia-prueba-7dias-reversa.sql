-- REVERSA de migration-2026-11-30-secuencia-prueba-7dias.sql — GENERADO por scripts/prueba-7dias-sql.ts.
-- Antes (foto): si la secuencia ya enroló a alguien, sus membresías se borran con ella (cascade). Respaldo:
--   create table respaldo_secuencia_prueba_7dias_miembros as select m.* from crm_secuencia_miembros m
--     join crm_secuencias s on s.id = m.secuencia_id where s.nombre = 'Prueba gratis · 7 días';
begin;
delete from crm_secuencia_pasos where secuencia_id in (select id from crm_secuencias where nombre = 'Prueba gratis · 7 días');
delete from crm_secuencia_miembros where secuencia_id in (select id from crm_secuencias where nombre = 'Prueba gratis · 7 días');
delete from crm_secuencias where nombre = 'Prueba gratis · 7 días';
delete from email_templates where nombre in ('Prueba gratis 7 días (0) — Tu cuenta está lista', 'Prueba gratis 7 días (2) — Sube tus productos con AXO', 'Prueba gratis 7 días (4) — Así lo usa un negocio como el tuyo', 'Prueba gratis 7 días (6) — Mañana termina tu prueba', 'Prueba gratis 7 días (7) — Tu prueba terminó', 'Prueba gratis 7 días (9) — Tu cuenta sigue guardada');
commit;
