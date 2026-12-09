# Videotutorial del alumno · Etapa 2 (preproducción) · revisión 2

Estado: **esperando la aprobación audiovisual del dueño y la resolución del problema del PDF** antes de la etapa 3. El video completo **no** se produjo.
No se modificó la app, Supabase ni Vercel. No hubo merge ni PR.

## Cambios de la revisión 2 (pedidos por el dueño)

- **Voz:** daniela **descartada** por la licencia. La voz pasa a ser **ald (es_MX)**, con licencia verificada (§3). Hay un guion aparte para grabar la voz en persona: [`guion/NARRACION.md`](guion/NARRACION.md).
- **Nitidez de los zooms:** la captura de video ahora sigue a la cámara. Cada cuadro captura solo la zona que se ve, a la escala exacta de salida, así que los zooms son 1:1 en lugar de una captura ×2 ampliada hasta ×3,3.
- **Legibilidad:**
  - Primer plano de «4×8 · 60kg · 1m30s» (series × repeticiones, peso y pausa) en las escenas 3 y 6. Los zooms de peso y repeticiones se mantienen.
  - La nota general (escena 4) se encuadra a todo el ancho, sin cortar el encabezado.
- **Se mantienen:**
  - los indicadores táctiles (círculo blanco y onda);
  - el rótulo «» Acelerado» en el descanso y en las series restantes;
  - solo funciones reales (sin historial; el clip del ejercicio es propio y está rotulado).
- **Subtítulos:** van en una franja propia debajo de la ventana de la app (y ≥ 1662 px; la ventana termina en y = 1636 px). Nunca tapan la interfaz.
- **Duración:** 118,7 s con ald. El ritmo de lectura no cambió (lentitud 1,0; antes 1,12). Se acortaron 6 frases y bajó la duración mínima de 4 escenas para seguir dentro de 90–120 s.

Entregables, visibles en el iPhone sin iniciar sesión en IronTrack, en [`entregables/etapa2/`](entregables/etapa2/):

| Archivo | Qué es |
|---|---|
| `hoja-contactos-1.jpg`, `hoja-contactos-2.jpg` | Hoja de contactos numerada: escenas 0–6 y 7–13, con rótulo, tiempo y subtítulo |
| `escenas/escena-00.jpg` … `escena-13.jpg` | Cada escena a 1080×1920, tal como se verá |
| `prueba-registro-descanso.mp4` | Prueba de 25 s: repeticiones → «Registrar set» → «Serie guardada ✓» → descanso (acelerado) → «Sets de hoy» |
| `muestra-voz-ald-es_MX.mp4` | Muestra de voz ald, 20 s |
| `validacion.json` | `validar.mjs`: 34/34 |

---

## 1. Storyboard

Duración total: **1:58.7** (118,7 s). Anillo azul = botón o dato resaltado; círculo blanco = toque.

| # | Tiempo | Rótulo | En pantalla (interfaz real, datos ficticios) | Cámara |
|---|---|---|---|---|
| 0 | 0:00.0–0:04.6 | IronTrack · Tutorial | Placa de apertura | Fija |
| 1 | 0:04.6–0:10.1 | Paso 1 · Entrar | Email y contraseña de demo, INGRESAR, «Ver rutina completa» | Campos y botón; luego completa |
| 2 | 0:10.1–0:17.1 | Paso 2 · Semana y día | «Esta semana · 1 de 3 días completados · Semana 2/4» y «Hoy toca · Día 2» | Cada tarjeta |
| 3 | 0:17.1–0:28.1 | Paso 3 · Qué te pide tu entrenador | Toque en Día 2; fila del ejercicio; **primer plano de «4×8 · 60kg · 1m30s»** | Fila, luego la línea indicada |
| 4 | 0:28.1–0:34.6 | Paso 4 · Notas del entrenador | Nota del ejercicio y nota general | Nota; general a todo el ancho |
| 5 | 0:34.6–0:39.6 | Paso 5 · Video del ejercicio | ▶ → reproductor con **clip de demostración propio** (rotulado) | Botón; reproductor |
| 6 | 0:39.6–0:55.3 | Paso 6 · Lo que hiciste de verdad | EMPEZAR; **primer plano de lo indicado**; campo PESO con el último peso (57,5) → se escribe 60 | Indicación; indicación + PESO; PESO |
| 7 | 0:55.3–1:02.3 | Paso 7 · Repeticiones hechas | Se toca «7» (la indicación era 8) | Repeticiones |
| 8 | 1:02.3–1:10.3 | Paso 8 · Confirmar la serie | REGISTRAR SET 1 → «Serie guardada ✓» | Botón; aviso |
| 9 | 1:10.3–1:20.3 | Paso 9 · Descanso | Cuenta regresiva real **acelerada y rotulada**, «Saltar descanso», «Sets de hoy · ✓ 60kg × 7» | Temporizador; lista |
| 10 | 1:20.3–1:29.3 | Paso 10 · Terminar | Series restantes (acelerado, rotulado), FINALIZAR ENTRENAMIENTO, resumen | Botón; resumen |
| 11 | 1:29.3–1:37.9 | Paso 11 · Tu progreso | «2 de 3 días completados», Día 2 ✓; «Último: 60kg × 7», «🏆 PR» | Tarjeta; día |
| 12 | 1:37.9–1:48.9 | Paso 12 · Rutina en PDF | «Descargar rutina» → rutina para imprimir; placa de texto iPhone/Android | **Se vuelve a capturar tras corregir el PDF** |
| 13 | 1:48.9–1:58.7 | Paso 13 · ¿Te equivocaste? | Chat con el entrenador → «¡A entrenar!» | Panel del chat |

