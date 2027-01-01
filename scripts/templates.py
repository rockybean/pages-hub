"""Extract sparse piano attack spectra. Use only velocity 8, not evaluation layers."""
import json,subprocess,numpy as np
bank=[]
for m in range(21,109,3):
 name=['C','Ds','Fs','A'][m%12//3]+str(m//12-1)
 x=np.frombuffer(subprocess.check_output(['ffmpeg','-loglevel','error','-i','public/audio/'+name+'v8.mp3','-t','0.5','-ar','44100','-ac','1','-f','f32le','-']),dtype='f')
 start=np.argmax(abs(x)>.001)
 y=x[start:start+4608]
 s=np.abs(np.fft.rfft(y*np.hanning(len(y)),44100))
 f=np.arange(24,9600)
 f=f[(s[f]>s[f-1])&(s[f]>s[f+1])]
 h=440*2**((m-69)/12)
 partials=[]
 for n in range(1,25):
  # Include stretched bass overtones and the sharp treble end. Ignore action noise.
  low=n*h-max(5,.022*n*h)
  high=n*h+max(5,min(.43*h,(.065 if m>=90 else .03)*n*h))
  peaks=[int(i) for i in f if low<=i<=high]
  if peaks:
   peak=max(peaks,key=lambda i:s[i])
   partials.append((peak,s[peak]))
 peak=max(v for _,v in partials)
 bank.append([[i,round(float(v/peak),3)] for i,v in partials if v>=peak*.055])
open('bank.json','w').write(json.dumps(bank))
