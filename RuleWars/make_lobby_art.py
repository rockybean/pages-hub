"""Render the lobby's original pixel sprites at their native resolutions."""
from pathlib import Path
from PIL import Image, ImageDraw

DEST = Path('assets/lobby')
DEST.mkdir(parents=True, exist_ok=True)

INK = '#091520'
STEEL = ('#263d50', '#47677d', '#86a6b8', '#d1e3e8')
MINT = ('#184954', '#277783', '#68d5c5', '#cff9e6')
GOLD = ('#593d29', '#a4703b', '#eac871', '#fff0b1')
PURPLE = ('#33264d', '#67528a', '#ac95e4', '#e9d7ff')

def canvas(size):
    img = Image.new('RGBA', (size, size))
    return img, ImageDraw.Draw(img)

def polygon(p, points, c):
    p.polygon(points, fill=c)

def plate(p, b, colors=STEEL, corner=2):
    l, t, r, a = b
    pts = [(l+corner,t),(r-corner,t),(r,t+corner),(r,a-corner),
           (r-corner,a),(l+corner,a),(l,a-corner),(l,t+corner)]
    polygon(p, pts, INK)
    polygon(p, [(l+corner,t+1),(r-corner,t+1),(r-1,t+corner),(r-1,a-corner),
                (r-corner,a-1),(l+corner,a-1),(l+1,a-corner),(l+1,t+corner)], colors[1])
    p.line((l+corner,t+1,r-corner,t+1), fill=colors[3])
    p.line((l+1,t+corner,l+1,a-corner-1), fill=colors[2])
    p.line((l+corner,a-1,r-corner,a-1), fill=colors[0], width=2)
    p.line((r-1,t+corner+1,r-1,a-corner), fill=colors[0])

def rivet(p, x, y, color='#b5d4e8'):
    p.rectangle((x-1,y-1,x+1,y+1), fill='#102130')
    p.point((x,y), fill=color)

def crystal(p, x, y, radius, color=MINT):
    polygon(p, [(x,y-radius),(x+radius,y),(x,y+radius),(x-radius,y)], INK)
    polygon(p, [(x,y-radius+1),(x+radius-1,y),(x,y+radius-1),(x-radius+1,y)], color[1])
    polygon(p, [(x,y-radius+1),(x+2,y-1),(x,y+radius-2),(x-radius+2,y)], color[2])
    polygon(p, [(x,y-radius+2),(x+2,y),(x-3,y+1)], color[3])

def shadow(p, size):
    y = size-5
    polygon(p, [(5,y),(size-7,y),(size-4,y-3),(size-8,y-5),(7,y-5),(3,y-2)], '#0a151f')

