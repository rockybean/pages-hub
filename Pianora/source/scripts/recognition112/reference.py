"""Estimate lower-string partial balance at 5 attack phases on each training instrument."""
import json,sys,numpy as np
from pathlib import Path
from scipy.signal import resample_poly
from scipy.fft import rfft
src=Path(sys.argv[1]);bank={}
offsets=[0,12,19,24,28,31,34,36]
for row in json.loads((src/'cases.json').read_text()):
 if row['kind']!='single':continue
 root=row['keys'][0]
 if not 23<=root<=84:continue
 x=np.fromfile(src/(row['id']+'.raw'),'<f4')
 for rate in (44100,48000):
  y=x if rate==44100 else resample_poly(x,160,147)
  n=round(3072*rate/44100)
  win=np.hanning(n+1)[:-1]
  f=440*2**((np.array(offsets)+root-69)/12)
  bins=np.round(f[:,None]*np.array([.983,1,1.017])*8192/rate).astype(int)
  pos=np.rint(.15*rate+np.arange(0,12)*512-n/2).astype(int)
  a=np.abs(rfft(np.lib.stride_tricks.sliding_window_view(y,n)[pos]*win,8192)[:,bins]).max(axis=2)
  for i in range(5):
   z=a[i:i+7:2]
   bank.setdefault(str(rate)+'/'+str(root),[]).append(np.round(255*z/z.max()).astype(int).flatten().tolist())
Path(sys.argv[2]).write_text(json.dumps(dict(offsets=offsets,bank=bank),separators=(',',':')))
