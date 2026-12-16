// Asignación de rutinas solo a alumnos propios: PostgreSQL LOCAL descartable con RLS v1 (docs/rls-v1/1_migracion.sql)
// + docs/rls-v1/6_asignacion_gestor.sql (con y sin 4_borradores_dueno.sql). NO es Supabase: el JWT se simula con request.jwt.claims y PostgREST
// se emula (scripts/lib/pgRest.mjs); SQL, políticas y triggers son reales. Los cuerpos de escritura son los de la app (mismas funciones de lib/).
// Entrenadores ficticios C1 y C2 (autorizados). Alumna A (de C1, rutina vigente en Semana 3), alumno B (de C2, Semana 2) y alumno L (legado).
//   node scripts/test-pgAsignacionGestor.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LocalPg, ESQUEMA_BASE, available } from "./lib/pgLocal.mjs";
import { esquemaApp } from "./lib/pgEsquemaApp.mjs";
import { makeRest } from "./lib/pgRest.mjs";
import { cleanRutinaWriteBody, selectCurrentRoutine } from "../lib/routineStore.js";
import { withInitialSemanaActiva } from "../lib/rutinaOperationalState.js";
import { conDuenoDelBorrador, ENTRENADOR_LEGADO } from "../lib/rutinaSinAsignar.js";

if (!available()) { console.log("# omitido: no hay PostgreSQL local (binarios initdb/postgres/psql). Esta suite NO se considera ejecutada."); process.exit(0); }
const D = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "docs", "rls-v1");
const leer = (f) => readFileSync(path.join(D, f), "utf8");
const MIG = leer("1_migracion.sql"), BORR = leer("4_borradores_dueno.sql"), ASIG = leer("6_asignacion_gestor.sql"), ASIG_RB = leer("6_asignacion_gestor_rollback.sql"), RB_V1 = leer("3_rollback.sql");
let n = 0; const test = async (name, fn) => { await fn(); n++; console.log("ok -", name); };
const U = (c, i) => c.repeat(8) + "-" + c.repeat(4) + "-4" + c.repeat(3) + "-8" + c.repeat(3) + "-" + String(i).padStart(12, "0");
const C1 = U("c", 1), C2 = U("d", 2), UA = U("a", 1), UB = U("b", 2), IA = U("1", 1), IB = U("2", 2), IL = U("3", 3), RA = U("5", 1), RB = U("6", 2);
const claims = { coach: (u) => ({ sub: u, role: "authenticated" }), alumno: (u, id) => ({ sub: u, role: "authenticated", app_metadata: { alumno_id: id } }) };
const SEED = `
insert into auth.users (id, email, raw_app_meta_data) values ('${C1}','c1@t.test','{}'),('${C2}','c2@t.test','{}'),('${UA}','a@t.test','{"alumno_id":"${IA}"}'),('${UB}','b@t.test','{"alumno_id":"${IB}"}');
insert into public.alumnos (id, nombre, email, entrenador_id) values ('${IA}','A','a@t.test','${C1}'),('${IB}','B','b@t.test','${C2}'),('${IL}','L','l@t.test','entrenador_principal');
insert into public.entrenadores (id, email, nombre) values ('${C1}','c1@t.test','Coach 1'),('${C2}','c2@t.test','Coach 2'),('entrenador_principal',null,'Principal');
insert into public.rutinas (id, alumno_id, entrenador_id, nombre, es_plantilla, datos, created_at) values
  ('${RA}','${IA}','entrenador_principal','Actual de A',false,'{"semana_activa":3,"days":[{"label":"a"}]}','2026-11-01T10:00:00Z'),
  ('${RB}','${IB}','${C2}','Actual de B',false,'{"semana_activa":2,"days":[{"label":"b"}]}','2026-11-01T10:00:00Z');
`;
const DIAS = [{ label: "Día 1", warmup: [], exercises: [{ id: "sq", sets: "4", reps: "8", kg: "60" }] }];
// «Asignar» desde la tarjeta (RoutineCard: entrenador_id legado) y desde «Mis alumnos» (assignRut: uid del entrenador).
const desdeTarjeta = (alumnoId) => ({ nombre: "Nueva", alumno_id: alumnoId, datos: { days: DIAS, alumno: "x", note: "" }, entrenador_id: ENTRENADOR_LEGADO, es_plantilla: false, sin_asignar: false });
const desdeMisAlumnos = (alumnoId, uid) => ({ nombre: "Nueva (Mis alumnos)", alumno_id: alumnoId, datos: { days: DIAS }, entrenador_id: uid });
const crear = async (api, uid, payload) => api.post("rutinas", await conDuenoDelBorrador(withInitialSemanaActiva(cleanRutinaWriteBody(payload)), async () => uid));

