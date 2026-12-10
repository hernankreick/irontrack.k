import React, { useEffect } from 'react';
import { Ic } from '../Ic.jsx';

/**
 * Acciones de la rutina en PDF:
 * - «Descargar PDF» (principal): archivo .pdf real; en el teléfono abre «Compartir» (Guardar en Archivos, WhatsApp, Mail…).
 * - «Imprimir rutina» (secundaria): el flujo de impresión de siempre.
 * onPrepare (opcional) precarga el generador al mostrarse, para que el toque genere el PDF sin esperas.
 */
function RoutinePdfDownloadButton({ msg, onDownload, onPrint, onPrepare }) {
  useEffect(() => {
    if (typeof onPrepare === 'function') {
      try {
        const p = onPrepare();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch (e) { /* la descarga lo reintenta al tocar */ }
    }
  }, [onPrepare]);

  return (
    <div data-testid="rutina-pdf-acciones" style={{ marginTop:20, marginBottom:12, display:"flex", flexDirection:"column", gap:10 }}>
      <button
        type="button"
        data-testid="rutina-pdf-descargar"
        onClick={onDownload}
        style={{
          width:"100%",
          padding:"20px 20px 22px",
          background:"linear-gradient(180deg, rgba(37,99,235,0.22) 0%, rgba(15,23,42,0.9) 100%)",
          color:"#fff",
          border:"1px solid rgba(96,165,250,0.45)",
          borderRadius:16,
          fontFamily:"Barlow Condensed, DM Sans, system-ui, sans-serif",
          cursor:"pointer",
          display:"flex",
          flexDirection:"column",
          alignItems:"center",
          justifyContent:"center",
          gap:6,
          boxSizing:"border-box",
          textAlign:"center",
          boxShadow:"0 12px 32px rgba(0,0,0,0.25)",
        }}
      >
        <div
          style={{
            display:"flex",
            alignItems:"center",
            justifyContent:"center",
            gap:10,
          }}
        >
          <Ic name="download" size={22} color="#fff"/>
          <span
            style={{
              fontSize:16,
              fontWeight:900,
              letterSpacing:0.6,
              textTransform:"uppercase",
              lineHeight:1.2,
            }}
          >
            {msg("Descargar PDF", "Download PDF", "Baixar PDF")}
          </span>
        </div>
        <span
          style={{
            fontSize:12,
            fontWeight:600,
            color:"rgba(226,232,240,0.9)",
            maxWidth:280,
            lineHeight:1.35,
          }}
        >
          {msg("Guardalo o compartilo desde tu teléfono", "Save or share it from your phone", "Salve ou compartilhe pelo seu celular")}
        </span>
      </button>
      {typeof onPrint === 'function' ? (
        <button
          type="button"
          data-testid="rutina-pdf-imprimir"
          onClick={onPrint}
          style={{
            width:"100%",
            minHeight:48,
            padding:"0 18px",
            background:"transparent",
            color:"rgba(226,232,240,0.95)",
            border:"1px solid rgba(148,163,184,0.35)",
            borderRadius:14,
            fontFamily:"Barlow Condensed, DM Sans, system-ui, sans-serif",
            fontSize:14,
            fontWeight:800,
            letterSpacing:0.6,
            textTransform:"uppercase",
            cursor:"pointer",
            boxSizing:"border-box",
          }}
        >
          {msg("Imprimir rutina", "Print routine", "Imprimir rotina")}
        </button>
      ) : null}
    </div>
  );
}

export default RoutinePdfDownloadButton;
