// docs/rls-v1/5_diagnostico_rutinas.sql: SOLO LECTURA y SIN DATOS PERSONALES. PostgreSQL LOCAL descartable (no Supabase).
// Se ejecuta dentro de una transacción READ ONLY (cualquier escritura fallaría) en 4 estados: producción reportada (acceso_total) sin
// correo cargado y con correo, RLS v1, y RLS v1 + 4_borradores_dueno.sql. Comprueba los conteos y que la salida no tenga correos ni UUID.
//   node scripts/test-pgDiagnosticoRutinas.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LocalPg, ESQUEMA_BASE, available } from "./lib/pgLocal.mjs";
import { esquemaApp } from "./lib/pgEsquemaApp.mjs";

if (!available()) { console.log("# omitido: no hay PostgreSQL local (binarios initdb/postgres/psql). Esta suite NO se considera ejecutada."); process.exit(0); }
const D = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "docs", "rls-v1");
const DIAG = readFileSync(path.join(D, "5_diagnostico_rutinas.sql"), "utf8");
const MIG = readFileSync(path.join(D, "1_migracion.sql"), "utf8"), AJUSTE = readFileSync(path.join(D, "4_borradores_dueno.sql"), "utf8");
const ASIG = readFileSync(path.join(D, "6_asignacion_gestor.sql"), "utf8");
let n = 0; const test = async (name, fn) => { await fn(); n++; console.log("ok -", name); };
const U = (c, i) => c.repeat(8) + "-" + c.repeat(4) + "-4" + c.repeat(3) + "-8" + c.repeat(3) + "-" + String(i).padStart(12, "0");
const C1 = U("c", 1), UA = U("a", 1), IA = U("1", 1), IB = U("2", 1), IC = U("3", 1);
const CORREO = "coach.ficticio@t.test";
const SEED = `
insert into auth.users (id, email, raw_app_meta_data) values ('${C1}','${CORREO}','{}'),('${UA}','a@t.test','{"alumno_id":"${IA}"}'),('${U("e", 9)}','z@t.test','{"alumno_id":"${U("9", 9)}"}');
insert into public.alumnos (id, nombre, email, entrenador_id) values ('${IA}','A','a@t.test','entrenador_principal'),('${IB}','B','b@t.test','${C1}'),('${IC}','C','c@t.test','otro');
insert into public.entrenadores (id, email, nombre) values ('${C1}','${CORREO}','Coach'),('entrenador_principal',null,'Principal');
insert into public.rutinas (alumno_id, entrenador_id, nombre, es_plantilla, datos) values ('${IA}','entrenador_principal','r1',false,'{}'),(null,'entrenador_principal','borrador',false,'{}'),
  (null,'${C1}','borr2',false,'{}'),(null,'entrenador_principal','plantilla',true,'{}'),('${IC}','otro','r3',false,'{}');
create or replace function public.it_rutina_guardar_contenido(p_rutina_id text, p_fila jsonb) returns setof public.rutinas language sql security definer as $$ select * from public.rutinas where id::text = p_rutina_id $$;
`;
assert.match(DIAG, /'TU_CORREO_AQUI'::text as correo/, "marcador del correo presente");
assert.ok(!/^\s*(insert|update|delete|create|drop|alter|grant|revoke|truncate|set|begin|commit)\b/im.test(DIAG.replace(/--.*$/gm, "")), "ninguna sentencia de escritura");
assert.equal(DIAG.replace(/--.*$/gm, "").trim().split(";").filter((x) => x.trim()).length, 1, "una única sentencia");

const pg = new LocalPg().start();
const ROLES = ESQUEMA_BASE.split("\n").find((l) => l.startsWith("create role"));
pg.sql(ROLES, "postgres");
const correr = (db, sql) => {
  const r = pg.sql("begin transaction read only;\n" + sql + "\nrollback;", db);
  assert.ok(r.ok, r.stderr);
  const filas = Object.fromEntries(r.out.split("\n").filter(Boolean).map((l) => { const [s, i, ...v] = l.split("|"); return [i, v.join("|")]; }));
  assert.ok(!/@/.test(r.out), "sin correos en la salida");
  assert.ok(!/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.test(r.out), "sin UUID en la salida");
  return filas;
};
const conCorreo = DIAG.replace("'TU_CORREO_AQUI'", "'" + CORREO + "'");

