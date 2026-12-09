# Videotutorial del alumno · Etapa 2 (preproducción)

Estado: **esperando la aprobación del dueño** de las capturas, la voz y la prueba de video. El video completo **no** se produjo.
No se modificó la app, Supabase ni Vercel. No hubo merge, ni PR, ni push.

Entregables (se ven en el iPhone sin iniciar sesión en IronTrack: son imágenes y MP4 comunes) en [`entregables/etapa2/`](entregables/etapa2/):

| Archivo | Qué es |
|---|---|
| `hoja-contactos-1.jpg`, `hoja-contactos-2.jpg` | Hoja de contactos numerada: escenas 0–6 y 7–13, con rótulo, tiempo y subtítulo |
| `escenas/escena-00.jpg` … `escena-13.jpg` | Cada escena a 1080×1920, tal como se verá en el video |
| `prueba-registro-descanso.mp4` | Prueba de video de 25 s: peso real → repeticiones → «Registrar set» → «Serie guardada ✓» → descanso → «Sets de hoy» |
| `muestra-voz-daniela-es_AR.mp4` | Muestra de voz A (rioplatense), 15,7 s |
| `muestra-voz-ald-es_MX.mp4` | Muestra de voz B (neutra, licencia libre), 20,5 s |
| `validacion.json` | Resultado de `validar.mjs` (34/34) |

---

## 1. Storyboard actualizado

Duración total estimada: **1:56.9** (116,9 s, con la voz daniela; dentro de 90–120 s).
Cámara: zoom suave (aceleración y frenado) sobre el elemento que se explica; anillo azul = botón o dato resaltado; círculo blanco = toque.

| # | Tiempo | Rótulo | En pantalla (interfaz real, datos ficticios) | Cámara y resaltados |
|---|---|---|---|---|
| 0 | 0:00.0–0:04.3 | IronTrack · Tutorial | Placa de apertura con logotipo | Fija |
| 1 | 0:04.3–0:10.8 | Paso 1 · Entrar | Login: se escriben email y contraseña de demo, toque en INGRESAR, hoja «Entrenamiento de hoy» → «Ver rutina completa» | Zoom a los campos y al botón; vuelve a pantalla completa |
| 2 | 0:10.8–0:17.8 | Paso 2 · Semana y día | Tarjeta «Esta semana · 1 de 3 días completados» y «Hoy toca · Semana 2 · Día 2» | Zoom a cada tarjeta con anillo |
| 3 | 0:17.8–0:29.8 | Paso 3 · Qué te pide tu entrenador | Toque en «Día 2»; fila «Sentadilla con barra · 4×8 · 60kg · ⏱ 1m30s» | Zoom a la fila |
| 4 | 0:29.8–0:36.8 | Paso 4 · Notas del entrenador | Nota del ejercicio («Bajá controlado, en 3 segundos…») y nota general («¡Gran semana, Martina!…») | Zoom a cada nota |
| 5 | 0:36.8–0:42.8 | Paso 5 · Video del ejercicio | Toque en ▶; se abre el reproductor con un **clip de demostración propio** (en la app real, el video de YouTube que cargó el entrenador) | Zoom al botón; ancho completo al reproductor |
| 6 | 0:42.8–0:54.8 | Paso 6 · Lo que hiciste de verdad | EMPEZAR; arriba la indicación «4×8 · 60kg · 1m30s», abajo el campo PESO con el **último peso registrado (57,5)**; se escribe 60 | Zoom a indicación + PESO; luego al campo |
| 7 | 0:54.8–1:01.8 | Paso 7 · Repeticiones hechas | Se toca «7» en REPS (la indicación era 8) | Zoom a la fila de repeticiones |
| 8 | 1:01.8–1:09.8 | Paso 8 · Confirmar la serie | Toque en «REGISTRAR SET 1» → aviso «Serie guardada ✓» | Zoom al botón y al aviso |
| 9 | 1:09.8–1:19.8 | Paso 9 · Descanso | DESCANSO · RESTANTE (cuenta regresiva real, **acelerada y rotulada «» Acelerado»**), «Próximo: Peso muerto rumano», «Saltar descanso →», luego «Sets de hoy · ✓ 60kg × 7» | Zoom al temporizador y a la lista |
| 10 | 1:19.8–1:28.8 | Paso 10 · Terminar | Resto de las series en cámara rápida (rotulada), FINALIZAR ENTRENAMIENTO, resumen (Duración, Ejercicios, Volumen, Nuevos PR) | Zoom al botón y al resumen |
| 11 | 1:28.8–1:36.8 | Paso 11 · Tu progreso | Plan: «2 de 3 días completados», Día 2 ✓ 2/2; en el ejercicio «Último: 60kg × 7» y «🏆 PR» | Zoom a la tarjeta y al día |
| 12 | 1:36.8–1:48.4 | Paso 12 · Rutina en PDF | Toque en «Descargar rutina»; la rutina lista para imprimir; placa de texto con el procedimiento de iPhone y de Android | Ancho completo; placa sin imitar pantallas del sistema |
| 13 | 1:48.4–1:56.9 | Paso 13 · ¿Te equivocaste? | Chat con el entrenador: se escribe «Me equivoqué: la serie 2 fue de 57,5 kg, no de 60.» → fundido a «¡A entrenar!» | Zoom al panel del chat |

