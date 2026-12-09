// Validación técnica del entorno del videotutorial: ¿el backend simulado reproduce fielmente el comportamiento real?
// Recorre la app REAL (build con host ficticio) y compara lo que muestra la interfaz con lo que queda guardado en el backend.
// Uso: node video-tutorial/validar.mjs --dist <build con host ficticio> [--out <informe.json>]
// Sale con código 1 si alguna comprobación falla. Variables: VT_TOOLS, PLAYWRIGHT_MODULE.
import fs from "node:fs";
import path from "node:path";
import { openApp, resolvePlaywright } from "./harness/browser.mjs";
import { createBackend } from "./harness/backend.mjs";
import { ALUMNA, PASSWORD_DEMO, HOY_ISO } from "./harness/datos.mjs";

const argv = process.argv.slice(2);
const opt = { dist: null, out: null };
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === "--dist") opt.dist = path.resolve(argv[++i]);
  else if (argv[i] === "--out") opt.out = path.resolve(argv[++i]);
  else throw new Error("Opción desconocida: " + argv[i]);
}
if (!opt.dist) throw new Error("Falta --dist");

const resultados = [];
function check(escenario, nombre, ok, detalle = "") {
  resultados.push({ escenario, nombre, ok: !!ok, detalle: String(detalle).slice(0, 300) });
  console.log((ok ? "PASS " : "FAIL ") + escenario + " · " + nombre + (detalle ? " — " + String(detalle).slice(0, 160) : ""));
}
const visible = async (loc, ms = 8000) => { try { await loc.first().waitFor({ state: "visible", timeout: ms }); return true; } catch { return false; } };
const aislamiento = (esc, app) => {
  check(esc, "sin conexiones externas", app.state.external.size === 0, [...app.state.external].join(", "));
  check(esc, "sin errores de página", app.state.pageErrors.length === 0, app.state.pageErrors.join(" | "));
  check(esc, "sin peticiones no soportadas por el backend", app.backend.log.unhandled.length === 0, app.backend.log.unhandled.join(" | "));
};
async function _empezar(page) {
  await page.getByRole("button", { name: /^EMPEZAR$/ }).first().tap();
  await page.getByLabel("Peso en kg").waitFor({ timeout: 8000 });
  // Controles reales: la app precarga el último peso (58) y «+» suma 1 kg por toque (como en el video).
  const kg = page.getByLabel("Peso en kg");
  const precarga = await kg.inputValue();
  const mas = page.getByRole("button", { name: "Más 1 kg" });
  await mas.tap(); await page.waitForTimeout(250); await mas.tap(); await page.waitForTimeout(250);
  return { precarga, ajustado: await kg.inputValue(), registrar: () => page.getByRole("button", { name: /REGISTRAR SET 1/ }).tap() };
}
async function _resto(page, ctl) {
  await page.getByRole("button", { name: "7", exact: true }).first().tap();
  await ctl.registrar();
}
async function empezarYRegistrar(page) { const ctl = await _empezar(page); await _resto(page, ctl); return ctl; }
// Cola local real de la app: claves it_pq:* (lib/pendingQueueKeyed.js) y la heredada it_pending_sync.
const colaLocal = (page) => page.evaluate(() => Object.keys(localStorage)
  .filter((k) => k.startsWith("it_pq:") || (k === "it_pending_sync" && !["[]", ""].includes(localStorage.getItem(k)))));
const progresoNuevo = (be) => be.log.writes.filter((w) => w.table === "progreso" && w.method === "POST").flatMap((w) => w.rows);

const pw = await resolvePlaywright();
const browser = await pw.chromium.launch();

