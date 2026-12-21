import React, { useState, useRef, useLayoutEffect, useEffect, useMemo, useCallback } from 'react';
import { EditExerciseModal } from './EditExerciseModal.jsx';
import { emptyDays } from '../lib/routineTemplates.js';
import { rutinaGuardada } from '../lib/routineStore.js';
import { esErrorSinSesion } from '../lib/rutinaSinAsignar.js';
import { sanitizeExerciseSnapshotForWrite, sanitizeRoutineDaysForWrite } from '../lib/exerciseResolve.js';
import { coachType as T, coachSpace as S } from './coachUiScale.js';
import { irontrackMsg as M } from '../lib/irontrackMsg.js';
import { filterRoutinesByChip } from './routines/RoutineFilters.jsx';
import { RoutineSkeleton } from './routines/RoutineSkeleton.jsx';
import { UnsavedChangesBar } from './routines/UnsavedChangesBar.jsx';
import { RoutineCard } from './routines/RoutineCard.jsx';
import { RoutinesTopSection } from './routines/RoutinesTopSection.jsx';
import ArmarRutinaModal from './routines/ArmarRutinaModal.jsx';
import { DeleteConfirmModal } from './DeleteConfirmModal.jsx';
import './routines/routines-ui.css';

// ── SVG: Icono mancuerna para estado vacío ──────────────────────────
function DumbbellIcon({ color }) {
  return (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 4v16M18 4v16M3 8h3M18 8h3M3 16h3M18 16h3M6 8h12M6 16h12"/>
    </svg>
  );
}

