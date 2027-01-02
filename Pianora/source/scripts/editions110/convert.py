"""Re-engrave complete public-domain works from LilyPond note events. See SOURCES110."""
import sys
folder=__import__('pathlib').Path(sys.argv[1])
from fractions import Fraction
from pathlib import Path
from collections import defaultdict,Counter
from xml.etree import ElementTree as ET
import mido, json,re
def child(p,n,s=None,**kw):
 x=ET.SubElement(p,n,kw)
 if s!=None:x.text=str(s)
 return x
for key,title,source,fifths,bpm,length in [
 ('leaf','Innocence · Op.100 No.5','Burgmüller / Collection Litolff, 19th century. Bas Wassink, Mutopia 214 CC0.',-1,98,72),
 ('dream','Träumerei · Op.15 No.7','Schumann / Leichte Stucke, 1900. Ying-Chun Liu, Mutopia 504 CC0.',-1,58,96),
 ('sonata','Allegro · K.545 I','Mozart / AMA XX (1878) with Alejandro Sierra, Mutopia 998 CC BY-SA 4.0. Unfolded and re-engraved for study, same license.',0,120,96)]:
 name=key
 pickup=24 if key=='dream' else 0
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
  layer={'M':1,'B':3,'viola':1,'violatwo':2,'oboe':5,'bassvoice':3,'bassvoicetwo':4,'oboetwo':6}[v]
  row=dict(m=m,h=h,t=t,d=d,layer=layer,p='CDEFGAB'[int(p)],a=int(a),o=int(o)+4,ties=[])
  digit=re.search(r'fingering-event \(\) ([1-5])',line)
  if digit:row['finger']=digit.group(1)
  if not h and key=='sonata' and t%2688 in [0,48,72,408,504] and t<5376:
   row['finger']={0:1,48:3,72:5,408:1,504:1}[t%2688]
  if not h and key=='leaf' and t in (0,24,48,72,144,186):
   row['finger']={0:4,24:4,48:4,72:3,144:5,186:1}[t]
  if u!='0':
   grace[h,t+(6 if key=="sonata" and t%96==90 else 0),layer].append(row)
   continue
  if not hits[h,t,m] and not hits[1-h,t,m] and (h,t,m) in previous:
   prev=previous[h,t,m]
   prev['ties'].append('start')
   row['ties'].append('stop')
  previous[h,t+d,m]=row
  bar=(1+(t-pickup)//length if pickup else t//length)
  rows[bar].append(row)
 order=list(range(max(rows)+1))
 if key=='leaf':order=[*range(8),*range(7),8,*range(9,17),*range(9,17)]
 if key=='dream':order=[*range(9),*range(1,25)]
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
   child(sig,'beats',3 if key=='leaf' else 4)
   child(sig,'beat-type',4)
   child(att,'staves',2)
   for staff,k,l in [('1','G',2),('2','F',4)]:
    clef=child(att,'clef',number=staff)
    child(clef,'sign',k);child(clef,'line',l)
   child(node,'sound',tempo=str(bpm))
  if key=='sonata':
   pitches=[x['m'] for x in rows[bar] if x['h']]
   treble=min(pitches or [40])>=53 and max(pitches or [40])>64
   if index==1 or treble!=lastClef:
    attrs=att if index==1 else child(node,'attributes')
    cl=att.findall('clef')[1] if index==1 else child(attrs,'clef',number='2')
    cl.clear();cl.set('number','2')
    child(cl,'sign','G' if treble else 'F');child(cl,'line',2 if treble else 4)
   lastClef=treble
  marks={'leaf':{1:'p',9:'p',14:'f'},'dream':{2:'p'},'sonata':{1:'mp',5:'p',29:'mp',33:'p'}}[key]
  if bar+1 in marks:
   direction=child(node,'direction',placement='below')
   child(child(child(direction,'direction-type'),'dynamics'),marks[bar+1]);child(direction,'staff',1)
  for (h,t,m),count in hits.items():
   if start<=t<start+size:
    side=next((x['h'] for x in rows[bar] if x['t']==t and x['m']==m),h)
    expected.append([absolute+t-start,side,m])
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
     for gr in grace.get((h,t+start,v),[]):
      # F3 tied out of the last grace into a held note (source lines 306, 324).
      # Emit the pitch once, anchored to its main note in this edition.
      if key=="dream" and gr["m"]==53 and any(o["m"]==gr["m"] for o in ch) and not hits[h,t+start,gr["m"]]:continue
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
     if x and 'finger' in x:
      child(child(notation,'technical'),'fingering',x['finger'])
     if x and not j and key=='sonata' and not h and (
       (bar<56 and ((bar%28 in [14,16] and t==0) or (bar%28==3 and t==24)))
       or (index in [25,53,98,143] and t==0)):

      child(child(notation,'ornaments'),'trill-mark')
     if len(notation):n.append(notation)
  absolute+=size
  if index==len(order):child(child(node,'barline',location='right'),'bar-style','light-heavy')
 print(name,len(order),absolute/24,len(expected))
 ET.ElementTree(root).write('public/scores/'+name+'.musicxml',encoding='utf-8',xml_declaration=True)
 Path('validation/v110/'+name+'.json').write_text(json.dumps(sorted(expected),separators=(',',':')))
