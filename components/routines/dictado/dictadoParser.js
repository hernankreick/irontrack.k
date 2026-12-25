// «Dictar rutina»: interpreta TEXTO (dictado con el micrófono del teclado, escrito o pegado) y lo convierte en un borrador por día para revisar.
// Puro (sin React, sin red, sin APIs): el dictado lo hace el teclado del teléfono; acá solo se procesa el texto.
// Regla de oro: nunca se inventa un ejercicio, una serie, una repetición, una carga, una pausa ni una progresión. Lo que no se entiende
// queda marcado para corregir; una carga omitida queda sin indicar (no es 0 kg); una pausa sin unidad no se adivina.

// ───────────────────────── texto ─────────────────────────
export const plegar = (s) => String(s == null ? '' : s).normalize('NFC').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const NUM = {
  cero: 0, uno: 1, un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9,
  diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19,
  veinte: 20, veintiun: 21, veintiuno: 21, veintiuna: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25,
  veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29,
  treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90,
  cien: 100, ciento: 100, doscientos: 200, trescientos: 300, cuatrocientos: 400, quinientos: 500, seiscientos: 600,
  setecientos: 700, ochocientos: 800, novecientos: 900,
};
// «un/una/uno» solo es número si va antes de una unidad o después de «día» (si no, es un artículo: «un press de banca»).
const UNIDADES_DESPUES_DE_UNO = /^(?:serie|series|set|sets|minuto|minutos|min|mins|segundo|segundos|seg|segs|kilo|kilos|kg|kgs|kilogramo|kilogramos|repeticion|repeticiones|rep|reps|pierna|brazo|mano|lado|vez)$/;
const ORDINALES = { primer: 1, primero: 1, primera: 1, segundo: 2, segunda: 2, tercer: 3, tercero: 3, tercera: 3, cuarto: 4, cuarta: 4, quinto: 5, quinta: 5, sexto: 6, sexta: 6, septimo: 7, septima: 7 };

const esPalabra = (t) => /^\p{L}+$/u.test(t);
const esEspacioSimple = (t) => /^[ \t\u00a0]+$/.test(t);
const tokenizar = (s) => String(s).normalize('NFC').match(/\p{L}+|\d+(?:[.,]\d+)?|\s+|[^\s\p{L}\d]/gu) || [];

// Lee un número escrito con palabras desde toks[i]. Devuelve { valor, fin } (fin: índice exclusivo) o null.
function leerNumeroPalabras(toks, i) {
  let total = 0;
  let iniciado = false;
  let decenaPendiente = false;
  let fin = i;
  let j = i;
  const siguientePalabra = (k) => {
    let m = k;
    while (m < toks.length && esEspacioSimple(toks[m])) m++;
    return m < toks.length && esPalabra(toks[m]) ? m : -1;
  };
  while (j < toks.length) {
    const t = toks[j];
    if (!esPalabra(t)) break;
    const k = plegar(t);
    if (k === 'y' && decenaPendiente) {
      const n = siguientePalabra(j + 1);
      const v = n >= 0 ? NUM[plegar(toks[n])] : undefined;
      if (v !== undefined && v >= 1 && v <= 9) { total += v; decenaPendiente = false; fin = n + 1; j = n + 1; if (siguientePalabra(j) < 0) break; j = siguientePalabra(j); continue; }
      break;
    }
    const v = NUM[k];
    if (v === undefined) break;
    if (v >= 100) { if (total !== 0 || iniciado) break; total = v; decenaPendiente = false; }
    else if (v >= 30) { if (total % 100 !== 0) break; total += v; decenaPendiente = true; }
    else if (v >= 10) { if (total % 100 !== 0) break; total += v; decenaPendiente = v === 20; }
    else if (v >= 1) { if (total % 100 !== 0) break; total += v; decenaPendiente = false; }
    else { if (iniciado) break; total = 0; iniciado = true; fin = j + 1; break; }
    iniciado = true;
    fin = j + 1;
    const n = siguientePalabra(j + 1);
    if (n < 0) break;
    j = n;
  }
  return iniciado ? { valor: total, fin } : null;
}

