#!/usr/bin/env bash
# Composición final del videotutorial con la voz.
# Uso: video-tutorial/componer-final.sh <carpeta de voz> [salida.mp4]
#   La carpeta de voz tiene un archivo por escena, como en guion/NARRACION.md: 00-intro.m4a, 01-acceso.m4a … 14-cierre.m4a
#   (.m4a, .wav o .mp3, tal cual salen de Notas de voz). Con una carpeta vacía sale la versión sin voz.
#   Se normaliza el volumen (−16 LUFS) y cada frase empieza 0,3 s después del inicio de su escena.
# Variables: VT_TOOLS (fuentes), VT_CAPTURA (captura en video ya hecha; por defecto ~/.cache/irontrack-video/captura-video),
#   VT_DIST (build de la app con el host ficticio: solo si hay que rehacer la captura automática; ver README).
set -euo pipefail
VT=$(cd "$(dirname "$0")" && pwd)
VOZ=$(cd "${1:?Falta la carpeta de voz}" && pwd)
OUT=${2:-$PWD/IronTrack-tutorial-alumno.mp4}
CAP=${VT_CAPTURA:-$HOME/.cache/irontrack-video/captura-video}
DUR=${VT_DURACIONES:-$VT/entregables/final/duraciones-voz-b.json}
if [ ! -f "$CAP/escenas.json" ]; then
  [ -d "${VT_DIST:-}" ] || { echo "Falta la captura ($CAP). Definí VT_DIST para rehacerla (captura automática, datos ficticios)."; exit 1; }
  node "$VT/capture.mjs" --dist "$VT_DIST" --out "$CAP" --modo video --duraciones "$DUR"
fi
for f in "$VOZ"/*; do
  [ -f "$f" ] || continue
  printf '%-28s %6.2f s\n' "$(basename "$f")" "$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f")"
done
python3 "$VT/compose/compose.py" srt --captura "$CAP" --duraciones "$DUR" --out "${OUT%.mp4}.srt"
python3 "$VT/compose/compose.py" video --captura "$CAP" --narracion "$VOZ" --duraciones "$DUR" --cierre --out "$OUT"
