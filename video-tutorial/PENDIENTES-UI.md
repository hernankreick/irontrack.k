# Pendientes de interfaz detectados durante el videotutorial

**No se corrigieron** (instrucción del dueño): se documentan como tareas independientes, cada una para un PR propio si se aprueba.

**En curso (autorizados por el dueño):** #1 → PR [#199](https://github.com/hernankreick/irontrack.k/pull/199) (`fix/pdf-rutina-ventana`) · #8 → PR [#200](https://github.com/hernankreick/irontrack.k/pull/200) (`fix/descanso-proximo`). Sin merge hasta la autorización del dueño.
Medidos en Chromium 390×844 con datos ficticios; confirmar en iPhone real lo que dependa del dispositivo.

| # | Problema | Dónde | Evidencia | Gravedad sugerida |
|---|---|---|---|---|
| 1 | **«Descargar rutina» informa un error que no ocurrió.** `window.open(url, "_blank", "noopener,noreferrer")` devuelve siempre `null` por especificación cuando se pasa `noopener`; la app lo interpreta como «ventana bloqueada», descarga además un archivo `.html` y muestra «Descarga iniciada (ventana emergente bloqueada)» mientras la pestaña sí se abrió. | Flujo «Descargar rutina» del alumno | Escena 12 (la pestaña de impresión se abre igual) | P2 (confunde; en iPhone puede dejar un `.html` suelto en Descargas) |
| 2 | Botón flotante del chat de 40×40 px (< 44 px) que tapa contenido: el «0/1» de la tarjeta de día y parte de notas. | Plan del alumno | `docs/videotutorial-alumno/evidencia/01-plan.png`, escena 13 | P2 |
| 3 | Resumen final: los recuadros se cortan a 390 px («2.88…», «Volumen t…»). | «Entrenamiento completado» | Escena 10 | P2 |
| 4 | Los avisos (toasts) se dibujan encima de los botones de la parte inferior mientras se muestran (~2 s). | Registro de series | Escena 8 | P2 (menor) |
| 5 | Ayuda del login sin tilde: «Usa el email y contrasena que te dio tu entrenador». | Pantalla de inicio de sesión | Escena 1 | Texto |
| 6 | `console.log('DEBUG completedDays…')` en el render de cada día (y otro cerca de la línea 2387). | `App.jsx` ~L4062 y ~L2387 | Consola del navegador | Limpieza |
| 8 | **«Próximo:» del descanso no sigue el flujo real.** Tras la serie 1 de 4 de la sentadilla, el descanso dice «Próximo: Peso muerto rumano», pero al terminar sigue la **serie 2 de 4 de la sentadilla**. Causa: `components/WorkoutScreen.jsx` pasa a `RestTimer` el siguiente **ejercicio** de la lista (`exercises[activeExIdx + 1]`) sin mirar si quedan series del actual. Esperado: «Próximo: Sentadilla con barra · serie 2 de 4» mientras queden series; el siguiente ejercicio solo tras la última serie. Verificado por `validar.mjs`. | Descanso | Prueba de video (escena 9) | P2 (confunde el orden) |
| 7 | El alumno **no puede corregir ni borrar** una serie ya registrada. El video lo explica y deriva al chat; si se quiere que el alumno corrija, es una decisión de producto (toca progreso y PRs). | Registro de series | Escena 13 | Decisión de producto |

Corrección a la auditoría de la etapa 1: el login real muestra «CONTRASEÑA» e «INGRESAR» (en `App.jsx`); `components/auth/LoginForm.jsx` («INICIAR SESION», «CONTRASENA») no es la pantalla que ve el alumno. Se actualizó `PROPUESTA.md`.
