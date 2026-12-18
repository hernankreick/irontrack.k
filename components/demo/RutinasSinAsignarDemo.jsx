// Demo QA «Rutinas sin asignar» (demo/rutinas-sin-asignar.html): componentes REALES de Rutinas (RutinaView, RoutineCard, NewRoutineModal,
// AddExerciseModal) sobre un servidor FICTICIO que persiste en una clave propia del navegador, para comprobar en Safari de iPhone que la rutina
// vuelve después de recargar. Sin login, sin Supabase, sin red (qaPr194Aislamiento.js). Solo se compila en Preview (vite.config.js).
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RutinaView } from '../RutinaView.jsx';
import NewRoutineModal from '../routines/NewRoutineModal.jsx';
import AddExerciseModal from '../modals/AddExerciseModal.jsx';
import AppGlobalStyles from '../layout/AppGlobalStyles.jsx';
import ToastBanner from '../ui/ToastBanner.jsx';
import { EX as EX_CATALOGO } from '../../lib/exerciseStaticData.js';
import { EJEMPLO_DICTADO } from '../routines/dictado/DictarRutinaPanel.jsx';
import { getAppThemeTokens } from '../../lib/appThemeTokens.js';
import { loadRutinasSinAsignar } from '../../lib/coachDataLoaders.js';
import { estadoAislamiento } from './qaPr194Aislamiento.js';
import { almacenDisponible, leerDemo, escribirDemo, CLAVE_DEMO } from './rutinasSinAsignarAlmacen.js';
import { ALUMNOS_DEMO, ALUMNA_PRINCIPAL, crearServidorPersistente, vistaAlumno, UID_COACH_DEMO, ENTRENADOR_DEMO } from './rutinasSinAsignarDemoData.js';

const CSS = `
.sa { min-height:100vh; font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; font-size:16px; line-height:1.45; }
.sa--dark { color-scheme: dark; --bg:#0a0a0f; --card:#16161f; --text:#f4f4f5; --muted:#a1a1aa; --border:#2e2e3a; --btn:#27272f; --accent:#3b82f6; --ok:#22c55e; background:var(--bg); color:var(--text); }
.sa--light { color-scheme: light; --bg:#f4f4f5; --card:#ffffff; --text:#18181b; --muted:#52525b; --border:#d4d4d8; --btn:#e4e4e7; --accent:#1d4ed8; --ok:#15803d; background:var(--bg); color:var(--text); }
.sa-wrap { max-width:34rem; margin:0 auto; padding:calc(12px + env(safe-area-inset-top)) calc(14px + env(safe-area-inset-right)) calc(140px + env(safe-area-inset-bottom)) calc(14px + env(safe-area-inset-left)); box-sizing:border-box; overflow-x:hidden; }
.sa h1 { font-size:20px; margin:0 0 6px; } .sa h2 { font-size:17px; margin:0 0 6px; }
.sa-badge { display:inline-block; font-size:13px; font-weight:700; padding:4px 8px; border-radius:8px; background:#f59e0b22; color:#b45309; margin:0 6px 8px 0; }
.sa--dark .sa-badge { color:#fbbf24; }
.sa-card { background:var(--card); border:1px solid var(--border); border-radius:14px; padding:14px; margin:0 0 16px; min-width:0; }
.sa-muted { color:var(--muted); font-size:14px; margin:4px 0 8px; }
.sa-grid { display:grid; grid-template-columns:1fr 1fr; gap:8px; }
.sa-btn { display:block; width:100%; min-height:44px; padding:10px 12px; border-radius:10px; border:1px solid var(--border); background:var(--btn); color:var(--text); font:inherit; font-size:15px; font-weight:600; text-align:center; cursor:pointer; box-sizing:border-box; }
.sa-btn[aria-pressed="true"] { border-color:var(--accent); box-shadow:inset 0 0 0 2px var(--accent); }
.sa ol { margin:6px 0 4px; padding-left:22px; font-size:15px; } .sa ol li { margin:5px 0; }
.sa dl { display:grid; grid-template-columns:auto 1fr; gap:4px 12px; margin:0; } .sa dt { color:var(--muted); font-size:14px; } .sa dd { margin:0; font-weight:700; overflow-wrap:anywhere; }
.sa ul.log { list-style:none; margin:6px 0 0; padding:0; font-size:13px; } .sa ul.log li { padding:6px 0; border-top:1px solid var(--border); overflow-wrap:anywhere; }
.sa-rv { border:1px dashed var(--border); border-radius:12px; padding:6px 0; display:flex; flex-direction:column; min-width:0; }
`;

