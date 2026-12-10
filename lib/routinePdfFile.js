/**
 * PDF REAL de la rutina, generado 100 % en el dispositivo (sin bibliotecas, sin red, sin captura de pantalla).
 *
 * - Texto vectorial seleccionable con las fuentes estándar del PDF (Helvetica / Helvetica-Bold, WinAnsi):
 *   no se incrustan fuentes, así el archivo pesa poco y no hace falta descargar nada.
 * - Mismo contenido y misma identidad visual que el documento imprimible (lib/routinePdfExport.js): se arma con las
 *   mismas filas (buildRoutinePdfRows), con TODAS las semanas configuradas, bloques de 8 semanas como máximo por tabla.
 * - Paginación propia: una tarjeta de ejercicio nunca se corta entre páginas si entra en una página; si una sola
 *   tarjeta es más alta que una página, se corta solo entre tablas/notas, nunca dentro de una tabla.
 * - La generación es SÍNCRONA a propósito: así el «toque» del usuario sigue vigente para navigator.share en iPhone.
 *
 * Métricas de Helvetica/Helvetica-Bold (anchos por carácter WinAnsi): Adobe Core 14 AFM,
 * Copyright (c) 1985, 1987, 1989, 1990, 1997 Adobe Systems Incorporated. All Rights Reserved.
 * Adobe permite usar, copiar y distribuir estos archivos de métricas (ver la licencia de los AFM Core 14).
 */
import { fmtP } from './timeFormat.js';
import {
  PDF_MAX_WEEK_COLS,
  PDF_METHOD_LABEL,
  PDF_METHOD_ROW,
  splitWeekChunks,
  pdfPlanWeekSpan,
  estimateRoutineWeekMinutes,
  enrichPdfRowsWithBlockCounts,
  pdfExerciseCountLabel,
  ironTrackPreferPdfOpenInNewTab,
} from './routinePdfExport.js';

/* ───────────── Métricas (caracteres 32..255, WinAnsiEncoding) ───────────── */

var W_REG = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,350,556,350,222,556,333,1000,556,556,333,1000,667,333,1000,350,611,350,350,222,222,333,333,350,556,1000,333,1000,500,333,944,350,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500];
var W_BOLD = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,350,556,350,278,556,500,1000,556,556,333,1000,667,333,1000,350,611,350,350,278,278,500,500,350,556,1000,333,1000,556,333,944,350,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556];

/* Unicode → WinAnsi para 0x80..0x9F (el resto de Latin-1 coincide). */
var WIN_ANSI_EXTRA = {
  0x20ac: 0x80, 0x201a: 0x82, 0x0192: 0x83, 0x201e: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87, 0x02c6: 0x88,
  0x2030: 0x89, 0x0160: 0x8a, 0x2039: 0x8b, 0x0152: 0x8c, 0x017d: 0x8e, 0x2018: 0x91, 0x2019: 0x92, 0x201c: 0x93,
  0x201d: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x02dc: 0x98, 0x2122: 0x99, 0x0161: 0x9a, 0x203a: 0x9b,
  0x0153: 0x9c, 0x017e: 0x9e, 0x0178: 0x9f,
};
/* Equivalentes legibles para símbolos frecuentes que WinAnsi no tiene. */
var SUSTITUTOS = { '−': '-', '‐': '-', '‑': '-', '▸': '»', '≤': '<=', '≥': '>=', '→': '->', ' ': ' ', ' ': ' ', ' ': ' ' };

/** Texto → bytes WinAnsi (como string de códigos 0..255). Lo que no existe en WinAnsi se aproxima (sin tildes) o queda «?». */
export function toWinAnsi(str) {
  var s = String(str == null ? '' : str).replace(/\r\n?/g, '\n');
  var out = '';
  for (var i = 0; i < s.length; i++) {
    var ch = s.charAt(i);
    var c = s.charCodeAt(i);
    if (c === 10) { out += '\n'; continue; }
    if (c === 9) { out += ' '; continue; }
    if (c < 32 || c === 127) continue;
    if (c < 128 || (c >= 160 && c <= 255)) { out += String.fromCharCode(c === 160 ? 32 : c); continue; }
    if (WIN_ANSI_EXTRA[c]) { out += String.fromCharCode(WIN_ANSI_EXTRA[c]); continue; }
    if (SUSTITUTOS[ch]) { out += toWinAnsi(SUSTITUTOS[ch]); continue; }
    if (c >= 0xd800 && c <= 0xdbff) { i++; out += '?'; continue; } // emoji u otros fuera del BMP
    var base = ch.normalize ? ch.normalize('NFD').replace(/[̀-ͯ]/g, '') : '';
    var ok = base && base.charCodeAt(0) < 256 && base.charCodeAt(0) >= 32 ? base : '?';
    out += ok;
  }
  return out;
}

function charW(code, bold) {
  var t = bold ? W_BOLD : W_REG;
  var w = code >= 32 && code <= 255 ? t[code - 32] : 0;
  return w || (bold ? 556 : 556);
}

/** Ancho en puntos de un texto YA convertido a WinAnsi. */
function textWidth(ansi, size, bold, tc) {
  var w = 0;
  for (var i = 0; i < ansi.length; i++) w += charW(ansi.charCodeAt(i), bold);
  return (w * size) / 1000 + (tc || 0) * Math.max(0, ansi.length - 1);
}

