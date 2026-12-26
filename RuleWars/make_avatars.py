"""Original pixel emblems used by the account profile."""
from pathlib import Path
from random import Random
from PIL import Image, ImageDraw

out = Path(__file__).parent / 'assets' / 'accounts'
out.mkdir(parents=True, exist_ok=True)
palettes = [
    ('#102438','#24485b','#377281','#49b7bd','#73f3e2','#e3fff3'),
    ('#2c1825','#573039','#814337','#c3663d','#ff9c53','#ffe5a6'),
    ('#142741','#253e67','#4379ab','#7ac2e5','#c6ecf9','#f3ffff'),
    ('#1c2344','#303d6a','#5f6e9e','#8baff5','#ffe277','#fffbd4'),
    ('#171b3e','#292953','#54477f','#8d74c3','#c4b8fa','#f7eaff'),
    ('#281e22','#4d3526','#906130','#ce9b48','#ffd172','#ffedbf'),
    ('#221831','#3e2451','#713964','#ba5797','#f491ca','#ffd9f5'),
    ('#132b31','#255049','#3e8067','#54b991','#a0f1a9','#edffcf'),
    ('#22223b','#443257','#714577','#ca5b9a','#68f4e6','#ffeb91'),
    ('#1c2440','#403266','#795aa8','#bc80de','#9cf5ed','#f6f6ff'),
]
shapes = [
    [(14,22),(31,12),(49,22),(49,41),(31,51),(14,41)],
    [(13,37),(22,18),(34,18),(44,12),(47,25),(53,39),(43,50),(20,48)],
    [(17,27),(31,10),(47,26),(43,45),(31,53),(19,45)],
    [(15,24),(29,13),(48,16),(44,28),(51,34),(38,48),(21,50)],
    [(13,31),(21,18),(31,14),(45,18),(51,33),(42,47),(22,47)],
    [(14,20),(22,15),(45,15),(50,22),(50,41),(41,49),(23,49),(14,41)],
    [(13,31),(23,16),(44,16),(49,24),(51,37),(40,48),(21,47)],
    [(13,33),(23,17),(44,13),(52,32),(45,45),(26,50)],
    [(13,21),(17,17),(46,17),(50,21),(50,42),(46,47),(17,47),(13,42)],
    [(14,23),(20,17),(28,17),(32,13),(45,17),(50,23),(50,42),(43,49),(18,46),(14,40)],
]
for n,(dark,metal,edge,mid,light,shine) in enumerate(palettes):
    rng=Random(n+38)
    im=Image.new('RGB',(64,64),dark);d=ImageDraw.Draw(im)
    for _ in range(42):
        x,y=rng.randrange(4,60),rng.randrange(4,60)
        d.line((x,y,x+rng.randrange(1,4),y),fill=metal)
    d.line([(4,55),(12,55),(12,59),(52,59),(52,52),(58,52)],fill=edge,width=2)
    d.line([(5,16),(5,8),(11,8),(11,5),(49,5),(49,8),(58,8)],fill=edge,width=2)
    for x,y in [(7,9),(55,10),(7,52),(55,52)]:
        d.rectangle((x,y,x+2,y+2),fill=mid)
        d.point((x,y),fill=shine)
    points=shapes[n]
    d.polygon([(x+2,y+4) for x,y in points],fill='#080e18')
    d.polygon(points,fill=metal,outline=shine)
    d.line(points[1:5],fill=edge,width=3)
    cx,cy=32,32
    facets=[(int(cx+(x-cx)*.73),int(cy+(y-cy)*.73)) for x,y in points]
    d.polygon(facets,fill=mid,outline=dark)
    for i,(x,y) in enumerate(facets):
        end=facets[(i+1)%len(facets)]
        if (i+n)%3!=0:d.polygon([(31,32),(x,y),end],fill=edge if i%2 else light)
    if n==0:
        d.polygon([(31,18),(41,27),(40,39),(31,46),(24,36),(24,27)],fill=light,outline=dark)
        d.line([(31,20),(31,32),(38,37)],fill=shine,width=2)
    elif n==1:
        for line in [[(18,39),(27,35),(26,31),(34,27),(35,22)],[(34,27),(38,31),(47,36)],[(27,35),(33,39),(37,44)]]:
            d.line(line,fill=dark,width=4);d.line(line,fill=shine,width=1)
    elif n==2:
        for x,y in [(32,19),(32,43),(21,32),(43,32),(23,22),(41,42)]:
            d.line((32,32,x,y),fill=shine,width=2);d.rectangle((x-1,y-1,x+1,y+1),fill=light)
    elif n==3:
        d.polygon([(35,19),(25,31),(32,31),(29,44),(42,29),(34,29)],fill=shine,outline=dark)
        d.line([(14,25),(19,25),(19,27),(25,27)],fill=light,width=2)
    elif n==4:
        d.polygon([(19,29),(31,18),(46,30),(36,43),(24,39)],fill=dark)
        for x,y in [(29,27),(35,36),(25,35),(41,29),(32,22)]:
            d.line((x-2,y,x+2,y),fill=light);d.line((x,y-2,x,y+2),fill=shine)
    elif n==5:
        for y in (25,30,36,41):
            d.rectangle((20,y,43,y+1),fill=dark)
        d.polygon([(24,26),(29,30),(32,23),(35,30),(40,26),(39,38),(25,38)],fill=shine,outline=edge)
    elif n==6:
        d.polygon([(21,27),(31,19),(42,24),(44,37),(34,44),(21,39)],fill=dark)
        d.line([(24,37),(29,33),(27,29),(36,24),(36,32),(41,37)],fill=light,width=2)
    elif n==7:
        d.polygon([(21,33),(27,23),(42,20),(42,35),(35,41),(23,44)],fill=light,outline=dark)
        d.line([(23,42),(38,25),(38,31),(31,31),(31,37)],fill=shine,width=2)
    elif n==8:
        d.rectangle((19,22,45,41),fill=dark,outline=light,width=2)
        for y in range(25,39,3):d.line((22,y,42,y),fill=edge)
        d.line([(25,32),(30,32),(30,27),(35,27),(35,36),(41,36)],fill=shine,width=2)
    else:
        d.line([(20,25),(27,25),(27,32),(35,32),(35,39),(44,39)],fill=shine,width=2)
        for x,y in [(20,25),(27,32),(35,32),(44,39)]:
            d.rectangle((x-2,y-2,x+2,y+2),fill=dark,outline=light)
    im.save(out/f'avatar-{n}.png')

im=Image.new('RGBA',(32,32));d=ImageDraw.Draw(im)
p=[(5,4),(26,4),(29,7),(29,24),(26,27),(5,27),(2,24),(2,7)]
d.polygon(p,fill='#182a4d',outline='#ffe3a0')
d.rectangle((6,8,25,23),fill='#294771',outline='#a87c4a')
d.line((10,19,20,9),fill='#cef4ef',width=3)
d.line((10,21,22,21),fill='#f4c572',width=2)
for x,y in [(4,6),(25,6),(4,23),(25,23)]:d.rectangle((x,y,x+2,y+2),fill='#78fedc')
im.save(out/'rename-card.png')
