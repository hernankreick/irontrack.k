// Genera entregables/etapa3/index.html: entrega del video preliminar (sin voz) con guion, subtítulos, grabación del iPhone e informe.
// Uso: node video-tutorial/entregables/pagina-etapa3.mjs <qa.json>
// Lee de entregables/etapa3/: tiempos.json (inicio/fin de cada escena en el video) e IronTrack-tutorial-alumno.srt.
import fs from "node:fs";
const DIR = new URL("./etapa3/", import.meta.url);
const G = await import(new URL("../guion/guion.mjs", import.meta.url));
const ESC = G.ESCENAS.concat(G.CIERRE ? [{ ...G.CIERRE, n: G.ESCENAS.length, chip: "Cierre" }] : []);
const T = JSON.parse(fs.readFileSync(new URL("tiempos.json", DIR), "utf8"));
const SRT = fs.readFileSync(new URL("IronTrack-tutorial-alumno.srt", DIR), "utf8");
const QA = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const PANT = {
  intro: "Placa de apertura: isotipo, IRON TRACK, «Tutorial para alumnos».",
  acceso: "Email y contraseña de demo; toque en INGRESAR.",
  semana: "«Esta semana · 1 de 3 días completados» y «Hoy toca · Día 2».",
  prescripcion: "Toque en Día 2; primer plano de «4×8 · 60kg · 1m30s».",
  notas: "Nota general y nota del ejercicio.",
  video: "Botón de reproducir; se abre el clip de demostración propio.",
  peso: "EMPEZAR; arriba lo indicado; PESO con el último (58 kg) y dos toques en «+» hasta 60.",
  reps: "Se toca «7» en REPS (pedían 8).",
  confirmar: "REGISTRAR SET 1 y el aviso «Serie guardada».",
  descanso: "Descanso acelerado y rotulado con «Próximo: Sentadilla con barra · serie 2 de 4»; «Saltar descanso» señalado sin tocarlo; en 0:00 se cierra solo; «Sets de hoy» y «SET 2 de 4».",
  completar: "Series restantes en cámara rápida (rotulado), FINALIZAR ENTRENAMIENTO y resumen.",
  progreso: "«2 de 3 días completados»; Día 2 completado.",
  pdf: "Toque en «Descargar PDF»; después, tu grabación del iPhone: Compartir, «Guardar en Archivos» y el PDF abierto. Hasta que llegue, una placa explica el paso.",
  chat: "Chat con el entrenador.",
  cierre: "Isotipo, «¡A entrenar!», «¿Dudas? Escribile a tu entrenador por el chat.»",
};
const e = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const f = (x) => Math.floor(x / 60) + ":" + (x % 60).toFixed(1).padStart(4, "0");
const guion = ESC.map((s) => { const [a, b] = T[s.id]; return `<tr><td class="n">${s.n}</td><td class="tm">${f(a)}–${f(b)}</td><td><b>${e(s.chip)}</b><span class="pant">${e(PANT[s.id])}</span></td><td>${e(s.voz)}</td><td class="sub">${s.sub ? e(s.sub) : "(sin subtítulo)"}</td></tr>`; }).join("\n");
const qa = QA.map(([k, v, ok]) => `<tr><td>${e(k)}</td><td>${e(v)}</td><td class="st ${ok === true ? "ok" : ok === false ? "no" : "obs"}">${ok === true ? "Aprobado" : ok === false ? "Falla" : "Observación"}</td></tr>`).join("\n");
const V = "IronTrack-tutorial-alumno-preliminar-sin-voz.mp4";
const html = `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>IronTrack · videotutorial preliminar</title>
<meta name="claude:search" content="Entrega del videotutorial vertical para alumnos de una app de entrenamiento: video preliminar con subtítulos y sin narración, guion de narración por escena, subtítulos SRT, instrucciones para grabar la pantalla del iPhone e informe de calidad. Interfaz oscura azul pensada para el teléfono.">
<style>
/* VOICE: entrega de estudio, sobria y precisa
   IDEA: el pliego de entrega de una productora: el corte, su guion y su control de calidad
   PICTURE: el video vertical en su marco de teléfono, arriba de todo
   COLOUR and TYPE: azul noche de la marca, azul eléctrico de acento; Barlow Condensed (marca) + Inter
   LAYOUT: una columna; video y datos clave primero, luego guion, iPhone, subtítulos e informe */
@import url("https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@800&family=Inter:wght@400;600;700&display=swap");
:root{color-scheme:light dark;--bg:light-dark(#f4f7fc,#0b1220);--card:light-dark(#fff,#111b2e);--ink:light-dark(#0b1220,#e8eefc);--mut:light-dark(#4b5a74,#9fb0cf);--line:light-dark(#d7e0ef,#22324d);--acc:#2563eb;--acc2:light-dark(#1d4ed8,#60a5fa);--ok:light-dark(#15803d,#4ade80);--obs:light-dark(#b45309,#fbbf24);--no:light-dark(#b91c1c,#f87171)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 Inter,system-ui,sans-serif;overflow-x:clip}
.band{padding:clamp(24px,4vw,52px) max(5vw,16px);max-width:1120px;margin:auto}
h1{font:800 clamp(36px,6vw,52px)/1.05 "Barlow Condensed",Inter,sans-serif;margin:0 0 10px;text-wrap:balance}h1 span{color:var(--acc2)}
h2{font:700 24px/1.2 Inter,sans-serif;margin:0 0 8px}h3{font:700 17px/1.3 Inter,sans-serif;margin:18px 0 6px}
p,li{max-width:72ch}p{margin:0 0 12px}.mut{color:var(--mut);font-size:14px}
.top{display:grid;grid-template-columns:minmax(0,380px) minmax(0,1fr);gap:clamp(20px,4vw,48px);align-items:start}
@media(max-width:760px){.top{grid-template-columns:minmax(0,1fr)}}
.phone{background:#05080f;border:1px solid var(--line);border-radius:34px;padding:10px;box-shadow:0 18px 50px rgb(0 0 0/.35)}
video{display:block;width:100%;aspect-ratio:9/16;border-radius:26px;background:#0b1220}
.kv{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:16px 0}
.kv div{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:12px 14px}.kv b{display:block;font-size:22px;white-space:nowrap}.kv span{font-size:13px;color:var(--mut)}
.btns{display:flex;flex-wrap:wrap;gap:10px;margin:14px 0}
button,.btn{min-height:44px;padding:10px 18px;border-radius:12px;border:1px solid var(--acc);background:var(--acc);color:#fff;font:600 15px Inter,sans-serif;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center}
button.sec,.btn.sec{background:transparent;color:var(--acc2)}button:focus-visible,.btn:focus-visible{outline:3px solid var(--acc2);outline-offset:2px}
.aviso{border-left:4px solid var(--obs);background:var(--card);padding:12px 16px;border-radius:0 12px 12px 0;margin:12px 0}
nav.scroll{display:flex;gap:8px;overflow-x:auto;padding:4px 0 10px}nav.scroll a{flex:none;padding:8px 14px;border:1px solid var(--line);border-radius:999px;color:var(--ink);text-decoration:none;font-size:14px;background:var(--card)}
table{width:100%;border-collapse:collapse;background:var(--card);border-radius:16px;overflow:hidden;font-size:15px}
th,td{padding:10px 12px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}th{font-size:13px;color:var(--mut);font-weight:600}
td.n{font-weight:700;color:var(--acc2)}td.tm{white-space:nowrap;font-variant-numeric:tabular-nums}.pant{display:block;color:var(--mut);font-size:14px;margin-top:4px}td.sub{color:var(--mut)}
td.st{font-weight:700;white-space:nowrap}.ok{color:var(--ok)}.obs{color:var(--obs)}.no{color:var(--no)}
ol li{margin-bottom:6px}pre{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px;max-height:340px;overflow:auto;font-size:13px;white-space:pre-wrap}
.hojas{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:14px}.hojas img{width:100%;border-radius:14px;border:1px solid var(--line)}
#msg{min-height:22px;font-size:14px;color:var(--mut)}
pre,.scroll{overflow-x:auto}html{scroll-padding-top:20px}
@media(max-width:600px){table{font-size:13px}.stack thead{display:none}.stack tr{display:grid;padding-block:10px}.stack td{display:flow-root;border:0;padding:3px 12px;padding-inline-start:8em;text-align:start}.stack td::before{content:attr(data-l);float:inline-start;width:7.5em;margin-inline-start:-8em;white-space:normal;color:var(--mut);font-weight:600}.stack td:empty{display:none}}
</style><script>new MutationObserver(()=>{for(const c of document.querySelectorAll('.stack td:not([data-l])')){let i=0,p=c;while(p=p.previousElementSibling)i+=p.colSpan;c.dataset.l=c.closest('table').rows[0].cells[i]?.textContent||''}}).observe(document,{childList:true,subtree:true})</script></head><body>
<section class="band top">
  <div class="phone"><video controls playsinline preload="metadata" poster="poster.jpg" src="${V}"></video></div>
  <div>
    <h1>Videotutorial del alumno · <span>versión preliminar</span></h1>
    <p>Corte completo con la interfaz real de IronTrack (main <b>1a8e26e</b>, con #199 y #200) y datos ficticios. Lleva subtítulos grabados y <b>no tiene narración</b>, mientras definimos la voz. La escena 12 muestra una placa provisoria hasta que llegue tu grabación del iPhone.</p>
    <div class="kv"><div><b>2:01.6</b><span>duración (121,6 s)</span></div><div><b>1080×1920</b><span>vertical, 30 fps</span></div><div><b>H.264 · AAC</b><span>High 4.0, faststart</span></div><div><b>16,8 MB</b><span>iPhone y WhatsApp</span></div></div>
    <div class="btns"><button id="dv">Guardar el video</button><button id="ds" class="sec">Guardar subtítulos (.srt)</button><button id="cs" class="sec">Copiar subtítulos</button></div>
    <div id="msg" role="status"></div>
    <p class="mut">Si «Guardar» no está disponible en tu navegador, mantené apretado el video y elegí «Guardar video», o abrilo con <a class="btn sec" style="min-height:0;padding:2px 8px" href="${V}">el archivo directo</a>.</p>
  </div>
</section>
<section class="band" style="padding-top:0"><nav class="scroll" aria-label="Secciones"><a href="#guion">Guion por escena</a><a href="#iphone">Grabación del iPhone</a><a href="#srt">Subtítulos SRT</a><a href="#calidad">Informe de calidad</a><a href="#hojas">Hojas de contactos</a></nav></section>
<section class="band" id="guion"><h2>Guion definitivo de narración</h2>
<p>Una fila por escena, con el tiempo exacto en el video. Para grabar la voz en persona: un archivo por escena (<code>00-intro</code>, <code>01-acceso</code>…), 1 s de silencio antes y después, ritmo tranquilo. Cada texto entra en su escena con la voz de referencia; si te pasás, se puede decir menos (el subtítulo acompaña).</p>
<table class="stack"><thead><tr><th>#</th><th>Tiempo</th><th>Qué se ve</th><th>Narración</th><th>Subtítulo</th></tr></thead><tbody>
${guion}
</tbody></table>
<h3>Pronunciación</h3><p>Voseo con acento final: tocá, entrá, marcá, leé, repetí, elegí, ajustalo, mandala, avisale. «4×8» se dice «cuatro por ocho». Los nombres de los botones se dicen tal cual: «Registrar set», «Saltar descanso», «Sets de hoy», «Finalizar entrenamiento», «Descargar PDF», «Imprimir rutina».</p></section>
<section class="band" id="iphone"><h2>Grabación de la escena 12 en tu iPhone</h2>
<p>La hoja Compartir es del sistema y solo se puede grabar en el teléfono. Tu grabación entra en <b>1:42.6–1:50.6</b>, justo después del toque en «Descargar PDF» de la captura automática.</p>
<h3>Antes de grabar</h3><ol><li>Activá <b>No molestar</b>.</li><li>Desactivá las sugerencias de contactos en Compartir: Ajustes → Siri (o Siri y Buscar) → «Sugerencias al compartir». Si no se puede, avisame y las difumino al componer.</li><li>Creá en Archivos una carpeta vacía, por ejemplo «IronTrack demo», en «En mi iPhone».</li><li>Usá solo datos ficticios: la demo del PDF, sin login de IronTrack ni de Vercel: <a href="https://claude.ai/artifact/3iZ9frtnxuv3zwgxoP4nSZ">demo del PDF</a>. Si ahí «Descargar PDF» no abre Compartir, usá la demo de la Preview de #199, donde ya lo validaste.</li><li>En el Centro de control, mantené apretado el botón de grabar y dejá el <b>micrófono desactivado</b>.</li></ol>
<h3>Cómo grabar</h3><ol><li>Abrí la demo en Safari y elegí la rutina «4 semanas».</li><li>Iniciá la grabación de pantalla y esperá la cuenta regresiva.</li><li>Quedate quieto 1 s y tocá <b>«Descargar PDF»</b>. Cuando aparezca Compartir, esperá 1 s para que se lea.</li><li>Tocá <b>«Guardar en Archivos»</b>, elegí la carpeta «IronTrack demo» y tocá <b>Guardar</b>.</li><li>Abrí Archivos, entrá a la carpeta y tocá el PDF: mostrá la primera página 2 s y deslizá despacio hasta la tabla de semanas.</li><li>Detené la grabación.</li></ol>
<p>Material ideal: 12 a 20 s, en vertical y sin zoom de pantalla. Mandá el archivo tal cual sale de Fotos (.mov o .mp4). Se recorta o se acelera lo que sobre sin cortar texto y la duración total no cambia.</p></section>
<section class="band" id="srt"><h2>Subtítulos SRT</h2><p>Los mismos textos y tiempos que los grabados en el video (23 subtítulos). Sirven para YouTube, Drive o un reproductor que los muestre aparte.</p>
<pre id="srttxt">${e(SRT)}</pre></section>
<section class="band" id="calidad"><h2>Informe de calidad audiovisual</h2>
<table class="stack"><thead><tr><th>Control</th><th>Resultado</th><th>Estado</th></tr></thead><tbody>
${qa}
</tbody></table></section>
<section class="band" id="hojas"><h2>Hojas de contactos</h2><p class="mut">Un cuadro por escena, como se ve en el video. Tiempos estimados con la voz de referencia.</p>
<div class="hojas"><img src="hoja-contactos-1.jpg" alt="Hoja de contactos, escenas 0 a 6" loading="lazy"><img src="hoja-contactos-2.jpg" alt="Hoja de contactos, escenas 7 a 14" loading="lazy"></div></section>
<script>{
const msg=document.getElementById('msg');const say=(t)=>{msg.textContent=t};
let dl=null;const ready=(async()=>{try{dl=window.claude?await window.claude.use('downloads'):null}catch(_){dl=null}})();
async function guardar(url,filename,type){await ready;
  try{const r=await fetch(url);if(!r.ok)throw new Error('HTTP '+r.status);const b=await r.blob();
    if(dl){say('Preparando…');await dl.save({filename,data:new Blob([b],{type})});say('Listo: '+filename);}
    else{const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=filename;document.body.append(a);a.click();a.remove();say('Si no se descargó, usá el enlace directo.');}
  }catch(err){say('No se pudo guardar desde aquí. Usá el enlace directo o mantené apretado el video.');}}
document.getElementById('dv').addEventListener('click',()=>guardar('${V}','${V}','video/mp4'));
document.getElementById('ds').addEventListener('click',()=>guardar('IronTrack-tutorial-alumno.srt','IronTrack-tutorial-alumno.srt','application/x-subrip'));
document.getElementById('cs').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(document.getElementById('srttxt').textContent);say('Subtítulos copiados.')}catch(_){say('No se pudo copiar: seleccioná el texto de la sección Subtítulos.')}});
}</script>
</body></html>
`;
fs.writeFileSync(new URL("index.html", DIR), html);
console.log("etapa3/index.html", html.length, "bytes");
