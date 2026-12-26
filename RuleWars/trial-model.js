import {startBattle} from './battle.js';
import {blocks,connected} from './data.js';
import {preparation} from './run-data.js';
import {seededRandom} from './replay.js';
import {trialBonus,trialWave} from './trial-data.js';

export const trialValidationVersion=1;
export const trialMaxTicks=60*60*12;
const purchaseOperations={sell:'sell',part:'buyPart',brick:'buyBrick',repair:'repair'};
const invalid=()=>Error('trial.error.preparation');
export function trialPreparation(level,carry){
 const workshop=preparation(level,carry),operations=[];
 const track=(kind,args,action)=>{
  if(operations.length>=1200)return false;
  const result=action(...args);if(result)operations.push([kind,...args]);
  return result;
 };
 for(const [kind,name] of Object.entries(purchaseOperations)){
  const action=workshop[name];workshop[name]=(...args)=>track(kind,args,action);
 }
 const param=workshop.param;
 workshop.param=(uid,key,step,upgrade)=>{
  if(upgrade)return track('upgrade',[uid,key],()=>param(uid,key,step,true));
  return param(uid,key,step,false);
 };
 workshop.trialPacket=()=>({operations,layout:workshop.build.map(({uid,x,y,rot})=>[uid,x,y,rot]),groups:workshop.groups,
  parameters:Object.values(workshop.owned).map(({uid,value,chance})=>[uid,value,chance])});
 return workshop;
}
export function verifyPreparation(level,carry,body){
 if(!Array.isArray(body.operations)||body.operations.length>1200)throw invalid();
 const model=preparation(level,carry),sales=new Set();
 for(const row of body.operations){
  if(!Array.isArray(row))throw invalid();
  const [op,...args]=row;let valid=false;
  if(op==='part'&&args.length<=2&&typeof args[0]==='string')valid=model.buyPart(...args);
  if(op==='brick'&&args.length===1&&typeof args[0]==='string')valid=model.buyBrick(...args);
  if(op==='sell'&&args.length===1&&Array.isArray(args[0])){for(const item of model.availableParts())if(args[0].includes(item.uid))sales.add(item.id);valid=model.sell(args[0]);}
  if(op==='repair'&&args.length===2&&Array.isArray(args[1])&&args[1].every(uid=>typeof uid==='string'))valid=model.repair(...args);
  if(op==='upgrade'&&args.length===2&&args.every(value=>typeof value==='string'))valid=model.param(args[0],args[1],1,true);
  if(!valid)throw invalid();
 }
 try{
  if(model.useTrialLayout(body.layout,body.groups,body.parameters)){const config=model.snapshot();if(config)return {config:{...config,sales:sales.size},inventory:model.exportTrial()};}
 }catch{}
 throw invalid();
}
export function verifyTrialReplay(level,config,inputs,ticks){
 if(!Number.isInteger(ticks)||ticks<1||ticks>trialMaxTicks||!Array.isArray(inputs)||inputs.length>ticks||inputs[0]?.[0]!==0)
  throw Error('trial.error.replay');
 let prior=-1;
 for(const row of inputs){
  if(!Array.isArray(row)||row.length!==3||!row.every(Number.isInteger)||row[0]<=prior||row[0]>=ticks||Math.hypot(row[1],row[2])>128.5)
   throw Error('trial.error.replay');
  prior=row[0];
 }
 let result,segment=0;
 const engine=startBattle(null,level,config.build,config.program,{
  headless:true,maxTicks:trialMaxTicks,random:seededRandom(level.trial.seed),
  input(tick){if(inputs[segment+1]?.[0]===tick)segment++;return [inputs[segment][1],inputs[segment][2]];},
  result(value){result=value;}
 });
 for(let i=0;i<ticks+34&&engine.step();i++);
 engine.dispose();
 if(!result||engine.ticks!==ticks)throw Error('trial.error.replay');
 return result;
}
export function afterTrialWin(run,inventory,result){
 const health=new Map(result.survivors);
 const surviving=inventory.build.filter(p=>health.has(p.uid)).map(p=>({...p,hp:health.get(p.uid)}));
 const linked=connected(surviving);
 const build=surviving.filter(p=>linked.has(p));
 return {...inventory,points:Math.min(Number.MAX_SAFE_INTEGER,inventory.points+trialBonus(run.wave+1,run.rules)),build};
}
export function testTrialLoadout(wave){
 const tiles=trialWave(wave).trial.limit,side=Math.floor(Math.sqrt(tiles)/2),build=[];
 for(let y=-side;y<=side;y++)for(let x=-side;x<=side;x++){
  if(build.length>=tiles)break;
  if(x===0&&y===0){build.push({id:'core',x,y,uid:'rig-core',rot:0,hp:blocks.core.hp});continue;}
  const edge=Math.max(Math.abs(x),Math.abs(y))===side;
  const id=edge?['cannon','beam','spread','ram','drone'][(x+y+side*2)%5]:Math.abs(x)+Math.abs(y)<=2?'repair':'heavy';
  build.push({id,x,y,uid:'rig-'+build.length,rot:x===side?0:y===side?1:x===-side?2:3,hp:blocks[id].hp});
 }
 return {build,program:[]};
}