/** Corta un texto (WinAnsi) en líneas que entran en maxW. Respeta saltos de línea; corta palabras demasiado largas. */
function wrapAnsi(ansi, size, bold, maxW, tc) {
  var lines = [];
  ansi.split('\n').forEach(function (para) {
    var words = para.split(' ');
    var cur = '';
    words.forEach(function (word) {
      var cand = cur === '' ? word : cur + ' ' + word;
      if (textWidth(cand, size, bold, tc) <= maxW) { cur = cand; return; }
      if (cur !== '') { lines.push(cur); cur = ''; }
      // palabra más larga que el ancho: se corta por caracteres
      while (textWidth(word, size, bold, tc) > maxW && word.length > 1) {
        var k = 1;
        while (k < word.length && textWidth(word.slice(0, k + 1), size, bold, tc) <= maxW) k++;
        lines.push(word.slice(0, k));
        word = word.slice(k);
      }
      cur = word;
    });
    lines.push(cur);
  });
  return lines;
}

/* ───────────── Colores (sólidos: el PDF no usa transparencias) ───────────── */

function hex(h) {
  var x = h.replace('#', '');
  return [parseInt(x.slice(0, 2), 16) / 255, parseInt(x.slice(2, 4), 16) / 255, parseInt(x.slice(4, 6), 16) / 255];
}
function mix(fg, alpha, bg) {
  var a = hex(fg), b = hex(bg);
  return [0, 1, 2].map(function (i) { return a[i] * alpha + b[i] * (1 - alpha); });
}
var C = {
  bg: hex('#050816'),
  panel: hex('#0A1020'),
  panel2: hex('#0B1224'),
  neon: hex('#2F6BFF'),
  neonDark: hex('#1E45B4'),
  text: hex('#F8FAFC'),
  muted: hex('#94A3B8'),
  light: hex('#93C5FD'),
  white: [1, 1, 1],
  logo: hex('#3B82F6'),
  logoHi: hex('#7CB2FF'),
};
C.border = mix('#508CFF', 0.22, '#0B1224');
C.borderWarm = mix('#94A3B8', 0.22, '#0B1224');
C.soft = mix('#FFFFFF', 0.08, '#050816');
C.tbl = mix('#050816', 0.55, '#0B1224');
C.tblLine = mix('#FFFFFF', 0.06, '#0A1122');
C.prog = mix('#2F6BFF', 0.14, '#0A1122');
C.blockBg = mix('#2F6BFF', 0.06, '#050816');
C.chipBg = mix('#050816', 0.65, '#0B1224');
C.noteTag = mix('#2F6BFF', 0.12, '#0B1224');
C.empty = mix('#94A3B8', 0.55, '#0A1122');
C.pill = mix('#2F6BFF', 0.08, '#0B1224');

function n(v) {
  var r = Math.round(v * 100) / 100;
  return String(r === 0 ? 0 : r);
}
function rgb(c) { return n(c[0]) + ' ' + n(c[1]) + ' ' + n(c[2]); }

/** Cadena literal PDF (solo ASCII imprimible; el resto en octal). */
function pdfLit(ansi) {
  var o = '(';
  for (var i = 0; i < ansi.length; i++) {
    var c = ansi.charCodeAt(i);
    if (c === 40 || c === 41 || c === 92) o += '\\' + ansi.charAt(i);
    else if (c < 32 || c > 126) o += '\\' + ('00' + c.toString(8)).slice(-3);
    else o += ansi.charAt(i);
  }
  return o + ')';
}

/* ───────────── Página ───────────── */

var PW = 595.28; // A4
var PH = 841.89;
var M = 28; // ~10 mm
var CW = PW - 2 * M;
var TOP = PH - M;
var BOTTOM = M + 22; // deja lugar al pie

function Doc() {
  this.pages = [];
  this.y = TOP;
}
Doc.prototype.add = function (s) { this.pages[this.pages.length - 1].push(s); };
Doc.prototype.newPage = function (runningTitle) {
  this.pages.push([]);
  this.add(rgb(C.bg) + ' rg 0 0 ' + n(PW) + ' ' + n(PH) + ' re f');
  this.y = TOP;
  if (runningTitle && this.pages.length > 1) {
    this.text(M, TOP - 8, runningTitle, 7.5, true, C.muted, 0.9);
    this.rect(M, TOP - 14, CW, 0.6, C.soft);
    this.y = TOP - 24;
  }
};
Doc.prototype.rect = function (x, y, w, h, fill) {
  this.add(rgb(fill) + ' rg ' + n(x) + ' ' + n(y) + ' ' + n(w) + ' ' + n(h) + ' re f');
};
/** Rectángulo redondeado (y = borde inferior). fill y/o stroke (array rgb o null). */
Doc.prototype.rrect = function (x, y, w, h, r, fill, stroke, lw) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  var k = 0.5523 * r;
  var p =
    n(x + r) + ' ' + n(y) + ' m ' +
    n(x + w - r) + ' ' + n(y) + ' l ' +
    n(x + w - r + k) + ' ' + n(y) + ' ' + n(x + w) + ' ' + n(y + r - k) + ' ' + n(x + w) + ' ' + n(y + r) + ' c ' +
    n(x + w) + ' ' + n(y + h - r) + ' l ' +
    n(x + w) + ' ' + n(y + h - r + k) + ' ' + n(x + w - r + k) + ' ' + n(y + h) + ' ' + n(x + w - r) + ' ' + n(y + h) + ' c ' +
    n(x + r) + ' ' + n(y + h) + ' l ' +
    n(x + r - k) + ' ' + n(y + h) + ' ' + n(x) + ' ' + n(y + h - r + k) + ' ' + n(x) + ' ' + n(y + h - r) + ' c ' +
    n(x) + ' ' + n(y + r) + ' l ' +
    n(x) + ' ' + n(y + r - k) + ' ' + n(x + r - k) + ' ' + n(y) + ' ' + n(x + r) + ' ' + n(y) + ' c h';
  var op = fill && stroke ? 'B' : fill ? 'f' : 'S';
  this.add(
    (fill ? rgb(fill) + ' rg ' : '') + (stroke ? rgb(stroke) + ' RG ' + n(lw || 0.75) + ' w ' : '') + p + ' ' + op
  );
};
/** Texto en (x, baseline). `s` es texto normal (se convierte a WinAnsi). */
Doc.prototype.text = function (x, y, s, size, bold, color, tc) {
  this.textAnsi(x, y, toWinAnsi(s), size, bold, color, tc);
};
Doc.prototype.textAnsi = function (x, y, ansi, size, bold, color, tc) {
  if (ansi === '') return;
  this.add(
    'BT /' + (bold ? 'F2' : 'F1') + ' ' + n(size) + ' Tf ' + n(tc || 0) + ' Tc ' + rgb(color) + ' rg 1 0 0 1 ' + n(x) + ' ' + n(y) + ' Tm ' + pdfLit(ansi) + ' Tj ET'
  );
};

