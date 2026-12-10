// «Descargar PDF»: archivo .pdf REAL generado en el dispositivo (lib/routinePdfFile.js).   node scripts/test-routinePdfFile.mjs
// Comprueba: PDF válido (estructura, xref, longitudes), TODAS las semanas y ejercicios con series/reps/kg/pausa/notas, rutinas de
// 4/6/8/10 semanas y tipos de prescripción distintos, paginación sin cortar tablas ni tarjetas, nombre de archivo descriptivo, sin
// conexiones externas, y la entrega: hoja «Compartir» con un File application/pdf en el teléfono, descarga directa del .pdf si no hay
// Web Share (o en la computadora), cancelación sin avisos falsos y nunca un .html. También los dos botones de la interfaz.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as esbuild from "esbuild";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const imp = (f) => import(pathToFileURL(path.join(ROOT, f)).href);
const X = await imp("lib/routinePdfExport.js");
const F = await imp("lib/routinePdfFile.js");
const L = await imp("lib/routinePdfFileLoader.js");
const D = await imp("components/demo/pdfRutinaDemoData.js");
let count = 0;
async function test(name, fn) { await fn(); count++; console.log("ok -", name); }

/* ── Lector mínimo del PDF generado (estructura + texto por página, en orden de dibujo) ── */
const WIN = { 0x80: "€", 0x85: "…", 0x91: "‘", 0x92: "’", 0x93: "“", 0x94: "”", 0x95: "•", 0x96: "–", 0x97: "—", 0x99: "™" };
function unLit(lit) {
  let o = "";
  for (let i = 1; i < lit.length - 1; i++) {
    let c = lit[i];
    if (c === "\\") {
      const nx = lit[i + 1];
      if (/[0-7]/.test(nx)) { const oc = lit.slice(i + 1, i + 4); o += String.fromCharCode(parseInt(oc, 8)); i += 3; continue; }
      o += nx; i++; continue;
    }
    o += c;
  }
  return [...o].map((ch) => WIN[ch.charCodeAt(0)] || ch).join("");
}
function leerPdf(bytes) {
  const s = Buffer.from(bytes).toString("latin1");
  assert.ok(s.startsWith("%PDF-1.4\n"), "cabecera %PDF-1.4");
  assert.ok(s.trimEnd().endsWith("%%EOF"), "termina en %%EOF");
  const sx = Number(/startxref\n(\d+)\n%%EOF\s*$/.exec(s)[1]);
  assert.equal(s.slice(sx, sx + 4), "xref", "startxref apunta a la tabla xref");
  const m = /xref\n0 (\d+)\n/.exec(s.slice(sx));
  const nObj = Number(m[1]);
  const lines = s.slice(sx).split("\n").slice(2, 2 + nObj);
  lines.slice(1).forEach((ln, i) => {
    const off = Number(ln.slice(0, 10));
    assert.equal(s.slice(off, off + String(i + 1).length + 6), (i + 1) + " 0 obj", "offset xref del objeto " + (i + 1));
  });
  const objs = {};
  for (const mm of s.matchAll(/(\d+) 0 obj\n([\s\S]*?)\nendobj\n/g)) objs[mm[1]] = mm[2];
  const count = Number(/\/Type \/Pages \/Kids \[[^\]]*\] \/Count (\d+)/.exec(objs[2])[1]);
  const pages = [];
  for (const [id, body] of Object.entries(objs)) {
    const sm = /^<< \/Length (\d+) >>\nstream\n([\s\S]*)\nendstream$/.exec(body);
    if (!sm) continue;
    assert.equal(Number(sm[1]), sm[2].length, "/Length exacto del contenido " + id);
    const items = [...sm[2].matchAll(/\/F(\d) ([\d.]+) Tf [^\n]*?1 0 0 1 (-?[\d.]+) (-?[\d.]+) Tm (\((?:\\.|[^\\)])*\)) Tj/g)].map((t) => ({ bold: t[1] === "2", size: +t[2], x: +t[3], y: +t[4], t: unLit(t[5]) }));
    pages.push({ id: Number(id), items });
  }
  pages.sort((a, b) => a.id - b.id);
  assert.equal(pages.length, count, "una página por cada /Kids");
  return { raw: s, pages, count, objs };
}
/** Texto de la página uniendo líneas (las notas largas se envuelven en varias líneas). */
const textoDe = (pdf) => pdf.pages.map((p) => p.items.map((i) => i.t).join(" ")).join(" ").replace(/\s+/g, " ");
const norm = (t) => String(t).replace(/\s+/g, " ").trim();

