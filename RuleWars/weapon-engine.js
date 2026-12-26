import {power as powerFactor,period} from './defense.js';
import {wallRay,blockHitsBarrier} from './arena.js';
import {sfx} from './audio.js';

const distance=(p,q)=>Math.hypot(q.x-p.x,q.y-p.y);
const direction=(p,q)=>Math.atan2(q.y-p.y,q.x-p.x);
const offset=(p,a,d)=>({x:p.x+d*Math.cos(a),y:p.y+d*Math.sin(a)});
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const ports=[[1,0],[0,1],[-1,0],[0,-1]];
export function amplifierLinks(unit){
 for(const b of unit.mods)b.boosted=false;
 for(const amp of unit.mods){
  if(amp.id!=='amplifier')continue;
  amp.ports=0;
  ports.forEach(([x,y],i)=>{
   const other=unit.mods.find(b=>b.x===amp.x+x&&b.y===amp.y+y&&b.hp>0&&b.family&&b.family!=='support');
   if(other){other.boosted=true;amp.ports|=1<<i;}
  });
 }
}
export function weaponEngine(env){
 const {tile,barriers,specs,indexed,xy,near,hurt,hits,commands,queue,projectile,visual,burst,note,directHit,signal,
  summons,summonsPool,traps,muzzleDistance,headless}=env;
 const rays=[],free=[],clock=()=>env.now();
 const sound=id=>{if(!headless)sfx('arm-'+id);};
 // Desired stand-off distances are measured in cells, independent of arena scale.
 const distances={pulse:8,ricochet:7,siege:12,missile:13,prism:10,sweep:7,focus:8,orbit:2,lance:2,hammer:2.4,crawler:6,magnet:5,detonator:11,satellite:10};
 function preferred(u){
  const part=u.mods.find(b=>specs[b.id]&&distances[b.id]);
  if(part)return tile*distances[part.id];
 }
 function nearest(p,side,max,filter=null){
  let best=null;
  for(const q of indexed[1-side]){
   if(q.b.hp<=0||Math.abs(q.x-p.x)>max||Math.abs(q.y-p.y)>max)continue;
   const d=distance(p,q);
   if(d<=max&&(!filter||filter(q))){best=q;max=d;}
  }
  return best;
 }
 function ray(p,a,length,side,width=1){
  const dx=Math.cos(a),dy=Math.sin(a);
  let limit=Math.min(length,(dx>0?636-p.x:4-p.x)/(dx||1e-15),(dy>0?356-p.y:4-p.y)/(dy||1e-15));
  if(Math.abs(dx)<1e-10)limit=Math.min(length,(dy>0?356-p.y:4-p.y)/dy);
  if(Math.abs(dy)<1e-10)limit=Math.min(length,(dx>0?636-p.x:4-p.x)/dx);
  const wall=wallRay(p.x,p.y,dx,dy,barriers,limit);
  let end=wall?.distance??limit,hit=null;
  function test(q,r){
   const x=q.x-p.x,y=q.y-p.y;
   if(x*dx+y*dy<0)return;
   const l=(x-r)/(dx||1e-12),h=(x+r)/(dx||1e-12),v=(y-r)/(dy||1e-12),w=(y+r)/(dy||1e-12);
   const entry=Math.max(0,Math.min(l,h),Math.min(v,w));
   if(entry<=end&&entry<=Math.min(Math.max(l,h),Math.max(v,w))){end=entry;hit=q;}
  }
  for(const q of indexed[1-side])if(q.b.hp>0)test(q,tile*.47+width/2);
  for(const list of [summons,traps])for(const q of list)if(q.side!==side&&q.hp>0)test(q,6+width/2);
  const to=offset(p,a,end);
  return {hit,to,end,reflect:!hit&&(wall?wall.wall.reflect:limit<length),xAxis:wall?wall.xAxis:to.x<5||to.x>635};
 }
 function beam(u,b,p,angle,s,power,main=true){
  let left=s.range*tile;
  if(b.family==='laser')left=muzzleDistance(u,b,p,angle,left);
  const seen=new Set();
  if(rays.length>=160&&!u.side)env.showLimit?.();
  for(let i=0;i<=2&&left>0&&rays.length<160;i++){
   const width=main&&b.id==='focus'?2+(b.level||0)*.55:main?3:1;
   const {hit,to,end,reflect,xAxis}=ray(p,angle,left,u.side,width);
   rays.push(Object.assign(free.pop()||{},{p,to,width,side:u.side,color:u.side?'#f7a8b3':env.tint?.(u.side,b)?.color||s.color}));
   if(hit&&!seen.has(hit.b||hit)){
    seen.add(hit.b||hit);
    if(!hit.b){hit.hp-=power;return;}
    if(main&&b.id==='focus'){
     if(b.lock!==hit.b||clock()-b.contact>.25){b.lock=hit.b;b.since=clock();}
     b.contact=clock();
     const level=Math.min(6,Math.floor((clock()-b.since+1e-7)*2));
     if(level!==b.level)sound('focus'+level);
     b.level=level;power*=1+.2*level;
    }
    if(main&&clock()>=(b.nextEffect||0)){
     b.nextEffect=clock()+.15;
     const mods=hits(u,b.family==='summon'?'summonHit':'hit',b);
     if(!b.checkedSplit){
      b.split=Math.min(5,b.split||mods.find(r=>r.id==='split')?.value||0);
      b.checkedSplit=true;
     }
     directHit(u.side,mods.filter(r=>r.id!=='split'),hit.b,hit.u,to,power,b,p);
     burst(to.x,to.y,s.color,3);
    }else hurt(hit.u,hit.b,power,p,b);
    return;
   }
   if(!reflect||b.id!=='prism'||i===2)return;
   angle=xAxis?Math.PI-angle:-angle;
   if(!headless&&Math.floor(clock()*12)%4===0)burst(to.x,to.y,s.color,3);
   left-=end+.05;p=offset(to,angle,.05);power*=.75;
  }
 }
 function impact(u,b,q,p,amount,event='hit'){
  directHit(u.side,hits(u,event,b).filter(r=>r.id!=='split'),q.b,q.u,p,amount,b,p);
 }
 function area(u,b,p,radius,damage,kind){
  const targets=near(p.x,p.y,radius).filter(q=>q.u.side!==u.side&&q.b.hp>0&&distance(p,q)<=radius);
  const moved=new Set();
  for(const q of targets){
   const d=distance(p,q);
   impact(u,b,q,p,damage*(1-.35*d/radius),b.family==='summon'?'summonHit':b.family==='trap'?'trapped':'hit');
   if(kind==='hammer'&&!moved.has(q.u)){
    moved.add(q.u);
    const a=direction(p,q.u),speed=.7*tile/.14*resistance(q.u);
    q.u.pull={x:Math.cos(a)*speed,y:Math.sin(a)*speed,until:clock()+.14};
   }
  }
  visual(kind==='hammer'||kind==='magnet'?'wave':'explosion',p.x,p.y,env.tint(u.side,b)?.color||specs[kind].color,.4,null,radius);
  burst(p.x,p.y,env.tint(u.side,b)?.color||specs[kind].color,18,105);sound(kind+'Hit');
 }
 function resistance(u){return (u.side&&env.boss?.2:1)/(1+u.mods.length*.05);}
 function deploy(u,b,p,s,damage,fragment=false){
  const drone=b.family==='summon',list=drone?summons:traps;
  const cap={detonator:3,satellite:2,crawler:2,magnet:1}[b.id];
  const remaining=Math.min(cap-list.filter(q=>q.source===b).length,(drone?8:12)-list.filter(q=>q.side===u.side).length);
  if(remaining<=0){if(!u.side)env.showLimit?.();return;}
  const extra=drone?commands(u,'summoned',b).find(r=>r.id==='split')?.value:0;
  const count=Math.min(remaining,extra||1);
  for(let i=0;i<count;i++){
   const point=offset(p,b.aim+i*.44,b.id==='magnet'?tile*3:tile*.55);
   if(blockHitsBarrier(point.x,point.y,6,barriers))continue;
   const entry={...point,fragment,side:u.side,owner:u,source:b,id:b.id,advanced:true,age:0,cool:.3,armed:0,blink:0,beam:0,
    hp:drone?b.id==='satellite'?90:55:36,life:{crawler:12,magnet:15,detonator:18,satellite:25}[b.id],dmg:damage/count,guard:false};
   if(drone){if(summonsPool.add(entry)&&!u.side&&env.stats)env.stats.created++;}else traps.push(entry);
   signal('weapon-spawn',b.id);
  }
 }
 function pet(q,dt){
  const {owner:u,source:b,id}=q,s=specs[id],t=clock(),r=s.range*tile;
  const target=nearest(q,q.side,800);
  if(q.hp<=0||q.life<=0||!target){burst(q.x,q.y,s.color);return false;}
  const a=direction(q,target),d=distance(q,target);
  if(id==='magnet'){
   if(!q.armed&&d<=r)q.armed=t;
   if(!q.armed)return true;
   if(t-q.armed>=2){area(u,b,q,r,q.dmg,id);return false;}
   const seen=new Set();
   for(const entry of near(q.x,q.y,r)){
    const other=entry.u;
    if(other.side===q.side||seen.has(other)||distance(q,entry)>r)continue;
    seen.add(other);
    if(t<(other.magneticImmune||0))continue;
    if(!other.magneticStart)other.magneticStart=t;
    if(t-other.magneticStart>=2){other.magneticImmune=t+2;other.magneticStart=0;continue;}
    const pull=direction(other,q),force=tile*1.8*resistance(other);
    other.pull={x:Math.cos(pull)*force,y:Math.sin(pull)*force,until:t+.04};
    if(other.slow<=.09){other.slow=.09;other.slowPower=.25*resistance(other);}
   }
   return true;
  }
  const laser=id==='satellite';
  if(laser&&d<r){
   if(q.cool<=0){q.cool=2;q.beam=36;sound('satelliteHit');}
   if(q.beam>0){q.beam--;beam(u,b,q,a,s,q.dmg/60);}
  }else if(!laser&&(q.armed||d<=tile)){
   if(!q.armed){q.armed=t;sound('alert');}
   if(t-q.armed>=.32){
    const split=id==='crawler'&&!q.fragment&&commands(u,'trapped',b).find(m=>m.id==='split');
    area(u,b,q,r,q.dmg*(split?.7:1),id);
    // The parent still occupies one of this module's two slots until removal.
    if(split)deploy(u,b,q,s,q.dmg*.3,true);
    return false;
   }
   return true;
  }
  const heading=laser&&d<r*.9?a+Math.PI*.51:a;
  const next=offset(q,heading,(laser?3:id==='crawler'?2.5:5)*tile*dt);
  if(!blockHitsBarrier(next.x,next.y,6,barriers)){q.x=clamp(next.x,8,632);q.y=clamp(next.y,8,352);}
  return true;
 }
 function fire(u,b,p,s,angle){
  const power=s.damage*powerFactor(b);
  const mods=commands(u,'fire',b);
  env.discharge(u,b);
  sound(b.id);signal('weapon-fire',{id:b.id,side:u.side,power,time:clock()});
  if(b.family==='shot'){
   const delay=mods.reduce((n,r)=>Math.max(n,r.id==='delay'?r.value:r.after||0),0);
   for(let j=0;j<(b.id==='pulse'?3:1);j++)queue(delay+j*.09,()=>{
    const at=xy(u,b);b.recoil=.11;
    if(j)sound('pulse'+j);
    const shot=projectile(u.side,at,angle,power,s.speed*tile,mods,undefined,true,b,u);
    if(shot){shot.distanceLeft=s.range*tile;shot.lock=b.target;shot.life=3;}
   },b);
  }else if(b.family==='laser'){
   b.split=commands(u,'charged',b).find(r=>r.id==='split')?.value||0;
   b.checkedSplit=false;b.active=Math.round(s.duration*60);b.since=clock();b.contact=-1;b.level=0;b.lock=null;
  }else if(b.id==='hammer')area(u,b,p,tile*s.range,power,b.id);
  else if(b.id==='lance')b.thrust=1;
  else deploy(u,b,p,s,power);
 }
 function tick(u,b,p,dt){
  const s=specs[b.id],t=clock();
  if(b.id==='amplifier'){if(!b.powered&&b.ports)sound(b.id);b.powered=!!b.ports;return;}
  if(b.id==='orbit'){
   b.contacts??=new WeakMap();
   for(const sign of [0,Math.PI]){
    const at=offset(p,t*Math.PI+sign,tile*s.range);
    for(const q of near(at.x,at.y,tile)){
     if(q.u.side===u.side||q.b.hp<=0||distance(q,at)>tile*.68||t<(b.contacts.get(q.b)||0))continue;
     env.discharge(u,b);
     b.contacts.set(q.b,t+Math.max(.45,s.cycle*period(b)));impact(u,b,q,at,s.damage*powerFactor(b));sound(b.id);
    }
   }
   return;
  }
  if(b.thrust){
   const reach=Math.min(b.thrust,10-b.thrust)/5*s.range*tile;
   if(b.thrust<=5){
    const {hit,to}=ray(p,b.aim,reach,u.side,2);
    if(hit?.b){impact(u,b,hit,to,s.damage*powerFactor(b));burst(to.x,to.y,s.color);b.thrust=10-b.thrust;}
   }
   b.thrust=(b.thrust+1)%10;return;
  }
  if(b.active){
   const age=1-b.active/(60*s.duration);
   if(b.id==='sweep')b.aim=b.startAim+(age-.5)*Math.PI*100/180;
   else if(b.id!=='prism'||!b.bank){
    const locked=b.target?.b.hp>0&&xy(b.target.u,b.target.b);
    const occluded=locked&&barriers.length&&wallRay(p.x,p.y,Math.cos(direction(p,locked)),Math.sin(direction(p,locked)),barriers,distance(p,locked));
    if(!locked||occluded||t>=(b.nextTrack||0)||distance(p,locked)>s.range*tile){
     b.target=nearest(p,u.side,s.range*tile,q=>{const a=direction(p,q);return !wallRay(p.x,p.y,Math.cos(a),Math.sin(a),barriers,distance(p,q));});
     b.nextTrack=t+.2;
    }
    if(b.target)b.aim=direction(p,xy(b.target.u,b.target.b));
   }
   if(b.id==='focus'&&t-b.contact>.25)b.level=0;
   const power=s.damage*powerFactor(b)/60;
   beam(u,b,p,b.aim,s,power);
   for(let i=0;i<b.split;i++)beam(u,b,p,b.aim+(1+(i>>1))*(i%2?1:-1)*.22,s,power*.45/b.split,false);
   if(!--b.active)sound('cool');
   return;
  }
  if(b.release){
   if(t+1e-7>=b.release){b.release=0;if(b.id==='siege'&&(!b.target?.b?.hp||distance(p,xy(b.target.u,b.target.b))>s.range*tile)){b.cool=Math.min(b.cool,.25);return;}fire(u,b,p,s,b.aim);}
   return;
  }
  if(b.cool>1e-7||u.energy<7||u.side&&t<1.15)return;
  const ranged=b.family==='shot'||b.family==='laser';
  const range=b.id==='magnet'?tile*7.5:ranged||b.family==='melee'?tile*s.range+(ranged?0:tile*.45):800;
  let target=nearest(p,u.side,range,q=>{
   if(!ranged&&b.id!=='lance')return true;
   const a=direction(p,q);
   if(b.id!=='prism'&&barriers.length&&wallRay(p.x,p.y,Math.cos(a),Math.sin(a),barriers,distance(p,q)))return false;
   const min=distance(p,q)-tile*.45;
   return (u.side||Math.abs(Math.atan2(Math.sin(a-b.rot*Math.PI/2),Math.cos(a-b.rot*Math.PI/2)))<2.65)&&muzzleDistance(u,b,p,a,Infinity,min)>=min;
  });
  if(!target)return;
  b.inRange=true;b.target=target;
  if(b.id==='ricochet'||b.id==='sweep'){
   let density=0;
   for(const q of indexed[1-u.side]){
    if(q.b.hp<=0||distance(p,q)>range)continue;
    const a=direction(p,q);
    if(!u.side&&Math.abs(Math.atan2(Math.sin(a-b.rot*Math.PI/2),Math.cos(a-b.rot*Math.PI/2)))>=2.65)continue;
    if(barriers.length&&wallRay(p.x,p.y,Math.cos(a),Math.sin(a),barriers,distance(p,q)))continue;
    const min=distance(p,q)-tile*.45;
    if(muzzleDistance(u,b,p,a,Infinity,min)<min)continue;
    const score=near(q.x,q.y,tile*1.55).filter(v=>v.u.side!==u.side&&v.b.hp>0&&distance(q,v)<tile*1.55).length-distance(p,q)/range;
    if(score>density){density=score;target=q;}
   }
   b.target=target;
  }
  const lead=b.id==='crawler'||b.id==='magnet'?.35:b.family==='shot'&&b.id!=='missile'?Math.min(.52,.7*distance(p,target)/(tile*s.speed)):0;
  b.aim=b.startAim=direction(p,{x:target.x+target.u.vx*lead,y:target.y+target.u.vy*lead});
  if(b.id==='prism'){
   b.bank=false;
   const direct=ray(p,b.aim,range,u.side);
   // Aim at the mirrored position only when the actual reflected path is clear.
   if(!direct.hit){
    const surfaces=[[0,4],[0,636],[1,4],[1,356]];
    for(const w of barriers)if(w.reflect)surfaces.push([0,w.x],[0,w.x+w.w],[1,w.y],[1,w.y+w.h]);
    for(const [axis,v] of surfaces){
     const a=direction(p,axis?{x:target.x,y:2*v-target.y}:{x:2*v-target.x,y:target.y});
     const r=ray(p,a,muzzleDistance(u,b,p,a,range),u.side);
     if(!r.reflect||r.end>=range)continue;
     const out=r.xAxis?Math.PI-a:-a;
     const second=ray(offset(r.to,out,.05),out,range-r.end,u.side);
     if(second.hit){b.aim=a;b.bank=true;break;}
    }
   }
  }
  u.energy-=7;b.cool=(b.id==='magnet'&&u.special===8?9:s.cycle)*period(b);
  if(s.charge){
   b.release=t+s.charge;sound('charge');if(b.id==='siege'&&u.side)visual('warning',p.x,p.y,s.color,s.charge,offset(p,b.aim,range));
   if(b.id==='sweep')for(const angle of [-.87,0,.87])visual('warning',p.x,p.y,s.color,s.charge,offset(p,b.aim+angle,range));
  }else fire(u,b,p,s,b.aim);
 }
 function fly(q,dt){
  if(q.distanceLeft==null)return;
  q.distanceLeft-=Math.hypot(q.vx,q.vy)*dt;
  if(q.distanceLeft<0){q.life=0;return;}
  if(q.source.id!=='missile')return;
  if(!q.lock?.b.hp&&!q.relocked){q.lock=nearest(q,q.owner.side,q.distanceLeft);q.relocked=true;}
  if(!q.lock?.b.hp)return;
  const a=Math.atan2(q.vy,q.vx),delta=direction(q,xy(q.lock.u,q.lock.b))-a,turn=dt*160*Math.PI/180;
  const next=a+clamp(Math.atan2(Math.sin(delta),Math.cos(delta)),-turn,turn),speed=14*tile;
  q.vx=Math.cos(next)*speed;q.vy=Math.sin(next)*speed;
 }
 function projectileHit(q,hit,damage){
  const id=q.source.id,side=q.owner.side;
  if(id==='siege'||id==='missile'){
   visual('explosion',q.x,q.y,q.fx?.color||specs[id].color,.42,null,1.5*tile);sound(id+'Hit');
   if(id==='siege')for(const entry of near(hit.x,hit.y,tile*1.5)){
    const d=distance(hit,entry);
    if(entry.u.side!==side&&entry.b!==hit.b&&d<tile*1.5)hurt(entry.u,entry.b,damage*.35*(1-d/(1.5*tile)),hit,q.source);
   }
  }
  if(id!=='ricochet'||q.chain.hops>=3||q.chain.remaining--<=0)return;
  const next=nearest(hit,side,5*tile,entry=>!q.hit.has(entry.b)&&!wallRay(hit.x,hit.y,Math.cos(direction(hit,entry)),Math.sin(direction(hit,entry)),barriers,distance(hit,entry)));
  if(!next)return;
  q.chain.hops=(q.chain.hops||0)+1;
  q.dmg*=.7;q.chain.budget=q.dmg;q.mods=[];q.pierce=0;
  const a=direction(q,next);
  q.vx=Math.cos(a)*18*tile;q.vy=Math.sin(a)*18*tile;
  visual('arc',q.x,q.y,'#ffda67',.17,next);sound('hop'+q.chain.hops);
  return true;
 }
 return {tick,fly,pet,projectileHit,preferred,rays,reset(){while(rays.length)free.push(rays.pop());}};
}

