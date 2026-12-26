import {allowedRule} from './arsenal.js';
import {heads,advanced,inputs,output,sockets,setup,containers,logicRuntime} from './logic.js';
export const events={begin:'begin',below:'below',kill:'kill',
 fire:'当武器开始攻击时',hit:'当攻击命中敌人时',end:'当攻击结束时',range:'当敌人进入范围时',
 damage:'当自身受到伤害时',destroy:'当自身方块被摧毁时',low:'当核心生命值低于指定百分比时',
 charged:'当激光蓄力完成时',trapped:'当陷阱被触发时',summoned:'当召唤物生成时',
 summonHit:'当召唤物命中敌人时',summonLost:'当召唤物被摧毁时',wall:'当子弹碰到墙壁时',laserWall:'当激光碰到可反射边界时'
};
export const families={shot:'射击',laser:'激光',melee:'近战',trap:'陷阱',summon:'召唤',support:'辅助'};
const attacks=['shot','laser','melee','trap','summon'];
const eventFamilies={wall:['shot'],laserWall:['laser'],charged:['laser'],trapped:['trap'],summoned:['summon'],summonHit:['summon'],summonLost:['summon']};
const structural=[...heads,'range','damage','destroy','low'];
export const conditions={
 distance:['敌人距离小于',120,20,370,10],enemyHp:['敌方核心生命低于',50,5,100,5],ownHp:['自身核心生命低于',30,5,100,5],
 inRange:['敌人位于攻击范围内',1,1,1,1],random:['随机判定成功',30,0,100,10],bounced:['已经反弹至少',1,0,3,1]
};
const action=(name,price,base,max,step,unit,at,group,chance=100)=>({name,price,base,max,step,unit,at,group,chance,type:'action'});
const control=(name,price,base=1,max=1,step=1,unit='')=>({name,price,base,max,step,unit,chance:100,type:'control',group:'control'});
export const bricks={
 ...advanced,
 split:action('子弹分裂',30,2,5,1,'支',['hit','charged','trapped','summoned'],'shot',30),seek:action('自动追踪',35,20,80,10,'%',['fire','charged','summoned'],'flight'),
 bounce:action('墙壁反弹',25,1,3,1,'次',['wall','laserWall'],'flight'),blast:action('命中爆炸',45,20,60,10,'%','hit','shot',30),
 pierce:action('子弹穿透',35,1,3,1,'块',['fire','charged'],'flight'),slow:action('命中减速',30,10,50,10,'%','hit','flight',30),
 accelerate:action('飞行加速',25,10,60,10,'%',['fire','summoned'],'flight'),chain:action('连锁攻击',50,2,4,1,'个','hit','laser',30),
 pull:action('引力吸引',45,20,80,10,'%','hit','laser',30),spawn:action('召唤方块',60,1,3,1,'个','hit','summon',30),
 delay:action('延时执行',20,.5,3,.5,'秒',['fire','charged','trapped','summoned'],'control'),recycle:action('能量回收',40,5,25,5,'%','hit','flight'),
 shieldRule:action('条件护盾',40,1,3,1,'秒',structural,'assist'),
 repairRule:action('条件修复',40,5,15,5,'%',structural,'assist'),
 if:control('如果……那么',10),else:control('如果……否则',15),repeat:control('重复指定次数',30,1,3,1,'次'),wait:control('等待指定时间',15,.5,3,.5,'秒'),
 jam:action('脉冲阻断',55,8,24,4,'%','hit','shot',40)
};
const availability={
 split:['shot','laser','trap','summon'],seek:['shot','laser','summon'],bounce:['shot','laser'],
 pierce:['shot','laser','melee'],accelerate:['shot','melee','summon'],shieldRule:['support'],repairRule:['support']
};
const impactActions=['blast','slow','chain','pull','spawn','recycle','jam'];
export function compatible(id,event){
 const b=bricks[id];
 return !!b&&(b.type==='control'||[].concat(b.at).includes(event)||
  impactActions.includes(id)&&['trapped','summonHit','summonLost','end'].includes(event)||
  id==='split'&&event==='summonHit'||id==='recycle'&&event==='end');
}
export function supports(id,family,event){
 return compatible(id,event)&&(!family||((availability[id]||attacks).includes(family)&&(!eventFamilies[event]||eventFamilies[event].includes(family))));
}
export function targetMatches(target,source){
 return !target||target==='all'||source&&(target==='family:'+source.family||target==='part:'+source.uid);
}
export function eligible(build,id,event,target='all'){
 return build.filter(b=>b.family&&allowedRule(b.id,id,event)&&targetMatches(target,b)&&supports(id,b.family,event)&&
  (id!=='shieldRule'||b.id==='shield'||target?.startsWith('part:')&&['barrier','overload','buffer','thruster','disruptor'].includes(b.id))&&(id!=='repairRule'||b.id==='repair'||target?.startsWith('part:')&&b.id==='welder'));
}
export function weaponFamily(group){
 return Object.keys(families).find(id=>families[id]===group);
}
export function countProgram(groups){
 const walk=nodes=>nodes.reduce((n,node)=>n+1+['body','otherwise',...sockets].reduce((a,k)=>a+walk(node[k]||[]),0),0);
 return groups.reduce((n,g)=>n+Number(heads.includes(g.event))+walk(g.body),0);
}
const clamp=(n,l,h)=>Math.min(h,Math.max(l,n));
export const condition=(id='inRange',value=conditions[id]?.[1])=>({id,value});
export function validateProgram(groups,owned,cap,strict=false){
 const used=new Set(),names=new Set(),keys=new Set();
 function claim(uid){
  if(!Object.hasOwn(owned,uid)||used.has(uid)||used.size>=cap)throw Error();
  used.add(uid);return owned[uid].id;
 }
 function walk(nodes,event,depth,loops=0,kind=''){
  if(!Array.isArray(nodes)||nodes.length&&depth>5||kind&&nodes.length>1)throw Error();
  for(const n of nodes){
   const id=claim(n.uid),spec=bricks[id],data=setup(n,id);
   if(!spec||heads.includes(id)||output(id)!==kind||!compatible(id,event))throw Error();
   if(data.variable)names.add(data.variable);
   if(names.size>8||n.target&&n.target!=='all'&&!/^(family:(shot|laser|melee|trap|summon|support)|part:[a-z0-9-]+)$/.test(n.target))throw Error();
   if((id==='loop'||id==='repeat')&&loops>=3)throw Error();
   for(const [i,k] of sockets.entries()){
    const type=inputs(id)[i];
    if(n[k]?.length&&!type||strict&&type==='b'&&!n[k]?.length)throw Error();
    if(n[k])walk(n[k],event,depth+1,loops,type);
   }
   if(['if','else'].includes(id)){
    const range=conditions[n.test?.id];
    if(!range||!Number.isFinite(n.test.value)||n.test.value<range[2]||n.test.value>range[3])throw Error();
   }
   if(n.body?.length&&!containers.includes(id)||n.otherwise?.length&&!['else','branch'].includes(id))throw Error();
   const next=loops+Number(['loop','repeat'].includes(id));
   if(n.body)walk(n.body,event,depth+1,next);
   if(n.otherwise)walk(n.otherwise,event,depth+1,next);
  }
 }
 try{
  if(!Array.isArray(groups)||groups.length>12)return false;
  for(const g of groups){
   if(!Object.hasOwn(events,g.event)||keys.has(g.key))return false;
   if(heads.includes(g.event)&&claim(g.uid)!==g.event)return false;
   if(g.event==='below'&&(!Number.isInteger(g.threshold)||g.threshold<1||g.threshold>99||typeof g.subject!=='string'))return false;
   if(g.event==='kill'&&!['all','core','attack'].includes(g.op))return false;
   if(g.event==='low'&&(!Number.isFinite(g.threshold)||g.threshold<5||g.threshold>95))return false;
   keys.add(g.key);walk(g.body,g.event,0);
  }
  return true;
 }catch{return false;}
}
export function validBindings(groups,build){
 const installed=new Set(build.map(b=>b.uid));
 const ok=nodes=>nodes.every(n=>!n.rebind&&(!n.target?.startsWith('part:')||installed.has(n.target.slice(5)))&&ok(n.body||[])&&ok(n.otherwise||[]));
 return groups.every(g=>!g.rebind&&(!g.subject||['self','enemy'].includes(g.subject)||installed.has(g.subject))&&(!g.binding||g.binding==='all'||installed.has(g.binding))&&ok(g.body));
}
export function compileProgram(groups,owned,cap){
 if(!validateProgram(groups,owned,cap,true))throw Error('logic.invalid');
 const node=n=>{
  const r=owned[n.uid],b=bricks[r.id],item={uid:n.uid,id:r.id,value:clamp(r.value,b.base,b.max),chance:clamp(r.chance,b.chance<100?10:100,100),
   target:n.target||'all',...setup(n,r.id),body:(n.body||[]).map(node),otherwise:(n.otherwise||[]).map(node)};
  if(['if','else'].includes(r.id))item.test={id:n.test.id,value:n.test.value};
  for(const k of sockets)if(n[k]?.length)item[k]=n[k].map(node);
  return item;
 };
 return groups.filter(g=>g.body.length).map(g=>({event:g.event,threshold:g.threshold,...(heads.includes(g.event)?{uid:g.uid,op:g.op,binding:g.binding,subject:g.subject}:{}),body:g.body.map(node)}));
}
function matches(test,c,random){
 const v=test.value;
 switch(test.id){
 case 'distance':return c.distance<v;
 case 'enemyHp':return c.enemyHp<v;
 case 'ownHp':return c.ownHp<v;
 case 'inRange':return c.inRange;
 case 'random':return random()*100<v;
 case 'bounced':return c.bounced>=v;
 default:return false;
 }
}
export function interpreter(program,{random=Math.random,trace=()=>{},proof,probe,perSecond=96,refresh=c=>c,report=()=>{}}={}){
 function action(n,{event,ctx,out,delay}){
  if(bricks[n.id]?.type!=='action')return false;
  const {source,candidates}=ctx;
  const active=candidates?eligible(candidates,n.id,event,n.target).length>0:
   allowedRule(source?.id,n.id,event)&&supports(n.id,source?.family,event)&&targetMatches(n.target,source);
  if(active&&random()*100<n.chance){
   trace(n,'triggered');out.push({id:n.id,value:n.value,chance:100,uid:n.uid,target:n.target||'all',after:delay});
  }else if(active)trace(n,'missed');
  return true;
 }
 return logicRuntime({proof,probe,random,trace,perSecond,refresh,report},program,{action,matches});
}
