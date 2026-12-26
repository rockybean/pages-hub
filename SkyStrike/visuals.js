'use strict';
// Render-only system. Physics, hitboxes and networking never depend on quality.
const VISUAL_PROFILES={smooth:{dpr:1,pixels:1800000,particles:160,rings:8,details:0},balanced:{dpr:1.5,pixels:3200000,particles:420,rings:16,details:1},quality:{dpr:2,pixels:5600000,particles:800,rings:28,details:2}};
let visualPreset='balanced';try{const saved=localStorage.getItem('plane-visual-quality');if(Object.hasOwn(VISUAL_PROFILES,saved))visualPreset=saved}catch{}
window.visualQuality=VISUAL_PROFILES[visualPreset];
const artCache=new Map();let terrainCache=null,heroLast=-1,heroSkinKey=null;
function qualityTime(){return reducedMotion?0:visualTime}
function setVisualQuality(value){if(!Object.hasOwn(VISUAL_PROFILES,value))return;visualPreset=value;window.visualQuality=VISUAL_PROFILES[value];heroLast=-1;document.documentElement.dataset.quality=value;try{localStorage.setItem('plane-visual-quality',value)}catch{}$('graphicsQuality').value=value;for(const key of Object.keys(VISUAL_PROFILES))$('quality-'+key).hidden=key!==value;particles=particles.slice(-window.visualQuality.particles);rings=rings.slice(-window.visualQuality.rings);resizeGame()}
$('graphicsQuality').addEventListener('change',event=>setVisualQuality(event.target.value));
function artPolygon(c,points,fill,stroke){c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=.5;c.stroke()}}
function artGlow(c,x,y,r,color){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)}
function makeAircraft(kind,skin=null){
 const key=kind+':'+(skin?.id||'default');if(artCache.has(key))return artCache.get(key);
 const image=document.createElement('canvas');image.width=384;image.height=384;const c=image.getContext('2d');c.translate(192,180);c.scale(5,5);
 const palettes={player:['#e4f5f1','#78b9bc','#234654','#63f5e2'],normal:['#ffd3b3','#c74d54','#58263b','#ffb272'],fast:['#eedbff','#a073db','#39275e','#c8a2ff'],large:['#fff0b3','#c19546','#514435','#ffe29c'],heavy:['#dcf3ff','#6299c6','#203950','#7edbff'],boss:['#edddff','#796caa','#29273e','#c7a5ff']};
 const [light,base,dark,glow]=palettes[kind];
 const shapes={player:[[0,-29],[5,-14],[7,-3],[25,10],[24,16],[9,11],[7,20],[13,26],[7,28],[0,24],[-7,28],[-13,26],[-7,20],[-9,11],[-24,16],[-25,10],[-7,-3],[-5,-14]],normal:[[0,-25],[7,-8],[8,0],[23,8],[25,17],[8,12],[7,23],[0,20],[-7,23],[-8,12],[-25,17],[-23,8],[-8,0],[-7,-8]],fast:[[0,-30],[5,-9],[19,13],[17,21],[6,12],[4,23],[0,19],[-4,23],[-6,12],[-17,21],[-19,13],[-5,-9]],large:[[0,-26],[8,-16],[11,-4],[27,3],[27,17],[11,13],[10,24],[-10,24],[-11,13],[-27,17],[-27,3],[-11,-4],[-8,-16]],heavy:[[0,-28],[9,-21],[12,-8],[29,-3],[29,15],[14,13],[11,27],[-11,27],[-14,13],[-29,15],[-29,-3],[-12,-8],[-9,-21]],boss:[[0,-31],[9,-24],[13,-11],[35,-17],[38,-3],[16,10],[11,28],[0,32],[-11,28],[-16,10],[-38,-3],[-35,-17],[-13,-11],[-9,-24]]};
 // Baked soft silhouette shadow and layered metallic surfaces.
 c.save();c.translate(1,2);c.shadowColor='#000000';c.shadowBlur=5;artPolygon(c,shapes[kind],dark);c.restore();
 const metal=c.createLinearGradient(-28,-20,30,28);metal.addColorStop(0,light);metal.addColorStop(.25,base);metal.addColorStop(.48,light);metal.addColorStop(.52,base);metal.addColorStop(1,dark);artPolygon(c,shapes[kind],metal,'#e1f4ffbb');
 if(skin){artPolygon(c,shapes[kind]);paintSkin(c,skin)}
 // Faceted wing armor, recessed intakes, fasteners and illuminated edge strips.
 for(const side of[-1,1]){
  c.save();c.scale(side,1);artPolygon(c,[[8,-1],[22,8],[23,13],[10,8]],'#07182b44','#edffff55');
  artPolygon(c,[[6,-8],[10,-2],[10,17],[6,20]],dark,'#bed3df77');
  c.fillStyle='#070e1f';c.fillRect(7,-1,2,10);c.fillStyle=glow;c.fillRect(7,13,2,4);
  for(let i=0;i<4;i++){c.fillStyle='#e2efff77';c.fillRect(11+i*2.4,6+i*.8,.6,.6)}
  c.strokeStyle=light;c.lineWidth=.45;c.beginPath();c.moveTo(12,4);c.lineTo(21,10);c.stroke();
  c.fillStyle=dark;c.fillRect(15,9,2.5,9);c.fillStyle='#d1e1e4';c.fillRect(15.6,8,1.2,8);
  if(kind==='heavy'||kind==='boss'){artPolygon(c,[[15,-9],[23,-7],[23,20],[16,22]],dark,base);c.fillStyle=glow;c.fillRect(17,18,4,3)}c.restore();
 }
 artPolygon(c,[[0,-25],[4,-10],[4,16],[0,22],[-4,16],[-4,-10]],skin?'#e7fbff22':base,'#ffffff66');
 const glass=c.createLinearGradient(-4,-18,4,1);glass.addColorStop(0,'#f1ffff');glass.addColorStop(.22,'#89e8ed');glass.addColorStop(.5,'#246386');glass.addColorStop(1,'#0a203a');artPolygon(c,[[0,-19],[3.2,-9],[2.5,1],[-2.5,1],[-3.2,-9]],glass,'#b6e2ed');
 c.strokeStyle='#ffffff99';c.lineWidth=.5;c.beginPath();c.moveTo(-1.6,-13);c.lineTo(-1.6,-3);c.stroke();c.fillStyle=light;c.fillRect(-.5,5,1,12);
 if(kind==='boss'){artGlow(c,0,4,12,'#ae7eff99');c.fillStyle='#f5deff';c.beginPath();c.arc(0,4,3,0,Math.PI*2);c.fill()}
 if(artCache.size>=24)artCache.delete(artCache.keys().next().value);artCache.set(key,image);return image;
}
function aircraftSkin(){return typeof pvpDrawingSkin!=='undefined'?pvpDrawingSkin:typeof selectedSkin==='function'?selectedSkin():null}
plane=function(x,y,size,enemy=false,strong=false,fast=false,visual={}){
 const kind=enemy?(visual.heavy?'heavy':fast?'fast':strong?'large':'normal'):'player',t=qualityTime(),detail=window.visualQuality.details;
 ctx.save();ctx.translate(x,y);ctx.rotate(visual.bank||0);if(enemy)ctx.rotate(Math.PI);ctx.scale(size,size);
 // Animated exhaust cones are independent from the cached airframe.
 for(const side of[-1,1]){const ex=side*(visual.heavy?18:5),length=12+Math.sin(t*33+x+side)*3;
  if(detail>0){ctx.fillStyle=enemy?'#ff954033':'#45e8ee33';artPolygon(ctx,[[ex-4,20],[ex+4,20],[ex+2,34+length],[ex,44+length],[ex-2,34+length]],ctx.fillStyle)}
  artPolygon(ctx,[[ex-2,22],[ex+2,22],[ex,27+length]],enemy?'#ffc27a':'#8bfff3');artPolygon(ctx,[[ex-1,22],[ex+1,22],[ex,29+length*.45]],'#f2ffff');
 }
 ctx.drawImage(makeAircraft(kind,enemy?null:aircraftSkin()),-38.4,-36,76.8,76.8);
 if(visual.hit>0){ctx.globalAlpha=Math.min(.65,visual.hit*5);ctx.globalCompositeOperation='screen';ctx.drawImage(makeAircraft(kind),-38.4,-36,76.8,76.8);ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1}
 if(detail>0){ctx.fillStyle='#fe806b';ctx.globalAlpha=.5+.5*Math.sin(t*3+x);ctx.fillRect(-23,11,2,1.5);ctx.fillStyle='#8af5d2';ctx.fillRect(21,11,2,1.5)}ctx.restore();
};
drawBoss=function(e){ctx.save();ctx.translate(e.x,e.y);ctx.rotate(reducedMotion?0:Math.sin(e.age)*.025);ctx.scale(enemyScale(e),enemyScale(e));ctx.rotate(Math.PI);ctx.drawImage(makeAircraft('boss'),-38.4,-36,76.8,76.8);drawReactorDetail(e.phase);const t=qualityTime();for(const side of[-1,1]){ctx.save();ctx.translate(side*26,-6);ctx.rotate(Math.sin(t*1.3)*Math.PI/2);ctx.fillStyle=e.phase===2?'#ffc7e9':'#c2d4ff';ctx.fillRect(-1,-13,2,14);ctx.fillStyle='#465470';ctx.fillRect(-3,-2,6,6);ctx.restore();ctx.fillStyle='#c9a9ff';artPolygon(ctx,[[side*17,23],[side*21,23],[side*19,35+Math.sin(t*24)*3]],ctx.fillStyle)}if(e.phase===2){ctx.strokeStyle='#ff91cd';ctx.lineWidth=.5;ctx.beginPath();ctx.arc(0,4,12,t,t+Math.PI*1.5);ctx.stroke()}if(e.hit>0){ctx.globalAlpha=.35;ctx.globalCompositeOperation='screen';ctx.drawImage(makeAircraft('boss'),-38.4,-36,76.8,76.8)}ctx.restore()};
function createTerrain(chapter){
 const image=document.createElement('canvas');image.width=image.height=768;const c=image.getContext('2d'),palettes=[['#092735','#215464','#4c7b70'],['#332b30','#73503d','#c39a69'],['#102d42','#42677e','#a1d1dd'],['#0d142a','#33234c','#774c8e'],['#101d30','#253548','#577087']],p=palettes[chapter];
 c.fillStyle=p[0];c.fillRect(0,0,768,768);let seed=chapter+83;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 for(let i=0;i<75;i++){const x=random()*768,y=random()*768,r=20+random()*95;
  if(chapter===0){c.save();c.translate(x,y);c.rotate(random()*6);c.fillStyle=p[1];c.beginPath();c.ellipse(0,0,r,r*.35,0,0,Math.PI*2);c.fill();c.strokeStyle=p[2]+'88';c.lineWidth=2;c.stroke();c.fillStyle=p[2];c.beginPath();c.ellipse(4,-3,r*.8,r*.23,0,0,Math.PI*2);c.fill();c.restore()}
  else if(chapter===1){c.strokeStyle=i%3?p[1]:p[2]+'77';c.lineWidth=1+random()*5;for(let j=0;j<3;j++){c.beginPath();c.moveTo(x-r,y+j*7);c.bezierCurveTo(x-r*.4,y-r*.3+j*7,x+r*.4,y+r*.3+j*7,x+r,y+j*7);c.stroke()}}
  else if(chapter===2){artPolygon(c,[[x,y-r],[x+r*.45,y],[x+r*.2,y+r*.4],[x-r*.3,y+r*.2]],p[1],p[2]+'44');artPolygon(c,[[x,y-r],[x+r*.45,y],[x,y+r*.2]],p[2]+'44')}
  else if(chapter===3){if(i<16)artGlow(c,x,y,r*1.7,i%2?'#734d9f30':'#2b77a630');c.fillStyle='#d8e2ff';c.globalAlpha=.15+random()*.45;c.fillRect(x,y,random()*1.6+ .5,1);c.globalAlpha=1}
 }
 if(chapter===4){for(let y=0;y<768;y+=128)for(let x=0;x<768;x+=128){c.fillStyle='#060f1e';c.fillRect(x+3,y+3,122,122);c.fillStyle=p[1];c.fillRect(x+9,y+9,110,110);c.strokeStyle=p[2];c.lineWidth=1;c.strokeRect(x+14,y+14,100,100);c.fillStyle='#102031';for(let i=0;i<5;i++)c.fillRect(x+25,y+29+i*12,75,5);c.fillStyle='#85bcce66';c.fillRect(x+14,y+14,20,2);c.fillStyle='#eea45c88';c.fillRect(x+110,y+101,3,10)}}
 return image;
}
function drawWorld(){
 const chapter=soloMode==='campaign'?(soloStage(soloStageIndex).chapter-1)%5:3;if(!terrainCache||terrainCache.chapter!==chapter)terrainCache={chapter,image:createTerrain(chapter)};
 const t=qualityTime(),tile=768,offset=(t*(chapter===3?8:22))%tile;
 ctx.fillStyle='#071526';ctx.fillRect(0,0,W,H);ctx.save();ctx.globalAlpha=chapter===3?.85:.7;for(let x=0;x<W;x+=tile)for(let y=offset-tile;y<H;y+=tile)ctx.drawImage(terrainCache.image,x,y,tile,tile);ctx.restore();
 if(window.visualQuality.details>0){ctx.save();ctx.globalAlpha=.12;for(let i=0;i<(window.visualQuality.details===2?7:3);i++){const x=(W*(i*.31)+Math.sin(t*.04+i)*50),y=(i*237+t*11)%(H+300)-150;artGlow(ctx,x,y,160,chapter===1?'#eecb9b88':chapter===3?'#9a81cf66':'#d9f9ff88')}ctx.restore()}
 const vignette=ctx.createLinearGradient(0,0,0,H);vignette.addColorStop(0,'#030b1b60');vignette.addColorStop(.5,'#030b1b00');vignette.addColorStop(1,'#030b1b80');ctx.fillStyle=vignette;ctx.fillRect(0,0,W,H);
}
function drawProjectile(b,enemy=false){
 const color=enemy?(b.homing?'#ff92cf':b.bossShot?'#b99aff':b.fragment?'#76caff':'#ffab76'):'#8bfff2',radius=enemy?(b.splitAfter!==undefined?6:3.5):(b.child?1.2:1.8);
 ctx.save();ctx.translate(b.x,b.y);ctx.rotate(Math.atan2(b.vx||0,-(b.vy??b.speed??(enemy?210:-600))));
 if(window.visualQuality.details>0){ctx.fillStyle=color+'22';artPolygon(ctx,[[-radius*2,0],[radius*2,0],[radius*.4,enemy?24:36],[-radius*.4,enemy?24:36]],ctx.fillStyle)}
 ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(0,0,radius,enemy?radius*1.5:9,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fff5df';ctx.beginPath();ctx.ellipse(0,-1,radius*.4,enemy?radius*.7:5,0,0,Math.PI*2);ctx.fill();
 if(enemy&&b.homing){ctx.strokeStyle='#ffb7e9';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-4,4);ctx.lineTo(0,-8);ctx.lineTo(4,4);ctx.stroke()}ctx.restore();
}
drawMuzzle=function(x,y,life,heavy=false){if(!(life>0))return;ctx.save();ctx.translate(x,y);ctx.globalAlpha=Math.min(1,life*14);const r=heavy?13:8;artPolygon(ctx,[[0,-r*1.5],[2,-2],[r,0],[2,2],[0,r],[-2,2],[-r,0],[-2,-2]],'#ffdf9b');ctx.fillStyle='#fff9e8';ctx.fillRect(-2,-3,4,6);ctx.restore()};
drawChest=function(){if(!chest)return;const t=qualityTime();ctx.save();ctx.translate(chest.x,chest.y+Math.sin(t*2)*3);if(window.visualQuality.details>0)artGlow(ctx,0,0,60,'#f1ba4233');ctx.strokeStyle='#f3d28a66';ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(0,22,30,10,0,0,Math.PI*2);ctx.stroke();artPolygon(ctx,[[-20,-14],[15,-14],[23,-7],[-12,-7]],'#f5d294','#ffe7be');artPolygon(ctx,[[15,-14],[23,-7],[23,16],[15,10]],'#956531','#e4b66d');artPolygon(ctx,[[-20,-14],[15,-14],[15,10],[-20,10]],'#423c37','#edc081');ctx.fillStyle='#bf945a';ctx.fillRect(-20,-9,35,4);ctx.fillRect(-15,-14,3,24);ctx.fillRect(7,-14,3,24);ctx.fillStyle='#e7f8f4';ctx.fillRect(-5,-4,6,7);drawChestOrbit();ctx.fillStyle='#ffe9b1';ctx.textAlign='center';ctx.font='11px system-ui';ctx.fillText(window.gameI18n?.t('增益宝箱')||'增益宝箱',0,49);ctx.restore()};
const originalBurst=burst;burst=function(x,y,color,count=18){const q=window.visualQuality;originalBurst(x,y,color,Math.min(count,q.details===0?18:count));rings=rings.slice(-q.rings);particles=particles.slice(-q.particles)};
function drawEffects(){
 ctx.save();for(const ring of rings){const k=Math.max(0,1-ring.age/.65),r=8+ring.age*95;ctx.globalAlpha=k;ctx.strokeStyle=ring.color;ctx.lineWidth=2*k;ctx.beginPath();ctx.arc(ring.x,ring.y,r,0,Math.PI*2);ctx.stroke();if(window.visualQuality.details>0){ctx.globalAlpha=k*k*.55;artGlow(ctx,ring.x,ring.y,r,ring.color+'bb');if(window.visualQuality.details===2)drawBlastDetail(ring)}}
 for(const p of particles){ctx.globalAlpha=Math.min(1,Math.max(0,p.life/p.max));ctx.strokeStyle=p.color;ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x-p.vx*.035,p.y-p.vy*.035);ctx.stroke()}ctx.restore();
}
function drawHangar(){const canvas=$('hangarPlane');if(!canvas||state!=='ready')return;const tick=Math.floor(qualityTime()* (window.visualQuality.details===0?15:30));const skinKey=aircraftSkin()?.id||'default';if(heroLast===tick&&heroSkinKey===skinKey)return;heroLast=tick;heroSkinKey=skinKey;const c=canvas.getContext('2d');c.clearRect(0,0,640,640);const t=qualityTime();c.save();c.translate(320,310+Math.sin(t*.8)*6);c.rotate(-.34+Math.sin(t*.4)*.025);artGlow(c,0,30,220,'#64e9f533');for(const x of[-38,38]){artPolygon(c,[[x-10,130],[x+10,130],[x+6,230],[x,280+Math.sin(t*17)*9],[x-6,230]],'#65eceb33');artPolygon(c,[[x-5,135],[x+5,135],[x,240+Math.sin(t*21)*6]],'#b4fff5aa')}c.drawImage(makeAircraft('player',aircraftSkin()),-240,-225,480,480);c.restore()}
draw=function(){
 if(state==='pvp'){window.pvpBridge?.draw();return}ctx.save();drawWorld();if(shake>0&&!reducedMotion)ctx.translate(Math.sin(visualTime*95)*shake*8,Math.cos(visualTime*110)*shake*5);
 drawChest();for(const b of bullets)drawProjectile(b);for(const e of enemies){if(e.boss)drawBoss(e);else plane(e.x,e.y,enemyScale(e),true,e.strong,e.fast,{bank:e.heavy?Math.sin(e.age)*.035:Math.sin(e.age*2+e.base)*.1,hit:e.hit,heavy:e.heavy});drawMuzzle(e.x,e.y+e.r,e.muzzle,e.heavy)}for(const b of hostile)drawProjectile(b,true);
 if(state!=='over'&&state!=='ready'){ctx.save();if(player.inv>0)ctx.globalAlpha=.7+.3*Math.sin(qualityTime()*15);plane(player.x,player.y,1,false,false,false,{bank:player.bank});drawPlayerCannons();drawMuzzle(player.x,player.y-27,player.muzzle);ctx.restore();if(player.inv>0){ctx.strokeStyle='#a3fff7aa';ctx.lineWidth=1;ctx.beginPath();ctx.arc(player.x,player.y,34,qualityTime(),qualityTime()+Math.PI*1.65);ctx.stroke()}}
 drawEffects();for(const e of enemies)if(!e.boss)healthBar(e.x,e.y+(e.heavy?58:e.fast?24:e.strong?45:31),e.hp,e.maxHp,e.heavy?'#87cef1':e.fast?'#d9b5f4':e.strong?'#efbc86':'#ef8f8b',e.heavy?110:e.fast?58:e.strong?82:66);if(state!=='over'&&state!=='ready')healthBar(player.x,player.y+40,player.hp,player.maxHp,'#a7edd5',88);window.appearanceBridge?.drawLoot(ctx);ctx.restore();drawHangar();
};
// Use the same redesigned airframes in the cosmetic shop.
previewPlane=function(canvas,skin){canvas.width=canvas.height=240;const c=canvas.getContext('2d');c.fillStyle='#0a1b2b';c.fillRect(0,0,240,240);artGlow(c,120,120,115,'#39758688');c.drawImage(makeAircraft('player',skin),15,15,210,210)};
setVisualQuality(visualPreset);