## 2. Guion

Fuente única: `guion/guion.mjs`. Versión para grabar en persona, con tiempos máximos por escena: [`guion/NARRACION.md`](guion/NARRACION.md). 237 palabras.

| # | Narración | Subtítulo |
|---|---|---|
| 0 | ¡Hola! En dos minutos te muestro cómo entrenar con IronTrack. | (igual) |
| 1 | Entrá con tu correo y la contraseña que te dio tu entrenador. | Entrá con tu correo (email) y la contraseña que te dio tu entrenador. |
| 2 | Arriba, ves la semana activa, cuántos días completaste, y qué día te toca hoy. | (igual, sin comas de pausa) |
| 3 | Tocá el día para ver los ejercicios. Cuatro por ocho son cuatro series de ocho repeticiones. Al lado, el peso indicado y la pausa. | Tocá el día para ver los ejercicios. 4×8 = 4 series de 8 repeticiones. Al lado: el peso indicado y la pausa. |
| 4 | Leé las notas de tu entrenador: la general arriba, y la de cada ejercicio, debajo. | (igual) |
| 5 | Con este botón ves el video del ejercicio. | (igual) |
| 6 | Tocá el botón Empezar. En la parte de arriba, lo que te pidió tu entrenador. Abajo, lo que hiciste de verdad. La app sugiere tu último peso: si usaste otro, escribilo. | Arriba: lo que te pidió tu entrenador. Abajo: lo que hiciste. La app sugiere tu último peso: si usaste otro, escribilo. |
| 7 | Después marcá las repeticiones que hiciste. Si te pedían ocho y llegaste a siete, elegí siete. | Marcá las repeticiones que hiciste. Si te pedían 8 y llegaste a 7, elegí 7. |
| 8 | Revisá los datos y tocá Registrar set. El aviso Serie guardada confirma que quedó registrada. | Revisá y tocá «Registrar set». El aviso «Serie guardada ✓» confirma que quedó registrada. |
| 9 | Empieza el descanso indicado. Si estás listo antes, tocá Saltar descanso. Tu serie queda tildada en Sets de hoy. | Empieza el descanso indicado. ¿Listo antes? «Saltar descanso». Tu serie queda tildada en «Sets de hoy». |
| 10 | Repetí en cada serie. Al terminar, tocá Finalizar entrenamiento, y mirá tu resumen. | Repetí en cada serie. Al terminar, tocá «Finalizar entrenamiento» y mirá tu resumen. |
| 11 | El día queda completo y la semana suma tu avance. En cada ejercicio ves tu última marca y tu récord. | (igual) |
| 12 | Tocá Descargar rutina: se abre lista para imprimir. En iPhone, compartila o guardala en Archivos; en Android, elegí Guardar como PDF. | Tocá «Descargar rutina»: se abre lista para imprimir. iPhone: compartila o guardala en Archivos. Android: «Guardar como PDF». |
| 13 | Una serie registrada no se puede editar. Si te equivocaste, avisale a tu entrenador por el chat. ¡A entrenar! | (igual) |

## 3. Voz

**Daniela (es_AR) descartada.** El modelo se ajustó a partir de la voz inglesa `lessac`, cuyos datos son de uso no comercial («This data is released under a license for non-commercial use only»).

**Ald (es_MX): licencia verificada** (copias en [`voz/licencias/`](voz/licencias/)):

| Eslabón | Licencia | Fuente |
|---|---|---|
| Datos de la voz (Aldo, 535 audios, 1:33 h) | **Unlicense** (dominio público), sin acceso restringido | Ficha del conjunto `rmcpantoja/Ald_Mexican_Spanish_speech_dataset` en Hugging Face |
| Modelo base `rdh` (nl_BE) | **CC0 1.0**; «Trained from scratch», sin otra voz detrás | Model card de `rdh` en `rhasspy/piper-voices` |
| Repositorio de voces de Piper | MIT | `rhasspy/piper-voices` |
| Programa Piper | GPL-3.0 (no se aplica al audio que genera) | |

Conclusión: no hay restricciones conocidas para el uso comercial del audio generado con ald. No es asesoramiento legal: si el video se usa en publicidad paga, conviene que lo revise quien asesore a la marca.

