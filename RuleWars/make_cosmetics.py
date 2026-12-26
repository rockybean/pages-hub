from PIL import Image, ImageDraw
from pathlib import Path
import random, math, json

out=Path('assets/cosmetics')
out.mkdir(parents=True,exist_ok=True)
# (ID, name, armor shadow, plate, illuminated edge, emitter)
themes=[
 ('ember','赤焰熔炉','#301e25','#8f3d38','#f28b53','#ffd377'),
 ('frost','极地冰晶','#192e50','#457eaf','#8cd9ef','#e2fdff'),
 ('abyss','深海遗迹','#24243e','#3e627f','#52ab9a','#76f9cc'),
 ('thunder','雷霆矩阵','#192a4a','#3d5b88','#74cbfb','#fff085'),
 ('gold','黄金铸造','#382a27','#996835','#e0ad56','#ffe583'),
 ('void','暗影虚空','#251a36','#614172','#aa5cad','#f69bea'),
 ('jade','翡翠秘境','#17332d','#39715d','#75bd96','#d3ffc1'),
 ('arcade','复古街机','#303055','#a14b85','#52d9e1','#ffc57b'),
 ('star','星辰远征','#1f2844','#506992','#a1b5d3','#ecf7ff'),
 ('origin','规则源晶','#282a51','#654f9b','#ad8eff','#b8fff4')
]
weapons='shot rapid spread cannon mine beam charge blade spike drone snare ram guard'.split()
names=[
 '熔火弹 烈焰疾射 火雨 炎核 熔岩伏击 灼热射线 炎爆光柱 赤焰旋刃 熔岩棘 火灵方块 熔岩冷却阱 炉心冲撞 熔铸壁卫',
 '冰晶弹 寒霜连射 雪暴 冰川重击 冻土陷阱 极寒射线 冰核光柱 霜月刃 冰刺 雪域方块 霜冻陷阱 冰原冲角 冰层壁卫',
 '潮汐弹 深海疾射 浪潮 海渊重炮 海底伏击 碧海射线 深渊光柱 潮汐刃 珊瑚刺 海灵方块 漩涡陷阱 海潮冲角 暗流壁卫',
 '电光弹 迅雷连射 雷暴 雷核重炮 雷网陷阱 电弧射线 天雷光柱 雷鸣旋刃 闪电棘 雷灵方块 静电陷阱 雷擎冲角 雷幕壁卫',
 '金辉弹 黄金疾射 金羽 王权重炮 黄金伏击 金辉射线 耀金光柱 王冠刃 金铸尖刺 金辉方块 黄金锁阵 王权冲角 铸金壁卫',
 '影蚀弹 幽影连射 暗雨 虚空重炮 影缚陷阱 暗蚀射线 虚空光柱 夜幕刃 幽暗棘 影灵方块 深影锁阵 暮影冲角 虚空壁卫',
 '玉晶弹 翠影连射 碧叶 翡翠重炮 藤蔓陷阱 玉光射线 翠核光柱 碧玉刃 青藤刺 森灵方块 秘境锁阵 翡翠冲角 林间壁卫',
 '像素弹 街机疾射 彩虹弹幕 电玩重炮 游戏陷阱 霓虹射线 街机光柱 彩色旋刃 数据尖刺 电玩方块 低速帧域 街机冲角 高分壁卫',
 '星火弹 流星连射 星雨 恒星重炮 星轨陷阱 星辉射线 银河光柱 星环刃 星陨刺 星灵方块 近星锁阵 流星冲角 星环壁卫',
 '源晶弹 规则疾射 逻辑弹幕 源核重炮 规则陷阱 逻辑射线 源晶光柱 规则旋刃 晶核刺 源灵方块 逻辑锁阵 源晶冲角 源晶壁卫'
]
manifest=[]
for theme,(slug,title,dark,mid,lit,bright) in enumerate(themes):
 for w,weapon in enumerate(weapons):
  # Eight or seven distinct skins per weapon across all thirteen active weapons.
  if w in [(theme*3+j)%13 for j in range(3)]:continue
  id=f'{slug}-{weapon}'
  im=Image.new('RGBA',(32,32));d=ImageDraw.Draw(im)
  d.polygon([(2,4),(4,2),(27,2),(30,5),(30,27),(27,30),(4,30),(2,28)],fill='#0a1321')
  d.polygon([(3,5),(5,3),(27,3),(29,5),(29,27),(26,29),(5,29),(3,27)],fill=dark)
  d.line((5,4,27,4,28,6),fill=lit,width=2);d.line((4,6,4,25),fill=mid,width=2)
  d.rectangle((6,6,25,25),fill=mid)
  d.rectangle((7,7,24,24),fill=dark)
  for x,y in [(5,5),(26,5),(5,26),(26,26)]:
   d.rectangle((x-1,y-1,x+1,y+1),fill=mid)
   d.point((x,y),fill=bright)
  if theme==0:
   for k in (4,12,21,26):d.line([(4,k),(10,k+3),(13,k+1),(19,k+4),(25,k+3)],fill=lit)
  elif theme==1:
   for x,y in [(5,8),(23,20),(6,22),(21,4)]:
    d.polygon([(x,y+3),(x+3,y),(x+6,y+4),(x+3,y+8)],fill=lit);d.line((x+3,y+1,x+3,y+5),fill=bright)
  elif theme==2:
   for x in [6,11,24]:
    d.line([(x,25),(x,10),(x+3,7)],fill=lit);d.line([(x,17),(x-3,15),(x-3,12)],fill=lit);d.point((x+3,7),fill=bright)
  elif theme==3:
   for x,y in [(6,7),(18,6),(7,21),(22,22)]:
    d.line([(x,y),(x+5,y),(x+5,y+4),(x+7,y+4)],fill=lit);d.rectangle((x-1,y-1,x+1,y+1),fill=bright)
  elif theme==4:
   for m in [6,9,13]:
    d.line([(m,6),(6,6),(6,m),(8,m+2)],fill=lit);d.line([(31-m,25),(25,25),(25,31-m),(23,29-m)],fill=lit)
   d.rectangle((9,8,22,23),outline=lit)
  elif theme==5:
   d.polygon([(9,3),(12,11),(8,17),(13,26),(6,28),(10,20),(6,16)],fill=lit)
   for x,y in [(21,7),(24,10),(22,24),(8,24)]:d.point((x,y),fill=bright)
  elif theme==6:
   d.line([(5,24),(7,19),(6,13),(9,8),(11,6)],fill=lit,width=2)
   for x,y in [(7,19),(6,13),(9,8),(24,21)]:
    d.polygon([(x,y),(x+3,y-3),(x+5,y-3),(x+4,y),(x+2,y+2)],fill=lit)
  elif theme==7:
   for y in range(6,27,3):d.line((5,y,26,y),fill=mid)
   for x,y in [(5,10),(23,5),(5,24),(21,23)]:d.rectangle((x,y,x+3,y+2),fill=bright if y%2 else lit)
  elif theme==8:
   d.arc((4,4,27,27),15,295,fill=lit,width=2)
   for x,y in [(8,8),(24,9),(6,22),(24,23)]:
    d.line((x-2,y,x+2,y),fill=bright);d.line((x,y-2,x,y+2),fill=bright)
  else:
   for x,y in [(7,6),(21,6),(6,21),(22,22)]:
    d.polygon([(x+3,y),(x+6,y+3),(x+3,y+6),(x,y+3)],outline=lit)
    d.point((x+3,y+3),fill=bright)
  # Each silhouette identifies its underlying weapon.
  ink='#131b2a'
  if w<4:
   if w==0:
    d.polygon([(9,11),(14,9),(22,12),(25,12),(25,19),(21,19),(15,22),(9,19)],fill=ink,outline=lit)
    d.rectangle((14,13,24,17),fill=lit);d.rectangle((22,14,25,16),fill=bright)
   elif w==1:
    for y in [12,17]:
     d.rectangle((9,y,24,y+3),fill=ink,outline=lit);d.line((18,y+1,26,y+1),fill=bright)
    d.rectangle((10,11,13,21),fill=mid,outline=lit)
   elif w==2:
    for y,j in [(9,0),(14,2),(19,0)]:
     d.polygon([(10,y+2),(18,y),(24+j,y),(24+j,y+3),(17,y+3),(12,y+5)],fill=lit)
     d.line((21,y+1,24+j,y+1),fill=bright)
   else:
    d.polygon([(8,10),(14,8),(23,10),(26,14),(26,18),(22,22),(12,23),(8,20)],fill=lit)
    d.rectangle((13,13,25,18),fill=ink);d.rectangle((24,12,27,19),fill=bright);d.rectangle((19,14,23,17),fill=dark)
  elif weapon in ['beam','charge']:
   if weapon=='beam':
    d.polygon([(8,15),(14,10),(22,11),(26,15),(21,20),(14,21)],fill=lit,outline=ink)
    d.line((10,15,26,15),fill=bright,width=2);d.point((19,14),fill='#ffffff')
   else:
    d.polygon([(15,7),(23,14),(22,19),(16,24),(10,19),(8,13)],fill=ink,outline=lit)
    d.polygon([(15,9),(20,14),(16,21),(11,15)],fill=lit)
    d.polygon([(15,10),(18,15),(14,18),(12,14)],fill=bright)
  elif weapon in ['mine','snare']:
   d.polygon([(11,9),(21,9),(25,14),(24,20),(21,23),(11,23),(7,17),(8,13)],fill=ink,outline=lit)
   d.rectangle((11,15,21,17),fill=lit);d.rectangle((14,12,17,20),fill=bright)
   if weapon=='snare':d.line((10,11,22,21),fill=bright)
  elif weapon=='blade':
   d.polygon([(15,8),(20,9),(18,13),(24,13),(24,18),(20,17),(21,24),(16,24),(15,20),(9,22),(8,17),(13,15),(10,10)],fill=lit,outline=ink)
   d.point((15,14),fill=bright);d.rectangle((14,15,16,17),fill=mid)
  elif weapon in ['spike','ram']:
   d.polygon([(8,12),(16,12),(16,8),(25,16),(16,23),(16,19),(8,19)],fill=lit,outline=ink)
   d.line((11,15,23,15),fill=bright,width=2)
   if weapon=='ram':d.rectangle((8,9,13,22),fill=mid,outline=bright)
  else:
   d.rectangle((8,8,23,23),fill=ink,outline=lit);d.rectangle((11,11,20,20),fill=dark,outline=lit)
   d.polygon([(16,11),(21,16),(16,21),(11,16)],fill=bright)
   if weapon=='guard':d.line((8,12,16,8,23,12),fill=bright)
   d.rectangle((14,14,17,17),fill=mid)
  im.save(out/f'{id}.png')
  im.resize((64,64),Image.Resampling.NEAREST).save(out/f'{id}-thumb.png')
  manifest.append(dict(id=id,name=names[theme].split()[w],theme=slug,weapon=weapon,color=lit,flash=bright))