/** Bloque de texto envuelto: devuelve {lines, h, draw(x, top)}. */
function para(s, size, bold, maxW, lh, tc) {
  var lines = wrapAnsi(toWinAnsi(s), size, bold, maxW, tc);
  var lineH = size * (lh || 1.3);
  return {
    lines: lines,
    h: lines.length * lineH,
    draw: function (doc, x, top, color, align, boxW) {
      lines.forEach(function (ln, i) {
        var bx = x;
        if (align === 'center') bx = x + (boxW - textWidth(ln, size, bold, tc)) / 2;
        else if (align === 'right') bx = x + boxW - textWidth(ln, size, bold, tc);
        doc.textAnsi(bx, top - i * lineH - size * 0.95 - (lineH - size) / 2 + size * 0.17, ln, size, bold, color, tc);
      });
    },
  };
}

function chipMeasure(label, size) {
  var a = toWinAnsi(label);
  return { a: a, w: textWidth(a, size, true, 0.25) + 12, h: size + 7 };
}
function drawChip(doc, x, top, ch, size, fg, border, bg) {
  doc.rrect(x, top - ch.h, ch.w, ch.h, ch.h / 2, bg, border, 0.7);
  doc.textAnsi(x + 6, top - ch.h + 3.9 + size * 0.12, ch.a, size, true, fg, 0.25);
}

/* ───────────── Contenido ───────────── */

function pauseText(v) {
  var t = v == null ? '' : String(v).trim();
  if (t === '') return '';
  return /^\d+$/.test(t) ? fmtP(t) : t;
}

var LBL_W = 50; // columna de etiquetas (Series/Reps/Kg/Pausa)
var CELL = 10; // tamaño de letra de los valores
var HEAD_H = 15;

