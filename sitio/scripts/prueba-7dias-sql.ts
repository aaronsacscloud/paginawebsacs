// Los correos se llaman «Prueba gratis 7 días (n) — …» a propósito: sin « · », el script viejo de la de 14 días
// (`delete from email_templates where nombre like 'Prueba % · %'`) no los alcanza si alguien lo vuelve a correr.
// Genera el SQL que da de alta la secuencia «Prueba gratis · 7 días» (SOP-158532, lote 4) desde su única definición
// (src/lib/prueba/secuencia-7dias.ts + correos-7dias.ts), su reversa, y el que saca a la fuente `prueba_gratis_web` de la
// secuencia vieja de 14 días. No toca la base: solo escribe archivos. Se corren a mano con docs/prospeccion/barrido/sql.sh.
//
//   PATH=<node22>/bin:$PATH node --experimental-strip-types --import ./scripts/de-registrar-hooks.mjs scripts/prueba-7dias-sql.ts
import { writeFileSync } from 'node:fs';
import { SECUENCIA_7DIAS, PASOS_7DIAS, NOMBRE_SECUENCIA_7, NOMBRE_SECUENCIA_14, FUENTE_PRUEBA_WEB } from '../src/lib/prueba/secuencia-7dias.ts';
import { CORREOS_7DIAS, CORREOS_7DIAS_RETIRADOS } from '../src/lib/prueba/correos-7dias.ts';

const q = (s: string) => `'${String(s).replace(/'/g, "''")}'`;
const j = (o: unknown) => `${q(JSON.stringify(o))}::jsonb`;
const DIR = new URL('./', import.meta.url).pathname;

// ── 1) alta de la secuencia de 7 días (nace APAGADA) ────────────────────────────────────────────────────────────────
const s = SECUENCIA_7DIAS;
const alta = `-- SOP-158532 lote 4 (30-nov-2026): secuencia «${NOMBRE_SECUENCIA_7}» — GENERADO por scripts/prueba-7dias-sql.ts, no editar a mano.
-- Crea ${CORREOS_7DIAS.length} correos (email_templates), la secuencia APAGADA (activa = false) y sus ${PASOS_7DIAS.length} pasos.
-- Re-ejecutable: si ya existe, reemplaza correos y pasos y deja la secuencia como esté (no la prende ni la apaga).
-- Reversa: scripts/migration-2026-11-30-secuencia-prueba-7dias-reversa.sql
-- Encender (cuando sacs5 responda la acción «avance» y el código del motor esté desplegado):
--   update crm_secuencias set activa = true where nombre = ${q(NOMBRE_SECUENCIA_7)};
begin;
${CORREOS_7DIAS.map((c) => `insert into email_templates (nombre, asunto, preview_text, tipo, layout, categoria, bloques, activo)
select ${q(c.nombre)}, ${q(c.asunto)}, ${q(c.preview_text)}, 'automatizado', 'simple', 'onboarding', ${j(c.bloques)}, true
 where not exists (select 1 from email_templates where nombre = ${q(c.nombre)});
update email_templates set asunto = ${q(c.asunto)}, preview_text = ${q(c.preview_text)}, bloques = ${j(c.bloques)} where nombre = ${q(c.nombre)};`).join('\n\n')}

-- Guía de 7 días con AXO (SOP-158532, 1-dic): los correos que enseñaban el tema del día los manda AXO desde sacs5. Se apagan (no se borran).
update email_templates set activo = false where nombre in (${CORREOS_7DIAS_RETIRADOS.map(q).join(', ')});

insert into crm_secuencias (nombre, descripcion, activa, entrada, corte_dias, objetivo, dias_envio, hora_inicio, hora_fin, modo)
select ${q(s.nombre)}, ${q(s.descripcion)}, false, ${j(s.entrada)}, ${s.corte_dias}, ${q(s.objetivo)}, ${j(s.dias_envio)}, ${s.hora_inicio}, ${s.hora_fin}, 'arco'
where not exists (select 1 from crm_secuencias where nombre = ${q(s.nombre)});
update crm_secuencias set descripcion = ${q(s.descripcion)}, entrada = ${j(s.entrada)}, corte_dias = ${s.corte_dias},
       objetivo = ${q(s.objetivo)}, dias_envio = ${j(s.dias_envio)}, hora_inicio = ${s.hora_inicio}, hora_fin = ${s.hora_fin}
 where nombre = ${q(s.nombre)};

delete from crm_secuencia_pasos where secuencia_id in (select id from crm_secuencias where nombre = ${q(s.nombre)});
insert into crm_secuencia_pasos (secuencia_id, orden, dia, canal, email_template_id, wa_plantilla, wa_plantilla_generica, activo)
select sq.id, p.orden, p.dia, p.canal, t.id, p.wa, p.generica, true
  from crm_secuencias sq
 cross join (values
${PASOS_7DIAS.map((p) => `   (${p.orden}, ${p.dia}, ${q(p.canal)}, ${p.canal === 'correo' ? q(p.plantilla) : 'null'}, ${p.canal === 'wa' ? q(p.plantilla) : 'null'}, ${p.generica ? q(p.generica) : 'null'})`).join(',\n')}
 ) as p(orden, dia, canal, correo, wa, generica)
  left join email_templates t on t.nombre = p.correo
 where sq.nombre = ${q(s.nombre)};
commit;
`;

