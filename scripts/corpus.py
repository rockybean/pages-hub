"""Generate paired test PCM outside the tree. No recorded user data."""
import numpy as np,sys,json,subprocess
from pathlib import Path
from scipy.signal import resample_poly,butter,sosfilt
from functools import lru_cache
out=Path(sys.argv[1]); out.mkdir(exist_ok=True)
mis=Path(sys.argv[2])
rate=44100
cases=[]
@lru_cache(None)
def load(k,v):
 if v in ['pp','ff','mf']:
  p=mis/f'{v}-{k}.pcm'
  if p.exists():return np.fromfile(p,dtype='<f4')
  return None
 base=round(k/3)*3
 if k!=base:return resample_poly(load(base,v),1000,round(1000*2**((k-base)/12)))
 f='public/audio/'+['C','Ds','Fs','A'][base%12//3]+str(base//12-1)+'v'+v+'.mp3'
 return np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-threads','1','-i',f,'-ac','1','-ar','44100','-t','2','-f','f32le','-']),dtype='<f4')
def add(kind,keys,v='4',gap=0,tail=.64,compare=False,atten=1,noise=0):
 start=.15
 y=np.zeros(round((start+.77+max(0,len(keys)-1)*gap)*rate),dtype='<f4')
 times=[]
 for i,k in enumerate(keys):
  x=load(k,v)
  if x is None:return
  # Use measured onset of each constituent to align recordings for mixtures.
  filtered=sosfilt(butter(2,24,fs=rate,btype="highpass",output="sos"),x-x[0])
  e=np.sqrt((filtered[:59904].reshape(-1,128)**2).mean(1))
  anchor=int(np.argmax(np.convolve(e,np.ones(4)/4,mode="valid")>e.max()*.115)*128)
  pos=round(rate*(start+gap*i))
  t=pos-anchor
  n=min(len(x),round(rate*tail)+anchor,len(y)-t)
  a=max(0,-t)
  y[t+a:t+n]+=x[a:n]*np.minimum(1,(n-np.arange(a,n))/480)*atten/(len(keys) if not gap else 2)
  times.append(round(pos*1000/rate))
 if noise:
  t=np.arange(len(y))/rate
  y+=noise*(np.sin(t*2*np.pi*50)+np.random.default_rng(144).normal(0,.35,len(y)))
 if kind=='impact':
  y[6000:8200]+=.04*np.random.default_rng(42).normal(size=2200)*np.exp(-np.arange(2200)/350)
 if kind=='speech':y=np.fromfile(out/'speech.raw',dtype='<f4')
 ident=str(len(cases))
 cases.append(dict(id=ident,kind=kind,v=v,keys=keys,times=times,compare=compare))
 y.tofile(out/(ident+'.raw'))
 if compare:
  for r in [22050,16000]:
   resample_poly(y,r,rate).astype('<f4').tofile(out/(ident+'.'+str(r)))
for k in range(21,109):
 for v in ['4','14','ff','pp','mf','8']:
  add('single', [k],v,compare=k in [21,36,48,60,61,72,87,96,108] and v in ['4','pp','ff'])
for k in range(36,76):
 for j,interval in enumerate([1,4,7,12]):
  v=['4','ff','14','pp'][(j+k)%4]
  add('double',[k,k+interval],v,compare=k in [45,60])
  add('triad',[k,k+[3,4,4,3][j],k+[7,7,9,10][j]],v,compare=k in [45,60])
 add('complex',[k-12,k,k+4,k+7]+([k+14] if k%2 else []),'4' if k%2 else 'ff', compare=k in [48,59])
 add('spread',[k,k+4,k+7],'4',.021,compare=k in [48,60])
for k in [36,48,55,60,63,69,72,84]:
 for gap in [.5,.25,.125,.095]:
  add('repeat'+str(round(gap*1000)),[k]*4,'4',gap,gap*.83,k in [48,69])
 add('tails',[k,k+4,k+7,k+12],'4',.19,1.2,True)
 add('tails',[k]*3,'4',.24,1.2,True)
 add('quietNoise',[k],'4',atten=.1,noise=.00018)
add('silence',[],compare=True)
add('fan',[],noise=.003,compare=True)
add('impact',[],compare=True)
if (out/'speech.raw').exists():add('speech',[],compare=True)
(out/'cases.json').write_text(json.dumps(cases))
print(len(cases))
# A fifth (or sixth/seventh) observation for every key, quieter replay at the
# second sample rate. Report this dependent replay separately.
for k in range(21,109):
 add('replay48',[k],'4',atten=.3)
 p=out/(cases[-1]['id']+'.raw')
 resample_poly(np.fromfile(p,'<f4'),160,147).astype('<f4').tofile(p)
 cases[-1]['rate']=48000
for k in range(43,60,2):
 add('arpeggio',[k,k+4,k+7,k+12],'14',.145,.109)
 add('rolledBass',[k-12,k,k+4,k+7],'4',.03)
 # Two hand attacks, overlapping tails of the first chord.
 add('pedalMix',[k,k+4,k+7,k+2,k+5,k+9],'4',.0)
 row=cases[-1]
 p=out/(row['id']+'.raw')
 data=np.zeros(48510,dtype='<f4')
 for i,m in enumerate(row['keys']):
  x=load(m,'4'); e=np.sqrt((x[:22016].reshape(-1,128)**2).mean(1))
  row['times'][i]=150+(300 if i>=3 else 0)
  j=round(row['times'][i]*44.1)-int(np.argmax(e>e.max()*.085)*128)
  data[j:]+=x[:len(data)-j]/6
 data.tofile(p)
(out/'cases.json').write_text(json.dumps(cases))