**Calidad (medida con Whisper «small»):**
- Se corrigieron con grafías solo para la síntesis («IronTrack» → «Airon Trac») y con frases reformuladas: «IronTrack», «email» (ahora «correo») y «Tocá Empezar / Arriba».
- Piper varía un poco en cada toma: para las escenas 0, 2 y 6 se generaron 5 tomas y se eligió la que Whisper entiende mejor (`voz/elegir_tomas.py`).
- Queda una limitación: el voseo suena con acento mexicano. Whisper transcribe «toca» por «tocá». Se entiende, pero no suena rioplatense.

**Alternativa recomendada si querés acento rioplatense:** grabarla vos con el iPhone siguiendo `guion/NARRACION.md`. Hay un archivo por escena (`06-peso.m4a`, etc.); la composición ya los acepta tal cual y normaliza el volumen.

## 4. Validación técnica

### Aprobadas
- **Backend simulado fiel** (`validar.mjs`, **34/34**, vuelto a correr en esta revisión):
  - **Acceso:** contraseña incorrecta rechazada y demo aceptada.
  - **Registro:** «Serie guardada ✓», fila en `progreso` con la semana guardada, sin cola local; id duplicado → 409/23505.
  - **Persistencia y cierre:** la serie persiste tras recargar; 7 series y la sesión quedan con semana 2 / día 2; el plan pasa a «2 de 3».
  - **Contraste:** si el servidor devuelve `[]` o 503, la app avisa «pendiente de sincronizar» y deja la serie en la cola `it_pq:*`.
- **Aislamiento** en todas las corridas: 0 conexiones externas, 0 errores de página o consola, 0 peticiones no soportadas.
- **Archivos:** H.264 High nivel 4.0, yuv420p, 1080×1920, 30 fps, AAC-LC 48 kHz, `faststart`, −16 LUFS. La prueba dura 25,0 s y pesa 3,6 MB (apta para WhatsApp).
- **Nitidez:** la ventana del video se compone a 1:1 (cada cuadro se captura a la escala de salida). La cadencia de captura es de ~14,5 cuadros/s; el movimiento de cámara se calcula a 30 cuadros/s.
- **Push:** `27efb85` y `a29ecca` están en `claude/inspiring-edison-u6gq9h`.
  - Vercel creó un despliegue para ese commit de la rama (estado «Deployment has completed»).
  - `main` sigue en `4e4fe0e` (verificado con `git ls-remote`): Production no recibió cambios.
  - No pude ver el entorno exacto del despliegue: el hook del proyecto bloquea la API de deployments.

### Fallidas
- Ninguna pendiente. Corregidas en esta revisión:
  - el encuadre de la escena 4, que cortaba el encabezado;
  - el título largo de la escena 3 en la hoja de contactos;
  - el rótulo de la voz en la hoja.

### No ejecutadas
- Video completo (por instrucción).
- Prueba en iPhone y Android reales (no hay dispositivos en este entorno).
- WebKit: no está instalado aquí (sí en el CI).

### Limitaciones del entorno
- Chromium emulando un teléfono de 390×844, no Safari real.
- Descanso y series restantes acelerados y rotulados.
- El clip del ejercicio es propio, no el de cada entrenador.

### Requieren dispositivo físico
- Menú de impresión y compartir (iPhone) y «Guardar como PDF» (Android). Ver el [diagnóstico del PDF](../docs/diagnosticos/pdf-descarga/DIAGNOSTICO.md).
- Reproducción y envío del MP4 por WhatsApp.

## 5. Problema del PDF (independiente del video)

Diagnóstico y solución propuesta: [`docs/diagnosticos/pdf-descarga/DIAGNOSTICO.md`](../docs/diagnosticos/pdf-descarga/DIAGNOSTICO.md). No se implementó nada. La escena 12 se vuelve a capturar cuando el fix esté publicado.

## 6. Archivos de esta revisión

Modificados:
- `guion/guion.mjs`: frases acortadas y duraciones mínimas.
- `voz/tts.py`: ald por defecto, lentitud 1,0, pausa entre frases de 0,25 s y grafías de pronunciación.
- `capture.mjs`: captura que sigue a la cámara, primer plano de lo indicado y encuadre de la nota.
- `compose/compose.py`: recorte por cuadro, rótulo de la voz, títulos largos en la hoja, sin fundido en la miniatura 13 y voz grabada `.m4a`.
- `ETAPA2.md`, `README.md`.
- `entregables/etapa2/*`: regenerados. Se quitó la muestra de daniela.

Creados:
- `guion/NARRACION.md` y `guion/narracion-md.mjs`;
- `voz/elegir_tomas.py`;
- `voz/licencias/*` (fichas de ald, rdh, el conjunto de datos ald y daniela);
- `docs/diagnosticos/pdf-descarga/DIAGNOSTICO.md` y `repro.mjs`.

Ningún archivo de la app (`App.jsx`, `components/`, `lib/`), de Supabase ni de Vercel.
