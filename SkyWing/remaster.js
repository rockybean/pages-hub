'use strict';
const remasterAssets={boss:new Image(),bird:new Image()},assetReady={boss:false,bird:false};
for(const [key,file] of Object.entries({boss:'boss-atlas.png',bird:'bird-atlas.png'})){remasterAssets[key].onload=()=>assetReady[key]=true;remasterAssets[key].onerror=()=>console.warn('Pixel asset unavailable:',file);remasterAssets[key].src='assets/'+file}
const silhouetteCache=new Map();
const legacyBird=drawBird;
drawBird=function(ctx,x,y,scale=2,index=data.skin,frame=0,angle=0){
 if(!assetReady.bird){legacyBird(ctx,x,y,scale,index,frame,angle);return}
 ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.rotate(angle);
 const f=Math.floor(time*10)%4;ctx.drawImage(remasterAssets.bird,f*32,index*32,32,32,-16*scale,-16*scale,32*scale,32*scale);
 if(time%6>5.85){rect(3*scale,-5*scale,7*scale,2*scale,colors[index],ctx);rect(4*scale,-4*scale,5*scale,scale,'#263545',ctx)}
 if(state==='dying'&&ctx===g){rect(4*scale,-5*scale,scale,5*scale,'#fff6db',ctx);rect(2*scale,-3*scale,5*scale,scale,'#fff6db',ctx)}
 ctx.restore()
};
const attackSpecs=[
 ['rippleSalvo','trackingLaser','featherLanes','eagleDive','gearOrbit'],
 ['forkColumns','travelStorm','chargedOrbs','radialPulse','thunderCells'],
 ['emberArc','fireFan','meteorRain','eruption','dragonRush'],
 ['voidDrift','spiralBraid','rifts','shiftingWall','gravityWell'],
 ['quillCurtain','fireVortex','goldenWave','crossfire','phoenixDive','solarJudgement','phoenixStorm']
];
const moveHints={
 rippleSalvo:'双列交替弹幕，从间隙穿过',trackingLaser:'扫描光束蓄能后锁定，保持在明亮航道',
 featherLanes:'机械羽毛沿三条错位轨道飞来',eagleDive:'巨鹰从高处俯冲，注意推进器闪光',gearOrbit:'齿轮绕行并逐渐横移',
 forkColumns:'分叉雷柱依次点亮',travelStorm:'水平雷带从上下两侧合拢',chargedOrbs:'雷球减速后再次加速',radialPulse:'电球沿环形波纹展开',thunderCells:'雷暴分区轮流放电',
 emberArc:'火球沿弧线抛射',fireFan:'扇形火焰分批射出',meteorRain:'陨火垂直坠落并碎裂',eruption:'地面火柱依次喷发',dragonRush:'巨龙冲过上方，尾焰延后到达',
 voidDrift:'虚空球横移并轻微起伏',spiralBraid:'两股能量沿螺旋轨道交织',rifts:'裂缝预兆后依次开启',shiftingWall:'屏障缓慢水平漂移',gravityWell:'重力区域改变落速，中央通道不受影响',
 quillCurtain:'羽毛瀑布分三批铺开',fireVortex:'火焰绕涡旋扩散',goldenWave:'金色波峰从远方横扫',crossfire:'两侧交叉火焰错时到达',phoenixDive:'凤凰俯冲后羽焰散开',solarJudgement:'全域蓄能，只有标记航道安全',phoenixStorm:'终极风暴：羽毛、波纹和流火分段释放'
};
beginAttack=function(e){
 const stage=Math.min(3,Math.floor(e.elapsed/e.duration*3)+1),b=bosses[e.id],cycle=e.cycle++;
 const j=stage===1?cycle%2:stage===2?2+cycle%(b.moves.length-3):b.moves.length-1;
 e.attack={j,name:b.moves[j],kind:attackSpecs[e.id][j],stage,t:0,warning:stage===3?1.9:1.7,live:stage===1?2.4:2.1,fade:.55,originX:bird.x,cy:230+Math.sin(cycle*.8)*55,gap:stage===1?230:stage===2?212:196,speed:Math.min(145,112+bossRecord(e.id).wins*4+stage*5)};
 e.attack.geometry=[];sound('bossWarn');
};
attackGeometry=function(e){
 const a=e.attack;if(!a)return [];const result=a.geometry||(a.geometry=[]);result.length=0;
 const u=Math.max(0,a.t-a.warning),px=a.originX,t=a.t,cy=a.cy,gap=a.gap/2,speed=a.speed,x=px+155-u*speed;
 function orb(xx,yy,r=12,style='energy',side=yy<cy?-1:1){
  yy=side<0?Math.min(cy-gap-r-8,yy):Math.max(cy+gap+r+8,yy);
  result.push({type:'circle',x:xx,y:Math.max(20,Math.min(504,yy)),r,style});
 }
 function wall(xx,w,style='beam',inset=0){
  result.push({type:'box',x:xx,y:10,w,h:Math.max(1,cy-gap-inset-10),style});
  result.push({type:'box',x:xx,y:cy+gap+inset,w,h:Math.max(1,516-cy-gap-inset),style});
 }
 function lane(n,fn,style='energy'){for(let k=0;k<n;k++){const s=k%2?-1:1;const p=fn(k,s);orb(p[0],p[1],p[2]||12,style,s)}}
 switch(a.kind){
 case 'rippleSalvo':lane(8,(k,s)=>[x+k*28,cy+s*(gap+35+Math.sin(u*3+k)*18)],'energy');break;
 case 'trackingLaser':wall(px-12+Math.sin(Math.min(u,1)*2)*18,18,'laser');break;
 case 'featherLanes':lane(9,(k,s)=>[x+k%3*43,cy+s*(gap+25+Math.floor(k/3)*28),10],'feather');break;
 case 'eagleDive':result.push({type:'box',x:px+210-u*210,y:cy-gap-68,w:80,h:46,style:'eagle'});break;
 case 'gearOrbit':lane(5,(k,s)=>[px+145-u*85+Math.cos(u*2+k)*40,cy+s*(gap+38+Math.sin(u*2+k)*10),22],'gear');break;
 case 'forkColumns':for(let k=0;k<3;k++)if(u>k*.3)wall(px-45+k*45,9,'bolt',8);break;
 case 'travelStorm':for(let s of [-1,1])result.push({type:'box',x:px-80+u*35,y:cy+s*(gap+25)-7,w:260,h:14,style:'storm'});break;
 case 'chargedOrbs':lane(6,(k,s)=>[px+160-u*u*70+k*24,cy+s*(gap+35+Math.cos(u+k)*15),17],'orb');break;
 case 'radialPulse':lane(10,(k,s)=>[x+Math.cos(k*.63)*(20+u*25),cy+s*(gap+35+Math.sin(k*.63)*(15+u*12)),9],'spark');break;
 case 'thunderCells':for(let k=0;k<4;k++)if(Math.floor(u*3)%2===k%2)wall(px-50+k*44,25,'storm',12);break;
 case 'emberArc':lane(6,(k,s)=>[x+k*35,cy+s*(gap+30+u*u*14+k*8),13],'fire');break;
 case 'fireFan':lane(10,(k,s)=>[px+160-u*(80+k*7),cy+s*(gap+30+u*k*10),11],'fire');break;
 case 'meteorRain':lane(7,(k,s)=>[px-65+k*31,cy+s*(gap+28+((u*90+k*19)%70)),17],'meteor');break;
 case 'eruption':for(let k=0;k<4;k++)if(u>k*.3)wall(px-65+k*47,22,'flame',20);break;
 case 'dragonRush':result.push({type:'box',x:px+210-u*180,y:cy-gap-78,w:95,h:50,style:'dragon'});if(u>.7)lane(4,(k,s)=>[px+210-u*180+90+k*22,cy+s*(gap+40),10],'fire');break;
 case 'voidDrift':lane(6,(k,s)=>[x+k*35,cy+s*(gap+35+Math.sin(u*2+k)*20),14],'void');break;
 case 'spiralBraid':lane(12,(k,s)=>[x+Math.sin(k*.6+u*2)*38+k*8,cy+s*(gap+32+Math.cos(k*.6+u*2)*17),9],'void');break;
 case 'rifts':for(let k=0;k<3;k++)if(u>.2*k)wall(px-45+k*52,14,'rift',5);break;
 case 'shiftingWall':wall(px+45-u*43,30,'voidWall',12);break;
 case 'gravityWell':wall(px-65,160,'gravity',8);break;
 case 'quillCurtain':lane(12,(k,s)=>[x+Math.floor(k/4)*50,cy+s*(gap+25+(k%4)*14),9],'quill');break;
 case 'fireVortex':lane(12,(k,s)=>[x+Math.cos(k*.7+u*3)*(30+u*10),cy+s*(gap+40+Math.sin(k*.7+u*3)*20),10],'fire');break;
 case 'goldenWave':wall(px+170-u*170,18,'gold',8);break;
 case 'crossfire':lane(10,(k,s)=>[s<0?px+190-u*140+k*12:px-110+u*140-k*12,cy+s*(gap+40+Math.sin(u+k)*15),10],'fire');break;
 case 'phoenixDive':result.push({type:'box',x:px+220-u*230,y:cy+gap+18,w:80,h:44,style:'phoenix'});if(u>.65)lane(4,(k,s)=>[px+120-u*100+k*32,cy+s*(gap+38),9],'quill');break;
 case 'solarJudgement':wall(0,viewW,'judgement');break;
 case 'phoenixStorm':if(u<.8)lane(10,(k,s)=>[x+k*16,cy+s*(gap+32+k%3*18),10],'quill');else if(u<1.6)wall(px+170-(u-.8)*190,28,'gold',12);else lane(12,(k,s)=>[x+Math.cos(k*.6+u)*45,cy+s*(gap+45+Math.sin(k*.6+u)*20),11],'fire');break;
 }
 return result;
};
bossArt=function(ctx,id,x,y,scale=1,t=0,silhouette=false,pose='idle'){
 if(!assetReady.boss)return;
 ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.scale(scale,scale);
 const e=encounter,active=e&&e.id===id&&e.attack,st=pose==='attack'?2:active&&active.t<active.warning?1:0,f=Math.floor(t*(st===2?13:8))%8;
 if(silhouette){
  if(!silhouetteCache.has(id)){
   const mask=document.createElement('canvas');mask.width=192;mask.height=192;const q=mask.getContext('2d');
   q.drawImage(remasterAssets.boss,0,id*3*192,192,192,0,0,192,192);q.globalCompositeOperation='source-in';q.fillStyle='#142331';q.fillRect(0,0,192,192);silhouetteCache.set(id,mask);
  }
  ctx.drawImage(silhouetteCache.get(id),-96,-96);
 }
 else ctx.drawImage(remasterAssets.boss,f*192,(id*3+st)*192,192,192,-96,-96,192,192);
 ctx.restore();
};
const baseEncounter=newEncounter;
newEncounter=function(){baseEncounter();bossRecord(encounter.id).attempts=(bossRecord(encounter.id).attempts||0)+1;encounter.stage=1;save()};
const baseFightStep=fightStep;
fightStep=function(dt){
 if(encounter&&encounter.phase==='fight'){
  const stage=Math.min(3,Math.floor(encounter.elapsed/encounter.duration*3)+1);
  if(stage!==encounter.stage){encounter.stage=stage;encounter.attack=null;encounter.transition=.8;sound('phase')}
  encounter.transition=Math.max(0,(encounter.transition||0)-dt);
 }
 baseFightStep(dt);
 if(encounter&&encounter.phase==='fight')$('#bossPhase').textContent='阶段 '+encounter.stage+' · '+(encounter.attack?.name||'换式');
};
function effect(ctx,h,col,t,warning){
 if(h.type==='circle'){
  const s=h.style;
  if(s==='gear'){gear(ctx,h.x,h.y,h.r,t,col);return}
  if(s==='meteor'){ctx.save();ctx.translate(h.x,h.y);ctx.rotate(t);rock(ctx,0,0,h.r/22,true);ctx.restore();return}
  if(s==='feather'||s==='quill'){ctx.save();ctx.translate(h.x,h.y);ctx.rotate(-.8);for(let j=0;j<7;j++){rect(-2-j%2,-14+j*4,7-j*.6,4,j%2?col:'#f2dc9a',ctx)}rect(0,-13,1,27,'#fff5cc',ctx);ctx.restore();return}
  const radius=h.r;
  for(let y=-radius;y<=radius;y+=2){const half=Math.floor(Math.sqrt(radius*radius-y*y));rect(h.x-half,h.y+y,half*2,2,y<0?col:'#58425b',ctx)}
  rect(h.x-3,h.y-5,3,3,'#fff7d5',ctx);
  if(s==='void'||s==='orb')for(let k=0;k<4;k++){const a=k*Math.PI/2+t;rect(h.x+Math.cos(a)*(radius+3),h.y+Math.sin(a)*(radius+3),2,2,col,ctx)}
 }else{
  if(['eagle','dragon','phoenix'].includes(h.style)){bossArt(ctx,{eagle:0,dragon:2,phoenix:4}[h.style],h.x+h.w/2,h.y+h.h/2,.45,t,false,'attack');return}
  if(['bolt','storm'].includes(h.style)){for(let xx=h.x+2;xx<h.x+h.w;xx+=18){lightning(ctx,xx,h.y,h.h,col);if(!warning)for(let yy=10;yy<h.h;yy+=34){ctx.save();ctx.translate(xx,h.y+yy);ctx.rotate(.65);lightning(ctx,0,0,14,col);ctx.restore()}}return}
  for(let y=h.y;y<h.y+h.h;y+=6){const w=h.w;rect(h.x,y,w,4,col,ctx);rect(h.x+Math.min(2,w/4),y+1,Math.max(1,w-4),1,'#fff5c988',ctx)}
  if(h.style==='rift'||h.style==='gravity')for(let y=h.y;y<h.y+h.h;y+=18){rect(h.x-3,h.y+y%h.h,4,5,'#d2b6ed',ctx)}
 }
}
renderEncounter=function(){
 const e=encounter;if(!e||e.phase==='drain')return;
 const b=bosses[e.id],a=e.attack;
 let xx=Math.min(viewW-65,bird.x+215),yy=180+Math.sin(time*1.5+e.id)*8,s=Math.min(1.12,Math.max(.65,(viewW-bird.x)/240));
 if(e.phase==='entry'){const p=Math.min(1,e.t/3);xx+=(1-p)*(e.id===3?-160:190);yy+=(1-p)*(e.id===2?-130:e.id===4?110:0)}
 if(e.phase==='exit'){if(e.id===3)s*=Math.max(0,1-e.t/2.5);else{xx+=e.t*(e.id===0?125:70);yy-=e.t*(e.id===4?100:35)}}
 if(e.phase==='entry'||e.phase==='exit'||e.transition>0){
  g.save();g.globalAlpha=e.transition>0?e.transition/.8:.65;
  for(let n=0;n<12;n++){
   const theta=n*Math.PI/6+time*.3,r=45+(e.phase==='exit'?e.t*15:15);
   effect(g,{type:'circle',x:xx+Math.cos(theta)*r,y:yy+Math.sin(theta)*r,r:4,style:e.id===4?'quill':e.id===2?'fire':e.id===0?'feather':'void'},b.glow,time,false);
  }g.restore();
 }
 bossArt(g,e.id,xx,yy,s,time,false,a&&attackActive(a)?'attack':'idle');
 if(!a)return;
 const warning=a.t<a.warning,fade=a.t>=a.warning+a.live;
 g.save();g.globalAlpha=warning?.23:fade?.35:1;
 for(const h of attackGeometry(e))effect(g,h,b.glow,time,warning);
 g.restore();
 if(warning){for(let x=0;x<viewW;x+=20){rect(x,a.cy-a.gap/2,8,2,'#f4dca1');rect(x,a.cy+a.gap/2,8,2,'#f4dca1')}rect(bird.x-8,a.cy-1,16,2,'#b5e0b9')}
};
let atmosphere=0;
const sceneBackground=background;
background=function(){
 sceneBackground();
 const target=encounter&&encounter.phase!=='drain'?encounter.phase==='exit'?Math.max(0,1-encounter.t/2.5):Math.min(1,encounter.t/2):0;
 atmosphere+=(target-atmosphere)*.025;
 if(atmosphere<.005)return;
 const id=encounter?.id??0,col=['#425c73','#35375e','#9e493d','#463359','#bc853e'][id];
 g.save();g.globalAlpha=atmosphere*.28;rect(0,0,viewW,526,col);g.restore();
 for(let n=0;n<18;n++){
  const x=(n*73+time*(id===3?-6:9))%viewW,y=100+(n*37+time*(id===2?-12:7))%410;
  if(id===0){rect(x,y,2,3,'#adc5c0');if(n%5===0)rect(x+2,y+3,2,1,'#edb976')}
  if(id===1){g.save();g.globalAlpha=.12;cloud(x,y,.8);g.restore()}
  if(id===2){rect(x,y,2,2,'#edbd7d');rect(x,y+3,1,3,'#cd8266')}
  if(id===3){rect(x,y,1,5,'#ae94c3');rect(x-2,y+2,5,1,'#8a70aa')}
  if(id===4){rect(x,y,2,6,'#efcd86');rect(x+2,y+3,2,2,'#cba469')}
 }
};
const detailedObstacle=drawObstacle;
drawObstacle=function(p){
 detailedObstacle(p);if(p.kind<0||p.kind===undefined)return;
 const x=p.x,cy=safeCenter(p),gap=p.safeGap||p.gap,y=p.hy??hazardY(p),k=p.kind;
 const rail=(xx,yy,h)=>{rect(xx,yy,7,h,'#203441');rect(xx+2,yy,2,h,'#a8bec0');for(let n=0;n<h;n+=14){rect(xx-2,yy+n,11,3,'#405c6b');rect(xx,yy+n,2,1,'#d6dfc7')}};
 const motor=(xx,yy)=>{rect(xx-10,yy-9,20,18,'#263a49');rect(xx-8,yy-7,16,12,'#7a8f96');gear(g,xx,yy,6,time*1.2,'#bfccbf');rect(xx+8,yy-4,2,6,p.firing?'#f18c78':'#bfc988')};
 if(k===0){rail(x-13,cy-gap/2-40,80);rail(x+54,cy+gap/2-35,80);motor(x-10,cy-gap/2-19);motor(x+60,cy+gap/2+20)}
 if(k===1){for(let side of [-1,1]){let yy=cy+side*gap/2;for(let j=0;j<4;j++){rect(x+6+j*10,yy+(side<0?-28:3),5,25,'#344d5c');rect(x+7+j*10,yy+(side<0?-26:5),2,21,'#c3d0c8')}motor(x+24,yy+side*34)}}
 if(k===2){for(let side of [-1,1]){motor(x+24,cy+side*(gap/2+22));for(let n=0;n<5;n++)rect(x+n*10,cy+side*(gap/2+8),6,2,'#e3be7e')}}
 if(k===3){rail(x+20,y-75,150);motor(x+24,y);for(let n=0;n<4;n++){let a=time*2+n*1.57;rect(x+24+Math.cos(a)*32,y+Math.sin(a)*32,2,2,'#efd092')}}
 if(k===4){for(let side of [-1,1]){const edge=side<0?p.hazardTop:p.hazardBottom;rail(x-10,edge+side*45,42);motor(x+24,edge+side*18);for(let j=0;j<4;j++)rect(x+j*13,edge+(side<0?-3:0),7,3,'#d5ad69')}}
 if(k===5){for(let side of [-1,1]){let yy=y+side*46;motor(x+24,yy);for(let j=0;j<4;j++)rect(x+8+j*9,yy+side*6,4,5,'#bd646c')}if(!p.firing){const charge=(p.age%3.6)/1.6;for(let j=0;j<6;j++)if(j/6<charge)rect(x+9+j*5,y-50,3,2,'#f1b2a2')}}
 if(k===6){const yy=p.rockY??y;g.save();g.translate(x+24,yy);g.rotate(p.age*.7);for(let j=0;j<8;j++){rect(Math.sin(j*7)*12,Math.cos(j*5)*12,3,2,j%2?'#c7c4ac':'#4c5b63')}g.restore();for(let j=0;j<5;j++)rect(x+8+j*7,yy-25-j*5,2,2,'#a7a79c')}
 if(k===7){rail(x-8,y-46,92);motor(x-5,y+22);for(let j=0;j<4;j++){rect(x+6+j*11,y-8,2,12,'#f2f2d1');rect(x+6+j*11,y+5,3,5,'#8aa3aa')}}
 if(k===8){for(let side of [-1,1]){motor(x+24,y+side*47);for(let j=0;j<4;j++)rect(x+9+j*8,y+side*38,4,3,'#aaadd7')}if(p.firing){g.save();g.translate(x+24,y);g.rotate(.65);lightning(g,0,0,25,'#b7d1e7');g.restore()}}
 if(k===9){for(let n=0;n<14;n++){const yy=cy-gap/2+(n*17+p.age*35)%gap,xx=x+5+n%3*12;rect(xx,yy,12+n%3*3,1,'#d2e5d5');rect(xx+2,yy+1,4,1,'#8fbdbb')}motor(x+24,cy+gap/2+20)}
};
let codexIndex=0,previewMove=0;
codex=function(){
 state='codex';const b=bosses[codexIndex],r=bossRecord(codexIndex),seen=r.seen,complete=r.wins>0;
 panel('<h2>'+icon('bird')+'天空档案</h2><div class="codex-tabs">'+bosses.map((v,i)=>'<button data-boss-page="'+i+'" class="'+(i===codexIndex?'selected':'')+'">'+(bossRecord(i).seen?v.name:'未知 '+(i+1))+'</button>').join('')+'</div><div class="codex-layout"><div class="codex-stage theme-'+codexIndex+'"><canvas id="bossPortrait" width="320" height="288"></canvas><strong>'+(seen?b.name:'未知的天空主宰')+'</strong><small>'+(complete?'完整档案':seen?'基础资料':'尚未遭遇')+'</small></div><div class="codex-details"><p>'+(seen?b.desc:'异变模式 '+((codexIndex+1)*50)+' 分触发首次遭遇。')+'</p><div class="codex-stats"><span>累计挑战<b>'+(r.attempts||0)+'</b></span><span>挑战成功<b>'+r.wins+'</b></span><span>最长生存<b>'+Math.floor(r.longest)+' 秒</b></span></div><p>首次成功：'+(r.first?new Date(r.first).toLocaleDateString('zh-CN'):'尚未完成')+'</p><h3>招式档案</h3><div class="move-list">'+b.moves.map((name,j)=>'<button data-demo="'+j+'" '+(!seen||!complete&&j>1?'disabled':'')+' class="'+(j===previewMove?'selected':'')+'">'+icon(j%2?'gear':'scene')+'<span>'+(seen&&(complete||j<2)?name:'尚未解锁')+'</span></button>').join('')+'</div><canvas id="moveDemo" width="360" height="150"></canvas><p id="demoHint">'+(seen?moveHints[attackSpecs[codexIndex][previewMove]]:'遭遇 Boss 后解锁招式资料')+'</p><div class="codex-relic"><canvas id="codexTrophy" width="96" height="96"></canvas><span>'+trophyNames[codexIndex]+'<br><small>'+(data.bossTrophies[codexIndex]?'已永久收藏':'成功挑战此 Boss 后获得')+'</small></span></div></div></div>','codex-panel');
 trophyArt($('#codexTrophy').getContext('2d'),codexIndex,!data.bossTrophies[codexIndex]);drawCodex()
};
drawCodex=function(){
 const c=$('#bossPortrait');if(!c)return;const q=c.getContext('2d');q.clearRect(0,0,320,288);q.imageSmoothingEnabled=false;
 const r=bossRecord(codexIndex);bossArt(q,codexIndex,160,135,1.35,time,!r.seen);
 const demo=$('#moveDemo');if(!demo)return;const ctx=demo.getContext('2d');ctx.fillStyle='#1b3040';ctx.fillRect(0,0,360,150);
 if(!r.seen)return;
 const fake={id:codexIndex,attack:{j:previewMove,kind:attackSpecs[codexIndex][previewMove],originX:85,cy:260,gap:205,speed:120,warning:1.7,live:2.2,t:time%4.5}};
 ctx.save();ctx.scale(.7,.28);
 for(const h of attackGeometry(fake))effect(ctx,h,bosses[codexIndex].glow,time,fake.attack.t<1.7);
 ctx.restore();drawBird(ctx,60,75,1.1,data.skin,0,0)
};
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.bossPage!==undefined){codexIndex=+b.dataset.bossPage;previewMove=0;codex()}
 if(b.dataset.demo!==undefined&&!b.disabled){previewMove=+b.dataset.demo;codex()}
});
remasterAssets.scenery=new Image();assetReady.scenery=false;
remasterAssets.scenery.onload=()=>assetReady.scenery=true;remasterAssets.scenery.src='assets/scenery-atlas.png';
const atmosphereBackground=background;background=function(){
 atmosphereBackground();if(!assetReady.scenery)return;
 for(let x=-(scroll*.31%512);x<viewW;x+=512)g.drawImage(remasterAssets.scenery,0,data.scene*160,512,160,Math.round(x),361,512,160)
};
const releaseFight=fightStep;fightStep=function(dt){releaseFight(dt);const a=encounter?.attack;if(a&&attackActive(a)&&!a.released){a.released=true;sound('release')}};
