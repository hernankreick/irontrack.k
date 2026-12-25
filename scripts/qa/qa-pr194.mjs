// QA de la demo del PR #194 (demo/qa-pr194.html, datos ficticios, solo Preview). Opcional: no es una suite test-*.mjs.
// Uso:  node scripts/qa/qa-pr194.mjs --out <carpeta> [--dist <dir>] [--browser chromium|webkit] [--widths 375,390,430,768]
//   Chromium: gestos tactiles reales por CDP (mantener + arrastrar, deslizar para hacer scroll). WebKit (motor de Safari): sin CDP, asi que los
//   gestos tactiles NO se automatizan; se ejecuta con mouse/teclado y se informan como "no ejecutadas" las pruebas tactiles. Ninguna prueba
//   de WebKit equivale a Safari en un iPhone real.
//   Sin --dist compila como Preview simulado (VERCEL_ENV=preview, backend .invalid) y también Production para comprobar que la demo NO se genera allí.
// Verifica (oscuro y claro, iPhone 390 px + overflow a 375/430): aislamiento (red bloqueada, almacenamiento en memoria: un canario en el
// localStorage REAL no se lee ni se pisa, 0 pedidos externos salvo fuentes), el bundle de la demo sin Supabase, y los flujos del PR con los
// componentes reales: 82,5 -> 82.5; scroll vertical/diagonal NO registra y el horizontal sí; Ajustes/Perfil/Historial abren y cierran (Escape y
// fondo); fallo de red / respuesta nula / vacía NO muestran éxito y no persisten; éxito persiste; doble toque en Guardar = 1 sola creación.
// Además (demo/pdf-rutina.html, botones reales): «Descargar PDF» entrega un .pdf válido (descarga directa, o la hoja «Compartir» con un File
// application/pdf si el navegador la ofrece), sin pestañas ni .html; «Imprimir rutina» abre una pestaña, sin descarga del .html ni aviso de bloqueo.
// Además (demo/rutinas-sin-asignar.html, Rutinas real, servidor ficticio persistente): crear sin alumno, guardar, RECARGAR, reabrir, editar,
// «Listo» en el selector y «Asignar» visible; la alumna conserva su rutina y su semana hasta asignar y después recibe la nueva en Semana 1.
// Además («Dictar rutina», demo/rutinas-sin-asignar.html, Nueva rutina real): el texto se ESCRIBE en el campo (NO es el micrófono del iPhone); caso base
// 7 series / 38 reps / 2.530 kg / 13 min, pausa del press a 2 min (10 min), cambiar el texto pide revisar, crear sin asignar, guardar, RECARGAR, dos días.
// Además (demo/descanso-proximo.html, WorkoutScreen real): el «Próximo:» del descanso indica la serie que sigue durante un día completo, y el
// descanso se cierra solo a 0:00 con «¡Pausa lista!» (también al volver de segundo plano y tras la última serie), como en la app.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { chromiumPath, resolvePlaywright } from "./lib.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..", "..");
const DEMO = "demo/qa-pr194.html";

