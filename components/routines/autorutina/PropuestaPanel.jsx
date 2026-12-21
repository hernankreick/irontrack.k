import React from 'react';
import { ChevronDown } from 'lucide-react';
import { ajustesPosibles, aplicarAjuste, detalleCargas, fmt, minutos, numPositivo, reloj, tiemposDia, volumenSemana } from './autoRutina.js';

const caja = { border: '1px solid var(--card-border)', borderRadius: 'var(--radius-control)', background: 'var(--surface-2)', padding: '0 12px', marginBottom: 8 };
const resumen = { minHeight: 44, display: 'flex', alignItems: 'center', cursor: 'pointer', fontSize: 14, fontWeight: 700, color: 'var(--text)' };
const chico = { fontSize: 13, lineHeight: 1.45, color: 'var(--text-muted)', margin: '0 0 10px' };
const celda = { padding: '6px 4px', textAlign: 'right', borderTop: '1px solid var(--card-border)', fontVariantNumeric: 'tabular-nums' };
const izq = { ...celda, textAlign: 'left' };
const tabla = { width: '100%', borderCollapse: 'collapse', fontSize: 13, color: 'var(--text)', marginBottom: 10 };

const Flecha = () => <ChevronDown size={18} aria-hidden="true" style={{ color: 'var(--text-muted)', flexShrink: 0, marginLeft: 8 }} />;
const Titulo = ({ children }) => <summary style={resumen}><span style={{ flex: 1, minWidth: 0 }}>{children}</span><Flecha /></summary>;

function Campo({ k, texto, valor, onCambio }) {
  // Texto local mientras se escribe: un valor vacío o inválido no cambia el cálculo.
  const [t, setT] = React.useState(String(valor));
  React.useEffect(() => { setT((x) => (numPositivo(x, null) === valor ? x : String(valor))); }, [valor]);
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, color: 'var(--text)', marginBottom: 8 }}>
      <span style={{ flex: 1 }}>{texto}</span>
      <input data-qa-supuesto={k} inputMode="decimal" value={t} onBlur={() => setT(String(valor))}
        onChange={(e) => { setT(e.target.value); const n = numPositivo(e.target.value, null); if (n != null) onCambio(n); }}
        style={{ width: 72, minHeight: 44, fontSize: 16, textAlign: 'center', boxSizing: 'border-box', borderRadius: 8, border: '1px solid var(--card-border)', background: 'var(--card-bg)', color: 'var(--text)', fontFamily: 'inherit' }} />
    </label>
  );
}

