import { fmtP } from './timeFormat.js';
import { estimateDayMinutes } from '../components/student-plan/studentPlanHelpers.js';
import { resolveExerciseTitle } from './exerciseResolve.js';

/**
 * PDF rutina: en móvil, `<a download>` dispara la UI inferior del sistema (Chrome/iOS) y tapa la PWA.
 * Abrir el HTML en una pestaña nueva evita esa barra sobre el contenido; el usuario imprime/guarda desde el navegador.
 */
export function ironTrackPreferPdfOpenInNewTab() {
  if (typeof window === 'undefined') return false;
  try {
    if (window.matchMedia('(max-width: 768px)').matches) return true;
    if (window.matchMedia('(pointer: coarse)').matches) return true;
  } catch (e) {}
  return false;
}

function esc(t) {
  if (t == null || t === '') return '';
  return String(t)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}


/* ───────────── Semanas del PDF (solo lectura: nunca modifica la rutina) ───────────── */

/** Máximo de columnas de semana por tabla; más semanas se reparten en bloques parejos (sin achicar la letra). */
export var PDF_MAX_WEEK_COLS = 8;

function pdfStr(v) {
  return v === undefined || v === null ? '' : String(v);
}
function pdfHas(v) {
  return pdfStr(v).trim() !== '';
}

/** Semana configurada + valor base solo cuando la semana no define el dato (marcado como heredado, no inventado). */
function pdfPick(weekVal, baseVal) {
  if (pdfHas(weekVal)) return { v: pdfStr(weekVal), inh: false };
  if (pdfHas(baseVal)) return { v: pdfStr(baseVal), inh: true };
  return { v: '', inh: false };
}

/**
 * Semanas realmente configuradas de un ejercicio (ex.weeks). Sin tope y sin semanas ficticias: sin ex.weeks devuelve [].
 * Cada semana: { s, r, kg, pausa } = { v, inh } (inh = valor base heredado) + note + active/filled.
 */
export function buildPdfWeeks(ex, currentWeek) {
  var weeks = ex && Array.isArray(ex.weeks) ? ex.weeks : [];
  return weeks.map(function (w, wi) {
    var x = w && typeof w === 'object' ? w : {};
    return {
      s: pdfPick(x.sets, ex.sets),
      r: pdfPick(x.reps, ex.reps),
      kg: pdfPick(x.kg, ex.kg),
      pausa: pdfPick(x.pausa, ex.pause),
      note: pdfStr(x.note).trim(),
      active: wi === currentWeek,
      filled: pdfHas(x.sets) || pdfHas(x.reps) || pdfHas(x.kg) || pdfHas(x.pausa),
    };
  });
}

var PDF_PAT_COLORS = { pierna: '#22C55E', empuje: '#2563EB', traccion: '#2563EB', core: '#8B9AB2', movil: '#8B9AB2' };

/**
 * Filas del plan (misma estructura que armaba App.jsx, ahora con TODAS las semanas de cada ejercicio).
 * ctx: { allEx, es, progress, currentWeek }.
 */
export function buildRoutinePdfRows(r, ctx) {
  var c = ctx || {};
  var allEx = c.allEx || [];
  var progress = c.progress || {};
  var currentWeek = c.currentWeek;
  var rows = [];
  (r.days || []).forEach(function (d, di) {
    // Rutina armada: cada dia muestra sus minutos (los mismos que ven entrenador y alumno). Las demas quedan como antes.
    var tiempo = Number(d.limiteMin) > 0 ? ' · ~' + estimateDayMinutes(d, currentWeek) + ' min' : '';
    rows.push({ type: 'day', label: 'DIA ' + (di + 1) + (d.label && d.label !== 'Dia ' + (di + 1) ? ' — ' + d.label : '') + tiempo, di: di });
    if (d.warmup && d.warmup.length > 0) {
      rows.push({ type: 'warmup-header' });
      d.warmup.forEach(function (ex) {
        var inf = allEx.find(function (e) { return e.id === ex.id; });
        rows.push({ type: 'warmup-ex', exName: resolveExerciseTitle(inf || null, ex, c.es), ex: ex, wks: buildPdfWeeks(ex, currentWeek) });
      });
    }
    if (d.exercises && d.exercises.length > 0) {
      rows.push({ type: 'main-header' });
      d.exercises.forEach(function (ex) {
        var inf = allEx.find(function (e) { return e.id === ex.id; });
        var pat = (inf && inf.pattern) || 'empuje';
        var lastRpe = (progress[ex.id] && progress[ex.id].sets && progress[ex.id].sets[0] && progress[ex.id].sets[0].rpe) || null;
        rows.push({
          type: 'ex', exName: resolveExerciseTitle(inf || null, ex, c.es), info: inf, pat: pat,
          col: PDF_PAT_COLORS[pat] || '#2563EB', ex: ex, wks: buildPdfWeeks(ex, currentWeek), lastRpe: lastRpe,
        });
      });
    }
  });
  return rows;
}

