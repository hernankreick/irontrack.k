# Elige, por frase, la toma cuya transcripción (Whisper) más se parece al texto. Pesa las tildes del voseo.
import sys, glob, re, subprocess, difflib, numpy as np, json
from faster_whisper import WhisperModel
m = WhisperModel("small", device="cpu", compute_type="int8")
FR = ["Descansá el tiempo que indicó tu entrenador: el descanso también es entrenamiento.",
      "Saltar descanso, solo si tu entrenador te lo indica.",
      "Después, tu serie queda en Sets de hoy, y pasás a la serie dos."]
norm = lambda s: re.sub(r"[^\wáéíóúñ ]", "", s.lower().replace("2", "dos")).split()
def tr(f):
    x = subprocess.run(["ffmpeg","-v","error","-i",f,"-ac","1","-ar","16000","-f","s16le","-"],capture_output=True).stdout
    a = np.frombuffer(x,np.int16).astype(np.float32)/32768
    segs,_ = m.transcribe(a, language="es", beam_size=5); return " ".join(s.text for s in segs).strip()
d, tag = sys.argv[1], sys.argv[2]; best = {}
for i, f in enumerate(FR):
    res = []
    for c in sorted(glob.glob(f"{d}/{tag}_{i}_*.wav")):
        t = tr(c); r = difflib.SequenceMatcher(None, norm(f), norm(t)).ratio()
        r += 0.05 * sum(w in norm(t) for w in ("descansá", "pasás"))
        res.append((r, c, t)); print(f"{r:.3f} {c.split('/')[-1]} | {t}")
    best[i] = max(res)[1]
json.dump(best, open(f"{d}/{tag}_best.json", "w")); print(best)