function generar(r, opts) {
  const rows = X.buildRoutinePdfRows(r, { allEx: [], es: true, progress: {}, currentWeek: 0 });
  const bytes = F.buildRoutinePdfBytes(r, rows, true, Object.assign({ currentWeek: 0, createdAt: new Date("2026-12-10T12:00:00Z") }, opts));
  return { r, rows, bytes, pdf: leerPdf(bytes) };
}

/** Comprueba que cada ejercicio, cada semana y cada valor (series/reps/kg/pausa) y nota está en el PDF. */
function verificarContenido(r, pdf) {
  const txt = textoDe(pdf);
  const pausa = (v) => (/^\d+$/.test(String(v).trim()) ? (() => { const n = parseInt(v); if (n < 60) return n + "s"; const m = Math.floor(n / 60), rr = n % 60; return rr === 0 ? m + "min" : m + "m" + rr + "s"; })() : String(v).trim());
  const items = pdf.pages.flatMap((p) => p.items.map((i) => i.t));
  for (const d of r.days) {
    for (const ex of [].concat(d.warmup || [], d.exercises || [])) {
      assert.ok(txt.includes(norm(ex.name)), "ejercicio en el PDF: " + ex.name);
      const wks = Array.isArray(ex.weeks) ? ex.weeks : [];
      wks.forEach((w, i) => {
        const x = w && typeof w === "object" ? w : {};
        for (const [k, base, f] of [["sets", ex.sets, String], ["reps", ex.reps, String], ["kg", ex.kg, String], ["pausa", ex.pause, pausa]]) {
          const v = x[k] !== undefined && x[k] !== null && String(x[k]).trim() !== "" ? x[k] : base;
          if (v === undefined || v === null || String(v).trim() === "") continue;
          assert.ok(items.includes(f(v)), ex.name + " SEM " + (i + 1) + " " + k + "=" + f(v));
        }
        if (x.note && String(x.note).trim()) assert.ok(txt.includes(norm(x.note)), "nota completa " + ex.name + " SEM " + (i + 1));
      });
    }
  }
  return txt;
}

await test("PDF válido: cabecera, xref con offsets exactos, /Length exacto, una página por /Kids, fuentes estándar y metadatos", () => {
  const { pdf } = generar(D.rutinaDeSemanas(4));
  assert.ok(pdf.count >= 1);
  assert.match(pdf.objs[3], /\/BaseFont \/Helvetica \/Encoding \/WinAnsiEncoding/);
  assert.match(pdf.objs[4], /\/BaseFont \/Helvetica-Bold/);
  assert.match(pdf.objs[5], /\/Title /);
  assert.match(pdf.objs[5], /\/CreationDate \(D:20261210120000Z\)/);
  assert.match(pdf.raw, /\/MediaBox \[0 0 595\.28 841\.89\]/, "A4");
});

