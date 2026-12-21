import { normalizeFecha } from '../../lib/normalizeFecha.js';
import { rowInCiclo } from '../../lib/rutinaCiclo.js';
import { esPRNuevo } from '../../lib/metricas/pr.js';
import { resolveRestSeconds } from '../../lib/restPause.js';
import { firstNonEmptyString } from '../../lib/appPureHelpers.js';
import { estimarSesion } from '../../lib/generadorRutina.js';

/**
 * Helpers puros para la vista Plan (modo alumno): duración estimada, músculos, PRs pendientes.
 * No side effects; mismos datos que el resto de App (día de rutina, progress, currentWeek).
 */

/** @param {string|number|undefined} pause */
export function parsePauseSeconds(pause) {
  return resolveRestSeconds(pause);
}

/**
 * Nota del entrenador para la SEMANA indicada de un ejercicio (ex.weeks[weekIndex].note), tal como se escribió.
 * Devuelve "" si no hay nota (vacía o solo espacios), si la semana no existe o si weekIndex no es válido: nunca inventa texto
 * ni cae en otra semana. No recorta ni reformatea: los saltos de línea y los espacios internos se conservan.
 * @param {object} ex - ejercicio de la rutina
 * @param {number} weekIndex - índice 0-based de la semana activa
 * @returns {string}
 */
export function getExerciseWeekNote(ex, weekIndex) {
  if (!ex || !Array.isArray(ex.weeks)) return "";
  if (!Number.isInteger(weekIndex) || weekIndex < 0) return "";
  const w = ex.weeks[weekIndex];
  if (!w || typeof w !== "object") return "";
  const raw = w.note;
  if (typeof raw !== "string") return "";
  return raw.trim() === "" ? "" : raw;
}

/**
 * Minutos de un día para TODAS las vistas (alumno, entrenador y PDF).
 * Días de una rutina armada (`limiteMin` > 0, se guarda dentro de datos.days): el desglose de lib/generadorRutina.js, redondeado hacia arriba.
 * El resto de las rutinas: la estimación heurística de siempre (entrada en calor + principal + descansos entre series).
 * @param {object} day - día de rutina con warmup / exercises
 * @param {number} currentWeek
 */
export function estimateDayMinutes(day, currentWeek) {
  if (!day) return 0;
  if (Number(day.limiteMin) > 0) return Math.max(1, estimarSesion(day, currentWeek).minutos);
  const wu = day.warmup || [];
  const main = day.exercises || [];
  let sec = 0;
  wu.forEach(function () {
    sec += 2.5 * 60;
  });
  main.forEach(function (ex) {
    const w = ((ex.weeks || [])[currentWeek]) || {};
    const sets = parseInt(String(w.sets || ex.sets), 10) || 3;
    const pause = parsePauseSeconds(w.pausa || ex.pause);
    sec += sets * 2.5 * 60 + Math.max(0, sets - 1) * pause;
  });
  return Math.max(1, Math.round(sec / 60));
}

/**
 * Etiquetas únicas de grupo muscular (desde catálogo allEx), máximo `cap`.
 */
export function uniqueMuscleChipsFromDay(day, allEx, cap) {
  const max = typeof cap === "number" ? cap : 8;
  const seen = new Set();
  const add = function (m) {
    if (!m || typeof m !== "string") return;
    m.split(/[/,]/).forEach(function (part) {
      const t = part.trim();
      if (t) seen.add(t);
    });
  };
  [...(day.warmup || []), ...(day.exercises || [])].forEach(function (ex) {
    const inf = allEx.find(function (e) {
      return e.id === ex.id;
    });
    if (inf && inf.muscle) add(inf.muscle);
  });
  return Array.from(seen).slice(0, max);
}

/**
 * Cuántos ejercicios del día (calor + principal) tienen al menos un set registrado hoy
 * (misma semana, misma data que el plan).
 */
