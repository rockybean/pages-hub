import {levels,blocks} from './data.js';
import {bricks} from './program.js';
import {modulePrices,preparation} from './run-data.js';

export const arenaRules={budget:500,limit:30,cap:8,prep:60000,countdown:5000,combat:120000,disconnect:30000};
export const rankTiers=[['bronze',3,3],['silver',3,3],['gold',4,4],['platinum',4,4],['diamond',5,5],['master',5,5],['sovereign',1,Infinity]];
const brackets=rankTiers.flatMap(([key,count,need],tier)=>Array.from({length:count},(_,i)=>({key,tier,division:count-i,need})));
export const initialRank=()=>({step:0,stars:0,peak:0,peakStars:0,protection:0,points:0,streak:0,bestStreak:0,ranked:1000,casual:1000,matches:0,wins:0,losses:0,draws:0});
export const rankLabel=rank=>brackets[rank.step]||brackets[0];
export function rated(before,mode,result,opponent,{forfeit=false}={}){
 const next={...before};
 const point=result==='win'?1:result==='loss'?0:.5;
 next[mode]=Math.max(100,Math.round(next[mode]+32*(point-1/(1+10**((opponent-next[mode])/400)))));
 if(mode!=='ranked')return next;
 next.matches++;next[result==='win'?'wins':result==='loss'?'losses':'draws']++;
 const current=rankLabel(next);
 if(result==='win'){
  next.streak++;next.bestStreak=Math.max(next.bestStreak,next.streak);
  if(next.streak>1)next.points=Math.min(200,next.points+Math.min(25,next.streak*5));
  ++next.stars;
  if(next.stars>=current.need){
   next.step++;next.stars=0;
   if(rankLabel(next).tier>current.tier&&next.step>next.peak)next.protection=2;
  }
  if(next.step>next.peak||next.step===next.peak&&next.stars>next.peakStars){
   next.peak=next.step;next.peakStars=next.stars;
  }
 }else if(result==='loss'){
  next.streak=0;
  if(current.tier===0)return next;
  const dropsTier=!next.stars&&brackets[next.step-1].tier<current.tier;
  if(dropsTier&&next.protection&&!forfeit)next.protection--;
  else if(next.points>=100&&!forfeit)next.points-=100;
  else if(next.stars>0)next.stars--;
  else{next.step--;next.stars=rankLabel(next).need-1;}
 }
 return next;
}
export const awardFor=(mode,ai,result)=>({
 ranked:ai?{win:20,draw:10,loss:5}:{win:30,draw:15,loss:10},
 casual:ai?{win:15,draw:8,loss:5}:{win:20,draw:10,loss:5}
})[mode][result];
const pairs=(...rects)=>rects.flatMap(([x,y,w,h])=>[{x,y,w,h},{x:640-x-w,y,w,h}]);
export const arenaMaps=[
 {id:'stellar',color:'#2d6481',barriers:pairs([240,66,22,58],[237,234,27,48])},
 {id:'magma',color:'#8a4c37',barriers:pairs([248,42,34,114],[246,237,34,76])},
 {id:'frost',color:'#438d9e',barriers:pairs([205,54,35,75],[208,228,35,75])},
 {id:'derelict',color:'#685a45',barriers:pairs([226,51,38,68],[236,154,25,57],[226,251,38,52])},
 {id:'quantum',color:'#69519a',barriers:pairs([267,43,18,40],[267,278,18,40])}
];
const stock=Object.fromEntries(Object.keys(modulePrices).map(id=>[id,30]));
const ruleStock=Object.fromEntries(Object.keys(bricks).map(id=>[id,8]));
export function competitiveLevel(map=0){
 return {...levels[99],number:100,boss:false,competitive:true,cap:8,barriers:arenaMaps[map].barriers,stations:[],
  runtime:{stage:{budget:500,limit:30,stock,ruleStock}}};
}
export function legalBuild(config){
 if(!Array.isArray(config?.build)||!Array.isArray(config?.program)||config.build.length>30||config.program.length>8)return null;
 const ids=new Set(),core=config.build.find(b=>b?.id==='core');
 if(!core||core.x!==0||core.y!==0)return null;
 const clean=[];
 for(const b of config.build){
  if(!b||!Object.hasOwn(blocks,b.id)||typeof b.uid!=='string'||!/^[\w-]{1,30}$/.test(b.uid)||ids.has(b.uid)||
   !Number.isInteger(b.x)||!Number.isInteger(b.y)||!Number.isInteger(b.rot)||b.rot<0||b.rot>3)return null;
  ids.add(b.uid);clean.push({id:b.id,uid:b.uid,x:b.x,y:b.y,rot:b.rot});
 }
 const workshop=preparation(competitiveLevel());
 try{
  const quote=workshop.blueprint({win:true,build:clean,program:config.program},true);
  if(quote.error)return null;
  const snapshot=workshop.snapshot();
  return snapshot&&{build:snapshot.build.map(({id,uid,x,y,rot})=>({id,uid,x,y,rot})),program:snapshot.program,budget:quote.total};
 }catch{return null;}
}
const styles=[
 ['shot','rapid','spread','cannon','pulse'],['beam','charge','beam','arc','beam'],['blade','spike','ram','blade','spike'],
 ['shield','repair','heavy','shield','steel'],['drone','guard','drone','guard','drone'],['mine','snare','mine','snare','mine'],
 ['boost','rapid','boost','rapid','boost'],['spread','beam','rapid','blade','cannon']
];
export function arenaAI(style,variant,side=1){
 const main=styles[style][variant],mirror=side?-1:1,forward=side?2:0;
 const coords=[[0,0],[1,0],[0,-1],[-1,0],[0,1],[1,1],[-1,1],[0,-2]];
 const moduleIds=['core',main,style===3?'shield':'light',style===6?'light':'steel','shot',['steel','light','plain','heavy','light'][variant],'plain','light'];
 return legalBuild({build:coords.map(([x,y],i)=>({id:moduleIds[i],uid:'ai-'+i,x:x*mirror,y,rot:forward})),program:[]});
}
export const defaultArenaBuild=()=>arenaAI(7,2,0);
export const worldBuild=(config,side)=>!side?config:{...config,build:config.build.map(part=>({...part,x:-part.x,rot:(6-part.rot)%4}))};
export function matchRange(mode,wait){
 if(mode==='casual')return [100,200,350][Math.min(2,Math.floor(wait/5000))];
 return [125,250,375][Math.min(2,Math.floor(wait/8000))];
}
export function judge(units){
 const value=u=>[u.hp/u.coreMax,u.remaining/u.total,u.damage].map(v=>Math.round(v*1e6));
 const a=value(units[0]),b=value(units[1]);
 return a.some((n,i)=>n!==b[i])?(a.find((n,i)=>n!==b[i])>b[a.findIndex((n,i)=>n!==b[i])]?0:1):null;
}
