// «Descargar rutina» (exportRoutinePdfHtml):  node scripts/test-routinePdfOpen.mjs
// Antes, en el telefono se llamaba window.open(url, '_blank', 'noopener,noreferrer'). Con noopener la especificacion de HTML hace que
// window.open devuelva SIEMPRE null aunque la pestaña se abra, asi que tambien se descargaba un .html y aparecia «ventana emergente
// bloqueada». Comprueba: una sola pestaña, sin descarga, aviso correcto y opener anulado; el respaldo solo si el navegador bloquea de verdad;
// el escritorio sin cambios; la barra «Guardar como PDF / Imprimir» solo en pantalla y el documento impreso igual que antes.
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const X = await import(pathToFileURL(path.join(ROOT, "lib/routinePdfExport.js")).href);
const D = await import(pathToFileURL(path.join(ROOT, "components/demo/pdfRutinaDemoData.js")).href);
let count = 0;
async function test(name, fn) { await fn(); count++; console.log("ok -", name); }

/** Navegador simulado: matchMedia (movil o escritorio), window.open espiado y <a download> registrados.
 *  `pestaña`: la ventana que el navegador abre. Como manda la especificacion de HTML (y hace Chromium, ver
 *  docs/diagnosticos/pdf-descarga), si los parametros incluyen noopener o noreferrer la pestaña SE ABRE pero window.open devuelve null. */
function navegador({ movil = true, pestaña, open } = {}) {
  if (!open && pestaña !== undefined) open = (url, target, features) => (/noopener|noreferrer/.test(String(features || "")) ? null : pestaña);
  const reg = { opens: [], descargas: [], toasts: [], revocadas: [] };
  const anchors = [];
  globalThis.window = {
    matchMedia: (q) => ({ matches: movil && /max-width: 768px|pointer: coarse/.test(q) }),
    open: (...args) => { reg.opens.push(args); return open ? open(...args) : null; },
  };
  globalThis.document = {
    createElement: (tag) => { const el = { tag, click() { if (this.download) reg.descargas.push({ href: this.href, download: this.download }); }, remove() {} }; anchors.push(el); return el; },
    body: { appendChild() {} },
  };
  const origRevoke = URL.revokeObjectURL;
  const origTimeout = globalThis.setTimeout;
  URL.revokeObjectURL = (u) => { reg.revocadas.push(u); };
  // El exportador revoca la URL a los 3 s / 120 s: se ejecuta al instante para no dejar el proceso esperando.
  globalThis.setTimeout = (fn, ms) => { reg.esperas = (reg.esperas || []).concat([ms]); fn(); return 0; };
  reg.restaurar = () => { URL.revokeObjectURL = origRevoke; globalThis.setTimeout = origTimeout; delete globalThis.window; delete globalThis.document; };
  reg.toast = (t) => reg.toasts.push(t);
  return reg;
}
const caso = D.RUTINAS_DEMO.find((x) => x.id === "4");
const r = caso.build();
const rows = X.buildRoutinePdfRows(r, { allEx: [], es: true, progress: {}, currentWeek: 0 });

await test("telefono: se abre UNA pestaña, sin descarga del .html y con el aviso correcto (antes: descarga + «ventana bloqueada»)", () => {
  const win = { opener: "app" };
  const n = navegador({ pestaña: win });
  try {
    X.exportRoutinePdfHtml(r, rows, true, n.toast, { currentWeek: 0 });
    assert.equal(n.opens.length, 1);
    assert.equal(n.descargas.length, 0, "no debe descargar el .html si la pestaña se abrio");
    assert.deepEqual(n.toasts, ["Abierto en una pestaña. Ahí podés imprimir o compartir sin tapar la app."]);
    assert.doesNotMatch(n.toasts.join(" "), /bloquead/i);
    assert.equal(win.opener, null, "la pestaña queda desvinculada de la app (lo que hacia noopener)");
    assert.deepEqual(n.esperas, [120000], "la URL se revoca a los 120 s, como antes");
  } finally { n.restaurar(); }
});

