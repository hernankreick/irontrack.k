#!/usr/bin/env python3
"""Narración del videotutorial con Piper TTS (gratuito, offline, CPU).

Uso:
  python3 video-tutorial/voz/tts.py --out <carpeta> [--voz es_MX-ald-medium] [--escenas 6,7,8] [--lentitud 1.0]
  python3 video-tutorial/voz/tts.py --out <carpeta> --texto video-tutorial/voz/muestra.txt --nombre muestra

Variables:
  VT_PIPER   ejecutable de piper (por defecto: piper en el PATH)
  VT_VOICES  carpeta con <voz>.onnx y <voz>.onnx.json (descargados de huggingface.co/rhasspy/piper-voices)

Escribe <out>/<id>.wav (22,05 kHz mono) y <out>/duraciones.json {id: segundos}.
El texto sale de guion/guion.mjs (campo `voz`), leído con node para no duplicar el guion.
"""
import argparse, json, os, subprocess, sys, wave

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)


def escenas():
    js = "import('" + os.path.join(ROOT, "guion", "guion.mjs") + "').then(m=>console.log(JSON.stringify(m.ESCENAS.concat(m.CIERRE?[{...m.CIERRE,n:m.ESCENAS.length}]:[]))))"
    return json.loads(subprocess.run(["node", "-e", js], capture_output=True, text=True, check=True).stdout)


def limpiar(t):
    # Las comillas tipográficas no se pronuncian; se quitan para que Piper no las lea como pausas raras.
    return t.replace("«", "").replace("»", "").replace("“", "").replace("”", "")


# Grafías solo para la síntesis (el subtítulo no cambia): corrigen palabras que la voz pronuncia mal (verificado con Whisper).
PRONUNCIACION = {"IronTrack": "Airon Trac"}


def sintetizar(texto, wav, voz, velocidad):
    for k, v in PRONUNCIACION.items():
        texto = texto.replace(k, v)
    piper = os.environ.get("VT_PIPER", "piper")
    voces = os.environ.get("VT_VOICES", ".")
    modelo = os.path.join(voces, voz + ".onnx")
    if not os.path.exists(modelo):
        sys.exit("No está el modelo " + modelo + " (ver README: descarga de voces)")
    subprocess.run([piper, "-m", modelo, "-f", wav, "--sentence-silence", "0.25", "--length-scale", str(velocidad)],
                   input=limpiar(texto), text=True, check=True, capture_output=True)
    with wave.open(wav) as w:
        return w.getnframes() / w.getframerate()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--voz", default="es_MX-ald-medium")  # daniela descartada: modelo derivado de datos de uso no comercial
    ap.add_argument("--lentitud", dest="velocidad", type=float, default=1.0, help="length-scale de Piper: >1 más lento")
    ap.add_argument("--escenas")
    ap.add_argument("--texto")
    ap.add_argument("--nombre", default="muestra")
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    if a.texto:
        d = sintetizar(open(a.texto, encoding="utf-8").read().strip(), os.path.join(a.out, a.nombre + ".wav"), a.voz, a.velocidad)
        print(a.nombre, round(d, 2), "s")
        return
    pedidas = set(int(x) for x in a.escenas.split(",")) if a.escenas else None
    dur_path = os.path.join(a.out, "duraciones.json")
    dur = json.load(open(dur_path)) if os.path.exists(dur_path) else {}
    for e in escenas():
        if pedidas is not None and e["n"] not in pedidas:
            continue
        d = sintetizar(e["voz"], os.path.join(a.out, e["id"] + ".wav"), a.voz, a.velocidad)
        dur[e["id"]] = round(d, 3)
        print(e["n"], e["id"], round(d, 2), "s")
    json.dump(dur, open(dur_path, "w"), indent=1)


if __name__ == "__main__":
    main()
