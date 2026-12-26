import {toCombat,clampCombat} from './combat-units.js';
// Enemy signature ultimates: one globally, guaranteed reachable clear lane.
import {hazardHits} from './boss-attacks.js';
export const ULTIMATES=Object.freeze({scout:['pulseBarrage'],gunner:['wingScissors'],brute:['crusherColumns'],sniper:['deadeyeBattery'],shield:['bulwarkPress'],hound:['packRush'],tank:['siegeHammer'],spider:['webCage'],overlord:['reactorCollapse'],fortress:['citadelSalvo'],sovereign:['riftJudgement','extinctionSequence']});
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function clearThreats(g){g.bossAttackSafety=null;g.enemyBullets=[];g.bossHazards=[];for(const e of g.enemies){e.laser=null;e.strikes=[];e.sweep=null;e.aim=null;e.dash=null;e.charge=null;e.fireTimer=Math.max(e.fireTimer||0,1);e.laserTimer=Math.max(e.laserTimer||0,2);}}
export function triggerUltimate(g,e,id){
 if(g.ultimate||!ULTIMATES[e.type]?.includes(id)||e.hp<=0)return false;
 const safeX=clamp(g.player.x+(g.player.x<240?90:-90),78,402),left=safeX-60,right=safeX+60;
 const hs=[];
 // All actual rectangles are split at the refuge boundary. Drawing matches collision.
 const add=(x,y,w,h,offset=0,life=.65)=>{for(const [a,b] of [[Math.max(0,x-w/2),Math.min(left,x+w/2)],[Math.max(right,x-w/2),Math.min(480,x+w/2)]])if(b>a)hs.push({kind:'rect',x:(a+b)/2,y,width:b-a,height:h,delay:2.4+offset,duration:life,age:0,active:false,damage:toCombat(22),ownerId:e.id,attackId:id});};
 switch(id){
 case 'pulseBarrage':for(let i=0;i<3;i++)add(240,170+i*180,480,56,i*.25);break;
 case 'wingScissors':for(let i=0;i<4;i++){add(60+i*120,200+i*90,80,210,i*.18);}break;
 case 'crusherColumns':for(let i=0;i<4;i++)add(60+i*120,360,90,720,i*.22);break;
 case 'deadeyeBattery':for(let i=0;i<5;i++)add(g.player.x+(i-2)*72,360,28,720,i*.15);break;
 case 'bulwarkPress':add(240,260,480,210);add(240,565,480,210,.45);break;
 case 'packRush':for(let i=0;i<4;i++)add(240,110+i*165,480,35,i*.28);break;
 case 'siegeHammer':add(240,g.player.y,480,145);add(240,360,480,720,.85,.35);break;
 case 'webCage':for(let i=0;i<6;i++)add(240,65+i*125,480,25,i*.1,1);for(let i=0;i<4;i++)add(60+i*120,360,22,720,0,1.5);break;
 case 'reactorCollapse':for(let i=0;i<4;i++){add(240,360,480,90+i*150,i*.35,.25);}break;
 case 'citadelSalvo':for(let i=0;i<5;i++)for(let j=0;j<4;j++)if((i+j)%2===0)add(60+j*120,90+i*140,90,90,i*.22,.5);break;
 case 'riftJudgement':for(let i=0;i<5;i++)add(48+i*96,360,68,720,i*.25,.65);add(240,360,480,720,1.5,.3);break;
 case 'extinctionSequence':for(let i=0;i<6;i++)add(240,60+i*120,480,85,i*.25,.55);add(240,360,480,720,1.8,.35);break;
 }
 clearThreats(g);g.ultimateHazards=hs.slice(0,48);g.ultimate={ownerId:e.id,attackId:id,age:0,safeX,safeWidth:120,duration:Math.max(...hs.map(h=>h.delay+h.duration))+.6};g.ultimateCooldown=16;g.ultimateLastOwner=e.id;e.ultimateIndex=(e.ultimateIndex||0)+1;g.emit({type:'ultimateWarning',attackId:id,enemy:e.type});return true;
}
export function pruneUltimate(g){if(g.ultimate&&!g.enemies.some(e=>e.id===g.ultimate.ownerId&&e.hp>0)){g.ultimate=null;g.ultimateHazards=[];g.ultimateCooldown=Math.max(g.ultimateCooldown||0,12);}}
export function updateUltimates(g,dt){
 if(g.state!=='playing')return;
 pruneUltimate(g);g.ultimateHazards??=[];
 if(!g.ultimate){g.ultimateCooldown=Math.max(0,(g.ultimateCooldown??8)-dt);if(g.ultimateCooldown>0)return;
  const eligible=g.enemies.filter(e=>e.hp>0&&e.y>30&&e.age>=(e.boss?10:8)&&ULTIMATES[e.type]);
  const e=eligible.find(e=>e.id!==g.ultimateLastOwner)||eligible[0];if(e)triggerUltimate(g,e,ULTIMATES[e.type][(e.ultimateIndex||0)%ULTIMATES[e.type].length]);return;
 }
 const u=g.ultimate;u.age+=dt;
 for(const h of g.ultimateHazards){const was=h.active;h.age=u.age;h.active=h.age>=h.delay&&h.age<h.delay+h.duration;if(h.active&&!was)g.emit({type:'ultimateAttack',attackId:h.attackId,kind:h.kind});if(h.active&&g.state==='playing'&&hazardHits(h,g.player))g._hurt(clampCombat(h.damage*g.waveDamage));}
 g.ultimateHazards=g.ultimateHazards.filter(h=>h.age<h.delay+h.duration);
 if(u.age>=u.duration){g.ultimate=null;g.ultimateHazards=[];}
}
