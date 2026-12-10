// «Próximo:» del temporizador de descanso:  node scripts/test-restProximo.mjs
// Renderiza la pantalla REAL de entrenamiento (WorkoutScreen) con el temporizador activo y comprueba que el texto indique la serie que
// realmente sigue: el mismo ejercicio y su serie si quedan series; si no, el ejercicio siguiente con series pendientes. Antes mostraba siempre
// exercises[activeExIdx + 1] (el ejercicio siguiente aunque faltaran series, o dos posiciones adelante tras avanzar). Cubre los tipos de
// prescripcion: series/reps, series por semana, rango de reps, tiempo, entrada en calor, series vacias, ejercicio salteado e ingles.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outfile = path.join(mkdtempSync(path.join(os.tmpdir(), "irontrack-restproximo-")), "bundle.mjs");
const { build } = await import("esbuild");
await build({
  stdin: {
    contents:
      'import React from "react";' +
      'import { renderToStaticMarkup } from "react-dom/server";' +
      'import { WorkoutScreen } from "./components/WorkoutScreen.jsx";' +
      'import { buildExerciseSetRecord, updateExerciseProgressRecord } from "./lib/workoutSession.js";' +
      'import { fechaDeSesion } from "./lib/workoutSessionDate.js";' +
      'import { readCicloActual } from "./lib/rutinaCiclo.js";' +
      'import * as RP from "./lib/restProximo.js";' +
      "export { React, renderToStaticMarkup, WorkoutScreen, buildExerciseSetRecord, updateExerciseProgressRecord, fechaDeSesion, readCicloActual, RP };",
    resolveDir: ROOT, sourcefile: "restproximo-entry.jsx", loader: "jsx",
  },
  bundle: true, format: "esm", platform: "node", outfile, logLevel: "silent", jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
  banner: { js: 'import { createRequire as __cr } from "node:module"; const require = __cr(import.meta.url);' },
});
const { React, renderToStaticMarkup, WorkoutScreen, buildExerciseSetRecord, updateExerciseProgressRecord, fechaDeSesion, readCicloActual, RP } =
  await import(pathToFileURL(outfile).href);
const h = React.createElement;
let count = 0;
async function test(name, fn) { await fn(); count++; console.log("ok -", name); }

const W = (sets, reps, kg, pausa) => ({ sets, reps, kg, pausa });
const ALL_EX = [
  { id: "sq", name: "Sentadilla con barra", nameEn: "Back squat", pattern: "rodilla" },
  { id: "rdl", name: "Peso muerto rumano", nameEn: "Romanian deadlift", pattern: "bisagra" },
  { id: "pl", name: "Plancha", nameEn: "Plank", pattern: "core" },
  { id: "mov", name: "Movilidad de cadera", nameEn: "Hip mobility", pattern: "movilidad" },
];
const SQ = { id: "sq", sets: "4", reps: "8", kg: "60", pause: 90, weeks: [W("4", "8", "60", "90"), W("5", "5", "70", "120")] };
const RDL = { id: "rdl", sets: "3", reps: "8-10", kg: "40", pause: 75 };
const PL = { id: "pl", sets: "", reps: "30s", kg: "", pause: 45 };
const MOV = { id: "mov", sets: "2", reps: "10", kg: "", pause: 30 };
const START = new Date(2026, 5, 10, 18, 0, 0).getTime();
const session = { rId: "r-demo", dIdx: 0, startTime: START, semanaIdx: 0 };
const FECHA = fechaDeSesion(session, START);
const CICLO = readCicloActual(undefined);

