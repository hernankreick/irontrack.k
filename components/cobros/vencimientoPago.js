// Regla de vencimiento de pagos, sin React. Fechas como texto local "AAAA-MM-DD" (sin hora: evita corrimientos por zona horaria).
//   - Primer pago: vence un mes despues del dia en que pago.
//   - Pagos siguientes: cada pago cubre UN mes a partir del vencimiento anterior. El dia no se corre si el alumno paga tarde o antes.
//   - Dia 29/30/31: en meses cortos vence el ultimo dia, y despues vuelve al dia original (por eso se guarda `dia_cobro`).
// Columnas de `alumnos`: ultimo_pago_confirmado (timestamptz), pago_vence_el (date), dia_cobro (smallint).

var DIAS_PRONTO = 7;
var dos = function (n) { return String(n).padStart(2, "0"); };
var partes = function (ymd) { return ymd.split("-").map(Number); };

export function ymdLocal(fecha) {
  if (!fecha) return null;
  if (typeof fecha === "string" && /^\d{4}-\d{2}-\d{2}$/.test(fecha)) return fecha;
  var d = new Date(fecha);
  if (isNaN(d.getTime())) return null;
  return d.getFullYear() + "-" + dos(d.getMonth() + 1) + "-" + dos(d.getDate());
}

/** Mes siguiente al de `ymd`, en el dia `dia` (o el ultimo del mes si no existe). */
export function mesSiguiente(ymd, dia) {
  var p = partes(ymd);
  var anio = p[1] === 12 ? p[0] + 1 : p[0];
  var mes = p[1] === 12 ? 1 : p[1] + 1;
  var ultimo = new Date(anio, mes, 0).getDate();
  return anio + "-" + dos(mes) + "-" + dos(Math.min(dia || p[2], ultimo));
}

export function diasEntre(desde, hasta) {
  var a = partes(desde), b = partes(hasta);
  return Math.round((Date.UTC(b[0], b[1] - 1, b[2]) - Date.UTC(a[0], a[1] - 1, a[2])) / 86400000);
}

/** Vencimiento vigente. Los pagos anteriores a esta funcion no tienen pago_vence_el: vale un mes desde el ultimo pago. */
export function vencimientoActual(alumno) {
  if (!alumno) return null;
  var guardado = ymdLocal(alumno.pago_vence_el);
  if (guardado) return guardado;
  var pago = ymdLocal(alumno.ultimo_pago_confirmado);
  return pago ? mesSiguiente(pago) : null;
}

function diaDeCobro(alumno) {
  if (alumno && alumno.dia_cobro) return Number(alumno.dia_cobro);
  if (alumno && !alumno.pago_vence_el) {
    var pago = ymdLocal(alumno.ultimo_pago_confirmado);
    if (pago) return partes(pago)[2];
  }
  var v = vencimientoActual(alumno);
  return v ? partes(v)[2] : null;
}

/** Vencimiento que queda al registrar un pago hecho el dia `pagoYmd`. */
export function vencimientoTrasPago(alumno, pagoYmd) {
  var actual = vencimientoActual(alumno);
  return actual ? mesSiguiente(actual, diaDeCobro(alumno)) : mesSiguiente(pagoYmd);
}

/** true si la fila trae las columnas nuevas (la base ya esta actualizada). */
export function tieneVencimiento(alumno) {
  return !!alumno && "pago_vence_el" in alumno;
}

/** Columnas de vencimiento a guardar. {} si la base todavia no las tiene: el pago se registra igual que siempre. */
export function camposVencimiento(alumno, pagoYmd, venceYmd) {
  if (!tieneVencimiento(alumno)) return {};
  var sugerido = vencimientoTrasPago(alumno, pagoYmd);
  var vence = venceYmd || sugerido;
  var dia;
  if (vence === sugerido) dia = vencimientoActual(alumno) ? diaDeCobro(alumno) : partes(pagoYmd)[2];
  else if (vence === vencimientoActual(alumno)) dia = diaDeCobro(alumno);
  else dia = partes(vence)[2];
  return { pago_vence_el: vence, dia_cobro: dia };
}

/** { tipo: "sin" | "vencido" | "pronto" | "aldia", dias, vence }. El dia del vencimiento todavia no cuenta como vencido. */
export function estadoCobro(alumno, hoyYmd) {
  var vence = vencimientoActual(alumno);
  if (!vence) return { tipo: "sin", dias: null, vence: null };
  var dias = diasEntre(hoyYmd, vence);
  return { tipo: dias < 0 ? "vencido" : dias <= DIAS_PRONTO ? "pronto" : "aldia", dias: dias, vence: vence };
}

/** Grupos de la pantalla Cobros: primero el mas atrasado; los que no tienen ningun pago van al final de «Falta pagar». */
export function agruparCobros(alumnos, hoyYmd) {
  var g = { falta: [], pronto: [], aldia: [] };
  (alumnos || []).forEach(function (a) {
    var e = estadoCobro(a, hoyYmd);
    g[e.tipo === "pronto" || e.tipo === "aldia" ? e.tipo : "falta"].push({ alumno: a, estado: e });
  });
  var orden = function (x, y) {
    var dx = x.estado.dias == null ? Infinity : x.estado.dias, dy = y.estado.dias == null ? Infinity : y.estado.dias;
    if (dx !== dy) return dx < dy ? -1 : 1;
    return String(x.alumno.nombre || "").localeCompare(String(y.alumno.nombre || ""));
  };
  g.falta.sort(orden); g.pronto.sort(orden); g.aldia.sort(orden);
  return g;
}

/** "AAAA-MM-DD" -> "18/01" (con año si esta a mas de 300 dias de hoy). */
export function fechaCorta(ymd, hoyYmd) {
  if (!ymd) return "";
  var p = partes(ymd);
  return dos(p[2]) + "/" + dos(p[1]) + (hoyYmd && Math.abs(diasEntre(hoyYmd, ymd)) > 300 ? "/" + p[0] : "");
}
