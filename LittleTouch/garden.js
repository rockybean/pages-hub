// Coordinates are relative to the track centre. The two arm links meet
// at the upper intersection of circles around the pivot and the bucket.
function digger(b){
 const dark='#182226',gold='#ffc246'
 const paint=(a,z)=>linear(0,a,0,z,'#fff590','#ffbb15','#ee9300','#ac5705')
 const steel=(a,z)=>linear(0,a,0,z,'#969699','#3c4347','#1b2022','#080d0f')
 function rod(x,y,X,Y,r,col){g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);line(col,r)}
 function pin(x,y,r){
  oval(x,y,r,r,'#523c22');oval(x,y,r*.83,r*.83,steel(y-r,y+r));oval(x,y,r*.47,r*.47,'#ffda6c');oval(x,y,r*.29,r*.29,'#73503a')
 }
 function link(x,y,X,Y,w,side){
  g.save();g.translate(x,y);g.rotate(atan2(Y-y,X-x))
  let d=hypot(X-x,Y-y)
  g.scale(1,side)
  rod(-4,-w*.43,d*.86,-w*.96,4,'#313434')
  rod(-4,-w*.43,d*.6,-w*.87,8,'#864d0a')
  rod(-3,-w*.52,d*.59,-w*.94,3,'#ffcb4e')
  rod(d*.6,-w*.87,d*.87,-w*.99,3,'#efe5ce')
  rod(d*.86,-w*.99,d,-2,6,gold)
  rod(0,0,d,0,w+2,'#754100')
  rod(0,0,d,0,w,paint(-w/2,w/2))
  rod(6,-w*.34,d-6,-w*.34,1.5,'#fff4a6')
  rod(12,w*.27,d-11,w*.27,1.4,'#a66809')
  rod(d*.29,0,d*.56,0,5,'#4c422d')
  for(let i=0;i<3;i++)rod(d*.59+i*5,-3,d*.59+i*5-2,3,2,'#473b26')
  g.restore()
 }
 g.save();g.translate(b.x,b.y)
 oval(0,35,137,19,radial(0,36,137,'#0b0e09ce','#07150400'))
 box(-92,-9,184,47,23,steel(-9,35));line('#1b211e',2)
 box(-85,-2,170,33,16,'#0c0e10')
 for(let x=-70;x<=71;x+=23){
  oval(x,14,12,12,steel(1,24));pin(x,14,7)
 }
 for(let i=-8;i<=8;i++){
  let x=i*9+b.wheel%9
  box(x,31,8,6,1,'#090d10');box(-x,-8,8,4,1,'#777469')
  rod(x,32,x+5,32,1,'#555351')
 }
 box(-74,-20,151,13,4,dark)
 g.translate(0,1.2*sin(b.wheel*.5))
 box(-58,-97,83,87,10,paint(-96,-11))
 box(-53,-93,68,72,8,dark)
 let glass=linear(-53,-84,0,-20,'#9bab9c','#263f44','#172930','#577066')
 box(-49,-88,60,59,4,glass)
 path('#ffffdf26',-41,-88,-21,-88,-47,-45,-48,-66)
 rod(-14,-88,-14,-30,4,dark)
 rod(-46,-34,-32,-63,2,'#192124')
 box(-66,-101,94,9,4,steel(-102,-92));box(-65,-102,90,3,1,gold)
 box(43,-80,7,33,3,dark);box(40,-81,13,6,2,'#494842')
 box(22,-63,78,47,8,paint(-63,-14))
 box(29,-57,64,32,4,'#403b28')
 for(let i=0;i<10;i++)rod(34+i*6,-52,34+i*6,-30,3,'#151d21')
 box(-80,-25,180,12,4,paint(-26,-12))
 box(84,-27,13,6,2,'#e54816')
 box(-62,-98,12,7,1,'#fffaca');glow(-60,-94,25,'#ffe586a0')
 box(-2,-111,14,10,4,'#f79f18');glow(4,-107,19,'#ffbb32a0')
 let X=b.bx,Y=b.by,dx=X+63,dy=Y+40,d=hypot(dx,dy)
 let dist=(136*136-114*114+d*d)/(2*d),rise=sqrt(max(0,136*136-dist*dist))
 let ex=-63+(dx*dist-dy*rise)/d,ey=-40+(dy*dist+dx*rise)/d
 link(-63,-40,ex,ey,24,-1);link(ex,ey,X,Y,18,1)
 pin(-63,-40,14);pin(ex,ey,12)
 g.translate(X,Y);g.rotate(b.angle)
 g.beginPath();g.moveTo(-15,-7);g.bezierCurveTo(-23,38,-10,47,44,29);g.lineTo(17,-11);g.closePath()
 fill(steel(-9,39));line('#100e0b',2)
 path(paint(-10,28),-14,-6,11,-10,22,20,-12,29)
 rod(-8,25,21,17,2,'#88561b')
 for(let i=0;i<3;i++)rod(30+i*5,28-i,35+i*6,34-i,4,'#a39475')
 pin(0,0,9);g.restore()
}