// 1) Acceso: contraseña incorrecta rechazada; credenciales de demo aceptadas.
{
  const E = "1 · acceso";
  const app = await openApp(browser, { dist: opt.dist, loggedIn: false, dsf: 1 });
  const { page } = app;
  const inputs = page.locator("input");
  await inputs.nth(0).fill(ALUMNA.email); await inputs.nth(1).fill("incorrecta");
  await page.getByRole("button", { name: /INGRESAR/i }).tap();
  await page.waitForTimeout(1500);
  check(E, "contraseña incorrecta: no entra", !(await page.getByRole("button", { name: /Ver rutina completa/i }).count()));
  const rech = app.backend.log.requests.filter((r) => r.includes("/auth/v1/token")).length;
  check(E, "contraseña incorrecta: el backend la rechaza (400 invalid_grant)", rech >= 1, rech + " intento(s)");
  await inputs.nth(1).fill(PASSWORD_DEMO);
  await page.getByRole("button", { name: /INGRESAR/i }).tap();
  check(E, "credenciales de demo: entra y muestra «Entrenamiento de hoy»", await visible(page.getByRole("button", { name: /Ver rutina completa/i }), 10000));
  const ses = await page.evaluate(() => JSON.parse(localStorage.getItem("it_session") || "null"));
  check(E, "sesión de alumna con el id ficticio", ses && ses.role === "alumno" && ses.alumnoId === ALUMNA.id, JSON.stringify(ses));
  aislamiento(E, app);
  await app.close();
}

// 2) Plan, registro de una serie, persistencia tras recargar y fin del entrenamiento (backend fiel).
{
  const E = "2 · registro";
  const app = await openApp(browser, { dist: opt.dist, dsf: 1 });
  const { page, backend: be } = app;
  check(E, "plan: «Semana 2 · Día 2» como día de hoy", await visible(page.getByText(/Semana 2 · Día 2/)));
  check(E, "plan: 1 de 3 días completados", await visible(page.getByText(/1 de 3 días completados/)));
  const antes = be.db.progreso.length;
  const ctl = await empezarYRegistrar(page);
  check(E, "peso precargado = último registrado (58)", Number(ctl.precarga) === 58, ctl.precarga);
  check(E, "«+» dos veces → 60 kg (1 kg por toque)", Number(ctl.ajustado) === 60, ctl.ajustado);
  check(E, "aviso «Serie guardada ✓»", await visible(page.getByText(/Serie guardada/)));
  check(E, "no aparece «pendiente de sincronizar»", !(await page.getByText(/pendiente de sincronizar/i).count()));
  const nuevas = progresoNuevo(be);
  const r = nuevas[0] || {};
  check(E, "una fila nueva en progreso", be.db.progreso.length === antes + 1 && nuevas.length === 1, nuevas.length + " fila(s)");
  check(E, "fila: alumna, ejercicio, 60 kg × 7", r.alumno_id === ALUMNA.id && r.ejercicio_id === "sq" && Number(r.kg) === 60 && Number(r.reps) === 7, JSON.stringify(r));
  check(E, "fila: guarda la semana (índice 1 = Semana 2)", Number(r.semana) === 1, "semana=" + r.semana);
  check(E, "fila: fecha de la demo", String(r.fecha || "").length > 0 && String(r.created_at || "").startsWith("2026-12-09"), (r.fecha || "") + " " + (r.created_at || ""));
  const pend = await colaLocal(page);
  check(E, "sin cola local pendiente", pend.length === 0, pend.join(", "));
  // Duplicado: el mismo id → 409/23505 (como PostgREST).
  const dup = be.handle({ method: "POST", url: "https://mock-sb.invalid/rest/v1/progreso", body: JSON.stringify([r]), headers: { prefer: "return=representation" } });
  check(E, "id duplicado → 409 con código 23505", dup.status === 409 && String(dup.body).includes("23505"), dup.status + " " + String(dup.body).slice(0, 80));
  // Comportamiento real documentado (PENDIENTES-UI #8): durante el descanso de la serie 1 de 4, «Próximo:» nombra el
  // SIGUIENTE EJERCICIO de la lista aunque falten series del actual.
  const prox = await page.getByText(/^Próximo:/).first().textContent().catch(() => "");
  check(E, "descanso serie 1/4: «Próximo:» muestra el siguiente ejercicio (inconsistencia documentada)", /Peso muerto rumano/.test(prox), prox);
  for (let i = 0; i < 60 && await page.getByRole("button", { name: /Saltar descanso/ }).count(); i++) { await page.clock.runFor(2000); await page.waitForTimeout(40); }
  await app.syncClock();
  check(E, "al terminar el descanso (sin saltarlo) sigue la serie 2 de 4 del mismo ejercicio", await visible(page.getByText(/SET 2 de 4/i)));
  await page.waitForTimeout(500);
  // Recarga: lo registrado persiste.
  await page.reload({ waitUntil: "load" }); await page.waitForTimeout(1500); await app.syncClock();
  check(E, "tras recargar: «EN CURSO / Continuar entrenamiento»", await visible(page.getByText(/continuar entrenamiento/i)));
  await page.getByText(/continuar entrenamiento/i).first().tap();
  check(E, "tras recargar: la serie sigue en «Sets de hoy»", await visible(page.getByText(/60kg × 7/)), "");
  // Completar y finalizar.
  for (let g = 0; g < 20; g++) {
    await page.clock.runFor(150000); await page.waitForTimeout(150);
    const sk = page.getByRole("button", { name: /Saltar descanso/ });
    if (await sk.count()) { await sk.first().tap(); await page.waitForTimeout(200); }
    const reg = page.getByRole("button", { name: /REGISTRAR SET/ });
    if (await reg.count() && await reg.first().isEnabled()) { await reg.first().tap(); await page.waitForTimeout(450); continue; }
    break;
  }
  await app.syncClock();
  const totalSets = progresoNuevo(be).length;
  check(E, "todas las series registradas (4 sentadilla + 3 peso muerto = 7)", totalSets === 7, totalSets + " filas");
  await page.getByRole("button", { name: /FINALIZAR ENTRENAMIENTO/ }).tap();
  check(E, "resumen «Entrenamiento completado»", await visible(page.getByText(/Entrenamiento/i).filter({ hasText: /completado/i })));
  const ses = be.log.writes.filter((w) => w.table === "sesiones" && w.method === "POST").flatMap((w) => w.rows);
  const s = ses[0] || {};
  check(E, "sesión guardada con semana 2 y día 2 (dia_idx 1)", ses.length === 1 && Number(s.semana) === 2 && Number(s.dia_idx) === 1, JSON.stringify({ semana: s.semana, dia_idx: s.dia_idx, n: ses.length }));
  const cerrar = page.getByRole("button", { name: /^Cerrar$/ });
  if (await cerrar.count()) await cerrar.first().tap();
  check(E, "plan actualizado: 2 de 3 días completados", await visible(page.getByText(/2 de 3 días completados/)));
  aislamiento(E, app);
  await app.close();
}

