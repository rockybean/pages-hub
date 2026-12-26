import {configuredLevel} from './balance-config.js';
import {startBattle} from './battle.js';
import {levels} from './data.js';
import {preparation,getSellPrice} from './run-data.js';

export const maxTicks=60*60*12;
export function seededRandom(seed){
 let state=seed>>>0;
 return ()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
}
export function checkedBuild(level,config){
 if(!level||!Array.isArray(config?.build)||config.build.length>80||!Array.isArray(config?.program)||config.program.length>12)throw Error('构筑格式无效。');
 const ids=new Set();
 const build=config.build.map(({id,x,y,rot,uid})=>{
  if(typeof id!=='string'||!Number.isInteger(x)||!Number.isInteger(y)||Math.abs(x)>14||Math.abs(y)>14||
   typeof uid!=='string'||!/^[a-z0-9-]{1,30}$/.test(uid)||ids.has(uid))throw Error('构筑含有无效部件。');
  ids.add(uid);return {id,x,y,rot,uid};
 });
 if(!build.some(b=>b.id==='core'&&b.x===0&&b.y===0))throw Error('核心位置无效。');
 const dx=-7-Math.min(...build.map(b=>b.x)),dy=-7-Math.min(...build.map(b=>b.y));
 const prep=preparation(level);
 const quote=prep.blueprint({win:true,build:build.map(b=>({...b,x:b.x+dx,y:b.y+dy})),program:config.program},true);
 if(quote.error)throw Error(quote.error);
 const clean=prep.snapshot();
 if(!clean)throw Error('logic.invalid');
 if(config.trade!==undefined){
  const sales=new Set(),log=config.trade,inventory=new Map(),seen=new Set(),base=preparation(level),stock=base.stock;
  let points=base.points;
  if(!Array.isArray(log)||log.length>1000)throw Error('logic.invalid');
  for(const row of log){
   if(!Array.isArray(row))throw Error('logic.invalid');
   const [op,uid,id]=row;
   if(op==='buy'&&row.length===3&&typeof uid==='string'&&/^part-\d+$/.test(uid)&&!seen.has(uid)&&stock[id]>0&&points>=base.prices[id]){
    stock[id]--;points-=base.prices[id];seen.add(uid);inventory.set(uid,id);
   }else if(op==='sell'&&row.length>1){
    for(const key of row.slice(1)){
     if(!inventory.has(key))throw Error('logic.invalid');
     const item=inventory.get(key);sales.add(item);inventory.delete(key);stock[item]++;points+=getSellPrice(base.prices[item]);
    }
   }else throw Error('logic.invalid');
  }
  for(const b of build){
   if(inventory.get(b.uid)===b.id)inventory.delete(b.uid);
   else if(!base.build.some(p=>p.uid===b.uid&&p.id===b.id))throw Error('logic.invalid');
  }
  const rules=quote.rules+quote.upgrades;
  if(points<rules)throw Error('logic.invalid');
  clean.budget=points-rules;clean.sales=sales.size;
 }
 return clean;
}
export function verifyReplay(challenge,inputs,ticks,exit=false){
 if(!Number.isInteger(ticks)||ticks<0||ticks>maxTicks||!Array.isArray(inputs)||inputs.length>ticks||inputs.length>maxTicks)throw Error('操作记录不完整。');
 let previous=-1;
 for(const row of inputs){
  if(!Array.isArray(row)||row.length!==3||!row.every(Number.isInteger)||row[0]<=previous||row[0]>=ticks||
     Math.hypot(row[1],row[2])>128.5)throw Error('操作记录格式无效。');
  previous=row[0];
 }
 if(ticks&&inputs[0]?.[0]!==0)throw Error('操作记录缺少起点。');
 const {build,program}=challenge.config;
 let index=0,result;
 const engine=startBattle(null,configuredLevel(levels[challenge.level-1],challenge.tuning),build,program,{
  headless:true,tutorial:challenge.guided,random:seededRandom(challenge.seed),
  input(tick){if(inputs[index+1]?.[0]===tick)index++;return inputs[index]?.slice(1)||[0,0];},
  result(value){result=value;}
 });
 for(let i=0;i<ticks+34&&engine.step();i++);
 if(exit&&!result)return {exit:true,time:ticks/60};
 if(!result||engine.ticks!==ticks)throw Error('服务器未能核验本次战斗结果。');
 return result;
}
export function victoryCoins(level,first){
 return first?(level.number===1?level.reward:Math.round(level.reward*.6/5)*5):Math.min(12,Math.ceil(level.reward*.08));
}
