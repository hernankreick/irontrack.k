// Rutinas SIN ASIGNAR en la capa de datos: PostgreSQL LOCAL descartable con la migracion RLS v1 versionada (docs/rls-v1/1_migracion.sql).
// NO es Supabase: el JWT se simula con request.jwt.claims y PostgREST se emula (scripts/lib/pgRest.mjs); SQL, politicas y triggers son reales.
// Comprueba: (1) con RLS v1 ningun alumno lee ni modifica una rutina sin asignar; el entrenador la crea, la lee con la misma consulta de la app,
// la edita y asigna; (2) hasta asignar, el alumno conserva su rutina; despues accede a la nueva. (3) Estado ACTUAL de produccion (acceso_total,
// sin RLS v1): la base NO aisla (la app del alumno no la pide, pero un cliente con la clave anon podria leerla) => se informa, no se oculta.
//   node scripts/test-pgRutinaSinAsignar.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LocalPg, ESQUEMA_BASE, available } from "./lib/pgLocal.mjs";
import { esquemaApp } from "./lib/pgEsquemaApp.mjs";
import { makeRest } from "./lib/pgRest.mjs";
import { cleanRutinaWriteBody, selectCurrentRoutine } from "../lib/routineStore.js";
import { withInitialSemanaActiva } from "../lib/rutinaOperationalState.js";
import { entrenadorIdsSinAsignar, filtrarRutinasSinAsignar } from "../lib/rutinaSinAsignar.js";

if (!available()) { console.log("# omitido: no hay PostgreSQL local (binarios initdb/postgres/psql). Esta suite NO se considera ejecutada."); process.exit(0); }
const MIG = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "docs", "rls-v1", "1_migracion.sql"), "utf8");
let n = 0; const test = async (name, fn) => { await fn(); n++; console.log("ok -", name); };
const U = (c, i) => c.repeat(8) + "-" + c.repeat(4) + "-4" + c.repeat(3) + "-8" + c.repeat(3) + "-" + String(i).padStart(12, "0");
const C1 = U("c", 1), UA = U("a", 1), UB = U("b", 1), IA = U("1", 1), IB = U("2", 1), RA = U("5", 1);
const claims = { coach: (u) => ({ sub: u, role: "authenticated" }), alumno: (u, id) => ({ sub: u, role: "authenticated", app_metadata: { alumno_id: id } }) };
const SEED = `
insert into auth.users (id, email, raw_app_meta_data) values ('${C1}','entrenador@irontrack.app','{}'),('${UA}','a@t.test','{"alumno_id":"${IA}"}'),('${UB}','b@t.test','{"alumno_id":"${IB}"}');
insert into public.alumnos (id, nombre, email, entrenador_id) values ('${IA}','A','a@t.test','entrenador_principal'),('${IB}','B','b@t.test','${C1}');
insert into public.entrenadores (id, email, nombre) values ('${C1}','entrenador@irontrack.app','Coach 1'),('entrenador_principal',null,'Principal');
insert into public.rutinas (id, alumno_id, entrenador_id, nombre, es_plantilla, datos, created_at) values ('${RA}','${IA}','entrenador_principal','Actual de A',false,'{"semana_activa":3,"days":[{"label":"actual"}]}', '2026-11-01T10:00:00Z');
`;
const DIAS = [{ label: "Día 1", warmup: [], exercises: [{ id: "sq", sets: "4", reps: "8", kg: "60", pause: 90, note: "controlado", weeks: [{ kg: "60" }, { kg: "62.5" }, { kg: "65" }, { kg: "67.5" }] }] }];
const pg = new LocalPg().start();
const ROLES = ESQUEMA_BASE.split("\n").find((l) => l.startsWith("create role"));
pg.sql(ROLES, "postgres");

