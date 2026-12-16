// Dueño de los BORRADORES (rutinas sin asignar) en la capa de datos: PostgreSQL LOCAL descartable con RLS v1 (docs/rls-v1/1_migracion.sql)
// + el ajuste docs/rls-v1/4_borradores_dueno.sql. NO es Supabase: el JWT se simula con request.jwt.claims y PostgREST se emula
// (scripts/lib/pgRest.mjs); SQL, políticas y triggers son reales. Los cuerpos de escritura son los de la app (mismas funciones de lib/).
// Dos entrenadores ficticios autorizados (C1 dueño, C2 ajeno) y una alumna (A, de C1) con su rutina activa en Semana 3.
//   node scripts/test-pgBorradoresDueno.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LocalPg, ESQUEMA_BASE, available } from "./lib/pgLocal.mjs";
import { esquemaApp } from "./lib/pgEsquemaApp.mjs";
import { makeRest } from "./lib/pgRest.mjs";
import { cleanRutinaWriteBody, selectCurrentRoutine } from "../lib/routineStore.js";
import { withInitialSemanaActiva } from "../lib/rutinaOperationalState.js";
import { conDuenoDelBorrador, sinCambiarDueno, entrenadorIdsSinAsignar, filtrarRutinasSinAsignar, ENTRENADOR_LEGADO } from "../lib/rutinaSinAsignar.js";

if (!available()) { console.log("# omitido: no hay PostgreSQL local (binarios initdb/postgres/psql). Esta suite NO se considera ejecutada."); process.exit(0); }
const D = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "docs", "rls-v1");
const MIG = readFileSync(path.join(D, "1_migracion.sql"), "utf8");
const AJUSTE = readFileSync(path.join(D, "4_borradores_dueno.sql"), "utf8");
const AJUSTE_RB = readFileSync(path.join(D, "4_borradores_dueno_rollback.sql"), "utf8");
const RB_V1 = readFileSync(path.join(D, "3_rollback.sql"), "utf8");
let n = 0; const test = async (name, fn) => { await fn(); n++; console.log("ok -", name); };
const U = (c, i) => c.repeat(8) + "-" + c.repeat(4) + "-4" + c.repeat(3) + "-8" + c.repeat(3) + "-" + String(i).padStart(12, "0");
const C1 = U("c", 1), C2 = U("d", 2), CX = U("f", 3), UA = U("a", 1), IA = U("1", 1), RA = U("5", 1), RL = U("6", 1), RU = U("7", 1);
const claims = { coach: (u) => ({ sub: u, role: "authenticated" }), alumno: (u, id) => ({ sub: u, role: "authenticated", app_metadata: { alumno_id: id } }) };
const SEED = `
insert into auth.users (id, email, raw_app_meta_data) values ('${C1}','c1@t.test','{}'),('${C2}','c2@t.test','{}'),('${CX}','x@t.test','{}'),('${UA}','a@t.test','{"alumno_id":"${IA}"}');
insert into public.alumnos (id, nombre, email, entrenador_id) values ('${IA}','A','a@t.test','${C1}');
insert into public.entrenadores (id, email, nombre) values ('${C1}','c1@t.test','Coach 1'),('${C2}','c2@t.test','Coach 2'),('entrenador_principal',null,'Principal');
insert into public.rutinas (id, alumno_id, entrenador_id, nombre, es_plantilla, datos, created_at) values
  ('${RA}','${IA}','entrenador_principal','Actual de A',false,'{"semana_activa":3,"days":[{"label":"actual"}]}','2026-11-01T10:00:00Z'),
  ('${RL}',null,'entrenador_principal','Borrador antiguo compartido',false,'{"days":[]}','2026-10-01T10:00:00Z');
`;
const DIAS = [{ label: "Día 1", warmup: [], exercises: [{ id: "sq", sets: "4", reps: "8", kg: "60", pause: 90, note: "controlado", weeks: [{ kg: "60" }, { kg: "62.5" }, { kg: "65" }, { kg: "67.5" }] }] }];
// Mismos payloads que RoutineCard / RutinaView (envían 'entrenador_principal'); App.jsx aplica conDuenoDelBorrador / sinCambiarDueno.
const payloadBorrador = (nombre, days) => ({ nombre, alumno_id: null, datos: { days, alumno: "", note: "nota" }, entrenador_id: ENTRENADOR_LEGADO, es_plantilla: false, sin_asignar: true });
const payloadAsignada = (nombre, alumnoId, days) => ({ nombre, alumno_id: alumnoId, datos: { days, alumno: "A", note: "nota" }, entrenador_id: ENTRENADOR_LEGADO, es_plantilla: false, sin_asignar: false });
const crearComoApp = async (api, uid, payload) => api.post("rutinas", await conDuenoDelBorrador(withInitialSemanaActiva(cleanRutinaWriteBody(payload)), async () => uid));
const editarComoApp = (api, id, payload) => api.patch("rutinas?id=eq." + id, sinCambiarDueno(cleanRutinaWriteBody(payload)));
const noPudo = (r) => !r.ok || (Array.isArray(r.data) && r.data.length === 0);

