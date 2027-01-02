"""Pianora collection • draw the sixteen textless engraved bookplates."""
from math import sin,cos,pi
from pathlib import Path
def path(d,w=1.7,fill='none',extra=''):
 return f'<path d="{d}" fill="{fill}" stroke-width="{w}" {extra}/>'
def circ(x,y,r,w=1.4,fill='none',extra=''):
 return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}" stroke-width="{w}" {extra}/>'
def group(s,t='',extra=''):
 return f'<g transform="{t}" {extra}>{s}</g>'
def spin(s,n,offset=0):
 return ''.join(group(s,f'rotate({offset+i*360/n:.3f})') for i in range(n))
def mirror(s):return s+group(s,'scale(-1 1)')
def at(s,x,y):return group(s,f'translate({x} {y})')
def poly(n,r,d=0):
 return 'M'+' '.join(f'{r*sin(i*2*pi/n+d):.2f},{-r*cos(i*2*pi/n+d):.2f}' for i in range(n))+'Z'
def glint(r):return spin(path(f'M0 0Q2 -2 0 -{r}Q-2 -2 0 0',.9,'currentColor'),4)
def bloom(n,r):
 return spin(path(f'M0 0 Q{-r*.36} {-r*.62} 0 {-r}Q{r*.36} {-r*.62} 0 0Z',1.6,'var(--bg)')+path(f'M0 -3V{-r*.74}',1),n)+circ(0,0,r*.14,1,'currentColor')
def branch():
 return path('M0 0Q26 -26 16 -62')+path('M9 -11Q-5 -17 1 -33Q11 -28 9 -11M16 -24Q22 -43 35 -43Q32 -29 16 -24M18 -41Q6 -47 8 -59Q21 -54 18 -41M17 -56Q13 -69 24 -75Q26 -64 17 -56',1.1,'currentColor')
def arch(x,y,r,h):
 return path(f'M{x-r} {y+h}V{y}a{r} {r} 0 0 1 {2*r} 0v{h}Z',2.1)
def fan(r,n):
 return ''.join(path(f'M0 0L{r*cos(i*pi/n):.2f},{-r*sin(i*pi/n):.2f}',1.4) for i in range(n+1))
def moon(x,y,r):return circ(x,y,r,1,'currentColor')+circ(x,y,r+5,1)
def waters(y):
 return ''.join(path(f'M{-73+i*4} {y+i*6}q17 -3 29 0t28 0m5 0q15 -3 25 0t{57-8*i} 0',1.35) for i in range(7))
