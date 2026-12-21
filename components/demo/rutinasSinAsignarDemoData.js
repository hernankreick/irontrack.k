// Demo «Rutinas sin asignar» (demo/rutinas-sin-asignar.html): servidor FICTICIO persistente (una clave propia del navegador), sin Supabase ni red.
// Usa las funciones REALES de escritura de la app: cleanRutinaWriteBody + withInitialSemanaActiva (alta), actualizarSinDesasignar +
// applyContenidoRow (el espejo de la RPC it_rutina_guardar_contenido) para guardar, y la misma lectura de sin asignar (filtrarRutinasSinAsignar).
// La «vista del alumno» usa lo que pide la app del alumno (sus filas por alumno_id) y selectCurrentRoutine (rutina vigente).
// Puro y testeable en node (scripts/test-demoRutinasSinAsignar.mjs): el almacenamiento y el reloj se inyectan.
import { estimateDayMinutes } from '../student-plan/studentPlanHelpers.js';
import { resolveExerciseForWeek } from '../../lib/workoutSession.js';
import { cleanRutinaWriteBody, selectCurrentRoutine } from '../../lib/routineStore.js';
import { withInitialSemanaActiva, readSemanaActiva } from '../../lib/rutinaOperationalState.js';
import { actualizarSinDesasignar, filtrarRutinasSinAsignar, conDuenoDelBorrador, sinCambiarDueno } from '../../lib/rutinaSinAsignar.js';
import { applyContenidoRow } from '../../lib/rutinaRpc.js';

export const ENTRENADOR_DEMO = 'entrenador_principal';
// Uid ficticio del entrenador de la sesión: dueño de los borradores NUEVOS (igual que App.jsx con el uid real).
export const UID_COACH_DEMO = 'coach-demo';
export const ALUMNOS_DEMO = [
  { id: 'demo-lucia', nombre: 'Lucía Ficticia', email: 'lucia@demo.invalid' },
  { id: 'demo-martin', nombre: 'Martín Ficticio', email: 'martin@demo.invalid' },
];
export const ALUMNA_PRINCIPAL = ALUMNOS_DEMO[0];

const clone = (x) => JSON.parse(JSON.stringify(x));

function diasBloqueActual() {
  return [
    { label: 'Pierna', warmup: [], exercises: [
      { id: 'sq', sets: '4', reps: '6', kg: '70', pause: 150, note: '' },
      { id: 'dl', sets: '3', reps: '5', kg: '90', pause: 180, note: '' },
    ] },
    { label: 'Torso', warmup: [], exercises: [
      { id: 'bp', sets: '4', reps: '8', kg: '45', pause: 120, note: '' },
      { id: 'row', sets: '4', reps: '10', kg: '40', pause: 90, note: '' },
    ] },
  ];
}

/** Estado inicial: Lucía tiene una rutina ACTIVA en Semana 3; Martín, otra en Semana 1. No hay rutinas sin asignar. */
export function estadoInicial() {
  return {
    v: 1,
    seq: 0,
    ultimoCreado: '2026-11-15T10:00:00.000Z',
    filas: [
      { id: 'demo-actual-lucia', nombre: 'Bloque actual de Lucía', alumno_id: 'demo-lucia', entrenador_id: ENTRENADOR_DEMO, es_plantilla: false, created_at: '2026-11-02T10:00:00.000Z', datos: { days: diasBloqueActual(), alumno: 'Lucía Ficticia', note: '', semana_activa: 3 } },
      { id: 'demo-actual-martin', nombre: 'Bloque actual de Martín', alumno_id: 'demo-martin', entrenador_id: ENTRENADOR_DEMO, es_plantilla: false, created_at: '2026-11-15T10:00:00.000Z', datos: { days: diasBloqueActual(), alumno: 'Martín Ficticio', note: '', semana_activa: 1 } },
    ],
  };
}

function valido(e) {
  return !!e && e.v === 1 && Array.isArray(e.filas) && typeof e.seq === 'number';
}

