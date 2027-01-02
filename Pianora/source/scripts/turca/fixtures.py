"""Create local full-length PCM fixtures from the app's licensed edition. Never commit PCM."""
import sys,hashlib,json,subprocess
import numpy as np
from pathlib import Path
from scipy.signal import resample_poly,sosfilt,butter
from functools import lru_cache
out=Path(sys.argv[1]);audio=Path(sys.argv[2])
notes=json.loads((out/'notes.json').read_text())
rate=44100
@lru_cache(None)
def sample(k,v):
 root=round(k/3)*3
 f=audio/(['C','D#','F#','A'][root%12//3]+str(root//12-1)+'v'+str(v)+'.mp3')
 x=np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-threads','1','-i',str(f),'-ar',str(rate),'-ac','1','-t','2','-f','f32le','-']),'<f4')
 if k!=root:x=resample_poly(x,1000,round(1000*2**((k-root)/12)))
 z=sosfilt(butter(2,24,fs=rate,btype='highpass',output='sos'),x-x[0])
 e=np.sqrt((z[:59904].reshape(-1,128)**2).mean(1))
 start=int(np.argmax(np.convolve(e,np.ones(4)/4,mode='valid')>e.max()*.115)*128)
 return x,start
def render(name,bpm,right=False,wet=False,rubato=False):
 ref=[]; y=np.zeros(rate*int(450*60/bpm*1.4+5),'f')
 def tick(q):
  return .65 + (q + (2*np.sin(q/9) if rubato else 0))*60/bpm
 for n in notes:
  if right and not n['right']:continue
  m=n['m'];t=tick(n['q']);v=n['vel'];duration=tick(n['q']+n['d'])-t
  x,offset=sample(m, 6 if v<.55 else 10 if v<.78 else 12)
  start=round(t*rate)-offset
  lo=max(0,offset-1300); end=min(len(x),offset+int(rate*(duration+(.55 if wet else .14))))
  idx=np.arange(lo,end)
  env=np.exp(-np.maximum(0,(idx-offset)/rate-duration)/(.16 if wet else .036))*np.minimum(1,(end-idx)/250)
  y[start+lo:start+end]+=x[lo:end]*(env*v)
  ref.append([m,round(t*1000,4),n['bar'],int(n['right']),int(n['d']<.1),n['q']])
 y=y[:int((tick(447)+1)*rate)]
 if wet:
  for j,scale in [(853,.17),(1650,-.083),(3277,.07)]: y[j:]+=y[:-j].copy()*scale
 y*=.61/max(abs(y.min()),abs(y.max()))
 if wet:y+=np.random.default_rng(912).normal(0,.001,len(y))
 data=y.astype('<f4').tobytes()
 (out/(name+'.raw')).write_bytes(data)
 (out/(name+'.json')).write_text(json.dumps(dict(ref=ref,rate=rate,sha=hashlib.sha256(data).hexdigest())))
 print(name,len(ref),len(y)/rate,flush=True)
for i in [120,180,90,150,60]:render(str(i),i)
render('right81',81,True)
render('variable',120,rubato=True)
render('tail',120,wet=True)