motifs=[
('star','173f38',spin('<ellipse rx="29" ry="80" stroke-width="1.2"/>',4)+spin(path('M0 -69L6 -14L0 0L-6 -14Z',1.4,'currentColor'),4)+spin(path('M0 -48L6 -12L0 0L-6 -12Z',1.6,'var(--bg)'),4,45)+spin(at(glint(6),0,-67),8,22.5)+circ(0,0,9,2,'var(--bg)')+glint(6)),
('ode','944936',at(fan(76,22)+path('M-32 0A32 32 0 0 1 32 0Z',2,'var(--bg)')+path('M-24 0A24 24 0 0 1 24 0Z',1,'currentColor'),0,8)+waters(14)+at(glint(8),0,66)),
('bach','1c3856',spin(path(poly(4,74),2.3)+path(poly(4,66),1),4,22.5)+spin(path('M0 -74L24 -24L0 -9L-24 -24Z',1.7),8)+circ(0,0,36,2,'var(--bg)')+bloom(8,28)),
('elise','772e3c',at(group(branch(),'scale(1.15 1.25)'),-8,68)+path('M-42 55C-18 67 9 51 -13 25C-46 -14 -15 -46 23 -30C59 -14 32 13 22 -1',2.4)+at(bloom(7,35),-12,-30)+at(group(branch(),'scale(-.78 .7) rotate(-25)'),-10,51)+at(glint(9),43,-37)),
('minuet','708878',arch(0,-17,49,76)+arch(0,-17,43,70)+at(fan(43,8),0,-17)+path('M0 -17V53M-43 6H43M-22 -17V53M22 -17V53M-54 60H54',2)+mirror(path('M0 51Q0 21 22 21T43 0M0 44Q-4 26 17 17'))+at(glint(8),0,-17)),
('farmer','626436',moon(22,-33,18)+path('M-72 1Q-33 -21 8 -5T72 -3M-65 -1Q-25 15 14 2T73 3M-63 21Q0 29 62 8M-63 29Q0 37 62 16',2)+''.join(path(f'M-25 2Q{-27+6*i} 20 {-60+13*i} {41+20*sin(i*pi/10):.1f}',1.4)for i in range(10))+''.join(path(f'M{x} {y}l3 -3 3 3v29h-6Z',1.6,'var(--bg)')for x,y in [(-54,10),(-32,14),(-10,14),(12,11),(34,7),(54,3)])+path('M-62 -34H-22M-48 -42H-8M-36 -26H-27')),
('arabesque','692f24',spin(path('M0 -78Q-28 -47 -7 -31Q10 -13 0 -7Q-10 -13 7 -31Q28 -47 0 -78Z',1.65)+at(glint(5),0,-61),12)+circ(0,0,30,1.6,'var(--bg)')+bloom(12,26)),
('moonlight','253d54',moon(-15,-30,22)+path('M-74 2Q-52 -6 -12 1T36 -3T74 2M-76 8H76M14 -32H49M24 -25H61')+waters(16)+''.join(path(f'M{-31+i*2} {12+i*6}h{33-4*i}',2.8) for i in range(8))+at(glint(5),37,-41)),
('minor','314f47',arch(0,-13,53,69)+mirror(arch(23,-13,20,63)+at(fan(20,4),23,-13)+path('M23 -13V50M3 10H43M3 48Q39 22 43 0M0 62Q52 60 62 12',1.65))+at(bloom(6,11),0,-45)+path('M-57 57H57',2.5)),
('melody','f0e4ca',''.join(path(f'M-68 {-10+i*6}C-25 {-61+i*6} 13 {51+i*6} 68 {-26+i*6}',1.6)for i in range(5))+group(at(branch(),-2,0),'rotate(-33) scale(.85)')+group(at(branch(),-18,-18),'rotate(154) scale(.95)')+at(bloom(5,15),-29,-37)+at(glint(9),36,39)),
('candour','aab58a',mirror(at(branch(),9,44)+group(at(branch(),0,0),'translate(33 49) scale(.75) rotate(20)')+path('M0 64Q37 54 55 -11M0 34Q35 10 2 -25'))+at(bloom(8,29),0,-30)+at(glint(10),0,5)+path('M0 64V2',2.1)),
('rain','303f51',arch(0,-17,44,74)+moon(-15,-30,13)+path('M0 -61V57M-44 -8H44M-44 24H44M-50 58H50',2.6)+''.join(path(f'M{x} {y}l-4 15',1.15)for x in range(-58,65,11)for y in range(-54+(x*x%21),45,25)if (x*x+y*y)<4200 and (x+15)**2+(y+30)**2>415)+path('M-37 65H37')),
('turca','994833',circ(0,0,76,2)+circ(0,0,56,1.8)+spin(path('M0 -72L6 -65L0 -58L-6 -65Z',1,'currentColor'),24)+spin(path('M0 -52L11 -29L0 -10L-11 -29Z',2),12)+circ(0,0,22,1.8,'var(--bg)')+spin(path(poly(4,17),1.6),2,45)+glint(11)),
('leaf','889352',path('M-29 63Q-6 46 2 -8Q6 -47 35 -65M-15 48Q-24 25 -57 14Q-56 42 -15 48M-1 12Q-45 4 -44 -40Q-6 -29 -1 12M2 -7Q21 -40 55 -32Q39 -3 2 -7M-5 31Q13 0 60 8Q34 47 -5 31M7 -32Q-15 -41 -6 -72Q11 -59 7 -32M-1 12L-32 -26M-5 31L42 14M2 -7L38 -26',2.3)+at(glint(7),32,43)+at(glint(4),-58,-8)),
('dream','5e6384',arch(0,-14,47,66)+moon(14,-28,19)+path('M-22 -54V52M-47 6H47M-54 53H54M-64 27h101Q32 18 19 19Q8 -4 -13 17Q-33 6 -42 20Q-56 16 -64 27Z M-32 42H64Q58 29 48 33Q29 14 13 36Q-23 27 -32 42Z',1.9,'var(--bg)')+at(glint(6),-6,-41)+at(glint(4),-33,-18)),
('sonata','203e76',arch(0,-5,55,55)+arch(0,-5,43,55)+arch(0,-5,27,55)+at(fan(26,10),0,-5)+mirror(path('M24 50V0H47V50M29 6V43M35 6V43M41 6V43M21 49H49M21 -5H50M0 57H52M0 64H39',2)+at(glint(6),35,-38))+at(glint(8),0,23))
]
for i,(key,bg,s) in enumerate(motifs):
 gold=['e8cc8f','ffdd9f','e6c991','f3d7ad','fff0c7','ffe4aa','f0c17c','efdfb5','dccca4','826339','465c42','e7cca1','ffda91','fff2b9','f7db9e','f9daa0'][i]
 ink='#'+gold
 edge=spin(path('M-101 -115v-25h25M-101 -126Q-89 -126 -87 -140M-101 -112L-93 -120',1.5)+at(glint(4),-94,-133),2)
 frame=edge+group(edge,'scale(-1 1)')
 crest=mirror(path('M5 -107Q19 -121 34 -111Q26 -105 16 -111M34 -111H56',1.4))+at(glint(9),0,-110)
 border=frame+crest+group(crest,'scale(1 -1)')+circ(0,0,86,1.6)+circ(0,0,90,1,'none','stroke-dasharray="1 4"')+spin(at(glint(5),0,-91),4)
 motif=s.replace('var(--bg)','#'+bg)
 svg=f'''<svg xmlns="http://www.w3.org/2000/svg" width="240" height="320" viewBox="0 0 240 320" color="{ink}">
 <defs><linearGradient id="spine"><stop stop-opacity=".27"/><stop offset=".025" stop-color="white" stop-opacity=".18"/><stop offset=".046" stop-opacity=".12"/><stop offset=".08" stop-color="white" stop-opacity=".05"/><stop offset="1" stop-opacity=".09"/></linearGradient>
 <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".52 .74" numOctaves="2" seed="17"/></filter></defs>
 <rect width="240" height="320" fill="#{bg}"/><rect width="240" height="320" filter="url(#grain)" opacity=".075"/>
 <rect width="240" height="320" fill="url(#spine)"/>
 <g stroke="currentColor" fill="none" stroke-linejoin="round" stroke-linecap="round">
 <rect x="12" y="12" width="216" height="296" stroke-width="2"/><rect x="18" y="18" width="204" height="284"/>
 <g transform="translate(120 160)">{border}{motif}</g></g></svg>'''
 Path('public/covers/'+key+'.svg').write_text(svg)
