// Rutinas armadas: entrenador y alumno ven los mismos minutos (tambien tras editar, guardar, reabrir y asignar). Las anteriores no cambian.
import assert from "node:assert/strict";
import { armarRutina, estimarSesion } from "../lib/generadorRutina.js";
import { buildRutinaInsertBody } from "../lib/routineStore.js";
import { cloneRoutineDay } from "../lib/appPureHelpers.js";
import { sanitizeRoutineDaysForWrite } from "../lib/exerciseResolve.js";
import { resolveExerciseForWeek } from "../lib/workoutSession.js";
import { estimateDayMinutes } from "../components/student-plan/studentPlanHelpers.js";
import { buildRoutinePdfRows, estimateRoutineWeekMinutes } from "../lib/routinePdfExport.js";
import { buildRoutinePdfBytes } from "../lib/routinePdfFile.js";
import { weeksForSave, initWeeksFull, detectWeekCount } from "../components/routines/progressionEditorLogic.js";

let n = 0;
const t = (nombre, fn) => { fn(); n++; console.log("ok - " + nombre); };
const recargar = (days) => JSON.parse(JSON.stringify(sanitizeRoutineDaysForWrite(days)));
const alAlumno = (days) => buildRutinaInsertBody({ alumno: { id: "al" }, alumnoId: "al", entrenadorId: "en", rutina: { name: "x", days } }).datos.days;
// Lo que hace el editor al pulsar GUARDAR con otra pausa.
const editarPausa = (ex, pausa) => ({ ...ex, pause: pausa, weeks: weeksForSave(initWeeksFull(ex.weeks), detectWeekCount(ex.weeks), pausa, ex.pause) });

const { days } = armarRutina({});

t("Full A/B/C: el alumno ve 58/54/48, los mismos que el entrenador, en las 4 semanas y tras guardar, reabrir y asignar", () => {
  const asignados = alAlumno(recargar(days));
  assert.deepEqual(days.map((d) => estimarSesion(d, 0).minutos), [58, 54, 48]);
  for (let w = 0; w < 4; w++) assert.deepEqual(asignados.map((d) => estimateDayMinutes(d, w)), [58, 54, 48], "semana " + (w + 1));
});

t("pausa 240 y despues 180: tras guardar y recargar, Semana 1 y la vista alumno usan 180", () => {
  let d = recargar(days)[0];
  const sq = () => d.exercises[0];
  d.exercises[0] = editarPausa(sq(), "240");
  d = recargar([d])[0];
  assert.equal(String(resolveExerciseForWeek(sq(), 0).pause), "240");
  assert.equal(estimateDayMinutes(d, 0), 61);
  d.exercises[0] = editarPausa(sq(), "180");
  d = recargar([d])[0];
  const alumno = alAlumno([d])[0];
  for (let w = 0; w < 4; w++) assert.equal(String(resolveExerciseForWeek(alumno.exercises[0], w).pause), "180");
  assert.equal(estimateDayMinutes(alumno, 0), 58);
});

t("la marca sobrevive a duplicar un dia", () => {
  assert.equal(estimateDayMinutes(cloneRoutineDay(days[0], "copia"), 0), 58);
});

t("rutinas anteriores (sin limiteMin): mismo calculo que antes", () => {
  const sin = days.map(({ limiteMin, ...d }) => d);
  assert.deepEqual(sin.map((d) => estimateDayMinutes(d, 0)), [66, 58, 51]);
  assert.equal(estimateDayMinutes({ warmup: [{ id: "x" }], exercises: [{ id: "bp", sets: "4", pause: 90 }] }, 0), 17);
});

t("PDF: cada dia armado lleva sus minutos (58/54/48) y el total semanal es 160; una rutina anterior no cambia", () => {
  const r = { name: "x", days: alAlumno(recargar(days)) };
  const titulos = (rutina) => buildRoutinePdfRows(rutina, { es: true, currentWeek: 0 }).filter((f) => f.type === "day").map((f) => f.label);
  assert.deepEqual(titulos(r).map((l) => l.match(/~(\d+) min$/)?.[1]), ["58", "54", "48"]);
  assert.equal(estimateRoutineWeekMinutes(r, 0), 160);
  const texto = Buffer.from(buildRoutinePdfBytes(r, buildRoutinePdfRows(r, { es: true, currentWeek: 0 }), true, {})).toString("latin1");
  for (const m of ["~58 min", "~54 min", "~48 min", "~160 min / semana"]) assert.ok(texto.includes(m), m);
  const sin = { name: "x", days: r.days.map(({ limiteMin, ...d }) => d) };
  assert.ok(titulos(sin).every((l) => !/min/.test(l)));
});

console.log("\n" + n + " pruebas OK");
