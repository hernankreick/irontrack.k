// «Armar una rutina por vos» — primera version acotada. Modulo puro: sin React, sin red, sin almacenamiento.
//
// Perfil soportado (unico): nivel intermedio · fuerza + hipertrofia · 3 sesiones full body por semana · barra (con rack), mancuernas, banco y polea.
// El resultado son `days` con la MISMA forma que usan las plantillas y el editor: la semana base se repite en el ciclo de 4 semanas de la
// app (sin progresion). Cada semana guarda SOLO la nota (series, reps, kg y pausa quedan en la base), para que editar la base aplique.
//
// Carga: solo en los 4 levantamientos principales y solo con una referencia valida (kg x reps @ RIR):
//   1RM estimado = kg x (1 + (reps + RIR) / 30)            (Epley con repeticiones hasta el fallo)
//   propuesta    = 1RM estimado / (1 + (reps objetivo + RIR objetivo) / 30), redondeada HACIA ABAJO a 2,5 kg
// Sin referencia valida: kg vacio y la indicacion de esfuerzo (RIR).
//
// Volumen: series de TRABAJO por patron principal del catalogo. Unilateral: 1 serie = los dos lados. Aproximaciones: no cuentan.
//
// Tiempo: estimacion con los supuestos de SUPUESTOS. Nunca modifica series ni pausas: solo informa si excede el limite.

import { EX } from "./exerciseStaticData.js";
import { resolveRestSeconds } from "./restPause.js";
import { resolveExerciseForWeek } from "./workoutSession.js";

export const LIMITE_MIN_DEFAULT = 60;
export const SEMANAS_DEL_CICLO = 4;

export const SUPUESTOS = {
  calorGeneralSeg: 360,      // entrada en calor general, una vez por sesion
  segPorRep: 4,              // ejecucion de cada repeticion
  cambioDeLadoSeg: 10,       // unilateral: entre un lado y el otro
  aproxPrincipal: 3,         // series de aproximacion de cada levantamiento principal
  aproxSecundario: 1,        // series de aproximacion de los demas compuestos
  aproxRepSeg: 20,           // ejecucion de una serie de aproximacion (~5 reps)
  aproxPausaSeg: 60,         // pausa despues de cada serie de aproximacion
  transicionSeg: 90,         // entre un ejercicio y el siguiente (cambiar de estacion y cargar)
};

export const PRINCIPALES = ["sq", "bp", "dl", "ohp"];
const UNILATERALES = ["bsq", "dbrow", "pallof", "urow", "sldl", "dbp1", "uohp", "kuohp", "ccurl", "legext1", "hip1", "bridge1"];
const SIN_APROXIMACION = ["core", "movilidad", "cardio"];
const AISLAMIENTOS = ["late", "ffr", "revfly", "curl", "bcurl", "hcurl", "ccurl", "pcurl", "tric", "tric2", "tric3", "tric4", "tric5", "calf"];

const catalogo = (id) => EX.find((e) => e.id === id) || null;
export const esUnilateral = (id) => UNILATERALES.indexOf(id) !== -1;
export const esPrincipal = (id) => PRINCIPALES.indexOf(id) !== -1;

// [id, series, reps, RIR objetivo, pausa (s)]
const SEMANA = [
  { es: "Full A · Sentadilla y banca", en: "Full A · Squat and bench", ej: [
    ["sq", 4, "5", 2, 180], ["bp", 4, "6", 2, 150], ["row", 3, "8", 2, 120], ["rdl", 3, "8", 2, 120], ["pallof", 2, "10", 2, 60] ] },
  { es: "Full B · Peso muerto y press", en: "Full B · Deadlift and press", ej: [
    ["dl", 3, "5", 2, 180], ["ohp", 4, "6", 2, 150], ["lat", 3, "10", 2, 90], ["bsq", 3, "8", 2, 90], ["crunch", 2, "12", 2, 60] ] },
  { es: "Full C · Volumen", en: "Full C · Volume", ej: [
    ["sq", 3, "8", 2, 150], ["idbp", 3, "10", 2, 90], ["hip", 3, "8", 2, 120], ["dbrow", 3, "10", 2, 90], ["revfly", 2, "15", 2, 60] ] },
];

// ---------------------------------------------------------------- carga

const num = (v) => {
  const s = String(v == null ? "" : v).trim().replace(",", ".");
  return /^\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
};
export const fmtKg = (n) => String(Math.round(n * 10) / 10).replace(".", ",");