const TEMAS = {
  dark: { bgCard: '#111a26', bgSub: '#0D1520', border: '#243040', textMain: '#f4f4f5', textMuted: '#94A3B8' },
  light: { bgCard: '#ffffff', bgSub: '#F0F4F8', border: '#E2E8F0', textMain: '#0F1923', textMuted: '#475569' },
};
// Biblioteca de la demo = catálogo real + UN ejercicio personalizado ficticio, para comprobar que «Dictar rutina» también busca entre los personalizados (como allEx en App.jsx).
const EJERCICIO_PERSONALIZADO_DEMO = { id: 'custom_demo_zercher', name: 'Sentadilla zercher', nameEn: 'Zercher Squat', pattern: 'rodilla', muscle: 'Cuadriceps', equip: 'Barra', isCustom: true };
const EX = EX_CATALOGO.concat([EJERCICIO_PERSONALIZADO_DEMO]);
const EJEMPLOS_DICTADO = [
  ['Caso base', EJEMPLO_DICTADO],
  ['Dos días, rango y carga omitida', 'Día uno. Sentadilla con barra, cuatro series de ocho a diez con sesenta kilos, descanso un minuto y treinta segundos. Press de banca, tres series de doce, descanso dos minutos. Día dos. Peso muerto, tres series de cinco con cien kilos, descanso tres minutos.'],
  ['Pausa sin unidad y nombre ambiguo', 'Día uno. Sentadilla, tres series de ocho con cuarenta kilos, descanso dos minutos. Press de banca, tres series de ocho con cincuenta kilos, descanso 90.'],
  ['Ejercicio personalizado', 'Día uno. Sentadilla zercher, tres series de ocho con cuarenta kilos, descanso dos minutos.'],
];
const nombreAlumno = (id) => { const a = ALUMNOS_DEMO.find((x) => x.id === id); return a ? a.nombre : 'ninguno'; };
let uidN = 0;
const uid = () => 'local-' + Date.now().toString(36) + '-' + (++uidN);