export function countExercisesWithLogToday(day, progress, hoy, currentWeek, ciclo) {
  if (!day) return 0;
  const ids = []
    .concat((day.warmup || []).map((e) => e.id), (day.exercises || []).map((e) => e.id))
    .filter(Boolean);
  if (ids.length === 0) return 0;
  var n = 0;
  ids.forEach(function (id) {
    const sets = (progress && progress[id] && progress[id].sets) || [];
    if (
      sets.some(function (s) {
        // D7.1: fecha normalizada ("5/3/2026" === "05/03/2026") y, con ciclo, solo series de ese ciclo (sin ciclo: no se filtra).
        if (!s || !s.date || normalizeFecha(String(s.date)) !== normalizeFecha(String(hoy || ""))) return false;
        if (ciclo != null && s.ciclo != null && s.ciclo !== "" && !rowInCiclo(s, ciclo)) return false;
        return s.week === undefined || s.week === currentWeek;
      })
    ) {
      n++;
    }
  });
  return n;
}

export function buildStudentDayPresentation({ day, dayIndex, allEx, msg }) {
  const exerciseInfos = day
    ? []
        .concat(day.exercises || [], day.warmup || [])
        .map(function (ex) {
          return (allEx || []).find(function (info) { return info.id === ex.id; }) || ex;
        })
        .filter(Boolean)
    : [];
  const patterns = new Set(exerciseInfos.map(function (ex) { return ex.pattern; }).filter(Boolean));
  const muscles = exerciseInfos.map(function (ex) { return String(ex.muscle || ""); }).join(" ").toLowerCase();
  const explicit = firstNonEmptyString(
    day && (day.name || day.title || day.nombre || day.titulo || day.label),
    day && day.dayName
  );
  const dayNumber = (Number(dayIndex) || 0) + 1;
  const dayTitle = explicit
    || (patterns.has("empuje") && patterns.has("traccion") ? msg("Torso", "Upper Body", "Torso") : "")
    || ((patterns.has("rodilla") || patterns.has("bisagra")) && !patterns.has("empuje") && !patterns.has("traccion") ? msg("Piernas", "Lower Body", "Pernas") : "")
    || (patterns.size === 1 && patterns.has("core") ? "Core" : "")
    || (patterns.size === 1 && patterns.has("cardio") ? "Cardio" : "")
    || (muscles.match(/pecho|espalda|hombro|dorsal|biceps|triceps/) ? msg("Torso", "Upper Body", "Torso") : "")
    || (msg("Día", "Day", "Dia") + " " + dayNumber);
  const typeBadgeText = patterns.size === 1 && patterns.has("cardio")
    ? "Cardio"
    : patterns.size === 1 && patterns.has("movilidad")
      ? msg("Movilidad", "Mobility", "Mobilidade")
      : msg("Fuerza", "Strength", "Forca");

  return {
    dayTitle,
    typeBadgeText,
    exerciseCount: day ? (day.warmup || []).length + (day.exercises || []).length : 0,
    exerciseInfos,
  };
}

/**
 * Cuenta ejercicios del bloque principal donde el kg programado supera el máximo guardado
 * (solo si ya había un PR previo: evita inflar con todas las cargas "nuevas").
 */
export function countPendingPrOpportunities(day, progress, currentWeek) {
  if (!day || !day.exercises) return 0;
  let n = 0;
  day.exercises.forEach(function (ex) {
    const w = ((ex.weeks || [])[currentWeek]) || {};
    const kgProg = parseFloat(String(w.kg != null ? w.kg : ex.kg || "")) || 0;
    const prevMax = (progress && progress[ex.id] && progress[ex.id].max) || 0;
    if (esPRNuevo(prevMax, kgProg)) n++; // D7.4: misma regla de PR
  });
  return n;
}

/**
 * Badge tipo "HOY · vie 27" (locale es-AR / en según `lang`).
 */
export function formatHoyDateBadge(msg, lang) {
  const now = new Date();
  const isEs = !lang || lang === "es";
  const wd = now.toLocaleDateString(isEs ? "es-AR" : "en-US", { weekday: "short" });
  const dayNum = now.getDate();
  const w = wd.charAt(0).toUpperCase() + wd.slice(1);
  return msg("HOY", "TODAY") + " · " + w + " " + dayNum;
}
