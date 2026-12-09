import React, { useRef, useState } from 'react';
import { WorkoutExercisePanel } from './WorkoutExercisePanel.jsx';
import { resolveExerciseTitle } from '../lib/exerciseResolve.js';
import WorkoutExitConfirmModal from './workout/WorkoutExitConfirmModal.jsx';
import RestTimer from './workout/RestTimer.jsx';
import WorkoutFinishSection from './workout/WorkoutFinishSection.jsx';
import WorkoutHeader from './workout/WorkoutHeader.jsx';
import WorkoutProgressStrip from './workout/WorkoutProgressStrip.jsx';
import PendingSyncIndicator from './workout/PendingSyncIndicator.jsx';
import {
  buildCompletedDayKey,
  buildSessionPayload,
  buildWorkoutSummary,
  calculateDayProgress,
  countCompletedDaysForWeek,
  getWorkoutExerciseStatus,
  mergeCompletedDay,
  removeUndefinedPayloadFields,
  resolveExerciseForWeek,
  sessionAlreadyExists,
} from '../lib/workoutSession.js';
import { readCicloActual, tipoReinicioVigente } from '../lib/rutinaCiclo.js';
import { resolverSemanaEntrenamiento, cicloVivoDeSesion, textoConflictoSemana, semanaIdxValida } from '../lib/semanaEntrenamiento.js';
import { textoSesionTrasReinicio } from '../lib/reinicioMensajes.js';
import { FINALIZE_FAILURE, createFinalizeGuard, finalizeStudentSession } from '../lib/finalizeWorkoutSession.js';
// D76-05: fecha estable del entrenamiento activo (medianoche / recarga de Safari).
import { ubicarEjercicioEnDia } from '../lib/serieIdentidad.js';
import { proyectarPayloadSesion, identidadRemotaDesdeEntorno } from '../lib/identidadRemota.js';
import { cerrarSesionActiva, claveDiaDeSesion, fechaDeSesion } from '../lib/workoutSessionDate.js';
import { proximaSerieTrasDescanso, textoProximaSerie } from '../lib/restProximo.js';

