// Que viene despues del descanso (texto «Próximo:» del temporizador del entrenamiento).
// Antes el temporizador mostraba siempre exercises[activeExIdx + 1], o sea el ejercicio siguiente aunque quedaran series del actual, y
// tras la ultima serie (cuando la pantalla ya avanzo al ejercicio siguiente) mostraba el de DOS posiciones mas adelante.
// Regla:
//   1. Si al ejercicio activo le quedan series, lo que sigue es ese mismo ejercicio, serie (hechas + 1) de N.
//   2. Si no, el primer ejercicio posterior con series pendientes (serie hechas + 1 de N).
//   3. Si no hay posteriores pendientes, el primero anterior con series pendientes (uno que se salteo).
//   4. Si no queda ninguna serie en el dia: null (el temporizador no muestra «Próximo»).
// N, las hechas y las pendientes salen del MISMO estado que usa la pantalla (getWorkoutExerciseStatus con la prescripcion de la semana
// del entrenamiento): series por semana, rangos de reps («8-10»), tiempo («30s»), entrada en calor y series vacias (N = 3) se tratan igual
// que en la barra «SET x de N». Funcion pura: no lee ni escribe estado.

/**
 * @param {{ exercises: any[], activeExIdx: number, estadoDe: (ex: any, idx: number) => ({ totalSets: number, setsToday?: any[], remainingSets?: number } | null) }} p
 * @returns {{ exIdx: number, serie: number, total: number, mismoEjercicio: boolean } | null}
 */
export function proximaSerieTrasDescanso(p) {
  var lista = p && Array.isArray(p.exercises) ? p.exercises : [];
  var n = lista.length;
  if (!n || typeof (p && p.estadoDe) !== 'function') return null;
  var act = Number.isInteger(p.activeExIdx) ? Math.min(Math.max(p.activeExIdx, 0), n - 1) : 0;

  function pendiente(i) {
    if (!lista[i]) return null;
    var st = p.estadoDe(lista[i], i);
    if (!st) return null;
    var total = Number(st.totalSets);
    if (!Number.isFinite(total) || total <= 0) return null;
    var hechas = Array.isArray(st.setsToday) ? st.setsToday.length : Math.max(0, total - (Number(st.remainingSets) || 0));
    if (hechas >= total) return null;
    return { exIdx: i, serie: hechas + 1, total: total, mismoEjercicio: i === act };
  }

  var orden = [act];
  for (var i = act + 1; i < n; i++) orden.push(i);
  for (var j = 0; j < act; j++) orden.push(j);
  for (var k = 0; k < orden.length; k++) {
    var r = pendiente(orden[k]);
    if (r) return r;
  }
  return null;
}

/** «Sentadilla · serie 2 de 4» / «Back squat · set 2 of 4». Sin proxima serie o sin nombre: "". */
export function textoProximaSerie(prox, nombre, es) {
  if (!prox) return '';
  var nom = String(nombre == null ? '' : nombre).trim();
  if (!nom) return '';
  return nom + ' · ' + (es === false ? 'set ' + prox.serie + ' of ' + prox.total : 'serie ' + prox.serie + ' de ' + prox.total);
}