/** Reparte n semanas en bloques de a lo sumo `max` columnas, lo más parejos posible (10 → 5+5, 9 → 5+4). */
export function splitWeekChunks(n, max) {
  var m = max || PDF_MAX_WEEK_COLS;
  if (n <= 0) return [];
  var parts = Math.ceil(n / m);
  var size = Math.ceil(n / parts);
  var out = [];
  for (var start = 0; start < n; start += size) out.push([start, Math.min(n, start + size)]);
  return out;
}

export var PDF_METHOD_LABEL = { carga: '+ Carga', reps: '+ Reps', series: '+ Series', pausa: '− Pausa' };
export var PDF_METHOD_ROW = { carga: 'kg', reps: 'r', series: 's', pausa: 'pausa' };

export function pdfPauseText(v) {
  var t = pdfStr(v).trim();
  if (t === '') return '';
  return /^\d+$/.test(t) ? fmtP(t) : t;
}

function pdfCell(pick, isPause) {
  if (!pick || pick.v === '') return '<td class="itpdf-c itpdf-c--empty">—</td>';
  var txt = isPause ? pdfPauseText(pick.v) : pick.v;
  return '<td class="itpdf-c' + (pick.inh ? ' itpdf-c--inh' : '') + '">' + esc(txt) + '</td>';
}

/**
 * Tabla de progresión de un ejercicio: semanas en columnas, variables en filas. Solo las semanas configuradas.
 * Sin semanas: una sola columna "BASE" con los valores base (no se inventan semanas). Las notas van completas debajo.
 */
function pdfWeeksTableHtml(ex, wks, isEs) {
  var lblWk = isEs ? 'SEM' : 'WK';
  var vars = [
    { k: 's', l: isEs ? 'Series' : 'Sets', pause: false },
    { k: 'r', l: isEs ? 'Reps' : 'Reps', pause: false },
    { k: 'kg', l: 'Kg', pause: false },
    { k: 'pausa', l: isEs ? 'Pausa' : 'Rest', pause: true },
  ];
  var method = ex && ex.progresion;
  var progRow = PDF_METHOD_ROW[method] || '';
  var baseOnly = !wks.length;
  var html = '';
  if (baseOnly) {
    // Sin semanas configuradas: una sola fila con los valores base (no se inventan semanas).
    var bpk = function (v) { var q = pdfPick('', v); return { v: q.v, inh: false }; };
    var bp = { s: bpk(ex.sets), r: bpk(ex.reps), kg: bpk(ex.kg), pausa: bpk(ex.pause) };
    html += '<table class="itpdf-tbl itpdf-tbl--base" role="table"><thead><tr>';
    vars.forEach(function (v) { html += '<th class="itpdf-th">' + esc(v.l.toUpperCase()) + '</th>'; });
    html += '</tr></thead><tbody><tr>';
    vars.forEach(function (v) { html += pdfCell(bp[v.k], v.pause); });
    html += '</tr></tbody></table><div class="itpdf-basecap">' + (isEs ? 'Valores base (sin progresión semanal configurada)' : 'Base values (no weekly progression configured)') + '</div>';
    return html;
  }
  var cols = wks;
  var chunks = splitWeekChunks(cols.length, PDF_MAX_WEEK_COLS);
  chunks.forEach(function (ch) {
    var span = ch[1] - ch[0];
    html += '<table class="itpdf-tbl" role="table" style="--cols:' + span + '"><colgroup><col class="itpdf-col-lbl">';
    for (var i = 0; i < span; i++) html += '<col>';
    html += '</colgroup><thead><tr><th class="itpdf-th itpdf-th--lbl"></th>';
    for (var wi = ch[0]; wi < ch[1]; wi++) {
      html += '<th class="itpdf-th' + (cols[wi].active ? ' itpdf-th--active' : '') + '">' + (cols[wi].active ? '▸ ' : '') + lblWk + ' ' + (wi + 1) + '</th>';
    }
    html += '</tr></thead><tbody>';
    vars.forEach(function (v) {
      html += '<tr class="itpdf-tr' + (progRow === v.k ? ' itpdf-tr--prog' : '') + '"><th class="itpdf-rl" scope="row">' + esc(v.l) + '</th>';
      for (var wj = ch[0]; wj < ch[1]; wj++) html += pdfCell(cols[wj][v.k], v.pause);
      html += '</tr>';
    });
    html += '</tbody></table>';
  });
  var notes = wks.map(function (w, wi) { return w.note ? { i: wi, t: w.note } : null; }).filter(Boolean);
  if (notes.length) {
    html += '<div class="itpdf-notes">' + notes.map(function (n) {
      return '<div class="itpdf-note"><span class="itpdf-note-wk">' + lblWk + ' ' + (n.i + 1) + '</span><span class="itpdf-note-t">' + esc(n.t) + '</span></div>';
    }).join('') + '</div>';
  }
  return html;
}

function pdfWeekSpanText(r, isEs) {
  var sp = pdfPlanWeekSpan(r);
  if (!sp.max) return '';
  return ' · ' + (sp.min === sp.max ? String(sp.max) : sp.min + '–' + sp.max) + ' ' + (isEs ? 'semanas' : 'weeks');
}

function pdfMethodChip(ex, isEs) {
  var l = PDF_METHOD_LABEL[ex && ex.progresion];
  if (!l) return '';
  return '<span class="itpdf-chip itpdf-chip--method">' + (isEs ? 'Progresión: ' : 'Progression: ') + esc(l) + '</span>';
}

