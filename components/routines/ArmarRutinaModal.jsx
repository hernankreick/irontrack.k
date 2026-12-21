// «Armar una rutina por vos»: pide las referencias de carga y el limite de tiempo, muestra la propuesta y la manda al editor de Rutinas
// como borrador (no guarda nada: el guardado es el de siempre).
import React, { useMemo, useRef, useState } from 'react';
import useDialogA11y from '../modals/useDialogA11y.js';
import { armarRutina, estimarSesion, fmtKg, LIMITE_MIN_DEFAULT, PRINCIPALES } from '../../lib/generadorRutina.js';
import { EX } from '../../lib/exerciseStaticData.js';
import { irontrackMsg as M } from '../../lib/irontrackMsg.js';

const CAMPOS = [['kg', 'kg'], ['reps', 'reps'], ['rir', 'RIR']];

export default function ArmarRutinaModal({ lang, darkMode, border, textMain, textMuted, bgCard, onClose, onCrear }) {
  const es = lang !== 'en';
  const [refs, setRefs] = useState({});
  const [limite, setLimite] = useState(String(LIMITE_MIN_DEFAULT));
  const [nombre, setNombre] = useState(M(lang, 'Full body ×3 · fuerza e hipertrofia', 'Full body ×3 · strength and size', 'Full body ×3 · força e hipertrofia'));
  const dialogRef = useRef(null);
  const tocado = Object.keys(refs).length > 0;
  useDialogA11y({ open: true, containerRef: dialogRef, onEscape: tocado ? undefined : onClose });
  const propuesta = useMemo(() => armarRutina({ referencias: refs, limiteMin: limite, es }), [refs, limite, es]);
  const limiteOk = Number(limite) > 0;

  const inp = { width: '100%', boxSizing: 'border-box', minHeight: 44, padding: '8px', fontSize: 16, borderRadius: 10, border: '1px solid ' + border, background: darkMode ? '#0f172a' : '#fff', color: textMain, fontFamily: 'inherit', textAlign: 'center' };
  const lbl = { display: 'block', fontSize: 12, fontWeight: 700, color: textMuted, margin: '0 0 4px' };
  const boton = { minHeight: 44, borderRadius: 10, fontFamily: 'inherit', fontWeight: 800, fontSize: 14, cursor: 'pointer' };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.9)', zIndex: 200, overflowY: 'auto', display: 'flex', alignItems: 'safe center', justifyContent: 'center', boxSizing: 'border-box', padding: 'max(12px, env(safe-area-inset-top, 0px)) 12px max(12px, env(safe-area-inset-bottom, 0px))' }}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-label={M(lang, 'Armar una rutina por vos', 'Build a routine for you', 'Montar uma rotina para você')}
        style={{ background: bgCard, color: textMain, width: '100%', maxWidth: 520, borderRadius: 16, padding: '18px 14px', maxHeight: 'calc(100dvh - 32px)', overflowY: 'auto', boxSizing: 'border-box', flexShrink: 0 }}>
        <div style={{ fontSize: 20, fontWeight: 800 }}>{M(lang, 'Armar una rutina por vos', 'Build a routine for you', 'Montar uma rotina para você')}</div>
        <div style={{ fontSize: 13, color: textMuted, margin: '4px 0 14px' }}>
          {M(lang,
            'Por ahora, un solo perfil: intermedio · fuerza e hipertrofia · 3 sesiones full body · barra con rack, mancuernas, banco y polea.',
            'For now, a single profile: intermediate · strength and size · 3 full-body sessions · barbell with rack, dumbbells, bench and cable.',
            'Por enquanto, um único perfil: intermediário · força e hipertrofia · 3 sessões full body.')}
        </div>

        <label style={{ display: 'block', marginBottom: 10 }}>
          <span style={lbl}>{M(lang, 'NOMBRE', 'NAME', 'NOME')}</span>
          <input style={{ ...inp, textAlign: 'left' }} value={nombre} onChange={(e) => setNombre(e.target.value)} />
        </label>
        <label style={{ display: 'block', marginBottom: 14 }}>
          <span style={lbl}>{M(lang, 'MINUTOS MÁXIMOS POR SESIÓN', 'MAX MINUTES PER SESSION', 'MINUTOS MÁXIMOS POR SESSÃO')}</span>
          <input style={inp} inputMode="numeric" data-qa="limite" value={limite} onChange={(e) => setLimite(e.target.value.replace(/\D/g, ''))} />
        </label>

        <div style={{ ...lbl, marginBottom: 2 }}>{M(lang, 'REFERENCIAS DE CARGA (opcional)', 'LOAD REFERENCES (optional)', 'REFERÊNCIAS DE CARGA (opcional)')}</div>
        <div style={{ fontSize: 12, color: textMuted, marginBottom: 8 }}>
          {M(lang,
            'Una serie reciente: kg totales en la barra, repeticiones (1–10) y cuántas quedaban en reserva (RIR 0–4). Sin referencia, los kg quedan para completar.',
            'A recent set: total bar kg, reps (1–10) and reps in reserve (RIR 0–4). Without it, the load is left blank.',
            'Uma série recente: kg, repetições (1–10) e RIR (0–4).')}
        </div>
        {PRINCIPALES.map((id) => {
          const ex = EX.find((e) => e.id === id);
          const titulo = es ? ex.name : ex.nameEn || ex.name;
          const cargas = propuesta.cargas.filter((c) => c.id === id);
          return (
            <div key={id} data-ref={id} style={{ borderTop: '1px solid ' + border, padding: '8px 0' }}>
              <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 6 }}>{titulo}</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6 }}>
                {CAMPOS.map(([k, t]) => (
                  <label key={k} style={{ display: 'block', minWidth: 0 }}>
                    <span style={{ ...lbl, textAlign: 'center', marginBottom: 2 }}>{t}</span>
                    <input style={inp} inputMode="decimal" aria-label={titulo + ' · ' + t}
                      value={(refs[id] && refs[id][k]) || ''}
                      onChange={(e) => { const v = e.target.value; setRefs((p) => ({ ...p, [id]: { ...p[id], [k]: v } })); }} />
                  </label>
                ))}
              </div>
              <div data-qa="calculo" style={{ fontSize: 12, marginTop: 4, color: textMuted, overflowWrap: 'anywhere' }}>
                {cargas.map((c, i) => (
                  <div key={i}>
                    {c.kg ? <><b style={{ color: textMain }}>{fmtKg(Number(c.kg))} kg</b> — {c.calculo}</>
                      : <>{c.reps} reps RIR {c.rir}: {M(lang, 'kg para completar', 'load left blank', 'kg a completar')}{c.motivo ? ' (' + c.motivo + ')' : ''}</>}
                  </div>
                ))}
              </div>
            </div>
          );
        })}

        <div style={{ borderTop: '1px solid ' + border, padding: '8px 0 12px' }} data-qa="tiempos">
          {propuesta.days.map((d) => {
            const t = estimarSesion(d, 0);
            const excede = limiteOk && t.totalSeg > Number(limite) * 60;
            return (
              <div key={d.label} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13, fontWeight: 700, color: excede ? '#D97706' : textMain }}>
                <span>{d.label}</span><span style={{ whiteSpace: 'nowrap' }}>≈ {t.minutos} min{excede ? ' ⚠ ' + M(lang, 'pasa', 'over', 'passa') : ''}</span>
              </div>
            );
          })}
          <div style={{ fontSize: 12, color: textMuted, marginTop: 4 }}>
            {M(lang, 'El límite solo avisa: no se recortan series ni pausas.', 'The limit only warns: sets and rest are never trimmed.', 'O limite só avisa.')}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" style={{ ...boton, flex: 1, background: 'transparent', border: '1px solid ' + border, color: textMuted }} onClick={onClose}>{M(lang, 'CANCELAR', 'CANCEL', 'CANCELAR')}</button>
          <button type="button" data-qa="crear-armada" disabled={!nombre.trim() || !limiteOk}
            style={{ ...boton, flex: 2, background: '#2563EB', border: 'none', color: '#fff', opacity: !nombre.trim() || !limiteOk ? 0.5 : 1 }}
            onClick={() => onCrear({ name: nombre.trim(), days: propuesta.days })}>
            {M(lang, 'ABRIR EN EL EDITOR', 'OPEN IN EDITOR', 'ABRIR NO EDITOR')}
          </button>
        </div>
      </div>
    </div>
  );
}
