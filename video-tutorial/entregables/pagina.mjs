// Genera entregables/etapa2/index.html (página de revisión) desde guion.mjs y las duraciones de la voz.
// Uso: node video-tutorial/entregables/pagina.mjs <duraciones.json> <salida.html>
import fs from "node:fs";
const G = await import(new URL("../guion/guion.mjs", import.meta.url));
const ESCENAS = G.ESCENAS.concat(G.CIERRE ? [{ ...G.CIERRE, n: G.ESCENAS.length, chip: "Cierre" }] : []);
const dur = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const PANT = {
  intro: "Placa de apertura", acceso: "Email y contraseña de demo → INGRESAR → «Ver rutina completa»",
  semana: "«Esta semana · 1 de 3 días» y «Hoy toca · Día 2»", prescripcion: "Toque en Día 2; primer plano de «4×8 · 60kg · 1m30s»",
  notas: "Nota del ejercicio y nota general", video: "▶ → clip de demostración propio", peso: "EMPEZAR; primer plano de lo indicado; PESO 58 (último) → «+» «+» → 60",
  reps: "Se toca «7» (pedían 8)", confirmar: "REGISTRAR SET 1 → «Serie guardada ✓»", descanso: "Descanso completo (acelerado, rotulado); «Saltar descanso» señalado, sin tocarlo → «Sets de hoy» y «SET 2 de 4»",
  completar: "Series restantes (acelerado) → FINALIZAR → resumen", progreso: "«2 de 3 días completados», Día 2 ✓", pdf: "«Descargar PDF» → Compartir → «Guardar en Archivos»; «Imprimir rutina» como alternativa (se recaptura tras el merge de #199)",
  chat: "Chat con el entrenador",
  cierre: "Isotipo, «¡A entrenar!», «¿Dudas? Escribile a tu entrenador por el chat.»",
};
const e = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const f = (x) => Math.floor(x / 60) + ":" + (x % 60).toFixed(1).padStart(4, "0");
let t = 0;
const filas = ESCENAS.map((s) => { const D = Math.max(s.seg, (dur[s.id] || 0) + 0.6); const r = { s, t0: t, t1: t + D }; t += D; return r; });
const total = t;
const sb = filas.map(({ s, t0, t1 }) => `<tr><td class="n">${s.n}</td><td class="tm">${f(t0)}–${f(t1)}</td><td><b>${e(s.chip)}</b><br>${e(PANT[s.id])}</td></tr>`).join("");
const gu = filas.map(({ s }) => `<tr><td class="n">${s.n}</td><td>${e(s.voz)}</td><td class="sub">${!s.sub ? "(sin subtítulo)" : s.sub === s.voz ? "(igual)" : e(s.sub)}</td></tr>`).join("");
const html = `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Videotutorial · revisión</title>
<meta name="claude:search" content="Página de revisión del videotutorial vertical para alumnos de una app de entrenamiento. Muestra la prueba de video, la muestra de voz, las hojas de contactos numeradas, el storyboard y el guion completo para aprobar. Interfaz oscura azul, pensada para leer en el teléfono.">
<style>
/* VOICE: sobria, de revisión; IDEA: el pliego de aprobación de un estudio de video; PICTURE: el video vertical en su marco de teléfono;
   COLOUR: azul noche de la marca, azul eléctrico de acento, blanco; TYPE: Barlow Condensed (marca) + Inter; LAYOUT: una columna, medios arriba */
:root{color-scheme:light dark;--bg:light-dark(#f4f7fc,#0b1220);--card:light-dark(#fff,#111b2e);--ink:light-dark(#0b1220,#e8eefc);--mut:light-dark(#4b5a74,#9fb0cf);--line:light-dark(#d7e0ef,#22324d);--acc:#2563eb;--acc2:light-dark(#1d4ed8,#60a5fa)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 Inter,system-ui,sans-serif;overflow-x:clip}
.band{padding:clamp(24px,4vw,56px) max(5vw,16px);max-width:1100px;margin:auto}
h1{font:800 clamp(34px,6vw,52px)/1.05 "Barlow Condensed",Inter,sans-serif;margin:0 0 8px;text-wrap:balance}
h1 span{color:var(--acc2)}
h2{font:700 24px/1.2 Inter,sans-serif;margin:0 0 6px}
p{margin:0 0 12px;max-width:70ch}.mut{color:var(--mut);font-size:14px}
.media{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:20px;margin-top:20px}
figure{margin:0;background:var(--card);border:1px solid var(--line);border-radius:22px;padding:14px}
video,img{display:block;width:100%;border-radius:14px;background:#000}
video{aspect-ratio:9/16;max-height:78vh;object-fit:contain}
figcaption{font-size:14px;color:var(--mut);margin-top:10px}
figcaption b{color:var(--ink);font-size:16px;display:block}
.hojas{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:20px;margin-top:16px}
.hojas a{display:block}
nav{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}
nav a{color:var(--acc2);text-decoration:none;border:1px solid var(--line);border-radius:999px;padding:8px 14px;min-height:44px;display:inline-flex;align-items:center}
table{width:100%;border-collapse:collapse;margin-top:12px;background:var(--card);border-radius:16px;overflow:hidden}
td,th{padding:10px 12px;border-bottom:1px solid var(--line);vertical-align:top;text-align:left;font-size:15px}
th{font-size:13px;color:var(--mut);font-weight:600}
.n{font-weight:800;color:var(--acc2);width:2.2em}.tm{white-space:nowrap;font-variant-numeric:tabular-nums;color:var(--mut)}.sub{color:var(--mut)}
ul{padding-left:20px;margin:8px 0}li{margin:4px 0}
@media(max-width:600px){table{font-size:13px}.stack thead{display:none}.stack tr{display:grid;padding-block:10px;border-bottom:1px solid var(--line)}.stack td{display:flow-root;border:0;padding:3px 12px;padding-inline-start:7.5em;text-align:start}.stack td::before{content:attr(data-l);float:inline-start;width:7em;margin-inline-start:-7em;color:var(--mut);font-size:12px}.stack td:empty{display:none}.n{width:auto}}
</style>
<link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@800&family=Inter:wght@400;600;700;800&display=swap" rel="stylesheet">
<script>new MutationObserver(()=>{for(const c of document.querySelectorAll('.stack td:not([data-l])')){let i=0,p=c;while(p=p.previousElementSibling)i+=p.colSpan;c.dataset.l=c.closest('table').rows[0].cells[i]?.textContent||''}}).observe(document,{childList:true,subtree:true})</script>
</head><body>
<section class="band">
<h1>Videotutorial del alumno · <span>revisión 3</span></h1>
<p>Interfaz real de IronTrack con datos ficticios y un backend simulado: sin login real ni producción. Duración estimada del video completo: <b>${total.toFixed(1)} s</b> con la voz ald.</p>
<nav><a href="#prueba">Prueba de video</a><a href="#hojas">Hojas de contactos</a><a href="#storyboard">Storyboard</a><a href="#guion">Guion</a></nav>
<div class="media" id="prueba">
<figure><video controls playsinline preload="metadata" poster="escenas/escena-08.jpg" src="prueba-registro-descanso.mp4"></video>
<figcaption><b>Prueba de video · 51 s · 1080×1920</b>Apertura → peso con «+» (58 → 60) → 7 repeticiones → «Serie guardada ✓» → descanso completo (acelerado, rotulado) → «Sets de hoy» y serie 2 → cierre. Si tu teléfono la muestra borrosa, es una vista previa comprimida: <a href="cuadro-1080x1920-sin-comprimir.png">cuadro original a 1080×1920</a>.</figcaption></figure>
<figure><video controls playsinline preload="metadata" src="muestra-voz-ald-es_MX.mp4"></video>
<figcaption><b>Muestra de voz · ald · 16 s</b>Guion rioplatense; la voz tiene acento mexicano. Licencia verificada: datos Unlicense, modelo base rdh (CC0). Daniela, descartada.</figcaption></figure>
</div>
</section>
<section class="band" id="hojas">
<h2>Hojas de contactos</h2>
<p class="mut">Tocá una hoja para verla en tamaño completo. Anillo azul = botón o dato resaltado; círculo blanco = toque.</p>
<div class="hojas">
<a href="hoja-contactos-1.jpg"><img src="hoja-contactos-1.jpg" alt="Hoja de contactos 1: escenas 0 a 6" loading="lazy"></a>
<a href="hoja-contactos-2.jpg"><img src="hoja-contactos-2.jpg" alt="Hoja de contactos 2: escenas 7 a 13" loading="lazy"></a>
</div>
</section>
<section class="band" id="storyboard">
<h2>Storyboard</h2>
<table class="stack"><thead><tr><th>#</th><th>Tiempo</th><th>Escena</th></tr></thead><tbody>${sb}</tbody></table>
</section>
<section class="band" id="guion">
<h2>Guion completo</h2>
<p class="mut">Narración (lo que se escucha) y subtítulo (lo que se lee). Si preferís grabar la voz en persona, el guion con los tiempos máximos por escena está en <code>video-tutorial/guion/NARRACION.md</code>.</p>
<table class="stack"><thead><tr><th>#</th><th>Narración</th><th>Subtítulo</th></tr></thead><tbody>${gu}</tbody></table>
</section>
<section class="band">
<h2>Qué falta aprobar</h2>
<ul><li>Capturas y hojas de contactos.</li><li>Voz: ald, o grabación propia (guion en <code>video-tutorial/guion/NARRACION.md</code>).</li><li>Prueba de video.</li><li>Corrección del PDF (diagnóstico aparte); después se recaptura la escena 12.</li></ul>
<p class="mut">Simulado en Chromium, no en Safari real. El menú de impresión y compartir de iPhone/Android se confirma en un dispositivo.</p>
</section>
</body></html>`;
fs.writeFileSync(process.argv[3], html);
console.log("ok", html.length);
