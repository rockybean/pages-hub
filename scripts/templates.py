import json,subprocess,numpy as np
bank=[]
for m in range(21,109,3):
 name=['C','Ds','Fs','A'][m%12//3]+str(m//12-1)
 x=np.frombuffer(subprocess.check_output(['ffmpeg','-loglevel','error','-i','public/audio/'+name+'v8.mp3','-t','0.5','-ar','44100','-ac','1','-f','f32le','-']),dtype='f')
 s=np.abs(np.fft.rfft(x[3300:3300+16384]*np.hanning(16384),44100))
 f=np.arange(24,9600)
 f=f[(s[f]>s[f-1])&(s[f]>s[f+1])]
 h=440*2**((m-69)/12)
 f=[int(i) for i in f if s[i]>s.max()*.045 and abs(i/h-round(i/h))<min(.4,.032*i/h+.012)][:24]
 bank.append([[i,round(float(s[i]/s.max()),3)] for i in f])
open('bank.json','w').write(json.dumps(bank))
