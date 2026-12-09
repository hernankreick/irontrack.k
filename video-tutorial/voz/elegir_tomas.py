#!/usr/bin/env python3
"""Genera N tomas de las escenas indicadas con Piper y se queda con la que Whisper entiende mejor (inteligibilidad).

Piper varía un poco en cada síntesis; algunas tomas pronuncian mal palabras sueltas. Este script lo mide en lugar de adivinar.
Uso:
  python3 video-tutorial/voz/elegir_tomas.py --narracion <carpeta de tts.py> --escenas intro,semana,peso [--tomas 5]
Requiere faster-whisper (modelo «small», CPU) además de lo de tts.py. Reescribe <id>.wav y duraciones.json en --narracion.
"""
import argparse, json, os, re, shutil, subprocess, sys, unicodedata, wave
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tts  # noqa: E402  (mismos parámetros de síntesis y grafías de pronunciación)


def palabras(t):
    t = "".join(c for c in unicodedata.normalize("NFD", t.lower()) if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-zñ0-9 ]", " ", t).split()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--narracion", required=True); ap.add_argument("--escenas", required=True)
    ap.add_argument("--tomas", type=int, default=5); ap.add_argument("--voz", default="es_MX-ald-medium")
    ap.add_argument("--lentitud", type=float, default=1.0)
    a = ap.parse_args()
    import numpy as np
    from faster_whisper import WhisperModel
    m = WhisperModel("small", device="cpu", compute_type="int8")
    guion = {e["id"]: e for e in tts.escenas()}
    for id_ in a.escenas.split(","):
        ref = palabras(guion[id_]["voz"].replace("×", " por "))
        mejor = None
        for k in range(a.tomas):
            wav = os.path.join(a.narracion, "%s.toma%d.wav" % (id_, k))
            tts.sintetizar(guion[id_]["voz"], wav, a.voz, a.lentitud)
            raw = subprocess.run(["ffmpeg", "-v", "error", "-i", wav, "-ac", "1", "-ar", "16000", "-f", "s16le", "-"], capture_output=True, check=True).stdout
            segs, _ = m.transcribe(np.frombuffer(raw, np.int16).astype(np.float32) / 32768, language="es", beam_size=5)
            oido = " ".join(s.text for s in segs)
            h = set(palabras(oido)); nota = sum(w in h for w in ref) / max(1, len(ref))
            print(id_, k, round(nota, 2), oido.strip())
            if not mejor or nota > mejor[0]:
                mejor = (nota, wav)
        shutil.copy(mejor[1], os.path.join(a.narracion, id_ + ".wav")); print("elegida", id_, mejor)
        for k in range(a.tomas):
            os.remove(os.path.join(a.narracion, "%s.toma%d.wav" % (id_, k)))
    dur = {}
    for f in os.listdir(a.narracion):
        if f.endswith(".wav") and ".toma" not in f:
            with wave.open(os.path.join(a.narracion, f)) as w:
                dur[f[:-4]] = round(w.getnframes() / w.getframerate(), 3)
    json.dump(dur, open(os.path.join(a.narracion, "duraciones.json"), "w"), indent=1)


if __name__ == "__main__":
    main()
