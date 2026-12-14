// Rutinas SIN ASIGNAR: guardar sin alumno, recuperar tras recargar, editar, volver a guardar y asignar más tarde, sin tocar la rutina vigente del
// alumno hasta ese momento. Datos ficticios, sin red (servidor en memoria de la demo QA, que usa las funciones reales de lib/).
import assert from "node:assert/strict";
import { cleanRutinaWriteBody, esRutinaSinAsignar, selectCurrentRoutine, getAssignmentRoutineParts, buildRutinaInsertBody } from "../lib/routineStore.js";
import { actualizarSinDesasignar, entrenadorIdsSinAsignar, filtrarRutinasSinAsignar, ENTRENADOR_LEGADO } from "../lib/rutinaSinAsignar.js";
import { loadCoachRutinas, loadRutinasSinAsignar } from "../lib/coachDataLoaders.js";
import { withInitialSemanaActiva } from "../lib/rutinaOperationalState.js";
import { crearServidorRutinasDemo, rutinaLocalSinAlumno, filaARutinaLocal, MODOS } from "../components/demo/qaPr194DemoData.js";

let n = 0;
const test = async (name, fn) => { await fn(); n++; console.log("ok -", name); };
const clone = (x) => JSON.parse(JSON.stringify(x));
const UID = "11111111-1111-4111-8111-111111111111";
const fakeAuth = { auth: { getSession: async () => ({ data: { session: { user: { id: UID } } }, error: null }) } };
// Mismo payload que RoutineCard.handleSave / RutinaView.handleSaveAll para una rutina sin alumno.
const payloadSinAlumno = (r) => ({ nombre: r.name, alumno_id: null, datos: { days: r.days, alumno: "", note: r.note || "" }, entrenador_id: ENTRENADOR_LEGADO, es_plantilla: false, sin_asignar: true });

await test("cleanRutinaWriteBody: sin alumno y sin pedirlo explícitamente sigue lanzando (no se guarda por descuido)", async () => {
  assert.throws(() => cleanRutinaWriteBody({ nombre: "x", alumno_id: null, datos: {} }), /sin un alumno asignado/);
  assert.throws(() => cleanRutinaWriteBody({ nombre: "x", alumno_id: "", datos: {}, sin_asignar: false }), /sin un alumno asignado/);
});

await test("cleanRutinaWriteBody: sin_asignar => alumno_id NULL, no plantilla, datos.alumno/alumnoId no apuntan a nadie", async () => {
  const b = cleanRutinaWriteBody({ nombre: "P", alumno_id: null, sin_asignar: true, entrenador_id: "e", datos: { days: [{ label: "D1" }], alumno: { id: "a1", nombre: "A" }, alumnoId: "a1", note: "n" } });
  assert.equal(b.alumno_id, null); assert.equal(b.es_plantilla, false); assert.equal(b.datos.alumno, ""); assert.equal("alumnoId" in b.datos, false);
  assert.deepEqual(b.datos.days, [{ label: "D1" }]); assert.equal(b.datos.note, "n");
  assert.equal(esRutinaSinAsignar(b), true);
  assert.equal(withInitialSemanaActiva(b).datos.semana_activa, undefined, "sin asignar no arranca semana (no es de nadie)");
  const conAlumno = cleanRutinaWriteBody({ nombre: "P", alumno_id: "a1", sin_asignar: true, datos: {} });
  assert.equal(conAlumno.alumno_id, "a1", "con alumno, la bandera no desasigna");
  assert.equal(cleanRutinaWriteBody({ nombre: "T", alumno_id: "a1", es_plantilla: true, datos: {} }).alumno_id, null, "plantilla igual que antes");
});

await test("actualizarSinDesasignar: un guardado sin alumno NO desasigna una fila asignada en el servidor; lectura fallida => no escribe", async () => {
  const body = cleanRutinaWriteBody({ nombre: "x", alumno_id: null, sin_asignar: true, datos: {} });
  let escrito = 0; const escribir = async () => { escrito++; return [{ id: "r" }]; };
  assert.deepEqual(await actualizarSinDesasignar(body, async () => ({ data: { alumno_id: "a1", es_plantilla: false }, error: null }), escribir), []);
  assert.equal(await actualizarSinDesasignar(body, async () => ({ data: null, error: { message: "red" } }), escribir), null);
  assert.equal(await actualizarSinDesasignar(body, async () => { throw new TypeError("Failed to fetch"); }, escribir), null);
  assert.equal(escrito, 0);
  assert.equal((await actualizarSinDesasignar(body, async () => ({ data: { alumno_id: null, es_plantilla: false }, error: null }), escribir)).length, 1);
  assert.equal((await actualizarSinDesasignar(body, async () => ({ data: null, error: null }), escribir)).length, 1, "fila inexistente: el UPDATE decide (0 filas)");
  const asignada = cleanRutinaWriteBody({ nombre: "x", alumno_id: "a1", datos: {} });
  let leido = 0;
  await actualizarSinDesasignar(asignada, async () => { leido++; return { data: null, error: null }; }, escribir);
  assert.equal(leido, 0, "un guardado con alumno no agrega lecturas");
  assert.equal(escrito, 3);
});