Decisiones aplicadas: no se muestra historial (el alumno solo tiene la pestaña Plan); el video del ejercicio es un clip propio en el reproductor real; el PDF se explica con texto (sin inventar menús de iOS/Android); la corrección de una serie se explica como **no disponible** (la app no lo permite) y se deriva al chat.

## 2. Guion definitivo propuesto

Narración (voz) y subtítulo (versión corta para leer en el celular). 264 palabras.

| # | Narración | Subtítulo |
|---|---|---|
| 0 | ¡Hola! En dos minutos te muestro cómo entrenar con IronTrack. | (igual) |
| 1 | Entrá con el email y la contraseña que te dio tu entrenador. | (igual) |
| 2 | Arriba ves la semana activa, cuántos días completaste, y qué día te toca hoy. | Arriba ves la semana activa, cuántos días completaste y qué día te toca hoy. |
| 3 | Tocá el día para ver los ejercicios. Cuatro por ocho significa cuatro series de ocho repeticiones. Al lado, el peso indicado y la pausa entre series. | Tocá el día para ver los ejercicios. 4×8 = 4 series de 8 repeticiones. Al lado: el peso indicado y la pausa. |
| 4 | Leé las notas de tu entrenador: la general está arriba, y la de cada ejercicio, debajo. | Leé las notas de tu entrenador: la general arriba y la de cada ejercicio, debajo. |
| 5 | Con este botón ves el video del ejercicio. | (igual) |
| 6 | Tocá Empezar. Arriba está lo que te pidió tu entrenador. Abajo cargás lo que hiciste de verdad. La app te sugiere tu último peso: si usaste otro, tocá el número y escribilo. | Arriba: lo que te pidió tu entrenador. Abajo: lo que hiciste. Si usaste otro peso, tocá el número y escribilo. |
| 7 | Después marcá las repeticiones que hiciste. Si te pedían ocho y llegaste a siete, elegí siete. | Marcá las repeticiones que hiciste. Si te pedían 8 y llegaste a 7, elegí 7. |
| 8 | Revisá los datos y tocá Registrar set. El aviso Serie guardada confirma que quedó registrada. | Revisá y tocá «Registrar set». El aviso «Serie guardada ✓» confirma que quedó registrada. |
| 9 | Empieza el descanso, con la pausa indicada. Si estás listo antes, tocá Saltar descanso. Tu serie queda tildada en Sets de hoy. | Empieza el descanso con la pausa indicada. ¿Listo antes? «Saltar descanso». Tu serie queda tildada en «Sets de hoy». |
| 10 | Repetí lo mismo en cada serie. Al terminar todo, tocá Finalizar entrenamiento, y mirá tu resumen. | Repetí en cada serie. Al terminar, tocá «Finalizar entrenamiento» y mirá tu resumen. |
| 11 | En tu plan, el día queda completo y la semana suma tu avance. En cada ejercicio vas a ver tu última marca y tu récord. | El día queda completo y la semana suma tu avance. En cada ejercicio ves tu última marca y tu récord. |
| 12 | Para tener tu rutina en PDF, tocá Descargar rutina. Se abre lista para imprimir. Desde ese menú, en el iPhone compartila o guardala en Archivos, y en Android elegí Guardar como PDF. | Tocá «Descargar rutina»: se abre lista para imprimir. iPhone: compartila o guardala en Archivos. Android: «Guardar como PDF». |
| 13 | Una serie registrada no se puede editar. Si te equivocaste, avisale a tu entrenador por el chat. ¡Listo! A entrenar. | Una serie registrada no se puede editar. Si te equivocaste, avisale a tu entrenador por el chat. ¡A entrenar! |

