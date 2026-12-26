import {syncSustains} from './audio.js';
import {worldZone,createWorld,qualityProfile,bossIndex,bossBlock,band,nodes,phaseColors} from './world.js';
import {ceremony} from './ceremony.js';
import {worldScore,worldSound,scoreStage,playEffect} from './audio.js';
import {markModuleFire,moduleMotion} from './skin-fx.js';
import {foeAt,foeRules,protection,power,period,maintain,absorb,impact,metrics,paintDefense,specials,partById} from './defense.js';
import {logicProof} from './honors.js';
import {medalTone} from './audio.js';
import {arsenal,classic as baseWeapons,resolveWeapons,equipRival} from './arsenal.js';
import {paintPet,paintWeapon,amplifierLinks,weaponEngine} from './weapon-engine.js';
import {display,localizedText} from './i18n.js';

import {skinById} from './cosmetics.js';
import {sectorProgram} from './sectors.js';
import {blockHitsBarrier,wallRay} from './arena.js';
import {interpreter,eligible,weaponFamily} from './program.js';
import {blocks,connected,attributes} from './data.js';
import {sfx,gemSound} from './audio.js';
import {paintTrialSignals} from './trial-art.js';
import {effectFrame,effectTextures,plasma,hullCouplers,drawStick} from './core/rendering/rebirth.js';
const W=640,H=360,T=22,TAU=2*Math.PI;
const clamp=(v,l,h)=>Math.min(h,Math.max(l,v));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const xy=(u,b)=>({x:u.x+b.x*(u.tile||T),y:u.y+b.y*(u.tile||T)});
export const joystickBounds={x:20,y:285,width:55,height:55};
export function joystickArea(canvas,settings={}){
 if(!canvas||!matchMedia('(pointer: coarse)').matches)return joystickBounds;
 const width=canvas.getBoundingClientRect().width;
 const size=640*(settings.stickSize||122)/Math.max(1,width);
 return {x:8+(W*.46-size-8)*(settings.stickX??12)/100,y:H-size-8-(H*.48-size-8)*(settings.stickY??16)/100,width:size,height:size};
}
export const coveredMuzzle=(layout,b)=>layout.some(q=>q!==b&&q.x===b.x+[1,0,-1,0][b.rot%4]&&q.y===b.y+[0,1,0,-1][b.rot%4]);
const difference=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const attackCost=id=>['beam','charge','cannon','drone','guard'].includes(id)?13:['blade','spike','ram'].includes(id)?4:7;
const colors={split:'#a6ffd7',seek:'#93d5ff',bounce:'#97e5ff',blast:'#ffab5b',pierce:'#f0edff',slow:'#77e9f4',accelerate:'#fed774',chain:'#d5abff',pull:'#f2adff',spawn:'#8affaa',delay:'#a1b7ff',recycle:'#ffef83',jam:'#76e4ff'};
const images=new Map(),artEvents=new EventTarget();
export const onBattleArt=listener=>artEvents.addEventListener('asset',listener);
function image(src,priority='auto'){
 if(!src||typeof Image==='undefined')return null;
 let art=images.get(src);
 if(art)return art;
 art=new Image();art.decoding='async';art.fetchPriority=priority;
 art.addEventListener('load',()=>artEvents.dispatchEvent(new Event('asset')),{once:true});
 art.src='/RuleWars/assets/'+src+'.png';
 images.set(src,art);
 return art;
}
const spriteIds=new Map([...Object.keys(blocks),'enemy'].map((id,index)=>[id,index]));
const moduleAtlas='rebirth/blocks/atlas';
const paintables=[...effectTextures,'rebirth/effects/wear','rebirth/ui/stick-base','rebirth/ui/stick-head'];
function draw(ctx,im,...args){if(im?.complete&&im.naturalWidth)ctx.drawImage(im,...args);}
export function warmArena(build,enemy,skins={},trial=null,level={trial,number:1,boss:trial?.kind==='boss'}){
 if(typeof Image==='undefined')return;
 image(moduleAtlas,'high');
 const boss=bossIndex(level);
 idleArt(['rebirth/fields/field-'+worldZone(level),...(boss?['rebirth/bosses/'+boss]:[]),
  ...paintables,...Object.values(skins).map(id=>'rebirth/cosmetics/'+id)]);
}
function idleArt(queue){
 let offset=0;
 const warm=()=>{
  for(const name of queue.slice(offset,offset+6))image(name,'low');
  offset+=6;
  if(offset<queue.length)schedule();
 };
 const schedule=()=>typeof requestIdleCallback==='function'?requestIdleCallback(warm,{timeout:200}):setTimeout(warm,50);
 schedule();
}
export function sprite(ctx,id,x,y,size,time=0,damage=0,angle=0,skin=null,settings={},working=false){
 const custom=skin==='sovereign-core'?image('rebirth/bosses/genesis'):skin&&skinById[skin]?.weapon===id?image('rebirth/cosmetics/'+skin):null;
 const atlas=image(moduleAtlas,'high'),index=spriteIds.get(id);
 if(index===undefined)return;
 const aged=Math.max(0,Math.min(3,damage)),cell=64;
 const animated=!settings.reducedMotion&&settings.weaponFX!==false;
 const frame=aged?aged+7:working&&animated?11+Math.floor(time*24)%4:animated?Math.floor(time*10)%8:0;
 const paint=(px,py)=>{
  const strip=animated&&skin?.startsWith('honor-')&&image('rebirth/cosmetics/'+skin+'-strip');
  if(strip?.naturalWidth)draw(ctx,strip,(Math.floor(time*12)%12)*cell,0,cell,cell,px,py,size,size);
  else if(custom?.naturalWidth)draw(ctx,custom,px,py,size,size);
  else if(atlas?.naturalWidth)draw(ctx,atlas,index*cell,frame*cell,cell,cell,px,py,size,size);
  else draw(ctx,image('rebirth/blocks/'+id),px,py,size,size);
  if(custom?.naturalWidth&&aged)draw(ctx,image('rebirth/effects/wear'),aged*cell,0,cell,cell,px,py,size,size);
 };
 if(angle){ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.rotate(angle);paint(-size/2,-size/2);ctx.restore();}
 else paint(Math.round(x-size/2),Math.round(y-size/2));
}
class Pool{
 constructor(capacity){this.live=[];this.free=[];this.capacity=capacity;}
 add(props){if(this.live.length>=this.capacity)return null;const entry=this.free.pop()||{};Object.assign(entry,props);this.live.push(entry);return entry;}
 remove(i){const entry=this.live[i];this.live[i]=this.live.at(-1);this.live.pop();this.free.push(entry);}
}
const originalShell=number=>[1,1.12,1.10,1.11,1.14,1.15,1.18,1.18,1.16,1.16][number-1]??1;
const baseEnemyCore=level=>level.coreHp??(level.number===10?460:63+level.number*13);
export const enemyCoreDurability=level=>baseEnemyCore(level)*originalShell(level.number)*(level.runtime?.chapter?.hp??1)*(foeAt(level.number)?.life??1);
export function enemyBuild(level){
 const fresh=!level.trial&&foeAt(level.number);if(fresh)return fresh.layout.map(b=>({...b}));
 const parts=originalEnemy(level);
 if(level.trial||level.number===100||(level.number%3&&![46,91].includes(level.number))||level.number<6)return parts;
 return equipRival(parts,level.number,resolveWeapons(level.runtime?.weapons));
}
function originalEnemy(level){
 if(level.number>10)return level.layout.map(b=>({...b}));
 return level.layout.map(([x,y],i)=>{
  let id='plain';
  if(x===0&&y===0)id='core';
  else if(level.number===1)id=x===-1?'shot':'plain';
  else if(level.number===10){
   if(x===-3||x===3)id=y%2?'spread':'charge';
   else if(Math.abs(y)===3)id=y<0?'mine':'drone';
   else if(Math.abs(x)+Math.abs(y)===1)id='heavy';
   else id=i%5===0?'heavy':i%2?'steel':'plain';
  }else if(level.number===2)id=i===1?'shot':i===5?'rapid':'plain';
  else if(level.number===3)id=i===1||i===7?'cannon':Math.abs(x)+Math.abs(y)===1?'steel':'plain';
  else if(level.number===4&&i%2)id=i===3?'ram':'blade';
  else if(level.number===5&&i%2)id=i%4===1?'mine':'snare';
  else if(level.number===6)id=i===2||i===10?'charge':i===5||i===7?'beam':'light';
  else if(level.number===7)id=i===5||i===9?'drone':i===13?'guard':'plain';
  else if(level.number===8)id=[3,13].includes(i)?'spread':[4,14].includes(i)?'ram':i===16?'shield':i%4===0?'steel':'plain';
  else if(level.number===9)id=Math.abs(x)===2&&y===0?'beam':Math.abs(y)===2&&x%2?'shot':Math.abs(x)+Math.abs(y)===1?'steel':Math.abs(x)===2?'light':'plain';
  else if(i%2)id=level.weapon;
  
  return {x,y,id,rot:i%4};
 });
}
// Weapon cards share one immutable 640 × 360 test floor. Never share combat state.
let cardFloor;
export function startBattle(canvas,level,build,rules,options){
 const lab=options.lab,stats=lab?.stats;
 const headless=!!options.headless,trial=level.trial,settings=options.settings||{};
 let speedFactor=1,camX=0,camY=0,prevCamX=0,prevCamY=0,zoom=1,prevZoom=1,detail=1,releaseStick=null,pad=null;
 const padBounds=()=>pad??=joystickArea(canvas,settings);
 const resizePad=()=>{pad=null;};
 const observe=!headless&&!options.showcase&&typeof ResizeObserver!=='undefined'?new ResizeObserver(resizePad):null;
 observe?.observe(canvas);
 const tremor=settings.reducedMotion?0:settings.shakeLevel||0;
 let heavyShock=false;
 const latestTarget=(b,q)=>{if(q?.b){if(b.track!==q.b)b.hold=t+.2;b.track=q.b;b.trackUnit=q.u;}else b.track=null;};

 const ctx=headless?null:canvas.getContext('2d');if(ctx)ctx.imageSmoothingEnabled=false;
 const random=options.random||Math.random;
 let tick=0;
 const profile=qualityProfile(options.quality),effectCount=settings.weaponFX===false?.25:[.35,.64,1,1.2][profile.layers];
 const attackBySide=[new Pool(150),new Pool(150)],particle=new Pool(profile.particles);
 const summonsPool=new Pool(16),debrisPool=new Pool(384);
 const traps=[],summons=summonsPool.live,fxPool=new Pool(512),effects=fxPool.live,pending=[],debris=debrisPool.live;
 const hot={},keys=new Set(),pointers=new Map(),cells=new Map(),indexed=[[],[]],executed=new Set();
 let shakeUntil=0;
 let moveTouch=null,instruction=!!options.tutorial,moved=0,fireTutorial=false;
 const preview=!!options.preview;
 const touchCapable=!headless&&window.matchMedia('(pointer: coarse)').matches;
 const modifiers=level.runtime?.weapons,specs=trial?.legacy?{}:resolveWeapons(modifiers);
 const weapons=modifiers?Object.fromEntries(Object.entries(baseWeapons).map(([id,spec])=>{
  const balanced=modifiers[id];return [id,balanced?[spec[0]*(balanced.cadence??1),spec[1]*(balanced.damage??1),...spec.slice(2)]:spec];
 })):baseWeapons;
 const difficulty=level.runtime?.stage?.ai??1;
 const chapter=!trial&&!preview?level.runtime?.chapter:null;
 const internal=headless?options.opponent:null;
 const rank=level.number-1,isBoss=!internal&&level.boss,advanced=!internal&&rank>=10;
 const barriers=preview?[]:level.barriers||[];
 const tile=lab?lab.size:trial?(trial.limit>=280?11:trial.limit>=128?13:15):barriers.length?16:T;
 const pressure=(level.pressure??[.47,.62,.57,.70,.75,.70,.72,.69,.61,.72][rank]??(level.tactic==='maze'?.61:level.tactic==='fort'?.51:.55+Math.floor((rank-10)/5)*.042))*difficulty;
 const shell=originalShell(level.number);
 const cadence=(level.cadence??[1.5,.60,.76,.53,.48,.45,.41,.39,.51,.40][rank]??(level.tactic==='maze'?.66:level.tactic==='fort'?.85:.63-(rank-10)*.009))/difficulty;
 const stations=level.stations??(level.tactic==='frost'?[{x:249,y:113,r:30},{x:356,y:246,r:32},{x:438,y:97,r:27}]:[]);
 let enemyFire=0,phase=1,phaseClock=0,phaseAction=0,t=0,paused=false,ended=false,disposed=false,resultSent=false,frame=0,acc=0,last=0,finish=0,win=false,kills=0;
 const make=(side,data,x,y)=>{
  const modules=data.map(b=>{const hp=b.id==='core'&&side&&!internal?baseEnemyCore(level):(specs[b.id]||blocks[b.id]).hp*(side&&!internal&&level.number===1?.64:1);const life=hp*(side&&!internal?shell*(chapter?.hp??1):1);return {...b,mend:b.id==='repair'&&side&&!internal&&level.tactic==='barrier'?72:Infinity,family:weaponFamily(blocks[b.id].group),hp:life,max:life,cool:side&&!internal?.5+random()*.8:0,flash:0,wind:0,recoil:0,aim:0};});
  const a=attributes(data);
  return {side,x,y,tile,vx:0,vy:0,mods:modules,core:modules.find(b=>b.id==='core'),speed:side&&!internal?level.number===4?116:isBoss?57:level.number===1?40:advanced?({hunter:96,sprint:110,fort:45,hive:63,barrier:53}[level.tactic]||70):65: a.speed,energy:100,slow:0,mode:'搜索',seq:0};
 };
 const player=make(0,build,options.showcase?320-tile*options.showcase/2:132,180);
 const pilotSpeed=()=>trial?clamp(attributes(player.mods).speed,41,132):attributes(player.mods).speed;
 if(trial){
  for(const part of player.mods)if(Number.isFinite(part.hp)){
   const saved=build.find(b=>b.uid===part.uid)?.hp;
   if(Number.isFinite(saved))part.hp=clamp(saved,.001,part.max);
  }
  const origin=player.mods.reduce((left,b)=>Math.max(left,26-b.x*tile),132);
  player.x=origin;player.speed=pilotSpeed();
 }
 const spawns=[[493,180],[466,78],[466,282],[564,118],[564,242],[363,64],[363,296],[552,181]];
 const rivals=trial?trial.roster.map((spec,i)=>{
  const u=make(1,spec.layout,...spawns[i]);u.spec=spec;u.speed=spec.speed;u.nextFire=.7+i*.19;u.nextSkill=2.5+i*.45;u.nextHeal=1;u.index=i;u.phase=1;u.skill=0;
  u.core.hp=u.core.max=spec.core;
  for(const part of u.mods){if(part!==u.core)part.hp=part.max=(specs[part.id]||blocks[part.id]).hp*spec.armor;part.mend=part.id==='repair'?85:Infinity;}
  if(lab?.mode==='custom'){
   u.logicEvents=new Set(spec.program.map(g=>g.event));
   u.initLogic=()=>{u.execute=interpreter(spec.program,{random,perSecond:48,refresh:c=>c.source&&c.source.hp<=0?null:sense(c,u)});};
   u.initLogic();
  }else u.execute=interpreter(spec.program,{random,perSecond:48});
  return u;
 }):[make(1,internal?.build||enemyBuild(level),level.competitive?508:isBoss&&!level.palette?750:496,180)];
 let lastStructure;
 const enemy=rivals[0],units=[player,...rivals],skins=options.skins||{};
 if(lab){
  player.core.hp=player.core.max*=lab.core;
  for(const [i,u] of rivals.entries()){
   u.x=u.startX=clamp(lab.x+(i%3)*58,36,605);u.y=u.startY=clamp(lab.y+(i?Math.ceil(i/3)*(i%2?60:-60):0),35,325);
   u.speed*=lab.ai*.2+.6;
   for(const b of u.mods){b.hp=b.max*=lab.hp;}
   u.original=structuredClone(u.mods);
  }
 }
 let remaining=rivals.length,defeated=0;
 const aliveRivals=()=>rivals.filter(u=>u.core.hp>0);
 const opposing=(side,point)=>!trial||side?side?player:enemy:
  rivals.reduce((best,u)=>u.core.hp>0&&(!best||dist(point,u)<dist(point,best))?u:best,null)||enemy;
 const arenaStats=level.competitive?units.map(u=>({total:u.mods.reduce((n,b)=>n+b.max,0),damage:0,destroyed:0,combo:0,record:0,rules:0,last:-10})):null;
 const audit=metrics();if(stats)stats.defense=audit;
 const stageFoe=!internal&&!preview&&!trial&&foeAt(level.number);
 for(const u of units){
  const foe=u.side&&(stageFoe||specials[u.spec?.special-1]);
  u.special=foe?.id||0;
  if(foe){
   if(stageFoe){u.speed*=foe.pace;u.core.hp=u.core.max*=foe.life;}
   u.mods.forEach(p=>p.special=u.special);
   if(foe.id===10||foe.id===6){
    const script=foeRules(foe.id);u.logicEvents=new Set(script.map(g=>g.event));
    u.execute=interpreter(script,{random,perSecond:48,refresh:c=>sense(c,u)});
   }
  }
  if(u.side&&internal){
   u.logicEvents=new Set(internal.program.map(g=>g.event));
   u.execute=interpreter(internal.program,{random,perSecond:48,refresh:context=>sense(context,u),report:(_,outcome)=>{if(arenaStats&&outcome==='triggered')arenaStats[1].rules++;}});
  }
  protection(u,u.side?internal?.program||u.spec?.program||[]:rules);
 }
 function defend(u,id,b,amount){
  if(headless)return;
  if((b.notice||0)>t&&id!=='broken')return;
  b.notice=t+.125;
  const p=xy(u,b),color=partById[id]?.color||'#64dfff';
  medalTone(id);burst(p.x,p.y,color,id==='broken'?14:4,70);
  if(id==='broken'){visual('shield-fracture',p.x,p.y,color,.52,null,tile*2.5);feedback(p.x,p.y-12,localizedText('honor.broken'),color);}
  else if(amount&&settings.numbers!==false)feedback(p.x,p.y-10,(id==='welder'?'+':'')+Math.ceil(amount),color);
 }
 const debug=options.debug;
 if(debug&&Number.isFinite(debug.health)){
  enemy.core.max=clamp(debug.health,20,3000);
  enemy.core.hp=enemy.core.max;
 }
 const skinFor=(side,id)=>side?null:skinById[skins[id]]?.weapon===id?skinById[skins[id]]:null;
 const tint=(side,source)=>skinFor(side,source?.id);
 const dressed=new Map();
 function discharge(u,b){
  if(!headless)markModuleFire(b,t);
  if(u.side)return;
  stats?.fire(b);
  if(headless)return;
  const skin=skinFor(0,b.id);
  if(!skin||skin.tier==='common')return;
  const p=xy(u,b);
  burst(p.x,p.y,skin.color,skin.tier==='rare'?9:4,55);
  if(skin.tier==='rare'){
   visual('wave',p.x,p.y,skin.flash,.16,null,tile*.78);
   gemSound(Math.max(0,atlasIds.indexOf(b.id)));
  }
 }
 if(preview){
  enemy.x=297;enemy.y=180;
  enemy.mods=enemy.mods.map(b=>({...b,hp:9999,max:9999,cool:.6}));
  enemy.core=enemy.mods.find(b=>b.id==='core');
  if(options.showcase)enemy.x=player.x+tile*options.showcase;
  else if(!enemy.mods.some(b=>weapons[b.id]))Object.assign(enemy.mods.find(b=>b!==enemy.core),{id:'shot',family:'shot'});
 }
 function signal(event,value){options.event?.(event,value);}
 const deferred=[],programEvents=new Set(rules.map(g=>g.event));
 let startedLogic=false,logicWarning=0;
 function sense(c,owner=player){
  const src=c.source,p=src&&owner.mods.includes(src)?xy(owner,src):owner;
  const target=src?.track?.hp>0?xy(src.trackUnit,src.track):src?.target?.b?.hp>0?xy(src.target.u,src.target.b):null;
  const live=owner.side?[player]:rivals.filter(r=>r.core.hp>0),nearest=opposing(owner.side,owner);
  const distance=target?dist(p,target):Infinity;
  const range=specs[src?.id]?.range*tile||(src?.family==='laser'?310:src?.family==='melee'?(weapons[src.id]?.[2]||0)+8:src?.family==='shot'?245:800);
  const valid=target&&distance<=range&&(!distance||!barriers.length||src.id==='prism'||!wallRay(p.x,p.y,(target.x-p.x)/distance,(target.y-p.y)/distance,barriers,distance));
  return {...c,ownHp:100*owner.core.hp/owner.core.max,enemyHp:nearest?.core?100*nearest.core.hp/nearest.core.max:null,
   targetDistance:valid?distance/tile:null,
   nearby:(radius,kind)=>(kind==='pets'?0:live.filter(r=>dist(p,r)<=radius*tile).length)+(kind==='main'?0:summons.filter(q=>q.side!==owner.side&&q.hp>0&&dist(p,q)<=radius*tile).length)};
 }
 const proof=headless&&logicProof();if(proof)audit.logic=proof.data;
 const execute=interpreter(rules,{random,proof,probe:stats,refresh:c=>c.source&&c.source.hp<=0?null:sense(c),report:key=>{
  stats?.record(key,null,'error');if(t>=logicWarning){logicWarning=t+1;signal('logic-error',key);if(!headless)feedback(player.x,player.y,localizedText(key),'#ff9864');}
 },trace:(n,outcome)=>{
  stats?.record(n.id,outcome==='triggered',outcome==='triggered'?'rule':'miss',n.uid);
  if(trial&&outcome==='triggered')executed.add(n.id);
  if(arenaStats&&outcome==='triggered')arenaStats[0].rules++;
  signal('execute',{...n,outcome});
 }});
 const enemyRule=(id,value,chance=100)=>({id,value,chance,body:[],otherwise:[]});
 const executeEnemy=interpreter(!preview&&advanced?sectorProgram(level):level.number===9&&!preview?[
  {event:'fire',body:[enemyRule('seek',40)]},
  {event:'hit',body:[enemyRule('split',2,35),enemyRule('chain',2,55)]},
  {event:'wall',body:[enemyRule('bounce',1)]}
 ]:[],{random});
 function program(own,event,context={}){
  const other=opposing(own.side,own);
  if(!own.side&&!programEvents.has(event))return [];
  const base={
   distance:dist(own,other),enemyHp:100*other.core.hp/other.core.max,ownHp:100*own.core.hp/own.core.max,
   inRange:own.mods.some(b=>b.inRange),bounced:0,...context
  };
  if(own.side&&!own.logicEvents)return (own.execute||executeEnemy)(event,base,t);
  const out=(own.side?own.execute:execute)(event,sense(base,own),t);
  for(let i=deferred.length-1;i>=0;i--){
   const job=deferred[i];
   if(job.source===context.source&&job.event===event){out.push(...job.mods);deferred.splice(i,1);}
  }
  return out;
 }
 const commands=(u,event,source,data={})=>program(u,event,{source,...data});
 function hits(u,event,source,data={}){
  return [...commands(u,event,source,data),...(event==='hit'?[]:commands(u,'hit',source,data))];
 }
 function queue(after,cast,b=null){
  if(after<=0){if(!ended)cast();return;}
  if(pending.length<96)pending.push({at:t+Math.min(3,after),b,cast});
 }
 units.forEach(amplifierLinks);
 let nextLimit=0;
 function showLimit(){
  if(headless||t<nextLimit)return;
  nextLimit=t+3;feedback(player.x,player.y,localizedText('weapon.cap'),'#ffca75');
 }
 const arm=weaponEngine({stats,discharge,tint,showLimit,tile,barriers,specs,indexed,xy,near,hurt,hits,commands,queue,projectile,visual,burst,note,directHit,signal,summons,summonsPool,traps,muzzleDistance,headless,now:()=>t,boss:isBoss});
 function support(u,event,context={}){
  if(!(u.logicEvents||programEvents).has(event))return;
  applySupport(u,event,program(u,event,{...context,candidates:u.mods.filter(b=>b.family==='support')}));
 }
 function applySupport(u,event,mods){
  for(const r of mods)queue(r.after,()=>{
   const b=eligible(u.mods,r.id,event,r.target).find(b=>(b.ruleCool||0)<=t);
   if(!b||u.energy<12)return;
   if(partById[b.id]){if(!b.enabled){b.enabled=true;note(u.side,r.id,u.x,u.y);}return;}
   b.ruleCool=t+2;u.energy-=12;
   if(r.id==='shieldRule'){u.guarded=t+r.value;u.guardSource=b;sfx('shield');}
   if(r.id==='repairRule'){
    const damaged=u.mods.filter(q=>q.hp<q.max).sort((a,b)=>a.hp/a.max-b.hp/b.max)[0];
    if(damaged)damaged.hp=Math.min(damaged.max,damaged.hp+damaged.max*r.value/100);
   }
   note(u.side,r.id,u.x,u.y);
  });
 }
 const gridKey=(x,y)=>x*1024+y;
 const buckets=[];
 function index(){
  for(const list of cells.values()){list.length=0;buckets.push(list);}
  cells.clear();
  indexed[0].length=0;indexed[1].length=0;
  for(const u of units)for(const b of u.mods){
   const p=xy(u,b),key=gridKey(Math.floor(p.x/24),Math.floor(p.y/24));
   let list=cells.get(key);
   if(!list){list=buckets.pop()||[];cells.set(key,list);}
   const entry={u,b,x:p.x,y:p.y};list.push(entry);
   indexed[u.side].push(entry);
  }
 }
 function near(x,y,range){
  const result=[];
  for(let i=Math.floor((x-range)/24);i<=Math.floor((x+range)/24);i++)for(let j=Math.floor((y-range)/24);j<=Math.floor((y+range)/24);j++){
   const list=cells.get(gridKey(i,j));if(list)result.push(...list);
  }
  return result;
 }
 function burst(x,y,color,count=7,force=70){
  if(headless)return;
  for(let i=0,n=Math.min(particle.capacity-particle.live.length,Math.ceil(count*effectCount*detail));i<n;i++){
   const a=Math.random()*TAU,s=(.25+Math.random())*force,life=.2+Math.random()*.55;
   particle.add({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life,max:life,color,size:1+Math.floor(Math.random()*3)});
  }
 }
 function visual(kind,x,y,color,life=.35,to=null,r=20){
  if(headless)return;
  // Reserve room for hit geometry, even at minimum detail.
  const essential=['warning','warningZone','dash','pull','laser','arc'].includes(kind);
  if(!essential&&effects.length>=Math.ceil(192*effectCount))return;
  if(essential&&effects.length===fxPool.capacity){
   const expendable=effects.findIndex(e=>!e.essential);if(expendable>=0)fxPool.remove(expendable);
  }
  fxPool.add({kind,x,y,color,life,max:life,to,r,essential});
 }
 function note(side,id,x,y,to=null,r=15){
  if(!side)hot[id]=t+.38;
  if(['split','bounce','blast','chain','pull','slow','pierce'].includes(id))sfx(id);
  visual(to?'arc':'rule',x,y,colors[id]||'#81f8d7',.31,to,r);
  burst(x,y,colors[id]||'#81f8d7',id==='split'?12:5,55);
 }
 function linkRule(chain,id){
  const sequence=chain.ruleSequence??=[];
  if(sequence.includes(id)||sequence.length>=5)return;
  sequence.push(id);
  if(sequence.length>1)signal('rule-chain',sequence.slice());
 }
 function feedback(x,y,label,color){
  if(headless)return;
  if(effects.some(e=>e.kind==='label'&&Math.hypot(e.x-x,e.y-y)<33)||effects.filter(e=>e.kind==='label').length>=3)return;
  const life=color==='#ffde88'?.72:.56;fxPool.add({kind:'label',x,y,label,color,life,max:life,essential:false});
 }
 function detach(u,b,core=false){
  const p=xy(u,b);const n=u.mods.indexOf(b);if(n<0)return;
  u.mods.splice(n,1);b.hp=0;if(b.id==='amplifier'||b.boosted)amplifierLinks(u);
  if(u.guardSource===b)u.guarded=0;
  if(!u.side)u.speed=pilotSpeed();
 else if(arenaStats)u.speed=attributes(u.mods).speed;
  if(u.side&&b.id!=='core')kills++;
  if(u.side&&b.echo&&!ended){
   visual('warningZone',p.x,p.y,'#ffc285',.78,null,34);sfx('charge');
   queue(.78,()=>{if(ended)return;const hit=near(p.x,p.y,34).filter(q=>!q.u.side&&dist(p,q)<34);
    for(const q of hit)hurt(player,q.b,30/Math.max(1,hit.length),p);
    visual('explosion',p.x,p.y,'#ffc16c',.45,null,31);sfx('mine');
   });
  }
  const suit=skinFor(u.side,b.id);
  if(suit?.tier==='rare'){visual('wave',p.x,p.y,suit.flash,.4,null,30);burst(p.x,p.y,'#cb94ff',21,118);}
  const color=suit?.color|| (b.id==='core'?(u.side?'#ff6259':blocks.core.color):blocks[b.id].color);
  debrisPool.add({id:b.id==='core'&&u.side?'enemy':b.id,...p,vx:u.vx*.45+(Math.random()-.5)*89,vy:u.vy*.45+(Math.random()-.5)*89,a:0,spin:(Math.random()-.5)*9,life:.8,wait:core?Math.random()*.34:0});
  burst(p.x,p.y,color,b.id==='core'?34:b.family?12:8,b.id==='core'?175:104);
  if(b.id==='core'){heavyShock=true;shakeUntil=t+.16;visual('wave',p.x,p.y,color,.73,null,94);visual('explosion',p.x,p.y,color,.64,null,52);}
 }
 function hurt(u,b,dmg,source,attacker=source?.source){
  if(!b||b.hp<=0||dmg<=0||ended)return;
  const p=xy(u,b);
  u.lastDamage=t;
  if(!u.side){
   if(lab?.god)return;
   if(!internal)dmg*=(specials[(attacker?.special||source?.owner?.special||stageFoe?.id)-1]?.power||1)*(trial?.damage??pressure)*(lab?.damage??1)*(chapter?.damage??1);
   if(dmg<=0)return;
  }else if(lab)dmg*=1-lab.armor/100;
  if(dmg>=32){heavyShock=false;shakeUntil=t+.05;}
  const shield=u.mods.find(q=>q.id==='shield'&&q.cool<=0&&u.energy>=7&&Math.abs(q.x-b.x)+Math.abs(q.y-b.y)<=1);
  if(shield){shield.cool=.65;u.energy-=7;sfx('shield');}
  else if(!headless&&attacker?.family==='laser')playEffect(39);else if(!headless&&b.id==='heavy')playEffect(37);else sfx('hit');
  dmg=absorb(u,b,dmg,t,u.side?null:audit,(...a)=>defend(u,...a),(shield ? .55:1)*(u.guarded>t?.55:1));
  if(dmg<=0)return;
  if(arenaStats){
   const side=arenaStats[1-u.side];
   if(t-side.last>2)side.combo=0;
   side.last=t;side.combo++;side.record=Math.max(side.record,side.combo);
   side.damage+=Math.min(dmg,b.hp);if(dmg>=b.hp)side.destroyed++;
  }
  if(u.side)impact(audit,t,attacker,source,b,Math.min(dmg,b.hp));else if(b===u.core)audit.coreHit=true;
  if(!headless&&settings.weaponFX!==false&&(b.sparkStamp??-1)<=t){
   const row=dmg>=34?3:shield||attacker?.family==='laser'?2:u.side?1:0;
   visual('station-impact',p.x,p.y,row,dmg>=34?.22:.13,null,tile*(dmg>=34?1.65:1.17));
   b.sparkStamp=t+.065;
  }
  const before=100*b.hp/b.max,previousHp=100*u.core.hp/u.core.max;
  if(options.showcase&&u.side)signal('sample',dmg);
  if(stats&&u.side)stats.hit(attacker,Math.min(dmg,b.hp),dmg>=b.hp,source?.attackNo);
  // Demonstration targets stay in place for repeated playback. The guard,
  // its interception, and every incoming projectile still use normal rules.
  const loopingTarget=options.showcase&&(u.side||options.guardDemo);
  b.hp=loopingTarget?b.max:Math.max(0,b.hp-dmg);b.flash=dmg>=32?.145:.078;
  if(!headless&&!options.showcase&&settings.numbers!==false&&u.side){
   b.tally=(b.tally||0)+dmg;
   if(t>=(b.nextNumber||0)){feedback(p.x,p.y-11,String(Math.max(1,Math.round(b.tally))),b.tally>=80?'#ffde88':'#eef8ff');b.nextNumber=t+.13;b.tally=0;}
  }
  const style=u.side&&tint(0,attacker);
  burst(p.x,p.y,style?.color||(u.side?'#fca471':'#91ffdf'),6);
  if(style&&style.tier!=='common'&&t>=(attacker.sparkAt||0)){
   attacker.sparkAt=t+.1;burst(p.x,p.y,style.flash,4,90);
   if(style.tier==='rare')visual('wave',p.x,p.y,'#c693ff',.22,null,tile*.75);
  }
  if(programEvents.has('below')&&(!u.side||b===u.core)&&!(b===u.core&&!b.hp)){
   support(player,'below',{subject:b===u.core?u.side?'enemy':'self':b.uid,before,after:b.hp/b.max*100});
  }
  if(u.side&&!b.hp&&attacker?.uid&&player.mods.includes(attacker)&&!(b===u.core&&remaining===1)){
   support(player,'kill',{kind:b===u.core?'core':b.family&&b.family!=='support'?'attack':'block',source:attacker});
  }
  if(!lab||lab.attack)for(const cpu of rivals){
   if(!cpu.logicEvents)continue;
   if(!cpu.core.hp)continue;
   if(cpu===u||(!u.side&&b===player.core&&b.hp))support(cpu,'below',{subject:cpu===u?b===cpu.core?'self':b.uid:'enemy',before,after:b.hp/b.max*100});
   if(!u.side&&!b.hp&&b!==player.core&&attacker&&cpu.mods.includes(attacker))support(cpu,'kill',{kind:b.family&&b.family!=='support'?'attack':'block',source:attacker});
  }
  if(b.hp>0){if(!u.side||u.logicEvents&&(!lab||lab.attack)){support(u,'damage');if(b===u.core)support(u,'low',{previousHp});}return;}
  if(b.id==='core'){
   if(u.side&&lab?.respawn){
    for(const part of u.mods)part.hp=0;
    burst(p.x,p.y,'#69ffd4',14);
    u.regen=t+.5;u.mods=[];return;
   }
   if(u.side){remaining--;defeated++;}
   if(!arenaStats&&(!u.side||!remaining)){ended=true;win=!!u.side;finish=.5;signal('resolved',win);}
   if(!headless&&isBoss&&u.side&&b.id==='core')lastStructure=u.mods.slice();
   if(isBoss&&u.side){
    for(const q of [...u.mods].filter(q=>q!==b).sort((a,b)=>Math.hypot(b.x,b.y)-Math.hypot(a.x,a.y)))detach(u,q,true);
   }
   for(const q of [...u.mods])detach(u,q,true);
   sfx('core');return;
  }
  detach(u,b);if(!headless&&(weapons[b.id]||specs[b.id]))playEffect(45);else sfx('break');if(!u.side)support(u,'destroy');
  const kept=connected(u.mods);
  const loose=u.mods.filter(q=>!kept.has(q));if(loose.length&&!headless)playEffect(46);
  for(const q of loose)detach(u,q);
  if(!preview){
   const label=loose.length?'结构瓦解':b.family==='summon'?'召唤中断':b.id==='shield'?'护盾破坏':(weapons[b.id]||specs[b.id])?'武器摧毁':'';
   if(label)feedback(p.x,p.y,label,u.side?'#a4ffdd':'#ffbe99');
  }
 }
 function projectile(side,p,angle,dmg,speed,mods,chain={total:0,splits:0},initial=true,source={family:'shot'},owner=null){
  if(ended||chain.total>=25)return;
  if(!initial&&chain.remaining!=null&&chain.remaining--<=0)return;
  const flight=['seek','bounce','pierce','accelerate'];
  if(initial)mods=mods.filter(r=>!flight.includes(r.id)||random()*100<(r.chance??100));
  if(specs[source.id])chain.remaining??=24;
  chain.budget??=dmg;
  const fx=tint(side,source);
  const item=attackBySide[side].add({attackNo:stats&&!side&&source.uid?stats.row(source).attacks:undefined,distanceLeft:null,lock:null,relocked:false,fx,x:p.x,y:p.y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,age:0,life:3.5,mods,chain,dmg,source,owner:owner||units[side],origin:{x:p.x,y:p.y},bounced:0,hold:0,hit:new Set(),bounces:mods.find(r=>r.id==='bounce')?.value||0,pierce:mods.find(r=>r.id==='pierce')?.value||0});
  if(!item&&!side)showLimit();
  if(item){
   chain.total++;
   if(initial)visual('muzzle',p.x,p.y,fx?.flash||(side?'#ff9b71':'#a4ffdc'),.11,{x:Math.cos(angle)*14,y:Math.sin(angle)*14},specs[source.id]?.heavy?14:10);
  }
  return item;
 }
 function summon(u,p,guard=false,source={family:'summon'},strength=1,mods=[]){
  if(ended||summons.filter(s=>s.side===u.side).length>=8)return;
  if(stats&&!u.side)stats.created++;
  summonsPool.add({advanced:false,x:p.x,y:p.y,side:u.side,owner:u,guard,source,strength,mods,life:8,age:0,cool:.4,hp:22*strength,vx:0,vy:0,flank:(summons.length%2?1:-1)});
  visual('wave',p.x,p.y,tint(u.side,source)?.color||'#7ff7a8',.44,null,25);burst(p.x,p.y,tint(u.side,source)?.flash||'#86f3a3',16);sfx('spawn');
 }
 function onHit(side,mods,target,u,p,dmg,shot,bonus=dmg){
  const attacker=shot?.owner||units[side];
  let remaining=bonus;
  const spend=(v)=>{
   const amount=Math.max(0,Math.min(v,remaining,shot?shot.chain.budget:Infinity));
   remaining-=amount;if(shot)shot.chain.budget-=amount;return amount;
  };
  const mark=(id,x,y,to=null,r=15)=>{
   note(side,id,x,y,to,r);
   if(!side&&shot?.chain)linkRule(shot.chain,id);
  };
  for(const {id,value,chance=100,after=0} of mods){
   if(ended)break;
   if(shot?.chain.remaining!=null&&shot.chain.remaining--<=0)break;
   if(after>0){
    const copy={...p},deferredShot=shot?{chain:shot.chain,vx:shot.vx,vy:shot.vy,mods:shot.mods,source:shot.source,origin:shot.origin,owner:attacker}:null;
    const budget=Math.min(remaining,deferredShot?deferredShot.chain.budget:remaining);
    remaining=0;
    queue(after,()=>onHit(side,[{id,value,chance}],target,u,copy,dmg,deferredShot,budget));
    continue;
   }
   if(['split','blast','chain','slow','pull','spawn','recycle'].includes(id)&&random()*100>=chance)continue;
   if(id==='split'&&shot?.source.family==='shot'&&shot.chain.splits<2){
    const count=Math.min(value,6-(shot.chain.fragments||0),25-shot.chain.total,150-attackBySide[side].live.length);
    if(count>0&&remaining>0&&shot.chain.budget>0){
     shot.chain.splits++;shot.chain.fragments=(shot.chain.fragments||0)+count;
     const a=Math.atan2(shot.vy,shot.vx), share=Math.min(remaining,shot.chain.budget)/count;
     remaining=0;
     for(let j=0;j<count;j++){
      const angle=a+(j-(count-1)/2)*.40;
      projectile(side,{x:p.x+Math.cos(angle)*12,y:p.y+Math.sin(angle)*12},angle,share,200,shot.mods,shot.chain,false,shot.source,attacker);
     }
     mark(id,p.x,p.y);
     if(!side)signal('split',count);
    }
   }
   if(id==='split'&&shot&&!shot.source.noSpawn&&shot.source.family!=='shot'&&shot.chain.splits<2&&remaining>0){
    const family=shot.source.family,n=Math.min(5,value);
    if(family==='trap'){
     const count=Math.min(n,12-traps.filter(v=>v.side===side).length),part=spend(remaining)/Math.max(1,count);
     if(part>0&&count>0){
      shot.chain.splits++;
      for(let i=0;i<count;i++){
       const a=i*TAU/count,site={x:clamp(p.x+Math.cos(a)*28,12,W-12),y:clamp(p.y+Math.sin(a)*28,12,H-12)};
       traps.push({...site,side,owner:attacker,id:'mine',source:shot.source,fragment:true,dmg:part,life:4.2,age:0,radius:19});
       visual('warningZone',site.x,site.y,'#ffdd78',.56,null,19);
      }
      mark(id,p.x,p.y);
     }
    }else if(family==='laser'){
     const next=near(p.x,p.y,85).filter(q=>q.u===u&&q.b!==target&&q.b.hp>0&&dist(p,q)<86).sort((a,b)=>dist(a,p)-dist(b,p));
     const fraction=spend(remaining)/n;
     if(fraction>0){
      shot.chain.splits++;
      for(let i=0;i<n;i++){
       const aim=i<next.length?next[i]:{x:p.x+Math.cos((i+1)*TAU/n)*26,y:p.y+Math.sin((i+1)*TAU/n)*26};
       visual('laser',p.x,p.y,tint(side,shot.source)?.color||'#d192ff',.26,aim,2);
       if(next[i])hurt(u,next[i].b,fraction,p,shot?.source);
      }
      mark(id,p.x,p.y);
     }
    }else if(family==='summon'){
     const slots=Math.min(n,8-summons.filter(s=>s.side===side).length);
     if(slots>0){
      const power=.34*spend(remaining)/Math.max(1,dmg)/slots;
      if(power>0){shot.chain.splits++;for(let i=0;i<slots;i++)summon(attacker,{x:p.x+i*9,y:p.y+5},false,{...shot.source,noSpawn:true},power,[]);}
      mark(id,p.x,p.y);
     }
    }
   }
   if(id==='blast'){
    const range=28;
    mark(id,p.x,p.y,null,range);visual('explosion',p.x,p.y,'#ffae61',.35,null,range);
    const targets=near(p.x,p.y,range).filter(q=>q.u===u&&q.b!==target&&q.b.hp>0&&dist(q,p)<range);
    const splash=targets.length?spend(dmg*value/100)/targets.length:0;
    for(const q of targets)if(splash)hurt(u,q.b,splash,p,shot?.source);
   }
   if(id==='chain'){
    let pos=p;const seen=new Set([target]);
    for(let j=0;j<value&&(!shot||(shot.chain.hops||0)<(shot.source.id==='ricochet'?3:4));j++){
     const q=near(pos.x,pos.y,38).filter(q=>q.u===u&&q.b.hp>0&&!seen.has(q.b)&&!shot?.hit?.has(q.b)&&dist(q,pos)<39).sort((a,b)=>dist(a,pos)-dist(b,pos))[0];
     if(!q)break;
     seen.add(q.b);if(shot?.source.id==='ricochet')shot.hit?.add(q.b);if(shot)shot.chain.hops=(shot.chain.hops||0)+1;mark(id,pos.x,pos.y,q);hurt(u,q.b,spend(dmg*.26),p);pos=q;
    }
   }
   if(id==='slow'){u.slow=Math.max(u.slow,1.45);u.slowPower=Math.min(.56,value/100);mark(id,p.x,p.y,null,18);}
   if(id==='pull'){
    const source=shot?.origin||attacker,a=Math.atan2(source.y-u.y,source.x-u.x);
    u.pull={x:Math.cos(a)*value*.42,y:Math.sin(a)*value*.42,until:t+.26};
    visual('pull',p.x,p.y,'#f2adff',.36,source,23);mark(id,p.x,p.y,source);
   }
   if(id==='spawn'&&!shot?.source.noSpawn){for(let j=0;j<value;j++)summon(attacker,{x:p.x+j*7,y:p.y},false,{family:'summon',generated:true},.55);mark(id,p.x,p.y);}
   if(id==='recycle'){attacker.energy=Math.min(100,attacker.energy+value);mark(id,p.x,p.y);}
   if(id==='jam'&&t>=(u.jamReady??0)){
    u.jamReady=t+.72;u.energy=Math.max(0,u.energy-value);
    visual('wave',p.x,p.y,colors.jam,.3,null,22);mark(id,p.x,p.y);
   }
  }
 }
 function finishAttack(u,source,p){
  if(ended||source.generated)return;
  for(const r of commands(u,'end',source))if(r.id==='recycle')queue(r.after,()=>{
   u.energy=Math.min(100,u.energy+r.value);note(u.side,'recycle',p.x,p.y);
  });
 }
 function muzzleDistance(u,b,p,a,max=Infinity,stopAt=0){
  if((u.side&&!specs[b.id])||!['shot','laser','melee'].includes(b.family))return max;
  const c=Math.cos(a),d=Math.sin(a);
  for(const other of u.mods){
   if(other===b)continue;
   const dx=u.x+other.x*tile-p.x,dy=u.y+other.y*tile-p.y,front=dx*c+dy*d;
   if(front>4&&Math.abs(dx*d-dy*c)<(trial?tile*.48:10.2))max=Math.min(max,Math.max(0,front-(trial?tile*.47:9)));
   if(max<stopAt)break;
  }
  return max;
 }
 function directHit(side,mods,target,u,p,dmg,source,origin){
  const impact=mods.some(r=>['blast','chain','split'].includes(r.id))?dmg*.64:dmg;
  hurt(u,target,impact,p,source);
  onHit(side,mods,target,u,p,dmg,{source,origin,chain:{splits:0,budget:dmg-impact}},dmg-impact);
 }
 function lineHit(u,b,a,dmg){
  const source=b.family?b:{...b,family:'laser'},other=opposing(u.side,u);
  const p=b.chargeOrigin||xy(u,b),mods=b.rules||[],charged=commands(u,'charged',source);
  const resolved=[...mods,...charged];
  const lateAim=charged.find(r=>r.id==='seek');
  if(lateAim){
   const bearing=Math.atan2(other.y-p.y,other.x-p.x),turn=lateAim.value*.002;
   a+=clamp(difference(bearing,a),-turn,turn);
   note(u.side,'seek',p.x,p.y);
  }
  const delay=Math.min(3,Math.max(0,...charged.map(r=>r.after||0))+charged.filter(r=>r.id==='delay').reduce((n,r)=>n+r.value,0));
  const cast=()=>{
   let origin=p,angle=a,distance=muzzleDistance(u,b,p,a,350),remaining=dmg,impacts=0;
   const pierce=Math.min(3,resolved.find(r=>r.id==='pierce')?.value||0);
   const seen=new Set();
   for(let reflection=0;reflection<=3&&distance>3&&remaining>0&&!ended;reflection++){
    const dx=Math.cos(angle),dy=Math.sin(angle);
    const ex=dx>0?(W-9-origin.x)/dx:dx<0?(9-origin.x)/dx:Infinity;
    const ey=dy>0?(H-9-origin.y)/dy:dy<0?(9-origin.y)/dy:Infinity;
    const face=wallRay(origin.x,origin.y,dx,dy,barriers,Math.min(ex,ey));
    const wall=face?.distance??Math.min(ex,ey),reach=Math.min(distance,wall);
    const flipX=face?.xAxis??(ex<=ey);
    const targets=(trial&&!u.side?aliveRivals():[other]).flatMap(target=>target.mods.filter(q=>q.hp>0&&!seen.has(q)).map(q=>({q,target,...xy(target,q)}))).map(q=>({...q,l:(q.x-origin.x)*dx+(q.y-origin.y)*dy}))
     .filter(q=>q.l>0&&q.l<reach&&Math.abs((q.x-origin.x)*dy-(q.y-origin.y)*dx)<(trial?tile*.53:11)).sort((a,b)=>a.l-b.l);
    const struck=targets.slice(0,Math.max(0,1+pierce-impacts));
    let length=reach;
    for(const hit of struck){
     seen.add(hit.q);impacts++;
     const power=impacts===1&&pierce===0?remaining:remaining*(impacts>pierce?1:.66);
     remaining-=power;
     const effects=[...charged.filter(r=>r.id==='split'),...hits(u,'hit',source,{distance:dist(p,hit)}),...commands(u,'end',source)];
     directHit(u.side,effects,hit.q,hit.target,hit,power,source,hit);burst(hit.x,hit.y,'#f3c9ff',9,80);
     if(impacts>pierce){length=hit.l;break;}
    }
    const to={x:origin.x+dx*length,y:origin.y+dy*length};
    visual('laser',origin.x,origin.y,tint(u.side,b)?.color||'#d192ff',b.id==='beam'?.42:.32,to,b.id==='beam'?5:8);
    if(impacts>pierce||wall>distance||reflection>=3)break;
    const rule=commands(u,'laserWall',source,{bounced:reflection}).find(r=>r.id==='bounce'&&r.value>reflection);
    if(!rule&&!face?.wall.reflect)break;
    if(face&&!rule&&reflection>=1)break;
    note(u.side,'bounce',to.x,to.y);remaining*=.78;distance-=reach;
    angle=Math.atan2(flipX?dy:-dy,flipX?-dx:dx);origin={x:to.x+Math.cos(angle)*.5,y:to.y+Math.sin(angle)*.5};
   }
   if(!impacts)finishAttack(u,source,p);
   sfx('laser');
  };
  queue(delay,cast,b);
 }
 function fire(u,b,a){
  discharge(u,b);
  const raw=weapons[b.id],data=(b.boosted||b.controller)?[raw[0]*period(b),raw[1]*power(b),...raw.slice(2)]:raw,p=xy(u,b),mods=commands(u,'fire',b,{inRange:b.inRange});
  b.aim=a;b.cool=data[0]/(b.family==='melee'?1+(mods.find(r=>r.id==='accelerate')?.value||0)/100:1);b.recoil=.1;
  u.energy=Math.max(0,u.energy-attackCost(b.id));
  const cast=()=>{
   const origin=xy(u,b);
   if(b.id==='arc'){
    for(let i=0;i<3;i++)queue(i*.11,()=>{
     const p=xy(u,b);b.recoil=.08;sfx('arc');
     projectile(u.side,{x:p.x+Math.cos(a)*13,y:p.y+Math.sin(a)*13},a,data[1],data[2],mods,undefined,true,b,u);
    },b);
   }else if(data[3]){
    sfx(b.id);
    for(let j=0;j<data[3];j++){const angle=a+(j-(data[3]-1)/2)*.145;projectile(u.side,{x:origin.x+Math.cos(angle)*13,y:origin.y+Math.sin(angle)*13},angle,data[1],data[2],mods,undefined,true,b,u);}
   }else if(b.id==='beam'||b.id==='charge'){
    b.wind=b.windMax=(u.side&&level.number===6?(b.id==='beam'?.53:1.04):data[2]);b.aim=a;b.rules=mods;b.chargeOrigin={...origin};sfx('charge');
   }else if(b.id==='mine'||b.id==='snare'){
    const other=opposing(u.side,u),reach=u.side?Math.min(level.number===5?126:92,dist(origin,other)*(level.number===5?.79:.68)):33;
    const target={x:clamp(origin.x+Math.cos(a)*reach+other.vx*(u.side?(level.number===5?.56:.32):0),15,W-15),y:clamp(origin.y+Math.sin(a)*reach+other.vy*(u.side?(level.number===5?.56:.32):0),15,H-15)};
    const radius=b.id==='mine'?31:37;
    if(!blockHitsBarrier(target.x,target.y,6,barriers)&&traps.filter(q=>q.side===u.side).length<12&&!traps.some(q=>q.side===u.side&&dist(q,target)<radius)){
     visual('warningZone',target.x,target.y,'#ffdd78',.53,null,radius);sfx('trap');
     queue(.53,()=>{if(traps.filter(q=>q.side===u.side).length<12)traps.push({...target,side:u.side,owner:u,life:10,age:0,id:b.id,source:b,radius,dmg:data[1]});},b);
    }
   }else if(b.id==='drone'||b.id==='guard'){
    b.door=.38;
    queue(.32,()=>{
     const spawned=commands(u,'summoned',b),built=[...mods,...spawned];
     const split=spawned.find(r=>r.id==='split'),delay=Math.max(0,...spawned.map(r=>r.after||0))+spawned.filter(r=>r.id==='delay').reduce((n,r)=>n+r.value,0);
     queue(delay,()=>{
      const n=Math.min(split?.value||1,8-summons.filter(q=>q.side===u.side).length),pos=xy(u,b);
      for(let i=0;i<n;i++)summon(u,{x:pos.x+Math.cos(i*TAU/n)*15,y:pos.y+Math.sin(i*TAU/n)*15},b.id==='guard',n>1?{...b,noSpawn:true}:b,1/n,built);
      if(n>1)note(u.side,'split',pos.x,pos.y);
     },b);
    },b);
   }else{
    const count=1+Math.min(3,mods.find(r=>r.id==='pierce')?.value||0);
    const enemies=near(origin.x,origin.y,data[2]+7).filter(q=>(trial?q.u.side!==u.side:q.u!==u)&&q.b.hp>0&&dist(origin,q)<data[2]+6&&Math.abs(difference(Math.atan2(q.y-origin.y,q.x-origin.x),a))<1.15)
     .sort((q,r)=>dist(origin,q)-dist(origin,r)).slice(0,count);
    visual('slash',origin.x,origin.y,tint(u.side,b)?.color||'#d6e8ef',.21,null,data[2]);sfx('blade');
    for(const q of enemies){
     directHit(u.side,[...hits(u,'hit',b),...commands(u,'end',b)],q.b,q.u,q,data[1]/enemies.length,b,origin);sfx('melee');
    }
    if(b.id==='ram'){u.vx+=Math.cos(a)*95;u.vy+=Math.sin(a)*95;}
   }
  };
  const delay=Math.max(0,...mods.map(r=>r.after||0))+mods.filter(r=>r.id==='delay').reduce((n,r)=>n+r.value,0);
  if(delay)note(u.side,'delay',p.x,p.y);
  queue(delay,cast,b);

 }
 function locomotion(u,dx,dy,dt){
  const size=Math.hypot(dx,dy);
  const speed=u.speed*(1+.05*(u.thrust||0))*(lab?(u.side?lab.move:lab.speed)/100:1)*(u.side&&!internal?1:1.1)*(u.slow>0?1-(u.slowPower??.47):1)*(u.side&&phase>1?1.21:1)*(u.dashSpeed||1);
  const response=u.side&&!internal?(size?.105:.078):size?(u.vx*dx+u.vy*dy<0?.064:.08):.05;
  const blend=1-Math.exp(-dt*3/response*(1+(u.thrust||0)*(u.vx*dx+u.vy*dy<0?.2:.15)));
  u.vx+=(size?dx/Math.max(1,size)*speed-u.vx:-u.vx)*blend;
  u.vy+=(size?dy/Math.max(1,size)*speed-u.vy:-u.vy)*blend;
  let minX=0,maxX=0,minY=0,maxY=0;
  for(const b of u.mods){minX=Math.min(minX,b.x);maxX=Math.max(maxX,b.x);minY=Math.min(minY,b.y);maxY=Math.max(maxY,b.y);}
  const pull=u.pull?.until>t?u.pull:{x:0,y:0};
  const nx=clamp(u.x+(u.vx+pull.x)*dt,12-minX*tile,W-12-maxX*tile);
  const ny=clamp(u.y+(u.vy+pull.y)*dt,12-minY*tile,H-12-maxY*tile);
  if(trial&&!barriers.length){u.x=nx;u.y=ny;}else tryMove(u,nx,ny);
  if(!headless&&size&&Math.random()<.62*effectCount)burst(u.x-u.vx*.15,u.y-u.vy*.15,u.side?'#91483d':'#367e78',1,14);
 }
 function fitsAt(u,x,y){
  return !barriers.length||!u.mods.some(b=>blockHitsBarrier(x+b.x*tile,y+b.y*tile,tile*.45,barriers));
 }
 function tryMove(u,x,y){
  if(fitsAt(u,x,u.y))u.x=x;
  if(fitsAt(u,u.x,y))u.y=y;
 }
 function moveShowcase(dt){
  if(enemy.pull?.until>t){enemy.x+=enemy.pull.x*dt;enemy.y+=enemy.pull.y*dt;}
  else enemy.x+=(player.x+tile*options.showcase-enemy.x)*dt;
 }
 function movement(dt){
  const ox=player.x,oy=player.y;
  if(headless){
   if(options.telemetry)options.telemetry({player:{x:ox,y:oy,hp:player.core.hp,energy:player.energy},
    enemy:{x:opposing(0,player).x,y:opposing(0,player).y,hp:enemy.core.hp,energy:enemy.energy},phase});
   const [x,y]=options.input(tick++);locomotion(player,x/127,y/127,dt);
  }
  else{
  const stick=moveTouch&&pointers.get(moveTouch);
  const sx=stick?stick.x-stick.ox:0,sy=stick?stick.y-stick.oy:0;
  const distance=Math.hypot(sx,sy),reach=stick?.reach??30,deadZone=reach*.05;
  const magnitude=distance>deadZone?clamp((distance-deadZone)/(reach-deadZone),0,1)/distance:0;
  const kx=Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft'));
  const ky=Number(keys.has('s')||keys.has('arrowdown'))-Number(keys.has('w')||keys.has('arrowup'));
  let x=kx+sx*magnitude,y=ky+sy*magnitude;
  if(options.capture){
   const scale=127/Math.max(1,Math.hypot(x,y));x=Math.round(x*scale);y=Math.round(y*scale);
   options.capture(tick++,x,y);x/=127;y/=127;
  }
  locomotion(player,x,y,dt);
  }
  if(internal){const [x,y]=internal.input(tick-1);locomotion(enemy,x/127,y/127,dt);return;}
  if(instruction){
   moved+=Math.hypot(player.x-ox,player.y-oy);
   if(moved>=38){instruction=false;fireTutorial=true;signal('moved');}
   return;
  }
  if(preview){
   if(options.showcase){moveShowcase(dt);return;}
   const y=options.wallPreview?180+Math.sin(t*4.3)*84:180+Math.sin(t*1.2)*25;
   enemy.vy=(y-enemy.y)/dt;enemy.y=y;
   return;
  }
  if(lab){
   if(!lab.moving||lab.mode==='static')return;
   if(lab.mode==='mobile'){
    for(const u of rivals){
     const a=t*lab.move/100*(lab.route==='fast'?3:1)+u.index;
     const x=lab.route==='circle'?Math.cos(a)*68:lab.route==='random'?Math.sin(a*1.9)*72:0;
     const q=attackBySide[0].live.find(q=>dist(q,u)<115);
     const y=lab.route==='evade'&&q?(q.y<u.y?82:-82):lab.route==='random'?Math.cos(a*1.3)*74:Math.sin(a)*74;
     const px=clamp(u.startX+x,20,620),py=clamp(u.startY+y,20,340);
     u.vx=clamp((px-u.x)/dt,-230,230);u.vy=clamp((py-u.y)/dt,-230,230);
     u.x+=u.vx*dt;u.y+=u.vy*dt;
    }
    return;
   }
  }
  if(trial){
   for(const u of rivals)if(u.core.hp>0&&!rush(u,dt))moveTrialRival(u,dt);
   return;
  }
  if(rush(enemy,dt))return;
  if(isBoss&&!lab&&t<2){enemy.x=750-t*114;enemy.mode='入场';return;}
  const dx=player.x-enemy.x,dy=player.y-enemy.y,d=Math.max(1,Math.hypot(dx,dy));
  const armed=new Set(enemy.mods.filter(b=>weapons[b.id]||specs[b.id]?.damage).map(b=>b.family));
  const close=enemy.mods.some(b=>specs[b.id]?.group==="近战")||armed.has('melee')&&(level.number===4||(level.tactic==='sprint'||level.tactic==='hunter'&&d<122)||[8,28,29].includes(level.number)&&(d<129||!armed.has('shot')));
  const playerFamilies=player.mods.filter(b=>weapons[b.id]||specs[b.id]?.damage).map(b=>b.family);
  const heavy=player.speed<67,hasMelee=playerFamilies.includes('melee'),hasGun=playerFamilies.includes('shot');
  const range=arm.preferred(enemy)??(level.number===1?128:close?36:hasMelee&&d<193?198:armed.has('laser')?level.number===10?155:194:armed.has('summon')?210:armed.has('trap')?139:armed.has('shot')?(heavy?193:171):218);
  let approaching=clamp((d-range)/70,-.88,1),orbit=Math.sin(t*.7+level.number)>.05?.69:-.69;
  if(close)orbit=.28;
  if(!armed.size&&level.number!==1&&!isBoss){approaching=clamp((d-183)/57,-.45,.45);orbit=.32;}
  if(level.number===1)orbit=.16;
  if(level.tactic==='fort')orbit*=.66;
  if(level.number===3&&d<190)orbit=player.x<enemy.x?.38:-.62;
  if(level.number===2&&t<enemyFire)orbit*=1.18;
  enemy.mode=d>range+55?'接近':d<range-45?'撤退':'保持距离';
  const cycle=level.number>1&&!isBoss?(t+level.number*.41)%8.5:0;
  if(cycle>2.3&&cycle<5.6&&armed.size){approaching=clamp(approaching+.13,-1,1);enemy.mode='集中进攻';}
  else if(cycle>=5.6&&cycle<7.1&&armed.size){approaching-=.24;orbit*=1.12;enemy.mode='调整站位';}
  else if(cycle>=7.1&&armed.size){orbit*=1.17;enemy.mode='迂回';}
  const threat=traps.find(q=>!q.side&&dist(q,enemy)<50);
  const incoming=attackBySide[0].live.find(q=>dist(q,enemy)<70&&(enemy.x-q.x)*q.vx+(enemy.y-q.y)*q.vy>0);
  if(threat||incoming&&level.number>3){approaching=threat?-.9:0;orbit=1;enemy.mode='规避';}
  const laserReady=player.mods.find(b=>b.family==='laser'&&b.wind>0);
  if(laserReady&&level.number>8&&!close&&(!isBoss||phase===3&&level.number!==10)){
   const from=laserReady.chargeOrigin||xy(player,laserReady),angle=Math.atan2(enemy.y-from.y,enemy.x-from.x);
   if(Math.abs(difference(angle,laserReady.aim))<.30){orbit=difference(angle,laserReady.aim)>=0?1.23:-1.23;approaching*=.36;enemy.mode='横避激光';}
  }
  if(hasGun&&barriers.length&&t<enemyFire&&!close){
   const cover=barriers.find(w=>Math.hypot(w.x+w.w/2-enemy.x,w.y+w.h/2-enemy.y)<115);
   if(cover){orbit=enemy.y<cover.y+cover.h/2?-1:1;approaching*=.18;}
  }
  if(enemy.mods.some(q=>q.wind>0||q.release||q.active)){approaching*=.23;orbit*=.19;enemy.mode='瞄准';}
  if(armed.size&&enemy.core.hp<enemy.core.max*.25&&level.number>1&&level.number!==4&&!isBoss){approaching-=.23;enemy.mode='战术撤退';}
  if(!close&&level.number>3&&(t%7.2>5.6||t>30&&d>204)){approaching=Math.max(approaching,d>132?.55:0);orbit*=.28;}
  // Break a prolonged standoff by changing lane through the arena, without extra attacks.
  if(level.number>1&&t-(enemy.lastDamage||0)>7&&(!armed.size||isBoss)&&d<230){
   const lane=H*(.5+.32*Math.sin(t*.81));
   const route=Math.atan2(lane-enemy.y,W*(.5+.27*Math.cos(t*.65))-enemy.x)-Math.atan2(dy,dx);
   approaching=.94*Math.cos(route);orbit=.94*Math.sin(route);
  }
  if(close&&d>40&&d<130&&(enemy.dashReady||0)<t&&!enemy.dash){
   const a=Math.atan2(dy+player.vy*.23,dx+player.vx*.23);
   enemy.dash={a,at:t+.52,until:t+.83};enemy.dashReady=t+(level.tactic==='sprint'?2.45:3.2);
   visual('dash',enemy.x,enemy.y,'#ff856f',.52,{x:enemy.x+Math.cos(a)*68,y:enemy.y+Math.sin(a)*68});sfx('dashWarn');
  }
  const dash=enemy.dash;
  if(dash&&(!close||dash.until<t))enemy.dash=null;
  if(enemy.dash&&t<dash.at){approaching=0;orbit=0;enemy.vx=0;enemy.vy=0;}
  if(enemy.dash&&t>=dash.at){approaching=0;orbit=0;enemy.dashSpeed=2.15;}
  if(enemy.dashSpeed&&(!enemy.dash||t<dash.at))enemy.dashSpeed=1;
  if(!enemy.dash&&barriers.length&&!fitsAt(enemy,enemy.x+(dx/d*approaching-dy/d*orbit)*16,enemy.y+(dy/d*approaching+dx/d*orbit)*16)){
   orbit=enemy.y<H/2?1:-1;approaching*=.4;
  }
  locomotion(enemy,enemy.dashSpeed>1?Math.cos(dash.a):dx/d*approaching-dy/d*orbit,
   enemy.dashSpeed>1?Math.sin(dash.a):dy/d*approaching+dx/d*orbit,dt);
  let best=null;
  for(const e of enemy.mods){const p=xy(enemy,e);for(const q of near(p.x,p.y,17)){
   if(q.u!==player||Math.abs(p.x-q.x)>=20||Math.abs(p.y-q.y)>=20)continue;
   const d=dist(p,q);if(!best||d<best.d)best={p,q,d};
  }}
  if(best){
   const a=Math.atan2(enemy.y-player.y,enemy.x-player.x);
   tryMove(enemy,enemy.x+Math.cos(a)*55*dt,enemy.y+Math.sin(a)*55*dt);
   tryMove(player,player.x-Math.cos(a)*47*dt,player.y-Math.sin(a)*47*dt);
  }
 }
 function rush(u,dt){
  if(u.special!==2)return false;
  u.dashSpeed=1;if(!u.mods.some(b=>b.id==='orbit'&&b.hp>0))return false;
  const offset=t%6;
  if(offset<4.5)return false;
  if(!u.mark||t-u.mark>2){
   u.mark=t;u.direction=Math.atan2(player.y-u.y,player.x-u.x);
   visual('warning',u.x,u.y,'#f8bc5a',.50,{x:player.x,y:player.y});
  }
  u.dashSpeed=offset>=5&&offset<5.35?1.8:1;
  const step=u.dashSpeed>1&&dist(player,u)>tile*2?1:0;
  locomotion(u,step*Math.cos(u.direction),step*Math.sin(u.direction),dt);return true;
 }
 function moveTrialRival(u,dt){
  const spec=u.spec,dx=player.x-u.x,dy=player.y-u.y,d=Math.max(1,Math.hypot(dx,dy));
  const armed=u.mods.some(b=>weapons[b.id]||specs[b.id]?.damage);
  const supportUnit=spec.tactic==='escort',melee=spec.tactic==='rush'&&u.mods.some(b=>b.family==='melee');
  const range=arm.preferred(u)??(melee?spec.range:armed?spec.range:196);
  const sweep=(t+u.index*.8)%9,front=sweep>2&&sweep<5.5?.23:sweep>=6.3?-.19:0;
  let toward=clamp((d-range)/50,-.83,1)+front;
  let orbit=(Math.sin(t*.51+u.index*1.7)>=0?1:-1)*(melee?.26:spec.tactic==='zone'?.60:.72);
  if(trial.wave===1){toward=Math.max(.18,toward);orbit=.08;}
  if(u.mods.some(b=>b.wind>0||b.release||b.active)){toward*=.22;orbit*=.29;}
  if(trial.wave>4&&attackBySide[0].live.some(q=>dist(q,u)<43&&(u.x-q.x)*q.vx+(u.y-q.y)*q.vy>0)){
   orbit*=1.5;toward*=.15;
  }
  if(!spec.boss&&u.core.hp/u.core.max<.25&&!melee)toward-=.29;
  if(!melee&&!spec.boss&&(t+u.index)%7>5.65){toward=Math.max(toward,d>136?.52:0);orbit*=.33;}
  if(!armed){
   const route=Math.atan2(H/2-u.y,W/2-u.x)-Math.atan2(dy,dx);
   toward=.7*Math.cos(route);orbit=.7*Math.sin(route)+.24;
  }
  let sx=dx/d*toward-dy/d*orbit,sy=dy/d*toward+dx/d*orbit;
  for(const ally of rivals){
   if(ally===u||ally.core.hp<=0)continue;
   const apart=Math.max(1,dist(u,ally)),gap=(spec.boss?92:68)-apart;
   if(gap>0){sx+=(u.x-ally.x)/apart*gap*.035;sy+=(u.y-ally.y)/apart*gap*.035;}
  }
  if(u.x<48&&sx<0||u.x>W-48&&sx>0)sx*=.19;
  if(u.y<46&&sy<0||u.y>H-46&&sy>0)sy*=.19;
  if(spec.boss&&t<.7){u.x-=dt*38;return;}
  if(u.lunge&&u.lunge.end>t){sx=u.lunge.x;sy=u.lunge.y;u.dashSpeed=1.65;}else u.dashSpeed=1;
  locomotion(u,sx,sy,dt);
  if(supportUnit&&spec.heal&&t>u.nextHeal){
   u.nextHeal=t+2.7;
   const repair=u.mods.find(part=>part.id==='repair'&&part.mend>=6);
   if(repair){
    const ally=rivals.find(v=>v!==u&&v.core.hp>0&&dist(v,u)<=150&&v.core.hp<v.core.max-5);
    if(ally){ally.core.hp=Math.min(ally.core.max,ally.core.hp+6);repair.mend-=6;visual('arc',u.x,u.y,'#9cffbd',.36,ally,8);}
   }
  }
 }
 function trialSpecial(u){
  const spec=u.spec;
  if(!spec.skills.length||u.core.hp<=0)return;
  const stage=spec.boss?Math.min(spec.phases,1+Math.max(Math.floor((1-u.core.hp/u.core.max)*spec.phases),Math.floor(t/(spec.phases===5?19:24)))):1;
  if(stage>u.phase){
   u.phase=stage;phase=stage;u.skill=0;u.nextSkill=t+1.2;
   signal('trial-phase',stage);visual('wave',u.x,u.y,'#ffe098',.72,null,94);sfx('trialBoss');
   // Damaged armor panels vent outward while the core changes phase.
   const panel=u.mods.filter(b=>['heavy','steel'].includes(b.id)&&Math.abs(b.x)+Math.abs(b.y)===1)
    .find(b=>connected(u.mods.filter(other=>other!==b)).size===u.mods.length-1);
   if(panel)detach(u,panel,true);
  }
  if(t<u.nextSkill)return;
  const genesis=spec.id==='genesis';
  const skills=genesis?spec.skills.slice([0,2,5,8,10][stage-1],[2,5,8,10,12][stage-1]):spec.skills;
  const kind=skills[u.skill++%skills.length],lead=kind==='protocol'?.91:kind==='shift'?.50:.68;
  const armedFamily={sweep:'laser',swarm:'summon',split:'shot',chain:'shot',mirror:'shot',pierce:'shot'}[kind];
  const emitter=armedFamily?u.mods.find(b=>b.family===armedFamily):u.core;
  u.nextSkill=t+Math.max(2.2,(spec.boss?4.3:5.6)-stage*.29-Math.log2(1+trial.wave)/10);
  if(!emitter)return;
  if(spec.boss)u.nextFire=Math.max(u.nextFire,t+lead+.58);
  const p=xy(u,emitter),goal=kind==='pulse'?{x:u.x,y:u.y}:{x:clamp(player.x+player.vx*.24,22,W-22),y:clamp(player.y+player.vy*.24,22,H-22)};
  const a=Math.atan2(goal.y-p.y,goal.x-p.x),zone=['gravity','pulse','delay','overload','protocol','chain'].includes(kind);
  signal('trial-skill',{kind,lead,enemy:spec.id});sfx(kind==='sweep'?'charge':'trialBoss');
  if(!headless){
   const color=phaseColors[(stage-1)%5],count=kind==='mirror'||kind==='sweep'?5:kind==='split'||kind==='protocol'?10:kind==='shift'?1:3;
   if(zone)visual('warningZone',goal.x,goal.y,'#ffc581',lead,null,({gravity:68,pulse:55,delay:48,overload:70,protocol:85,chain:80})[kind]);
   if(!zone||kind==='protocol')for(let j=0;j<count;j++){
    const dir=a+(count===10?j*TAU/10:(j-(count-1)/2)*(kind==='sweep'?.26:.19));
    const d=kind==='sweep'?350:kind==='shift'?82:108;
    visual(kind==='shift'?'dash':'warning',p.x,p.y,j%2?color:'#f6bd79',lead,{x:p.x+Math.cos(dir)*d,y:p.y+Math.sin(dir)*d});
   }
   emitter.halo={kind,until:t+lead,color};
  }
  queue(lead,()=>{
   if(u.core.hp<=0)return;
   if(kind==='shift'){u.lunge={x:Math.cos(a),y:Math.sin(a),end:t+.35};return;}
   if(kind==='gravity'||kind==='delay'){hazard(kind==='gravity'?'gravity':'blast',goal,kind==='gravity'?.31:.85,48,emitter);return;}
   if(kind==='swarm'){for(let i=0;i<3;i++)summon(u,{x:p.x+(i-1)*17,y:p.y+(i-1)*14},i===0,emitter,.8);return;}
   if(kind==='chain'){
    const hits=near(goal.x,goal.y,80).filter(q=>!q.u.side&&dist(q,goal)<80).sort((a,b)=>dist(a,goal)-dist(b,goal)).slice(0,4);
    for(const [i,q] of hits.entries()){visual('arc',i?hits[i-1].x:p.x,i?hits[i-1].y:p.y,'#9ef5ff',.38,q);hurt(player,q.b,26*(1-i*.17),p);}
    return;
   }
   if(kind==='sweep'){
    for(let i=0;i<5;i++)queue(i*.10,()=>lineHit(u,{...emitter,chargeOrigin:p},a+(i-2)*.26,24),emitter);
    return;
   }
   if(zone){
    const radius=kind==='protocol'?85:kind==='overload'?70:55;
    const hits=near(goal.x,goal.y,radius).filter(q=>!q.u.side&&dist(q,goal)<radius).slice(0,12);
    for(const q of hits)hurt(player,q.b,(kind==='protocol'?98:57)/Math.sqrt(Math.max(1,hits.length)),goal);
    if(kind==='overload'&&dist(player,goal)<radius)player.energy=Math.max(0,player.energy-42);
    visual('wave',goal.x,goal.y,'#ffe1a8',.66,null,radius);burst(goal.x,goal.y,'#d2b2ff',24,108);
    if(kind!=='protocol')return;
   }
   const radial=kind==='split'||kind==='protocol',n=radial?10:kind==='mirror'?5:3;
   const mods=kind==='mirror'?[{id:'bounce',value:2}]:kind==='pierce'?[{id:'pierce',value:2}]:[];
   const source=kind==='split'?{...emitter,trialSplit:true}:emitter;
   for(let i=0;i<n;i++)projectile(1,p,radial?a+i*TAU/n:a+(i-(n-1)/2)*.19,radial?20:31,205,mods,undefined,true,source,u);
  },emitter);
 }
 function boss(dt){
  if(preview||!isBoss||t<2)return;
  const health=enemy.core.hp/enemy.core.max;
  const next=health<(chapter?.finale ? .35:.3)?3:health<(chapter?.finale ? .70:.65)?2:1;
  if(next>phase){
   phase=next;phaseClock=.85;phaseAction=0;
   if(level.palette)signal('chapter-boss-phase',{phase});
   visual('wave',enemy.x,enemy.y,'#ff885e',.9,null,80);burst(enemy.x,enemy.y,'#ff774e',28);sfx('charge');
   if(phase===3)for(const b of [...enemy.mods])if(['plain','steel','heavy'].includes(b.id)&&Math.abs(b.x)+Math.abs(b.y)===1&&b.x!==1){
    const rest=enemy.mods.filter(q=>q!==b);
    if(connected(rest).size===rest.length)detach(enemy,b);
   }
  }
  phaseClock-=dt;
  if(phaseClock>0)return;
  if(advanced){advancedBoss();return;}
  const target={x:player.x,y:player.y},action=phaseAction++;
  const laser=phase===1&&action%2===1||phase===3&&action%3===2;
  const radial=phase===3&&action%3!==2,pulse=radial&&action%3===1;
  const emitter=enemy.mods.find(b=>laser?b.family==='laser':phase===2?b.family==='trap'||b.family==='summon':b.family==='shot');
  const p=emitter&&!pulse?xy(enemy,emitter):{x:enemy.x,y:enemy.y};
  const a=Math.atan2(target.y-p.y,target.x-p.x);
  phaseClock=phase===1?3.45:phase===2?4.15:2.85;
  if(!emitter&&!pulse)return;
  const lead=laser?.86:.65;
  if(phase!==2){
   if(pulse)visual('warningZone',p.x,p.y,'#ff8365',lead,null,91);
   else if(laser)visual('warning',p.x,p.y,'#ff8365',lead,{x:p.x+Math.cos(a)*350,y:p.y+Math.sin(a)*350},11);
   else for(let j=0;j<(radial?13:7);j++){
    const angle=radial?a+j*TAU/13:a+(j-3)*.18;
    visual('warning',p.x,p.y,'#ff8365',lead,{x:p.x+Math.cos(angle)*104,y:p.y+Math.sin(angle)*104},4);
   }
  }
  sfx('bossWarn');
  if(phase===2&&enemy.mods.some(b=>b.family==='trap'))for(let j=-1;j<=1;j++)
   visual('wave',clamp(target.x+j*46,25,W-25),clamp(target.y+j*54,25,H-25),'#ff9c6e',lead,null,27);
  pending.push({at:t+lead,u:enemy,b:pulse?enemy.core:emitter,cast:()=>{
   if(laser){lineHit(enemy,{...emitter,chargeOrigin:p},a,phase===3?57:49);}
   else if(phase===2){
    if(enemy.mods.some(b=>b.family==='trap'))for(let j=-1;j<=1&&traps.filter(q=>q.side===1).length<12;j++)traps.push({x:clamp(target.x+j*46,25,W-25),y:clamp(target.y+j*54,25,H-25),side:1,life:7,age:0,id:'mine',mods:[],dmg:31});
    const launcher=enemy.mods.find(b=>b.family==='summon');
    if(launcher){summon(enemy,xy(enemy,launcher),false,launcher);if(action%2===1)summon(enemy,{x:p.x+12,y:p.y+14},false,launcher);}
    sfx('trap');
   }else if(radial&&action%3===1){
    const safe=a, radius=91;
    for(const q of near(p.x,p.y,radius)){
     const aim=Math.atan2(q.y-p.y,q.x-p.x),angle=Math.abs(Math.atan2(Math.sin(aim-safe),Math.cos(aim-safe)));
     if(q.u===player&&dist(q,p)<radius&&angle>.42)hurt(player,q.b,33,p);
    }
    visual('wave',p.x,p.y,'#ff906b',.43,null,radius);sfx('mine');
   }else{
    const count=radial?action%3===0?13:9:7;
    for(let j=0;j<count;j++){const angle=radial?a+j*TAU/count:a+(j-3)*.18;projectile(1,p,angle,phase===3?31:18,phase===3?182:205,[]);}
    sfx(radial?'cannon':'spread');
   }
  }});
 }
 function hazard(kind,p,delay=.86,radius=55,b=null){
  visual('warningZone',p.x,p.y,kind==='gravity'?'#d3a2ff':'#ffd690',delay,null,kind==='gravity'?radius+20:radius);
  sfx(level.tactic==='abyss'?'abyssWarn':'bossWarn');
  queue(delay,()=>{
   if(kind==='gravity'){
    if(dist(player,p)<radius+20){
     const d=Math.max(1,dist(player,p));player.pull={x:(p.x-player.x)/d*46,y:(p.y-player.y)/d*46,until:t+.54};
    }
    visual('pull',p.x,p.y,'#bb87ef',.55,p,radius);sfx('pull');
    hazard('blast',p,.58,radius,b);
   }else{
    const targets=near(p.x,p.y,radius).filter(q=>q.u===player&&dist(p,q)<radius);
    for(const q of targets)hurt(player,q.b,54/(1+targets.length*.38),p);
    visual('explosion',p.x,p.y,'#fcb276',.49,null,radius*.8);sfx('mine');
   }
  },b);
 }
 let nextElite=3;
 function territory(){
  for(const zone of stations)for(const u of units){
   if(dist(zone,u)<zone.r&&u.slow<.21){u.slow=.27;u.slowPower=Math.max(.18,Math.min(.32,u.slowPower||.23));}
  }
  if(preview||isBoss||!['gravity','abyss'].includes(level.tactic)||nextElite>t)return;
  const emitter=enemy.mods.find(b=>b.family==='trap');
  nextElite=t+(level.elite?5.8:6.7);
  if(emitter)hazard('gravity',{x:clamp(player.x+player.vx*.30,45,W-45),y:clamp(player.y+player.vy*.30,42,H-42)},.88,level.elite?57:47,emitter);
 }
 function advancedBoss(){
  const actions=level.localization?.phases?.map(phase=>phase.skills)??(level.number===20?
   [['fan','ricochet'],['well','summon','laser'],['fan','well','ricochet','laser','pulse']]:
   [['fan','laser','summon','pulse'],['well','laser','fan','summon','pulse'],['fan','well','laser','pulse','summon']]);
  const list=actions[phase-1],kind=list[phaseAction++%list.length];
  const family=kind==='laser'||kind==='cross'?'laser':kind==='summon'?'summon':kind==='well'||kind==='frost'?'trap':'shot';
  const emitter=kind==='pulse'?enemy.core:enemy.mods.find(b=>b.family===family)||
   (kind==='well'||kind==='frost'?enemy.mods.find(b=>b.family==='laser'):undefined);
  phaseClock=(kind==='well'?4.1:3.65)-(phase-1)*.41+(level.number===80&&kind==='summon'?.75:0);
  if(!emitter||enemy.energy<14)return;
  enemy.energy-=14;
  const p=xy(enemy,emitter),target={x:player.x,y:player.y},a=Math.atan2(target.y-p.y,target.x-p.x);
  const lead=chapter?.finale?(kind==='laser'||kind==='cross'?1.07:.89):kind==='laser'||kind==='cross'?.95:kind==='pulse'||kind==='frost'?.9:.78;
  if(!headless)emitter.halo={kind,until:t+lead,color:phaseColors[visualPhase]};
  if(level.palette)signal('chapter-boss-skill',{kind,lead});
  if(kind==='frost'){
   for(const offset of [-38,38]){
    const p={x:clamp(target.x+offset,40,W-40),y:target.y};
    visual('warningZone',p.x,p.y,'#9ce3ff',lead,null,52);
    queue(lead,()=>{
     if(dist(player,p)<52){player.slow=1.4;player.slowPower=Math.max(player.slowPower||0,.34);}
     visual('wave',p.x,p.y,'#9ce3ff',.62,null,42);
    },emitter);
   }
   sfx('charge');return;
  }
  if(kind==='well'){
   hazard('gravity',target,.91,phase===3?62:55,emitter);return;
  }
  if(kind==='laser'||kind==='cross'){
   const sweep=phase>1||level.number===30,angles=kind==='cross'?[a-.48,a+.48]:sweep?[a-.27,a,a+.27]:[a];
   angles.forEach((angle,i)=>{
    const delay=lead+i*.29;
    visual('warning',p.x,p.y,i===0?'#f8aaff':'#db85ec',delay,{x:p.x+Math.cos(angle)*350,y:p.y+Math.sin(angle)*350},11);
    queue(delay,()=>lineHit(enemy,{...emitter,chargeOrigin:p},angle,angles.length===1?58:23),emitter);
   });
   sfx('charge');return;
  }
  if(kind==='pulse'||kind==='summon')visual('warningZone',p.x,p.y,kind==='pulse'?'#ff9b73':'#a9ffb3',lead, null,kind==='pulse'?94:36);
  else for(let i=0;i<(kind==='ricochet'?5:9);i++){
   const angle=kind==='ricochet'?a+(i-2)*.18:a+(i-4)*.22;
   visual('warning',p.x,p.y,'#ff956f',lead,{x:p.x+Math.cos(angle)*108,y:p.y+Math.sin(angle)*108},4);
  }
  sfx(kind==='summon'?'spawn':'bossWarn');
  queue(lead,()=>{
   if(kind==='pulse'){
    const radius=94;
    for(const q of near(p.x,p.y,radius)){
     if(q.u===player&&dist(q,p)<radius)hurt(player,q.b,35,p);
    }
    visual('wave',p.x,p.y,'#ff9b73',.47,null,radius);sfx('mine');
   }else if(kind==='summon'){
    const amount=level.number===80?2:phase===3?3:2;
    for(let i=0;i<amount;i++)summon(enemy,{x:p.x+(i-1)*19,y:p.y+(i%2?18:-10)},false,emitter);
   }else{
    const count=kind==='ricochet'?5:9;
    for(let i=0;i<count;i++){
     const angle=a+(i-(count-1)/2)*(kind==='ricochet'?.18:.22);
     projectile(1,p,angle,(phase===3?24:19),207,kind==='ricochet'?[{id:'bounce',value:2}]:[],undefined,true,emitter);
    }
    sfx('spread');
   }
  },emitter);
 }
 function update(dt){
  if(ended){if(!resultSent)clearAttacks();finish-=dt;if(finish<=0&&!resultSent){resultSent=true;paused=true;sustain(null);options.result({audit,win,time:t,kills,hp:player.core.hp,enemyHp:enemy.core.hp,...(trial?{defeated,executed:[...executed],survivors:player.mods.map(b=>[b.uid,b.hp])}:{coreMax:player.core.max,blocksLeft:player.mods.filter(b=>b.hp>0).length})});}updateFx(dt*.55);return;}
  t+=dt;arm.reset();
  for(const u of units)if(u.core.hp>0&&u.devices.length)maintain(u,t,dt,u.side?null:audit,(...args)=>defend(u,...args),rivals);
  if(t-audit.last>2)audit.combo=0;
  if(lab){
   stats.tick(t,summons.filter(q=>!q.side).length);
   for(const u of rivals)if(u.regen&&t>=u.regen){
    u.regen=0;u.mods=structuredClone(u.original);u.core=u.mods.find(b=>b.id==='core');u.x=u.startX;u.y=u.startY;
    protection(u,u.spec.program);u.energy=100;u.slow=0;u.guarded=0;u.phase=1;u.skill=0;u.nextSkill=t+2.5;u.nextFire=t+.7;amplifierLinks(u);
    if(u.initLogic){u.initLogic();if(lab.attack)support(u,'begin');}
   }
   if(lab.hazard&&Math.floor(t)!==Math.floor(t-dt)&&Math.abs(player.x-320)<36)hurt(player,player.core,12,player);
  }
  if(!headless){
   prevCamX=camX;prevCamY=camY;
   for(const u of units){u.previousX=u.x;u.previousY=u.y;}
  }
  if(!trial)index();
  movement(dt);index();
  if(!headless&&!settings.reducedMotion&&(settings.follow||settings.dynamic||settings.zoom)){
   prevZoom=zoom;
   const opponent=opposing(0,player),separation=dist(player,opponent);
   const desired=settings.zoom?1+clamp((300-separation)/1800,0,.105):1.075;
   zoom+=(desired-zoom)*.035;
   const shift=(v,n)=>Math.sign(v)*clamp((Math.abs(v)-n*.12)*.16,0,n*.5*(1-1/zoom));
   const frame=k=>settings.dynamic?player[k]*.69+opponent[k]*.31:settings.follow?player[k]:k==='x'?W/2:H/2;
   camX+=(shift(frame('x')-W/2,W)-camX)*.085;
   camY+=(shift(frame('y')-H/2,H)-camY)*.085;
  }
  if(!lab||lab.attack)for(const cpu of rivals){
   if(!cpu.logicEvents)continue;
   if(!cpu.core.hp)continue;
   if(!startedLogic)support(cpu,'begin');
   cpu.execute.tick(t,(event,ctx,mods)=>{
    if(ctx.candidates)applySupport(cpu,event,mods);
    else if(deferred.length<96&&ctx.source&&cpu.mods.includes(ctx.source))deferred.push({event,source:ctx.source,mods});
   });
  }
  if(!startedLogic){startedLogic=true;support(player,'begin');}
  execute.tick(t,(event,ctx,mods)=>{
   if(ctx.candidates)applySupport(player,event,mods);
   else if(deferred.length<96&&ctx.source&&player.mods.includes(ctx.source))deferred.push({event,source:ctx.source,mods});
  });
  if(trial){
   if(tick>=options.maxTicks){ended=true;finish=.5;win=false;signal('resolved',false);return;}
   if(!lab||lab.attack)for(const u of rivals)if(!lab||u.core.hp>0)trialSpecial(u);
  }else if(!internal&&(!lab||lab.attack&&enemy.core.hp>0)){if(!lab)territory();boss(dt);}
  for(let i=pending.length-1;i>=0;i--){const p=pending[i];if(p.at<=t){pending.splice(i,1);if(!ended&&(!p.b||p.b.hp>0))p.cast();}}
  if(ended){clearAttacks();return;}
  for(const u of units){
   if((trial||lab||arenaStats)&&u.core.hp<=0)continue;
   const pilot=!u.side||!!internal;
   const other=opposing(u.side,u);
   const charge=trial&&!u.side?22+Math.min(trial.defense?80:36,u.mods.length*(trial.defense?.95:.24)):22;
   u.energy=Math.min(100,u.energy+dt*charge);u.slow=Math.max(0,u.slow-dt);
   if((!u.side||u.logicEvents&&(!lab||lab.attack))&&u.mods.some(b=>b.family==='support')){
    const rangeNow=dist(u,other)<180;
    if(rangeNow&&!u.supportRange)support(u,'range',{inRange:true});
    u.supportRange=rangeNow;
   }
   const priority=pilot&&u.mods.find(b=>b.hp>0&&b.inRange&&b.cool<=0&&b.wind<=0&&['beam','charge','cannon','drone'].includes(b.id));
   const order=[...u.mods];
   if(priority){order.splice(order.indexOf(priority),1);order.unshift(priority);}
   for(const b of order){
    if(ended){clearAttacks();return;}
    b.cool-=dt;b.flash-=dt;b.recoil-=dt;b.door=(b.door||0)-dt;
    const p=xy(u,b);
    if(b.hp<=0)continue;
    if((options.showcase&&!options.guardDemo||lab&&!lab.attack)&&u.side)continue;
    if(specs[b.id]){if(!instruction)arm.tick(u,b,p,dt);continue;}
    if(b.wind>0){
     const tracking=b.rules?.find(r=>r.id==='seek');
     const from=b.chargeOrigin||p,aim=Math.atan2(other.y-from.y,other.x-from.x),sweep=pilot?.26:(level.number===6||level.elite)?.42:0;
     if((tracking||sweep)&&(pilot||b.wind>.28)){
      const max=dt*(tracking?tracking.value*.021:sweep);
      b.aim+=clamp(difference(aim,b.aim),-max,max);
      if(tracking&&Math.floor(t*10)!==Math.floor((t-dt)*10))note(u.side,'seek',from.x,from.y);
     }
     b.wind-=dt;
     if(b.wind<=0){lineHit(u,b,b.aim,weapons[b.id][1]*power(b));if(!headless)setTimeout(()=>{if(!disposed)sfx('laserEnd');},180);}
     continue;
    }
    if(b.id==='repair'&&b.cool<=0&&u.energy>=8&&b.mend>0){
     const target=u.mods.filter(q=>q.hp<q.max).sort((a,b)=>a.hp/a.max-b.hp/b.max)[0];
     if(target){const recovery=Math.min(9,b.mend,target.max-target.hp);target.hp+=recovery;b.mend-=recovery;const q=xy(u,target);burst(q.x,q.y,'#91f5a3');b.cool=1.25;u.energy-=8;}
    }
    if(!weapons[b.id])continue;
    if(trial&&(b.cool>.025||u.energy<attackCost(b.id)||u.side&&u.nextFire>t))continue;
    const group=blocks[b.id].group;
    const range=group==='近战'?weapons[b.id][2]+8:group==='陷阱'?164:group==='召唤'?252:group==='激光'?310:245;
    const decoy=!pilot&&['shot','laser'].includes(b.family)?summons.find(q=>q.side!==u.side&&q.hp>0&&dist(p,q)<Math.min(114,range)):null;
    const directional=pilot&&['shot','laser','melee'].includes(b.family);
    const open=q=>{
     if(!directional)return true;
     if(barriers.length){const d=dist(p,q);if(d&&wallRay(p.x,p.y,(q.x-p.x)/d,(q.y-p.y)/d,barriers,d))return false;}
     const a=Math.atan2(q.y-p.y,q.x-p.x);
     if(Math.abs(difference(a,(b.rot||0)*Math.PI/2))>Math.PI*.84)return false;
     return muzzleDistance(u,b,p,a)>dist(p,q);
    };
    let target;
    if(b.track?.hp>0&&t<b.hold){
     const pos=xy(b.trackUnit,b.track);
     if(dist(p,pos)<=range&&open(pos))target={...pos,b:b.track,u:b.trackUnit,unit:b.trackUnit};
    }
    if(!target&&trial){
     let best=Infinity;
     if(decoy&&b.family==='shot')target=decoy;
     else for(const entry of indexed[1-u.side]){
      if(entry.b.hp<=0||Math.abs(entry.x-p.x)>range||Math.abs(entry.y-p.y)>range)continue;
      const d=dist(p,entry);
      const aim=d-(u.side?(entry.b.id==='core'?22:weapons[entry.b.id]?12:0)+(entry.b.hp/entry.b.max<.48?9:0):0);
      if(aim>=best||d>range||!open(entry))continue;
      best=aim;target=entry;
     }
    }else if(!target){
     let best=Infinity;
     if(decoy&&b.family==='shot'&&open(decoy))target=decoy;
     else for(const q of indexed[1-u.side]){
      if(q.b.hp<=0)continue;
      const d=dist(p,q);if(d>range)continue;
      const score=d-(u.side&&advanced?((q.b.id==='core'?22:weapons[q.b.id]?12:0)+(q.b.hp/q.b.max<.48?9:0)):0);
      if(score<best&&open(q)){best=score;target=q;}
     }


    }
    latestTarget(b,target);
    if(target&&!b.inRange&&pilot)support(u,'range',{inRange:true,distance:dist(p,target)});
    b.inRange=!!target;
    const ready=u.energy>=attackCost(b.id)&&!(priority&&priority!==b&&priority.cool<=0&&u.energy<attackCost(priority.id))&&(internal||!u.side||!instruction&&
     (trial?t>.75&&t>=u.nextFire: t>1.1&&(preview||!isBoss&&t>=enemyFire)));
    if(!ready||ended)continue;
    if(!target){
     if(pilot&&b.cool<=0&&group==='陷阱')fire(u,b,Math.atan2(other.y-p.y,other.x-p.x));
     continue;
    }
    const lead=target.u||other,anticipate=pilot&&b.family==='shot'?Math.min(.46,dist(p,target)/(weapons[b.id][2]||300)*.72):.12;
    const a=Math.atan2(target.y+lead.vy*anticipate-p.y,target.x+lead.vx*anticipate-p.x);
    b.aim=a;
    if(b.cool<=0){
     if(u.side&&!internal&&(group==='近战'||level.number===1||b.id==='cannon')&&!b.warn){
      b.warn=true;b.cool=group==='近战'?.34:b.id==='cannon'?.42:.31;
      visual('warning',p.x,p.y,'#ff8365',b.cool,{x:p.x+Math.cos(a)*range,y:p.y+Math.sin(a)*range});
     }else{
      b.warn=false;fire(u,b,a);
      if(!u.side&&fireTutorial){fireTutorial=false;signal('auto-attack');}
      if(u.side&&!internal){
       b.cool*=trial?(trial.wave===1?2.1:1.34):level.number===1?6:level.number===2?2.7:1.55;
       const rhythm=enemy.mode==='集中进攻'?.9:enemy.mode==='调整站位'?1.27:1;
       if(trial)u.nextFire=t+Math.max(.34,u.spec.cadence/(1+Math.log2(1+trial.wave)*.052));
       else enemyFire=t+cadence*rhythm;
      }
     }
    }
   }
  }
  const fields=[];
  for(const v of units)for(const b of v.devices)if(b.id==='disruptor'&&b.hp>0&&b.hot)fields.push({...xy(v,b),side:v.side,b});
  for(let side=0;side<2;side++){
   const pool=attackBySide[side];
   for(let i=pool.live.length-1;i>=0;i--){
    const q=pool.live[i];q.age+=dt;q.life-=dt;
    const who=q.owner;
    let slowed=false;
    for(const field of fields)if(field.side!==side&&field.b.hp>0&&dist(q,field)<=3.5*tile){slowed=true;break;}
    arm.fly(q,slowed?dt*.75:dt);
    if(q.life<=0){finishAttack(who,q.source,q);pool.remove(i);continue;}
    if(q.hold>t)continue;
    const seek=q.mods.find(r=>r.id==='seek'),accel=q.mods.find(r=>r.id==='accelerate');
    if(seek&&q.age<1.7){
     const other=opposing(side,q);
     const a=Math.atan2(q.vy,q.vx),ta=Math.atan2(other.y-q.y,other.x-q.x),delta=Math.atan2(Math.sin(ta-a),Math.cos(ta-a)),s=Math.hypot(q.vx,q.vy);
     const next=a+clamp(delta,-dt*seek.value*.065,dt*seek.value*.065);q.vx=Math.cos(next)*s;q.vy=Math.sin(next)*s;
     if(Math.abs(delta)>.2&&Math.floor(q.age*12)!==Math.floor((q.age-dt)*12)){note(side,'seek',q.x,q.y);if(!side)linkRule(q.chain,'seek');}
    }
    if(accel&&Math.hypot(q.vx,q.vy)<465){q.vx*=1+dt*accel.value*.025;q.vy*=1+dt*accel.value*.025;if(Math.floor(q.age*5)!==Math.floor((q.age-dt)*5))note(side,'accelerate',q.x,q.y);}
    const speed=Math.hypot(q.vx,q.vy),ux=q.vx/Math.max(1,speed),uy=q.vy/Math.max(1,speed);
    const travel=dt*(slowed?.8:1);const face=wallRay(q.x,q.y,ux,uy,barriers,speed*travel);
    if(face){q.x+=ux*Math.max(0,face.distance-.05);q.y+=uy*Math.max(0,face.distance-.05);}
    else {q.x+=q.vx*travel;q.y+=q.vy*travel;}
    if(face||q.x<5||q.x>W-5||q.y<5||q.y>H-5){
     const wall=q.source.family==='shot'?commands(who,'wall',q.source,{bounced:q.bounced}).find(r=>r.id==='bounce'&&q.bounced<r.value):null;
     if(q.bounced<3&&(q.bounces>0||wall||face?.wall.reflect&&q.bounced<1)){
      if(face?.xAxis||q.x<5||q.x>W-5)q.vx*=-1;
      if(face&&!face.xAxis||q.y<5||q.y>H-5)q.vy*=-1;
      q.x=clamp(q.x,5,W-5);q.y=clamp(q.y,5,H-5);q.hold=t+(wall?.after||0);q.bounces=Math.max(0,q.bounces-1);q.bounced++;note(side,'bounce',q.x,q.y);
     }else{finishAttack(who,q.source,q);pool.remove(i);continue;}
    }
    const guard=summons.find(s=>s.side!==side&&s.hp>0&&dist(s,q)<(s.guard?16:7))||traps.find(s=>s.advanced&&s.side!==side&&s.hp>0&&dist(s,q)<7);
    if(guard){const damage=Math.min(q.dmg,q.chain.budget);q.chain.budget-=damage;guard.hp-=damage;if(options.showcase&&options.guardDemo&&guard.guard)signal('guard-sample',damage);finishAttack(who,q.source,q);burst(q.x,q.y,'#89f9c5',6);pool.remove(i);continue;}
    const hit=near(q.x,q.y,13).find(p=>p.u.side!==side&&p.b.hp>0&&!q.hit.has(p.b)&&Math.abs(p.x-q.x)<tile*.48&&Math.abs(p.y-q.y)<tile*.48);
    if(!hit)continue;
    q.hit.add(hit.b);
    const facts={bounced:q.bounced,distance:dist(who,hit)},other=hit.u;
    const mods=q.source.generated?[]:[...hits(who,q.source.family==='summon'?'summonHit':'hit',q.source,facts),...(q.pierce<=0?commands(who,'end',q.source,facts):[]),...(q.source.trialSplit?[{id:'split',value:2}]:[])];
    const hasBudgetRule=q.pierce>0||mods.some(r=>['split','blast','chain'].includes(r.id));
    const impact=Math.min(q.chain.budget,hasBudgetRule?q.dmg*.64:q.dmg);
    q.chain.budget-=impact;
    hurt(other,hit.b,impact,q);
    if(ended){clearAttacks();return;}
    if(q.source.disrupt){other.slow=Math.max(other.slow,.64);other.slowPower=Math.max(other.slowPower||0,.24);}
    if(impact>0)onHit(side,mods,hit.b,other,{x:q.x,y:q.y},q.dmg,q);
    if(ended){clearAttacks();return;}
    if(arm.projectileHit(q,hit,impact))continue;
    if(q.pierce>0&&q.chain.budget>0){q.pierce--;q.dmg*=.54;note(side,'pierce',q.x,q.y,{x:q.x+q.vx*.045,y:q.y+q.vy*.045});}
    else pool.remove(i);
   }
  }
  if(ended){clearAttacks();return;}
  for(let i=traps.length-1;i>=0;i--){
   const q=traps[i];q.age+=dt;q.life-=dt;
   if(q.advanced){if(!arm.pet(q,dt))traps.splice(i,1);continue;}
   const u=q.owner||units[q.side],radius=q.radius||(q.id==='mine'?31:37),source=q.source||{family:'trap'};
   const hit=q.age>.25&&near(q.x,q.y,radius).filter(p=>p.u.side!==q.side&&p.b.hp>0&&dist(p,q)<radius).sort((a,b)=>dist(a,q)-dist(b,q));
   if(hit?.length){
    const mods=q.fragment?[]:[...hits(u,'trapped',source),...commands(u,'end',source)];
    const impact=mods.some(r=>['blast','chain','split'].includes(r.id))?q.dmg*.64:q.dmg;
    traps.splice(i,1);
    for(const p of hit){hurt(p.u,p.b,impact/hit.length,q);if(q.id==='snare'){p.u.slow=2.7;p.u.slowPower=.47;}}
    if(!ended)onHit(q.side,mods,hit[0].b,hit[0].u,q,q.dmg,{source,owner:u,origin:q,chain:{splits:0,budget:q.dmg-impact}},q.dmg-impact);
    visual(q.id==='mine'?'explosion':'wave',q.x,q.y,q.id==='mine'?'#ff9a53':'#76edff',.55,null,radius);
    burst(q.x,q.y,tint(q.side,source)?.color||'#ffab62',24,122);sfx('mine');
   }else if(q.life<=0){finishAttack(u,source,q);traps.splice(i,1);}
   if(ended){clearAttacks();return;}
  }
  for(let i=summons.length-1;i>=0;i--){
   const q=summons[i];q.age+=dt;q.life-=dt;q.cool-=dt;
   if(q.advanced){if(!arm.pet(q,dt))summonsPool.remove(i);continue;}
   const u=q.owner||units[q.side],target=q.guard?u:opposing(q.side,q),distTo=dist(q,target);
   if(q.life<=0||q.hp<=0){
    if(q.hp<=0&&!q.source.generated){
     const victim=near(q.x,q.y,32).find(hit=>hit.u!==u&&hit.b.hp>0&&dist(hit,q)<32);
     if(victim)onHit(q.side,commands(u,'summonLost',q.source),null,victim.u,q,10*q.strength,null,10*q.strength);
    }
    burst(q.x,q.y,'#7af0ab',9);summonsPool.remove(i);continue;
   }
   const follow=q.mods.find(r=>r.id==='seek')?.value||0;
   const boost=q.mods.find(r=>r.id==='accelerate')?.value||0;
   const a=Math.atan2(target.y-q.y,target.x-q.x),orbit=q.flank*(distTo>85?.53:.96);
   const direction=distTo>(q.guard?36:72)?1:-.30,heading=a+orbit;
   const speed=61*(1+boost/100),blend=Math.min(1,dt*(4+follow*.13));
   q.vx+=(Math.cos(heading)*speed*direction-q.vx)*blend;q.vy+=(Math.sin(heading)*speed*direction-q.vy)*blend;
   q.x=clamp(q.x+q.vx*dt,7,W-7);q.y=clamp(q.y+q.vy*dt,7,H-7);
   if(boost&&q.age%0.14<dt)burst(q.x,q.y,'#fed774',2,18);
   if(!q.guard&&q.age>.3&&q.cool<=0&&distTo<195){q.cool=.88;projectile(q.side,q,a,11*q.strength,205,[],undefined,false,q.source,u);}
  }
  updateFx(dt);
 }
 function updateFx(dt){
  for(let i=particle.live.length-1;i>=0;i--){
   const p=particle.live[i];p.life-=dt;if(p.life<=0){particle.remove(i);continue;}p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=.96;p.vy*=.96;
  }
  for(let i=effects.length-1;i>=0;i--){effects[i].life-=dt;if(effects[i].life<=0)fxPool.remove(i);}
  for(let i=debris.length-1;i>=0;i--){const p=debris[i];if(p.wait>0){p.wait-=dt;continue;}p.life-=dt;if(p.life<=0){debrisPool.remove(i);continue;}p.x+=p.vx*dt;p.y+=p.vy*dt;p.a+=p.spin*dt;}
 }
 const card=!headless&&preview&&options.showcase&&!lab&&!trial&&level.number===11&&!barriers.length&&profile===qualityProfile('medium');
 const shared=card&&cardFloor;
 const terrain=headless?null:shared||document.createElement('canvas');
 if(terrain&&!shared){terrain.width=W;terrain.height=H;}
 const floor=terrain?.getContext('2d');if(floor)floor.imageSmoothingEnabled=false;
 let terrainReady=!!shared;
 const bossId=bossIndex(level),atlas=!headless&&bossId?image('rebirth/bosses/'+bossId,'high'):null;
 const world=!headless&&createWorld(level,lab,image,settings,profile);
 let scene=null,ambienceAt=3,visualPhase=0,lastPaint=-Infinity;
 const cinematic=(kind,parts)=>ceremony(canvas,level,world,terrain,atlas,parts,bossId,kind,settings,profile,image);
 function drawFloor(){terrainReady=world.paint(floor,barriers);if(terrainReady&&card)cardFloor=terrain;}
 function effect(e){
  const age=1-e.life/e.max;ctx.globalAlpha=clamp(e.life/e.max*1.8,0,1);
  if(e.kind==='label'){
   ctx.font='bold 12px sans-serif';ctx.textAlign='center';
   const y=Math.max(12,Math.round(e.y-16-age*19));
   const label=display(e.label);
   ctx.fillStyle='#0d1724';ctx.fillText(label,Math.round(e.x)+1,y+1);
   ctx.fillStyle=e.color;ctx.fillText(label,Math.round(e.x),y);ctx.textAlign='start';
  }else if(e.kind==='laser'||e.kind==='warning'||e.kind==='arc'||e.kind==='dash'){
   const d=Math.hypot(e.to.x-e.x,e.to.y-e.y),dx=(e.to.x-e.x)/Math.max(1,d),dy=(e.to.y-e.y)/Math.max(1,d);
   if(e.kind==='laser'){
    const width=Math.max(2,e.r*(1-age*.77));
    plasma(ctx,e,e.to,width,e.color,settings.reducedMotion?0:t,age);
    if(settings.weaponFX!==false)effectFrame(ctx,image,'impact',age,e.to.x,e.to.y,Math.max(12,width*3.8));
   }else if(e.kind==='dash'){
    ctx.fillStyle=e.color;
    for(let i=11;i<d;i+=15)for(let j=-4;j<=4;j+=2){
     const k=i-Math.abs(j);ctx.fillRect(Math.round(e.x+dx*k-dy*j),Math.round(e.y+dy*k+dx*j),3,2);
    }
   }else{
    ctx.fillStyle=e.color;
    if(e.kind==='warning')ctx.globalAlpha*=.32+.68*age;
    for(let i=0;i<d;i+=e.kind==='arc'?4:9){const offset=e.kind==='arc'?((i*7)%5)-2:0;ctx.fillRect(Math.round(e.x+dx*i-dy*offset),Math.round(e.y+dy*i+dx*offset),3,2);}
   }
  }else if(e.kind==='warningZone'||e.kind==='pull'){
   ctx.fillStyle=e.color;ctx.globalAlpha*=e.kind==='warningZone'?.55+.45*Math.sin(t*19)**2:1;
   for(let i=0;i<32;i++){
    const a=i*TAU/32+t*(e.kind==='pull'?2:0),r=e.kind==='pull'?e.r*(1-age*.84):e.r;
    ctx.fillRect(Math.round(e.x+Math.cos(a)*r),Math.round(e.y+Math.sin(a)*r),i%4===0?4:2,2);
   }
  }else if(e.kind==='station-impact'){
   effectFrame(ctx,image,'impact',age,e.x,e.y,Math.round(e.r*1.38));
  }else if(e.kind==='shield-fracture'){
   effectFrame(ctx,image,'fracture',age,e.x,e.y,Math.ceil(e.r*2.2));
  }else if(e.kind==='muzzle'){
   const angle=Math.atan2(e.to.y,e.to.x);
   effectFrame(ctx,image,'muzzle',age,e.x+Math.cos(angle)*4,e.y+Math.sin(angle)*4,e.r*2.5,angle);
  }else if(e.kind==='explosion'){
   if(!settings.reducedMotion&&age<.53){
    const n=e.r>32?36:18,edge=e.r*Math.sqrt(age*1.8);
    for(let j=0;j<n;j++){
     const a=TAU*j/n,d=edge*(j%2?.87:1);
     ctx.fillStyle=j%3?'#ffbf67':'#fff3d5';
     ctx.fillRect(Math.round(e.x+Math.cos(a)*d),Math.round(e.y+Math.sin(a)*d),j%3?2:3,2);
    }
   }
   effectFrame(ctx,image,e.r>=50?'collapse':'burst',age,e.x,e.y,e.r*1.95);
  }else if(e.kind==='wave'&&e.color==='#7ff7a8'){
   effectFrame(ctx,image,'summon',age,e.x,e.y,e.r*2.28);
  }else if(e.kind==='slash'){
   effectFrame(ctx,image,'arc',age,e.x,e.y,e.r*2.1);
  }else{
   const r=age*e.r+3;
   for(let i=0;i<24;i++){
    const a=i*TAU/24+(e.kind==='slash'?t*5:0);
    const step=e.kind==='explosion'?Math.sin(i*9.2)*4:0;
    ctx.fillStyle=e.kind==='explosion'&&i%3===0?'#fff2ba':e.color;
    ctx.fillRect(Math.round(e.x+Math.cos(a)*(r+step)),Math.round(e.y+Math.sin(a)*(r+step)),e.kind==='explosion'?5:2,e.kind==='explosion'?4:2);
   }
  }
  ctx.globalAlpha=1;
 }
 let lastHudTick=-1;
 function sustain(unit){
  if(!preview&&!headless&&!options.showcase&&!options.silentScore)syncSustains(unit);
 }
 function render(){
  sustain(paused||ended?null:player);
  const alpha=clamp(acc*60,0,1);
  const blend=(prev,now)=>prev==null?now:prev+(now-prev)*alpha;
  if(!terrainReady)drawFloor();
  if(options.showcase){ctx.save();ctx.translate(320,180);const zoom=Math.min(3,23/(options.showcase+4));ctx.scale(zoom,zoom);ctx.translate(-320,-180);}
  if(!options.showcase){
   ctx.save();
   if(!settings.reducedMotion&&(settings.follow||settings.dynamic||settings.zoom)){
    const scale=blend(prevZoom,zoom);
    ctx.translate(W/2,H/2);ctx.scale(scale,scale);ctx.translate(-W/2-blend(prevCamX,camX),-H/2-blend(prevCamY,camY));
   }
  }
  ctx.drawImage(terrain,0,0);
  const nextPhase=bossId===10?(chapter?.finale?(phase-1)*2:band(enemy.core.hp/enemy.core.max)):Math.min(4,(enemy.phase||phase)-1);
  if(bossId&&nextPhase!==visualPhase){
   visualPhase=nextPhase;
   if(!preview&&!options.showcase){worldSound('phase',bossId);if(bossId===10&&!lab){scoreStage(visualPhase+1);if(!chapter?.finale)options.event?.('world-phase',{phase:visualPhase+1});}}
  }
  world.animate(ctx,t,visualPhase);
  if(!preview&&!options.showcase&&t>=ambienceAt){
   const region=({12:3,13:4,14:6,18:3,19:4})[world.z]??world.z;
   if(region>=3&&region<=6)playEffect(63+region);ambienceAt=t+9;
  }
  let lightCount=0;
  if(bossId&&enemy.core.hp>0){
   ctx.fillStyle=phaseColors[visualPhase];
   for(let i=0;i<bossId%5+3;i++){ctx.fillRect(222+i*5,5,3,i%2?5:3);ctx.fillRect(415-i*5,5,3,i%2?5:3);}
   ctx.fillStyle='#071220';ctx.fillRect(243,4,154,5);
   ctx.fillStyle=phaseColors[visualPhase];ctx.fillRect(245,5,Math.round(150*enemy.core.hp/enemy.core.max),3);
  }
  ctx.save();
  if(tremor&&shakeUntil>t&&(!heavyShock||settings.blastShake))ctx.translate(Math.round(Math.sin(t*160)*tremor),Math.round(Math.cos(t*176)*tremor*.75));
  if(trial&&!lab)paintTrialSignals(ctx,trial,t,W,H);
  for(const zone of stations){
   ctx.fillStyle='#9dd8ff77';
   for(let i=0;i<23;i++){const a=i*TAU/23;const r=zone.r*(.57+.42*((i*23+Math.floor(t*17))%13)/13);
    ctx.fillRect(Math.round(zone.x+Math.cos(a)*r),Math.round(zone.y+Math.sin(a)*r),i%4===0?3:2,2);}
  }
  for(const q of traps){
   if(q.side&&q.radius&&q.age>.25){
    ctx.fillStyle=q.age%.75<.4?'#cf99596b':'#c2905550';
    for(let j=0;j<16;j++){
     const a=j*TAU/16;ctx.fillRect(Math.round(q.x+Math.cos(a)*q.radius),Math.round(q.y+Math.sin(a)*q.radius),2,2);
    }
   }
   if(q.advanced)paintPet(ctx,q,specs[q.id],t,tile);
   const s=Math.min(15,4+q.age*39);
   sprite(ctx,q.id,q.x,q.y,s,t,0,0,tint(q.side,q.source)?.id);ctx.fillStyle=q.age%.6<.3?'#ff946b':'#51474c';ctx.fillRect(q.x-1,q.y-1,3,3);
  }
  for(const u of units){
   const center={x:blend(u.previousX,u.x),y:blend(u.previousY,u.y),tile:u.tile};
   const occupied=new Set(u.mods.map(m=>m.x+','+m.y));
   for(const b of u.mods){
    const p=xy(center,b);
    const shake=!settings.reducedMotion&&settings.flash!==0&&b.flash>0&&b.hp/b.max<.67?Math.round(Math.sin(t*228)*1.5):0;
    p.x+=shake;
    ctx.fillStyle='#070d13a8';ctx.fillRect(p.x-9,p.y-7,21,22);
    if(b.id==='core'&&u.side&&isBoss){ctx.strokeStyle=phase===3?'#ff9a70':'#9a4a47';ctx.strokeRect(p.x-15.5,p.y-15.5,31,31);}
    const ratio=b.hp/b.max,damage=ratio<=.25?3:ratio<=.50?2:ratio<=.75?1:0;
    const a=specs[b.id]&&b.id!=='amplifier'||['shot','rapid','spread','cannon'].includes(b.id)?b.aim:b.id==='blade'?Math.floor(t*15)%16*TAU/16:b.rot*Math.PI/2;
    const kick=Math.max(0,b.recoil)*21;
    
    const bossSkin=(level.number===30||level.skin)&&u.side?(b.id==='core'&&isBoss?'sovereign-core':skinById['origin-'+b.id]?.id||skinById['void-'+b.id]?.id):null;
    const special=trial&&b===u.core&&(u.spec?.boss||u.spec?.elite)?image('rebirth/bosses/trial-'+(u.spec.boss?u.spec.id:'elite')):null;
    if(b===u.core&&u.side&&chapter?.finale&&image('rebirth/bosses/genesis')?.naturalWidth){
     draw(ctx,image('rebirth/bosses/genesis'),Math.round(p.x-tile/2),Math.round(p.y-tile/2),tile,tile);
     nodes(ctx,p.x,p.y,8,tile*.41,t,phaseColors[visualPhase],2);
    }else if(u.side&&atlas?.naturalWidth)bossBlock(ctx,atlas,b,p.x-Math.cos(a)*kick,p.y-Math.sin(a)*kick,tile,t,visualPhase,damage,a);
    else if(special?.complete&&special.naturalWidth)draw(ctx,special,Math.round(p.x-tile/2),Math.round(p.y-tile/2),tile,tile);
    else sprite(ctx,b.id==='core'&&u.side?'enemy':b.id,p.x-Math.cos(a)*kick,p.y-Math.sin(a)*kick,tile,t,damage,a,bossSkin||skinFor(u.side,b.id)?.id,settings,!!(b.recoil>0||b.active||b.wind>0));
    hullCouplers(ctx,p.x,p.y,tile,b,occupied,u.side);
    const tier=b.hp/b.max<=.25?3:damage;
    if(tier){
     const left=Math.round(p.x-Math.cos(a)*kick-tile/2),top=Math.round(p.y-Math.sin(a)*kick-tile/2);
     if(u.side&&(atlas?.naturalWidth||special?.naturalWidth))draw(ctx,image('rebirth/effects/wear'),tier*64,0,64,64,left,top,tile,tile);
     if(tier===3&&settings.weaponFX!==false&&(t*9+b.x*3-b.y)%8<1){
      ctx.fillStyle=u.side?'#ffc2a0':'#a5f5e9';ctx.fillRect(left+2,top+tile-5,2,2);
     }
    }
    paintDefense(ctx,b,p,t,tile,u,xy);
    moduleMotion(ctx,b,p,t,tile,u,bossSkin||skinFor(u.side,b.id)?.id,settings);
    if(settings.lighting!==false&&b.recoil>0&&lightCount++<profile.lights){
     nodes(ctx,p.x+Math.cos(a)*tile/2,p.y+Math.sin(a)*tile/2,6,3,t*3,'#ffdf94',2);
    }
    if(trial&&b===u.core&&(u.spec?.elite||u.spec?.boss)){
     const ink=u.spec.boss?'#f4d17d':'#cda3fd',side=Math.round(tile*.57);
     ctx.strokeStyle=ink;ctx.strokeRect(Math.round(p.x)-side+.5,Math.round(p.y)-side+.5,side*2,side*2);
     ctx.fillStyle=ink;ctx.fillRect(p.x-side,p.y+side+3,Math.max(1,side*2*b.hp/b.max),2);
    }
    if(specs[b.id]){
     const suit=skinFor(u.side,b.id);
     if(suit&&!dressed.has(b.id))dressed.set(b.id,{...specs[b.id],color:suit.color});
     paintWeapon(ctx,b,p,tile,t,suit?dressed.get(b.id):specs[b.id]);
     if(suit?.tier==='rare'&&(b.release>t||b.active)){
      for(let i=0;i<6;i++){
       const a=t*4+i*Math.PI/3,r=tile*(.63+.09*Math.sin(t*12));
       ctx.fillStyle=i%2?suit.flash:'#c390ff';ctx.fillRect(Math.round(p.x+Math.cos(a)*r),Math.round(p.y+Math.sin(a)*r),2,2);
      }
     }
    }
    if(b.halo?.until>t){
     const {kind,until,color}=b.halo;
     const spokes=({cross:4,sweep:5,laser:2,pulse:16,split:10,protocol:12,swarm:3,gravity:8,mirror:6,overload:9,chain:7,pierce:2,shift:4})[kind]||6;
     nodes(ctx,p.x,p.y,spokes,tile*.48+8*(until-t),t*3,color,2);
    }
    if(b.echo){ctx.fillStyle='#ffca70';ctx.fillRect(p.x+5,p.y-8,3,3);}
    if(b.flash>0&&settings.flash!==0){
     const inset=Math.round(tile/2),xx=Math.round(p.x)-inset,yy=Math.round(p.y)-inset;
     ctx.fillStyle=b.flash>.08?'#ffdb75':'#c2f5ff';ctx.fillRect(xx,yy,Math.ceil(tile*.44),2);ctx.fillRect(xx,yy,2,Math.ceil(tile*.44));
     ctx.fillStyle=settings.flash===2?'#ffedce88':'#fff3df45';
     ctx.fillRect(Math.round(p.x-tile/2)+1,Math.round(p.y-tile/2)+1,tile-2,tile-2);
    }
    if(b.door>0){ctx.fillStyle='#86ffc0';ctx.fillRect(p.x-5,p.y-5,10,10);ctx.fillStyle='#0b251d';ctx.fillRect(p.x-2,p.y-4,4,8);}
    if(b.wind>0){
     ctx.fillStyle=skinFor(u.side,b.id)?.flash||'#e6b4ff';ctx.fillRect(p.x-2,p.y-2,5,5);
     for(let i=0;i<8;i++){const a=i*TAU/8+t*3,r=7+b.wind*19;ctx.fillRect(p.x+Math.cos(a)*r,p.y+Math.sin(a)*r,2,2);}
     const from=b.chargeOrigin||p;
     effect({kind:'warning',x:from.x,y:from.y,to:{x:from.x+Math.cos(b.aim)*350,y:from.y+Math.sin(b.aim)*350},life:Math.max(.06,b.wind),max:b.windMax,color:'#c49bed'});
    }
    if(u.slow>0&&b.id==='core'){ctx.strokeStyle='#68d6e7';ctx.strokeRect(p.x-13,p.y-13,26,26);}
   }
  }
  for(const q of summons){ctx.globalAlpha=Math.min(1,q.age*3,q.life*2);if(q.advanced)paintPet(ctx,q,specs[q.id],t,tile);sprite(ctx,q.advanced?q.id:q.guard?'guard':'drone',q.x,q.y,13,t,0,0,tint(q.side,q.source)?.id);ctx.globalAlpha=1;}
  for(const r of arm.rays){
   if(settings.weaponFX!==false){
    for(let i=0;i<9;i++){
     const f=(i/9+t*1.6)%1;
     ctx.fillStyle=i%2?r.color:'#d5fdff';ctx.fillRect(Math.round(r.p.x+(r.to.x-r.p.x)*f),Math.round(r.p.y+(r.to.y-r.p.y)*f)+(i%2?2:-2),2,2);
    }
    nodes(ctx,r.to.x,r.to.y,6,3+(t*42)%4,t*8,r.color);
   }
   plasma(ctx,r.p,r.to,r.width,r.color,settings.reducedMotion?0:t);

  }
  for(let side=0;side<2;side++)for(const q of attackBySide[side].live){
   const a=Math.atan2(q.vy,q.vx);
   if(q.source.id==='missile'){
    ctx.save();ctx.translate(Math.round(q.x),Math.round(q.y));ctx.rotate(a);
    ctx.fillStyle='#ff7531';ctx.fillRect(-10-Math.floor(t*40)%8,-1,9,3);
    ctx.fillStyle='#d7eaed';ctx.fillRect(-6,-2,6,5);ctx.restore();
   }
   ctx.fillStyle=side?'#b86a65':'#489d9a';
   for(let i=1;i<5;i++)ctx.fillRect(Math.round(q.x-Math.cos(a)*i*2),Math.round(q.y-Math.sin(a)*i*2),2,2);
   ctx.fillStyle=side?'#ff9c82':q.fx?.color||specs[q.source.id]?.color||'#8effde';ctx.fillRect(Math.round(q.x)-2,Math.round(q.y)-2,5,5);
   ctx.fillStyle=q.fx?.flash||(side?'#fff0bb':'#effff3');ctx.fillRect(Math.round(q.x)-1,Math.round(q.y)-1,3,3);
  }
  for(const q of debris){ctx.globalAlpha=clamp(q.life*1.8,0,1);sprite(ctx,q.id,q.x,q.y,Math.floor(8+q.life*16),t,2,q.a);ctx.globalAlpha=1;}
  for(const q of particle.live){ctx.globalAlpha=Math.min(1,q.life*3);ctx.fillStyle=q.color;ctx.fillRect(Math.round(q.x),Math.round(q.y),q.size,q.size);ctx.globalAlpha=1;}
  for(const e of effects)effect(e);
  if(debug?.boxes){
   ctx.lineWidth=1;ctx.strokeStyle='#ffe391aa';
   for(const u of units)for(const m of u.mods){
    const at=xy(u,m),s=u.tile;
    ctx.strokeRect(Math.round(at.x-s/2)+.5,Math.round(at.y-s/2)+.5,s-1,s-1);
   }
  }
  ctx.restore();
  ctx.restore();if(options.showcase)return;
  if(audit.combo>=2&&settings.combo!==false){
   const milestone=[500,250,100,50,25,10].findIndex(n=>audit.combo>=n);
   ctx.save();ctx.fillStyle=['#ffe9af','#efacfa','#ceb2ff','#fff599','#ffc975','#77ffb3'][milestone]||'#acf8fa';ctx.textAlign='right';ctx.font='bold 13px system-ui';
   for(let j=0;milestone>=0&&j<6-milestone;j++)ctx.fillRect(618-j*6,55,4,2);ctx.fillText(localizedText('honor.combo')+' ×'+audit.combo,622,52,162);ctx.restore();
  }
  const stick=moveTouch&&pointers.get(moveTouch);
  if(!options.showcase&&(touchCapable||instruction||stick)){
   const bounds=padBounds(),r=bounds.width/2-2;
   ctx.save();ctx.globalAlpha=(settings.stickAlpha??80)/100;
   const x=stick?.ox??(bounds.x+bounds.width/2),y=stick?.oy??(bounds.y+bounds.height/2);
   const spring=releaseStick?Math.max(0,1-(performance.now()-releaseStick.at)/90):0;
   const sx=stick?stick.x-x:(releaseStick?.x||0)*spring,sy=stick?stick.y-y:(releaseStick?.y||0)*spring;
   const travel=Math.min(1,bounds.width*.37/Math.max(1,Math.hypot(sx,sy)));
   if(!drawStick(ctx,image,x,y,bounds.width,x+sx*travel,y+sy*travel)){
    ctx.strokeStyle='#7dd8de';ctx.strokeRect(Math.round(x-r),Math.round(y-r),r*2,r*2);
   }
   ctx.restore();
  }
  
  if(!options.opening&&t<.25){ctx.fillStyle='#0b171f';for(let i=0;i<240;i++)if(((i*37)%239)/239>t/.25)ctx.fillRect(i%20*32,Math.floor(i/20)*32,32,32);}
  if(options.hud&&t!==lastHudTick&&(t-lastHudTick>=1/30||ended)){
   lastHudTick=t;
   options.hud({time:t,phase:bossId===10&&!chapter?.finale?visualPhase+1:phase,enemy:enemy.core,player:player.core,energy:player.energy,hot,mode:enemy.mode,modules:player.mods.filter(b=>weapons[b.id]||specs[b.id]?.damage),remaining});
  }
 }
 function loop(now){
  if(disposed)return;
  const elapsed=last?Math.min(.25,(now-last)/1000):0;last=now;
  if(scene&&!scene.done){if(!terrainReady)drawFloor();frame=requestAnimationFrame(loop);return;}
  if(!paused&&elapsed)detail=clamp(detail+(elapsed>.023?-.04:.003),.36,1);
  if(!paused){
   acc=Math.min(.45,acc+elapsed*speedFactor);
   for(let work=0;work<8&&acc>=1/60&&!paused;work++,acc-=1/60)update(1/60);
   if(ended||now-lastPaint>=1000/(settings.frameLimit||60)-1){render();lastPaint=now;}
  }
  frame=requestAnimationFrame(loop);
 }
 function keydown(e){if(e.key==='Escape'&&!ended){options.pause?.();return;}if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))e.preventDefault();keys.add(e.key.toLowerCase());}
 function keyup(e){keys.delete(e.key.toLowerCase());}
 let pointerRect;
 const clearPointerRect=()=>{pointerRect=null;};
 function point(e){const rect=pointerRect??=canvas.getBoundingClientRect();return{x:(e.clientX-rect.left)*W/rect.width,y:(e.clientY-rect.top)*H/rect.height};}
 function pointer(e){
  if(e.pointerType==='mouse'||paused||ended)return;
  if(e.type==='pointerdown')clearPointerRect();
  if(e.type==='pointermove'&&!pointers.has(e.pointerId))return;
  const p=point(e);
  if(e.type==='pointerdown'&&moveTouch===null&&p.x<W*.48){
   const pad=padBounds(),fixed=settings.fixedStick,ox=fixed?pad.x+pad.width/2:p.x,oy=fixed?pad.y+pad.height/2:p.y;
   if(fixed&&Math.hypot(p.x-ox,p.y-oy)>pad.width*.76)return;
   releaseStick=null;pointers.set(e.pointerId,{...p,ox,oy,reach:pad.width*.37});moveTouch=e.pointerId;canvas.setPointerCapture?.(e.pointerId);
  }else if(e.type==='pointermove'){const q=pointers.get(e.pointerId);if(q)Object.assign(q,p);}
  else if(e.type!=='pointerdown'){const prev=pointers.get(e.pointerId);if(prev)releaseStick={x:prev.x-prev.ox,y:prev.y-prev.oy,at:performance.now()};
   pointers.delete(e.pointerId);if(moveTouch===e.pointerId)moveTouch=null;}
 }
 function clearAttacks(){deferred.length=0;arm.reset();
  for(const pool of attackBySide)while(pool.live.length)pool.remove(pool.live.length-1);
  pending.length=0;traps.length=0;while(summons.length)summonsPool.remove(summons.length-1);
 }
 const resetClock=()=>{last=0;acc=0;clear();};
 const events=['pointerdown','pointerup','pointermove','pointercancel','lostpointercapture'];
 const clear=()=>{
  keys.clear();
  for(const id of pointers.keys())if(canvas.hasPointerCapture?.(id))canvas.releasePointerCapture(id);
  pointers.clear();moveTouch=null;
 };
 const diagnostics=()=>({rays:arm.rays.length,particles:particle.live.length,bullets:attackBySide[0].live.length+attackBySide[1].live.length,summons:summons.length,pending:pending.length,traps:traps.length,units:remaining,allocatedParticles:particle.live.length+particle.free.length});
 function debugPhase(value){
  if(!debug||!isBoss||ended)return false;
  if(trial){
   if(!Number.isInteger(value)||value<=enemy.phase||value>enemy.spec.phases)return false;
   for(const u of (lab?rivals:[enemy]))u.core.hp=Math.min(u.core.hp,u.core.max*(1-(value-1)/u.spec.phases-.001));
   return true;
  }
  if(![2,3].includes(value))return false;
  if(enemy.core.hp/enemy.core.max>(value===2?.64:.29))enemy.core.hp=enemy.core.max*(value===2?.64:.29);
  return true;
 }
 const snapshot=()=>({tick,time:t,ended,win,units:units.map(u=>({
  x:u.x,y:u.y,hp:u.core.hp,energy:u.energy,parts:u.mods.map(b=>[b.uid,b.hp,b.aim]),...(arenaStats?{...arenaStats[u.side],coreMax:u.core.max,remaining:u.mods.reduce((n,b)=>n+Math.max(0,b.hp),0),shield:u.devices.some(b=>b.hp>0&&b.hot)}:{})
 })),projectiles:attackBySide.flatMap((pool,side)=>pool.live.map(q=>[side,q.x,q.y])),...(arenaStats?{rays:arm.rays.map(r=>[r.side,r.p.x,r.p.y,r.to.x,r.to.y,r.width]),pets:summons.map(p=>[p.side,p.x,p.y,p.id||(p.guard?'guard':'drone')])}:{})});
 if(headless)return {snapshot,cores:()=>[player.core.hp,enemy.core.hp],pause(value){paused=!!value;},step(){if(!paused){update(1/60);return !paused;}return false;},dispose:clearAttacks,diagnostics,debugPhase,get ticks(){return tick;}};
 if(!options.showcase){events.forEach(type=>canvas.addEventListener(type,pointer,{passive:true}));
 window.addEventListener('resize',clearPointerRect,{passive:true});window.visualViewport?.addEventListener('resize',clearPointerRect);window.visualViewport?.addEventListener('scroll',clearPointerRect);
 window.addEventListener('keydown',keydown);window.addEventListener('keyup',keyup);window.addEventListener('blur',clear);document.addEventListener('visibilitychange',resetClock);}
 if(!preview&&!options.showcase&&!options.silentScore&&(!trial||lab||options.debug))worldScore(world.z,bossId,1,!!level.elite);
 render();
 if(options.opening&&bossId&&!lab)scene=cinematic(options.opening,enemy.mods);
 frame=requestAnimationFrame(loop);
 return {
  debugPhase,diagnostics,
  get ticks(){return tick;},
  victory(){if(!atlas)return Promise.resolve();scene?.stop();scene=cinematic('victory',lastStructure||enemy.mods);return scene.finished;},
  stepLogic(){
   if(!stats||!paused||ended)return;
   stats.manual=true;stats.permits=1;
   for(let i=0;i<60&&stats.permits&&!ended;i++)update(1/60);
   render();
  },
  clearEnemies(){if(lab){clearAttacks();for(const u of rivals){u.mods=[];u.core.hp=0;}remaining=0;ended=true;paused=true;render();}},
  setSpeed(n){if(!options.ranked&&(lab?n>=.25&&n<=3:[.75,1,1.25,1.5,2].includes(n)))speedFactor=n;},get speed(){return speedFactor;},
  pause(value){if(value)sustain(null);scene?.pause(value);if(stats&&!value)stats.manual=false;paused=value;last=0;acc=0;clear();},dispose(){sustain(null);scene?.stop();observe?.disconnect();disposed=true;clear();clearAttacks();cancelAnimationFrame(frame);events.forEach(type=>canvas.removeEventListener(type,pointer));window.removeEventListener('resize',clearPointerRect);window.visualViewport?.removeEventListener('resize',clearPointerRect);window.visualViewport?.removeEventListener('scroll',clearPointerRect);window.removeEventListener('keydown',keydown);window.removeEventListener('keyup',keyup);window.removeEventListener('blur',clear);document.removeEventListener('visibilitychange',resetClock);}};
}