await test("carga del entrenador: trae las sin asignar de su uid y del valor legado, sin plantillas, aparte de las asignadas", async () => {
  assert.deepEqual(entrenadorIdsSinAsignar(UID), [UID, ENTRENADOR_LEGADO]);
  assert.deepEqual(entrenadorIdsSinAsignar(""), [ENTRENADOR_LEGADO]);
  const filas = [
    { id: "r-asig", alumno_id: "a1", entrenador_id: UID, es_plantilla: false },
    { id: "r-sa1", alumno_id: null, entrenador_id: UID, es_plantilla: false },
    { id: "r-sa2", alumno_id: null, entrenador_id: ENTRENADOR_LEGADO, es_plantilla: false },
    { id: "r-tpl", alumno_id: null, entrenador_id: ENTRENADOR_LEGADO, es_plantilla: true },
    { id: "r-otro", alumno_id: null, entrenador_id: "otro-coach", es_plantilla: false },
  ];
  const pedidos = [];
  const sb = {
    getRutinasByEntrenador: async (id) => filas.filter((f) => f.entrenador_id === id),
    getRutinasByAlumnoIds: async (ids) => filas.filter((f) => ids.includes(f.alumno_id)),
    getRutinasSinAsignar: async (ids) => { pedidos.push(ids); return filas.filter((f) => f.alumno_id == null && ids.includes(f.entrenador_id)); },
  };
  const res = await loadCoachRutinas({ supabaseClient: fakeAuth, sb, alumnosScope: [{ id: "a1" }] });
  assert.deepEqual(res.sinAsignar.map((r) => r.id), ["r-sa1", "r-sa2"]);
  assert.deepEqual(pedidos, [[UID, ENTRENADOR_LEGADO]]);
  assert.ok(!res.mergedResult.some((r) => r.id === "r-sa2"), "las sin asignar no se mezclan en la lista de rutinas de alumnos");
  assert.equal(await loadRutinasSinAsignar({ sb: { getRutinasSinAsignar: async () => null }, entrenadorId: UID }), null, "lectura fallida => null (no vacía la lista)");
  assert.equal(await loadRutinasSinAsignar({ sb: { getRutinasSinAsignar: async () => { throw new Error("x"); } }, entrenadorId: UID }), null);
  assert.deepEqual(await loadRutinasSinAsignar({ sb: { getRutinasSinAsignar: async () => [] }, entrenadorId: UID }), []);
  assert.equal(await loadRutinasSinAsignar({ sb: {}, entrenadorId: UID }), null, "sin la función (versión vieja) no rompe");
  assert.equal(filtrarRutinasSinAsignar([{ id: 1, alumno_id: null }, { id: 1, alumno_id: null }, null]).length, 1);
});

