"""Engraved ex libris, in the same 3:4 format as the existing editions."""
from pathlib import Path
def repeat(n,angle,s):
 return ''.join(f'<g transform="rotate({i*angle:g} 150 144)">{s}</g>' for i in range(n))
def make(id,title,no,bg,ink,gold,art):
 Path('public/covers/'+id+'.svg').write_text(f'''<svg viewBox="0 0 300 400" width="300" height="400" xmlns="http://www.w3.org/2000/svg">
<defs><filter id="grain"><feTurbulence baseFrequency=".56" numOctaves="3" stitchTiles="stitch"/></filter></defs>
<rect width="300" height="400" fill="#{bg}"/><g fill="none" stroke="#{gold}" stroke-width="1.6">
<rect x="12" y="12" width="276" height="376"/><path d="M40 20H260Q260 40 280 40V360Q260 360 260 380H40Q40 360 20 360V40Q40 40 40 20Z"/>
{art}
<path d="M59 265H140l10 -5 10 5H241M94 352H206"/></g>
<g text-anchor="middle" fill="#{ink}" font-family="Georgia,Songti SC,serif"><text x="150" y="305" font-size="28">{title}</text><text x="150" y="333" font-size="16" letter-spacing="1">{no}</text></g><rect width="300" height="400" filter="url(#grain)" opacity=".06"/></svg>''')
windows=''.join(f'<g transform="translate({d} {abs(d)*.5})"><path d="M118 {218-abs(d)*.5}V112 Q118 78 150 56Q182 78 182 112V{218-abs(d)*.5}ZM150 56V{218-abs(d)*.5} M118 116H182M118 162H182 M118 112Q150 120 182 112 M118 112Q118 76 150 104Q182 76 182 112"/><circle cx="150" cy="83" r="9"/></g>' for d in [-68,0,68])
make('minor','G 小调小步舞曲','BWV Anh. 115','203f37','f3e6c7','b6aa80',windows+'<path d="M40 223H260M65 231H235M92 238H208"/>')
def leaves():
 return ''.join(f'<g transform="rotate({a} 150 144)"><path d="M150 47Q124 43 124 21Q148 24 150 47M150 54Q170 51 179 35Q157 33 150 54" transform="translate(0 10)"/></g>' for a in [*range(30,151,15),*range(210,331,15)])
make('melody','旋律','Op. 68  ·  Nº 1','f4e8cd','5c3d29','aa7953',leaves()+''.join(f'<path d="M56 {148+i}C105 {34+i} 178 {243+i} 243 {116+i}"/>' for i in range(0,29,7))+'<path stroke-width="5" d="M165 170C85 196 132 42 161 80C195 118 76 172 140 218Q160 229 181 214"/>')
make('candour','坦率','La Candeur','b3bc95','283c2b','fff5d5',repeat(8,45,'<path d="M150 144C220 65 130 29 140 64C156 85 201 35 150 40Q117 62 150 144"/><circle cx="150" cy="57" r="4"/>')+'<circle cx="150" cy="144" r="34" fill="#b3bc95"/>'+repeat(6,60,'<ellipse cx="150" cy="127" rx="6" ry="14"/>'))
make('rain','E 小调前奏曲','Op. 28  ·  Nº 4','28384b','fff5d5','c6ac80','<path fill="#101e2d" d="M83 230V123a67 67 0 0 1 134 0V230Z"/><path d="M150 56V230 M83 122H217M83 172H217M73 235H227"/><circle fill="#ead9b4" cx="182" cy="99" r="15"/>'+''.join(f'<path opacity=".{i%4+1}" d="M{42+i*13} {40+(j*41+i*i)%175}l-8 31"/>' for i in range(18) for j in range(4)))
make('turca','土耳其进行曲','K. 331  ·  III','813d2d','fff5d5','d3ad68',repeat(24,15,'<path d="M150 32L163 80 150 102 137 80Z M150 35V78"/><circle cx="150" cy="88" r="3"/>')+repeat(8,45,'<rect x="118" y="112" width="64" height="64"/>')+'<circle cx="150" cy="144" r="20" fill="#d3ad68"/>')
