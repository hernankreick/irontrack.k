// Reproducción (solo lectura) del problema de «Descargar rutina» del alumno, con la app REAL, datos ficticios y sin red.
// Uso: node docs/diagnosticos/pdf-descarga/repro.mjs --dist <build con host ficticio> [--out <informe.json>]
// Requiere el entorno de video-tutorial/ (harness, VT_TOOLS, PLAYWRIGHT_MODULE). No modifica la app: solo observa.
import fs from "node:fs";
import path from "node:path";
import { openApp, resolvePlaywright } from "../../../video-tutorial/harness/browser.mjs";

const a = process.argv.slice(2);
const dist = path.resolve(a[a.indexOf("--dist") + 1]);
const out = a.includes("--out") ? path.resolve(a[a.indexOf("--out") + 1]) : null;
const pw = await resolvePlaywright();

// Observa window.open (argumentos y valor devuelto) sin cambiar su comportamiento.
const ESPIA = () => {
  const orig = window.open;
  window.__opens = [];
  window.open = function (...args) { const w = orig.apply(this, args); window.__opens.push({ args: args.map(String), devolvio: w === null ? "null" : typeof w }); return w; };
};
// En la pestaña nueva: registra si se llama a print() (sin abrir el diálogo).
const ESPIA_PRINT = () => { window.print = () => { window.__printLlamado = true; }; };

const res = {};
for (const motor of ["chromium", "webkit"]) {
  let browser;
  try { browser = await pw[motor].launch(); } catch (e) { res[motor] = { noEjecutado: "motor no instalado: " + String(e.message).split("\n")[0] }; console.log(motor, res[motor]); continue; }
  const app = await openApp(browser, { dist, dsf: 1 });
  const { page, ctx } = app;
  await page.addInitScript(ESPIA); await page.evaluate(ESPIA);
  await ctx.addInitScript(ESPIA_PRINT);
  const pestañas = [], descargas = [];
  ctx.on("page", (p) => pestañas.push(p));
  page.on("download", (d) => descargas.push(d.suggestedFilename()));
  const btn = page.getByRole("button", { name: /Descargar rutina/i }).first();
  await btn.scrollIntoViewIfNeeded(); await btn.tap();
  await page.waitForTimeout(2500);
  const toast = await page.getByText(/Descarga iniciada|Abierto en una pestaña|Archivo descargado/).first().textContent().catch(() => null);
  const opens = await page.evaluate(() => window.__opens);
  const tabs = [];
  for (const p of pestañas) {
    await p.waitForLoadState().catch(() => {});
    tabs.push({ url: p.url().slice(0, 30), titulo: await p.title().catch(() => ""), printLlamado: await p.evaluate(() => !!window.__printLlamado).catch(() => "?") });
  }
  // Prueba de concepto (en la página, sin tocar el código de la app): sin «noopener» en los features, window.open devuelve la ventana.
  const poc = await page.evaluate(() => {
    const u = URL.createObjectURL(new Blob(["<p>poc</p>"], { type: "text/html" }));
    const w = window.open(u, "_blank");
    const r = { devolvio: w === null ? "null" : typeof w };
    if (w) { try { w.opener = null; r.openerAnulado = w.opener === null; } catch (e) { r.openerAnulado = "error " + e.message; } w.close(); }
    return r;
  });
  res[motor] = { windowOpen: opens, pestañasAbiertas: tabs, descargas, aviso: toast, pruebaDeConcepto: poc, externas: [...app.state.external] };
  console.log(motor, JSON.stringify(res[motor], null, 1));
  await app.close(); await browser.close();
}
if (out) fs.writeFileSync(out, JSON.stringify(res, null, 2));
