import sys, json, torch, torchaudio as ta, random, numpy as np
from chatterbox.mtl_tts import ChatterboxMultilingualTTS
from chatterbox.models.s3gen import S3Gen
_l = S3Gen.load_state_dict
S3Gen.load_state_dict = lambda self, sd, strict=True, **k: _l(self, sd, strict=False)
torch.set_num_threads(4)
ckpt, t3m, ref, tag, ex, cfg = sys.argv[1:7]
m = ChatterboxMultilingualTTS.from_local(ckpt, "cpu", t3_model=t3m)
FR = ["Descansá el tiempo que indicó tu entrenador: el descanso también es entrenamiento.",
      "Saltar descanso, solo si tu entrenador te lo indica.",
      "Después, tu serie queda en Sets de hoy, y pasás a la serie dos."]
for i, f in enumerate(FR):
    for s in (21, 37, 53):
        torch.manual_seed(s); random.seed(s); np.random.seed(s)
        w = m.generate(f, language_id="es", audio_prompt_path=ref, exaggeration=float(ex), cfg_weight=float(cfg), temperature=0.7)
        ta.save(f"c/{tag}_{i}_{s}.wav", w, m.sr); print("ok", tag, i, s, flush=True)
