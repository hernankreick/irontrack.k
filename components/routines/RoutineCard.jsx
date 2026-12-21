import React, { useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Pencil, MoreVertical, ChevronDown, ClipboardList, Check, User } from 'lucide-react';
import { Ic } from '../Ic.jsx';
import { DaySection } from '../DaySection.jsx';
import { resolveExerciseTitle, pickVideoUrl, sanitizeRoutineDaysForWrite } from '../../lib/exerciseResolve.js';
import { coachType, coachSpace, coachTypeMobile, coachSpaceMobile } from '../coachUiScale.js';
import { irontrackMsg as M } from '../../lib/irontrackMsg.js';
import { rutinaGuardada } from '../../lib/routineStore.js';
import { esErrorSinSesion } from '../../lib/rutinaSinAsignar.js';
import { toTitleCase, initialsOf } from '../../lib/textFormat.js';
import RoutineCardActionMenu from './RoutineCardActionMenu.jsx';
import RoutineDeleteConfirmModals from './RoutineDeleteConfirmModals.jsx';
import RoutineCardTitleMeta from './RoutineCardTitleMeta.jsx';
import RoutineRestartModal from './RoutineRestartModal.jsx';
import PropuestaPanel from './autorutina/PropuestaPanel.jsx';
import { textoErrorReinicio } from '../../lib/reinicioMensajes.js';
import './routines-ui.css';

function useIsUnder768() {
  const [v, setV] = React.useState(typeof window !== 'undefined' && window.innerWidth < 768);
  React.useEffect(function () {
    var mq = window.matchMedia('(max-width: 767px)');
    function onChange() { setV(mq.matches); }
    mq.addEventListener('change', onChange);
    return function () { mq.removeEventListener('change', onChange); };
  }, []);
  return v;
}

const uid = () => Math.random().toString(36).slice(2, 9);

const dayUid = () => {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch (e) {}
  return 'day_' + uid();
};

function routineDayDisplayName(d, di, lang) {
  var raw = d.label != null ? String(d.label).trim() : '';
  if (!raw) return M(lang, 'Día', 'Day', 'Dia') + ' ' + (di + 1);
  var mm = raw.match(/^(Día|Day|Dia)\s+(\d+)$/i);
  if (mm) return M(lang, 'Día', 'Day', 'Dia') + ' ' + mm[2];
  return raw;
}