Path('cosmetic-catalog.js').write_text('export const cosmetics='+json.dumps(manifest,ensure_ascii=False,indent=1)+';\nexport const themes='+json.dumps([dict(id=a,name=b,dark=c,plate=d,line=e,flash=f) for a,b,c,d,e,f in themes],ensure_ascii=False,indent=1)+';\n')
assert len(manifest)==100

# Shared reversible wear masks let each original silhouette remain visible.
for rank in [1,2]:
 im=Image.new('RGBA',(32,32));d=ImageDraw.Draw(im)
 d.line([(11,3),(11,9),(16,13),(13,18),(17,22)],fill='#060b17',width=rank)
 if rank==2:
  d.line([(23,5),(20,10),(26,15)],fill='#0d1422',width=2)
  d.line([(19,26),(24,22),(29,23)],fill='#101724',width=2)
 im.save(out/f'wear-{rank}.png')

def layer(name,draw,w=128,h=128):
 im=Image.new('RGBA',(w,h));draw(ImageDraw.Draw(im),im);im.save(out/f'{name}.png')
def body(d,im):
 d.polygon([(17,68),(106,68),(114,79),(111,101),(103,108),(24,108),(15,100),(12,80)],fill='#0b1120',outline='#090c17')
 d.polygon([(17,69),(104,69),(109,80),(106,99),(101,104),(25,104),(18,97)],fill='#2b4258',outline='#7995a7')
 d.rectangle((23,76,103,92),fill='#162937')
 for x in (20,99):
  d.rectangle((x,76,x+8,98),fill='#5d7489',outline='#aabecb')
  d.rectangle((x+2,79,x+6,96),fill='#333f58')
 for y in (76,81,95,101):d.line((30,y,95,y),fill='#435f72')
 for x in [35,44,79,88]:
  d.rectangle((x,86,x+5,94),fill='#214d5b',outline='#526d82');d.point((x+2,88),fill='#8df7dc')
 d.polygon([(62,75),(71,82),(71,93),(62,101),(54,93),(54,82)],fill='#0a1729',outline='#7a9da9')
 d.polygon([(62,80),(68,86),(62,95),(57,88)],fill='#53dcca')
 d.line((61,82,64,87),fill='#d1f9fb',width=2)
