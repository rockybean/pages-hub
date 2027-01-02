"""Calibration corpus of original random attacks. No score data or held-out layers."""
import sys,json
from pathlib import Path
import numpy as np
from scipy.signal import lfilter
root,out=map(Path,sys.argv[1:3])
R=44100
bank={}
for r in json.loads((root/'cases.json').read_text()):
    if r['kind']!='single' or r['rate']!=R:continue
    x=np.fromfile(root/(r['id']+'.raw'),'<f4')[5815:]
    bank[r['v'],r['keys'][0]]=x
for part in range(4):
    rng=np.random.default_rng(11510+part)
    y=np.zeros(190*R,'f')
    ref=[]
    for bar in range(37):
        v=rng.choice(['4','8','8','14','pp','mf','ff'])
        velocity=rng.uniform(.5,1.25)
        shape=rng.choice([.025,.04,.05,.16])
        step=rng.uniform(.079,.235)
        start=bar*5+.23
        for hand in range(rng.integers(1,3)):
            pulse=step*(1 if not hand else rng.choice([1,2,2,3]))
            t=start
            lo,hi=(53,85) if not hand else (32,67)
            base=rng.integers(lo,hi)
            size=rng.integers(1,4)
            fixed=rng.random()<.18
            while t<start+4.35:
                if not fixed:base=int(np.clip(base+rng.choice([-7,-3,-2,-1,0,1,2,3,4,5]),lo,hi))
                keys=[0] if size==1 or rng.random()<.31 else [0,12] if size==2 else [0,rng.choice([3,4,5,7]),rng.choice([8,10,12,14])]
                spread=rng.choice([0,0,0,.012,.022,.032])
                for j,key in enumerate(keys):
                    k=base+key
                    u=t+j*spread
                    if any(abs(u-s)<.065 and k==m for m,s in ref[-125:]):continue
                    note=bank.get((v,k),bank['8',k])
                    attack=round(u*R)
                    duration=pulse*rng.uniform(.65,1.4) if not spread or j==len(keys)-1 else spread
                    end=min(len(note),800+int(R*(duration+shape*4)))
                    env=np.exp(-np.maximum(0,(np.arange(end)-800)/R-duration)/shape)
                    gain=velocity*rng.uniform(.38,1.15)
                    if part%2==0:gain*=.05/(np.std(note[:5500])+.0005)
                    y[attack-800:attack-800+end]+=gain*note[:end]*env
                    ref.append((int(k),u))
                t+=pulse
    y=lfilter([1,rng.uniform(-.56,.49)],[1],y)
    if part%2:y[1005:]+=y[:-1005].copy()*.15
    y*=.65/np.max(abs(y))
    y+=rng.normal(0,.00023,len(y))
    y.astype('<f4').tofile(out/f'mix{part}.raw')
    (out/f'mix{part}.json').write_text(json.dumps(ref))
