"""Train shared per-key onset head. Input bank: corpus.py single notes only.
No score, benchmark cases, holdout layers or user signals in the model."""
import numpy as np, torch, torch.nn as nn, time, json, sys
from scipy.signal import lfilter
from scipy.fft import rfft
from pathlib import Path
torch.set_num_threads(2);torch.manual_seed(1512)
rng=np.random.default_rng(1512)
bank={}
folder=Path(sys.argv[1])
for row in json.loads((folder/'cases.json').read_text()):
 if row['kind']!='single' or row['rate']!=44100:continue
 x=np.fromfile(folder/(row['id']+'.raw'),'<f4')
 # Retain attack and natural decay, trim preceding room audio.
 a=x[6615-800:].copy()
 bank[row['v'],row['keys'][0]]=a/(np.std(a[:5000])+1e-6)
R=44100
offs=np.array([-19,-12,-7,-2,-1,0,1,2,7,11,12,13,18,19,20,24,28,31,34,36,38,40,43])
ts=np.array([-6,-4,-2,0,2,4,6])
taper=np.hanning(3073)[:-1].astype('f')
def synth():
 y=np.zeros(512*68,'f')
 seq=[]
 root=int(rng.integers(24,88))
 layer=rng.choice(['8','8','14','4','mf','ff','pp'])
 chord=rng.choice(8)
 offsets=[[0],[0],[0,12],[0,12],[0,7],[0,4,7],[0,3,7,12],[-12,0,4,7,12,19]][chord]
 same=rng.random()<.47
 space=rng.uniform(.072,.224)
 time=rng.uniform(.118,.155)
 sustain=rng.random()<.42
 spread=rng.choice([0,0,0,0,.005,.017,.036])
 limit=1 if rng.random()<.18 else 6
 while time<.594 and limit:
  limit-=1
  if not same:
   root=int(np.clip(root+rng.choice([-12,-5,-3,-2,-1,1,2,3,4,7]),21,100))
   if rng.random()<.47:offsets=list(np.unique(rng.integers(0,22,rng.integers(1,6))))
  for diff in offsets:
   m=root+diff
   if not 21<=m<=108:continue
   note=bank.get((layer,m),bank['8',m])
   t=round(R*(time+rng.random()*spread))
   dur=min(len(note),len(y)-t+800,int(800+R*(.52 if sustain else space*rng.uniform(.82,1.6))))
   amp=rng.uniform(.28,1.1)
   env=np.minimum(1,np.arange(dur,0,-1)/rng.uniform(280,980))
   y[t-800:t-800+dur]+=note[:dur]*(env*amp)
   seq.append((m,t/512))
  time+=space
 # A second, independently timed voice with random rolled chords and
 # short leading notes. No repertoire, score positions or target keys.
 if rng.random()<.54:
  key=rng.integers(39,87)
  beat=rng.uniform(.078,.224)
  u=rng.uniform(.096,.16) if rng.random()<.55 else seq[0][1]*512/R
  while u<.575:
   key=int(np.clip(key+rng.choice([-5,-3,-2,-1,0,1,2,4,7]),32,92))
   intervals=rng.choice(5)
   roll=rng.choice([0,0,0,.016,.025,.037])
   for i,j in enumerate([[0],[0],[0,12],[0,4,7],[0,7]][intervals]):
    m=key+j
    t=round(R*(u+i*roll))
    if any(n==m and abs(t-stamp*512)<R*.062 for n,stamp in seq):continue
    note=bank.get((layer,m),bank['8',m])
    duration=rng.choice([beat*.85,.3,beat*1.04,.04])
    dur=min(len(note),len(y)-t+800,int(800+R*(duration+.1)))
    env=np.exp(-np.maximum(0,(np.arange(dur)-800)/R-duration)/.033)
    y[t-800:t-800+dur]+=note[:dur]*(env*rng.uniform(.26,1.22))
    seq.append((m,t/512))
   u+=beat
 # Frequency-response and noise augmentation independent of key.
 if rng.random()<.6:
  j=rng.integers(250,1510)
  y[j:]+=rng.uniform(-.35,.35)*y[:-j].copy()
 y=lfilter([1,rng.uniform(-.76,.8)],[1],y).astype('f')
 y/=np.max(np.abs(y))+.001
 y+=rng.normal(0,10**rng.uniform(-5,-1.96),len(y))
 return y,seq

