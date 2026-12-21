// «Armar una rutina por vos»: caso de prueba (intermedio, fuerza e hipertrofia, 3 full body, <= 60 min) con y sin referencias de carga.
import assert from "node:assert/strict";
import { armarRutina, proponerCarga, validarReferencia, seriesPorPatron, estimarSesion, esUnilateral, SUPUESTOS } from "../lib/generadorRutina.js";
import { EX } from "../lib/exerciseStaticData.js";
import { resolveExerciseForWeek } from "../lib/workoutSession.js";
import { weeksForSave, initWeeksFull, detectWeekCount } from "../components/routines/progressionEditorLogic.js";

let n = 0;
const t = (nombre, fn) => { fn(); n++; console.log("ok - " + nombre); };

const REFS = { sq: { kg: "100", reps: "6", rir: "2" }, bp: { kg: "80", reps: "5", rir: "2" }, dl: { kg: "140", reps: "3", rir: "2" }, ohp: { kg: "47,5", reps: "8", rir: "1" } };
const con = armarRutina({ referencias: REFS, limiteMin: 60 });
const sin = armarRutina({ limiteMin: 60 });
const ejercicios = (r) => r.days.flatMap((d) => d.exercises);

t("3 sesiones full body (rodilla, bisagra, empuje y traccion en cada una) solo con barra, mancuernas, banco y polea", () => {
  assert.equal(con.days.length, 3);
  for (const d of con.days) {
    const info = d.exercises.map((e) => EX.find((x) => x.id === e.id));
    assert.ok(info.every(Boolean), "todos del catalogo");
    for (const p of ["rodilla", "bisagra", "empuje", "traccion"]) assert.ok(info.some((x) => x.pattern === p), d.label + " sin " + p);
    for (const x of info) assert.ok(["Barra", "Mancuernas", "Mancuerna", "Polea"].includes(x.equip), x.id + " usa " + x.equip);
    assert.equal(new Set(d.exercises.map((e) => e.id)).size, d.exercises.length, "sin ids repetidos en el dia");
  }
});

t("carga CON referencia: propuesta calculada (Epley con RIR), redondeada hacia abajo a 2,5, y con la cuenta a la vista", () => {
  const c = Object.fromEntries(con.cargas.map((x) => [x.dia + x.id, x]));
  assert.equal(c["0sq"].kg, "102.5"); // 126,67 / (1 + 7/30) = 102,7
  assert.equal(c["0bp"].kg, "77.5");  // 98,67 / (1 + 8/30) = 77,9
  assert.equal(c["1dl"].kg, "130");   // 163,33 / (1 + 7/30) = 132,4
  assert.equal(c["1ohp"].kg, "47.5"); // 61,75 / (1 + 8/30) = 48,75
  assert.equal(c["2sq"].kg, "95");    // 126,67 / (1 + 10/30) = 95
});

t("carga SIN referencia: los 4 principales quedan con kg vacio y RIR en la nota de las 4 semanas", () => {
  for (const e of ejercicios(sin)) {
    assert.equal(e.kg, "", e.id);
    assert.match(e.note, /^RIR 2/);
    assert.equal(e.weeks.length, 4);
    assert.ok(e.weeks.every((w) => w.note === e.note && !w.sets && !w.reps && !w.kg && !w.pausa), "la semana solo lleva la nota");
  }
});

t("la nota del alumno cita la referencia, no los kg propuestos (no puede contradecir una carga editada)", () => {
  const sq = con.days[0].exercises[0];
  assert.equal(sq.note, "RIR 2 · Carga calculada desde 100 kg × 6 RIR 2, Epley");
  assert.ok(!sq.note.includes("102,5"));
});

t("solo los principales reciben kg; editar la base cambia lo que usa cada semana", () => {
  for (const e of ejercicios(con)) assert.equal(e.kg !== "", ["sq", "bp", "dl", "ohp"].includes(e.id), e.id);
  const sq = con.days[0].exercises[0];
  for (let w = 0; w < 4; w++) assert.equal(resolveExerciseForWeek({ ...sq, kg: "90", sets: "3" }, w).kg, "90");
});