def core(p, x, y, color=MINT, size=12):
    plate(p,(x,y,x+size,y+size),color)
    crystal(p,x+size//2,y+size//2,size//3,color)
    p.point((x+3,y+3),fill=color[3])
    p.point((x+size-3,y+size-3),fill=color[0])

def small(n, render, size=32):
    img, p = canvas(size)
    render(p)
    img.save(DEST/(n+'.png'))

def mail(p):
    shadow(p,32)
    plate(p,(2,6,29,25))
    polygon(p,[(4,8),(27,8),(27,20),(24,23),(6,23),(4,21)],'#56788f')
    polygon(p,[(5,9),(26,9),(24,13),(16,18),(7,13)],'#a8c5d4')
    p.line((5,10,15,17,26,10),fill='#dfedf0',width=2)
    p.line((5,21,12,15),fill='#2b4b64')
    p.line((26,21,20,15),fill='#2b4b64')
    crystal(p,16,17,4,GOLD)
    rivet(p,6,21); rivet(p,25,21)

def friends(p):
    core(p,2,5,MINT,13)
    core(p,16,14,STEEL,13)
    p.line((8,21,8,25,13,25),fill='#2d5b73',width=3)
    p.line((8,21,8,25,13,25),fill='#75dec9')
    p.line((19,6,22,6,22,11),fill='#77bbd8')
    rivet(p,22,8, '#c4edff')

def gear(p):
    pts=[(12,2),(19,2),(20,6),(22,7),(26,5),(29,10),(26,13),(27,16),(30,17),(29,23),(25,24),(22,25),(22,29),(16,30),(13,27),(10,26),(7,28),(3,24),(4,20),(2,17),(2,12),(6,11),(7,8),(5,5),(10,3)]
    polygon(p,pts,INK)
    polygon(p,[(15,3),(19,4),(20,7),(22,8),(26,7),(27,10),(25,13),(26,17),(29,19),(27,23),(24,23),(21,25),(20,28),(16,29),(13,26),(10,25),(7,26),(5,23),(6,20),(3,16),(3,13),(7,12),(8,8),(7,6),(10,5),(13,6)],STEEL[2])
    p.ellipse((6,7,25,25), fill=STEEL[0],outline=STEEL[3],width=1)
    p.ellipse((9,10,22,22), fill=STEEL[1],outline=INK,width=2)
    crystal(p,15,16,5,MINT)
    for x,y in [(7,13),(19,7),(24,21),(11,24)]: rivet(p,x,y)

def sound(p, muted=False):
    plate(p,(2,11,11,21))
    polygon(p,[(9,11),(15,6),(18,6),(18,26),(15,26),(9,21)],INK)
    polygon(p,[(10,12),(16,8),(16,24),(10,20)],STEEL[2])
    p.line((10,13,15,9),fill=STEEL[3])
    if muted:
        p.line((21,12,28,20),fill='#c35f6f',width=2);p.line((28,12,21,20),fill='#ec8990',width=2)
    else:
        p.line((20,12,23,14,23,18,20,20),fill=MINT[2],width=2)
        p.line((23,7,27,10,29,14,29,18,27,22,23,25),fill=MINT[3],width=2)

def fullscreen(p, leave=False):
    for x, y, sx, sy in [(5,5,1,1),(26,5,-1,1),(5,26,1,-1),(26,26,-1,-1)]:
        if leave: 
            x += sx*6
            y += sy*6
            sx *= -1
            sy *= -1
        points=[(x+sx*7,y),(x,y),(x,y+sy*7)]
        p.line(points,fill=STEEL[0],width=4)
        p.line(points,fill=STEEL[2],width=2)
        p.point((x,y),fill=STEEL[3])
    p.rectangle((14,14,17,17),outline=STEEL[1])

def cloud(p):
    pts=[(2,18),(5,14),(8,14),(9,9),(13,6),(19,6),(23,10),(23,13),(27,14),(29,18),(28,23),(24,26),(7,26),(3,23)]
    polygon(p,pts,INK)
    polygon(p,[(4,18),(7,16),(10,16),(11,11),(14,8),(18,8),(22,11),(22,15),(26,16),(27,19),(25,24),(7,24),(5,22)],'#6d9eae')
    p.line((7,17,10,17,12,11,15,9,19,9),fill='#d1e9e7',width=2)
    p.line((12,19,15,22,21,16),fill='#143744',width=4)
    p.line((12,18,15,21,21,15),fill='#9affd7',width=2)

def coin(p):
    outline=[(6,2),(17,2),(21,6),(21,17),(17,21),(6,21),(2,17),(2,6)]
    polygon(p,outline,INK)
    polygon(p,[(7,3),(16,3),(20,7),(20,16),(16,20),(7,20),(3,16),(3,7)],GOLD[1])
    p.line((4,9,4,7,7,4,16,4,18,6),fill=GOLD[3],width=2)
    p.line((19,12,19,16,16,19,8,19),fill=GOLD[0],width=2)
    p.rectangle((7,7,16,16),outline=GOLD[0])
    crystal(p,11,11,4,GOLD)

def case(p):
    shadow(p,48)
    plate(p,(4,16,43,40),STEEL,4);plate(p,(7,7,40,22),GOLD,4)
    plate(p,(9,10,38,20),STEEL)
    p.line((13,11,34,11),fill='#bedbe5')
    p.rectangle((8,22,39,25),fill=INK)
    p.rectangle((8,26,39,34),fill='#213d4b')
    p.rectangle((10,32,37,36),fill='#14323b')
    for x in (9, 34):
        plate(p,(x,17,x+6,35),GOLD)
        p.line((x+2,21,x+4,21),fill=GOLD[3]);rivet(p,x+3,33,GOLD[3])
    plate(p,(17,19,30,33),MINT,3);crystal(p,23,25,5)
    p.line((17,36,29,36),fill='#6ba69c')
    for x in (7,40): rivet(p,x,36)

def locker(p):
    shadow(p,48)
    plate(p,(3,18,44,39),STEEL,4)
    polygon(p,[(6,26),(6,14),(13,8),(36,8),(42,14),(42,24)],'#0f2537')
    plate(p,(6,8,41,16),MINT)
    for x,y,pal in [(10,14,PURPLE),(20,13,GOLD),(30,14,MINT)]:
        core(p,x,y,pal,8)
    plate(p,(5,23,42,34),STEEL)
    plate(p,(19,24,29,31),MINT)
    p.line((22,27,26,27),fill='#d2fcf6',width=2)
    for x in (9,13,34,38):rivet(p,x,29)
    p.line((11,36,36,36),fill='#6da3bb')

def trophy(p):
    shadow(p,48)
    plate(p,(5,28,17,40),STEEL)
    plate(p,(17,24,31,40),GOLD)
    plate(p,(31,31,43,40),('#59392e','#a47257','#da9d72','#f2ccb0'))
    p.rectangle((17,10,21,16),outline=GOLD[2],width=2)
    p.rectangle((27,10,31,16),outline=GOLD[2],width=2)
    polygon(p,[(19,7),(29,7),(29,13),(27,17),(25,18),(25,21),(28,21),(28,23),(20,23),(20,21),(23,21),(23,18),(21,17),(19,13)],GOLD[2])
    p.line((20,8,26,8),fill=GOLD[3],width=2)
    p.line((21,12,22,15,24,17),fill=GOLD[1])
    crystal(p,24,13,3,GOLD)
    for x,y in [(11,33),(24,29),(37,35)]:p.rectangle((x-2,y,x+2,y+2),fill=INK);p.line((x-1,y,x+1,y),fill='#d8cfaf')

def circuit(p):
    shadow(p,48)
    p.line((5,14,5,5,21,5,21,10),fill='#476d87',width=2)
    p.line((33,8,41,8,41,19),fill='#6a599c',width=2)
    p.line((9,35,9,40,26,40,26,34),fill='#537b89',width=2)
    core(p,9,14,STEEL,10);core(p,19,14,MINT,10);core(p,19,24,STEEL,10);core(p,29,14,PURPLE,10)
    polygon(p,[(30,26),(36,26),(36,25),(39,25),(39,26),(45,26),(45,32),(40,32),(40,34),(36,34),(36,32),(30,32)],PURPLE[1])
    p.line((30,26,36,26,36,25,39,25,39,26,45,26),fill=PURPLE[3])
    polygon(p,[(29,35),(37,35),(37,34),(41,34),(41,35),(45,35),(45,41),(40,41),(40,43),(36,43),(36,41),(29,41)],MINT[1])
    p.line((29,35,37,35,37,34,41,34,41,35,45,35),fill=MINT[3])
    for x,y in [(5,13),(41,9),(8,39)]:rivet(p,x,y,MINT[3])

def globe(p):
    p.ellipse((3,3,28,28),fill='#1f4760',outline='#578ca7',width=2)
    p.ellipse((9,3,22,28),outline='#9cc9d7',width=1)
    p.line((4,15,27,15),fill='#a1d6dc')
    p.arc((4,9,27,22),0,360,fill='#83bdc7')
    polygon(p,[(10,6),(14,5),(16,10),(20,10),(20,13),(14,14),(11,11),(8,11)],MINT[2])
    polygon(p,[(18,17),(24,17),(24,21),(20,24),(17,23),(17,20)],MINT[2])

def display(p):
    plate(p,(2,5,29,23));p.rectangle((6,8,25,19),fill='#0a3038')
    p.line((7,17,12,13,16,15,23,10), fill=MINT[2],width=2)
    p.rectangle((13,23,18,27),fill=STEEL[1]);plate(p,(8,26,23,30))

def controls(p):
    plate(p,(3,15,29,27),STEEL,4)
    p.rectangle((10,11,13,24),fill='#102130');p.line((11,11,11,23),fill=STEEL[3])
    crystal(p,11,9,5,MINT);crystal(p,23,20,3,GOLD)

def frame(p, colors):
    plate(p,(0,0,63,63), colors,7)
    p.rectangle((5,5,58,58),fill=(0,0,0,0),outline=INK,width=1)
    for x,y,sx,sy in [(4,4,1,1),(59,4,-1,1),(4,59,1,-1),(59,59,-1,-1)]:
        p.line((x,y+sy*8,x,y,x+sx*8,y),fill=colors[3],width=2)
        rivet(p,x+sx*4,y+sy*4,colors[2])

for n,render,size in [
    ('mail',mail,32),('friends',friends,32),('settings',gear,32),('sound',sound,32),
    ('muted',lambda p:sound(p,True),32),('fullscreen',fullscreen,32),('restore',lambda p:fullscreen(p,True),32),
    ('cloud',cloud,32),('coin',coin,24),('vault',case,48),('inventory',locker,48),
    ('rank',trophy,48),('community',circuit,48),('globe',globe,32),('display',display,32),('controls',controls,32),
    ('avatar',lambda p:frame(p,STEEL),64),('official-avatar',lambda p:frame(p,GOLD),64),
]:
    small(n,render,size)
