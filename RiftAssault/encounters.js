import {toCombat} from './combat-units.js';
// Additional deterministic encounters. No changes to run-start difficulty or growth.
export const EXTRA_ENEMIES={shield:{hp:110,radius:22,speed:38},hound:{hp:35,radius:17,speed:90},fortress:{hp:23000,radius:58,speed:25,boss:true},sovereign:{hp:32000,radius:65,speed:35,boss:true}};
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function shieldDamageFactor(enemy,bullet){
 if(!enemy.shieldActive)return 1;
 const incoming=Math.atan2(-bullet.vy,-bullet.vx),front=enemy.facing??Math.PI/2;
 return Math.cos(incoming-front)>.4?.25:1;
}
function groundStrike(e,p){(e.strikes??=[]).push({x:p.x,y:p.y,radius:40,timer:1.4,active:false});}
function hazards(g,e,dt){
 for(const s of e.strikes||[]){s.timer-=dt;if(!s.active&&s.timer<=0){s.active=true;s.timer=.28;g.emit({type:'blast'});}if(s.active&&Math.hypot(g.player.x-s.x,g.player.y-s.y)<s.radius+g.player.radius)g._hurt(toCombat(24*g.waveDamage));}
 e.strikes=(e.strikes||[]).filter(s=>s.timer>0);
 if(e.sweep){const s=e.sweep;s.timer-=dt;if(!s.active&&s.timer<=0){s.active=true;s.timer=1.65;g.emit({type:'beam'});}if(s.active){s.angle+=dt*.55;const dx=g.player.x-e.x,dy=g.player.y-e.y,along=dx*Math.cos(s.angle)+dy*Math.sin(s.angle),cross=Math.abs(dx*Math.sin(s.angle)-dy*Math.cos(s.angle));if(along>0&&cross<12+g.player.radius)g._hurt(toCombat(28*g.waveDamage));if(s.timer<=0)e.sweep=null;}}
}
function fan(g,e,angle,count,speed,damage){for(let k=0;k<count;k++)g._bullet(e,angle+(k-(count-1)/2)*.16,speed,false,damage);}
export function updateExtraEnemy(g,e,dt){
 if(!EXTRA_ENEMIES[e.type])return false;
 const p=g.player,dx=p.x-e.x,dy=p.y-e.y,d=Math.hypot(dx,dy)||1;
 if(e.boss){
  e.phase=e.hp/e.maxHp<.30?3:e.hp/e.maxHp<.60?2:1;e.facing=Math.PI/2;
  const tx=240+Math.sin(e.age*.35)*(e.type==='fortress'?105:80),ty=130,dist=Math.hypot(tx-e.x,ty-e.y)||1;
  e.x+=(tx-e.x)/dist*Math.min(e.speed*dt,dist);e.y+=(ty-e.y)/dist*Math.min(e.speed*dt,dist);
  hazards(g,e,dt);
  if(e.type==='fortress'){
   e.shieldActive=e.age%9<5;
   e.bombTimer=(e.bombTimer??4)-dt;if(e.bombTimer<=0&&e.y>30){groundStrike(e,p);e.bombTimer=5.2-e.phase*.55;}
   if(e.fireTimer<=0&&e.y>30){e.volley=(e.volley??0)+1;const origin={...e,x:e.x+(e.volley%2?-35:35),y:e.y+16};fan(g,origin,Math.atan2(p.y-origin.y,p.x-origin.x),5,125+e.phase*8,17);e.fireTimer=2.2-e.phase*.3;}
  }else{
   // Pattern windows are serialized, so sweeping lasers never coincide with a new barrage.
   if(e.fireTimer<=0&&e.y>30&&!e.sweep){
    const patterns=e.phase===1?['cross','ring']:e.phase===2?['sweep','missiles']:['cross','ring','sweep','missiles'];
    const pattern=patterns[(e.volley??0)%patterns.length];e.volley=(e.volley??0)+1;e.fireTimer=3.1;
    if(pattern==='cross'){for(const side of [-1,1]){const origin={...e,x:e.x+side*43,y:e.y+10};fan(g,origin,Math.PI/2+side*.25,4,155,15);}}
    if(pattern==='ring'){const gap=Math.atan2(dy,dx);for(let k=0;k<20;k++){const a=k*Math.PI*2/20;if(Math.cos(a-gap)<.94)g._bullet(e,a,130,false,15);}}
    if(pattern==='sweep'){e.sweep={angle:.95,timer:1.5,active:false};e.fireTimer=4.2;}
    if(pattern==='missiles'){groundStrike(e,p);const second={x:clamp(p.x+(p.x<240?100:-100),35,445),y:clamp(p.y-100,60,670)};groundStrike(e,second);}
   }
   if(e.phase===3){e.summonTimer=(e.summonTimer??3)-dt;if(e.summonTimer<=0){const count=g.enemies.filter(x=>!x.boss&&x.hp>0).length;for(let k=0;k<Math.min(2,6-count)&&g.enemies.length<70;k++){const type=(e.summons??0)%2?'hound':'scout';e.summons=(e.summons??0)+1;g._spawn(type);const add=g.enemies.at(-1);add.x=clamp(e.x+(k?95:-95),30,450);add.y=e.y+60;}e.summonTimer=9;}}
  }
 }else if(e.type==='shield'){
  e.facing=Math.PI/2;e.shieldActive=e.age%6<3.6;const approach=d>210?1:.1;e.x=clamp(e.x+dx/d*e.speed*dt*approach,20,460);e.y=clamp(e.y+dy/d*e.speed*dt*approach,-25,680);
  if(e.fireTimer<=0&&e.y>0){g._bullet(e,Math.atan2(dy,dx),105,false,12);e.fireTimer=3.2;}
 }else{
  if(e.charge){e.charge.timer-=dt;if(e.charge.timer<=0){e.dash={angle:e.charge.angle,timer:.65};e.charge=null;}}
  else if(e.dash){e.x=clamp(e.x+Math.cos(e.dash.angle)*390*dt,18,462);e.y=clamp(e.y+Math.sin(e.dash.angle)*390*dt,15,685);e.dash.timer-=dt;if(e.dash.timer<=0){e.dash=null;e.fireTimer=2.8;}}
  else{const approach=d>240?1:.15;e.x=clamp(e.x+dx/d*e.speed*dt*approach,18,462);e.y=clamp(e.y+dy/d*e.speed*dt*approach,-25,685);if(e.fireTimer<=0&&e.y>0)e.charge={angle:Math.atan2(dy,dx),timer:.9};}
 }
 return true;
}