function parseArgs(argv) {
  const o = { browser: "chromium", widths: [375, 390, 430, 768] };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--out") o.out = path.resolve(argv[++i]);
    else if (argv[i] === "--dist") o.dist = path.resolve(argv[++i]);
    else if (argv[i] === "--browser") o.browser = argv[++i];
    else if (argv[i] === "--widths") o.widths = argv[++i].split(",").map(Number);
    else throw new Error("Opcion desconocida: " + argv[i]);
  }
  if (!o.out) throw new Error("Falta --out <carpeta>");
  return o;
}
function build(outDir, target) {
  const env = { ...process.env, VERCEL: "1", VERCEL_ENV: target };
  if (target === "preview") Object.assign(env, { VITE_SUPABASE_URL: "https://sin-backend.invalid", VITE_SUPABASE_ANON_KEY: "mock-anon-key-preview-qa" });
  else Object.assign(env, { VITE_SUPABASE_URL: "https://qa-produccion.example-host.com", VITE_SUPABASE_ANON_KEY: "mock-anon-key-production-qa" });
  const r = spawnSync(process.execPath, [path.join(ROOT, "node_modules/vite/bin/vite.js"), "build", "--outDir", outDir, "--emptyOutDir"], { cwd: ROOT, env, encoding: "utf8" });
  if (r.status !== 0) throw new Error("build " + target + " fallo:\n" + (r.stdout + r.stderr).slice(-2000));
}
function serve(dist) {
  const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".woff": "font/woff", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json" };
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const f = path.join(dist, decodeURIComponent(req.url.split("?")[0]));
      if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end("no existe"); return; }
      res.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream" });
      fs.createReadStream(f).pipe(res);
    }).listen(0, "127.0.0.1", () => resolve({ server, port: server.address().port }));
  });
}
/** Chunks JS alcanzables desde el HTML de la demo (import estático/dinámico). */
function chunksDeLaDemo(dist, demo = DEMO) {
  const html = fs.readFileSync(path.join(dist, demo), "utf8");
  const queue = [...html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.js)"/g)].map((m) => m[1]);
  const seen = new Set();
  while (queue.length) {
    const rel = queue.pop();
    if (seen.has(rel)) continue;
    const f = path.join(dist, rel);
    if (!fs.existsSync(f)) continue;
    seen.add(rel);
    const code = fs.readFileSync(f, "utf8");
    for (const m of code.matchAll(/["']\.\/([\w.-]+\.js)["']/g)) queue.push("assets/" + m[1]);
  }
  return [...seen];
}

async function main() {
  const o = parseArgs(process.argv.slice(2));
  fs.mkdirSync(o.out, { recursive: true });
  const failures = [];
  const ok = (cond, msg) => { if (!cond) failures.push(msg); return !!cond; };
  let dist = o.dist;
  if (!dist) {
    dist = path.join(os.tmpdir(), "irontrack-pr194-prev-" + Date.now()); build(dist, "preview");
    const prod = path.join(os.tmpdir(), "irontrack-pr194-prod-" + Date.now()); build(prod, "production");
    const prodHasDemo = fs.existsSync(path.join(prod, DEMO)) || fs.readdirSync(path.join(prod, "assets")).some((f) => f.endsWith(".js") && /qaPr194|Demo QA · PR #194/.test(fs.readFileSync(path.join(prod, "assets", f), "utf8")));
    ok(!prodHasDemo, "Production contiene la demo QA (HTML o codigo)");
    ok(!fs.existsSync(path.join(prod, "demo/descanso-proximo.html")), "Production contiene la demo del descanso (demo/descanso-proximo.html)");
    ok(!fs.existsSync(path.join(prod, "demo/rutinas-sin-asignar.html")) && !fs.readdirSync(path.join(prod, "assets")).some((f) => f.endsWith(".js") && /irontrack-demo-rutinas-sin-asignar|Demo QA · Rutinas sin asignar/.test(fs.readFileSync(path.join(prod, "assets", f), "utf8"))), "Production contiene la demo de rutinas sin asignar");
    console.log("Production sin demo:", !prodHasDemo);
  }
  if (!fs.existsSync(path.join(dist, DEMO))) throw new Error("El build no contiene " + DEMO + " (debe ser Preview)");
  // El bundle de la demo no debe llevar Supabase ni el host del backend del build.
  const chunks = chunksDeLaDemo(dist);
  const sospechosos = chunks.filter((rel) => /supabase\.co|createClient|\/rest\/v1|sin-backend\.invalid|mock-anon-key/i.test(fs.readFileSync(path.join(dist, rel), "utf8")));
  ok(sospechosos.length === 0, "El bundle de la demo contiene Supabase/host de backend: " + sospechosos.join(", "));
  const sospechososSA = chunksDeLaDemo(dist, "demo/rutinas-sin-asignar.html").filter((rel) => /supabase\.co|createClient|\/rest\/v1|sin-backend\.invalid|mock-anon-key/i.test(fs.readFileSync(path.join(dist, rel), "utf8")));
  ok(sospechososSA.length === 0, "El bundle de la demo de rutinas sin asignar contiene Supabase/host de backend: " + sospechososSA.join(", "));
  console.log("Chunks de la demo:", chunks.length, "· con Supabase:", sospechosos.length);

  const pw = resolvePlaywright();
  const esChromium = o.browser === "chromium";
  if (!pw[o.browser]) throw new Error("Navegador desconocido: " + o.browser);
  const browser = await pw[o.browser].launch(esChromium ? { executablePath: chromiumPath() } : {});
  const omitidas = [];                       // pruebas NO ejecutadas (con motivo): nunca se cuentan como aprobadas
  const { server, port } = await serve(dist);
  const resultados = [];

  for (const colorScheme of ["dark", "light"]) {
    for (const width of o.widths) {
      const id = o.browser + ":" + colorScheme + "@" + width;
      const full = width === 390;
      const ctx = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, colorScheme });
      const externos = [];
      await ctx.route("**/*", (route) => {
        const u = new URL(route.request().url());
        if (u.hostname === "127.0.0.1" && String(u.port) === String(port)) return route.continue();
        externos.push(route.request().method() + " " + u.hostname);
        return route.abort();
      });
      // Canario en el localStorage REAL (corre antes que cualquier script de la página): la demo no debe leerlo ni pisarlo.
      await ctx.addInitScript(() => { try { if (!sessionStorage.getItem("__init")) { localStorage.setItem("it_canario", "real"); sessionStorage.setItem("__init", "1"); } } catch (e) {} });
      const page = await ctx.newPage();
      const errores = [];
      page.on("pageerror", (e) => errores.push(String(e).slice(0, 200)));
      const wait = (ms) => page.waitForTimeout(ms);
      const shot = (n) => page.screenshot({ path: path.join(o.out, id.replace(/[:@]/g, "_") + "_" + n + ".png"), fullPage: false });
      const click = (re) => page.evaluate((src) => { const r = new RegExp(src); const b = [...document.querySelectorAll("button")].find((e) => e.getBoundingClientRect().width > 0 && !e.disabled && r.test(((e.getAttribute("aria-label") || "") + " " + (e.innerText || "")).trim())); if (!b) return false; b.scrollIntoView({ block: "center" }); b.click(); return true; }, re.source);
      const txt = () => page.evaluate(() => document.body.innerText.replace(/ /g, " "));
      // Solo el aviso (ToastBanner): el texto de las instrucciones de la demo también menciona estos mensajes.
      const toast = () => page.evaluate(() => [...document.querySelectorAll('[role="status"][aria-atomic="true"]')].map((e) => e.innerText).join(" ").trim());
      const num = (sel) => page.evaluate((s) => Number((document.querySelector(s) || {}).textContent), sel);
      const flow = {};
      await page.goto("http://127.0.0.1:" + port + "/" + DEMO, { waitUntil: "load" });
      await wait(800);

      // Aislamiento
      flow.storageEnMemoria = /en memoria/.test(await page.evaluate(() => (document.querySelector("[data-qa-storage]") || {}).textContent || ""));
      flow.redBloqueada = /bloqueada/.test(await page.evaluate(() => (document.querySelector("[data-qa-red]") || {}).textContent || ""));
      flow.noLeeElCanario = await page.evaluate(() => localStorage.getItem("it_canario") === null && localStorage.length === 0);
      await page.evaluate(() => { localStorage.setItem("it_escritura_demo", "x"); sessionStorage.setItem("it_escritura_demo", "x"); });

      const overflow0 = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
      await shot("01_inicio");
      // ── 0 · Reordenamiento de ejercicios (componentes REALES: DaySection / ExerciseCard / RutinaView) ──
      {
        const cdp0 = esChromium ? await ctx.newCDPSession(page) : null;
        const handles = () => page.evaluate(() => [...document.querySelectorAll('button[aria-label="Reordenar ejercicio"]')].map((b) => { const r = b.getBoundingClientRect(); return { n: b.parentElement.innerText.split("\n")[0].replace(/ \(demo\)/, "").trim(), x: r.left + r.width / 2, y: r.top + r.height / 2 }; }));
        const orden = async () => (await handles()).map((h) => h.n);
        const CLAVE = { Plancha: "cal:plank", "Movilidad de cadera": "cal:mob", Sentadilla: "sq", "Press de banca": "bp", "Peso muerto": "dl", "Remo con barra": "row", "Curl de bíceps": "curl" };
        const ordenServidor = () => page.evaluate(() => (document.querySelector("[data-qa-resumen-fila]") || {}).textContent || "").then((t) => [...t.matchAll(/(?:cal:)?[a-z]+(?= \d+x)/g)].map((m) => m[0]));
        const esperadoServidor = (nombres) => nombres.map((x) => CLAVE[x]);
        // Determinismo: las tarjetas animan su entrada (translateY + opacidad con retardo escalonado) y las fuentes cargan tarde en un navegador
        // en frío: arrastrar con coordenadas leidas durante esa animación falla en WebKit (primera carga). Se espera a que terminen.
        const quieto = async () => {
          await page.evaluate(() => Promise.all([(document.fonts && document.fonts.ready) || null, ...document.getAnimations().map((a) => a.finished.catch(() => null))]));
          // layout estable: las posiciones de las asas no cambian entre dos lecturas separadas (fuentes que cargan tarde, imagenes, scroll anclado)
          let previo = "";
          for (let k = 0; k < 25; k++) {
            const ahora = JSON.stringify(await page.evaluate(() => [window.scrollY, document.documentElement.scrollHeight, ...[...document.querySelectorAll('button[aria-label="Reordenar ejercicio"]')].map((b) => Math.round(b.getBoundingClientRect().top * 10) / 10)]));
            if (ahora === previo) return;
            previo = ahora; await wait(120);
          }
        };
        const traer = async (i, yDeseada = 520) => { await quieto(); await page.evaluate(([k, yy]) => { const b = document.querySelectorAll('button[aria-label="Reordenar ejercicio"]')[k]; const r = b.getBoundingClientRect(); window.scrollBy(0, r.top - yy); }, [i, yDeseada]); await wait(200); return (await handles())[i]; };
        const overlay = () => page.evaluate(() => { const els = [...document.querySelectorAll("div")].filter((d) => getComputedStyle(d).position === "fixed" && d.querySelector('button[aria-label="Reordenar ejercicio"]')); if (!els.length) return null; const r = els[els.length - 1].getBoundingClientRect(); return { cy: r.top + r.height / 2, top: r.top, left: r.left, h: r.height, dentroDeLaTarjeta: !!els[els.length - 1].closest(".it-routine-card-wrap") }; });
        const rondas = { overlayOk: [], scrollDelta: [] };
        // Arrastre: Chromium = toque real (mantener ~0,3 s y mover); WebKit = mouse (sin CDP no hay gestos tactiles automatizables)
        const arrastrar = async (i, j, { medir, yDeseada } = {}) => {
          const a = await traer(i, yDeseada); const b = (await handles())[j]; const y1 = b.y + (j > i ? 14 : -14);
          const scrollIni = await page.evaluate(() => window.scrollY);
          const izqTarjeta = await page.evaluate((k) => document.querySelectorAll('button[aria-label="Reordenar ejercicio"]')[k].parentElement.getBoundingClientRect().left, i);
          if (esChromium) {
            await cdp0.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: a.x, y: a.y }] });
            await wait(330);                                          // pulsación sostenida: activa el arrastre sin interferir con el scroll
            const pasos = 14;
            for (let k = 1; k <= pasos; k++) {
              const y = a.y + ((y1 - a.y) * k) / pasos;
              await cdp0.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: a.x, y }] }); await wait(20);
              if (medir && k === Math.floor(pasos / 2)) { const ov = await overlay(); const ok1 = !!ov && !ov.dentroDeLaTarjeta && Math.abs(ov.cy - y) <= 14 && Math.abs(ov.left - izqTarjeta) <= 8 && ov.top >= -5 && ov.top < 844; rondas.overlayOk.push(ok1); if (!ok1) console.log("detalle overlay:", JSON.stringify({ ov, dedoY: Math.round(y), izqTarjeta: Math.round(izqTarjeta) })); }
            }
            await cdp0.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
          } else {
            await page.mouse.move(a.x, a.y); await page.mouse.down();
            for (let k = 1; k <= 14; k++) {
              const y = a.y + ((y1 - a.y) * k) / 14;
              await page.mouse.move(a.x, y); await wait(20);
              if (medir && k === 7) { const ov = await overlay(); const ok1 = !!ov && !ov.dentroDeLaTarjeta && Math.abs(ov.cy - y) <= 14 && Math.abs(ov.left - izqTarjeta) <= 8 && ov.top >= -5 && ov.top < 844; rondas.overlayMouseOk = (rondas.overlayMouseOk || []).concat([ok1]); if (!ok1) console.log("detalle overlay (mouse):", JSON.stringify({ ov, y: Math.round(y), izqTarjeta: Math.round(izqTarjeta) })); }
            }
            await page.mouse.up();
          }
          rondas.scrollDelta.push(Math.abs((await page.evaluate(() => window.scrollY)) - scrollIni));
          await wait(450);
        };
        const igual = (x, y) => JSON.stringify(x) === JSON.stringify(y);
        const sinRepetidos = (arr) => new Set(arr).size === arr.length;
        const barra0 = () => page.evaluate(() => !!document.querySelector(".it-routines-unsaved.is-visible"));
        const guardar0 = () => click(/Guardar cambios|Save changes/);
        const modo0 = (m) => page.locator('[data-qa-modo="' + m + '"]').click();
        await page.evaluate(() => document.querySelector("#rutinas").scrollIntoView());
        const inicial = ["Plancha", "Movilidad de cadera", "Sentadilla", "Press de banca", "Peso muerto", "Remo con barra"];
        flow.reordenInicial = igual(await orden(), inicial);

        // R1 · mismo bloque: Sentadilla pasa detrás de Peso muerto. Sin escritura oculta; el overlay del arrastre sigue al dedo.
        const upd0 = await num("[data-qa-updates]");
        await arrastrar(2, 4, { medir: true, yDeseada: 400 });
        const tras1 = await orden();
        if (!igual(tras1, ["Plancha", "Movilidad de cadera", "Press de banca", "Peso muerto", "Sentadilla", "Remo con barra"])) console.log("detalle R1 (" + id + ") orden obtenido:", JSON.stringify(tras1), "scrollY:", await page.evaluate(() => window.scrollY));
        flow.reordenMismoBloque = igual(tras1, ["Plancha", "Movilidad de cadera", "Press de banca", "Peso muerto", "Sentadilla", "Remo con barra"]);
        flow.reordenSinEscrituraOculta = (await num("[data-qa-updates]")) === upd0 && (await num("[data-qa-creates]")) === 0;
        flow.reordenMarcaCambiosPendientes = await barra0();
        if (esChromium) flow.reordenOverlaySigueAlDedo = rondas.overlayOk.length > 0 && rondas.overlayOk.every(Boolean);
        else {
          flow.reordenOverlaySigueAlPunteroMouse = (rondas.overlayMouseOk || []).length > 0 && rondas.overlayMouseOk.every(Boolean);
          omitidas.push(id + ": posición del overlay bajo el DEDO (requiere gesto tactil; WebKit sin CDP). Con mouse sí se midió (reordenOverlaySigueAlPunteroMouse)");
        }
        // :hover aplica translateY(-2px) a proposito (y en iOS queda "pegado" tras un toque): por eso el overlay va en un portal. Aqui se comprueba
        // el estado en reposo, sin puntero sobre la tarjeta.
        await page.mouse.move(1, 1); await wait(350);
        flow.reordenTarjetaSinTransformPermanente = await page.evaluate(() => [...document.querySelectorAll(".it-routine-card-wrap")].every((c) => getComputedStyle(c).transform === "none"));
        await shot("reorden_1");

        // R2 · scroll vertical normal desde el asa: NO reordena y la página se desplaza (solo toque real: Chromium)
        if (esChromium) {
          const ordenAntes = await orden();
          const a = await traer(3);
          const sy0 = await page.evaluate(() => window.scrollY);
          await cdp0.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: a.x, y: a.y }] });
          for (let k = 1; k <= 10; k++) { await cdp0.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: a.x, y: a.y - 18 * k }] }); await wait(12); }
          await cdp0.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
          await wait(500);
          flow.scrollDesdeElAsaNoReordena = igual(await orden(), ordenAntes);
          flow.scrollDesdeElAsaDesplazaLaPagina = Math.abs((await page.evaluate(() => window.scrollY)) - sy0) > 30;
        } else omitidas.push(id + ": scroll tactil desde el asa (WebKit sin CDP: no hay gesto tactil automatizable)");

        // R3 · guardar y recargar: el orden persiste y no hay duplicados ni pérdidas
        const base0 = await num("[data-qa-updates-ok]");
        await guardar0(); await wait(900);
        flow.reordenGuardaYPersiste = igual(await ordenServidor(), esperadoServidor(tras1)) && (await num("[data-qa-updates-ok]")) === base0 + 1 && !(await barra0());
        await page.locator("[data-qa-recargar]").click(); await wait(500);
        flow.reordenPersisteTrasRecargar = igual(await orden(), tras1);
        flow.reordenSinDuplicados = sinRepetidos(await orden()) && (await orden()).length === 6 && (await num("[data-qa-filas]")) === 1;

        // R4 · fallo de red: el orden NO se guarda, no hay mensaje de éxito y el cambio sigue pendiente; luego se guarda bien
        await arrastrar(2, 4);                                           // Press de banca al final del bloque
        const tras4 = await orden();
        if (!igual(tras4, ["Plancha", "Movilidad de cadera", "Peso muerto", "Sentadilla", "Press de banca", "Remo con barra"])) console.log("detalle R4 orden obtenido:", JSON.stringify(tras4));
        flow.reordenNoDesplazaLaPaginaAlArrastrar = rondas.scrollDelta.length >= 2 && rondas.scrollDelta.every((d) => d <= 10);
        if (!flow.reordenNoDesplazaLaPaginaAlArrastrar) console.log("detalle scroll durante el arrastre:", JSON.stringify(rondas.scrollDelta));
        flow.reordenSegundoMovimiento = igual(tras4, ["Plancha", "Movilidad de cadera", "Peso muerto", "Sentadilla", "Press de banca", "Remo con barra"]);
        const srvAntes = await ordenServidor();
        await modo0("red"); await guardar0(); await wait(800);
        flow.reordenFalloDeRedNoGuarda = igual(await ordenServidor(), srvAntes) && !/Cambios guardados ✓/.test(await toast()) && (await barra0()) && igual(await orden(), tras4);
        await modo0("nulo"); await guardar0(); await wait(800);
        flow.reordenRespuestaNulaNoGuarda = igual(await ordenServidor(), srvAntes) && !/Cambios guardados ✓/.test(await toast()) && (await barra0());
        await modo0("vacio"); await guardar0(); await wait(800);
        flow.reordenRespuestaVaciaNoGuarda = igual(await ordenServidor(), srvAntes) && !/Cambios guardados ✓/.test(await toast()) && (await barra0());
        await modo0("ok"); await guardar0(); await wait(900);
        flow.reordenGuardaTrasElFallo = igual(await ordenServidor(), esperadoServidor(tras4)) && /Cambios guardados ✓/.test(await toast()) && !(await barra0()) && sinRepetidos(await orden());

        // R5 · latencia: "Guardando…" visible, un solo UPDATE confirmado, orden persistido
        await page.locator("[data-qa-latencia]").click();
        await arrastrar(2, 3);
        const tras5 = await orden();
        const okAntes5 = await num("[data-qa-updates-ok]");
        await guardar0(); await wait(300);
        flow.reordenLatenciaMuestraGuardando = await page.evaluate(() => [...document.querySelectorAll("button")].some((b) => /Guardando/.test(b.textContent || "") && b.disabled));
        for (let k = 0; k < 40 && (await barra0()); k++) await wait(250);
        await wait(300);
        flow.reordenLatenciaPersiste = igual(await ordenServidor(), esperadoServidor(tras5)) && (await num("[data-qa-updates-ok]")) === okAntes5 + 1 && sinRepetidos(await orden());
        await page.locator("[data-qa-latencia]").click();

        // R6 · calentamiento y bloque principal son independientes: soltar sobre el otro bloque no mueve ni duplica nada
        const ordenAntes6 = await orden();
        await arrastrar(0, 2);                                           // Plancha (calentamiento) sobre un ejercicio del bloque principal
        flow.reordenNoMezclaBloques = igual(await orden(), ordenAntes6) && sinRepetidos(await orden());

        try {
        // R7 · agregar y eliminar DESPUÉS de reordenar, y guardar: lo que se ve es lo que persiste
        await arrastrar(2, 4);
        await page.evaluate(() => { const b = [...document.querySelectorAll("button")].filter((e) => /^\s*Agregar ejercicios\s*$/i.test(e.textContent || "") && e.getBoundingClientRect().width > 0)[1]; b.scrollIntoView({ block: "center" }); b.click(); });
        await wait(300);
        await page.evaluate(() => { const c = [...document.querySelectorAll('[role="dialog"] [role="button"]')].find((e) => /Curl de bíceps/.test(e.textContent || "")); c.click(); });
        await wait(150);
        await page.evaluate(() => { const b = [...document.querySelectorAll('[role="dialog"] button')].find((e) => /^\s*(A[ÑN]ADIR|AGREGAR|ADD)\b/i.test((e.textContent || "").trim()) && !/Cerrar|Close/.test(e.getAttribute("aria-label") || "")); b.click(); });
        await wait(400);
        const tras7a = await orden();
        flow.reordenAgregaEjercicio = tras7a.length === 7 && tras7a.includes("Curl de bíceps") && sinRepetidos(tras7a);
        await page.evaluate(() => { const b = document.querySelectorAll('button[aria-label="Más acciones del ejercicio"]')[0]; b.scrollIntoView({ block: "center" }); b.click(); });
        await wait(250); await click(/^Eliminar$/); await wait(300);
        await page.evaluate(() => { const b = [...document.querySelectorAll('[role="dialog"] button, [role="alertdialog"] button')].find((e) => /^\s*Eliminar\s*$/i.test(e.textContent || "")); if (b) b.click(); });
        await wait(400);
        const tras7 = await orden();
        if (!(tras7.length === 6 && !tras7.includes("Plancha"))) console.log("detalle R7 eliminar:", JSON.stringify({ tras7a, tras7 }));
        flow.reordenEliminaEjercicio = tras7.length === 6 && !tras7.includes("Plancha") && sinRepetidos(tras7);
        flow.reordenCambiosPendientesTrasAgregarYEliminar = await barra0();
        await guardar0(); await wait(900);
        flow.reordenAgregarEliminarPersisten = igual(await ordenServidor(), esperadoServidor(tras7)) && !(await barra0());

        // R8 · teclado (accesibilidad): Espacio, flecha, Espacio mueve un lugar dentro del bloque
        const antes8 = await orden();
        const idx8 = antes8.indexOf("Sentadilla");
        const nombreMovido = antes8[idx8];
        await page.evaluate((k) => document.querySelectorAll('button[aria-label="Reordenar ejercicio"]')[k].focus(), idx8);
        await page.keyboard.press("Space"); await wait(150); await page.keyboard.press("ArrowDown"); await wait(150); await page.keyboard.press("Space"); await wait(400);
        const despues8 = await orden();
        flow.reordenPorTeclado = despues8.indexOf(nombreMovido) === idx8 + 1 && sinRepetidos(despues8) && despues8.length === antes8.length;
        await shot("reorden_2");

        // R9 · "Subir / Bajar" en el menú ⋮ (sin gesto): mueve un lugar, marca pendiente y se guarda
        const antes9 = await orden();
        const ENTRADA = ["Plancha", "Movilidad de cadera"];
        // un ejercicio que NO sea el primero de su bloque (el menú solo ofrece "Subir" si hay uno arriba)
        const nombre9 = antes9.find((n, k) => k > 0 && !ENTRADA.includes(n) && !ENTRADA.includes(antes9[k - 1]) && n !== "Remo con barra");
        const idx9 = antes9.indexOf(nombre9);
        await page.evaluate((k) => { const b = document.querySelectorAll('button[aria-label="Más acciones del ejercicio"]')[k]; b.scrollIntoView({ block: "center" }); b.click(); }, idx9);
        await wait(250); await click(/^Subir$/); await wait(400);
        const despues9 = await orden();
        if (despues9.indexOf(nombre9) !== idx9 - 1) console.log("detalle R9:", JSON.stringify({ antes9, despues9, nombre9 }));
        flow.reordenSubirDesdeElMenu = despues9.indexOf(nombre9) === idx9 - 1 && sinRepetidos(despues9) && despues9.length === antes9.length && (await barra0());
        await guardar0(); await wait(900);
        flow.reordenSubirBajarPersiste = igual(await ordenServidor(), esperadoServidor(despues9));

        // R10 · arrastre con el asa en la zona baja de la pantalla (cerca de la barra fija y del borde): el resultado es el esperado
        const antes10 = await orden();
        const principal10 = antes10.filter((n) => !ENTRADA.includes(n) && n !== "Remo con barra");
        const i10 = antes10.indexOf(principal10[0]), j10 = i10 + 1;      // un lugar hacia abajo, con el asa a ~2/3 de la pantalla
        const nombre10 = antes10[i10];
        await arrastrar(i10, j10, { yDeseada: 560 });
        const despues10 = await orden();
        flow.reordenZonaBaja = igual(despues10, antes10) === false && sinRepetidos(despues10) && despues10.length === antes10.length && despues10.indexOf(nombre10) === j10;
        if (!flow.reordenZonaBaja) console.log("detalle R10:", JSON.stringify({ antes10, despues10, i10, j10 }));

        } catch (e) { flow.reordenExcepcionEnPasoFinal = false; console.log("excepcion en R7/R8:", String(e).split("\n")[0]); }

        await page.reload({ waitUntil: "load" }); await wait(800);          // estado limpio para los flujos siguientes
        await page.evaluate(() => { try { localStorage.setItem("it_escritura_demo", "x"); sessionStorage.setItem("it_escritura_demo", "x"); } catch (e) {} });
      }

      if (full) {
        // ── 1 · Registro: 82,5 y gestos ──
        await page.evaluate(() => document.querySelector("#registro").scrollIntoView());
        const kg = page.locator('input[aria-label="Peso en kg"]');
        flow.kgDecimal = (await kg.getAttribute("inputmode")) === "decimal" && (await kg.getAttribute("type")) === "text";
        await kg.fill("82,5");
        const regOk = () => page.evaluate(() => { const b = [...document.querySelectorAll("button")].find((e) => /REGISTRAR SET|LOG SET/.test(e.textContent || "")); return !!b && !b.disabled; });
        await click(/REGISTRAR SET|LOG SET/); await wait(500);
        flow.kg82_5 = (await page.evaluate(() => (document.querySelector("[data-qa-kg]") || {}).textContent)) === "82.5" && (await num("[data-qa-total-series]")) === 1;
        for (let i = 0; i < 40 && !(await regOk()); i++) await wait(150);
        await shot("02_registro");
        if (esChromium) {
        const cdp = await ctx.newCDPSession(page);
        const swipe = async (x0, y0, x1, y1) => {
          await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: x0, y: y0 }] });
          for (let i = 1; i <= 8; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x0 + ((x1 - x0) * i) / 8, y: y0 + ((y1 - y0) * i) / 8 }] });
          await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        };
        const origen = async () => page.evaluate(() => { const s = [...document.querySelectorAll("span")].find((e) => e.textContent === "PESO"); s.scrollIntoView({ block: "center" }); const r = s.getBoundingClientRect(); return { x: Math.round(r.left + 40), y: Math.round(r.top + r.height / 2) }; });
        let p = await origen();
        const antes = await num("[data-qa-total-series]");
        await swipe(p.x + 60, p.y, p.x + 40, p.y + 140); await wait(300);            // vertical
        p = await origen();
        await swipe(p.x + 120, p.y, p.x + 20, p.y + 120); await wait(300);           // diagonal (dx -100, dy +120)
        flow.scrollVerticalNoRegistra = (await num("[data-qa-total-series]")) === antes;
        p = await origen();
        await swipe(p.x + 150, p.y, p.x - 40, p.y); await wait(500);                  // horizontal izquierda
        flow.swipeHorizontalRegistra = (await num("[data-qa-total-series]")) === antes + 1;
        } else omitidas.push(id + ": gestos tactiles del panel de registro (scroll vertical / swipe horizontal): WebKit sin CDP");

        // ── 2 · Modales ──
        for (const nombre of ["ajustes", "perfil", "historial"]) {
          await page.evaluate(() => document.querySelector("#modales").scrollIntoView());
          await page.locator('[data-qa-abrir="' + nombre + '"]').click(); await wait(250);
          const abre = await page.evaluate(() => { const d = document.querySelector('[role="dialog"][aria-modal="true"]'); return !!d && d.getBoundingClientRect().width > 0; });
          const foco = await page.evaluate(() => { const d = document.querySelector('[role="dialog"][aria-modal="true"]'); return !!d && d.contains(document.activeElement); });
          if (nombre === "ajustes") await shot("03_modal_ajustes");
          await page.keyboard.press("Escape"); await wait(250);
          const cierraEsc = !(await page.$('[role="dialog"][aria-modal="true"]'));
          await page.locator('[data-qa-abrir="' + nombre + '"]').click(); await wait(250);
          await page.touchscreen.tap(width / 2, 6); await wait(250);                       // toque sobre el fondo
          const cierraFondo = !(await page.$('[role="dialog"][aria-modal="true"]'));
          flow["modal_" + nombre] = abre && foco && cierraEsc && cierraFondo;
        }

        // ── 3 · Rutinas: fallo, éxito, doble toque ──
        await page.evaluate(() => document.querySelector("#rutinas").scrollIntoView());
        const modo = (m) => page.locator('[data-qa-modo="' + m + '"]').click();
        const contadores = async () => ({ filas: await num("[data-qa-filas]"), up: await num("[data-qa-updates]"), upOk: await num("[data-qa-updates-ok]"), cr: await num("[data-qa-creates]"), crOk: await num("[data-qa-creates-ok]") });
        const barra = () => page.evaluate(() => !!document.querySelector(".it-routines-unsaved.is-visible"));
        const guardar = () => click(/Guardar cambios|Save changes/);
        const editarPrimero = async (kgNuevo) => {
          await page.evaluate(() => { const b = [...document.querySelectorAll('button[aria-label="Más acciones del ejercicio"]')].find((e) => e.getBoundingClientRect().width > 0); b.scrollIntoView({ block: "center" }); b.click(); });
          await wait(200);
          await click(/^Editar$/); await wait(300);
          await page.locator('[role="dialog"] input[placeholder="—"]').first().fill(kgNuevo);
          await click(/^GUARDAR$/); await wait(300);
        };
        const resumen = () => page.evaluate(() => [...document.querySelectorAll("[data-qa-resumen-fila]")].map((e) => e.textContent).join(" || "));
        await editarPrimero("62.5");
        flow.barraAparece = await barra();
        await shot("04_rutinas_barra");
        const base = await contadores();
        const baseResumen = await resumen();
        for (const m of ["red", "nulo", "vacio"]) {
          await modo(m); await guardar(); await wait(700);
          const t = await toast(); const c = await contadores();
          const cond = { sinExito: !/Cambios guardados ✓/.test(t), avisoFallo: /No se pudo guardar ningún cambio|Error al guardar/.test(t), barraSigue: await barra(), filas: c.filas === base.filas, sinUpdates: c.upOk === 0, sinCreates: c.crOk === 0, sinCambio: (await resumen()) === baseResumen, noPersiste: !/62\.5/.test(await resumen()) };
          flow["fallo_" + m] = Object.values(cond).every(Boolean);
          if (!flow["fallo_" + m]) console.log("detalle fallo", m, JSON.stringify(cond), JSON.stringify(c), JSON.stringify(base));
        }
        await shot("05_fallo");
        await modo("ok"); await guardar(); await wait(900);
        let c = await contadores();
        const tOk = await toast(); const bOk = await barra(); const rOk = await resumen();
        flow.exitoGuarda = /Cambios guardados ✓/.test(tOk) && !bOk && c.filas === 1 && c.upOk === 1 && c.crOk === 0 && /62\.5/.test(rOk);
        if (!flow.exitoGuarda) console.log("detalle exito", JSON.stringify({ tOk, bOk, c, rOk }));
        flow.semanaActivaPreservada = /semana_activa 2/.test(await page.evaluate(() => document.querySelector("[data-qa-fila]").textContent));
        await page.locator("[data-qa-recargar]").click(); await wait(500);
        flow.persisteTrasRecargar = /62\.5/.test(await resumen()) && (await num("[data-qa-filas]")) === 1;
        await shot("06_exito");
        // Doble toque con latencia: un solo create por rutina nueva
        await page.locator("[data-qa-latencia]").click();
        for (const variante of ["sincronico", "tactil"]) {
          await page.locator("[data-qa-nueva]").click(); await wait(200);
          await editarPrimero(variante === "sincronico" ? "70" : "72.5");
          const b0 = await contadores();
          if (variante === "sincronico") {
            await page.evaluate(() => { const b = [...document.querySelectorAll("button")].find((e) => /Guardar cambios/.test(e.textContent || "")); b.scrollIntoView({ block: "center" }); b.click(); b.click(); });
          } else {
            const pos = await page.evaluate(() => { const b = [...document.querySelectorAll("button")].find((e) => /Guardar cambios/.test(e.textContent || "")); const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
            await page.touchscreen.tap(pos.x, pos.y); await wait(60); await page.touchscreen.tap(pos.x, pos.y);
          }
          for (let i = 0; i < 60 && (await barra()); i++) await wait(250);
          await wait(400);
          const c1 = await contadores();
          flow["dobleToque_" + variante] = c1.cr - b0.cr === 1 && c1.crOk - b0.crOk === 1 && c1.filas - b0.filas === 1;
        }
        await shot("07_doble_toque");

        // ── 4 · Rutinas sin asignar: crear sin alumno, guardar, recargar, reabrir, editar, guardar, asignar; el alumno conserva su rutina ──
        {
          const SA = "#sin-asignar";
          const enSA = (fnSrc, arg) => page.evaluate(([src, a]) => { const root = document.querySelector("#sin-asignar"); return new Function("root", "a", src)(root, a); }, [fnSrc, arg]);
          // Toque real (pantalla táctil) sobre un botón visible de la sección cuyo texto coincide.
          const tocarSA = async (re) => {
            const pos = await enSA("const r = new RegExp(a); const b = [...root.querySelectorAll('button')].find((e) => e.getBoundingClientRect().width > 0 && !e.disabled && r.test((e.innerText || '').trim())); if (!b) return null; b.scrollIntoView({ block: 'center' }); const q = b.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 };", re.source);
            if (!pos) return false;
            await wait(150); await page.touchscreen.tap(pos.x, pos.y); return true;
          };
          const botonesTarjeta = () => enSA("return [...root.querySelectorAll('.it-routine-card-wrap button.it-routine-btn')].map((b) => (b.innerText || '').trim());");
          const filasSA = () => enSA("return [...root.querySelectorAll('[data-qa-sa-fila]')].map((li) => ({ alumno: li.getAttribute('data-alumno'), txt: li.textContent }));");
          const vigente = () => enSA("return root.querySelector('[data-qa-sa-vigente]').textContent + ' / ' + root.querySelector('[data-qa-sa-semana]').textContent;");
          const vigente0 = await vigente();
          await page.locator("[data-qa-sa-nueva]").click(); await wait(300);
          const b1 = await botonesTarjeta();
          const ayuda = await enSA("return !!root.querySelector('[data-it-sin-asignar-ayuda]');");
          flow.saOpcionesClaras = b1.includes("Elegir alumnos…") && b1.includes("Guardar sin asignar") && ayuda;
          if (!flow.saOpcionesClaras) console.log("detalle SA botones:", JSON.stringify(b1), ayuda);
          await shot("08_sin_asignar_nueva");
          // Sesión vencida: el borrador NO se guarda y el aviso es claro (no el error genérico).
          await page.locator("[data-qa-sa-sin-sesion]").click(); await wait(200);
          await tocarSA(/^Guardar sin asignar$/); await wait(700);
          const avisoSesion = await enSA("const e = root.querySelector('.it-routine-card-wrap'); return e ? e.innerText : '';");
          flow.saSinSesionNoGuarda = /Tu sesión no es válida\. Volvé a iniciar sesión para guardar la rutina\./.test(await toast())
            && /Tu sesión no es válida/.test(avisoSesion) && (await filasSA()).length === 1 && (await botonesTarjeta()).includes("Guardar sin asignar");
          if (!flow.saSinSesionNoGuarda) console.log("detalle SA sin sesión:", await toast(), JSON.stringify(await filasSA()), avisoSesion.slice(0, 200));
          await shot("08b_sin_sesion");
          await page.locator("[data-qa-sa-sin-sesion]").click(); await wait(200);
          await tocarSA(/^Guardar sin asignar$/); await wait(700);
          let f = await filasSA();
          flow.saGuarda = /Guardada sin asignar/.test(await toast()) && f.length === 2 && f.filter((x) => x.alumno === "").length === 1 && (await vigente()) === vigente0;
          if (!flow.saGuarda) console.log("detalle SA guardar:", await toast(), JSON.stringify(f), await vigente());
          // Recargar: vuelve solo desde el servidor.
          await page.locator("[data-qa-sa-recargar]").click(); await wait(600);
          const tarjetas = await enSA("return [...root.querySelectorAll('.it-routine-card-wrap')].map((c) => c.innerText.split('\\n').slice(0, 3).join(' | '));");
          flow.saVuelveTrasRecargar = tarjetas.length === 1 && /Próxima rutina 1/.test(tarjetas[0]) && /Sin asignar/.test(tarjetas[0]);
          if (!flow.saVuelveTrasRecargar) console.log("detalle SA recarga:", JSON.stringify(tarjetas));
          // Reabrir y editar (kg del primer ejercicio del bloque principal) -> «Guardar cambios».
          await enSA("const b = root.querySelector('.it-routine-header-btn'); b.scrollIntoView({ block: 'center' }); b.click();"); await wait(400);
          await enSA("const b = [...root.querySelectorAll('button[aria-label=\"Más acciones del ejercicio\"]')].filter((e) => e.getBoundingClientRect().width > 0)[2]; b.scrollIntoView({ block: 'center' }); b.click();"); await wait(250);
          await click(/^Editar$/); await wait(300);
          await page.locator('[role="dialog"] input[placeholder="—"]').first().fill("77.5");
          await click(/^GUARDAR$/); await wait(300);
          await shot("09_sin_asignar_editada");
          await tocarSA(/^Guardar cambios$/) || (await click(/Guardar cambios/)); await wait(800);
          f = await filasSA();
          const draft = f.find((x) => x.alumno === "");
          flow.saEditaYGuarda = /Cambios guardados/.test(await toast()) && !!draft && /sq 4x8@77\.5 p90/.test(draft.txt) && /row 3x10@35 p60/.test(draft.txt) && f.length === 2 && (await vigente()) === vigente0;
          if (!flow.saEditaYGuarda) console.log("detalle SA editar:", await toast(), JSON.stringify(f));
          // Asignar a Alumno Demo Uno con el botón «Asignar» de la tarjeta.
          await enSA("const b = root.querySelector('.it-routine-card-wrap button[aria-haspopup=\"dialog\"]'); b.scrollIntoView({ block: 'center' }); b.click();"); await wait(300);
          await page.evaluate(() => { const l = [...document.querySelectorAll("label.it-routine-assign-row")].find((e) => /Alumno Demo Uno/i.test(e.innerText)); l.querySelector("input").click(); });
          await wait(200);
          // Como una persona: toca «Listo» en el selector y después «Asignar». La barra global no se enciende (no asigna).
          await page.evaluate(() => { const b = document.querySelector("[data-it-assign-listo]"); if (b) b.click(); }); await wait(400);
          const b2 = await botonesTarjeta();
          const etiquetaAsignar = b2.includes("Asignar");
          flow.saBarraNoSeEnciendePorElegirAlumno = !(await page.evaluate(() => !!document.querySelector("#sin-asignar .it-routines-unsaved.is-visible")));
          await shot("10_sin_asignar_elegido");
          await tocarSA(/^Asignar$/); await wait(800);
          f = await filasSA();
          const nueva = f.find((x) => x.alumno === "demo-a1" && /Próxima rutina 1/.test(x.txt));
          flow.saAsigna = etiquetaAsignar && /Rutina asignada/.test(await toast()) && f.length === 3 && !!nueva && /semana_activa 1/.test(nueva.txt) && /sq 4x8@77\.5 p90/.test(nueva.txt)
            && f.some((x) => x.alumno === "" && /Próxima rutina 1/.test(x.txt)) && f.some((x) => /Rutina A \(guardada\)/.test(x.txt)) && /^Próxima rutina 1.* \/ 1$/.test(await vigente());
          if (!flow.saAsigna) console.log("detalle SA asignar:", JSON.stringify(b2), await toast(), JSON.stringify(f), await vigente());
          await shot("11_sin_asignar_asignada");
          // Crear y asignar en el momento (flujo de siempre): rutina nueva + alumno elegido antes de guardar -> «Guardar» crea la fila del alumno.
          await page.locator("[data-qa-sa-nueva]").click(); await wait(300);
          await enSA("const cs = root.querySelectorAll('.it-routine-card-wrap'); const c = [...cs].find((x) => /Próxima rutina 2/.test(x.innerText)); const b = c.querySelector('button[aria-haspopup=\"dialog\"]'); b.scrollIntoView({ block: 'center' }); b.click();"); await wait(300);
          await page.evaluate(() => { const l = [...document.querySelectorAll("label.it-routine-assign-row")].find((e) => /Alumna Demo Dos/i.test(e.innerText)); l.querySelector("input").click(); });
          await wait(200);
          await page.evaluate(() => { const b = document.querySelector("[data-it-assign-listo]"); if (b) b.click(); }); await wait(400);
          const c2 = await enSA("const c = [...root.querySelectorAll('.it-routine-card-wrap')].find((x) => /Próxima rutina 2/.test(x.innerText)); const b = [...c.querySelectorAll('button.it-routine-btn')].find((e) => /^Guardar$/.test((e.innerText || '').trim())); if (!b) return null; b.scrollIntoView({ block: 'center' }); const q = b.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 };");
          if (c2) { await wait(150); await page.touchscreen.tap(c2.x, c2.y); }
          await wait(800);
          f = await filasSA();
          flow.saCrearYAsignarEnElMomento = !!c2 && f.length === 4 && f.some((x) => x.alumno === "demo-a2" && /Próxima rutina 2/.test(x.txt) && /semana_activa 1/.test(x.txt));
          if (!flow.saCrearYAsignarEnElMomento) console.log("detalle SA crear+asignar:", !!c2, JSON.stringify(f));
          void SA;
        }
      }
      const finalTxt = await txt();
      void finalTxt;
      const overflow1 = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
      const intentos = await page.evaluate(() => Number((document.querySelector("[data-qa-intentos]") || {}).textContent));
      // El almacenamiento REAL (iframe sin parchear, mismo origen) conserva el canario intacto y NO recibió nada de la demo.
      const real = await page.evaluate(() => new Promise((resolve) => {
        const f = document.createElement("iframe"); f.style.display = "none"; f.src = "/icons/favicon-32.png"; document.body.appendChild(f);
        f.onload = () => { try { const w = f.contentWindow; resolve({ canario: w.localStorage.getItem("it_canario"), n: w.localStorage.length, escrituraL: w.localStorage.getItem("it_escritura_demo"), escrituraS: w.sessionStorage.getItem("it_escritura_demo") }); } catch (e) { resolve({ error: String(e) }); } };
      }));
      flow.almacenamientoRealIntacto = real.canario === "real" && real.n === 1 && real.escrituraL === null && real.escrituraS === null;
      Object.entries(flow).forEach(([k, v]) => ok(v, id + ": flujo '" + k + "' no funciono"));
      ok(!overflow0 && !overflow1, id + ": overflow horizontal");
      ok(errores.length === 0, id + ": errores de pagina " + JSON.stringify(errores));
      ok(intentos === 0, id + ": la demo intento " + intentos + " pedido(s) de red");
      const noFuentes = externos.filter((x) => !/fonts\.googleapis\.com|fonts\.gstatic\.com/.test(x));
      ok(noFuentes.length === 0, id + ": pedidos externos no permitidos: " + JSON.stringify(noFuentes));
      ok(!externos.some((x) => /supabase|\.invalid|example-host/i.test(x)), id + ": pedido a un backend");
      resultados.push({ id, flow, overflow: overflow0 || overflow1, externos: [...new Set(externos)], intentosDeRedDeLaDemo: intentos, almacenamientoReal: real, errores });
      await ctx.close();
    }
  }
  // ── «Imprimir rutina» (demo/pdf-rutina.html: exportador REAL lib/routinePdfExport.js, rutinas ficticias) ──
  // En el telefono: UNA pestaña con la rutina, NINGUNA descarga del .html y el aviso correcto (antes: descarga extra + «ventana bloqueada»).
  // La pestaña trae «Guardar como PDF / Imprimir», que se oculta al imprimir; el documento conserva todas las semanas.
  for (const colorScheme of ["dark", "light"]) {
    for (const width of o.widths) {
      const id = o.browser + ":" + colorScheme + "@" + width + ":pdf";
      const ctx = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, colorScheme, acceptDownloads: true });
      const externos = [];
      await ctx.route("**/*", (route) => {
        const u = new URL(route.request().url());
        if (u.protocol === "blob:" || (u.hostname === "127.0.0.1" && String(u.port) === String(port))) return route.continue();
        externos.push(route.request().method() + " " + u.hostname);
        return route.abort();
      });
      // print() automatico de la pestaña: se reemplaza por un contador (headless no tiene dialogo de impresion).
      await ctx.addInitScript(() => { window.__prints = 0; window.print = () => { window.__prints++; }; });
      const page = await ctx.newPage();
      const errores = [];
      page.on("pageerror", (e) => errores.push(String(e).slice(0, 200)));
      const descargas = [];
      const pestañas = [];
      ctx.on("page", (p) => { if (p !== page) pestañas.push(p); });
      page.on("download", (d) => descargas.push(d.suggestedFilename()));
      await page.goto("http://127.0.0.1:" + port + "/demo/pdf-rutina.html", { waitUntil: "load" });
      const flow = {};
      await page.getByRole("button", { name: "Imprimir rutina" }).first().click();
      await page.waitForTimeout(1500);
      const aviso = await page.evaluate(() => [...document.querySelectorAll('[role="status"]')].map((e) => e.innerText).join(" "));
      flow.unaPestaña = pestañas.length === 1;
      flow.sinDescargaHtml = descargas.length === 0;
      flow.avisoCorrecto = /Abierto en una pestaña/.test(aviso) && !/bloquead/i.test(aviso);
      if (pestañas[0]) {
        const tab = pestañas[0];
        await tab.waitForLoadState("load").catch(() => {});
        await tab.waitForTimeout(300);
        const d = await tab.evaluate(() => {
          const b = [...document.querySelectorAll(".itpdf-acciones button")].find((x) => /Guardar como PDF/.test(x.textContent));
          const r = b ? b.getBoundingClientRect() : null;
          return { opener: window.opener === null, boton: !!b, alto: r ? r.height : 0, ancho: r ? r.width : 0, semanas: document.querySelectorAll(".itpdf-th").length, overflow: document.documentElement.scrollWidth > innerWidth + 1 };
        });
        flow.pestañaSinOpener = d.opener;
        flow.botonGuardarPdf = d.boton && d.alto >= 44;
        flow.documentoConSemanas = d.semanas > 0;
        if (d.boton) { await tab.click(".itpdf-acciones button"); }
        flow.botonLlamaPrint = (await tab.evaluate(() => window.__prints)) >= 1;
        await tab.screenshot({ path: path.join(o.out, id.replace(/[:@]/g, "_") + "_pestaña.png") });
        await tab.emulateMedia({ media: "print" });
        flow.barraOcultaAlImprimir = await tab.evaluate(() => { const e = document.querySelector(".itpdf-acciones"); return !!e && getComputedStyle(e).display === "none"; });
      }
      Object.entries(flow).forEach(([k, v]) => ok(v, id + ": flujo '" + k + "' no funciono"));
      ok(errores.length === 0, id + ": errores de pagina " + JSON.stringify(errores));
      const noFuentes = externos.filter((x) => !/fonts\.googleapis\.com|fonts\.gstatic\.com/.test(x));
      ok(noFuentes.length === 0, id + ": pedidos externos no permitidos: " + JSON.stringify(noFuentes));
      resultados.push({ id, flow, externos: [...new Set(externos)], descargas, errores });
      await ctx.close();
    }
  }

  // ── «Descargar PDF» (demo/pdf-rutina.html: generador REAL lib/routinePdfFile.js, rutina ficticia de 10 semanas) ──
  // Sin Web Share (navegador de escritorio / sin soporte): descarga DIRECTA de un .pdf válido, sin pestañas, sin .html y con el aviso correcto.
  // Con Web Share de archivos (simulado como en iPhone/Android): la hoja «Compartir» recibe UN File application/pdf; nada se descarga.
  for (const modo of ["descarga", "compartir"]) {
    for (const width of o.widths) {
      const id = o.browser + ":" + modo + "@" + width + ":pdf-archivo";
      const ctx = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, colorScheme: "dark", acceptDownloads: true });
      const externos = [];
      await ctx.route("**/*", (route) => {
        const u = new URL(route.request().url());
        if (u.protocol === "blob:" || (u.hostname === "127.0.0.1" && String(u.port) === String(port))) return route.continue();
        externos.push(route.request().method() + " " + u.hostname);
        return route.abort();
      });
      await ctx.addInitScript((m) => {
        window.__prints = 0; window.print = () => { window.__prints++; };
        window.__compartidos = [];
        if (m === "compartir") {
          navigator.canShare = (d) => !!(d && d.files && d.files.length && d.files.every((f) => f instanceof File));
          navigator.share = async (d) => {
            const f = d.files[0];
            const head = new TextDecoder("latin1").decode(new Uint8Array(await f.slice(0, 8).arrayBuffer()));
            window.__compartidos.push({ name: f.name, type: f.type, size: f.size, head });
          };
        } else {
          try { delete Navigator.prototype.share; delete Navigator.prototype.canShare; } catch (e) {}
        }
      }, modo);
      const page = await ctx.newPage();
      const errores = [];
      page.on("pageerror", (e) => errores.push(String(e).slice(0, 200)));
      const pestañas = [];
      ctx.on("page", (p) => { if (p !== page) pestañas.push(p); });
      const descargas = [];
      page.on("download", (d) => descargas.push(d));
      await page.goto("http://127.0.0.1:" + port + "/demo/pdf-rutina.html", { waitUntil: "load" });
      await page.selectOption('select[aria-label="Rutina"]', "10");
      await page.waitForTimeout(300);
      const flow = {};
      const btn = page.getByRole("button", { name: /Descargar PDF/ }).first();
      const bb = await btn.boundingBox();
      const bp = await page.getByRole("button", { name: "Imprimir rutina" }).first().boundingBox();
      flow.botonesMin44 = !!bb && !!bp && bb.height >= 44 && bp.height >= 44 && bp.y > bb.y;
      const externosAntes = externos.length;
      await btn.tap();
      await page.waitForTimeout(1500);
      flow.generadoSinRed = externos.length === externosAntes; // el PDF se arma en el dispositivo: ningún pedido externo al tocar
      const aviso = await page.evaluate(() => [...document.querySelectorAll('[role="status"]')].map((e) => e.innerText).join(" "));
      flow.sinPestañas = pestañas.length === 0;
      flow.sinImpresion = (await page.evaluate(() => window.__prints)) === 0;
      if (modo === "descarga") {
        flow.unaDescarga = descargas.length === 1;
        const d = descargas[0];
        const nombre = d ? d.suggestedFilename() : "";
        flow.nombrePdf = nombre === "IronTrack_Fuerza-base-10-semanas_Alumno-Demo.pdf";
        if (d) {
          const dest = path.join(o.out, id.replace(/[:@]/g, "_") + ".pdf");
          await d.saveAs(dest);
          const buf = fs.readFileSync(dest);
          flow.archivoEsPdf = buf.slice(0, 5).toString("latin1") === "%PDF-" && /%%EOF\s*$/.test(buf.slice(-16).toString("latin1"));
          const t = spawnSync("pdftotext", ["-layout", dest, "-"], { encoding: "utf8" });
          if (t.error) omitidas.push(id + ": contenido del PDF descargado (pdftotext no instalado)");
          else flow.pdfConTodasLasSemanas = t.status === 0 && [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].every((w) => new RegExp("SEM " + w + "\\b").test(t.stdout)) && /Sentadilla goblet/.test(t.stdout) && /Dominadas asistidas/.test(t.stdout);
        }
        flow.avisoCorrecto = /PDF descargado: IronTrack_Fuerza-base-10-semanas_Alumno-Demo\.pdf/.test(aviso) && !/bloquead|pestaña/i.test(aviso);
      } else {
        const c = await page.evaluate(() => window.__compartidos);
        flow.hojaCompartirConPdf = c.length === 1 && c[0].type === "application/pdf" && /\.pdf$/.test(c[0].name) && c[0].size > 1000 && c[0].head.startsWith("%PDF-");
        flow.sinDescarga = descargas.length === 0;
        flow.avisoCorrecto = /PDF listo para guardar o compartir/.test(aviso);
      }
      await page.screenshot({ path: path.join(o.out, id.replace(/[:@]/g, "_") + ".png") });
      Object.entries(flow).forEach(([k, v]) => ok(v, id + ": flujo '" + k + "' no funciono"));
      ok(errores.length === 0, id + ": errores de pagina " + JSON.stringify(errores));
      const noFuentesPdf = externos.filter((x) => !/fonts\.googleapis\.com|fonts\.gstatic\.com/.test(x));
      ok(noFuentesPdf.length === 0, id + ": pedidos externos no permitidos: " + JSON.stringify(noFuentesPdf));
      resultados.push({ id, flow, externos: [...new Set(externos)], descargas: descargas.map((d) => d.suggestedFilename()), errores });
      await ctx.close();
    }
  }

  // ── «Próximo:» del temporizador de descanso (demo/descanso-proximo.html: WorkoutScreen REAL, datos ficticios) ──
  // Recorre un dia completo (entrada en calor, series por semana, rango de reps, ejercicio por tiempo) y comprueba el texto tras cada serie.
  for (const colorScheme of ["dark", "light"]) {
    for (const width of o.widths) {
      const id = o.browser + ":" + colorScheme + "@" + width + ":descanso";
      const ctx = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, colorScheme });
      const externos = [];
      await ctx.route("**/*", (route) => {
        const u = new URL(route.request().url());
        if (u.hostname === "127.0.0.1" && String(u.port) === String(port)) return route.continue();
        externos.push(route.request().method() + " " + u.hostname);
        return route.abort();
      });
      const page = await ctx.newPage();
      const errores = [];
      page.on("pageerror", (e) => errores.push(String(e).slice(0, 200)));
      await page.goto("http://127.0.0.1:" + port + "/demo/descanso-proximo.html", { waitUntil: "load" });
      const flow = {};
      const semanas = width === 390 ? [0, 1] : [0];
      for (const sem of semanas) {
        await page.getByRole("button", { name: sem === 0 ? /Semana 1/ : /Semana 2/ }).click();
        await page.getByRole("button", { name: "Empezar entrenamiento" }).click();
        const nSq = sem === 0 ? 4 : 5;
        const esperados = ["Movilidad de cadera · serie 2 de 2", "Sentadilla con barra · serie 1 de " + nSq];
        for (let k = 2; k <= nSq; k++) esperados.push("Sentadilla con barra · serie " + k + " de " + nSq);
        esperados.push("Peso muerto rumano · serie 1 de 3", "Peso muerto rumano · serie 2 de 3", "Peso muerto rumano · serie 3 de 3",
          "Plancha · serie 1 de 3", "Plancha · serie 2 de 3", "Plancha · serie 3 de 3", "");
        const obtenidos = [];
        for (let i = 0; i < esperados.length; i++) {
          const reg = page.getByRole("button", { name: /registrar/i }).first();
          await reg.waitFor({ timeout: 5000 });
          await page.waitForTimeout(900);                       // confirmacion «LISTO» (800 ms) de la guarda real
          await reg.click();
          const saltar = page.getByRole("button", { name: /saltar descanso/i });
          await saltar.waitFor({ timeout: 4000 });
          await page.waitForTimeout(400);
          const t = await page.evaluate(() => { const e = [...document.querySelectorAll("div")].find((d) => /^Próximo:/.test(d.textContent || "") && d.querySelector("strong")); return e ? e.querySelector("strong").textContent : ""; });
          obtenidos.push(t);
          if (i === 2 && sem === 0) await page.screenshot({ path: path.join(o.out, id.replace(/[:@]/g, "_") + "_serie2.png") });
          if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) flow["sinOverflow_s" + (sem + 1)] = false;
          await saltar.click();
          await saltar.waitFor({ state: "detached", timeout: 4000 });
        }
        flow["proximoCorrecto_s" + (sem + 1)] = JSON.stringify(obtenidos) === JSON.stringify(esperados);
        if (!flow["proximoCorrecto_s" + (sem + 1)]) console.log("detalle descanso (" + id + "):", JSON.stringify(obtenidos));
        if (flow["sinOverflow_s" + (sem + 1)] === undefined) flow["sinOverflow_s" + (sem + 1)] = true;
        // Salida por la flecha real de la pantalla (confirmacion) para la siguiente semana.
        if (sem !== semanas[semanas.length - 1]) await page.goto("http://127.0.0.1:" + port + "/demo/descanso-proximo.html", { waitUntil: "load" });
      }
      Object.entries(flow).forEach(([k, v]) => ok(v, id + ": flujo '" + k + "' no funciono"));
      ok(errores.length === 0, id + ": errores de pagina " + JSON.stringify(errores));
      const noFuentes = externos.filter((x) => !/fonts\.googleapis\.com|fonts\.gstatic\.com/.test(x));
      ok(noFuentes.length === 0, id + ": pedidos externos no permitidos: " + JSON.stringify(noFuentes));
      resultados.push({ id, flow, externos: [...new Set(externos)], errores });
      await ctx.close();
    }
  }

  // ── Fin del descanso (demo/descanso-proximo.html, mismo comportamiento que App.jsx) ──
  // Con reloj simulado: a 0:00 el descanso se CIERRA SOLO (sin tocar nada) con el aviso «¡Pausa lista!» (sin emoji); «Saltar descanso» sigue
  // funcionando sin ese aviso; al volver de segundo plano con el tiempo vencido se cierra en el acto, y antes de tiempo sigue abierto con el
  // tiempo correcto; tras la última serie del día también se cierra solo. Antes la demo quedaba en 0:00 con «Saltar descanso».
  for (const [colorScheme, width] of o.widths.map((w) => ["dark", w]).concat(o.widths.includes(390) ? [["light", 390]] : [])) {
    const id = o.browser + ":" + colorScheme + "@" + width + ":descanso-fin";
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, colorScheme });
    const externos = [];
    await ctx.route("**/*", (route) => {
      const u = new URL(route.request().url());
      if (u.hostname === "127.0.0.1" && String(u.port) === String(port)) return route.continue();
      externos.push(route.request().method() + " " + u.hostname);
      return route.abort();
    });
    const page = await ctx.newPage();
    const errores = [];
    page.on("pageerror", (e) => errores.push(String(e).slice(0, 200)));
    await page.clock.install();
    await page.goto("http://127.0.0.1:" + port + "/demo/descanso-proximo.html", { waitUntil: "load" });
    const flow = {};
    const saltar = page.getByRole("button", { name: /saltar descanso/i });
    const abierto = async () => (await saltar.count()) > 0;
    const avisos = () => page.evaluate(() => [...document.querySelectorAll('[role="status"]')].map((e) => (e.textContent || "").trim()));
    const proximo = () => page.evaluate(() => { const e = [...document.querySelectorAll("div")].find((d) => /^Próximo:/.test(d.textContent || "") && d.querySelector("strong")); return e ? e.querySelector("strong").textContent : ""; });
    const registrar = async () => {
      const reg = page.getByRole("button", { name: /registrar/i }).first();
      await reg.waitFor({ timeout: 5000 });
      await page.clock.runFor(900);                           // confirmacion «LISTO» (800 ms) de la guarda real
      await reg.click();
      await saltar.waitFor({ timeout: 4000 });
    };
    const oculta = (v) => page.evaluate((h) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => h }); Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (h ? "hidden" : "visible") }); document.dispatchEvent(new Event("visibilitychange")); }, v);
    await page.getByRole("button", { name: /Semana 1/ }).click();
    await page.getByRole("button", { name: "Empezar entrenamiento" }).click();
    // 1) Movilidad serie 1 (pausa 15 s): sin tocar nada, se cierra solo y avisa
    await registrar();
    flow.proximoAntesDelCierre = (await proximo()) === "Movilidad de cadera · serie 2 de 2";
    await page.clock.runFor(14000);
    flow.abiertoAntesDeCero = await abierto();
    await page.clock.runFor(1600);
    flow.cierreAutomaticoEnCero = !(await abierto());
    flow.avisoPausaListaSinEmoji = (await avisos()).includes("¡Pausa lista!");
    flow.listoParaSeguir = (await page.getByRole("button", { name: /registrar/i }).count()) > 0;
    // 2) «Saltar descanso» sigue funcionando (sin el aviso de fin)
    await page.clock.runFor(3000);                             // se va el aviso anterior
    await registrar();
    await saltar.click();
    flow.saltarCierra = !(await abierto());
    await page.clock.runFor(600);
    flow.saltarSinAvisoDeFin = !(await avisos()).includes("¡Pausa lista!");
    // 3) Segundo plano: Sentadilla serie 1 (pausa 20 s)
    await registrar();
    flow.proximoSentadilla = (await proximo()) === "Sentadilla con barra · serie 2 de 4";
    await oculta(true);
    const t0 = await page.evaluate(() => Date.now());
    await page.clock.setSystemTime(t0 + 5000);                   // vuelve a los 5 s (los temporizadores no corrieron)
    await oculta(false);
    flow.vueltaAntesDeTiempoSigueAbierto = await abierto();
    await oculta(true);
    await page.clock.setSystemTime(t0 + 30000);                  // vuelve después del final
    await oculta(false);
    await page.waitForTimeout(150);
    flow.vueltaConTiempoVencidoCierra = !(await abierto());
    flow.vueltaAvisaPausaLista = (await avisos()).includes("¡Pausa lista!");
    // 4) Resto del día con «Saltar descanso» y última serie: se cierra solo
    for (let k = 0; k < 8; k++) { await registrar(); await saltar.click(); await page.clock.runFor(300); }
    await registrar();
    flow.ultimaSerieSinProximo = (await proximo()) === "";
    await page.clock.runFor(16000);
    flow.ultimaSerieCierraSola = !(await abierto());
    flow.ultimaSerieAvisa = (await avisos()).includes("¡Pausa lista!");
    await page.screenshot({ path: path.join(o.out, id.replace(/[:@]/g, "_") + "_fin.png") });
    Object.entries(flow).forEach(([k, v]) => ok(v, id + ": flujo '" + k + "' no funciono"));
    ok(errores.length === 0, id + ": errores de pagina " + JSON.stringify(errores));
    const noFuentes = externos.filter((x) => !/fonts\.googleapis\.com|fonts\.gstatic\.com/.test(x));
    ok(noFuentes.length === 0, id + ": pedidos externos no permitidos: " + JSON.stringify(noFuentes));
    resultados.push({ id, flow, externos: [...new Set(externos)], errores });
    await ctx.close();
  }

  // ── Rutinas sin asignar con recarga real (demo/rutinas-sin-asignar.html: Rutinas REAL, servidor ficticio que persiste en una clave propia) ──
  // Crear con una plantilla, «Guardar sin asignar», RECARGAR la página, reabrir, editar, «Guardar cambios», elegir a Lucía, «Listo», «Asignar».
  // La alumna conserva su rutina y su Semana 3 hasta «Asignar» y después recibe la nueva en Semana 1.
  for (const colorScheme of ["dark", "light"]) {
    for (const width of o.widths) {
      const id = o.browser + ":" + colorScheme + "@" + width + ":sin-asignar";
      const completo = width === 390;
      const ctx = await browser.newContext({ viewport: { width, height: 844 }, isMobile: esChromium, hasTouch: true, deviceScaleFactor: 2, colorScheme });
      const externos = [];
      await ctx.route("**/*", (route) => {
        const u = new URL(route.request().url());
        if (u.hostname === "127.0.0.1" && String(u.port) === String(port)) return route.continue();
        externos.push(route.request().method() + " " + u.hostname);
        return route.abort();
      });
      // Canario de la app real en el mismo origen: la demo no lo lee ni lo pisa.
      await ctx.addInitScript(() => { try { if (!sessionStorage.getItem("__init")) { localStorage.setItem("it_canario", "real"); sessionStorage.setItem("__init", "1"); } } catch (e) {} });
      const page = await ctx.newPage();
      const errores = [];
      page.on("pageerror", (e) => errores.push(String(e).slice(0, 200)));
      const wait = (ms) => page.waitForTimeout(ms);
      const shot = (n) => page.screenshot({ path: path.join(o.out, id.replace(/[:@]/g, "_") + "_" + n + ".png"), fullPage: false });
      const URLD = "http://127.0.0.1:" + port + "/demo/rutinas-sin-asignar.html";
      const toast = () => page.evaluate(() => [...document.querySelectorAll('[role="status"][aria-atomic="true"]')].map((e) => e.innerText).join(" ").trim());
      const alumna = () => page.evaluate(() => (document.querySelector("[data-qa-sa2-rutina]") || {}).textContent + " / " + (document.querySelector("[data-qa-sa2-semana]") || {}).textContent);
      const filas = () => page.evaluate(() => [...document.querySelectorAll("[data-qa-sa2-fila]")].map((li) => ({ alumno: li.getAttribute("data-alumno"), txt: li.textContent })));
      // Toque: real en Chromium (pantalla táctil); en WebKit, clic (sin gestos táctiles automatizables).
      const tocar = async (pos) => { if (esChromium) await page.touchscreen.tap(pos.x, pos.y); else await page.mouse.click(pos.x, pos.y); };
      const tocarBoton = async (sel, re) => {
        const pos = await page.evaluate(([s, src]) => { const r = src ? new RegExp(src) : null; const b = [...document.querySelectorAll(s)].find((e) => e.getBoundingClientRect().width > 0 && !e.disabled && (!r || r.test((e.innerText || e.textContent || "").trim()))); if (!b) return null; b.scrollIntoView({ block: "center" }); const q = b.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; }, [sel, re ? re.source : null]);
        if (!pos) return false;
        await wait(200);
        const pos2 = await page.evaluate(([s, src]) => { const r = src ? new RegExp(src) : null; const b = [...document.querySelectorAll(s)].find((e) => e.getBoundingClientRect().width > 0 && !e.disabled && (!r || r.test((e.innerText || e.textContent || "").trim()))); const q = b.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; }, [sel, re ? re.source : null]);
        await tocar(pos2); return true;
      };
      const flow = {};
      await page.goto(URLD, { waitUntil: "load" }); await wait(700);
      flow.inicioLuciaSemana3 = (await alumna()) === "Bloque actual de Lucía / Semana 3";
      if (completo) {
        await tocarBoton("button", /^Nueva rutina$/); await wait(400);
        await tocarBoton('[role="dialog"] button', /PPL/); await wait(200);
        await page.locator('[role="dialog"] input').first().fill("Próximo bloque de Lucía");
        await tocarBoton('[role="dialog"] button', /^CREAR$/); await wait(500);
        const botones = await page.evaluate(() => [...document.querySelectorAll(".it-routine-card-wrap button.it-routine-btn")].map((b) => (b.innerText || "").trim()));
        const ayuda = await page.evaluate(() => (document.querySelector("[data-it-sin-asignar-ayuda]") || {}).textContent || "");
        flow.opcionesClaras = botones.includes("Elegir alumnos…") && botones.includes("Guardar sin asignar") && ayuda.trim() === "Sin asignar a ningún alumno.";
        if (!flow.opcionesClaras) console.log("detalle sin-asignar botones:", JSON.stringify(botones), ayuda);
        await shot("01_creada");
        await tocarBoton("[data-it-routine-save]", /^Guardar sin asignar$/); await wait(700);
        let f = await filas();
        flow.guardaSinAsignar = /Guardada sin asignar/.test(await toast()) && f.some((x) => x.alumno === "" && /Próximo bloque de Lucía/.test(x.txt)) && (await alumna()) === "Bloque actual de Lucía / Semana 3";
        // Dueño del borrador nuevo: la cuenta de la sesión (uid ficticio 'coach-demo'), no el identificador compartido.
        flow.borradorEsDeLaCuenta = await page.evaluate(() => [...document.querySelectorAll("[data-qa-sa2-fila]")].some((li) => /Próximo bloque de Lucía/.test(li.textContent) && li.getAttribute("data-alumno") === "" && (li.querySelector("[data-qa-sa2-dueno]") || {}).getAttribute?.("data-qa-sa2-dueno") === "coach-demo" && /dueño: tu cuenta/.test(li.textContent)));
        // Recarga REAL de la página (como recargar Safari).
        await page.reload({ waitUntil: "load" }); await wait(800);
        const tarjetas = await page.evaluate(() => [...document.querySelectorAll(".it-routine-card-wrap")].map((c) => c.innerText.split("\n").slice(0, 3).join(" | ")));
        flow.vuelveTrasRecargar = tarjetas.length === 1 && /Próximo bloque de Lucía/.test(tarjetas[0]) && /Sin asignar/.test(tarjetas[0]) && (await alumna()) === "Bloque actual de Lucía / Semana 3";
        if (!flow.vuelveTrasRecargar) console.log("detalle sin-asignar recarga:", JSON.stringify(tarjetas), await alumna());
        await shot("02_tras_recargar");
        // Reabrir y editar el kg del primer ejercicio -> «Guardar cambios» (barra).
        await tocarBoton(".it-routine-header-btn"); await wait(400);
        await page.evaluate(() => { const b = [...document.querySelectorAll('button[aria-label="Más acciones del ejercicio"]')].find((e) => e.getBoundingClientRect().width > 0); b.scrollIntoView({ block: "center" }); b.click(); }); await wait(250);
        await page.evaluate(() => { const b = [...document.querySelectorAll("button")].find((e) => e.getBoundingClientRect().width > 0 && /^Editar$/.test((e.innerText || "").trim())); b.click(); }); await wait(300);
        await page.locator('[role="dialog"] input[placeholder="—"]').first().fill("57.5");
        await page.evaluate(() => { const b = [...document.querySelectorAll('[role="dialog"] button')].find((e) => /^GUARDAR$/.test((e.innerText || "").trim())); b.click(); }); await wait(300);
        await tocarBoton("button", /^Guardar cambios$/); await wait(800);
        f = await filas();
        const draft = f.find((x) => x.alumno === "");
        const labelTrasBarra = await page.evaluate(() => ((document.querySelector("[data-it-routine-save]") || {}).innerText || "").trim());
        flow.editaYGuarda = /Cambios guardados/.test(await toast()) && !!draft && /bp 4x6-10@57\.5/.test(draft.txt) && (await alumna()) === "Bloque actual de Lucía / Semana 3";
        flow.tarjetaGuardadaTrasBarra = labelTrasBarra === "Guardado";
        if (!flow.editaYGuarda || !flow.tarjetaGuardadaTrasBarra) console.log("detalle sin-asignar editar:", await toast(), JSON.stringify(draft), labelTrasBarra);
        // Elegir a Lucía -> «Listo» -> «Asignar» visible.
        await tocarBoton('button[aria-haspopup="dialog"]'); await wait(350);
        await page.evaluate(() => { const l = [...document.querySelectorAll("label.it-routine-assign-row")].find((e) => /Lucía Ficticia/i.test(e.innerText)); l.querySelector("input").click(); }); await wait(250);
        const listo = await page.evaluate(() => { const b = document.querySelector("[data-it-assign-listo]"); if (!b) return null; const q = b.getBoundingClientRect(); return { txt: b.innerText.trim(), h: q.height, visible: q.top >= 0 && q.bottom <= innerHeight }; });
        flow.listoVisible = !!listo && listo.txt === "Listo · 1 alumno" && listo.h >= 44 && listo.visible;
        await shot("03_selector_con_listo");
        await tocarBoton("[data-it-assign-listo]"); await wait(700);
        const asignarVisible = await page.evaluate(() => { const b = document.querySelector("[data-it-routine-save]"); const q = b.getBoundingClientRect(); const encima = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return { txt: b.innerText.trim(), dentro: q.top >= 0 && q.bottom <= innerHeight, alcanzable: b === encima || b.contains(encima), popover: !!document.querySelector("[data-it-assign-pop]") }; });
        const avisoCopia = await page.evaluate(() => (document.querySelector("[data-it-asignar-copia-ayuda]") || {}).textContent || "");
        flow.asignarVisibleTrasListo = asignarVisible.txt === "Asignar" && asignarVisible.dentro && asignarVisible.alcanzable && !asignarVisible.popover;
        flow.avisoCopiaClaro = /copia/.test(avisoCopia) && /Semana 1/.test(avisoCopia) && /Sin asignar/.test(avisoCopia);
        flow.luciaIgualAntesDeAsignar = (await alumna()) === "Bloque actual de Lucía / Semana 3";
        if (!flow.listoVisible || !flow.asignarVisibleTrasListo || !flow.avisoCopiaClaro) console.log("detalle sin-asignar listo/asignar:", JSON.stringify(listo), JSON.stringify(asignarVisible), avisoCopia);
        await shot("04_asignar_visible");
        await tocarBoton("[data-it-routine-save]", /^Asignar$/); await wait(800);
        f = await filas();
        flow.asigna = /Rutina asignada/.test(await toast()) && (await alumna()) === "Próximo bloque de Lucía / Semana 1"
          && f.some((x) => x.alumno === "demo-lucia" && /Próximo bloque de Lucía/.test(x.txt) && /semana 1/.test(x.txt) && /@57\.5/.test(x.txt))
          && f.some((x) => x.alumno === "" && /Próximo bloque de Lucía/.test(x.txt));
        if (!flow.asigna) console.log("detalle sin-asignar asignar:", await toast(), await alumna(), JSON.stringify(f));
        await shot("05_asignada");
        await page.reload({ waitUntil: "load" }); await wait(800);
        flow.asignacionPersiste = (await alumna()) === "Próximo bloque de Lucía / Semana 1";
        // Tras editar, guardar con la barra y asignar, el borrador sigue sin alumno y con el mismo dueño.
        flow.borradorConservaDueno = await page.evaluate(() => [...document.querySelectorAll("[data-qa-sa2-fila]")].some((li) => /Próximo bloque de Lucía/.test(li.textContent) && li.getAttribute("data-alumno") === "" && (li.querySelector("[data-qa-sa2-dueno]") || {}).getAttribute?.("data-qa-sa2-dueno") === "coach-demo"));
        // Aislamiento: el canario de la app real sigue intacto y la demo no creó claves fuera de la suya.
        const claves = await page.evaluate(() => new Promise((resolve) => {
          const fr = document.createElement("iframe"); fr.style.display = "none"; fr.src = "/icons/favicon-32.png"; document.body.appendChild(fr);
          fr.onload = () => { try { const w = fr.contentWindow; const ks = []; for (let i = 0; i < w.localStorage.length; i++) ks.push(w.localStorage.key(i)); resolve({ ks: ks.sort(), canario: w.localStorage.getItem("it_canario") }); } catch (e) { resolve({ error: String(e) }); } };
        }));
        flow.almacenamientoAislado = claves.canario === "real" && JSON.stringify(claves.ks) === JSON.stringify(["irontrack-demo-rutinas-sin-asignar:v1", "it_canario"]);
        if (!flow.almacenamientoAislado) console.log("detalle sin-asignar almacenamiento:", JSON.stringify(claves));
        await tocarBoton("[data-qa-sa2-reiniciar]"); await wait(400);
        flow.reiniciar = (await alumna()) === "Bloque actual de Lucía / Semana 3";
      }
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
      Object.entries(flow).forEach(([k, v]) => ok(v, id + ": flujo '" + k + "' no funciono"));
      ok(!overflow, id + ": overflow horizontal");
      ok(errores.length === 0, id + ": errores de pagina " + JSON.stringify(errores));
      const noFuentes = externos.filter((x) => !/fonts\.googleapis\.com|fonts\.gstatic\.com/.test(x));
      ok(noFuentes.length === 0, id + ": pedidos externos no permitidos: " + JSON.stringify(noFuentes));
      resultados.push({ id, flow, externos: [...new Set(externos)], errores });
      await ctx.close();
    }
  }

  // ── «Dictar rutina» (demo/rutinas-sin-asignar.html: Nueva rutina REAL + servidor ficticio persistente) ──
  // El texto se ESCRIBE en el campo (fill): NO es el micrófono del teclado del iPhone, que solo se prueba en un dispositivo físico.
  // Caso base (7 series, 38 reps, 2.530 kg, 13 min) -> pausa del press a 2 min (10 min; lo demás igual) -> cambiar el texto pide revisar de nuevo ->
  // crear en el editor sin asignar -> «Guardar sin asignar» -> RECARGAR -> las dosis vuelven. Luego dos días, rango, carga omitida, pausa sin
  // unidad, nombre ambiguo y un ejercicio personalizado, con las correcciones hechas desde la interfaz.
  for (const colorScheme of ["dark", "light"]) {
    for (const width of o.widths) {
      const id = o.browser + ":" + colorScheme + "@" + width + ":dictar-rutina";
      const completo = width === 390;
      const ctx = await browser.newContext({ viewport: { width, height: 844 }, isMobile: esChromium, hasTouch: true, deviceScaleFactor: 2, colorScheme });
      const externos = [];
      await ctx.route("**/*", (route) => {
        const u = new URL(route.request().url());
        if (u.hostname === "127.0.0.1" && String(u.port) === String(port)) return route.continue();
        externos.push(route.request().method() + " " + u.hostname);
        return route.abort();
      });
      const page = await ctx.newPage();
      const errores = [];
      page.on("pageerror", (e) => errores.push(String(e).slice(0, 200)));
      const wait = (ms) => page.waitForTimeout(ms);
      const shot = (n) => page.screenshot({ path: path.join(o.out, id.replace(/[:@]/g, "_") + "_" + n + ".png"), fullPage: false });
      // Mismo toque que el flujo «sin asignar»: elige el elemento visible y habilitado, lo lleva a la vista y toca (táctil en Chromium; clic en WebKit).
      const tocar = async (pos) => { if (esChromium) await page.touchscreen.tap(pos.x, pos.y); else await page.mouse.click(pos.x, pos.y); };
      const tocarBoton = async (sel, re) => {
        const buscar = ([s, src]) => { const r = src ? new RegExp(src) : null; return [...document.querySelectorAll(s)].find((e) => e.getBoundingClientRect().width > 0 && !e.disabled && (!r || r.test((e.innerText || e.textContent || "").trim()))); };
        const hay = await page.evaluate(([s, src]) => { const r = src ? new RegExp(src) : null; const b = [...document.querySelectorAll(s)].find((e) => e.getBoundingClientRect().width > 0 && !e.disabled && (!r || r.test((e.innerText || e.textContent || "").trim()))); if (!b) return false; b.scrollIntoView({ block: "center" }); return true; }, [sel, re ? re.source : null]);
        if (!hay) throw new Error("No hay un elemento visible y habilitado para " + sel + (re ? " " + re : ""));
        await wait(250);
        const pos = await page.evaluate(([s, src]) => { const r = src ? new RegExp(src) : null; const b = [...document.querySelectorAll(s)].find((e) => e.getBoundingClientRect().width > 0 && !e.disabled && (!r || r.test((e.innerText || e.textContent || "").trim()))); const q = b.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; }, [sel, re ? re.source : null]);
        await tocar(pos);
      };
      const URLD = "http://127.0.0.1:" + port + "/demo/rutinas-sin-asignar.html";
      const totales = () => page.evaluate(() => [...document.querySelectorAll("[data-dictado-dia]")].map((d) => Object.fromEntries([...d.querySelectorAll("[data-dictado-total]")].map((e) => [e.getAttribute("data-dictado-total"), e.textContent.trim()]))));
      const crearHabilitado = () => page.locator("[data-dictado-crear]").isEnabled();
      const abrirDictado = async (nombre, texto) => {
        await tocarBoton("button", /^Nueva rutina$/); await wait(350);
        await tocarBoton("[data-dictar-rutina]"); await wait(250);
        await page.locator('[role="dialog"] input').first().fill(nombre);
        await page.locator("[data-dictado-texto]").fill(texto);
        await tocarBoton("[data-dictado-revisar]"); await wait(350);
      };
      const filasSrv = () => page.evaluate(() => [...document.querySelectorAll("[data-qa-sa2-fila]")].map((li) => ({ alumno: li.getAttribute("data-alumno"), txt: li.textContent })));
      const lineasTarjeta = () => page.evaluate(() => [...document.querySelectorAll(".it-routine-card-wrap")].map((c) => c.innerText.replace(/\n+/g, " | ")));
      const flow = {};
      await page.goto(URLD, { waitUntil: "load" }); await wait(700);
      if (completo) {
        const BASE = "Día uno. Sentadilla con barra, tres series de seis con sesenta kilos, descanso dos minutos. Press de banca, cuatro series de cinco con setenta y dos coma cinco kilos, descanso tres minutos.";
        await abrirDictado("Rutina dictada", BASE);
        let t = await totales();
        flow.baseTotales = t.length === 1 && t[0].series === "7" && t[0].reps === "38" && t[0].volumen === "2.530 kg" && t[0].descanso === "13 min";
        if (!flow.baseTotales) console.log("detalle dictar base:", JSON.stringify(t));
        flow.baseSinPendientes = (await page.locator('[data-dictado-item][data-estado="revisar"]').count()) === 0 && (await crearHabilitado());
        flow.avisoDescanso = /requiere conocer los tiempos de trabajo/.test(await page.locator("[data-dictado-resumen]").first().innerText());
        await shot("01_revision");
        // Solo la pausa del press de banca a 2 min.
        await page.locator("[data-dictado-item]").nth(1).locator("[data-dictado-pausa]").fill("2"); await wait(150);
        t = await totales();
        flow.pausaPressBaja = t[0].descanso === "10 min" && t[0].series === "7" && t[0].reps === "38" && t[0].volumen === "2.530 kg";
        if (!flow.pausaPressBaja) console.log("detalle dictar pausa:", JSON.stringify(t));
        // Cambiar el texto después de revisar: pide volver a revisar y bloquea Crear.
        await page.locator("[data-dictado-texto]").fill(BASE + " "); await wait(150);
        flow.textoCambiadoPideRevisar = (await page.locator("[data-dictado-desactualizada]").count()) === 1 && !(await crearHabilitado());
        await tocarBoton("[data-dictado-revisar]"); await wait(300);
        flow.revisarDeNuevoHabilita = (await page.locator("[data-dictado-desactualizada]").count()) === 0 && (await crearHabilitado());
        // La nueva revisión parte de lo dictado (pausa de 3 min); se vuelve a corregir y se crea.
        flow.revisarReemplazaCorrecciones = (await totales())[0].descanso === "13 min";
        await page.locator("[data-dictado-item]").nth(1).locator("[data-dictado-pausa]").fill("2"); await wait(150);
        await tocarBoton("[data-dictado-crear]"); await wait(600);
        const tarj = await lineasTarjeta();
        flow.creaEnElEditor = tarj.length === 1 && /Rutina dictada/.test(tarj[0]) && /Sin asignar/.test(tarj[0]) && /Sentadilla con barra \| 3×6 · 60 kg · 120 s/.test(tarj[0]) && /Press de banca \| 4×5 · 72\.5 kg · 120 s/.test(tarj[0]);
        if (!flow.creaEnElEditor) console.log("detalle dictar crear:", JSON.stringify(tarj));
        flow.noAbreAsignacion = (await page.locator('[role="dialog"]').count()) === 0 && (await filasSrv()).every((f) => !/Rutina dictada/.test(f.txt));
        await shot("02_creada");
        // Guardar sin asignar -> recargar -> vuelve con sus dosis.
        await tocarBoton("[data-it-routine-save]", /^Guardar sin asignar$/); await wait(800);
        let f = await filasSrv();
        flow.guardaSinAsignar = f.some((x) => x.alumno === "" && /Rutina dictada/.test(x.txt) && /sq 3x6@60, bp 4x5@72\.5/.test(x.txt));
        await page.reload({ waitUntil: "load" }); await wait(800);
        await tocarBoton(".it-routine-header-btn"); await wait(400);
        const trasRecarga = await lineasTarjeta();
        flow.vuelveTrasRecargar = trasRecarga.length === 1 && /Rutina dictada/.test(trasRecarga[0]) && /Sin asignar/.test(trasRecarga[0]) && /Sentadilla con barra \| 3×6 · 60 kg · 120 s/.test(trasRecarga[0]) && /Press de banca \| 4×5 · 72\.5 kg · 120 s/.test(trasRecarga[0]);
        if (!flow.vuelveTrasRecargar) console.log("detalle dictar recarga:", JSON.stringify(trasRecarga));
        flow.sigueSinAsignar = (await filasSrv()).filter((x) => x.alumno !== "" && /Rutina dictada/.test(x.txt)).length === 0;
        await shot("03_tras_recargar");

        // Segundo caso: dos días, rango, carga omitida, pausa sin unidad, nombre ambiguo y un ejercicio personalizado.
        const SEG = "Día uno. Sentadilla, tres series de ocho con cuarenta kilos, descanso dos minutos. Press de banca, tres series de ocho a diez, descanso 90. Día dos. Sentadilla zercher, tres series de ocho con cuarenta kilos, descanso un minuto y treinta segundos.";
        await abrirDictado("Dos días", SEG);
        const dias = await page.locator("[data-dictado-dia]").count();
        flow.dosDias = dias === 2;
        flow.ambiguoMarcado = /es ambiguo/.test(await page.locator("[data-dictado-item]").nth(0).locator("[data-dictado-problemas]").innerText()) && !(await crearHabilitado());
        flow.pausaSinUnidadMarcada = /no tiene unidad/.test(await page.locator("[data-dictado-item]").nth(1).locator("[data-dictado-problemas]").innerText());
        flow.cargaOmitidaSinIndicar = (await page.locator("[data-dictado-item]").nth(1).locator("[data-dictado-kg]").inputValue()) === "" && (await page.locator("[data-dictado-item]").nth(1).locator("[data-dictado-kg]").getAttribute("placeholder")) === "Sin indicar";
        flow.rangoConservado = (await page.locator("[data-dictado-item]").nth(1).locator("[data-dictado-reps]").inputValue()) === "8-10";
        flow.personalizadoReconocido = (await page.locator("[data-dictado-item]").nth(2).locator("[data-dictado-ejercicio]").inputValue()) === "custom_demo_zercher" && (await page.locator("[data-dictado-item]").nth(2).getAttribute("data-estado")) === "listo";
        await shot("04_correcciones");
        await page.locator("[data-dictado-item]").nth(0).locator("[data-dictado-ejercicio]").selectOption("sq"); await wait(120);
        await page.locator("[data-dictado-item]").nth(1).locator("[data-dictado-unidad]").selectOption("s"); await wait(120);
        flow.corregidoHabilita = await crearHabilitado();
        t = await totales();
        flow.totalesDosDias = t.length === 2
          && t[0].series === "6" && t[0].reps === "48 a 54" && t[0].volumen === "960 kg (parcial)" && t[0].descanso === "7 min"
          && t[1].series === "3" && t[1].reps === "24" && t[1].volumen === "960 kg" && t[1].descanso === "3 min";
        if (!flow.totalesDosDias) console.log("detalle dictar totales:", JSON.stringify(t));
        flow.volumenParcialAvisado = /Volumen parcial/.test(await page.locator("[data-dictado-resumen]").first().innerText());
        await tocarBoton("[data-dictado-crear]"); await wait(700);
        const dosDias = (await lineasTarjeta()).find((c) => /Dos días/.test(c)) || "";
        flow.creaDosDias = /2 días · 3 ejercicios/.test(dosDias) && /Sentadilla con barra \| 3×8 · 40 kg · 120 s/.test(dosDias) && /Press de banca \| 3×8-10 · 90 s/.test(dosDias) && /Sentadilla zercher \| 3×8 · 40 kg · 90 s/.test(dosDias);
        if (!flow.creaDosDias) console.log("detalle dictar dos dias:", JSON.stringify(dosDias));
        await tocarBoton("[data-it-routine-save]", /^Guardar sin asignar$/); await wait(800);
        await page.reload({ waitUntil: "load" }); await wait(800);
        f = await filasSrv();
        const dd = f.find((x) => /Dos días/.test(x.txt));
        // En el servidor ficticio la carga omitida se ve como «-» y la de 0 kg sería «0».
        flow.persisteDosDias = !!dd && dd.alumno === "" && /sq 3x8@40, bp 3x8-10@-/.test(dd.txt) && /custom_demo_zercher 3x8@40/.test(dd.txt);
        if (!flow.persisteDosDias) console.log("detalle dictar persistencia:", JSON.stringify(dd));
        flow.noSeAsignoNada = f.filter((x) => x.alumno !== "" && /Rutina dictada|Dos días/.test(x.txt)).length === 0;
      }
      // Overflow a todos los anchos con la revisión abierta (dos días, con avisos).
      if (!completo) {
        await abrirDictado("Ancho", "Día uno. Sentadilla, tres series de ocho con cuarenta kilos, descanso 90. Día dos. Press de banca, tres series de ocho a diez con sesenta kilos, descanso dos minutos.");
        const medidas = await page.evaluate(() => { const d = document.querySelector('[role="dialog"]'); const r = d.getBoundingClientRect(); const sobran = [...d.querySelectorAll("*")].filter((e) => e.getBoundingClientRect().right > r.right + 1 && getComputedStyle(e).position !== "fixed").length; return { sobran, scroll: d.scrollWidth > d.clientWidth + 1 }; });
        flow.sinDesbordeEnRevision = medidas.sobran === 0 && !medidas.scroll;
        if (!flow.sinDesbordeEnRevision) console.log("detalle dictar desborde:", JSON.stringify(medidas));
        await shot("05_ancho");
      }
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
      Object.entries(flow).forEach(([k, v]) => ok(v, id + ": flujo '" + k + "' no funciono"));
      ok(!overflow, id + ": overflow horizontal");
      ok(errores.length === 0, id + ": errores de pagina " + JSON.stringify(errores));
      const noFuentes = externos.filter((x) => !/fonts\.googleapis\.com|fonts\.gstatic\.com/.test(x));
      ok(noFuentes.length === 0, id + ": pedidos externos no permitidos: " + JSON.stringify(noFuentes));
      resultados.push({ id, flow, externos: [...new Set(externos)], errores });
      await ctx.close();
    }
  }

  await browser.close(); server.close();
  fs.writeFileSync(path.join(o.out, "summary.json"), JSON.stringify({ navegador: o.browser, resultados, failures, omitidas }, null, 2));
  for (const r of resultados) console.log(r.id, Object.entries(r.flow).map(([k, v]) => (v ? "ok " : "FALLA ") + k).join(" | "), "| externos(fuentes):", r.externos.length, "| red demo:", r.intentosDeRedDeLaDemo);
  if (omitidas.length) console.log("\nNO EJECUTADAS (limitaciones del entorno, no cuentan como aprobadas):\n- " + [...new Set(omitidas)].join("\n- "));
  if (failures.length) { console.error("\nQA PR194 FALLA:\n- " + failures.join("\n- ")); process.exit(1); }
  console.log("\nQA PR194 OK · salida:", o.out);
}
main().catch((e) => { console.error(e); process.exit(1); });