/** Semanas del plan: mínimo y máximo entre ejercicios con semanas configuradas (los ejercicios pueden tener duraciones distintas). */
export function pdfPlanWeekSpan(r) {
  var min = 0, max = 0;
  (r.days || []).forEach(function (d) {
    [].concat(d.warmup || [], d.exercises || []).forEach(function (ex) {
      var n = ex && Array.isArray(ex.weeks) ? ex.weeks.length : 0;
      if (!n) return;
      if (!min || n < min) min = n;
      if (n > max) max = n;
    });
  });
  return { min: min, max: max };
}

/** Paleta documento PDF (marca dark tech / neón). */
const PDF = {
  bg: '#050816',
  panel: '#0A1020',
  panel2: '#0B1224',
  border: 'rgba(80,140,255,0.18)',
  borderSoft: 'rgba(255,255,255,0.08)',
  neon: '#2F6BFF',
  glow: 'rgba(47,107,255,0.35)',
  text: '#F8FAFC',
  muted: '#94A3B8',
};

export function estimateRoutineWeekMinutes(r, currentWeek) {
  var days = r.days || [];
  var t = 0;
  for (var i = 0; i < days.length; i++) {
    t += estimateDayMinutes(days[i], currentWeek);
  }
  return t;
}

/**
 * Isotipo minimal (mancuerna blanca) dentro de cuadrado con degradado azul. viewBox 64×64 del diseño base.
 */
function pdfHeaderLogoSvg(displaySize) {
  var s = displaySize || 56;
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    s +
    '" height="' +
    s +
    '" viewBox="0 0 64 64" fill="none" aria-hidden="true" style="display:block">' +
    '<defs>' +
    '<linearGradient id="itpdfLogoBg" x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">' +
    '<stop stop-color="#7CB2FF"/>' +
    '<stop offset="0.45" stop-color="#3B82F6"/>' +
    '<stop offset="1" stop-color="#1D4ED8"/>' +
    '</linearGradient>' +
    '</defs>' +
    '<rect x="4" y="4" width="56" height="56" rx="14" fill="url(#itpdfLogoBg)"/>' +
    '<rect x="10" y="24" width="10" height="16" rx="3" fill="white"/>' +
    '<rect x="24" y="29" width="16" height="6" rx="3" fill="white"/>' +
    '<rect x="44" y="24" width="10" height="16" rx="3" fill="white"/>' +
    '</svg>'
  );
}

/** Cuenta ejercicios consecutivos tras cada cabecera de bloque (sin mutar el array original de filas). */
export function enrichPdfRowsWithBlockCounts(rows) {
  return rows.map(function (row, i) {
    if (row.type !== 'warmup-header' && row.type !== 'main-header') return row;
    var n = 0;
    if (row.type === 'warmup-header') {
      for (var j = i + 1; j < rows.length && rows[j].type === 'warmup-ex'; j++) n++;
    } else {
      for (var k = i + 1; k < rows.length && rows[k].type === 'ex'; k++) n++;
    }
    return Object.assign({}, row, { _pdfBlockExCount: n });
  });
}

export function pdfExerciseCountLabel(n, isEs) {
  if (isEs) {
    return n === 1 ? '1 ejercicio' : String(n) + ' ejercicios';
  }
  return n === 1 ? '1 exercise' : String(n) + ' exercises';
}

function pdfIconUser() {
  return '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="' + PDF.muted + '" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>';
}
function pdfIconTarget() {
  return '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="' + PDF.muted + '" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>';
}
function pdfIconClock() {
  return '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="' + PDF.muted + '" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>';
}
function pdfIconCalendar() {
  return '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="' + PDF.muted + '" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>';
}
function pdfIconDoc() {
  return '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="' + PDF.neon + '" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8"/></svg>';
}

/**
 * HTML interior del PDF (marca premium dark tech). `theme` conserva compatibilidad; el PDF fuerza paleta propia para impresión consistente.
 */
