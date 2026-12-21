// «Armar una rutina por vos» (primera versión): genera UNA semana full body x3 y calcula cargas, volumen y tiempos.
// Módulo puro: sin React, red ni almacenamiento. No lee ni modifica progreso, PR ni historial.
//
// Alcance fijo de esta versión: nivel intermedio, fuerza e hipertrofia, 3 sesiones, barra + mancuernas + banco + polea.
// Todo lo que se muestra se calcula desde los días que están en el editor (valores efectivos de la Semana 1), no desde una copia.
import { EX, PATS } from '../../../lib/exerciseStaticData.js';
import { validarKgEntrada } from '../../../lib/cargaSerie.js';
import { resolveRestSeconds } from '../../../lib/restPause.js';
import { exerciseHasTimeTarget, resolveExerciseForWeek } from '../../../lib/workoutSession.js';
import { rangoReps } from '../../../lib/sugerenciasAlumno.js';

export const AUTO_ID = 'auto';
export const NOMBRE_AUTO = 'Full body ×3 · Fuerza e hipertrofia';
export const LIMITE_MIN = 60;
export const PASO_KG = 2.5;
export const BARRA_KG = 20;
export const REF_REPS_MAX = 10;
export const REF_RIR_MAX = 5;

/** Supuestos de tiempo: visibles y editables en el panel. */
export const SUPUESTOS = { calorMin: 5, segRep: 4, transicionSeg: 90, aproxReps: 5, aproxPausaSeg: 60 };

/** Ejercicios principales (con barra) que aceptan referencia de carga. */
export const PRINCIPALES = ['sq', 'bp', 'dl', 'ohp', 'row', 'rdl'];

const SEMANA = [
  { label: 'Full body A', ex: [
    ['sq', 4, '4-6', 180, 2], ['bp', 4, '4-6', 180, 2], ['row', 3, '6-8', 120, 2],
    ['hip', 3, '8-10', 90, 2], ['tric', 2, '10-12', 60, 1],
  ] },
  { label: 'Full body B', ex: [
    ['dl', 3, '3-5', 180, 2], ['ohp', 4, '5-7', 150, 2], ['lat', 4, '8-10', 90, 2],
    ['bsq', 3, '8-10', 90, 2], ['curl', 2, '10-12', 60, 1], ['pallof', 2, '10-12', 45, 2],
  ] },
  { label: 'Full body C', ex: [
    ['sq', 3, '8-10', 120, 2], ['dbp', 3, '8-10', 120, 2], ['rdl', 3, '6-8', 120, 2],
    ['urow', 3, '10-12', 75, 2], ['late', 3, '12-15', 60, 1], ['crunch', 2, '12-15', 60, 2],
  ] },
];

// Ejercicios del catálogo que se hacen de a un lado (el catálogo no tiene ese dato).
const UNILATERALES = new Set(['bsq', 'lunge', 'rlunge', 'llunge', 'boxup', 'lboxup', 'pistol', 'skater', 'legext1', 'sldl', 'hip1', 'bridge1',
  'dbp1', 'uohp', 'kuohp', 'dbrow', 'urow', 'ccurl', 'plankl', 'pallof']);
const ACCESORIOS = new Set(['tric', 'tric2', 'tric3', 'tric4', 'tric5', 'late', 'ffr', 'revfly', 'curl', 'bcurl', 'hcurl', 'ccurl', 'pcurl', 'pullover',
  'calf', 'legext', 'legext1', 'seathc', 'lc']);
// En el catálogo las dominadas figuran con equipo «Barra», pero no llevan aproximaciones con discos.
const SIN_APROX = new Set(['pu', 'pusu', 'punu', 'land']);

const infoDe = (ex, allEx) => (allEx || EX).find((e) => e.id === ex.id) || EX.find((e) => e.id === ex.id) || null;
const nota1 = (ex) => String((ex && Array.isArray(ex.weeks) && ex.weeks[0] && ex.weeks[0].note) || '');

export function esUnilateral(ex) {
  return UNILATERALES.has(ex.id) || /por lado/i.test(nota1(ex));
}
export function esAccesorio(ex, allEx) {
  const inf = infoDe(ex, allEx);
  return ACCESORIOS.has(ex.id) || (!!inf && inf.pattern === 'core');
}
export function rirDe(ex) {
  const m = /RIR\s*(\d+)/i.exec(nota1(ex));
  return m ? Number(m[1]) : null;
}

