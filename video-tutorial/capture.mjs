// Captura de la app REAL de IronTrack (datos ficticios, backend simulado) para el videotutorial.
// Uso:
//   node video-tutorial/capture.mjs --dist <build con host ficticio> --out <carpeta> [--modo fotos|video] [--escenas 6,7,8,9]
//      [--duraciones <json {id: segundos}>]
//  - fotos: una captura 1170×2532 por escena en el momento clave + la cámara (zoom) y los resaltados de ese momento.
//  - video: screencast continuo (CDP) de las escenas pedidas, con marcas de tiempo, para componer con compose/compose.py.
// Salida: <out>/escenas.json (por escena: frames, cámara, eventos) + imágenes.
// Variables: VT_TOOLS (fuentes locales), PLAYWRIGHT_MODULE (Playwright del entorno).
import fs from "node:fs";
import path from "node:path";
import { openApp, resolvePlaywright } from "./harness/browser.mjs";
import { ALUMNA, PASSWORD_DEMO } from "./harness/datos.mjs";
import { ESCENAS } from "./guion/guion.mjs";

const VW = 390, VH = 844;
const S_FULL = 1000 / VW; // escala de la ventana del video (1000 px de ancho útil) con el ancho completo de la app

function args(argv) {
  const o = { modo: "fotos", escenas: null, duraciones: {} };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--dist") o.dist = path.resolve(argv[++i]);
    else if (a === "--out") o.out = path.resolve(argv[++i]);
    else if (a === "--modo") o.modo = argv[++i];
    else if (a === "--escenas") o.escenas = argv[++i].split(",").map(Number);
    else if (a === "--duraciones") o.duraciones = JSON.parse(fs.readFileSync(argv[++i], "utf8"));
    else throw new Error("Opción desconocida: " + a);
  }
  if (!o.dist || !o.out) throw new Error("Faltan --dist y --out");
  return o;
}

