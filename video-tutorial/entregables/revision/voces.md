# Muestras de voz femenina

Las tres muestras usan el mismo fragmento: escena 9, 37 palabras.

> «Descansá el tiempo que indicó tu entrenador: el descanso también es entrenamiento. Saltar descanso, solo si tu entrenador te lo indica. Después, tu serie queda en Sets de hoy, y pasás a la serie dos.»

| Muestra | Motor y licencia | Voz | Duración | Ritmo medido | Tono medio |
|---|---|---|---|---|---|
| A | Chatterbox Multilingual, versión para español latinoamericano (Resemble AI, **MIT**) | Clonada de una hablante argentina del corpus SLR61 (**CC BY-SA 4.0**) | 13,1 s | 163 ppm | 200 Hz |
| B | Chatterbox Multilingual v3 general (Resemble AI, **MIT**) | Clonada de otra hablante argentina del corpus SLR61 (**CC BY-SA 4.0**) | 13,1 s | 162 ppm | 162 Hz |
| C | Kokoro-82M (**Apache 2.0**) | `ef_dora`, voz propia del modelo, sin clonar; pronunciación latinoamericana (seseo) | 13,1 s | 162 ppm | 172 Hz |
| Referencia | La voz femenina que te mostré antes (Piper «daniela») | — | 14,6 s | 168 ppm | 184 Hz |

**Referencia.** La voz de la referencia se entrenó con datos de licencia no comercial y **no se puede usar en un producto comercial**: se incluye solo para comparar.

## Cómo se prepararon

- Cada frase se generó por separado, con varias tomas por frase. Se eligió la toma cuya transcripción automática (Whisper) más se parece al texto.
- Las frases se unieron con una pausa breve. El ritmo se ajustó a 155–165 palabras por minuto con un estiramiento leve (12 % como máximo) y el volumen se normalizó a −16 LUFS.
- Las tres transcripciones automáticas finales coinciden con el texto.
- **Límite de la verificación:** Whisper no distingue con seguridad «descansá» de «descansa». El acento del voseo, la naturalidad y la entonación los tenés que juzgar escuchando.

## Licencias: qué implica cada una para un video comercial

- **Kokoro (C).** Apache 2.0, uso comercial permitido. Es la opción sin obligaciones extra. Su voz es española neutra con seseo, no rioplatense.
- **Chatterbox (A, B).** MIT, uso comercial permitido. Todo audio generado lleva una marca de agua inaudible (Perth) que permite identificarlo como sintético; no afecta la escucha.
- **Corpus SLR61** (Google, «Crowdsourced high-quality Argentinian Spanish», CC BY-SA 4.0). Permite uso comercial, pero pide **atribución** y, para material adaptado, **compartir igual**. Si se elige A o B, conviene:
  - incluir la atribución en la descripción del video;
  - asumir que el video podría tener que publicarse también bajo CC BY-SA. Esa interpretación (si clonar el timbre cuenta como «adaptación») no es segura.
  
  Las hablantes donaron sus grabaciones para investigación de voz. Clonar su timbre es legal con esa licencia, pero conviene tenerlo presente.
- **Descartadas:** F5-TTS (no comercial); Daniela (datos no comerciales); servicios pagos.

## Siguiente paso

Elegí A, B o C, o pedí un ajuste de velocidad o tono. Con esa voz genero la narración completa y la sincronizo con escenas, subtítulos y recuadros. Las duraciones del video se recalculan con la voz real.