await test("ciclo completo: crear sin alumno -> recargar -> reabrir -> editar -> guardar -> asignar; el alumno conserva su rutina hasta asignar", async () => {
  const srv = crearServidorRutinasDemo({});
  const vigenteAntes = selectCurrentRoutine(srv.filas(), "demo-a1");
  assert.equal(vigenteAntes.id, "demo-r1");
  // 1) Crear y guardar sin alumno (con semanas/progresión, series, cargas, pausas y notas).
  const local = rutinaLocalSinAlumno(1);
  local.days[0].exercises[0].weeks = [{ sets: "4", reps: "8", kg: "60" }, { sets: "4", reps: "6", kg: "65" }, { sets: "5", reps: "5", kg: "70" }, { sets: "3", reps: "3", kg: "75" }];
  local.days[0].exercises[0].note = "Bajar controlado";
  local.days[1].exercises[0].pause = 75;
  const creada = await srv.sb.createRutina(Object.assign(payloadSinAlumno(local), { fecha_inicio: "1/12/2026" }));
  assert.equal(creada.length, 1);
  const draftId = creada[0].id;
  const fila = srv.filas().find((f) => f.id === draftId);
  assert.equal(fila.alumno_id, null); assert.equal(fila.es_plantilla, false); assert.equal(fila.datos.semana_activa, undefined);
  // El alumno: su consulta es por alumno_id, y su rutina vigente no cambia.
  const filasDelAlumno = () => srv.filas().filter((f) => String(f.alumno_id) === "demo-a1");
  assert.ok(!filasDelAlumno().some((f) => f.id === draftId), "el alumno no recibe la rutina sin asignar");
  assert.equal(selectCurrentRoutine(srv.filas(), "demo-a1").id, "demo-r1", "rutina vigente intacta");
  assert.equal(selectCurrentRoutine(srv.filas(), "demo-a1").datos.semana_activa, 2, "semana del alumno intacta");
  // 2) Recargar: vuelve desde el servidor (no del navegador).
  const recargadas = await loadRutinasSinAsignar({ sb: srv.sb, entrenadorId: UID });
  assert.deepEqual(recargadas.map((r) => r.id), [draftId]);
  const reabierta = filaARutinaLocal(recargadas[0]);
  assert.deepEqual(reabierta.days, local.days, "toda la programación se conserva (semanas, series, cargas, pausas, notas)");
  assert.equal(reabierta.note, "Nota de la rutina");
  // 3) Editar y volver a guardar (update), sigue sin asignar.
  reabierta.days[0].exercises[0].weeks[3].kg = "77.5";
  reabierta.days[0].exercises.push({ id: "demo_curl", sets: "3", reps: "12", kg: "12", pause: 45, note: "Agregado" });
  reabierta.name = "Próxima rutina (editada)";
  const upd = await srv.sb.updateRutina(draftId, payloadSinAlumno(reabierta));
  assert.equal(upd.length, 1);
  const tras = srv.filas().find((f) => f.id === draftId);
  assert.equal(tras.nombre, "Próxima rutina (editada)"); assert.equal(tras.alumno_id, null);
  assert.deepEqual(tras.datos.days, reabierta.days);
  assert.equal(selectCurrentRoutine(srv.filas(), "demo-a1").id, "demo-r1", "tras editar, el alumno sigue con su rutina");
  // 4) Asignar (lo que hace RoutineCard con «Asignar»: una fila nueva del alumno con la programación de la sin asignar).
  const filasAntes = srv.filas().length;
  const asignada = await srv.sb.createRutina({ nombre: tras.nombre, alumno_id: "demo-a1", datos: { days: tras.datos.days, alumno: "Alumno Demo Uno", note: tras.datos.note }, entrenador_id: ENTRENADOR_LEGADO, fecha_inicio: "5/12/2026" });
  assert.equal(srv.filas().length, filasAntes + 1);
  const vigente = selectCurrentRoutine(srv.filas(), "demo-a1");
  assert.equal(vigente.id, asignada[0].id, "después de asignar, el alumno accede a la nueva");
  assert.equal(vigente.datos.semana_activa, 1, "arranca en semana 1, como toda rutina asignada");
  assert.deepEqual(vigente.datos.days, reabierta.days);
  assert.equal(srv.filas().find((f) => f.id === draftId).alumno_id, null, "la versión sin asignar se conserva");
  assert.ok(srv.filas().some((f) => f.id === "demo-r1"), "la rutina anterior no se borra (su historial queda)");
});

await test("asignar por «Mis alumnos» (assignRoutineToAlumno): la sin asignar sirve como rutina a asignar con toda su programación", async () => {
  const local = rutinaLocalSinAlumno(2);
  const parts = getAssignmentRoutineParts({ nombre: local.name, datos: { days: local.days, note: local.note } });
  const body = buildRutinaInsertBody({ alumno: { id: "demo-a2", nombre: "Dos" }, alumnoId: "demo-a2", entrenadorId: UID, rutina: { nombre: local.name, datos: { days: local.days, note: local.note } } });
  assert.equal(body.alumno_id, "demo-a2"); assert.equal(body.datos.semana_activa, 1); assert.equal(body.datos.note, "Nota de la rutina");
  assert.equal(body.datos.days.length, parts.days.length);
  assert.equal(body.datos.days[0].exercises[0].kg, local.days[0].exercises[0].kg);
});

await test("copia vieja en otro dispositivo: guardar sin alumno no le quita la rutina a un alumno", async () => {
  const srv = crearServidorRutinasDemo({});
  const stale = filaARutinaLocal(srv.filas()[0]);
  stale.alumno_id = null;
  const r = await srv.sb.updateRutina("demo-r1", payloadSinAlumno(stale));
  assert.deepEqual(r, [], "no confirma (la UI muestra error)");
  assert.equal(srv.filas()[0].alumno_id, "demo-a1");
  assert.equal(srv.filas()[0].datos.semana_activa, 2);
});

await test("fallos de red / nulo / vacío al guardar sin alumno: no se informa éxito ni se persiste", async () => {
  const srv = crearServidorRutinasDemo({});
  const p = payloadSinAlumno(rutinaLocalSinAlumno(3));
  srv.setModo(MODOS.RED); await assert.rejects(() => srv.sb.createRutina(p), /Failed to fetch/);
  srv.setModo(MODOS.NULO); assert.equal(await srv.sb.createRutina(p), null);
  srv.setModo(MODOS.VACIO); assert.deepEqual(await srv.sb.createRutina(p), []);
  assert.equal(srv.filas().length, 1);
});

console.log("# test-rutinaSinAsignar: " + n + " pruebas OK");