/** Piezas de la tabla de semanas de un ejercicio (cada tabla de hasta 8 semanas es UNA pieza indivisible). */
function tablePieces(ex, wks, isEs, innerW) {
  var lblWk = isEs ? 'SEM' : 'WK';
  var vars = [
    { k: 's', l: isEs ? 'SERIES' : 'SETS', pause: false },
    { k: 'r', l: 'REPS', pause: false },
    { k: 'kg', l: 'KG', pause: false },
    { k: 'pausa', l: isEs ? 'PAUSA' : 'REST', pause: true },
  ];
  var progRow = PDF_METHOD_ROW[ex && ex.progresion] || '';
  var pieces = [];

  function cellOf(pick, isPause) {
    if (!pick || pick.v === '') return { t: '—', color: C.empty, bold: false };
    return { t: isPause ? pauseText(pick.v) : pick.v, color: pick.inh ? C.muted : C.text, bold: !pick.inh };
  }

  if (!wks.length) {
    var base = { s: ex.sets, r: ex.reps, kg: ex.kg, pausa: ex.pause };
    var cw = innerW / 4;
    var cells = vars.map(function (v) {
      var val = base[v.k];
      var has = val !== undefined && val !== null && String(val).trim() !== '';
      var c = cellOf(has ? { v: String(val), inh: false } : null, v.pause);
      c.p = para(c.t, CELL, c.bold, cw - 6, 1.2);
      return c;
    });
    var rowH = Math.max.apply(null, cells.map(function (c) { return c.p.h; })) + 8;
    var cap = para(isEs ? 'Valores base (sin progresión semanal configurada)' : 'Base values (no weekly progression configured)', 7.5, false, innerW, 1.3);
    pieces.push({
      h: HEAD_H + rowH + 4 + cap.h + 6,
      draw: function (doc, x, top) {
        var th = HEAD_H + rowH;
        doc.rrect(x, top - th, innerW, th, 6, C.tbl, C.border, 0.7);
        vars.forEach(function (v, i) {
          var a = toWinAnsi(v.l);
          doc.textAnsi(x + i * cw + (cw - textWidth(a, 7.5, true, 0.4)) / 2, top - 10.5, a, 7.5, true, C.muted, 0.4);
        });
        doc.rect(x + 0.5, top - HEAD_H, innerW - 1, 0.6, C.border);
        cells.forEach(function (c, i) {
          c.p.draw(doc, x + i * cw + 3, top - HEAD_H - (rowH - c.p.h) / 2, c.color, 'center', cw - 6);
        });
        cap.draw(doc, x, top - th - 4, C.muted);
      },
    });
    return pieces;
  }

  var chunks = splitWeekChunks(wks.length, PDF_MAX_WEEK_COLS);
  chunks.forEach(function (ch) {
    var span = ch[1] - ch[0];
    var colW = (innerW - LBL_W) / span;
    var rows = vars.map(function (v) {
      var cs = [];
      for (var wi = ch[0]; wi < ch[1]; wi++) {
        var c = cellOf(wks[wi][v.k], v.pause);
        c.p = para(c.t, CELL, c.bold, colW - 4, 1.15);
        cs.push(c);
      }
      var h = Math.max(16, Math.max.apply(null, cs.map(function (c) { return c.p.h; })) + 6);
      return { v: v, cs: cs, h: h };
    });
    var th = HEAD_H + rows.reduce(function (a, r) { return a + r.h; }, 0);
    pieces.push({
      h: th + 5,
      draw: function (doc, x, top) {
        doc.rrect(x, top - th, innerW, th, 6, C.tbl, C.border, 0.7);
        for (var wi = ch[0]; wi < ch[1]; wi++) {
          var cx = x + LBL_W + (wi - ch[0]) * colW;
          var w = wks[wi];
          var lab = toWinAnsi((w.active ? '» ' : '') + lblWk + ' ' + (wi + 1));
          if (w.active) doc.rect(cx + 0.6, top - HEAD_H + 0.6, colW - 1.2, HEAD_H - 1.2, C.neon);
          doc.textAnsi(cx + (colW - textWidth(lab, 7.5, true, 0.3)) / 2, top - 10.5, lab, 7.5, true, w.active ? C.white : C.muted, 0.3);
        }
        doc.rect(x + 0.5, top - HEAD_H, innerW - 1, 0.6, C.border);
        var ry = top - HEAD_H;
        rows.forEach(function (row, ri) {
          var prog = progRow === row.v.k;
          if (prog) doc.rect(x + LBL_W, ry - row.h + (ri === rows.length - 1 ? 0.8 : 0), innerW - LBL_W - 0.8, row.h - (ri === rows.length - 1 ? 0.8 : 0), C.prog);
          var la = toWinAnsi(row.v.l);
          doc.textAnsi(x + 7, ry - row.h / 2 - 2.6, la, 7.5, true, prog ? C.light : C.muted, 0.35);
          row.cs.forEach(function (c, ci) {
            var cx = x + LBL_W + ci * colW;
            c.p.draw(doc, cx + 2, ry - (row.h - c.p.h) / 2, c.color, 'center', colW - 4);
          });
          if (ri < rows.length - 1) doc.rect(x + 0.6, ry - row.h, innerW - 1.2, 0.5, C.tblLine);
          ry -= row.h;
        });
        doc.rect(x + LBL_W, top - th + 0.6, 0.6, th - 1.2, C.border);
      },
    });
  });

  // Notas por semana, completas (cada nota es una pieza)
  wks.forEach(function (w, wi) {
    if (!w.note) return;
    var tag = chipMeasure(lblWk + ' ' + (wi + 1), 6.8);
    var body = para(w.note, 8.5, false, innerW - tag.w - 6, 1.32);
    var h = Math.max(tag.h, body.h) + 3;
    pieces.push({
      h: h,
      draw: function (doc, x, top) {
        doc.rrect(x, top - tag.h, tag.w, tag.h, 3, C.noteTag, null);
        doc.textAnsi(x + 6, top - tag.h + 3.9 + 0.8, tag.a, 6.8, true, C.light, 0.25);
        body.draw(doc, x + tag.w + 6, top + 0.5, C.muted);
      },
    });
  });
  return pieces;
}