/** Aproximaciones previas a la 1.ª serie. Si la nota dice «N aprox», manda la nota; si no: barra hasta 6 reps = 3, hasta 10 = 2, resto = 0. */
export function aproximacionesDe(ex, allEx) {
  const m = /(\d+)\s*(?:series\s+de\s+)?aprox/i.exec(nota1(ex));
  if (m) return Number(m[1]);
  const inf = infoDe(ex, allEx);
  const r = rangoReps(ex.reps);
  if (!inf || inf.equip !== 'Barra' || SIN_APROX.has(ex.id) || !r) return 0;
  return r.max <= 6 ? 3 : r.max <= 10 ? 2 : 0;
}

const enteroDe = (v) => (/^\s*\d+\s*$/.test(String(v == null ? '' : v)) ? Number(v) : NaN);
export const fmt = (n) => String(Math.round(n * 10) / 10).replace('.', ',');

/** Referencia = serie reciente del MISMO ejercicio: kg x reps y, si se sabe, RIR (vacío = 0, el caso conservador). */
export function validarReferencia(ref) {
  const v = (x) => String(x == null ? '' : x).trim();
  if (!ref || (!v(ref.kg) && !v(ref.reps) && !v(ref.rir))) return { estado: 'vacia', motivo: '' };
  const kg = validarKgEntrada(v(ref.kg));
  if (!v(ref.kg) || !kg.ok || kg.kg <= 0) return { estado: 'invalida', motivo: 'Los kg deben ser un número mayor que 0.' };
  const reps = enteroDe(ref.reps);
  if (!(reps >= 1 && reps <= REF_REPS_MAX)) return { estado: 'invalida', motivo: 'Las reps deben ser un entero de 1 a ' + REF_REPS_MAX + '.' };
  const sinRir = !v(ref.rir);
  const rir = sinRir ? 0 : enteroDe(ref.rir);
  if (!(rir >= 0 && rir <= REF_RIR_MAX)) return { estado: 'invalida', motivo: 'El RIR debe ser un entero de 0 a ' + REF_RIR_MAX + '.' };
  return { estado: 'valida', motivo: '', kg: kg.kg, reps, rir, rirSupuesto: sinRir };
}

/**
 * Carga propuesta (Epley): máximo estimado = kg x (1 + (reps + RIR) / 30); carga = máximo / (1 + (reps objetivo + RIR objetivo) / 30).
 * Reps objetivo = tope del rango. Redondea siempre hacia abajo a 2,5 kg. Sin referencia válida: kg '' (a completar).
 */
export function proponerCarga(ref, reps, rir) {
  const v = validarReferencia(ref);
  if (v.estado !== 'valida') return { kg: '', estado: v.estado, motivo: v.motivo, texto: '' };
  const r = rangoReps(reps);
  if (!r || rir == null) return { kg: '', estado: 'sin_objetivo', motivo: 'Faltan reps numéricas o RIR en la Semana 1.', texto: '' };
  const max = v.kg * (1 + (v.reps + v.rir) / 30);
  const exacta = max / (1 + (r.max + rir) / 30);
  const kg = Math.floor(exacta / PASO_KG + 1e-9) * PASO_KG;
  if (kg < BARRA_KG) return { kg: '', estado: 'bajo_barra', motivo: 'El cálculo da menos que la barra de ' + BARRA_KG + ' kg.', texto: '' };
  const texto = 'Referencia ' + fmt(v.kg) + ' kg × ' + v.reps + ' con RIR ' + v.rir + (v.rirSupuesto ? ' (supuesto)' : '') + ' → máximo estimado ' + fmt(max) +
    ' kg → para ' + r.max + ' reps con RIR ' + rir + ': ' + fmt(exacta) + ' kg → ' + fmt(kg) + ' kg (redondeo hacia abajo a 2,5).';
  return { kg: String(kg), estado: 'valida', motivo: '', texto, maximo: max, exacta };
}

