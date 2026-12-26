'use strict';
// V2 extends the existing fixed-step simulation; the classic path is untouched.
let bossArt,attackGeometry,beginAttack,renderEncounter,drawCodex,codex;
let mode='classic',encounter=null,encounterMark=0,specialSerial=0,battleBeat=0;
data.mutationBest=data.mutationBest||0;data.bossRecords=data.bossRecords||{};data.bossTrophies=data.bossTrophies||{};
const obstacleNames=['升降管道','伸缩管道','交错管道','旋转齿轮','开合闸门','激光屏障','坠落岩石','移动尖刺','闪电屏障','气流区域'];
const bosses=[
 {name:'机械巨鹰',color:'#8faab7',glow:'#f16c52',desc:'古代天空工厂的守卫，钢铁羽翼遮蔽航路。',moves:['能量弹幕','激光扫射','机械羽毛','高速俯冲','移动机械齿轮'],duration:30},
 {name:'雷霆之眼',color:'#697bd6',glow:'#b8f7ff',desc:'风暴中心的独眼，电弧将云海编织成牢笼。',moves:['垂直闪电','横向闪电','雷电球','环形弹幕','雷暴区域'],duration:36},
 {name:'熔岩巨龙',color:'#b84f40',glow:'#ffce65',desc:'自火山深处苏醒的巨龙，鳞甲流淌炽热熔岩。',moves:['火焰弹','扇形火焰弹幕','坠落火球','火焰柱','巨龙冲撞'],duration:42},
 {name:'虚空魔眼',color:'#75529c',glow:'#db9cf6',desc:'穿越裂隙而来的窥视者，触手扭曲周围气流。',moves:['虚空能量球','旋转能量弹幕','空间裂缝','移动能量屏障','重力异常区域'],duration:48},
 {name:'远古凤凰',color:'#d87d39',glow:'#fff0a1',desc:'天空异变的源头。金红羽翼中燃烧着不灭的黎明。',moves:['凤凰羽毛弹幕','火焰旋涡','金色能量波','多方向火焰','凤凰俯冲','全屏火焰预警','终极凤凰风暴'],duration:54}
];
const trophyNames=['机械征服者','雷霆征服者','熔岩征服者','虚空征服者','凤凰征服者','天空霸主','百战之翼'];
function bossRecord(i){return data.bossRecords[i]||(data.bossRecords[i]={seen:false,wins:0,longest:0,first:null})}
function awardBoss(i){const r=bossRecord(i);r.wins++;r.first=r.first||new Date().toISOString();r.longest=Math.max(r.longest,encounter.duration);data.bossTrophies[i]=data.bossTrophies[i]||new Date().toISOString();if(bosses.every((_,j)=>bossRecord(j).wins>0))data.bossTrophies[5]=data.bossTrophies[5]||new Date().toISOString();if(bosses.reduce((n,_,j)=>n+bossRecord(j).wins,0)>=100)data.bossTrophies[6]=data.bossTrophies[6]||new Date().toISOString();save();sound('medal')}
function modeMenu(){state='modes';panel('<h2>'+icon('bird')+'选择飞行模式</h2><div class="mode-grid"><button data-mode="classic">'+icon('scene')+'<strong>经典模式</strong><small>经典管道 · 原版飞行</small><b>最高 '+data.best+'</b></button><button data-mode="mutation">'+icon('trophy')+'<strong>天空异变</strong><small>特殊障碍 · Boss 生存挑战</small><b>最高 '+data.mutationBest+'</b></button></div>','mode-panel')}
const v2Prepare=prepare;prepare=function(){encounter=null;encounterMark=0;specialSerial=0;v2Prepare();$('#bestHud').textContent=(mode==='classic'?'经典':'异变')+' '+(mode==='classic'?data.best:data.mutationBest);$('#bossHud').hidden=true};
const v2ShowMenu=showMenu;showMenu=function(){encounter=null;$('#bossHud').hidden=true;v2ShowMenu()};
const v2Hit=hit;hit=function(){
 if(mode==='classic'){v2Hit();return}
 if(state!=='playing')return;
 if(encounter&&encounter.phase==='fight'){const r=bossRecord(encounter.id);r.longest=Math.max(r.longest,encounter.elapsed)}
 state='dying';deadTime=0;flash=.16;sound('hit');bird.v=-120;newBest=score>data.mutationBest;data.mutationBest=Math.max(score,data.mutationBest);unlock();freshMedals=reconcileMedals(false);save();
};
function specialType(s,n){if(s<20)return -1;const allowed=s<50?[0,1,2,9]:s<100?[0,1,2,3,4,5,6,7,9]:[0,1,2,3,4,5,6,7,8,9];return allowed[n%allowed.length]}
function tagPipe(p,forced){
 p.kind=forced===undefined?(++specialSerial%3===0?-1:specialType(score,specialSerial)):forced;
 p.baseCy=p.cy;p.baseGap=p.gap;p.age=0;p.phase=specialSerial*.7;
 if(p.kind===2){p.cy=p.baseCy=Math.max(170,Math.min(370,p.cy+(specialSerial%2?32:-32)))}
 if(p.kind>=3){p.safeCy=p.cy;p.safeGap=Math.max(164,p.gap);p.cy=263;p.gap=526}
}
const v2Fill=fillPipes;fillPipes=function(){
 if(mode==='classic'){v2Fill();return}
 if(encounter)return;
 v2Fill();for(const p of pipes)if(p.kind===undefined)tagPipe(p);
};
function safeCenter(p){return p.safeCy??p.cy}
function hazardY(p){return safeCenter(p)<265?Math.min(466,safeCenter(p)+(p.safeGap||p.gap)/2+46):Math.max(64,safeCenter(p)-(p.safeGap||p.gap)/2-46)}
function nearCircle(x,y,r){return (bird.x-x)**2+(bird.y-y)**2<(r+11)**2}
function nearBox(x,y,w,h){const dx=bird.x-Math.max(x,Math.min(bird.x,x+w)),dy=bird.y-Math.max(y,Math.min(bird.y,y+h));return dx*dx+dy*dy<121}
function obstacleStep(p,dt){
 if(p.kind<0)return;
 p.age+=dt;const k=p.kind,s=Math.sin(p.age*.9+p.phase);
 if(k===0)p.cy=p.baseCy+s*22;
 if(k===1)p.gap=p.baseGap+18+18*s;
 if(k===2)return;
 // Every replacement gate preserves a visible flight corridor at least 164 units wide.
 const y=hazardY(p),armed=p.age>1.6;
 p.active=armed;p.hy=y;p.hx=p.x+24;
 if(k===3&&armed&&nearCircle(p.hx,y,30))hit();
 if(k===4){p.open=(Math.sin(p.age*1.2)+1)/2;p.hazardTop=safeCenter(p)-(p.safeGap/2+32*p.open);p.hazardBottom=safeCenter(p)+(p.safeGap/2+32*p.open);if(armed&&(nearBox(p.x,0,48,p.hazardTop)||nearBox(p.x,p.hazardBottom,48,526-p.hazardBottom)))hit()}
 if(k===5||k===8){p.firing=armed&&p.age%3.6>1.6&&p.age%3.6<2.5;if(p.firing&&nearBox(p.x+12,y-40,20,80))hit()}
 if(k===6){p.rockY=Math.min(y,30+p.age*64);if(armed&&nearCircle(p.hx,p.rockY,20))hit()}
 if(k===7){p.hy=y+Math.sin(p.age*1.7)*14;if(armed&&nearBox(p.x+5,p.hy-18,38,36))hit()}
 if(k===9&&Math.abs(bird.x-p.hx)<36){bird.v+=Math.sin(p.age*.8)>0?-65*dt:65*dt}
}
function newEncounter(){
 const stage=score/50,id=stage<=5?stage-1:Math.floor(Math.random()*5);
 const r=bossRecord(id);r.seen=true;
 encounter={id,phase:'drain',t:0,elapsed:0,duration:Math.min(60,bosses[id].duration+Math.min(r.wins,3)*2),cycle:0,attack:null,exit:0};
 encounterMark=score;for(const p of pipes)p.passed=true;
 pipes=pipes.filter(p=>p.x<bird.x+364);save();sound('bossAlarm');
}
function attackActive(a){return a&&a.t>=a.warning&&a.t<a.warning+a.live}
function fightStep(dt){
 const e=encounter;if(!e)return;
 e.t+=dt;
 if(e.phase==='drain'){
  if(pipes.length===0){e.phase='entry';e.t=0;sound('bossAlarm')}
 }else if(e.phase==='entry'){
  if(e.t>=3){e.phase='fight';e.t=0;beginAttack(e)}
 }else if(e.phase==='fight'){
  e.elapsed=Math.min(e.duration,e.elapsed+dt);
  if(!e.attack)beginAttack(e);
  e.attack.t+=dt;
  if(attackActive(e.attack)){
   const a=e.attack;
   if(a.name.includes('重力')){if(Math.abs(bird.y-a.cy)>a.gap/2)bird.v+=45*dt}
   else for(const h of attackGeometry(e))if(h.type==='circle'?nearCircle(h.x,h.y,h.r):nearBox(h.x,h.y,h.w,h.h)){hit();break}
  }
  if(e.attack.t>e.attack.warning+e.attack.live+e.attack.fade)e.attack=null;
  if(e.elapsed>=e.duration&&state==='playing'){awardBoss(e.id);e.phase='exit';e.t=0;e.attack=null;sound('record')}
 }else if(e.phase==='exit'&&e.t>=2.5){encounter=null;pipes=[];$('#bossHud').hidden=true;return}
 $('#bossHud').hidden=false;
 $('#bossName').textContent=bosses[e.id].name;
 $('#bossPhase').textContent=e.phase==='drain'?'战斗区清空中':e.phase==='entry'?'警报 · 即将登场':e.phase==='exit'?'挑战成功':(e.attack?.name||'准备下一招');
 $('#bossProgress').style.width=(e.elapsed/e.duration*100)+'%';
 $('#bossTime').textContent=Math.floor(e.elapsed)+' / '+e.duration+' 秒';
}
const v2Update=update;update=function(dt){
 if(mode==='classic'){v2Update(dt);return}
 if(state==='playing'){
  if(!encounter&&score>0&&score%50===0&&score!==encounterMark)newEncounter();
  for(const p of pipes)obstacleStep(p,dt);
 }
 v2Update(dt);
 if(state==='playing'){fightStep(dt);if(!encounter&&score>0&&score%50===0&&score!==encounterMark)newEncounter()}
};
function gear(ctx,x,y,r,t,col='#92afba'){
 ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.rotate(t);
 for(let n=0;n<12;n++){ctx.rotate(Math.PI/6);rect(-4,-r-4,8,12,'#263b47',ctx);rect(-2,-r-2,4,8,col,ctx)}
 for(let yy=-r;yy<=r;yy+=2){const span=Math.floor(Math.sqrt(Math.max(0,r*r-yy*yy)));rect(-span,yy,span*2,2,yy<0?col:'#4a6473',ctx)}
 rect(-9,-9,18,18,'#223947',ctx);rect(-5,-5,10,10,'#d1d9c2',ctx);rect(-2,-2,4,4,'#5e7282',ctx);ctx.restore()
}
function rock(ctx,x,y,scale=1,hot=false){ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.scale(scale,scale);const rows=[12,26,34,40,38,32,20];rows.forEach((w,i)=>{rect(-w/2,-19+i*6,w,6,'#343e4b',ctx);rect(-w/2+3,-18+i*6,w-6,4,i<3?(hot?'#ec9655':'#9a9a91'):(hot?'#ad523e':'#626e75'),ctx)});rect(-11,-9,8,3,'#c4c7ae',ctx);rect(3,0,3,12,'#434e5b',ctx);ctx.restore()}
function lightning(ctx,x,y,h,col){for(let n=0;n<h;n+=8){const xx=x+(n%24<12?-4:4);rect(xx,y+n,5,8,col,ctx);rect(xx+1,y+n,2,8,'#f6ffff',ctx)}}
function drawObstacle(p){
 const k=p.kind;if(k===undefined||k<0)return;
 const x=p.x,y=p.hy??hazardY(p),cy=safeCenter(p),safe=p.safeGap||p.gap;
 if(k<=2){rect(x-1,cy-5,3,10,'#ffdd86');return}
 // Portal housings and illuminated edge markings communicate the safe passage.
 rect(x-4,cy-safe/2-12,56,6,'#314752');rect(x-4,cy+safe/2+6,56,6,'#314752');
 for(let j=0;j<6;j++){rect(x+j*8,cy-safe/2-10,4,3,'#e8bd66');rect(x+j*8,cy+safe/2+7,4,3,'#e8bd66')}
 if(k===3)gear(g,x+24,y,30,time,'#a6bbc4');
 if(k===4){rawPipe(x,0,p.hazardTop??cy-safe/2,true);rawPipe(x,p.hazardBottom??cy+safe/2,526-(p.hazardBottom??cy+safe/2),false);for(let j=6;j<44;j+=12)rect(x+j,(p.hazardTop??cy-safe/2)-10,5,6,'#e8b35e')}
 if(k===5){rect(x+5,y-48,38,12,'#263b4c');rect(x+9,y+36,30,12,'#526c80');rect(x+14,y-44,20,5,'#f76e6b');if(p.firing){rect(x+12,y-36,20,72,'#fa6b72');rect(x+19,y-36,6,72,'#fff2cf')}else for(let j=0;j<8;j++)rect(x+22,y-32+j*9,2,4,'#e9a29b')}
 if(k===6)rock(g,x+24,p.rockY??y);
 if(k===7){rect(x-2,y+18,52,6,'#45606e');for(let j=0;j<4;j++)for(let a=0;a<5;a++)rect(x+j*12+a,y-14+a*5,10-a*2,5,a<2?'#d1d9d1':'#607883')}
 if(k===8){rect(x+4,y-45,40,8,'#3d536c');rect(x+4,y+38,40,8,'#3d536c');if(p.firing)lightning(g,x+24,y-36,72,'#9cbaff');else rect(x+20,y-22,8,44,'#9cbaff44')}
 if(k===9){for(let n=0;n<7;n++){let yy=cy-safe/2+(n*26+time*25)%safe;rect(x+5+n%3*10,yy,18,2,'#d2f2d4');rect(x+21+n%3*10,yy-4,2,4,'#a4e4da')}}
 if(!p.active){rect(x+16,y-57,16,3,'#f1ca78');rect(x+22,y-65,4,6,'#f1ca78')}
}
const v2Render=render;render=function(){v2Render();if(mode==='mutation'){for(const p of pipes)drawObstacle(p);renderEncounter()}if(state==='codex')drawCodex()};
const rawPipe=pipe;pipe=function(x,y,h,cap){if(mode==='mutation'){const p=pipes.find(p=>p.x===x);if(p&&p.kind>=3)return}rawPipe(x,y,h,cap)};
// Draw gate machinery with the original pipe renderer without recursive suppression.