/** Carga, volumen y tiempos de la semana propuesta. Se recalcula con cada cambio del editor; nunca cambia la rutina por su cuenta. */
export default function PropuestaPanel({ propuesta, days, allEx, onPropuesta, onDays }) {
  const { supuestos: s, limiteMin, referencias } = propuesta;
  const lista = Array.isArray(days) ? days : [];
  const dias = lista.map((d) => tiemposDia(d, s, allEx));
  const vol = volumenSemana(lista, allEx);
  const cargas = detalleCargas(lista, referencias);
  const nombre = (i) => lista[i].label || 'Día ' + (i + 1);
  const setS = (k) => (n) => onPropuesta({ ...propuesta, supuestos: { ...s, [k]: n } });
  return (
    <section data-qa-propuesta aria-label="Cálculo de la propuesta" style={{ marginBottom: 16 }}>
      <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', marginBottom: 8 }}>Semana 1 · {vol.total} series de trabajo</div>

      {dias.map((t, i) => {
        const exceso = t.total - limiteMin * 60;
        const pasa = exceso > 0;
        return (
          <div key={i} data-qa-dia={i} data-qa-pasa={pasa ? '1' : '0'} style={{ ...caja, borderColor: pasa ? 'var(--danger)' : 'var(--card-border)' }}>
            <details>
              <summary style={resumen}>
                <span style={{ flex: 1, minWidth: 0 }}>{nombre(i)}</span>
                <span data-qa-min style={{ color: pasa ? 'var(--danger)' : 'var(--text)' }}>{minutos(t.total)} de {fmt(limiteMin)} min</span>
                <Flecha />
              </summary>
              <table style={tabla}>
                <thead><tr style={{ color: 'var(--text-muted)' }}>
                  <th scope="col" style={{ ...izq, borderTop: 0 }}>Ejercicio</th><th scope="col" style={{ ...celda, borderTop: 0 }}>Aprox.</th>
                  <th scope="col" style={{ ...celda, borderTop: 0 }}>Trabajo</th><th scope="col" style={{ ...celda, borderTop: 0 }}>Pausas</th>
                </tr></thead>
                <tbody>
                  {t.filas.map((f) => (
                    <React.Fragment key={f.id}>
                    <tr>
                      <td style={{ ...izq, fontWeight: 600 }}>{f.nombre}</td>
                      <td style={celda}>{f.aprox ? reloj(f.aprox) : '—'}</td><td style={celda}>{f.estimable ? reloj(f.trabajo) : 'sin estimar'}</td><td style={celda}>{reloj(f.pausas)}</td>
                    </tr>
                    <tr>
                      <td colSpan={4} style={{ padding: '0 4px 6px', color: 'var(--text-muted)' }}>
                          {f.series} × {f.reps}{f.lados === 2 ? ' por lado' : ''} · {f.kg ? fmt(Number(String(f.kg).replace(',', '.'))) + ' kg' : 'kg a completar'}{f.rir != null ? ' · RIR ' + f.rir : ''} · pausa {f.pausaSeg} s
                      </td>
                    </tr>
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
              <p style={chico} data-qa-suma>
                Entrada en calor {reloj(t.calor)} + aproximaciones {reloj(t.aprox)} + trabajo {reloj(t.trabajo)} + pausas {reloj(t.pausas)} + transiciones {reloj(t.transiciones)} = {reloj(t.total)}.
                {' '}Densidad: {Math.round(t.densidad * 100)} % (trabajo ÷ trabajo más pausas).
              </p>
            </details>
            {t.sinEstimar.length > 0 && <p style={chico}>El total es un mínimo: no se puede estimar {t.sinEstimar.join(', ')}.</p>}
            {pasa && (
              <div role="status" data-qa-exceso style={{ paddingBottom: 10 }}>
                <p style={{ ...chico, color: 'var(--text)' }}>Se pasa {reloj(exceso)} min. Las pausas quedan como están. Podés editar los ejercicios o aplicar un ajuste:</p>
                {ajustesPosibles(lista[i], s, allEx).map((aj) => (
                  <button key={aj.tipo + aj.id} type="button" className="it-routine-btn hov" data-qa-ajuste={aj.tipo + '-' + aj.id}
                    onClick={() => onDays(lista.map((d, di) => (di === i ? aplicarAjuste(d, aj) : d)))}
                    style={{ display: 'flex', width: '100%', minHeight: 44, alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6, padding: '8px 12px', borderRadius: 8, border: '1px solid var(--card-border)', background: 'var(--card-bg)', color: 'var(--text)', fontSize: 14, fontWeight: 600, fontFamily: 'inherit', textAlign: 'left', cursor: 'pointer' }}>
                    <span>{aj.texto}</span><span style={{ whiteSpace: 'nowrap' }}>−{reloj(aj.ahorro)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      })}

      <details style={caja} data-qa-volumen>
        <Titulo>Series por patrón</Titulo>
        <div style={{ overflowX: 'auto' }}>
          <table style={tabla}>
            <thead><tr style={{ color: 'var(--text-muted)' }}>
              <th scope="col" style={{ ...izq, borderTop: 0 }}>Patrón</th>
              {lista.map((d, i) => <th key={i} scope="col" aria-label={nombre(i)} style={{ ...celda, borderTop: 0 }}>Día {i + 1}</th>)}
              <th scope="col" style={{ ...celda, borderTop: 0 }}>Semana</th>
            </tr></thead>
            <tbody>
              {vol.filas.map((f) => (
                <tr key={f.patron} data-qa-patron={f.patron}>
                  <td style={izq}>{f.label}{f.accesorias > 0 && f.patron !== 'core' ? <div style={{ color: 'var(--text-muted)' }}>{f.accesorias} de accesorios</div> : null}</td>
                  {f.dias.map((n, i) => <td key={i} style={celda}>{n || '—'}</td>)}
                  <td style={{ ...celda, fontWeight: 700 }}>{f.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p style={chico}>Unilateral: hacer los dos lados es 1 serie, y el tiempo de trabajo se cuenta dos veces. Las aproximaciones no suman series, pero sí minutos.</p>
      </details>

      <details style={caja} data-qa-cargas>
        <Titulo>De dónde sale cada carga</Titulo>
        {cargas.map((c) => (
          <div key={c.clave} data-qa-carga={c.clave} style={{ marginBottom: 10, fontSize: 13, lineHeight: 1.45, color: 'var(--text)' }}>
            <b>{c.nombre}</b> · {c.dia}
            <div style={{ color: 'var(--text-muted)' }}>
              {c.estado === 'valida' ? c.texto : c.estado === 'vacia' ? 'Sin referencia: ' : 'Referencia sin usar. ' + c.motivo + ' '}
              {c.estado !== 'valida' && !c.actual ? 'kg a completar' + (c.rir != null ? ', guiarse por RIR ' + c.rir : '') + '.' : ''}
              {c.editada ? ' En la rutina: ' + c.actual + ' kg, cargados a mano.' : ''}
              {c.estado === 'valida' && !c.actual ? ' En la rutina los kg están vacíos.' : ''}
            </div>
          </div>
        ))}
        <p style={chico}>Es una estimación (fórmula de Epley) para empezar: confirmala en la primera serie. No usa ni cambia los récords del alumno.</p>
      </details>

      <details style={caja} data-qa-supuestos>
        <Titulo>Límite y supuestos de tiempo</Titulo>
        <Campo k="limiteMin" texto="Límite por sesión (min)" valor={limiteMin} onCambio={(n) => onPropuesta({ ...propuesta, limiteMin: n })} />
        <Campo k="calorMin" texto="Entrada en calor general (min)" valor={s.calorMin} onCambio={setS('calorMin')} />
        <Campo k="segRep" texto="Segundos por repetición" valor={s.segRep} onCambio={setS('segRep')} />
        <Campo k="transicionSeg" texto="Cambio de ejercicio (s)" valor={s.transicionSeg} onCambio={setS('transicionSeg')} />
        <p style={chico}>
          Se usa el tope del rango de reps. Cada aproximación son {s.aproxReps} reps y {s.aproxPausaSeg} s de pausa. La entrada en calor incluye lo que agregues en ese bloque. Después de la última serie corre el cambio de ejercicio, no la pausa.
        </p>
      </details>
    </section>
  );
}
