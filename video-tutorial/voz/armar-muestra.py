import sys, json, subprocess, wave, numpy as np
tag, objetivo = sys.argv[1], float(sys.argv[2])
best = json.load(open(f"gen/c/{tag}_best.json"))
def lee(f):
    x = subprocess.run(["ffmpeg","-v","error","-i",f,"-af","silenceremove=start_periods=1:start_threshold=-48dB,areverse,silenceremove=start_periods=1:start_threshold=-48dB,areverse","-ac","1","-ar","48000","-f","s16le","-"],capture_output=True).stdout
    return np.frombuffer(x,np.int16)
pausa = np.zeros(int(0.55*48000), np.int16)
y = np.concatenate([np.concatenate([lee(best[k]), pausa]) for k in sorted(best)])[:-len(pausa)]
w = wave.open(f"gen/{tag}_sel.wav","wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(48000); w.writeframes(y.tobytes()); w.close()
d = len(y)/48000; t = max(0.87, min(1.0, d/objetivo))
subprocess.run(["ffmpeg","-v","error","-y","-i",f"gen/{tag}_sel.wav","-af",f"atempo={t:.3f},loudnorm=I=-16:TP=-1.5:LRA=7","-ar","48000","-ac","1",f"fin/{tag}.wav"],check=True)
print(tag, round(d,2), "atempo", round(t,3))