// ── Componente principal ─────────────────────────────────────────────
export function RutinaView(props) {
  const {
    setTab, border, textMuted, bgCard, textMain, darkMode, bgSub, es,
    lang: langProp,
    filtroRut = 'todas',
    setFiltroRut,
    card, setNewR, routines, setRoutines, allEx,
    toast2, setAddExModal, setAddExSearch, setAddExPat, setAddExMuscle,
    setAddExSelectedIds,     setDupDayModal, alumnos, sb, setAssignRoutineId,
    desktopCoachStableLayout = false,
    routinesLoading = false,
    rutinasSBEntrenador = [],
    setRutinasSBEntrenador,
    onRestartRoutine,
    rutinasSinAsignar = [],
  } = props;

  const lang = langProp || (es ? 'es' : 'en');

  const [routineSearchQuery, setRoutineSearchQuery] = useState('');
  const [routineSort, setRoutineSort] = useState('recientes');
  const [hasUnsaved, setHasUnsaved] = useState(false);
  const [discardModalOpen, setDiscardModalOpen] = useState(false);
  const [editingExercise, setEditingExercise] = useState(null);
  const [armarOpen, setArmarOpen] = useState(false);
  const contentRef = useRef(null);
  const baselineRef = useRef(null);
  const savingRef = useRef(false);
  const [saving, setSaving] = useState(false);
  // Sube cada vez que «Guardar cambios» guarda TODAS las rutinas: las tarjetas dejan de mostrarse con cambios pendientes.
  const [guardadoGlobal, setGuardadoGlobal] = useState(0);
  /** Alinea la barra fija al ancho real de la columna (shell coach desktop). */
  const [saveBarBox, setSaveBarBox] = useState({ left: 0, width: null });

  useEffect(
    function () {
      try {
        if (!hasUnsaved) {
          baselineRef.current = JSON.parse(JSON.stringify(routines));
        }
      } catch (e) {
        baselineRef.current = routines;
      }
    },
    [hasUnsaved, routines]
  );

  useLayoutEffect(
    function () {
      var el = contentRef.current;
      if (!el) return undefined;
      function update() {
        var r = el.getBoundingClientRect();
        setSaveBarBox({ left: r.left, width: r.width });
      }
      update();
      var ro = new ResizeObserver(update);
      ro.observe(el);
      window.addEventListener('resize', update);
      document.addEventListener('scroll', update, true);
      return function () {
        ro.disconnect();
        window.removeEventListener('resize', update);
        document.removeEventListener('scroll', update, true);
      };
    },
    []
  );

  useEffect(
    function () {
      if (setFiltroRut && filtroRut === 'recientes') {
        setFiltroRut('todas');
        setRoutineSort('recientes');
      }
    },
    [filtroRut, setFiltroRut]
  );

  /**
   * Rutinas guardadas en Supabase con alumno (p. ej. asignadas desde Alumnos)
   * no estaban en `routines` (localStorage). Las fusionamos por id para que
   * filtros como «Asignadas» y la lista muestren el mismo dato que el servidor.
   */
  // También las rutinas SIN ASIGNAR guardadas en el servidor (vuelven tras recargar o iniciar sesión en otro dispositivo).
  useEffect(
    function () {
      var filasServidor = [].concat(
        Array.isArray(rutinasSBEntrenador) ? rutinasSBEntrenador : [],
        Array.isArray(rutinasSinAsignar) ? rutinasSinAsignar : []
      );
      if (filasServidor.length === 0) {
        return undefined;
      }
      setRoutines(function (prev) {
        var prevList = Array.isArray(prev) ? prev : [];
        var indexById = new Map();
        for (var i = 0; i < prevList.length; i++) {
          if (prevList[i] && prevList[i].id != null) {
            indexById.set(String(prevList[i].id), i);
          }
        }
        var next = prevList.slice();
        var changed = false;
        filasServidor.forEach(function (rSB) {
          if (!rSB || rSB.id == null) return;
          var idKey = String(rSB.id);
          var idx = indexById.get(idKey);
          var al = (alumnos || []).find(function (a) {
            return String(a.id) === String(rSB.alumno_id);
          });
          var alumId = rSB.alumno_id != null ? rSB.alumno_id : null;
          var alumNombreDatos = rSB.datos && typeof rSB.datos.alumno === 'string' ? rSB.datos.alumno : '';
          var alumNombre = alumId != null ? alumNombreDatos || (al && (al.nombre || al.email)) || '' : '';

          if (idx !== undefined) {
            var cur = next[idx];
            if (alumId != null && String(cur.alumno_id || '') !== String(alumId)) {
              next[idx] = Object.assign({}, cur, {
                alumno_id: alumId,
                alumno: cur.alumno || alumNombre,
                saved: cur.saved !== false,
              });
              changed = true;
            }
            return;
          }
          next.push({
            id: rSB.id,
            name: rSB.nombre || 'Rutina',
            days: Array.isArray(rSB.datos && rSB.datos.days) ? rSB.datos.days : [],
            alumno_id: alumId,
            alumno: alumNombre,
            note: (rSB.datos && rSB.datos.note) || '',
            es_plantilla: rSB.es_plantilla === true,
            saved: true,
            collapsed: true,
          });
          indexById.set(idKey, next.length - 1);
          changed = true;
        });
        return changed ? next : prev;
      });
    },
    [rutinasSBEntrenador, rutinasSinAsignar, alumnos, setRoutines]
  );

  const surfaceInput = darkMode ? '#151921' : '#f1f5f9';

  const openLibrary = (routineId, dayIdx, bloque) => {
    setAddExModal({ rId: routineId, dIdx: dayIdx, bloque });
    setAddExSearch('');
    setAddExPat(null);
    setAddExMuscle(null);
    setAddExSelectedIds([]);
  };

  // Candado síncrono: un segundo toque durante el guardado no debe repetir createRutina (duplicaba rutinas).
  const handleSaveAll = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      await handleSaveAllInner();
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const handleSaveAllInner = async () => {
    if (!hasUnsaved) return;
    if (!sb) {
      toast2(M(lang, 'Error al guardar', 'Could not save', 'Erro ao salvar'));
      return;
    }
    const fechaInicio = new Date().toLocaleDateString('es-AR');
    const results = [];
    for (const r of routines) {
      try {
        const days = sanitizeRoutineDaysForWrite(r.days);
        const payload = {
          nombre: r.name,
          alumno_id: r.alumno_id || null,
          datos: { days, alumno: r.alumno || '', note: r.note || '' },
          entrenador_id: 'entrenador_principal',
          es_plantilla: !!r.es_plantilla,
          // Sin alumno: se guarda como rutina sin asignar a ningún alumno (la app del alumno solo pide las suyas por alumno_id).
          sin_asignar: !r.alumno_id && !r.es_plantilla,
        };
        if (r.saved) {
          const upd = await sb.updateRutina(r.id, payload);
          if (!rutinaGuardada(upd)) throw new Error('updateRutina sin confirmar');
        } else {
          const res = await sb.createRutina(
            Object.assign({}, payload, { fecha_inicio: fechaInicio })
          );
          if (res && res[0]) {
            setRoutines((p) =>
              p.map((rr) => (rr.id === r.id ? { ...rr, id: res[0].id, saved: true } : rr))
            );
          } else {
            throw new Error('createRutina failed');
          }
        }
        results.push({ id: r.id, name: r.name, ok: true });
      } catch (e) {
        console.error('[RutinaView] handleSaveAll', r.id, r.name, e);
        results.push({ id: r.id, name: r.name, ok: false, sinSesion: esErrorSinSesion(e), reason: (e && e.message) || String(e) });
      }
    }

    const failed = results.filter((x) => !x.ok);
    if (failed.length === 0) {
      setHasUnsaved(false);
      setGuardadoGlobal((n) => n + 1);
      toast2(M(lang, 'Cambios guardados ✓', 'Changes saved ✓', 'Alterações salvas ✓'));
      return;
    }
    // Sin sesión válida no se guardó ningún borrador nuevo: aviso claro (lo demás que se haya guardado queda guardado).
    if (failed.some((f) => f.sinSesion)) {
      toast2(
        M(
          lang,
          'Tu sesión no es válida. Volvé a iniciar sesión para guardar la rutina.',
          'Your session is not valid. Sign in again to save the routine.',
          'Sua sessão não é válida. Entre novamente para salvar a rotina.'
        )
      );
      return;
    }
    if (failed.length === results.length) {
      toast2(
        M(
          lang,
          'No se pudo guardar ningún cambio',
          'Could not save any changes',
          'Não foi possível salvar nenhuma alteração'
        )
      );
      return;
    }
    const okCount = results.length - failed.length;
    const failedDetail = failed.map((f) => `"${f.name}": ${f.reason}`).join(' · ');
    toast2(
      M(
        lang,
        `${okCount} de ${results.length} guardadas — ${failedDetail}`,
        `${okCount} of ${results.length} saved — ${failedDetail}`,
        `${okCount} de ${results.length} salvas — ${failedDetail}`
      )
    );
  };

  const requestDiscardUnsaved = useCallback(
    function () {
      if (!hasUnsaved) return;
      setDiscardModalOpen(true);
    },
    [hasUnsaved]
  );

  const runDiscardUnsaved = useCallback(
    function () {
      if (!hasUnsaved) {
        setDiscardModalOpen(false);
        return;
      }
      try {
        const b = baselineRef.current;
        if (b) {
          setRoutines(JSON.parse(JSON.stringify(b)));
        }
      } catch (_e) {}
      setHasUnsaved(false);
      setDiscardModalOpen(false);
    },
    [hasUnsaved, setRoutines]
  );

  const closeEditModal = () => setEditingExercise(null);

  const handleModalSave = (formData) => {
    if (!editingExercise) return;
    const { routineId, dayIdx, exercise, bloque } = editingExercise;
    const updatedEx = sanitizeExerciseSnapshotForWrite({ ...exercise, ...formData });

    setRoutines((p) =>
      p.map((rr) =>
        rr.id !== routineId
          ? rr
          : {
              ...rr,
              days: rr.days.map((dd, di) =>
                di !== dayIdx
                  ? dd
                  : {
                      ...dd,
                      [bloque]: (dd[bloque] || []).map((ex) =>
                        ex.id === exercise.id ? updatedEx : ex
                      ),
                    }
              ),
            }
      )
    );

    setHasUnsaved(true);
    closeEditModal();
  };

  // Rutina armada: entra como borrador «sin guardar» (la barra permite guardar o descartar), igual que cualquier edicion.
  const crearRutinaArmada = ({ name, days }) => {
    const id = 'armada-' + Date.now().toString(36);
    const clean = sanitizeRoutineDaysForWrite(days);
    setRoutines((p) => p.concat({ id, name, days: clean, note: '', alumno: '', es_plantilla: false, collapsed: false, created: new Date().toLocaleDateString('es-AR') }));
    setHasUnsaved(true);
    setArmarOpen(false);
    setRoutineSearchQuery('');
    setRoutineSort('recientes');
    if (setFiltroRut) setFiltroRut('todas');
    toast2(M(lang, 'Rutina armada: revisala y guardá', 'Routine built: review it and save', 'Rotina montada: revise e salve'));
  };

  const displayRoutines = useMemo(
    function () {
      var filtered = filterRoutinesByChip(routines, filtroRut || 'todas');
      var q = routineSearchQuery.trim().toLowerCase();
      var searched = q
        ? filtered.filter(function (r) {
            return String(r.name || '')
              .toLowerCase()
              .includes(q);
          })
        : filtered;
      return routineSort === 'recientes' ? searched.slice().reverse() : searched;
    },
    [routines, filtroRut, routineSearchQuery, routineSort]
  );

  var scrollPadBottom = desktopCoachStableLayout
    ? hasUnsaved
      ? 'calc(96px + env(safe-area-inset-bottom, 0px))'
      : 'calc(20px + env(safe-area-inset-bottom, 0px))'
    : hasUnsaved
      ? 'calc(140px + env(safe-area-inset-bottom, 0px))'
      : 'calc(5.5rem + env(safe-area-inset-bottom, 0px))';

  return (
    <div
      className={'it-routines-root ' + (darkMode ? 'it-routines-root--dark' : '')}
      style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, minWidth: 0, maxWidth: '100%' }}
    >
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>

      <div
        ref={contentRef}
        className="it-routines-scroll-inner min-h-0 min-w-0 max-w-full flex-1 overflow-y-auto overflow-x-hidden"
        style={{
          paddingBottom: scrollPadBottom,
          paddingLeft: 16,
          paddingRight: 16,
          paddingTop: 8,
          WebkitOverflowScrolling: 'touch',
        }}
      >
        {setFiltroRut ? (
          <RoutinesTopSection
            lang={lang}
            darkMode={darkMode}
            border={border}
            textMain={textMain}
            textMuted={textMuted}
            surfaceInput={surfaceInput}
            filtroRut={filtroRut}
            setFiltroRut={setFiltroRut}
            searchQuery={routineSearchQuery}
            setSearchQuery={setRoutineSearchQuery}
            sortOrder={routineSort}
            setSortOrder={setRoutineSort}
            onScan={() => setTab('scanner')}
            onArmarRutina={() => setArmarOpen(true)}
            onNewRoutine={() =>
              setNewR({
                templateId: 'blank',
                name: '',
                numDays: 3,
                days: emptyDays(3, es),
                note: '',
                alumno: '',
                showAdvanced: false,
              })
            }
          />
        ) : null}

        {/* ── Lista de rutinas ── */}
        {routinesLoading ? (
          <RoutineSkeleton darkMode={darkMode} border={border} count={3} />
        ) : routines.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: `${S.pageGap * 2}px ${S.pagePadding}px`,
              color: textMuted,
              ...T.body,
              lineHeight: 1.6,
            }}
          >
            <DumbbellIcon color={textMuted} />
            <div style={{ marginTop: S.blockGap, ...T.cardTitle, color: textMuted }}>
              {M(lang, 'Sin rutinas todavía', 'No routines yet', 'Ainda sem rotinas')}
            </div>
            <div style={{ marginTop: 4, ...T.subtitle, color: textMuted }}>
              {M(
                lang,
                'Creá tu primera rutina con el botón de arriba.',
                'Create your first routine with the button above.',
                'Crie sua primeira rotina com o botão acima.'
              )}
            </div>
          </div>
        ) : displayRoutines.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: `${S.pageGap}px ${S.pagePadding}px`,
              color: textMuted,
              ...T.body,
            }}
          >
            {M(
              lang,
              'No hay rutinas con este filtro o búsqueda.',
              'No routines match this filter or search.',
              'Nenhuma rotina com este filtro ou busca.'
            )}
          </div>
        ) : (
          displayRoutines.map((r, idx) => (
            <RoutineCard
              key={r.id}
              r={r}
              es={es}
              lang={lang}
              darkMode={darkMode}
              border={border}
              textMain={textMain}
              textMuted={textMuted}
              bgCard={bgCard}
              bgSub={bgSub}
              allEx={allEx}
              setRoutines={setRoutines}
              setDupDayModal={setDupDayModal}
              alumnos={alumnos}
              sb={sb}
              setAssignRoutineId={setAssignRoutineId}
              toast2={toast2}
              card={card}
              routines={routines}
              setHasUnsaved={setHasUnsaved}
              setEditingExercise={setEditingExercise}
              onOpenLibrary={openLibrary}
              cardIndex={idx}
              setRutinasSBEntrenador={setRutinasSBEntrenador}
              rutinasSBEntrenador={rutinasSBEntrenador}
              onRestartRoutine={onRestartRoutine}
              guardadoGlobal={guardadoGlobal}
            />
          ))
        )}
      </div>

      {/* ── EditExerciseModal (solo para lápiz / editar) ── */}
      {editingExercise && (
        <EditExerciseModal
          exercise={editingExercise.exercise}
          onClose={closeEditModal}
          onSave={handleModalSave}
          darkMode={darkMode}
        />
      )}

      {armarOpen && (
        <ArmarRutinaModal
          lang={lang}
          darkMode={darkMode}
          border={border}
          textMain={textMain}
          textMuted={textMuted}
          bgCard={bgCard}
          onClose={() => setArmarOpen(false)}
          onCrear={crearRutinaArmada}
        />
      )}

      <UnsavedChangesBar
        visible={hasUnsaved}
        lang={lang}
        border={border}
        onSave={handleSaveAll}
        onDiscard={requestDiscardUnsaved}
        saveBarBox={saveBarBox}
        desktopCoachStableLayout={desktopCoachStableLayout}
        saving={saving}
      />

      <DeleteConfirmModal
        open={discardModalOpen}
        zIndex={10000}
        tone="caution"
        onCancel={function () {
          setDiscardModalOpen(false);
        }}
        onConfirm={runDiscardUnsaved}
        title={M(lang, 'Descartar cambios', 'Discard changes', 'Descartar alterações')}
        message={M(
          lang,
          'Vas a perder las ediciones y asignaciones no guardadas en las rutinas.',
          'You will lose unsaved edits and assignments in your routines.',
          'Você perderá edições e atribuições não salvas nas rotinas.'
        )}
        confirmLabel={M(lang, 'Descartar', 'Discard', 'Descartar')}
        cancelLabel={M(lang, 'Cancelar', 'Cancel', 'Cancelar')}
      />
    </div>
  );
}