function garden(){
 const art=$('#flora'),bg=$('#glade')
 const flowers=[],petals=[],motes=[],flies=[]
 let seed=0,active=null
 const b={x:W*.66,y:H*.773,bx:-209,by:-34,angle:0,wheel:0,at:-4,fired:true}
 const shades=['#fdb7be','#ffbb27','#7194ff','#fc4433','#fff8e6','#ff9e71']
 const mix=(a,z,k)=>a+(z-a)*k
 function seedAt(x,y,ready=false,size=1){
  let rootY=clamp(y+52,97,H-8)
  let type=seed++%6
  let f={x,y:rootY,h:min(rootY-39,rand(90,169)*size),s:rand(37,58)*size,phase:rand(0,TAU),lean:rand(-18,18),
   age:ready?2:0,type,bend:0,v:0,tx:x,ty:y,r:0}
  flowers.push(f)
  if(flowers.length>54)flowers.shift()
  return f
 }
 for(let j=0;j<16;j++){
  let x=(j%8+.45+rand(-.21,.21))*W/8,y=H*(j<8?.62:.96)+rand(-21,16)
  if(x>b.x-267&&x<b.x+137)continue
  let f=seedAt(x,y-52,true,j<8?.74:1.02)
  if(j===0||j===7)f.h*=1.3
 }
 for(let i=0;i<92;i++)motes.push({x:rand(0,W),y:rand(0,H),r:rand(.6,2.6),a:rand(0,TAU)})
 for(let i=0;i<5;i++)flies.push({x:rand(0,W),y:rand(.2,.5)*H,u:0,v:0,until:0,goal:null})
 function scatter(x,y,kind,amount=16){
  for(let j=0;j<amount;j++){
   let a=rand(0,TAU),s=rand(58,221)
   petals.push({x,y,u:cos(a)*s,v:sin(a)*s-90,t:0,life:rand(1,2.2),a,kind})
  }
  if(petals.length>220)petals.splice(0,petals.length-220)
 }
 function sow(x,y){
  let f=seedAt(x,y)
  scatter(x,y,-1,9);sfx('bud',rand(.83,1.26))
  return f
 }
 function start(p){
  p.dist=0
  let dx=p.x-b.x,dy=p.y-b.y
  if(!active&&(hypot(dx-b.bx,dy-b.by)<61||(dx>-105&&dx<109&&dy>-117&&dy<53)||(dx>-218&&dx<=-105&&dy>-184&&dy<5))){
   active=p;b.at=time;b.fired=false;p.bucket=dx<-110;p.offset=[dx,dy];sfx('hydraulic',1.1)
   return
  }
  let f=[...flowers].reverse().find(item=>hypot(p.x-item.tx,p.y-item.ty)<item.r+13)
  if(f){
   scatter(f.tx,f.ty,f.type);f.v=rand(155,270)*(p.x>f.tx?-1:1)
   sfx('bud',.86);p.bloom=f
   let fly=flies[seed%flies.length];fly.goal=f;fly.until=time+2.6
  }else p.bloom=sow(p.x,p.y)
 }
 function move(p,dx,dy){
  p.dist+=hypot(dx,dy)
  if(p===active){
   if(!p.bucket){
    let x=clamp(p.x-p.offset[0],251,W-108)
    b.wheel+=x-b.x;b.x=x;b.y=clamp(p.y-p.offset[1],220,H-45)
    if(p.dist>76){p.dist=0;sow(b.x+74,b.y+14)}
   }
   return
  }
  for(let f of flowers)if(hypot(f.tx-p.x,f.ty-p.y)<f.r+30)f.v=clamp(f.v+dx*2,-320,320)
  if(p.dist>69){p.dist=0;p.bloom=sow(p.x,p.y)}
 }
 function plantBucket(){
  b.fired=true
  let x=b.x+b.bx+16,y=b.y+b.by+26
  scatter(x,y,-2,18);sow(x,y)
 }
 function end(p,cancel){
  if(active===p){
   if(!cancel&&p.bucket&&p.travel>=15)plantBucket()
   active=null
  }
 }
 function machine(dt){
  let phase=clamp((time-b.at)/1.55,0,1),dig=sin(PI*phase)**2
  let direct=active?.bucket&&active.travel>=15
  let x=-203-26*sin(PI*phase*2),y=-43+dig*47+sin(time*1.7)*2
  if(direct){
   x=clamp(active.x-b.x,-304,-117);y=clamp(active.y-b.y,-191,6)
   let d=hypot(x+63,y+40),k=min(1,240/d)
   x=(x+63)*k-63;y=(y+40)*k-40
  }
  let follow=1-exp(-dt*16)
  b.bx=mix(b.bx,x,follow);b.by=mix(b.by,y,follow)
  b.angle=mix(b.angle,direct?-.43:.11-.74*dig,follow)
  if(!direct&&!b.fired&&phase>.46)plantBucket()
  digger(b)
 }
 function leaf(x,y,r,side,angle){
  g.save();g.translate(x,y);g.scale(side*r,r);g.rotate(angle)
  g.beginPath();g.moveTo(0,0);g.bezierCurveTo(.28,-.37,.77,-.24,1,.02)
  g.bezierCurveTo(.62,-.06,.44,.39,0,0)
  fill(linear(0,-.21,0,.2,'#b9cc5d','#759232','#214313','#153210'))
  g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(.56,-.1,.96,.01);line('#cadd787a',.022)
  g.restore()
 }
 function bloom(f,dt){
  f.age+=dt;f.v+=(-49*f.bend-6*f.v)*dt;f.bend+=f.v*dt
  let k=clamp(f.age*1.2,0,1),h=f.h*(1-(1-k)**3)
  let side=f.lean+sin(time*1.3+f.phase)*h*.047+f.bend
  f.tx=f.x+side;f.ty=f.y-h
  let open=clamp((f.age-.19)*1.51,0,1),r=f.r=f.s*(1-(1-open)**3)
  g.save();g.translate(f.x,f.y)
  g.save();g.scale(1,.27)
  if(r>1)oval(0,0,r*1.56,r*1.56,radial(0,0,r*1.56,'#031507ef','#13210377','#16230300'))
  g.restore()
  g.beginPath();g.moveTo(0,0);g.bezierCurveTo(0,-h*.44,side*.79,-h*.59,side,-h)
  line('#244014',5.1);line('#65812b',3.6);line('#b9c360',1.1)
  for(let j=0;j<3;j++){
   let u=.2+j*.17
   leaf(side*u*.88,-h*u,(.97-j*.16)*f.s*min(k*2,1),j===1?-1:1,-.5+.28*sin(f.phase+j))
  }
  for(let i=0;i<5;i++){
   let s=sin(f.phase+i*4.8)
   leaf(s*f.s*.13,1+s*4,f.s*(.51+s*.23)*min(1,k*2),i%2?1:-1,-.19-.24*i)
  }
  if(r>0&&art.naturalWidth){
   g.translate(side,-h);g.rotate(f.lean*.013+f.bend*.008+.05*sin(time+f.phase))
   let size=art.naturalWidth/3
   g.drawImage(art,f.type%3*size+2,floor(f.type/3)*size+2,size-4,size-4,-r,-r,r*2,r*2)
  }
  g.restore()
 }

 function butterfly(f,j,dt){
  if(time>f.until){
   f.goal=flowers[max(0,flowers.length-1-(j*3+floor(random()*6)))]
   f.until=time+rand(2.6,6.4)
  }
  let goal=f.goal
  // Drift high between visits and settle directly over the pollen.
  let k=clamp((f.until-time-.68)/2.3,0,1)
  let x=mix(goal.tx,W*(.51+.36*cos(.64*time+j*1.72)),k)
  let y=mix(goal.ty-16,H*(.31+.12*sin(time+j*1.65)),k)
  let drag=exp(-dt*6)
  f.u=(f.u+(x-f.x)*dt*14)*drag;f.v=(f.v+(y-f.y)*dt*14)*drag
  f.x+=clamp(f.u,-351,351)*dt;f.y+=clamp(f.v,-351,351)*dt
  g.save();g.translate(f.x,f.y);g.rotate(clamp(f.u*.002,-.72,.72)+.2*sin(time*2+j))
  const phase=sin(time*(k<.12?7:19)+j*2),s=.69+.1*j
  g.scale(s*(.58+.42*phase),s)
  for(let side of [-1,1]){
   g.save();g.scale(side,1)
   for(let top of [false,true]){
    let a=top?-.78:.58,r=top?24:17,x=top?19:15,y=top?-12:10
    oval(x,y,r,r*.58,'#19141b',a)
    let col=['#ffb549','#70edff','#ff9025','#86d4ff','#ffefb9'][j]
    oval(x*.95,y,r*.82,r*.47,radial(x,y,r,col,j%2?'#2376bb':'#df6214','#1b183f'),a)
    for(let i=0;i<5;i++){
     let u=a+i*.28-.5
     g.beginPath();g.moveTo(2,0);g.quadraticCurveTo(x,y,x+cos(u)*r*.83,y+sin(u)*r*.83);line('#14183099',.95)
     oval(x+cos(u)*r*.91,y+sin(u)*r*.91,1.2,1.2,'#fff0b7')
    }
   }
   g.beginPath();g.moveTo(0,-8);g.quadraticCurveTo(4,-20,9,-22);line('#1d1310',1.1)
   g.restore()
  }
  oval(0,0,2.3,14,'#18121b');g.restore()
 }
 function draw(dt){
  if(bg.naturalWidth){
   const w=bg.naturalWidth,h=bg.naturalHeight,sw=min(w,h*W/H)
   g.drawImage(bg,(w-sw)*.59,0,sw,h,0,0,W,H)
  }else backdrop(3)
  for(let p of fingers.values())if(p.bloom){
   let f=p.bloom;f.s=min(76,f.s+dt*15);f.h=min(f.y-44,216,f.h+dt*39)
   glow(p.x,p.y,70,'#fcd66b64')
  }
  for(let f of flowers)bloom(f,dt)
  machine(dt)
  for(let i=petals.length-1;i>=0;i--){
   let p=petals[i];p.t+=dt
   if(p.t>p.life){petals.splice(i,1);continue}
   p.x+=p.u*dt;p.y+=p.v*dt;p.u*=exp(-dt*.98);p.v+=dt*(p.kind===-2?460:152)
   g.globalAlpha=1-(p.t/p.life)**2
   if(p.kind<0)oval(p.x,p.y,3,2,p.kind===-2?'#ae7b38':'#ffdc75',p.a)
   else oval(p.x,p.y,9,2.4+2*sin(p.a+p.t*7),shades[p.kind],p.a+p.t*3)
  }
  g.globalAlpha=1
  flies.forEach((f,j)=>butterfly(f,j,dt))
  g.globalCompositeOperation='lighter'
  for(let m of motes){
   let x=m.x+sin(time+m.a)*14,y=(m.y+H-time*7%H)%H
   g.globalAlpha=.38+.33*sin(time*2+m.a)
   if(m.r>1.8)glow(x,y,m.r*5,'#ffb5329a')
   oval(x,y,m.r,m.r,'#ffe391')
  }
 }
 return {start,move,end,draw}
}