layer('chest-body',body)
for frame in range(11):
 def lid(d,im):
  shift=frame*3;h=max(8,22-frame)
  y=67-shift
  p=[(14,y),(26,y-h),(99,y-h),(111,y),(104,y+6),(22,y+6)]
  d.polygon(p,fill='#1d3043',outline='#8ca9b5')
  d.polygon([(18,y),(29,y-h+2),(96,y-h+2),(108,y)],fill='#425f75')
  d.polygon([(24,y-2),(34,y-h+5),(91,y-h+5),(101,y-2)],fill='#243a51',outline='#698798')
  for x in (23,46,76,97):
   d.line((x,y,x+3 if x<62 else x-3,y-h+4),fill='#a9bbc5',width=2)
  d.line((25,y+2,102,y+2),fill='#758d9f')
  d.rectangle((53,y-6,72,y+3),fill='#0e2133',outline='#98b6c2')
  d.rectangle((58,y-3,67,y),fill='#77e5d7')
  if frame>0:d.line((21,y+5,104,y+5),fill='#75ecda',width=1)
 layer(f'chest-lid-{frame}',lid)
# Each lock has its own rail, dog, and eight stop-motion poses.
for side,base,direction in [('left',27,-1),('right',98,1)]:
 for frame in range(10):
  def lock(d,im):
   x,y=base,68
   d.rectangle((x-8,y-2,x+8,y+20),fill='#0a1221',outline='#648094')
   d.line((x-6,y+1,x+6,y+1),fill='#b6ceda')
   d.rectangle((x-5,y+2,x+5,y+17),fill='#202d43')
   for rail in (-4,4):d.line((x+rail,y+5,x+rail,y+16),fill='#526780')
   d.rectangle((x-6,y+14,x+6,y+18),fill='#405972',outline='#819eab')
   d.line((x-3,y+16,x+3,y+16),fill='#b5cfdf')
   for i in range(3):d.point((x-5+i*5,y+18),fill='#121d2c')
   dx=direction*round(max(0,frame-3)*1.42); dy=min(frame,4)*2
   skew=direction*max(0,frame-4)//2
   d.polygon([(x-6+dx,y+dy),(x+5+dx,y+dy),(x+7+dx,y+3+dy),
       (x+5+dx+skew,y+9+dy),(x-5+dx+skew,y+9+dy),(x-7+dx,y+5+dy)],
       fill='#617b93',outline='#0c1725')
   d.line((x-5+dx,y+1+dy,x+4+dx,y+1+dy),fill='#d3edfa')
   d.line((x-4+dx,y+7+dy,x+4+dx,y+7+dy),fill='#31465b')
   d.rectangle((x-2+dx,y+3+dy,x+2+dx,y+5+dy),
               fill='#8efde0' if frame>=4 else '#fcd083')
   d.point((x-5+dx,y+4+dy),fill='#a8c2d1')
  layer(f'vault-{side}-{frame}',lock)