export function buildRoutinePdfInnerHtml(r, rows, textMain, bgCard, border, darkMode, textMuted, es, currentWeek) {
  var cw = typeof currentWeek === 'number' && currentWeek >= 0 ? currentWeek : 0;
  var isEs = !!es;
  var weekMin = estimateRoutineWeekMinutes(r, cw);
  var alumnoLine = (r.alumno && String(r.alumno).trim()) || (isEs ? '—' : '—');
  var noteRaw = (r.note && String(r.note).trim()) || '';
  var metaNoteMax = 56;
  // Nota larga: no se corta con «…»; el encabezado remite al recuadro «Notas del plan», que la muestra completa.
  var objetivoLine = noteRaw
    ? noteRaw.length > metaNoteMax
      ? isEs
        ? 'Ver notas del plan'
        : 'See plan notes'
      : noteRaw
    : '—';
  var durLine =
    '~' +
    weekMin +
    ' ' +
    (isEs ? 'min / semana' : 'min / week');
  var nDays = (r.days || []).length;
  var freqLine = nDays + ' ' + (isEs ? (nDays === 1 ? 'día / semana' : 'días / semana') : nDays === 1 ? 'day / week' : 'days / week');
  var lblAlumno = isEs ? 'Alumno' : 'Athlete';
  var lblObj = isEs ? 'Objetivo / notas' : 'Goal / notes';
  var lblDur = isEs ? 'Duración' : 'Duration';
  var lblFreq = isEs ? 'Frecuencia' : 'Frequency';
  var subDoc = isEs ? 'PLAN DE ENTRENAMIENTO' : 'TRAINING PLAN';
  var lblWarm = isEs ? 'ENTRADA EN CALOR' : 'WARM-UP';
  var lblMain = isEs ? 'BLOQUE PRINCIPAL' : 'MAIN BLOCK';
  var lblNotesCard = isEs ? 'Notas del plan' : 'Plan notes';
  var lblFooter = isEs ? 'Documento generado con IRON TRACK' : 'Generated with IRON TRACK';

  var rpeColors2 = { 6: '#22C55E', 7: '#22C55E', 8: '#60A5FA', 9: '#94A3B8', 10: '#2F6BFF' };
  var rowsPdf = enrichPdfRowsWithBlockCounts(rows);
  var parts = [];

  parts.push('<div class="itpdf-wrap">');

  /* —— Header —— */
  parts.push('<header class="itpdf-header">');
  parts.push('<div class="itpdf-header-left">');
  parts.push('<div class="itpdf-brand-row">');
  parts.push('<div class="itpdf-logo-slot">' + pdfHeaderLogoSvg(56) + '</div>');
  parts.push('<div class="itpdf-wordmark">');
  parts.push(
    '<div class="itpdf-wordmark-line"><span class="itpdf-w-iron">IRON</span><span class="itpdf-w-track">TRACK</span></div>'
  );
  parts.push('<div class="itpdf-subdoc">' + esc(subDoc) + '</div>');
  parts.push('</div></div>');
  parts.push('<div class="itpdf-header-rule" role="presentation"></div>');
  parts.push('</div>');

  parts.push('<aside class="itpdf-meta">');
  parts.push(
    '<div class="itpdf-meta-row">' +
      '<span class="itpdf-meta-ic">' +
      pdfIconUser() +
      '</span>' +
      '<div><div class="itpdf-meta-k">' +
      esc(lblAlumno) +
      '</div><div class="itpdf-meta-v">' +
      esc(alumnoLine) +
      '</div></div></div>'
  );
  parts.push(
    '<div class="itpdf-meta-row">' +
      '<span class="itpdf-meta-ic">' +
      pdfIconTarget() +
      '</span>' +
      '<div><div class="itpdf-meta-k">' +
      esc(lblObj) +
      '</div><div class="itpdf-meta-v">' +
      esc(objetivoLine) +
      '</div></div></div>'
  );
  parts.push(
    '<div class="itpdf-meta-row">' +
      '<span class="itpdf-meta-ic">' +
      pdfIconClock() +
      '</span>' +
      '<div><div class="itpdf-meta-k">' +
      esc(lblDur) +
      '</div><div class="itpdf-meta-v">' +
      esc(durLine) +
      '</div></div></div>'
  );
  parts.push(
    '<div class="itpdf-meta-row">' +
      '<span class="itpdf-meta-ic">' +
      pdfIconCalendar() +
      '</span>' +
      '<div><div class="itpdf-meta-k">' +
      esc(lblFreq) +
      '</div><div class="itpdf-meta-v">' +
      esc(freqLine) +
      '</div></div></div>'
  );
  parts.push('</aside>');
  parts.push('</header>');

  /* —— Título plan —— */
  parts.push('<section class="itpdf-hero">');
  parts.push('<div class="itpdf-hero-top">');
  parts.push('<h1 class="itpdf-plan-title">' + esc(r.name) + '</h1>');
  parts.push(
    '<div class="itpdf-plan-pill"><span class="itpdf-plan-pill-ic">' +
      pdfIconCalendar() +
      '</span><span>' +
      nDays +
      ' ' +
      (isEs ? (nDays === 1 ? 'día' : 'días') : nDays === 1 ? 'day' : 'days') +
      pdfWeekSpanText(r, isEs) +
      '</span></div>'
  );
  parts.push('</div>');
  parts.push(
    '<div class="itpdf-hero-meta">' +
      esc(r.created || '') +
      '</div>'
  );
  parts.push('</section>');

  if (noteRaw.length > metaNoteMax) {
    parts.push(
      '<section class="itpdf-note-card" aria-label="' +
        esc(lblNotesCard) +
        '">' +
        '<div class="itpdf-note-card-h">' +
        pdfIconDoc() +
        '<span>' +
        esc(lblNotesCard) +
        '</span></div>' +
        '<div class="itpdf-note-card-b">' +
        esc(noteRaw) +
        '</div></section>'
    );
  }

  var maxWeeks = 0;
  rowsPdf.forEach(function (row) {
    if (row.wks && row.wks.length > maxWeeks) maxWeeks = row.wks.length;
  });
  if (maxWeeks > 4) {
    parts.push('<div class="itpdf-swipe">' + esc(isEs ? 'Deslizá las tablas hacia los costados para ver todas las semanas. El PDF impreso las muestra completas.' : 'Swipe the tables sideways to see every week. The printed PDF shows them all.') + '</div>');
  }

  rowsPdf.forEach(function (row, ri) {
    var pdfRowKey = (r.id || 'rut') + '-pdf-' + ri + '-' + row.type + '-' + (row.ex?.id || row.exName || row.label || '');
    void pdfRowKey;
    if (row.type === 'day') {
      parts.push(
        '<div class="itpdf-day-title">' + esc(row.label) + '</div>'
      );
      return;
    }
    if (row.type === 'warmup-header') {
      var nw = typeof row._pdfBlockExCount === 'number' ? row._pdfBlockExCount : 0;
      parts.push(
        '<div class="itpdf-block-head itpdf-block-head--warm">' +
          '<span class="itpdf-block-head-line"></span>' +
          '<span class="itpdf-block-head-txt">' +
          esc(lblWarm) +
          '</span>' +
          '<span class="itpdf-block-head-sep"> · </span>' +
          '<span class="itpdf-block-head-count">' +
          esc(pdfExerciseCountLabel(nw, isEs)) +
          '</span></div>'
      );
      return;
    }
    if (row.type === 'warmup-ex') {
      parts.push('<article class="itpdf-card itpdf-card--warm">');
      parts.push(
        '<div class="itpdf-ex-head"><div class="itpdf-ex-name">' +
          esc(row.exName) +
          '</div>' + ((row.wks || []).length ? pdfMethodChip(row.ex, isEs) : '') + '</div>'
      );
      parts.push(pdfWeeksTableHtml(row.ex || {}, row.wks || [], isEs));
      parts.push('</article>');
      return;
    }
    if (row.type === 'main-header') {
      var nm = typeof row._pdfBlockExCount === 'number' ? row._pdfBlockExCount : 0;
      parts.push(
        '<div class="itpdf-block-head itpdf-block-head--main">' +
          '<span class="itpdf-block-head-line itpdf-block-head-line--main"></span>' +
          '<span class="itpdf-block-head-txt">' +
          esc(lblMain) +
          '</span>' +
          '<span class="itpdf-block-head-sep"> · </span>' +
          '<span class="itpdf-block-head-count">' +
          esc(pdfExerciseCountLabel(nm, isEs)) +
          '</span></div>'
      );
      return;
    }

    var exName = row.exName;
    var col = row.col;
    var ex = row.ex || {};
    var lastRpe = row.lastRpe;
    var info = row.info;
    var meta2 = [info && info.muscle ? String(info.muscle) : '', info && info.equip ? String(info.equip) : '']
      .filter(Boolean)
      .join(' · ');

    parts.push(
      '<article class="itpdf-card itpdf-card--ex" style="--ex-accent:' +
        esc(col) +
        '">' +
        '<div class="itpdf-ex-row">' +
        '<div class="itpdf-ex-main">' +
        '<div class="itpdf-ex-name">' +
        esc(exName) +
        '</div>' +
        (meta2 ? '<div class="itpdf-ex-meta2">' + esc(meta2) + '</div>' : '') +
        '</div>' +
        '<div class="itpdf-ex-badges">' + ((row.wks || []).length ? pdfMethodChip(ex, isEs) : '')
    );
    if (lastRpe) {
      var rc = rpeColors2[lastRpe] || PDF.neon;
      parts.push(
        '<span class="itpdf-chip itpdf-chip--rpe" style="border-color:' +
          esc(rc) +
          '66;color:' +
          esc(rc) +
          ';background:' +
          esc(rc) +
          '22">RPE ' +
          esc(lastRpe) +
          '</span>'
      );
    }
    parts.push('</div></div>');
    parts.push(pdfWeeksTableHtml(ex, row.wks || [], isEs));
    parts.push('</article>');
  });

  var usesBase = rowsPdf.some(function (row) {
    return (row.wks || []).some(function (w) { return w.s.inh || w.r.inh || w.kg.inh || w.pausa.inh; });
  });
  if (usesBase) {
    parts.push('<div class="itpdf-legend">' + esc(isEs ? 'Los valores en gris provienen de la configuración base del ejercicio (la semana no define ese dato).' : 'Grey values come from the exercise base setup (the week does not define that value).') + '</div>');
  }
  parts.push('<footer class="itpdf-footer">' + esc(lblFooter) + '</footer>');
  parts.push('</div>');
  void textMain;
  void bgCard;
  void border;
  void darkMode;
  void textMuted;
  return parts.join('');
}

