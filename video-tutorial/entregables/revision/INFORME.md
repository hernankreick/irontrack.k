# Revisión del videotutorial: informe

Rama `claude/inspiring-edison-u6gq9h`, solo producción audiovisual. No se tocaron la app, `main`, Supabase ni Production.

## 1. Errores encontrados y corregidos (revisión cuadro a cuadro, 2 cuadros por segundo)

| Momento (versión anterior) | Error | Corrección |
|---|---|---|
| 0:07–0:10 | Pantalla de acceso chica y poco legible | La tarjeta de acceso entra en primer plano desde el inicio (campos, botón y aviso legibles) |
| 0:11–0:12 | «Ver rutina completa» chico y sin resaltar | La cámara va a la hoja «Hoy toca» y se resalta «Ver rutina completa» antes del toque |
| 0:24, 0:43–0:45 | El recuadro de «4×8 60kg 1m30s» ocupaba toda la fila (espacio vacío) | El recuadro se ajusta al contenido visible del elemento (texto y controles), calculado en el DOM |
| 0:21 | El recuadro de la fila del ejercicio abarcaba también la nota | Recuadro solo sobre «Sentadilla con barra» y «4×8 60kg 1m30s» |
| 0:36–0:37 | Botón ▶ y nombre cortados en el borde | Encuadre de la fila completa del ejercicio con margen |
| 0:41, 1:04 | El punto de toque quedaba sobre la pantalla siguiente | El indicador se borra en el mismo cuadro en que el elemento tocado desaparece o se mueve |
| 1:07 | Recuadro vacío cuando se iba el aviso «Serie guardada» | El recuadro sigue al aviso real y se oculta con él |
| Al registrar | Recuadro un instante sobre el botón ya tapado por el descanso | El recuadro se quita antes del toque |
| Inicio de cada escena | Alejamiento a pantalla entera y vuelta a acercar (parpadeo de zoom) | Cada escena arranca con la cámara donde terminó la anterior |
| 1:26 | Resumen a mitad de la transición | La cámara espera a que el resumen termine de aparecer; se resalta el bloque de métricas |
| 1:33–1:35 | Recuadro sobre el encabezado (vacío): la tarjeta buscada no existía después de finalizar | Se resaltan «Plan de la semana · 3 días · 2 completados» y el Día 2 con su tilde |
| Escena 11 | La voz decía «última marca y récord», que no se veía en pantalla | Texto nuevo: «El día queda completo, y el plan de la semana suma tu avance.» |
| 1:46–1:49 | Recuadro sobre «Imprimir rutina» | Se eliminó: solo se resalta «Descargar PDF» |
| 0:53–0:54, 1:46–1:50 | Tiempos muertos | Escenas 11 y 12 más cortas; cada escena termina al terminar su narración (+0,6 s) |
| 1:51–1:55 | Chat chico e ilegible | Primer plano del panel apenas se abre, del campo mientras se escribe y del mensaje enviado |
| Fin del aviso «Serie guardada» | El recuadro quedaba vacío mientras el aviso se desvanecía | El recuadro tiene en cuenta la opacidad heredada y se va con el aviso |
| Escenas 9 y 10 | Rótulo «» Acelerado» chico | Píldora grande centrada «Tiempo acelerado» con el símbolo de avance rápido dibujado (sin emoji) |

**Cómo se calculan ahora recuadros y toques.** Cada recuadro se dibuja dentro de la página y sigue al elemento real (`getBoundingClientRect` en cada cuadro). La cámara del video recorta esa misma captura, así que el recuadro queda alineado con cualquier zoom o desplazamiento. Si el elemento desaparece, el recuadro se oculta: nunca señala un hueco. Los toques son toques reales en el centro del elemento (Playwright), y el indicador se dibuja en el punto exacto del evento táctil.

## 2. Escena 5: video real de YouTube de «Sentadilla con barra»

- En la app, el ejercicio está asociado a `https://www.youtube.com/watch?v=bEv6CCg2BC8` (`lib/exerciseStaticData.js`, id `sq`).
- **Restricción técnica.** En este entorno, `www.youtube.com` y los servidores de video de YouTube (`*.googlevideo.com`) están bloqueados por la red. No se pudo abrir el reproductor, verificar que el contenido sea una sentadilla con barra ni grabar el fragmento.
- **Restricción de derechos.** No se pudo ver la licencia del video. Con la licencia estándar de YouTube, grabarlo dentro de un MP4 que se redistribuye necesita permiso del autor, salvo que el canal sea tuyo o el video tenga licencia Creative Commons BY.
- **Qué se hizo.** Según lo pedido, no se sustituyó por otro recurso. La escena muestra el botón ▶ real, resaltado, sin abrir el reproductor. Ya no aparece la figura animada genérica.
- **Para incorporarlo hace falta:**
  1. que confirmes que el video es tuyo, que tenés permiso del autor o que tiene licencia CC BY;
  2. que permitas en la configuración del entorno los hosts `www.youtube.com`, `i.ytimg.com` y los de video de Google (`*.googlevideo.com` solo se puede agregar desde Settings, porque es un comodín).
  
  Con eso se graba el toque en ▶, la apertura del reproductor y unos segundos del ejercicio, sin modificar la app ni la base.

## 3. Voz

Elegiste la voz B (ver `voces.md`). Con ella se generó la narración completa: 3 a 8 tomas por frase, elegidas con Whisper, y un ritmo de 156 a 169 palabras por minuto. Después se volvió a capturar el video con las duraciones reales y se compuso la versión final, que está en `entregables/final/`. La placa de cierre incluye la atribución que pide la licencia CC BY-SA 4.0 de la referencia.