for (const n of [4, 6, 8, 10]) {
  await test("rutina de " + n + " semanas: todas las semanas de todos los ejercicios con series, reps, kg, pausa y notas", () => {
    const r = D.rutinaDeSemanas(n);
    const { pdf } = generar(r);
    const txt = verificarContenido(r, pdf);
    const exs = r.days.reduce((a, d) => a + d.warmup.length + d.exercises.length, 0);
    for (let w = 1; w <= n; w++) {
      const veces = pdf.pages.flatMap((p) => p.items).filter((i) => i.size === 7.5 && (i.t === "SEM " + w || i.t === "» SEM " + w)).length;
      assert.equal(veces, exs, "SEM " + w + " aparece una vez por ejercicio (" + exs + ")");
    }
    assert.doesNotMatch(txt, new RegExp("SEM " + (n + 1) + "\\b"), "no inventa semanas");
    assert.ok(txt.includes("Alumno Demo") && txt.includes("Fuerza base · " + n + " semanas"));
    assert.ok(txt.includes("DIA 1") && txt.includes("DIA 2"));
    assert.ok(txt.includes("ENTRADA EN CALOR") && txt.includes("BLOQUE PRINCIPAL"));
    // 10 semanas → tablas de 5 + 5 (nunca más de 8 columnas)
    const maxCols = Math.max(...pdf.pages.flatMap((p) => { const ys = {}; p.items.filter((i) => /^(» )?SEM \d+$/.test(i.t)).forEach((i) => { ys[i.y] = (ys[i.y] || 0) + 1; }); return Object.values(ys); }));
    assert.ok(maxCols <= X.PDF_MAX_WEEK_COLS, "como máximo 8 semanas por tabla (hay " + maxCols + ")");
    if (n === 10) assert.equal(maxCols, 5);
  });
}

await test("tipos de prescripción: carga/reps/series/pausa/manual, kg de texto (PC+5), pausa no numérica, valores heredados y sin semanas", () => {
  for (const r of [D.rutinaMixta(), D.rutinaBorde()]) {
    const { pdf } = generar(r);
    const txt = verificarContenido(r, pdf);
    if (r.id === "demo-mixta") {
      for (const l of ["Progresión: + Carga", "Progresión: + Series", "Progresión: - Pausa"]) assert.ok(txt.includes(l), l);
      assert.ok(txt.includes("Valores base (sin progresión semanal configurada)"), "ejercicio sin semanas: valores base");
      assert.ok(txt.includes("30 s"), "reps de texto");
      assert.ok(txt.includes("SEM 10"));
    } else {
      for (const v of ["PC", "PC+5", "PC+10", "90-120", "2min", "12.5", "17.5", "45s"]) assert.ok(pdf.pages.flatMap((p) => p.items).some((i) => i.t === v), v);
      assert.ok(txt.includes('Nombre con <b>HTML</b> & "comillas"'), "texto literal, sin interpretar HTML");
      assert.ok(txt.includes("Notas del plan".toUpperCase()), "notas largas del plan en su recuadro");
      assert.ok(txt.includes(norm(r.note)), "nota larga del plan completa");
      assert.ok(txt.includes("Los valores en gris provienen de la configuración base"), "leyenda de valores heredados");
    }
  }
});

await test("paginación: ninguna tabla cortada entre páginas y cada tarjeta entera en una página (rutina larga de 5 días × 10 semanas)", () => {
  const r = D.rutinaLarga(10);
  const { pdf } = generar(r);
  assert.ok(pdf.count > 5, "varias páginas (" + pdf.count + ")");
  const nombres = new Set(r.days.flatMap((d) => [].concat(d.warmup, d.exercises).map((e) => e.name)));
  pdf.pages.forEach((p, pi) => {
    const t = p.items.map((i) => i.t);
    const k = (s) => t.filter((x) => x === s).length;
    assert.equal(k("SERIES"), k("PAUSA"), "pág. " + (pi + 1) + ": cada tabla completa (SERIES y PAUSA en la misma página)");
    assert.equal(k("SERIES"), k("REPS"));
    assert.equal(k("SERIES"), k("KG"));
    p.items.forEach((i) => assert.ok(i.y > 28 && i.y < 841.89 - 20, "texto dentro de la página (y=" + i.y + ")"));
  });
  // Tarjeta entera: desde el nombre del ejercicio hasta el próximo nombre, todo en la misma página.
  const seq = pdf.pages.flatMap((p, pi) => p.items.map((i) => ({ t: i.t, pi })));
  let actual = null;
  seq.forEach((s) => {
    if (nombres.has(s.t)) actual = s;
    else if (/^DIA \d/.test(s.t) || /ENTRADA EN CALOR|BLOQUE PRINCIPAL/.test(s.t)) actual = null;
    else if (actual && (s.t === "SERIES" || /^Nota semana/.test(s.t))) assert.equal(s.pi, actual.pi, "tarjeta «" + actual.t + "» cortada entre páginas");
  });
  // Títulos de día y de bloque nunca solos al pie de una página
  pdf.pages.forEach((p, pi) => {
    const last = p.items.filter((i) => !/^(DOCUMENTO GENERADO|Página )/.test(i.t)).slice(-1)[0];
    if (last && pi < pdf.pages.length - 1) assert.doesNotMatch(last.t, /^(DIA \d|BLOQUE PRINCIPAL|ENTRADA EN CALOR|\d+ ejercicios?)$/, "título huérfano al pie de la pág. " + (pi + 1));
  });
  assert.ok(pdf.pages.every((p, pi) => p.items.some((i) => i.t === "Página " + (pi + 1) + " de " + pdf.count)), "número de página en cada hoja");
});