function buildPdfStylesheet() {
  return [
    '*{box-sizing:border-box;margin:0;padding:0}',
    'body{background:' + PDF.bg + ';color:' + PDF.text + ';font-family:DM Sans,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;padding:20px 18px 28px;font-size:13px;line-height:1.45;-webkit-print-color-adjust:exact;print-color-adjust:exact}',
    '.itpdf-wrap{max-width:820px;margin:0 auto}',
    '.itpdf-header{display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:20px 24px;margin-bottom:22px}',
    '.itpdf-header-left{flex:1;min-width:220px}',
    '.itpdf-brand-row{display:flex;align-items:center;gap:14px}',
    '.itpdf-logo-slot{flex-shrink:0;display:flex;align-items:center;justify-content:center}',
    '.itpdf-wordmark{display:flex;flex-direction:column;gap:4px}',
    '.itpdf-wordmark-line{font-family:Barlow Condensed,DM Sans,sans-serif;font-size:28px;font-weight:800;letter-spacing:0.12em;line-height:1}',
    '.itpdf-w-iron{color:' + PDF.text + '}',
    '.itpdf-w-track{color:' + PDF.neon + ';text-shadow:0 0 18px ' + PDF.glow + '}',
    '.itpdf-subdoc{font-size:11px;font-weight:600;letter-spacing:0.28em;color:' + PDF.muted + '}',
    '.itpdf-header-rule{height:1px;margin-top:14px;background:' + PDF.borderSoft + ';box-shadow:0 0 12px ' + PDF.glow + ';border-radius:1px}',
    '.itpdf-meta{width:100%;max-width:280px;background:' + PDF.panel + ';border:1px solid ' + PDF.border + ';border-radius:14px;padding:12px 14px;display:flex;flex-direction:column;gap:10px;box-shadow:0 8px 24px rgba(0,0,0,0.35)}',
    '.itpdf-meta-row{display:flex;gap:10px;align-items:flex-start}',
    '.itpdf-meta-ic{flex-shrink:0;padding-top:2px;opacity:0.9}',
    '.itpdf-meta-k{font-size:10px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:' + PDF.muted + '}',
    '.itpdf-meta-v{font-size:12.5px;font-weight:600;color:' + PDF.text + ';margin-top:2px;word-break:break-word}',
    '.itpdf-hero{background:' + PDF.panel2 + ';border:1px solid ' + PDF.border + ';border-radius:16px;padding:18px 18px 16px;margin-bottom:18px;box-shadow:0 4px 20px rgba(0,0,0,0.25)}',
    '.itpdf-hero-top{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:12px}',
    '.itpdf-plan-title{font-family:Barlow Condensed,DM Sans,sans-serif;font-size:clamp(22px,4vw,32px);font-weight:800;letter-spacing:0.04em;color:' + PDF.text + ';line-height:1.15}',
    '.itpdf-plan-pill{display:inline-flex;align-items:center;gap:8px;padding:6px 12px;border-radius:999px;border:1px solid ' + PDF.border + ';background:rgba(47,107,255,0.08);font-size:12px;font-weight:700;color:' + PDF.muted + '}',
    '.itpdf-plan-pill-ic{display:flex;opacity:0.85}',
    '.itpdf-hero-meta{margin-top:10px;font-size:12px;color:' + PDF.muted + ';font-weight:500}',
    '.itpdf-note-card{margin-bottom:18px;padding:14px 16px;border-radius:14px;background:' + PDF.panel + ';border:1px solid ' + PDF.border + ';box-shadow:0 0 0 1px rgba(47,107,255,0.06) inset}',
    '.itpdf-note-card-h{display:flex;align-items:center;gap:8px;font-size:11px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:' + PDF.text + ';margin-bottom:8px}',
    '.itpdf-note-card-b{font-size:13px;color:' + PDF.muted + ';white-space:pre-wrap;word-break:break-word}',
    '.itpdf-day-title{font-family:Barlow Condensed,DM Sans,sans-serif;font-size:19px;font-weight:800;letter-spacing:0.12em;color:' + PDF.text + ';margin:22px 0 12px;padding-bottom:8px;border-bottom:1px solid ' + PDF.borderSoft + '}',
    '.itpdf-block-head{display:flex;align-items:center;flex-wrap:wrap;gap:8px 6px;margin:16px 0 11px;padding:10px 14px;border-radius:10px;background:rgba(47,107,255,0.06);border:1px solid ' + PDF.border + '}',
    '.itpdf-block-head--warm{border-color:rgba(148,163,184,0.2)}',
    '.itpdf-block-head-line{width:3px;height:16px;border-radius:2px;background:' + PDF.muted + ';flex-shrink:0}',
    '.itpdf-block-head-line--main{background:' + PDF.neon + '}',
    '.itpdf-block-head-txt{font-size:13px;font-weight:800;letter-spacing:0.14em;color:' + PDF.text + ';text-transform:uppercase}',
    '.itpdf-block-head-sep{color:rgba(248,250,252,0.35);font-size:13px;font-weight:700}',
    '.itpdf-block-head-count{font-size:12.5px;font-weight:700;letter-spacing:0.02em;color:#93C5FD}',
    '.itpdf-card{background:' + PDF.panel2 + ';border:1px solid ' + PDF.border + ';border-radius:14px;padding:12px 14px;margin-bottom:10px;box-shadow:0 2px 12px rgba(0,0,0,0.2)}',
    '.itpdf-card--warm{border-color:rgba(148,163,184,0.22)}',
    '.itpdf-card--ex{border-color:rgba(80,140,255,0.22);padding-left:16px}',
    '.itpdf-ex-row{display:flex;align-items:flex-start;gap:10px;margin-bottom:10px}',
    '.itpdf-ex-main{flex:1;min-width:0}',
    '.itpdf-ex-name{font-size:17px;font-weight:800;color:' + PDF.text + ';letter-spacing:0.02em}',
    '.itpdf-ex-meta2{font-size:12px;color:' + PDF.muted + ';margin-top:4px;font-weight:500}',
    '.itpdf-ex-badges{display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end;align-items:flex-start;flex-shrink:0;max-width:42%}',
    '.itpdf-chip{display:inline-block;font-size:10px;font-weight:700;letter-spacing:0.04em;padding:3px 8px;border-radius:999px;border:1px solid ' + PDF.border + ';background:rgba(5,8,22,0.65);color:' + PDF.text + '}',
    '.itpdf-chip--muted{color:' + PDF.muted + ';font-weight:600}',
    '.itpdf-chip--rpe{font-weight:800}',
    '.itpdf-ex-head{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px}',
    '.itpdf-tbl{width:100%;table-layout:fixed;border-collapse:separate;border-spacing:0;margin-top:8px;border:1px solid ' + PDF.border + ';border-radius:10px;overflow:hidden;background:rgba(5,8,22,0.55)}',
    '.itpdf-tbl+.itpdf-tbl{margin-top:6px}',
    '.itpdf-col-lbl{width:58px}',
    '.itpdf-th{font-size:10.5px;font-weight:800;letter-spacing:0.06em;color:' + PDF.muted + ';text-align:center;padding:5px 2px;border-bottom:1px solid ' + PDF.border + ';white-space:nowrap}',
    '.itpdf-th--active{background:linear-gradient(180deg,rgba(47,107,255,0.95),rgba(30,69,180,0.98));color:' + PDF.text + '}',
    '.itpdf-rl{font-size:10.5px;font-weight:800;letter-spacing:0.05em;text-transform:uppercase;color:' + PDF.muted + ';text-align:left;padding:5px 8px;border-right:1px solid ' + PDF.border + ';white-space:nowrap}',
    '.itpdf-tr--prog .itpdf-rl{color:#93C5FD}',
    '.itpdf-tr--prog .itpdf-c{background:rgba(47,107,255,0.14)}',
    '.itpdf-c{font-size:13.5px;font-weight:700;color:' + PDF.text + ';text-align:center;padding:5px 3px;border-bottom:1px solid rgba(255,255,255,0.06);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}',
    '.itpdf-tr:last-child .itpdf-c,.itpdf-tr:last-child .itpdf-rl{border-bottom:0}',
    '.itpdf-c--inh{color:' + PDF.muted + ';font-weight:600}',
    '.itpdf-c--empty{color:rgba(148,163,184,0.55);font-weight:500}',
    '.itpdf-chip--method{color:#93C5FD;border-color:rgba(147,197,253,0.35)}',
    '.itpdf-basecap{font-size:11px;color:' + PDF.muted + ';margin-top:5px}',
    '.itpdf-tbl--base .itpdf-c{border-bottom:0}',
    '.itpdf-swipe{display:none;font-size:11.5px;color:#93C5FD;background:rgba(47,107,255,0.1);border:1px solid ' + PDF.border + ';border-radius:10px;padding:8px 12px;margin-bottom:12px}',
    '.itpdf-legend{font-size:11px;color:' + PDF.muted + ';margin-top:14px;text-align:center}',
    '.itpdf-notes{margin-top:8px;display:grid;gap:4px}',
    '.itpdf-note{display:flex;gap:8px;align-items:flex-start;font-size:12px;line-height:1.35}',
    '.itpdf-note-wk{flex-shrink:0;font-size:10.5px;font-weight:800;letter-spacing:0.06em;color:#93C5FD;background:rgba(47,107,255,0.12);border-radius:6px;padding:2px 6px}',
    '.itpdf-note-t{color:' + PDF.muted + ';white-space:pre-wrap;overflow-wrap:anywhere;min-width:0}',
    '.itpdf-footer{text-align:center;color:' + PDF.muted + ';font-size:10px;font-weight:600;letter-spacing:0.14em;text-transform:uppercase;margin-top:26px;padding-top:14px;border-top:1px solid ' + PDF.borderSoft + '}',
    '.itpdf-card,.itpdf-note-card,.itpdf-hero{break-inside:avoid;page-break-inside:avoid}',
    '.itpdf-day-title,.itpdf-block-head{break-after:avoid;page-break-after:avoid}',
    '.itpdf-tbl{break-inside:avoid;page-break-inside:avoid}',
    '@media print{@page{margin:8mm;size:A4}body{padding:0}.itpdf-wrap{max-width:none}}',
    '@media screen and (max-width:620px){.itpdf-swipe{display:block}.itpdf-card{overflow-x:auto}.itpdf-tbl{min-width:calc(58px + var(--cols,8) * 46px)}}',
    '@media (max-width:520px){.itpdf-meta{max-width:100%}.itpdf-ex-badges{max-width:100%;justify-content:flex-start}}',
  ].join('');
}

