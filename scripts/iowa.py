"""Download test prefixes only. Iowa MIS piano samples, Lawrence Fritts.
https://theremin.music.uiowa.edu/MIS.html permits use without restrictions.
"""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import re,sys,subprocess as sp,numpy as np
root='https://theremin.music.uiowa.edu/'
def get(url, size=529199):
 return sp.check_output(['curl','-fsSL','--retry','2','--range',f'0-{size}',root+url.replace(' ','%20')])
catalog=get('MISpiano.html').decode('latin1')
folder=Path(sys.argv[1]);folder.mkdir(exist_ok=True,parents=True)
def decode(row):
 path,dynamic,key,octave=row
 m=(int(octave)+1)*12+'C Db D Eb E F Gb G Ab A Bb B'.split().index(key)
 dest=folder/f'{dynamic}-{m}.pcm'
 if dest.exists():return
 try:
  audio=get(path,3527999 if dynamic=='ff' and m<24 else 529199)
  data=sp.check_output(['ffmpeg','-v','quiet','-threads','1','-i','pipe:0','-ac','1','-ar','44100','-t','19','-f','f32le','-'],input=audio)
  x=np.frombuffer(data,dtype='f')
  assert len(x)>66150
  # Align separate strikes before mixing. Keep 12 ms of lead-in.
  envelope=np.sqrt((x[:len(x)//128*128].reshape(-1,128)**2).mean(1))
  start=max(0,np.argmax(envelope>envelope.max()*.085)*128-529)
  x=x[start:start+88200]
  assert len(x)>60000 and np.max(abs(x))>0
  x.tofile(dest)
 except Exception as exc:print(path,exc,flush=True)
rows=re.findall('href="([^"]+/Piano\\.(mf|ff|pp)\\.([A-G]b?)([0-8])\\.aiff)"',catalog)
for dynamic in sys.argv[2:]:
 with ThreadPoolExecutor(4) as pool:list(pool.map(decode,[r for r in rows if r[1]==dynamic]))
 print(dynamic,len(list(folder.glob(dynamic+'-*.pcm'))),flush=True)
