// «Armar una rutina por vos»: carga (con y sin referencia), volumen por patrón, tiempos y ajustes. Datos ficticios; valores esperados hechos a mano.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as A from "../components/routines/autorutina/autoRutina.js";
import { EX } from "../lib/exerciseStaticData.js";
import { sanitizeRoutineDaysForWrite } from "../lib/exerciseResolve.js";
import { getExerciseWeekNote } from "../components/student-plan/studentPlanHelpers.js";
import { initWeeksFull, weeksForSave } from "../components/routines/progressionEditorLogic.js";

let n = 0;
const test = (name, fn) => { fn(); n++; console.log("ok  " + name); };
const REFS = { sq: { kg: "100", reps: "5", rir: "1" }, bp: { kg: "72,5", reps: "6", rir: "" } };
const ej = (days, d, id) => days[d].exercises.find((e) => e.id === id);
const copia = (x) => JSON.parse(JSON.stringify(x));

test("1. semana: 3 días, solo barra/mancuernas/banco/polea (o sin equipo), sin repetidos en el día", () => {
  const days = A.generarSemana();
  assert.equal(days.length, 3);
  for (const d of days) {
    assert.equal(new Set(d.exercises.map((e) => e.id)).size, d.exercises.length);
    for (const e of d.exercises) assert.ok(["Barra", "Mancuernas", "Mancuerna", "Banco", "Polea"].includes(EX.find((x) => x.id === e.id).equip), e.id);
    const pats = new Set(d.exercises.map((e) => EX.find((x) => x.id === e.id).pattern));
    for (const p of ["rodilla", "bisagra", "empuje", "traccion"]) assert.ok(pats.has(p), d.label + " sin " + p);
  }
});
test("2. carga con referencia: 100 x 5 RIR 1 = máx. 120; 4-6 RIR 2 = 94,7 -> 92,5; 8-10 RIR 2 = 85,7 -> 85", () => {
  const days = A.generarSemana(REFS);
  assert.equal(ej(days, 0, "sq").kg, "92.5");
  assert.equal(ej(days, 2, "sq").kg, "85");
  // 72,5 x (1 + 6/30) = 87; / (1 + 8/30) = 68,68 -> 67,5. RIR vacío = 0 y se dice.
  assert.equal(ej(days, 0, "bp").kg, "67.5");
  const t = A.detalleCargas(days, REFS).find((c) => c.clave === "0-sq").texto;
  assert.match(t, /100 kg × 5 con RIR 1 → máximo estimado 120 kg → para 6 reps con RIR 2: 94,7 kg → 92,5 kg/);
  assert.match(A.detalleCargas(days, REFS).find((c) => c.clave === "0-bp").texto, /RIR 0 \(supuesto\)/);
  assert.equal(ej(days, 2, "dbp").kg, "", "la referencia de banca con barra no pasa a mancuernas");
});
test("3. sin referencia o inválida: kg vacío y RIR visible para el alumno en la Semana 1", () => {
  for (const ref of [undefined, {}, { kg: "", reps: "5" }, { kg: "0", reps: "5" }, { kg: "-80", reps: "5" }, { kg: "80abc", reps: "5" }, { kg: "80", reps: "12" }, { kg: "80", reps: "5,5" }, { kg: "80", reps: "" }, { kg: "80", reps: "5", rir: "9" }, { kg: "10", reps: "5" }]) {
    const sq = ej(A.generarSemana({ sq: ref }), 0, "sq");
    assert.equal(sq.kg, "", JSON.stringify(ref));
    assert.match(getExerciseWeekNote(sq, 0), /RIR 2/);
  }
  for (const d of A.generarSemana()) for (const e of d.exercises) { assert.equal(e.kg, ""); assert.match(getExerciseWeekNote(e, 0), /^RIR [12]/); }
});
test("4. volumen: 51 series; unilateral = 1 serie por los dos lados; aproximaciones aparte", () => {
  const days = A.generarSemana();
  const v = A.volumenSemana(days, EX);
  assert.deepEqual(Object.fromEntries(v.filas.map((f) => [f.patron, f.dias.concat(f.total)])),
    { rodilla: [4, 3, 3, 10], empuje: [6, 4, 6, 16], traccion: [3, 6, 3, 12], bisagra: [3, 3, 3, 9], core: [0, 2, 2, 4] });
  assert.equal(v.total, 51);
  const t = A.tiemposDia(days[1], A.SUPUESTOS, EX).filas;
  const bsq = t.find((f) => f.id === "bsq");
  assert.equal(bsq.series, 3); assert.equal(bsq.trabajo, 3 * 2 * 10 * 4); assert.equal(bsq.pausas, 2 * 90);
  assert.equal(t.find((f) => f.id === "dl").nAprox, 3);
});
test("5. tiempos del día A hechos a mano = 58:44; los tres entran en 60 min", () => {
  const days = A.generarSemana();
  const t = A.tiemposDia(days[0], A.SUPUESTOS, EX);
  const trabajo = 4 * 6 * 4 + 4 * 6 * 4 + 3 * 8 * 4 + 3 * 10 * 4 + 2 * 12 * 4;
  const pausas = 3 * 180 + 3 * 180 + 2 * 120 + 2 * 90 + 60;
  const aprox = (3 + 3 + 2 + 2) * (5 * 4 + 60);
  assert.deepEqual([t.calor, t.aprox, t.trabajo, t.pausas, t.transiciones], [300, aprox, trabajo, pausas, 4 * 90]);
  assert.equal(A.reloj(t.total), "58:44");
  assert.ok(Math.abs(t.densidad - trabajo / (trabajo + pausas)) < 1e-9);
  for (const d of days) assert.ok(A.tiemposDia(d, A.SUPUESTOS, EX).total <= 3600, d.label);
  assert.equal(A.minutos(3600), 60); assert.equal(A.minutos(3601), 61);
});
test("6. sesión que excede: las pausas no se tocan; los ajustes sacan series o accesorios y solo si se aplican", () => {
  const dia = A.generarSemana()[0];
  ej([dia], 0, "sq").sets = "6";
  const antes = copia(dia);
  const t = A.tiemposDia(dia, A.SUPUESTOS, EX);
  assert.equal(t.total, 58 * 60 + 44 + 2 * (24 + 180));
  assert.ok(t.total > 3600);
  const ops = A.ajustesPosibles(dia, A.SUPUESTOS, EX);
  assert.deepEqual(dia, antes, "calcular no modifica la rutina");
  assert.ok(ops.length > 0);
  for (const op of ops) {
    const nuevo = A.aplicarAjuste(dia, op);
    for (const e of nuevo.exercises) assert.equal(e.pause, antes.exercises.find((x) => x.id === e.id).pause, "pausa intacta");
    assert.equal(t.total - A.tiemposDia(nuevo, A.SUPUESTOS, EX).total, op.ahorro);
    assert.ok(op.ahorro > 0);
  }
  assert.deepEqual(dia, antes);
});
test("7. usa los valores efectivos de la Semana 1 después de editar con el editor actual", () => {
  const dia = A.generarSemana()[0];
  const sq = ej([dia], 0, "sq");
  sq.weeks = weeksForSave(initWeeksFull(sq.weeks), 4, "240");
  assert.equal(A.tiemposDia(dia, A.SUPUESTOS, EX).filas[0].pausaSeg, 240);
  assert.equal(A.rirDe(sq), 2, "la nota con RIR sobrevive a la edición");
  const row = ej([dia], 0, "row"); row.weeks = [{ sets: "5", reps: "", kg: "", pausa: "", note: "RIR 2" }];
  const menos = A.aplicarAjuste(dia, { tipo: "serie", id: "row" }).exercises.find((e) => e.id === "row");
  assert.equal(menos.weeks[0].sets, "4"); assert.equal(menos.sets, "4");
});
test("8. reps por tiempo y no estimables: nunca se inventa un total cerrado", () => {
  const dia = { exercises: [{ id: "plank", sets: "3", reps: "45-60s", pause: 60 }, { id: "ab", sets: "2", reps: "AMRAP", pause: 60 }] };
  const t = A.tiemposDia(dia, A.SUPUESTOS, EX);
  assert.equal(t.filas[0].trabajo, 180);
  assert.deepEqual(t.sinEstimar, ["Abdominales"]);
});
test("9. se guarda con el formato existente (sin campos nuevos en los ejercicios) y el módulo no usa red ni almacenamiento", () => {
  const days = A.generarSemana(REFS);
  const w = sanitizeRoutineDaysForWrite(days, { silent: true });
  assert.deepEqual(Object.keys(w[0].exercises[0]).sort(), ["id", "kg", "name", "nameEn", "note", "pause", "reps", "sets", "video_url", "weeks"]);
  for (const f of ["autoRutina.js", "AutoRutinaForm.jsx", "PropuestaPanel.jsx"]) {
    const src = readFileSync(new URL("../components/routines/autorutina/" + f, import.meta.url), "utf8");
    assert.ok(!/\bfetch\(|localStorage|supabase|\bsb\./i.test(src), f);
  }
});
test("10. carga editada a mano: se informa y no se pisa", () => {
  const days = A.generarSemana(REFS); ej(days, 0, "sq").kg = "90";
  const c = A.detalleCargas(days, REFS).find((x) => x.clave === "0-sq");
  assert.equal(c.editada, true); assert.equal(c.actual, "90"); assert.equal(c.kg, "92.5");
});
console.log("OK test-autoRutina (" + n + " pruebas)");