Fuente única: `guion/guion.mjs` (captura, voz y subtítulos leen el mismo archivo).

## 3. Voz: evaluación y licencia

| | A · `es_AR-daniela-high` | B · `es_MX-ald-medium` |
|---|---|---|
| Acento | Rioplatense (voseo natural) | Mexicano neutro |
| Datos de la voz | OpenSLR 61 (Google), **CC BY-SA 4.0**: atribución y cita obligatorias | Unlicense (dominio público) |
| Modelo base | **Ajustado a partir de la voz inglesa `lessac`** (model card: «Finetuned from U.S. English lessac voice»). Los datos de lessac (Blizzard 2013, Lessac Technologies) dicen: «This data is released under a license for non-commercial use only» | `rdh` (CC0) |
| Uso comercial | **No confirmado**: el modelo deriva de datos de uso no comercial. No recomiendo usarla en un video comercial sin asesoramiento | Sí (sin restricciones conocidas) |
| Inteligibilidad (Whisper «small», muestra de 43 palabras) | ~6 palabras mal reconocidas: «Haría ves» (Arriba ves), «bochos» (de ocho), «cardás» (cargás), «por hiciste» (o hiciste) | ~3–4: acentos del voseo («tocar» por «tocá», «cambiado» por «cambialo») |
| Muestra | `muestra-voz-daniela-es_AR.mp4` | `muestra-voz-ald-es_MX.mp4` |

Piper (el programa) es GPL-3.0; el audio generado no queda bajo GPL. El repositorio de voces es MIT; cada voz tiene su propia licencia de datos.

**Recomendación:** si el video se usa con fines comerciales (por ejemplo, para vender el servicio), usar **B (ald)**, o grabar la narración con una voz propia (el guion ya está medido por escena). Si el uso es solo interno para tus alumnos y aceptás el riesgo, A suena más cercana. No hay voz rioplatense libre de restricciones en Piper.

## 4. Informe de validación técnica

### Aprobadas
- **Fidelidad del backend simulado** (`validar.mjs`, **34/34**):
  - Acceso: contraseña incorrecta rechazada; credenciales de demo aceptadas; sesión de alumna con id ficticio.
  - Registro: «Semana 2 · Día 2» y «1 de 3 días» en el plan. «Registrar set» → «Serie guardada ✓», sin «pendiente de sincronizar» y sin cola local (`it_pq:*`). Una fila en `progreso` con alumna, ejercicio, 60 kg × 7, **semana guardada** (índice 1 = Semana 2) y fecha de la demo.
  - Id duplicado → 409 / 23505, como PostgREST.
  - Persistencia: tras recargar, «Continuar entrenamiento» y la serie sigue en «Sets de hoy».
  - Fin: 7 series guardadas, sesión con `semana 2` y `dia_idx 1`, plan en «2 de 3 días completados».
  - Contraste: si el servidor devuelve `[]` o 503, la app **no** muestra «Serie guardada ✓», avisa «pendiente de sincronizar» y deja la serie en la cola local. Esto confirma que el aviso del video solo aparece cuando la serie quedó guardada de verdad.