export default function RutinasSinAsignarDemo() {
  const [darkMode, setDarkMode] = useState(() => !(typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches));
  const [toast, setToast] = useState('');
  const tRef = useRef(null);
  const toast2 = useCallback((t) => { setToast(t); clearTimeout(tRef.current); tRef.current = setTimeout(() => setToast(''), 3500); }, []);
  const [, setV] = useState(0);
  const srv = useRef(null);
  if (!srv.current) srv.current = crearServidorPersistente({ leer: leerDemo, escribir: escribirDemo, alCambiar: () => setV((v) => v + 1) });
  const server = srv.current;
  // Al abrir (o recargar) la página la lista local empieza VACÍA: todo vuelve del servidor ficticio, por el mismo cargador que la app.
  const [routines, setRoutines] = useState([]);
  const [sinAsignar, setSinAsignar] = useState([]);
  const [asignadas, setAsignadas] = useState(() => server.asignadas());
  const [vista, setVista] = useState(0);
  const [filtro, setFiltro] = useState('sin_asignar');
  const [newR, setNewR] = useState(null);
  const [addExModal, setAddExModal] = useState(null);
  const [addExSearch, setAddExSearch] = useState('');
  const [addExPat, setAddExPat] = useState(null);
  const [addExMuscle, setAddExMuscle] = useState(null);
  const [addExSelectedIds, setAddExSelectedIds] = useState([]);
  const cargar = useCallback(async () => {
    const sa = await loadRutinasSinAsignar({ sb: server.sb, entrenadorId: UID_COACH_DEMO });
    setRoutines([]);
    setSinAsignar(sa || []);
    setAsignadas(server.asignadas());
    setVista((x) => x + 1);
  }, [server]);
  useEffect(() => { cargar(); }, [cargar]);

  const colores = darkMode ? TEMAS.dark : TEMAS.light;
  const tokens = useMemo(() => getAppThemeTokens(darkMode), [darkMode]);
  useEffect(() => { document.documentElement.style.background = darkMode ? '#0a0a0f' : '#f4f4f5'; document.body.style.background = darkMode ? '#0a0a0f' : '#f4f4f5'; }, [darkMode]);
  const msg = (es) => es;
  const filas = server.filas();
  const lucia = vistaAlumno(filas, ALUMNA_PRINCIPAL.id);
  const reiniciar = () => { server.reiniciar(); cargar(); toast2('Demo reiniciada'); };
  const persistente = almacenDisponible();
  return (
    <div className={'sa ' + (darkMode ? 'sa--dark' : 'sa--light')}>
      <style>{CSS}</style>
      <AppGlobalStyles darkMode={darkMode} bgSub={colores.bgSub} textMain={colores.textMain} border={colores.border} />
      <main className="sa-wrap">
        <h1>Demo QA · Rutinas sin asignar</h1>
        <span className="sa-badge" role="note">Datos ficticios</span><span className="sa-badge">Sin login</span><span className="sa-badge">Sin servidor real</span>

        <section className="sa-card" aria-label="Pasos" id="pasos">
          <h2>Cómo probarlo</h2>
          <ol>
            <li>Mirá «Vista de Lucía»: tiene su rutina actual en Semana 3.</li>
            <li>Tocá «Nueva rutina», elegí una plantilla, ponele nombre y tocá CREAR.</li>
            <li>En la tarjeta, sin elegir alumno, tocá «Guardar sin asignar».</li>
            <li>Recargá Safari. La rutina vuelve en «Sin asignar».</li>
            <li>Abrila, editá un ejercicio y guardá.</li>
            <li>Tocá «Elegir alumnos…», marcá a Lucía, tocá «Listo» y después «Asignar».</li>
            <li>«Vista de Lucía» pasa a la nueva rutina en Semana 1.</li>
          </ol>
        </section>

        <section className="sa-card" aria-label="Probar Dictar rutina" id="dictar-rutina" data-qa-dictar-pasos>
          <h2>Probar «Dictar rutina»</h2>
          <ol>
            <li>Tocá «Nueva rutina» y después «Dictar rutina». Poné un nombre.</li>
            <li>Tocá el campo y dictá con el micrófono del teclado del iPhone, o pegá uno de los textos de abajo.</li>
            <li>Tocá «Revisar». Corregí lo marcado y mirá los totales de cada día.</li>
            <li>Tocá «Crear rutina»: queda en el editor, sin alumno.</li>
            <li>En su tarjeta tocá «Guardar sin asignar», recargá Safari y comprobá que vuelve igual.</li>
          </ol>
          <p className="sa-muted">Textos de ejemplo (mantené apretado para seleccionar y copiar):</p>
          {EJEMPLOS_DICTADO.map(([titulo, texto]) => (
            <div key={titulo} style={{ margin: '8px 0' }}>
              <b style={{ fontSize: 14 }}>{titulo}</b>
              <div data-qa-dictar-ejemplo style={{ fontSize: 14, userSelect: 'all', WebkitUserSelect: 'all', overflowWrap: 'anywhere', color: 'var(--muted)' }}>{texto}</div>
            </div>
          ))}
        </section>

        <section className="sa-card" aria-label="Vista de la alumna" id="vista-alumna" data-qa-sa2-alumna>
          <h2>Vista de Lucía (alumna ficticia)</h2>
          <p className="sa-muted">Lo que recibe su app: solo sus rutinas. Se actualiza solo.</p>
          <dl>
            <dt>Rutina vigente</dt><dd data-qa-sa2-rutina>{lucia.rutina || 'Sin rutina'}</dd>
            <dt>Semana</dt><dd data-qa-sa2-semana>{lucia.semana == null ? '—' : 'Semana ' + lucia.semana}</dd>
            <dt>Días</dt><dd>{lucia.dias}</dd>
            <dt>Rutinas que recibe</dt><dd data-qa-sa2-recibe>{lucia.filasQueRecibe}</dd>
          </dl>
        </section>

        <div className="sa-rv">
          <RutinaView
            key={vista}
            setTab={() => toast2('El escáner no está en esta demo')} border={colores.border} textMuted={colores.textMuted} bgCard={colores.bgCard} textMain={colores.textMain}
            darkMode={darkMode} bgSub={colores.bgSub} es={true} lang="es" card={{}}
            filtroRut={filtro} setFiltroRut={setFiltro}
            setNewR={setNewR} routines={routines} setRoutines={setRoutines} allEx={EX}
            toast2={toast2} setAddExModal={setAddExModal} setAddExSearch={setAddExSearch} setAddExPat={setAddExPat} setAddExMuscle={setAddExMuscle} setAddExSelectedIds={setAddExSelectedIds}
            setDupDayModal={() => toast2('Duplicar día no está en esta demo')} alumnos={ALUMNOS_DEMO} sb={server.sb} setAssignRoutineId={() => {}}
            rutinasSBEntrenador={asignadas} setRutinasSBEntrenador={() => {}} rutinasSinAsignar={sinAsignar}
          />
        </div>

        <NewRoutineModal
          newR={newR} setNewR={setNewR} es={true} msg={msg} lbl={tokens.lbl} inp={tokens.inp} btn={tokens.btn}
          textMuted={colores.textMuted} bgCard={colores.bgCard} bgSub={colores.bgSub} border={colores.border}
          setRoutines={setRoutines} setAssignRoutineId={() => {}} uid={uid} toast2={toast2} allEx={EX}
        />
        <AddExerciseModal
          addExModal={addExModal} addExSearch={addExSearch} setAddExSearch={setAddExSearch} addExPat={addExPat} setAddExPat={setAddExPat}
          addExMuscle={addExMuscle} setAddExMuscle={setAddExMuscle} addExSelectedIds={addExSelectedIds} setAddExSelectedIds={setAddExSelectedIds}
          allEx={EX} coachDesktopNavHidden={true} darkMode={darkMode} es={true} lang="es" msg={msg}
          btn={tokens.btn} inp={tokens.inp} bgCard={colores.bgCard} border={colores.border} textMuted={colores.textMuted} videoOverrides={{}}
          onClose={() => { setAddExModal(null); setAddExSelectedIds([]); }}
          onConfirm={() => {
            if (!addExModal || addExSelectedIds.length === 0) return;
            const blk = addExModal.bloque || 'exercises';
            const r = routines.find((rr) => rr.id === addExModal.rId);
            const day = r && r.days ? r.days[addExModal.dIdx] : null;
            const existing = new Set((day && day[blk] ? day[blk] : []).map((e) => e.id));
            const ids = addExSelectedIds.filter((id) => !existing.has(id));
            if (ids.length === 0) { toast2('Ya están en ese bloque'); return; }
            const nuevos = ids.map((id) => { const ex = EX.find((e) => e.id === id); return ex ? { id: ex.id, name: ex.name, nameEn: ex.nameEn, sets: '3', reps: '8-10', kg: '', pause: 90, note: '', weeks: [] } : null; }).filter(Boolean);
            setRoutines((p) => p.map((rr) => (rr.id !== addExModal.rId ? rr : { ...rr, days: rr.days.map((dd, i) => (i !== addExModal.dIdx ? dd : { ...dd, [blk]: [...(dd[blk] || []), ...nuevos] })) })));
            toast2('Agregados ' + nuevos.length + ' ejercicios');
            setAddExModal(null); setAddExSelectedIds([]);
          }}
        />

        <section className="sa-card" aria-label="Servidor ficticio" id="servidor" style={{ marginTop: 16 }}>
          <h2>Servidor ficticio</h2>
          <p className="sa-muted">
            {persistente ? 'Se guarda solo en este navegador (clave ' + CLAVE_DEMO + '). Recargar no lo borra.' : 'Este navegador no permite guardar: la demo vive en memoria y recargar la reinicia.'}
            {' '}Red: {estadoAislamiento.redBloqueada ? 'bloqueada' : 'no bloqueada'}.
          </p>
          <ul className="log" aria-label="Rutinas guardadas en el servidor ficticio">
            {filas.map((f) => (
              <li key={f.id} data-qa-sa2-fila data-alumno={f.alumno_id == null ? '' : f.alumno_id}>
                <b>{f.nombre}</b> · alumno: {nombreAlumno(f.alumno_id)} · semana {f.datos && f.datos.semana_activa != null ? f.datos.semana_activa : '—'} ·{' '}
                dueño: <span data-qa-sa2-dueno={f.entrenador_id}>{f.entrenador_id === UID_COACH_DEMO ? 'tu cuenta' : f.entrenador_id === ENTRENADOR_DEMO ? 'compartido (legado)' : 'otro'}</span> ·{' '}
                <span data-qa-sa2-resumen>{(f.datos.days || []).map((d) => (d.exercises || []).map((e) => e.id + ' ' + e.sets + 'x' + e.reps + '@' + (e.kg || '-')).join(', ')).join(' | ')}</span>
              </li>
            ))}
          </ul>
          <div className="sa-grid" style={{ marginTop: 10 }}>
            <button type="button" className="sa-btn" aria-pressed={darkMode} onClick={() => setDarkMode((d) => !d)}>{darkMode ? 'Tema claro' : 'Tema oscuro'}</button>
            <button type="button" className="sa-btn" data-qa-sa2-reiniciar onClick={reiniciar}>Reiniciar demo</button>
          </div>
        </section>
      </main>
      <ToastBanner toast={toast} darkMode={darkMode} border={colores.border} textMain={colores.textMain} />
    </div>
  );
}
