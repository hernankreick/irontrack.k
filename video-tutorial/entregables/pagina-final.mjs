// Genera entregables/final/index.html: video final narrado con la voz B aprobada, subtítulos, créditos de la voz,
// aviso de la escena 5 e informe de errores corregidos. Uso: node video-tutorial/entregables/pagina-final.mjs
import fs from "node:fs";
const DIR = new URL("./final/", import.meta.url);
const src = fs.readFileSync(new URL("./pagina-etapa3.mjs", import.meta.url), "utf8");
const CSS = src.slice(src.indexOf("<style>") + 7, src.indexOf("</style>"));
const e = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const md = (s) => e(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/`(.+?)`/g, "<code>$1</code>");
const informe = fs.readFileSync(new URL("./revision/INFORME.md", import.meta.url), "utf8");
const filas = informe.split("\n").filter((l) => /^\| (?!Momento|---)/.test(l)).map((l) => l.split("|").slice(1, -1).map((c) => c.trim()));
const tabla = filas.map((c) => `<tr><td class="tm">${md(c[0])}</td><td>${md(c[1])}</td><td>${md(c[2])}</td></tr>`).join("\n");
const M = [
  ["A", "muestra-A-chatterbox-latam.mp4", "Chatterbox · español latinoamericano", "Motor MIT. Clonada de una hablante argentina (corpus SLR61, CC BY-SA 4.0). 163 palabras/min."],
  ["B", "muestra-B-chatterbox-v3.mp4", "Chatterbox v3 · general", "Motor MIT. Clonada de otra hablante argentina (SLR61, CC BY-SA 4.0); tono más grave. 162 palabras/min."],
  ["C", "muestra-C-kokoro.mp4", "Kokoro · ef_dora", "Apache 2.0, sin clonar y sin obligaciones extra. Español neutro con seseo, no rioplatense. 162 palabras/min."],
];
const card = ([k, f, t, d]) => `<figure class="mu"><div class="phone"><video controls playsinline preload="metadata" poster="poster-${k}.jpg" src="${f}"></video></div>
<figcaption><b>Muestra ${k}</b> · ${e(t)}<span class="mut">${e(d)}</span><button class="sec" data-f="${f}">Guardar muestra ${k}</button></figcaption></figure>`;
const html = `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>IronTrack · videotutorial del alumno</title>
<meta name="claude:search" content="Entrega del videotutorial vertical de una app de entrenamiento: video final narrado con voz femenina, subtítulos, créditos de la voz, aviso sobre el video de YouTube de la escena 5 e informe de errores corregidos.">
<style>${CSS}
.mus{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr));gap:18px}
.mu{margin:0}.mu figcaption{margin-top:10px;display:grid;gap:6px}.mu .phone{border-radius:26px;padding:6px}.mu video{border-radius:20px}
code{font-size:.9em}
</style></head><body>
<section class="band top">
  <div class="phone"><video controls playsinline preload="metadata" poster="poster.jpg" src="IronTrack-tutorial-alumno.mp4"></video></div>
  <div>
    <h1>Videotutorial del alumno · <span>versión final</span></h1>
    <p>Video final narrado con la <b>voz B</b> que elegiste, subtítulos grabados y los recuadros corregidos. Listo para compartir por WhatsApp.</p>
    <div class="kv"><div><b>1:51.8</b><span>duración</span></div><div><b>1080×1920</b><span>vertical, 30 fps, H.264 + AAC</span></div><div><b>17,1 MB</b><span>iPhone y WhatsApp</span></div><div><b>−16 LUFS</b><span>volumen normalizado</span></div></div>
    <div class="btns"><button data-f="IronTrack-tutorial-alumno.mp4">Guardar el video</button><button class="sec" data-f="IronTrack-tutorial-alumno.srt">Guardar subtítulos (.srt)</button></div>
    <div id="msg" role="status"></div>
    <nav class="scroll"><a href="#voces">Voz y créditos</a><a href="#escena5">Escena 5</a><a href="#errores">Errores corregidos</a></nav>
  </div>
</section>
<section class="band" id="voces"><h2>Voz y créditos</h2>
<p>Voz B: Chatterbox Multilingual v3 (Resemble AI, licencia MIT), con el timbre de una hablante argentina del corpus SLR61 de Google (CC BY-SA 4.0). Ritmo de 156 a 169 palabras por minuto según la escena. Cada frase se eligió entre 3 y 8 tomas con transcripción automática.</p>
<div class="aviso"><b>Atribución obligatoria.</b> La placa de cierre ya incluye el crédito. Si publicás el video, agregá también en la descripción:<br><i>«Voz sintética: Chatterbox (Resemble AI, MIT). Timbre de referencia: Google, “Crowdsourced high-quality Argentinian Spanish speech data set” (SLR61), CC BY-SA 4.0.»</i><br>Es posible (no seguro) que esa licencia pida compartir el video con la misma licencia. El audio lleva además una marca de agua inaudible que lo identifica como voz sintética.<br><b>Límite de la verificación:</b> la transcripción no distingue con seguridad «tocá» de «toca». Revisá de oído el voseo en «Entrá» (paso 1) y en «tocá Finalizar entrenamiento» (paso 10).</div>
</section>
<section class="band" id="escena5"><h2>Escena 5: video real de YouTube</h2>
<div class="aviso"><p>La «Sentadilla con barra» de la app apunta a <code>youtube.com/watch?v=bEv6CCg2BC8</code>. <b>No lo incorporé, y tampoco lo reemplacé por otro recurso</b>, por dos razones:</p>
<ul>
<li><b>Técnica:</b> este entorno bloquea YouTube y sus servidores de video, así que no pude abrirlo ni comprobar que muestre ese ejercicio.</li>
<li><b>Derechos:</b> no pude ver su licencia. Grabarlo dentro de un video que se comparte requiere que el canal sea tuyo, permiso del autor o licencia Creative Commons BY.</li>
</ul>
<p>Mientras tanto, la escena muestra el botón ▶ real resaltado, sin la figura animada. Si confirmás los derechos y habilitás esos sitios en la configuración del entorno, grabo el toque en ▶, la apertura del reproductor y el ejercicio.</p></div>
</section>
<section class="band" id="errores"><h2>Errores encontrados y corregidos</h2>
<p class="mut">Revisión cuadro a cuadro (2 por segundo) de la versión anterior y de la corregida. Los recuadros se dibujan sobre el elemento real de la app y lo siguen en cada cuadro. Si el elemento desaparece, el recuadro se oculta. Los toques caen en el centro del elemento tocado.</p>
<table class="stack"><thead><tr><th>Momento</th><th>Error</th><th>Corrección</th></tr></thead><tbody>
${tabla}
</tbody></table></section>
<script>{
const msg=document.getElementById('msg');const say=(t)=>{msg.textContent=t};
let dl=null;const ready=(async()=>{try{dl=window.claude?await window.claude.use('downloads'):null}catch(_){dl=null}})();
async function guardar(url){await ready;const type=url.endsWith('.srt')?'application/x-subrip':'video/mp4';
  try{const r=await fetch(url);if(!r.ok)throw new Error('HTTP '+r.status);const b=await r.blob();
    if(dl){say('Preparando…');await dl.save({filename:url,data:new Blob([b],{type})});say('Listo: '+url);}
    else{const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=url;document.body.append(a);a.click();a.remove();}
  }catch(err){say('No se pudo guardar desde aquí. Mantené apretado el video para guardarlo.');}}
document.querySelectorAll('button[data-f]').forEach((b)=>b.addEventListener('click',()=>guardar(b.dataset.f)));
}</script>
</body></html>
`;
fs.writeFileSync(new URL("index.html", DIR), html);
console.log("final/index.html", html.length, "bytes,", filas.length, "errores");
