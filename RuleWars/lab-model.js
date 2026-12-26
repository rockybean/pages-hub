import {specials,applySpecial} from './defense.js';
import {levels} from './data.js';
import {preparation} from './run-data.js';
import {bricks} from './program.js';
import {skinById} from './cosmetics.js';
import {trialWave} from './trial-data.js';

export const defaults={mode:'static',foe:1,route:'line',count:1,hp:1,damage:1,move:100,attack:true,moving:true,
 respawn:false,armor:0,life:5000,x:308,y:180,boss:100,phase:1,ai:2,theme:'base',size:16,
 obstacles:false,hazard:false,budget:0,limit:320,cap:50,variables:8,core:1,speed:100,god:false,clock:1};
export function laboratory(opts=defaults,weapons=null){
 const level={...levels[99],lab:true,cap:opts.cap,runtime:{weapons,stage:{limit:opts.limit,budget:opts.budget||10000000}}};
 const m=preparation(level);
 m.extent=12;
 for(const id of Object.keys(m.prices))m.stock[id]=320;
 for(const id of Object.keys(bricks))m.ruleStock[id]=50;
 return m;
}
export function pack(m,skins,variables=8){
 const snap=m.snapshot();
 if(!snap)throw Error('logic.invalid');
 const vars=new Set();
 JSON.stringify(snap.program,(k,v)=>{if(k==='variable')vars.add(v);return v;});
 if(vars.size>variables)throw Error('lab.variables');
 return {build:snap.build.map(({uid,id,x,y,rot})=>({uid,id,x,y,rot})),program:snap.program,
  skins:Object.fromEntries(Object.entries(skins||{}).filter(([k,v])=>typeof v==='string'&&skinById[v]?.weapon===k))};
}
export function restore(data,opts=defaults,weapons){
 const m=laboratory(opts,weapons);
 if(!Array.isArray(data?.program)||data.program.length>50||!Array.isArray(data.build)||data.build.length>opts.limit)throw Error('logic.invalid');
 if(data.build.some(b=>typeof b?.uid!=='string'||!/^[a-z0-9-]{1,30}$/.test(b.uid))||new Set(data.build.map(b=>b.uid)).size!==data.build.length)throw Error('logic.invalid');
 const origin=data.build.find(b=>b.id==='core');
 if(!origin||origin.x!==0||origin.y!==0)throw Error('logic.invalid');
 const left=Math.min(...data.build.map(b=>b.x)),right=Math.max(...data.build.map(b=>b.x));
 const top=Math.min(...data.build.map(b=>b.y)),bottom=Math.max(...data.build.map(b=>b.y));
 const dx=Math.min(12-right,Math.max(0,-12-left)),dy=Math.min(12-bottom,Math.max(0,-12-top));
 const result=m.blueprint({build:data.build.map(b=>({...b,x:b.x+dx,y:b.y+dy})),program:data.program,win:true},true);
 if(result.error)throw Error(result.error);
 return {model:m,data:pack(m,data.skins,opts.variables),cost:result.total};
}
export function scenario(opts,custom,weapons){
 const boss=opts.mode==='boss',chapter=boss&&opts.boss>0;
 const level=chapter?structuredClone(levels[opts.boss-1]):trialWave(boss?-opts.boss:([1,12,26,43][opts.ai-1]));
 level.runtime={weapons};
 if(!chapter){
  const roster=level.trial.roster;
  level.trial.roster=Array.from({length:Math.min(boss?2:8,opts.count)},(_,i)=>{
   const entry=structuredClone(roster[i%roster.length]);
   if(opts.mode==='special')applySpecial(entry,specials[(opts.foe+i-1)%10]);
   if(opts.mode==='custom')Object.assign(entry,{layout:custom.build,program:custom.program,core:opts.life,skills:[],heal:0,elite:false,armor:1});
   if(['static','mobile'].includes(opts.mode))Object.assign(entry,{layout:[{x:0,y:0,rot:0,id:'core'}],core:opts.life,program:[]});
   return entry;
  });
  level.trial.limit=320;
 }
 level.barriers=opts.obstacles?[{x:272,y:36,w:82,h:16,reflect:true},{x:272,y:308,w:82,h:16,reflect:true}]:[];
 return level;
}
