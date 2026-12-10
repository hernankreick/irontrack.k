// Demo del «Próximo:» del temporizador de descanso (demo/descanso-proximo.html). Monta la pantalla REAL de entrenamiento (WorkoutScreen, con
// WorkoutExercisePanel y RestTimer reales) sobre datos ficticios en memoria: sin login, sin Supabase y sin red. Las pausas son cortas (15-20 s)
// para no esperar en la demo; «Saltar descanso» es el boton real. La barra inferior muestra lo que decia la regla anterior
// (exercises[activeExIdx + 1]) para comparar.
import React, { useEffect, useMemo, useState } from 'react';
import { WorkoutScreen } from '../WorkoutScreen.jsx';
import { buildExerciseSetRecord, updateExerciseProgressRecord } from '../../lib/workoutSession.js';
import { fechaDeSesion } from '../../lib/workoutSessionDate.js';
import { readCicloActual } from '../../lib/rutinaCiclo.js';
import { resolveExerciseTitle } from '../../lib/exerciseResolve.js';

const T = { bg: '#0F1923', card: '#162234', border: '#2D4057', muted: '#8B9AB2', accent: '#2563EB' };
const W = (sets, reps, kg, pausa) => ({ sets, reps, kg, pausa, note: '' });

export const DEMO_ALL_EX = [
  { id: 'demo-mov', name: 'Movilidad de cadera', nameEn: 'Hip mobility', pattern: 'movilidad', muscle: 'Cadera' },
  { id: 'demo-sq', name: 'Sentadilla con barra', nameEn: 'Back squat', pattern: 'rodilla', muscle: 'Piernas' },
  { id: 'demo-rdl', name: 'Peso muerto rumano', nameEn: 'Romanian deadlift', pattern: 'bisagra', muscle: 'Isquios' },
  { id: 'demo-pl', name: 'Plancha', nameEn: 'Plank', pattern: 'core', muscle: 'Core' },
];
/** Un dia con los tipos de prescripcion: entrada en calor, series por semana, rango de reps y ejercicio por tiempo. */
export const DEMO_DIA = {
  label: 'Día A',
  warmup: [{ id: 'demo-mov', sets: '2', reps: '10', kg: '', pause: 15 }],
  exercises: [
    { id: 'demo-sq', sets: '4', reps: '8', kg: '60', pause: 20, weeks: [W('4', '8', '60', '20'), W('5', '5', '70', '20')] },
    { id: 'demo-rdl', sets: '3', reps: '8-10', kg: '40', pause: 20 },
    { id: 'demo-pl', sets: '3', reps: '30s', kg: '', pause: 15 },
  ],
};
const RUTINA = { id: 'demo-rutina', name: 'Fuerza · Bloque demo', datos: undefined, days: [DEMO_DIA] };
const sbDemo = {
  getSesiones: async () => [],
  getSesionesByAlumnoRutinaSemana: async () => [],
  addSesion: async (p) => Object.assign({ id: 'demo-sesion' }, p),
  updateRutinaSemanaActiva: async () => null,
};

