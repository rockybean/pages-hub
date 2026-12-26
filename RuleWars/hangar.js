// Local attract scene. Fixed steps and a local generator keep gameplay and replay RNG untouched.
export function hangar(sprite){
 let seed=207,t=0,last,acc=0,teams,shots=[],sparks=[],round=0;
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 function reset(){
  round++;t=0;shots.length=sparks.length=0;
  teams=[1,-1].map(d=>({
   d,x:d===1?441:617,y:125,dx:0,dy:0,move:0,fire:d===1?.16:.7,burst:0,beam:0,
   shield:42,delay:0,parts:[[0,0,d===1?'core':'enemy',180],[1,0,d===1?'pulse':'beam',102],[0,-1,'reactive',68],[0,1,'composite',64],[-1,0,'barrier',70],[-1,-1,'thruster',40],[-1,1,'thruster',40],[1,d,'plain',46]].map(([i,j,id,hp])=>({i,j,id,hp,max:hp,flash:0}))
  }));
 }
 reset();
 const point=(u,b)=>[u.x+u.d*b.i*16,u.y+b.j*16];
 function impact(x,y,color,n){
  for(let i=0;i<n&&sparks.length<84;i++)sparks.push({x,y,dx:rnd()*98-49,dy:rnd()*108-65,life:.11+rnd()*.34,color});
 }
 function hit(u,b,x,y,n){
  const a=Math.min(u.shield,n);u.shield-=a;u.delay=2.4;
  impact(x,y,a?'#7af6ff':'#ffd171',6);b.flash=.1;
  b.hp-=n-a;
  if(b.hp<=0){impact(x,y,'#ffe592',20);if(b.id==='barrier')u.shield=0;}
 }
 function step(dt){
  t+=dt;
  if(t>18||teams.some(u=>u.parts[0].hp<=0)){reset();return;}
  for(const [i,u] of teams.entries()){
   const v=teams[1-i],gun=u.parts[1];
   if((u.move-=dt)<=0){
    u.move=1+rnd()*1.4;u.tx=(i?602:430)+rnd()*44;u.ty=96+rnd()*60;
   }
   u.x+=(u.tx-u.x)*dt*1.7;u.y+=(u.ty-u.y)*dt*1.7;
   for(const b of u.parts)b.flash-=dt;
   if((u.delay-=dt)<0&&u.parts[4].hp>0)u.shield=Math.min(42,u.shield+dt*14);
   u.beam-=dt;if(gun.hp<=0)continue;
   const [x,y]=point(u,gun);
   if((u.fire-=dt)<=0){
    const alive=v.parts.filter(b=>b.hp>0);
    const b=alive[Math.floor(rnd()*alive.length)];
    const [ex,ey]=point(v,b),a=Math.atan2(ey-y,ex-x);
    gun.flash=.09;
    if(i){
     u.beam=.19;u.fire=.78+rnd()*.45;u.target=b;
     hit(v,b,ex,ey,26);
    }else{
     shots.push({x,y,dx:365*Math.cos(a),dy:365*Math.sin(a),v,life:.84});
     u.burst=(u.burst+1)%3;u.fire=u.burst?.105:1.08;
    }
   }
  }
  for(let i=shots.length-1;i>=0;i--){
   const s=shots[i];s.x+=s.dx*dt;s.y+=s.dy*dt;
   for(const b of s.v.parts){
    const [x,y]=point(s.v,b);
    if(b.hp>0&&Math.abs(x-s.x)<9&&Math.abs(y-s.y)<9){hit(s.v,b,s.x,s.y,15);s.life=0;break;}
   }
   if((s.life-=dt)<0)shots.splice(i,1);
  }
  for(let i=sparks.length-1;i>=0;i--){
   const p=sparks[i];p.x+=p.dx*dt;p.y+=p.dy*dt;p.dy+=dt*120;
   if((p.life-=dt)<=0)sparks.splice(i,1);
  }
 }
 return (c,ms)=>{
  acc+=Math.min(.08,Math.max(0,(ms-(last??ms))/1000));last=ms;
  while(acc>=1/60){step(1/60);acc-=1/60;}
  const dot=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),w,h);};
  for(let i=0;i<38;i++){
   const x=(i*137+t*2)%380+350,y=12+(i*17)%150;
   c.globalAlpha=.4+.3*Math.cos(t+i);dot(x,y,2,1,'#dcffff');
  }
  c.globalAlpha=1;
  for(const [i,u] of teams.entries()){
   const v=teams[1-i],angle=Math.atan2(v.y-u.y,v.x-u.x);
   for(const b of u.parts){
    if(b.hp<=0)continue;
    const [x,y]=point(u,b);
    const recoil=b===u.parts[1]&&b.flash>0?u.d*2:0;
    if(b.id==='thruster')dot(x-13*u.d,y,6+Math.round(Math.sin(t*28)*2),3,'#79ffff');
    sprite(c,b.id,Math.round(x)-recoil,Math.round(y),16,t,Math.min(3,Math.floor(4*(1-b.hp/b.max))),b===u.parts[1]?angle:0);
    if(b.flash>0)dot(x-6,y-6,12,12,'#fff5ca80');
   }
   if(u.shield>0){
    c.globalAlpha=.25+.55*u.shield/42;
    for(let j=0;j<70;j++){
     const a=j*Math.PI/35;dot(u.x+34*Math.cos(a),u.y+34*Math.sin(a),3,2,j%4?'#60ecff':'#e6ffff');
    }
    c.globalAlpha=1;
   }
   if(u.beam>0&&u.parts[1].hp>0){
    const [x,y]=point(u,u.parts[1]),[ex,ey]=point(v,u.target);
    for(let k=0;k<Math.abs(ex-x);k++){
     const p=x-k,q=y+(ey-y)*k/Math.abs(ex-x);
     dot(p,q-2,1,5,'#bb6eff');dot(p,q,1,1,'#fff');
    }
   }
  }
  for(const s of shots){dot(s.x-8,s.y,13,2,'#20cfa6');dot(s.x,s.y,6,3,'#e3fff2');}
  for(const s of sparks)dot(s.x,s.y,2,2,s.color);
 };
}
