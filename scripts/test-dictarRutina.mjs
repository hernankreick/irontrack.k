// «Dictar rutina»: interpretación del texto dictado, revisión, totales y armado de la rutina. Datos ficticios, sin red.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  numerizar, interpretarDictado, evaluarItem, corregirItem, resumirDia, estadoDeImportacion, armarDiasDeRutina,
  formatoNumero, formatoDuracion, buscarEjercicio,
} from "../components/routines/dictado/dictadoParser.js";
import { EX } from "../lib/exerciseStaticData.js";

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

// Biblioteca = catálogo real + un ejercicio PERSONALIZADO ficticio (como allEx en App.jsx).
const PERSONAL = { id: "custom_zercher", name: "Sentadilla zercher", nameEn: "Zercher Squat", isCustom: true, pattern: "rodilla", muscle: "Cuadriceps", equip: "Barra" };
const BIB = EX.concat([PERSONAL]);
const dictar = (t) => interpretarDictado(t, BIB);
const fila = (it) => ({ id: it.ejercicioId, s: it.setsStr, r: it.repsStr, k: it.kgStr, p: it.pausaStr + (it.pausaUnidad ? " " + it.pausaUnidad : ""), est: it.estadoNombre });

// ── Números dictados ──
eq(numerizar("tres series de seis con sesenta kilos"), "3 series de 6 con 60 kilos", "palabras a cifras");
eq(numerizar("setenta y dos coma cinco kilos"), "72.5 kilos", "decimal dictado con «coma»");
eq(numerizar("setenta y dos punto cinco"), "72.5", "decimal dictado con «punto»");
eq(numerizar("dos y medio"), "2.5", "«y medio»");
eq(numerizar("ciento veinte"), "120", "centenas");
eq(numerizar("veinticinco"), "25", "veinticinco");
eq(numerizar("ocho a diez"), "8 a 10", "rango");
eq(numerizar("un minuto y treinta segundos"), "1 minuto y 30 segundos", "un minuto y treinta segundos");
eq(numerizar("Día uno"), "Día 1", "día uno");
eq(numerizar("un press de banca"), "un press de banca", "«un» como artículo no es número");
eq(numerizar("72,5 kilos y 72.5"), "72.5 kilos y 72.5", "decimales con coma o punto en cifras");
eq(numerizar("coma cero cinco"), "coma 0 5", "sin número previo no hay decimal");
eq(numerizar("setenta y dos coma cero cinco"), "72.05", "ceros en la parte decimal");

