"""Read MusicXML independently, checking attack, pitch, staff and time against the renderer."""
from xml.etree import ElementTree as ET
from fractions import Fraction as F
from pathlib import Path
import json,subprocess
render="""
import create from 'verovio/wasm'
import { VerovioToolkit } from 'verovio/esm'
import fs from 'node:fs'
const tk=new VerovioToolkit(await create())
const data={}
for(const id of ['star','ode','bach','elise','minuet']){
 tk.loadData(fs.readFileSync('public/scores/'+id+'.musicxml','utf8'))
 const {header,tracks}=tk.renderToMIDIJson()
 data[id]=tracks.map(t=>t.notes.map(n=>[n.ticks/header.ppq,n.midi,n.durationTicks/header.ppq]))
}
console.log(JSON.stringify(data))
"""
tracks=json.loads(subprocess.check_output(['node','--input-type=module','-e',render]))
for work,streams in tracks.items():
    expected=[[],[]];start=F(0)
    measures=ET.parse('public/scores/'+work+'.musicxml').findall('part/measure')
    for bar,b in enumerate(measures,1):
        cursor=last=extent=F(0)
        for item in b:
            if item.tag=='attributes' and item.find('divisions') is not None:div=int(item.findtext('divisions'))
            d=F(int(item.findtext('duration','0')),div)
            if item.tag=='backup':cursor-=d
            if item.tag=='forward':cursor+=d
            if item.tag=='note':
                if item.find('chord') is None:last=cursor;cursor+=d
                if item.find('pitch') is not None and item.find('tie[@type="stop"]') is None:
                    m=12*(1+int(item.findtext('pitch/octave')))+[0,2,4,5,7,9,11]['CDEFGAB'.index(item.findtext('pitch/step'))]+int(item.findtext('pitch/alter','0'))
                    staff=int(item.findtext('staff'))-1
                    expected[staff].append((float(start+last),m,bar,float(d)))
            extent=max(extent,cursor)
        start+=extent
    print(work,len(measures),float(start))
    for hand,events in enumerate(streams):
        # Compare chords as sets within a tick. Grace notes borrow time.
        ns=sorted(expected[hand],key=lambda n:(n[0],n[3]!=0,n[1]))
        assert len(ns)==len(events),(work,hand,len(ns),len(events))
        diff=[]
        for (t,m,d),(q,k,b,dur) in zip(sorted(events),ns):
            if m!=k or abs(t-q)>.003:diff.append((b,round(t-q,4),m,k,dur))
        print(hand,len(ns),len(diff),diff[:12])
        allowed={('minuet',0):[(8,1.5),(24,1.5)],('elise',0):[(47,.25),(47,.5),(50,.0583)]}
        assert all(m==k for _,_,m,k,_ in diff)
        assert [(b,t) for b,t,*_ in diff]==allowed.get((work,hand),[])
    assert (len(measures),float(start))==dict(star=(12,48),ode=(16,64),bach=(35,140),elise=(127,187.5),minuet=(64,192))[work]
