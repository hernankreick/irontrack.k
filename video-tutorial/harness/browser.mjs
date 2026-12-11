// Navegador AISLADO para capturar la app real de IronTrack con datos ficticios.
//  - Sirve un build de la app compilado contra el host ficticio (ver scripts/build-app.sh) desde 127.0.0.1.
//  - Toda petición pasa por context.route(): el host simulado va a backend.mjs, las fuentes de Google se sirven desde paquetes
//    @fontsource locales, el iframe de YouTube se reemplaza por el clip de demostración propio, y CUALQUIER otro host se aborta
//    y queda registrado en `state.external` (el validador exige que esté vacío).
//  - Inyecta (sin modificar la app) los indicadores táctiles y los resaltados que se ven en el video.
//  - Reloj fijo (page.clock) en HOY_ISO, zona horaria argentina.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { createBackend } from "./backend.mjs";
import { MOCK_HOST, TZ, HOY_ISO, ALUMNA, RUTINA } from "./datos.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const VT_ROOT = path.resolve(HERE, "..");
const require = createRequire(import.meta.url);

export const TOOLS = process.env.VT_TOOLS || path.join(process.env.HOME || "/tmp", ".cache", "irontrack-video-tools");

export function resolvePlaywright() {
  for (const c of [process.env.PLAYWRIGHT_MODULE, "playwright", "playwright-core", "/opt/node-tools/node_modules/playwright"].filter(Boolean)) {
    try { return require(c); } catch { /* siguiente */ }
  }
  throw new Error("No se encontró Playwright (PLAYWRIGHT_MODULE).");
}

const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".woff": "font/woff", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".webmanifest": "application/manifest+json", ".ico": "image/x-icon", ".mp4": "video/mp4", ".webm": "video/webm" };

export function serveDist(dist) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let f = path.join(dist, decodeURIComponent(req.url.split("?")[0]));
      if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(dist, "index.html");
      res.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream" });
      fs.createReadStream(f).pipe(res);
    }).listen(0, "127.0.0.1", () => resolve({ server, port: server.address().port }));
  });
}

// ---------- Fuentes locales (las mismas familias que pide la app a Google Fonts) ----------
const FAMILIES = { "Inter": "inter", "DM Sans": "dm-sans", "Barlow Condensed": "barlow-condensed", "Bebas Neue": "bebas-neue", "DM Mono": "dm-mono" };
function fontCss() {
  let css = "";
  for (const [fam, pkg] of Object.entries(FAMILIES)) {
    const dir = path.join(TOOLS, "node_modules", "@fontsource", pkg, "files");
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir)) {
      const m = /^[a-z-]+-latin-(\d+)-(normal|italic)\.woff2$/.exec(f);
      if (!m) continue;
      css += `@font-face{font-family:'${fam}';font-style:${m[2]};font-weight:${m[1]};font-display:block;src:url(https://fonts.gstatic.com/vt/${pkg}/${f}) format('woff2');}\n`;
    }
  }
  return css;
}

