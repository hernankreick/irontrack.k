# Videotutorial del alumno · Etapa 2 (preproducción) · revisión 5

Estado: **revisión 3 aprobada** (estética, resolución 1080×1920, subtítulos e indicadores de toque). El video definitivo **no** se produjo: espera la aprobación y el merge de las dos correcciones de la app (abajo).
Este proyecto no modificó la app, Supabase ni Vercel. Las correcciones van en ramas y PR propios, sin merge.

## Cambios de la revisión 5 (escena 12: descarga directa del PDF)

El dueño validó en su iPhone (Safari) la descarga directa del PDF del PR [#199](https://github.com/hernankreick/irontrack.k/pull/199): archivo PDF real, menú Compartir nativo, «Guardar en Archivos», contenido y diseño aprobados. Solo cambia el guion de la escena 12; el video definitivo **no** se generó.

| Elemento | Antes | Ahora |
|---|---|---|
| Narración | Tocá Descargar rutina: se abre para imprimir. En iPhone, compartila o guardala en Archivos; en Android, elegí Guardar como PDF. | Tocá Descargar PDF y, en Compartir, elegí Guardar en Archivos o mandala por WhatsApp. Para imprimirla, tocá Imprimir rutina. |
| Subtítulo | «Descargar rutina» la abre para imprimir. iPhone: Compartir o Archivos. Android: «Guardar como PDF». | «Descargar PDF» → Compartir → «Guardar en Archivos» (o WhatsApp). En papel: «Imprimir rutina». |
| Qué se ve | Toque en «Descargar rutina»; pestaña para imprimir; placa iPhone/Android. | Toque en «Descargar PDF»; hoja Compartir con «Guardar en Archivos»; el PDF abierto; se señala «Imprimir rutina» (sin tocarlo). |
| Duración | 9,7 s de voz máxima | Igual (voz sintética 9,56 s). Total del video: **121,3 s**, el aprobado. Las demás escenas varían ±0,1 s por la nueva síntesis, sin cambiar el total. |

Para la etapa 3 (después del merge de #199, con autorización):
- `capture.mjs` (`pdf`): tocar «Descargar PDF» en lugar de «Descargar rutina» y capturar el PDF generado (sus páginas se rasterizan a imagen para el plano «el PDF abierto»).
- La hoja **Compartir** es del sistema (iOS/Android) y Chromium no la muestra. **Decisión del dueño:** grabación real en su iPhone (Compartir → «Guardar en Archivos» → PDF abierto), con la demo de datos ficticios. Instrucciones: [`guion/GRABACION-IPHONE-ESCENA12.md`](guion/GRABACION-IPHONE-ESCENA12.md). Reemplaza la placa de impresión de `compose.py` (`placa_pdf`).
- Escena 9 (descanso): se recaptura sin cambios de guion cuando se fusione #200 (el «Próximo:» corregido sale de la app).
- **Preparado (ensayo de captura con main + #199 + #200, datos ficticios):**
  - `capture.mjs` (`pdf`): toca «Descargar PDF» con Compartir simulado (como en el iPhone), guarda el PDF que entrega la app (`IronTrack_Fuerza-Bloque-1_Martina-Demo_4-semanas.pdf`, 3 páginas, PDF válido) y, cuando el aviso desaparece, señala «Imprimir rutina» sin tocarlo.
  - Escena 9: el ensayo ya muestra «Próximo: Sentadilla con barra · serie 2 de 4».
  - `compose.py`: la placa de la escena 12 explica el flujo nuevo (Compartir → «Guardar en Archivos»; en papel, «Imprimir rutina»). Es el respaldo si no llega la grabación del iPhone. Ya no usa la pestaña de impresión como imagen.
  - Pendiente: insertar la grabación del iPhone desde el evento `pdf` (cuando llegue el archivo) y la captura definitiva de las escenas 9 y 12 (tras el merge de #200).

## Cambios de la revisión 4

| Pedido | Qué se hizo |
|---|---|
| Nueva apertura | Narración y subtítulo: «Bienvenido a IronTrack. En dos minutos te enseño cómo registrar tus entrenamientos.» Toma elegida con Whisper (5,95 s; «IronTrack» se pronuncia «Airon Trac»). |
| Cierre | Sin cambios: «Y ahora sí: ¡a entrenar!» |
| Duración | **121,3 s** (la apertura nueva suma 1,5 s). Sigue en torno a los dos minutos. |
| Narración propia | Se conserva: [`guion/NARRACION.md`](guion/NARRACION.md) actualizado con la nueva apertura (`00-intro`). |
| Estética, 1080×1920, subtítulos, toques | Sin cambios respecto de la revisión 3. |
| Muestra | [`entregables/etapa2/muestra-apertura-cierre.mp4`](entregables/etapa2/muestra-apertura-cierre.mp4) (9,1 s, 1080×1920): apertura nueva y cierre con la voz ald. No es el video definitivo. |
| Subtítulo de la apertura | La frase de bienvenida ahora se subtitula (accesibilidad sin sonido), en dos páginas sobre la franja inferior: «Bienvenido a IronTrack.» y «En 2 minutos te enseño cómo registrar tus entrenamientos.» |
| Duración aprobada | 121,3 s (aprobada por el dueño). |

### Correcciones de la app (fuera de este proyecto)

| Problema | PR | Demo (Preview, datos ficticios, sin login) | Escenas a recapturar tras el merge |
|---|---|---|---|
| PDF: aviso falso de «ventana bloqueada» y descarga extra del `.html` | [#199](https://github.com/hernankreick/irontrack.k/pull/199) · rama `fix/pdf-rutina-ventana` | `/demo/pdf-rutina.html` | 12 (Rutina en PDF): «Descargar PDF» → Compartir → «Guardar en Archivos» (validado por el dueño en iPhone; guion actualizado en la revisión 5) |
| Descanso: «Próximo:» mostraba el ejercicio siguiente aunque quedaran series | [#200](https://github.com/hernankreick/irontrack.k/pull/200) · rama `fix/descanso-proximo` | `/demo/descanso-proximo.html` | 9 (Descanso): «Próximo: Sentadilla con barra · serie 2 de 4» |

El resto del trabajo audiovisual queda intacto. Después del merge, solo se vuelven a capturar las escenas 9 y 12 y se arma el video definitivo (etapa 3).

## Cambios de la revisión 3 (devolución de la prueba de 25 s, 8,5/10)

| # | Pedido | Qué se hizo |
|---|---|---|
| 1 | Mantener diseño, colores, logo, toques y numeración | Sin cambios de línea estética |
| 2 | Mostrar cómo modificar el peso con los controles reales | La app precarga el último peso (58 kg en los datos ficticios) y se ajusta con **dos toques reales de «+»** (1 kg por toque) hasta 60. Lo verifica `validar.mjs` |
| 3 | Mantener 7 repeticiones con 8 indicadas | Igual |
| 4 | No incentivar «Saltar descanso» | Nueva narración: «Descansá el tiempo que indicó tu entrenador: el descanso también es entrenamiento. Saltar descanso, solo si tu entrenador te lo indica.» El botón se **señala sin tocarlo** y el temporizador corre completo (acelerado y rotulado) |
| 5 | Confirmación, «Sets de hoy» y avance | Primer plano de «Serie guardada ✓» mientras dura el aviso real (~2 s). Al terminar la pausa, anillos en «Sets de hoy ✓ 60kg × 7» y «SET 2 de 4» |
| 6 | «Próximo: Peso muerto rumano» | **Inconsistencia real de la app**: muestra el siguiente ejercicio aunque falten 3 series del actual. Documentada en [`PENDIENTES-UI.md`](PENDIENTES-UI.md) #8 (con causa en el código) y verificada en `validar.mjs`. No se tocó la app |
| 7 | Nitidez / 512 × 910 | El archivo que se genera y se publica es **1080×1920 real** (H.264 High 4.0). 512×910 es la **vista previa comprimida** del chat. La página de revisión sirve el archivo original, byte a byte (mismo tamaño). Prueba: `cuadro-1080x1920-sin-comprimir.png`, un cuadro sin comprimir de la prueba |
| 8 | Subtítulos | Más cortos, como máximo 2 líneas por página, a 50 px, sobre una franja oscura propia |
| 9 | Daniela descartada; guion rioplatense | Voz ald; el guion conserva el voseo («tocá», «descansá», «ajustalo»). Para un acento rioplatense real: grabación propia con `guion/NARRACION.md` |
| 10 | Apertura y cierre | Apertura animada con el isotipo real (`public/isotipo-onboarding.png`), la marca y «Tutorial para alumnos». Cierre aparte con isotipo, «¡A entrenar!», la marca y «¿Dudas? Escribile a tu entrenador por el chat.» |

La prueba ahora dura **51 s**: apertura, pasos 6 a 9 y cierre. Supera los 20–30 s porque incluye el ajuste de peso, la pausa completa y la apertura y el cierre que pediste revisar.
Video completo estimado en la revisión 3: 119,8 s (en la revisión 4: 121,3 s, por la apertura nueva).

## Cambios de la revisión 2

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
| `prueba-registro-descanso.mp4` | Prueba de 51 s a 1080×1920: apertura → peso con «+» → 7 repeticiones → «Serie guardada ✓» → descanso completo → «Sets de hoy» y serie 2 → cierre |
| `cuadro-1080x1920-sin-comprimir.png` | Un cuadro de la prueba sin comprimir, para comprobar la resolución real |
| `muestra-voz-ald-es_MX.mp4` | Muestra de voz ald con el guion nuevo, 16 s |
| `validacion.json` | `validar.mjs`: 38/38 |

---

## 1. Storyboard

Duración total: **2:01.3** (121.3 s, con apertura y cierre). Anillo azul = botón o dato resaltado; círculo blanco = toque.

| # | Tiempo | Rótulo | En pantalla |
|---|---|---|---|
| 0 | 0:00.0–0:06.5 | IronTrack · Tutorial | Apertura: isotipo real de IronTrack, marca, «Tutorial para alumnos» |
| 1 | 0:06.5–0:12.1 | Paso 1 · Entrar | Email y contraseña de demo, INGRESAR, «Ver rutina completa» |
| 2 | 0:12.1–0:18.9 | Paso 2 · Semana y día | «Esta semana · 1 de 3 días · Semana 2/4» y «Hoy toca · Día 2» |
| 3 | 0:18.9–0:29.0 | Paso 3 · Qué te pide tu entrenador | Toque en Día 2; primer plano de «4×8 · 60kg · 1m30s» |
| 4 | 0:29.0–0:35.4 | Paso 4 · Notas del entrenador | Nota del ejercicio y nota general (a todo el ancho) |
| 5 | 0:35.4–0:40.0 | Paso 5 · Video del ejercicio | ▶ → clip de demostración propio (rotulado) |
| 6 | 0:40.0–0:54.2 | Paso 6 · Lo que hiciste de verdad | EMPEZAR; primer plano de lo indicado; PESO precargado 58 (último) → dos toques reales de «+» → 60 |
| 7 | 0:54.2–1:01.2 | Paso 7 · Repeticiones hechas | Se toca «7» (pedían 8) |
| 8 | 1:01.2–1:08.2 | Paso 8 · Confirmar la serie | REGISTRAR SET 1 → primer plano de «Serie guardada ✓» mientras dura |
| 9 | 1:08.2–1:23.3 | Paso 9 · Descanso | Descanso completo (acelerado y rotulado); «Saltar descanso» señalado sin tocarlo; al terminar, «Sets de hoy ✓ 60kg × 7» y «SET 2 de 4» |
| 10 | 1:23.3–1:31.3 | Paso 10 · Terminar | Series restantes (acelerado), FINALIZAR ENTRENAMIENTO, resumen |
| 11 | 1:31.3–1:40.0 | Paso 11 · Tu progreso | «2 de 3 días completados», Día 2 ✓; «Último», «🏆 PR» |
| 12 | 1:40.0–1:50.2 | Paso 12 · Rutina en PDF | «Descargar PDF» → hoja Compartir → «Guardar en Archivos»; el PDF abierto; «Imprimir rutina» señalado (se recaptura tras el merge de #199) |
| 13 | 1:50.2–1:58.8 | Paso 13 · ¿Te equivocaste? | Chat con el entrenador |
| 14 | 1:58.8–2:01.3 | Cierre | Isotipo, «¡A entrenar!», marca, «¿Dudas? Escribile a tu entrenador por el chat.» |

## 2. Guion

Fuente única: `guion/guion.mjs`. Para grabar en persona: [`guion/NARRACION.md`](guion/NARRACION.md). Subtítulos: ≤ 2 líneas por página, sobre franja oscura propia, debajo de la app.

| # | Narración | Subtítulo |
|---|---|---|
| 0 | Bienvenido a IronTrack. En dos minutos te enseño cómo registrar tus entrenamientos. | Bienvenido a IronTrack. En 2 minutos te enseño cómo registrar tus entrenamientos. |
| 1 | Entrá con tu correo y la contraseña que te dio tu entrenador. | Entrá con tu email y la contraseña que te dio tu entrenador. |
| 2 | Arriba, ves la semana activa, cuántos días completaste, y qué día te toca hoy. | Arriba: la semana activa, los días completados y el día de hoy. |
| 3 | Tocá el día para ver los ejercicios. Cuatro por ocho son cuatro series de ocho repeticiones. Al lado, el peso y la pausa. | Tocá el día. 4×8 = 4 series de 8 repeticiones. Al lado, el peso y la pausa. |
| 4 | Leé las notas de tu entrenador: la general arriba, y la de cada ejercicio, debajo. | Leé las notas: la general arriba y la de cada ejercicio, debajo. |
| 5 | Con este botón ves el video del ejercicio. | (igual) |
| 6 | Tocá el botón Empezar. En la parte de arriba, lo que te pidió tu entrenador. Abajo, el peso de tu última vez: si hoy usaste otro, ajustalo con más o menos, un kilo por toque. | Arriba: lo indicado. Abajo: tu último peso. ¿Hoy usaste otro? Ajustalo con + o −, 1 kg por toque. |
| 7 | Después marcá las repeticiones que hiciste. Si te pedían ocho y llegaste a siete, elegí siete. | Marcá las repeticiones hechas: si eran 8 y llegaste a 7, elegí 7. |
| 8 | Tocá Registrar set, y esperá el aviso Serie guardada: confirma que quedó registrada. | Tocá «Registrar set» y esperá el aviso «Serie guardada ✓». |
| 9 | Descansá el tiempo que indicó tu entrenador: el descanso también es entrenamiento. Saltar descanso, solo si tu entrenador te lo indica. Después, tu serie queda en Sets de hoy, y pasás a la serie dos. | Descansá lo que indicó tu entrenador: el descanso también es entrenamiento. «Saltar descanso», solo si tu entrenador lo indica. Tu serie queda en «Sets de hoy» y pasás a la serie 2. |
| 10 | Repetí en cada serie. Al terminar, tocá Finalizar entrenamiento, y mirá tu resumen. | Repetí en cada serie. Al final, «Finalizar entrenamiento» y mirá tu resumen. |
| 11 | El día queda completo y la semana suma tu avance. En cada ejercicio ves tu última marca y tu récord. | El día queda completo. En cada ejercicio ves tu última marca y tu récord. |
| 12 | Tocá Descargar PDF y, en Compartir, elegí Guardar en Archivos o mandala por WhatsApp. Para imprimirla, tocá Imprimir rutina. | «Descargar PDF» → Compartir → «Guardar en Archivos» (o WhatsApp). En papel: «Imprimir rutina». |
| 13 | Una serie registrada no se puede editar. Si te equivocaste, avisale a tu entrenador por el chat. | Una serie registrada no se edita. Si te equivocaste, avisale a tu entrenador por el chat. |
| 14 | Y ahora sí: ¡a entrenar! | (sin subtítulo) |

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
- **Backend simulado fiel** (`validar.mjs`, **38/38** en la revisión 3; se agregaron: peso precargado 58, «+» dos veces → 60, «Próximo» real del descanso y serie 2 de 4 al terminar la pausa sin saltarla):
  - **Acceso:** contraseña incorrecta rechazada y demo aceptada.
  - **Registro:** «Serie guardada ✓», fila en `progreso` con la semana guardada, sin cola local; id duplicado → 409/23505.
  - **Persistencia y cierre:** la serie persiste tras recargar; 7 series y la sesión quedan con semana 2 / día 2; el plan pasa a «2 de 3».
  - **Contraste:** si el servidor devuelve `[]` o 503, la app avisa «pendiente de sincronizar» y deja la serie en la cola `it_pq:*`.
- **Aislamiento** en todas las corridas: 0 conexiones externas, 0 errores de página o consola, 0 peticiones no soportadas.
- **Archivos:** H.264 High nivel 4.0, yuv420p, 1080×1920, 30 fps, AAC-LC 48 kHz, `faststart`, −16 LUFS. La prueba dura 51,0 s y pesa 6,8 MB (apta para WhatsApp).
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
- Hoja Compartir del sistema y «Guardar en Archivos» (iPhone: validado por el dueño en Safari; Android: pendiente). Ver el [diagnóstico del PDF](../docs/diagnosticos/pdf-descarga/DIAGNOSTICO.md).
- Reproducción y envío del MP4 por WhatsApp.

## 5. Problema del PDF (independiente del video)

Diagnóstico y solución propuesta: [`docs/diagnosticos/pdf-descarga/DIAGNOSTICO.md`](../docs/diagnosticos/pdf-descarga/DIAGNOSTICO.md). Solución final en el PR [#199](https://github.com/hernankreick/irontrack.k/pull/199): «Descargar PDF» genera un PDF real en el dispositivo y abre Compartir; «Imprimir rutina» conserva la impresión. Validado por el dueño en iPhone. La escena 12 se vuelve a capturar después del merge.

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