// Quantized overlays share the simulation clock and hit geometry.
export function paintWeapon(ctx,b,p,tile,t,s){
 const h=tile/2,phase=Math.floor(t*10)%6,a=b.aim||0;
 const led=(p,c,r=2)=>{ctx.fillStyle=c;ctx.fillRect(Math.round(p.x-r/2),Math.round(p.y-r/2),r,r);};
 if(b.id==='amplifier'){
  for(let n=0;n<4;n++)if(b.ports&(1<<n)){
   for(let j=0;j<2;j++)led(offset(p,n*Math.PI/2,tile*(.2+(Math.floor(t*18+j*5)%10)*.061)),j?'#fff3bf':'#48ffec',2);
  }
 }else if(b.id==='orbit'){
  for(let i=0;i<2;i++){
   const angle=Math.PI*(t+i);
   for(let j=6;j>0;j--)led(offset(p,angle-j*.09,s.range*tile),j<4?'#4cbbd6':'#307392',j<3?3:2);
   const tip=offset(p,angle,s.range*tile);
   ctx.save();ctx.translate(Math.round(tip.x),Math.round(tip.y));ctx.rotate(Math.round(angle*16/Math.PI)*Math.PI/16);
   for(let k=-5;k<6;k++){
    const x=Math.floor(k*k*.16);
    ctx.fillStyle='#237791';ctx.fillRect(-x-2,k,5,1);ctx.fillStyle=s.color;ctx.fillRect(-x-1,k,3,1);ctx.fillStyle='#fafaff';ctx.fillRect(1-x,k,1,1);
   }
   ctx.restore();
  }
 }else if(b.thrust){
  const length=Math.min(b.thrust,10-b.thrust)/5*s.range*tile;
  for(let i=h*.62;i<length;i++)led(offset(p,a,i),i%4<1?'#3f536d':'#bacadd',i<length*.64?5:3);
  led(offset(p,a,length),hi,2);
 }
 if(b.release){
  const f=1-(b.release-t)/s.charge;
  const frames=b.id==='missile'?5:b.id==='detonator'?10:b.id==='satellite'?12:4;
  const stage=Math.floor(clamp(f,0,1)*frames);
  for(let i=0;i<8;i++)led(offset(p,i*Math.PI/4+t*4,h*(1.35-stage/frames)),s.color,2);
  if(['missile','satellite','detonator'].includes(b.id)){
   ctx.save();ctx.translate(p.x,p.y);ctx.rotate(a);
   for(const sign of [-1,1]){
    ctx.fillStyle='#c4dadf';ctx.fillRect(-h*.65,sign*h*(.15+.47*stage/frames)-1,h*1.3,2);
   }ctx.restore();
  }
  led(p,hi,2+Math.floor(stage/frames*4));
 }else if(b.active){
  for(let j=0;j<=b.level;j++)led(offset(p,a+Math.PI/2,2*(j-3)),j===b.level?hi:s.color);
 }else if(b.cool>0){
  for(let i=0;i<3*(1-b.cool/s.cycle);i++)led({x:p.x-3+3*i,y:p.y+h-2},s.color,2);
 }else led(p,phase===3?hi:s.color,2+Math.floor((3-Math.abs(3-phase))*.8));
}
const hi='#efffff';
export function paintPet(ctx,q,s,t,tile){
 const frame=Math.floor(q.age*18)%6;
 ctx.fillStyle=q.armed&&frame<3?'#ff4536':s.color;
 for(let i=-1;i<=1;i+=2)ctx.fillRect(Math.round(q.x-5+frame),Math.round(q.y+i*6),5,2);
 if(q.armed){
  const radius=tile*s.range;
  for(let i=0;i<48;i++){
   const a=i*Math.PI/24;
   const p=offset(q,a,radius);
   ctx.fillRect(Math.round(p.x),Math.round(p.y),2,2);
   if(q.id==='magnet'&&i%4===0){
    const dot=offset(q,a+t*3,radius*(1-(t*2+i/15)%1));ctx.fillRect(Math.round(dot.x),Math.round(dot.y),2,2);
   }
  }
 }
}
