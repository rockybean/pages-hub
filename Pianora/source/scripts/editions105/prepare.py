from pathlib import Path
for key,file,vs in [('moon','moonlight1-a4.ly',['topmain','topsecondary','bottom']),('arab','25EF-02.ly',['MD','MS']),('farm','farmer.ly',['upper','lower'])]:
 s=Path(file).read_text()
 s=s[:s.index('\\book' if key=='moon' else '\\score')]
 s=s.replace('\\include "nederlands.ly"','')
 s='\n'.join(x for x in s.split('\n') if 'override-auto-beam-setting' not in x and 'font-encoding' not in x)
 score='\\score { \\new PianoStaff << \\new Staff = "up" <<\\new Voice = "M" { \\'+vs[0]+' }'
 if key=='moon':score+=' \\new Voice = "T" { \\topsecondary }'
 score+=' >> \\new Staff = "down" <<\\new Voice = "B" { \\'+vs[-1]+' } >> >> \\layout {\\context { \\Voice \\consists #logger }} \\midi {} }'
 Path(key+'-out.ly').write_text(s+Path('dump').read_text()+score)