class Recorder {
  constructor(app, out, modo) {
    this.app = app; this.page = app.page; this.out = out; this.modo = modo;
    this.scenes = []; this.cur = null; this.frames = []; this.cdp = null; this.nFrame = 0;
  }
  now() { return Date.now() / 1000; }
  // Video con «cámara que sigue»: cada cuadro captura SOLO la región que la cámara muestra en ese instante (más un margen),
  // a la escala exacta de la ventana del video (px de salida por px CSS). Así los zooms se ven 1:1, sin ampliar una captura
  // chica (antes: pantalla entera a ×2 = 780×1688 y ampliada hasta ×3,3 en los zooms). El costo por cuadro es casi constante
  // (~1000×1440 px), de modo que la cadencia se mantiene en ~15–20 cuadros/s. Cada cuadro guarda su recorte y su escala.
  camAt(t) {
    const cams = this.cur ? this.cur.cams : (this.lastCams || []);
    if (!cams.length) return { cx: VW / 2, cy: VH / 2, s: 1440 / VH };
    const ease = (x) => { x = Math.min(Math.max(x, 0), 1); return x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2; };
    let p = { ...cams[0] };
    for (const k of cams.slice(1)) {
      if (t < k.t) break;
      const a = ease((t - k.t) / Math.max(0.01, k.dur ?? 0.9));
      p = { cx: p.cx + (k.cx - p.cx) * a, cy: p.cy + (k.cy - p.cy) * a, s: Math.exp(Math.log(p.s) + (Math.log(k.s) - Math.log(p.s)) * a) };
    }
    return p;
  }
  regionCam(cam) {
    const cw = 1000 / cam.s, ch = 1440 / cam.s, m = 0.12; // margen: la cámara puede moverse entre la captura y el cuadro
    const x0 = cam.cx - cw * (0.5 + m), y0 = cam.cy - ch * (0.5 + m);
    const x = Math.max(0, x0), y = Math.max(0, y0);
    const w = Math.min(VW, x0 + cw * (1 + 2 * m)) - x, h = Math.min(VH, y0 + ch * (1 + 2 * m)) - y;
    const scale = Math.min(4.6, Math.max(1.5, cam.s * 1.05)); // ≥ la escala de salida: nítido sin ampliar
    return { x: Math.floor(x), y: Math.floor(y), width: Math.ceil(w), height: Math.ceil(h), scale: Math.round(scale * 100) / 100 };
  }
  async startVideo() {
    this.cdp = await this.page.context().newCDPSession(this.page);
    fs.mkdirSync(path.join(this.out, "frames"), { recursive: true });
    this.grabando = true;
    this.loop = (async () => {
      while (this.grabando) {
        const t = this.now();
        const tc = this.cur ? t - this.cur.t0 + 0.04 : 1e9;
        const clip = this.regionCam(this.camAt(tc));
        try {
          const r = await this.cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 92, clip });
          const file = "frames/f" + String(++this.nFrame).padStart(6, "0") + ".jpg";
          fs.writeFileSync(path.join(this.out, file), Buffer.from(r.data, "base64"));
          this.frames.push({ file, t: (t + this.now()) / 2, clip });
        } catch { await new Promise((ok) => setTimeout(ok, 20)); }
      }
    })();
  }
  async stopVideo() { this.grabando = false; if (this.loop) await this.loop; }
  begin(esc) { this.cur = { n: esc.n, id: esc.id, t0: this.now(), cams: [], events: [], stills: [], extra: [] }; this.cam("full"); }
  end() { this.cur.t1 = this.now(); this.lastCams = this.cur.cams.slice(-1).map((k) => ({ ...k, t: 0, dur: 0 })); this.scenes.push(this.cur); this.cur = null; }
  ev(name) { this.cur.events.push({ t: this.now() - this.cur.t0, name }); }
  /** Cámara: "full" (pantalla entera), o un rect (css px) con escala s (px de salida por px css). */
  cam(target, s, dur = 0.9) {
    const k = { t: this.now() - this.cur.t0, dur };
    if (target === "full") Object.assign(k, { cx: VW / 2, cy: VH / 2, s: 1440 / VH });
    else if (target === "width") Object.assign(k, { cx: VW / 2, cy: s.cy, s: S_FULL });
    else {
      // El elemento entra completo en la ventana (1000×1440) con margen: el zoom pedido se limita si hace falta.
      const fit = Math.min(0.92 * 1000 / Math.max(1, target.width), 0.9 * 1440 / Math.max(1, target.height));
      Object.assign(k, { cx: target.x + target.width / 2, cy: target.y + target.height / 2, s: Math.min(s || S_FULL, fit) });
    }
    this.cur.cams.push(k);
  }
  async still(name = "principal", page = this.page) {
    if (this.modo === "video") { this.cur.stills.push({ name, t: this.now() - this.cur.t0 }); return; }
    await page.waitForTimeout(800); // que se desvanezca el indicador de toque
    const file = "still-" + String(this.cur.n).padStart(2, "0") + "-" + name + ".png";
    await page.screenshot({ path: path.join(this.out, file) });
    this.cur.stills.push({ name, file, t: this.now() - this.cur.t0, cam: this.cur.cams[this.cur.cams.length - 1] });
  }
}

const sleep = (page, s) => page.waitForTimeout(Math.round(s * 1000));
async function box(loc) { await loc.scrollIntoViewIfNeeded().catch(() => {}); return loc.boundingBox(); }
async function ring(page, rect, opts) { if (rect) await page.evaluate(([r, o]) => window.__vt && window.__vt.ring(r, o), [rect, opts || {}]); }
async function clearRings(page) { await page.evaluate(() => window.__vt && window.__vt.clear()); }
function union(...rs) {
  const v = rs.filter(Boolean); const x = Math.min(...v.map((r) => r.x)), y = Math.min(...v.map((r) => r.y));
  return { x, y, width: Math.max(...v.map((r) => r.x + r.width)) - x, height: Math.max(...v.map((r) => r.y + r.height)) - y };
}
/** El contenedor más interno (div) que contiene todos los textos dados. */
function card(page, ...texts) {
  let loc = page.locator("div");
  for (const t of texts) loc = loc.filter({ hasText: t });
  return loc.last();
}
async function scrollTop(page) {
  await page.evaluate(() => { document.querySelectorAll("*").forEach((e) => { if (e.scrollTop > 0) e.scrollTop = 0; }); });
}

