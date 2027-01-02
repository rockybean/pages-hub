"""Decoded sample levels (dBFS), first 500ms RMS and active 50ms frame P95–P05 range."""
import subprocess, json, numpy as np
from pathlib import Path
def db(x):
    return round(float(20*np.log10(max(x,1e-10))),2)
rows={}
for f in sorted(Path('public/audio').glob('*.mp3')):
    x=np.frombuffer(subprocess.check_output(['ffmpeg','-loglevel','error','-i',str(f),'-ar','44100','-ac','2','-f','f32le','-']),dtype='<f4').reshape(-1,2)
    rms=lambda a: np.sqrt(np.mean(a**2))
    frames=np.sqrt(np.mean(x[:len(x)//2205*2205].reshape(-1,4410)**2,axis=1))
    lo,hi=np.percentile(frames[frames>frames.max()*.01],[5,95])
    rows[f.stem]=dict(peak=db(abs(x).max()),rms=db(rms(x)),attack=db(rms(x[:22050])),range=db(hi/lo),monoLoss=db(rms(x.mean(axis=1))/rms(x)))
assert len(rows)==90
Path('validation/v107/samples.json').write_text(json.dumps(rows,indent=2))
for layer in [4,8,14]:
    print(sorted((v['attack'],k) for k,v in rows.items() if k.endswith('v'+str(layer))))
