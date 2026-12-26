'use strict';
const $=s=>document.querySelector(s),c=$('#world'),g=c.getContext('2d');g.imageSmoothingEnabled=false;
const KEY='skywing-save-v1',defaults={best:0,plays:0,skin:0,scene:0,music:.25,sfx:.6,unlocked:[0],resolution:"auto"};
let data;try{data={...defaults,...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch{data={...defaults}}
const skins=['经典黄色','天蓝小鸟','赤红小鸟','翡翠小鸟','紫晶小鸟','雪白小鸟','暗夜小鸟','黄金小鸟','彩虹小鸟','传奇凤凰'],req=[0,5,10,20,35,50,75,100,200,500],colors=['#ffcf43','#55c9f4','#ef6650','#50cb8e','#b189e3','#f4f4e4','#62718d','#edb52d','#f28ab0','#f18432'];
const scenes=[['晴朗白天','#86d6df','#b9e9dd','#83c6ae','#5da24a','#79b943','#cead71'],['黄昏夕阳','#e8a38a','#f8d5a2','#b8a0ab','#866689','#a5a251','#b08069'],['星空夜晚','#263d69','#6d88b3','#4a6a86','#375c70','#5e8f7b','#6a7185'],['绿色森林','#90c8b5','#c7dfb1','#78aa91','#36795d','#599d4a','#ad8b62'],['冬日雪景','#a3cedf','#f4f6ed','#c1dbe1','#8cacb9','#edf5ed','#a2aebd'],['金色沙漠','#edcc8c','#fceac1','#d9ad73','#c79652','#d8bb67','#b68b52']];
function save(){try{localStorage.setItem(KEY,JSON.stringify(data))}catch{}$('#menuBest').textContent=data.best}
function unlock(){let added=[];req.forEach((r,i)=>{if(Math.max(data.best,data.mutationBest||0)>=r&&!data.unlocked.includes(i)){data.unlocked.push(i);added.push(skins[i])}});if(added.length){sound('unlock');toast('新外观解锁：'+added.join('、'))}save()}

let state='menu',time=0,scroll=0,bird={x:99,y:280,v:0,a:0},pipes=[],score=0,spawn=0,deadTime=0,newBest=false,flash=0,particles=[],last=0,acc=0;
let viewW=360;
const resolutions=['auto','640x360','960x540','1280x720','1920x1080','720x1280','1080x1920'];
function resizeGame(){
 const bounds=$('#game').getBoundingClientRect(), width=bounds.width||window.innerWidth||360, height=bounds.height||window.innerHeight||640, ratio=width/height;
 if(!resolutions.includes(data.resolution))data.resolution='auto';
 viewW=640*ratio;
 let rw,rh;
 if(data.resolution==='auto'){rh=640;rw=Math.round(viewW)}
 else {let [w,h]=data.resolution.split('x').map(Number);rh=Math.round(Math.sqrt(w*h/ratio));rw=Math.round(rh*ratio)}
 if(c.width!==Math.max(1,rw))c.width=Math.max(1,rw);if(c.height!==Math.max(1,rh))c.height=Math.max(1,rh);g.imageSmoothingEnabled=false;
 // The horizontal world expands; neither physics nor existing obstacles move.
 if(state==='menu'||state==='ready')bird.x=Math.min(99,viewW*.275);
 last=0;acc=0;
 if($('#renderSize'))$('#renderSize').textContent=c.width+' × '+c.height+' · 最近邻像素渲染';
}
window.addEventListener('resize',resizeGame);
window.addEventListener('orientationchange',()=>requestAnimationFrame(resizeGame));
window.visualViewport?.addEventListener('resize',resizeGame);
document.addEventListener('fullscreenchange',()=>{resizeGame();$('#fullscreen').setAttribute('aria-label',document.fullscreenElement?'退出全屏':'全屏')});
let ac;
function safeAudioCall(fn){try{const result=fn();if(result?.catch)result.catch(()=>{});return result}catch{return null}}
function audio(){
 const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
 if(!ac)ac=safeAudioCall(()=>new Audio());
 if(ac?.state==='suspended')safeAudioCall(()=>ac.resume());
}
function tone(f,d,v,type='square',end){
 if(!ac||!f||!v||ac.state!=='running')return;
 safeAudioCall(()=>{
  const o=ac.createOscillator(),a=ac.createGain();
  o.type=type;o.frequency.setValueAtTime(f,ac.currentTime);
  if(end)o.frequency.exponentialRampToValueAtTime(end,ac.currentTime+d);
  a.gain.setValueAtTime(v,ac.currentTime);a.gain.exponentialRampToValueAtTime(.0001,ac.currentTime+d);
  o.connect(a);a.connect(ac.destination);o.onended=()=>{o.disconnect();a.disconnect()};o.start();o.stop(ac.currentTime+d)
 });
}
function sound(s){const v=data.sfx*.12;if(s==='flap')tone(620,.09,v,'square',980);if(s==='click')tone(460,.06,v);if(s==='score'){tone(880,.1,v);setTimeout(()=>tone(1320,.12,v),80)}if(s==='hit')tone(160,.22,v,'sawtooth',35);if(s==='end')tone(280,.4,v,'triangle',70);if(s==='record'||s==='unlock')[523,659,784,1047].forEach((f,i)=>setTimeout(()=>tone(f,.2,v),i*100))}
function toast(t){$('#toast').textContent=t;$('#toast').hidden=false;setTimeout(()=>$('#toast').hidden=true,3500)}
function rect(x,y,w,h,col,ctx=g){ctx.fillStyle=col;ctx.fillRect(Math.round(x),Math.round(y),w,h)}
const sprite=[
'      XXXXXXX       ',
'    XXAAAAAAAXX     ',
'   XAAAAAAAAAAAX    ',
'  XAAAHHHAAAWWWWX   ',
' XAAHHHHHAAWWKWWWX  ',
' XAHHHHHHHAWWKKWWX  ',
'XAAHHHHHHHAAWWWWWX  ',
'XAAAAAAAAAAAWWWWX   ',
'XAAAAAAAXXXXXXXXXXX ',
'XAAAAAAXOOOOOOOOOOOX',
' XAAAAAAXXXXXXXXXXX ',
' XAAAAAAAABBBBX     ',
'  XXAAAAABBBBXX     ',
'    XXBBBBBXX       ',
'      XXXXX        '];
function drawBird(ctx,x,y,scale=2,index=data.skin,frame=0,angle=0){ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.rotate(angle);const pal={X:'#303a30',A:colors[index],H:index===6?'#8591a9':'#fff2a2',W:'#fffce9',K:'#293c36',O:index===9?'#ed5141':'#f18a3d',B:index===5?'#cfdbde':'#e7a339'};sprite.forEach((row,j)=>[...row].forEach((v,i)=>{if(pal[v]){ctx.fillStyle=index===8&&v==='A'?['#ed776c','#eacb54','#7bc68c','#70b6da'][Math.floor(j/4)]:pal[v];ctx.fillRect((i-10)*scale,(j-7)*scale,scale,scale)}}));let yy=[0,2,5][frame%3];ctx.fillStyle=pal.X;ctx.fillRect(-9*scale,yy*scale,8*scale,4*scale);ctx.fillStyle=pal.H;ctx.fillRect(-8*scale,yy*scale,6*scale,2*scale);if(index===9){ctx.fillStyle='#ffdd68';ctx.fillRect(-12*scale,2*scale,3*scale,scale);ctx.fillRect(-14*scale,4*scale,4*scale,scale)}ctx.restore()}
function cloud(x,y,s){g.save();g.translate(Math.round(x),y);g.scale(s,s);const shade=data.scene===2?'#607ba1':'#cceae3',light=scenes[data.scene][2];rect(0,12,64,16,shade);rect(7,5,16,20,light);rect(21,0,23,25,light);rect(40,9,26,15,light);rect(-6,17,76,7,light);g.restore()}
function background(){const p=scenes[data.scene];rect(0,0,viewW,640,p[1]);if(data.scene===2){for(let i=0;i<Math.ceil(viewW/9);i++){rect((i*73)%viewW,(i*43)%viewW,Math.sin(time*2+i)>0?2:1,2,'#f8edc0')}rect(viewW-87,72,26,26,'#fff0bf');rect(viewW-94,66,23,23,p[1])}else{rect(viewW-82,78,24,24,data.scene===1?'#ffe4a2':'#fff1b5');rect(viewW-86,82,32,16,data.scene===1?'#ffe4a2':'#fff1b5')}
for(let i=0;i<Math.ceil(viewW/98)+3;i++)cloud(((i*98-scroll*.13)%(viewW+290)+(viewW+290))%(viewW+290)-120,115+(i*53)%170,.7+(i%3)*.25);
for(let i=-1;i<Math.ceil(viewW/90)+1;i++){let x=i*90-(scroll*.2%90),h=42+(i*i*13)%45;rect(x,490-h,90,h,p[3]);rect(x+10,480-h,65,12,p[3]);rect(x+24,472-h,38,10,p[3])}
if(data.scene===0||data.scene===1||data.scene===2){for(let i=-1;i<Math.ceil(viewW/34)+1;i++){let x=i*34-(scroll*.3%34),h=25+((i+15)*31)%75;rect(x,510-h,27,h,p[3]);rect(x+3,506-h,21,h,'#a8d4bc');for(let yy=0;yy<h-10;yy+=12)for(let xx=0;xx<2;xx++)rect(x+5+xx*11,515-h+yy,4,5,p[2])}}
for(let i=-1;i<Math.ceil(viewW/50)+1;i++){let x=i*50-(scroll*.48%50);let h=22+(i+12)%3*9;rect(x+21,508-h,7,h+25,'#7c9260');for(let j=0;j<3;j++)rect(x+5+j*3,500-h-j*7,39-j*6,18,p[4]);rect(x+10,490-h,10,3,p[3])}
rect(0,529,viewW,111,p[6]);rect(0,526,viewW,12,'#314e36');rect(0,526,viewW,4,'#e0f29a');rect(0,530,viewW,7,p[5]);for(let i=-1;i<Math.ceil(viewW/16)+1;i++){let x=i*16-(scroll%16);rect(x,535,8,6,p[5]);rect(x+8,539,8,4,'#48793e');rect(x,545,16,3,'#f0d391')}for(let i=0;i<Math.ceil(viewW*.38);i++){let x=((i*47-scroll)%(viewW+10)+(viewW+10))%(viewW+10);let y=555+(i*29)%85;rect(x,y,3+i%4,2,i%3===0?'#e4c58b':'#b49259')}
if(data.scene===4){for(let i=0;i<Math.ceil(viewW/11);i++)rect((i*47+time*12)%viewW,(i*83+time*20)%526,2,2,'#fff')}if(data.scene===3){for(let i=0;i<9;i++)rect((i*57+time*8)%viewW,190+(i*31+time*15)%330,3,2,'#d7eb85')}if(data.scene===5){for(let i=0;i<Math.ceil(viewW/34)+1;i++)rect((i*43-time*30+viewW*10)%viewW,470+i%4*9,3,1,'#f7df9c')}}
function pipe(x,y,h,capBottom){if(h<=0)return;const p=scenes[data.scene],base=data.scene===5?'#c7a657':data.scene===4?'#81b4b9':'#77b84c',dark=data.scene===2?'#325d63':'#365b36';rect(x,y,48,h,dark);rect(x+3,y,42,h,base);rect(x+5,y,7,h,'#c1df7a');rect(x+12,y,5,h,'#9dce60');rect(x+36,y,7,h,'#57913e');rect(x+43,y,3,h,'#426e35');for(let j=10;j<h-4;j+=31)rect(x+21,y+j,13,2,'#ffffff18');const cy=capBottom?y+h-20:y;rect(x-4,cy,56,20,dark);rect(x-1,cy+3,50,14,base);rect(x+1,cy+3,9,13,'#c5e88a');rect(x+11,cy+3,31,3,'#a7d56b');rect(x+41,cy+6,6,11,'#508438');rect(x-1,cy+17,50,2,'#4a7439')}
function medal(ctx,rank){ctx.clearRect(0,0,40,40);rect(10,2,8,15,'#df7960',ctx);rect(22,2,8,15,'#589bad',ctx);let col=['#b98557','#b4c6ca','#f1c655','#83dae1','#c4a1e8','#f2d975'][rank];for(let y=0;y<7;y++){let w=[12,20,24,28,24,20,12][y];rect((40-w)/2,13+y*3,w,3,'#44523c',ctx);rect((40-w)/2+2,14+y*3,w-4,2,col,ctx)}rect(18,20,4,11,'#fff0bb',ctx);rect(15,23,10,4,'#fff0bb',ctx)}
function showMenu(){state='menu';$('#menu').hidden=false;$('#modal').hidden=true;$('#ready').hidden=true;$('#hud').hidden=true;$('#pause').hidden=true;$('#score').hidden=true;$('#bestHud').textContent='BEST\n'+data.best;pipes=[];save()}
function prepare(){score=0;pipes=[];spawn=0;bird={x:Math.min(99,viewW*.275),y:260,v:0,a:0};$('#menu').hidden=true;$('#modal').hidden=true;$('#ready').hidden=false;$('#hud').hidden=false;$('#pause').hidden=false;$('#score').hidden=false;$('#score').textContent=0;$('#bestHud').textContent='BEST\n'+data.best;state='ready'}
function flap(){audio();if(state==='ready'){state='playing';$('#ready').hidden=true;data.plays++;save();pipes=[];fillPipes()}if(state==='playing'){bird.v=-285;sound('flap');for(let i=0;i<4;i++)particles.push({x:bird.x-10,y:bird.y,vx:-30-Math.random()*50,vy:(Math.random()-.5)*50,life:.35,col:'#fff4ba'})}}
function fillPipes(){
 const d=difficulty(score);
 if(!pipes.length){pipes.push({x:bird.x+364,cy:270,gap:d.gap,passed:false})}
 while(pipes[pipes.length-1].x<viewW+22){
  const prev=pipes[pipes.length-1];
  pipes.push({x:prev.x+d.speed*1.85,cy:Math.max(150,Math.min(390,prev.cy+(Math.random()-.5)*160)),gap:d.gap,passed:false});
 }
}
function difficulty(s){return{speed:Math.min(150,101+(s>=20?12:0)+Math.max(0,s-100)*.12),gap:Math.max(126,164-(s>=50?14:0)-Math.max(0,s-100)*.06)}}
function hit(){if(state!=='playing')return;state='dying';deadTime=0;flash=.16;sound('hit');bird.v=-120;newBest=score>data.best;if(newBest)data.best=score;unlock();save()}
function results(){state='over';sound(newBest?'record':'end');let rank=[10,25,50,100,200,500].filter(v=>score>=v).length-1;panel('<h2>飞行结束</h2><p>'+(newBest?'<span class="new">新纪录！天空因你更精彩</span>':'每一次振翅，都是新的可能。')+'</p><div class="medal">'+(rank>=0?'<canvas id="medal" width="40" height="40"></canvas>'+['铜牌','银牌','金牌','钻石奖牌','大师奖牌','传奇奖牌'][rank]:'再得 '+(10-score)+' 分，赢取首枚奖牌')+'</div><div class="stat">本次得分 <b>'+score+'</b></div><div class="stat">历史最高 <b>'+data.best+'</b></div><button class="primary" data-action="start">再玩一次</button><button data-action="home">返回主菜单</button>');if(rank>=0)medal($('#medal').getContext('2d'),rank);if(newBest)for(let i=0;i<60;i++)particles.push({x:Math.random()*viewW,y:-Math.random()*200,vx:(Math.random()-.5)*50,vy:60+Math.random()*70,life:4,col:colors[i%10]})}
function panel(html){$('#modal').innerHTML='<div class="panel">'+html+'</div>';$('#modal').hidden=false}
function pause(){if(state==='playing'||state==='ready'){let prev=state;state='paused';window.resumeState=prev;panel('<h2>稍作停留</h2><p>天空会等你。</p><button class="primary" data-action="resume">继续飞行</button><button data-action="home">返回主菜单</button>')}}
function collection(){state='skins';panel('<h2>选择你的飞行伙伴</h2><p>10 种外观 · 相同的飞行能力</p><div class="grid">'+skins.map((n,i)=>'<button data-skin="'+i+'" class="'+(data.skin===i?'selected ':'')+(!data.unlocked.includes(i)?'locked':'')+'"><canvas width="60" height="44" id="skin'+i+'"></canvas>'+n+'<small>'+(data.unlocked.includes(i)?(data.skin===i?'已选择':'已解锁'):'最高分达到 '+req[i]+' 解锁')+'</small></button>').join('')+'</div><button data-action="home">返回主菜单</button>');skins.forEach((_,i)=>drawBird($('#skin'+i).getContext('2d'),30,21,2,i,1))}
function sceneMenu(){state='scenes';panel('<h2>下一站，去哪里？</h2><p>六个世界，同一份飞行热爱。</p><div class="grid">'+scenes.map((p,i)=>'<button data-scene="'+i+'" class="'+(data.scene===i?'selected':'')+'" style="background:'+p[1]+'"><span style="display:block;color:'+p[4]+';font-size:22px">▟▙ ▟▙</span>'+p[0]+'</button>').join('')+'</div><button data-action="home">返回主菜单</button>')}
function settings(){state='settings';panel('<h2>游戏设置</h2><p>调到最喜欢的飞行节奏</p><label>背景音乐 <output id="mv">'+Math.round(data.music*100)+'%</output><input type="range" min="0" max="100" value="'+data.music*100+'" data-volume="music"></label><label>游戏音效 <output id="sv">'+Math.round(data.sfx*100)+'%</output><input type="range" min="0" max="100" value="'+data.sfx*100+'" data-volume="sfx"></label><label>画面分辨率<select id="resolution" aria-label="画面分辨率">'+resolutions.map(r=>'<option value="'+r+'" '+(data.resolution===r?'selected':'')+'>'+(r==='auto'?'自动适配（默认）':r.replace('x',' × '))+'</option>').join('')+'</select><small id="renderSize"></small></label><p>手动选项控制渲染像素预算，画面比例跟随屏幕。<br>点击 / 鼠标左键 / 空格：振翅<br>P / Esc：暂停 · 切换后台自动暂停<br>进度自动保存在此浏览器中</p><button data-action="home">返回主菜单</button>');resizeGame()}
document.addEventListener('change',e=>{if(e.target.id==='resolution'){data.resolution=e.target.value;save();resizeGame()}});
document.addEventListener('input',e=>{let k=e.target.dataset.volume;if(k){data[k]=e.target.value/100;$('#'+(k==='music'?'mv':'sv')).textContent=e.target.value+'%';save()}});
c.addEventListener('pointerdown',e=>{if(e.button===0){e.preventDefault();flap()}});
$('#ready').addEventListener('pointerdown',e=>{e.preventDefault();flap()});
$('#pause').onclick=()=>pause();
$('#sound').onclick=()=>{
 audio();
 if(data.music>0){data.musicRestore=data.music;data.music=0}
 else data.music=data.musicRestore>0?data.musicRestore:.25;
 save();
 if(typeof syncTools==='function')syncTools()
};
$('#fullscreen').onclick=async()=>{
 try{
  if(document.fullscreenElement||document.webkitFullscreenElement){
   const exit=document.exitFullscreen||document.webkitExitFullscreen;
   if(exit)await exit.call(document);
  }else{
   const enter=document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen;
   if(!enter){toast('此浏览器不支持全屏，可添加到主屏幕使用');return}
   await enter.call(document.documentElement,{navigationUI:'hide'});
  }
 }catch{toast('全屏未能开启，请再次点击或继续普通模式')}
};

document.addEventListener('keydown',e=>{if(e.code==='Space'&&!e.target?.matches?.('input,select,button')){e.preventDefault();if(!e.repeat)flap()}if(e.code==='Escape'||e.code==='KeyP'){if(state==='paused'){state=window.resumeState;$('#modal').hidden=true}else pause()}});
document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();safeAudioCall(()=>ac?.suspend())}else{last=0;safeAudioCall(()=>ac?.resume())}});
function update(dt){time+=dt;if(!['paused','dying','over'].includes(state))scroll+=dt*(state==='playing'?difficulty(score).speed:22);if(state==='playing'){const d=difficulty(score);bird.v+=810*dt;bird.y+=bird.v*dt;bird.a=Math.max(-.4,Math.min(1.4,(bird.v+70)/450));fillPipes();for(let p of pipes){p.x-=d.speed*dt;if(!p.passed&&p.x+52<bird.x-13){p.passed=true;score++;sound('score');$('#score').textContent=score}let r=11;
const circleRect=(x,y,w,h)=>{let dx=bird.x-Math.max(x,Math.min(bird.x,x+w)),dy=bird.y-Math.max(y,Math.min(bird.y,y+h));return dx*dx+dy*dy<r*r};
if(circleRect(p.x-4,0,56,p.cy-p.gap/2)||circleRect(p.x-4,p.cy+p.gap/2,56,526-p.cy-p.gap/2))hit()}pipes=pipes.filter(p=>p.x>-70);if(bird.y-11<=0||bird.y+11>=526)hit()}if(state==='dying'){deadTime+=dt;bird.v+=950*dt;bird.y=Math.min(515,bird.y+bird.v*dt);bird.a=Math.min(1.55,bird.a+dt*4);if(deadTime>.85)results()}flash=Math.max(0,flash-dt);for(let p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt}particles=particles.filter(p=>p.life>0)}
function render(){g.setTransform(c.height/640,0,0,c.height/640,0,0);background();for(let p of pipes){pipe(p.x,0,p.cy-p.gap/2,true);pipe(p.x,p.cy+p.gap/2,526-p.cy-p.gap/2,false)}if(['playing','dying','over','paused','ready'].includes(state))drawBird(g,bird.x,bird.y,2,data.skin,Math.floor(time*10)%3,bird.a);else if(state==='menu'){const menuCanvas=$('#menuBird');if(!menuCanvas)return;const mg=menuCanvas.getContext('2d');mg.clearRect(0,0,120,80);mg.imageSmoothingEnabled=false;drawBird(mg,60,40+Math.sin(time*3)*4,3,data.skin,Math.floor(time*8)%3,0)};for(let p of particles)rect(p.x,p.y,3,3,p.col);if(flash)rect(0,0,viewW,640,'#ffffff99')}
function frame(t){requestAnimationFrame(frame);if(!last)last=t;let dt=Math.min((t-last)/1000,.05);last=t;if(state!=='paused'){acc+=dt;while(acc>=1/120){update(1/120);acc-=1/120}}render()}
unlock();$('.scene-link').textContent=scenes[data.scene][0]+' · 更换场景';save();resizeGame();requestAnimationFrame(frame);
