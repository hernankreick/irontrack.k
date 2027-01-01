import React from 'react';
import { ChevronDown } from 'lucide-react';
import useDialogA11y from '../modals/useDialogA11y.js';
import { alumnosPaleta, ALUMNOS_AZUL } from '../students/alumnosPaleta.js';
import { nombreAlumno, registrarPagoAlumno } from '../students/pagoAlumno.js';
import { agruparCobros, camposVencimiento, fechaCorta, tieneVencimiento, vencimientoActual, vencimientoTrasPago, ymdLocal } from './vencimientoPago.js';

const AL_DIA_ABIERTO_HASTA = 5;

function tema(darkMode) {
  const p = alumnosPaleta(darkMode);
  return {
    surface: p.coachAluSurface, subtle: p.coachAluSubtle, border: p.coachAluBorderSoft,
    text: darkMode ? "#F1F5F9" : "#0F1923", muted: darkMode ? "#94A3B8" : "#475569",
    rojo: darkMode ? "#F87171" : "#B91C1C", ambar: darkMode ? "#FBBF24" : "#92400E", verde: darkMode ? "#4ADE80" : "#166534",
    azul: ALUMNOS_AZUL.claro, campo: darkMode ? "#94A3B8" : "#64748B",
  };
}

function textoEstado(e, hoy, msg) {
  if (e.tipo === "sin") return msg("Sin pago registrado", "No payment recorded");
  if (e.tipo === "vencido") return e.dias === -1 ? msg("Venció ayer", "Due yesterday") : msg("Venció hace " + -e.dias + " días", "Due " + -e.dias + " days ago");
  if (e.dias === 0) return msg("Vence hoy", "Due today");
  if (e.dias === 1) return msg("Vence mañana", "Due tomorrow");
  if (e.tipo === "pronto") return msg("Vence en " + e.dias + " días", "Due in " + e.dias + " days");
  return msg("Vence el ", "Due ") + fechaCorta(e.vence, hoy);
}

