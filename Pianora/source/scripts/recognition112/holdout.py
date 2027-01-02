"""Build independent paired trials, no training layers. Keep raw audio outside git."""
from pathlib import Path
import sys, subprocess, json, hashlib
import numpy as np
from functools import lru_cache
from scipy.signal import resample_poly, sosfilt, butter
audio,out,scores,ac=map(Path,sys.argv[1:5])
out.mkdir(exist_ok=True)
second='--independent' in sys.argv
rng=np.random.default_rng(1020321 if second else 9317112)
R=44100
def read(f,sec):
 return np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-threads','1','-i',str(f),'-ar',str(R),'-ac','1','-t',str(sec),'-f','f32le','-']),'<f4')
ambient=read(ac,18)
@lru_cache(None)
def load(k,v):
 root=round(k/3)*3
 f=audio/(['C','D#','F#','A'][root%12//3]+str(root//12-1)+'v'+str(v)+'.mp3')
 x=read(f,2)
 if k!=root:x=resample_poly(x,1000,round(1000*2**((k-root)/12)))
 z=sosfilt(butter(2,24,fs=R,btype='highpass',output='sos'),x-x[0])
 e=np.sqrt((z[:59904].reshape(-1,128)**2).mean(1))
 start=int(np.argmax(np.convolve(e,np.ones(4)/4,mode='valid')>e.max()*.115)*128)
 return x,start
rows=[]
def add(kind,seq,v=10,hold=.45,noise='',weights=None):
 # seq in milliseconds, relative to 200 ms lead-in
 if second:v={6:5,10:9,12:13}[v]
 rate=[44100,48000][(len(rows)+int(second))%2]
 y=np.zeros(round(R*(.85+max((t for t,m in seq),default=0)/1000)))
 for j,(t,m) in enumerate(seq):
  x,offset=load(m,v)
  i=round(R*(.2+t/1000))-offset
  hi=min(len(y)-i,offset+round(R*hold))
  lo=max(-i,0,offset-1323)
  y[i+lo:i+hi]+=x[lo:hi]*np.minimum(1,np.arange(hi-lo,0,-1)/620)*(weights[j] if weights else 1)
 y*=rng.uniform(.09,.64)/max(1e-5,abs(y).max())
 if noise:
  t=np.arange(len(y))/R
  if noise=='AC':
   i=rng.integers(0,len(ambient)-len(y))
   z=ambient[i:i+len(y)]
  if noise=='fan':z=np.sin(2*np.pi*59*t)+.32*np.sin(2*np.pi*118*t)+rng.normal(0,.22,len(t))
  if noise=='page':z=rng.normal(0,1,len(t))*np.exp(-((t-.32)/.05)**2)
  if noise=='echo':
   z=np.zeros_like(y)
   for i in [816,2141,4225]:z[i:]+=.16*y[:-i]
  else:z=z/max(1e-8,z.std())*(y.std()*.1 if seq else .002)
  y+=z
 if rate!=R:y=resample_poly(y,rate,R)
 b=y.astype('<f4').tobytes()
 (out/f'{len(rows)}.raw').write_bytes(b)
 rows.append(dict(kind=kind,rate=rate,v=v,ref=[[m,round(200+t,3)] for t,m in seq],sha=hashlib.sha256(b).hexdigest()))
for v in [6,10,12]:
 for m in range(21,109):add('single',[(0,m)],v)
for m in range(21,97):
 for j,g in enumerate([1,.43]):
  add('octave',[(0,m),(j*19,m+12)],[6,12][j],weights=[1,g] if m%2 else [g,1])
for size in range(2,7):
 for i in range(50):
  keys=sorted(rng.choice(np.arange(34,87),size,replace=False).tolist())
  add('chord'+str(size),[(0,k) for k in keys],[10,6,12][i%3])
for speed in (4,6,8,10,12):
 dt=1000/speed
 for mode in ['repeat','alternate','octaves','mixed','bass','arpeggio','pedal']:
  for root,v in [(41,10),(57,12),(64,6),(72,10)]:
   seq=[]
   for j in range(8):
    m=root+[0,4,7,12,16,12,7,4][j]
    keys=dict(repeat=[root],alternate=[root+j%2],octaves=[root,root+12],mixed=[root,root+4,root+7] if j%2==0 else [root+2],bass=([root-19] if j==0 else [])+[root+12+j%3],pedal=[root,root+7],arpeggio=[m])[mode]
    seq.extend((dt*j,k) for k in keys)
   add(f'{speed}-{mode}',seq,v,hold=.58 if mode in ('bass','pedal') else dt*.00106)
for noise in ['AC','fan','page','echo']:
 for k in range(33,86,4):
  add(noise,[(0,k),(0,k+7),(132,k+1),(260,k+4)],10,noise=noise)
 add(noise,[],noise=noise)
for r in json.loads(scores.read_text()):
 turca=r['id']=='turca'
 seq=r['parts'][0 if turca else 2]
 bpm=81 if turca else r['tempo']
 start=next(i for i,g in enumerate(seq) if g[2]==[66,78])-3 if turca else 0
 if not turca and r['id']=='sonata':start=next(i for i,g in enumerate(seq) if g[0]>=5)
 seq=seq[start:start+16]
 add('work-'+r['id'],[((q-seq[0][1])*60000/bpm,k) for b,q,keys in seq for k in keys],10,hold=.29)
(out/'ref.json').write_text(json.dumps(rows))
print(len(rows),sum(len(r['ref']) for r in rows))
