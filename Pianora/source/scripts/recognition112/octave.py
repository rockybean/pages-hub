"""Paired conditional attack classifier. No benchmark or score as input."""
from pathlib import Path
import json, sys, numpy as np
from scipy.signal import resample_poly
from scipy.fft import rfft
from sklearn.ensemble import HistGradientBoostingClassifier
rng=np.random.default_rng(21122)
src=Path(sys.argv[1]);bank={}
for row in json.loads((src/'cases.json').read_text()):
 if row['kind']!='single':continue
 x=np.fromfile(src/(row['id']+'.raw'),'<f4')
 bank[row['keys'][0],row['v']]=x/(np.std(x[6615:11615])+1e-6)
offs=[0,1,7,11,12,13,18,19,20,23,24,25,28,31,34,36,38,40,43,46,48]
X=[];Y=[]
for rate in [44100,48000]:
 n=round(3072*rate/44100)
 win=np.hanning(n+1)[:-1]
 # Model deployed on the same seven-octave filter bank. Perturb
 # strike time relative to analysis grid and relative gain between keys.
 for root in range(23,85):
  f=440*2**((np.array(offs)+root-69)/12)
  bins=np.round(f[:,None]*np.array([.983,1,1.017])*8192/rate).astype(int)
  for v in ['4','8','14','ff','mf','pp']:
   if (root,v) not in bank or (root+12,v) not in bank:continue
   def spec(m):
    x=bank[m,v]
    if rate!=44100:x=resample_poly(x,160,147)
    pos=np.rint(.15*rate+np.arange(-24,50)*128-n/2).astype(int)
    y=np.lib.stride_tricks.sliding_window_view(x,n)[pos]
    return rfft(y*win,8192)[:,bins]
   l=spec(root);u=spec(root+12)
   N=48
   above=rng.random(N)<.48
   shifts=rng.integers(-4,5,N)
   spread=rng.integers(-12,13,N)*above
   focus=rng.choice(2,N)*spread
   idx=24+shifts[:,None]+focus[:,None]+np.array([0,8,16,24,32])
   z=l[idx]+u[idx-spread[:,None]]*(above*rng.uniform(.22,1.55,N))[:,None,None,None]
   z=np.abs(z).max(axis=3)
   z*=np.exp(rng.normal(0,.06,(N,1,len(offs))))
   z/=z.max(axis=(1,2),keepdims=True)+1e-6
   z[:,:,f>9900]=0
   X.extend(np.column_stack([np.full(N,root),z.reshape(N,-1)]))
   Y.extend(above)
print('examples',len(X),flush=True)
model=HistGradientBoostingClassifier(max_iter=108,max_leaf_nodes=14,learning_rate=.12,random_state=7,early_stopping=False).fit(np.array(X),Y)
def tree(nodes,i):
 node=nodes[i]
 if node['is_leaf']:return round(float(node['value']),6)
 return [int(node['feature_idx']),round(float(node['num_threshold']),7),tree(nodes,node['left']),tree(nodes,node['right'])]
Path(sys.argv[2]).write_text(json.dumps(dict(offsets=offs,bias=model._baseline_prediction.item(),trees=[tree(g[0].nodes,0) for g in model._predictors]),separators=(',',':')))
