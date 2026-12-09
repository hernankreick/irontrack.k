// Datos FICTICIOS del videotutorial del alumno. Nada de esto existe en Supabase ni pertenece a una persona real:
// dominio .invalid, IDs sintéticos y nombres inventados. Se cargan en la base en memoria de backend.mjs.
//
// Escenario: «Martina Demo» sigue «Fuerza · Bloque 1» (4 semanas, 3 días). La Semana 1 está completa, en la Semana 2 ya hizo el
// Día 1 y hoy le toca el Día 2. El reloj del navegador queda fijo en HOY (ver browser.mjs).

export const MOCK_HOST = "mock-sb.invalid";
export const TZ = "America/Argentina/Buenos_Aires";
// Miércoles 9/12/2026, 10:00 hora argentina (UTC-3) => saludo «BUENOS DÍAS».
export const HOY_ISO = "2026-12-09T10:00:00-03:00";

export const ENTRENADOR = { id: "e0000000-0000-4000-8000-000000000001", nombre: "Coach IronTrack", email: "coach@demo.invalid" };
export const ALUMNA = {
  id: "a0000000-0000-4000-8000-000000000001",
  nombre: "Martina Demo",
  email: "martina@demo.invalid",
  entrenador_id: ENTRENADOR.id,
  created_at: "2026-11-20T12:00:00",
};
export const PASSWORD_DEMO = "demo1234"; // contraseña ficticia: solo la acepta el backend simulado

const W = (sets, reps, kg, pausa, note = "") => ({ sets: String(sets), reps: String(reps), kg: kg === "" ? "" : String(kg), pausa: String(pausa), note });
// Cada ejercicio: id de la biblioteca real (nombre y video salen de lib/exerciseStaticData.js) + prescripción por semana (4 semanas).
const ex = (id, sets, reps, weeks) => ({ id, sets, reps, weeks });

export const DIAS = [
  {
    label: "Día 1",
    name: "Día 1",
    warmup: [ex("gcsq", 2, "10", [W(2, 10, "", 60), W(2, 10, "", 60), W(2, 10, "", 60), W(2, 10, "", 60)])],
    exercises: [
      ex("dl", 3, "6", [W(3, 6, 70, 120), W(3, 6, 75, 120), W(3, 5, 80, 120), W(3, 5, 82.5, 120)]),
      ex("hip", 3, "10", [W(3, 10, 60, 90), W(3, 10, 65, 90), W(3, 8, 70, 90), W(3, 8, 72.5, 90)]),
    ],
  },
  {
    label: "Día 2",
    name: "Día 2",
    // Sin entrada en calor: el entrenamiento arranca en la sentadilla, el ejemplo principal del video.
    warmup: [],
    exercises: [
      ex("sq", 4, "8", [
        W(4, 8, 58, 90),
        W(4, 8, 60, 90, "Bajá controlado, en 3 segundos. Si la técnica se rompe, no subas el peso."),
        W(4, 6, 65, 120),
        W(4, 6, 67.5, 120),
      ]),
      ex("rdl", 3, "10", [W(3, 10, 40, 60), W(3, 10, 45, 60), W(3, 8, 50, 90), W(3, 8, 52.5, 90)]),
    ],
  },
  {
    label: "Día 3",
    name: "Día 3",
    warmup: [ex("gcsq", 2, "10", [W(2, 10, "", 60), W(2, 10, "", 60), W(2, 10, "", 60), W(2, 10, "", 60)])],
    exercises: [
      ex("lunge", 3, "10", [W(3, 10, 10, 60), W(3, 10, 12, 60), W(3, 8, 14, 60), W(3, 8, 16, 60)]),
      ex("lp", 3, "12", [W(3, 12, 100, 90), W(3, 12, 110, 90), W(3, 10, 120, 90), W(3, 10, 125, 90)]),
    ],
  },
];