for frame in range(10):
 def core(d,im):
  brightness=int(110+120*math.sin(frame*math.pi/10)**2)
  d.polygon([(62,77),(71,85),(70,93),(62,101),(54,93),(54,85)],
            fill='#182337',outline='#a0b8cf')
  d.polygon([(62,80),(68,86),(67,92),(62,97),(57,90),(57,85)],
            fill=(105,brightness,249),outline='#653cb0')
  d.polygon([(62,82),(65,86),(62,91),(59,86)],fill=(142,min(255,brightness+55),255))
  d.line((60,85,62,82,63,83),fill='#edfffc')
 layer(f'vault-core-{frame}',core)

def conduits(d,im):
 for x,sign in [(51,-1),(73,1)]:
  path=[(x,87),(x+sign*5,87),(x+sign*9,93),(x+sign*14,93)]
  d.line(path,fill='#10172d',width=5)
  d.line(path,fill='#7563b7',width=3)
  d.line(path,fill='#bb86ee',width=1)
layer('vault-conduits',conduits)

def supports(d,im):
 for x in (30,92):
  d.polygon([(x-9,100),(x+9,100),(x+12,107),(x+12,111),(x-12,111),(x-12,107)],
            fill='#17273c',outline='#0a1321')
  d.line((x-9,105,x+9,105),fill='#546e85',width=2)
  d.line((x-7,108,x+7,108),fill='#99bac9')