/**
 * Barra de acciones SOLO en pantalla (oculta al imprimir: el PDF queda igual): botón «Guardar como PDF / Imprimir» que llama a print() desde
 * un toque (Safari de iPhone puede ignorar el print() automático al cargar, que no nace de un toque) y cómo guardar o compartir en cada equipo.
 */
function buildPdfScreenToolbar(es) {
  var css =
    '<style>' +
    '.itpdf-acciones{position:sticky;top:0;z-index:5;display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin:0 auto 14px;max-width:820px;' +
    'padding:10px 12px;padding-top:calc(10px + env(safe-area-inset-top,0px));background:rgba(5,8,22,0.96);border:1px solid ' + PDF.border + ';border-radius:12px}' +
    '.itpdf-acciones button{min-height:44px;padding:0 16px;border-radius:10px;border:1px solid ' + PDF.neon + ';background:' + PDF.neon + ';color:#fff;' +
    'font:800 15px/1 \'DM Sans\',system-ui,sans-serif;cursor:pointer}' +
    '.itpdf-acciones p{flex:1 1 220px;margin:0;font:500 13px/1.4 \'DM Sans\',system-ui,sans-serif;color:' + PDF.muted + '}' +
    '@media print{.itpdf-acciones{display:none!important}}' +
    '</style>';
  return (
    css +
    '<div class="itpdf-acciones" role="region" aria-label="' + (es ? 'Guardar o compartir la rutina' : 'Save or share the routine') + '">' +
    '<button type="button" onclick="window.print()">' + (es ? 'Guardar como PDF / Imprimir' : 'Save as PDF / Print') + '</button>' +
    '<p>' +
    (es
      ? 'iPhone: tocá el botón y después Compartir → «Guardar en Archivos» o enviala. Android: elegí «Guardar como PDF» como impresora.'
      : 'iPhone: tap the button, then Share → “Save to Files” or send it. Android: choose “Save as PDF” as the printer.') +
    '</p></div>'
  );
}