def make():
 y,seq=synth()
 x=np.lib.stride_tricks.sliding_window_view(y,3072)[::512]*taper
 mag=np.abs(rfft(x,8192))
 bins=np.arange(2,154)
 pitch=440*2**((bins-69+rng.uniform(-.18,.18))/12)
 idx=np.rint(pitch[:,None]*np.array([.983,1,1.017])*8192/R).astype(int)
 z=mag[:,np.clip(idx,1,4096)].max(axis=2)
 z[:,pitch>9900]=0
 peak=z.max(axis=1)
 # frame i centred at (i+3) hops
 if not seq:return None
 ms,tt=np.array(seq).T
 frames=np.arange(6,57)
 targets=np.unique(ms.astype(int))
 rivals=np.unique((targets[:,None]+[-19,-12,-1,1,7,12,19,24]).ravel())
 k=np.r_[np.repeat(targets,15),rng.choice(rivals,68),rng.integers(21,109,32),np.repeat(ms,4)].astype(int).clip(21,108)
 f=rng.choice(frames,len(k))
 f[-4*len(ms):]=np.round(np.repeat(tt,4)-3+rng.uniform(-2.75,2.75,4*len(ms))).astype(int).clip(6,56)
 delta=f[:,None]+3-tt
 delta[k[:,None]!=ms]=1000
 d=abs(delta).min(axis=1)
 positive=np.clip((2.35-d)/1.35,0,1)
 feat=z[f[:,None,None]+ts[None,:,None],k[:,None,None]+offs-2]
 power=peak[f[:,None]+ts].max(axis=1)
 logs=np.log1p(1000*feat/(power[:,None,None]+1e-6))*.25
 reg=np.exp(-((k[:,None]-np.arange(21,110,11))**2)/140.)
 return np.column_stack([logs.reshape(len(k),-1),reg,positive]).astype('f')

cache=Path(sys.argv[2])
cache=cache.with_suffix('.44100-multi.npy')
if not cache.exists():
 data=[]
 for i in range(12500):
  a=make()
  if a is not None:data.append(a)
  if i%1000==0:print('examples',i,flush=True)
 np.save(cache,np.concatenate(data))
data=torch.from_numpy(np.load(cache))
# Internal development split. Final benchmark uses three different sample layers.
n=int(len(data)*.95)
net=nn.Sequential(nn.Linear(data.shape[1]-1,96),nn.ReLU(),nn.Linear(96,48),nn.ReLU(),nn.Linear(48,20),nn.ReLU(),nn.Linear(20,1))
optimizer=torch.optim.AdamW(net.parameters(),lr=.003)
for epoch in range(18):
 if epoch in (10,15):optimizer.param_groups[0]['lr']*=.3
 net.train()
 for b in torch.randperm(n).split(4096):
  row=data[b]
  logits=net(row[:,:-1]).flatten()
  loss=nn.functional.binary_cross_entropy_with_logits(logits,row[:,-1])
  optimizer.zero_grad();loss.backward();optimizer.step()
 with torch.no_grad():
  p=net(data[n:,:-1]).flatten().sigmoid();t=data[n:,-1]
  print(epoch,float(loss),int((p>.5).sum()),int((t>.5).sum()),int(((p>.5)&(t>.5)).sum()),flush=True)
  layers=[dict(b=l.bias.numpy().round(6).tolist(),w=l.weight.numpy().astype(float).round(6).tolist()) for l in net if type(l)==nn.Linear]
  Path(sys.argv[3]).write_text(json.dumps(dict(offsets=offs.tolist(),time=ts.tolist(),layers=layers),separators=(',',':')))