/** Pasa a cifras los números dictados con palabras («sesenta y cinco» → 65, «setenta y dos coma cinco» → 72.5, «dos y medio» → 2.5). */
export function numerizar(texto) {
  const toks = tokenizar(texto);
  const out = [];
  const palabraPrevia = () => { for (let k = out.length - 1; k >= 0; k--) { if (!esEspacioSimple(out[k])) return esPalabra(out[k]) ? plegar(out[k]) : ''; } return ''; };
  let i = 0;
  while (i < toks.length) {
    const t = toks[i];
    if (/^\d+[.,]\d+$/.test(t)) { out.push(t.replace(',', '.')); i++; continue; }
    if (!esPalabra(t)) { out.push(t); i++; continue; }
    const k = plegar(t);
    // Ordinales: «primer día», «segundo día».
    if (ORDINALES[k] !== undefined) {
      let n = i + 1; while (n < toks.length && esEspacioSimple(toks[n])) n++;
      if (n < toks.length && plegar(toks[n]) === 'dia') { out.push('Día ' + ORDINALES[k]); i = n + 1; continue; }
    }
    // «medio minuto», «medio kilo».
    if ((k === 'medio' || k === 'media')) {
      let n = i + 1; while (n < toks.length && esEspacioSimple(toks[n])) n++;
      if (n < toks.length && /^(?:minuto|kilo)$/.test(plegar(toks[n]))) { out.push('0.5'); i++; continue; }
    }
    if (NUM[k] === undefined) { out.push(t); i++; continue; }
    const r = leerNumeroPalabras(toks, i);
    if (!r) { out.push(t); i++; continue; }
    // Un solo «un/una/uno»: número solo en contexto de unidad o de día; si no, artículo.
    if (NUM[k] === 1 && r.fin === i + 1) {
      let n = r.fin; while (n < toks.length && esEspacioSimple(toks[n])) n++;
      const sig = n < toks.length && esPalabra(toks[n]) ? plegar(toks[n]) : '';
      if (!(palabraPrevia() === 'dia' || UNIDADES_DESPUES_DE_UNO.test(sig))) { out.push(t); i++; continue; }
    }
    let valor = String(r.valor);
    let fin = r.fin;
    // Decimales dictados: «coma»/«punto» + dígitos, o «y medio».
    let n = fin; while (n < toks.length && esEspacioSimple(toks[n])) n++;
    const pal = n < toks.length && esPalabra(toks[n]) ? plegar(toks[n]) : '';
    if (pal === 'coma' || pal === 'punto') {
      let m = n + 1; while (m < toks.length && esEspacioSimple(toks[m])) m++;
      if (m < toks.length && /^\d+$/.test(toks[m])) { valor += '.' + toks[m]; fin = m + 1; }
      else if (m < toks.length && esPalabra(toks[m]) && NUM[plegar(toks[m])] !== undefined) {
        const partes = []; let p = m; let finPartes = m;
        while (p < toks.length) {
          while (p < toks.length && esEspacioSimple(toks[p])) p++;
          if (p >= toks.length || !esPalabra(toks[p]) || NUM[plegar(toks[p])] === undefined) break;
          const q = leerNumeroPalabras(toks, p);
          if (!q) break;
          partes.push(q.valor); p = q.fin; finPartes = q.fin;
        }
        if (partes.length) {
          const digitos = partes.every((x) => x >= 0 && x <= 9) ? partes.join('') : partes.length === 1 ? String(partes[0]) : null;
          if (digitos != null) { valor += '.' + digitos; fin = finPartes; }
        }
      }
    } else if (pal === 'y') {
      let m = n + 1; while (m < toks.length && esEspacioSimple(toks[m])) m++;
      if (m < toks.length && /^(?:medio|media)$/.test(plegar(toks[m]))) { valor = String(Number(valor) + 0.5); fin = m + 1; }
    }
    out.push(valor);
    i = fin;
  }
  return out.join('');
}

// ───────────────────────── coincidencia con la biblioteca ─────────────────────────
const PALABRAS_VACIAS = new Set(['de', 'del', 'con', 'en', 'el', 'la', 'los', 'las', 'a', 'al', 'y', 'un', 'una', 'para', 'o', 'e']);
const sinPlural = (w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);

/** Palabras significativas de un nombre: sin acentos, sin artículos ni preposiciones, singular. Conserva el original para mostrarlo. */
export function tokensDeNombre(nombre) {
  const t = plegar(numerizar(nombre)).replace(/[^a-z0-9]+/g, ' ').trim();
  if (!t) return [];
  const out = [];
  for (const w of t.split(' ')) {
    if (!w || PALABRAS_VACIAS.has(w)) continue;
    const s = sinPlural(w);
    if (out.indexOf(s) === -1) out.push(s);
  }
  return out;
}
function distancia1(a, b) { // ¿distancia de edición <= 1?
  if (a === b) return true;
  const la = a.length, lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  let i = 0, j = 0, dif = 0;
  while (i < la && j < lb) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++dif > 1) return false;
    if (la === lb) { i++; j++; } else if (la > lb) i++; else j++;
  }
  return dif + (la - i) + (lb - j) <= 1;
}
const igualToken = (a, b) => a === b || (Math.min(a.length, b.length) >= 5 && !/\d/.test(a + b) && distancia1(a, b));
const contiene = (T, w) => T.some((x) => igualToken(x, w));
const subconjunto = (A, B) => A.every((w) => contiene(B, w));

function entradasBiblioteca(biblioteca) {
  const out = [];
  (biblioteca || []).forEach((e) => {
    if (!e || e.id == null) return;
    const nombre = String(e.name || e.nombre || e.nameEn || '').trim();
    if (!nombre) return;
    const variantes = [tokensDeNombre(nombre)];
    if (e.nameEn && plegar(e.nameEn) !== plegar(nombre)) variantes.push(tokensDeNombre(e.nameEn));
    out.push({ id: String(e.id), nombre, variantes: variantes.filter((v) => v.length) });
  });
  return out;
}