for (const idType of ["text", "uuid"]) {
  const tpl = "sa_tpl_" + idType; pg.createDb(tpl); assert.ok(pg.sql(ESQUEMA_BASE.replace(ROLES, "") + esquemaApp(idType), tpl).ok);
  let k = 0;
  const nueva = (migrar) => {
    const db = "sa_" + idType + "_" + (++k); pg.createDb(db, tpl); const r0 = pg.sql(SEED, db); assert.ok(r0.ok, r0.stderr);
    if (migrar) {
      pg.sql("create schema if not exists it_authz; create table if not exists it_authz.entrenadores_autorizados (uid uuid primary key, nota text, created_at timestamptz not null default now()); insert into it_authz.entrenadores_autorizados (uid) values ('" + C1 + "');", db);
      const m = pg.sql(MIG, db); assert.ok(m.ok, m.error && m.error.message);
    }
    return db;
  };
  const como = (db, c) => makeRest(pg, db, { claims: c });
  // Misma consulta que sb.getRutinasSinAsignar (alumno_id is null AND entrenador_id in (uid, legado)); el emulador no tiene in.(): una por id.
  const leerSinAsignar = async (api, uid) => {
    const out = [];
    for (const e of entrenadorIdsSinAsignar(uid)) { const r = await api.get("rutinas?alumno_id=is.null&entrenador_id=eq." + e + "&select=*"); assert.ok(r.ok, JSON.stringify(r.data)); out.push(...r.data); }
    return filtrarRutinasSinAsignar(out);
  };

  await test("[" + idType + "] RLS v1: el entrenador guarda una rutina sin asignar, la recupera, la edita y la asigna; ningún alumno la ve antes", async () => {
    const db = nueva(true); const c = como(db, claims.coach(C1)), a = como(db, claims.alumno(UA, IA)), b = como(db, claims.alumno(UB, IB));
    // Guardar (mismo body que la app: cleanRutinaWriteBody + withInitialSemanaActiva).
    const body = withInitialSemanaActiva(cleanRutinaWriteBody({ nombre: "Próxima de A", alumno_id: null, sin_asignar: true, entrenador_id: "entrenador_principal", es_plantilla: false, datos: { days: DIAS, alumno: "", note: "nota" } }));
    const ins = await c.post("rutinas", body); assert.equal(ins.status, 201, JSON.stringify(ins.data));
    const draftId = ins.data[0].id;
    // Recuperar tras "recargar" (consulta nueva, sin estado del navegador).
    const lista = await leerSinAsignar(c, C1);
    assert.deepEqual(lista.map((r) => String(r.id)), [String(draftId)]);
    assert.deepEqual(lista[0].datos.days, DIAS, "toda la programación persiste");
    // Ningún alumno la ve ni la toca (ni pidiéndola por id).
    for (const al of [a, b]) {
      assert.equal((await al.get("rutinas?id=eq." + draftId + "&select=id")).data.length, 0, "alumno no la lee");
      assert.equal((await al.get("rutinas?alumno_id=is.null&select=id")).data.length, 0, "alumno no lista las sin asignar");
      const p = await al.patch("rutinas?id=eq." + draftId, { alumno_id: IA, nombre: "mia" });
      assert.ok(!p.ok || p.data.length === 0, "alumno no se la apropia: " + JSON.stringify(p.data));
      const d = await al.delete("rutinas?id=eq." + draftId); assert.ok(!d.ok || d.data.length === 0, "alumno no la borra");
    }
    // A conserva su rutina y su semana.
    const deA = (await a.get("rutinas?select=*")).data;
    assert.deepEqual(deA.map((r) => String(r.id)), [String(RA)]); assert.equal(selectCurrentRoutine(deA, IA).datos.semana_activa, 3);
    // Editar (UPDATE del entrenador) y sigue sin asignar.
    const DIAS2 = JSON.parse(JSON.stringify(DIAS)); DIAS2[0].exercises[0].weeks[3].kg = "70";
    const up = await c.patch("rutinas?id=eq." + draftId, { nombre: "Próxima de A v2", datos: { days: DIAS2, alumno: "", note: "nota 2" } });
    assert.equal(up.data.length, 1); assert.equal(up.data[0].alumno_id, null);
    assert.equal((await a.get("rutinas?id=eq." + draftId + "&select=id")).data.length, 0, "tras editar sigue invisible para A");
    // Asignar: fila nueva del alumno (RoutineCard «Asignar» / Mis alumnos), con semana 1.
    const asign = await c.post("rutinas", withInitialSemanaActiva(cleanRutinaWriteBody({ nombre: "Próxima de A v2", alumno_id: IA, entrenador_id: "entrenador_principal", datos: { days: DIAS2, alumno: "A", note: "nota 2" } })));
    assert.equal(asign.status, 201, JSON.stringify(asign.data));
    const deA2 = (await a.get("rutinas?select=*")).data;
    const vigente = selectCurrentRoutine(deA2, IA);
    assert.equal(String(vigente.id), String(asign.data[0].id), "A accede a la nueva"); assert.equal(vigente.datos.semana_activa, 1);
    assert.deepEqual(vigente.datos.days, DIAS2);
    assert.ok(deA2.some((r) => String(r.id) === String(RA)), "su rutina anterior sigue (historial)");
    assert.equal((await b.get("rutinas?select=id")).data.length, 0, "B no ve nada de A");
    assert.equal((await a.get("rutinas?id=eq." + draftId + "&select=id")).data.length, 0, "la versión sin asignar sigue siendo solo del entrenador");
  });

  await test("[" + idType + "] estado ACTUAL (acceso_total, RLS v1 sin aplicar): la base NO aísla; la app del alumno solo pide sus filas por alumno_id", async () => {
    const db = nueva(false); const c = como(db, claims.coach(C1)), a = como(db, claims.alumno(UA, IA));
    const ins = await c.post("rutinas", cleanRutinaWriteBody({ nombre: "Próxima", alumno_id: null, sin_asignar: true, entrenador_id: "entrenador_principal", datos: { days: DIAS } }));
    assert.equal(ins.status, 201);
    assert.equal((await a.get("rutinas?alumno_id=eq." + IA + "&select=id")).data.length, 1, "consulta real del alumno: solo la suya");
    assert.equal((await a.get("rutinas?id=eq." + ins.data[0].id + "&select=id")).data.length, 1, "BRECHA PREEXISTENTE: sin RLS v1 cualquier sesión puede leerla pidiéndola directamente");
  });
}
pg.stop();
console.log("\n# test-pgRutinaSinAsignar: " + n + " pruebas OK (PostgreSQL local con RLS v1; NO Supabase Auth ni PostgREST real)");