await test("sin conexiones externas: el PDF no tiene enlaces, acciones ni JavaScript, y el generador no usa red ni almacenamiento", () => {
  const { pdf } = generar(D.rutinaLarga(8));
  assert.doesNotMatch(pdf.raw, /\/URI|\/Launch|\/JavaScript|\/JS |\/OpenAction|\/AA |https?:\/\//);
  for (const f of ["lib/routinePdfFile.js", "lib/routinePdfFileLoader.js"]) {
    const code = fs.readFileSync(path.join(ROOT, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
    assert.doesNotMatch(code, /fetch\(|XMLHttpRequest|WebSocket|sendBeacon|supabase|localStorage|sessionStorage|https?:\/\//i, f);
  }
});

await test("tamaño razonable y texto real (no imagen): sin /Image ni /XObject, fuentes no incrustadas", () => {
  const sizes = [4, 8, 10].map((n) => generar(D.rutinaDeSemanas(n)).bytes.length);
  sizes.forEach((b) => assert.ok(b < 120 * 1024, "rutina de 2 días < 120 KB (" + b + ")"));
  const big = generar(D.rutinaLarga(10));
  assert.ok(big.bytes.length < 600 * 1024, "rutina larga 5 días × 8 ejercicios × 10 semanas < 600 KB (" + big.bytes.length + ")");
  assert.doesNotMatch(big.pdf.raw, /\/Image|\/XObject|\/FontFile/);
});

await test("caracteres: tildes y ñ se conservan; símbolos sin equivalente se aproximan sin romper el archivo", () => {
  const r = D.rutinaDeSemanas(4);
  r.name = "Año fuerte − ñandú ▸ “pro” 💪";
  r.days[0].exercises[0].name = "Extensión de cuádriceps ≥ 3×10";
  const { pdf } = generar(r);
  const txt = textoDe(pdf);
  assert.ok(txt.includes("Año fuerte - ñandú » “pro” ?"), txt.slice(0, 200));
  assert.ok(txt.includes("Extensión de cuádriceps >= 3×10"));
});

await test("nombre de archivo descriptivo y seguro: rutina, alumno y semanas, sin tildes ni símbolos", () => {
  assert.equal(F.routinePdfFileName({ name: "Hipertrofia · Fase 2", alumno: "José Pérez", days: [{ exercises: [{ weeks: [{}, {}, {}, {}, {}, {}] }] }] }, true), "IronTrack_Hipertrofia-Fase-2_Jose-Perez_6-semanas.pdf");
  assert.equal(F.routinePdfFileName(D.rutinaDeSemanas(8), true), "IronTrack_Fuerza-base-8-semanas_Alumno-Demo.pdf", "no repite las semanas si ya están en el nombre");
  assert.equal(F.routinePdfFileName({ name: "", days: [] }, true), "IronTrack_Rutina.pdf");
  assert.match(F.routinePdfFileName({ name: "../../x<y>:z", alumno: "", days: [] }, true), /^IronTrack_x-y-z\.pdf$/);
});

/* ── Entrega del archivo ── */
function entorno({ share, canShare = true, movil = true } = {}) {
  const reg = { compartidos: [], descargas: [], blobs: [], toasts: [], revocadas: [] };
  class FakeBlob { constructor(parts, o) { this.parts = parts; this.type = (o && o.type) || ""; reg.blobs.push(this); } }
  class FakeFile extends FakeBlob { constructor(parts, name, o) { super(parts, o); this.name = name; } }
  const nav = share === undefined ? {} : {
    canShare: (d) => canShare && !!(d && d.files && d.files.every((f) => f instanceof FakeFile && f.type === "application/pdf")),
    share: (d) => { reg.compartidos.push(d); return share(d); },
  };
  const env = {
    navigator: nav,
    preferShare: movil,
    File: FakeFile, Blob: FakeBlob,
    URL: { createObjectURL: (b) => { reg.ultimoBlob = b; return "blob:demo/" + reg.blobs.length; }, revokeObjectURL: (u) => reg.revocadas.push(u) },
    setTimeout: (fn) => fn(),
    document: {
      createElement: () => ({ style: {}, click() { reg.descargas.push({ href: this.href, download: this.download, type: reg.ultimoBlob && reg.ultimoBlob.type }); }, remove() {} }),
      body: { appendChild() {} },
    },
  };
  reg.toast = (t) => reg.toasts.push(t);
  return { env, reg };
}
const r4 = D.rutinaDeSemanas(4);
const rows4 = X.buildRoutinePdfRows(r4, { allEx: [], es: true, progress: {}, currentWeek: 0 });

await test("teléfono con Web Share de archivos: abre «Compartir» con UN File .pdf (application/pdf), sin descarga ni .html", async () => {
  const { env, reg } = entorno({ share: () => Promise.resolve() });
  const res = await F.downloadRoutinePdfFile(r4, rows4, true, reg.toast, { currentWeek: 0 }, env);
  assert.equal(res, "shared");
  assert.equal(reg.compartidos.length, 1);
  const f = reg.compartidos[0].files[0];
  assert.equal(f.type, "application/pdf");
  assert.equal(f.name, "IronTrack_Fuerza-base-4-semanas_Alumno-Demo.pdf");
  const b = f.parts[0];
  assert.ok(b instanceof Uint8Array && Buffer.from(b.slice(0, 5)).toString() === "%PDF-", "el archivo compartido es el PDF real");
  assert.equal(reg.descargas.length, 0);
  assert.ok(reg.blobs.every((x) => x.type === "application/pdf"), "nunca un text/html");
  assert.deepEqual(reg.toasts, ["PDF listo para guardar o compartir."]);
});

await test("si el usuario cierra la hoja «Compartir» (AbortError): sin descarga y sin avisos", async () => {
  const { env, reg } = entorno({ share: () => Promise.reject(Object.assign(new Error("x"), { name: "AbortError" })) });
  assert.equal(await F.downloadRoutinePdfFile(r4, rows4, true, reg.toast, {}, env), "cancelled");
  assert.equal(reg.descargas.length, 0);
  assert.deepEqual(reg.toasts, []);
});

await test("si «Compartir» no está permitido (NotAllowedError) o lanza: descarga directa del .pdf", async () => {
  for (const share of [() => Promise.reject(Object.assign(new Error("x"), { name: "NotAllowedError" })), () => { throw new TypeError("x"); }]) {
    const { env, reg } = entorno({ share });
    assert.equal(await F.downloadRoutinePdfFile(r4, rows4, true, reg.toast, {}, env), "downloaded");
    assert.equal(reg.descargas.length, 1);
    assert.equal(reg.descargas[0].download, "IronTrack_Fuerza-base-4-semanas_Alumno-Demo.pdf");
    assert.equal(reg.descargas[0].type, "application/pdf");
  }
});

await test("sin Web Share de archivos (navegador viejo, canShare falso) o en la computadora: descarga directa del .pdf y aviso con el nombre", async () => {
  for (const cfg of [{ share: undefined }, { share: () => Promise.resolve(), canShare: false }, { share: () => Promise.resolve(), movil: false }]) {
    const { env, reg } = entorno(cfg);
    assert.equal(await F.downloadRoutinePdfFile(r4, rows4, true, reg.toast, {}, env), "downloaded");
    assert.equal(reg.compartidos.length, 0);
    assert.equal(reg.descargas.length, 1);
    assert.match(reg.descargas[0].download, /\.pdf$/);
    assert.equal(reg.descargas[0].type, "application/pdf");
    assert.deepEqual(reg.toasts, ["PDF descargado: IronTrack_Fuerza-base-4-semanas_Alumno-Demo.pdf"]);
    assert.doesNotMatch(reg.toasts.join(" "), /bloquead|pestaña/i, "sin avisos del flujo de impresión");
    assert.equal(reg.revocadas.length, 1, "la URL temporal se libera");
  }
});

await test("si la generación falla: aviso que sugiere «Imprimir rutina», sin descargas", async () => {
  const { env, reg } = entorno({ share: () => Promise.resolve() });
  const res = await F.downloadRoutinePdfFile(null, rows4, true, reg.toast, {}, env);
  assert.equal(res, "error");
  assert.equal(reg.descargas.length + reg.compartidos.length, 0);
  assert.match(reg.toasts[0], /Imprimir rutina/);
});

await test("carga diferida: con el módulo ya cargado, el PDF se entrega en el MISMO toque (sincrónico, iPhone exige el gesto)", async () => {
  L._resetRoutinePdfFileLoader();
  let cargas = 0;
  const importer = () => { cargas++; return F; };
  await L.prepareRoutinePdfFile(importer);
  await L.prepareRoutinePdfFile(importer);
  assert.equal(cargas, 1, "se carga una sola vez");
  let sincronico = false;
  const p = L.withRoutinePdfFile(() => { sincronico = true; }, importer);
  assert.equal(sincronico, true, "el callback corre en el mismo tick del toque");
  await p;
  L._resetRoutinePdfFileLoader();
  let fallo = 0;
  await L.prepareRoutinePdfFile(() => { fallo++; throw new Error("sin red"); }).catch(() => {});
  await L.prepareRoutinePdfFile(importer);
  assert.equal(fallo, 1, "un fallo de carga no queda cacheado: se reintenta");
  L._resetRoutinePdfFileLoader();
});

await test("interfaz: «Descargar PDF» (principal) e «Imprimir rutina» (secundario), cada uno llama a su acción", async () => {
  const out = await esbuild.build({
    entryPoints: [path.join(ROOT, "components/student-plan/RoutinePdfDownloadButton.jsx")],
    bundle: true, write: false, format: "esm", platform: "node", jsx: "automatic", external: ["react", "react-dom"], logLevel: "silent",
  });
  const tmp = path.join(ROOT, "scripts", ".tmp-pdfbtn-" + process.pid + ".mjs");
  fs.writeFileSync(tmp, out.outputFiles[0].text);
  try {
    const React = (await import("react")).default;
    const { renderToStaticMarkup } = await import("react-dom/server");
    const Btn = (await import(pathToFileURL(tmp).href)).default;
    const html = renderToStaticMarkup(React.createElement(Btn, { msg: (a) => a, onDownload() {}, onPrint() {} }));
    assert.match(html, /data-testid="rutina-pdf-descargar"[^>]*>[\s\S]*Descargar PDF/);
    assert.match(html, /data-testid="rutina-pdf-imprimir"[^>]*>Imprimir rutina</);
    assert.ok(html.indexOf("Descargar PDF") < html.indexOf("Imprimir rutina"), "la descarga va primero (principal)");
    assert.match(html, /min-height:48px/, "botón secundario de 48 px (≥ 44 px)");
  } finally { fs.rmSync(tmp, { force: true }); }
  const app = fs.readFileSync(path.join(ROOT, "App.jsx"), "utf8");
  assert.match(app, /onDownload=\{function\(\)\{ downloadRoutinePdf\(r\); \}\} onPrint=\{function\(\)\{ printRoutinePdf\(r\); \}\}/);
  assert.match(app, /const downloadRoutinePdf = \(r\) => \{[\s\S]*?withRoutinePdfFile\(\(m\) => m\.downloadRoutinePdfFile\(/);
  assert.match(app, /const printRoutinePdf = \(r\) => \{[\s\S]*?exportRoutinePdfHtml\(/);
});

console.log(count + " pruebas ok");
