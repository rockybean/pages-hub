function fireworks(){
 // All quantities are in logical screen units. Each shell carries its own
 // palette and expansion profile, so two simultaneous displays stay distinct.
 const colors=['#ffae39','#ff366e','#37caff','#c974ff','#56ffe3','#fff3ac','#fb7536','#8393ff','#bbff55']
 const schemes=[[0,6,5],[2,4,5],[1,3,0],[3,7,2],[4,8,0],[6,1,5],[5,2,7],[1,0,3]]
 const embers=[],shells=[],pulses=[],horizon=H*.921
 let index=0,lastTouch=0,ambient=0,deck=[],lastShape=-1
 const sprites=colors.map(color=>{
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64
  const c=canvas.getContext('2d'),r=c.createRadialGradient(32,32,0,32,32,32)
  for(const [f,v] of [[0,'#ffffee'],[.095,'#fff7db'],[.18,color+'f4'],[.35,color+'6a'],[.68,color+'1b'],[1,color+'00']])r.addColorStop(f,v)
  c.fillStyle=r;c.fillRect(0,0,64,64);return canvas
 })
 function grain(x,y,u,v,hue,life,r,gravity,drag,spin=0,split=false){
  embers.push({x,y,u,v,hue,life,r,gravity,drag,spin,split,age:0,phase:rand(0,TAU),path:[]})
 }
 function limit(){
  if(embers.length>1350)embers.splice(0,embers.length-1350)
  if(pulses.length>14)pulses.splice(0,pulses.length-14)
 }
 function nextShape(){
  if(!deck.length){
   deck=[0,1,2,3,4,5,6,7,8]
   for(let i=8;i>0;i--){
    const j=floor(random()*(i+1))
    ;[deck[j],deck[i]]=[deck[i],deck[j]]
   }
  }
  if(deck[deck.length-1]===lastShape)deck.unshift(deck.pop())
  lastShape=deck.pop()
  return lastShape
 }
 function burst(x,y,size,shape,scheme,raw=false){
  const [outer,inner,heart]=scheme,phi=rand(-.3,.3),base=465*size
  const n=[125,112,94,112,102,144,84,124,108][shape]
  pulses.push({x,y,size,color:colors[shape===2?1:outer],age:0})
  for(let i=0;i<n;i++){
   let a=i*TAU/n+phi,r=rand(.85,1.1),u=cos(a),v=sin(a),hue=outer,drag=1.88,spin=0,pull=151,life=rand(1.26,2.08),split=false
   switch(shape){
    case 0: // layered chrysanthemum
     if(i%3===0){r*=.6;hue=inner}
     else if(i%5===1){r*=.31;hue=heart}
     break
    case 1: // willow
     a=PI+PI*(i+.5)/n;u=cos(a);v=sin(a)*1.2
     r*=rand(.55,1);pull=223;drag=1.7;life+=.67;hue=i%5?0:heart
     break
    case 2: // heart
     u=sin(a)**3;v=(-13*cos(a)+5*cos(2*a)+2*cos(3*a)+cos(4*a))/16
     r=rand(.98,1.04);hue=i%5?1:5;pull=88
     break
    case 3: // spiral pinwheel
     a=i%7*TAU/7+phi;u=cos(a);v=sin(a);r=.38+1.04*i/n
     spin=2.6+.87*i/n;hue=scheme[i%7%3];pull=86
     break
    case 4: // crown with secondary blossoms
     split=i%10===0
     if(!split){hue=inner;r*=.4+.34*sin(a*5)**2}
     break
    case 5: // tilted planetary rings
     r=1.1;u=cos(a)*.94-sin(a)*.16;v=.34*cos(a)+.41*sin(a)
     if(i%2){r=rand(.14,.56);hue=inner;u=cos(a);v=sin(a)}
     break
    case 6: // peony
     r=.61+.49*cos(6*a);hue=i%3?outer:heart
     break
    case 7: // rainbow dahlia
     hue=[1,6,0,8,4,2,7,3][floor(8*i/n)];r=rand(.9,1.04)*(i%2?1:.72)
     break
    case 8: // two counter-rotating fans
     spin=i%2?2.2:-2.2;r=.78+.37*sin(5*a);hue=i%2?outer:inner
   }
   grain(x,y,u*r*base,v*r*base-57*size,hue,life,rand(1.3,2.4),pull,drag,spin,split)
  }
  for(let i=0;i<47;i++){
   let a=i*2.4,s=rand(47,259)*size
   grain(x,y,s*cos(a),s*sin(a),i%4?heart:5,rand(.48,1.22),1.2,121,2.3)
  }
  limit()
  if(!raw)sfx('fizz',size)
 }
 function start(p){
  lastTouch=time;p.scheme=schemes[index++%schemes.length];p.distance=0
  burst(p.x,p.y,.81,nextShape(),p.scheme)
 }
 function move(p,x,y){
  lastTouch=time
  const d=hypot(x,y),n=min(15,Math.ceil(d/8))
  p.distance+=d
  for(let i=0;i<n;i++){
   let a=rand(0,TAU),r=rand(13,114)
   grain(p.x-i*x/n,p.y-i*y/n,r*cos(a),r*sin(a)-51,p.scheme[i%3],rand(.45,1.2),rand(1,2.2),165,2)
  }
  if(p.distance>186){
   p.distance=0
   for(let i=0;i<22;i++)grain(p.x,p.y,162*cos(i*2.4),162*sin(i*2.4),p.scheme[i%3],.85,1.8,133,2)
  }
  limit()
 }
 function end(p,cancel){
  lastTouch=time
  if(cancel)return
  const held=time-p.birth
  if(held>.28||p.travel>62){
   burst(p.x,p.y,min(1.55,.94+.46*held),nextShape(),p.scheme)
   if(held>1.45&&shells.length<4){
    for(let i of [-1,1]){
     const x=clamp(p.x+191*i,92,W-92),y=clamp(p.y-86+47*i,101,horizon-111)
     rocket(x,y,[p.scheme[1],p.scheme[2],p.scheme[0]],i>0?5:6,.56)
    }
   }
  }
 }
 function rocket(x,y,scheme,shape,size){
  shells.push({x,y,scheme,shape,size,t:0,life:.73,offset:rand(-105,105)})
 }
 function draw(dt){
  backdrop(1)
  g.fillStyle='#06051d42';g.fillRect(0,0,W,H)
  g.globalCompositeOperation='lighter'
  if(!fingers.size&&time-lastTouch>4.4){
   rocket(rand(.2,.8)*W,rand(.22,.54)*H,schemes[ambient++%8],nextShape(),.93)
   lastTouch=time
  }
  for(let i=shells.length-1;i>=0;i--){
   const s=shells[i]
   s.t+=dt
   if(s.t>=s.life){shells.splice(i,1);burst(s.x,s.y,s.size,s.shape,s.scheme,true);continue}
   let k=(1-s.t/s.life)**2,x=s.x+k*s.offset,y=s.y+(horizon-s.y)*k
   for(let j=0;j<2;j++)grain(x+rand(-2,2),y,rand(-14,14),rand(8,53),j?0:5,.46,1.2,120,2)
   g.drawImage(sprites[0],x-16,y-16,32,32)
  }
  for(let i=pulses.length-1;i>=0;i--){
   let b=pulses[i];b.age+=dt
   if(b.age>2.4){pulses.splice(i,1);continue}
   const k=1-b.age/2.4,r=b.size*(80+209*(1-exp(-3*b.age)))
   g.globalAlpha=k
   glow(b.x,b.y,r,b.color+'45')
   // Low-angle sky reflections shear into shimmering bands across the lake.
   g.globalAlpha=.47*k*min(1,b.age*5)
   for(let j=0;j<44;j++){
    const w=(.09+.91*sin(j*12+time*.66)**4)*r*.19
    const y=horizon+(H-horizon)*j/44
    oval(b.x+r*.16*sin(j*13+time*.21)+9*sin(time*4+j),y,w,.39+sin(j*4)**2,b.color+'aa')
   }
   g.globalAlpha=1
  }
  for(let p of fingers.values()){
   const age=time-p.birth,r=min(89,24+age*57)
   for(let i=0;i<34;i++){
    let k=(i*.618+time*.95)%1,a=time*2.6+i*2.4+k*1.4,d=r*(1-k*.73)
    let x=p.x+d*cos(a),y=p.y+d*sin(a)
    g.drawImage(sprites[p.scheme[i%3]],x-9,y-9,18,18)
   }
  }
  const count=embers.length,alpha=min(1,810/count)
  for(let i=count-1;i>=0;i--){
   let b=embers[i];b.age+=dt
   if(b.age>b.life){embers.splice(i,1);continue}
   const speed=exp(-b.drag*dt),a=b.spin*dt,u=b.u,v=b.v
   b.u=(u*cos(a)-v*sin(a))*speed
   b.v=(v*cos(a)+u*sin(a))*speed+dt*b.gravity
   const path=b.path
   path.push(b.x,b.y)
   if(path.length>36)path.splice(0,2)
   b.x+=dt*b.u;b.y+=dt*b.v
   if(b.x<-40||b.y<-40||b.x>W+40||b.y>H+40)continue
   if(b.split&&b.age>.56){
    b.split=false
    for(let j=0;j<22;j++)grain(b.x,b.y,134*cos(j*TAU/22),134*sin(j*TAU/22),j%3?5:1,.83,1.2,150,2)
   }
   let k=1-b.age/b.life,lit=min(1,k*1.55)*alpha*min(1,.07+b.age*6)
   g.globalAlpha=lit*.38
   g.beginPath()
   for(let j=0;j<path.length;j+=2)g.lineTo(path[j],path[j+1])
   g.lineTo(b.x,b.y);line(colors[b.hue],b.r*.72)
   g.globalAlpha=lit*(.83+.16*cos(13*b.age+b.phase))
   const r=b.r*(3.8+2.4*k)
   g.drawImage(sprites[b.hue],b.x-r,b.y-r,r*2,r*2)
   if(i%2===0&&b.y<horizon){
    const f=1-b.y/horizon,y=horizon+f*(H-horizon)
    const x=b.x+sin(i+time*1.7)*12+sin(y*4+time)*6
    g.globalAlpha=lit*.33
    g.drawImage(sprites[b.hue],x-29,y-2.2,58,4.4)
    g.globalAlpha=lit*.7
   }
   if(i%3===0&&path.length>=16){
    g.fillStyle='#ffda99'
    for(let j=0;j<path.length-6;j+=6){
     if(sin(b.phase+j+12*b.age)>.03)g.fillRect(path[j]+sin(j+b.phase)*2,path[j+1]+j*.19,1.55,1.55)
    }
   }
  }
  limit()
 }
 burst(W*.37,H*.35,1,0,schemes[0],true)
 rocket(W*.7,H*.47,schemes[1],7,.76)
 return {start,move,end,draw}
}