/** Tarjeta de ejercicio: { pieces, padTop, padBottom, warm, accent } */
function exerciseCard(row, isEs, rpeColors) {
  var warm = row.type === 'warmup-ex';
  var ex = row.ex || {};
  var wks = row.wks || [];
  var padX = warm ? 11 : 13;
  var innerW = CW - padX * 2 - (warm ? 0 : 2);
  var chips = [];
  var mLabel = PDF_METHOD_LABEL[ex.progresion];
  if (mLabel && wks.length) {
    chips.push({ m: chipMeasure((isEs ? 'Progresión: ' : 'Progression: ') + mLabel, 7), fg: C.light, border: mix('#93C5FD', 0.35, '#0B1224') });
  }
  if (!warm && row.lastRpe) {
    var rc = rpeColors[row.lastRpe] || '#2F6BFF';
    chips.push({ m: chipMeasure('RPE ' + row.lastRpe, 7), fg: hex(rc), border: mix(rc, 0.4, '#0B1224'), bg: mix(rc, 0.13, '#0B1224') });
  }
  var chipsW = chips.reduce(function (a, c) { return a + c.m.w + 5; }, 0);
  var chipsRight = chips.length && chipsW <= innerW * 0.42;
  var nameW = chipsRight ? innerW - chipsW - 6 : innerW;
  var info = row.info;
  var meta2 = warm ? '' : [info && info.muscle ? String(info.muscle) : '', info && info.equip ? String(info.equip) : ''].filter(Boolean).join(' · ');
  var name = para(row.exName || '', warm ? 11.5 : 12.5, true, nameW, 1.22, 0.15);
  var meta = meta2 ? para(meta2, 8.5, false, nameW, 1.3) : null;
  var chipRowH = chips.length && !chipsRight ? chips[0].m.h + 5 : 0;
  var headH = Math.max(name.h + (meta ? meta.h + 2 : 0), chipsRight ? chips[0].m.h : 0) + chipRowH + 6;
  var pieces = [
    {
      h: headH,
      draw: function (doc, x, top) {
        name.draw(doc, x, top, C.text);
        if (meta) meta.draw(doc, x, top - name.h - 2, C.muted);
        var cx = chipsRight ? x + innerW - chipsW + 5 : x;
        var cy = chipsRight ? top : top - name.h - (meta ? meta.h + 2 : 0) - 4;
        chips.forEach(function (c) {
          drawChip(doc, cx, cy, c.m, 7, c.fg, c.border, c.bg || C.chipBg);
          cx += c.m.w + 5;
        });
      },
    },
  ].concat(tablePieces(ex, wks, isEs, innerW));
  return {
    pieces: pieces,
    padX: padX,
    padTop: 10,
    padBottom: 8,
    warm: warm,
    accent: warm ? null : hex(row.col || '#2563EB'),
    h: 18 + pieces.reduce(function (a, p) { return a + p.h; }, 0),
  };
}

function drawCardBg(doc, card, top, h) {
  doc.rrect(M, top - h, CW, h, 10, C.panel2, card.warm ? C.borderWarm : C.border, 0.75);
  if (card.accent) doc.rrect(M + 4, top - h + 8, 2.6, h - 16, 1.3, card.accent, null);
}

/** Dibuja una tarjeta con paginación: entera si entra; si no, en la página siguiente; si es más alta que una página, se corta entre piezas. */
function placeCard(doc, card, title) {
  var avail = doc.y - BOTTOM;
  var fullPage = TOP - 24 - BOTTOM;
  if (card.h > avail && card.h <= fullPage) doc.newPage(title);
  if (card.h <= doc.y - BOTTOM) {
    var top = doc.y;
    drawCardBg(doc, card, top, card.h);
    var y = top - card.padTop;
    var xin = M + card.padX + (card.warm ? 0 : 2);
    card.pieces.forEach(function (p) { p.draw(doc, xin, y); y -= p.h; });
    doc.y = top - card.h - 8;
    return;
  }
  // Tarjeta más alta que una página: tramos con su propio fondo, sin cortar ninguna pieza.
  var i = 0;
  while (i < card.pieces.length) {
    if (card.pieces[i].h + 18 > doc.y - BOTTOM) doc.newPage(title);
    var segTop = doc.y;
    var used = card.padTop;
    var j = i;
    while (j < card.pieces.length && used + card.pieces[j].h + card.padBottom <= segTop - BOTTOM) { used += card.pieces[j].h; j++; }
    if (j === i) j = i + 1; // pieza más alta que una página entera (no debería ocurrir): se dibuja igual
    var segH = used + card.padBottom;
    drawCardBg(doc, card, segTop, segH);
    var yy = segTop - card.padTop;
    var xi = M + card.padX + (card.warm ? 0 : 2);
    for (var k = i; k < j; k++) { card.pieces[k].draw(doc, xi, yy); yy -= card.pieces[k].h; }
    doc.y = segTop - segH - 8;
    i = j;
  }
}

/**
 * Genera el PDF (Uint8Array). Función pura: no toca el DOM ni la red.
 * opts: { currentWeek, createdAt (Date, para metadatos) }.
 */
