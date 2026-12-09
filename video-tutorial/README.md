# Videotutorial del alumno: entorno de producción aislado

Herramientas para grabar la **interfaz real** de IronTrack con **datos ficticios**, sin Supabase, sin login real y sin red externa.
No forma parte de la app: nada de esta carpeta se importa desde `App.jsx`, `components/` ni `lib/`, y el build de Vite no la incluye.

Estado y entregables de la etapa 2: [`ETAPA2.md`](ETAPA2.md). Problemas de interfaz detectados (no corregidos): [`PENDIENTES-UI.md`](PENDIENTES-UI.md).

## Cómo funciona

| Pieza | Archivo | Qué hace |
|---|---|---|
| Datos ficticios | `harness/datos.mjs` | Alumna «Martina Demo», entrenador «Coach IronTrack», rutina «Fuerza · Bloque 1» (semana activa 2, 3 días), historial de la semana 1, notas y chat. Fecha fija: 9/12/2026 10:00 (Buenos Aires). |
| Backend simulado | `harness/backend.mjs` | PostgREST + Auth de Supabase en memoria: filtros `eq/neq/in/is/gt/gte/lt/lte/or`, orden, límites, `HEAD` con `content-range`, `POST` que devuelve la fila insertada (201), upsert, `409/23505` ante id duplicado, `PATCH`, `DELETE`. Solo acepta la contraseña de demo. Lo no soportado queda registrado (no se inventan respuestas). |
| Navegador | `harness/browser.mjs` | Contexto móvil 390×844 (táctil, tema oscuro, es-AR). Todas las peticiones se interceptan: el host ficticio `mock-sb.invalid` va al backend simulado, las fuentes de Google se sirven desde paquetes locales, YouTube se reemplaza por un clip propio (`assets/`), y **cualquier otro host se bloquea y se registra**. Reloj de la página controlado. Inyecta los toques (círculo blanco) y los resaltados (anillo azul). |
| Guion | `guion/guion.mjs` | 14 escenas: rótulo, duración mínima, narración y subtítulo. |
| Captura | `capture.mjs` | Recorre las escenas en la app: fotos 1170×2532 (hoja de contactos) o video con cámara que sigue (cada cuadro captura solo la zona visible a la escala de salida, ~14 fps) con la cámara (zoom) y los eventos de cada escena. |
| Voz | `voz/tts.py`, `voz/elegir_tomas.py` | Narración con Piper (CPU, sin conexión), voz `es_MX-ald-medium` (licencias en `voz/licencias/`). Elección de la toma más inteligible con Whisper. Para grabar en persona: `guion/NARRACION.md`. |
| Composición | `compose/compose.py` | Pillow + FFmpeg: hoja de contactos, video 1080×1920 H.264/AAC (iPhone y WhatsApp) y muestras de voz. |
| Validación | `validar.mjs` | Comprueba que el backend simulado se comporta como el real (34 comprobaciones). |

## Preparación (Linux, una vez)

```bash
S=/ruta/de/trabajo   # fuera del repo
# 1) Copia Linux de la app (si node_modules del repo es de Windows) y build apuntando al host ficticio
git archive HEAD | (mkdir -p $S/app && tar -x -C $S/app) && (cd $S/app && npm ci)
(cd $S/app && VITE_SUPABASE_URL=https://mock-sb.invalid VITE_SUPABASE_ANON_KEY=mock-anon-key \
  node node_modules/vite/bin/vite.js build --outDir $S/dist)
# 2) Fuentes locales (VT_TOOLS): @fontsource inter, dm-sans, barlow-condensed, bebas-neue, dm-mono
mkdir -p $S/vt-tools && (cd $S/vt-tools && npm i @fontsource/inter @fontsource/dm-sans @fontsource/barlow-condensed @fontsource/bebas-neue @fontsource/dm-mono)
#    y TTF para Pillow en $S/vt-tools/ttf (fonttools + brotli: woff2 -> ttf)
# 3) Voz: venv con piper-tts; modelos .onnx + .onnx.json de huggingface.co/rhasspy/piper-voices en $S/voices
python3 -m venv $S/venv && $S/venv/bin/pip install piper-tts
```

Playwright no es dependencia: se usa el del entorno (`PLAYWRIGHT_MODULE`). Requiere FFmpeg y Pillow.

## Comandos

```bash
export VT_TOOLS=$S/vt-tools VT_PIPER=$S/venv/bin/piper VT_VOICES=$S/voices
node video-tutorial/validar.mjs --dist $S/dist --out $S/validacion.json            # fidelidad del backend
python3 video-tutorial/voz/tts.py --out $S/narr                                      # narración por escena + duraciones.json
python3 video-tutorial/voz/elegir_tomas.py --narracion $S/narr --escenas intro,semana,peso   # mejor toma (faster-whisper)
node video-tutorial/guion/narracion-md.mjs $S/narr/duraciones.json                  # guion para grabar en persona
node video-tutorial/capture.mjs --dist $S/dist --out $S/fotos --duraciones $S/narr/duraciones.json
python3 video-tutorial/compose/compose.py hoja --captura $S/fotos --out $S/hoja --duraciones $S/narr/duraciones.json
node video-tutorial/capture.mjs --dist $S/dist --out $S/video --modo video --escenas 7,8,9 --duraciones $S/narr/duraciones.json
python3 video-tutorial/compose/compose.py video --captura $S/video --narracion $S/narr --escenas 7,8,9 --out $S/prueba.mp4
```

## Garantías de aislamiento

- La app solo conoce `https://mock-sb.invalid` (dominio reservado `.invalid`, no resuelve en internet).
- Cada corrida informa `externas`, `erroresPagina`, `erroresConsola` y `noSoportado`; deben quedar vacías.
- Contraseña de demo: solo existe en el backend simulado. No se usan credenciales ni datos reales.