/**
 * Documento HTML completo e imprimible (A4). Función pura: no abre ventanas ni descarga nada.
 * opts.autoPrint (default true) agrega window.print() al cargar, como el exportador original.
 * opts.toolbar (default = autoPrint) agrega la barra «Guardar como PDF / Imprimir», visible solo en pantalla.
 */
export function buildRoutinePdfDocumentHtml(r, rows, es, theme, opts) {
  var t = theme || {};
  var currentWeek = typeof t.currentWeek === 'number' ? t.currentWeek : 0;
  var autoPrint = !opts || opts.autoPrint !== false;
  var toolbar = opts && typeof opts.toolbar === 'boolean' ? opts.toolbar : autoPrint;
  var inner = buildRoutinePdfInnerHtml(r, rows, t.textMain, t.bgCard, t.border, t.darkMode, t.textMuted, es, currentWeek);
  var fontLink =
    '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>' +
    '<link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@700;800&family=DM+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">';
  return (
    '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>' +
    esc(r.name) +
    ' · Iron Track</title>' +
    fontLink +
    '<style>' +
    buildPdfStylesheet() +
    '</style></head><body>' +
    (toolbar ? buildPdfScreenToolbar(es) : '') +
    inner +
    (autoPrint ? '<scr' + 'ipt>window.onload=function(){window.print();}</' + 'ipt>' : '') +
    '</body></html>'
  );
}