/**
 * opts.leer(): string|null · opts.escribir(string) · opts.ahora(): ms (por defecto Date.now) · opts.alCambiar()
 * Contratos iguales a producción: create -> [fila] | null; update -> [fila] | [] (0 filas / no se desasigna) | null.
 */
export function crearServidorPersistente(opts) {
  const o = opts || {};
  const ahora = o.ahora || (() => Date.now());
  let estado = null;
  try { estado = JSON.parse(o.leer ? o.leer() || 'null' : 'null'); } catch (e) { estado = null; }
  if (!valido(estado)) estado = estadoInicial();
  const persistir = () => { if (o.escribir) o.escribir(JSON.stringify(estado)); if (o.alCambiar) { try { o.alCambiar(); } catch (e) { /* la UI se refresca en el próximo cambio */ } } };
  const fila = (id) => estado.filas.find((f) => String(f.id) === String(id)) || null;
  // created_at estrictamente creciente (selectCurrentRoutine elige la más nueva).
  const nuevoCreatedAt = () => {
    const t = Math.max(ahora(), Date.parse(estado.ultimoCreado) + 1000);
    estado.ultimoCreado = new Date(t).toISOString();
    return estado.ultimoCreado;
  };
  const sb = {
    createRutina: async (data) => {
      const body = await conDuenoDelBorrador(withInitialSemanaActiva(cleanRutinaWriteBody(data)), async () => UID_COACH_DEMO);
      estado.seq += 1;
      const nueva = Object.assign({ id: 'demo-sa-' + estado.seq, created_at: nuevoCreatedAt() }, clone(body));
      estado.filas.push(nueva);
      persistir();
      return [clone(nueva)];
    },
    updateRutina: async (id, data) => {
      const body = sinCambiarDueno(cleanRutinaWriteBody(data));
      return actualizarSinDesasignar(
        body,
        async () => ({ data: fila(id) ? clone(fila(id)) : null, error: null }),
        async () => {
          const actual = fila(id);
          if (!actual) return [];
          const sig = applyContenidoRow(actual, body);
          Object.assign(actual, sig);
          persistir();
          return [clone(actual)];
        }
      );
    },
    deleteRutina: async (id) => { estado.filas = estado.filas.filter((f) => String(f.id) !== String(id)); persistir(); return [{ id }]; },
    getRutinasSinAsignar: async (ids) => estado.filas.filter((f) => f.alumno_id == null && (ids || []).includes(String(f.entrenador_id))).map(clone),
  };
  return {
    sb,
    filas: () => estado.filas.map(clone),
    asignadas: () => estado.filas.filter((f) => f.alumno_id != null).map(clone),
    sinAsignar: () => filtrarRutinasSinAsignar(estado.filas.map(clone)),
    reiniciar: () => { estado = estadoInicial(); persistir(); },
  };
}

/** Lo que ve la app del alumno: SOLO sus filas (consulta por alumno_id) y, de ellas, la rutina vigente. */
// Minutos por dia y pausa del primer ejercicio en SU semana, con las mismas funciones que usa la app del alumno.
function tiemposDe(rutina) {
  const days = (rutina && rutina.datos && rutina.datos.days) || [];
  const idx = rutina ? (readSemanaActiva(rutina.datos) || 1) - 1 : 0;
  const primero = days[0] && days[0].exercises && days[0].exercises[0];
  return {
    minutos: days.map((d) => estimateDayMinutes(d, idx)),
    pausa: primero ? resolveExerciseForWeek(primero, idx).pause : null,
  };
}

export function vistaAlumno(filas, alumnoId) {
  const suyas = (filas || []).filter((f) => f && f.alumno_id != null && String(f.alumno_id) === String(alumnoId));
  const vigente = selectCurrentRoutine(suyas, alumnoId);
  return {
    filasQueRecibe: suyas.length,
    rutina: vigente ? vigente.nombre : null,
    rutinaId: vigente ? vigente.id : null,
    semana: vigente ? readSemanaActiva(vigente.datos) || 1 : null,
    dias: vigente && Array.isArray(vigente.datos && vigente.datos.days) ? vigente.datos.days.length : 0,
    ...tiemposDe(vigente),
  };
}
