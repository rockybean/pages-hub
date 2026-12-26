// Each node is backed by one purchased instance. Inputs are typed, single-child slots.
export const logicRows=[
 ['begin',15,4,3,'event'],['below',25,12,8,'event'],['kill',30,22,15,'event'],
 ['sleep',15,6,4,'flow'],['loop',35,16,12,'flow'],['branch',40,26,20,'flow'],['gate',50,36,30,'flow'],
 ['both',20,11,7,'logic'],['either',20,11,7,'logic'],['invert',20,16,12,'logic'],['compare',25,16,12,'logic'],
 ['assign',40,31,25,'variable'],['change',45,36,30,'variable'],['read',25,31,25,'variable'],
 ['sum',25,21,16,'math'],['product',40,41,35,'math'],['bound',45,51,45,'math'],
 ['distanceTo',30,21,15,'sensor'],['healthOf',35,26,20,'sensor'],['nearby',55,61,55,'sensor']
];
export const advanced=Object.fromEntries(logicRows.map(([id,price,chapter,wave,group])=>[id,{name:id,price,chapter,wave,group,type:'control',base:1,max:1,step:1,chance:100,unit:''}]));
export const heads=['begin','below','kill'];
export const sockets=['a','b','c'];
const slotTypes={sleep:'n',loop:'n',gate:'n',branch:'b',both:'bb',either:'bb',invert:'b',compare:'nn',assign:'n',change:'n',sum:'nn',product:'nn',bound:'nnn',nearby:'n'};
export const inputs=id=>slotTypes[id]||'';
export const output=id=>advanced[id]?.group==='logic'?'b':['read','sum','product','bound','distanceTo','healthOf','nearby'].includes(id)?'n':'';
export const containers=['loop','gate','branch','if','else','repeat'];
export const defaults={sleep:[.5],loop:[3],gate:[2],compare:[0,5],sum:[0,1],product:[1,1],assign:[0],change:[1],bound:[0,0,10],nearby:[8]};
export const operators={sum:['+','−'],product:['×','÷'],compare:['>','<','=','≥','≤','≠'],healthOf:['self','enemy'],nearby:['main','pets','all'],kill:['all','attack','core']};
export function setup(n,id){
 if(!advanced[id])return {};
 const op=n.op??operators[id]?.[0],values=n.values??defaults[id]??[],name=n.variable??'A';
 if(!Array.isArray(values)||values.length!==(defaults[id]?.length||0)||values.some(v=>!Number.isFinite(v)||Math.abs(v)>1e6))throw Error('logic.invalid');
 if(operators[id]&&!operators[id].includes(op))throw Error('logic.invalid');
 if(typeof name!=='string'||!(/^[\p{L}\p{M}\p{N} _-]{1,24}$/u.test(name))||!name.trim())throw Error('logic.invalid');
 const a=values[0];
 if(id==='sleep'&&(a<.1||a>10||!Number.isInteger(a*10))||id==='loop'&&(!Number.isInteger(a)||a<1||a>8)||id==='gate'&&(a<.5||a>30)||id==='nearby'&&(a<2||a>20))throw Error('logic.invalid');
 return {...(op?{op}:{}),...(values.length?{values}:{}),...(advanced[id].group==='variable'?{variable:name}:{})};
}
export function stocked(rules,n,wave=false){
 const copy={...rules};
 for(const [id,,chapter,minWave] of logicRows){
  if(n<(wave?minWave:chapter))delete copy[id];
  else copy[id]=heads.includes(id)?2:Math.max(copy[id]||0,4);
 }
 return copy;
}
export function logicRuntime({proof,probe,random,trace,perSecond,refresh,report},program,api){
 const vars=new Map(),gates=new Map(),once=new Set(),jobs=[];
 let second=-1,budget=0,time=0,steps=0;
 const bounded=v=>Number.isFinite(v)?Math.min(1e6,Math.max(-1e6,v)):null;
 function consume(){return ++steps<=96&&--budget>=0;}
 function evaluate(node,ctx){
  const value=calculate(node,ctx);
  probe?.record(node.id,value,'sensor',node.uid);
  return value;
 }
 function calculate(node,ctx){
  if(!consume())return null;
  const {id,op,variable}=node;
  const [a,b,c]=args(node,ctx);
  if(a===null||b===null||c===null)return null;
  trace(node,'triggered');
  switch(id){
   case 'both':return a&&b;
   case 'either':return a||b;
   case 'invert':return !a;
   case 'compare':return [a>b,a<b,a===b,a>=b,a<=b,a!==b][operators.compare.indexOf(op)];
   case 'sum':return bounded(op==='+'?a+b:a-b);
   case 'product':if(op==='÷'&&b===0){report('logic.zero');return null;}return bounded(op==='×'?a*b:a/b);
   case 'bound':if(b>c){report('logic.invalid');return null;}return Math.max(b,Math.min(c,a));
   case 'read':return vars.get(variable)??0;
   case 'distanceTo':return ctx.targetDistance??null;
   case 'healthOf':return (op==='enemy'?ctx.enemyHp:ctx.ownHp)??null;
   case 'nearby':return ctx.nearby?.(Math.max(2,Math.min(20,a)),op)??null;
  }
  return null;
 }
 function args(node,ctx){
  return Array.from(inputs(node.id),(_,i)=>node[sockets[i]]?.length?evaluate(node[sockets[i]][0],ctx):node.values?.[i]??null);
 }
 function* visit(nodes,task,depth=0){
  if(depth>5)return;
  for(const n of nodes){
   if(probe?.manual){
    while(probe.permits<=0)yield 0;
    probe.permits--;
   }
   if(!consume())return;
   const ctx=task.ctx,id=n.id;
   const [a]=args(n,ctx);
   const path=task.stack;
   function push(node){path.push(node);for(const key of sockets)if(node[key]?.[0])push(node[key][0]);}
   if(a===null)continue;
   const before=task.out.length;
   if(api.action(n,task,random,trace)){if(proof&&task.out.length>before)proof.accept(task,n);continue;}
   trace(n,'triggered');
   if(id==='sleep'){yield Math.min(10,Math.max(.1,Math.round(a*10)/10));if(proof)push(n);}
   else if(id==='wait'){task.delay=Math.min(3,task.delay+n.value);if(proof)push(n);}
   else if(id==='gate'){
    if((gates.get(n)||0)>time+1e-8)continue;
    gates.set(n,time+Math.min(30,Math.max(.5,a)));{const mark=path.length;if(proof)push(n);yield* visit(n.body,task,depth+1);path.length=mark;}
   }else if(id==='loop'||id==='repeat'){
    const times=id==='loop'?Math.max(1,Math.min(8,Math.floor(a))):Math.min(3,n.value);
    for(let i=0;i<times&&budget>0&&steps<96;i++){const mark=path.length;if(proof)push(n);yield* visit(n.body,task,depth+1);path.length=mark;}
   }else if(id==='assign'||id==='change'){
    if(vars.size<8||vars.has(n.variable)){vars.set(n.variable,bounded((id==='assign'?0:vars.get(n.variable)||0)+a));if(proof){const mark=path.length;push(n);proof.accept(task,n);path.length=mark;}}
   }else if(id==='branch'||id==='if'||id==='else'){
    const yes=id==='branch'?a:api.matches(n.test,ctx,random);
    probe?.record(n.id,yes,'sensor',n.uid);
    const mark=path.length;if(proof)push(n);yield* visit((yes?n.body:n.otherwise)||[],task,depth+1);path.length=mark;
   }
  }
 }
 function advance(job){
  const r=job.iter.next();
  if(!r.done&&jobs.length<96){job.due=time+r.value;jobs.push(job);}
 }
 function clock(t){time=t;if(Math.floor(t)!==second){budget=perSecond;second=Math.floor(t);}steps=0;}
 function run(event,ctx,t){
  clock(t);const out=[];
  for(const g of program){
   if(g.event!==event||once.has(g))continue;
   if(event==='low'&&!(ctx.previousHp>=g.threshold&&ctx.ownHp<g.threshold))continue;
   if(event==='below'&&(!(ctx.before>=g.threshold&&ctx.after<g.threshold)||g.subject!==ctx.subject))continue;
   if(event==='kill'&&(g.op!=='all'&&g.op!==ctx.kind||g.binding&&g.binding!=='all'&&g.binding!==ctx.source?.uid))continue;
   if(event==='begin'||event==='below')once.add(g);
   probe?.record(event,null,"event",g.uid);
   const task={event,key:g.key||g.uid||g,stack:[],ctx,out,delay:0};
   task.iter=visit(g.body,task);advance(task);
  }
  return out;
 }
 run.tick=(t,deliver)=>{
  if(!jobs.length)return;
  clock(t);
  for(const job of [...jobs]){
   if(job.due>time+1e-8)continue;
   jobs.splice(jobs.indexOf(job),1);
   job.ctx=refresh(job.ctx);if(!job.ctx)continue;
   job.out=[];advance(job);
   if(job.out.length)deliver(job.event,job.ctx,job.out);
  }
 };
 run.variables=vars;
 if(probe)probe.inspect=()=>({vars:[...vars],jobs:jobs.map(j=>Math.max(0,j.due-time)),gates:[...gates].filter(([,until])=>until>time).map(([n,until])=>[n.uid,until-time])});
 return run;
}