for (const idType of ["text", "uuid"]) {
  const tpl = "dg_tpl_" + idType; pg.createDb(tpl); assert.ok(pg.sql(ESQUEMA_BASE.replace(ROLES, "") + esquemaApp(idType), tpl).ok);
  let k = 0;
  const nueva = (etapa) => {
    const db = "dg_" + idType + "_" + (++k); pg.createDb(db, tpl); assert.ok(pg.sql(SEED, db).ok);
    if (etapa >= 1) {
      pg.sql("create schema if not exists it_authz; create table if not exists it_authz.entrenadores_autorizados (uid uuid primary key, nota text, created_at timestamptz not null default now()); insert into it_authz.entrenadores_autorizados (uid) values ('" + C1 + "');", db);
      assert.ok(pg.sql(MIG, db).ok);
    }
    if (etapa >= 2) assert.ok(pg.sql(AJUSTE, db).ok);
    if (etapa >= 3) assert.ok(pg.sql(ASIG, db).ok);
    return db;
  };

  await test("[" + idType + "] producción reportada (acceso_total): sin correo avisa; con correo devuelve conteos e indicios, en solo lectura y sin datos personales", async () => {
    const db = nueva(0);
    const sin = correr(db, DIAG);
    assert.match(sin["correo cargado en la consulta"], /^NO: reemplazá TU_CORREO_AQUI/);
    assert.equal(sin["borradores con tu uid"], "0");
    const f = correr(db, conCorreo);
    assert.equal(f["correo cargado en la consulta"], "sí: corresponde a 1 cuenta");
    assert.equal(f["RLS habilitada"], "true"); assert.equal(f["existe la política acceso_total"], "true");
    assert.equal(f["INDICIO: políticas PERMISSIVE con USING true o WITH CHECK true"], "1");
    assert.equal(f["anon SELECT"], "true");
    assert.equal(f["INDICIO: anon tiene SELECT y hay RLS apagada o una política SELECT/ALL con USING true para anon o public"], "true");
    assert.equal(f["ajuste de borradores (4_borradores_dueno.sql) aplicado"], "false");
    assert.equal(f["ajuste de asignación (6_asignacion_gestor.sql) aplicado"], "false");
    assert.equal(f["cantidad encontradas"], "1");
    const func = Object.entries(f).find(([k]) => k.startsWith("public.it_rutina_guardar_contenido("))[1];
    assert.match(func, /con los privilegios de su dueño postgres \(SECURITY DEFINER\)\. Si RLS la limita depende de ese rol/);
    assert.match(func, /dueño con BYPASSRLS: true/); assert.match(func, /dueño es dueño de public\.rutinas: true/);
    assert.doesNotMatch(func, /no la limita RLS/); assert.match(func, /anon=true/); assert.match(func, /INDICIO menciona auth\.uid\(\) o auth\.jwt\(\): false/);
    assert.equal(f["padrón it_authz.entrenadores_autorizados existe (RLS v1 aplicada)"], "false");
    assert.equal(f["tu cuenta figura en el padrón"], "no aplica: el padrón no existe");
    assert.equal(f["sin cuenta vinculada (perderían acceso con RLS v1)"], "2");
    assert.equal(f["cuentas con alumno_id que no existe (huérfanas)"], "1");
    assert.equal(f["con otro entrenador_id (sin gestor con RLS v1)"], "1");
    assert.equal(f["borradores (sin alumno, no plantilla)"], "2");
    assert.equal(f["borradores ANTIGUOS compartidos (entrenador_principal): decisión pendiente"], "1");
    assert.equal(f["borradores con tu uid"], "1");
    assert.equal(f["asignadas que tu cuenta no podría gestionar con RLS v1"], "1");
  });

  await test("[" + idType + "] con RLS v1 y con el ajuste: detecta el padrón, tu cuenta en él, las políticas nuevas y el ajuste aplicado", async () => {
    const v1 = correr(nueva(1), conCorreo);
    assert.equal(v1["existe la política acceso_total"], "false"); assert.equal(v1["políticas RLS v1 (it_rls_rutinas_*)"], "4");
    assert.equal(v1["anon SELECT"], "false"); assert.equal(v1["tu cuenta figura en el padrón"], "1");
    assert.equal(v1["ajuste de borradores (4_borradores_dueno.sql) aplicado"], "false");
    const aj = correr(nueva(2), conCorreo);
    assert.equal(aj["ajuste de borradores (4_borradores_dueno.sql) aplicado"], "true");
    assert.equal(aj["INDICIO: políticas PERMISSIVE con USING true o WITH CHECK true"], "0");
    assert.equal(aj["ajuste de asignación (6_asignacion_gestor.sql) aplicado"], "false");
    const asig = correr(nueva(3), conCorreo);
    assert.equal(asig["ajuste de asignación (6_asignacion_gestor.sql) aplicado"], "true");
    assert.equal(asig["ajuste de borradores (4_borradores_dueno.sql) aplicado"], "true");
  });
}
pg.stop();
console.log("\n# test-pgDiagnosticoRutinas: " + n + " pruebas OK (PostgreSQL local, transacción de solo lectura; NO Supabase)");