// ---------------------------------------------------------------- escenas
// Cada función recibe (rec, page, D) con D = duración objetivo de la escena (s). Las acciones siguen el ritmo de la narración.
const ACCIONES = {
  async intro(rec, page, D) { await sleep(page, D); await rec.still(); },

  async acceso(rec, page, D) {
    const inputs = page.locator("input");
    rec.cam("full");
    await sleep(page, 0.6);
    await inputs.nth(0).tap(); await inputs.nth(0).pressSequentially(ALUMNA.email, { delay: 35 });
    await inputs.nth(1).tap(); await inputs.nth(1).pressSequentially(PASSWORD_DEMO, { delay: 45 });
    const btn = page.getByRole("button", { name: /INGRESAR/i });
    const b = await box(btn); await ring(page, b); rec.cam(union(b, await box(inputs.nth(0))), 2.4);
    await rec.still();
    await sleep(page, 0.6); await clearRings(page);
    await btn.tap(); rec.ev("login");
    await page.getByRole("button", { name: /Ver rutina completa/i }).waitFor({ timeout: 10000 });
    rec.cam("full"); await sleep(page, 1.2);
    await page.getByRole("button", { name: /Ver rutina completa/i }).tap();
    await sleep(page, Math.max(0.8, D - 6));
  },

  async semana(rec, page, D) {
    await scrollTop(page);
    const card1 = card(page, /esta semana/i, /días completados/);
    const c = await box(card1); await ring(page, c); rec.cam(c, 2.9);
    await rec.still();
    await sleep(page, D * 0.45); await clearRings(page);
    const hoy = card(page, /hoy toca/i, /Semana 2 · Día 2/, "EMPEZAR");
    const h = await box(hoy); await ring(page, h); rec.cam(h, 2.4);
    await rec.still("hoy");
    await sleep(page, D * 0.5); await clearRings(page);
  },

  async prescripcion(rec, page, D) {
    const day = page.getByRole("button", { name: /^\s*2?\s*Día 2/i }).first();
    const d = await box(day); rec.cam(d, S_FULL); await sleep(page, 0.6);
    await day.tap(); await sleep(page, 0.9);
    const nombre = page.getByText("Sentadilla con barra", { exact: true }).first();
    const fila = nombre.locator("xpath=..");
    const f = await box(fila); await ring(page, f, { pad: 8 }); rec.cam(f, 3.3);
    await rec.still("fila");
    await sleep(page, D * 0.35); await clearRings(page);
    // Prioridad de legibilidad: series × repeticiones, peso y pausa, en primer plano.
    const meta = await box(card(page, "4×8", "1m30s"));
    await ring(page, meta, { pad: 6, radius: 12 }); rec.cam(meta, 4.2);
    await rec.still();
    await sleep(page, Math.max(1, D * 0.65 - 2.4)); await clearRings(page);
  },

  async notas(rec, page, D) {
    const nota = page.locator("[data-week-note]").first();
    const n = await box(nota); await ring(page, n); rec.cam(n, 3.0);
    await rec.still("ejercicio");
    await sleep(page, D * 0.5); await clearRings(page);
    await scrollTop(page); await sleep(page, 0.3);
    const gen = card(page, /Nota de tu entrenador/i, /Gran semana/);
    const g = await box(gen); await ring(page, g); rec.cam(g && { x: 12, y: g.y - 12, width: VW - 24, height: g.height + 24 }, 3.0); // ancho completo: sin cortar el encabezado
    await rec.still();
    await sleep(page, D * 0.45); await clearRings(page);
  },

  async video(rec, page, D) {
    const nombre = page.getByText("Sentadilla con barra", { exact: true }).first();
    await nombre.scrollIntoViewIfNeeded();
    const btn = nombre.locator("xpath=ancestor::div[3]").getByRole("button", { name: "Ver video del ejercicio" }).first();
    const b = await box(btn); await ring(page, b, { radius: 16 }); rec.cam(b, 2.6); await sleep(page, 1.0);
    await clearRings(page); await btn.tap(); await sleep(page, 0.9);
    rec.cam("width", { cy: VH * 0.42 });
    await rec.still();
    await sleep(page, Math.max(1, D - 2.6));
    await page.keyboard.press("Escape"); await sleep(page, 0.5);
  },

  async peso(rec, page, D) {
    await scrollTop(page);
    const emp = page.getByRole("button", { name: /^EMPEZAR$/ }).first();
    const e = await box(emp); await ring(page, e); rec.cam(e, 2.2); await sleep(page, 0.9);
    await clearRings(page); await emp.tap(); await sleep(page, 1.0);
    const meta = await box(card(page, "4×8", "1m30s"));
    await ring(page, meta, { pad: 6, radius: 12 }); rec.cam(meta && { x: meta.x - 18, y: meta.y - 30, width: meta.width + 36, height: meta.height + 60 }, 4.2); // lo indicado, bien grande
    await sleep(page, D * 0.22); await clearRings(page);
    // Abajo: el peso de la última vez (la app precarga 58 kg). Se ajusta con los controles REALES: «+» = 1 kg por toque.
    const kg = page.getByLabel("Peso en kg");
    const k = await box(kg.locator("xpath=ancestor::div[2]"));
    await ring(page, k); rec.cam(k, 2.9); rec.ev("peso:ultimo");
    await rec.still("ultimo");
    await sleep(page, D * 0.18); await clearRings(page);
    const mas = page.getByRole("button", { name: "Más 1 kg" });
    const m = await box(mas); await ring(page, m, { radius: 12 });
    for (let i = 0; i < 2; i++) { await sleep(page, 0.75); await mas.tap(); }
    rec.ev("peso:ajustado");
    await sleep(page, 0.4); await clearRings(page);
    await ring(page, k); await rec.still();
    await sleep(page, Math.max(0.8, D * 0.2)); await clearRings(page);
  },

  async reps(rec, page, D) {
    const pill = page.getByRole("button", { name: "7", exact: true }).first();
    const row = pill.locator("xpath=..");
    const r = await box(row); rec.cam(r, 2.7); await sleep(page, D * 0.45);
    await pill.tap(); await sleep(page, 0.3);
    const p = await box(pill); await ring(page, p, { radius: 12 });
    await rec.still();
    await sleep(page, Math.max(0.8, D * 0.45)); await clearRings(page);
  },

  async confirmar(rec, page, D) {
    const btn = page.getByRole("button", { name: /REGISTRAR SET 1/ });
    const b = await box(btn); await ring(page, b); rec.cam(b, 2.4); await sleep(page, Math.max(1.2, D * 0.35));
    await clearRings(page); await btn.tap(); rec.ev("registrar");
    await page.getByText(/Serie guardada/).first().waitFor({ timeout: 8000 });
    const toast = page.getByText(/Serie guardada/).first();
    const t = await toast.boundingBox();
    // El aviso real dura ~2 s: la cámara va directo a él, bien grande, y el anillo lo acompaña mientras está visible.
    rec.cam(t ? { x: t.x - 30, y: t.y - 30, width: t.width + 60, height: t.height + 60 } : "full", 3.4, 0.45); await ring(page, t, { radius: 22 });
    await rec.still();
    await toast.waitFor({ state: "hidden", timeout: 6000 }).catch(() => {}); await clearRings(page);
    rec.cam("width", { cy: VH * 0.45 });
    await sleep(page, Math.max(0.5, D - (rec.now() - rec.cur.t0)));
  },

  async descanso(rec, page, D) {
    // Prioridad: respetar la pausa indicada. El temporizador real corre hasta el final (acelerado y rotulado);
    // «Saltar descanso» se señala pero NO se toca.
    const aro = page.getByText(/^restante$/i).first();
    const a = await aro.boundingBox();
    const tm = a ? { x: 40, y: a.y - 150, width: VW - 80, height: 330 } : null; // aro + «Saltar descanso»
    rec.cam(tm || "full", S_FULL);
    await sleep(page, 0.8);
    const skip = page.getByRole("button", { name: /Saltar descanso/ });
    const acelerar = async (ms) => {
      rec.ev("acelerado:inicio");
      for (let r = ms; r > 0 && await skip.count(); r -= 2000) { await page.clock.runFor(2000); await page.waitForTimeout(70); }
      rec.ev("acelerado:fin");
    };
    await acelerar(50000);                       // ~1:30 → ~0:40
    await rec.still("temporizador");
    const s = await skip.boundingBox();
    if (s) { await ring(page, s); rec.cam(union(tm, s), S_FULL * 1.1); }
    rec.ev("saltar:visible");
    await sleep(page, Math.max(2.5, D * 0.26));  // el temporizador sigue en tiempo real
    await clearRings(page);
    await acelerar(60000);                       // hasta el final: aviso «¡Pausa lista!»
    await sleep(page, 0.5);
    const lista = card(page, /sets de hoy/i, /kg × 7/);
    const l = await box(lista);
    const set2 = await page.getByText(/SET 2 de 4/i).first().boundingBox().catch(() => null);
    await ring(page, l);
    if (set2) await ring(page, { x: 24, y: set2.y - 8, width: VW - 48, height: set2.height + 16 });
    rec.cam(union(l, set2 && { x: 24, y: set2.y, width: VW - 48, height: set2.height + 60 }), 2.6);
    await rec.still();
    await sleep(page, Math.max(0.8, D - (rec.now() - rec.cur.t0))); await clearRings(page);
  },

  async completar(rec, page, D) {
    rec.cam("full"); rec.ev("timelapse:inicio");
    for (let guard = 0; guard < 20; guard++) {
      await page.clock.runFor(150000); await page.waitForTimeout(120);
      const sk = page.getByRole("button", { name: /Saltar descanso/ });
      if (await sk.count()) { await sk.first().tap(); await page.waitForTimeout(200); }
      const reg = page.getByRole("button", { name: /REGISTRAR SET/ });
      if (await reg.count() && await reg.first().isEnabled()) { await reg.first().tap(); await page.waitForTimeout(450); continue; }
      break;
    }
    rec.ev("timelapse:fin");
    const fin = page.getByRole("button", { name: /FINALIZAR ENTRENAMIENTO/ });
    const f = await box(fin); await ring(page, f); rec.cam(f, 2.4); await sleep(page, 1.0);
    await clearRings(page); await fin.tap();
    await page.getByText(/Resumen de la sesión|Entrenamiento/).first().waitFor({ timeout: 10000 });
    await sleep(page, 1.2);
    const res = card(page, /Duración/, /Volumen/, /Ejercicios/);
    const r = await res.boundingBox(); rec.cam(r ? { ...r, y: r.y - 150, height: r.height + 300 } : "full", S_FULL);
    await rec.still();
    await sleep(page, Math.max(1, D - 4));
  },

  async progreso(rec, page, D) {
    const cerrar = page.getByRole("button", { name: /^Cerrar$/ });
    if (await cerrar.count()) { await cerrar.first().tap(); await sleep(page, 1.2); }
    await scrollTop(page);
    const card1 = card(page, /esta semana/i, /días completados/);
    const c = await box(card1); await ring(page, c); rec.cam(c, 2.9); await sleep(page, D * 0.35);
    await rec.still("semana");
    await clearRings(page);
    const dia = page.getByRole("button", { name: /Día 2/i }).first();
    const d = await box(dia); await ring(page, d); rec.cam(d, 2.6);
    await rec.still();
    await sleep(page, Math.max(1, D * 0.5)); await clearRings(page);
  },

  async pdf(rec, page, D) {
    // PR #199: «Descargar PDF» genera el .pdf en el teléfono y abre Compartir. Chromium no tiene la hoja Compartir:
    // aquí se captura el toque (y se comprueba que sale un .pdf real); la hoja Compartir y «Guardar en Archivos»
    // vienen de la grabación del dueño en su iPhone (guion/GRABACION-IPHONE-ESCENA12.md), que se inserta al componer
    // a partir del evento «pdf». «Imprimir rutina» se señala al final, sin tocarlo.
    const btn = page.getByRole("button", { name: /Descargar PDF/i });
    const imp = page.getByRole("button", { name: /Imprimir rutina/i });
    const b = await box(btn); await ring(page, b); rec.cam(b, 2.4); await sleep(page, D * 0.2);
    await clearRings(page);
    // Como en el iPhone: el navegador ofrece Compartir con archivos. Chromium no lo tiene, así que se simula y el archivo
    // que la app entrega se guarda (comprueba que es el PDF real); el aviso es el mismo que ve el alumno en el teléfono.
    await page.evaluate(() => {
      window.__vtPdf = null;
      navigator.canShare = (d) => !!(d && d.files && d.files.length);
      navigator.share = async (d) => {
        const f = d.files[0]; const u8 = new Uint8Array(await f.arrayBuffer());
        let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
        window.__vtPdf = { name: f.name, type: f.type, b64: btoa(s) };
      };
    });
    await btn.tap(); rec.ev("pdf");
    let compartido = null;
    for (let k = 0; k < 40 && !compartido; k++) { await page.waitForTimeout(100); compartido = await page.evaluate(() => window.__vtPdf); }
    if (compartido) {
      const file = "pdf-12-" + compartido.name.replace(/[^\w.-]/g, "_");
      fs.writeFileSync(path.join(rec.out, file), Buffer.from(compartido.b64, "base64"));
      rec.cur.extra.push({ name: "pdf", file, type: compartido.type, t: rec.now() - rec.cur.t0 });
    } else {
      rec.cur.extra.push({ name: "pdf-sin-compartir", t: rec.now() - rec.cur.t0 });
    }
    await rec.still();
    // El aviso «PDF listo…» se va solo; recién entonces se señala «Imprimir rutina» (sin taparlo).
    for (let k = 0; k < 45 && await page.getByText(/PDF listo para guardar o compartir/).count(); k++) await page.waitForTimeout(100);
    const p = await box(imp).catch(() => null);
    if (p) { await ring(page, p); rec.cam(p, 2.4); rec.ev("imprimir:visible"); }
    await rec.still("imprimir");
    await sleep(page, Math.max(1, D * 0.4)); await clearRings(page);
  },

  async chat(rec, page, D) {
    const fab = page.getByRole("button", { name: /💬/ });
    const f = await box(fab); await ring(page, f, { radius: 30 }); rec.cam("full"); await sleep(page, D * 0.15);
    await clearRings(page); await fab.tap(); await sleep(page, 1.0);
    const inp = page.getByLabel("Escribí un mensaje");
    await inp.tap(); await inp.pressSequentially("Me equivoqué: la serie 2 fue de 58 kg, no de 60.", { delay: 20 });
    await page.getByRole("button", { name: /Enviar mensaje/ }).tap(); await sleep(page, 1.0);
    const panel = card(page, "Chat con Entrenador", /Escribí un mensaje|Me equivoqué/);
    const p = await box(panel); rec.cam(p, S_FULL * 1.05);
    await rec.still();
    await sleep(page, Math.max(1, D * 0.4));
  },
};