- **Aislamiento** (todas las corridas): 0 conexiones externas, 0 errores de página, 0 errores de consola, 0 peticiones no soportadas.
- **Archivos de video** (ffprobe): H.264 High nivel 4.0, yuv420p, 1080×1920, 30 fps, AAC-LC 48 kHz estéreo, `faststart`; volumen normalizado a −16 LUFS. Prueba de video: 25,0 s y 3,0 MB, compatible con iPhone y WhatsApp (por debajo de 16 MB).
- **Duración**: 116,9 s estimados con la narración real por escena.

### Fallidas
- Ninguna pendiente. Durante el desarrollo fallaron y se corrigieron: el formato de respuesta del backend (ahora devuelve la fila insertada); filtros `or` y upsert; la cámara que recortaba elementos; el anillo que quedaba solo sin aviso; la miniatura de la escena 13 que tomaba el fundido de cierre.

### No ejecutadas
- **Video completo:** no se produjo, por instrucción.
- **Prueba en iPhone/Android reales:** no hay dispositivos en este entorno.
- **Impresión y «Guardar como PDF» del sistema:** se captura la pestaña que abre la app, no el menú del sistema operativo.

### Limitaciones del entorno
- Chromium emulando un teléfono de 390×844, no Safari real.
- El temporizador de descanso y las series restantes se muestran **acelerados** (reloj controlado) y el video lo rotula.
- Prueba de video capturada a ×2 (780×1688) y escalada: el texto se ve algo menos nítido en los zooms más cerrados. Las fotos de la hoja son a ×3.
- El clip del ejercicio es una animación propia, no el video que carga cada entrenador.

### Requieren dispositivo físico
- Menú de impresión y compartir de iPhone (Archivos, WhatsApp) y «Guardar como PDF» en Android: confirmar que la redacción de la escena 12 coincide con lo que ve el alumno.
- Que el MP4 se reproduzca y comparta bien desde WhatsApp en iPhone y Android.

## 5. Push del commit de la propuesta

El commit `27efb85` contiene solo `docs/videotutorial-alumno/PROPUESTA.md` y las 3 capturas de `evidencia/` (verificado con `git show --stat`).
**No se hizo el push.** No pude garantizar que no genere un despliegue de Preview en Vercel:
- `vercel.json` no tiene `git.deploymentEnabled` ni `ignoreCommand`. Si la integración de GitHub con Vercel está activa, un push a cualquier rama crea una **Preview** (Production no se toca).
- La consulta de despliegues por la API de GitHub quedó bloqueada por el hook del proyecto, y no busqué rodeos.

## 6. Archivos creados y modificados

Modificado:
- `docs/videotutorial-alumno/PROPUESTA.md`: corrección de los textos del login (CONTRASEÑA / INGRESAR).

Creados (todo dentro de `video-tutorial/`, fuera de la app):
- `README.md`, `ETAPA2.md`, `PENDIENTES-UI.md`
- `harness/datos.mjs`, `harness/backend.mjs`, `harness/browser.mjs`
- `assets/clip-demo.html`, `assets/clip-poster.svg`
- `guion/guion.mjs`
- `voz/tts.py`, `voz/muestra.txt`
- `capture.mjs`, `validar.mjs`
- `compose/compose.py`
- `entregables/etapa2/`: 2 hojas de contactos, 14 escenas, la prueba de video, 2 muestras de voz y `validacion.json`

Cambio de entorno (fuera del repo, autorizado para Hugging Face): hosts permitidos `huggingface.co`, `cdn-lfs.huggingface.co`, `cdn-lfs.hf.co`, `cas-bridge.xethub.hf.co`, `us.aws.cdn.hf.co`, `cas-server.xethub.hf.co` (modelos de voz), `www.openslr.org` y `www.cstr.ed.ac.uk` (para leer las licencias).
