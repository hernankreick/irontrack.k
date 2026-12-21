// Volumen y duracion de una rutina armada, recalculados desde los `days` actuales (se actualizan al editar). Solo informa: nunca cambia nada.
import React from 'react';
import { seriesPorPatron, estimarSesion, SUPUESTOS } from '../../lib/generadorRutina.js';
import { PATS } from '../../lib/exerciseStaticData.js';
import { irontrackMsg as M } from '../../lib/irontrackMsg.js';

const mmss = (s) => Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0');

export default function ResumenArmado({ days, lang, textMain, textMuted, border }) {
  const lista = Array.isArray(days) ? days : [];
  const vol = seriesPorPatron(lista, 0);
  const sesiones = lista.map((d) => ({ d, t: estimarSesion(d, 0), limite: Number(d.limiteMin) || 0 }));
  const excedidas = sesiones.filter((s) => s.limite && s.t.totalSeg > s.limite * 60);
  const patron = (p) => (PATS[p] ? (lang === 'en' ? PATS[p].labelEn : PATS[p].label) : M(lang, 'OTROS', 'OTHER', 'OUTROS'));
  const summary = { minHeight: 44, display: 'flex', alignItems: 'center', cursor: 'pointer', fontWeight: 700, fontSize: 14 };
  const td = { padding: '3px 6px 3px 0', textAlign: 'right', whiteSpace: 'nowrap' };
  const tdN = { padding: '3px 6px 3px 0', textAlign: 'left' };

  return (
    <section data-qa="resumen-armado" aria-label={M(lang, 'Volumen y duración', 'Volume and duration', 'Volume e duração')}
      style={{ border: '1px solid ' + border, borderRadius: 12, padding: 12, marginBottom: 12, color: textMain, fontSize: 13, overflowWrap: 'anywhere' }}>
      <div style={{ fontWeight: 800, fontSize: 12, color: textMuted, marginBottom: 6 }}>
        {M(lang, 'SERIES DE TRABAJO POR SEMANA', 'WORKING SETS PER WEEK', 'SÉRIES DE TRABALHO POR SEMANA')}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6 }} data-qa="volumen">
        {Object.keys(vol.patrones).map((p) => (
          <span key={p} data-patron={p} style={{ border: '1px solid ' + border, borderRadius: 8, padding: '4px 8px', fontWeight: 700 }}>
            {patron(p)} {vol.patrones[p]}
          </span>
        ))}
        <span data-patron="total" style={{ padding: '4px 0', fontWeight: 800 }}>Total {vol.total}</span>
      </div>
      <div style={{ color: textMuted, fontSize: 12, marginBottom: 10 }}>
        {M(lang,
          'Unilateral: 1 serie = los dos lados. Aproximaciones y entrada en calor no cuentan. Cada ejercicio suma en un solo patrón.',
          'Unilateral: 1 set = both sides. Ramp-up and warm-up sets are not counted. Each exercise counts in one pattern only.',
          'Unilateral: 1 série = os dois lados. Aproximações e aquecimento não contam.')}
      </div>

      {excedidas.length > 0 && (
        <div role="alert" data-qa="excede" style={{ border: '1px solid #F59E0B', background: '#F59E0B1f', borderRadius: 8, padding: '8px 10px', fontWeight: 700, marginBottom: 8 }}>
          {M(lang,
            excedidas.length + ' sesión(es) pasan el límite. No se recortó nada: ajustá series o pausas con el lápiz de cada ejercicio.',
            excedidas.length + ' session(s) exceed the limit. Nothing was trimmed: adjust sets or rest with each exercise’s edit button.',
            excedidas.length + ' sessão(ões) passam do limite. Nada foi cortado.')}
        </div>
      )}

      {sesiones.map(({ d, t, limite }, i) => {
        const excede = limite && t.totalSeg > limite * 60;
        return (
          <details key={i} data-qa="sesion" data-excede={excede ? '1' : '0'} style={{ borderTop: '1px solid ' + border }}>
            <summary style={summary}>
              <span style={{ flex: 1 }}>{d.label || 'Día ' + (i + 1)}</span>
              <span style={{ color: excede ? '#D97706' : textMain, marginLeft: 8, whiteSpace: 'nowrap' }}>
                ≈ {t.minutos} min{limite ? ' / ' + limite : ''}{excede ? ' · +' + mmss(t.totalSeg - limite * 60) : ''}
              </span>
            </summary>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, marginBottom: 6 }}>
              <thead>
                <tr style={{ color: textMuted }}>
                  <th style={tdN}>{M(lang, 'Ejercicio', 'Exercise', 'Exercício')}</th>
                  <th style={td}>{M(lang, 'Aprox.', 'Ramp', 'Aprox.')}</th>
                  <th style={td}>{M(lang, 'Trabajo', 'Work', 'Trabalho')}</th>
                  <th style={td}>{M(lang, 'Pausas', 'Rest', 'Pausas')}</th>
                  <th style={td}>Total</th>
                </tr>
              </thead>
              <tbody>
                {t.filas.map((f, k) => (
                  <tr key={f.id + '-' + k} data-fila={f.id}>
                    <td style={tdN}>{f.name || f.id} <span style={{ color: textMuted }}>{f.series}×{f.reps}{f.unilateral ? M(lang, ' /lado', ' /side', ' /lado') : ''} · {f.pausa}s</span></td>
                    <td style={td}>{mmss(f.aproxSeg)}</td>
                    <td style={td}>{mmss(f.trabajoSeg)}</td>
                    <td style={td}>{mmss(f.pausaSeg)}</td>
                    <td style={td}>{mmss(f.totalSeg)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div style={{ color: textMuted, fontSize: 12, paddingBottom: 8 }}>
              + {M(lang, 'entrada en calor', 'warm-up', 'aquecimento')} {mmss(t.calorSeg)} + {M(lang, 'transiciones', 'transitions', 'transições')} {mmss(t.transicionesSeg)} = {mmss(t.totalSeg)}
              {t.sinPausa.length > 0 && <div style={{ color: '#D97706' }}>{M(lang, 'Hay ejercicios sin pausa cargada: se cuentan con 0 s.', 'Some exercises have no rest set: counted as 0 s.', 'Há exercícios sem pausa: contam 0 s.')}</div>}
            </div>
          </details>
        );
      })}

      <div style={{ color: textMuted, fontSize: 12, borderTop: '1px solid ' + border, paddingTop: 8 }}>
        {M(lang,
          'Supuestos: entrada en calor general ' + mmss(SUPUESTOS.calorGeneralSeg) + '; ' + SUPUESTOS.segPorRep + ' s por repetición; unilateral = dos lados + ' + SUPUESTOS.cambioDeLadoSeg + ' s; aproximaciones: ' + SUPUESTOS.aproxPrincipal + ' en sentadilla, banca, peso muerto y press, ' + SUPUESTOS.aproxSecundario + ' en otros compuestos (' + SUPUESTOS.aproxRepSeg + ' s + ' + SUPUESTOS.aproxPausaSeg + ' s de pausa cada una); ' + SUPUESTOS.transicionSeg + ' s entre ejercicios. Es una estimación de la semana 1. El «min» que ve el alumno usa otro cálculo.',
          'Assumptions: general warm-up ' + mmss(SUPUESTOS.calorGeneralSeg) + '; ' + SUPUESTOS.segPorRep + ' s per rep; unilateral = both sides + ' + SUPUESTOS.cambioDeLadoSeg + ' s; ramp-up sets: ' + SUPUESTOS.aproxPrincipal + ' on squat, bench, deadlift and press, ' + SUPUESTOS.aproxSecundario + ' on other compounds (' + SUPUESTOS.aproxRepSeg + ' s + ' + SUPUESTOS.aproxPausaSeg + ' s rest each); ' + SUPUESTOS.transicionSeg + ' s between exercises. Week 1 estimate. The athlete’s “min” figure uses a different calculation.',
          'Estimativa da semana 1.')}
      </div>
    </section>
  );
}
