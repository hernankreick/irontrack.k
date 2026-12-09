# Videotutorial oficial para alumnos de IronTrack — Propuesta (etapa 1)

> Estado: **propuesta para aprobar**. No se generó el video final, no se modificó la app, Supabase ni Vercel, y no se usaron datos reales.
> Base auditada: `main` en `4e4fe0e` (PR #197).

---

## 1. Resumen ejecutivo

* **Es factible con herramientas gratuitas, sin GPU y sin tocar producción.** Ya lo probé: compilé la app **real** apuntando a un host ficticio (`mock-sb.invalid`, el mismo mecanismo que `npm run qa:ui`), la abrí como alumno en Chromium móvil (390×844, táctil) y entré a un entrenamiento, cargué un peso y disparé el temporizador. No hubo errores de página y la única petición externa fue a Google Fonts, que quedó bloqueada (capturas en `evidencia/`).
* **Pipeline recomendado:** Playwright (captura de la interfaz real con datos ficticios) + **FFmpeg** (zooms, resaltados, subtítulos, mezcla y exportación). **No recomiendo Remotion:** su licencia es gratuita solo para personas y empresas chicas, y FFmpeg alcanza.
* **Voz:** Piper TTS con la voz rioplatense `es_AR-daniela-high` (gratis, offline, corre en CPU). **Hoy el entorno bloquea la descarga del modelo** (huggingface.co responde 403 en el proxy) → hace falta una decisión (ver §7).
* **Hay dos hallazgos que cambian el contenido** (ver §2.2): el alumno **no tiene pantalla de historial/progreso**, y el «PDF» abre un documento imprimible que se guarda o comparte con el menú nativo del celular, que no se puede capturar.

---

## 2. Auditoría del flujo del alumno

### 2.1 Mapa de funcionalidades (todo verificado en el código)

| # | Contenido pedido | Qué existe realmente | Componente / ubicación | Textos reales en pantalla |
|---|---|---|---|---|
| 1 | Acceder a la rutina | Inicio de sesión con email y contraseña (la asigna el entrenador). Después se abre directamente el **Plan**, que es la única sección del alumno (no hay barra inferior). | `components/auth/LoginForm.jsx`, `App.jsx` (~L3195), `lib/appShellLayoutSelectors.js` (`tabs2` = solo «PLAN») | «EMAIL», «CONTRASEÑA», «INGRESAR» (pantalla real, `App.jsx` ~L3100–3243; *corregido en la etapa 2*: `LoginForm.jsx` no es la pantalla que ve el alumno) |
| 2 | Semana activa y día | Tarjeta **ESTA SEMANA** (Semana N/total, «X de Y días completados», %, «Hoy: Día N») + tarjeta **HOY TOCA** (Semana · Día · min · ejercicios) con botón **EMPEZAR**. Cabecera: «HOY TOCA DÍA N». | `StudentWeeklyProgressCard`, `CurrentWorkoutHero`, `AlumnoPlanHeaderDayLabel` | «ESTA SEMANA», «Semana 2/4», «HOY TOCA», «EMPEZAR» |
| 3 | Prescripción | **Plan de la semana**: tarjeta por día (número, «HOY», «N ejercicios · ~min», «x/y»). Al tocarla se despliegan **ENTRADA EN CALOR** y **BLOQUE PRINCIPAL** con `series×reps`, kg y pausa ⏱ de la semana activa. En el entrenamiento: chip `4×8`, kg y ⏱. | `WeeklyPlanDayCard`, `StudentPlanExerciseRows`, `WorkoutExercisePanel` | «Plan de la semana», «4×8 · 60kg · ⏱ 1m30s» |
| 4 | Notas del entrenador | Dos tipos: **«Nota de tu entrenador»** (nota general, arriba del plan; tabla `notas`) y **«Nota del entrenador»** por ejercicio y por semana (en el plan y durante el entrenamiento). | `App.jsx` L3916, `ExerciseWeekNote.jsx` | «NOTA DE TU ENTRENADOR», «NOTA DEL ENTRENADOR» |
| 5 | Videos | Botón ▶ en cada ejercicio (plan y entrenamiento); abre `VideoModal` con YouTube embebido. Si no hay video, el botón aparece deshabilitado. | `ExerciseVideoPlayButton`, `components/ui/VideoModal.jsx` | aria: «Ver video del ejercicio» |
| 6 | Pesos y reps | Peso: botones **−/+** (tocar ±1 kg, mantener ±5 kg) o escribirlo. Reps: «pastillas» (rango prescrito ±2) que se deslizan. Opcional: «▼ Pausa · Nota · RPE». | `WorkoutExercisePanel.jsx` | «PESO», «Tocá ±1 kg · mantené ±5 kg», «REPS», «← deslizá para cambiar reps →» |
| 7 | Confirmar series | Botón **REGISTRAR SET N** (→ «LISTO» ✓) **o** deslizar la tarjeta del set hacia la izquierda. Indicador «SET 1 de 3», la lista de sets de hoy y el avance automático al ejercicio siguiente. | `WorkoutExercisePanel`, `WorkoutTodaySetsList` | «SET 1 de 3», «REGISTRAR SET 1», «LISTO» |
| 8 | Temporizador | Al registrar un set se abre a pantalla completa **DESCANSO** con un aro de cuenta regresiva, «RESTANTE», «Próximo: …» y **Saltar descanso →**. Usa la pausa prescrita. | `components/workout/RestTimer.jsx`, `AlumnoRestTimerBar` | «DESCANSO», «RESTANTE», «Saltar descanso →» |
| 9 | Completar sesión | **FINALIZAR ENTRENAMIENTO** → «GUARDANDO…» → **Resumen de la sesión** (duración, ejercicios, volumen total, nuevos PR, racha) con **COMPARTIR / GUARDAR IMAGEN** y «Cerrar». | `WorkoutFinishSection`, `WorkoutSessionSummary`, `SessionSummaryStatsPanel` | «Resumen de la sesión», «Volumen total», «Nuevos PR», «Racha actual» |
| 10 | Historial y progreso | **No hay pantalla de historial para el alumno** (ver 2.2). Lo que sí ve: la tarjeta ESTA SEMANA (días y %), los días con ✓ y «x/y», «Último: 57,5 kg × 8» y «🏆 PR 60kg» en cada ejercicio, la racha y el resumen de la sesión. | `StudentHistoryAccess.jsx` (comentario L5: «NO se monta en App.jsx») | — |
| 11 | PDF | Botón **DESCARGAR RUTINA (PDF)** («Lleva tu plan a donde quieras») al final del plan. En el celular abre una pestaña con el plan imprimible (todas las semanas) y lanza `window.print()`; desde ahí se guarda como PDF o se comparte con el menú del sistema. Aviso: «Abierto en una pestaña. Ahí podés imprimir o compartir sin tapar la app.» | `RoutinePdfDownloadButton`, `lib/routinePdfExport.js` | «DESCARGAR RUTINA (PDF)» |
| 12 | Chat | Botón flotante 💬 abajo a la derecha (se oculta durante el entrenamiento) → panel **«Chat con Entrenador»** con «Escribí un mensaje...» y enviar. Insignia de mensajes no leídos. | `ChatFlotante.jsx`, `Chat.jsx` | «Chat con Entrenador», «Escribí un mensaje...» |

### 2.2 Hallazgos que afectan el guion

1. **Historial (punto 10):** por una decisión de producto, el alumno solo tiene el Plan. `StudentHistoryAccess`, `StudentProgressSection` y `LibraryAlumno` existen, pero no se muestran al alumno. **Propuesta:** el punto 10 muestra solo lo que el alumno ve hoy (avance semanal, días completados, última marca, PR y racha) y la narración **no promete una pantalla de historial**. Si se quiere mostrar un historial completo, antes hay que habilitarlo en la app (otro PR, fuera de este alcance).
2. **PDF (punto 11):** no es una descarga directa de un `.pdf`: se abre un documento imprimible y el alumno usa «Imprimir/Compartir → Guardar como PDF / WhatsApp» de su celular. Ese menú es del sistema operativo y **no se puede capturar en Chromium**. **Propuesta:** mostrar el toque en el botón, el aviso real y el documento generado (renderizado con el mismo HTML de la app), y explicar el paso nativo con una placa de texto, **sin dibujar una interfaz de iOS inventada**.
3. **Videos (punto 5):** el modal real incrusta YouTube (red externa). **Propuesta:** capturar el modal real y servir en su lugar un clip local de demostración (ver §7, decisión C).
4. **Detalles visibles que conviene conocer** (no se corrigen en esta etapa): el botón del chat mide 40×40 px y en 390 px tapa el «0/1» de la primera tarjeta de día (se ve en `evidencia/01-plan.png`); la ayuda del login dice «Usa el email y contrasena que te dio tu entrenador» sin tilde (*corregido en la etapa 2*: el rótulo real es «CONTRASEÑA» y el botón «INGRESAR»); `App.jsx` (~L4062) tiene un `console.log('DEBUG completedDays…')` dentro del render de cada día. Los anoto por si querés abrir PR aparte.

---

## 3. Datos ficticios propuestos

Todo es inventado y se sirve desde memoria (dominio `.invalid`, IDs sintéticos). No se usa ninguna fila real.

* **Alumna:** «Martina Demo» (`martina@demo.invalid`). **Entrenador:** «Coach IronTrack».
* **Rutina:** «Fuerza · Bloque 1»: 4 semanas, 3 días, **Semana 2 activa**, Día 1 ya completado → hoy toca el **Día 2**.
* **Día 2:** Entrada en calor (Movilidad de cadera 2×10; Puente de glúteos 2×12) y Bloque principal: Sentadilla 4×8 · 60 kg · ⏱ 1:30 (nota: «Bajá controlado, 3 segundos»), Press banca con mancuernas 3×10 · 20 kg · ⏱ 1:00, Remo con barra 3×10 · 40 kg · ⏱ 1:00.
* **Nota general:** «¡Gran semana! Hoy priorizá la técnica antes que el peso.»
* **Historial previo (semana 1):** Sentadilla 57,5 kg × 8 → se ve «Último» y el PR al superarlo con 60 kg.
* **Chat:** dos mensajes previos del entrenador y uno que escribe la alumna durante el video.
* Reloj fijo (`page.clock`) a las 10:00 → saludo «BUENOS DÍAS» y fechas coherentes.

---

## 4. Storyboard (≈ 111 s; los tiempos finales se ajustan a la duración real de la narración)

Lienzo 1080×1920, fondo de marca `#0B1220`. Banda superior con el logotipo y el chip «Paso N · tema»; en el centro, la pantalla del celular (≈1540 px de alto, bordes redondeados), con zooms a ancho completo en los detalles; abajo, los subtítulos dentro de la zona segura de WhatsApp e Instagram.

| # | Tiempo | Escena (pantalla real) | Acción / animación | Resaltado y zoom |
|---|---|---|---|---|
| 0 | 0:00–0:04 | Intro: ícono animado (`assets/lottie/irontrack-app-icon.json`) + IRON TRACK | Aparece el logotipo y el texto «Tutorial para alumnos» | — |
| 1 | 0:04–0:12 | Login → bienvenida → Plan | Se escriben el email y la contraseña ficticios; toque en INGRESAR; transición al Plan | Anillo sobre el botón; zoom suave de entrada al Plan |
| 2 | 0:12–0:21 | Plan (arriba) | Pausa sobre ESTA SEMANA y luego sobre HOY TOCA | Zoom 1,4× a «Semana 2/4 · 1 de 3 días» → zoom a «HOY TOCA DÍA 2» |
| 3 | 0:21–0:32 | Plan de la semana | Desplazamiento; toque en la tarjeta «Día 2»; se despliegan ENTRADA EN CALOR y BLOQUE PRINCIPAL | Zoom a la fila «4×8 · 60kg · ⏱ 1m30s» con etiquetas animadas «series × reps», «peso», «pausa» |
| 4 | 0:32–0:39 | Notas | Subida a «Nota de tu entrenador»; luego la nota del ejercicio | Contorno pulsante azul (`#2563EB`) |
| 5 | 0:39–0:45 | Video | Toque en ▶ → modal de video (clip local) → cerrar | Anillo de toque en ▶ |
| 6 | 0:45–0:58 | Entrenamiento: PESO / REPS | Toque en EMPEZAR; dos toques en «+» (58 → 60 kg); toque en la pastilla «8» | Zoom al bloque PESO y luego a REPS; anillo en cada toque |
| 7 | 0:58–1:04 | Confirmar | Toque en REGISTRAR SET 1 → «LISTO ✓»; se insinúa el deslizamiento a la izquierda | Destello verde en el botón |
| 8 | 1:04–1:12 | DESCANSO | Cuenta regresiva real (avance rápido con el reloj simulado, rótulo «acelerado») → «Saltar descanso →» | Zoom al aro y luego al botón |
| 9 | 1:12–1:23 | Completar | Resto de los sets en *time-lapse* rotulado; FINALIZAR ENTRENAMIENTO → Resumen de la sesión | Zoom a «Volumen total», «Nuevos PR» y «Racha» |
| 10 | 1:23–1:32 | Progreso | Vuelta al Plan: ESTA SEMANA «2 de 3 · 67%», Día 2 ✓; inserto de «Último: 60 kg × 8 · 🏆 PR» | Contornos en el avance y en el ✓ |
| 11 | 1:32–1:40 | PDF | Desplazamiento al final; toque en DESCARGAR RUTINA (PDF); aviso real; vista del documento generado | Placa: «Compartir → Guardar como PDF o enviar por WhatsApp» |
| 12 | 1:40–1:47 | Chat | Toque en 💬 → «Chat con Entrenador»; se escribe y se envía un mensaje | Anillo en 💬 y en enviar |
| 13 | 1:47–1:51 | Cierre | Logotipo + «¡A entrenar!» | — |

Animaciones: el anillo de toque (círculo que se expande, 350 ms) se dibuja en la página durante la captura; los zooms son suaves (2–3 s, aceleración y frenado), y los resaltados son contornos redondeados que siguen la posición real de cada elemento, medida durante la captura.

---

## 5. Guion de narración (rioplatense, ≈ 265 palabras)

**0 · Intro**
«¡Bienvenido a IronTrack! En dos minutos te muestro cómo entrenar con la app.»

**1 · Acceso**
«Entrá con el email y la contraseña que te dio tu entrenador. Vas directo a tu plan.»

**2 · Semana y día**
«Arriba ves en qué semana estás y cuántos días completaste. La tarjeta "Hoy toca" te dice qué día entrenar.»

**3 · Prescripción**
«Tocá el día para ver los ejercicios. Cada uno indica series por repeticiones, el peso y la pausa. Por ejemplo: cuatro series de ocho, con sesenta kilos y un minuto y medio de descanso.»

**4 · Notas**
«Leé siempre las notas de tu entrenador: la general está arriba y las de cada ejercicio, justo debajo.»

**5 · Video**
«Con el botón de reproducir ves cómo se hace el ejercicio.»

**6 · Registrar**
«Tocá "Empezar". En cada serie cargá el peso que usaste: con más y menos sumás o restás un kilo, o lo escribís. Después elegí las repeticiones que hiciste.»

**7 · Confirmar**
«Tocá "Registrar set" para confirmar la serie. También podés deslizar la tarjeta hacia la izquierda.»

**8 · Descanso**
«Arranca el descanso con la pausa indicada. Si estás listo antes, tocá "Saltar descanso".»

**9 · Completar**
«Cuando termines todos los ejercicios, tocá "Finalizar entrenamiento" y mirá tu resumen: duración, volumen y nuevos récords.»

**10 · Progreso**
«Tu avance queda guardado: la semana suma el día completado y, en cada ejercicio, ves tu última marca y tu récord.»

**11 · PDF**
«Al final del plan, "Descargar rutina" abre tu plan listo para guardarlo como PDF o compartirlo desde tu celular.»

**12 · Chat**
«¿Tenés dudas? Escribile a tu entrenador por el chat.»

**13 · Cierre**
«¡Listo! Ahora sí: a entrenar.»

Los subtítulos usan el mismo texto, cortado en líneas de hasta unos 32 caracteres y 2 líneas, sincronizados con el audio de cada escena. También se entregará un `.srt` aparte.

---

## 6. Estrategia técnica

### 6.1 Aislamiento (sin producción)
* Copia Linux del repo en una carpeta temporal (los `node_modules` del repo son de Windows: Vite falla por `@rollup/rollup-linux-x64-gnu`).
* Build con `VITE_SUPABASE_URL=https://mock-sb.invalid` y una clave ficticia, igual que `qa:ui`. **No se modifica ningún archivo de la app.**
* Playwright intercepta **todas** las peticiones: responde `mock-sb.invalid` con los datos ficticios, aborta cualquier otro host y deja registro. Una captura con peticiones externas inesperadas se considera fallida.
* Backend simulado específico del video (no reemplaza los fixtures de QA):
  * `/auth/v1/token` devuelve una sesión falsa para el login ficticio;
  * **los POST devuelven las filas insertadas**: en la prueba, el mock de QA responde `[]` y la app mostró «1 serie pendiente de sincronizar» y «Guardado localmente, pendiente de sincronizar». El video tiene que mostrar el flujo confirmado;
  * tablas `rutinas`, `sesiones`, `progreso`, `notas`, `mensajes` y `alumnos` con los datos del §3.
* Fuentes: DM Sans y Barlow Condensed se piden a Google Fonts (bloqueado). Se sirven localmente desde paquetes `@fontsource` instalados solo en la copia temporal. Inter ya está instalada.
* YouTube: la URL del iframe se redirige a una página local que reproduce el clip de demostración.

### 6.2 Captura (Playwright + Chromium, CPU)
* Viewport 390×844, `isMobile`, `hasTouch`, `deviceScaleFactor: 3` (1170×2532, como un iPhone 14), tema oscuro (el predeterminado de la app).
* Las animaciones (temporizador, ✓, transiciones) se graban con un *screencast* de CDP (cuadros con marca de tiempo → 30 fps constantes); las tomas fijas, con capturas PNG.
* Script por escenas (`capture.mjs`): cada escena guarda sus cuadros y un JSON con las posiciones de los elementos a resaltar y los momentos de cada toque, para que la edición sea exacta y reproducible.
* Toques: `page.tap()` real sobre los elementos (los mismos *handlers* que en el celular) + el anillo visual inyectado. El deslizamiento del set se simula con eventos táctiles por CDP (solo Chromium).
* Reloj controlado con `page.clock` (hora fija y avance del descanso sin esperar 90 s reales).

### 6.3 Edición y exportación (solo FFmpeg)
* Placas de intro, cierre y textos: HTML con la identidad de IronTrack renderizado a PNG con Playwright (Lottie con `lottie-web` para el ícono animado).
* Composición en FFmpeg: fondo, pantalla con bordes redondeados (máscara), zooms con `crop`/`scale` y fotogramas clave suavizados, contornos como superposiciones PNG y subtítulos `.ass` estilizados (Inter Bold, blanco con sombra y caja `#0B1220CC`).
* Audio: narración por escena → `loudnorm` (−16 LUFS) → AAC. Sin música por defecto (opcional: una pista CC0 que elijas).
* **Exportación compatible con iPhone y WhatsApp:** H.264 High, nivel 4.0, `yuv420p`, 1080×1920, 30 fps, CRF ≈ 20 con `maxrate` 6 Mb/s, AAC-LC 48 kHz 160 kb/s y `-movflags +faststart`. Objetivo: **< 16 MB** (≈ 12–14 MB para 110 s).
* Entregables: `irontrack-tutorial-alumno.mp4` (subtítulos incrustados), el `.srt`, la miniatura PNG 1080×1920 y los scripts para regenerar el video cuando cambie la interfaz.

### 6.4 QA del video (automatizado)
`ffprobe` (códec, perfil, nivel, resolución, fps, duración 90–120 s, pista de audio), hoja de contactos con 1 cuadro cada 2 s para revisarla, control de que los subtítulos no salgan de la zona segura, registro de peticiones externas vacío y búsqueda en los fixtures de cualquier dato que no sea `.invalid`/ficticio.

### 6.5 Dónde viviría el código
Propuesta: una carpeta nueva `video-tutorial/` (scripts, fixtures, guion, estilos), **fuera del build de Vite y sin tocar `components/`, `lib/`, `App.jsx` ni la configuración**. Los MP4 no se versionan (se entregan como archivo). Commit y push solo a `claude/inspiring-edison-u6gq9h` y **solo si lo aprobás**; sin PR salvo que lo pidas.

---

## 7. Limitaciones y decisiones que necesito

| | Limitación | Propuesta |
|---|---|---|
| A | **Voz.** Piper `es_AR-daniela-high` es la mejor opción gratuita, offline y rioplatense, pero el proxy bloquea huggingface.co. Hay que revisar la licencia del modelo antes de un uso «oficial». | Opciones: (1) habilitar el host huggingface.co en el entorno (te lo pido con la aprobación correspondiente); (2) que subas vos el modelo; (3) que grabes la voz con tu celular usando este guion (la mejor calidad; yo sincronizo). Descarto edge-tts (servicio no oficial de Microsoft, con términos de uso poco claros) y espeak-ng (calidad robótica). |
| B | **Historial (punto 10):** no existe para el alumno. | Mostrar solo lo que ve hoy (escena 10), sin prometer un historial. |
| C | **Videos de YouTube:** son externos y de terceros. | Clip local de demostración dentro del modal real. Si tenés un video propio de IronTrack (por ejemplo, una sentadilla), mejor. |
| D | **PDF y compartir:** el menú nativo de imprimir/compartir no se puede capturar. | Placa de texto explicativa, sin simular una interfaz de iOS. |
| E | **No es un iPhone real:** Chromium emulado (sin barra de Safari, sin área segura real ni teclado virtual). | Se oculta el teclado; el video muestra la app «a pantalla completa» como PWA. No se presenta como captura de Safari. |
| F | **Tiempo real:** un descanso de 90 s o una sesión completa no entran en 2 min. | Reloj simulado y *time-lapse* rotulado como «acelerado». |
| G | **Vigencia:** el video refleja `main` en `4e4fe0e`. | Scripts reproducibles para regenerarlo. |
| H | **Duración:** con los 12 puntos queda en ≈ 110 s. | Si la voz final es más lenta, recorto primero el chat (12) y después la intro. |

---

## 8. Próximos pasos si aprobás

1. Resolver A, B y C.
2. Crear `video-tutorial/` con los fixtures, el backend simulado y la captura por escenas → te envío una **hoja de contactos** (sin audio) para validar las tomas.
3. Generar la narración y los subtítulos → **borrador del MP4** para revisar.
4. Ajustes (máximo 2 rondas) → entrega final (MP4, SRT, miniatura y scripts).

Evidencia de factibilidad: `evidencia/01-plan.png`, `02-workout.png` y `03-rest.png` (app real, datos ficticios, 390 px, Chromium).
