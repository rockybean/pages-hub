"""Extended evaluation only. PCM stays outside the repository."""
from pathlib import Path
import sys,json
import numpy as np
from scipy.signal import butter,sosfilt,resample_poly
src=Path(sys.argv[1])
out=Path(sys.argv[2]);out.mkdir(exist_ok=True)
r=44100
cases=[]
bank={}
for item in json.loads((src/'cases.json').read_bytes()):
 if item['kind']!='single': continue
 x=np.fromfile(src/(item['id']+'.raw'),'<f4')
 bank[item['v'],item['keys'][0]]=x
def record(tag,notes,times,v,gains,noise,rate):
 y=np.zeros(round((max(times)*.001+.56)*r))
 for m,t,g in zip(notes,times,gains):
  pcm=bank.get((v,m))
  if tag=="consecutive" and t==150:pcm=pcm[:round(.445*r)]*np.minimum(1,np.arange(round(.445*r),0,-1)/512)
  if pcm is None:return False
  start=round((t-150)*.001*r)
  y[start:start+len(pcm)]+=pcm[:len(y)-start]*g/max(1,len(notes)**.7)
 if noise:
  y+=noise*(.3*rng.standard_normal(len(y))+np.sin(np.arange(len(y))*2*np.pi*50/r))
 if rate!=r:y=resample_poly(y,160,147)
 k=len(cases)
 cases.append(dict(id=str(k),keys=notes,times=times,v=v,rate=rate,kind=tag,noise=noise))
 y.astype('<f4').tofile(out/(str(k)+'.raw'))
 return True
rng=np.random.default_rng(1897)
for m in range(21,109):
 for v,level,rate,noise in [('4',1,r,0),('14',1,r,0),('8',1,r,0),('pp',1,r,0),('mf',1,r,0),('ff',1,r,0),('4',.38,48000,0),('14',.6,48000,.00012),('8',.45,48000,.00018)]:
  if not record('single',[m],[150],v,[level],noise,rate):record('single',[m],[150],'4',[.52],noise,48000)
for tag,n,count in [('double',2,150),('triad',3,150),('four',4,150),('five',5,100),('sixPlus',6,100),('pedalMix',6,100),('consecutive',6,100)]:
 i=0
 while i<count:
  k=int(rng.integers(31,74))
  intervals=[0,int(rng.choice([3,4,5,7,12] if n==2 else [3,4])),7,int(rng.choice([10,11,12,14])),16,19,24,28]
  if n>=4 and i%2:intervals[0]=-12
  keys=[k+x for x in intervals[:n+(i%3 if tag=='sixPlus' else 0)]]
  times=[150]*len(keys)
  if tag in ['consecutive','pedalMix']:
   keys=[k,k+4,k+7,k+2,k+5,k+9]
   times=[150]*3+[430 if tag=='consecutive' else 342]*3
  v=['4','14','pp','ff'][i%4]
  if not all((v,m) in bank for m in keys):continue
  if tag=='consecutive':times[3:]=[490]*3
  if record(tag,keys,times,v,rng.uniform(.55,1.2,len(keys)),.00014 if i%3==1 else 0,48000 if i%5==0 else r):i+=1
(out/'cases.json').write_text(json.dumps(cases,separators=(',',':')))
print(len(cases))
