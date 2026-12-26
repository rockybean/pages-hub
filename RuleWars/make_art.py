from PIL import Image,ImageDraw,ImageFont
import random, math
from pathlib import Path
out=Path('assets')
out.mkdir(exist_ok=True)
rng=random.Random(34)
def rgb(h):
 return tuple(bytes.fromhex(h.lstrip('#')))
def tone(c,f):
 return tuple(min(255,int(v*f)) for v in c[:3])
def sprite(name,c,frame=0,damage=0):
 im=Image.new('RGBA',(32,32));d=ImageDraw.Draw(im)
 r=d.rectangle;p=d.polygon;l=d.line
 r((2,3,29,29),fill='#050c14');r((3,2,28,30),fill='#050c14')
 p([(4,3),(27,3),(29,6),(29,26),(26,29),(5,29),(2,26),(2,6)],fill=tone(c,.37))
 r((5,4,26,5),fill=tone(c,.9));r((3,7,4,24),fill=tone(c,.69))
 r((7,7,24,25),fill='#152430');r((8,8,23,23),fill=tone(c,.31))
 for x,y in [(5,5),(25,5),(5,25),(25,25)]:
  r((x-1,y-1,x+2,y+2),fill='#111a24');r((x,y,x+1,y+1),fill=tone(c,.86));d.point((x,y),fill='#cfdeea')
 for a in range(17):
  x=7+(a*11+frame//8)%18;y=7+(a*7)%18
  d.point((x,y),fill=tone(c,.48))
 if name in ['core','enemy','beam','charge','shield']:
  p([(16,7),(24,15),(23,19),(16,25),(8,18),(8,13)],fill=tone(c,.48))
  p([(16,8),(23,15),(16,23),(9,16)],fill=tone(c,.73+frame*.035))
  p([(16,10),(20,15),(16,20),(12,15)],fill=c)
  p([(16,11),(18,14),(15,17),(13,15)],fill='#e1fffe' if name!='enemy' else '#fff2bb')
  l([(5,16),(8,16)],fill=c);l([(24,16),(27,16)],fill=c)
 elif name in ['shot','rapid','spread','cannon']:
  p([(8,12),(14,8),(20,10),(24,12),(24,20),(17,23),(8,20)],fill=tone(c,.6))
  r((12,12,26,19),fill=tone(c,.91));r((13,14,27,17),fill='#14232d');r((24,13,27,18),fill=c)
  if name in ['rapid','spread']:l([(12,10),(23,10)],fill=c);l([(12,21),(23,21)],fill=c)
 elif name in ['drone','guard','repair','boost']:
  r((9,9,22,22),outline=c);r((11,11,20,20),fill='#0c1e26')
  if name=='repair':r((14,11,17,20),fill=c);r((11,14,20,17),fill=c)
  else:p([(12,12),(19,15),(12,20),(14,15)],fill=c)
 elif name in ['mine','snare']:
  for x in range(8,22,4):l([(x,22),(x+4,18)],fill=c,width=2)
  r((10,9,22,17),outline=tone(c,.8));r((13,11,19,15),fill=c)
 elif name in ['blade','spike','ram']:
  p([(16,8),(19,13),(24,13),(21,18),(22,23),(16,20),(11,23),(12,18),(8,14),(14,13)],fill=c)
  r((14,14,18,18),fill='#344555');d.point((15,15),fill='#f1f7ff')
 else:
  for i in range(3):r((8+i,8+i,23-i,23-i),outline=tone(c,.45+i*.11))
  if name in ['plain','light']:
   l([(10,10),(21,21)],fill=tone(c,.9),width=2);l([(21,10),(10,21)],fill=tone(c,.75),width=2)
  else:
   for y in [12,16,20]:l([(10,y),(21,y)],fill=tone(c,.92))
 if damage:
  l([(11,3),(11,9),(16,13),(13,18),(17,22)],fill='#070e16',width=1+int(damage>1))
  if damage>1:p([(24,22),(31,19),(31,32),(21,32),(25,27)],fill=(0,0,0,0));l([(23,5),(20,10),(26,15)],fill='#0d121b')
 return im
colors='697f9a a3b5c7 667084 70aeae 59cee0 4cb0d0 6fc8ed f1a96a ffb753 72dfdb b685ed db9bff c4dae7 eab487 fa8f6d 64edab 9ee585 5ad7ff 8edd98 ffd179 55e9ed ff6259'.split()
names='plain steel heavy light shot rapid spread cannon mine snare beam charge blade spike ram drone guard shield repair boost core enemy'.split()
for name,color in zip(names,colors):
 for damage in range(3):
  sprite(name,rgb(color),damage=damage).save(out/f'block-{name}{("-"+str(damage)) if damage else ""}.png')
for name,color in [('core','55e9ed'),('enemy','ff6259')]:
 for frame in range(8):sprite(name,rgb(color),frame).save(out/f'{name}-{frame}.png')
for n in range(24):
 im=Image.new('RGB',(32,32),['#172733','#1b293a','#1d2c3a','#1a2a36'][n%4]);d=ImageDraw.Draw(im)
 d.line([(0,31),(31,31),(31,0)],fill='#111e29');d.line([(1,30),(1,1),(30,1)],fill='#263848')
 for j in range(24):
  x,y=rng.randrange(3,29),rng.randrange(3,29);d.line([(x,y),(x+rng.randrange(1,4),y)],fill=rng.choice(['#263746','#233443','#14232d']))
 for x,y in [(3,3),(28,3),(3,28),(28,28)]:d.point((x,y),fill='#405463')
 if n in [14,15,16,17]:d.rectangle((2,8,29,24),fill='#263746',outline='#394e5e')
 if n in [18,19]:
  for y in range(5,29,4):d.line([(3,y),(28,y)],fill='#0d1922',width=2)
 if n in [20,21]:
  for x in range(-7,32,7):d.line([(x,29),(x+7,23)],fill='#665638',width=2)
 if n>=22:d.rectangle((1,12,30,19),fill='#0d1a23');d.line([(1,15),(30,15)],fill='#34636a');d.point((n,16),fill='#5dabad')
 im.save(out/f'tile-{n}.png')
# Perspective illustration with manually placed platforms, armor, pipes and lights.
w,h=600,340
im=Image.new('RGB',(w,h));d=ImageDraw.Draw(im)
for y in range(h):
 d.line((0,y,w,y),fill=(6+y//42,15+y//34,20+y//23))
def P(x,y,z=0):return (int(430+(x-y)*16),int(110+(x+y)*8-z))
def tile(x,y,z,c):
 p=[P(x,y,z),P(x+1,y,z),P(x+1,y+1,z),P(x,y+1,z)]
 d.polygon(p,fill=c,outline=tone(c,.7))
 return p
def slab(x,y,z,high,c,accent=None):
 a,b,c1,e=[P(x,y,z),P(x+1,y,z),P(x+1,y+1,z),P(x,y+1,z)]
 _,bb,cc,ee=[P(x,y,z-high),P(x+1,y,z-high),P(x+1,y+1,z-high),P(x,y+1,z-high)]
 d.polygon([e,c1,cc,ee],fill=tone(c,.49),outline='#08141a');d.polygon([b,c1,cc,bb],fill=tone(c,.31),outline='#08141a')
 d.polygon([a,b,c1,e],fill=c,outline=tone(c,1.34))
 if accent:
  ax,ay=a;d.polygon([(ax,ay+3),(ax+11,ay+8),(ax,ay+13),(ax-11,ay+8)],fill=tone(accent,.36),outline=tone(accent,.62))
  d.polygon([(ax,ay+5),(ax+7,ay+8),(ax,ay+11),(ax-7,ay+8)],fill=accent)
  d.line([(ax-2,ay+7),(ax+3,ay+7)],fill='#e8fcfa')
  d.line([(e[0]+3,e[1]+3),(c1[0]-4,c1[1]+3)],fill=tone(accent,.65),width=1)
 else:
  ax,ay=a;d.line([(ax-9,ay+7),(ax,ay+3),(ax+9,ay+7)],fill=tone(c,1.5));d.line([(ax-5,ay+9),(ax,ay+12),(ax+5,ay+9)],fill=tone(c,.55),width=2)
  for dx,dy in [(-10,8),(10,8),(0,3),(0,13)]:d.point((ax+dx,ay+dy),fill=tone(c,1.7))
for i in range(52):
 x=140+i*10+rng.randrange(10); y=rng.randrange(25,107); sh=rng.randrange(15,60);ww=rng.randrange(10,31)
 d.rectangle((x,y,x+ww,y+sh),fill=rng.choice(['#12252d','#13272f','#172c35','#10212a']),outline='#1b3039')
 for yy in range(y+4,y+sh,5):
  if rng.random()<.43:d.line((x+3,yy,x+ww-3,yy),fill=rng.choice(['#203b45','#2e4b52','#31595c']))
for x,y in [(278,43),(359,39),(510,46),(559,55)]:
 d.rectangle((x-3,y,x+4,y+52),fill='#213c45');d.line((x,y-13,x,y+25),fill='#39555c');d.rectangle((x-4,y-2,x+5,y+1),fill='#447d7a');d.point((x,y-13),fill='#fc9a67')
for xy in range(-13,23):
 for x in range(-7,14):
  y=xy-x
  if -6<=y<=15:
   c=rng.choice([(26,43,52),(29,47,55),(31,50,58),(33,52,59),(23,38,48)])
   poly=tile(x,y,0,c)
   px,py=poly[0]
   for j in range(7):
    dx=rng.randrange(-10,11);dy=8+rng.randrange(-4,5)
    d.line((px+dx,py+dy,px+dx+2,py+dy),fill=tone(c,rng.choice([.77,1.2])))
   if x in [-5,12] or y in [-4,13]:
    d.line([poly[0],poly[1]],fill='#53847f');d.line([poly[1],poly[2]],fill='#314e59')
   if (x*7+y*19)%17==0:
    d.line((px-6,py+6,px+5,py+11),fill='#6d6749',width=2)
for y in [-4,12]:
 for x in range(-6,13):
  slab(x,y,8,10,(47,67,74), (242,149,87) if x%4==0 else None)
for i in range(240):
 x=rng.randrange(160,w);y=rng.randrange(12,h)
 if rng.random()<.7:d.point((x,y),fill=rng.choice(['#3a5a5c','#427b72','#4a625f','#965e46']))
im.save(out/'arena.png')
formations=[
 ('cyan',[(1,4),(2,4),(3,3),(3,4),(3,5),(4,4),(3,6),(2,5)],(3,4),(4,4), (61,91,95),(92,247,210)),
 ('ember',[(8,-1),(7,0),(8,0),(9,0),(8,1),(9,1),(10,1)],(8,0),(7,0), (95,64,53),(244,104,66))
]
for name,positions,core,barrel,metal,energy in formations:
 im=Image.new('RGBA',(w,h));d=ImageDraw.Draw(im)
 for x,y in sorted(positions,key=lambda p:sum(p)):
  px,py=P(x,y,-3)
  d.polygon([(px,py),(px+18,py+8),(px,py+16),(px-18,py+8)],fill=(2,9,12,140))
 for x,y in sorted(positions,key=lambda p:sum(p)):
  slab(x,y,12,17,metal,energy if (x,y) in [core,barrel] else None)
 im.save(out/f'arena-{name}.png')
# Draw the Chinese logotype on a low-resolution raster, then add stepped bevels.
font=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',31,index=2)
mask=Image.new('L',(136,41));dm=ImageDraw.Draw(mask)
for i,ch in enumerate('规则战争'):dm.text((2+i*34,-5),ch,font=font,fill=255)
mask=mask.point(lambda v:255 if v>=121 else 0)
title=Image.new('RGBA',(138,45))
for dy,col in [(6,'#102a36'),(5,'#183d4b'),(4,'#285764'),(3,'#39727b'),(2,'#6eadae')]:title.paste(col,(1,dy),mask)
layer=Image.new('RGB',mask.size);ld=ImageDraw.Draw(layer)
for y in range(41):ld.line((0,y,136,y),fill=('#f0fff6' if y<15 else '#c3e6e1' if y<24 else '#a6d1cf'))
title.paste(layer,(0,0),mask)
title.save(out/'title.png')
icons={
 'work':(['00111100','01100110','11011011','11011011','01100110','00111100'],'#7fefcd'),
 'shop':(['00100100','01111110','01011010','11111111','11011011','01111110'],'#ffd485'),
 'settings':(['00111100','01100110','11011011','11011011','01100110','00111100'],'#b1cbd9'),
 'lock':(['00111100','01100110','01100110','11111111','11011011','11111111'],'#91a5ae'),
 'boss':(['10000001','11000011','01111110','11011011','11111111','00111100'],'#ff906e')
}
for i,key in enumerate('split seek bounce blast pierce slow accelerate chain pull spawn delay recycle'.split()):
 a=['00100100','01111110','11011011','11111111','01111110','00100100']
 a[(i//2)%6]=['10011001','11000011','10100101','01011010'][i%4]
 icons[key]=(a,['#7cf3d1','#83b6ff','#d3a0ff','#ffbc79'][i%4])
for name,(shape,color) in icons.items():
 im=Image.new('RGBA',(24,24));d=ImageDraw.Draw(im)
 d.polygon([(3,0),(20,0),(23,3),(23,20),(20,23),(3,23),(0,20),(0,3)],fill='#0a161e',outline='#547777')
 for y,row in enumerate(shape):
  for x,b in enumerate(row):
   if b=='1':
    d.rectangle((4+2*x,6+2*y,5+2*x,7+2*y),fill=color)
    if (x+y)%3==0:d.point((4+2*x,6+2*y),fill='#e9fff4')
 im.save(out/f'icon-{name}.png')
# Fourteen exploding and cooling frames in a 64 px transparent sprite.
for frame in range(14):
 im=Image.new('RGBA',(64,64));d=ImageDraw.Draw(im)
 rr=random.Random(669)
 for i in range(18):
  a=rr.random()*math.tau;velocity=rr.uniform(.45,1.4);base=rr.uniform(3,9)
  drift=(frame+1)*velocity*1.55;x=32+math.cos(a)*drift;y=32+math.sin(a)*drift-frame*.3
  r=max(1,base*(.38+frame*.22 if frame<5 else 1.6-(frame-5)*.13))
  color=('#743b32','#9d4b34','#8a5b4d','#4b4149','#342f3b')[min(4,frame//3)]
  poly=[(int(x+math.cos(j*math.tau/8)*r),int(y+math.sin(j*math.tau/8)*r)) for j in range(8)]
  d.polygon(poly,fill=color)
  if frame<9:
   d.rectangle((int(x-r*.55),int(y-r*.54),int(x+r*.5),int(y+r*.57)),fill=['#ffeeaa','#ffbe68','#ef844e'][min(2,frame//3)])
  if frame<5 and i%2==0:d.rectangle((int(x-r*.24),int(y-r*.39),int(x+r*.23),int(y+r*.28)),fill='#fffbe1')
 for i in range(19):
  a=rr.random()*math.tau;v=rr.uniform(1,2.2);x=int(32+math.cos(a)*frame*v);y=int(32+math.sin(a)*frame*v)
  if rr.random()>frame/16:d.rectangle((x,y,x+1+(i%3==0),y+1),fill='#ffb45c' if frame<7 else '#a9634d')
 im.save(out/f'explosion-{frame}.png')
# Recognizable monochrome silhouettes for each rule.
patterns={
 'split':('00000000000','00000000110','00000001000','00000010000','00111011110','01111100011','00111011110','00000010000','00000001000','00000000110','00000000000'),
 'seek':('00000011110','00000100001','00000101101','00000100001','00000011110','00000100000','00001000000','00110000000','01100000000','11000000000','00000000000'),
 'bounce':('00000000001','00000000001','11000000101','01100001001','00110010001','00011100001','00010000001','00100000001','01000000001','10000000001','00000000001'),
 'blast':('00000100000','00100100100','00001110000','01011111010','00111111100','11111011111','00111111100','01011111010','00001110000','00100100100','00000100000'),
 'pierce':('00010001000','00010001000','00010001000','00010001010','01111111111','11111111111','01111111111','00010001010','00010001000','00010001000','00010001000'),
 'slow':('00100000000','10101000000','01110000100','11111000100','01110000100','10101000100','00100011111','00000001110','00000000100','00000000000','00000000000'),
 'chain':('11000000000','11000000011','01100000011','00110000110','00011101100','00001111000','00000100000','00000100000','00011000000','00011000000','00000000000')
}
for name,rows in patterns.items():
 im=Image.new('RGBA',(28,28));d=ImageDraw.Draw(im)
 d.polygon([(3,0),(24,0),(27,3),(27,24),(24,27),(3,27),(0,24),(0,3)],fill='#181425',outline='#8a679e')
 color={'split':'#e3a6ff','seek':'#8bdfff','bounce':'#91eccf','blast':'#ffab78','pierce':'#fccb91','slow':'#8fe5ff','chain':'#dabaef'}[name]
 for y,row in enumerate(rows):
  for x,pixel in enumerate(row):
   if pixel=='1':
    d.rectangle((3+x*2,3+y*2,4+x*2,4+y*2),fill=color)
    if (x+y)%4==0:d.point((3+x*2,3+y*2),fill='#f5edf8')
 im.save(out/f'icon-{name}.png')
im=Image.new('RGBA',(18,18));d=ImageDraw.Draw(im)
d.rectangle((0,0,17,17),outline='#061013',width=2)
d.rectangle((2,2,15,15),outline='#607380')
d.line([(3,14),(3,3),(14,3)],fill='#819da0')
d.line([(4,14),(14,14),(14,4)],fill='#253844')
for x,y in [(1,1),(13,1),(1,13),(13,13)]:
 d.rectangle((x,y,x+3,y+3),fill='#314452')
 d.point((x+1,y+1),fill='#b1c4c1')
im.save(out/'panel-frame.png')
# Glyphs for the added programming blocks, drawn on a 12-pixel grid.
for key,points in {
 'if':[(1,2),(2,2),(4,4),(5,5),(6,6),(7,5),(8,4),(10,2),(10,3),(6,8),(6,10),(5,10),(5,7)],
 'else':[(1,2),(1,3),(5,6),(5,9),(6,9),(6,7),(10,10),(10,8),(7,6),(10,3),(10,2),(6,5)],
 'repeat':[(2,3),(3,2),(4,2),(5,2),(6,2),(7,1),(9,3),(7,5),(7,3),(4,3),(3,4),(3,7),(2,6),(2,5),(9,5),(9,8),(8,9),(7,9),(5,9),(4,10),(2,8),(4,6),(4,8),(7,8),(8,7),(8,6)],
 'wait':[(2,2),(3,2),(4,2),(5,2),(6,2),(7,2),(8,2),(9,2),(3,3),(8,3),(4,4),(7,4),(5,5),(6,5),(5,6),(6,6),(4,7),(7,7),(3,8),(8,8),(2,9),(3,9),(4,9),(5,9),(6,9),(7,9),(8,9),(9,9)],
 'shieldRule':[(3,2),(4,2),(5,2),(6,2),(7,2),(8,2),(2,3),(9,3),(2,4),(9,4),(2,5),(9,5),(3,6),(8,6),(3,7),(8,7),(4,8),(7,8),(5,9),(6,9),(5,5),(6,5)],
 'repairRule':[(5,2),(6,2),(5,3),(6,3),(5,4),(6,4),(2,5),(3,5),(4,5),(5,5),(6,5),(7,5),(8,5),(9,5),(2,6),(3,6),(4,6),(5,6),(6,6),(7,6),(8,6),(9,6),(5,7),(6,7),(5,8),(6,8),(5,9),(6,9)]
}.items():
 im=Image.new('RGBA',(28,28));d=ImageDraw.Draw(im)
 d.rectangle((1,1,26,26),fill='#1b2339',outline='#677792')
 d.rectangle((3,3,24,24),outline='#384966')
 for x,y in points:
  d.rectangle((2+2*x,2+2*y,3+2*x,3+2*y),fill='#addcf4' if key.endswith('Rule') else '#f2bc76')
  if (x+y)%3==0:d.point((2+2*x,2+2*y),fill='#fff0d1')
 im.save(out/f'icon-{key}.png')
