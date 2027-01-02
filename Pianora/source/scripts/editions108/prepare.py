"""Run from a temporary directory with the pinned Mutopia LilyPond sources."""
from pathlib import Path
import subprocess
dump=(Path(__file__).parent.parent/'editions105/dump').read_text().replace('ROW ~a','ROW ~a ~a').replace('(ly:context-id (ly:context-parent ctx))','(ly:moment-grace t) (ly:context-id (ly:context-parent ctx))')
for key,file,r,l in [('minor','anna-magdalena-05','voiceone','voicetwo'),('melody','schumann-op68-01-melodie','upper','lower'),('candour','25EF-01','vOne','vThree'),('rain','Chop-28-4','playRH','playLH'),('turca','KV331_3_RondoAllaTurcaNotes','right','left')]:
 s=Path(file+'.ly').read_text().split('\\score')[0].replace('\\include "nederlands.ly"','')
 if key=='turca':
  # The final two endings use manual repeatCommands. Write out both.
  s=s[:s.index('  \\set Score.repeatCommands')]+r"""  \rightco \rightcoa \rightco \rightcoat \rightf
 }
 """+s[s.index('left = {'):]
  s=s[:s.index('  \\set Timing.measureLength')]+r""" a,4 \leftc \stra a8-. a8-. \leftf }"""
 pre=r'\time 2/4 ' if key=='turca' else ''
 extra=r' \new Voice = "T" { \vTwo }' if key=='candour' else ''
 score=r'\score { \unfoldRepeats \new PianoStaff << \new Staff = "up" << \new Voice = "M" { '+pre+'\\'+r+' }'+extra+r' >> \new Staff = "down" << \new Voice = "B" { '+pre+'\\'+l+r' } >> >> \layout {\context { \Voice \consists #logger }} \midi {} }'
 if key=='candour':score=score.replace(r'\unfoldRepeats','')
 Path(key+'.ly').write_text(s+'\n'+dump+score)
 subprocess.run(['lilypond','-dno-print-pages',key+'.ly'],stdout=open(key+'.log','w'),stderr=open(key+'.err','w'))