t("referencias incompletas o fuera de rango no generan kg y dicen por que", () => {
  assert.equal(validarReferencia({}).estado, "falta");
  for (const mala of [{ kg: "100" }, { kg: "10", reps: "5", rir: "2" }, { kg: "100", reps: "12", rir: "0" }, { kg: "100", reps: "10", rir: "3" }, { kg: "100", reps: "5", rir: "5" }, { kg: "-100", reps: "5", rir: "2" }, { kg: "abc", reps: "5", rir: "2" }]) {
    const p = proponerCarga(mala, 5, 2);
    assert.equal(p.kg, "", JSON.stringify(mala));
    assert.ok(p.motivo, JSON.stringify(mala));
  }
  assert.match(proponerCarga({ kg: "20", reps: "1", rir: "0" }, 8, 2).motivo, /barra/);
});

t("volumen semanal por patron; unilateral = 1 serie por los dos lados; sin aproximaciones", () => {
  const v = seriesPorPatron(sin.days);
  assert.deepEqual(v.patrones, { rodilla: 10, empuje: 11, traccion: 11, bisagra: 9, core: 4 });
  assert.equal(v.total, 45);
  assert.equal(v.total, ejercicios(sin).reduce((a, e) => a + Number(e.sets), 0), "no suma aproximaciones");
  assert.ok(esUnilateral("bsq"));
  assert.equal(v.filas.find((f) => f.id === "bsq").series, 3, "3 series por lado = 3, no 6");
});

t("tiempo: desglose de la sesion A con los supuestos declarados", () => {
  const s = estimarSesion(sin.days[0]);
  const sq = s.filas[0];
  assert.equal(sq.aproxSeg, 3 * 80);
  assert.equal(sq.trabajoSeg, 4 * 5 * 4);
  assert.equal(sq.pausaSeg, 3 * 180);
  assert.equal(s.filas.find((f) => f.id === "pallof").trabajoSeg, 2 * (10 * 4 * 2 + SUPUESTOS.cambioDeLadoSeg), "unilateral: dos lados");
  assert.equal(s.calorSeg, 360);
  assert.equal(s.transicionesSeg, 4 * 90);
  assert.equal(s.totalSeg, 3438);
  assert.equal(s.minutos, 58);
});

t("una sesion que entra en 60 min y otra que se pasa: se informa y NO se recorta nada", () => {
  for (const d of sin.days) assert.ok(estimarSesion(d).totalSeg <= 60 * 60, d.label);
  // Caso excedido: el entrenador sube las pausas de sentadilla y banca a 240 s.
  const larga = JSON.parse(JSON.stringify(sin.days[0]));
  larga.exercises[0].pause = 240;
  larga.exercises[1].pause = 240;
  const s = estimarSesion(larga);
  assert.equal(s.totalSeg, 3438 + 3 * 60 + 3 * 90);
  assert.ok(s.totalSeg > 3600);
  assert.equal(larga.exercises[0].pause, 240, "la estimacion no modifica la rutina");
  // Un limite mas bajo no cambia la prescripcion.
  const corta = armarRutina({ limiteMin: 40 });
  const sinMeta = (ds) => ds.map((d) => d.exercises);
  assert.deepEqual(sinMeta(corta.days), sinMeta(sin.days));
  assert.equal(corta.days[0].limiteMin, 40);
});

t("editor: una segunda edicion de la pausa base llega a las semanas (antes quedaba la primera)", () => {
  let ex = { ...sin.days[0].exercises[0] };
  for (const nueva of ["240", "300"]) {
    ex = { ...ex, pause: nueva, weeks: weeksForSave(initWeeksFull(ex.weeks), detectWeekCount(ex.weeks), nueva, ex.pause) };
    assert.equal(String(resolveExerciseForWeek(ex, 0).pause), nueva);
  }
  // Una pausa distinta puesta a proposito en una semana se conserva.
  const propias = [{ pausa: "180" }, { pausa: "120" }];
  assert.deepEqual(weeksForSave(propias, 2, "240", "180").map((w) => w.pausa), ["180", "120"]);
});

console.log("\n" + n + " pruebas OK");
