import sys, glob, wave, numpy as np, csv
d, tsv, spk, out = sys.argv[1:5]
txt={r[0]:r[1] for r in csv.reader(open(tsv),delimiter='\t')}
fs=sorted(glob.glob(f'{d}/{spk}_*.wav'))
# prefer clips with voseo/questions and 2.5-5 s
def load(f):
    w=wave.open(f); x=np.frombuffer(w.readframes(w.getnframes()),np.int16).astype(float)/32768; return x
def trim(x):
    fr=np.sqrt(np.convolve(x**2,np.ones(480)/480,'same')); th=fr.max()*0.03; i=np.where(fr>th)[0]
    return x[max(0,i[0]-2400):i[-1]+2400]
cands=[]
for f in fs:
    k=f.split('/')[-1][:-4]; t=txt.get(k,''); x=trim(load(f)); dur=len(x)/48000
    score=('¿' not in t)*2 + any(w in t.lower() for w in ['podés','tenés','querés','sabés','vos ','hacé','mirá','fijate']) + (2.5<dur<5.5)
    cands.append((score,dur,k,t,x))
cands.sort(key=lambda c:(-c[0],c[1]))
parts=[];tot=0;used=[]
for c in cands:
    if tot>11: break
    parts+= [c[4], np.zeros(int(0.3*48000))]; tot+=c[1]+0.3; used.append(c[3])
y=np.concatenate(parts); y=y/np.abs(y).max()*0.89
w=wave.open(out,'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(48000); w.writeframes((y*32767).astype(np.int16).tobytes())
print(spk, round(tot,1), ' | '.join(used))