export function RoutineCard({
  r,
  es,
  lang,
  darkMode,
  border,
  textMain,
  textMuted,
  bgCard,
  bgSub,
  allEx,
  setRoutines,
  toast2,
  card,
  routines,
  setDupDayModal,
  alumnos,
  sb,
  setAssignRoutineId,
  setHasUnsaved,
  setEditingExercise,
  onOpenLibrary,
  cardIndex = 0,
  setRutinasSBEntrenador,
  rutinasSBEntrenador = [],
  onRestartRoutine,
  guardadoGlobal = 0,
}) {
  const isUnder768 = useIsUnder768();
  const T = isUnder768 ? coachTypeMobile : coachType;
  const S = isUnder768 ? coachSpaceMobile : coachSpace;
  const [collapsed, setCollapsed] = useState(!!r.collapsed);
  const [saving, setSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState(null);
  const [editandoNombre, setEditandoNombre] = useState(false);
  const [nombreLocal, setNombreLocal] = useState(r.name);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const menuDropdownRef = useRef(null);
  const cardRootRef = useRef(null);
  const [menuPopCoords, setMenuPopCoords] = useState(null);
  const [deleteRoutineTarget, setDeleteRoutineTarget] = useState(null);
  const [deleteRoutineSubmitting, setDeleteRoutineSubmitting] = useState(false);
  const [pendingDeleteDay, setPendingDeleteDay] = useState(null);
  const [restartOpen, setRestartOpen] = useState(false);
  const [restartSubmitting, setRestartSubmitting] = useState(false);
  const [restartError, setRestartError] = useState('');
  const [assignOpen, setAssignOpen] = useState(false);
  const assignTriggerRef = useRef(null);
  const assignPopoverRef = useRef(null);
  const saveBtnRef = useRef(null);
  const [assignPopCoords, setAssignPopCoords] = useState(null);
  const [selectedAlumnoIds, setSelectedAlumnoIds] = useState(function () {
    return r.alumno_id != null && r.alumno_id !== '' ? [String(r.alumno_id)] : [];
  });
  // Último alumno guardado (para el estado "dirty" del botón Guardar).
  const [savedAlumnoIds, setSavedAlumnoIds] = useState(function () {
    return r.alumno_id != null && r.alumno_id !== '' ? [String(r.alumno_id)] : [];
  });
  const [saveError, setSaveError] = useState('');
  // Firma del contenido (nombre/días/nota) en el último guardado, para no perder
  // la posibilidad de guardar ediciones de días aunque el alumno no cambie.
  const contentSig = JSON.stringify([r.name, r.days, r.note || '']);
  const savedContentSigRef = useRef(contentSig);

  useEffect(
    function () {
      var ids = r.alumno_id != null && r.alumno_id !== '' ? [String(r.alumno_id)] : [];
      setSelectedAlumnoIds(ids);
      setSavedAlumnoIds(ids);
      savedContentSigRef.current = JSON.stringify([r.name, r.days, r.note || '']);
    },
    [r.id]
  );

  // «Guardar cambios» (barra) guardó el contenido de todas las rutinas: esta tarjeta ya no tiene contenido pendiente.
  // (La barra no asigna: la selección de alumnos pendiente se conserva.)
  const [, setSigTick] = useState(0);
  useEffect(
    function () {
      if (!guardadoGlobal) return;
      savedContentSigRef.current = JSON.stringify([r.name, r.days, r.note || '']);
      setSigTick(function (n) { return n + 1; });
    },
    [guardadoGlobal]
  );

  var alumnoDirty =
    selectedAlumnoIds.length !== savedAlumnoIds.length ||
    selectedAlumnoIds.some(function (id) {
      return savedAlumnoIds.indexOf(String(id)) === -1;
    });
  var contentDirty = !r.saved || contentSig !== savedContentSigRef.current;
  var isDirty = alumnoDirty || contentDirty;
  var hasAlumno = selectedAlumnoIds.length > 0;
  var headerStatus = alumnoDirty ? 'dirty' : savedAlumnoIds.length > 0 ? 'assigned' : 'none';

  var updateMenuPopCoords = useCallback(function () {
    var el = menuRef.current;
    if (!el) return;
    var rect = el.getBoundingClientRect();
    var menuW = 200;
    var approxH = 200;
    var gap = 6;
    var pad = 8;
    var vh = window.innerHeight;
    var vw = window.innerWidth;
    var left = rect.right - menuW;
    if (left < pad) left = pad;
    if (left + menuW > vw - pad) left = Math.max(pad, vw - pad - menuW);
    var top = rect.bottom + gap;
    if (top + approxH > vh - pad && rect.top - gap - approxH >= pad) {
      top = rect.top - approxH - gap;
    } else if (top + approxH > vh - pad) {
      top = Math.max(pad, vh - pad - approxH);
    }
    setMenuPopCoords({ top: top, left: left, width: menuW });
  }, []);

  useLayoutEffect(
    function () {
      if (!menuOpen) {
        setMenuPopCoords(null);
        return undefined;
      }
      updateMenuPopCoords();
      var raf = requestAnimationFrame(updateMenuPopCoords);
      function onWin() {
        updateMenuPopCoords();
      }
      window.addEventListener('resize', onWin);
      window.addEventListener('scroll', onWin, true);
      return function () {
        cancelAnimationFrame(raf);
        window.removeEventListener('resize', onWin);
        window.removeEventListener('scroll', onWin, true);
      };
    },
    [menuOpen, updateMenuPopCoords]
  );

  useEffect(() => {
    if (!menuOpen) return undefined;
    function onDoc(e) {
      if (menuRef.current && menuRef.current.contains(e.target)) return;
      if (menuDropdownRef.current && menuDropdownRef.current.contains(e.target)) return;
      setMenuOpen(false);
    }
    document.addEventListener('mousedown', onDoc);
    return function () {
      document.removeEventListener('mousedown', onDoc);
    };
  }, [menuOpen]);

  var updateAssignPopCoords = useCallback(function () {
    var el = assignTriggerRef.current;
    if (!el) return;
    var rect = el.getBoundingClientRect();
    var gap = 8;
    var pad = 10;
    var vh = window.innerHeight;
    var vw = window.innerWidth;
    var belowSpace = vh - rect.bottom - gap - pad;
    var aboveSpace = rect.top - gap - pad;
    // Alto pensado para encabezado + lista + botón «Listo» (44 px): por debajo de ~180 px se abre hacia arriba si hay más lugar.
    var want = 340;
    var maxH = Math.min(want, belowSpace);
    var top = rect.bottom + gap;
    if (maxH < 180 && aboveSpace > belowSpace) {
      maxH = Math.min(want, aboveSpace);
      top = rect.top - gap - maxH;
      if (top < pad) top = pad;
    }
    maxH = Math.max(180, maxH);
    var padRow = 28;
    var cb = 26;
    var charPx = 7.1;
    var measureRow = function (s) {
      return Math.ceil(String(s || '').length * charPx) + cb + padRow;
    };
    var hdr = M(lang, 'Asignar a', 'Assign to', 'Atribuir a');
    var wPop = Math.ceil(hdr.length * 6) + padRow;
    if (!alumnos.length) {
      wPop = Math.max(
        wPop,
        measureRow(M(lang, 'No hay alumnos cargados', 'No athletes yet', 'Ainda sem alunos'))
      );
    } else {
      for (var i = 0; i < alumnos.length; i++) {
        var ax = alumnos[i];
        var nm = (ax && (ax.nombre || ax.email)) || '';
        wPop = Math.max(wPop, measureRow(nm));
      }
    }
    var btnLabel = '';
    if (selectedAlumnoIds.length === 0) {
      btnLabel = M(lang, 'Elegir alumnos…', 'Choose athletes…', 'Escolher alunos…');
    } else if (selectedAlumnoIds.length === 1) {
      var aid0 = selectedAlumnoIds[0];
      var a0 = alumnos.find(function (x) {
        return String(x.id) === String(aid0);
      });
      btnLabel = (a0 && (a0.nombre || a0.email)) || String(aid0);
    } else {
      btnLabel =
        String(selectedAlumnoIds.length) + ' ' + M(lang, 'alumnos', 'athletes', 'alunos');
    }
    wPop = Math.max(wPop, measureRow(btnLabel) + 28, 168);
    var maxCap = Math.min(420, vw - pad * 2);
    var width = Math.min(wPop + 10, maxCap);
    var left = rect.left;
    if (left + width > vw - pad) left = Math.max(pad, vw - pad - width);
    if (left < pad) left = pad;
    setAssignPopCoords({ top: top, left: left, width: width, maxHeight: maxH });
  }, [alumnos, lang, selectedAlumnoIds]);

  useLayoutEffect(
    function () {
      if (!assignOpen) {
        setAssignPopCoords(null);
        return undefined;
      }
      updateAssignPopCoords();
      var raf = requestAnimationFrame(updateAssignPopCoords);
      function onWin() {
        updateAssignPopCoords();
      }
      window.addEventListener('resize', onWin);
      window.addEventListener('scroll', onWin, true);
      return function () {
        cancelAnimationFrame(raf);
        window.removeEventListener('resize', onWin);
        window.removeEventListener('scroll', onWin, true);
      };
    },
    [assignOpen, updateAssignPopCoords, selectedAlumnoIds]
  );

  useEffect(() => {
    if (!assignOpen) return undefined;
    function onDoc(e) {
      var t = assignTriggerRef.current;
      var p = assignPopoverRef.current;
      if (t && t.contains(e.target)) return;
      if (p && p.contains(e.target)) return;
      setAssignOpen(false);
    }
    document.addEventListener('mousedown', onDoc);
    return function () {
      document.removeEventListener('mousedown', onDoc);
    };
  }, [assignOpen]);

  const guardarNombreRutina = () => {
    setEditandoNombre(false);
    setRoutines((p) => p.map((rr) => (rr.id === r.id ? { ...rr, name: nombreLocal } : rr)));
    setHasUnsaved(true);
  };

  const totalEx = r.days.reduce(
    (a, d) => a + (d.exercises || []).length + (d.warmup || []).length,
    0
  );

  function alumnoNombreById(aid) {
    if (aid == null || aid === '') return '';
    var a = alumnos.find(function (x) {
      return String(x.id) === String(aid);
    });
    return (a && (a.nombre || a.email)) || '';
  }

  function assigneeButtonLabel() {
    if (selectedAlumnoIds.length === 0) {
      return M(lang, 'Elegir alumnos…', 'Choose athletes…', 'Escolher alunos…');
    }
    if (selectedAlumnoIds.length === 1) {
      return toTitleCase(alumnoNombreById(selectedAlumnoIds[0]) || r.alumno || selectedAlumnoIds[0]);
    }
    return (
      String(selectedAlumnoIds.length) +
      ' ' +
      M(lang, 'alumnos', 'athletes', 'alunos')
    );
  }

  // «Listo» del selector: lo cierra y deja a la vista el botón de la tarjeta (Asignar / Guardar), que el selector tapaba en móvil.
  function terminarSeleccionAlumnos() {
    setAssignOpen(false);
    requestAnimationFrame(function () {
      var b = saveBtnRef.current;
      if (!b) return;
      if (typeof b.scrollIntoView === 'function') b.scrollIntoView({ block: 'center', behavior: 'smooth' });
      try { b.focus({ preventScroll: true }); } catch (e) { /* foco opcional */ }
    });
  }

  function toggleAlumnoSelection(aid) {
    var key = String(aid);
    setSelectedAlumnoIds(function (prev) {
      var have = prev.some(function (x) {
        return String(x) === key;
      });
      var next = have
        ? prev.filter(function (x) {
            return String(x) !== key;
          })
        : prev.concat([key]);
      // Elegir alumno NO enciende la barra global «Guardar cambios»: esa barra no asigna. La asignación la hace el botón de la tarjeta.
      return next;
    });
  }

  // Guardar: sin alumno => rutina SIN ASIGNAR a ningún alumno (persistida). Con alumno y rutina nueva => crear y asignar (como siempre).
  // Rutina sin asignar YA guardada + alumno elegido => «Asignar»: se crea la rutina del alumno (fila nueva, igual que asignar en el momento)
  // y la sin asignar queda como estaba. La rutina actual del alumno no se toca hasta ese momento.
  const handleSave = async () => {
    setSaving(true);
    setSaveError('');
    var saveFailedMsg = M(lang, 'Error al guardar', 'Could not save', 'Erro ao salvar');
    try {
      const rActual = routines.find((x) => x.id === r.id) || r;
      var ids = selectedAlumnoIds.map(String).filter(Boolean);
      var teniaAlumno = rActual.alumno_id != null && rActual.alumno_id !== '';
      if (ids.length === 0 && teniaAlumno) {
        var msgQuitar = M(
          lang,
          'No se puede quitar el alumno de una rutina asignada. Duplicala para tener una copia sin asignar.',
          'An assigned routine cannot be unassigned. Duplicate it to get an unassigned copy.',
          'Não é possível remover o aluno de uma rotina atribuída. Duplique-a para ter uma cópia sem atribuição.'
        );
        setSaveError(msgQuitar);
        toast2(msgQuitar);
        setSaving(false);
        return;
      }
      var asignarDesdeGuardada = !!rActual.saved && !teniaAlumno && ids.length > 0;
      var primary = asignarDesdeGuardada ? null : ids.length ? ids[0] : null;
      var extraIds = asignarDesdeGuardada ? ids : ids.slice(1);
      var daysCopy = sanitizeRoutineDaysForWrite(rActual.days);
      var fechaInicio = new Date().toLocaleDateString('es-AR');
      var primaryName = alumnoNombreById(primary);
      var currentId = rActual.id;
      var isSaved = !!rActual.saved;

      var primaryPayload = {
        nombre: rActual.name,
        alumno_id: primary || null,
        datos: {
          days: daysCopy,
          alumno: primaryName,
          note: rActual.note || '',
        },
        entrenador_id: 'entrenador_principal',
        es_plantilla: !!rActual.es_plantilla,
        sin_asignar: !primary && !rActual.es_plantilla,
      };

      if (isSaved) {
        var upd = await sb.updateRutina(currentId, primaryPayload);
        if (!rutinaGuardada(upd)) throw new Error('updateRutina sin confirmar');
        setRoutines(function (p) {
          return p.map(function (rr) {
            return String(rr.id) === String(currentId)
              ? Object.assign({}, rr, { alumno_id: primary || null, alumno: primaryName })
              : rr;
          });
        });
      } else {
        var res = await sb.createRutina(Object.assign({}, primaryPayload, { fecha_inicio: fechaInicio }));
        if (res && res[0]) {
          currentId = res[0].id;
          isSaved = true;
          setRoutines(function (p) {
            return p.map(function (rr) {
              return String(rr.id) === String(rActual.id)
                ? Object.assign({}, rr, {
                    id: res[0].id,
                    alumno_id: primary || null,
                    alumno: primaryName,
                    saved: true,
                  })
                : rr;
            });
          });
        } else {
          setSaveError(saveFailedMsg);
          toast2(saveFailedMsg);
          setSaving(false);
          return;
        }
      }

      var newCards = [];
      var fallidos = [];
      if (extraIds.length > 0) {
        var extraResults = await Promise.all(
          extraIds.map(function (xid) {
            var xnm = alumnoNombreById(xid);
            return Promise.resolve()
              .then(function () {
                return sb.createRutina({
                  nombre: rActual.name,
                  alumno_id: xid,
                  datos: { days: daysCopy, alumno: xnm, note: rActual.note || '' },
                  entrenador_id: 'entrenador_principal',
                  fecha_inicio: fechaInicio,
                });
              })
              .catch(function () {
                return null;
              })
              .then(function (res2) {
                return { res2: res2, aid: xid, nm: xnm };
              });
          })
        );
        for (var xi = 0; xi < extraResults.length; xi++) {
          var xr = extraResults[xi];
          if (xr.res2 && xr.res2[0]) {
            newCards.push({
              id: xr.res2[0].id,
              name: rActual.name,
              days: rActual.days,
              alumno_id: xr.aid,
              alumno: xr.nm,
              note: rActual.note || '',
              saved: true,
              collapsed: true,
            });
          } else {
            fallidos.push(xr.nm || xr.aid);
          }
        }
      }
      if (newCards.length) {
        setRoutines(function (p) {
          return p.concat(newCards);
        });
      }

      savedContentSigRef.current = JSON.stringify([rActual.name, rActual.days, rActual.note || '']);
      setLastSaved(new Date());
      if (fallidos.length > 0) {
        // Se conserva la selección de los que fallaron para reintentar con un toque.
        var fallidosIds = extraIds.filter(function (xid) {
          return fallidos.indexOf(alumnoNombreById(xid) || xid) !== -1;
        });
        setSelectedAlumnoIds((primary ? [String(primary)] : []).concat(fallidosIds));
        setSavedAlumnoIds(primary ? [String(primary)] : []);
        var msgFallo = M(lang, 'No se pudo asignar a: ', 'Could not assign to: ', 'Não foi possível atribuir a: ') + fallidos.join(', ');
        setSaveError(msgFallo);
        toast2(msgFallo);
        setSaving(false);
        return;
      }
      setSelectedAlumnoIds(primary ? [String(primary)] : []);
      setSavedAlumnoIds(primary ? [String(primary)] : []);
      setAssignOpen(false);
      toast2(
        asignarDesdeGuardada
          ? M(
              lang,
              'Rutina asignada. La versión sin asignar se conserva.',
              'Routine assigned. The unassigned version is kept.',
              'Rotina atribuída. A versão sem atribuição é mantida.'
            )
          : ids.length > 1
            ? M(
                lang,
                'Rutina asignada a varios alumnos ✓',
                'Routine saved for multiple athletes ✓',
                'Rotina atribuída a vários alunos ✓'
              )
            : !primary && !rActual.es_plantilla
              ? M(lang, 'Guardada sin asignar', 'Saved as unassigned', 'Salva sem atribuição')
              : M(lang, 'Rutina guardada ✓', 'Routine saved ✓', 'Rotina salva ✓')
      );
    } catch (e) {
      // Sin sesión válida el borrador no se guarda (no puede quedar sin dueño): aviso claro en lugar del error genérico.
      var msgError = esErrorSinSesion(e)
        ? M(
            lang,
            'Tu sesión no es válida. Volvé a iniciar sesión para guardar la rutina.',
            'Your session is not valid. Sign in again to save the routine.',
            'Sua sessão não é válida. Entre novamente para salvar a rotina.'
          )
        : saveFailedMsg;
      setSaveError(msgError);
      toast2(msgError);
    }
    setSaving(false);
  };

  const openEditRoutine = useCallback(
    function () {
      setMenuOpen(false);
      setCollapsed(false);
      setRoutines(function (p) {
        return p.map(function (rr) {
          return String(rr.id) === String(r.id) ? Object.assign({}, rr, { collapsed: false }) : rr;
        });
      });
      requestAnimationFrame(function () {
        if (cardRootRef.current) {
          cardRootRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
      });
    },
    [r.id, setRoutines]
  );

  const duplicateRoutine = () => {
    setMenuOpen(false);
    const copia = {
      ...r,
      id: uid(),
      name: r.name + ' (copia)',
      days: r.days.map((d) => ({
        ...d,
        warmup: (d.warmup || []).map((e) => ({ ...e })),
        exercises: (d.exercises || []).map((e) => ({ ...e })),
      })),
      collapsed: false,
      saved: false,
    };
    setRoutines((p) => [...p, copia]);
    setAssignRoutineId(copia.id);
    toast2(M(lang, 'Rutina duplicada', 'Routine duplicated', 'Rotina duplicada') + ' ✓');
  };

  function requestDeleteRoutine() {
    setMenuOpen(false);
    var onServer =
      !!r.saved ||
      (Array.isArray(rutinasSBEntrenador) &&
        rutinasSBEntrenador.some(function (rs) {
          return rs && String(rs.id) === String(r.id);
        }));
    setDeleteRoutineTarget({
      id: r.id,
      name: String(nombreLocal || r.name || '').trim() || null,
      saved: onServer,
    });
  }

  // "Reiniciar rutina" solo aplica a una rutina asignada a un alumno y ya guardada en el servidor.
  var assignedAlumnoId = r.alumno_id != null && r.alumno_id !== '' ? String(r.alumno_id) : '';
  var restartAlumno = assignedAlumnoId
    ? (alumnos || []).find(function (a) {
        return String(a.id) === assignedAlumnoId;
      })
    : null;
  var restartAlumnoName = (restartAlumno && (restartAlumno.nombre || restartAlumno.email)) || r.alumno || '';
  var canRestart =
    !!assignedAlumnoId &&
    !r.es_plantilla &&
    typeof onRestartRoutine === 'function' &&
    (!!r.saved ||
      (Array.isArray(rutinasSBEntrenador) &&
        rutinasSBEntrenador.some(function (rs) {
          return rs && String(rs.id) === String(r.id);
        })));

  function requestRestartRoutine() {
    setMenuOpen(false);
    setRestartError('');
    setRestartOpen(true);
  }

  function restartErrorText(res) {
    return textoErrorReinicio(res, M, lang);
  }

  const confirmRestartRoutine = async function (cargas) {
    if (restartSubmitting || !canRestart) return;
    setRestartSubmitting(true);
    setRestartError('');
    try {
      var res = await onRestartRoutine(r.id, cargas);
      if (res && res.ok) {
        setRestartOpen(false);
        toast2(M(lang, 'Rutina reiniciada ✓ Semana 1, Día 1. El historial se conserva.', 'Routine restarted ✓ Week 1, Day 1. History is kept.', 'Rotina reiniciada ✓ Semana 1, Dia 1. O histórico é mantido.'));
      } else {
        var text = restartErrorText(res);
        setRestartError(text);
        toast2(text);
      }
    } catch (e) {
      console.error('[restart routine]', e);
      var text2 = restartErrorText(null);
      setRestartError(text2);
      toast2(text2);
    } finally {
      setRestartSubmitting(false);
    }
  };

  function runDeleteDay() {
    if (!pendingDeleteDay) return;
    var di = pendingDeleteDay.di;
    setPendingDeleteDay(null);
    setRoutines(function (p) {
      return p.map(function (rr) {
        if (rr.id !== r.id) return rr;
        return Object.assign({}, rr, {
          days: rr.days.filter(function (_, i) {
            return i !== di;
          }),
        });
      });
    });
    setHasUnsaved(true);
  }

  function addEmptyDay() {
    setRoutines(function (prev) {
      return prev.map(function (rr) {
        if (rr.id !== r.id) return rr;
        var currentDays = Array.isArray(rr.days) ? rr.days : [];
        var nextNum = currentDays.length + 1;
        var dayName = M(lang, 'Día', 'Day', 'Dia') + ' ' + nextNum;
        return Object.assign({}, rr, {
          days: currentDays.concat([
            {
              id: dayUid(),
              label: dayName,
              name: dayName,
              title: dayName,
              warmup: [],
              exercises: [],
              notes: '',
              config: {},
            },
          ]),
        });
      });
    });
    setHasUnsaved(true);
    toast2(M(lang, 'Día agregado', 'Day added', 'Dia adicionado'));
  }

  const confirmDeleteRoutine = async function () {
    if (!deleteRoutineTarget || deleteRoutineSubmitting) return;
    var id = deleteRoutineTarget.id;
    var wasSaved = !!deleteRoutineTarget.saved;
    setDeleteRoutineSubmitting(true);
    try {
      if (wasSaved && sb && typeof sb.deleteRutina === 'function') {
        await sb.deleteRutina(id);
        if (typeof setRutinasSBEntrenador === 'function') {
          try {
            var fresh = await sb.getRutinasByEntrenador();
            if (Array.isArray(fresh)) {
              setRutinasSBEntrenador(fresh);
            } else {
              setRutinasSBEntrenador(function (prev) {
                return (prev || []).filter(function (x) {
                  return String(x.id) !== String(id);
                });
              });
            }
          } catch (_syncErr) {
            setRutinasSBEntrenador(function (prev) {
              return (prev || []).filter(function (x) {
                return String(x.id) !== String(id);
              });
            });
          }
        }
      }
      setRoutines(function (p) {
        return p.filter(function (x) {
          return String(x.id) !== String(id);
        });
      });
      toast2(M(lang, 'Rutina eliminada', 'Routine deleted', 'Rotina excluída') + ' ✓');
      setDeleteRoutineTarget(null);
    } catch (e) {
      toast2(
        M(
          lang,
          'No se pudo eliminar la rutina. Probá de nuevo.',
          'Could not delete the routine. Please try again.',
          'Não foi possível excluir a rotina. Tente novamente.'
        )
      );
    } finally {
      setDeleteRoutineSubmitting(false);
    }
  };

  const staggerMs = Math.min(cardIndex * 40, 80);

  // Rutina ya guardada sin alumno (sin asignar o plantilla) y con alumno elegido: el botón asigna.
  var asignaDesdeGuardada = !!r.saved && savedAlumnoIds.length === 0 && hasAlumno;
  const saveLabel = saving
    ? M(lang, 'Guardando', 'Saving', 'Salvando')
    : !isDirty
      ? M(lang, 'Guardado', 'Saved', 'Salvo')
      : asignaDesdeGuardada
        ? M(lang, 'Asignar', 'Assign', 'Atribuir')
        : !hasAlumno && savedAlumnoIds.length === 0 && !r.es_plantilla
          ? M(lang, 'Guardar sin asignar', 'Save unassigned', 'Salvar sem atribuir')
          : M(lang, 'Guardar', 'Save', 'Salvar');
  const saveDisabled = saving || !isDirty;
  const saveActive = !saveDisabled;
  const singleAlumnoName =
    selectedAlumnoIds.length === 1
      ? toTitleCase(alumnoNombreById(selectedAlumnoIds[0]) || r.alumno || '')
      : '';
  const avatarText =
    selectedAlumnoIds.length === 1
      ? initialsOf(singleAlumnoName)
      : selectedAlumnoIds.length > 1
        ? '+' + selectedAlumnoIds.length
        : '';

  return (
    <div
      ref={cardRootRef}
      className="it-routine-card-wrap routines-card-enter"
      style={{
        background: 'var(--card-bg)',
        border: '1px solid ' + (alumnoDirty ? 'var(--card-border-active)' : 'var(--card-border)'),
        borderRadius: 'var(--radius-card)',
        padding: 16,
        marginBottom: 12,
        boxSizing: 'border-box',
        ['--stagger-delay']: staggerMs + 'ms',
      }}
    >
      <div>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
          <RoutineCardTitleMeta
            r={r}
            nombreLocal={nombreLocal}
            editandoNombre={editandoNombre}
            setNombreLocal={setNombreLocal}
            guardarNombreRutina={guardarNombreRutina}
            setEditandoNombre={setEditandoNombre}
            status={headerStatus}
            totalEx={totalEx}
            expanded={!collapsed}
            onOpen={() => setCollapsed((c) => !c)}
            lang={lang}
            M={M}
            Ic={Ic}
          />

          <RoutineCardActionMenu
            menuOpen={menuOpen}
            menuPopCoords={menuPopCoords}
            menuRef={menuRef}
            menuDropdownRef={menuDropdownRef}
            darkMode={darkMode}
            border={border}
            textMain={textMain}
            textMuted={textMuted}
            lang={lang}
            M={M}
            Ic={Ic}
            MoreVertical={MoreVertical}
            Pencil={Pencil}
            ClipboardList={ClipboardList}
            onToggleMenu={() => setMenuOpen((o) => !o)}
            onEditRoutine={openEditRoutine}
            onEditName={() => {
              setMenuOpen(false);
              setEditandoNombre(true);
            }}
            onDuplicate={duplicateRoutine}
            canRestart={canRestart}
            onRequestRestart={requestRestartRoutine}
            onRequestDelete={requestDeleteRoutine}
          />
        </div>

        <div style={{ display: 'flex', gap: 12, marginTop: 12, alignItems: 'stretch', flexWrap: 'wrap' }}>
          <div ref={assignTriggerRef} style={{ flex: '1 1 180px', minWidth: 0 }}>
            <button
              type="button"
              className="it-routine-btn hov"
              onClick={() => setAssignOpen((o) => !o)}
              aria-expanded={assignOpen}
              aria-haspopup="dialog"
              style={{
                width: '100%',
                height: 48,
                textAlign: 'left',
                background: 'var(--surface-2)',
                color: 'var(--text)',
                border: '1px solid var(--card-border)',
                borderRadius: 'var(--radius-control)',
                padding: '0 12px',
                fontSize: 14,
                fontWeight: 600,
                fontFamily: 'inherit',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                cursor: 'pointer',
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: '50%',
                  background: hasAlumno ? 'var(--accent)' : 'var(--neutral-bg)',
                  color: hasAlumno ? 'var(--on-accent)' : 'var(--text-muted)',
                  fontSize: 11,
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {hasAlumno ? avatarText : <User size={14} aria-hidden="true" />}
              </span>
              <span
                style={{
                  flex: 1,
                  minWidth: 0,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  color: hasAlumno ? 'var(--text)' : 'var(--text-muted)',
                }}
              >
                {assigneeButtonLabel()}
              </span>
              <ChevronDown
                size={18}
                aria-hidden="true"
                style={{ color: 'var(--text-muted)', flexShrink: 0, transform: assignOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s ease' }}
              />
            </button>
          </div>

          <button
            ref={saveBtnRef}
            type="button"
            data-it-routine-save
            className="it-routine-btn hov"
            onClick={handleSave}
            disabled={saveDisabled}
            aria-live="polite"
            style={{
              background: saveActive || saving ? 'var(--accent)' : 'var(--neutral-bg)',
              color: saveActive || saving ? 'var(--on-accent)' : 'var(--text-muted)',
              border: 'none',
              borderRadius: 'var(--radius-control)',
              height: 48,
              padding: '0 18px',
              fontSize: 14,
              fontWeight: 700,
              cursor: saveDisabled ? 'not-allowed' : 'pointer',
              fontFamily: 'inherit',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              minWidth: 120,
              justifyContent: 'center',
              whiteSpace: 'nowrap',
              flex: '0 0 auto',
            }}
          >
            {saving ? (
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                style={{ animation: 'spin .7s linear infinite' }}
                aria-hidden="true"
              >
                <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
              </svg>
            ) : !isDirty ? (
              <Check size={16} aria-hidden="true" />
            ) : null}
            {saveLabel}
          </button>
        </div>

        {saveError && (
          <div role="alert" style={{ fontSize: 13, fontWeight: 600, color: 'var(--danger)', marginTop: 8 }}>
            {saveError}
          </div>
        )}

        {!hasAlumno && savedAlumnoIds.length === 0 && !r.es_plantilla && !saveError && (
          <div data-it-sin-asignar-ayuda style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-muted)', marginTop: 8, lineHeight: 1.4 }}>
            {M(
              lang,
              'Sin asignar a ningún alumno.',
              'Not assigned to any athlete.',
              'Sem atribuição a nenhum aluno.'
            )}
          </div>
        )}

        {asignaDesdeGuardada && !saving && !saveError && (
          <div data-it-asignar-copia-ayuda style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-muted)', marginTop: 8, lineHeight: 1.4 }}>
            {M(
              lang,
              'Asignar crea una copia para el alumno, que empieza en Semana 1. Esta rutina sigue en Sin asignar.',
              'Assign creates a copy for the athlete, starting at Week 1. This routine stays in Unassigned.',
              'Atribuir cria uma cópia para o aluno, que começa na Semana 1. Esta rotina continua em Sem atribuição.'
            )}
          </div>
        )}

        {lastSaved && !saveError && (
          <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-muted)', marginTop: 8, display: 'flex', alignItems: 'center', gap: 4 }}>
            <Ic name="check-circle" size={12} color="var(--success)" />
            {M(lang, 'Guardado a las', 'Saved at', 'Salvo às')}{' '}
            {lastSaved.toLocaleTimeString(
              lang === 'en' ? 'en-US' : lang === 'pt' ? 'pt-BR' : 'es-AR',
              { hour: '2-digit', minute: '2-digit' }
            )}
          </div>
        )}
      </div>

      {!collapsed && (
        <div style={{ paddingTop: 16 }}>
          {r.propuesta && (
            <PropuestaPanel
              propuesta={r.propuesta}
              days={r.days}
              allEx={allEx}
              onPropuesta={(propuesta) => setRoutines((p) => p.map((rr) => (rr.id === r.id ? { ...rr, propuesta } : rr)))}
              onDays={(days) => {
                setRoutines((p) => p.map((rr) => (rr.id === r.id ? { ...rr, days } : rr)));
                setHasUnsaved(true);
              }}
            />
          )}
          {(Array.isArray(r.days) ? r.days : []).map((d, di) => {
            const enrichList = (list) =>
              (list || []).map((ex) => {
                const lib = allEx.find((e) => e.id === ex.id);
                const vu = pickVideoUrl(lib) || pickVideoUrl(ex);
                const nm = resolveExerciseTitle(lib || null, ex, es);
                const nameEnFallback = lib?.nameEn || ex.nameEn || lib?.name || ex.name || nm;
                const { youtube: _y, videoUrl: _vv, youtube_url: _yu, ...exRest } = ex;
                return {
                  ...exRest,
                  id: ex.id || uid(),
                  name: nm,
                  nameEn: nameEnFallback,
                  video_url: vu,
                  isCustom:
                    lib?.isCustom === true ||
                    String(ex.id || '').indexOf('custom_') === 0 ||
                    !!ex.isCustom,
                };
              });

            return (
              <DaySection
                key={di}
                lang={lang}
                darkMode={darkMode}
                textMain={textMain}
                textMuted={textMuted}
                isUnder768={isUnder768}
                premiumAddButtonClass="it-routine-btn it-routine-btn--ghost"
                day={{
                  id: di,
                  name: routineDayDisplayName(d, di, lang),
                  warmup: enrichList(d.warmup),
                  exercises: enrichList(d.exercises),
                }}
                onCopyDay={() => {
                  if (!Array.isArray(r.days) || !r.days[di]) {
                    toast2(M(lang, 'No se pudo duplicar el día', 'Could not duplicate day', 'Não foi possível duplicar o dia'));
                    return;
                  }
                  setDupDayModal({ rId: r.id, dIdx: di, days: r.days, selected: [], sourceDay: d });
                }}
                onDeleteDay={() => {
                  setPendingDeleteDay({
                    di: di,
                    dayLabel: String(d.label || M(lang, `Día ${di + 1}`, `Day ${di + 1}`, `Dia ${di + 1}`)),
                  });
                }}
                onAddWarmup={() => onOpenLibrary(r.id, di, 'warmup')}
                onAddExercise={() => onOpenLibrary(r.id, di, 'exercises')}
                onRenameDay={(_, nuevoNombre) => {
                  setRoutines((p) =>
                    p.map((rr) =>
                      rr.id !== r.id
                        ? rr
                        : {
                            ...rr,
                            days: rr.days.map((dd, ddi) =>
                              ddi !== di ? dd : { ...dd, label: nuevoNombre }
                            ),
                          }
                    )
                  );
                  setHasUnsaved(true);
                }}
                onEditExercise={(exercise) => {
                  const inWarmup = (d.warmup || []).some((ex) => ex.id === exercise.id);
                  setEditingExercise({
                    routineId: r.id,
                    dayIdx: di,
                    bloque: inWarmup ? 'warmup' : 'exercises',
                    exercise,
                  });
                }}
                onDeleteExercise={(exerciseId, blockKey) => {
                  // Solo el bloque indicado: el mismo ejercicio puede estar en calentamiento y en el principal.
                  const delWarmup = blockKey !== 'exercises';
                  const delMain = blockKey !== 'warmup';
                  setRoutines((p) =>
                    p.map((rr) =>
                      rr.id !== r.id
                        ? rr
                        : {
                            ...rr,
                            days: rr.days.map((dd, ddi) =>
                              ddi !== di
                                ? dd
                                : {
                                    ...dd,
                                    warmup: delWarmup ? (dd.warmup || []).filter((ex) => ex.id !== exerciseId) : dd.warmup,
                                    exercises: delMain ? (dd.exercises || []).filter((ex) => ex.id !== exerciseId) : dd.exercises,
                                  }
                            ),
                          }
                    )
                  );
                  setHasUnsaved(true);
                }}
                onReorderWarmup={(newList) => {
                  // Solo estado local + "sin guardar". La escritura la hace Guardar (barra o tarjeta):
                  // antes se escribía al instante con `days` calculado dentro del updater de setState
                  // (podía ser undefined y borrar `days` de la fila) y sin confirmar el resultado.
                  setRoutines((p) =>
                    p.map((rr) =>
                      rr.id !== r.id
                        ? rr
                        : {
                            ...rr,
                            days: rr.days.map((dd, ddi) =>
                              ddi !== di ? dd : { ...dd, warmup: newList }
                            ),
                          }
                    )
                  );
                  setHasUnsaved(true);
                }}
                onReorderExercises={(newList) => {
                  // Solo estado local + "sin guardar". La escritura la hace Guardar (barra o tarjeta):
                  // antes se escribía al instante con `days` calculado dentro del updater de setState
                  // (podía ser undefined y borrar `days` de la fila) y sin confirmar el resultado.
                  setRoutines((p) =>
                    p.map((rr) =>
                      rr.id !== r.id
                        ? rr
                        : {
                            ...rr,
                            days: rr.days.map((dd, ddi) =>
                              ddi !== di ? dd : { ...dd, exercises: newList }
                            ),
                          }
                    )
                  );
                  setHasUnsaved(true);
                }}
              />
            );
          })}
          <button
            type="button"
            className="it-routine-btn it-routine-add-day hov"
            onClick={addEmptyDay}
            style={{
              width: '100%',
              marginTop: S.gridGapTight,
              border: '1px solid var(--card-border)',
              borderRadius: 'var(--radius-card)',
              padding: '16px 18px',
              background: 'var(--surface-2)',
              color: 'var(--text)',
              fontFamily: 'inherit',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-start',
              gap: 12,
              textAlign: 'left',
            }}
          >
            <span className="it-routine-add-day__icon" aria-hidden="true">
              <Ic name="plus" size={18} color="#2563EB" />
            </span>
            <span className="it-routine-add-day__copy">
              <span className="it-routine-add-day__title">
                {M(lang, 'Agregar día', 'Add day', 'Adicionar dia')}
              </span>
              <span className="it-routine-add-day__subtitle">
                {M(lang, 'Nuevo bloque de rutina', 'New routine block', 'Novo bloco de rotina')}
              </span>
            </span>
          </button>
        </div>
      )}

      {assignOpen &&
        assignPopCoords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={assignPopoverRef}
            role="dialog"
            aria-label={M(lang, 'Asignar a alumnos', 'Assign to athletes', 'Atribuir a alunos')}
            data-it-assign-pop
            className="it-routine-assign-pop it-routine-assign-pop--portal"
            style={{
              position: 'fixed',
              top: assignPopCoords.top,
              left: assignPopCoords.left,
              width: assignPopCoords.width,
              maxHeight: assignPopCoords.maxHeight,
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              zIndex: 80,
              background: 'var(--surface-2)',
              border: '1px solid var(--card-border)',
              borderRadius: 'var(--radius-control)',
              boxShadow: '0 20px 50px rgba(0,0,0,0.55)',
              padding: '6px 0',
            }}
          >
            <div
              style={{
                padding: '6px 12px 8px',
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: '0.06em',
                color: textMuted,
                textTransform: 'uppercase',
              }}
            >
              {M(lang, 'Asignar a', 'Assign to', 'Atribuir a')}
              {alumnos.length > 1 && (
                <span style={{ display: 'block', marginTop: 2, fontSize: 12, fontWeight: 500, letterSpacing: 0, textTransform: 'none' }}>
                  {M(lang, 'Podés marcar varios.', 'You can pick several.', 'Você pode marcar vários.')}
                </span>
              )}
            </div>
            <div role="listbox" aria-multiselectable="true" aria-label={M(lang, 'Alumnos', 'Athletes', 'Alunos')} style={{ flex: '1 1 auto', minHeight: 0, overflowY: 'auto' }}>
            {alumnos.length === 0 ? (
              <div style={{ padding: '10px 12px', fontSize: 13, color: textMuted }}>
                {M(lang, 'No hay alumnos cargados', 'No athletes yet', 'Ainda sem alunos')}
              </div>
            ) : (
              alumnos.map(function (a) {
                var checked = selectedAlumnoIds.some(function (id) {
                  return String(id) === String(a.id);
                });
                return (
                  <label
                    key={String(a.id)}
                    className="it-routine-assign-row hov"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '8px 12px',
                      minHeight: 44,
                      cursor: 'pointer',
                      fontSize: 14,
                      color: 'var(--text)',
                      fontFamily: 'inherit',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleAlumnoSelection(a.id)}
                      style={{ width: 16, height: 16, accentColor: '#2563eb', flexShrink: 0, cursor: 'pointer' }}
                    />
                    <span
                      style={{
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        maxWidth: '100%',
                      }}
                    >
                      {toTitleCase(a.nombre || a.email)}
                    </span>
                  </label>
                );
              })
            )}
            </div>
            <div style={{ padding: '8px 12px 4px', borderTop: '1px solid var(--card-border)', flexShrink: 0 }}>
              <button
                type="button"
                data-it-assign-listo
                className="it-routine-btn hov"
                onClick={terminarSeleccionAlumnos}
                style={{
                  width: '100%',
                  minHeight: 44,
                  border: 'none',
                  borderRadius: 'var(--radius-control)',
                  background: selectedAlumnoIds.length ? 'var(--accent)' : 'var(--neutral-bg)',
                  color: selectedAlumnoIds.length ? 'var(--on-accent)' : 'var(--text)',
                  fontSize: 15,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  cursor: 'pointer',
                }}
              >
                {selectedAlumnoIds.length === 0
                  ? M(lang, 'Cerrar', 'Close', 'Fechar')
                  : selectedAlumnoIds.length === 1
                    ? M(lang, 'Listo · 1 alumno', 'Done · 1 athlete', 'Pronto · 1 aluno')
                    : M(lang, 'Listo · ', 'Done · ', 'Pronto · ') + selectedAlumnoIds.length + M(lang, ' alumnos', ' athletes', ' alunos')}
              </button>
            </div>
          </div>,
          document.body
        )}

      <RoutineRestartModal
        open={restartOpen}
        alumnoName={restartAlumnoName}
        loading={restartSubmitting}
        errorText={restartError}
        onCancel={function () {
          if (!restartSubmitting) setRestartOpen(false);
        }}
        onConfirm={confirmRestartRoutine}
        M={M}
        lang={lang}
      />

      <RoutineDeleteConfirmModals
        deleteRoutineTarget={deleteRoutineTarget}
        deleteRoutineSubmitting={deleteRoutineSubmitting}
        pendingDeleteDay={pendingDeleteDay}
        confirmDeleteRoutine={confirmDeleteRoutine}
        setDeleteRoutineTarget={setDeleteRoutineTarget}
        runDeleteDay={runDeleteDay}
        setPendingDeleteDay={setPendingDeleteDay}
        M={M}
        lang={lang}
      />
    </div>
  );
}