export default function DescansoProximoDemo() {
  const [semana, setSemana] = useState(0);
  const [session, setSession] = useState(null);
  const [progress, setProgress] = useState({});
  const [activeExIdx, setActiveExIdx] = useState(0);
  const [timer, setTimer] = useState(null);
  const [toast, setToast] = useState('');
  const [terminado, setTerminado] = useState(false);
  const exercises = useMemo(() => [...(DEMO_DIA.warmup || []), ...DEMO_DIA.exercises], []);
  const ciclo = readCicloActual(RUTINA.datos);

  const aviso = (t) => { setToast(t); setTimeout(() => setToast(''), 2500); };
  const empezar = () => {
    const now = Date.now();
    setProgress({}); setActiveExIdx(0); setTimer(null); setTerminado(false);
    setSession({ rId: RUTINA.id, dIdx: 0, startTime: now, semanaIdx: semana });
  };
  const startTimer = (secs, color) => { setTimer(secs > 0 ? { total: secs, color, endAt: Date.now() + secs * 1000 } : null); };
  // Fin del descanso, igual que App.jsx («Alarma de fin de pausa» y «Recalcular timer cuando el alumno vuelve de background»): al llegar a
  // 0:00 se cierra solo y avisa «¡Pausa lista!»; al volver de segundo plano con el tiempo vencido, se cierra en el acto. Sin esto la demo
  // quedaba en 0:00 con «Saltar descanso» (la app real ya se cerraba sola).
  useEffect(() => {
    if (!timer?.endAt) return undefined;
    const endAt = timer.endAt;
    let hecho = false;
    const terminar = () => { if (hecho) return; hecho = true; clearInterval(id); setTimer((t) => (t && t.endAt === endAt ? null : t)); aviso('¡Pausa lista!'); };
    const id = setInterval(() => { if (Date.now() >= endAt) terminar(); }, 500);
    const alVolver = () => { if (!document.hidden && Date.now() >= endAt) terminar(); };
    document.addEventListener('visibilitychange', alVolver);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', alVolver); };
  }, [timer?.endAt]);
  const logSet = (exId, kg, reps, note, rpe, weekOverride) => {
    const fecha = fechaDeSesion(session, Date.now());
    const nuevo = Object.assign(buildExerciseSetRecord(kg, reps, fecha, weekOverride, note, rpe, ciclo), { id: 'demo-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6) });
    setProgress((p) => Object.assign({}, p, { [exId]: updateExerciseProgressRecord(p[exId], nuevo) }));
    aviso('Serie guardada ✓');
    return true;
  };
  // Regla anterior, solo para comparar: siempre el ejercicio de la posicion siguiente.
  const viejo = exercises[activeExIdx + 1];
  const viejoTxt = viejo ? resolveExerciseTitle(DEMO_ALL_EX.find((e) => e.id === viejo.id) || null, viejo, true) : '(nada)';
  const btn = (a) => ({ minHeight: 44, padding: '0 14px', borderRadius: 10, border: '1px solid ' + (a ? T.accent : T.border), background: a ? T.accent : 'transparent', color: '#fff', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', fontSize: 14 });

  if (!session) {
    return (
      <div style={{ minHeight: '100dvh', background: T.bg, color: '#fff', fontFamily: "'Geist Sans',system-ui,sans-serif", padding: 'calc(16px + env(safe-area-inset-top)) 16px 40px', boxSizing: 'border-box' }}>
        <div style={{ maxWidth: 520, margin: '0 auto' }}>
          <h1 style={{ fontSize: 20, margin: '0 0 6px' }}>Demo · «Próximo» en el descanso</h1>
          <p style={{ fontSize: 14, color: T.muted, lineHeight: 1.5, margin: '0 0 14px' }}>
            Pantalla real de entrenamiento con datos ficticios: sin login, sin datos reales y sin conexión. Registrá series y mirá el texto
            «Próximo:» del temporizador. Si al ejercicio le quedan series, indica ese ejercicio y la serie siguiente; si lo terminaste, el ejercicio
            que sigue. Las pausas son cortas (15–20 s) para no esperar; al llegar a 0:00 el descanso se cierra solo y avisa «¡Pausa lista!», como en la app.
          </p>
          {terminado ? <p role="status" style={{ fontSize: 14, color: '#86efac', margin: '0 0 12px' }}>Entrenamiento de demo finalizado. Podés empezar otro.</p> : null}
          <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 0.5, color: T.muted, margin: '0 0 6px' }}>SEMANA</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
            <button type="button" aria-pressed={semana === 0} style={btn(semana === 0)} onClick={() => setSemana(0)}>Semana 1 · Sentadilla 4×8</button>
            <button type="button" aria-pressed={semana === 1} style={btn(semana === 1)} onClick={() => setSemana(1)}>Semana 2 · Sentadilla 5×5</button>
          </div>
          <ul style={{ fontSize: 14, lineHeight: 1.6, color: '#e2e8f0', margin: '0 0 16px', paddingLeft: 18 }}>
            <li>Entrada en calor: Movilidad de cadera 2×10</li>
            <li>Sentadilla con barra {semana === 0 ? '4×8 · 60 kg' : '5×5 · 70 kg'}</li>
            <li>Peso muerto rumano 3×8-10 (rango de reps)</li>
            <li>Plancha 3×30s (por tiempo)</li>
          </ul>
          <button type="button" style={{ ...btn(true), width: '100%', fontSize: 16 }} onClick={empezar}>Empezar entrenamiento</button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100dvh', background: T.bg }}>
      <WorkoutScreen
        session={session} activeDay={DEMO_DIA} activeR={RUTINA} allEx={DEMO_ALL_EX} progress={progress}
        logSet={logSet} startTimer={startTimer} timer={timer}
        setSession={(s) => { setSession(s); if (!s) { setTimer(null); setTerminado(true); } }}
        setCompletedDays={() => {}} completedDays={{}} currentWeek={semana} setCurrentWeek={() => {}}
        preSessionPRs={{}} setResumenSesion={() => {}} readOnly={false} sharedParam={null} sb={sbDemo} es={true} darkMode={true}
        prCelebration={null} setPrCelebration={() => {}} activeExIdx={activeExIdx} setActiveExIdx={setActiveExIdx}
        sessionData={{ role: 'alumno', alumnoId: 'alumno-demo' }} onSesionGuardada={() => {}} sessionPRList={[]}
        videoOverrides={{}} setVideoModal={() => {}} toast2={aviso} onWeekAdvanced={() => {}} onCicloCambiado={() => {}}
        pendingSyncState={null} onPendingSyncRetry={() => {}}
      />
      {/* Solo durante el descanso (el temporizador cubre la pantalla): comparacion con la regla anterior. Para salir: flecha atras de la pantalla. */}
      {timer ? (
        <div data-demo-antes style={{ position: 'fixed', left: 12, right: 12, bottom: 'calc(16px + env(safe-area-inset-bottom))', zIndex: 200, background: '#050816', border: '1px solid ' + T.border, borderRadius: 12, padding: '10px 12px', color: T.muted, fontSize: 13, lineHeight: 1.4, fontFamily: "'Geist Sans',system-ui,sans-serif", textAlign: 'center' }}>
          <strong style={{ color: '#fbbf24' }}>DEMO</strong> · datos ficticios · Antes decía: <span style={{ color: '#e2e8f0', textDecoration: 'line-through' }}>{viejoTxt}</span>
        </div>
      ) : null}
      {toast ? <div role="status" style={{ position: 'fixed', left: '50%', top: 'calc(12px + env(safe-area-inset-top))', transform: 'translateX(-50%)', zIndex: 300, background: '#fff', color: T.bg, padding: '10px 16px', borderRadius: 10, fontSize: 14, fontWeight: 700, maxWidth: '92vw', textAlign: 'center' }}>{toast}</div> : null}
    </div>
  );
}
