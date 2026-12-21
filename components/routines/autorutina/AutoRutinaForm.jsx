import React from 'react';
import { EX } from '../../../lib/exerciseStaticData.js';
import { LIMITE_MIN, PRINCIPALES, REF_REPS_MAX, validarReferencia } from './autoRutina.js';

/** Datos de «Armar una rutina por vos» dentro de «Nueva rutina». Todo opcional: sin referencia, la carga queda para completar. */
export default function AutoRutinaForm({ auto, onChange, lbl, inp, textMuted, bgSub, border }) {
  const a = auto || {};
  const refs = a.referencias || {};
  const campo = { ...inp, marginBottom: 0, minHeight: 44, fontSize: 16, textAlign: 'center', padding: '8px 4px', minWidth: 0, width: '100%', boxSizing: 'border-box' };
  const setRef = (id, k, v) => onChange({ ...a, referencias: { ...refs, [id]: { ...(refs[id] || {}), [k]: v } } });
  return (
    <div data-qa-auto-form style={{ marginBottom: 12, padding: 12, background: bgSub, borderRadius: 12, border: '1px solid ' + border }}>
      <div style={{ fontSize: 14, lineHeight: 1.45, marginBottom: 12 }}>
        Una semana de 3 sesiones full body para nivel intermedio, con fuerza e hipertrofia. Usa barra, mancuernas, banco y polea.
      </div>
      <label style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14, fontSize: 14 }}>
        <span style={{ flex: 1 }}>Minutos máximos por sesión</span>
        <span style={{ width: 80 }}>
          <input style={campo} inputMode="numeric" data-qa-auto-limite value={a.limiteMin == null ? String(LIMITE_MIN) : a.limiteMin} onChange={(e) => onChange({ ...a, limiteMin: e.target.value })} />
        </span>
      </label>
      <span style={lbl}>REFERENCIA DE CARGA (OPCIONAL)</span>
      <div style={{ fontSize: 13, color: textMuted, lineHeight: 1.45, margin: '4px 0 10px' }}>
        Una serie reciente del mismo ejercicio, de hasta {REF_REPS_MAX} reps. RIR son las reps que quedaban; vacío cuenta como 0. Sin referencia, los kg quedan para completar.
      </div>
      {PRINCIPALES.map((id) => {
        const nombre = EX.find((e) => e.id === id).name;
        const r = refs[id] || {};
        const v = validarReferencia(r);
        return (
          <div key={id} role="group" aria-label={nombre} style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>{nombre}</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
              {[['kg', 'Kg', 'decimal'], ['reps', 'Reps', 'numeric'], ['rir', 'RIR', 'numeric']].map(([k, txt, modo]) => (
                <label key={k} style={{ fontSize: 12, color: textMuted, minWidth: 0 }}>
                  {txt}
                  <input style={campo} inputMode={modo} aria-label={txt + ' de ' + nombre} data-qa-ref={id + '-' + k}
                    aria-invalid={v.estado === 'invalida'} value={r[k] || ''} onChange={(e) => setRef(id, k, e.target.value)} />
                </label>
              ))}
            </div>
            {v.estado === 'invalida' && <div role="status" style={{ fontSize: 13, marginTop: 4, color: textMuted }}>Referencia sin usar. {v.motivo}</div>}
          </div>
        );
      })}
    </div>
  );
}