/**
 * Busca el ejercicio dictado en la biblioteca real (incluye los personalizados).
 * Devuelve { estado: 'reconocido'|'ambiguo'|'parcial'|'sin_coincidencia'|'vacio', id, nombre, candidatos: [{id, nombre}] }.
 * Solo 'reconocido' preselecciona un ejercicio; en los demás casos el entrenador elige (nunca se adivina).
 */
export function buscarEjercicio(textoNombre, biblioteca) {
  const Q = tokensDeNombre(textoNombre);
  if (!Q.length) return { estado: 'vacio', id: '', nombre: '', candidatos: [] };
  const entradas = entradasBiblioteca(biblioteca);
  const cand = (arr) => arr.map((e) => ({ id: e.id, nombre: e.nombre }));
  const iguales = (a, b) => a.length === b.length && subconjunto(a, b) && subconjunto(b, a);
  const mejor = (e, fn) => e.variantes.some(fn);

  const exactos = entradas.filter((e) => mejor(e, (T) => iguales(Q, T)));
  if (exactos.length === 1) return { estado: 'reconocido', id: exactos[0].id, nombre: exactos[0].nombre, candidatos: [] };
  if (exactos.length > 1) return { estado: 'ambiguo', id: '', nombre: '', candidatos: cand(exactos) };

  const masEspecificos = entradas.filter((e) => mejor(e, (T) => subconjunto(Q, T)));
  if (masEspecificos.length === 1) return { estado: 'reconocido', id: masEspecificos[0].id, nombre: masEspecificos[0].nombre, candidatos: [] };
  if (masEspecificos.length > 1) {
    const ord = masEspecificos.slice().sort((a, b) => Math.min(...a.variantes.map((v) => v.length)) - Math.min(...b.variantes.map((v) => v.length)) || a.nombre.localeCompare(b.nombre, 'es'));
    return { estado: 'ambiguo', id: '', nombre: '', candidatos: cand(ord) };
  }

  // El texto dictado trae palabras de más («salto del dragón cósmico» contiene «saltos»): NO se preselecciona nada, se propone para confirmar.
  let mejores = []; let largo = 0;
  entradas.forEach((e) => {
    let lmax = 0;
    e.variantes.forEach((T) => { if (subconjunto(T, Q) && T.length > lmax) lmax = T.length; });
    if (!lmax) return;
    if (lmax > largo) { largo = lmax; mejores = [e]; } else if (lmax === largo) mejores.push(e);
  });
  if (mejores.length) return { estado: 'parcial', id: '', nombre: '', candidatos: cand(mejores) };

  // Sin coincidencia: se sugieren los más parecidos (palabras en común), sin elegir ninguno.
  const parecidos = entradas
    .map((e) => ({ e, n: Math.max(...e.variantes.map((T) => Q.filter((w) => contiene(T, w)).length)) }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n || a.e.nombre.localeCompare(b.e.nombre, 'es'))
    .slice(0, 8)
    .map((x) => x.e);
  return { estado: 'sin_coincidencia', id: '', nombre: '', candidatos: cand(parecidos) };
}

// ───────────────────────── dosis dentro de un fragmento ─────────────────────────
const KW_PAUSA = '(?:descanso|descansa|descansando|descansar|pausa|pausas|recuperacion|recupero)';
const N = '(\\d+(?:\\.\\d+)?)';
const UNIDAD_KG = '(?:kg|kgs|kilo|kilos|kilogramo|kilogramos|k)';
const UNIDAD_LB = '(?:lb|lbs|libra|libras)';
const RANGO = '(?:a|-|–|—|hasta)';

const blanquear = (w, a, b) => w.slice(0, a) + ' '.repeat(b - a) + w.slice(b);

/** Extrae series, repeticiones, carga y pausa de UN fragmento ya numerizado. Devuelve los hallazgos y el texto restante (el nombre). */
export function extraerDosis(textoNum) {
  const original = String(textoNum);
  let w = plegar(original); // misma longitud que original
  const res = { sets: null, reps: null, kg: null, pausa: null, problemas: [], huboDosis: false };
  const marcar = (a, b) => { w = blanquear(w, a, b); res.huboDosis = true; };
  const fijar = (campo, valor, texto) => {
    if (res[campo] == null) { res[campo] = valor; return; }
    if (JSON.stringify(res[campo]) !== JSON.stringify(valor)) res.problemas.push({ campo, codigo: 'repetido', texto, mensaje: 'Se dictó dos veces con valores distintos: «' + texto + '». Dejé el primero; corregilo si hace falta.' });
  };

  // 1) Pausa
  let m;
  const tiempo = {
    minSeg: new RegExp('\\b' + N + '\\s*(?:minutos?|mins?|m)\\s*(?:y|con)?\\s*(\\d+)\\s*(?:segundos?|segs?|secs?|s)\\b'),
    min: new RegExp('\\b' + N + '\\s*(?:minutos?|mins?|m)\\b(\\s*y\\s+medio)?'),
    seg: new RegExp('\\b' + N + '\\s*(?:segundos?|segs?|secs?|s)\\b'),
    reloj: /\b(\d{1,2}):(\d{2})\b/,
    solo: new RegExp('\\b' + N + '\\b(?!\\s*(?:kg|kgs|kilos?|kilogramos?|k\\b|lbs?|libras?|series?|sets?|reps?|repeticion|x\\b|×|por\\b|%))'),
  };
  const leerTiempo = (desde, hasta) => {
    const sub = w.slice(desde, hasta);
    const off = (mm) => ({ a: desde + mm.index, b: desde + mm.index + mm[0].length });
    let r;
    if ((r = tiempo.minSeg.exec(sub)) && r.index === sub.search(/\S/)) return { ...off(r), pausa: { valor: String(Math.round(parseFloat(r[1]) * 60 + parseInt(r[2], 10))), unidad: 's' } };
    if ((r = tiempo.min.exec(sub)) && r.index === sub.search(/\S/)) return { ...off(r), pausa: { valor: String(parseFloat(r[1]) + (r[2] ? 0.5 : 0)), unidad: 'min' } };
    if ((r = tiempo.seg.exec(sub)) && r.index === sub.search(/\S/)) return { ...off(r), pausa: { valor: String(parseFloat(r[1])), unidad: 's' } };
    if ((r = tiempo.reloj.exec(sub)) && r.index === sub.search(/\S/)) return { ...off(r), pausa: { valor: String(parseInt(r[1], 10) * 60 + parseInt(r[2], 10)), unidad: 's' } };
    if ((r = tiempo.solo.exec(sub)) && r.index === sub.search(/\S/)) return { ...off(r), pausa: { valor: String(parseFloat(r[1])), unidad: '' } };
    return null;
  };
  // «sin descanso» / «sin pausa»: 0 s explícito.
  const rxSin = new RegExp('\\bsin\\s+' + KW_PAUSA + '\\b', 'g');
  while ((m = rxSin.exec(w))) { fijar('pausa', { valor: '0', unidad: 's' }, m[0]); marcar(m.index, m.index + m[0].length); rxSin.lastIndex = 0; }
  // «<tiempo> de descanso»
  const rxTd = new RegExp('(?:\\b' + N + '\\s*(?:minutos?|mins?|m)\\b(?:\\s*y\\s+medio)?(?:\\s*(?:y|con)?\\s*\\d+\\s*(?:segundos?|segs?|secs?|s)\\b)?|\\b' + N + '\\s*(?:segundos?|segs?|secs?|s)\\b)\\s*(?:de|entre series de)\\s+' + KW_PAUSA + '\\b');
  while ((m = rxTd.exec(w))) {
    const t = leerTiempo(m.index, m.index + m[0].length);
    if (!t) break;
    fijar('pausa', t.pausa, original.slice(m.index, m.index + m[0].length).trim());
    marcar(m.index, m.index + m[0].length);
  }

  // «descanso <tiempo>»
  const rxKw = new RegExp('\\b' + KW_PAUSA + '\\b\\s*(?:de\\s+|por\\s+|entre\\s+series\\s+(?:de\\s+)?|:\\s*|=\\s*)?', 'g');
  while ((m = rxKw.exec(w))) {
    const ini = m.index; const finKw = ini + m[0].length;
    const t = leerTiempo(finKw, w.length);
    if (t) { fijar('pausa', t.pausa, original.slice(ini, t.b).trim()); marcar(ini, t.b); }
    else {
      const resto = original.slice(ini, w.length).trim();
      res.problemas.push({ campo: 'pausa', codigo: 'pausa_no_interpretable', texto: resto, mensaje: 'No pude interpretar la pausa: «' + resto + '». Indicala en segundos o minutos.' });
      marcar(ini, w.length);
    }
    rxKw.lastIndex = 0;
  }
  // 2) Series × repeticiones compacto: «3x6», «4 x 8 a 10», «tres por seis».
  const rxCompacto = new RegExp('\\b(\\d+)\\s*(?:x|×|por)\\s*(\\d+)(?:\\s*' + RANGO + '\\s*(\\d+))?\\b(?!\\s*(?:kg|kgs|kilos?|k\\b|min|seg))', 'g');
  while ((m = rxCompacto.exec(w))) {
    fijar('sets', parseInt(m[1], 10), original.slice(m.index, m.index + m[0].length).trim());
    fijar('reps', { min: parseInt(m[2], 10), max: m[3] != null ? parseInt(m[3], 10) : parseInt(m[2], 10) }, original.slice(m.index, m.index + m[0].length).trim());
    marcar(m.index, m.index + m[0].length); rxCompacto.lastIndex = 0;
  }
  // «entre 8 y 10 (repeticiones)»
  const rxEntre = /\bentre\s+(\d+)\s+y\s+(\d+)\b(?:\s*(?:repeticiones|repeticion|reps?)\b)?/g;
  while ((m = rxEntre.exec(w))) { fijar('reps', { min: parseInt(m[1], 10), max: parseInt(m[2], 10) }, original.slice(m.index, m.index + m[0].length).trim()); marcar(m.index, m.index + m[0].length); rxEntre.lastIndex = 0; }

  // 3) «N series (de <reps>)»
  const rxSeries = new RegExp('\\b(\\d+)\\s*(?:series?|sets?)\\b(?:\\s*(?:de|x|por)?\\s*(\\d+)(?!\\d)(?:\\s*' + RANGO + '\\s*(\\d+)(?!\\d))?(?:\\s*(?:repeticiones|repeticion|reps?)\\b)?(?!\\s*(?:\\.\\d+)?\\s*(?:kg|kgs|kilos?|kilogramos?|k\\b|lbs?|libras?|min|mins|minutos?|seg|segs|segundos?|s\\b|m\\b|%|:|series?|sets?)))?', 'g');
  while ((m = rxSeries.exec(w))) {
    const txt = original.slice(m.index, m.index + m[0].length).trim();
    fijar('sets', parseInt(m[1], 10), txt);
    if (m[2] != null) fijar('reps', { min: parseInt(m[2], 10), max: m[3] != null ? parseInt(m[3], 10) : parseInt(m[2], 10) }, txt);
    marcar(m.index, m.index + m[0].length); rxSeries.lastIndex = 0;
  }
  // «N repeticiones», «8 a 10 reps», «de 6 repeticiones»
  const rxReps = new RegExp('\\b(?:de\\s+)?(\\d+)(?:\\s*' + RANGO + '\\s*(\\d+))?\\s*(?:repeticiones|repeticion|reps?)\\b', 'g');
  while ((m = rxReps.exec(w))) {
    fijar('reps', { min: parseInt(m[1], 10), max: m[2] != null ? parseInt(m[2], 10) : parseInt(m[1], 10) }, original.slice(m.index, m.index + m[0].length).trim());
    marcar(m.index, m.index + m[0].length); rxReps.lastIndex = 0;
  }

  // 4) Carga
  const rxSinCarga = /\b(?:peso\s+corporal|sin\s+carga|sin\s+peso|sin\s+kilos|peso\s+del\s+cuerpo)\b/g;
  while ((m = rxSinCarga.exec(w))) { marcar(m.index, m.index + m[0].length); rxSinCarga.lastIndex = 0; }
  const rxKgRango = new RegExp('(?:\\b(?:con|a|de)\\s+)?\\b' + N + '\\s*' + RANGO + '\\s*' + N + '\\s*' + UNIDAD_KG + '\\b', 'g');
  while ((m = rxKgRango.exec(w))) {
    const txt = original.slice(m.index, m.index + m[0].length).trim();
    res.problemas.push({ campo: 'kg', codigo: 'carga_rango', texto: txt, mensaje: 'La carga viene como rango («' + txt + '»). Indicá un solo valor en kg o dejala vacía.' });
    marcar(m.index, m.index + m[0].length); rxKgRango.lastIndex = 0;
  }
  const rxLb = new RegExp('(?:\\b(?:con|a|de)\\s+)?\\b' + N + '\\s*' + UNIDAD_LB + '\\b', 'g');
  while ((m = rxLb.exec(w))) {
    const txt = original.slice(m.index, m.index + m[0].length).trim();
    res.problemas.push({ campo: 'kg', codigo: 'carga_libras', texto: txt, mensaje: 'La carga está en libras («' + txt + '»). IronTrack usa kg: indicá el valor en kg o dejala vacía.' });
    marcar(m.index, m.index + m[0].length); rxLb.lastIndex = 0;
  }
  const rxKg = new RegExp('(?:\\b(?:con|a|de)\\s+)?\\b' + N + '\\s*' + UNIDAD_KG + '\\b(\\s+y\\s+medio\\b)?', 'g');
  while ((m = rxKg.exec(w))) {
    fijar('kg', m[2] ? String(parseFloat(m[1]) + 0.5) : m[1], original.slice(m.index, m.index + m[0].length).trim());
    marcar(m.index, m.index + m[0].length); rxKg.lastIndex = 0;
  }

  // Lo que queda (sin las dosis) es el nombre del ejercicio.
  // Donde w quedó en blanco pero el original tenía texto, había una dosis: no es parte del nombre.
  let resto = '';
  for (let i = 0; i < original.length; i++) resto += (w[i] === ' ' && !/\s/.test(original[i])) ? ' ' : original[i];
  return { ...res, resto };
}

const CONECTORES = new Set(['con', 'de', 'y', 'a', 'el', 'la', 'luego', 'entonces', 'ejercicio', 'despues', 'siguiente', 'tambien', 'despues de eso', 'otro', 'otra']);
/** Deja solo el nombre: sin puntuación suelta ni conectores al principio o al final. */
export function limpiarNombre(resto) {
  let t = String(resto || '').replace(/[\s,;:.\-–—()'"«»]+/g, ' ').trim();
  if (!t) return '';
  const p = t.split(' ');
  while (p.length && CONECTORES.has(plegar(p[0]))) p.shift();
  while (p.length && CONECTORES.has(plegar(p[p.length - 1]))) p.pop();
  return p.join(' ');
}

// ───────────────────────── división en días y fragmentos ─────────────────────────
const RX_DIA = /\b(?:dia|day)\s*(?:n(?:umero|ro|°|º)?\.?\s*)?(\d{1,2})\b[\s:.,;\-–]*/g;

function dividirEnDias(textoNum) {
  const f = plegar(textoNum);
  const marcas = [];
  let m;
  RX_DIA.lastIndex = 0;
  while ((m = RX_DIA.exec(f))) marcas.push({ inicio: m.index, fin: m.index + m[0].length, numero: parseInt(m[1], 10) });
  if (!marcas.length) return { previo: '', dias: [{ numero: 1, texto: textoNum, implicito: true }] };
  const dias = marcas.map((mk, i) => ({ numero: mk.numero, texto: textoNum.slice(mk.fin, i + 1 < marcas.length ? marcas[i + 1].inicio : textoNum.length), implicito: false }));
  return { previo: textoNum.slice(0, marcas[0].inicio), dias };
}

function dividirFragmentos(texto) {
  const f = plegar(texto);
  const cortes = [];
  const rx = /\n|;|,|\.(?!\d)|(?<!\d)\.|\b(?:luego|despues|a continuacion|seguidamente|siguiente)\b/g;
  let m; let ult = 0;
  while ((m = rx.exec(f))) { cortes.push([ult, m.index]); ult = m.index + m[0].length; }
  cortes.push([ult, texto.length]);
  return cortes.map(([a, b]) => texto.slice(a, b)).filter((s) => /[\p{L}\d]/u.test(s));
}

let SEQ = 0;
const clave = (p) => p + '-' + (++SEQ);

function nuevoItem(nombre, textoOriginal, biblioteca) {
  const r = buscarEjercicio(nombre, biblioteca);
  return {
    clave: clave('ex'),
    texto: textoOriginal,
    nombreDictado: nombre,
    estadoNombre: nombre ? r.estado : 'vacio',
    ejercicioId: r.id,
    candidatos: r.candidatos,
    setsStr: '', repsStr: '', kgStr: '', pausaStr: '', pausaUnidad: '',
    problemas: [],
  };
}

function aplicarDosis(item, d) {
  const conflicto = (campo, texto) => item.problemas.push({ campo, codigo: 'repetido', texto, mensaje: 'Se dictó dos veces con valores distintos: «' + texto + '». Dejé el primero; corregilo si hace falta.' });
  if (d.sets != null) { if (item.setsStr === '') item.setsStr = String(d.sets); else if (item.setsStr !== String(d.sets)) conflicto('sets', String(d.sets)); }
  if (d.reps != null) {
    const s = d.reps.min === d.reps.max ? String(d.reps.min) : d.reps.min + '-' + d.reps.max;
    if (item.repsStr === '') item.repsStr = s; else if (item.repsStr !== s) conflicto('reps', s);
  }
  if (d.kg != null) { if (item.kgStr === '') item.kgStr = String(d.kg); else if (item.kgStr !== String(d.kg)) conflicto('kg', String(d.kg)); }
  if (d.pausa != null) {
    if (item.pausaStr === '') { item.pausaStr = d.pausa.valor; item.pausaUnidad = d.pausa.unidad; }
    else if (item.pausaStr !== d.pausa.valor || item.pausaUnidad !== d.pausa.unidad) conflicto('pausa', d.pausa.valor + (d.pausa.unidad ? ' ' + d.pausa.unidad : ''));
  }
  d.problemas.forEach((p) => item.problemas.push(p));
}

/**
 * Interpreta el texto dictado. No toca nada fuera de su resultado.
 * @returns {{ dias: Array<{clave, numero, etiqueta, items: object[], previo?: boolean}> }}
 */
export function interpretarDictado(texto, biblioteca) {
  const numerizado = numerizar(String(texto == null ? '' : texto));
  const { previo, dias } = dividirEnDias(numerizado);
  const construir = (fragmentosTexto) => {
    const items = [];
    let actual = null;
    dividirFragmentos(fragmentosTexto).forEach((frag) => {
      const d = extraerDosis(frag);
      const nombre = limpiarNombre(d.resto);
      const tieneDosis = d.huboDosis || d.problemas.length > 0;
      if (nombre) {
        actual = nuevoItem(nombre, frag.trim(), biblioteca);
        items.push(actual);
        aplicarDosis(actual, d);
      } else if (tieneDosis) {
        if (!actual) { actual = nuevoItem('', frag.trim(), biblioteca); items.push(actual); } else actual.texto += ', ' + frag.trim();
        aplicarDosis(actual, d);
      }
    });
    return items;
  };
  const out = [];
  if (previo && /[\p{L}\d]/u.test(previo.replace(/[\s.,;:]+/g, ' ')) && dias.length && !dias[0].implicito) {
    const items = construir(previo);
    if (items.length) out.push({ clave: clave('dia'), numero: null, etiqueta: 'Antes del primer día', previo: true, items });
  }
  const vistos = {};
  dias.forEach((dd) => {
    vistos[dd.numero] = (vistos[dd.numero] || 0) + 1;
    out.push({ clave: clave('dia'), numero: dd.numero, etiqueta: 'Día ' + dd.numero, repetido: vistos[dd.numero] > 1, items: construir(dd.texto) });
  });
  return { dias: out };
}

// ───────────────────────── evaluación, corrección y totales ─────────────────────────
const RX_ENTERO = /^\d{1,3}$/;
const RX_DECIMAL = /^\d+(?:[.,]\d+)?$/;
const aNumero = (s) => parseFloat(String(s).replace(',', '.'));

/** Valores y problemas de UN ejercicio del borrador. Sirve igual para lo interpretado y para lo corregido a mano. */
export function evaluarItem(item) {
  const issues = [];
  const v = { ejercicioId: item.ejercicioId || '', sets: null, repsMin: null, repsMax: null, kg: null, pausaSeg: null };
  const bloquea = (campo, mensaje, codigo) => issues.push({ campo, mensaje, codigo: codigo || campo, bloquea: true });
  if (!v.ejercicioId) {
    if (item.estadoNombre === 'ambiguo') bloquea('ejercicio', 'El nombre «' + item.nombreDictado + '» es ambiguo: elegí el ejercicio.', 'ambiguo');
    else if (item.estadoNombre === 'parcial') bloquea('ejercicio', '«' + item.nombreDictado + '» coincide solo en parte con la biblioteca: confirmá el ejercicio.', 'parcial');
    else if (item.estadoNombre === 'sin_coincidencia') bloquea('ejercicio', 'No encontré «' + item.nombreDictado + '» en la biblioteca: elegí el ejercicio.', 'sin_coincidencia');
    else bloquea('ejercicio', 'Falta el nombre del ejercicio: «' + (item.texto || '') + '». Elegí uno o quitá la línea.', 'sin_nombre');
  }
  const s = String(item.setsStr == null ? '' : item.setsStr).trim();
  if (!s) bloquea('sets', 'Faltan las series.', 'falta_series');
  else if (!RX_ENTERO.test(s) || parseInt(s, 10) < 1) bloquea('sets', 'Las series tienen que ser un número entero mayor que 0.', 'series_invalidas');
  else v.sets = parseInt(s, 10);
  const r = String(item.repsStr == null ? '' : item.repsStr).trim().replace(/\s+/g, '');
  if (!r) bloquea('reps', 'Faltan las repeticiones.', 'falta_reps');
  else {
    const mm = /^(\d{1,3})(?:[-–](\d{1,3}))?$/.exec(r);
    if (!mm) bloquea('reps', 'Repeticiones no válidas: usá un número («6») o un rango («8-10»).', 'reps_invalidas');
    else {
      const a = parseInt(mm[1], 10); const b = mm[2] != null ? parseInt(mm[2], 10) : a;
      if (a < 1 || b < a) bloquea('reps', 'El rango de repeticiones no es válido.', 'reps_invalidas');
      else { v.repsMin = a; v.repsMax = b; }
    }
  }
  const k = String(item.kgStr == null ? '' : item.kgStr).trim();
  if (k) { if (!RX_DECIMAL.test(k)) bloquea('kg', 'La carga tiene que ser un número en kg (por ejemplo 60 o 72,5).', 'kg_invalido'); else v.kg = aNumero(k); }
  const p = String(item.pausaStr == null ? '' : item.pausaStr).trim();
  if (p) {
    if (!RX_DECIMAL.test(p)) bloquea('pausa', 'La pausa tiene que ser un número.', 'pausa_invalida');
    else if (!item.pausaUnidad) bloquea('pausa', 'La pausa «' + p + '» no tiene unidad: elegí segundos o minutos.', 'pausa_sin_unidad');
    else v.pausaSeg = Math.round(aNumero(p) * (item.pausaUnidad === 'min' ? 60 : 1));
  }
  (item.problemas || []).forEach((q) => issues.push({ campo: q.campo, codigo: q.codigo, mensaje: q.mensaje, bloquea: true }));
  return { valores: v, issues, correcto: issues.length === 0 };
}

/** Cambia un campo corregido a mano. Al corregir un campo se retiran los problemas de ese campo. Devuelve un item nuevo. */
export function corregirItem(item, campo, valor) {
  const sig = { ...item, problemas: (item.problemas || []).filter((q) => q.campo !== campo) };
  if (campo === 'ejercicio') {
    sig.ejercicioId = String(valor || '');
    if (sig.ejercicioId) sig.estadoNombre = 'elegido';
    else if (item.estadoNombre === 'elegido') sig.estadoNombre = 'sin_coincidencia';
  } else if (campo === 'sets') sig.setsStr = String(valor);
  else if (campo === 'reps') sig.repsStr = String(valor);
  else if (campo === 'kg') sig.kgStr = String(valor);
  else if (campo === 'pausa') sig.pausaStr = String(valor);
  else if (campo === 'pausaUnidad') { sig.pausaUnidad = String(valor); sig.problemas = (item.problemas || []).filter((q) => q.campo !== 'pausa'); }
  return sig;
}

/**
 * Totales de un día. series × repeticiones × carga = volumen de carga (rango si las reps son rango);
 * descanso acumulado = Σ (series − 1) × pausa de cada ejercicio. Cada total es PARCIAL si algún ejercicio no aporta el dato.
 */
export function resumirDia(items) {
  const r = { ejercicios: 0, series: 0, repsMin: 0, repsMax: 0, volMin: 0, volMax: 0, volConDatos: false, volParcial: false, descansoSeg: 0, descansoConDatos: false, descansoParcial: false, pendientes: 0, repsParcial: false };
  (items || []).forEach((it) => {
    const e = evaluarItem(it);
    r.ejercicios++;
    if (!e.correcto) r.pendientes++;
    const { sets, repsMin, repsMax, kg, pausaSeg } = e.valores;
    if (sets == null) { r.repsParcial = true; r.volParcial = true; r.descansoParcial = true; return; }
    r.series += sets;
    if (repsMin == null) { r.repsParcial = true; r.volParcial = true; } else {
      r.repsMin += sets * repsMin; r.repsMax += sets * repsMax;
      if (kg == null) r.volParcial = true; else { r.volConDatos = true; r.volMin += sets * repsMin * kg; r.volMax += sets * repsMax * kg; }
    }
    if (pausaSeg == null) r.descansoParcial = true; else { r.descansoConDatos = true; r.descansoSeg += (sets - 1) * pausaSeg; }
  });
  return r;
}

// ───────────────────────── formato ─────────────────────────
/** 2530 → «2.530»; 72.5 → «72,5». Propio: Intl no agrupa los miles de 4 cifras en es. */
export function formatoNumero(n) {
  const x = Math.round(Number(n) * 100) / 100;
  if (!Number.isFinite(x)) return '';
  const [ent, dec] = String(Math.abs(x)).split('.');
  const miles = ent.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (x < 0 ? '-' : '') + miles + (dec ? ',' + dec : '');
}
export function formatoRango(a, b, sufijo) {
  const s = a === b ? formatoNumero(a) : formatoNumero(a) + ' a ' + formatoNumero(b);
  return s + (sufijo ? ' ' + sufijo : '');
}
export function formatoDuracion(seg) {
  const s = Math.round(Number(seg) || 0);
  if (s < 60) return s + ' s';
  const m = Math.floor(s / 60); const r = s % 60;
  return r ? m + ' min ' + r + ' s' : m + ' min';
}

// ───────────────────────── armado final ─────────────────────────
/** Días listos para el editor existente: mismo formato que las plantillas y el alta manual de ejercicios. Lanza si queda algo por corregir. */
export function armarDiasDeRutina(dias, biblioteca, snapshot) {
  const porId = {};
  (biblioteca || []).forEach((e) => { if (e && e.id != null) porId[String(e.id)] = e; });
  return (dias || []).map((d) => ({
    label: d.etiqueta,
    warmup: [],
    exercises: (d.items || []).map((it) => {
      const e = evaluarItem(it);
      if (!e.correcto) throw new Error('Quedan correcciones pendientes en ' + d.etiqueta);
      const lib = porId[e.valores.ejercicioId];
      if (!lib) throw new Error('El ejercicio elegido ya no está en la biblioteca');
      const base = {
        id: lib.id, name: lib.name || '', nameEn: lib.nameEn || lib.name || '',
        isCustom: Boolean(lib.isCustom) || String(lib.id || '').indexOf('custom_') === 0,
        sets: String(e.valores.sets),
        reps: e.valores.repsMin === e.valores.repsMax ? String(e.valores.repsMin) : e.valores.repsMin + '-' + e.valores.repsMax,
        // Carga omitida = '' (sin indicar). 0 kg dictado = '0'.
        kg: e.valores.kg == null ? '' : String(e.valores.kg),
        // Pausa omitida = 0, igual que al agregar un ejercicio a mano (no se inventa un valor).
        pause: e.valores.pausaSeg == null ? 0 : e.valores.pausaSeg,
        note: '', weeks: [],
      };
      if (lib.video_url) base.video_url = lib.video_url;
      return typeof snapshot === 'function' ? snapshot(base) : base;
    }),
    showWarmup: false,
    showMain: true,
  }));
}

/** ¿Se puede crear la rutina? Devuelve { puede, motivo }. */
export function estadoDeImportacion(dias) {
  const lista = dias || [];
  const total = lista.reduce((a, d) => a + (d.items || []).length, 0);
  if (!total) return { puede: false, motivo: 'No hay ejercicios para crear.' };
  const pend = lista.reduce((a, d) => a + (d.items || []).filter((it) => !evaluarItem(it).correcto).length, 0);
  if (pend) return { puede: false, motivo: pend === 1 ? 'Falta corregir 1 ejercicio.' : 'Faltan corregir ' + pend + ' ejercicios.' };
  const sinDia = lista.some((d) => d.previo);
  if (sinDia) return { puede: false, motivo: 'Hay ejercicios fuera de un día.' };
  return { puede: true, motivo: '' };
}