await test("window.open se llama sin 'noopener'/'noreferrer' en los parametros (con ellos devuelve siempre null)", () => {
  const n = navegador({ pestaña: {} });
  try {
    X.exportRoutinePdfHtml(r, rows, true, n.toast, {});
    const [url, target, features] = n.opens[0];
    assert.match(String(url), /^blob:/);
    assert.equal(target, "_blank");
    assert.doesNotMatch(String(features || ""), /noopener|noreferrer/);
  } finally { n.restaurar(); }
});

await test("bloqueo real del navegador (window.open -> null): respaldo con descarga y aviso de bloqueo, como antes", () => {
  const n = navegador({ open: () => null });
  try {
    X.exportRoutinePdfHtml(r, rows, true, n.toast, {});
    assert.equal(n.descargas.length, 1);
    assert.match(n.descargas[0].download, /^IronTrack-.*\.html$/);
    assert.deepEqual(n.toasts, ["Descarga iniciada (ventana emergente bloqueada)."]);
  } finally { n.restaurar(); }
});

await test("window.open lanza una excepcion: mismo respaldo, sin romper", () => {
  const n = navegador({ open: () => { throw new Error("bloqueado"); } });
  try {
    X.exportRoutinePdfHtml(r, rows, false, n.toast, {});
    assert.equal(n.descargas.length, 1);
    assert.deepEqual(n.toasts, ["Download started (popup blocked)."]);
  } finally { n.restaurar(); }
});

await test("opener no asignable (propiedad de solo lectura): igual cuenta como abierta, sin descarga", () => {
  const win = Object.defineProperty({}, "opener", { get: () => null, set: () => { throw new Error("solo lectura"); } });
  const n = navegador({ pestaña: win });
  try {
    X.exportRoutinePdfHtml(r, rows, true, n.toast, {});
    assert.equal(n.descargas.length, 0);
    assert.equal(n.toasts.length, 1);
  } finally { n.restaurar(); }
});

await test("escritorio sin cambios: descarga el .html (se abre y se imprime solo), sin abrir ventanas", () => {
  const n = navegador({ movil: false, open: () => ({}) });
  try {
    X.exportRoutinePdfHtml(r, rows, true, n.toast, {});
    assert.equal(n.opens.length, 0);
    assert.equal(n.descargas.length, 1);
    assert.deepEqual(n.toasts, ["Archivo descargado - abrilo y se imprime solo"]);
  } finally { n.restaurar(); }
});

await test("barra «Guardar como PDF / Imprimir»: en el documento exportado, llama a print() y se oculta al imprimir", () => {
  const html = X.buildRoutinePdfDocumentHtml(r, rows, true, { currentWeek: 0 }, { autoPrint: true });
  assert.match(html, /<button type="button" onclick="window\.print\(\)">Guardar como PDF \/ Imprimir<\/button>/);
  assert.match(html, /@media print\{\.itpdf-acciones\{display:none!important\}\}/);
  assert.match(html, /Guardar en Archivos/);
  assert.match(html, /Guardar como PDF/);
  const en = X.buildRoutinePdfDocumentHtml(r, rows, false, { currentWeek: 0 }, { autoPrint: true });
  assert.match(en, />Save as PDF \/ Print</);
});

await test("el contenido impreso no cambia: sin la barra, el documento es identico; la vista previa (autoPrint:false) no la lleva", () => {
  const con = X.buildRoutinePdfDocumentHtml(r, rows, true, { currentWeek: 0 }, { autoPrint: true });
  const sin = X.buildRoutinePdfDocumentHtml(r, rows, true, { currentWeek: 0 }, { autoPrint: true, toolbar: false });
  const quitada = con.replace(/<style>\.itpdf-acciones[\s\S]*?<\/style><div class="itpdf-acciones"[\s\S]*?<\/p><\/div>/, "");
  assert.equal(quitada, sin);
  assert.doesNotMatch(X.buildRoutinePdfDocumentHtml(r, rows, true, { currentWeek: 0 }, { autoPrint: false }), /itpdf-acciones/);
  // Todas las semanas de la rutina siguen en el documento.
  for (let w = 1; w <= 4; w++) assert.match(sin, new RegExp(">(▸ )?SEM " + w + "<"));
});

console.log(count + " pruebas ok");