const reversa = `-- REVERSA de migration-2026-11-30-secuencia-prueba-7dias.sql — GENERADO por scripts/prueba-7dias-sql.ts.
-- Antes (foto): si la secuencia ya enroló a alguien, sus membresías se borran con ella (cascade). Respaldo:
--   create table respaldo_secuencia_prueba_7dias_miembros as select m.* from crm_secuencia_miembros m
--     join crm_secuencias s on s.id = m.secuencia_id where s.nombre = ${q(NOMBRE_SECUENCIA_7)};
begin;
delete from crm_secuencia_pasos where secuencia_id in (select id from crm_secuencias where nombre = ${q(NOMBRE_SECUENCIA_7)});
delete from crm_secuencia_miembros where secuencia_id in (select id from crm_secuencias where nombre = ${q(NOMBRE_SECUENCIA_7)});
delete from crm_secuencias where nombre = ${q(NOMBRE_SECUENCIA_7)};
delete from email_templates where nombre in (${[...CORREOS_7DIAS, ...CORREOS_7DIAS_RETIRADOS.map((nombre) => ({ nombre }))].map((c) => q(c.nombre)).join(', ')});
commit;
`;

// ── 2) la de 14 días deja fuera a la fuente de la página ───────────────────────────────────────────────────────────────
// Foto del estado leída del CRM el 30-nov-2026 (solo lectura con sql.sh): la secuencia está APAGADA (activa = false).
const ENTRADA_14_ANTES = { ancla: 'prueba_inicio', estatus: ['nuevo', 'contactado', 'respondio', 'agendado'], lifecycle: ['prueba_gratis'], salir_al_convertir: true };
const excluye = `-- SOP-158532 lote 4 (30-nov-2026): la secuencia «${NOMBRE_SECUENCIA_14}» deja fuera a la prueba automática de la página
-- (fuente ${FUENTE_PRUEBA_WEB}), que tiene la suya de 7 días. A las demás fuentes no les cambia nada. GENERADO por scripts/prueba-7dias-sql.ts.
-- Foto de antes (entrada): ${JSON.stringify(ENTRADA_14_ANTES)}  ·  activa = false (no se toca).
-- Reversa: scripts/migration-2026-11-30-secuencia-14dias-excluye-web-reversa.sql
begin;
update crm_secuencias
   set entrada = coalesce(entrada, '{}'::jsonb) || jsonb_build_object('excluir_fuentes', jsonb_build_array(${q(FUENTE_PRUEBA_WEB)}))
 where nombre = ${q(NOMBRE_SECUENCIA_14)};
commit;
`;
const excluyeRev = `-- REVERSA de migration-2026-11-30-secuencia-14dias-excluye-web.sql: deja la entrada como estaba (foto del 30-nov-2026).
begin;
update crm_secuencias set entrada = entrada - 'excluir_fuentes' where nombre = ${q(NOMBRE_SECUENCIA_14)};
commit;
`;

writeFileSync(DIR + 'migration-2026-11-30-secuencia-prueba-7dias.sql', alta);
writeFileSync(DIR + 'migration-2026-11-30-secuencia-prueba-7dias-reversa.sql', reversa);
writeFileSync(DIR + 'migration-2026-11-30-secuencia-14dias-excluye-web.sql', excluye);
writeFileSync(DIR + 'migration-2026-11-30-secuencia-14dias-excluye-web-reversa.sql', excluyeRev);
console.log('SQL generado: 4 archivos en scripts/');
