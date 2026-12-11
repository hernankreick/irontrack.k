import sys, types; sys.modules.setdefault('spacy', types.ModuleType('spacy'))
import numpy as np, soundfile as sf, espeakng_loader as el
from phonemizer.backend.espeak.wrapper import EspeakWrapper
EspeakWrapper.set_library(el.get_library_path()); EspeakWrapper.set_data_path(el.get_data_path())
from kokoro import KPipeline
p = KPipeline(lang_code='e')
from misaki import espeak
p.g2p = espeak.EspeakG2P(language='es-419')  # seseo latinoamericano (sin la «z» española)
voice, speed, out, txt = sys.argv[1], float(sys.argv[2]), sys.argv[3], sys.argv[4]
a = np.concatenate([np.asarray(r.audio) for r in p(txt, voice=voice, speed=speed)])
sf.write(out, a, 24000); print("ok", out, len(a)/24000)
