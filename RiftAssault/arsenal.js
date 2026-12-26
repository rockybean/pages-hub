import {clampCombat} from './combat-units.js';
import {shieldDamageFactor} from './encounters.js';
export const ARSENAL_IDS=['rail','tesla','scatter','drone','plasma'];
export const ARSENAL_UPGRADES=ARSENAL_IDS.map(id=>({id,max:3,name:id,description:id}));
export const ARSENAL_MOUNTS={rail:{x:-18,y:-27},tesla:{x:22,y:-8},scatter:{x:-25,y:12},plasma:{x:24,y:20}};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function initArsenal(g){g.arsenalTimers={};g.arsenalFlashes={};g.weaponFx=[];g.dronePositions=[];for(const id of ARSENAL_IDS){g.player[id+'Level']=0;g.arsenalTimers[id]=0;g.arsenalFlashes[id]=0;}}
function hit(e,damage,x,y){e.hp-=clampCombat(damage)*shieldDamageFactor(e,{vx:e.x-x,vy:e.y-y});}
function effect(g,fx){if(g.weaponFx.length<40)g.weaponFx.push(fx);}
function fire(g,id){g.arsenalFlashes[id]=.2;g.emit({type:'weaponFire',equipment:id});}
function projectile(g,kind,origin,target,damage,angleOffset=0,speed=420){if(g.playerBullets.length>=200)return false;const a=Math.atan2(target.y-origin.y,target.x-origin.x)+angleOffset;g.playerBullets.push({kind,x:origin.x,y:origin.y,originX:origin.x,originY:origin.y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,radius:kind==='plasma'?7:3,damage:clampCombat(damage),life:2.4,...(kind==='plasma'?{splashRadius:48+g.player.plasmaLevel*8}:{})});return true;}
export function updateArsenal(g,dt){
 const p=g.player;for(const fx of g.weaponFx)fx.life-=dt;g.weaponFx=g.weaponFx.filter(fx=>fx.life>0);
 for(const id of ARSENAL_IDS){g.arsenalTimers[id]=Math.max(0,g.arsenalTimers[id]-dt);g.arsenalFlashes[id]=Math.max(0,g.arsenalFlashes[id]-dt);}
 g.dronePositions=p.droneLevel?Array.from({length:p.droneLevel},(_,i)=>{const a=g.time*1.4+i*Math.PI*2/p.droneLevel;return{x:p.x+Math.cos(a)*38,y:p.y+Math.sin(a)*30}}):[];
 const targets=g.enemies.filter(e=>e.hp>0&&e.y>0&&e.y<750).sort((a,b)=>distance(a,p)-distance(b,p));if(!targets.length)return;const nearest=targets[0];
 for(const id of ARSENAL_IDS){const level=p[id+'Level'];if(!level||g.arsenalTimers[id]>0)continue;const m=ARSENAL_MOUNTS[id]||{x:0,y:0},origin={x:p.x+m.x,y:p.y+m.y-(id==='rail'?29:id==='scatter'?17:0)};
  if(id==='rail'){g.arsenalTimers[id]=Math.max(1.5,2.5-level*.2);const a=Math.atan2(nearest.y-origin.y,nearest.x-origin.x),ux=Math.cos(a),uy=Math.sin(a),damage=clampCombat(p.attack*(2+level)*(p.railPower||1));for(const e of targets){const dx=e.x-origin.x,dy=e.y-origin.y,along=dx*ux+dy*uy;if(along>=0&&along<=850&&Math.abs(dx*uy-dy*ux)<e.radius+6)hit(e,damage,origin.x,origin.y);}effect(g,{kind:'rail',x:origin.x,y:origin.y,x2:origin.x+ux*850,y2:origin.y+uy*850,life:.2,maxLife:.2});fire(g,id);}
  else if(id==='tesla'){if(distance(nearest,origin)>240)continue;g.arsenalTimers[id]=1.3;let previous=origin;const struck=new Set();for(let i=0;i<level+1;i++){const next=targets.find(e=>!struck.has(e.id)&&e.hp>0&&distance(e,previous)<=240);if(!next)break;struck.add(next.id);hit(next,p.attack*(.7+.25*level)*(.85**i),previous.x,previous.y);effect(g,{kind:'tesla',x:previous.x,y:previous.y,x2:next.x,y2:next.y,life:.24,maxLife:.24});previous=next;}if(struck.size)fire(g,id);}
  else if(id==='scatter'){g.arsenalTimers[id]=1.25;const count=3+2*level;for(let i=0;i<count;i++)projectile(g,id,origin,nearest,p.attack*(.3+.1*level),(i-(count-1)/2)*.105);fire(g,id);}
  else if(id==='drone'){g.arsenalTimers[id]=.85;for(const drone of g.dronePositions)projectile(g,id,drone,nearest,p.attack*(.5+.15*level)*(p.dronePower||1),0,480);fire(g,id);}
  else if(id==='plasma'){g.arsenalTimers[id]=2.1;if(projectile(g,id,origin,nearest,p.attack*(1.3+.55*level),0,245))fire(g,id);}
 }
}
export function plasmaSplash(g,b,direct){if(b.kind!=='plasma')return;for(const e of g.enemies)if(e!==direct&&e.hp>0&&distance(e,b)<b.splashRadius+e.radius)hit(e,b.damage*.65,b.x,b.y);effect(g,{kind:'plasma',x:b.x,y:b.y,radius:b.splashRadius,life:.35,maxLife:.35});}
