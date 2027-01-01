import React from 'react';
import CoachDashboardMain from './CoachDashboardMain.jsx';

function useIsUnder768() {
  const [v, setV] = React.useState(typeof window !== 'undefined' && window.innerWidth < 768);
  React.useEffect(function() {
    var mq = window.matchMedia('(max-width: 767px)');
    function onChange() { setV(mq.matches); }
    mq.addEventListener('change', onChange);
    return function() { mq.removeEventListener('change', onChange); };
  }, []);
  return v;
}
import CoachExercisesMain from './CoachExercisesMain.jsx';
import CoachRoutinesMain from './CoachRoutinesMain.jsx';
import CoachStudentsMain from './CoachStudentsMain.jsx';
import CobrosSection from '../cobros/CobrosSection.jsx';
import CoachCalendar from '../CoachCalendar.jsx';
import CoachMobileDrawer from '../layout/CoachMobileDrawer.jsx';
import CoachMobileTopBar from '../layout/CoachMobileTopBar.jsx';
import SettingsPage from '../settings/SettingsPage.jsx';
import ScannerRutina from '../scanner/ScannerRutina.jsx';
import CoachMessagesMain from './CoachMessagesMain.jsx';

export default function CoachSectionRenderer({
  tab,
  esAlumno,
  sessionData,
  showCoachDesktopShell,
  coachDesktop1024,
  dashboardProps,
  calendarProps,
  routinesProps,
  studentsProps,
  exercisesProps,
  settingsProps,
  messagesProps,
  mobileDrawerProps,
  scannerProps,
}) {
  const isCoach = sessionData?.role === "entrenador" && !esAlumno;
  const isUnder768 = useIsUnder768();
  // En < 768 px el entrenador tiene una barra superior propia (CoachMobileTopBar) que ya absorbe el area segura de iPhone.
  const showMobileBar = isCoach && isUnder768 && showCoachDesktopShell && !coachDesktop1024;
  const mobilePad = isUnder768 ? { paddingTop: showMobileBar ? 16 : "calc(20px + env(safe-area-inset-top, 0px))", paddingLeft: 16, paddingRight: 16 } : {};

  return (
    <>
      {showMobileBar && (
        <CoachMobileTopBar
          tab={tab}
          darkMode={calendarProps?.dark}
          msg={mobileDrawerProps?.msg || ((es) => es)}
          menuOpen={!!mobileDrawerProps?.open}
          onOpenMenu={mobileDrawerProps?.onOpen}
        />
      )}
      {/* Main coach sections */}
      {(tab === "plan" || tab === "progress") && isCoach && (
        // El Dashboard ya trae su propio margen lateral (16 px en movil): sin el del contenedor no se suma a 36 px.
        // Progreso pinta su propio fondo: con los 16 px superiores quedaba una franja del fondo de la app bajo la barra.
        <div style={isUnder768 ? { ...mobilePad, paddingLeft: 0, paddingRight: 0, ...((tab === "progress" || tab === "plan") && showMobileBar ? { paddingTop: 0 } : {}) } : mobilePad}>
          <CoachDashboardMain
            activeNav={tab === "progress" ? "progreso" : "dashboard"}
            {...dashboardProps}
          />
        </div>
      )}

      {tab === "calendar" && isCoach && (
        <div className="flex min-h-0 min-w-0 max-w-full flex-1 flex-col overflow-y-auto">
          <CoachCalendar {...calendarProps} />
        </div>
      )}

      {tab === "routines" && !esAlumno && (
        // RutinaView ya trae sus 16 px laterales: sin los del contenedor no se suman (antes 32-36 px).
        <div style={isUnder768 ? { ...mobilePad, paddingLeft: 0, paddingRight: 0 } : mobilePad}>
          <CoachRoutinesMain {...routinesProps} />
        </div>
      )}

      {tab === "alumnos" && sessionData?.role === "entrenador" && (
        // Fondo de la paleta de Alumnos a todo el alto: sin corte con la barra superior ni con el Dashboard.
        // El relleno lateral (20 px; 24 px en >= 768) lo pone StudentsSection (.alu-pad), por eso aqui va en 0.
        <div className="alu-page" style={{ ...mobilePad, ...(isUnder768 && showMobileBar ? { paddingTop: 20 } : {}), paddingLeft: 0, paddingRight: 0, minHeight: "100dvh", boxSizing: "border-box", background: studentsProps?.darkMode ? "#0A0F1A" : "#F1F5F9" }}>
          <CoachStudentsMain {...studentsProps} />
        </div>
      )}

      {tab === "cobros" && isCoach && (
        <div style={{ ...mobilePad, ...(isUnder768 && showMobileBar ? { paddingTop: 20 } : {}), paddingLeft: 0, paddingRight: 0, minHeight: "100dvh", boxSizing: "border-box", background: studentsProps?.darkMode ? "#0A0F1A" : "#F1F5F9" }}>
          <CobrosSection
            alumnos={studentsProps?.alumnos}
            alumnosStatus={studentsProps?.alumnosStatus}
            cargarAlumnos={studentsProps?.cargarAlumnos}
            setAlumnos={studentsProps?.setAlumnos}
            getAlumnoCategoria={dashboardProps?.getAlumnoCategoria}
            sb={studentsProps?.sb}
            toast2={studentsProps?.toast2}
            msg={studentsProps?.msg}
            darkMode={studentsProps?.darkMode}
          />
        </div>
      )}

      {tab === "mensajes" && isCoach && (
        <div style={{ "--coach-safe-top": showMobileBar ? "0px" : undefined }}>
          <CoachMessagesMain {...messagesProps} />
        </div>
      )}

      {/* Exercise library aliases */}
      {tab === "library" && !esAlumno && (
        <div style={mobilePad}>
          <CoachExercisesMain {...exercisesProps} />
        </div>
      )}

      {tab === "biblioteca" && !esAlumno && (
        <div style={mobilePad}>
          <CoachExercisesMain {...exercisesProps} />
        </div>
      )}

      {/* Coach shell/support views */}
      {(tab === "settings" || tab === "perfil") && showCoachDesktopShell && isCoach && sessionData && (
        <SettingsPage
          key={tab}
          embedInMainColumn
          coach={sessionData}
          initialSection={tab === "perfil" ? "perfil" : "preferencias"}
          {...settingsProps}
        />
      )}

      {showCoachDesktopShell && !coachDesktop1024 && (
        <CoachMobileDrawer {...mobileDrawerProps} darkMode={calendarProps?.dark} />
      )}

      {tab === "scanner" && !esAlumno && (
        <div className="min-w-0 max-w-full">
          <ScannerRutina {...scannerProps} />
        </div>
      )}
    </>
  );
}