async function main() {
  const o = args(process.argv.slice(2));
  fs.mkdirSync(o.out, { recursive: true });
  const elegidas = ESCENAS.filter((e) => !o.escenas || o.escenas.includes(e.n));
  const pw = resolvePlaywright();
  const browser = await pw.chromium.launch();
  const necesitaLogin = elegidas.some((e) => e.id === "acceso");
  const app = await openApp(browser, { dist: o.dist, loggedIn: !necesitaLogin });
  const rec = new Recorder(app, o.out, o.modo);
  const { page } = app;
  // Si se capturan escenas sueltas, primero se lleva la app al estado de la primera (sin grabar).
  const primera = elegidas[0].n;
  const PRE = { 7: ["peso"], 8: ["peso", "reps"], 9: ["peso", "reps", "confirmar"] };
  if (o.modo === "video" && PRE[primera]) {
    const fake = { cur: { t0: 0, cams: [], events: [], stills: [], extra: [] }, cam() {}, ev() {}, now: () => 0, still: async () => {}, out: o.out };
    for (const id of PRE[primera]) await ACCIONES[id](fake, page, 1.2);
  }
  if (o.modo === "video") await rec.startVideo();
  for (const esc of elegidas) {
    const D = Math.max(esc.seg, (o.duraciones[esc.id] || 0) + 0.6); // igual que compose.py: voz + 0,6 s (empieza a los 0,3 s)
    rec.begin(esc);
    console.log("escena", esc.n, esc.id, D.toFixed(1) + " s");
    await ACCIONES[esc.id](rec, page, D);
    // La escena dura al menos D (se sostiene el último cuadro mientras termina la narración).
    const falta = D - (rec.now() - rec.cur.t0);
    if (falta > 0) await sleep(page, falta);
    rec.end();
  }
  if (o.modo === "video") await rec.stopVideo();
  const meta = {
    modo: o.modo, viewport: { w: VW, h: VH, dsf: 3 }, generado: new Date().toISOString(),
    escenas: rec.scenes, frames: rec.frames,
    aislamiento: { externas: [...app.state.external], erroresPagina: app.state.pageErrors, erroresConsola: app.state.console, noSoportado: app.backend.log.unhandled },
    escrituras: app.backend.log.writes.map((w) => ({ metodo: w.method, tabla: w.table, filas: w.rows.length })),
  };
  fs.writeFileSync(path.join(o.out, "escenas.json"), JSON.stringify(meta, null, 1));
  console.log("aislamiento:", JSON.stringify(meta.aislamiento));
  await app.close(); await browser.close();
}

main().catch((e) => { console.error(e); process.exit(1); });