const pg = new LocalPg().start();
const ROLES = ESQUEMA_BASE.split("\n").find((l) => l.startsWith("create role"));
pg.sql(ROLES, "postgres");

for (const idType of ["text", "uuid"]) {
  const tpl = "ag_tpl_" + idType; pg.createDb(tpl); assert.ok(pg.sql(ESQUEMA_BASE.replace(ROLES, "") + esquemaApp(idType), tpl).ok);
  let k = 0;
  const nueva = ({ asig = true, borr = false } = {}) => {
    const db = "ag_" + idType + "_" + (++k); pg.createDb(db, tpl); const r0 = pg.sql(SEED, db); assert.ok(r0.ok, r0.stderr);
    pg.sql("create schema if not exists it_authz; create table if not exists it_authz.entrenadores_autorizados (uid uuid primary key, nota text, created_at timestamptz not null default now()); insert into it_authz.entrenadores_autorizados (uid) values ('" + C1 + "'),('" + C2 + "');", db);
    const m = pg.sql(MIG, db); assert.ok(m.ok, m.error && m.error.message);
    if (borr) assert.ok(pg.sql(BORR, db).ok);
    if (asig) { const a = pg.sql(ASIG, db); assert.ok(a.ok, a.error && a.error.message); }
    return db;
  };
  const como = (db, c) => makeRest(pg, db, { claims: c });
  const total = (db) => pg.rows("select count(*)::int c from public.rutinas", db)[0].c;
  const vigente = async (api, id) => { const filas = (await api.get("rutinas?select=*")).data; const v = selectCurrentRoutine(filas, id); return v ? String(v.id) + "/" + v.datos.semana_activa : null; };

  for (const borr of [false, true]) {
    const etq = "[" + idType + (borr ? " + ajuste de borradores" : "") + "] ";

    await test(etq + "el entrenador asigna a su alumna (desde la tarjeta y desde «Mis alumnos») y ella recibe la nueva en Semana 1", async () => {
      const db = nueva({ borr }); const c1 = como(db, claims.coach(C1)), a = como(db, claims.alumno(UA, IA));
      assert.equal(await vigente(a, IA), RA + "/3");
      const t = await crear(c1, C1, desdeTarjeta(IA)); assert.equal(t.status, 201, JSON.stringify(t.data));
      assert.equal(await vigente(a, IA), String(t.data[0].id) + "/1");
      const m = await crear(c1, C1, desdeMisAlumnos(IA, C1)); assert.equal(m.status, 201, JSON.stringify(m.data));
      assert.equal(await vigente(a, IA), String(m.data[0].id) + "/1");
      // Editar una rutina de su alumna y que ella avance la semana siguen funcionando.
      const ed = await c1.patch("rutinas?id=eq." + RA, cleanRutinaWriteBody({ nombre: "Actual de A (editada)", alumno_id: IA, entrenador_id: ENTRENADOR_LEGADO, datos: { days: DIAS } }));
      assert.equal(ed.data.length, 1, JSON.stringify(ed.data));
      const fila = (await a.get("rutinas?id=eq." + m.data[0].id + "&select=*")).data[0];
      const av = await a.patch("rutinas?id=eq." + m.data[0].id, { datos: Object.assign({}, fila.datos, { semana_activa: 2 }) });
      assert.equal(av.data.length, 1, JSON.stringify(av.data)); assert.equal(av.data[0].datos.semana_activa, 2);
    });

    await test(etq + "la base rechaza asignar a un alumno de otro entrenador y la rutina vigente del alumno se conserva", async () => {
      const db = nueva({ borr }); const c1 = como(db, claims.coach(C1)), c2 = como(db, claims.coach(C2));
      const a = como(db, claims.alumno(UA, IA)), b = como(db, claims.alumno(UB, IB));
      const n0 = total(db);
      for (const [api, uid, alumnoId, alumnoApi, antes] of [[c1, C1, IB, b, RB + "/2"], [c2, C2, IA, a, RA + "/3"]]) {
        for (const payload of [desdeTarjeta(alumnoId), desdeMisAlumnos(alumnoId, uid)]) {
          const r = await crear(api, uid, payload);
          assert.equal(r.ok, false); assert.equal(r.status, 403, JSON.stringify(r.data)); assert.equal(r.data.code, "42501");
          assert.equal(await vigente(alumnoApi, alumnoId), antes, "la rutina vigente y su semana no cambian");
        }
      }
      assert.equal(total(db), n0, "no quedó ninguna fila nueva");
      // Tampoco se puede llevar una fila propia a un alumno ajeno editándola (reasignar).
      const borrador = await crear(c1, C1, { nombre: "Borrador", alumno_id: null, sin_asignar: true, entrenador_id: ENTRENADOR_LEGADO, datos: { days: DIAS } });
      assert.equal(borrador.status, 201);
      const re = await c1.patch("rutinas?id=eq." + borrador.data[0].id, { alumno_id: IB });
      assert.equal(re.ok, false); assert.equal(re.status, 403);
      assert.equal(await vigente(b, IB), RB + "/2");
      const re2 = await c2.patch("rutinas?id=eq." + RB, { alumno_id: IA });
      assert.equal(re2.ok, false); assert.equal(await vigente(a, IA), RA + "/3");
    });

    await test(etq + "borradores, plantillas y alumnos legados: sin cambios respecto de RLS v1", async () => {
      const db = nueva({ borr }); const c1 = como(db, claims.coach(C1)), c2 = como(db, claims.coach(C2));
      assert.equal((await crear(c1, C1, { nombre: "B", alumno_id: null, sin_asignar: true, entrenador_id: ENTRENADOR_LEGADO, datos: {} })).status, 201, "borrador");
      assert.equal((await c1.post("rutinas", cleanRutinaWriteBody({ nombre: "P", alumno_id: null, es_plantilla: true, entrenador_id: ENTRENADOR_LEGADO, datos: {} }))).status, 201, "plantilla");
      // Alumno con entrenador_id legado: RLS v1 lo considera gestionado por todo entrenador autorizado (límite documentado).
      assert.equal((await crear(c1, C1, desdeTarjeta(IL))).status, 201);
      assert.equal((await crear(c2, C2, desdeTarjeta(IL))).status, 201, "legado: compartido (dato a resolver)");
    });
  }

  await test("[" + idType + "] contraste, idempotencia y rollback", async () => {
    const db = nueva({ asig: false }); const c2 = como(db, claims.coach(C2)), a = como(db, claims.alumno(UA, IA));
    const r = await crear(c2, C2, desdeTarjeta(IA)); assert.equal(r.status, 201, "RLS v1 sola: el hallazgo se reproduce");
    assert.notEqual(await vigente(a, IA), RA + "/3", "RLS v1 sola: la rutina vigente de A cambia");
    assert.ok(pg.sql(ASIG, db).ok); assert.ok(pg.sql(ASIG, db).ok, "reejecución");
    // Verificación oficial V2 (2_verificacion.sql): ninguna política incondicional ni fuera de it_rls_*.
    const V2 = leer("2_verificacion.sql").split("\n").filter((l, i, a) => i > 0 && /^-- V2\./.test(a[i - 1]) || (i > 1 && /^-- V2\./.test(a[i - 2])) || (i > 2 && /^-- V2\./.test(a[i - 3]))).join("\n").replace(/;\s*$/, "");
    assert.match(V2, /^select tablename, policyname, qual/);
    assert.equal(pg.rows(V2, db).length, 0, "V2 sigue en 0 filas con el ajuste");
    assert.equal((await crear(c2, C2, desdeMisAlumnos(IA, C2))).status, 403);
    assert.ok(pg.sql(ASIG_RB, db).ok);
    assert.equal((await crear(c2, C2, desdeMisAlumnos(IA, C2))).status, 201, "rollback: vuelve a RLS v1");
    assert.ok(pg.sql(ASIG, db).ok); assert.ok(pg.sql(RB_V1, db).ok);
    assert.equal(pg.rows("select count(*)::int c from pg_policies where policyname like 'it\\_rls\\_rutinas\\_asignacion%'", db)[0].c, 0, "3_rollback.sql también las quita");
    const dbSin = "ag_" + idType + "_sinrls"; pg.createDb(dbSin, tpl);
    const s = pg.sql(ASIG, dbSin); assert.equal(s.ok, false); assert.match(s.error.message, /RLS v1 no está aplicada/);
  });
}
pg.stop();
console.log("\n# test-pgAsignacionGestor: " + n + " pruebas OK (PostgreSQL local con RLS v1 + ajuste de asignación; NO Supabase Auth ni PostgREST real)");