export function WorkoutScreen(props) {
  const {
    session, activeDay, activeR, allEx, progress, logSet, startTimer, timer,
    setSession, setCompletedDays, completedDays, currentWeek, setCurrentWeek,
    preSessionPRs, setResumenSesion, readOnly, sharedParam, sb, es, darkMode,
    prCelebration, setPrCelebration, activeExIdx, setActiveExIdx, sessionData,
    onSesionGuardada, sessionPRList, videoOverrides, setVideoModal, toast2, onWeekAdvanced, onCicloCambiado,
    pendingSyncState, onPendingSyncRetry,
  } = props;

  const [exitWorkoutOpen, setExitWorkoutOpen] = useState(false);
  // T01.2: guard de finalizacion en curso (ref = bloqueo inmediato; state = UI).
  const finalizeGuardRef = useRef(null);
  if (!finalizeGuardRef.current) finalizeGuardRef.current = createFinalizeGuard();
  const [finalizing, setFinalizing] = useState(false);
  const [finalizeError, setFinalizeError] = useState("");
  const [lastScrollY, setLastScrollY] = useState(0);
  const [showHeader, setShowHeader] = useState(true);
  const [isCompact, setIsCompact] = useState(false);
  const scrollFrame = React.useRef(null);
  const _dm   = typeof darkMode !== "undefined" ? darkMode : true;
  const bg      = _dm ? "#0B1220" : "#F0F4F8";
  const bgCard  = _dm ? "#111E33" : "#FFFFFF";
  const bgSub   = _dm ? "#162234" : "#EEF2F7";
  const border  = _dm ? "rgba(45,64,87,.8)"  : "#E2E8F0";
  const border2 = _dm ? "rgba(148,163,184,.2)" : "#CBD5E1";
  const textMain  = _dm ? "#F1F5F9" : "#0F1923";
  const textMuted = _dm ? "#8B9AB2" : "#64748B";
  const blue    = "#2563EB";
  const green   = "#22C55E";

  // D76-05: fecha del entrenamiento (fijada al iniciar), no la del reloj: tras medianoche las series previas siguen contando.
  const hoy       = fechaDeSesion(session, Date.now());
  // Entrada en calor + bloque principal, en ese orden — igual que en el resto de las
  // pantallas (plan semanal, resumen). Antes solo se tomaba activeDay.exercises, así que
  // el entrenamiento activo arrancaba directo en el bloque principal y la entrada en
  // calor quedaba imposible de marcar desde esta pantalla.
  const exercises = [...(activeDay?.warmup || []), ...(activeDay?.exercises || [])];
  // Prescripción de la SEMANA ACTIVA (series/reps/kg/pausa de ex.weeks[currentWeek], base solo si la semana no define el dato): la misma
  // que muestra Inicio. Alimenta lo que se ve, el total de series, la precarga y la validación del panel. No toca la rutina ni lo registrado.
  // P0-1: con el entrenamiento del alumno abierto, la prescripcion, el progreso y el registro de series usan SIEMPRE la semana congelada al iniciar
  // (session.semanaIdx), aunque una reconciliacion automatica cambie la semana del plan a mitad de sesion. Sin semana congelada (entrenador,
  // enlace compartido, sesiones anteriores): la semana vigente, como antes.
  const semanaMostrada = (!readOnly && sessionData?.role === "alumno" && semanaIdxValida(session && session.semanaIdx) != null)
    ? session.semanaIdx
    : currentWeek;
  const ex        = resolveExerciseForWeek(exercises[activeExIdx], semanaMostrada);
  const info      = ex ? allEx.find(e => e.id === ex.id) : null;
  const pat       = info
    ? ({ empuje:{icon:"E",color:blue}, traccion:{icon:"T",color:blue},
         rodilla:{icon:"R",color:green}, bisagra:{icon:"B",color:textMuted},
         core:{icon:"C",color:textMuted}, movilidad:{icon:"M",color:blue},
       }[info?.pattern] || { icon:"E", color:textMuted })
    : { icon:"E", color:textMuted };

  // D7.1: solo las series del ciclo vigente cuentan para el entrenamiento de hoy (tras un reinicio el mismo dia, las del ciclo
  // anterior no completan ejercicios ni habilitan «Finalizar»).
  const cicloVigente = readCicloActual(activeR && activeR.datos);
  // Estado de un ejercicio (ya resuelto para la semana) con la misma fecha, semana y ciclo: lo usan la barra «SET x de N» y el «Próximo:» del descanso.
  const estadoDelEjercicio = (ex) => getWorkoutExerciseStatus({
    exercise: ex,
    progress: progress,
    date: hoy,
    currentWeek: semanaMostrada,
    ciclo: cicloVigente,
  });
  const exerciseStatus = estadoDelEjercicio(ex);
  const setsHoy = exerciseStatus.setsToday;
  const totalSets = exerciseStatus.totalSets;
  const setsRestantes = exerciseStatus.remainingSets;
  const setActualNum = exerciseStatus.currentSetNumber;
  const ultimoSet = exerciseStatus.lastSet;
  const pr = exerciseStatus.pr;

  const dayProgress = calculateDayProgress(exercises, progress, hoy, semanaMostrada, { checkWeek: false, ciclo: cicloVigente });
  const totalExDone = dayProgress.done;
  const pct = dayProgress.pct;
  const workoutReadyToFinish = exercises.length > 0 && totalExDone >= exercises.length;

  const nextEx   = exercises[activeExIdx + 1];
  const nextInfo = nextEx ? allEx.find(e => e.id === nextEx.id) : null;

  // «Próximo:» del descanso: la serie que realmente sigue (mismo ejercicio si le quedan series; si no, el siguiente con series pendientes),
  // con el mismo estado y la misma prescripcion de la semana que la barra «SET x de N». Antes: siempre exercises[activeExIdx + 1].
  const proxSerie = proximaSerieTrasDescanso({
    exercises: exercises,
    activeExIdx: activeExIdx,
    estadoDe: (e) => estadoDelEjercicio(resolveExerciseForWeek(e, semanaMostrada)),
  });
  const proxSerieEx = proxSerie ? exercises[proxSerie.exIdx] : null;
  const restNextLabel = proxSerieEx
    ? textoProximaSerie(proxSerie, resolveExerciseTitle((allEx || []).find(e => e.id === proxSerieEx.id) || null, proxSerieEx, es), es)
    : "";

  const [, setRestTick] = React.useState(0);
  React.useEffect(() => {
    if (!timer?.endAt) return;
    const id = setInterval(() => setRestTick(function (n) { return n + 1; }), 250);
    return function () { clearInterval(id); };
  }, [timer?.endAt]);
  const restRemaining = timer?.endAt
    ? Math.max(0, Math.round((timer.endAt - Date.now()) / 1000))
    : 0;

  React.useEffect(() => {
    return function () {
      if (scrollFrame.current != null && typeof cancelAnimationFrame !== "undefined") {
        cancelAnimationFrame(scrollFrame.current);
      }
    };
  }, []);

  const handleWorkoutScroll = (e) => {
    const nextY = e.currentTarget.scrollTop || 0;
    if (scrollFrame.current != null) return;
    scrollFrame.current = requestAnimationFrame(function () {
      scrollFrame.current = null;
      setLastScrollY(function (prevY) {
        const scrollingDown = nextY > prevY;
        const delta = Math.abs(nextY - prevY);
        setIsCompact(nextY > 40);
        if (nextY < 12) {
          setShowHeader(true);
        } else if (delta > 8) {
          setShowHeader(!scrollingDown || nextY < 120);
        }
        return nextY;
      });
    });
  };

  // ── Finalizar ─────────────────────────────────────────────────────
  // Alumno logueado (T01.2): se persiste y CONFIRMA la sesion en `sesiones` ANTES de completar,
  // mostrar el resumen, cerrar o avanzar de semana. Si no se confirma, el entrenamiento sigue abierto.
  // Otros flujos (readOnly/compartido y entrenador): comportamiento previo.
  const finalizarSesion = async () => {
    if (finalizeGuardRef.current.isBusy()) return;
    const r = activeR;
    // La semana local (currentWeek) puede quedar desincronizada de la semana real de la
    // rutina (r.datos.semana_activa, la que persiste en el server) — por ejemplo si el
    // alumno vuelve a loguearse y se resetea el estado local. Si hay un valor persistido
    // válido, es la fuente de verdad: se usa para guardar la sesión y se re-sincroniza el
    // estado local, para no marcar el día completado bajo la semana equivocada.
    const persistedWeekNum = Number(r && r.datos && r.datos.semana_activa);
    const hasPersistedWeek = Number.isFinite(persistedWeekNum) && persistedWeekNum >= 1 && persistedWeekNum <= 4;
    const semanaLegadaIdx = hasPersistedWeek ? (persistedWeekNum - 1) : currentWeek;
    // P0-1: el alumno finaliza con la MISMA semana y ciclo con que se guardaron sus series (congelados al iniciar: la semana que ve, la de la
    // prescripcion). Un avance de la semana del plan durante el entrenamiento NO bloquea (la semana de series y sesion es la congelada);
    // un cambio local de ciclo si: no se guarda una sesion contradictoria.
    // Entrenador y enlace compartido, y sesiones sin semana congelada: calculo anterior (semana_activa persistida o currentWeek).
    const esFlujoAlumno = !readOnly && sessionData?.role === "alumno" && !!sessionData?.alumnoId;
    const semanaRes = esFlujoAlumno
      ? resolverSemanaEntrenamiento({
          session: session,
          semanaVisibleIdx: typeof currentWeek === "number" ? currentWeek : null,
          cicloVivo: cicloVivoDeSesion([r], session),
          semanaLegadaIdx: semanaLegadaIdx,
          cicloLegado: readCicloActual(r && r.datos),
        })
      : null;
    if (semanaRes && !semanaRes.ok) {
      setFinalizeError(textoConflictoSemana(semanaRes.motivo, es));
      if (typeof toast2 === "function") toast2(es ? "No se guardó: el plan fue reiniciado" : "Not saved: the plan was restarted");
      return;
    }
    const effectiveWeek = semanaRes && semanaRes.semanaIdx != null ? semanaRes.semanaIdx : semanaLegadaIdx;
    const dayKey = buildCompletedDayKey(session, effectiveWeek);
    const newCompleted = mergeCompletedDay(completedDays, dayKey);
    const totalDays = r ? r.days.length : 1;
    const semanaParaGuardar = semanaRes && semanaRes.semanaSesion != null ? semanaRes.semanaSesion : effectiveWeek + 1;
    const cicloActual = semanaRes && semanaRes.ciclo != null ? semanaRes.ciclo : readCicloActual(r && r.datos);
    // D76-05: la sesion se guarda (y se busca para no duplicarla) con la fecha del entrenamiento; horaFin sigue siendo la hora real.
    const hoyFin = fechaDeSesion(session, Date.now());
    const horaFin = new Date().toLocaleTimeString("es-AR",{hour:"2-digit",minute:"2-digit"});
    const buildSummary = () => buildWorkoutSummary({
      session: session,
      activeDay: activeDay,
      activeRoutine: r,
      progress: progress,
      preSessionPRs: preSessionPRs,
      date: hoyFin,
      now: Date.now(),
      weekToSave: semanaParaGuardar,
    });

    if (!readOnly && sessionData?.role==="alumno" && sessionData?.alumnoId) {
      if (!finalizeGuardRef.current.acquire()) return;
      setFinalizing(true);
      setFinalizeError("");
      try {
        const todayStr = claveDiaDeSesion(session, Date.now());   // D76-05
        let lastAdvanceDate = null;
        try { lastAdvanceDate = localStorage.getItem("it_last_week_advance_date"); } catch (e) {}
        // D76-02: se guarda el payload para pasarle a onSesionGuardada la fila confirmada por el servidor
        // PR-6: identidad remota de la sesion solo con la persistencia remota activada (desactivada por defecto) y sesion v2 coherente (lib/identidadRemota.js).
        const sesionPayload = removeUndefinedPayloadFields(proyectarPayloadSesion(buildSessionPayload({
          alumnoId: sessionData.alumnoId,
          session: session,
          activeDay: activeDay,
          activeRoutine: r,
          exercises: exercises,
          weekToSave: semanaParaGuardar,
          date: hoyFin,
          time: horaFin,
          includeRoutineId: true,
          ciclo: cicloActual,
        }), session, sessionData.alumnoId, identidadRemotaDesdeEntorno()));
        const outcome = await finalizeStudentSession({
          sb: sb,
          alumnoId: sessionData.alumnoId,
          payload: sesionPayload,
          date: hoyFin,
          dayIndex: session.dIdx,
          weekToSave: semanaParaGuardar,
          ciclo: cicloActual,
          isOnline: typeof navigator === "undefined" ? true : navigator.onLine !== false,
          effectiveWeek: effectiveWeek,
          totalDays: totalDays,
          lastAdvanceDate: lastAdvanceDate,
          todayStr: todayStr,
          rutinaId: r && r.id,
          rutinaNombre: r && r.name,
          // Solo datos.semana_activa (lectura fresca de `datos` + PATCH acotado); NO reescribe entrenador_id ni otras columnas.
          updateRutinaWeek: function () {
            if (!r || !r.id || typeof sb.updateRutinaSemanaActiva !== "function") return null;
            // Ciclo de ESTA sesion: si el entrenador reinicio mientras tanto, el avance no se aplica (la sesion queda en su ciclo original).
            return sb.updateRutinaSemanaActiva(r.id, effectiveWeek + 2, cicloActual);
          },
        });

        if (outcome.status !== "saved") {
          const offline = outcome.reason === FINALIZE_FAILURE.OFFLINE;
          const text = offline
            ? (es ? "Necesitás conexión para finalizar. Tu entrenamiento sigue abierto. Intentá nuevamente cuando vuelva la conexión." : "You need a connection to finish. Your workout is still open. Try again when you are back online.")
            : (outcome.reason === FINALIZE_FAILURE.LOOKUP_FAILED
              ? (es ? "No pudimos comprobar si tu sesión ya estaba guardada, así que no guardamos nada nuevo. Tu entrenamiento sigue abierto. Intentá nuevamente." : "We could not check whether your workout was already saved, so nothing new was saved. It is still open. Please try again.")
              : (es ? "El servidor no confirmó que tu sesión se guardó. Tu entrenamiento sigue abierto. Intentá nuevamente: no se va a duplicar." : "The server did not confirm your workout was saved. It is still open. Try again: it will not be duplicated."));
          setFinalizeError(text);
          if (typeof toast2 === "function") toast2(es ? "Error al guardar la sesión" : "Error saving workout");
          return;
        }

        // Persistencia confirmada: recién ahora se aplican los efectos de "terminado".
        // D76-05: entrenamiento cerrado; se borra su ancla (solo si es de esta sesion) para que un nuevo inicio no lo continue.
        try { cerrarSesionActiva(localStorage, { alumnoId: sessionData.alumnoId, session: session }); } catch (e) {}
        // Con semana congelada (P0-1) la semana local NO se re-sincroniza hacia atras: la semana vigente puede haber avanzado durante el entrenamiento.
        if (hasPersistedWeek && effectiveWeek !== currentWeek && !(semanaRes && semanaRes.fuente === "sesion")) {
          setCurrentWeek(effectiveWeek);
        }
        const weekAdvanceFailed = outcome.week.advance === "failed" || outcome.week.advance === "unverified";
        // El entrenador reinicio la rutina/semana mientras la sesion estaba abierta: la sesion YA quedo guardada en su ciclo original
        // (historial) y no avanzo la planificacion nueva. Se avisa en el resumen y se recarga el plan (ciclo nuevo, Dia 1).
        const cicloCambiado = outcome.week.advance === "ciclo_cambiado";
        const cicloDatos = cicloCambiado ? (outcome.week.cicloDatos || {}) : null;
        const cicloCambiadoAviso = cicloCambiado
          ? textoSesionTrasReinicio(tipoReinicioVigente(cicloDatos), cicloDatos.semana_activa, function (_l, e, n) { return es ? e : n; }, null)
          : null;
        if (!cicloCambiado) setCompletedDays(newCompleted);
        // Si el avance de semana fallo, el resumen lo indica de forma persistente (el toast quedaba tapado por el resumen).
        // D-05: series aun sin sincronizar al cerrar: el resumen lo avisa y se dispara un reintento (no bloquea el cierre; offline no debe impedir terminar).
        const pendientesSync = Math.max(0, Number(pendingSyncState && pendingSyncState.pending) || 0);
        if (pendientesSync > 0 && typeof onPendingSyncRetry === "function") { try { onPendingSyncRetry(); } catch (eRetry) {} }
        const resumenBase = pendientesSync > 0 ? Object.assign({}, buildSummary(), { pendientesSync: pendientesSync }) : buildSummary();
        setResumenSesion(cicloCambiado
          ? Object.assign({}, resumenBase, { cicloCambiadoAviso: cicloCambiadoAviso })
          : (weekAdvanceFailed ? Object.assign({}, resumenBase, { weekAdvanceFailed: true }) : resumenBase));
        setSession(null);
        if (typeof onSesionGuardada === "function") {
          const filaConfirmada = Object.assign({}, sesionPayload, { created_at: new Date().toISOString(), _confirmadaLocal: true });
          Promise.resolve().then(function () { return onSesionGuardada(filaConfirmada); }).catch(function (e) {
            console.error("[onSesionGuardada]", e);
          });
        }
        if (cicloCambiado) {
          if (typeof toast2 === "function") toast2(cicloCambiadoAviso);
          if (typeof onCicloCambiado === "function") {
            Promise.resolve().then(function () { return onCicloCambiado(); }).catch(function (e) { console.error("[onCicloCambiado]", e); });
          }
        } else if (outcome.week.advance === "ok") {
          setCompletedDays(prev => prev.filter(k => !k.endsWith("-w"+effectiveWeek)));
          setCurrentWeek(function (prev) { return Math.max(Number(prev) || 0, effectiveWeek + 1); });   // nunca retrocede la semana local
          if (r && r.id && typeof onWeekAdvanced === "function") onWeekAdvanced(r.id, effectiveWeek + 2);
          try { localStorage.setItem("it_last_week_advance_date", todayStr); } catch (e) {}
        } else if (weekAdvanceFailed) {
          // La sesion YA esta guardada y sigue COMPLETADA; solo falto el avance de semana.
          console.error("[advance active week] no confirmado:", outcome.week.advance);
        }
      } catch (e) {
        console.error("[finalizarSesion]", e);
        setFinalizeError(es ? "No pudimos guardar la finalización. Tu entrenamiento sigue abierto. Intentá nuevamente." : "We could not save your workout. It is still open. Please try again.");
      } finally {
        finalizeGuardRef.current.release();
        setFinalizing(false);
      }
      return;
    }

    // ── Flujo previo (readOnly/compartido y entrenador) ──
    if (hasPersistedWeek && effectiveWeek !== currentWeek) {
      setCurrentWeek(effectiveWeek);
    }
    const daysThisWeek = countCompletedDaysForWeek(newCompleted, session.rId, effectiveWeek);
    setCompletedDays(newCompleted);
    setResumenSesion(buildSummary());
    setSession(null);
    if (readOnly && sharedParam) {
      try {
        const rutData = JSON.parse(atob(sharedParam));
        if (rutData.alumnoId) {
          const existentes = await sb.getSesiones(rutData.alumnoId);
          const yaExiste = sessionAlreadyExists(existentes, hoyFin, session.dIdx, semanaParaGuardar, cicloActual);
          if (!yaExiste) {
            // .catch: evita un rechazo no manejado (sigue siendo fire-and-forget, sin cambios de flujo).
            Promise.resolve(sb.addSesion(removeUndefinedPayloadFields(buildSessionPayload({
              alumnoId: rutData.alumnoId,
              session: session,
              activeDay: activeDay,
              activeRoutine: r,
              exercises: exercises,
              weekToSave: semanaParaGuardar,
              date: hoyFin,
              time: horaFin,
              includeRoutineId: false,
              ciclo: cicloActual,
            })))).catch(function (e) { console.error("[addSesion shared]", e); });
          }
        }
      } catch(e) {}
    }
    const lastAdvance = localStorage.getItem("it_last_week_advance_date");
    const todayStr = claveDiaDeSesion(session, Date.now());   // D76-05
    if (daysThisWeek >= totalDays && effectiveWeek < 3 && lastAdvance !== todayStr) {
      setCompletedDays(prev => prev.filter(k => !k.endsWith("-w"+effectiveWeek)));
      setCurrentWeek(effectiveWeek + 1);
      localStorage.setItem("it_last_week_advance_date", todayStr);
    }
  };

  return (
    <div style={{ position:"fixed", inset:0, minHeight:"100svh", background:bg, zIndex:80, display:"flex", flexDirection:"column", overflow:"hidden" }}>

      <WorkoutHeader
        bgCard={bgCard}
        blue={blue}
        border2={border2}
        textMuted={textMuted}
        textMain={textMain}
        isCompact={isCompact}
        showHeader={showHeader}
        lastScrollY={lastScrollY}
        es={es}
        activeR={activeR}
        activeDay={activeDay}
        session={session}
        totalExDone={totalExDone}
        exercises={exercises}
        pct={pct}
        darkModeResolved={_dm}
        onBack={() => setExitWorkoutOpen(true)}
      />

      <div aria-hidden style={{ height:"calc(env(safe-area-inset-top, 0px) + 104px)", minHeight:"calc(env(safe-area-inset-top, 0px) + 104px)", flexShrink:0 }} />

      <RestTimer
        active={!!timer}
        remainingSeconds={restRemaining}
        totalSeconds={timer?.total || 0}
        nextLabel={restNextLabel}
        es={es}
        green={green}
        border2={border2}
        textMain={textMain}
        textMuted={textMuted}
        onSkip={() => startTimer(0)}
      />

      <WorkoutProgressStrip
        exercises={exercises}
        activeExIdx={activeExIdx}
        setActiveExIdx={setActiveExIdx}
        getExerciseStatus={(e) => getWorkoutExerciseStatus({
          exercise: e,
          progress: progress,
          date: hoy,
          currentWeek: semanaMostrada,
          checkWeek: false,
          ciclo: cicloVigente,
        })}
        green={green}
        blue={blue}
        darkModeResolved={_dm}
      />

      {/* ── Contenido scrollable ── */}
      <div onScroll={handleWorkoutScroll} style={{ flex:1, minHeight:0, overflowY:"auto", padding:"10px 16px 0", paddingBottom:"calc(16px + env(safe-area-inset-bottom, 0px))", WebkitOverflowScrolling:"touch" }}>

        {/* D76-08: series pendientes de sincronizar (el banner global de App queda tapado por esta pantalla). */}
        <PendingSyncIndicator variant="inline" state={pendingSyncState} onRetry={onPendingSyncRetry} es={es} darkMode={_dm}
          nombreEjercicio={function (id) { var e = (allEx || []).find(function (x) { return x && x.id === id; }); return e ? (es ? e.name : (e.nameEn || e.name)) : ''; }} />

        {ex && (
          <WorkoutExercisePanel
            activeExIdx={activeExIdx}
            setActiveExIdx={setActiveExIdx}
            exercises={exercises}
            ex={ex} info={info} pat={pat}
            setsHoy={setsHoy} totalSets={totalSets}
            setsRestantes={setsRestantes} setActualNum={setActualNum}
            ultimoSet={ultimoSet} pr={pr}
            es={es} darkMode={darkMode}
            bgCard={bgCard} bgSub={bgSub} border={border}
            textMain={textMain} textMuted={textMuted}
            sessionPRList={sessionPRList}
            videoOverrides={videoOverrides} setVideoModal={setVideoModal}
            currentWeek={semanaMostrada}
            logSet={logSet} startTimer={startTimer}
            setPrCelebration={setPrCelebration} progress={progress}
            rutinaDatos={activeR && activeR.datos}
            // D76-03: identidad de alumno + sesion para la guarda de registro (un cambio de contexto libera y descarta el opId de reintento).
            ubicacionEjercicio={ubicarEjercicioEnDia(activeDay, activeExIdx)}
            logScope={[sessionData && sessionData.alumnoId, session && session.rId, session && session.dIdx, session && session.startTime].join("|")}
          />
        )}

        {/* ── Siguiente ejercicio — más prominente ── */}
        {nextEx && nextInfo && (
          <div style={{
            background: _dm ? "rgba(13,21,32,.9)" : "#F8FAFC",
            borderRadius:12, padding:"12px 14px", marginBottom:12,
            border:`1px solid ${border}`,
            display:"flex", alignItems:"center", gap:12,
            cursor:"pointer",
          }}
            onClick={() => setActiveExIdx(activeExIdx + 1)}
          >
            <div style={{ width:3, height:36, borderRadius:2, background:border2, flexShrink:0 }}/>
            <div style={{ flex:1, minWidth:0 }}>
              <div style={{ fontSize:10, fontWeight:700, color:textMuted, letterSpacing:1, textTransform:"uppercase", marginBottom:3 }}>
                {es ? "Siguiente" : "Next up"}
              </div>
              <div style={{ fontSize:15, fontWeight:700, color:textMain }}>
                {es ? nextInfo.name : nextInfo.nameEn||nextInfo.name}
              </div>
              <div style={{ fontSize:12, color:textMuted, marginTop:2 }}>
                {nextInfo.muscle||""} · {nextEx.sets}×{nextEx.reps}{nextEx.kg ? " · "+nextEx.kg+"kg" : ""}
              </div>
            </div>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke={textMuted} strokeWidth="2" strokeLinecap="round">
              <path d="M6 3l5 5-5 5"/>
            </svg>
          </div>
        )}

        {workoutReadyToFinish && (
          <WorkoutFinishSection
            es={es}
            blue={blue}
            onFinish={finalizarSesion}
            saving={finalizing}
            errorMessage={finalizeError}
          />
        )}
      </div>
      <WorkoutExitConfirmModal
        open={exitWorkoutOpen}
        es={es}
        onCancel={function () {
          setExitWorkoutOpen(false);
        }}
        onConfirm={function () {
          setExitWorkoutOpen(false);
          setSession(null);
        }}
      />
    </div>
  );
}
