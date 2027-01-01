"""Isolated note-only ONNX comparator. No pedal head or stream emulation."""
import json,sys,time,resource
from pathlib import Path
import numpy as np
import onnxruntime as ort
from scipy.signal import find_peaks
folder=Path(sys.argv[1])
opt=ort.SessionOptions();opt.intra_op_num_threads=2
net=ort.InferenceSession(str(folder/'piano_kong.onnx'),opt,providers=['CPUExecutionProvider'])
rows=[r for r in json.load(open(folder/'pcm/cases.json')) if r['compare']]
out=[]
for r in rows[:1]+rows:
 x=np.fromfile(folder/'pcm'/(r['id']+'.16000'),dtype='f')
 t=time.perf_counter()
 signals=np.pad(x,(0,160000-len(x)))[None]
 on,off,frame,velocity=net.run(None,{'waveform':signals})
 notes=[]
 for m,p in enumerate(on[0].T):
  for i in find_peaks(p,height=.3,distance=3)[0]:
   if i*160<len(x) and frame[0,i:i+8,m].max()>.1:notes.append([m+21,int(i*10)])
 out.append(dict(id=r['id'],hits=notes,ms=round((time.perf_counter()-t)*1000,3),rssKiB=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss))
json.dump(out[1:],open(Path(sys.argv[2] if len(sys.argv)>2 else 'validation/teaching')/'kong.json','w'))
