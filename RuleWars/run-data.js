import {parts,addStock,legalParts} from './defense.js';
import {arsenal,resolveWeapons,supplyStock} from './arsenal.js';
import {blocks,connected,initial,levels} from './data.js';
import {bricks,compileProgram,condition,validateProgram} from './program.js';
import {advanced,heads,setup,sockets,stocked} from './logic.js';
import {validBindings} from './program.js';
import {repairCost} from './trial-data.js';

export function getSellPrice(price){
 if(!Number.isSafeInteger(price)||price<=0||price>10000)throw Error('logic.invalid');
 return Math.floor((price*9+5)/10);
}
export const STATES=Object.freeze({MENU:'MENU',PREPARATION:'PREPARATION',TESTING:'TESTING',COMBAT:'COMBAT',PAUSED:'PAUSED',VICTORY:'VICTORY',DEFEAT:'DEFEAT'});
export const modulePrices={...Object.fromEntries(parts.map(p=>[p.id,p.price])),...Object.fromEntries(Object.values(arsenal).map(s=>[s.id,s.price])),plain:15,steel:30,heavy:55,light:25,shot:45,rapid:75,spread:90,cannon:100,mine:60,snare:65,beam:110,charge:150,blade:65,spike:40,ram:80,drone:130,guard:110,shield:90,repair:85,boost:60,arc:140};
const probabilityPrice={30:5,40:8,50:12,60:16,70:20,80:25,90:30};
const stock=[
 {plain:3,steel:1,light:1,shot:1},
 {plain:2,steel:1,light:1,shot:1,rapid:1,spike:1,repair:1},
 {plain:2,steel:2,heavy:1,shot:1,cannon:1,blade:1,spike:1,boost:1},
 {plain:3,steel:1,light:2,rapid:1,spread:1,mine:1,ram:1,shield:1,boost:1},
 {plain:3,steel:2,heavy:1,shot:1,spread:1,mine:1,snare:1,spike:1,repair:1,shield:1,beam:1},
 {plain:3,steel:2,light:2,beam:1,charge:1,rapid:1,spike:1,ram:1,repair:1,drone:1,shield:1,boost:1},
 {plain:3,steel:2,light:2,heavy:1,shot:1,spread:1,cannon:1,blade:1,beam:1,drone:1,guard:1,repair:1,shield:1,mine:1},
 {plain:4,steel:2,light:2,heavy:1,rapid:1,spread:1,cannon:1,blade:1,ram:1,beam:1,charge:1,drone:1,guard:1,repair:1,boost:1},
 {plain:4,steel:2,light:2,heavy:1,shot:1,rapid:1,spread:1,cannon:1,blade:1,spike:1,ram:1,beam:1,snare:1,drone:1,repair:1,shield:1,boost:1},
 {plain:4,steel:2,light:2,heavy:2,shot:1,rapid:1,spread:1,cannon:1,mine:1,snare:1,beam:1,charge:1,blade:1,spike:1,ram:1,drone:1,guard:1,shield:1,repair:1,boost:1}
];
const origins=[100,120,140,150,180,200,220,250,280,320].map((budget,i)=>({
 budget,limit:[12,14,16,18,20,22,24,26,28,32][i],
 stock:stock[i],ruleStock:Object.fromEntries(Object.keys(bricks).filter(id=>id!=='jam'&&(i>1||!['spawn','shieldRule','repairRule','else','repeat'].includes(id))).map(id=>[id,i>=7?2:1]))
}));
export const challenge=[...origins,...levels.slice(10).map(l=>({budget:l.budget,limit:l.limit,stock:l.stock,
 ruleStock:Object.fromEntries(Object.keys(bricks).filter(id=>id!=='jam'||l.number>30).map((id,i)=>[id,l.number>=24&&i%3===0?3:2]))
}))];
for(const [i,c] of challenge.entries())c.ruleStock=stocked(c.ruleStock,i+1);
export function parameterCost(r,kind){
 const s=bricks[r.id];
 if(kind==='chance')return probabilityPrice[r.maxChance]||0;
 if(r.maxValue>=s.max)return 0;
 return r.id==='split'?{2:15,3:25,4:40}[r.maxValue]:9+Math.round((r.maxValue-s.base)/s.step)*8;
}
export function preparation(level,carry=null){
 const trial=level.trial,base=trial?{budget:carry.points,...trial}:challenge[level.number-1],override=level.runtime?.stage;
 const config=override?{...base,...override,stock:{...base.stock,...override.stock}}:base;
 const specs=trial?.legacy?{}:resolveWeapons(level.runtime?.weapons);
 const prices={...modulePrices,...Object.fromEntries(Object.values(specs).map(s=>[s.id,s.price]))};
 const state={specs,prices,status:STATES.PREPARATION,level,budget:config.budget,points:config.budget,limit:config.limit,
  stock:supplyStock(level,specs,config.stock),ruleStock:stocked(config.ruleStock,trial?(trial.logic?trial.wave:0):level.number,!!trial),bought:{},ruleBought:{},stash:[],owned:{},groups:[],build:structuredClone(initial.build)};
 if(level.competitive)state.build=state.build.filter(part=>part.id==='core');
 if(trial)Object.assign(state,structuredClone({build:carry.build,stash:carry.stash,groups:carry.groups,owned:carry.owned}),{extent:trial.extent});
 if(!trial||trial.defense)addStock(state.stock,trial?.wave||level.number,!!trial);
 if(level.lab)for(const id of Object.keys(prices))state.stock[id]=320;
 const originalStock={...state.stock},trade=[];
 function paid(uid,id){
  const part={uid,id,paid:prices[id],atWave:trial?.wave||0};
  return part;
 }
 function quoteSale(ids){
  if(!valid()||!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length)return null;
  const chosen=new Set(ids),items=state.availableParts().filter(b=>chosen.has(b.uid));
  if(items.length!==ids.length||items.some(b=>b.id==='core'||!b.paid||b.hp<=0||!/^part-[0-9]+$/.test(b.uid)))return null;
  const left=state.build.filter(b=>!chosen.has(b.uid)),linked=connected(left);
  return {items,repair:trial?items.reduce((s,b)=>s+repairCost(b,'all'),0):0,
   refund:items.reduce((s,b)=>s+(level.competitive?b.paid:getSellPrice(b.paid)),0),loose:left.filter(b=>!linked.has(b)),build:left.filter(b=>linked.has(b))};
 }
 function sell(ids){
  const q=quoteSale(ids);if(!q||q.repair||!trial&&trade.length>=850)return false;
  const sold=new Set(ids),disconnected=new Set([...ids,...q.loose.map(b=>b.uid)]);
  const unbind=list=>{for(const n of list){
   if(n.target?.startsWith('part:')&&disconnected.has(n.target.slice(5))){n.target='all';n.rebind=true;}
   unbind(n.body||[]);unbind(n.otherwise||[]);
  }};
  for(const g of state.groups){
   if(disconnected.has(g.subject)){g.subject='self';g.rebind=true;}
   if(disconnected.has(g.binding)){g.binding='all';g.rebind=true;}
   unbind(g.body);
  }
  for(const b of q.items){
   if(b.atWave===(trial?.wave||0)){
    state.stock[b.id]=Math.min(originalStock[b.id]||0,(state.stock[b.id]||0)+1);
    state.bought[b.id]=Math.max(0,(state.bought[b.id]||0)-1);
   }
  }
  if(!trial)trade.push(['sell',...ids]);
  state.build=q.build;state.stash=[...state.stash.filter(b=>!sold.has(b.uid)),...q.loose];
  state.points+=q.refund;
  for(const list of [history.build,history.program,future.build,future.program])list.length=0;
  return true;
 }
 let serial=carry?.serial??0,eventSerial=0;
 if(!trial)state.build.forEach(b=>b.uid='base-'+(++serial));
 const history={build:[],program:[]},future={build:[],program:[]};
 const valid=()=>state.status===STATES.PREPARATION;
 const purchase=(price)=>{if(!valid()||!Number.isFinite(price)||state.points<price)return false;state.points-=price;return true;};
 const record=(kind)=>{
  history[kind].push(structuredClone(kind==='build'?{build:state.build,stash:state.stash}:state.groups));
  if(history[kind].length>50)history[kind].shift();
  future[kind].length=0;
 };
 const restore=(kind,from,to)=>{
  if(!valid()||!from[kind].length)return false;
  const current=structuredClone(kind==='build'?{build:state.build,stash:state.stash}:state.groups);
  const target=from[kind].pop();to[kind].push(current);
  if(kind==='build'){
   const ids=new Set([...target.build,...target.stash].map(b=>b.uid));
   state.stash=[...target.stash,...[...state.build,...state.stash].filter(b=>!ids.has(b.uid))];
   state.build=target.build;
  }else state.groups=target;
  return true;
 };
 function location(x,y){const size=state.extent??7;return Number.isInteger(x)&&Number.isInteger(y)&&Math.abs(x)<=size&&Math.abs(y)<=size;}
 function fits(items){
  return legalParts(items)&&new Set(items.map(b=>b.x+','+b.y)).size===items.length&&items.every(b=>location(b.x,b.y))&&items.length<=state.limit&&items.filter(b=>b.id==='core').length===1&&connected(items).size===items.length;
 }
 function changeBuild(next,stash){
  if(!valid()||!fits(next))return false;
  record('build');state.build=next;state.stash=stash;return true;
 }
 function blueprint(reference,apply){
  const fail=error=>({error});
  if(trial||!valid()||!reference?.win||!Array.isArray(reference.build)||!Array.isArray(reference.program))return fail('需要一份有效的获胜蓝图。');
  if(!fits(reference.build)||reference.build.some(b=>!Object.hasOwn(blocks,b.id)||!Number.isInteger(b.rot)||b.rot<0||b.rot>3))return fail('蓝图的结构超过本关范围或方块上限。');
  const stock={...state.stock},ruleStock={...state.ruleStock},bought={...state.bought},ruleBought={...state.ruleBought},owned=structuredClone(state.owned);
  const available=[...state.build,...state.stash],ids=new Map(),claimed=new Set();
  const additions=[];let nextSerial=serial,parts=0,rules=0,upgrades=0;
  const build=[],groups=[];
  for(const entry of reference.build){
   const index=available.findIndex(b=>b.id===entry.id);
   let part=index<0?null:available.splice(index,1)[0];
   if(!part){
    if(!stock[entry.id])return fail('库存不足：'+blocks[entry.id].name+'。');
    stock[entry.id]--;bought[entry.id]=(bought[entry.id]||0)+1;
    parts+=prices[entry.id];part=paid('part-'+(++nextSerial),entry.id);additions.push(['buy',part.uid,part.id]);
   }
   if(entry.uid)ids.set(entry.uid,part.uid);
   build.push({...part,x:entry.x,y:entry.y,rot:entry.rot});
  }
  function nodes(list,depth=0){
   if(!Array.isArray(list)||depth>6)throw Error('蓝图程序格式无效。');
   return list.map(n=>{
    if(claimed.size>=level.cap)throw Error('蓝图超过本关规则槽上限。');
    if(!Object.hasOwn(bricks,n.id))throw Error('蓝图包含未知积木。');
    const b=bricks[n.id];
    const value=n.value,chance=n.chance;
    if(!Number.isFinite(value)||value<b.base||value>b.max||(value-b.base)%b.step||
       !Number.isInteger(chance)||chance>100||chance<(b.chance===100?100:10)||chance%10)throw Error('蓝图包含无效参数。');
    let r=Object.values(owned).filter(q=>q.id===n.id&&!claimed.has(q.uid))
     .sort((a,b)=>b.maxValue-a.maxValue||b.maxChance-a.maxChance)[0];
    if(!r){
     if(!ruleStock[n.id])throw Error('积木库存不足：'+b.name+'。');
     const uid='brick-'+(++nextSerial);
     r={uid,id:n.id,maxValue:b.base,maxChance:b.chance};
     owned[uid]=r;ruleStock[n.id]--;ruleBought[n.id]=(ruleBought[n.id]||0)+1;rules+=b.price;
    }
    claimed.add(r.uid);
    while(r.maxValue<value){upgrades+=parameterCost(r,'value');r.maxValue+=b.step;}
    while(r.maxChance<chance){upgrades+=parameterCost(r,'chance');r.maxChance+=10;}
    Object.assign(r,{value,chance});
    let target=n.target||'all';
    if(target.startsWith('part:')){
     const current=ids.get(target.slice(5));
     if(!current)throw Error('旧蓝图缺少指定武器标识。');
     target='part:'+current;
    }
    const node={uid:r.uid,target,test:n.test,...setup(n,n.id),body:nodes(n.body||[],depth+1)};
    for(const k of sockets)if(n[k]?.length)node[k]=nodes(n[k],depth+1);
    if(['else','branch'].includes(n.id))node.otherwise=nodes(n.otherwise||[],depth+1);
    return node;
   });
  }
  try{
   for(const g of reference.program){
    const i=groups.length;
    let head={};
    if(heads.includes(g.event)){
     const uid=nodes([{id:g.event,value:1,chance:100}])[0].uid;
     head={uid};
     if(g.event==='below')head.subject=['self','enemy'].includes(g.subject)?g.subject:ids.get(g.subject);
     if(g.event==='kill'){head.op=g.op;head.binding=g.binding==='all'?'all':ids.get(g.binding);if(!head.binding)throw Error('logic.invalid');}
    }
    groups.push({...head,key:'event-'+(++nextSerial),event:g.event,threshold:g.threshold,
     x:12+(i%2)*190,y:18+Math.floor(i/2)*195,body:nodes(g.body)});
   }
   if(!validateProgram(groups,owned,level.cap))return fail('蓝图的积木连接不符合本关规则。');
  }catch(error){return fail(error.message);}
  const total=parts+rules+upgrades,remaining=state.points-total;
  if(remaining<0)return fail('应用需要 '+total+' 规则分，当前仅有 '+state.points+'。');
  if(apply){
   record('build');record('program');
   Object.assign(state,{stock,ruleStock,bought,ruleBought,owned,stash:available,build,groups,points:remaining});
   trade.push(...additions);serial=nextSerial;
  }
  return {parts,rules,upgrades,total,remaining};
 }
 return Object.assign(state,{
  blueprint,quoteSale,sell,
  maxPurchase(id){
   return valid()&&prices[id]?Math.min(state.stock[id]||0,Math.floor(state.points/prices[id])):0;
  },
  buyPart(id,quantity=1){
   if(!trial&&trade.length+quantity>900)return false;
   if(!Number.isSafeInteger(quantity)||quantity<1||quantity>state.maxPurchase(id)||!purchase(prices[id]*quantity))return false;
   state.stock[id]-=quantity;state.bought[id]=(state.bought[id]||0)+quantity;
   for(let i=0;i<quantity;i++){
    const item=paid('part-'+(++serial),id);
    if(!trial)trade.push(['buy',item.uid,id]);
    state.stash.push({...item,rot:0,...(trial?{hp:(specs[id]||blocks[id]).hp,maxHp:(specs[id]||blocks[id]).hp}:{})});}
   return true;
  },
  translate(x,y){
   return location(x,y)&&(x!==0||y!==0)&&changeBuild(state.build.map(b=>({...b,x:b.x+x,y:b.y+y})),state.stash);
  },
  center(){
   const core=state.build.find(b=>b.id==='core');
   return !!core&&state.translate(-core.x,-core.y);
  },
  checkBuild(){return fits(state.build);},
  buyBrick(id){
   const b=bricks[id];
   if(!b||!state.ruleStock[id]||!purchase(b.price))return false;
   const uid='brick-'+(++serial);
   state.ruleStock[id]--;state.ruleBought[id]=(state.ruleBought[id]||0)+1;state.owned[uid]={uid,id,value:b.base,maxValue:b.base,chance:b.chance,maxChance:b.chance};
   return uid;
  },
  setParam(uid,kind,value){
   if(!valid()||!['value','chance'].includes(kind)||!Number.isFinite(value)||!state.owned[uid])return false;
   const r=state.owned[uid],b=bricks[r.id],chance=kind==='chance';
   const minimum=chance?(b.chance===100?100:10):b.base,step=chance?10:b.step;
   const limit=chance?r.maxChance:r.maxValue;
   r[kind]=Math.max(minimum,Math.min(limit,minimum+Math.round((value-minimum)/step)*step));
   return true;
  },
  param(uid,kind,dir,upgrade=false){
   if(!valid()||!['value','chance'].includes(kind)||![1,-1].includes(dir)||!state.owned[uid])return false;
   const r=state.owned[uid],b=bricks[r.id],isChance=kind==='chance',key=isChance?'maxChance':'maxValue';
   if(upgrade){
    const price=parameterCost(r,kind);
    if(!price||!purchase(price))return false;
    r[key]+=isChance?10:b.step;r[kind]=r[key];
   }else r[kind]=Math.max(isChance?(b.chance===100?100:10):b.base,Math.min(r[key],r[kind]+dir*(isChance?10:b.step)));
   return true;
  },
  install(uid,x,y){
   if(!valid()||!location(x,y)||state.build.some(b=>b.x===x&&b.y===y))return false;
   const old=state.stash.find(b=>b.uid===uid)||state.build.find(b=>b.uid===uid&&b.id!=='core');
   return !!old&&changeBuild([...state.build.filter(b=>b!==old),{...old,x,y}],state.stash.filter(b=>b!==old));
  },
  uninstall(uid){
   const b=state.build.find(b=>b.uid===uid&&b.id!=='core');
   return !!b&&changeBuild(state.build.filter(q=>q!==b),[...state.stash,b]);
  },
  rotate(uid){
   if(!state.build.some(b=>b.uid===uid&&b.id!=='core'))return false;
   return changeBuild(state.build.map(b=>b.uid===uid?{...b,rot:(b.rot+1)%4}:b),state.stash);
  },
  clearBuild(){return changeBuild(state.build.filter(b=>b.id==='core'),[...state.stash,...state.build.filter(b=>b.id!=='core')]);},
  edit(fn){
   if(!valid())return false;
   const next=structuredClone(state.groups);
   if(fn(next)===false||!validateProgram(next,state.owned,level.cap))return false;
   record('program');state.groups=next;return true;
  },
  addEvent(event,x=0,y=0){
   return state.edit(g=>{
    let key;
    if(trial){do key='event-'+(++eventSerial);while(g.some(existing=>existing.key===key));}
    else key='event-'+(++serial);
    const head={};
    if(heads.includes(event)){
     head.uid=Object.values(state.owned).find(v=>v.id===event&&!g.some(q=>q.uid===v.uid))?.uid;
     if(!head.uid)return false;
     if(event==='below')head.subject='self';
     if(event==='kill'){head.binding='all';head.op='all';}
    }
    g.push({...head,event,key,x,y,threshold:30,body:[]});
   });
  },
  availableParts(){return [...state.build,...state.stash];},
  exportTrial(){return structuredClone({serial,points:state.points,build:state.build,stash:state.stash,groups:state.groups,owned:state.owned});},
  quoteRepair(priority){return trial&&['core','attack','defense','all'].includes(priority)?state.build.reduce((sum,part)=>sum+repairCost(part,priority),0):0;},
  repair(priority,selection){
   if(!trial||!Array.isArray(selection)||selection.length>state.limit)return false;
   const chosen=new Set(selection),parts=state.availableParts().filter(part=>chosen.has(part.uid));
   if(!parts.length||parts.length!==chosen.size||priority==='core'&&parts.some(part=>part.id!=='core')||!['core','attack','defense','all'].includes(priority))return false;
   const cost=parts.reduce((sum,part)=>sum+repairCost(part,priority),0);
   if(!cost||!purchase(cost))return false;
   const health=new Map(parts.filter(part=>repairCost(part,priority)).map(part=>[part.uid,priority==='core'?Math.min(blocks.core.hp,part.hp+blocks.core.hp*.1):(specs[part.id]||blocks[part.id]).hp]));
   const update=parts=>parts.map(part=>health.has(part.uid)?{...part,hp:health.get(part.uid)}:part);
   state.build=update(state.build);state.stash=update(state.stash);
   for(const entry of [...history.build,...future.build]){entry.build=update(entry.build);entry.stash=update(entry.stash);}
   return true;
  },
  useTrialLayout(layout,groups,parameters){
   if(!trial||!valid()||!Array.isArray(layout)||layout.length>state.limit||!Array.isArray(groups)||!Array.isArray(parameters))return false;
   if(parameters.length>Object.keys(state.owned).length)return false;
   for(const row of parameters){
    if(!Array.isArray(row)||row.length!==3||!state.setParam(row[0],'value',row[1])||!state.setParam(row[0],'chance',row[2]))return false;
   }
   const inventory=new Map(state.availableParts().map(part=>[part.uid,part]));
   const next=[];
   for(const row of layout){
    if(!Array.isArray(row)||row.length!==4)return false;
    const [uid,x,y,rot]=row,part=inventory.get(uid);
    if(!part||!Number.isInteger(rot)||rot<0||rot>3)return false;
    inventory.delete(uid);next.push({...part,x,y,rot});
   }
   if(!fits(next)||groups.some(g=>!g||typeof g.key!=='string'||!/^event-[1-9][0-9]{0,7}$/.test(g.key)||!Number.isFinite(g.x)||!Number.isFinite(g.y)||
    Math.abs(g.x)>100000||Math.abs(g.y)>100000)||new Set(groups.map(g=>g.key)).size!==groups.length||
    !validateProgram(groups,state.owned,level.cap))return false;
   state.build=next;state.stash=[...inventory.values()];state.groups=groups;
   return true;
  },
  undo(kind){return restore(kind,history,future);},
  redo(kind){return restore(kind,future,history);},
  snapshot(){
   if(!valid()||!fits(state.build)||!validBindings(state.groups,state.build)||!validateProgram(state.groups,state.owned,level.cap,true))return null;
   const core=state.build.find(b=>b.id==='core');
   return structuredClone({...(!trial&&trade.some(r=>r[0]==='sell')?{trade}:{}),build:state.build.map(b=>({...b,x:b.x-core.x,y:b.y-core.y})),program:compileProgram(state.groups,state.owned,level.cap),budget:state.points});
  }
 });
}
export function locate(groups,uid){
 function walk(body){
  const i=body.findIndex(n=>n.uid===uid);
  if(i>=0)return {body,i,node:body[i]};
  for(const n of body){
   const child=walk(n.body||[])||walk(n.otherwise||[])||sockets.reduce((a,k)=>a||walk(n[k]||[]),null);
   if(child)return child;
  }
 }
 for(const g of groups){const found=walk(g.body);if(found)return found;}
 return null;
}
export function makeBrick(uid){return {uid,test:condition(),body:[],};}
