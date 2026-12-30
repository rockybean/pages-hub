// Keepsakes in a soap film. All vehicle coordinates share a ground line at +46.
function bubbles(){
 const navy='#142431',silver='#d9f3ff',ink='#192b36'
 const steel=(top,bottom)=>linear(0,top,0,bottom,'#526571','#f4ffff','#89b2c3','#45525e','#abccda')
 const enamel=(color,top,bottom)=>linear(0,top,0,bottom,'#ffffdb',color,color,color,'#182c40')
 function dot(x,y,r,paint){oval(x,y,r,r,paint)}
 function tube(x,y,x1,y1,col,w){
  g.beginPath();g.moveTo(x,y);g.lineTo(x1,y1);line(col,w)
 }
 function pin(x,y,r=6){
  dot(x,y,r,navy);dot(x,y,r*.71,steel(y-r,y+r));dot(x,y,r*.28,ink)
 }
 function glass(x,y,w,h){
  box(x,y,w,h,min(6,w/4),linear(x,y,x+w,y+h,'#cffbff','#5aacbf','#17496a','#122d46'))
  line('#1b3849',2)
  g.save();g.clip()
  path('#d4ffff70',x+w*.15,y,x+w*.47,y,x+w*.08,y+h,x-w*.25,y+h)
  path('#e4ffff4a',x+w*.53,y,x+w*.61,y,x+w*.22,y+h,x+w*.14,y+h)
  box(x+2,y+2,w-4,1.8,1,'#ecfdffbb')
  g.restore()
 }
 function tyre(x,r,turn,hub='#adc3ce'){
  let y=46-r
  g.save();g.translate(x,y)
  dot(0,0,r+1,linear(0,-r,0,r,'#637885','#21272d','#04080a'))
  dot(0,0,r-2,'#16202c')
  g.rotate(turn)
  for(let i=0;i<16;i++){
   g.rotate(PI/8);box(-1,-r,2,r*.15,1,'#080d12')
  }
  dot(0,0,r*.7,'#060d12');dot(0,0,r*.60,hub)
  line('#c3d7df',1.5)
  for(let i=0;i<6;i++){g.rotate(PI/3);dot(0,r*.41,r*.081,'#1a3444')}
  pin(0,0,r*.28);g.restore()
 }
 function head(x,y,lamp='#ffefad',power=.75){
  box(x-6,y-5,13,10,4,lamp);line('#f7f6dd',1)
  g.save();g.globalCompositeOperation='lighter'
  g.globalAlpha=power
  glow(x,y,20,lamp+'ca');g.restore()
 }
 function cab(col,x=-107,y=-45,w=57){
  box(x+7,y,w-7,63,8,enamel(col,y,y+78))
  box(x,y+29,w,39,7,enamel(col,y+28,y+82))
  glass(x+10,y+5,w-18,25)
  box(x+12,y+31,w-18,2,1,'#fff3cb')
  box(x+w-22,y+35,11,3,1.5,ink)
  tube(x+w-6,y+29,x+w-6,y+53,'#12273860',1.5)
  for(let j=0;j<3;j++)box(x+16,y+39+j*4,10,1.8,.9,'#12273880')
  box(x-3,y+56,21,8,2,steel(y+56,y+64))
  head(x+5,y+48)
  tube(x+6,y+7,x+3,y+13,navy,3);box(x-1,y+9,6,15,2,navy)
 }
 function frame(){
  box(-95,9,198,21,5,linear(0,9,0,31,'#5d7381','#24343b','#0e1622'))
  box(-82,9,167,3,1,silver)
  box(97,14,9,7,1,'#ff492e')
 }
 function piston(x,y,X,Y){
  tube(x,y,X,Y,silver,4);tube(x,y,(x+X)/2,(y+Y)/2,navy,7)
 }
 function stripe(x,y,n){
  for(let j=0;j<n;j++)path(j%2?navy:'#ffcf2f',x+j*7,y,x+j*7+7,y,x+j*7+3,y+8,x+j*7-4,y+8)
 }
 const amber='#ffae0b',red='#ff2926',lime='#70c738',cyan='#16cfdb',white='#f6f4e7'
 // Local pivots make arm lengths rigid through the lift, curl, and release.
 function digger(A,t){
  box(-42,13,139,33,16,navy)
  box(-37,18,129,23,11,'#40505c')
  for(let i=0;i<6;i++)pin(-24+i*21,29,9)
  for(let j=0;j<11;j++)box(-25+j*10+(t*4%10),42,6,3,1,'#506574')
  box(-33,-8,134,27,6,enamel(amber,-10,25))
  box(1,-57,57,60,8,enamel(amber,-57,20));glass(6,-52,44,43)
  box(-2,-61,62,8,3,ink);box(53,-23,49,27,7,enamel(amber,-23,11))
  for(let i=0;i<5;i++)box(61+i*7,-16,3,13,1,navy)
  stripe(55,4,6)
  g.save();g.translate(-14,1);g.rotate(-.38*A)
  tube(0,0,-62,-80,amber,20)
  tube(-5,-6,-65,-82,'#ffea7c',3);piston(5,-9,-50,-74)
  tube(-32,-28,-58,-63,'#9e4803',3)
  pin(0,0);g.translate(-62,-80);g.rotate(.56*A)
  tube(0,0,-35,70,enamel(amber,0,85),14)
  piston(-9,-5,-34,43);pin(0,0);g.translate(-35,70);g.rotate(1.16*A)
  g.beginPath();g.moveTo(-12,-10);g.bezierCurveTo(-28,28,-9,51,30,34);g.lineTo(10,-10)
  fill(enamel(amber,-10,52));line('#844111',2);pin(0,0)
  tube(14,38,33,34,navy,6);g.restore()
 }
 function ladder(A){
  frame();cab(red,-110,-51,76)
  box(-40,-31,148,51,6,enamel('#eb2036',-35,25))
  for(let q=0;q<3;q++){
   box(-31+q*45,-25,39,36,3,steel(-26,30))
   for(let j=0;j<6;j++)tube(-29+q*45,-19+j*5,6+q*45,-19+j*5,'#173a5b77',1)
  }
  box(-104,-12,68,7,2,'white');box(-91,-57,31,8,3,'#23557e');head(-86,-57,'#70cfff',.58+.34*sin(time*6))
  g.save();g.translate(80,-33);g.rotate(.16+A*.36)
  box(-129,-17,143,19,3,navy)
  for(let j=0;j<11;j++)tube(6-j*12,-16,6-j*12,0,silver,4)
  for(let y of [-15,-1])box(-133,y-2,146,4,2,steel(y-2,y+2))
  box(-144,-22,19,28,3,red);pin(0,-4,8);g.restore()
 }
 function tipper(A){
  frame();cab('#fb7721')
  piston(-16,12,81-81*cos(A*.51),3-81*sin(A*.51))
  piston(28,10,93-112*cos(A*.51),6-112*sin(A*.51))
  g.save();g.translate(93,10);g.rotate(A*.51)
  path(enamel(amber,-49,13),-156,-45,16,-45,5,-3,-134,-3)
  for(let j=0;j<6;j++)tube(-135+24*j,-39,-124+24*j,-10,'#d37809',5)
  tube(-158,-47,13,-47,'#ffe78f',6);stripe(-49,-16,7)
  pin(0,-4);g.restore()
 }
 function crane(A){
  frame();box(-99,-7,207,26,6,enamel('#ffb612',-7,24))
  stripe(-80,-2,24)
  box(-77,-53,60,49,7,enamel(amber,-56,3));glass(-72,-49,44,33)
  box(49,-30,52,24,5,amber);pin(55,-17)
  let a=.27+A*.43,d=159
  g.save();g.translate(58,-21);g.rotate(a)
  tube(0,0,-d,0,steel(-5,6),11);tube(0,0,-86,0,amber,18)
  tube(-4,-7,-84,-7,'#ffeb7b',2)
  pin(-d,0,9);pin(0,0,9);g.restore()
  let x=58-d*cos(a),y=-21-d*sin(a),end=y+26+9*A
  tube(x,y,x,end,navy,2);box(x-6,end-2,12,10,2,amber)
  g.beginPath();g.arc(x,end+12,6,-.1,4.6);line(silver,3)
 }
 function cement(A,t){
  frame();cab(cyan)
  g.save();g.translate(24,-24);g.rotate(-.25+.05*A)
  g.beginPath();g.moveTo(-65,0);g.quadraticCurveTo(-64,-41,-23,-41);g.lineTo(30,-34);g.lineTo(65,-15);g.lineTo(65,15);g.lineTo(30,34);g.lineTo(-23,41);g.quadraticCurveTo(-64,41,-65,0)
  fill(enamel(white,-42,46));g.clip()
  for(let j=-3;j<=2;j++){
   let x=j*49+(t*11+A*32)%49
   path(enamel('#038dc3',-48,44),x-22,-45,x+1,-45,x+43,45,x+20,45)
  }
  box(-70,-26,150,5,2,'#ffffff55');g.restore()
  tube(84,-52,73,-9,navy,6);tube(73,-9,109,1,silver,9)
 }
 function bus(A){
  box(-108,-52,217,78,13,enamel('#ffb522',-53,39))
  box(-106,-7,211,6,2,navy);box(-98,12,198,4,1,navy)
  box(-102,2,207,3,1,'#ffdf86')
  for(let j=0;j<7;j++)glass(-102+30*j,-44,25,30)
  box(-45,-45,32,65,1,ink)
  for(let i of [-1,1]){
   let w=15-10*A,x=i<0?-44:-14-w
   box(x,-43,w,62,1,amber);glass(x+1,-42,w-2,39)
  }
  head(-102,5);box(-109,18,24,7,2,silver)
  for(let j of [-1,1])dot(j*94,-48,3,'#ff4e16')
 }
 function tractor(A){
  box(-90,-13,165,38,7,enamel(lime,-14,34))
  box(3,-60,71,64,7,enamel(lime,-60,14));glass(9,-55,56,43)
  box(-4,-65,83,10,4,enamel('#eafbdf',-65,-50))
  for(let i=0;i<6;i++)box(-82+i*7,-6,3,17,1,ink)
  head(-86,3)
  tube(-32,-49,-32,-12,ink,7);tube(-32,-49,-38,-54,silver,5)
  g.save();g.translate(-34,8);g.rotate(.55*A-.2)
  tube(0,0,-69,4,amber,9);piston(-10,-10,-53,-4)
  path(enamel(amber,-12,29),-77,-11,-65,-7,-54,25,-94,25)
  tube(-93,24,-58,24,navy,5);pin(-68,5);g.restore()
 }
 function roller(A){
  box(-86,-5,183,23,5,enamel('#f67929',-8,19))
  box(-7,-51,17,65,3,navy);box(40,-51,11,65,3,navy)
  glass(1,-51,43,43);box(-19,-60,78,11,4,enamel(amber,-61,-45))
  box(49,-27,52,43,7,enamel(amber,-30,26))
  stripe(53,-17,6)
  g.save();g.translate(-63,10);g.rotate(-.16*A)
  dot(0,0,36,steel(-35,36));dot(0,0,29,'#4d6172');dot(0,0,22,'#a9c3d1')
  tube(0,0,58,-23,amber,14);pin(0,0,11);g.restore()
 }
 function policeSUV(A){
  g.beginPath();g.moveTo(-109,18);g.lineTo(-108,-5)
  g.quadraticCurveTo(-103,-19,-64,-21);g.lineTo(-28,-50)
  g.quadraticCurveTo(-17,-58,70,-55);g.quadraticCurveTo(89,-53,94,-18)
  g.lineTo(103,22);g.lineTo(-108,27);g.closePath()
  fill(enamel('#f9fffa',-57,30));line('#a5bbc7',1.7)
  path(linear(0,-50,0,-19,'#9ce8ff','#2c628a','#081f37'),-54,-20,-24,-48,-5,-48,-5,-20)
  path('#ffffff99',-48,-22,-23,-46,-16,-46,-36,-22)
  glass(0,-49,38,29);glass(43,-49,36,29)
  box(-104,-13,201,17,4,enamel('#0840a1',-14,10))
  box(-96,10,181,7,2,navy)
  path('#eebc53',-19,-15,2,-15,2,-3,-8,5,-19,-3);star(-8,-7,8,'#fffdeb')
  for(let x of [13,58])box(x,-10,13,3,1,silver)
  box(-18,-59,77,4,2,navy);box(-7,-64,41,7,2,ink)
  head(1,-65,'#ff5746',.56+.4*sin(time*6));head(26,-65,'#6ac2ff',.56-.4*sin(time*6))
  // A short, gentle sweep over the road when the rescue vehicle is lifted.
  if(A>.2){
   g.save();g.globalCompositeOperation='lighter';g.globalAlpha=A*.46
   path(linear(-97,0,-220,0,'#c7e9ff77','#9bd6ff00'),-100,-5,-227,-56+26*A,-227,36,-100,9)
   g.restore()
  }
  box(95,-19,16,37,7,navy);box(100,-14,6,29,3,'#475362')
  box(-115,7,18,13,4,steel(7,20));head(-103,-4)
 }
 function coupe(A){
  g.beginPath();g.moveTo(-110,13);g.quadraticCurveTo(-108,-12,-59,-16)
  g.bezierCurveTo(-16,-54,27,-62,63,-21);g.lineTo(98,-13)
  g.quadraticCurveTo(111,-5,107,20);g.lineTo(-106,25);g.closePath()
  fill(enamel('#f32630',-49,35));line('#ffffff89',2)
  g.beginPath();g.moveTo(-46,-16);g.quadraticCurveTo(11,-68,51,-19);g.closePath()
  fill(linear(0,-38,4,-16,'#cdfaff','#438fb5','#112234'))
  tube(6,-39,3,-17,navy,4)
  path('#ffffff66',-14,-19,2,-38,-5,-37,-24,-18)
  tube(-91,-4,92,-10,'#ffffff96',3)
  tube(-47,15,42,15,'#ad101a',6)
  path('#5b0d13',18,10,43,-1,36,10)
  box(3,-3,11,2,1,'#71080c')
  tube(88,-14,93,-24-12*A,navy,5)
  tube(79,-26-12*A,109,-26-12*A,red,7)
  box(94,14,17,6,3,steel(14,20))
  head(-96,4);box(-111,14,23,6,3,silver);box(99,-5,8,8,3,'#ff4c35')
 }
 function train(A,t){
  box(-101,5,202,18,5,enamel(red,5,28))
  box(-89,-40,111,47,9,enamel('#226b77',-44,16))
  for(let i of [-77,-51,10])box(i,-40,6,46,2,enamel(amber,-42,16))
  box(16,-66,78,79,8,enamel('#b01b3b',-66,26));glass(25,-58,52,43)
  box(9,-71,93,9,3,navy)
  path(navy,-81,-69,-46,-69,-56,-39,-71,-39)
  tube(-82,-68,-45,-68,amber,7);head(-94,-19)
  path(red,-97,15,-81,39,-117,39)
  for(let x of [-59,-8,43])tyre(x,22,t,'#de4237')
  let y=25+10*sin(t),x=10*cos(t)
  tube(x-59,y,x+43,y,steel(y-4,y+4),6)
  for(let i of [-59,-8,43])pin(x+i,y,4)
  for(let i=0;i<3;i++){
   let j=(time*.65+i/3)%1
   oval(-63+43*j,-71-j*46,5+12*j,4+j*12,'rgba(234,253,255,'+(1-j)*(.31+A*.42)+')')
  }
 }
 function pickup(A){
  frame();cab('#036dbc',-101,-47,80)
  box(-30,-14,136,40,5,enamel('#118db4',-15,32))
  stripe(-22,-5,11)
  for(let j=0;j<3;j++){
   let x=8+j*32,y=-35-A*(j%2?24:12)
   g.save();g.translate(x,y);g.rotate(.16*sin(time+j))
   box(-15,-22,30,45,4,enamel(['#f89a33','#ff4151','#10bb89'][j],-22,36))
   box(-4,-22,8,43,1,'#ffedb5');box(-15,-11,30,6,1,'#ffedb5')
   for(let sign of [-1,1]){
    oval(6*sign,-25,7,3.5,'#825c34',-.45*sign)
    line('#ffdc7d',2.7)
   }
   g.restore()
  }
 }
 function model(id,x,y,size,tilt,turn,A,dir){
  g.save();g.translate(x,y);g.rotate(tilt);g.scale(size*dir,size)
  switch(id){
   case 0: digger(A,turn);break
   case 1: ladder(A);break
   case 2: tipper(A);break
   case 3: crane(A);break
   case 4: cement(A,turn);break
   case 5: bus(A);break
   case 6: tractor(A);break
   case 7: roller(A);break
   case 8: coupe(A);break
   case 9: policeSUV(A);break
   case 10:train(A,turn);break
   case 11:pickup(A);break
  }
  if(id===6){tyre(-56,21,turn,amber);tyre(48,39,turn,amber)}
  else if(id===7)tyre(61,30,turn,'#ff9b20')
  else if(id!==0&&id!==10){
   let many=[1,2,3,4].includes(id)
   tyre(-68,21,turn)
   tyre(many?82:68,21,turn)
   if(many)tyre(39,20,turn)
  }
  g.restore()
 }

 // Very slightly defocused lights behind the film, cached once per viewport.
 const sky=document.createElement('canvas')
 sky.width=Math.round(W);sky.height=Math.round(H)
 function paintSky(){
  const c=sky.getContext('2d')
  let air=stops(c.createLinearGradient(0,0,W*.53,H),['#072b40','#107481','#074961','#022443','#011932'])
  c.fillStyle=air;c.fillRect(0,0,W,H)
  function haze(x,y,r,hex,k,soft){
   let f=c.createRadialGradient(x,y,0,x,y,r)
   f.addColorStop(0,hex);f.addColorStop(1-soft,hex+'be');f.addColorStop(1,hex+'00')
   c.globalAlpha=k;c.fillStyle=f;c.fillRect(x-r,y-r,r*2,r*2)
  }
  c.globalCompositeOperation='screen'
  haze(.03*W,.03*H,600,'#54fff6',.57,.98)
  haze(.98*W,.83*H,490,'#2863b7',.73,.9)
  haze(.29*W,.84*H,365,'#1c2584',.48,.9)
  for(let i=0;i<17;i++){
   let x=rand(-W*.27,W*1.3),w=rand(10,130)
   c.save();c.translate(x,0);c.transform(1,0,-.56,1,0,0)
   c.globalAlpha=rand(.022,.07)
   c.fillStyle=stops(c.createLinearGradient(0,0,w,0),['#b8fffe00','#b8fffe','#b8fffe00'])
   c.fillRect(0,0,w,H);c.restore()
  }
  for(let i=0;i<148;i++){
   let x=rand(0,W),y=rand(0,H),r=rand(5,98)
   let k=rand(.018,.13)*(.32+abs(x/W-.5)*1.6)
   haze(x,y,r,pick(['#69fff2','#aaf6e7','#ffefa7','#95dcff']),k,rand(.18,.95))
  }
  for(let i=0;i<530;i++){
   let x=rand(0,W),y=rand(0,H)
   haze(x,y,rand(.65,3.8),'#c6f2ff',rand(.12,.49),.68)
  }
 }
 paintSky()
 // Thin-film interference approximated at three wavelengths. Phase thickness
 // varies with latitude, capillary ripples and angle of incidence.
 function coating(size,seed){
  const img=document.createElement('canvas');img.width=img.height=size
  const c=img.getContext('2d'),buf=c.createImageData(size,size),pixels=buf.data
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
   let x=(i+.5)*2/size-1,y=(j+.5)*2/size-1,r2=x*x+y*y
   if(r2>1)continue
   let z=sqrt(1-r2),a=atan2(y,x),d=1-sqrt(r2)
   let wave=sin(x*7+seed+sin(y*8+seed))+sin(a*4+sin(a*3+seed)+4*z+seed)
   let phase=(5.9+1.5*y+.44*wave+.19*sin(2*wave+17*z+seed)-2.8*z)*sqrt(.48+z*z*.52)
   let sheen=.15+.75*exp(-d*16)+.28*exp(-d*5)+.14*wave
   let k=(j*size+i)*4
   pixels[k]=135+117*cos(phase*5.12)
   pixels[k+1]=153+100*cos(phase*6.18)
   pixels[k+2]=173+82*cos(phase*7.57)
   pixels[k+3]=255*clamp(sheen*.88*(.04+r2),0,1)*min(1,d*size)
  }
  c.putImageData(buf,0,0);return img
 }
 const films=[coating(378,1.29),coating(378,4.85)]
 function reflection(b){
  let {x,y,r,seed}=b,shimmer=time*.27+seed
  g.save();g.translate(x,y)
  let squeeze=.021*sin(time*2.4+seed)+clamp(b.u/7500,-.032,.032)
  g.scale(1+squeeze,1-squeeze)
  // Inverted, compressed virtual image on the back interface.
  g.save();g.beginPath();g.arc(0,0,r,0,TAU);g.clip()
  g.globalAlpha=.23;g.scale(-1,-1)
  g.drawImage(sky,-r*(1.1+x/W),-r*(1.1+y/H),3.2*r,3.2*r)
  g.restore()
  dot(0,0,r,radial(0,0,r,'#132e4410','#14254808','#06306b29','#3cbcf344','#ffc3cf70'))
  if(b.id!==null){
   let s=r*([0,3,6].includes(b.id) ? .00615 : .00687)*clamp((b.reveal??1)*4,.04,1)
   let dip=(.5+.5*sin(time*1.72+seed))*(b.id===3?.4:.64)
   oval(0,s*46,r*.61,r*.061,'#0015284f')
   model(b.id,b.id===0?r*.052*b.dir:0,r*.044,s,.07*sin(time*1.45+seed),time*.44,dip,b.dir)
  }
  g.save()
  g.rotate(.41*sin(shimmer)+seed)
  g.drawImage(films[b.film],-r,-r,r*2,r*2)
  g.globalCompositeOperation='screen'
  g.globalAlpha=.38;g.rotate(time*.18+seed)
  g.drawImage(films[1-b.film],-r*.994,-r*.994,r*1.988,r*1.988)
  g.restore()
  // Reflections of a skylight, horizon and its fainter secondary image.
  let t=.075*sin(shimmer)+.17*x/W-.08
  g.rotate(t)
  function ribbon(a,l,R,w,col){
   g.beginPath();g.moveTo(R*r*cos(a),R*r*sin(a))
   for(let i=1;i<=28;i++){
    let u=i/28,rr=r*(R+w*sin(u*PI))
    g.lineTo(rr*cos(a+u*l),rr*sin(a+u*l))
   }
   g.arc(0,0,r*R,a+l,a,true);fill(col)
  }
  const ice=linear(-r,0,r,0,'#aaffffc9','#fff7e7d9','#fffdf062')
  ribbon(3.11,2.55,.855,.127,'#d9ffff22')
  ribbon(3.34,1.08,.824,.095,ice)
  ribbon(3.56,.48,.761,.044,'#f0fffed8')
  ribbon(4.45,.68,.872,.037,'#f5fffbd7')
  ribbon(.11,1.55,.901,.056,'#e4f8ffab')
  ribbon(.32,1.27,.72,.1,'#c4fffd34')
  ribbon(1.66,1.01,.825,.07,'#ffdcd877')
  oval(-.76*r,-.47*r,.085*r,.046*r,'#ffffff',-.93)
  oval(-.57*r,-.651*r,.045*r,.025*r,'#ffffff',-.8)
  oval(.68*r,.59*r,.049*r,.018*r,'#ffffff',-.79)
  g.beginPath();g.arc(0,0,r-.7,0,TAU)
  line(linear(0,-r,0,r,'#fbfffed2','#bafafaab','#ffffffce'),r>45?1.6:1)
  let k=.45+.55*sin(time*1.5+seed)**8
  g.globalAlpha=k;glow(-.78*r,-.52*r,r*.27,'#f6ffffd9')
  star(-.78*r,-.52*r,.11*r,'#ffffff')
  g.restore()
 }
 const balls=[],cars=[],deck=[],droplets=[],rings=[],fx=particles()
 let timer=0,last=-1,serial=0
 function surprise(b){
  if(b.id!==null||balls.filter(q=>q.id!==null).length>=5)return
  b.id=drawCard();b.reveal=0;b.goal=max(113,b.goal)
  fx.spray(b.x,b.y,9,'#fff4aa',172)
  sfx('water',1.3)
 }
 function drawCard(){
  if(!deck.length){
   for(let i=0;i<12;i++)deck.push(i)
   for(let j=11;j>0;j--){
    let i=floor(random()*(j+1));[deck[i],deck[j]]=[deck[j],deck[i]]
   }
  }
  let idx=deck.findIndex(id=>id!==last&&!balls.some(b=>b.id===id)&&!cars.some(q=>q.id===id))
  if(idx<0)idx=deck.findIndex(id=>id!==last&&!balls.some(b=>b.id===id))
  last=deck.splice(max(0,idx),1)[0];return last
 }
 function add(x,y,r,id=null){
  let seed=rand(0,TAU)
  const b={x,y,r,goal:r,seed,id,u:rand(-18,18),v:rand(-32,-17),film:floor(rand(0,2)),dir:random()>.5?1:-1,life:0}
  balls.push(b)
  if(balls.length>25){
   let i=balls.findIndex(q=>!q.holder&&q.id===null)
   if(i>=0)balls.splice(i,1)
   else balls.splice(balls.findIndex(q=>!q.holder),1)
  }
  return b
 }
 // A construction toy, a second truck or locomotive and a passenger vehicle.
 let opening=[0,pick([1,2,3,4,6,7,10]),pick([5,8,9,11])]
 for(let i=0;i<12;i++)if(!opening.includes(i))deck.push(i)
 for(let j=deck.length-1;j>0;j--){
  let i=floor(random()*(j+1));[deck[i],deck[j]]=[deck[j],deck[i]]
 }
 const layout=W>H?[[.212,.38,139],[.53,.635,155],[.79,.30,126]]:[[.259,.28,133],[.707,.485,155],[.308,.77,140]]
 layout.forEach(([x,y,r],i)=>add(W*x,H*y,r,opening[i]))
 for(let [x,y,r] of [[.12,.79,61],[.17,.687,25],[.47,.16,46],[.63,.20,19],[.83,.77,66],[.93,.6,30],[.38,.55,26],[.665,.88,23]]){
  if(balls.every(b=>hypot(x*W-b.x,y*H-b.y)>r+b.r+14))add(x*W,y*H,r)
 }
 function release(b){
  balls.splice(balls.indexOf(b),1)
  sfx('pop',clamp(b.r/87,.58,1.4))
  rings.push({x:b.x,y:b.y,r:b.r,age:0})
  for(let i=0;i<28;i++){
   let a=TAU*i/28,v=rand(22,158)
   droplets.push({x:b.x+.94*b.r*cos(a),y:b.y+.94*b.r*sin(a),u:v*cos(a),v:v*sin(a),r:rand(1.6,5),life:rand(.25,.77),age:0})
  }
  if(droplets.length>306)droplets.splice(0,droplets.length-306)
  if(b.r>83)for(let s of [-1,1]){
   let q=add(b.x+s*b.r*.72,b.y,rand(20,40));q.u=s*129;q.v=-116
  }
  if(b.id===null)return
  let toy={id:b.id,x:b.x,y:b.y,dir:b.dir,s:clamp(.0069*b.r,.81,1.21),u:-b.dir*55,v:-166,turn:0,act:time,ground:false,age:0}
  cars.push(toy)
  if(cars.length>9){
   let i=cars.findIndex(q=>!q.held)
   if(i>=0&&i<cars.length-1)cars.splice(i,1)
  }
  return toy
 }
 function start(p){
  p.dist=0
  let car=cars.slice().reverse().find(q=>!q.held&&abs(p.x-q.x)<113*q.s&&abs(p.y-q.y+14)<79*q.s)
  if(car){
   p.toy=car;car.held=p;car.act=time;car.ground=false
   car.v=-288;car.u=-car.dir*75;car.age=0
   fx.spray(car.x,car.y,11,'#ffe19e',117)
   const effect=['hydraulic','beep','hydraulic','hydraulic','hydraulic','beep','beep','hydraulic','beep','beep','whistle','beep'][car.id]
   sfx(effect,.75+(car.id%6)*.12);return
  }
  let b=balls.slice().reverse().find(q=>!q.holder&&hypot(p.x-q.x,p.y-q.y)<q.r+11)
  if(b){
   let toy=release(b)
   if(toy){p.toy=toy;toy.held=p}
   return
  }
  b=add(p.x,p.y,12);b.holder=p;b.goal=64;p.ball=b;b.ordinal=++serial
  sfx('water',rand(.84,1.19))
 }
 function move(p,dx,dy){
  if(p.toy){
   if(p.travel>16){
    let q=p.toy
    q.drag=true;q.turn+=dx*q.dir/24
    q.x=p.x;q.y=p.y;q.u=clamp(dx*20,-320,320);q.v=clamp(dy*20,-360,260)
   }
   return
  }
  p.dist+=hypot(dx,dy)
  let b=p.ball
  if(b){
   b.x=p.x;b.y=p.y;b.u=clamp(dx*13,-240,240);b.v=clamp(dy*12,-210,160)
  }
  if(!b&&p.dist>38){
   const crossed=balls.find(q=>!q.holder&&q.life>.36&&hypot(q.x-p.x,q.y-p.y)<q.r)
   if(crossed){release(crossed);p.dist=0;return}
  }
  if(p.dist>70){
   let q=add(p.x-dx,p.y-dy,rand(18,41));q.u=rand(-82,82);p.dist=0
  }
 }
 function end(p,cancel){
  if(p.ball){
   let b=p.ball;b.holder=null;b.v=min(-31,b.v)
   if(!cancel&&(b.ordinal%3===0||b.r>93))surprise(b)
  }
  if(p.toy){
   let q=p.toy
   q.held=null
   if(q.drag&&p.y<H*.47&&!cancel){
    cars.splice(cars.indexOf(q),1)
    let b=add(p.x,p.y,90,q.id);b.goal=139;b.dir=q.dir
    sfx('water',1.2)
   }
   q.drag=false
  }
 }

 function update(dt){
  const count=balls.filter(b=>b.id!==null).length
  if(timer<time&&(count<3||balls.length<10)){
   let missing=count<3,r=missing?rand(115,149):rand(33,64)
   let b=add(rand(r,W-r),H+r,r,missing?drawCard():null)
   b.v=missing?-201:-90;b.newcomer=true
   timer=time+(missing ? .44 : 1.5)
  }
  for(let i=balls.length-1;i>=0;i--){
   let b=balls[i];b.life+=dt
   if(b.holder){
    b.goal=min(170,b.goal+dt*85)
    if(b.r>96)surprise(b)
   }
   if(b.reveal!==undefined)b.reveal+=dt
   b.r+=(b.goal-b.r)*(1-exp(-dt*13))
   if(b.holder)continue
   // Acceleration from buoyancy and air drag, with compliant collisions.
   for(let j=0;j<balls.length;j++){
    let q=balls[j]
    if(q===b)continue
    let x=b.x-q.x,y=b.y-q.y,d=hypot(x,y)||1
    let overlap=b.r+q.r-d
    if(overlap<=0)continue
    let factor=q.holder?1:q.r*q.r/(b.r*b.r+q.r*q.r)
    let approach=((b.u-q.u)*x+(b.v-q.v)*y)/d
    let impulse=(overlap*21-min(0,approach)*4)*dt*factor
    b.u+=x/d*impulse;b.v+=y/d*impulse
   }
   if(b.newcomer&&b.y<H-b.r)b.newcomer=false
   let lift=b.id===null?47:22
   if(b.newcomer)lift+=95
   b.v+=dt*(-lift-b.v+12*cos(time*.81+b.seed))*.81
   b.u+=dt*(16*sin(time*.78+b.seed)-b.u*.63)
   b.x+=clamp(b.u,-260,260)*dt;b.y+=clamp(b.v,-275,240)*dt
   if(b.x<b.r||b.x>W-b.r){
    b.x=clamp(b.x,b.r,W-b.r);b.u*=-.71
   }
   if(b.y>H+b.r+15){b.v=-161;b.y=H+b.r}
   if(b.y< -b.r-8)balls.splice(i,1)
  }
 }
 function floorGlow(){
  let alpha=0
  for(let q of cars)alpha=max(alpha,clamp((q.y-H+280)/170,0,1))
  if(!alpha)return
  g.save();g.globalAlpha=alpha
  let y=H-63
  g.fillStyle=linear(0,y-8,0,H,'#64fbf700','#30aff78f','#2696b74f','#4675ff15')
  g.fillRect(0,y-8,W,73)
  tube(0,y,W,y,'#8bffff9e',1.5);tube(0,y+10,W,y+10,'#8ffefc50',1.2)
  for(let i=0;i<17;i++){
   let x=(time*20+i*107)%(W+120)-60
   oval(x,y+i%7*5,16+i*3,.83,'#91e1ff5b')
  }
  g.restore()
 }
 function drive(dt){
  if(!cars.length)return
  floorGlow()
  for(let i=cars.length-1;i>=0;i--){
   let q=cars[i],ground=H-63-46*q.s
   q.age+=dt
   if(!q.drag){
    if(q.ground){
     let target=-q.dir*(q.id===8?286:155)
     q.u+=(target-q.u)*(1-exp(-dt*2))
    }else{
     q.v+=dt*870;q.y+=q.v*dt
     if(q.y>ground){
      if(q.v>200){q.v*=-.38;sfx('bump',q.s)}
      else {q.ground=true;q.v=0}
      q.y=ground
     }
    }
    if(!q.held)q.x+=q.u*dt
    q.turn+=dt*q.u*q.dir/(22*q.s)
   }
   if((q.x< -215||q.x>W+215||q.age>12)&&!q.held){cars.splice(i,1);continue}
   let A=sin(PI*clamp((time-q.act)*.59,0,1))
   if(q.ground&&A<.05&&q.age>1.7)A=.42-.4*cos((q.age-1.7)*3)
   let tilt=q.drag?q.u*.00046:q.v*.00027
   // A soft ground reflection follows the suspension.
   if(q.y>ground-76){
    let fade=clamp(1-(ground-q.y)/76,0,1)
    g.save();g.globalAlpha=fade
    oval(q.x,H-59,125*q.s,7,'#02112cad')
    g.globalAlpha=.18*fade
    g.translate(0,H-62);g.scale(1,-.36)
    model(q.id,q.x,-46*q.s,q.s,tilt,q.turn,A,q.dir)
    g.restore()
   }
   model(q.id,q.x,q.y,q.s,tilt,q.turn,A,q.dir)
   if(q.drag&&q.y<H*.47){
    dot(q.x,q.y,143,'#a7eaff17');line('#bfffff9a',2)
    star(q.x-98,q.y-106,16,'#f2ffff')
   }
   if(q.id===1&&A>.1){
    let a=.16+A*.36,x=q.x+q.dir*q.s*(80-144*cos(a)),y=q.y-q.s*(39+144*sin(a))
    for(let j=0;j<12;j++){
     let t=(j/12+time*1.4)%1
     dot(x-q.dir*172*t*A,y-225*A*t+202*t*t,2.3+t,'#a5f4ff')
    }
   }
   if(q.id===2&&A>.67&&(!q.dump||time-q.dump>.73)){
    q.dump=time;fx.spray(q.x+98*q.dir*q.s,q.y,18,'#ffda7b',119)
   }
  }
 }
 let shelf=[]
 function layoutShelf(top){
  const cols=W/H>1.75?6:W>=H?4:W/H<.59?2:3
  showroom.style.setProperty('--cols',cols)
  showroom.style.setProperty('--rows',12/cols)
  showroom.style.setProperty('--top',top+'px')
  const k=W/innerWidth
  shelf=[...showroom.children].map(el=>{
   const r=el.getBoundingClientRect()
   return {x:(r.x+r.width*.5)*k,y:(r.y+r.height*.5)*k,w:r.width*k,h:r.height*k}
  })
 }
 function selectToy(id){
  // Put the chosen model at the front without burying it under other bubbles.
  balls.length=cars.length=rings.length=droplets.length=0
  let b=add(W*.5,H*.465,126,id);b.goal=198;b.dir=1;b.v=-12;b.u=0
  for(let i=0;i<6;i++)add((i%2?.86:.14)*W,(.2+floor(i/2)*.31)*H,rand(26,62))
  let idx=deck.indexOf(id);if(idx>=0)deck.splice(idx,1)
  last=id;timer=time+1.8;sfx('water',1.2)
 }
 function collection(){
  g.fillStyle='#071522bf';g.fillRect(0,0,W,H)
  for(let [id,{x,y,w,h}] of shelf.entries()){
   const k=min((w-18)/([0,3,6].includes(id)?282:250),(h-16)/190)
   const floorY=y+65*k
   g.save();g.translate(x,floorY)
   g.scale(1,.15);glow(0,0,w*.47,'#57dcff89')
   oval(0,0,w*.399,w*.226,'#d2faff24');line('#c7fffc66',1.4)
   g.restore()
   model(id,x+(id===0?18*k:0),floorY-46*k,k,0,time*.51,.42+.32*sin(time*1.26+id),1)
  }
 }
 function draw(dt){
  g.drawImage(sky,0,0,W,H)
  if(!showroom.hidden){collection();return}
  for(let i=0;i<38;i++){
   let y=H-((H*i*.618+time*(7+i%5))%H),x=W*(i*.153%1)+sin(time*.45+i)*25
   let r=2+i%5
   glow(x,y,2*r,'#b7fff39c');dot(x,y,r*.21,'#e6ffffbb')
  }
  update(dt)
  balls.sort((a,b)=>a.r-b.r)
  for(let b of balls)reflection(b)
  for(let i=rings.length-1;i>=0;i--){
   let p=rings[i];p.age+=dt
   if(p.age>.21){rings.splice(i,1);continue}
   g.globalAlpha=(1-p.age/.21)*.71
   g.beginPath();g.arc(p.x,p.y,p.r+p.age*135,0,TAU)
   line('#dcfff9',2.2)
  }
  g.globalAlpha=1
  for(let i=droplets.length-1;i>=0;i--){
   let d=droplets[i];d.age+=dt
   if(d.age>d.life){droplets.splice(i,1);continue}
   d.x+=dt*d.u;d.y+=dt*d.v;d.v+=dt*361
   g.globalAlpha=1-d.age/d.life
   dot(d.x,d.y,d.r,'#a0e9fb88');dot(d.x-d.r*.34,d.y-d.r*.4,d.r*.43,'#ffffff')
   if(i%6===0)star(d.x,d.y,d.r*2.7,'#eeffff')
  }
  g.globalAlpha=1;drive(dt);fx.draw(dt)
 }
 return {start,move,end,draw,layout:layoutShelf,selectToy}
}