/**
 * Genera el .html imprimible y lo abre en pestaña (mobile) o descarga (desktop), misma lógica que el antiguo panel PDF en App.
 */
export function exportRoutinePdfHtml(r, rows, es, toast2, theme) {
  var fullHtml = buildRoutinePdfDocumentHtml(r, rows, es, theme, { autoPrint: true });
  var blob = new Blob([fullHtml], { type: 'text/html' });
  var url = URL.createObjectURL(blob);
  var baseName = 'IronTrack-' + String(r.name).replace(/\s+/g, '-') + '.html';
  if (ironTrackPreferPdfOpenInNewTab()) {
    // Sin 'noopener'/'noreferrer' en los parametros: con ellos la especificacion de HTML hace que window.open devuelva SIEMPRE null, aunque
    // la pestaña se abra, y se disparaba el respaldo (descarga de un .html y el aviso falso «ventana emergente bloqueada»). La desvinculacion
    // que daba noopener se hace a mano: win.opener = null (el documento es un blob: generado por la app, sin contenido de terceros).
    var win = null;
    try {
      win = window.open(url, '_blank');
    } catch (e) {
      win = null;
    }
    if (win) {
      try {
        win.opener = null;
      } catch (e) {}
      toast2(
        es
          ? 'Abierto en una pestaña. Ahí podés imprimir o compartir sin tapar la app.'
          : 'Opened in a new tab — print or share from there without covering the app.'
      );
      setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 120000);
    } else {
      var aPop = document.createElement('a');
      aPop.href = url;
      aPop.download = baseName;
      aPop.rel = 'noopener noreferrer';
      document.body.appendChild(aPop);
      aPop.click();
      aPop.remove();
      setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 3000);
      toast2(es ? 'Descarga iniciada (ventana emergente bloqueada).' : 'Download started (popup blocked).');
    }
  } else {
    var a = document.createElement('a');
    a.href = url;
    a.download = baseName;
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast2('Archivo descargado - abrilo y se imprime solo');
  }
}
