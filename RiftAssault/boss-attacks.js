import {toCombat,clampCombat} from './combat-units.js';
// Additive boss weapons. Existing encounter logic and numeric growth remain unchanged.
export const BOSS_ATTACKS=Object.freeze({
 tank:['shockFront','treadQuake','bunkerMortars'],
 spider:['crossLock','mineCluster','silkRails','eggMines','legScissor'],
 overlord:['laneLances','spiralPrisms','orbitalBombardment','coreFurnace','ribLances','tailSlam','fusionRain','reactorEcho'],
 fortress:['railCross','rotorBlades','missileCarpet','siegePulse','batterySalvo','trenchFire','flakPods','gateCrush','siegeStairs','supplyDetonation','fortressOverdrive'],
 sovereign:['prismTriad','closingWalls','checkerGrid','echoBombardment','binaryPulse','voidCombs','starfall','riftZipper','crownLattice','gravityHammers','splitNova','chronoEcho','armCarousel','abyssRain','annihilationMarch']
});
const TAU=Math.PI*2,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const angleDistance=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
const circle=(x,y,radius,delay=1.35,duration=.35)=>({kind:'circle',x,y,radius,delay,duration});
const beam=(x,y,angle,width=20,delay=1.4,duration=.4)=>({kind:'beam',x,y,angle,width,length:900,delay,duration});
const rect=(x,y,width,height,delay=1.4,duration=.45)=>({kind:'rect',x,y,width,height,delay,duration});
const ring=(x,y,delay=1.5,speed=125,gapAngle=Math.PI/2)=>({kind:'ring',x,y,radius:45,width:13,speed,gapAngle,gapWidth:1.0,delay,duration:5.8});
export const NEW_BOSS_ATTACKS=Object.freeze({tank:['treadQuake','bunkerMortars'],spider:['silkRails','eggMines','legScissor'],overlord:['coreFurnace','ribLances','tailSlam','fusionRain','reactorEcho'],fortress:['batterySalvo','trenchFire','flakPods','gateCrush','siegeStairs','supplyDetonation','fortressOverdrive'],sovereign:['voidCombs','starfall','riftZipper','crownLattice','gravityHammers','splitNova','chronoEcho','armCarousel','abyssRain','annihilationMarch']});
function expandedAttack(g,e,id){
 if(!NEW_BOSS_ATTACKS[e.type]?.includes(id)||g.ultimate||g.bossAttackSafety)return false;
 const safeX=clamp(g.player.x+(g.player.x<240?80:-80),78,402),left=safeX-60,right=safeX+60,hs=[];
 const add=(x,y,w,h,delay=2,duration=.4)=>{for(const [a,b]of [[Math.max(0,x-w/2),Math.min(left,x+w/2)],[Math.max(right,x-w/2),Math.min(480,x+w/2)]])if(b>a)hs.push(rect((a+b)/2,y,b-a,h,delay,duration));};
 const orb=(x,y,r,delay=2,duration=.4)=>{if(x+r>left&&x-r<right){x=x<safeX?left-r-4:right+r+4;}if(x-r>=0&&x+r<=480)hs.push(circle(x,y,r,delay,duration));};
 switch(id){
 case 'treadQuake':for(let i=0;i<4;i++)add(240,150+i*155,480,45,2+i*.24);break;
 case 'bunkerMortars':for(let i=0;i<6;i++)orb(40+i*80,160+(i%2)*330,30,2+i*.18);break;
 case 'silkRails':for(let i=0;i<5;i++)add(48+i*96,360,20,720,2+i*.16,.7);break;
 case 'eggMines':for(let i=0;i<8;i++)orb(45+(i%4)*130,230+Math.floor(i/4)*310,25,2+(i%4)*.2,1);break;
 case 'legScissor':for(let i=0;i<4;i++){add(100,130+i*160,200,32,2+i*.2);add(380,610-i*160,200,32,2+i*.2);}break;
 case 'coreFurnace':for(let i=0;i<3;i++)add(240,360,480,120+i*220,2+i*.5,.3);break;
 case 'ribLances':for(let i=0;i<6;i++)add(40+i*80,360,35,720,2+Math.abs(i-2.5)*.3);break;
 case 'tailSlam':add(240,g.player.y,480,110,2);for(let i=0;i<3;i++)add(240,180+i*200,480,35,2.65+i*.2);break;
 case 'fusionRain':for(let i=0;i<10;i++)orb(30+(i*137)%420,80+(i*91)%570,20,2+i*.12,.55);break;
 case 'reactorEcho':for(let i=0;i<3;i++){orb(70,340,45,2+i*.55);orb(410,340,45,2+i*.55);}break;
 case 'batterySalvo':for(let i=0;i<6;i++)add(40+i*80,360,45,720,2+(i%2)*.65);break;
 case 'trenchFire':for(let i=0;i<5;i++)add(240,80+i*140,480,45,2+(4-i)*.22,.65);break;
 case 'flakPods':for(let i=0;i<8;i++)orb(40+(i%4)*130,180+Math.floor(i/4)*340,32,2+(i%2)*.45);break;
 case 'gateCrush':add(100,360,200,720,2,.6);add(380,360,200,720,2.45,.6);add(240,360,480,55,3.1);break;
 case 'siegeStairs':for(let i=0;i<6;i++)add(40+i*80,110+i*95,74,180,2+i*.2);break;
 case 'supplyDetonation':for(let i=0;i<6;i++)orb(60+(i%3)*180,180+Math.floor(i/3)*330,35,2+i*.18,.7);break;
 case 'fortressOverdrive':for(let i=0;i<4;i++){add(240,110+i*170,480,30,2+i*.18);add(60+i*120,360,25,720,3+i*.12);}break;
 case 'voidCombs':for(let i=0;i<8;i++)add(30+i*60,360,22,720,2+(i%2)*.65,.7);break;
 case 'starfall':for(let i=0;i<12;i++)orb(30+(i*109)%420,60+(i*83)%610,20,2+i*.13);break;
 case 'riftZipper':for(let i=0;i<6;i++){add(100,60+i*120,200,45,2+i*.2);add(380,660-i*120,200,45,2+i*.2);}break;
 case 'crownLattice':for(let i=0;i<5;i++){add(48+i*96,360,18,720,2+(i%2)*.4,.7);add(240,80+i*140,480,18,2.8+(i%2)*.3,.5);}break;
 case 'gravityHammers':for(let i=0;i<3;i++){add(90,150+i*220,180,110,2+i*.35);add(390,590-i*220,180,110,2+i*.35);}break;
 case 'splitNova':for(let i=0;i<3;i++){orb(55,360,20+i*15,2+i*.4);orb(425,360,20+i*15,2+i*.4);}break;
 case 'chronoEcho':for(let i=0;i<4;i++)add(240,g.player.y+(i%2?80:-80),480,65,2+i*.5,.22);break;
 case 'armCarousel':for(let i=0;i<4;i++){add(60+i*120,180,90,220,2+i*.32);add(420-i*120,540,90,220,2+i*.32);}break;
 case 'abyssRain':for(let i=0;i<12;i++)orb(25+(i*71)%430,70+(i*157)%580,18,2+(i%4)*.25,.85);break;
 case 'annihilationMarch':for(let i=0;i<6;i++)add(240,60+i*120,480,80,2+i*.22,.35);add(240,360,480,720,3.7,.3);break;
 default:return false;
 }
 g.enemyBullets=[];g.bossHazards=[];
 for(const other of g.enemies){other.laser=null;other.strikes=[];other.sweep=null;other.aim=null;other.dash=null;other.charge=null;other.fireTimer=Math.max(other.fireTimer||0,1);other.laserTimer=Math.max(other.laserTimer||0,2);}
 g.bossHazards=hs.slice(0,32).map(h=>({...h,ownerId:e.id,attackId:id,age:0,active:false,damage:toCombat(18)}));
 g.bossAttackSafety={ownerId:e.id,safeX,safeWidth:120,age:0,duration:Math.max(...hs.map(h=>h.delay+h.duration))+.6};
 g.emit({type:'bossWarning',attackId:id,boss:e.type});return true;
}
export function triggerBossAttack(g,e,attackId){
 if(NEW_BOSS_ATTACKS[e.type]?.includes(attackId))return expandedAttack(g,e,attackId);
 const p={x:g.player.x,y:g.player.y},hs=[],turn=e.extraAttackIndex||0;
 switch(attackId){
 case 'shockFront':hs.push(ring(e.x,e.y,1.6,120,Math.atan2(p.y-e.y,p.x-e.x)+.65));break;
 case 'crossLock':hs.push(beam(p.x,p.y,Math.PI/4,17),beam(p.x,p.y,-Math.PI/4,17),beam(p.x,p.y,Math.PI*3/4,17),beam(p.x,p.y,Math.PI*5/4,17));break;
 case 'mineCluster':for(const [x,y] of [[0,0],[-65,35],[65,35]])hs.push(circle(clamp(p.x+x,30,450),clamp(p.y+y,70,680),27,1.6,1.1));break;
 case 'laneLances':for(let i=0;i<5;i++)if(i!==turn%5)hs.push(rect(48+i*96,390,36,660,1.5+i*.12,.5));break;
 case 'spiralPrisms':for(let i=0;i<6;i++)hs.push(beam(e.x,e.y,i*TAU/6+.23,13,1.35+i*.18,.25));break;
 case 'orbitalBombardment':for(let i=0;i<4;i++)hs.push(circle(clamp(p.x+Math.cos(i*TAU/4)*75,30,450),clamp(p.y+Math.sin(i*TAU/4)*75,50,680),30,1.3+i*.25,.3));break;
 case 'railCross':hs.push(rect(p.x,380,25,680,1.5,.5),rect(240,p.y,460,25,1.8,.5));break;
 case 'rotorBlades':for(let i=0;i<4;i++)hs.push(beam(e.x,e.y,.25+i*Math.PI/4,15,1.4+i*.3,.32));break;
 case 'missileCarpet':for(let i=0;i<6;i++)hs.push(circle(40+i*80,clamp(p.y,100,650),28,1.3+i*.16,.4));break;
 case 'siegePulse':hs.push(ring(240,330,1.6,100,turn%2?0:Math.PI));break;
 case 'prismTriad':for(let i=-1;i<=1;i++)hs.push(beam(240+i*170,50,Math.atan2(p.y-50,p.x-(240+i*170)),17,1.6,.55));break;
 case 'closingWalls':{const gap=clamp(p.x,100,380);hs.push(rect((gap-65)/2,380,gap-65,660,1.7,.55),rect((gap+65+480)/2,380,480-gap-65,660,1.7,.55));break;}
 case 'checkerGrid':for(let y=0;y<5;y++)for(let x=0;x<4;x++)if((x+y+turn)%2===0)hs.push(rect(60+x*120,140+y*115,76,70,1.75,.5));break;
 case 'echoBombardment':for(let i=0;i<3;i++)hs.push(circle(p.x,p.y,32+i*17,1.35+i*.65,.28));break;
 case 'binaryPulse':hs.push(ring(100,180,1.7,110,Math.PI/2),ring(380,180,2.6,110,Math.PI/2));break;
 default:return false;
 }
 g.bossHazards??=[];for(const h of hs){if(g.bossHazards.length>=32)break;g.bossHazards.push({...h,ownerId:e.id,attackId,age:0,active:false,damage:toCombat(18)});}
 g.emit({type:'bossWarning',attackId,boss:e.type});return true;
}
export function hazardHits(h,p){
 const dx=p.x-h.x,dy=p.y-h.y,r=p.radius||15;
 if(h.kind==='circle')return Math.hypot(dx,dy)<h.radius+r;
 if(h.kind==='ring')return Math.abs(Math.hypot(dx,dy)-h.radius)<h.width/2+r&&angleDistance(Math.atan2(dy,dx),h.gapAngle)>h.gapWidth/2;
 if(h.kind==='rect')return Math.abs(dx)<h.width/2+r&&Math.abs(dy)<h.height/2+r;
 if(h.kind==='beam'){const along=dx*Math.cos(h.angle)+dy*Math.sin(h.angle),cross=Math.abs(dx*Math.sin(h.angle)-dy*Math.cos(h.angle));return along>=0&&along<=h.length&&cross<h.width/2+r;}
 return false;
}
export function updateBossAttacks(g,dt){
 if(g.state!=='playing')return;
 if(g.ultimate){g.bossAttackSafety=null;return;}
 g.bossHazards??=[];
 const bosses=g.enemies.filter(e=>e.boss&&e.hp>0),ids=new Set(bosses.map(e=>e.id));
 g.bossHazards=g.bossHazards.filter(h=>ids.has(h.ownerId));
 if(g.bossAttackSafety){g.bossAttackSafety.age+=dt;if(!ids.has(g.bossAttackSafety.ownerId)||g.bossAttackSafety.age>=g.bossAttackSafety.duration)g.bossAttackSafety=null;}
 for(const e of bosses){const patterns=BOSS_ATTACKS[e.type];if(!patterns||e.age<3||e.y<30)continue;
  e.extraAttackTimer=(e.extraAttackTimer??1)-dt;
  if(e.extraAttackTimer<=0&&!g.bossAttackSafety&&!g.bossHazards.some(h=>h.ownerId===e.id)){
   const index=e.extraAttackIndex||0;triggerBossAttack(g,e,patterns[index%patterns.length]);e.extraAttackIndex=index+1;e.extraAttackTimer=5.8;
  }
 }
 for(const h of g.bossHazards){const oldActive=h.active;h.age+=dt;h.active=h.age>=h.delay&&h.age<h.delay+h.duration;
  if(h.active&&!oldActive)g.emit({type:'bossAttack',attackId:h.attackId,kind:h.kind});
  if(h.active){if(h.kind==='ring')h.radius+=h.speed*Math.min(dt,Math.max(0,h.age-h.delay));if(g.state==='playing'&&hazardHits(h,g.player))g._hurt(clampCombat(h.damage*g.waveDamage));}
 }
 g.bossHazards=g.bossHazards.filter(h=>h.age<h.delay+h.duration);
}
