// «Dictar rutina» dentro de Nueva rutina: campo editable (dictado del teclado, escritura o pegado) → revisión por día → rutina editable.
// Todo el procesamiento es local (dictadoParser.js): sin APIs, sin claves, sin red. No asigna la rutina a ningún alumno.
import React from 'react';
import {
  interpretarDictado, evaluarItem, corregirItem, resumirDia, estadoDeImportacion, armarDiasDeRutina,
  formatoNumero, formatoRango, formatoDuracion,
} from './dictadoParser.js';
import { sanitizeExerciseSnapshotForWrite } from '../../../lib/exerciseResolve.js';

const esOscuro = (hex) => {
  const m = /^#([0-9a-f]{6})$/i.exec(String(hex || ''));
  if (!m) return true;
  const n = parseInt(m[1], 16);
  return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 < 140;
};

export const EJEMPLO_DICTADO = 'Día uno. Sentadilla con barra, tres series de seis con sesenta kilos, descanso dos minutos. Press de banca, cuatro series de cinco con setenta y dos coma cinco kilos, descanso tres minutos.';

export default function DictarRutinaPanel({ allEx, nombre, onCrear, onVolver, bgCard, bgSub, border, textMuted, textMain }) {
  const oscuro = esOscuro(bgCard);
  const rojo = oscuro ? '#f87171' : '#b91c1c';
  const verde = oscuro ? '#4ade80' : '#15803d';
  const color = textMain || (oscuro ? '#f4f4f5' : '#0F1923');
  const [texto, setTexto] = React.useState('');
  const [revision, setRevision] = React.useState(null); // { dias, textoRevisado }
  const biblioteca = allEx || [];

  const campo = { background: bgSub, color, border: '1px solid ' + border, borderRadius: 10, padding: '10px 10px', fontSize: 16, fontFamily: 'inherit', width: '100%', boxSizing: 'border-box', minHeight: 44 };
  const rotulo = { fontSize: 13, fontWeight: 600, color: textMuted, marginBottom: 4, display: 'block' };
  const boton = (fondo, txt) => ({ background: fondo, color: txt || color, border: '1px solid ' + border, borderRadius: 10, padding: '10px 14px', fontSize: 16, fontWeight: 700, cursor: 'pointer', minHeight: 44, fontFamily: 'inherit' });

  const refRevision = React.useRef(null);
  const revisar = () => {
    setRevision({ dias: interpretarDictado(texto, biblioteca).dias, textoRevisado: texto });
    // Lleva la vista a la revisión: en el teléfono queda debajo del teclado y del campo de texto.
    setTimeout(() => { const n = refRevision.current; if (n && n.scrollIntoView) n.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 60);
  };
  const desactualizada = !!revision && revision.textoRevisado !== texto;

  const cambiarItem = (diaClave, itemClave, nombreCampo, valor) => {
    setRevision((r) => r && ({
      ...r,
      dias: r.dias.map((d) => (d.clave !== diaClave ? d : { ...d, items: d.items.map((it) => (it.clave !== itemClave ? it : corregirItem(it, nombreCampo, valor))) })),
    }));
  };
  const quitarItem = (diaClave, itemClave) => {
    setRevision((r) => r && ({ ...r, dias: r.dias.map((d) => (d.clave !== diaClave ? d : { ...d, items: d.items.filter((it) => it.clave !== itemClave) })) }));
  };

  const estado = revision ? estadoDeImportacion(revision.dias) : { puede: false, motivo: '' };
  const sinNombre = !String(nombre || '').trim();
  const puedeCrear = !!revision && !desactualizada && estado.puede && !sinNombre;
  const motivo = !revision ? 'Primero revisá el texto.' : desactualizada ? 'El texto cambió: volvé a revisar antes de crear la rutina.' : !estado.puede ? estado.motivo : sinNombre ? 'Poné un nombre a la rutina.' : '';

  const crear = () => {
    if (!puedeCrear) return;
    const dias = armarDiasDeRutina(revision.dias, biblioteca, (ex) => sanitizeExerciseSnapshotForWrite(ex, { silent: true }));
    onCrear(dias);
  };

  const pie = (txt) => <p style={{ fontSize: 13, color: textMuted, margin: '6px 0 0', lineHeight: 1.4 }}>{txt}</p>;

  const renderItem = (dia, it, idx) => {
    const ev = evaluarItem(it);
    const lista = Array.isArray(it.candidatos) ? it.candidatos : [];
    const ordenada = biblioteca.slice().sort((a, b) => String(a.name).localeCompare(String(b.name), 'es'));
    const pend = !ev.correcto;
    return (
      <li key={it.clave} data-dictado-item data-estado={pend ? 'revisar' : 'listo'} style={{ listStyle: 'none', border: '1px solid ' + (pend ? rojo : border), borderRadius: 12, padding: 10, marginBottom: 10, background: bgCard }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'baseline' }}>
          <span style={{ fontSize: 13, color: textMuted, overflowWrap: 'anywhere' }}>Dictado: «{it.texto}»</span>
          <span style={{ fontSize: 13, fontWeight: 700, color: pend ? rojo : verde, flexShrink: 0 }}>{pend ? 'Revisar' : 'Listo'}</span>
        </div>
        <div style={{ marginTop: 8 }}>
          <label style={rotulo} htmlFor={'dic-ej-' + it.clave}>Ejercicio</label>
          <select id={'dic-ej-' + it.clave} data-dictado-ejercicio style={campo} value={it.ejercicioId || ''} onChange={(e) => cambiarItem(dia.clave, it.clave, 'ejercicio', e.target.value)}>
            <option value="">Elegir ejercicio</option>
            {lista.length > 0 && (
              <optgroup label="Posibles">
                {lista.map((c) => <option key={'p' + c.id} value={c.id}>{c.nombre}</option>)}
              </optgroup>
            )}
            <optgroup label="Toda la biblioteca">
              {ordenada.map((e) => <option key={e.id} value={e.id}>{e.name}{e.isCustom || String(e.id).indexOf('custom_') === 0 ? ' (personalizado)' : ''}</option>)}
            </optgroup>
          </select>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8, marginTop: 8 }}>
          <div>
            <label style={rotulo} htmlFor={'dic-s-' + it.clave}>Series</label>
            <input id={'dic-s-' + it.clave} data-dictado-sets style={campo} inputMode="numeric" value={it.setsStr} onChange={(e) => cambiarItem(dia.clave, it.clave, 'sets', e.target.value)} />
          </div>
          <div>
            <label style={rotulo} htmlFor={'dic-r-' + it.clave}>Repeticiones</label>
            <input id={'dic-r-' + it.clave} data-dictado-reps style={campo} inputMode="text" placeholder="6 u 8-10" value={it.repsStr} onChange={(e) => cambiarItem(dia.clave, it.clave, 'reps', e.target.value)} />
          </div>
          <div>
            <label style={rotulo} htmlFor={'dic-k-' + it.clave}>Carga (kg)</label>
            <input id={'dic-k-' + it.clave} data-dictado-kg style={campo} inputMode="decimal" placeholder="Sin indicar" value={it.kgStr} onChange={(e) => cambiarItem(dia.clave, it.clave, 'kg', e.target.value)} />
          </div>
          <div>
            <label style={rotulo} htmlFor={'dic-p-' + it.clave}>Pausa</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.5fr)', gap: 6 }}>
              <input id={'dic-p-' + it.clave} data-dictado-pausa style={campo} inputMode="decimal" placeholder="Sin indicar" value={it.pausaStr} onChange={(e) => cambiarItem(dia.clave, it.clave, 'pausa', e.target.value)} />
              <select aria-label="Unidad de la pausa" data-dictado-unidad style={{ ...campo, paddingLeft: 6, paddingRight: 4 }} value={it.pausaUnidad} onChange={(e) => cambiarItem(dia.clave, it.clave, 'pausaUnidad', e.target.value)}>
                <option value="">Unidad</option>
                <option value="s">seg</option>
                <option value="min">min</option>
              </select>
            </div>
          </div>
        </div>
        {ev.issues.length > 0 && (
          <ul data-dictado-problemas style={{ margin: '8px 0 0', padding: 0 }}>
            {ev.issues.map((q, i) => (
              <li key={i} style={{ listStyle: 'none', fontSize: 14, color: rojo, margin: '4px 0', lineHeight: 1.35 }}>
                {q.mensaje}
              </li>
            ))}
          </ul>
        )}
        {it.kgStr === '' && ev.issues.length === 0 && <p style={{ fontSize: 13, color: textMuted, margin: '8px 0 0' }}>Carga sin indicar (no es 0 kg).</p>}
        <div style={{ marginTop: 8 }}>
          <button type="button" style={boton('transparent', textMuted)} onClick={() => quitarItem(dia.clave, it.clave)} aria-label={'Quitar el ejercicio ' + (idx + 1) + ' de ' + dia.etiqueta}>Quitar este ejercicio</button>
        </div>
      </li>
    );
  };

  const renderResumen = (dia) => {
    const r = resumirDia(dia.items);
    return (
      <div data-dictado-resumen aria-label={'Totales de ' + dia.etiqueta} style={{ border: '1px solid ' + border, borderRadius: 12, padding: 10, background: bgSub }}>
        <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 6 }}>Totales de {dia.etiqueta}{r.pendientes > 0 ? ' (provisorios: faltan correcciones)' : ''}</div>
        <dl style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '4px 12px', margin: 0, fontSize: 15 }}>
          <dt style={{ color: textMuted }}>Series</dt><dd data-dictado-total="series" style={{ margin: 0, fontWeight: 700 }}>{formatoNumero(r.series)}</dd>
          <dt style={{ color: textMuted }}>Repeticiones</dt><dd data-dictado-total="reps" style={{ margin: 0, fontWeight: 700 }}>{formatoRango(r.repsMin, r.repsMax)}{r.repsParcial ? ' (parcial)' : ''}</dd>
          <dt style={{ color: textMuted }}>Volumen de carga</dt>
          <dd data-dictado-total="volumen" style={{ margin: 0, fontWeight: 700 }}>
            {r.volConDatos ? formatoRango(r.volMin, r.volMax, 'kg') : 'Sin cargas indicadas'}{r.volConDatos && r.volParcial ? ' (parcial)' : ''}
          </dd>
          <dt style={{ color: textMuted }}>Descanso acumulado</dt>
          <dd data-dictado-total="descanso" style={{ margin: 0, fontWeight: 700 }}>
            {r.descansoConDatos ? formatoDuracion(r.descansoSeg) : 'Sin pausas indicadas'}{r.descansoConDatos && r.descansoParcial ? ' (parcial)' : ''}
          </dd>
        </dl>
        {r.volParcial && r.volConDatos && pie('Volumen parcial: hay ejercicios sin carga indicada que no se suman.')}
        {r.descansoParcial && r.descansoConDatos && pie('Descanso parcial: hay ejercicios sin pausa indicada que no se suman.')}
        {pie('Volumen de carga = series × repeticiones × carga (rango si las repeticiones son un rango). Descanso acumulado = suma de (series − 1) × pausa de cada ejercicio. Sirve para revisar las pausas; la densidad completa requiere conocer los tiempos de trabajo.')}
      </div>
    );
  };

  return (
    <div data-dictado-panel>
      <div style={{ fontSize: 17, fontWeight: 800, marginBottom: 4 }}>Dictar rutina</div>
      <p style={{ fontSize: 14, color: textMuted, margin: '0 0 10px', lineHeight: 1.45 }}>
        Tocá el campo y usá el micrófono del teclado del iPhone. También podés escribir o pegar texto. IronTrack interpreta lo que dijiste, lo muestra para que lo corrijas y recién entonces crea la rutina. No inventa ejercicios, series, repeticiones, cargas ni pausas.
      </p>
      <label style={rotulo} htmlFor="dictado-texto">Texto de la rutina</label>
      <textarea
        id="dictado-texto"
        data-dictado-texto
        style={{ ...campo, minHeight: 140, resize: 'vertical', lineHeight: 1.45 }}
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        lang="es"
        autoCapitalize="sentences"
        autoCorrect="on"
        spellCheck={false}
        placeholder={'Ej: ' + EJEMPLO_DICTADO}
        aria-describedby="dictado-ayuda"
      />
      {pie(<span id="dictado-ayuda">Decí «día uno», «día dos»… y, por ejercicio, el nombre, las series, las repeticiones («8 a 10»), la carga («60 kilos») y la pausa («descanso dos minutos» o «un minuto y treinta segundos»).</span>)}
      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
        <button type="button" data-dictado-revisar style={{ ...boton('#2563EB', '#FFFFFF'), flex: 2 }} disabled={!texto.trim()} onClick={revisar}>{revision ? 'Volver a revisar' : 'Revisar'}</button>
        <button type="button" data-dictado-volver style={{ ...boton('transparent'), flex: 1 }} onClick={onVolver}>Volver</button>
      </div>

      {desactualizada && (
        <div role="status" data-dictado-desactualizada style={{ marginTop: 12, padding: '10px 12px', border: '1px solid ' + rojo, borderRadius: 10, color: rojo, fontSize: 14, lineHeight: 1.4 }}>
          El texto cambió después de la revisión. Tocá «Volver a revisar» antes de crear la rutina; las correcciones que hiciste a mano se reemplazan.
        </div>
      )}

      {revision && (
        <section ref={refRevision} aria-label="Revisión del dictado" data-dictado-revision style={{ marginTop: 14, opacity: desactualizada ? 0.55 : 1 }}>
          {revision.dias.length === 0 || revision.dias.every((d) => d.items.length === 0) ? (
            <p data-dictado-vacio style={{ fontSize: 14, color: rojo }}>No encontré ejercicios en el texto. Revisá que tenga el nombre y las series de cada ejercicio.</p>
          ) : null}
          {revision.dias.map((dia) => (
            <div key={dia.clave} data-dictado-dia={dia.numero == null ? 'previo' : dia.numero} style={{ marginBottom: 16 }}>
              <h3 style={{ fontSize: 17, margin: '0 0 6px' }}>{dia.etiqueta}</h3>
              {dia.previo && <p style={{ fontSize: 14, color: rojo, margin: '0 0 8px' }}>Este texto está antes de «día uno»: no pertenece a ningún día. Quitalo o dictalo dentro de un día y volvé a revisar.</p>}
              {dia.repetido && <p style={{ fontSize: 14, color: rojo, margin: '0 0 8px' }}>Este día se dictó más de una vez. Se crea un día por cada vez; renombralo después en el editor.</p>}
              {dia.items.length === 0 ? <p style={{ fontSize: 14, color: textMuted }}>Sin ejercicios en este día.</p> : (
                <ul style={{ margin: 0, padding: 0 }}>{dia.items.map((it, i) => renderItem(dia, it, i))}</ul>
              )}
              {dia.items.length > 0 && renderResumen(dia)}
            </div>
          ))}
        </section>
      )}

      <div style={{ marginTop: 12 }}>
        <button type="button" data-dictado-crear style={{ ...boton(puedeCrear ? '#22C55E' : bgSub, puedeCrear ? '#04210f' : textMuted), width: '100%', fontSize: 17, fontWeight: 800 }} disabled={!puedeCrear} onClick={crear}>Crear rutina</button>
        {motivo && <p data-dictado-motivo style={{ fontSize: 13, color: textMuted, margin: '6px 0 0' }}>{motivo}</p>}
        {pie('Se crea en el editor, lista para ajustar y guardar. No se asigna a ningún alumno.')}
      </div>
    </div>
  );
}