export function buildRoutinePdfBytes(r, rows, es, opts) {
  var o = opts || {};
  var isEs = !!es;
  var cw = typeof o.currentWeek === 'number' && o.currentWeek >= 0 ? o.currentWeek : 0;
  var rowsPdf = enrichPdfRowsWithBlockCounts(rows || []);
  var doc = new Doc();
  var title = 'IRON TRACK  ·  ' + String(r.name || '');
  doc.newPage(title);

  /* —— Encabezado —— */
  var top = doc.y;
  var lg = 40;
  doc.rrect(M, top - lg, lg, lg, 10, C.logo, null);
  doc.rrect(M, top - lg * 0.42, lg, lg * 0.42, 10, C.logoHi, null);
  doc.rect(M, top - lg * 0.42, lg, lg * 0.12, C.logo);
  doc.rrect(M + 6.3, top - 28.1, 6.3, 16.2, 2, C.white, null);
  doc.rrect(M + 15.3, top - 22.8, 9.4, 5.6, 2.5, C.white, null);
  doc.rrect(M + 27.4, top - 28.1, 6.3, 16.2, 2, C.white, null);
  var wx = M + lg + 12;
  doc.text(wx, top - 21, 'IRON', 22, true, C.text, 2.6);
  var ironW = textWidth('IRON', 22, true, 2.6) + 2.6 + 4;
  doc.text(wx + ironW, top - 21, 'TRACK', 22, true, C.neon, 2.6);
  doc.text(wx, top - 35, isEs ? 'PLAN DE ENTRENAMIENTO' : 'TRAINING PLAN', 7.5, true, C.muted, 2);

  var nDays = (r.days || []).length;
  var weekMin = estimateRoutineWeekMinutes(r, cw);
  var noteRaw = (r.note && String(r.note).trim()) || '';
  var metaNoteMax = 56;
  var metaRows = [
    [isEs ? 'ALUMNO' : 'ATHLETE', (r.alumno && String(r.alumno).trim()) || '—'],
    [isEs ? 'OBJETIVO / NOTAS' : 'GOAL / NOTES', noteRaw ? (noteRaw.length > metaNoteMax ? (isEs ? 'Ver notas del plan' : 'See plan notes') : noteRaw) : '—'],
    [isEs ? 'DURACIÓN' : 'DURATION', '~' + weekMin + ' ' + (isEs ? 'min / semana' : 'min / week')],
    [isEs ? 'FRECUENCIA' : 'FREQUENCY', nDays + ' ' + (isEs ? (nDays === 1 ? 'día / semana' : 'días / semana') : nDays === 1 ? 'day / week' : 'days / week')],
  ];
  var metaW = 196;
  var metaX = PW - M - metaW;
  var metaP = metaRows.map(function (mr) { return { k: mr[0], v: para(mr[1], 9, true, metaW - 24, 1.25) }; });
  var metaH = 16 + metaP.reduce(function (a, m) { return a + 9 + m.v.h + 6; }, 0) - 6;
  doc.rrect(metaX, top - metaH, metaW, metaH, 10, C.panel, C.border, 0.75);
  var my = top - 8;
  metaP.forEach(function (m) {
    doc.rect(metaX + 12, my - 6.5, 3, 3, C.neon);
    doc.text(metaX + 20, my - 6.5, m.k, 6.3, true, C.muted, 0.9);
    m.v.draw(doc, metaX + 20, my - 9, C.text);
    my -= 9 + m.v.h + 6;
  });
  var leftBottom = top - 48;
  doc.rect(M, leftBottom, metaX - M - 16, 0.7, C.soft);
  doc.rect(M, leftBottom, 60, 0.9, C.neon);
  doc.y = Math.min(leftBottom, top - metaH) - 14;

  /* —— Título del plan —— */
  var sp = pdfPlanWeekSpan(r);
  var pillTxt = nDays + ' ' + (isEs ? (nDays === 1 ? 'día' : 'días') : nDays === 1 ? 'day' : 'days') +
    (sp.max ? ' · ' + (sp.min === sp.max ? String(sp.max) : sp.min + '–' + sp.max) + ' ' + (isEs ? 'semanas' : 'weeks') : '');
  var pill = chipMeasure(pillTxt, 8.5);
  pill.w += 6;
  var heroTitle = para(r.name || '', 20, true, CW - 28 - pill.w - 12, 1.15, 0.6);
  var created = r.created ? String(r.created) : '';
  var heroH = 14 + Math.max(heroTitle.h, pill.h) + (created ? 16 : 0) + 12;
  var hy = doc.y;
  doc.rrect(M, hy - heroH, CW, heroH, 12, C.panel2, C.border, 0.75);
  heroTitle.draw(doc, M + 14, hy - 14, C.text);
  doc.rrect(PW - M - 14 - pill.w, hy - 14 - pill.h, pill.w, pill.h, pill.h / 2, C.pill, C.border, 0.7);
  doc.textAnsi(PW - M - 14 - pill.w + 9, hy - 14 - pill.h + 3.9 + 1, pill.a, 8.5, true, C.muted, 0.25);
  if (created) doc.text(M + 14, hy - 14 - Math.max(heroTitle.h, pill.h) - 11, created, 8.5, false, C.muted, 0);
  doc.y = hy - heroH - 12;

  /* —— Notas del plan (si son largas) —— */
  if (noteRaw.length > metaNoteMax) {
    var nb = para(noteRaw, 9.5, false, CW - 28, 1.4);
    var noteH = 12 + 12 + nb.h + 12;
    if (noteH > doc.y - BOTTOM && noteH <= TOP - 24 - BOTTOM) doc.newPage(title);
    var ny = doc.y;
    doc.rrect(M, ny - noteH, CW, noteH, 10, C.panel, C.border, 0.75);
    doc.text(M + 14, ny - 19, isEs ? 'NOTAS DEL PLAN' : 'PLAN NOTES', 8, true, C.text, 1.1);
    nb.draw(doc, M + 14, ny - 26, C.muted);
    doc.y = ny - noteH - 12;
  }

  /* —— Días, bloques y ejercicios —— */
  var rpeColors = { 6: '#22C55E', 7: '#22C55E', 8: '#60A5FA', 9: '#94A3B8', 10: '#2F6BFF' };
  var cards = rowsPdf.map(function (row) { return row.type === 'ex' || row.type === 'warmup-ex' ? exerciseCard(row, isEs, rpeColors) : null; });

  // Altura que debe acompañar a un título (título + primera tarjeta o su primera pieza): nunca un título solo al pie.
  function nextNeed(i) {
    for (var j = i + 1; j < rowsPdf.length; j++) {
      if (cards[j]) {
        // Si la tarjeta entra en una página, placeCard la mueve entera: el título tiene que ir con ella completa.
        if (cards[j].h <= TOP - 24 - BOTTOM) return cards[j].h;
        return 18 + cards[j].pieces[0].h + (cards[j].pieces[1] ? cards[j].pieces[1].h : 0);
      }
      if (rowsPdf[j].type === 'day') return 0;
    }
    return 0;
  }

  rowsPdf.forEach(function (row, i) {
    if (row.type === 'day') {
      var dayH = 34;
      if (doc.y - BOTTOM < dayH + 30 + nextNeed(i)) doc.newPage(title);
      var atTop = doc.y >= TOP - 24;
      var dy = doc.y - (atTop ? 0 : 8);
      doc.text(M, dy - 16, row.label, 15, true, C.text, 0.9);
      doc.rect(M, dy - 24, CW, 0.7, C.soft);
      doc.y = dy - 32;
      return;
    }
    if (row.type === 'warmup-header' || row.type === 'main-header') {
      var main = row.type === 'main-header';
      var bh = 22;
      if (doc.y - BOTTOM < bh + 10 + nextNeed(i)) doc.newPage(title);
      var by = doc.y - 2;
      doc.rrect(M, by - bh, CW, bh, 7, C.blockBg, main ? C.border : C.borderWarm, 0.7);
      doc.rrect(M + 10, by - bh + 5.5, 2.6, 11, 1.2, main ? C.neon : C.muted, null);
      var lbl = toWinAnsi(main ? (isEs ? 'BLOQUE PRINCIPAL' : 'MAIN BLOCK') : (isEs ? 'ENTRADA EN CALOR' : 'WARM-UP'));
      doc.textAnsi(M + 19, by - 14.6, lbl, 9, true, C.text, 0.6);
      var lx = M + 19 + textWidth(lbl, 9, true, 0.6) + 5;
      doc.textAnsi(lx, by - 14.6, toWinAnsi('·'), 9, true, C.muted, 0);
      doc.text(lx + 8, by - 14.6, pdfExerciseCountLabel(typeof row._pdfBlockExCount === 'number' ? row._pdfBlockExCount : 0, isEs), 8.5, true, C.light, 0.1);
      doc.y = by - bh - 9;
      return;
    }
    if (cards[i]) placeCard(doc, cards[i], title);
  });

  /* —— Leyenda —— */
  var usesBase = rowsPdf.some(function (row) {
    return (row.wks || []).some(function (w) { return w.s.inh || w.r.inh || w.kg.inh || w.pausa.inh; });
  });
  if (usesBase) {
    var lp = para(isEs ? 'Los valores en gris provienen de la configuración base del ejercicio (la semana no define ese dato).' : 'Grey values come from the exercise base setup (the week does not define that value).', 8, false, CW, 1.3);
    if (lp.h + 10 > doc.y - BOTTOM) doc.newPage(title);
    lp.draw(doc, M, doc.y - 4, C.muted, 'center', CW);
    doc.y -= lp.h + 8;
  }

  /* —— Pie en cada página (con número de página) —— */
  var total = doc.pages.length;
  doc.pages.forEach(function (ops, pi) {
    var save = doc.pages;
    doc.pages = [ops];
    doc.rect(M, M + 12, CW, 0.6, C.soft);
    doc.text(M, M + 2, isEs ? 'DOCUMENTO GENERADO CON IRON TRACK' : 'GENERATED WITH IRON TRACK', 6.8, true, C.muted, 1.2);
    var pg = toWinAnsi((isEs ? 'Página ' : 'Page ') + (pi + 1) + (isEs ? ' de ' : ' of ') + total);
    doc.textAnsi(PW - M - textWidth(pg, 7, false, 0), M + 2, pg, 7, false, C.muted, 0);
    doc.pages = save;
  });

  return assemblePdf(doc.pages, {
    title: String(r.name || 'Rutina') + ' · Iron Track',
    author: r.alumno ? String(r.alumno) : '',
    subject: isEs ? 'Plan de entrenamiento' : 'Training plan',
    date: o.createdAt instanceof Date ? o.createdAt : new Date(),
  });
}