/** progress con `n` series de hoy por ejercicio ({ sq: 1, rdl: 3 }) en la semana `sem`. */
function prog(cuantas, sem = 0) {
  const p = {};
  for (const [id, n] of Object.entries(cuantas)) for (let i = 0; i < n; i++) p[id] = updateExerciseProgressRecord(p[id], buildExerciseSetRecord(60, 8, FECHA, sem, "", null, CICLO));
  return p;
}
function pantalla({ day = { exercises: [SQ, RDL, PL] }, activeExIdx = 0, progress = {}, es = true, sem = 0, timer = { endAt: Date.now() + 60000, total: 90 } } = {}) {
  return renderToStaticMarkup(h(WorkoutScreen, {
    session: { ...session, semanaIdx: sem }, activeDay: day, activeR: { id: "r-demo", datos: undefined }, allEx: ALL_EX, progress,
    logSet() { return true; }, startTimer() {}, timer, setSession() {}, setCompletedDays() {}, completedDays: {}, currentWeek: sem,
    setCurrentWeek() {}, preSessionPRs: {}, setResumenSesion() {}, readOnly: false, sharedParam: null, sb: {}, es, darkMode: true,
    prCelebration: null, setPrCelebration() {}, activeExIdx, setActiveExIdx() {}, sessionData: { role: "alumno", alumnoId: "alumno-demo" },
    onSesionGuardada() {}, sessionPRList: [], videoOverrides: {}, setVideoModal() {}, toast2() {}, pendingSyncState: null, onPendingSyncRetry() {},
  }));
}
/** Texto que sigue a «Próximo:» en el temporizador ("" si no se muestra). */
function proximo(html, es = true) {
  const m = html.match(new RegExp((es ? "Próximo:" : "Next up:") + '(?:<!-- -->)?\\s*(?:<!-- -->)?\\s*<strong[^>]*>([^<]*)</strong>'));
  return m ? m[1].replace(/&#x27;/g, "'").replace(/&amp;/g, "&") : "";
}

await test("quedan series del ejercicio actual: muestra ese ejercicio y la serie siguiente (no el ejercicio siguiente)", () => {
  const html = pantalla({ progress: prog({ sq: 1 }) });
  assert.equal(proximo(html), "Sentadilla con barra · serie 2 de 4");
  assert.match(html, /Descanso/);
});

await test("penultima serie: serie 4 de 4 del mismo ejercicio", () => {
  assert.equal(proximo(pantalla({ progress: prog({ sq: 3 }) })), "Sentadilla con barra · serie 4 de 4");
});

await test("ultima serie hecha, antes de que la pantalla avance: el ejercicio siguiente, serie 1", () => {
  assert.equal(proximo(pantalla({ progress: prog({ sq: 4 }) })), "Peso muerto rumano · serie 1 de 3");
});

await test("ultima serie hecha y la pantalla ya avanzo al ejercicio siguiente: el mismo (antes saltaba dos posiciones)", () => {
  assert.equal(proximo(pantalla({ activeExIdx: 1, progress: prog({ sq: 4 }) })), "Peso muerto rumano · serie 1 de 3");
});

await test("series por semana: la semana 2 prescribe 5 series y el total sale de esa semana", () => {
  assert.equal(proximo(pantalla({ sem: 1, progress: prog({ sq: 2 }, 1) })), "Sentadilla con barra · serie 3 de 5");
  // Las series de otra semana no cuentan para hoy.
  assert.equal(proximo(pantalla({ sem: 1, progress: prog({ sq: 2 }, 0) })), "Sentadilla con barra · serie 1 de 5");
});

await test("rango de reps (8-10) y ejercicio por tiempo sin series cargadas (30s, N = 3 como la barra SET x de N)", () => {
  assert.equal(proximo(pantalla({ activeExIdx: 1, progress: prog({ sq: 4, rdl: 1 }) })), "Peso muerto rumano · serie 2 de 3");
  assert.equal(proximo(pantalla({ activeExIdx: 1, progress: prog({ sq: 4, rdl: 3 }) })), "Plancha · serie 1 de 3");
  assert.equal(proximo(pantalla({ activeExIdx: 2, progress: prog({ sq: 4, rdl: 3, pl: 2 }) })), "Plancha · serie 3 de 3");
});

await test("entrada en calor: va antes del bloque principal y se encadena con el", () => {
  const day = { warmup: [MOV], exercises: [SQ, RDL] };
  assert.equal(proximo(pantalla({ day, progress: prog({ mov: 1 }) })), "Movilidad de cadera · serie 2 de 2");
  assert.equal(proximo(pantalla({ day, progress: prog({ mov: 2 }) })), "Sentadilla con barra · serie 1 de 4");
});

await test("ejercicio salteado: si los siguientes estan completos, vuelve al pendiente anterior", () => {
  assert.equal(proximo(pantalla({ activeExIdx: 2, progress: prog({ sq: 4, pl: 3 }) })), "Peso muerto rumano · serie 1 de 3");
});

await test("dia completo: sin «Próximo»; sin temporizador no se muestra nada", () => {
  assert.equal(proximo(pantalla({ activeExIdx: 2, progress: prog({ sq: 4, rdl: 3, pl: 3 }) })), "");
  const sin = pantalla({ timer: null, progress: prog({ sq: 1 }) });
  assert.doesNotMatch(sin, /Próximo:/);
});

await test("ingles: «Next up: Back squat · set 2 of 4»", () => {
  assert.equal(proximo(pantalla({ es: false, progress: prog({ sq: 1 }) }), false), "Back squat · set 2 of 4");
});

await test("funcion pura: entradas raras no rompen (lista vacia, indice fuera de rango, estado nulo)", () => {
  const est = (n) => () => ({ totalSets: 3, setsToday: new Array(n).fill({}) });
  assert.equal(RP.proximaSerieTrasDescanso({ exercises: [], activeExIdx: 0, estadoDe: est(0) }), null);
  assert.equal(RP.proximaSerieTrasDescanso(null), null);
  assert.deepEqual(RP.proximaSerieTrasDescanso({ exercises: [{}, {}], activeExIdx: 9, estadoDe: est(1) }), { exIdx: 1, serie: 2, total: 3, mismoEjercicio: true });
  assert.equal(RP.proximaSerieTrasDescanso({ exercises: [{}], activeExIdx: 0, estadoDe: () => null }), null);
  assert.equal(RP.textoProximaSerie({ serie: 2, total: 4 }, "  ", true), "");
});

console.log(count + " pruebas ok");
