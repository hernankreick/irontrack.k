// Genera entregables/final/index.html: página de entrega del videotutorial definitivo aprobado (v5), con subtítulos y créditos. Uso: node video-tutorial/entregables/pagina-final.mjs
import fs from "node:fs";
const DIR = new URL("./final/", import.meta.url);
const src = fs.readFileSync(new URL("./pagina-etapa3.mjs", import.meta.url), "utf8");
const CSS = src.slice(src.indexOf("<style>") + 7, src.indexOf("</style>"));
const e = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const md = (s) => e(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/`(.+?)`/g, "<code>$1</code>");
const SHA = "2cd7e151fdd205e825165055d818fc2e2e74c44d47e34c7844ff9c976c2456a2";
const html = `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>IronTrack · videotutorial del alumno</title>
<meta name="claude:search" content="Videotutorial definitivo y aprobado de una app de entrenamiento: video vertical narrado, subtítulos, créditos y licencias.">
<style>${CSS}
code{font-size:.9em}.sha{word-break:break-all}
</style></head><body>
<section class="band top">
  <div class="phone"><video controls playsinline preload="metadata" poster="poster.jpg" src="IronTrack-tutorial-alumno.mp4"></video></div>
  <div>
    <h1>Videotutorial del alumno · <span>versión definitiva aprobada</span></h1>
    <p>Versión v5, aprobada por el dueño. Los subtítulos ya están grabados en la imagen. Listo para compartir por WhatsApp.</p>
    <div class="kv"><div><b>1:56.6</b><span>duración</span></div><div><b>1080×1920</b><span>vertical, 30 fps, H.264 + AAC</span></div><div><b>18,4 MB</b><span>iPhone y WhatsApp</span></div><div><b>−16,7 LUFS</b><span>volumen normalizado</span></div></div>
    <div class="btns"><button data-f="IronTrack-tutorial-alumno.mp4">Guardar el video</button><button class="sec" data-f="IronTrack-tutorial-alumno.srt">Guardar subtítulos (.srt)</button></div>
    <div id="msg" role="status"></div>
    <nav class="scroll"><a href="#creditos">Créditos y licencias</a><a href="#registro">Registro de aprobación</a></nav>
  </div>
</section>
<section class="band" id="creditos"><h2>Créditos y licencias</h2>
<p>La placa de cierre del video ya incluye ambos créditos. Si lo publicás, repetilos en la descripción:</p>
<ul>
<li><b>Voz sintética:</b> Qwen3-TTS (Alibaba Cloud), licencia Apache 2.0. La voz se generó por descripción de texto; no se clonó ninguna voz real y no hay obligación de compartir el video bajo otra licencia.</li>
<li><b>Video de la sentadilla:</b> «Squat - exercise demonstration video», FitnessScape, CC BY 3.0, Wikimedia Commons. Permite uso comercial con atribución. La miniatura del resumen es un fotograma del mismo video.</li>
<li><b>Interfaz y datos:</b> app real de IronTrack con datos ficticios (alumna «Martina Demo»).</li>
</ul>
<div class="aviso"><b>Limitación conocida de la voz:</b> «Entrá» y «marcá» salen sin el acento final del voseo. Se aprobó así.</div>
</section>
<section class="band" id="registro"><h2>Registro de aprobación</h2>
<ul>
<li><b>Versión aprobada:</b> v5, aprobada por el dueño en la conversación.</li>
<li><b>Formato:</b> H.264 High, 1080×1920, 30 fps, yuv420p; AAC LC 48 kHz estéreo; 116,6 s.</li>
<li><b>SHA-256 del MP4:</b> <code class="sha">${SHA}</code></li>
<li><b>Código y recursos:</b> rama <code>claude/inspiring-edison-u6gq9h</code>, carpeta <code>video-tutorial/entregables/final</code>. No se modificó la app, Supabase, main ni producción.</li>
</ul></section>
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
console.log("final/index.html", html.length, "bytes");