// ---------- Indicadores táctiles y resaltados (se inyectan en la página; no cambian la app) ----------
const OVERLAY = String.raw`(() => {
  if (window.__vt) return;
  const ACCENT = '#60A5FA';
  const layer = () => {
    let l = document.getElementById('__vt_layer');
    if (!l) { l = document.createElement('div'); l.id = '__vt_layer';
      l.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483647;';
      (document.body || document.documentElement).appendChild(l); }
    return l;
  };
  const st = document.createElement('style');
  st.textContent = '@keyframes __vtRip{0%{transform:translate(-50%,-50%) scale(.35);opacity:.95}100%{transform:translate(-50%,-50%) scale(1.6);opacity:0}}'
    + '@keyframes __vtDot{0%{transform:translate(-50%,-50%) scale(.6);opacity:0}25%{opacity:1;transform:translate(-50%,-50%) scale(1)}100%{opacity:0;transform:translate(-50%,-50%) scale(.9)}}'
    + '@keyframes __vtPulse{0%,100%{box-shadow:0 0 0 3px rgba(96,165,250,.95),0 0 0 9px rgba(96,165,250,.25)}50%{box-shadow:0 0 0 3px rgba(96,165,250,.95),0 0 0 15px rgba(96,165,250,.08)}}'
    + '::-webkit-scrollbar{display:none}';
  const addStyle = () => { if (!st.isConnected && document.documentElement) document.documentElement.appendChild(st); };
  addStyle(); document.addEventListener('DOMContentLoaded', addStyle);
  let last = 0;
  // Caja del contenido VISIBLE de un elemento: textos, controles e imágenes (no el ancho completo de una fila o tarjeta).
  const contenido = (el) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const add = (b) => { if (b.width > 0 && b.height > 0) { x0 = Math.min(x0, b.left); y0 = Math.min(y0, b.top); x1 = Math.max(x1, b.right); y1 = Math.max(y1, b.bottom); } };
    const visit = (n) => {
      if (n.nodeType === 3) { if (n.textContent.trim()) { const rg = document.createRange(); rg.selectNodeContents(n); for (const b of rg.getClientRects()) add(b); } return; }
      if (n.nodeType !== 1) return;
      const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden') return;
      if (n !== el && /^(BUTTON|INPUT|SELECT|TEXTAREA|IMG|SVG|svg|CANVAS|VIDEO|IFRAME)$/.test(n.tagName)) { add(n.getBoundingClientRect()); return; }
      for (const c of n.childNodes) visit(c);
    };
    visit(el);
    return x1 > x0 ? { left: x0, top: y0, right: x1, bottom: y1, width: x1 - x0, height: y1 - y0 } : el.getBoundingClientRect();
  };
  // Indicador de toque en el punto exacto del toque (centro del elemento: Playwright toca en su centro). Si el elemento
  // tocado desaparece o se mueve (cambio de pantalla), el indicador se quita en ese mismo cuadro: nunca queda sobre otra pantalla.
  const tap = (x, y, target) => {
    if (!document.body) return; addStyle();
    const now = performance.now(); if (now - last < 120) return; last = now;
    const r = document.createElement('div');
    r.style.cssText = 'position:fixed;left:'+x+'px;top:'+y+'px;width:64px;height:64px;border-radius:50%;border:4px solid '+ACCENT+';background:rgba(96,165,250,.22);animation:__vtRip .6s ease-out forwards;';
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;left:'+x+'px;top:'+y+'px;width:34px;height:34px;border-radius:50%;background:rgba(255,255,255,.85);box-shadow:0 2px 10px rgba(0,0,0,.45);animation:__vtDot .7s ease-out forwards;';
    layer().append(r, d);
    const quitar = () => { r.remove(); d.remove(); };
    setTimeout(quitar, 800);
    const el = target && target.nodeType === 1 ? target : null;
    const b0 = el && el.getBoundingClientRect();
    const vigilar = () => {
      if (!d.isConnected) return;
      if (el) { const b = el.getBoundingClientRect();
        if (!el.isConnected || b.width === 0 || Math.abs(b.left - b0.left) > 3 || Math.abs(b.top - b0.top) > 3) { quitar(); return; } }
      requestAnimationFrame(vigilar);
    };
    requestAnimationFrame(vigilar);
  };
  const onTouch = (e) => { const t = e.touches && e.touches[0]; if (t) tap(t.clientX, t.clientY, e.target); };
  addEventListener('touchstart', onTouch, { capture: true, passive: true });
  addEventListener('pointerdown', (e) => tap(e.clientX, e.clientY, e.target), { capture: true, passive: true });
  window.__vt = {
    tap, contenido,
    ring(rect, opts) {
      const o = opts || {}; const pad = o.pad == null ? 6 : o.pad;
      const r = document.createElement('div'); r.className = '__vt_ring';
      r.style.cssText = 'position:fixed;left:'+(rect.x-pad)+'px;top:'+(rect.y-pad)+'px;width:'+(rect.width+pad*2)+'px;height:'+(rect.height+pad*2)+'px;border-radius:'+(o.radius||14)+'px;animation:__vtPulse 1.4s ease-in-out infinite;';
      layer().appendChild(r); return true;
    },
    // Anillo que SIGUE a elementos reales del DOM: se recalcula en cada cuadro (getBoundingClientRect), así acompaña
    // desplazamientos, animaciones y cambios de diseño, y se oculta si el elemento desaparece (nunca señala un hueco).
    // fit:'contenido' ajusta el anillo al contenido visible del elemento (texto y controles), no a su caja de ancho completo.
    ringEls(els, opts) {
      const o = opts || {}; const pad = o.pad == null ? 6 : o.pad;
      const r = document.createElement('div'); r.className = '__vt_ring';
      r.style.cssText = 'position:fixed;border-radius:'+(o.radius||14)+'px;animation:__vtPulse 1.4s ease-in-out infinite;transition:opacity .15s;';
      layer().appendChild(r);
      const rectDe = (el) => {
        if (!el.isConnected) return null;
        const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none') return null;
        // opacidad efectiva (incluye la de los contenedores): si el elemento se está desvaneciendo, el anillo se va con él
        let op = 1; for (let n = el; n && n.nodeType === 1; n = n.parentElement) op *= +getComputedStyle(n).opacity;
        if (op < 0.6) return null;
        const b = o.fit === 'contenido' ? contenido(el) : el.getBoundingClientRect();
        if (b.bottom < 0 || b.top > innerHeight) return null; // fuera de pantalla
        return b.width > 0 && b.height > 0 ? b : null;
      };
      const paso = () => {
        if (!r.isConnected) return;
        const bs = els.map(rectDe).filter(Boolean);
        if (!bs.length) { r.style.opacity = '0'; }
        else {
          const x0 = Math.min(...bs.map((b) => b.left)), y0 = Math.min(...bs.map((b) => b.top));
          const x1 = Math.max(...bs.map((b) => b.right)), y1 = Math.max(...bs.map((b) => b.bottom));
          r.style.left = (x0 - pad) + 'px'; r.style.top = (y0 - pad) + 'px';
          r.style.width = (x1 - x0 + pad * 2) + 'px'; r.style.height = (y1 - y0 + pad * 2) + 'px'; r.style.opacity = '1';
        }
        requestAnimationFrame(paso);
      };
      paso(); return true;
    },
    clear() { document.querySelectorAll('.__vt_ring').forEach((n) => n.remove()); },
  };
})();`;

