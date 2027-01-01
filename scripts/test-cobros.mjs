// Cobros: regla de vencimiento (dia fijo) y guardado.   node scripts/test-cobros.mjs
import assert from "node:assert/strict";
import { agruparCobros, camposVencimiento, estadoCobro, mesSiguiente, vencimientoActual, vencimientoTrasPago, ymdLocal } from "../components/cobros/vencimientoPago.js";
import { registrarPagoAlumno } from "../components/students/pagoAlumno.js";

let fails = 0;
const test = async (n, f) => { try { await f(); console.log("ok  - " + n); } catch (e) { fails++; console.error("FAIL - " + n + "\n  " + e.message); } };
const al = (o) => ({ id: 1, ultimo_pago_confirmado: null, pago_vence_el: null, dia_cobro: null, ...o });
const loc = (y, m, d, h = 12) => new Date(y, m - 1, d, h).toISOString();

await test("primer pago: vence un mes despues", () => {
  assert.deepEqual(camposVencimiento(al(), "2026-12-18"), { pago_vence_el: "2027-01-18", dia_cobro: 18 });
});
await test("vencia el 18 y paga el 25: el proximo sigue siendo el 18", () => {
  assert.deepEqual(camposVencimiento(al({ pago_vence_el: "2026-12-18", dia_cobro: 18 }), "2026-12-25"), { pago_vence_el: "2027-01-18", dia_cobro: 18 });
});
await test("paga antes: tampoco se corre", () => {
  assert.equal(vencimientoTrasPago(al({ pago_vence_el: "2026-12-18", dia_cobro: 18 }), "2026-12-10"), "2027-01-18");
});
await test("alumno con pago anterior a la funcion: el dia sale de su ultimo pago", () => {
  const a = al({ ultimo_pago_confirmado: loc(2026, 11, 18) });
  assert.equal(vencimientoActual(a), "2026-12-18");
  assert.deepEqual(camposVencimiento(a, "2026-12-25"), { pago_vence_el: "2027-01-18", dia_cobro: 18 });
});
await test("dia 31: febrero vence el 28 y marzo vuelve al 31", () => {
  let a = al();
  a = { ...a, ...camposVencimiento(a, "2026-12-31") };
  assert.equal(a.pago_vence_el, "2027-01-31");
  a = { ...a, ...camposVencimiento(a, "2027-01-31") };
  assert.equal(a.pago_vence_el, "2027-02-28");
  a = { ...a, ...camposVencimiento(a, "2027-03-02") };
  assert.deepEqual([a.pago_vence_el, a.dia_cobro], ["2027-03-31", 31]);
  const viejo = al({ ultimo_pago_confirmado: loc(2027, 1, 31) });
  assert.equal(camposVencimiento(viejo, "2027-02-28").pago_vence_el, "2027-03-31");
  assert.equal(mesSiguiente("2028-01-31", 31), "2028-02-29");
});
await test("debe dos meses y paga uno: sigue vencido", () => {
  const a = al({ pago_vence_el: "2026-10-18", dia_cobro: 18 });
  assert.equal(vencimientoTrasPago(a, "2026-12-25"), "2026-11-18");
});
await test("vencimiento cambiado a mano: queda ese dia; editar sin cambiarlo conserva el dia", () => {
  const a = al({ pago_vence_el: "2027-02-28", dia_cobro: 31 });
  assert.deepEqual(camposVencimiento(a, "2027-01-31", "2027-03-10"), { pago_vence_el: "2027-03-10", dia_cobro: 10 });
  assert.deepEqual(camposVencimiento(a, "2027-01-31", "2027-02-28"), { pago_vence_el: "2027-02-28", dia_cobro: 31 });
});
await test("base sin actualizar: no se mandan columnas que no existen", () => {
  assert.deepEqual(camposVencimiento({ id: 1, ultimo_pago_confirmado: null }, "2026-12-18"), {});
  assert.deepEqual(camposVencimiento(undefined, "2026-12-18"), {});
});
await test("estado: el dia del vencimiento no es vencido; al dia siguiente si", () => {
  const e = (v) => estadoCobro(al({ pago_vence_el: v }), "2026-12-31").tipo;
  assert.deepEqual(["2026-12-30", "2026-12-31", "2027-01-07", "2027-01-08"].map(e), ["vencido", "pronto", "pronto", "aldia"]);
  assert.equal(estadoCobro(al(), "2026-12-31").tipo, "sin");
});
await test("un pago cerca de medianoche cae en el dia local", () => {
  assert.equal(ymdLocal(loc(2026, 12, 31, 23)), "2026-12-31");
});
await test("grupos: mas atrasado primero y sin pagos al final", () => {
  const g = agruparCobros([al({ id: "s" }), al({ id: "b", pago_vence_el: "2026-12-28" }), al({ id: "a", pago_vence_el: "2026-12-02" }), al({ id: "p", pago_vence_el: "2027-01-02" }), al({ id: "k", pago_vence_el: "2027-01-20" })], "2026-12-31");
  assert.deepEqual([g.falta, g.pronto, g.aldia].map((x) => x.map((y) => y.alumno.id)), [["a", "b", "s"], ["p"], ["k"]]);
});
await test("guardado: fecha y vencimiento van en UNA sola escritura", async () => {
  const calls = [];
  const sb = { updateAlumno: async (id, d) => { calls.push([id, d]); return [{ id }]; } };
  await registrarPagoAlumno(sb, { id: 9 }, new Date("2026-12-25T15:00:00Z"), { pago_vence_el: "2027-01-18", dia_cobro: 18 });
  assert.deepEqual(calls, [[9, { ultimo_pago_confirmado: "2026-12-25T15:00:00.000Z", pago_vence_el: "2027-01-18", dia_cobro: 18 }]]);
});
if (fails) process.exit(1);