/** Registrar un pago, o (modo "editar") corregir las fechas guardadas sin sumar un mes. */
function PagoDialog({ alumno, modo, hoy, sb, msg, C, onClose, onGuardado }) {
  const editar = modo === "editar";
  const conVencimiento = tieneVencimiento(alumno);
  const [pago, setPago] = React.useState(editar ? ymdLocal(alumno.ultimo_pago_confirmado) || hoy : hoy);
  const [venceEditado, setVenceEditado] = React.useState(editar ? vencimientoActual(alumno) : null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const enCurso = React.useRef(false);
  const ref = React.useRef(null);
  const cerrar = function () { if (!enCurso.current) onClose(); };
  useDialogA11y({ open: true, containerRef: ref, onEscape: cerrar });

  const pagoOk = !!pago && pago <= hoy;
  const vence = venceEditado != null ? venceEditado : pagoOk ? vencimientoTrasPago(alumno, pago) : "";
  const valido = pagoOk && (!conVencimiento || !!vence);
  const nombre = nombreAlumno(alumno);

  const guardar = async function () {
    if (enCurso.current || !valido) return;
    enCurso.current = true; // candado sincrono contra el doble toque
    setBusy(true); setError("");
    // Hoy: instante real. Otro dia: mediodia local, para que la fecha no cambie por la zona horaria.
    const instante = pago === hoy ? new Date() : new Date(pago + "T12:00:00");
    const campos = camposVencimiento(alumno, pago, vence);
    const res = await registrarPagoAlumno(sb, { id: alumno.id }, instante, campos);
    enCurso.current = false;
    if (!res.ok) {
      setBusy(false);
      setError(res.motivo === "red"
        ? msg("No se pudo guardar: revisá tu conexión e intentá de nuevo.", "Could not save: check your connection and try again.")
        : msg("No se pudo guardar. Intentá de nuevo.", "Could not save. Please try again."));
      return;
    }
    onGuardado(alumno, { ultimo_pago_confirmado: res.ahora, ...campos }, editar);
  };

  const label = { display: "block", fontSize: 13, fontWeight: 600, color: C.muted, marginBottom: 6 };
  const input = { width: "100%", minWidth: 0, minHeight: 48, boxSizing: "border-box", padding: "0 12px", borderRadius: 10, border: "1px solid " + C.campo, background: C.subtle, color: C.text, fontSize: 16, fontFamily: "inherit", colorScheme: C.text === "#F1F5F9" ? "dark" : "light", WebkitAppearance: "none", appearance: "none" };
  const boton = { flex: 1, minHeight: 48, borderRadius: 10, fontSize: 15, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" };
  return (
    <div onClick={cerrar} style={{ position: "fixed", inset: 0, zIndex: 300, background: "rgba(0,0,0,.7)", display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="cobros-dialogo" tabIndex={-1} onClick={(e) => e.stopPropagation()}
        style={{ width: "100%", maxWidth: 480, maxHeight: "90dvh", overflowY: "auto", boxSizing: "border-box", background: C.surface, color: C.text, borderRadius: "16px 16px 0 0", padding: "20px 16px calc(20px + env(safe-area-inset-bottom, 0px))", outline: "none" }}>
        <h2 id="cobros-dialogo" style={{ margin: "0 0 18px", fontSize: 19, fontWeight: 700, overflowWrap: "anywhere" }}>
          {(editar ? msg("Editar fechas de ", "Edit dates for ") : msg("Pago de ", "Payment from ")) + nombre}
        </h2>
        <label style={{ display: "block", marginBottom: 16 }}>
          <span style={label}>{msg("Fecha de pago", "Payment date")}</span>
          <input type="date" value={pago} max={hoy} disabled={busy} onChange={(e) => setPago(e.target.value)} style={input} />
        </label>
        {conVencimiento && (
          <label style={{ display: "block", marginBottom: 8 }}>
            <span style={label}>{msg("Próximo vencimiento", "Next due date")}</span>
            <input type="date" value={vence} disabled={busy} onChange={(e) => setVenceEditado(e.target.value)} style={input} />
          </label>
        )}
        {!pagoOk && <p role="alert" style={{ margin: "8px 0 0", fontSize: 14, color: C.rojo }}>{msg("Elegí una fecha de pago que no sea futura.", "Choose a payment date that isn't in the future.")}</p>}
        {conVencimiento && !editar && vence && vence < hoy && (
          <p style={{ margin: "8px 0 0", fontSize: 14, lineHeight: 1.4, color: C.ambar }}>
            {msg("Este pago cubre un mes y todavía queda deuda. Si arranca de nuevo, cambiá el vencimiento.", "This payment covers one month and there is still a balance. If they are restarting, change the due date.")}
          </p>
        )}
        {error && <p role="alert" style={{ margin: "8px 0 0", fontSize: 14, color: C.rojo }}>{error}</p>}
        <div style={{ display: "flex", gap: 10, marginTop: 20 }}>
          <button type="button" onClick={cerrar} disabled={busy} style={{ ...boton, background: "transparent", color: C.text, border: "1px solid " + C.campo }}>{msg("Cancelar", "Cancel")}</button>
          <button type="button" onClick={guardar} disabled={busy || !valido} aria-busy={busy} style={{ ...boton, background: C.azul, color: "#fff", border: "none", opacity: busy || !valido ? 0.6 : 1 }}>
            {busy ? msg("Guardando…", "Saving…") : error ? msg("Reintentar", "Retry") : editar ? msg("Guardar", "Save") : msg("Registrar pago", "Record payment")}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function CobrosSection({ alumnos = [], alumnosStatus, cargarAlumnos, setAlumnos, getAlumnoCategoria, sb, toast2, msg, darkMode }) {
  const C = tema(darkMode);
  const hoy = ymdLocal(new Date());
  const [filtro, setFiltro] = React.useState("todos");
  const [dialogo, setDialogo] = React.useState(null);
  const [alDiaAbierto, setAlDiaAbierto] = React.useState(null);

  const categoria = (a) => (typeof getAlumnoCategoria === "function" ? getAlumnoCategoria(a) : "activo");
  const conCat = alumnos.map((a) => ({ a, cat: categoria(a) }));
  const n = (c) => conCat.filter((x) => x.cat === c).length;
  const chips = [
    { k: "todos", t: msg("Todos", "All"), n: alumnos.length },
    { k: "activo", t: msg("Activos", "Active"), n: n("activo") },
    { k: "inactivo", t: msg("Inactivos", "Inactive"), n: n("inactivo") },
    { k: "sin_rutina", t: msg("Sin rutina", "No routine"), n: n("sin_rutina") },
  ].filter((c) => c.k !== "sin_rutina" || c.n > 0 || filtro === c.k);
  const catDe = {};
  conCat.forEach((x) => { catDe[String(x.a.id)] = x.cat; });
  const grupos = agruparCobros(conCat.filter((x) => filtro === "todos" || x.cat === filtro).map((x) => x.a), hoy);
  const nombreCat = { activo: msg("Activo", "Active"), inactivo: msg("Inactivo", "Inactive"), sin_rutina: msg("Sin rutina", "No routine") };
  const abierto = alDiaAbierto != null ? alDiaAbierto : grupos.aldia.length <= AL_DIA_ABIERTO_HASTA;

  const guardado = function (al, campos, editado) {
    setAlumnos((prev) => prev.map((x) => (String(x.id) === String(al.id) ? { ...x, ...campos } : x)));
    setDialogo(null);
    toast2((editado ? msg("Fechas guardadas", "Dates saved") : msg("Pago registrado", "Payment recorded")) + " · " + nombreAlumno(al));
  };

  const btn = { minHeight: 44, padding: "0 14px", borderRadius: 10, fontSize: 14, fontWeight: 600, fontFamily: "inherit", cursor: "pointer", whiteSpace: "nowrap", flexShrink: 0 };
  const tarjeta = ({ alumno: a, estado: e }) => {
    const color = { vencido: C.rojo, pronto: C.ambar, aldia: C.verde, sin: C.muted }[e.tipo];
    const pago = ymdLocal(a.ultimo_pago_confirmado);
    const alDia = e.tipo === "aldia";
    const primario = e.tipo === "vencido" || e.tipo === "sin";
    return (
      <li key={a.id} data-qa-cobro={e.tipo} style={{ display: "flex", alignItems: "center", gap: 12, padding: 12, marginBottom: 8, borderRadius: 12, background: C.surface, border: "1px solid " + C.border }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 16, fontWeight: 600, color: C.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{nombreAlumno(a)}</div>
          <div style={{ fontSize: 13, fontWeight: 600, color, marginTop: 2 }}>{textoEstado(e, hoy, msg)}</div>
          <div style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>{(pago ? msg("Pagó el ", "Paid ") + fechaCorta(pago, hoy) + " · " : "") + (nombreCat[catDe[String(a.id)]] || "")}</div>
        </div>
        <button type="button" onClick={() => setDialogo({ alumno: a, modo: alDia ? "editar" : "pago" })}
          aria-label={(alDia ? msg("Editar fechas de ", "Edit dates for ") : msg("Marcar pago de ", "Record payment from ")) + nombreAlumno(a)}
          style={{ ...btn, background: primario ? C.azul : "transparent", color: primario ? "#fff" : C.text, border: primario ? "none" : "1px solid " + C.border }}>
          {alDia ? msg("Editar", "Edit") : msg("Marcar pago", "Record payment")}
        </button>
      </li>
    );
  };
  const lista = (items) => <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>{items.map(tarjeta)}</ul>;
  const fila = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, margin: "20px 0 10px", fontSize: 15, fontWeight: 700 };
  const titulo = (t, color, cant) => <h2 style={{ ...fila, color }}><span>{t}</span><span style={{ color: C.muted }}>{cant}</span></h2>;

  const cargando = !alumnos.length && (alumnosStatus === "loading" || alumnosStatus === "idle");
  const fallo = alumnosStatus === "error";
  const aviso = { margin: "20px 0 0", padding: 14, borderRadius: 12, background: C.surface, border: "1px solid " + C.border, color: C.text, fontSize: 14, lineHeight: 1.45 };
  const nadie = !grupos.falta.length && !grupos.pronto.length && !grupos.aldia.length;

  return (
    <div className="alu-pad min-w-0 max-w-full" style={{ boxSizing: "border-box" }}>
      <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: C.text }}>{msg("Cobros", "Payments")}</h1>
      <div role="group" aria-label={msg("Filtrar alumnos", "Filter athletes")} style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 14 }}>
        {chips.map((c) => {
          const sel = filtro === c.k;
          return (
            <button key={c.k} type="button" aria-pressed={sel} onClick={() => setFiltro(c.k)}
              style={{ ...btn, borderRadius: 999, border: "1px solid " + (sel ? ALUMNOS_AZUL[darkMode ? "oscuro" : "claro"] : C.border), background: sel ? (darkMode ? "rgba(59,130,246,0.2)" : "rgba(37,99,235,0.1)") : C.surface, color: sel ? (darkMode ? "#93C5FD" : "#1D4ED8") : C.muted }}>
              {c.t} {c.n}
            </button>
          );
        })}
      </div>

      {alumnos.length > 0 && !tieneVencimiento(alumnos[0]) && (
        <p style={aviso}>{msg("Falta actualizar la base de datos. Por ahora el vencimiento se cuenta un mes desde el último pago y el día no queda fijo.", "The database still needs an update. For now, due dates are one month after the last payment and the day is not kept.")}</p>
      )}
      {cargando && <p role="status" style={aviso}>{msg("Cargando alumnos…", "Loading athletes…")}</p>}
      {fallo && (
        <div role="alert" style={{ ...aviso, display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ flex: 1 }}>{msg("No se pudo actualizar la lista.", "Could not refresh the list.")}</span>
          <button type="button" onClick={cargarAlumnos} style={{ ...btn, background: C.azul, color: "#fff", border: "none" }}>{msg("Reintentar", "Retry")}</button>
        </div>
      )}
      {!cargando && !fallo && nadie && <p style={aviso}>{alumnos.length ? msg("No hay alumnos en este filtro.", "No athletes match this filter.") : msg("Todavía no tenés alumnos.", "You don't have any athletes yet.")}</p>}

      {grupos.falta.length > 0 && <section>{titulo(msg("Falta pagar", "Unpaid"), C.rojo, grupos.falta.length)}{lista(grupos.falta)}</section>}
      {grupos.pronto.length > 0 && <section>{titulo(msg("Vencen en 7 días", "Due within 7 days"), C.ambar, grupos.pronto.length)}{lista(grupos.pronto)}</section>}
      {grupos.aldia.length > 0 && (
        <section>
          <h2 style={{ margin: "10px 0 0" }}>
            <button type="button" aria-expanded={abierto} onClick={() => setAlDiaAbierto(!abierto)} style={{ ...fila, margin: 0, width: "100%", minHeight: 48, padding: 0, background: "transparent", border: "none", color: C.verde, fontFamily: "inherit", cursor: "pointer" }}>
              <span>{msg("Al día", "Up to date")}</span>
              <span style={{ display: "flex", alignItems: "center", gap: 6, color: C.muted }}>{grupos.aldia.length}<ChevronDown size={18} aria-hidden="true" style={{ transform: abierto ? "rotate(180deg)" : "none" }} /></span>
            </button>
          </h2>
          {abierto && lista(grupos.aldia)}
        </section>
      )}

      {dialogo && <PagoDialog key={dialogo.alumno.id + dialogo.modo} alumno={dialogo.alumno} modo={dialogo.modo} hoy={hoy} sb={sb} msg={msg} C={C} onClose={() => setDialogo(null)} onGuardado={guardado} />}
    </div>
  );
}