export function storageSeed() {
  const rutLocal = { id: RUTINA.id, name: RUTINA.nombre, days: RUTINA.datos.days, datos: RUTINA.datos, alumno: ALUMNA.nombre, note: "", alumno_id: ALUMNA.id, saved: true };
  return {
    it_onboard_done: "1", it_dark: "true", it_lang: "es",
    it_session: JSON.stringify({ role: "alumno", name: ALUMNA.nombre, alumnoId: ALUMNA.id, entrenadorId: ALUMNA.entrenador_id }),
    it_rt: JSON.stringify([rutLocal]),
  };
}

/**
 * Abre la app en un contexto móvil aislado.
 * opts.loggedIn: true => sesión de alumna ya iniciada (localStorage como tras el login real); false => pantalla de inicio de sesión.
 */
export async function openApp(browser, { dist, loggedIn = true, width = 390, height = 844, dsf = 3, backend } = {}) {
  const be = backend || createBackend({ now: () => new Date(fakeNow()) });
  const { server, port } = await serveDist(dist);
  const ctx = await browser.newContext({
    viewport: { width, height }, deviceScaleFactor: dsf, isMobile: true, hasTouch: true,
    colorScheme: "dark", locale: "es-AR", timezoneId: TZ, serviceWorkers: "block",
  });
  const state = { external: new Set(), pageErrors: [], console: [] };
  const css = fontCss();
  const assets = path.join(VT_ROOT, "assets");
  let pageRef = null;
  // Hora "de la demo" vista por el backend (created_at de las filas nuevas) = reloj del navegador.
  let clockOffset = 0; // ms
  function fakeNow() { return Date.parse(HOY_ISO) + clockOffset; }

  await ctx.route("**/*", async (route) => {
    const rq = route.request();
    const u = new URL(rq.url());
    if (u.hostname === "127.0.0.1" && String(u.port) === String(port)) return route.continue();
    if (u.hostname === MOCK_HOST) {
      const r = be.handle({ method: rq.method(), url: rq.url(), body: rq.postData(), headers: rq.headers() });
      return route.fulfill({ status: r.status, headers: r.headers, body: r.body });
    }
    if (u.hostname === "fonts.googleapis.com") return route.fulfill({ status: 200, headers: { "content-type": "text/css", "access-control-allow-origin": "*" }, body: css });
    if (u.hostname === "fonts.gstatic.com" && u.pathname.startsWith("/vt/")) {
      const [, , pkg, file] = u.pathname.split("/");
      const f = path.join(TOOLS, "node_modules", "@fontsource", pkg, "files", file);
      if (fs.existsSync(f)) return route.fulfill({ status: 200, headers: { "content-type": "font/woff2", "access-control-allow-origin": "*" }, body: fs.readFileSync(f) });
    }
    // Reproductor y miniatura del ejercicio: video real de una persona haciendo sentadilla con barra
    // (FitnessScape, CC BY 3.0, Wikimedia Commons). Se sirve desde el repositorio; no se contacta a YouTube.
    if (u.hostname === "www.youtube.com" || u.hostname === "www.youtube-nocookie.com") {
      if (u.pathname.startsWith("/embed/")) return route.fulfill({ status: 200, headers: { "content-type": "text/html" }, body: fs.readFileSync(path.join(assets, "sentadilla-reproductor.html")) });
      if (u.pathname === "/vt/sentadilla.webm") return route.fulfill({ status: 200, headers: { "content-type": "video/webm", "accept-ranges": "none" }, body: fs.readFileSync(path.join(assets, "sentadilla-fitnessscape-cc-by.webm")) });
    }
    if (u.hostname === "img.youtube.com" || u.hostname === "i.ytimg.com") {
      return route.fulfill({ status: 200, headers: { "content-type": "image/jpeg" }, body: fs.readFileSync(path.join(assets, "sentadilla-miniatura.jpg")) });
    }
    state.external.add(rq.method() + " " + u.hostname + u.pathname.slice(0, 40));
    return route.abort();
  });

  const seed = loggedIn ? storageSeed() : { it_onboard_done: "1", it_dark: "true", it_lang: "es" };
  await ctx.addInitScript(([ls]) => {
    try {
      if (!sessionStorage.getItem("__vt")) {
        localStorage.clear();
        Object.entries(ls).forEach(([k, v]) => localStorage.setItem(k, v));
        sessionStorage.setItem("__vt", "1");
        sessionStorage.setItem("it_splash_shown_v1", "1");
      }
    } catch { /* storage bloqueado */ }
  }, [seed]);
  await ctx.addInitScript(OVERLAY);

  const page = await ctx.newPage();
  pageRef = page;
  page.on("pageerror", (e) => state.pageErrors.push(String(e).slice(0, 300)));
  page.on("console", (m) => { if (m.type() === "error") state.console.push(m.text().slice(0, 300)); });
  await page.clock.install({ time: new Date(HOY_ISO) });
  const t0 = Date.now();
  // El backend sigue al reloj de la página (instalado en HOY_ISO y que avanza con el tiempo real o con runFor()).
  const syncClock = async () => { try { clockOffset = (await page.evaluate(() => Date.now())) - Date.parse(HOY_ISO); } catch { clockOffset = Date.now() - t0; } };
  await page.goto("http://127.0.0.1:" + port + "/", { waitUntil: "load" });
  await page.waitForTimeout(1500);
  await syncClock();
  return { ctx, page, state, backend: be, server, port, syncClock, close: async () => { await ctx.close(); server.close(); } };
}
