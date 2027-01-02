"""Encode pitched events from LilyPond and check independent MIDI attacks.
Run inside a temporary directory containing the three licensed transcriptions.
See validation/V105.md. No project audio is used in this conversion.
"""
from fractions import Fraction
from pathlib import Path
from collections import defaultdict,Counter
from xml.etree import ElementTree as ET
import mido, json
def child(p,n,s=None,**kw):
 x=ET.SubElement(p,n,kw)
 if s!=None:x.text=str(s)
 return x
for key,name,title,source,fifths,bpm in [
 ('farm','farmer','Fröhlicher Landmann, Op. 68 No. 10','R. Schumann / Peters 7000 (1887), Mutopia 659, Philippe Hézaine, CC BY-SA 4.0 (also credited BY-SA 2.5). Adapted for study; pickup numbered separately.',-1,100),
 ('arab','arabesque','L’Arabesque, Op. 100 No. 2','F. Burgmüller / Collection Litolff (19th century), Mutopia 203, Bas Wassink, CC0. Repeats expanded.',0,126),
 ('moon','moonlight','Sonata quasi una fantasia, Op. 27 No. 2 · I','L. van Beethoven / Berners 1908, Mutopia 276, Stewart Holmes, CC BY-SA 2.5. Voices re-engraved for study.',4,52)]:
 mid=mido.MidiFile('/tmp/v105/'+key+'-out.midi')
 hits=Counter()
 for h,tr in enumerate(mid.tracks[1:]):
  t=0
  for e in tr:
   t+=e.time
   if e.type=='note_on' and e.velocity:
    hits[(h,round(24*t/mid.ticks_per_beat),e.note)]+=1
 rows=defaultdict(list)
 previous={}
 for line in Path('/tmp/v105/'+key+'.log').read_text().splitlines():
  if not line.startswith('ROW '):continue
  _,h,v,t,d,o,p,a,*_=line.split()
  h=int(h=='down')
  t,d=int(Fraction(t)*96),int(Fraction(d)*96)
  m=60+int(o)*12+[0,2,4,5,7,9,11][int(p)]+int(a)
  layer=({'M':1,'T':2,'1':2} if not h else {'B':3,'T':4,'M':5,'1':3 if key=='moon' else 4,'2':6})[v]
  row=dict(m=m,h=h,t=t,d=d,layer=layer,p='CDEFGAB'[int(p)],a=int(a),o=int(o)+4,ties=[])
  if not hits[h,t,m]:
   assert (h,t-d,m) not in hits or (h,t,m) in previous
   prev=previous[h,t,m]
   prev['ties'].append('start')
   row['ties'].append('stop')
  previous[h,t+d,m]=row
  bar=(1+(t-12)//96 if key=='farm' else t//(48 if key=='arab' else 96))
  rows[bar].append(row)
 length=48 if key=='arab' else 96
 order=list(range(max(rows)+1))
 if key=='arab':
  assert len(order)==33
  order=[0,1,*range(2,10),*range(2,9),10,*range(11,27),*range(11,26),*range(27,33)]
 root=ET.Element('score-partwise',version='4.0')
 child(child(root,'work'),'work-title',title)
 child(child(root,'identification'),'rights',source)
 child(child(child(root,'part-list'),'score-part',id='P1'),'part-name','Piano')
 part=child(root,'part',id='P1')
 expected=[];absolute=0
 for index,bar in enumerate(order,1):
  start=(max(0,(bar-1)*96+12) if key=='farm' else bar*length)
  size=12 if key=='farm' and not bar else length
  node=child(part,'measure',number=str(index))
  if size==12:node.set('implicit','yes')
  if index==1:
   att=child(node,'attributes')
   child(att,'divisions',24)
   child(child(att,'key'),'fifths',fifths)
   sig=child(att,'time')
   child(sig,'beats',4 if key=='farm' else 2)
   child(sig,'beat-type',2 if key=='moon' else 4)
   child(att,'staves',2)
   for staff,k,l in [('1','G',2),('2','F',4)]:
    clef=child(att,'clef',number=staff)
    child(clef,'sign',k);child(clef,'line',l)
   child(node,'sound',tempo=str(bpm))
  marks={'moon':{1:'pp',28:'p',42:'pp',63:'p',68:'pp'},'farm':{1:'mf',10:'f',16:'mf'},'arab':{1:'p',12:'f',20:'p',31:'f',32:'sf'}}[key]
  if bar+1 in marks:
   direction=child(node,'direction',placement='below')
   child(child(child(direction,'direction-type'),'dynamics'),marks[bar+1]);child(direction,'staff',1)
  for (h,t,m),count in hits.items():
   if start<=t<start+size:expected.append([absolute+t-start,h,m])
  voices=defaultdict(lambda:defaultdict(list))
  for x in rows[bar]:voices[x['h'],x['layer']][x['t']-start].append(x)
  for h in [0,1]:
   if not any(k[0]==h for k in voices):voices[h,h*2+1][0]=[]
  for z,((h,v),voice) in enumerate(sorted(voices.items())):
   if z:child(child(node,'backup'),'duration',size)
   cursor=0
   items=[]
   for t,ch in sorted(voice.items())+[(size,[])]:
    assert t>=cursor,(bar,t,cursor)
    while cursor<t:
     gap=t-cursor
     d=8 if gap%12 or cursor%12 else next(k for k in [96,72,48,24,12,6] if k<=gap)
     if gap%12==6:d=6
     assert d<=gap
     items.append((cursor,d,[]));cursor+=d
    if ch:
     d=ch[0]['d'];assert all(e['d']==d for e in ch)
     items.append((cursor,d,ch));cursor+=d
   assert cursor==size
   for i,(t,d,ch) in enumerate(items):
    for j,x in enumerate(ch or [None]):
     n=child(node,'note')
     if j:child(n,'chord')
     if x:
      pitch=child(n,'pitch');child(pitch,'step',x['p'])
      if x['a']:child(pitch,'alter',x['a'])
      child(pitch,'octave',x['o'])
     else:
      child(n,'rest')
      if v in (4,5) or key=='moon' and v==1 and len(voices)>2:n.set('print-object','no')
     child(n,'duration',d)
     ties=x['ties'] if x else []
     for flag in ties:child(n,'tie',type=flag)
     child(n,'voice',v)
     child(n,'type',{96:'whole',72:'half',48:'half',36:'quarter',24:'quarter',18:'eighth',16:'quarter',12:'eighth',8:'eighth',6:'16th'}[d])
     if d in [72,36,18]:child(n,'dot')
     trip=d in [8,16]
     if trip:
      tm=child(n,'time-modification');child(tm,'actual-notes',3);child(tm,'normal-notes',2)
     if x and d!=96 and sum(k[0]==h for k in voices)>1:child(n,'stem','up' if v in (1,4,5) else 'down')
     child(n,'staff',h+1)
     if ch and not j and d<=12:
      for b in range(1,3 if d==6 else 2):
       def beam(k):
        if not 0<=k<len(items):return False
        a,l,ns=items[k]
        return bool(ns) and a//24==t//24 and l<=12/b
       prev,nxt=beam(i-1),beam(i+1)
       if prev or nxt:child(n,'beam','continue' if prev and nxt else 'begin' if nxt else 'end',number=str(b))
     notation=ET.Element('notations')
     for flag in ties:child(notation,'tied',type=flag)
     if trip and not j:
      if t%24==0:child(notation,'tuplet',type='start',number='1',**{'show-number':'actual' if index==1 else 'none','bracket':'no'})
      if (t+d)%24==0:child(notation,'tuplet',type='stop',number='1')
     if x and not j and key=='arab' and (h==1 and bar in [0,1] or d==12 and i and items[i-1][1]==6):child(child(notation,'articulations'),'staccato')
     if len(notation):n.append(notation)
  absolute+=size
  if index==len(order):child(child(node,'barline',location='right'),'bar-style','light-heavy')
 print(name,len(order),absolute/24,len(expected))
 ET.ElementTree(root).write('public/scores/'+name+'.musicxml',encoding='utf-8',xml_declaration=True)
 Path('validation/v105/'+name+'.json').write_text(json.dumps(sorted(expected),separators=(',',':')))
