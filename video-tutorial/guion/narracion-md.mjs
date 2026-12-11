// Genera guion/NARRACION.md (guion para grabar la voz en persona) desde guion.mjs y las duraciones de la voz sintética.
// Uso: node video-tutorial/guion/narracion-md.mjs <duraciones.json>
import fs from "node:fs";
import path from "node:path";
import { ESCENAS, CIERRE } from "./guion.mjs";

const PANTALLA = {
  intro: "Placa de apertura con el logotipo.",
  acceso: "Se escriben el email y la contraseña; toque en INGRESAR.",
  semana: "Tarjetas «Esta semana» y «Hoy toca».",
  prescripcion: "Toque en Día 2; primer plano de «4×8 · 60kg · 1m30s».",
  notas: "Nota del ejercicio y nota general del entrenador.",
  video: "Se señala ▶ en «Sentadilla con barra» (el video real de YouTube queda pendiente de autorización).",
  peso: "EMPEZAR; arriba lo indicado, abajo el campo PESO con el último peso (58 kg): dos toques en «+» → 60.",
  reps: "Se toca «7» en REPS.",
  confirmar: "Toque en REGISTRAR SET 1; aviso «Serie guardada» (con su ícono de confirmación).",
  descanso: "Temporizador de descanso (acelerado) con «Próximo: Sentadilla con barra · serie 2 de 4»; se señala «Saltar descanso» sin tocarlo; en 0:00 se cierra solo («¡Pausa lista!»); «Sets de hoy» y «SET 2 de 4».",
  completar: "Resto de las series (acelerado), FINALIZAR ENTRENAMIENTO, resumen.",
  progreso: "«Plan de la semana · 3 días · 2 completados» y el Día 2 con su tilde (2/2).",
  pdf: "Toque en «Descargar PDF» (botón resaltado) en la app.",
  chat: "Chat con el entrenador.",
  cierre: "Placa de cierre: isotipo, «¡A entrenar!», «¿Dudas? Escribile a tu entrenador por el chat.»",
};
const dur = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const f = (x) => Math.floor(x / 60) + ":" + (x % 60).toFixed(1).padStart(4, "0");
let t = 0, total = 0;
const filas = ESCENAS.concat(CIERRE ? [{ ...CIERRE, n: ESCENAS.length }] : []).map((e) => {
  const D = Math.max(e.seg, (dur[e.id] || 0) + 0.6);
  const r = { e, t0: t, D, max: D - 0.5 }; t += D; return r;
});
total = t;
let md = `# Guion de narración del videotutorial (para grabar en persona)

Generado desde \`guion/guion.mjs\` (la misma fuente que usan el video y los subtítulos). Duración total: **${total.toFixed(1)} s**.

## Cómo grabar con el iPhone

1. App **Notas de voz**, en un lugar silencioso (sin eco: mejor un cuarto con muebles o cortinas). Teléfono a 15–20 cm de la boca, un poco al costado.
2. **Un archivo por escena**, con el nombre de la columna «Archivo» (por ejemplo \`06-peso\`). Esperá 1 segundo antes de hablar y otro al terminar.
3. Tono cercano, ritmo tranquilo. Cada texto tiene que entrar en el «Máximo»; si te pasás, podés decir menos (el subtítulo se ajusta al texto final).
4. Compartí los archivos (.m4a) tal cual: se convierten y se normaliza el volumen al componer (−16 LUFS). No hace falta editarlos.

| # | Archivo | Empieza | Máximo | Qué se ve | Texto a decir |
|---|---|---|---|---|---|
`;
for (const { e, t0, max } of filas) {
  md += `| ${e.n} | \`${String(e.n).padStart(2, "0")}-${e.id}\` | ${f(t0)} | ${max.toFixed(1)} s | ${PANTALLA[e.id]} | ${e.voz} |\n`;
}
md += `
## Pronunciación

- Voseo: **tocá, entrá, marcá, revisá, leé, repetí, elegí, escribilo, compartila, guardala, mandala, avisale** (acento en la última sílaba).
- «4×8» se dice «cuatro por ocho». «Registrar set», «Saltar descanso», «Sets de hoy», «Finalizar entrenamiento», «Descargar PDF» e «Imprimir rutina» son los nombres de los botones: decilos tal cual.
- «IronTrack»: como se pronuncie en tu marca (por ejemplo, «áiron trak»).
`;
fs.writeFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), "NARRACION.md"), md);
console.log("NARRACION.md", total.toFixed(1), "s");