export const RUTINA = {
  id: "r0000000-0000-4000-8000-000000000001",
  nombre: "Fuerza · Bloque 1",
  alumno_id: ALUMNA.id,
  entrenador_id: ENTRENADOR.id,
  es_plantilla: false,
  created_at: "2026-11-27T12:00:00",
  datos: { alumno: ALUMNA.nombre, semana_activa: 2, note: "", days: DIAS },
};

// Sesiones finalizadas: Semana 1 completa (3 días) + Semana 2 Día 1. sesiones.semana es 1-based (como en producción).
const ses = (n, diaIdx, semana, fecha, hora, iso) => ({
  id: "s0000000-0000-4000-8000-00000000000" + n,
  alumno_id: ALUMNA.id, rutina_id: RUTINA.id, rutina_nombre: RUTINA.nombre,
  dia_idx: diaIdx, dia_label: DIAS[diaIdx].label, semana, fecha, hora, ejercicios: "", created_at: iso,
});
export const SESIONES = [
  ses(1, 0, 1, "30/11/2026", "18:10", "2026-11-30T21:10:00"),
  ses(2, 1, 1, "02/12/2026", "18:05", "2026-12-02T21:05:00"),
  ses(3, 2, 1, "04/12/2026", "18:20", "2026-12-04T21:20:00"),
  ses(4, 0, 2, "07/12/2026", "18:15", "2026-12-07T21:15:00"),
];

// Series registradas (progreso.semana es 0-based, como en producción). En la Semana 1 la sentadilla llegó a 58 kg × 8:
// la app precarga 58 y el video sube a 60 con dos toques reales de «+» (1 kg por toque); con 60 kg la app marca un récord (PR)
// real calculado por su propia lógica.
let pn = 0;
const prog = (ejercicio_id, kg, reps, fecha, semana, iso) => ({
  id: "p0000000-0000-4000-8000-" + String(++pn).padStart(12, "0"),
  alumno_id: ALUMNA.id, ejercicio_id, kg: String(kg), reps: String(reps), fecha, semana, nota: "", created_at: iso,
});
export const PROGRESO = [
  ...[1, 2, 3, 4].map((i) => prog("sq", i < 4 ? 55 : 58, 8, "02/12/2026", 0, "2026-12-02T20:4" + i + ":00")),
  ...[1, 2, 3].map((i) => prog("rdl", 40, 10, "02/12/2026", 0, "2026-12-02T20:5" + i + ":00")),
  ...[1, 2, 3].map((i) => prog("dl", 70, 6, "30/11/2026", 0, "2026-11-30T20:4" + i + ":00")),
  ...[1, 2, 3].map((i) => prog("dl", 75, 6, "07/12/2026", 1, "2026-12-07T20:4" + i + ":00")),
];

export const NOTAS = [
  { id: "n0000000-0000-4000-8000-000000000001", alumno_id: ALUMNA.id, entrenador_id: ENTRENADOR.id, contenido: "¡Gran semana, Martina! Hoy priorizá la técnica antes que el peso.", created_at: "2026-12-08T12:00:00" },
];

export const MENSAJES = [
  { id: "m0000000-0000-4000-8000-000000000001", alumno_id: ALUMNA.id, de_entrenador: true, leido: true, texto: "¡Hola Martina! Ya tenés cargada la semana 2.", created_at: "2026-12-07T12:00:00" },
  { id: "m0000000-0000-4000-8000-000000000002", alumno_id: ALUMNA.id, de_entrenador: true, leido: false, texto: "Cualquier duda con la sentadilla, escribime por acá.", created_at: "2026-12-08T12:05:00" },
];

export function seedTablas() {
  const clone = (x) => JSON.parse(JSON.stringify(x));
  return {
    alumnos: [clone(ALUMNA)],
    entrenadores: [clone(ENTRENADOR)],
    rutinas: [clone(RUTINA)],
    sesiones: clone(SESIONES),
    progreso: clone(PROGRESO),
    notas: clone(NOTAS),
    mensajes: clone(MENSAJES),
  };
}
