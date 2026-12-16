// Demo «Rutinas sin asignar» (demo/rutinas-sin-asignar.html): el servidor ficticio persiste entre recargas, usa las funciones reales de
// escritura y la vista de la alumna refleja lo que recibe su app (rutina y semana) antes y después de asignar. Datos ficticios, sin red.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { crearServidorPersistente, vistaAlumno, estadoInicial, ALUMNA_PRINCIPAL } from "../components/demo/rutinasSinAsignarDemoData.js";
import { loadRutinasSinAsignar } from "../lib/coachDataLoaders.js";

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
// "Navegador": una sola clave persistente; "recargar" = crear otro servidor leyendo lo guardado.
let guardado = null;
const nav = () => crearServidorPersistente({ leer: () => guardado, escribir: (s) => { guardado = s; } });
const L = ALUMNA_PRINCIPAL.id;
const sinAlumno = (nombre, days, extra) => Object.assign({ nombre, alumno_id: null, datos: { days, alumno: "", note: "nota" }, entrenador_id: "entrenador_principal", es_plantilla: false, sin_asignar: true }, extra || {});

{
  let s = nav();
  let v = vistaAlumno(s.filas(), L);
  ok(v.rutina === "Bloque actual de Lucía" && v.semana === 3 && v.filasQueRecibe === 1, "estado inicial: Lucía con su rutina en Semana 3");
  const days = [{ label: "Empuje", warmup: [], exercises: [{ id: "bp", sets: "4", reps: "6-10", kg: "50", pause: 120, note: "", weeks: [{ kg: "50" }, { kg: "52.5" }] }] }];
  const c = await s.sb.createRutina(sinAlumno("Próximo bloque de Lucía", days));
  const id = c[0].id;
  ok(c[0].alumno_id === null && c[0].datos.semana_activa === undefined, "guardada sin asignar (sin semana: no es de nadie)");
  v = vistaAlumno(s.filas(), L);
  ok(v.rutina === "Bloque actual de Lucía" && v.semana === 3 && v.filasQueRecibe === 1, "Lucía no la recibe y conserva rutina y semana");
  // Recarga de Safari
  s = nav();
  const sa = await loadRutinasSinAsignar({ sb: s.sb, entrenadorId: "coach-demo" });
  ok(sa.length === 1 && sa[0].id === id && JSON.stringify(sa[0].datos.days) === JSON.stringify(days), "tras recargar vuelve completa desde el servidor ficticio");
  // Editar y guardar
  const days2 = JSON.parse(JSON.stringify(days)); days2[0].exercises[0].kg = "55";
  ok((await s.sb.updateRutina(id, sinAlumno("Próximo bloque de Lucía", days2))).length === 1, "editar y guardar");
  s = nav();
  ok(s.sinAsignar()[0].datos.days[0].exercises[0].kg === "55", "la edición persiste tras otra recarga");
  ok(vistaAlumno(s.filas(), L).semana === 3, "Lucía sigue en Semana 3 antes de Asignar");
  // Asignar (lo que hace la tarjeta: fila nueva del alumno)
  await s.sb.createRutina({ nombre: "Próximo bloque de Lucía", alumno_id: L, datos: { days: days2, alumno: "Lucía Ficticia", note: "nota" }, entrenador_id: "entrenador_principal" });
  s = nav();
  v = vistaAlumno(s.filas(), L);
  ok(v.rutina === "Próximo bloque de Lucía" && v.semana === 1 && v.filasQueRecibe === 2, "después de Asignar recibe la nueva en Semana 1");
  ok(s.sinAsignar().length === 1, "la versión sin asignar se conserva");
  ok((await s.sb.updateRutina("demo-actual-lucia", sinAlumno("x", []))).length === 0, "un guardado sin alumno no desasigna su rutina");
  s.reiniciar();
  ok(JSON.stringify(nav().filas()) === JSON.stringify(estadoInicial().filas), "Reiniciar demo vuelve al estado inicial");
}
{
  guardado = "{no es json";
  ok(nav().filas().length === 2, "almacenamiento corrupto -> estado inicial, sin romper");
}
// Aislamiento de la página: almacén capturado ANTES del aislamiento, clave propia sin prefijo it_, CSP connect-src 'self', solo Preview.
{
  const main = read("components/demo/rutinasSinAsignarDemoMain.jsx");
  // El orden en el código fuente NO alcanza: Rollup integró el almacén al punto de entrada y el aislamiento (otro chunk) se evaluaba antes.
  // Por eso el almacén importa del aislamiento y este guarda el original antes de pasar a memoria.
  ok(main.indexOf("./qaPr194Aislamiento.js") >= 0 && main.indexOf("./qaPr194Aislamiento.js") < main.indexOf("from 'react'"), "el aislamiento se importa antes que React");
  ok(/from '\.\/qaPr194Aislamiento\.js'/.test(read("components/demo/rutinasSinAsignarAlmacen.js")), "el almacén depende del aislamiento (orden garantizado por el grafo de módulos)");
  const imports = (main + read("components/demo/RutinasSinAsignarDemo.jsx") + read("components/demo/rutinasSinAsignarDemoData.js")).split("\n").filter((l) => /^\s*import\b/.test(l)).join("\n");
  ok(imports.length > 0 && !/App\.jsx|supabaseClient|@supabase/.test(imports), "la demo no importa App.jsx ni Supabase");
  const alm = read("components/demo/rutinasSinAsignarAlmacen.js");
  ok(/CLAVE_DEMO = 'irontrack-demo-rutinas-sin-asignar:v1'/.test(alm) && !/CLAVE_DEMO = 'it_/.test(alm), "clave propia, sin el prefijo de la app");
  ok(/connect-src 'self'/.test(read("demo/rutinas-sin-asignar.html")) && /noindex/.test(read("demo/rutinas-sin-asignar.html")), "CSP connect-src 'self' y noindex");
  const vite = read("vite.config.js");
  ok(/includeDemo\s*\?[\s\S]*demo\/rutinas-sin-asignar\.html[\s\S]*:\s*\{ index:/.test(vite), "solo en builds con demos (Preview)");
}
// Comportamiento real del aislamiento con una ventana simulada: la app queda en memoria y solo la clave de la demo llega al almacén real.
{
  const { instalarAislamiento, accesoRealPorClave } = await import("../components/demo/qaPr194Aislamiento.js");
  const real = new Map();
  function Storage() {}
  Storage.prototype.getItem = function (k) { return real.has(k) ? real.get(k) : null; };
  Storage.prototype.setItem = function (k, v) { real.set(k, String(v)); };
  Storage.prototype.removeItem = function (k) { real.delete(k); };
  real.set("it_sesion", "real");
  const win = { Storage, localStorage: new Storage(), sessionStorage: new Storage(), navigator: {} };
  instalarAislamiento(win);
  ok(win.localStorage.getItem("it_sesion") === null, "la demo no lee el almacenamiento de la app");
  win.localStorage.setItem("it_sesion", "pisada");
  ok(real.get("it_sesion") === "real", "la demo no pisa el almacenamiento de la app");
  const a = accesoRealPorClave("irontrack-demo-rutinas-sin-asignar:v1");
  ok(a.disponible && a.escribir("{}") && real.get("irontrack-demo-rutinas-sin-asignar:v1") === "{}" && a.leer() === "{}", "la clave de la demo sí persiste en el almacén real");
  a.borrar();
  ok(!real.has("irontrack-demo-rutinas-sin-asignar:v1") && real.size === 1, "borrar quita solo la clave de la demo");
}
console.log("OK test-demoRutinasSinAsignar (" + n + " aserciones)");
