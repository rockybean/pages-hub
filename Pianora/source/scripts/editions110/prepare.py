"""Run in an isolated temp directory with three pinned public-domain transcriptions."""
from pathlib import Path
import subprocess
dump=(Path(__file__).parent.parent/'editions105/dump').read_text().replace('ROW ~a','ROW ~a ~a').replace('(ly:context-id (ly:context-parent ctx))','(ly:moment-grace t) (ly:context-id (ly:context-parent ctx))')
for key,file in [('leaf','25EF-05'),('dream','SchumannOp15No07'),('sonata','K545-1')]:
 if __import__('os').environ.get('ONLY') not in (None,key):continue
 s,score=Path(file+'.ly').read_text().split('\\score',1)
 s=s.replace('\\include "nederlands.ly"','')
 if key=='leaf':
  s=s.replace('\\repeat volta 2','').replace('\\alternative','')
  parts=[r'\Global \VoiceI',r'\Global \VoiceII']
 elif key=='sonata':
  parts=[p.split('    }\n    \\new Staff')[0].rsplit('\n    }',1)[0] for p in score.split('\\new Staff {')[1:]]
 else:
  s=s[:s.index('pedaltr =')]+s[s.index('viola ='):]
  parts=[r'\key f \major \partial 4 << \viola \violatwo \oboes >>',r'\key f \major << \oboestwo \bassvoicestwo \bassvoices >>']
 score=r'\score { \unfoldRepeats \new PianoStaff << \new Staff = "up" { \new Voice = "M" { '+parts[0]+r' } } \new Staff = "down" { \new Voice = "B" { '+parts[1]+r' } } >> \layout {\context { \Voice \consists #logger }} \midi {} }'
 Path(key+'.ly').write_text(s+'\n'+dump+score)
 subprocess.run(['lilypond','-dno-print-pages',key+'.ly'],check=True,stdout=open(key+'.log','w'),stderr=open(key+'.err','w'))