const pg = new LocalPg().start();
const ROLES = ESQUEMA_BASE.split("\n").find((l) => l.startsWith("create role"));
pg.sql(ROLES, "postgres");

for (const idType of ["text", "uuid"]) {
  const tpl = "bd_tpl_" + idType; pg.createDb(tpl); assert.ok(pg.sql(ESQUEMA_BASE.replace(ROLES, "") + esquemaApp(idType), tpl).ok);
  let k = 0;
  const nueva = ({ ajuste = true } = {}) => {
    const db = "bd_" + idType + "_" + (++k); pg.createDb(db, tpl); const r0 = pg.sql(SEED, db); assert.ok(r0.ok, r0.stderr);
    pg.sql("create schema if not exists it_authz; create table if not exists it_authz.entrenadores_autorizados (uid uuid primary key, nota text, created_at timestamptz not null default now()); insert into it_authz.entrenadores_autorizados (uid) values ('" + C1 + "'),('" + C2 + "');", db);
    const m = pg.sql(MIG, db); assert.ok(m.ok, m.error && m.error.message);
    if (ajuste) { const a = pg.sql(AJUSTE, db); assert.ok(a.ok, a.error && a.error.message); }
    return db;
  };
  const como = (db, c) => makeRest(pg, db, { claims: c });
  const leerSinAsignar = async (api, uid) => {
    const out = [];
    for (const e of entrenadorIdsSinAsignar(uid)) { const r = await api.get("rutinas?alumno_id=is.null&entrenador_id=eq." + e + "&select=*"); assert.ok(r.ok, JSON.stringify(r.data)); out.push(...r.data); }
    return filtrarRutinasSinAsignar(out);
  };
  const fila = (db, id) => pg.rows("select alumno_id::text, entrenador_id::text, nombre, datos from public.rutinas where id::text = '" + id + "'", db)[0];

  await test("[" + idType + "] el dueño crea, recupera, edita y asigna su borrador; el otro entrenador no lo lee, edita ni borra; la alumna conserva su rutina hasta asignar", async () => {
    const db = nueva(); const c1 = como(db, claims.coach(C1)), c2 = como(db, claims.coach(C2)), a = como(db, claims.alumno(UA, IA));
    const ins = await crearComoApp(c1, C1, payloadBorrador("Próximo bloque de A", DIAS));
    assert.equal(ins.status, 201, JSON.stringify(ins.data));
    const id = ins.data[0].id;
    assert.equal(String(ins.data[0].entrenador_id), C1, "dueño = uid del entrenador autenticado");
    // Recuperar tras recargar: misma consulta que la app.
    const lista1 = await leerSinAsignar(c1, C1);
    assert.ok(lista1.some((r) => String(r.id) === String(id))); assert.deepEqual(lista1.find((r) => String(r.id) === String(id)).datos.days, DIAS);
    // El otro entrenador: no lo lista, no lo lee por id, no lo edita, no lo borra, no se lo apropia.
    assert.ok(!(await leerSinAsignar(c2, C2)).some((r) => String(r.id) === String(id)), "C2 no lo lista");
    assert.equal((await c2.get("rutinas?id=eq." + id + "&select=id")).data.length, 0, "C2 no lo lee por id");
    assert.ok(noPudo(await editarComoApp(c2, id, payloadBorrador("editado por C2", []))), "C2 no lo edita");
    assert.ok(noPudo(await c2.patch("rutinas?id=eq." + id, { entrenador_id: C2 })), "C2 no se lo apropia");
    assert.ok(noPudo(await c2.delete("rutinas?id=eq." + id)), "C2 no lo borra");
    assert.equal(fila(db, id).nombre, "Próximo bloque de A");
    // La alumna no lo ve y conserva su rutina activa en Semana 3.
    assert.equal((await a.get("rutinas?id=eq." + id + "&select=id")).data.length, 0);
    let deA = (await a.get("rutinas?select=*")).data;
    assert.equal(String(selectCurrentRoutine(deA, IA).id), String(RA)); assert.equal(selectCurrentRoutine(deA, IA).datos.semana_activa, 3);
    // El dueño edita (con la app y con un cliente viejo que envía el valor compartido): el dueño no cambia.
    const DIAS2 = JSON.parse(JSON.stringify(DIAS)); DIAS2[0].exercises[0].weeks[3].kg = "70";
    const ed = await editarComoApp(c1, id, payloadBorrador("Próximo bloque de A v2", DIAS2));
    assert.equal(ed.data.length, 1); assert.equal(String(ed.data[0].entrenador_id), C1);
    const viejo = await c1.patch("rutinas?id=eq." + id, cleanRutinaWriteBody(payloadBorrador("Próximo bloque de A v3", DIAS2)));
    assert.equal(viejo.data.length, 1); assert.equal(String(viejo.data[0].entrenador_id), C1, "cliente viejo: el trigger conserva el dueño");
    assert.ok(!(await leerSinAsignar(c2, C2)).some((r) => String(r.id) === String(id)), "tras editar sigue siendo solo de C1");
    deA = (await a.get("rutinas?select=*")).data;
    assert.equal(String(selectCurrentRoutine(deA, IA).id), String(RA), "antes de asignar: la alumna sigue igual"); assert.equal(selectCurrentRoutine(deA, IA).datos.semana_activa, 3);
    // Asignar (mismo payload que RoutineCard «Asignar»): fila nueva de la alumna en Semana 1; el borrador queda como estaba.
    const asig = await crearComoApp(c1, C1, payloadAsignada("Próximo bloque de A v3", IA, DIAS2));
    assert.equal(asig.status, 201, JSON.stringify(asig.data));
    deA = (await a.get("rutinas?select=*")).data;
    const vigente = selectCurrentRoutine(deA, IA);
    assert.equal(String(vigente.id), String(asig.data[0].id)); assert.equal(vigente.datos.semana_activa, 1); assert.deepEqual(vigente.datos.days, DIAS2);
    assert.ok(deA.some((r) => String(r.id) === String(RA)), "su rutina anterior sigue (historial)");
    assert.equal(fila(db, id).alumno_id, null); assert.equal(fila(db, id).entrenador_id, C1);
    // La alumna sigue pudiendo avanzar la semana de su rutina nueva (convive con el trigger de RLS v1).
    const av = await a.patch("rutinas?id=eq." + asig.data[0].id, { datos: Object.assign({}, vigente.datos, { semana_activa: 2 }) });
    assert.equal(av.data.length, 1, JSON.stringify(av.data)); assert.equal(av.data[0].datos.semana_activa, 2);
    assert.equal(String(av.data[0].entrenador_id), String(asig.data[0].entrenador_id));
  });

  await test("[" + idType + "] RLS: no se puede crear un borrador nuevo con el identificador compartido ni a nombre de otro; asignadas y plantillas como antes", async () => {
    const db = nueva(); const c1 = como(db, claims.coach(C1)), c2 = como(db, claims.coach(C2)), cx = como(db, claims.coach(CX));
    const compartido = await c1.post("rutinas", withInitialSemanaActiva(cleanRutinaWriteBody(payloadBorrador("compartido", [])))); // sin conDuenoDelBorrador
    assert.equal(compartido.status, 403, JSON.stringify(compartido.data));
    const ajeno = await c1.post("rutinas", Object.assign(cleanRutinaWriteBody(payloadBorrador("ajeno", [])), { entrenador_id: C2 }));
    assert.equal(ajeno.status, 403);
    const sinDueno = await c1.post("rutinas", Object.assign(cleanRutinaWriteBody(payloadBorrador("sin dueño", [])), { entrenador_id: null }));
    assert.equal(sinDueno.status, 403);
    assert.equal((await crearComoApp(c2, C2, payloadBorrador("de C2", []))).status, 201, "C2 crea los suyos");
    assert.equal((await crearComoApp(cx, CX, payloadBorrador("no autorizado", []))).status, 403, "cuenta fuera del padrón: no");
    const plantilla = await c1.post("rutinas", cleanRutinaWriteBody({ nombre: "Plantilla", alumno_id: null, es_plantilla: true, entrenador_id: ENTRENADOR_LEGADO, datos: { days: [] } }));
    assert.equal(plantilla.status, 201, "plantillas: sin cambios");
    assert.equal((await crearComoApp(c1, C1, payloadAsignada("Asignada RoutineCard", IA, DIAS))).status, 201, "asignar desde la tarjeta: sin cambios");
    const porMisAlumnos = await c1.post("rutinas", withInitialSemanaActiva(cleanRutinaWriteBody({ nombre: "Mis alumnos", alumno_id: IA, entrenador_id: C1, datos: { days: DIAS } })));
    assert.equal(porMisAlumnos.status, 201, "asignar por «Mis alumnos» (uid): sin cambios");
    // HALLAZGO PREEXISTENTE (RLS v1, fuera de este ajuste): para una rutina ASIGNADA, el INSERT exige ser dueño de la fila (es_dueno: uid propio
    // o 'entrenador_principal') O gestionar al alumno; no exige gestionar al alumno. Otro entrenador autorizado puede asignarle una rutina a una
    // alumna que no gestiona, y esa rutina pasa a ser la vigente de la alumna. Lo corrige por separado 6_asignacion_gestor.sql
    // (scripts/test-pgAsignacionGestor.mjs); aquí, sin ese ajuste, se documenta el comportamiento de RLS v1.
    assert.equal((await crearComoApp(c2, C2, payloadAsignada("C2 a alumna de C1", IA, DIAS))).status, 201, "preexistente: con el valor compartido");
    const conUid = await c2.post("rutinas", withInitialSemanaActiva(cleanRutinaWriteBody({ nombre: "C2 con uid", alumno_id: IA, entrenador_id: C2, datos: { days: DIAS } })));
    assert.equal(conUid.status, 201, "preexistente: también con su uid propio");
  });

  await test("[" + idType + "] filas existentes: siguen visibles y editables; una edición no cambia el dueño (ni crea borradores compartidos)", async () => {
    const db = nueva(); const c1 = como(db, claims.coach(C1)), c2 = como(db, claims.coach(C2));
    // Borrador antiguo compartido: lo siguen viendo los entrenadores autorizados y editarlo NO lo migra.
    assert.ok((await leerSinAsignar(c1, C1)).some((r) => String(r.id) === String(RL)));
    assert.ok((await leerSinAsignar(c2, C2)).some((r) => String(r.id) === String(RL)), "compartido como hoy (decisión pendiente)");
    const ed = await editarComoApp(c1, RL, payloadBorrador("Borrador antiguo v2", DIAS));
    assert.equal(ed.data.length, 1); assert.equal(fila(db, RL).entrenador_id, ENTRENADOR_LEGADO, "editar no le cambia el dueño");
    const forzar = await c1.patch("rutinas?id=eq." + RL, { entrenador_id: C1 });
    assert.equal(forzar.data.length, 1); assert.equal(fila(db, RL).entrenador_id, ENTRENADOR_LEGADO, "la API no puede cambiar el dueño");
    // Rutina asignada existente (legado) editada desde la tarjeta: se guarda y conserva el dueño.
    const edA = await c1.patch("rutinas?id=eq." + RA, cleanRutinaWriteBody(payloadAsignada("Actual de A (editada)", IA, DIAS)));
    assert.equal(edA.data.length, 1); assert.equal(fila(db, RA).entrenador_id, ENTRENADOR_LEGADO); assert.equal(fila(db, RA).nombre, "Actual de A (editada)");
    // Rutina asignada con uid (creada por «Mis alumnos») editada desde la tarjeta, que envía el valor compartido: conserva el uid.
    pg.sql("insert into public.rutinas (id, alumno_id, entrenador_id, nombre, es_plantilla, datos) values ('" + RU + "','" + IA + "','" + C1 + "','Asignada con uid',false,'{\"semana_activa\":1}')", db);
    const edU = await c1.patch("rutinas?id=eq." + RU, cleanRutinaWriteBody(payloadAsignada("Asignada con uid (editada)", IA, DIAS)));
    assert.equal(edU.data.length, 1); assert.equal(fila(db, RU).entrenador_id, C1, "antes del ajuste pasaba a 'entrenador_principal'");
    // Convertir una rutina asignada con dueño compartido en borrador: rechazado (sería un borrador compartido nuevo).
    const desasignar = await c1.patch("rutinas?id=eq." + RA, { alumno_id: null });
    assert.equal(desasignar.ok, false); assert.equal(desasignar.status, 403); assert.equal(fila(db, RA).alumno_id, IA);
    // Mantenimiento (postgres / editor SQL, sin JWT): puede migrar un borrador antiguo a un uid (opción a decidir; aquí solo se prueba que es posible).
    assert.ok(pg.sql("update public.rutinas set entrenador_id = '" + C1 + "' where id::text = '" + RL + "'", db).ok);
    assert.equal(fila(db, RL).entrenador_id, C1);
    assert.ok(!(await leerSinAsignar(c2, C2)).some((r) => String(r.id) === String(RL)), "una vez migrado, C2 ya no lo ve");
  });

  await test("[" + idType + "] contraste y rollback: sin el ajuste, RLS v1 acepta borradores nuevos compartidos y que la edición cambie el dueño", async () => {
    const db = nueva({ ajuste: false }); const c1 = como(db, claims.coach(C1)), c2 = como(db, claims.coach(C2));
    const ins = await c1.post("rutinas", withInitialSemanaActiva(cleanRutinaWriteBody(payloadBorrador("compartido", []))));
    assert.equal(ins.status, 201, "RLS v1 sola: acepta 'entrenador_principal'");
    assert.ok((await leerSinAsignar(c2, C2)).some((r) => String(r.id) === String(ins.data[0].id)), "RLS v1 sola: C2 lo ve");
    const propio = await crearComoApp(c1, C1, payloadBorrador("propio", []));
    await c1.patch("rutinas?id=eq." + propio.data[0].id, cleanRutinaWriteBody(payloadBorrador("propio v2", [])));
    assert.equal(fila(db, propio.data[0].id).entrenador_id, ENTRENADOR_LEGADO, "RLS v1 sola: un cliente viejo lo vuelve compartido");
    // Aplicar, volver a aplicar (idempotente) y revertir.
    assert.ok(pg.sql(AJUSTE, db).ok); assert.ok(pg.sql(AJUSTE, db).ok, "reejecución");
    assert.equal((await c1.post("rutinas", withInitialSemanaActiva(cleanRutinaWriteBody(payloadBorrador("x", []))))).status, 403);
    assert.ok(pg.sql(AJUSTE_RB, db).ok);
    assert.equal((await c1.post("rutinas", withInitialSemanaActiva(cleanRutinaWriteBody(payloadBorrador("y", []))))).status, 201, "rollback: vuelve a RLS v1");
    assert.equal(pg.rows("select count(*)::int c from pg_trigger where tgname = 'it_guard_rutinas_dueno'", db)[0].c, 0);
    // El rollback general de RLS v1 también quita el control de dueño (no queda un trigger suelto).
    assert.ok(pg.sql(AJUSTE, db).ok); assert.ok(pg.sql(RB_V1, db).ok);
    assert.equal(pg.rows("select count(*)::int c from pg_trigger where tgname like 'it\\_guard%'", db)[0].c, 0);
    // Sin RLS v1 el ajuste no se aplica (precondición).
    const dbSin = "bd_" + idType + "_sinrls"; pg.createDb(dbSin, tpl);
    const r = pg.sql(AJUSTE, dbSin); assert.equal(r.ok, false); assert.match(r.error.message, /RLS v1 no está aplicada/);
  });
}
pg.stop();
console.log("\n# test-pgBorradoresDueno: " + n + " pruebas OK (PostgreSQL local con RLS v1 + ajuste de dueño; NO Supabase Auth ni PostgREST real)");
