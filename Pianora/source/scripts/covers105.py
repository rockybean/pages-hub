from pathlib import Path
from math import sin,cos,pi
def cover(id,a,b,label,no,art):
 Path('public/covers/'+id+'.svg').write_text(f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400" width="300" height="400">
<title>{label}</title><defs><linearGradient id="paper" x2="0" y2="1"><stop stop-color="{a}"/><stop offset="1" stop-color="{b}"/></linearGradient>
<clipPath id="frame"><path d="M24 24H276V376H24Z"/></clipPath>
<filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".77" numOctaves="3" stitchTiles="stitch"/></filter></defs>
<rect width="300" height="400" fill="url(#paper)"/>
<g clip-path="url(#frame)" stroke="#e2c58e" fill="none">{art}</g>
<g stroke="#ddbf85" fill="none"><path stroke-width="1.6" d="M14 14H286V386H14Z"/><path stroke-width=".7" d="M20 35Q35 35 35 20H265Q265 35 280 35V365Q265 365 265 380H35Q35 365 20 365Z"/>
<path d="M60 323H137L150 318L163 323H240M137 323L150 328L163 323"/><circle cx="150" cy="323" r="2"/></g>
<g fill="#fff8e4" text-anchor="middle" font-family="Georgia,serif"><text x="150" y="55" font-size="13" letter-spacing="2">{no}</text><text x="150" y="354" font-size="21" letter-spacing="1">{label}</text></g>
<rect width="300" height="400" filter="url(#grain)" opacity=".07"/></svg>''')
farm='<circle fill="#edcf8b" cx="174" cy="138" r="34"/>'+''.join(f'<path d="M174 98V{63+i%3*4}" transform="rotate({i*6} 174 138)" stroke-width=".7"/>' for i in range(60))
farm+='''<path d="M14 174Q84 114 206 189L310 200V274H0Z" fill="#a49e63"/><path d="M0 209Q155 193 262 145L314 151V226H0Z" fill="#75794c"/>
<path d="M0 192 Q122 178 300 262V299H0Z" fill="#4b553b"/>'''
for i in range(12):
 farm+=f'<path d="M{100-i*5} {192-i*.2} Q{180-i*22} 210 {258-i*23} 290" stroke-width=".9"/>'
for i in range(4):
 x=210+i*14
 farm+=f'<path d="M{x} {166-i*4}q-9 -12 0 -{39+i%3*12}q9 28 0 {39+i%3*12}Z" fill="#384331"/>'
farm+='<path d="M18 219L290 270M18 234L290 285" stroke-width="5" stroke="#fff0c4"/>'
for i in range(6):
 farm+=f'<path d="M{33+46*i} {205+8.7*i}v44" stroke="#fff0c4" stroke-width="7"/>'
cover('farmer','#858257','#303e2c','Happy Farmer','SCHUMANN  ·  68/10',farm)
arab='<g transform="translate(150 185)">'
for i in range(12):
 arab+=f'''<g transform="rotate({30*i})"><path d="M0 -108C70 -68 -32 0 0 46C32 0 -70 -68 0 -108Z" stroke-width="1.2"/>
 <path d="M0 -116L-29 -64L0 -23L29 -64Z M0 -97L-8 -81L0 -73L8 -81Z" stroke-width=".7"/><ellipse cy="-65" rx="2" ry="4" fill="#f6db9b"/></g>'''
arab+='<circle r="114"/><circle r="118" stroke-dasharray="1 4" stroke-width="2"/><circle r="16" fill="#762f24"/><path d="M0 -13L6 0L0 13L-6 0Z" fill="#ffd994"/></g>'
cover('arabesque','#823e31','#461d1e','L’Arabesque','BURGMÜLLER  ·  100/2',arab)
moon='<circle cx="144" cy="135" r="58" opacity=".38"/><circle cx="144" cy="135" r="50" opacity=".6"/><circle cx="144" cy="135" r="41" fill="#fff8de"/><path d="M18 214L54 183 80 190 158 212 234 179 294 192V227H18Z" fill="#344458"/><path d="M18 204L59 197 172 219 287 196V304H18Z" fill="#192f40" stroke="none"/>'
for i in range(37):
 x=148+sin(i*4)*13;y=220+i*2.15;w=(18+i*.8)*(.7+.39*cos(i*1.7))
 moon+=f'<path d="M{x-w:.1f} {y:.1f}q{w:.1f} -1 {2*w:.1f} 0" stroke="#fff2c2" opacity="{.93-i*.017:.2f}"/>'
for j in range(15):
 moon+=f'<path d="M{23+j%4*8} {215+j*6}q50 -3 65 0m115 0q23 2 78 -1" stroke-width=".75" opacity=".56"/>'
cover('moonlight','#16243c','#394a56','Moonlight  ·  I','BEETHOVEN  ·  27/2',moon)