/**
 * Referencia { kg, reps, rir } escrita por el entrenador.
 * Devuelve { estado: "falta" | "invalida" | "valida", motivo, kg, reps, rir, e1rm }.
 */
export function validarReferencia(ref) {
  const r = ref || {};
  const vacio = (v) => v == null || String(v).trim() === "";
  if (vacio(r.kg) && vacio(r.reps) && vacio(r.rir)) return { estado: "falta", motivo: null };
  const mal = (motivo) => ({ estado: "invalida", motivo });
  if (vacio(r.kg) || vacio(r.reps) || vacio(r.rir)) return mal("faltan datos (kg, reps y RIR)");
  const kg = num(r.kg), reps = num(r.reps), rir = num(r.rir);
  if (!(kg >= 20 && kg <= 500)) return mal("kg debe estar entre 20 y 500");
  if (!Number.isInteger(reps) || reps < 1 || reps > 10) return mal("reps debe ser un entero de 1 a 10");
  if (!Number.isInteger(rir) || rir < 0 || rir > 4) return mal("RIR debe ser un entero de 0 a 4");
  if (reps + rir > 12) return mal("reps + RIR no puede pasar de 12 (la estimación pierde precisión)");
  return { estado: "valida", motivo: null, kg, reps, rir, e1rm: kg * (1 + (reps + rir) / 30) };
}

/** Carga propuesta para `reps` @ `rir` a partir de una referencia. { kg: string ("" si no se propone), calculo, motivo, estado }. */
export function proponerCarga(ref, reps, rir) {
  const v = validarReferencia(ref);
  if (v.estado !== "valida") return { kg: "", calculo: "", motivo: v.motivo, estado: v.estado };
  const factor = 1 + (Number(reps) + rir) / 30;
  const exacto = v.e1rm / factor;
  const kg = Math.floor(exacto / 2.5 + 1e-9) * 2.5;
  if (kg < 20) return { kg: "", calculo: "", motivo: "la carga calculada queda por debajo de la barra (20 kg)", estado: "invalida" };
  const calculo =
    "1RM est. = " + fmtKg(v.kg) + " × (1 + (" + v.reps + "+" + v.rir + ")/30) = " + fmtKg(v.e1rm) + " kg; " +
    reps + " reps RIR " + rir + " = " + fmtKg(v.e1rm) + " ÷ (1 + (" + reps + "+" + rir + ")/30) = " + fmtKg(exacto) + " → " + fmtKg(kg) + " kg";
  const origen = fmtKg(v.kg) + " kg × " + v.reps + " RIR " + v.rir + ", Epley";
  return { kg: String(kg), calculo, origen, motivo: null, estado: "valida" };
}

// ---------------------------------------------------------------- generacion

/**
 * opts: { referencias: { sq?, bp?, dl?, ohp? }, limiteMin, es }
 * Devuelve { days, cargas: [{ dia, id, nombre, reps, rir, kg, calculo, motivo, estado }] }.
 */
export function armarRutina(opts) {
  const o = opts || {};
  const es = o.es !== false;
  const refs = o.referencias || {};
  const limite = Number(o.limiteMin) > 0 ? Math.round(Number(o.limiteMin)) : LIMITE_MIN_DEFAULT;
  const cargas = [];
  const days = SEMANA.map((dia, di) => ({
    label: es ? dia.es : dia.en,
    warmup: [],
    showWarmup: false,
    showMain: true,
    limiteMin: limite,
    exercises: dia.ej.map(([id, sets, reps, rir, pause]) => {
      const c = catalogo(id);
      const carga = esPrincipal(id) ? proponerCarga(refs[id], reps, rir) : { kg: "", calculo: "", motivo: null, estado: "falta" };
      if (esPrincipal(id)) cargas.push({ dia: di, id, nombre: es ? c.name : c.nameEn || c.name, reps, rir, ...carga });
      const partes = ["RIR " + rir];
      if (esUnilateral(id)) partes.push(es ? "reps por lado" : "reps per side");
      // La nota la ve el alumno y no se reescribe al editar los kg: cita la referencia de origen, nunca los kg propuestos.
      if (carga.kg) partes.push((es ? "Carga calculada desde " : "Load worked out from ") + carga.origen);
      else partes.push(es ? "Ajustá la carga según el esfuerzo" : "Adjust the load based on effort");
      const note = partes.join(" · ");
      return {
        id, name: c.name, nameEn: c.nameEn || c.name,
        sets: String(sets), reps, kg: carga.kg, pause, note,
        weeks: Array.from({ length: SEMANAS_DEL_CICLO }, () => ({ sets: "", reps: "", kg: "", pausa: "", note })),
      };
    }),
  }));
  return { days, cargas };
}

