// Rutinas SIN ASIGNAR (alumno_id NULL, es_plantilla false): el entrenador las prepara, las reabre y las asigna cuando decide.
// Puro: el acceso a datos se inyecta (App.jsx usa supabase-js; la demo QA, su servidor en memoria; las pruebas, dobles).
import { esRutinaSinAsignar } from "./routineStore.js";

// Valor legado con el que RoutineCard / RutinaView guardan entrenador_id (RLS v1 lo trata como del entrenador autorizado).
export const ENTRENADOR_LEGADO = "entrenador_principal";

/** Ids de entrenador cuyas rutinas sin asignar ve el entrenador de la sesion: su uid y el valor legado. */
export function entrenadorIdsSinAsignar(uid) {
  var out = [];
  if (uid != null && String(uid) !== "") out.push(String(uid));
  if (out.indexOf(ENTRENADOR_LEGADO) === -1) out.push(ENTRENADOR_LEGADO);
  return out;
}

/** Solo las filas sin alumno que no son plantilla, sin duplicados. Devuelve null si la lectura fallo (null). */
export function filtrarRutinasSinAsignar(filas) {
  if (!Array.isArray(filas)) return null;
  var seen = {};
  return filas.filter(function (r) {
    if (!r || r.id == null || !esRutinaSinAsignar(r)) return false;
    var k = String(r.id);
    if (seen[k]) return false;
    seen[k] = true;
    return true;
  });
}

/**
 * Un guardado SIN alumno nunca desasigna una rutina que un alumno ya tiene en el servidor (copia local vieja, otro dispositivo...).
 *  body: ya pasado por cleanRutinaWriteBody. leerFila(): { data: { alumno_id, es_plantilla } | null, error }. escribir(): el UPDATE real.
 * Mismo contrato que sb.updateRutina: array = guardado; [] = no guardado (fila asignada); null = no se pudo verificar.
 */
export async function actualizarSinDesasignar(body, leerFila, escribir) {
  if (!esRutinaSinAsignar(body)) return escribir();
  var lectura;
  try {
    lectura = await leerFila();
  } catch (e) {
    console.error("[rutinas sin asignar] no se pudo verificar la fila antes de guardar", e);
    return null;
  }
  if (!lectura || lectura.error) {
    console.error("[rutinas sin asignar] no se pudo verificar la fila antes de guardar", lectura && lectura.error);
    return null;
  }
  var fila = lectura.data;
  if (fila && fila.alumno_id != null && fila.alumno_id !== "") {
    console.error("[rutinas sin asignar] la rutina ya esta asignada en el servidor: no se desasigna");
    return [];
  }
  return escribir();
}