layer('vault-supports',supports)

def hinge(d,im):
 for x in (23,101):
  d.rectangle((x-4,65,x+4,72),fill='#3f586e',outline='#0a1221')
  d.line((x-3,67,x+3,67),fill='#c3e3e9')
layer('vault-hinge',hinge)
# Separate projected lid poses around the back hinge, plus painted sweep highlights.
for frame in range(16):
 def vault_lid(d,im):
  angle=frame/15*math.pi*.69
  def point(x,depth):
   return round(x),round(60+(depth-8)*math.cos(angle)-depth*math.sin(angle)*.88)
  def poly(points,fill,outline=None):
   d.polygon([point(*point_) for point_ in points],fill=fill,outline=outline)
  poly([(20,0),(103,0),(114,22),(106,29),(19,29),(10,22)],'#111c30','#060d19')
  poly([(21,1),(102,1),(110,21),(103,26),(21,26),(14,21)],'#4c6b82','#bccfd8')
  poly([(25,5),(99,5),(104,20),(21,20)],'#273d53','#6e92a8')
  poly([(30,6),(94,6),(98,18),(27,18)],'#405a72','#192d40')
  for x in (22,34,88,101):
   d.line([point(x,2),point(x + (3 if x<55 else -3),24)],fill='#9eb6c5',width=2)
  poly([(55,19),(69,19),(72,27),(52,27)],'#132639','#91b0bd')
  poly([(58,20),(66,20),(67,24),(56,24)],'#83e7db')
  d.line([point(22,25),point(102,25)],fill='#acd4dd',width=2)
  for x in (26,100):
   d.line([point(x,1),point(x+2,4)],fill='#d9eff4',width=2)
 layer(f'vault-lid-{frame}',vault_lid)

for frame in range(10):
 def reflection(d,im):
  x=20+frame*9
  d.line([(x-9,72),(x-4,76),(x+1,76),(x+8,83)],fill=(187,215,255,75),width=2)
  d.line([(x+5,91),(x+9,95),(x+15,95)],fill=(200,255,237,125))
  d.point((x+7,92),fill=(235,255,251,180))
 layer(f'vault-reflection-{frame}',reflection)

def vault_platform(d,im):
 d.polygon([(37,92),(153,92),(174,103),(166,114),(26,114),(18,106)],fill='#132438',outline='#567991')
 d.line([(31,98),(44,94),(147,94),(160,98)],fill='#55758c')
 d.polygon([(23,105),(169,105),(165,112),(28,112)],fill='#21374b',outline='#314c63')
 for x in range(35,160,9):
  d.rectangle((x,107,x+4,110),fill='#2c4560')
  d.line((x,107,x+4,107),fill='#698598')
 for x in (29,160):
  d.rectangle((x,103,x+4,105),fill='#8beddf')