/** Días listos para el editor. El RIR va en la nota de la Semana 1: es la que ve el alumno y la que edita el entrenador. */
export function generarSemana(referencias) {
  const refs = referencias || {};
  return SEMANA.map((d) => ({
    label: d.label, warmup: [], showWarmup: false, showMain: true,
    exercises: d.ex.map(([id, sets, reps, pause, rir]) => {
      const inf = EX.find((e) => e.id === id);
      const base = { id, name: inf.name, nameEn: inf.nameEn, sets: String(sets), reps, pause, note: '' };
      const aprox = aproximacionesDe(base);
      const nota = ['RIR ' + rir, UNILATERALES.has(id) ? 'reps por lado' : '', aprox ? aprox + ' series de aproximación antes' : ''].filter(Boolean).join(' · ');
      const kg = PRINCIPALES.includes(id) ? proponerCarga(refs[id], reps, rir).kg : '';
      return { ...base, kg, weeks: [{ sets: '', reps: '', kg: '', pausa: '', note: nota }] };
    }),
  }));
}

export function crearPropuesta(auto) {
  const a = auto || {};
  return { v: 1, limiteMin: numPositivo(a.limiteMin, LIMITE_MIN), supuestos: { ...SUPUESTOS }, referencias: { ...(a.referencias || {}) } };
}
export function numPositivo(v, defecto) {
  const n = Number(String(v == null ? '' : v).replace(',', '.'));
  return String(v == null ? '' : v).trim() !== '' && Number.isFinite(n) && n > 0 ? n : defecto;
}

/** Segundos por serie de un lado, con el tope del rango; null si las reps no son estimables (AMRAP, distancia). */
function segundosSerie(ex, segRep) {
  if (exerciseHasTimeTarget({ reps: ex.reps })) {
    const nums = String(ex.reps).match(/\d+/g);
    const min = /min|'(?!')/i.test(String(ex.reps));
    return nums && !/:/.test(String(ex.reps)) ? Math.max(...nums.map(Number)) * (min ? 60 : 1) : null;
  }
  const r = rangoReps(ex.reps);
  return r ? r.max * segRep : null;
}

/**
 * Tiempo de un día (valores efectivos de la Semana 1). Total = entrada en calor + aproximaciones + trabajo + pausas + transiciones.
 * Las pausas salen SIEMPRE de la prescripción: (series - 1) x pausa. Tras la última serie corre la transición, no la pausa.
 */
export function tiemposDia(dia, supuestos, allEx) {
  const s = { ...SUPUESTOS, ...(supuestos || {}) };
  const lista = (dia && dia.exercises) || [];
  const filas = lista.map((base) => {
    const ex = resolveExerciseForWeek(base, 0);
    const series = enteroDe(ex.sets);
    const seg = segundosSerie(ex, s.segRep);
    const lados = esUnilateral(ex) ? 2 : 1;
    const pausaSeg = resolveRestSeconds(ex.pause);
    const estimable = series > 0 && seg != null;
    const nAprox = aproximacionesDe(ex, allEx);
    const inf = infoDe(ex, allEx);
    return {
      id: ex.id, nombre: (inf && inf.name) || ex.name || ex.id, series: series > 0 ? series : 0, reps: ex.reps, kg: ex.kg, rir: rirDe(ex), lados, pausaSeg, nAprox, estimable,
      aprox: nAprox * (s.aproxReps * s.segRep + s.aproxPausaSeg),
      trabajo: estimable ? series * lados * seg : 0,
      pausas: series > 0 ? (series - 1) * pausaSeg : 0,
    };
  });
  const suma = (k) => filas.reduce((a, f) => a + f[k], 0);
  const calor = s.calorMin * 60;
  const transiciones = Math.max(0, filas.length - 1) * s.transicionSeg;
  const trabajo = suma('trabajo'), pausas = suma('pausas'), aprox = suma('aprox');
  const total = calor + aprox + trabajo + pausas + transiciones;
  return {
    filas, calor, aprox, trabajo, pausas, transiciones, total, series: suma('series'),
    densidad: trabajo + pausas > 0 ? trabajo / (trabajo + pausas) : 0,
    sinEstimar: filas.filter((f) => !f.estimable).map((f) => f.nombre),
  };
}

