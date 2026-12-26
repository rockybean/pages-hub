// Shared by the client, the laboratory and the authoritative replay worker.
export const parts=[
 ['composite','轻型复合装甲',45,180,5,4,3,20,320,1.1,'#9ec6e4'],
 ['reactive','重型反应装甲',120,420,26,20,2,10,320,2.4,'#ffa667'],
 ['barrier','能量护盾发生器',160,150,21,15,1,3,3,1.6,'#5bdafa'],
 ['welder','自动维修模块',190,140,36,30,1,3,3,1.5,'#6af8b0'],
 ['thruster','推进稳定器',110,120,16,10,1,2,2,1.1,'#78dfff'],
 ['disruptor','干扰力场',220,160,56,45,1,2,2,1.6,'#9283fc'],
 ['buffer','能量缓冲器',200,180,71,60,1,3,3,1.9,'#69bdff'],
 ['overload','超载控制器',280,200,86,75,1,1,1,2,'#ff8951']
].map(([id,name,price,hp,chapter,wave,start,max,cap,weight,color],i)=>({id,name,price,hp,chapter,wave,start,max,cap,weight,color,group:i<2?'基础':'辅助',desc:'honor.part.'+id}));
export const partById=Object.fromEntries(parts.map(p=>[p.id,p]));
export function addStock(stock,n,trial=false){
 for(const p of parts){
  const gap=n-(trial?p.wave:p.chapter);
  if(gap<0)delete stock[p.id];
  else stock[p.id]=Math.min(p.max,p.start+Math.floor(gap/Math.min(12,Math.max(1,Math.floor((100-p.chapter)/Math.max(1,p.max-p.start))))));
 }
 return stock;
}
export function legalParts(build){
 const n=new Map();
 for(const b of build)if(Object.hasOwn(partById,b.id)){
  const count=(n.get(b.id)||0)+1;
  if(count>partById[b.id].cap)return false;
  n.set(b.id,count);
 }
 return true;
}
const symbols={c:'core',a:'composite',r:'reactive',b:'barrier',w:'welder',t:'thruster',d:'disruptor',f:'buffer',o:'overload',s:'shot',m:'orbit',h:'siege',p:'pulse',j:'ricochet',g:'magnet',k:'hammer',l:'sweep',x:'shield'};
export const specials=[
 [12,8,1.35,.90,.8,'as./aac/as.'],[18,12,.85,1,1.35,'m./ct/m.'],
 [28,18,1.1,.9,.85,'ap./abc/ap.'],[38,28,1.3,1.25,.75,'ah./rrc/ah.'],
 [44,35,.90,.7,1,'.w./sca/.w.'],[48,38,.95,1.1,1.1,'p.a/jca/p..'],
 [58,48,1,.95,1,'as./dca/.sa'],[64,55,1.2,1.05,.85,'gk./rca/.pa'],
 [89,78,.95,1.2,1.15,'.pt/poc/.pt'],[96,85,1.4,1.15,.95,'akpa/rbox/rpca/alg.']
].map(([chapter,wave,life,power,pace,shape],i)=>{
 const cells=shape.split('/').flatMap((row,y)=>Array.from(row,(k,x)=>({x,y,id:symbols[k]})).filter(b=>b.id));
 const c=cells.find(b=>b.id==='core');
 return {id:i+1,chapter,wave,life,power,pace,layout:cells.map(({x,y,id},j)=>({id,x:x-c.x,y:y-c.y,rot:2,uid:'cpu-'+j}))};
});
export const foeAt=(n,trial=false)=>specials.find(s=>s[trial?'wave':'chapter']===n);
const node=(id,value=1,body=[],other={})=>({id,value,body,chance:100,otherwise:[],...other});
const when=(sensor,op,value,yes,no=[])=>node('branch',1,yes,{otherwise:no,a:[node('compare',1,[],{op,values:[0,value],a:[sensor]})]});
export function foeRules(i){
 if(i===6)return [{event:'hit',body:[node('split',2,[],{chance:30})]}];
 if(i!==10)return [];
 return [{event:'fire',body:[when(node('distanceTo'),'<',8,[node('accelerate',1)],[node('seek',32)])]},
 {event:'hit',body:[when(node('nearby',1,[],{values:[10],op:'all'}),'>',0,[node('gate',1,[node('blast',12)],{values:[2]})])]},
 {event:'below',subject:'self',threshold:45,body:[node('shieldRule',2,[],{target:'family:support'})]}];
}
const adj=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y)===1;
const within=(a,b,r)=>(a.x-b.x)**2+(a.y-b.y)**2<=r*r;
const available=b=>b.hp>0&&(!b.manual||b.enabled);
export function protection(u,program=[]){
 const manual=new Set();
 JSON.stringify(program,(_,n)=>{if(['shieldRule','repairRule'].includes(n?.id)&&n.target?.startsWith('part:'))manual.add(n.target.slice(5));return n;});
 u.devices=u.mods.filter(b=>Object.hasOwn(partById,b.id));
 for(const b of u.devices){
  b.manual=manual.has(b.uid);b.enabled=false;
  if(b.id==='barrier')b.charge=280;
  if(b.id==='buffer')b.charge=200;
  if(b.id==='welder')b.reserve=180;
  b.links=u.mods.filter(q=>b.id==='barrier'?within(q,b,2.5):b.id==='welder'?within(q,b,2):adj(q,b));
  if(b.id==='overload')for(const q of b.links)q.controller=b;
 }
 u.medic=240;
}
export const power=b=>1+(b.boosted&&b.family!=='summon'?.15:0)+(b.controller?.hp>0&&b.controller.hot?.2:0);
export const period=b=>(b.boosted?.92:1)*(b.controller?.hp>0?(b.controller.hot?.85:b.controller.rest?1.1:1):1);
export const metrics=()=>({absorb:0,reduced:0,buffered:0,healed:0,remaining:0,uptime:0,cover:0,boost:0,combo:0,record:0,damage:0,coreHit:false,aux:0});
export function maintain(u,t,dt,stats,notify,team){
 let thrust=0,remaining=0,active=0;
 const claimed=new Set(),covered=new Set();
 for(const b of u.devices){
  if(!available(b))continue;
  const id=b.id;
  if(id==='thruster'){thrust++;active++;}
  if(id==='barrier'||id==='buffer'){
   if(t>=(b.resume||0))b.charge=Math.min(id==='barrier'?280:200,b.charge+dt*(id==='barrier'?35:20));
   if(b.charge>0){active++;for(const q of b.links)if(q.hp>0)covered.add(q);}
  }
  if(id==='welder'&&b.reserve>0){
   active++;let target=null;
   for(const q of b.links)if(q.hp>0&&q.hp<q.max&&!claimed.has(q)&&(!target||target.hp/target.max>q.hp/q.max))target=q;
   b.fix=target;
   if(target){
    claimed.add(target);
    const gain=Math.min(target.max-target.hp,b.reserve,dt*(target===u.core?6:12));
    target.hp+=gain;b.reserve-=gain;if(stats)stats.healed+=gain;
    b.pool=(b.pool||0)+gain;
    if(t>=(b.noise||0)){notify('welder',target,b.pool);b.pool=0;b.noise=t+.45;}
   }
   remaining+=b.reserve;
   if(u.special===5&&u.medic>0){
    const ally=team.find(v=>v!==u&&v.core.hp>0&&within(v,u,6*u.tile)&&v.mods.some(q=>q.hp>0&&q.hp<q.max));
    const q=ally?.mods.find(q=>q.hp>0&&q.hp<q.max);
    if(q&&u.healTick!==t){const gain=Math.min(15*dt,q.max-q.hp,u.medic);q.hp+=gain;u.medic-=gain;u.healTick=t;b.friend=ally;}
   }
  }
  if(id==='disruptor'||id==='overload'){
   const cycle=id==='overload'?18:10;
   if(!b.next)b.next=t+(u.side&&id==='overload'?.7:0);
   if(u.side&&id==='overload'&&b.next-t<=.7&&b.next>t&&b.warned!==b.next){b.warned=b.next;notify('overload',b);}
   if(t>=b.next){b.since=t;b.next=t+cycle;notify(id,b);}
   b.hot=t-b.since<3;b.rest=!b.hot&&t-b.since<5;
   if(b.hot){active++;if(stats&&id==='overload')stats.uptime+=dt;}
  }
 }
 u.thrust=thrust;
 if(stats){
  stats.remaining=remaining;stats.cover=covered.size;stats.boost=thrust*5;
  if(stats.aux<5){
   for(const q of u.mods)if(q.id==='shield'||q.id==='repair'||q.id==='boost'||q.id==='amplifier'&&q.ports)active++;
   stats.aux=Math.max(stats.aux,active);
  }
 }
}
export function absorb(u,b,damage,t,stats,notify,factor=1){
 const shield=u.devices.find(q=>q.id==='barrier'&&available(q)&&q.links.includes(b));
 if(shield){
  shield.resume=Math.max(shield.resume||0,t+4);
  const used=Math.min(damage,shield.charge);
  if(used){
   damage-=used;shield.charge-=used;
   if(stats)stats.absorb+=used;
   shield.flashAt=t;
   if(!shield.charge){shield.resume=t+6;shield.shattered=t;notify('broken',shield,used);}
   else notify('barrier',b,used);
  }
 }
 if(!damage)return 0;
 let ratio=1;
 if(b.id==='composite')ratio=.92;
 if(b.id==='reactive'){
  ratio=.8;
  if(damage>=80&&t>=(b.ready||0)){ratio-=.30;b.ready=t+8;b.closed=t;}
 }
 const left=damage*Math.max(.4,ratio*factor);
 if(left<damage){if(stats)stats.reduced+=damage-left;notify(b.id==='reactive'?'reactive':'composite',b,damage-left);}
 if(left<80)return left;
 const buffer=u.devices.find(q=>q.id==='buffer'&&available(q)&&adj(b,q));
 if(!buffer||buffer.charge<=0)return left;
 const used=Math.min(left*.35,buffer.charge);
 buffer.charge-=used;buffer.resume=t+5;
 if(stats)stats.buffered+=used;notify('buffer',b,used);
 return left-used;
}
export function impact(s,t,b,source,target,amount){
 s.damage+=amount;if(t-s.last>2)s.combo=0;
 if(!b)return;
 if(b.family==='laser'){if(t-b.lastCombo<.25)return;b.lastCombo=t;}
 if(b.comboTick!==t){b.comboTick=t;b.counted=0;}
 if(++b.counted>5)return;
 s.last=t;s.combo++;s.record=Math.max(s.record,s.combo);
}
export function applySpecial(entry,s){
 if(!s)return entry;
 Object.assign(entry,{layout:s.layout,special:s.id,core:entry.core*s.life,speed:entry.speed*s.pace,tactic:s.id===2?'rush':s.id===5?'escort':'orbit',skills:[],heal:false,program:foeRules(s.id)});
 return entry;
}
export function paintDefense(ctx,b,p,t,size,u,xy){
 const x=Math.round(p.x),y=Math.round(p.y),n=b.hp/b.max,d=n<.25?3:n<.5?2:n<.75?1:0;
 if(!d&&!partById[b.id])return;
 const color=partById[b.id]?.color||'#86eafc';
 for(let i=0;i<d;i++){
  ctx.fillStyle='#091422';const a=x-6+4*i,k=y-6+i;
  ctx.fillRect(a,k,2,5);ctx.fillRect(a+2,k+4,3,2);ctx.fillRect(a+3,k+6,2,4);
  ctx.fillStyle=b.family==='laser'?'#75ecff':b.family==='support'?'#ee5760':'#c6b19b';ctx.fillRect(a+2,k+2,1,2);
  if(d===3&&(t*8|0)%4===i){ctx.fillStyle='#ffc978';ctx.fillRect(a,k-2,2,2);}
 }
 if(!available(b))return;
 ctx.fillStyle=color;
 if(b.id==='barrier'||b.id==='disruptor'&&b.hot){
  if(b.id==='barrier'&&!b.charge)return;
  const radius=size*(b.id==='barrier'?2.5:3.5);
  ctx.globalAlpha=t-b.flashAt<.12?.86:.26;
  for(let i=0;i<48;i++){const a=(i+(t*8|0)%8)*Math.PI/24;ctx.fillRect(Math.round(x+Math.cos(a)*radius),Math.round(y+Math.sin(a)*radius),i%6?2:4,2);}
  ctx.globalAlpha=1;
 }
 if(b.id==='welder'&&b.fix?.hp>0&&b.reserve>0){
  const end=xy(u,b.fix);
  for(let i=0;i<8;i++){const k=(i+(t*16|0)%2)/8;ctx.fillRect(Math.round(x+k*(end.x-x)),Math.round(y+k*(end.y-y)),2,2);}
 }
 if(b.id==='thruster'&&Math.hypot(u.vx,u.vy)>10)for(let i=0;i<5;i++)ctx.fillRect(x-Math.round(u.vx/12*i),y-Math.round(u.vy/12*i),2+(i+(t*12|0))%3,2);
 if(b.id==='reactive'&&t-b.closed<.18)ctx.fillRect(x-7,y-6,14,2+Math.floor((t-b.closed)*45));
 if(b.id==='overload'&&(b.hot||b.next-t<.7||b.rest)){ctx.strokeStyle=b.rest?'#8a92fe':'#ffb36d';const a=9+(t*24|0)%4;ctx.strokeRect(x-a,y-a,a*2,a*2);}
 if(b.charge!=null)ctx.fillRect(x-6,y+6,Math.ceil(12*b.charge/(b.id==='buffer'?200:280)),2);
}