layer('vault-platform',vault_platform,192,128)
for id in ['coin','vault','inventory','check','elite']:
 def icon(d,im):
  if id=='coin':
   d.polygon([(5,2),(18,2),(22,6),(22,17),(18,21),(5,21),(2,17),(2,6)],fill='#784916',outline='#ffe5a8')
   d.polygon([(6,4),(17,4),(19,7),(19,16),(16,19),(6,19),(4,16),(4,7)],fill='#d99334')
   d.rectangle((8,7,15,16),outline='#ffcc70',width=2);d.point((7,5),fill='#fff4b5')
  elif id in ['vault','inventory']:
   d.rectangle((2,8,21,20),fill='#24364d',outline='#9fb5c8')
   d.polygon([(2,8),(6,4),(17,4),(21,8)],fill='#597790',outline='#bdcad1')
   d.line((3,12,20,12),fill='#a9bbc6')
   d.rectangle((9,9,14,16),fill='#111b2a',outline='#6be8d1' if id=='vault' else '#f4be6f')
   d.rectangle((10,11,13,13),fill='#bee0f0')
  else:
   d.polygon([(3,4),(20,4),(23,8),(21,18),(12,23),(3,18),(1,8)],fill='#243c4b',outline='#9ddbc8')
   if id=='check':d.line([(6,12),(10,16),(18,8)],fill='#b4ffe3',width=3)
   else:d.polygon([(12,5),(14,10),(19,10),(15,13),(16,18),(12,15),(7,18),(8,13),(4,10),(10,10)],fill='#ffd483')
 layer(id,icon,24,24)

# Ten procedural stage plates with different pixel masonry and accent motifs.
for index,(slug,title,dark,mid,lit,bright) in enumerate(themes):
 def stage(d,im):
  w,h=im.size;rng=random.Random(71+index)
  d.rectangle((0,0,w,h),fill='#0e1727')
  for y in range(0,h,5):
   shade=tuple(int(dark.lstrip('#')[i:i+2],16)*(45+y//2)//100 for i in (0,2,4))
   d.rectangle((0,y,w,y+4),fill=shade)
  for x in range(-96,w+85,14):d.line((w//2,48,x,h),fill='#273853')
  for y in (59,66,77,92,113):d.line((0,y,w,y),fill='#273853')
  d.polygon([(19,109),(52,83),(136,83),(170,109),(147,118),(42,118)],fill='#142031',outline=mid)
  d.polygon([(31,105),(56,86),(131,86),(156,105),(136,113),(49,113)],fill='#213147',outline=lit)
  for x in (38,52,67,108,124,143):d.rectangle((x,107,x+6,108),fill=bright)
  for n in range(80):
   x,y=rng.randrange(w),rng.randrange(4,91)
   if n%3:d.point((x,y),fill=mid)
   else:d.line((x,y,x+2+(index%3),y),fill=lit)
 layer(f'stage-{slug}',stage,192,128)

# Original sovereign core, with its own facets and armor key points.
def sovereign(d,im):
 d.polygon([(2,7),(7,2),(24,2),(30,7),(30,24),(24,30),(7,30),(2,24)],fill='#161736',outline='#937dd8')
 d.polygon([(5,9),(9,5),(23,5),(27,9),(27,22),(22,27),(9,27),(5,22)],fill='#32285d',outline='#c4a2fe')
 for x,y,c in [(5,5,'#ffca80'),(23,23,'#ffca80'),(5,23,'#85fae0'),(23,5,'#85fae0')]:
  d.rectangle((x,y,x+3,y+3),fill=c)
 d.polygon([(16,6),(25,16),(16,26),(7,16)],fill='#674b9c',outline='#b596e5')
 d.polygon([(16,9),(22,16),(16,22),(10,16)],fill='#f09082')
 d.polygon([(16,10),(19,15),(16,21),(13,15)],fill='#ffe2a8')
 d.point((16,13),fill='#fff7e1')
layer('sovereign-core',sovereign,32,32)