/** Minutos hacia arriba: nunca informa menos de lo estimado. */
export const minutos = (seg) => Math.ceil(seg / 60 - 1e-9);
export const reloj = (seg) => Math.floor(Math.round(seg) / 60) + ':' + String(Math.round(seg) % 60).padStart(2, '0');

/** Series de trabajo por patrón (los del catálogo) y por día. Unilateral: 1 serie = los dos lados. Aproximaciones: no suman. */
export function volumenSemana(days, allEx) {
  const lista = days || [];
  const filas = {};
  lista.forEach((d, di) => ((d && d.exercises) || []).forEach((base) => {
    const ex = resolveExerciseForWeek(base, 0);
    const n = enteroDe(ex.sets);
    if (!(n > 0)) return;
    const inf = infoDe(ex, allEx);
    const p = (inf && inf.pattern) || 'otro';
    const f = filas[p] || (filas[p] = { patron: p, label: (PATS[p] && PATS[p].label) || 'OTRO', dias: lista.map(() => 0), total: 0, accesorias: 0, unilaterales: 0 });
    f.dias[di] += n; f.total += n;
    if (esAccesorio(ex, allEx)) f.accesorias += n;
    if (esUnilateral(ex)) f.unilaterales += n;
  }));
  const orden = Object.keys(PATS);
  const out = Object.values(filas).sort((a, b) => ((orden.indexOf(a.patron) + 99) % 99) - ((orden.indexOf(b.patron) + 99) % 99));
  return { filas: out, total: out.reduce((a, f) => a + f.total, 0) };
}

/** Ajustes que el entrenador PUEDE aplicar si un día se pasa. Solo series o ejercicios accesorios; nunca pausas. */
export function ajustesPosibles(dia, supuestos, allEx) {
  const base = tiemposDia(dia, supuestos, allEx).total;
  const out = [];
  ((dia && dia.exercises) || []).forEach((ex, i, todos) => {
    const inf = infoDe(ex, allEx);
    const nombre = (inf && inf.name) || ex.name || ex.id;
    const op = (tipo, texto) => {
      const nuevo = aplicarAjuste(dia, { tipo, id: ex.id });
      out.push({ tipo, id: ex.id, texto, ahorro: base - tiemposDia(nuevo, supuestos, allEx).total });
    };
    if (esAccesorio(ex, allEx) && todos.length > 1) op('quitar', 'Quitar ' + nombre);
    else if (i >= 2 && enteroDe(resolveExerciseForWeek(ex, 0).sets) > 2) op('serie', 'Una serie menos de ' + nombre);
  });
  return out.sort((a, b) => b.ahorro - a.ahorro).slice(0, 4);
}

export function aplicarAjuste(dia, aj) {
  if (aj.tipo === 'quitar') return { ...dia, exercises: dia.exercises.filter((e) => e.id !== aj.id) };
  return { ...dia, exercises: dia.exercises.map((e) => {
    if (e.id !== aj.id) return e;
    const n = String(enteroDe(resolveExerciseForWeek(e, 0).sets) - 1);
    // Si la Semana 1 tiene series propias, son las que valen: se cambian también.
    const weeks = Array.isArray(e.weeks) ? e.weeks.map((w, i) => (i === 0 && w && w.sets ? { ...w, sets: n } : w)) : e.weeks;
    return { ...e, sets: n, weeks };
  }) };
}

/** Origen de la carga de cada principal, contra lo que hay AHORA en el editor. */
export function detalleCargas(days, referencias) {
  const out = [];
  (days || []).forEach((d, di) => ((d && d.exercises) || []).forEach((base) => {
    if (!PRINCIPALES.includes(base.id)) return;
    const ex = resolveExerciseForWeek(base, 0);
    const p = proponerCarga((referencias || {})[ex.id], ex.reps, rirDe(ex));
    const actual = String(ex.kg == null ? '' : ex.kg).trim();
    const n = validarKgEntrada(actual);
    const editada = actual !== '' && (p.kg === '' || !n.ok || n.kg !== Number(p.kg));
    out.push({ clave: di + '-' + ex.id, dia: d.label || 'Día ' + (di + 1), id: ex.id, nombre: (infoDe(ex) || ex).name, reps: ex.reps, rir: rirDe(ex), actual, editada, ...p });
  }));
  return out;
}