// Upgrades share the airframe palette, armor seams and actual muzzle geometry.
drawPlayerCannons=function(){const mounts=cannonMounts();if(!mounts.length)return;const skin=aircraftSkin(),base=skin?.base||'#78b9bc',light=skin?.light||'#dcefeb',dark=skin?.accent||'#244651';ctx.save();ctx.translate(player.x,player.y);ctx.rotate(player.bank||0);
 const armor=ctx.createLinearGradient(-36,-18,38,20);armor.addColorStop(0,light);armor.addColorStop(.35,base);armor.addColorStop(.55,light);armor.addColorStop(1,dark);
 // Broad structural roots sit on the wings, rather than detached rectangles.
 for(const m of mounts){if(m.kind==='front'){const side=Math.sign(m.x),root=side*13;artPolygon(ctx,[[root-4,m.x===0?-12:10],[root+4,m.x===0?-12:10],[m.x+6,-28],[m.x-6,-28]],armor,'#dbf7f799');ctx.strokeStyle=dark;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(m.x,-8);ctx.lineTo(m.x,-21);ctx.stroke()}
 else{const side=Math.sign(m.x);artPolygon(ctx,[[side*9,0],[side*18,-3],[m.x+side*5,m.y-5],[m.x+side*5,m.y+7],[side*12,13]],armor,'#d7f4f099');ctx.strokeStyle=dark;ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(side*15,6);ctx.lineTo(m.x,m.y+2);ctx.stroke();ctx.fillStyle='#c8e6e8';ctx.fillRect(side*20-1,4,2,2)}}
 for(const m of mounts){ctx.save();ctx.translate(m.x,m.y);ctx.fillStyle='#071a2a';ctx.beginPath();ctx.ellipse(0,2,m.kind==='front'?8:7,6,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=armor;ctx.strokeStyle=light;ctx.lineWidth=.6;ctx.beginPath();ctx.arc(0,0,m.kind==='front'?6:5.7,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.rotate(m.angle);
 const recoil=Math.max(0,player.muzzle||0)/.07*1.6;ctx.translate(0,recoil);
 for(const barrel of m.barrels){const steel=ctx.createLinearGradient(barrel-2,0,barrel+2,0);steel.addColorStop(0,'#213e50');steel.addColorStop(.45,'#e1f2ef');steel.addColorStop(.65,base);steel.addColorStop(1,'#284553');artPolygon(ctx,[[barrel-2,1],[barrel+2,1],[barrel+1.6,-m.length],[barrel-1.6,-m.length]],steel,'#a3cad466');ctx.fillStyle=dark;for(let n=0;n<3;n++)ctx.fillRect(barrel-2,-5-n*3,4,.9);ctx.fillStyle='#101f30';ctx.fillRect(barrel-2,-m.length,4,2);ctx.fillStyle='#9af7e3';ctx.fillRect(barrel-.7,-m.length,1.4,1);if(player.muzzle>0){ctx.save();ctx.translate(barrel,-m.length-recoil);ctx.scale(.65,.8);drawMuzzle(0,0,player.muzzle);ctx.restore()}}
 artPolygon(ctx,[[-4,-3],[0,-6],[4,-3],[4,3],[0,5],[-4,3]],armor,'#cfeaeaaa');ctx.fillStyle='#a0f6e1';ctx.fillRect(-1,-2,2,3);ctx.restore()}
 ctx.restore();
};

// Baked light sprites keep richer impacts inexpensive, even in dense waves.
const effectSprites=new Map();
function softLight(x,y,r,color,opacity=1){let img=effectSprites.get(color);if(!img){img=document.createElement('canvas');img.width=img.height=128;const c=img.getContext('2d');artGlow(c,64,64,64,color+'cc');effectSprites.set(color,img);if(effectSprites.size>12)effectSprites.delete(effectSprites.keys().next().value)}ctx.save();ctx.globalAlpha*=opacity;ctx.drawImage(img,x-r,y-r,r*2,r*2);ctx.restore()}
const previousDrawEffects=drawEffects;
drawEffects=function(){ctx.save();if(window.visualQuality.details>0)for(const ring of rings){const k=Math.max(0,1-ring.age/.65),r=12+ring.age*110;softLight(ring.x,ring.y,r*.85,ring.color,k*k*.65);ctx.strokeStyle='#fff1c2';ctx.globalAlpha=k*k*.6;ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(ring.x,ring.y,r*1.35,r*.3,ring.age*.4,0,Math.PI*2);ctx.stroke();if(window.visualQuality.details===2){for(let i=0;i<5;i++){const a=i*2.399+ring.x,radius=ring.age*65;ctx.fillStyle='#1a263a';ctx.globalAlpha=k*.12;ctx.beginPath();ctx.arc(ring.x+Math.cos(a)*radius,ring.y+Math.sin(a)*radius,5+ring.age*15,0,Math.PI*2);ctx.fill()}}}ctx.restore();previousDrawEffects()};
const previousMuzzle=drawMuzzle;
drawMuzzle=function(x,y,life,heavy=false){if(!(life>0))return;if(window.visualQuality.details>0)softLight(x,y,heavy?23:13,'#ffe7a0',Math.min(.6,life*7));previousMuzzle(x,y,life,heavy)};
const originalTerrain=createTerrain;
createTerrain=function(chapter){const img=originalTerrain(chapter),c=img.getContext('2d');
 // Fine landmarks are generated once per scene, not every animation frame.
 for(let i=0;i<12;i++){const x=(i*173+89)%768,y=(i*251+93)%768;
 if(chapter===0){c.strokeStyle='#9dd9cf25';c.lineWidth=1;for(let j=0;j<3;j++){c.beginPath();c.ellipse(x,y,36+j*7,13+j*3,-.4,0,Math.PI*2);c.stroke()}c.fillStyle='#09283099';c.beginPath();c.ellipse(x+3,y+2,29,8,-.4,0,Math.PI*2);c.fill()}
 else if(chapter===1){artPolygon(c,[[x-45,y+17],[x-10,y-28],[x+39,y+12]],'#b5956a25');artPolygon(c,[[x-10,y-28],[x+39,y+12],[x+7,y+8]],'#1e263247')}
 else if(chapter===2){c.strokeStyle='#d6faff44';c.lineWidth=.7;c.beginPath();c.moveTo(x-22,y-29);c.lineTo(x,y-4);c.lineTo(x-12,y+16);c.lineTo(x+17,y+44);c.moveTo(x,y-4);c.lineTo(x+28,y-8);c.stroke()}
 else if(chapter===3){c.fillStyle='#dcfaff88';c.fillRect(x,y,1,1);if(i%3===0){c.strokeStyle='#d4e8ff33';c.lineWidth=.7;c.beginPath();c.moveTo(x-4,y);c.lineTo(x+4,y);c.moveTo(x,y-4);c.lineTo(x,y+4);c.stroke()}}
 else{c.strokeStyle='#83b4d333';c.lineWidth=2;c.beginPath();c.moveTo(x,y);c.lineTo(x+35,y);c.lineTo(x+35,y+60);c.stroke();c.fillStyle='#ffd19444';c.fillRect(x+31,y+57,8,3)}}return img};
const originalWorld=drawWorld;
drawWorld=function(){originalWorld();const q=window.visualQuality.details;if(q===0)return;const t=qualityTime(),chapter=soloMode==='campaign'?(soloStage(soloStageIndex).chapter-1)%5:3;ctx.save();
 if(chapter===3){const x=W*.87,y=H*.18,r=Math.min(W*.18,150);ctx.globalAlpha=.22;softLight(x,y,r*1.5,'#718bc9',.7);const sphere=ctx.createRadialGradient(x-r*.4,y-r*.5,0,x,y,r);sphere.addColorStop(0,'#506b91');sphere.addColorStop(.65,'#273754');sphere.addColorStop(1,'#101c30');ctx.fillStyle=sphere;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#a6c9dc44';ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(x,y,r*1.5,r*.28,-.4,0,Math.PI*2);ctx.stroke()}
 ctx.globalAlpha=.16;const cloud=chapter===1?'#cbb38a':chapter===3?'#7774b9':'#b4dce5';for(let i=0;i<(q===2?5:2);i++){const x=(i*311+Math.sin(t*.06+i)*35)%(W+220)-70,y=((i*193+t*9)%(H+350))-175;softLight(x,y,140+i%2*50,cloud,.35)}ctx.restore();
};

// One delegated click listener covers mouse, touch, keyboard and dynamic buttons.
let lastUIClickAt=-Infinity;
function playUIClick(event){const button=event.target?.closest?.('button,[role="button"],summary,select');if(!button||button.disabled||button.getAttribute?.('aria-disabled')==='true'||button.id==='testSfx'||sfxVolume<=0)return;const now=performance.now();if(now-lastUIClickAt<45)return;lastUIClickAt=now;const closing=/^(close|cancel)/i.test(button.id)||button.id==='toMenu';tone(closing?370:780,.045,'triangle',.045);}
document.addEventListener('click',playUIClick,{capture:true});