function trophyArt(ctx,id,locked){
 ctx.clearRect(0,0,96,96);ctx.imageSmoothingEnabled=false;
 // Individually sculpted bases, crest and boss miniature for each trophy.
 rect(19,80,58,9,locked?'#39454f':'#8c6239',ctx);rect(23,77,50,5,locked?'#58606a':'#ebbd64',ctx);
 if(id<5){bossArt(ctx,id,48,38,.48,0,locked);rect(43,59,10,18,locked?'#58606a':'#e3b760',ctx)}
 if(id===5){for(let j=0;j<8;j++){rect(10+j*9,25+Math.abs(3-j)*3,8,30,locked?'#39454f':'#a06e39',ctx);rect(12+j*9,25+Math.abs(3-j)*3,3,23,locked?'#58606a':'#ffe295',ctx)}bossArt(ctx,4,48,43,.42,0,locked);rect(34,66,28,12,locked?'#58606a':'#e8bd64',ctx)}
 if(id===6){for(let s of [-1,1])for(let n=0;n<8;n++)rect(45+s*(8+n*4),26+n*3,5,31-n*2,locked?'#58606a':'#d7b969',ctx);gear(ctx,48,48,22,0,locked?'#58606a':'#eac16c');rect(35,44,26,8,locked?'#39454f':'#fff0b9',ctx);rect(40,64,16,12,locked?'#58606a':'#e8bd64',ctx)}
 if(!locked){rect(24,79,40,2,'#fff0ad',ctx);rect(64,80,7,5,'#c79248',ctx)}
}
const medalMuseum=museum;
museum=function(tab='medals'){
 if(tab!=='trophies'){medalMuseum();const p=$('.panel');p.insertAdjacentHTML('afterbegin','<div class="collection-tabs"><button data-collection="medals" class="selected">飞行奖牌</button><button data-collection="trophies">Boss 奖杯</button></div>');return}
 state='medals';const wins=bosses.reduce((n,_,i)=>n+bossRecord(i).wins,0);
 panel('<h2>'+icon('trophy')+'Boss 奖杯</h2><div class="collection-tabs"><button data-collection="medals">飞行奖牌</button><button data-collection="trophies" class="selected">Boss 奖杯</button></div><div class="trophy-gallery">'+trophyNames.map((n,i)=>{
 const date=data.bossTrophies[i],value=i<5?Math.min(1,bossRecord(i).wins):i===5?bosses.filter((_,j)=>bossRecord(j).wins).length:Math.min(100,wins),goal=i<5?1:i===5?5:100;
 return '<article class="medal-card '+(date?'earned':'unearned')+'"><canvas id="bossTrophy'+i+'" width="96" height="96"></canvas><h3>'+n+'</h3><p>'+(i<5?'成功挑战'+bosses[i].name:i===5?'成功挑战全部 5 位 Boss':'累计成功挑战 100 次 Boss')+'</p><span class="medal-status">'+(date?'已收藏':icon('lock')+'未解锁')+'</span><div class="progress-track"><i style="width:'+value/goal*100+'%"></i></div><small>'+value+' / '+goal+'</small><time>'+(date?new Date(date).toLocaleDateString('zh-CN'):'尚未获得')+'</time></article>'
 }).join('')+'</div>','museum-panel');trophyNames.forEach((_,i)=>trophyArt($('#bossTrophy'+i).getContext('2d'),i,!data.bossTrophies[i]))
};
const v2Records=records;records=function(){v2Records();$('.panel h2').insertAdjacentHTML('afterend','<div class="stat">异变最高分<b>'+data.mutationBest+'</b></div>')};
const v2Display=displayView;displayView=function(view){if(view==='modes')modeMenu();else if(view==='codex')codex();else v2Display(view)};
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.mode){mode=b.dataset.mode;data.lastMode=mode;save();navigation.length=0;prepare();b.blur()}
 if(b.dataset.action==='codex'){navigation.push(state);codex()}
 if(b.dataset.collection)museum(b.dataset.collection);
});
const menuButtons=$('.menu-row');menuButtons.insertAdjacentHTML('beforeend',action('codex','Boss 图鉴','bird'));
$('.logo-subtitle').textContent='V2.0 · 天空异变';
$('#game').insertAdjacentHTML('beforeend','<div id="bossHud" hidden><strong id="bossName"></strong><span id="bossPhase"></span><div class="boss-progress"><i id="bossProgress"></i></div><small id="bossTime"></small></div>');
const v2Sound=sound;sound=function(s){
 if(s==='bossAlarm'){[220,330,220,440].forEach((f,i)=>setTimeout(()=>tone(f,.17,data.sfx*.14,'square'),i*160))}
 else if(s==='bossWarn')tone(440+(encounter?.id||0)*70,.15,data.sfx*.12,'sawtooth',220);
 else if(s==='special')tone(260+(specialSfxAt%10)*40,.08,data.sfx*.08,['triangle','square','sawtooth'][specialSfxAt%3]);
 else v2Sound(s)
};
let specialSfxAt=-1;
const v2ObstacleStep=obstacleStep;obstacleStep=function(p,dt){v2ObstacleStep(p,dt);if(p.kind>=0&&p.active&&!p.sounded&&p.x<bird.x+150){p.sounded=true;specialSfxAt=p.kind;sound('special')}};

save();
