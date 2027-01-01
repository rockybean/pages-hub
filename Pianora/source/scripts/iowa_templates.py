"""Use mf only. 88-key ff recordings are held out of fitting."""
import numpy as np, json, pathlib,sys
bank=[]
for m in range(21,109):
 f=pathlib.Path(sys.argv[1])/f'mf-{m}.pcm'
 if not f.exists():
  bank.append([])
  continue
 x=np.fromfile(f,dtype='f')
 y=x[529:5137]
 s=np.abs(np.fft.rfft(y*np.hanning(len(y)),44100))
 bins=np.arange(24,9600)
 bins=bins[(s[bins]>s[bins-1])&(s[bins]>s[bins+1])]
 h=440*2**((m-69)/12)
 partials=[]
 for n in range(1,32):
  low=n*h-max(6,(.055 if m>=100 else .021)*n*h)
  high=n*h+max(6,min(.45*h,(.048 if m>=85 else .032)*n*h))
  peaks=[int(i) for i in bins if low<=i<=high]
  if peaks:
   peak=max(peaks,key=lambda i:s[i])
   partials.append((peak,s[peak]))
 best=max(v for _,v in partials)
 bank.append([[i,round(float(v/best),3)] for i,v in partials if v>=best*.072])
assert sum(bool(b) for b in bank)==85
open('steinway.json','w').write(json.dumps(bank))
