"""Re-engrave complete public-domain works from LilyPond note events. See SOURCES108."""
import sys
folder=__import__('pathlib').Path(sys.argv[1])
from fractions import Fraction
from pathlib import Path
from collections import defaultdict,Counter
from xml.etree import ElementTree as ET
import mido, json
def child(p,n,s=None,**kw):
 x=ET.SubElement(p,n,kw)
 if s!=None:x.text=str(s)
 return x
for key,title,source,fifths,bpm,length in [
 ('minor','Menuet · BWV Anh.115','Bach-Gesellschaft XLIII/2, 1894. Mutopia 76, Allen Garvin CC0',-2,90,72),
 ('melody','Melodie · Op.68 No.1','Schumann / Peters. Philippe Hézaine 2007, Mutopia 647 CC BY-SA 4.0 (footer BY-SA 2.5). Re-engraved and unfolded for study.',0,78,96),
 ('candour','La Candeur · Op.100 No.1','Burgmüller / Litolff, 19th century, Mutopia 202, Bas Wassink CC0',0,112,96),
 ('rain','Prelude · Op.28 No.4','Chopin / Peters, 1879. Mutopia 468, Magnus Lewis-Smith CC0',1,52,96),
 ('turca','Alla Turca · K.331 III','Mozart / AMA, XX (1878), with Mutopia 108 CC0 by Rune Zedeler & Chris Sawer. Repeats expanded.',0,108,48)]:
 name=key
 pickup=24 if key in ('rain','turca') else 0
 mid=mido.MidiFile(folder/(key+'.midi'))
 hits=Counter()
 for h,tr in enumerate(mid.tracks[1:]):
  t=0
  for e in tr:
   t+=e.time
   if e.type=='note_on' and e.velocity:
    hits[(h,round(24*t/mid.ticks_per_beat),e.note)]+=1
 rows=defaultdict(list)
 previous={}
 grace=defaultdict(list)
 for line in (folder/(key+'.log')).read_text().splitlines():
  if not line.startswith('ROW '):continue
  _,u,h,v,t,d,o,p,a,*_=line.split()
  h=int(h=='down')
  t,d=int(Fraction(t)*96),int(Fraction(d)*96)
  m=60+int(o)*12+[0,2,4,5,7,9,11][int(p)]+int(a)
  layer={'M':1,'B':3,'T':2,'1':1 if key!='melody' else 2,'2':2,'ii':2}[v]
  row=dict(m=m,h=h,t=t,d=d,layer=layer,p='CDEFGAB'[int(p)],a=int(a),o=int(o)+4,ties=[])
  if u!='0':
   grace[h,t].append(row)
   continue
  if not hits[h,t,m]:
   prev=previous[h,t,m]
   prev['ties'].append('start')
   row['ties'].append('stop')
  previous[h,t+d,m]=row
  bar=(1+(t-pickup)//length if pickup else t//length)
  rows[bar].append(row)
 order=list(range(max(rows)+1))
 if key=='candour':order=[*range(8),*range(8),*range(8,16),*range(8,15),*range(16,23)]
 root=ET.Element('score-partwise',version='4.0')
 child(child(root,'work'),'work-title',title)
 child(child(root,'identification'),'rights',source)
 child(child(child(root,'part-list'),'score-part',id='P1'),'part-name','Piano')
 part=child(root,'part',id='P1')
 expected=[];absolute=0
 for index,bar in enumerate(order,1):
  start=max(0,(bar-1)*length+pickup) if pickup else bar*length
  size=pickup if pickup and not bar else length
  node=child(part,'measure',number=str(index))
  if pickup and not bar:node.set('implicit','yes')
  if index==1:
   att=child(node,'attributes')
   child(att,'divisions',24)
   child(child(att,'key'),'fifths',fifths)
   sig=child(att,'time')
   child(sig,'beats',{'minor':3,'turca':2,'rain':2}.get(key,4))
   child(sig,'beat-type',2 if key=='rain' else 4)
   child(att,'staves',2)
   for staff,k,l in [('1','G',2),('2','F',4)]:
    clef=child(att,'clef',number=staff)
    child(clef,'sign','G' if key=='melody' else k);child(clef,'line',2 if key=='melody' else l)
   child(node,'sound',tempo=str(bpm))
  if key=='turca' and index in [50,130,178]:
   child(child(child(node,'attributes'),'key'),'fifths',0 if index==130 else 3)
  if key=='candour' and bar+1 in [15,21]:
   cl=child(child(node,'attributes'),'clef',number='2')
   child(cl,'sign','G' if bar==14 else 'F');child(cl,'line',2 if bar==14 else 4)
  marks={'minor':{1:'mp',33:'mf'},'melody':{1:'p',9:'mf',17:'p'},'candour':{1:'p',9:'p',14:'sf',23:'pp'},'rain':{1:'p',17:'f',21:'p',25:'pp'},'turca':{1:'p',50:'f',66:'p',114:'f',130:'p',178:'f',194:'f',223:'ff'}}[key]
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
     d=next(k for k in [96,72,48,24,12,8,6,3] if k<=gap)
     if gap%12==6:d=6
     assert d<=gap
     items.append((cursor,d,[]));cursor+=d
    if ch:
     d=ch[0]['d'];assert all(e['d']==d for e in ch)
     items.append((cursor,d,ch));cursor+=d
   assert cursor==size
   for i,(t,d,ch) in enumerate(items):
    if ch:
     for gr in grace.pop((h,t+start),[]):
      n=child(node,'note');child(n,'grace',slash='yes')
      pitch=child(n,'pitch');child(pitch,'step',gr['p'])
      if gr['a']:child(pitch,'alter',gr['a'])
      child(pitch,'octave',gr['o']);child(n,'voice',v);child(n,'type','32nd' if gr['d']==3 else 'eighth');child(n,'staff',h+1)
    for j,x in enumerate(ch or [None]):
     n=child(node,'note')
     if j:child(n,'chord')
     if x:
      pitch=child(n,'pitch');child(pitch,'step',x['p'])
      if x['a']:child(pitch,'alter',x['a'])
      child(pitch,'octave',x['o'])
     else:
      child(n,'rest')
      if v==2:n.set('print-object','no')
     child(n,'duration',d)
     ties=x['ties'] if x else []
     for flag in ties:child(n,'tie',type=flag)
     child(n,'voice',v)
     child(n,'type',{96:'whole',72:'half',48:'half',36:'quarter',24:'quarter',18:'eighth',16:'quarter',12:'eighth',8:'eighth',6:'16th',3:'32nd'}[d])
     if d in [72,36,18]:child(n,'dot')
     trip=d in [8,16]
     if trip:
      tm=child(n,'time-modification');child(tm,'actual-notes',3);child(tm,'normal-notes',2)
     if x and d!=96 and sum(k[0]==h for k in voices)>1:child(n,'stem','up' if v in (1,4,5) else 'down')
     child(n,'staff',h+1)
     if ch and not j and d<=12:
      for b in range(1,4 if d==3 else 3 if d==6 else 2):
       def beam(k):
        if not 0<=k<len(items):return False
        a,l,ns=items[k]
        return bool(ns) and a//24==t//24 and l<=12/(2**(b-1))
       prev,nxt=beam(i-1),beam(i+1)
       if prev or nxt:child(n,'beam','continue' if prev and nxt else 'begin' if nxt else 'end',number=str(b))
     notation=ET.Element('notations')
     for flag in ties:child(notation,'tied',type=flag)
     if trip and not j:
      if t%24==0:child(notation,'tuplet',type='start',number='1',**{'show-number':'actual' if index==1 else 'none','bracket':'no'})
      if (t+d)%24==0:child(notation,'tuplet',type='stop',number='1')
     if x and not j and key=='minor' and not h:
      orn={(8,0):'inverted-mordent',(9,24):'inverted-mordent',(13,0):'mordent',(15,48):'inverted-mordent',(38,24):'mordent',(47,0):'inverted-mordent'}
      code=orn.get((index-(16 if index in range(17,33) or index>48 else 0),t))
      if code: child(child(notation,'ornaments'),code)
     if x and not j and key=='rain' and x['a']==2:child(child(notation,'ornaments'),'turn')
     if len(notation):n.append(notation)
  absolute+=size
  if index==len(order):child(child(node,'barline',location='right'),'bar-style','light-heavy')
 print(name,len(order),absolute/24,len(expected))
 ET.ElementTree(root).write('public/scores/'+name+'.musicxml',encoding='utf-8',xml_declaration=True)
 Path('validation/v108/'+name+'.json').write_text(json.dumps(sorted(expected),separators=(',',':')))
