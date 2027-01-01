from pathlib import Path
out=Path('public/scores')
out.mkdir(exist_ok=True)
def note(m,d,staff=1,v=1,tie='',chord=False):
 step='CCDDEFFGGAAB'[m%12]
 alter='<alter>1</alter>' if m%12 in (1,3,6,8,10) else ''
 if m in (44,56,46,58,51,63):
  step='DDEEFGGAABBC'[m%12];alter='<alter>-1</alter>'
 pitch=f'<pitch><step>{step}</step>{alter}<octave>{m//12-1}</octave></pitch>' if m else '<rest/>'
 ty={1:'16th',2:'eighth',3:'eighth',4:'quarter',6:'quarter',8:'half',16:'whole'}[d]
 return '<note>'+('<chord/>' if chord else '')+pitch+f'<duration>{d}</duration>'+(''.join(f'<tie type="{t}"/>' for t in tie.split()))+f'<voice>{v}</voice><type>{ty}</type>'+('<dot/>' if d in (3,6) else '')+f'<staff>{staff}</staff>'+('<notations>'+''.join(f'<tied type="{t}"/>' for t in tie.split())+'</notations>' if tie else '')+'</note>'
backup='<backup><duration>16</duration></backup>'
def save(id,bars,bpm):
 s='<?xml version="1.0" encoding="UTF-8"?><score-partwise version="4.0"><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1">'
 for i,b in enumerate(bars):
  s+=f'<measure number="{i+1}">'
  if i and id!='bach' and i%4==0:s+='<print new-system="yes"/>'
  if not i:s+=f'<attributes><divisions>4</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef></attributes><direction><direction-type><dynamics><mp/></dynamics></direction-type><sound tempo="{bpm}"/></direction>'
  s+=b+('<barline location="right"><bar-style>light-heavy</bar-style></barline>' if i==len(bars)-1 else '')+'</measure>'
 (out/(id+'.musicxml')).write_text(s+'</part></score-partwise>')
def folk(id,mel,bass,bpm):
 bars=[]
 for r,l in zip(mel.split(),bass):
  ds={2:[8,8],3:[4,4,8],4:[4]*4,5:[4,2,2,4,4]}[len(r)]
  if id=='ode' and len(r)==3:ds=[6,2,8] if r!='125' else [4,4,8]
  if r=='323435':ds=[4,2,2,2,2,4]
  bars.append(''.join(note(55 if r=='125' and x=='5' else [0,60,62,64,65,67,69][int(x)],d) for x,d in zip(r,ds))+backup+''.join(note(m,16//len(l),2,2) for m in l))
 save(id,bars,bpm)
folk('star','1155 665 4433 221 5544 332 5544 332 1155 665 4433 221',[[48],[53,48],[53,48],[43,48],[48,53],[48,43],[48,53],[48,43],[48],[53,48],[53,48],[43,48]],84)
folk('ode','3345 5432 1123 322 3345 5432 1123 211 2231 23431 23432 125 3345 5432 1123 211',[[48,43],[48,43],[48,43],[48,43],[48,43],[48,43],[48,43],[43,48],[43,48],[43,48],[43,50],[48,43],[48,43],[48,43],[48,43],[43,48]],92)
right=[[67,72,76],[69,74,77],[67,74,77],[67,72,76],[69,76,81],[66,69,74],[67,74,79],[64,67,72],[64,67,72],[62,66,72],[62,67,71],[64,67,73],[62,69,74],[62,65,71],[60,67,72],[57,60,65],[57,60,65],[55,59,65],[55,60,64],[58,60,64],[57,60,64],[57,60,63],[59,60,62],[55,59,62],[55,60,64],[55,60,65],[55,59,65],[57,60,66],[55,60,67],[55,60,65],[55,59,65],[55,58,64]]
middle=[64,62,62,64,64,62,62,60,60,57,59,58,57,56,55,53,53,50,52,55,53,48,53,53,52,50,50,51,52,50,50,48,48,47]
low=[60,60,59,60,60,60,59,59,57,50,55,55,53,53,52,52,50,43,48,48,41,42,44]+[43]*8+[36]*3
bars=[]
for i,(m,l) in enumerate(zip(middle,low)):
 if i<32:r=(note(0,2)+''.join(note(x,1) for x in right[i]*2))*2
 else:
  tail=[53,57,60,65,60,57,60,57,53,57,53,50,53,50] if i==32 else [67,71,74,77,74,71,74,71,67,71,62,65,64,62]
  r='<attributes><clef number="1"><sign>'+('F</sign><line>4' if i==32 else 'G</sign><line>2')+'</line></clef></attributes>'+note(0,2)+''.join(note(x,1) for x in tail)
 v=note(0,1,2,2)+note(m,3,2,2,'start')+note(m,4,2,2,'stop' if i<32 else 'stop start')
 bars.append(r+backup+(v*2 if i<32 else v+note(m,8,2,2,'stop'))+backup+(note(l,8,2,3)*2 if i<32 else note(l,16,2,3)))
bars.append(note(64,16)+note(67,16,chord=True)+note(72,16,chord=True)+backup+note(36,16,2,2)+note(48,16,2,2,chord=True))
save('bach',bars,60)