// ---------------------------------------------------------------- volumen

/** Series de trabajo (semana `semana`, 0 = primera) por patron principal. Los ejercicios fuera del catalogo van a "otros". */
export function seriesPorPatron(days, semana) {
  const out = { total: 0, patrones: {}, filas: [] };
  (days || []).forEach((d, di) => {
    (d.exercises || []).forEach((ex) => {
      const r = resolveExerciseForWeek(ex, semana || 0);
      const n = parseInt(r.sets, 10);
      if (!(n > 0)) return;
      const c = catalogo(ex.id);
      const patron = (c && c.pattern) || ex.pattern || "otros";
      out.patrones[patron] = (out.patrones[patron] || 0) + n;
      out.total += n;
      out.filas.push({ dia: di, id: ex.id, patron, series: n, unilateral: esUnilateral(ex.id) });
    });
  });
  return out;
}

// ---------------------------------------------------------------- duracion

/** Segundos de ejecucion de una serie: "45s" = segundos; "8-10" = el extremo alto (conservador). */
function segTrabajoSerie(reps, unilateral) {
  const t = String(reps == null ? "" : reps).trim();
  const porTiempo = /^(\d+)(?:\s*-\s*(\d+))?\s*(s|seg|sec)$/i.exec(t);
  let seg;
  if (porTiempo) seg = Number(porTiempo[2] || porTiempo[1]);
  else {
    const nums = t.match(/\d+/g);
    seg = (nums ? Number(nums[nums.length - 1]) : 10) * SUPUESTOS.segPorRep;
  }
  return unilateral ? seg * 2 + SUPUESTOS.cambioDeLadoSeg : seg;
}

/**
 * Desglose de una sesion (semana `semana`): { filas, calorSeg, transicionesSeg, totalSeg, minutos, sinPausa }.
 * Pausas = pausa x (series - 1); despues de la ultima serie corre la transicion.
 * El calentamiento cargado a mano en la rutina se suma como ejercicio (sin series de aproximacion).
 */
export function estimarSesion(day, semana) {
  const calentamiento = (day && day.warmup) || [];
  const principales = (day && day.exercises) || [];
  const sinPausa = [];
  const filas = calentamiento.concat(principales).map((ex, i) => {
    const enCalor = i < calentamiento.length;
    const r = resolveExerciseForWeek(ex, semana || 0);
    const c = catalogo(ex.id);
    const series = Math.max(0, parseInt(r.sets, 10) || 0);
    const pausa = resolveRestSeconds(r.pause);
    const uni = esUnilateral(ex.id);
    let aprox = 0;
    if (!enCalor && !(c && SIN_APROXIMACION.indexOf(c.pattern) !== -1) && AISLAMIENTOS.indexOf(ex.id) === -1) {
      aprox = esPrincipal(ex.id) ? SUPUESTOS.aproxPrincipal : SUPUESTOS.aproxSecundario;
    }
    const aproxSeg = aprox * (SUPUESTOS.aproxRepSeg + SUPUESTOS.aproxPausaSeg);
    const trabajoSeg = series * segTrabajoSerie(r.reps, uni);
    const pausaSeg = Math.max(0, series - 1) * pausa;
    if (series > 1 && pausa === 0) sinPausa.push(ex.id);
    return { id: ex.id, name: ex.name, series, reps: r.reps, pausa, unilateral: uni, aprox, aproxSeg, trabajoSeg, pausaSeg, totalSeg: aproxSeg + trabajoSeg + pausaSeg };
  });
  const calorSeg = filas.length ? SUPUESTOS.calorGeneralSeg : 0;
  const transicionesSeg = Math.max(0, filas.length - 1) * SUPUESTOS.transicionSeg;
  const totalSeg = calorSeg + transicionesSeg + filas.reduce((a, f) => a + f.totalSeg, 0);
  return { filas, calorSeg, transicionesSeg, totalSeg, minutos: Math.ceil(totalSeg / 60), sinPausa };
}
