// Carga diferida del generador de PDF (lib/routinePdfFile.js): no pesa en la carga inicial de la app.
// El botón lo precarga al mostrarse; así, al tocar «Descargar PDF», el módulo ya está y el PDF se genera en el mismo
// toque (iPhone exige ese toque para abrir la hoja «Compartir»). Si aún no cargó, se espera y se entrega igual (descarga).
var mod = null;
var pending = null;

export function prepareRoutinePdfFile(importer) {
  if (mod) return Promise.resolve(mod);
  if (!pending) {
    var load = importer || function () { return import('./routinePdfFile.js'); };
    pending = Promise.resolve()
      .then(load)
      .then(function (m) { mod = m; return m; })
      .catch(function (e) { pending = null; throw e; });
  }
  return pending;
}

/** Ejecuta cb(módulo): en el mismo tick si ya está cargado (conserva el toque del usuario). */
export function withRoutinePdfFile(cb, importer) {
  if (mod) {
    try {
      return Promise.resolve(cb(mod));
    } catch (e) {
      return Promise.reject(e);
    }
  }
  return prepareRoutinePdfFile(importer).then(cb);
}

/** Solo para pruebas. */
export function _resetRoutinePdfFileLoader() {
  mod = null;
  pending = null;
}