// ── CASO BASE: 7 series, 38 repeticiones, 2.530 kg y 13 min de descanso ──
const BASE = "Día uno. Sentadilla con barra, tres series de seis con sesenta kilos, descanso dos minutos. Press de banca, cuatro series de cinco con setenta y dos coma cinco kilos, descanso tres minutos.";
{
  const r = dictar(BASE);
  eq(r.dias.length, 1, "un día");
  eq(r.dias[0].items.map(fila), [
    { id: "sq", s: "3", r: "6", k: "60", p: "2 min", est: "reconocido" },
    { id: "bp", s: "4", r: "5", k: "72.5", p: "3 min", est: "reconocido" },
  ], "caso base interpretado");
  ok(r.dias[0].items.every((it) => evaluarItem(it).correcto), "sin correcciones pendientes");
  const t = resumirDia(r.dias[0].items);
  eq([t.series, t.repsMin, t.repsMax, t.volMin, t.volMax, t.descansoSeg], [7, 38, 38, 2530, 2530, 780], "7 series, 38 reps, 2530 kg, 780 s");
  ok(!t.volParcial && !t.descansoParcial, "totales completos");
  eq(formatoNumero(t.volMin) + " kg", "2.530 kg", "volumen con separador de miles");
  eq(formatoDuracion(t.descansoSeg), "13 min", "13 min de descanso acumulado");
}
// ── Cambiar SOLO la pausa del press de banca a 2 min: descanso 10 min; series, reps y volumen intactos ──
{
  const r = dictar(BASE);
  const antes = resumirDia(r.dias[0].items);
  const items = r.dias[0].items.map((it) => (it.ejercicioId === "bp" ? corregirItem(it, "pausa", "2") : it));
  const t = resumirDia(items);
  eq(formatoDuracion(t.descansoSeg), "10 min", "descanso acumulado baja a 10 min");
  eq([t.series, t.repsMin, t.repsMax, t.volMin, t.volMax], [antes.series, antes.repsMin, antes.repsMax, antes.volMin, antes.volMax], "series, reps y volumen no cambian");
  eq(items.map(fila).map((f) => f.p), ["2 min", "2 min"], "solo cambió la pausa");
}
// ── Dos días, rango de reps, carga omitida ──
{
  const r = dictar("Día uno. Sentadilla con barra, 4 series de 8 a 10 con 60 kilos, descanso 90 segundos. Press de banca, 3 x 12, descanso 1 minuto y 30 segundos. Día dos. Peso muerto, tres series de cinco con cien kilos, descanso tres minutos.");
  eq(r.dias.map((d) => d.etiqueta), ["Día 1", "Día 2"], "dos días");
  eq(r.dias[0].items.map(fila), [
    { id: "sq", s: "4", r: "8-10", k: "60", p: "90 s", est: "reconocido" },
    { id: "bp", s: "3", r: "12", k: "", p: "90 s", est: "reconocido" },
  ], "rango de reps, carga omitida, pausa en minutos y segundos");
  const t = resumirDia(r.dias[0].items);
  eq([t.series, t.repsMin, t.repsMax], [7, 68, 76], "rango conservado en repeticiones (4×8+3×12 = 68 a 4×10+3×12 = 76)");
  eq([t.volMin, t.volMax], [1920, 2400], "rango conservado en volumen");
  ok(t.volParcial && t.volConDatos, "volumen PARCIAL: falta la carga del press");
  eq(r.dias[1].items.map(fila), [{ id: "dl", s: "3", r: "5", k: "100", p: "3 min", est: "reconocido" }], "segundo día");
}
// ── Carga omitida vs 0 kg ──
{
  const a = dictar("Press de banca, 3 series de 8, descanso 2 minutos").dias[0].items[0];
  const b = dictar("Press de banca, 3 series de 8 con cero kilos, descanso 2 minutos").dias[0].items[0];
  eq(a.kgStr, "", "omitida: vacía");
  eq(b.kgStr, "0", "0 kg explícito");
  ok(evaluarItem(a).valores.kg === null && evaluarItem(b).valores.kg === 0, "se distingue omitida de 0 kg");
  const dias = armarDiasDeRutina([{ etiqueta: "Día 1", items: [a, b] }], BIB);
  eq(dias[0].exercises.map((e) => e.kg), ["", "0"], "al crear: '' (sin indicar) y '0'");
}
// ── Pausa sin unidad: requiere corrección y no se adivina ──
{
  const it = dictar("Press de banca, 3 series de 8 con 50 kilos, descanso 90").dias[0].items[0];
  eq([it.pausaStr, it.pausaUnidad], ["90", ""], "se conserva el número sin unidad");
  const ev = evaluarItem(it);
  ok(!ev.correcto && ev.issues.some((q) => q.codigo === "pausa_sin_unidad"), "pausa sin unidad bloquea");
  ok(!estadoDeImportacion([{ items: [it] }]).puede, "no se puede crear");
  const corr = corregirItem(it, "pausaUnidad", "s");
  ok(evaluarItem(corr).correcto && evaluarItem(corr).valores.pausaSeg === 90, "con unidad elegida queda correcto");
  const noInt = dictar("Press de banca, 3 series de 8, descanso corto").dias[0].items[0];
  ok(evaluarItem(noInt).issues.some((q) => q.codigo === "pausa_no_interpretable"), "pausa no interpretable queda marcada");
}
// ── Nombre ambiguo ──
{
  const it = dictar("Sentadilla, 3 series de 8 con 40 kilos, descanso 2 minutos").dias[0].items[0];
  eq(it.estadoNombre, "ambiguo", "«sentadilla» es ambigua");
  ok(it.ejercicioId === "" && it.candidatos.length > 3 && it.candidatos.some((c) => c.id === "sq") && it.candidatos.some((c) => c.id === "custom_zercher"), "ofrece candidatos de la biblioteca, incluido el personalizado");
  ok(evaluarItem(it).issues.some((q) => q.codigo === "ambiguo"), "marcado para corregir");
  ok(!estadoDeImportacion([{ items: [it] }]).puede, "no se puede crear mientras sea ambiguo");
  const elegido = corregirItem(it, "ejercicio", "sq");
  ok(evaluarItem(elegido).correcto, "al elegir el ejercicio queda correcto");
  ok(buscarEjercicio("press", BIB).estado === "ambiguo", "«press» ambiguo");
  const ninguno = dictar("Salto del dragón cósmico, 3 series de 8").dias[0].items[0];
  ok(ninguno.estadoNombre === "parcial" && ninguno.ejercicioId === "" && ninguno.candidatos.some((c) => c.id === "jump"), "«salto del dragón cósmico» NO se asigna a «Saltos»: se propone y se pide confirmar");
  const nada = dictar("Xyzzy qwerty, 3 series de 8").dias[0].items[0];
  ok(nada.estadoNombre === "sin_coincidencia" && nada.ejercicioId === "" && !estadoDeImportacion([{ items: [nada] }]).puede, "un ejercicio inexistente NO se inventa");
}
// ── Biblioteca personalizada ──
{
  const it = dictar("Sentadilla zercher, 3 series de 8 con 40 kilos, descanso 2 minutos").dias[0].items[0];
  eq([it.ejercicioId, it.estadoNombre], ["custom_zercher", "reconocido"], "reconoce un ejercicio personalizado");
  const d = armarDiasDeRutina([{ etiqueta: "Día 1", items: [it] }], BIB)[0].exercises[0];
  ok(d.id === "custom_zercher" && d.isCustom === true && d.name === "Sentadilla zercher", "el personalizado se arma con id y nombre");
}
// ── Fragmentos sueltos y otras formas ──
{
  const a = dictar("Sentadilla con barra. Tres series de seis. Con sesenta kilos. Descanso dos minutos.").dias[0].items;
  eq(a.map(fila), [{ id: "sq", s: "3", r: "6", k: "60", p: "2 min", est: "reconocido" }], "frases cortadas por puntos se unen al ejercicio");
  const b = dictar("sentadilla con barra 3x6 con 60 kg descanso 2 min luego press de banca 4 por 5 con 72,5 kilos pausa 3 minutos").dias[0].items;
  eq(b.map(fila), [
    { id: "sq", s: "3", r: "6", k: "60", p: "2 min", est: "reconocido" },
    { id: "bp", s: "4", r: "5", k: "72.5", p: "3 min", est: "reconocido" },
  ], "cifras, 3x6, «por», decimal con coma y separador «luego»");
  const c = dictar("Press de banca con 72.5 kilos, 4 series de 5, 3 minutos de descanso").dias[0].items[0];
  eq(fila(c), { id: "bp", s: "4", r: "5", k: "72.5", p: "3 min", est: "reconocido" }, "orden libre y «3 minutos de descanso»");
  const d = dictar("Press de banca, entre 8 y 10 repeticiones, 3 series, sin descanso").dias[0].items[0];
  eq([d.setsStr, d.repsStr, d.pausaStr, d.pausaUnidad], ["3", "8-10", "0", "s"], "«entre 8 y 10» y «sin descanso»");
  const e = dictar("Press de banca, 3 series de 60 kilos").dias[0].items[0];
  eq([e.setsStr, e.repsStr, e.kgStr], ["3", "", "60"], "«series de 60 kilos»: el 60 es carga, no repeticiones");
  ok(evaluarItem(e).issues.some((q) => q.codigo === "falta_reps"), "faltan las reps: marcado, no inventado");
  const f = dictar("Press de banca 3 series de 8 con 50 a 60 kilos").dias[0].items[0];
  ok(evaluarItem(f).issues.some((q) => q.codigo === "carga_rango"), "carga como rango: se marca");
  const g = dictar("Press de banca 3 series de 8 con 100 libras").dias[0].items[0];
  ok(evaluarItem(g).issues.some((q) => q.codigo === "carga_libras") && g.kgStr === "", "libras: se marca y no se convierte");
  const h = dictar("Press de banca 3 series de 8 con 50 kilos con 60 kilos").dias[0].items[0];
  ok(h.kgStr === "50" && evaluarItem(h).issues.some((q) => q.codigo === "repetido"), "dos cargas distintas: se marca");
  const medio = dictar("Press de banca cuatro series de cinco con setenta y dos kilos y medio descanso tres minutos").dias[0].items[0];
  eq(fila(medio), { id: "bp", s: "4", r: "5", k: "72.5", p: "3 min", est: "reconocido" }, "«setenta y dos kilos y medio»");
  const sinDia = dictar("   ").dias;
  ok(sinDia.length === 1 && sinDia[0].items.length === 0, "texto vacío: sin ejercicios");
  const previo = dictar("Press de banca 3 series de 8. Día uno. Sentadilla con barra 3 series de 6").dias;
  ok(previo[0].previo && !estadoDeImportacion(previo).puede, "texto antes del primer día: se marca");
  const sobra = dictar("Sentadilla con barra libre 3 series de 6").dias[0].items[0];
  ok(sobra.ejercicioId === "" && sobra.estadoNombre === "parcial" && sobra.candidatos[0].id === "sq" && !evaluarItem(sobra).correcto, "palabras de más: no se preselecciona, queda para confirmar");
  ok(evaluarItem(corregirItem(sobra, "ejercicio", "sq")).correcto, "al confirmar queda correcto");
  const tipeo = dictar("Sentadila con barra 3 series de 6").dias[0].items[0];
  ok(tipeo.ejercicioId === "sq", "tolera un error de transcripción de una letra");
}
// ── Armado: formato del editor existente, sin asignar ──
{
  const r = dictar("Día uno. Sentadilla con barra, 4 series de 8 a 10 con 60 kilos, descanso 90 segundos. Día dos. Press de banca, 3 series de 5 con 72,5 kilos, descanso 3 minutos.");
  const dias = armarDiasDeRutina(r.dias, BIB);
  eq(dias.map((d) => d.label), ["Día 1", "Día 2"], "etiquetas de día");
  eq(dias[0].exercises[0], { id: "sq", name: "Sentadilla con barra", nameEn: "Barbell Squat", isCustom: false, sets: "4", reps: "8-10", kg: "60", pause: 90, note: "", weeks: [] }, "ejercicio con el mismo formato que el alta manual");
  ok(dias[1].exercises[0].pause === 180 && dias[1].exercises[0].kg === "72.5", "pausa en segundos y carga en kg");
  const mal = dictar("Sentadilla, 3 series de 8");
  let lanzo = false; try { armarDiasDeRutina(mal.dias, BIB); } catch (e) { lanzo = true; }
  ok(lanzo, "no arma una rutina con correcciones pendientes");
}
// ── Estructura: el panel y el modal ──
{
  const modal = read("components/routines/NewRoutineModal.jsx");
  ok(/Dictar rutina/.test(modal) && /allEx/.test(modal), "Nueva rutina ofrece «Dictar rutina» y recibe la biblioteca");
  const dictarBranch = modal.slice(modal.indexOf("DictarRutinaPanel\n"), modal.indexOf("DictarRutinaPanel\n") + 1500);
  ok(!/setAssignRoutineId/.test(dictarBranch.split("</div>")[0] || ""), "el alta por dictado no abre la asignación");
  ok(/allEx=\{allEx\}/.test(read("App.jsx").slice(read("App.jsx").indexOf("<NewRoutineModal"))), "App.jsx pasa la biblioteca real (con personalizados)");
  const panel = read("components/routines/dictado/DictarRutinaPanel.jsx") + read("components/routines/dictado/dictadoParser.js");
  ok(!/fetch\(|XMLHttpRequest|WebSocket|SpeechRecognition|webkitSpeechRecognition|apiKey|supabase/i.test(panel), "sin red, sin APIs, sin reconocimiento de voz propio");
  ok(!/\p{Extended_Pictographic}/u.test(panel), "sin emojis en la interfaz");
  ok(/vuelva a revisar|Volver a revisar/i.test(panel) && /desactualizada/.test(panel), "si cambia el texto se pide volver a revisar");
}
console.log("OK test-dictarRutina (" + n + " aserciones)");