// 3) Contraste: respuestas inesperadas del servidor (muestran por qué el backend debe devolver la fila insertada).
for (const [E, alterar, esperado] of [
  ["3 · POST devuelve []", (r) => ({ ...r, status: 201, body: "[]" }), /pendiente de sincronizar/i],
  ["4 · servidor 503", () => ({ status: 503, headers: { "content-type": "application/json" }, body: '{"message":"Service Unavailable"}' }), /pendiente de sincronizar/i],
]) {
  const be = createBackend({ now: () => new Date(HOY_ISO) });
  const wrap = { db: be.db, log: be.log, handle: (rq) => {
    const r = be.handle(rq);
    return rq.method === "POST" && new URL(rq.url).pathname === "/rest/v1/progreso" ? alterar(r) : r;
  } };
  const app = await openApp(browser, { dist: opt.dist, dsf: 1, backend: wrap });
  const { page } = app;
  await empezarYRegistrar(page);
  check(E, "la app NO muestra «Serie guardada ✓»", !(await visible(page.getByText(/Serie guardada/), 2500)));
  check(E, "la app avisa «pendiente de sincronizar»", await visible(page.getByText(esperado), 5000));
  const pend = await colaLocal(page);
  check(E, "la serie queda en la cola local", pend.length > 0, pend.join(", "));
  check(E, "sin conexiones externas", app.state.external.size === 0, [...app.state.external].join(", "));
  await app.close();
}

await browser.close();
const fallas = resultados.filter((r) => !r.ok);
console.log("\n" + (resultados.length - fallas.length) + "/" + resultados.length + " comprobaciones aprobadas");
if (opt.out) fs.writeFileSync(opt.out, JSON.stringify({ fecha: new Date().toISOString(), resultados }, null, 2));
process.exit(fallas.length ? 1 : 0);