/* ───────────── Serialización PDF 1.4 ───────────── */

function pdfTextString(s) {
  var str = String(s || '');
  if (/^[\x20-\x7e]*$/.test(str)) return pdfLit(str);
  var h = 'FEFF';
  for (var i = 0; i < str.length; i++) h += ('000' + str.charCodeAt(i).toString(16).toUpperCase()).slice(-4);
  return '<' + h + '>';
}
function pdfDate(d) {
  function p(x) { return (x < 10 ? '0' : '') + x; }
  return 'D:' + d.getUTCFullYear() + p(d.getUTCMonth() + 1) + p(d.getUTCDate()) + p(d.getUTCHours()) + p(d.getUTCMinutes()) + p(d.getUTCSeconds()) + 'Z';
}

function assemblePdf(pages, meta) {
  var objs = [];
  var nPages = pages.length;
  // 1 catálogo, 2 páginas, 3-4 fuentes, 5 info, luego (página, contenido) por cada página
  var kids = [];
  for (var i = 0; i < nPages; i++) kids.push(6 + i * 2 + ' 0 R');
  objs[1] = '<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /DisplayDocTitle true >> >>';
  objs[2] = '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + nPages + ' >>';
  objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
  objs[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
  objs[5] =
    '<< /Title ' + pdfTextString(meta.title) +
    (meta.author ? ' /Author ' + pdfTextString(meta.author) : '') +
    ' /Subject ' + pdfTextString(meta.subject) +
    ' /Creator (IRON TRACK) /Producer (IRON TRACK) /CreationDate (' + pdfDate(meta.date) + ') >>';
  pages.forEach(function (ops, pi) {
    var content = ops.join('\n');
    objs[6 + pi * 2] =
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + n(PW) + ' ' + n(PH) + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' + (7 + pi * 2) + ' 0 R >>';
    objs[7 + pi * 2] = '<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream';
  });
  var out = '%PDF-1.4\n%âãÏÓ\n';
  var offsets = [];
  for (var k = 1; k < objs.length; k++) {
    offsets[k] = out.length;
    out += k + ' 0 obj\n' + objs[k] + '\nendobj\n';
  }
  var xref = out.length;
  out += 'xref\n0 ' + objs.length + '\n0000000000 65535 f \n';
  for (var q = 1; q < objs.length; q++) out += ('0000000000' + offsets[q]).slice(-10) + ' 00000 n \n';
  out += 'trailer\n<< /Size ' + objs.length + ' /Root 1 0 R /Info 5 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
  var bytes = new Uint8Array(out.length);
  for (var b = 0; b < out.length; b++) bytes[b] = out.charCodeAt(b) & 255;
  return bytes;
}

/* ───────────── Nombre de archivo y entrega ───────────── */

function slug(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

/** «IronTrack_Fuerza-Base_Alumno-Demo_8-semanas.pdf»: descriptivo, sin tildes ni símbolos (válido en cualquier sistema). */
export function routinePdfFileName(r, es) {
  var sp = pdfPlanWeekSpan(r || {});
  var parts = ['IronTrack', slug(r && r.name) || (es ? 'Rutina' : 'Routine')];
  var al = slug(r && r.alumno);
  if (al) parts.push(al);
  var wk = sp.max ? sp.max + (es ? '-semanas' : '-weeks') : '';
  if (wk && parts[1].toLowerCase().indexOf(wk.toLowerCase()) < 0) parts.push(wk);
  return parts.join('_') + '.pdf';
}

/**
 * Entrega el PDF como ARCHIVO:
 * - Móvil con Web Share de archivos (iPhone/Android): hoja «Compartir» del sistema (incluye «Guardar en Archivos», WhatsApp, Mail…).
 * - Si no hay Web Share de archivos, falla o es escritorio: descarga directa del .pdf (<a download>, tipo application/pdf).
 * env (para pruebas): { navigator, document, URL, setTimeout, File, Blob, preferShare }.
 * Devuelve una promesa con 'shared' | 'cancelled' | 'downloaded'.
 */
export function deliverRoutinePdf(bytes, fileName, es, toast2, env) {
  var e = env || {};
  var nav = e.navigator || (typeof navigator !== 'undefined' ? navigator : null);
  var d = e.document || (typeof document !== 'undefined' ? document : null);
  var U = e.URL || (typeof URL !== 'undefined' ? URL : null);
  var later = e.setTimeout || (typeof setTimeout !== 'undefined' ? setTimeout : function (f) { f(); });
  var FileC = e.File || (typeof File !== 'undefined' ? File : null);
  var BlobC = e.Blob || (typeof Blob !== 'undefined' ? Blob : null);
  var preferShare = typeof e.preferShare === 'boolean' ? e.preferShare : ironTrackPreferPdfOpenInNewTab();
  var say = typeof toast2 === 'function' ? toast2 : function () {};

  function download() {
    var blob = new BlobC([bytes], { type: 'application/pdf' });
    var url = U.createObjectURL(blob);
    var a = d.createElement('a');
    a.href = url;
    a.download = fileName;
    a.rel = 'noopener';
    a.style.display = 'none';
    d.body.appendChild(a);
    a.click();
    a.remove();
    // Safari necesita la URL viva un rato después del clic.
    later(function () { U.revokeObjectURL(url); }, 60000);
    say(es ? 'PDF descargado: ' + fileName : 'PDF downloaded: ' + fileName);
    return Promise.resolve('downloaded');
  }

  if (preferShare && nav && typeof nav.share === 'function' && typeof nav.canShare === 'function' && FileC) {
    var file = null;
    try {
      file = new FileC([bytes], fileName, { type: 'application/pdf' });
    } catch (err) {
      file = null;
    }
    var can = false;
    try {
      can = !!(file && nav.canShare({ files: [file] }));
    } catch (err2) {
      can = false;
    }
    if (can) {
      var p;
      try {
        p = nav.share({ files: [file], title: fileName.replace(/\.pdf$/, '') });
      } catch (err3) {
        return download();
      }
      return Promise.resolve(p).then(
        function () {
          say(es ? 'PDF listo para guardar o compartir.' : 'PDF ready to save or share.');
          return 'shared';
        },
        function (err4) {
          if (err4 && err4.name === 'AbortError') return 'cancelled'; // el usuario cerró la hoja: sin aviso ni descarga
          return download(); // sin permiso (p. ej. se perdió el toque) u otro error: descarga directa
        }
      );
    }
  }
  return download();
}

/** Atajo usado por App.jsx: genera y entrega. Devuelve la promesa de deliverRoutinePdf. */
export function downloadRoutinePdfFile(r, rows, es, toast2, opts, env) {
  var bytes;
  try {
    bytes = buildRoutinePdfBytes(r, rows, es, opts);
  } catch (err) {
    if (typeof toast2 === 'function') toast2(es ? 'No se pudo generar el PDF. Probá «Imprimir rutina».' : 'Could not create the PDF. Try “Print routine”.');
    return Promise.resolve('error');
  }
  return deliverRoutinePdf(bytes, routinePdfFileName(r, es), es, toast2, env);
}
