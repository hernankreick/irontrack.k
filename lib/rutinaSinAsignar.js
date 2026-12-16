// Rutinas SIN ASIGNAR (alumno_id NULL, es_plantilla false): el entrenador las prepara, las reabre y las asigna cuando decide.
// Puro: el acceso a datos se inyecta (App.jsx usa supabase-js; la demo QA, su servidor en memoria; las pruebas, dobles).
import { esRutinaSinAsignar } from "./routineStore.js";

// Valor legado de entrenador_id (RLS v1 lo trata como de cualquier entrenador autorizado). Los borradores NUEVOS ya no lo usan: llevan el uid
// del entrenador de la sesion (conDuenoDelBorrador). Las filas viejas con este valor se siguen leyendo y su dueño no se cambia solo.
export const ENTRENADOR_LEGADO = "entrenador_principal";

// Sin sesion valida de entrenador no se guarda un borrador (no puede quedar sin dueño ni con el valor compartido).
export const ERROR_SIN_SESION = "SIN_SESION_ENTRENADOR";
export function errorSinSesion() {
  var e = new Error("Sin sesión válida de entrenador: no se guarda el borrador");
  e.code = ERROR_SIN_SESION;
  return e;
}
export function esErrorSinSesion(e) { return !!e && e.code === ERROR_SIN_SESION; }

/**
 * Dueño de un borrador NUEVO (sin alumno, no plantilla): el uid del entrenador autenticado. Otras filas: sin cambios (como siempre).
 *  body: ya pasado por cleanRutinaWriteBody. obtenerUid(): uid de la sesion o null. esUidValido(uid): opcional (App.jsx: isValidUuid).
 *  Lanza errorSinSesion() si no hay un uid valido: el llamador muestra el aviso y NO guarda.
 */
export async function conDuenoDelBorrador(body, obtenerUid, esUidValido) {
  if (!esRutinaSinAsignar(body)) return body;
  var uid = null;
  try { uid = await obtenerUid(); } catch (e) { uid = null; }
  uid = uid == null ? "" : String(uid).trim();
  if (!uid || uid === ENTRENADOR_LEGADO || (typeof esUidValido === "function" && !esUidValido(uid))) throw errorSinSesion();
  return Object.assign({}, body, { entrenador_id: uid });
}

/** Al EDITAR un borrador no se envia entrenador_id: la fila conserva el dueño que ya tiene en la base (uid o legado). Otras filas: igual. */
export function sinCambiarDueno(body) {
  if (!esRutinaSinAsignar(body)) return body;
  var out = Object.assign({}, body);
  delete out.entrenador_id;
  return out;
}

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
