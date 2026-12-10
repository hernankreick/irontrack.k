# Videotutorial del alumno · Etapa 3 (producción) · versión preliminar

Estado: **corte completo preliminar, con subtítulos y sin narración**. Falta la voz definitiva y la grabación del iPhone para la escena 12. Este proyecto no modificó la app, Supabase ni Vercel.

## Base

- App: **main 1a8e26e** (#199 «Descargar PDF» y #200 «Próximo:» con cierre automático del descanso, ambos fusionados por el dueño). CI de main: test-and-build, qa-demo Chromium y WebKit en verde; Vercel: despliegue completado.
- Datos ficticios (alumna «Martina Demo»), backend simulado, sin Supabase ni login real. Captura: 0 pedidos externos y 0 errores.

## Entregables (`entregables/etapa3/`)

| Archivo | Qué es |
|---|---|
| `IronTrack-tutorial-alumno-preliminar-sin-voz.mp4` | Video completo: 121,6 s, 1080×1920, H.264 High 4.0, 30 fps, AAC (pista en silencio), faststart, 16,8 MB |
| `IronTrack-tutorial-alumno.srt` | 23 subtítulos: los mismos textos y tiempos que los grabados en el video (`compose.py srt`) |
| `index.html` | Página de entrega (video, guion por escena, grabación del iPhone, SRT, informe de calidad); se genera con `entregables/pagina-etapa3.mjs` |
| `calidad.json`, `tiempos.json` | Informe de calidad y tiempos reales de cada escena en el video |
| `hoja-contactos-1.jpg`, `hoja-contactos-2.jpg` | Un cuadro por escena |

Guion para grabar la voz: [`guion/NARRACION.md`](guion/NARRACION.md). Grabación del iPhone: [`guion/GRABACION-IPHONE-ESCENA12.md`](guion/GRABACION-IPHONE-ESCENA12.md).

## Cambios de esta etapa

- **Escena 9** recapturada con el temporizador definitivo: «Próximo: Sentadilla con barra · serie 2 de 4», «Saltar descanso» señalado sin tocarlo, cierre automático en 0:00, «Sets de hoy» y «SET 2 de 4».
- **Escena 12** recapturada con «Descargar PDF» (la app generó un PDF válido de 3 páginas). Placa provisoria hasta insertar la grabación del iPhone (1:42.6–1:50.6).
- **Escena 10:** la captura de las series restantes dura 16,1 s reales. `compose.py` comprime solo los tramos rotulados «» Acelerado» para que la escena dure lo aprobado (8 s). El video y el SRT usan la misma regla (`tramo_salida`).
- **Sin emojis** en subtítulos, placas, rótulos ni guion: se quitó el ✓ del subtítulo «Serie guardada».
- `compose.py`: modo `srt`, y `--app` para rotular la versión de la app en la hoja de contactos.
- Duración: 121,6 s (aprobada 121,3 s; +0,3 s por los tiempos reales de la captura).

## Comandos

```bash
node video-tutorial/capture.mjs --dist $S/dist --out $S/video --modo video --duraciones $S/narr/duraciones.json
python3 video-tutorial/compose/compose.py srt --captura $S/video --duraciones $S/narr/duraciones.json --out tutorial.srt
python3 video-tutorial/compose/compose.py video --captura $S/video --narracion <carpeta vacía o con la voz> \
  --duraciones $S/narr/duraciones.json --cierre --out tutorial.mp4
node video-tutorial/entregables/pagina-etapa3.mjs video-tutorial/entregables/etapa3/calidad.json
```

## Observaciones

- La app muestra sus propios emojis (trofeo del PR, tilde de «Día completado esta semana», íconos del chat y su botón flotante). No se tocaron: cambiarlos sería un cambio funcional de la app.
- El aviso «¡Pausa lista!» de la app queda fuera del encuadre al cerrarse el descanso.
- Pendiente: voz definitiva, grabación del iPhone (escena 12), video final y su prueba en un iPhone real.
