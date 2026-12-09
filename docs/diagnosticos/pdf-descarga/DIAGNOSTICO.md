# Diagnóstico: «Descargar rutina» avisa «ventana emergente bloqueada» y descarga además un .html

Modo: **solo lectura**. No se modificó la aplicación. Independiente del proyecto del videotutorial.
Gravedad sugerida: **P2**. Los datos no corren riesgo, pero el alumno recibe un aviso falso y un archivo de más.

## Síntomas (reproducidos)

Al tocar «Descargar rutina» en un teléfono (o con ancho ≤ 768 px, o pantalla táctil):

1. Se abre una pestaña nueva con la rutina lista para imprimir. **Esto funciona.**
2. Igual se dispara la descarga de un archivo `IronTrack-<rutina>.html`. En la prueba headless, Chromium lo guardó con el nombre `download`.
3. Aparece el aviso «Descarga iniciada (ventana emergente bloqueada).», aunque la ventana no se bloqueó.

Reproducción automática con la app real, datos ficticios y sin red: [`repro.mjs`](repro.mjs). Resultado en Chromium (móvil 390×844):

| Observación | Valor |
|---|---|
| Llamada | `window.open(blob:…, "_blank", "noopener,noreferrer")` |
| Valor devuelto por `window.open` | **`null`** |
| Pestañas abiertas | **1** (título «Fuerza · Bloque 1 · Iron Track») |
| Descargas | **1** (además de la pestaña) |
| Aviso | «Descarga iniciada (ventana emergente bloqueada).» |
| Prueba de concepto sin `noopener` en los parámetros | `window.open` devuelve la ventana; `w.opener = null` funciona |
| Conexiones externas | ninguna |

WebKit (el motor de Safari) **no se ejecutó**: no está instalado en este entorno. El CI del proyecto sí lo instala (job `qa-demo`).

## Causa raíz

`lib/routinePdfExport.js`, función `exportRoutinePdfHtml` (rama móvil):

```js
var win = window.open(url, '_blank', 'noopener,noreferrer');
if (win) { /* aviso «Abierto en una pestaña…» */ }
else     { /* descarga <a download> + aviso «ventana emergente bloqueada» */ }
```

Según la especificación de HTML (*window open steps*), cuando los parámetros incluyen `noopener` o `noreferrer`, **`window.open` devuelve siempre `null`**, aunque la ventana se haya abierto. Chromium lo confirma (tabla de arriba); Safari y Firefox siguen la misma regla de la especificación (en Safari, confirmarlo en el dispositivo). Por eso `if (win)` nunca es verdadero en el teléfono, y siempre se ejecuta la rama de «bloqueada»: descarga de más y aviso incorrecto.

Historial: el código llegó con `5a96def` (#142, rediseño del panel), que es el primer commit disponible en el historial local, y se mantuvo en `d41b417` (#167). Ningún PR posterior lo tocó.

## Comportamiento esperado

| | Safari de iPhone | Chrome de Android |
|---|---|---|
| Al tocar «Descargar rutina» | Se abre **una** pestaña con la rutina. Sin descarga y sin aviso de bloqueo. Aviso: «Abierto en una pestaña…» | Igual |
| Para guardar el PDF | Diálogo de impresión, o botón Compartir: «Guardar en Archivos», o imprimir y guardar | Diálogo de impresión: impresora «Guardar como PDF» |
| Solo si el navegador bloquea de verdad la ventana | Descarga del `.html` de respaldo con el aviso actual | Igual |

Sin verificar (requiere **dispositivo físico**): si Safari de iPhone muestra el diálogo de impresión que el documento dispara solo al cargar (`window.onload = () => window.print()`), porque esa llamada no nace de un toque del usuario. En Chromium headless, el espía de `print()` no llegó a registrarse en la pestaña `blob:`, así que tampoco se pudo confirmar ahí.

## Solución propuesta (PR independiente; no implementada)

Cambio mínimo en `exportRoutinePdfHtml`:

```js
// Sin 'noopener' en los parámetros: así window.open devuelve la ventana cuando se abre de verdad.
var win = window.open(url, '_blank');
if (win) {
  try { win.opener = null; } catch (e) {}   // misma protección que daba noopener
  // aviso «Abierto en una pestaña…» y revocar la URL a los 120 s (como hoy)
} else {
  // respaldo actual: <a download> + «Descarga iniciada (ventana emergente bloqueada).»
}
```

- **Seguridad:** la pestaña muestra un `blob:` del mismo origen, generado por la propia app y sin contenido de terceros. Anular `opener` enseguida corta el vínculo con la app, que es lo que buscaba `noopener`.
- **Mejora opcional (segunda etapa, para iPhone):** agregar en el documento un botón visible «Imprimir / Guardar PDF», oculto al imprimir con `@media print`, que llame a `print()` desde un toque. Así no se depende de la impresión automática al cargar. Decidirlo después de probar en un iPhone.

**Pruebas de regresión que debería traer el PR** (deben fallar con el código actual):

1. Prueba unitaria con `window.open` simulado:
   - Si devuelve una ventana: no se crea ningún `<a download>`, el aviso es «Abierto en una pestaña…» y la ventana queda con `opener` en `null`.
   - Si devuelve `null`: hay descarga de respaldo y aviso de bloqueo.
2. Prueba de que `exportRoutinePdfHtml` no pasa `noopener` ni `noreferrer` en los parámetros de `window.open`.
3. Agregar el flujo a `scripts/qa/qa-pr194.mjs` (Chromium y WebKit en el CI): 1 pestaña, 0 descargas, aviso correcto.

**Alcance y autorización:** el archivo está en `lib/`, fuera del alcance de UI (`npm run check:scope` lo marcaría). Hace falta tu autorización explícita para este cambio puntual. Después: rama propia, PR, CI y Preview. El merge, como siempre, queda a tu cargo.

**Validación en dispositivo después del fix:**
- **iPhone (Safari):** se abre una sola pestaña, no aparece aviso de descarga y se puede compartir o guardar en Archivos.
- **Android (Chrome):** «Guardar como PDF» funciona.

Impacto en el videotutorial: la escena 12 se vuelve a capturar cuando el fix esté publicado, para no mostrar el aviso incorrecto.
