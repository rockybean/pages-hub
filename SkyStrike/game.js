'use strict';
const $=id=>document.getElementById(id),canvas=$('game'),ctx=canvas.getContext('2d');
let W=600,H=720;
const BALANCE={enemyBulletSpeed:{normal:210,fast:300},playerHp:1000,playerShot:50,enemyHp:{fast:200,normal:400,large:1200,heavy:5000},enemyShot:{fast:100,normal:150,large:200},collision:{fast:250,normal:300,large:400}};
let nextBossAt=300;
let chest=null,damageBoost=1,fireBoost=1;
let soloMode='endless',soloStageIndex=1,soloWaveIndex=0,soloWaveQueue=[],soloWaveClock=0,soloWaveStarted=false;
let runLevel=1,runXP=0,pendingChests=0,weaponUpgrades={speed:false,damage:false,rotation:false},perfectUpgrade=null,rewardChoices=[];
let weaponQuality=0,cannonFireBoost=1,cannonDamageBoost=1,wing90=false,wing180=false,splitChance=0,ricochet=false,explosionChance=0,qualityChoices=[];
const ENEMY_XP={normal:25,fast:35,large:100,heavy:350,boss:1500};
let nextEventAt=60,rapidFireUntil=0,eventNoticeUntil=0,nextHeavyAt=60,heavyNoticeUntil=0,visualTime=0,trailClock=0;
let rings=[],shake=0;const reducedMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||false;
let best=0;let state='ready',score=0,kills=0,elapsed=0,spawn=0,shot=0,last=0,muted=false,audio,musicBeat=0,musicClock=0,musicGain,sfxGain;
let musicVolume=.55,sfxVolume=.85;try{const v=JSON.parse(localStorage.getItem("plane-audio")||"null");if(v){if(Number.isFinite(v.music))musicVolume=Math.max(0,Math.min(1,v.music));if(Number.isFinite(v.sfx))sfxVolume=Math.max(0,Math.min(1,v.sfx))}}catch{}
let player={x:300,y:580,hp:BALANCE.playerHp,maxHp:BALANCE.playerHp,inv:0},enemies=[],bullets=[],hostile=[],particles=[],keys={},pointer=null;
const stars=Array.from({length:100},()=>({x:Math.random()*W,y:Math.random()*H,r:Math.random()*1.4+.3,s:15+Math.random()*45}));
const pad=n=>String(n).padStart(6,'0'),clock=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0');
function tone(freq,duration=.07,type='sine',volume=.03,channel='sfx'){
  if((channel==='music'&&(muted||musicVolume===0))||(channel==='sfx'&&sfxVolume===0))return;
  try{unlockAudio();if(!audio)return;const o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.setValueAtTime(freq,audio.currentTime);if(channel==='sfx')o.frequency.exponentialRampToValueAtTime(Math.max(35,freq*.45),audio.currentTime+duration);g.gain.setValueAtTime(volume,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);o.connect(g);g.connect(channel==='music'?musicGain:sfxGain);o.start();o.stop(audio.currentTime+duration);o.onended=()=>{o.disconnect();g.disconnect()}}catch{}
}
function musicTone(freq,duration,type,volume){tone(freq,duration,type,volume,'music')}
function hudText(id,source){const value=window.gameI18n?.t(source)||source;if($(id).textContent!==value)$(id).textContent=value}
function hud(){updateProgressHUD();updateBossHUD();rememberBest();hudText('scoreLabel',state==='ready'?'最高得分':'当前得分');$('score').textContent=pad(state==='ready'?best:score);$('kills').textContent=String(kills).padStart(2,'0');$('time').textContent=$('survive').textContent=clock(elapsed);const gameLabel=window.gameI18n?.t('飞机大战游戏区域，玩家生命 '+player.hp+' / '+player.maxHp+' HP')||'飞机大战游戏区域，玩家生命 '+player.hp+' / '+player.maxHp+' HP';if(canvas.getAttribute?.('aria-label')!==gameLabel)canvas.setAttribute('aria-label',gameLabel);hudText('wave',(soloMode==='campaign'?'章节 '+soloStage(soloStageIndex).chapter+' · 关卡 '+soloStage(soloStageIndex).local:'无尽模式 · 关卡 '+soloStageIndex)+' · 波次 '+Math.max(1,soloWaveIndex)+' / 10')}
function start(){if(soloMode==='endless')soloStageIndex=1;document.activeElement?.blur();if($('settings').open)$('settings').close();state='playing';window.chatBridge?.sync();resetEvents();$('pause').hidden=false;score=kills=elapsed=spawn=shot=0;player={x:W/2,y:H*.78,hp:BALANCE.playerHp,maxHp:BALANCE.playerHp,inv:1.8};enemies=[];bullets=[];hostile=[];particles=[];initSoloEncounter();pointer=null;keys={};$('overlay').style.display='none';$('pause').textContent='Ⅱ';$('flight').textContent='正在交战';hud();unlockAudio();musicBeat=0;musicClock=0;applyVolumes();tone(660,.15)}
function overlay(title,desc,button,badge){$('overlay').style.display='flex';$('overlayTitle').textContent=title;$('overlayDesc').textContent=desc;$('start').innerHTML=button+' <span>↗</span>';document.querySelector('.badge').textContent=badge;$('restart').hidden=state!=='paused';$('toMenu').hidden=state!=='paused'&&state!=='over';$('openSettings').hidden=false;$('openRankings').hidden=!!window.accountBridge?.user?.isBanned;if(window.accountBridge){$('accountOpen').hidden=state!=='ready'||!!window.accountBridge.user;$('profileTile').hidden=state!=='ready'||!window.accountBridge.user;$('accountHint').hidden=state!=='ready'}window.moderationBridge?.syncUI();window.appearanceBridge?.syncUI()}
function pause(){if($('settings').open)return;if(state==='playing'){state='paused';keys={};pointer=null;overlay('飞行已暂停','稍作休整，随时回到战场。','继续游戏','暂停中');$('pause').textContent='▶';$('flight').textContent='已暂停';applyVolumes()}else if(state==='paused'){document.activeElement?.blur();state='playing';$('overlay').style.display='none';$('pause').textContent='Ⅱ';$('flight').textContent='正在交战';unlockAudio();applyVolumes()}}
function burst(x,y,color,count=18){if(count>=18)rings.push({x,y,color,age:0});for(let i=0;i<count;i++){let a=Math.random()*Math.PI*2,s=40+Math.random()*160;particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:.3+Math.random()*.5,max:.8,color})}}
function damage(amount=BALANCE.enemyShot.normal){if(player.inv>0||state!=='playing')return;player.hp=Math.max(0,player.hp-amount);if(!reducedMotion)shake=.28;player.inv=1.8;burst(player.x,player.y,'#9ef4e7',25);tone(90,.25,'sawtooth',.05);if(player.hp<=0){state='over';window.appearanceBridge?.finishRun();pointer=null;applyVolumes();rememberBest();overlay('本次飞行结束','得分 '+pad(score)+' · 击落 '+kills+' 架 · 生存 '+clock(elapsed),'再次出击','任务结束');$('flight').textContent='等待重新出发'}hud()}
function plane(x,y,size,enemy=false,strong=false,fast=false,visual={}){ctx.save();ctx.translate(x,y);ctx.rotate(visual.bank||0);if(enemy)ctx.rotate(Math.PI);ctx.scale(size,size);ctx.shadowColor=enemy?'#ef7474':'#72e7de';ctx.shadowBlur=enemy?9:17;ctx.fillStyle=visual.hit>0?'#fff4e5':enemy?(visual.heavy?'#83b8d2':fast?'#d9b5f4':strong?'#d29879':'#c86f77'):'#9adcd8';ctx.beginPath();ctx.moveTo(0,-24);ctx.lineTo(7,-4);ctx.lineTo(24,9);ctx.lineTo(24,15);ctx.lineTo(7,9);ctx.lineTo(6,21);ctx.lineTo(12,25);ctx.lineTo(-12,25);ctx.lineTo(-6,21);ctx.lineTo(-7,9);ctx.lineTo(-24,15);ctx.lineTo(-24,9);ctx.lineTo(-7,-4);ctx.closePath();ctx.fill();if(!enemy)window.appearanceBridge?.paint(ctx);ctx.strokeStyle=visual.hit>0?'#ffffff':'#d3f6ff88';ctx.lineWidth=.65;ctx.stroke();ctx.shadowBlur=0;ctx.strokeStyle='#06203588';for(const side of[-1,1]){ctx.beginPath();ctx.moveTo(side*7,4);ctx.lineTo(side*20,11);ctx.moveTo(side*5,12);ctx.lineTo(side*13,16);ctx.stroke()}ctx.fillStyle=enemy?'#542e40':'#163d4e';ctx.beginPath();ctx.moveTo(0,-15);ctx.lineTo(4,2);ctx.lineTo(-4,2);ctx.closePath();ctx.fill();ctx.fillStyle=enemy?'#ffd3aa':'#defdff';ctx.fillRect(-1,-10,2,6);ctx.fillStyle=enemy?'#ffc1a5':'#c1ff87';const flame=10+Math.sin(visualTime*36+x)*5;ctx.shadowColor=enemy?'#ffb568':'#79f6e9';ctx.shadowBlur=13;for(const jetX of [-3,3]){ctx.beginPath();ctx.moveTo(jetX-2,22);ctx.lineTo(jetX+2,22);ctx.lineTo(jetX,25+flame);ctx.closePath();ctx.fill()}ctx.shadowBlur=0;if(visual.heavy){ctx.fillStyle='#486e87';ctx.fillRect(-21,-2,8,18);ctx.fillRect(13,-2,8,18);ctx.fillStyle='#ffb978';ctx.fillRect(-19,17,4,flame);ctx.fillRect(15,17,4,flame)}ctx.strokeStyle=enemy?'#ffd2be66':'#ebfff766';ctx.beginPath();ctx.moveTo(0,3);ctx.lineTo(0,19);ctx.stroke();drawAirframeDetail(enemy,visual.heavy);ctx.restore()}
function update(dt){if(state==='pvp'){visualTime+=dt;updateMusic(dt);window.pvpBridge?.update(dt);return}
  visualTime+=dt;shake=Math.max(0,shake-dt);
  for(const star of stars){star.y+=star.s*dt*(state==='playing'?1.7:.4);if(star.y>H){star.y=0;star.x=Math.random()*W}}
  for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt}particles=particles.filter(p=>p.life>0).slice(-(window.visualQuality?.particles||420));
  for(const ring of rings)ring.age+=dt;rings=rings.filter(r=>r.age<.65);
  updateMusic(dt);if(state!=='playing')return;
  elapsed+=dt;if(soloMode==='endless'){updateEvents();updateHeavyTimeline();updateBossTimeline()}else if(elapsed>=heavyNoticeUntil)$('heavyNotice').hidden=true;player.inv=Math.max(0,player.inv-dt);
  const oldX=player.x;
  const dx=(keys.ArrowRight||keys.d?1:0)-(keys.ArrowLeft||keys.a?1:0),dy=(keys.ArrowDown||keys.s?1:0)-(keys.ArrowUp||keys.w?1:0);
  if(dx||dy){const length=Math.hypot(dx,dy);player.x+=dx/length*340*dt;player.y+=dy/length*340*dt;pointer=null}
  else if(pointer){player.x+=(pointer.x-player.x)*Math.min(1,dt*18);player.y+=(pointer.y-player.y)*Math.min(1,dt*18)}
  player.x=Math.max(24,Math.min(W-24,player.x));player.y=Math.max(38,Math.min(H-70,player.y));
  if(updateChest())return;
  const targetBank=Math.max(-.22,Math.min(.22,(player.x-oldX)*.025));player.bank=(player.bank||0)+(targetBank-(player.bank||0))*Math.min(1,dt*12);
  trailClock-=dt;if(trailClock<=0){trailClock=.055;particles.push({x:player.x,y:player.y+29,vx:0,vy:85,life:.28,max:.28,color:'#73e8ef'})}
  shot-=dt;if(shot<=0){shot=currentShotInterval();player.muzzle=.07;firePlayerVolley();tone(920,.065,'sawtooth',.065)}
  player.muzzle=Math.max(0,(player.muzzle||0)-dt);
  updateSoloWaves(dt);if(state!=='playing')return;
  for(const bullet of bullets){bullet.prevX=bullet.x;bullet.prevY=bullet.y;bullet.x+=(bullet.vx||0)*dt;bullet.y+=(bullet.vy??-600)*dt;bouncePlayerWall(bullet);}
  const additions=[];
  for(const enemy of enemies){
    if(enemy.hp<=0)continue;enemy.prevX=enemy.x;enemy.prevY=enemy.y;const hostileStart=hostile.length;enemy.age+=dt;enemy.hit=Math.max(0,(enemy.hit||0)-dt);enemy.muzzle=Math.max(0,(enemy.muzzle||0)-dt);
    if(enemy.boss)updateBoss(enemy,dt,additions);
    else if(enemy.heavy)updateHeavy(enemy,dt,additions);
    else{enemy.y+=enemy.speed*dt;if(!enemy.formation)enemy.x+=Math.sin(enemy.age*2+enemy.base)*45*dt;enemy.x=Math.max(28,Math.min(W-28,enemy.x));enemy.fire-=dt*(elapsed<rapidFireUntil?1.5:1)*(enemy.difficulty||1);if(enemy.fire<0&&enemy.y>20&&enemy.y<H-20){enemy.fire=enemy.fast?.38:enemy.strong?1.05:1.7;fireEnemy(enemy)}}
    for(let i=hostileStart;i<hostile.length;i++)scaleHostile(hostile[i],enemy);
    for(const bullet of [...bullets]){if(!bullet.dead&&enemy.hp>0&&segmentDistance(bullet.prevX??bullet.x,bullet.prevY??bullet.y,bullet.x,bullet.y,enemy.x,enemy.y)<enemy.r+5){hitPlayerBullet(bullet,enemy,additions)}}
    if(enemy.hp>0&&segmentDistance(enemy.prevX??enemy.x,enemy.prevY??enemy.y,enemy.x,enemy.y,player.x,player.y)<enemy.r+15){if(!enemy.heavy&&!enemy.boss&&!enemy.waveUnit){enemy.hp=0;burst(enemy.x,enemy.y,'#ef957f')}damage((enemy.boss?500*(enemy.phase||1):enemy.heavy?450:enemy.fast?BALANCE.collision.fast:enemy.strong?BALANCE.collision.large:BALANCE.collision.normal)*(enemy.difficulty||1))}
  }
  enemies.push(...additions);moveEnemyBullets(dt);
  for(const bullet of hostile)if(!bullet.dead&&segmentDistance(bullet.prevX??bullet.x,bullet.prevY??bullet.y,bullet.x,bullet.y,player.x,player.y)<15){bullet.dead=true;damage(bullet.damage??BALANCE.enemyShot.normal)}
  bullets=bullets.filter(b=>b.y>-40&&b.y<H+40&&b.x>-40&&b.x<W+40&&!b.dead);hostile=hostile.filter(b=>b.y<H+30&&b.y>-60&&b.x>-40&&b.x<W+40&&!b.dead);
  for(const enemy of enemies)if(enemy.waveUnit&&enemy.hp>0&&enemy.y>H+60){enemy.y=-50;enemy.x=Math.max(30,Math.min(W-30,enemy.x))}enemies=enemies.filter(e=>e.y<H+60&&e.hp>0);hud();
}
function healthBar(x,y,hp,maxHp,color,width){
  const height=6,ratio=Math.max(0,Math.min(1,hp/maxHp));
  x=Math.max(width/2+5,Math.min(W-width/2-5,x));y=Math.max(4,Math.min(H-23,y));
  ctx.save();ctx.shadowBlur=0;ctx.globalAlpha=1;
  ctx.fillStyle='#061016ee';ctx.fillRect(x-width/2-3,y-3,width+6,25);
  ctx.fillStyle='#31434e';ctx.fillRect(x-width/2,y,width,height);
  ctx.fillStyle=ratio<=.25?'#ff7979':color;ctx.fillRect(x-width/2,y,width*ratio,height);
  ctx.font='bold 10px system-ui, sans-serif';ctx.textAlign='center';ctx.textBaseline='top';ctx.fillStyle='#edf8f5';ctx.fillText(Math.max(0,Math.ceil(hp))+' / '+maxHp,x,y+9);
  ctx.restore();
}
function draw(){if(state==='pvp'){window.pvpBridge?.draw();return}ctx.save();if(shake>0)ctx.translate(Math.sin(visualTime*95)*shake*14,Math.cos(visualTime*110)*shake*10);ctx.fillStyle='#081722';ctx.fillRect(0,0,W,H);let g=ctx.createRadialGradient(300,350,20,300,350,480);g.addColorStop(0,'#12304780');g.addColorStop(1,'#07131d00');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);drawAtmosphere();drawSoloBackground();drawDepthLayers();drawChest();ctx.strokeStyle='#486e8110';ctx.lineWidth=1;for(let x=0;x<W;x+=60){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke()}for(let y=(elapsed*20)%60;y<H;y+=60){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke()}for(const s of stars){ctx.fillStyle='#8cb9cc';ctx.globalAlpha=s.r*.4;ctx.fillRect(s.x,s.y,s.r,s.r*2)}ctx.globalAlpha=1;ctx.strokeStyle='#48758933';ctx.strokeRect(18,18,W-36,H-36);for(const b of bullets){ctx.shadowColor='#a8ffed';ctx.shadowBlur=12;ctx.fillStyle='#b5fff3';ctx.save();ctx.translate(b.x,b.y);ctx.rotate(Math.atan2(b.vx||0,-(b.vy??-600)));ctx.fillRect(-1.5,-12,3,22);ctx.fillStyle='#74ecff44';ctx.fillRect(-2.5,8,5,26);ctx.restore()}ctx.shadowBlur=0;for(const e of enemies){if(e.boss)drawBoss(e);else plane(e.x,e.y,enemyScale(e),true,e.strong,e.fast,{bank:e.heavy?Math.sin(e.age)*.035:Math.sin(e.age*2+e.base)*.1,hit:e.hit,heavy:e.heavy});drawMuzzle(e.x,e.y+e.r,e.muzzle,e.heavy)}for(const b of hostile){ctx.strokeStyle=b.fragment?'#94d9ff77':'#ff9c8166';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(b.x-(b.vx||0)*.06,b.y-(b.vy??b.speed??210)*.06);ctx.lineTo(b.x,b.y);ctx.stroke();ctx.beginPath();ctx.fillStyle=b.homing?'#f4a2eb':b.bossShot?'#bda9ff':b.splitAfter!==undefined?'#ffc875':b.fragment?'#94d9ff':'#ff8f84';ctx.shadowColor=ctx.fillStyle;ctx.shadowBlur=9;ctx.arc(b.x,b.y,b.splitAfter!==undefined?6:4,0,Math.PI*2);ctx.fill();if(b.homing){ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.angle+Math.PI/2);ctx.fillStyle='#ffe3f7';ctx.beginPath();ctx.moveTo(0,-9);ctx.lineTo(4,6);ctx.lineTo(0,3);ctx.lineTo(-4,6);ctx.closePath();ctx.fill();ctx.restore()}}ctx.shadowBlur=0;if(state!=='over'&&(player.inv<=0||Math.floor(player.inv*12)%2===0)){plane(player.x,player.y,1,false,false,false,{bank:player.bank});drawPlayerCannons();drawMuzzle(player.x,player.y-27,player.muzzle);if(player.inv>0){ctx.strokeStyle='#a5f4e56a';ctx.beginPath();ctx.arc(player.x,player.y,36,0,Math.PI*2);ctx.stroke()}}for(const e of enemies)if(!e.boss)healthBar(e.x,e.y+(e.heavy?58:e.fast?24:e.strong?45:31),e.hp,e.maxHp,e.heavy?'#87cef1':e.fast?'#d9b5f4':e.strong?'#efbc86':'#ef8f8b',e.heavy?110:e.fast?58:e.strong?82:66);if(state!=='over')healthBar(player.x,player.y+40,player.hp,player.maxHp,'#b8f875',88);for(const ring of rings){drawBlastDetail(ring);ctx.save();ctx.globalAlpha=1-ring.age/.65;ctx.strokeStyle=ring.color;ctx.lineWidth=3*(1-ring.age/.65);ctx.beginPath();ctx.arc(ring.x,ring.y,8+ring.age*95,0,Math.PI*2);ctx.stroke();ctx.restore()}for(const p of particles){ctx.globalAlpha=Math.max(0,p.life/p.max);ctx.fillStyle=p.color;ctx.strokeStyle=p.color;ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x-p.vx*.025,p.y-p.vy*.025);ctx.stroke();ctx.fillRect(p.x-1,p.y-1,2,2)}ctx.globalAlpha=1;window.appearanceBridge?.drawLoot(ctx);ctx.restore()}
function frame(t){let dt=Math.min((t-last)/1000,.04);last=t;update(dt);draw();requestAnimationFrame(frame)}
$('start').onclick=()=>state==='paused'?pause():start();$('pause').onclick=pause;$('sound').onclick=()=>{muted=!muted;if(!muted&&musicVolume===0){musicVolume=.55;$('musicVolume').value=55;$('musicValue').textContent='55%';try{localStorage.setItem('plane-audio',JSON.stringify({music:musicVolume,sfx:sfxVolume}))}catch{}}unlockAudio();applyVolumes();$('sound').blur()};
window.addEventListener('keydown',e=>{const k=e.key.length===1?e.key.toLowerCase():e.key;if(document.querySelector('dialog[open]')||/INPUT|TEXTAREA|SELECT/.test(e.target?.tagName||'')||(k===' '&&e.target?.tagName==='BUTTON'))return;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' ','w','a','s','d','r'].includes(k))e.preventDefault();if(e.repeat)return;if(k===' '){pause();return}if(k==='r'&&(state==='playing'||state==='paused'||state==='over')){start();return}keys[k]=true});window.addEventListener('keyup',e=>{keys[e.key.length===1?e.key.toLowerCase():e.key]=false});window.addEventListener('blur',()=>{keys={};if(state==='playing')pause()});document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='playing')pause()});
function point(e){const r=canvas.getBoundingClientRect();pointer={x:(e.clientX-r.left)/r.width*W,y:(e.clientY-r.top)/r.height*H}}
canvas.addEventListener('pointerdown',e=>{if(state!=='playing')return;canvas.setPointerCapture(e.pointerId);point(e)});canvas.addEventListener('pointermove',e=>{if(canvas.hasPointerCapture(e.pointerId)&&state==='playing')point(e)});for(const ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,()=>{pointer=null});hud();requestAnimationFrame(frame);

const arena=document.querySelector('.arena'),fullscreenButton=$('fullscreen');
let fullViewRequested=false,lastFullscreenInputAt=0;
function nativeFullscreen(){return !!(document.fullscreenElement||document.webkitFullscreenElement)}
function isTextEditor(node){return !!node?.matches?.('input:not([type=range]):not([type=file]):not([type=checkbox]):not([type=radio]),textarea,[contenteditable=true]')}
function isFullscreen(){return nativeFullscreen()||arena.classList.contains('expanded')}
function syncFullscreen(){const active=isFullscreen();fullscreenButton.textContent=active?'⛶ 退出全屏':'⛶ 全屏';fullscreenButton.setAttribute('aria-label',active?'退出全屏':'进入全屏');fullscreenButton.setAttribute('aria-pressed',String(active));fullscreenButton.title=active?'退出全屏（Esc）':'进入全屏';document.body.classList.toggle('game-expanded',active);const controls=document.querySelector('.music-control'),target=document.querySelector(active?'.field-actions':'header');if(controls.parentElement!==target)target.appendChild(controls);updateFullViewHeight()}
function updateFullViewHeight(){if(arena.classList.contains('expanded'))arena.style.setProperty('--fullview-height',(window.visualViewport?.height||window.innerHeight||document.documentElement.clientHeight)+'px');else arena.style.removeProperty('--fullview-height')}
function rememberFullscreenInput(event){if(fullViewRequested&&isTextEditor(event.target))lastFullscreenInputAt=Date.now()}
document.addEventListener('pointerdown',rememberFullscreenInput,true);document.addEventListener('focusin',rememberFullscreenInput,true);document.addEventListener('focusout',rememberFullscreenInput,true);
function onNativeFullscreenChange(){if(!nativeFullscreen()&&fullViewRequested){if(isTextEditor(document.activeElement)||Date.now()-lastFullscreenInputAt<1500)arena.classList.add('expanded');else{fullViewRequested=false;arena.classList.remove('expanded')}}syncFullscreen()}
fullscreenButton.onclick=async()=>{
 if(isFullscreen()){fullViewRequested=false;lastFullscreenInputAt=0;arena.classList.remove('expanded');try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.webkitFullscreenElement)document.webkitExitFullscreen()}catch{}syncFullscreen()}
 else{fullViewRequested=true;arena.classList.add('expanded');syncFullscreen();try{if(arena.requestFullscreen)await arena.requestFullscreen();else if(arena.webkitRequestFullscreen)arena.webkitRequestFullscreen()}catch{}syncFullscreen()}
 fullscreenButton.blur();
};
document.addEventListener('fullscreenchange',onNativeFullscreenChange);document.addEventListener('webkitfullscreenchange',onNativeFullscreenChange);
window.addEventListener('keydown',event=>{if(event.key==='Escape'&&arena.classList.contains('expanded')&&!nativeFullscreen()&&!isTextEditor(event.target)&&!document.querySelector('dialog[open]')){fullViewRequested=false;lastFullscreenInputAt=0;arena.classList.remove('expanded');syncFullscreen()}});
window.visualViewport?.addEventListener('resize',updateFullViewHeight);window.addEventListener('resize',updateFullViewHeight);

function unlockAudio(){try{if(!audio){audio=new (window.AudioContext||window.webkitAudioContext)();musicGain=audio.createGain();sfxGain=audio.createGain();musicGain.connect(audio.destination);sfxGain.connect(audio.destination);applyVolumes()}if(audio.state==='suspended')audio.resume().catch(()=>{})}catch{}}
function applyVolumes(){if(audio&&musicGain&&sfxGain){musicGain.gain.setValueAtTime((state==='playing'||state==='ready'||state==='pvp')&&!muted?musicVolume:0,audio.currentTime);sfxGain.gain.setValueAtTime(sfxVolume,audio.currentTime)}$('sound').textContent='♫ 音乐：'+(muted||musicVolume===0?'关':'开');$('sound').setAttribute('aria-pressed',String(!muted&&musicVolume>0));$('sound').setAttribute('aria-label',muted?'开启背景音乐':'关闭背景音乐')}
function updateMusic(dt){if(muted||musicVolume===0||document.hidden||(state!=='playing'&&state!=='ready'&&state!=='pvp')||!audio||audio.state!=='running')return;musicClock-=dt;if(musicClock>0)return;musicClock+=60/144/4;const step=musicBeat++%64;
  const roots=[110,110,130.81,98],root=roots[Math.floor(step/16)];
  if(step%4===0)musicTone(55,.16,'sine',.11);
  if(step%8===4){musicTone(185,.08,'triangle',.055);musicTone(310,.035,'sawtooth',.014)}
  if(step%2===0)musicTone(6500,.025,'square',.007);
  const bass=[1,1,2,1,1,1.5,2,1.5][Math.floor(step/2)%8];if(step%2===0)musicTone(root*bass,.11,'sawtooth',.022);
  const arp=[2,3,4,3,2,3,5.0397,4];musicTone(root*arp[step%8],.085,'triangle',.028);
  if(step%16===0)musicTone(root*4,.3,'sine',.025);
}
function resizeGame(){const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;const oldW=W,oldH=H;H=720;W=H*rect.width/rect.height;const sx=W/oldW,sy=H/oldH;for(const obj of [player,...enemies,...bullets,...hostile,...particles,...stars,...(chest?[chest]:[])]){obj.x*=sx;obj.y*=sy}player.x=Math.max(24,Math.min(W-24,player.x));player.y=Math.max(38,Math.min(H-70,player.y));pointer=null;const q=window.visualQuality||{dpr:1.5,pixels:3200000};const dpr=Math.min(window.devicePixelRatio||1,q.dpr,Math.sqrt(q.pixels/(rect.width*rect.height))); canvas.width=Math.round(rect.width*dpr);canvas.height=Math.round(rect.height*dpr);ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0)}
new ResizeObserver(resizeGame).observe(canvas);window.addEventListener('resize',resizeGame);resizeGame();

function rememberBest(){if(soloMode!=='endless')return;if(window.accountBridge?.user?.isBanned)return;if(score>best){best=score;if(window.accountBridge?.user)window.accountBridge.saveBest(best)}}
function mainMenu(){window.appearanceBridge?.finishRun();rememberBest();state='ready';soloMode='endless';soloStageIndex=1;window.chatBridge?.sync();resetEvents();if($('settings').open)$('settings').close();keys={};pointer=null;enemies=[];bullets=[];hostile=[];particles=[];score=kills=elapsed=0;player={x:W/2,y:H*.78,hp:BALANCE.playerHp,maxHp:BALANCE.playerHp,inv:0};overlay('飞机大战','驾驶战机迎击敌人，挑战你的最高纪录。','开始游戏','主菜单');$('pause').hidden=true;if(window.accountBridge){$('accountOpen').hidden=!!window.accountBridge.user;$('profileTile').hidden=!window.accountBridge.user}$('flight').textContent='等待起飞';applyVolumes();hud();$('start').focus()}
$('restart').onclick=()=>{rememberBest();start()};$('toMenu').onclick=mainMenu;
$('openSettings').onclick=()=>{if(state==='playing')pause();$('settings').showModal();$('closeSettings').focus()};$('closeSettings').onclick=()=>{$('settings').close();$('openSettings').focus()};
$('settings').addEventListener('keydown',e=>{if(e.key==='Escape')e.stopPropagation()});
function volumeInput(channel){const input=$(channel+'Volume');const value=Math.max(0,Math.min(100,Number(input.value)));if(channel==='music'){musicVolume=value/100;muted=false}else sfxVolume=value/100;$(channel+'Value').textContent=value+'%';unlockAudio();applyVolumes();try{localStorage.setItem('plane-audio',JSON.stringify({music:musicVolume,sfx:sfxVolume}))}catch{}}
$('musicVolume').value=Math.round(musicVolume*100);$('sfxVolume').value=Math.round(sfxVolume*100);$('musicValue').textContent=$('musicVolume').value+'%';$('sfxValue').textContent=$('sfxVolume').value+'%';$('musicVolume').oninput=()=>volumeInput('music');$('sfxVolume').oninput=()=>volumeInput('sfx');$('sfxVolume').onchange=()=>tone(920,.065,'sawtooth',.065);$('testSfx').onclick=()=>tone(920,.065,'sawtooth',.065);mainMenu();

function resetEvents(){nextBossAt=300;$('bossHUD').hidden=true;resetProgress();if($('rewardDialog').open)$('rewardDialog').close();if($('perfectDialog').open)$('perfectDialog').close();if($('stageClearDialog').open)$('stageClearDialog').close();trailClock=0;nextHeavyAt=60;heavyNoticeUntil=0;rings=[];$('heavyNotice').hidden=true;nextEventAt=60;rapidFireUntil=0;eventNoticeUntil=0;$('eventBanner').hidden=true}
function triggerEvent(kind=Math.random()<.5?'rapid':'row'){
  $('eventBanner').hidden=false;tone(440,.18,'square',.04);
  if(kind==='rapid'){
    rapidFireUntil=elapsed+15;eventNoticeUntil=rapidFireUntil;
    $('eventTitle').textContent='随机事件 · 火力狂潮';
  }else{
    const count=Math.max(2,Math.floor((W-28)/58)),spacing=(W-70)/(count-1);
    for(let i=0;i<count;i++)enemies.push(decorateSoloEnemy({x:35+i*spacing,y:-45,base:0,age:0,hp:BALANCE.enemyHp.normal,maxHp:BALANCE.enemyHp.normal,strong:false,fast:false,formation:true,speed:100+Math.min(elapsed*.5,70),fire:1.2,r:20}));
    eventNoticeUntil=elapsed+5;
    $('eventTitle').textContent='随机事件 · 敌机编队';
    $('eventDesc').textContent='一整排普通红色敌机来袭，注意躲避！';
  }
}
function updateEvents(){
  if(elapsed>=nextEventAt){nextEventAt+=60;triggerEvent()}
  if(elapsed<rapidFireUntil)$('eventDesc').textContent='全体敌机射击频率 ×1.5 · 剩余 '+Math.ceil(rapidFireUntil-elapsed)+' 秒';
  if(elapsed>=eventNoticeUntil)$('eventBanner').hidden=true;
}

function fireEnemy(enemy){
  enemy.muzzle=.12;
  const speed=enemy.fast?BALANCE.enemyBulletSpeed.fast:BALANCE.enemyBulletSpeed.normal;
  const damage=enemy.fast?BALANCE.enemyShot.fast:enemy.strong?BALANCE.enemyShot.large:BALANCE.enemyShot.normal;
  for(const offset of(enemy.strong?[-12,12]:[0]))hostile.push({x:enemy.x+offset,y:enemy.y+(enemy.fast?18:enemy.strong?37:25),speed,damage});
}
function moveEnemyBullets(dt){
  const fragments=[];
  for(const bullet of hostile){bullet.prevX=bullet.x;bullet.prevY=bullet.y;
    if(bullet.homing&&!bullet.dead){bullet.life-=dt;if(bullet.life<=0){bullet.dead=true;burst(bullet.x,bullet.y,'#ed9cdd',7);continue}const target=Math.atan2(player.y-bullet.y,player.x-bullet.x);let delta=Math.atan2(Math.sin(target-bullet.angle),Math.cos(target-bullet.angle));bullet.angle+=Math.max(-bullet.turn*dt,Math.min(bullet.turn*dt,delta));bullet.vx=Math.cos(bullet.angle)*bullet.speed;bullet.vy=Math.sin(bullet.angle)*bullet.speed}
    const speed=Number.isFinite(bullet.speed)&&bullet.speed>0?bullet.speed:BALANCE.enemyBulletSpeed.normal;
    bullet.x+=(bullet.vx||0)*dt;bullet.y+=(bullet.vy??speed)*dt;
    if(bullet.splitAfter!==undefined&&!bullet.dead){bullet.splitAfter-=dt;if(bullet.splitAfter<=0){bullet.dead=true;burst(bullet.x,bullet.y,'#9edfff',7);for(const direction of [-1,1])fragments.push({x:bullet.x,y:bullet.y,vx:direction*195*(bullet.difficulty||1),vy:95*(bullet.difficulty||1),speed:95*(bullet.difficulty||1),damage:200*(bullet.difficulty||1),fragment:true,difficulty:bullet.difficulty||1})}}
  }
  hostile.push(...fragments);
}
function createEnemy(type,x=35+Math.random()*(W-70),y=-45){
  const fast=type==='fast',strong=type==='large',hp=fast?BALANCE.enemyHp.fast:strong?BALANCE.enemyHp.large:BALANCE.enemyHp.normal;
  return decorateSoloEnemy({x:Math.max(28,Math.min(W-28,x)),y,base:Math.random()*6.3,age:0,hp,maxHp:hp,fast,strong,speed:(fast?190+Math.random()*40:65+Math.random()*60)+(soloMode==='endless'?Math.min(elapsed*1.3,120):0),fire:fast?.35:1+Math.random(),r:fast?14:strong?34:20});
}
function enemyScale(enemy){return enemy.boss?Math.min(3.3,W/95):enemy.heavy?Math.min(1.95,W/165):enemy.fast?.58:enemy.strong?1.4:.85}
function updateHeavyTimeline(){
  if(elapsed>=nextHeavyAt){
    nextHeavyAt+=60;
    const previous=[],survivors=[];
    enemies=enemies.filter(e=>e.hp>0&&!e.destroyed);
    enemies.push(...survivors,createHeavy());
    heavyNoticeUntil=elapsed+5;$('heavyNotice').hidden=false;
    $('heavyNotice').textContent=previous.length?'旧蓝色飞机自爆 · 3 架黄色敌机释放 · 新蓝色飞机来袭':'蓝色重型敌机来袭 · 分裂弹幕 / 机翼增援';
    tone(110,.5,'sawtooth',.08);
  }
  if(elapsed>=heavyNoticeUntil)$('heavyNotice').hidden=true;
}
function updateHeavy(enemy,dt,additions){
  if(enemy.y<125)enemy.y=Math.min(125,enemy.y+58*dt*(enemy.difficulty||1));else enemy.y=125+Math.sin(enemy.age*1.5)*6;
  const margin=Math.min(65,W*.22);enemy.x=Math.max(margin,Math.min(W-margin,W/2+Math.sin(enemy.age*.45)*Math.max(0,W*.25-25)));
  const rate=(elapsed<rapidFireUntil?1.5:1)*(enemy.difficulty||1);enemy.cycle+=dt*rate;
  if(enemy.cycle>=5){enemy.cycle-=5;enemy.emitted=0}
  while(enemy.cycle<3&&enemy.emitted<6&&enemy.cycle>=enemy.emitted*.5){hostile.push({x:enemy.x,y:enemy.y+42,speed:220,damage:250,splitAfter:.65});enemy.emitted++;enemy.muzzle=.16}
  enemy.summon-=dt;if(enemy.summon<=0){enemy.summon+=10;const wing=24*enemyScale(enemy);for(const side of[-1,1])additions.push(createEnemy('fast',enemy.x+side*wing,enemy.y+8));burst(enemy.x-wing,enemy.y,'#d9b5f4',7);burst(enemy.x+wing,enemy.y,'#d9b5f4',7)}
}
function destroyEnemy(enemy,additions,award=true){
  if(enemy.destroyed)return;enemy.destroyed=true;enemy.hp=0;if(award){awardExperience(enemy);window.appearanceBridge?.award(enemy);score+=enemy.boss?15000:enemy.heavy?2000:enemy.strong?200:100;kills++}
  burst(enemy.x,enemy.y,enemy.boss?'#f0a5ff':enemy.heavy?'#9edfff':'#ef957f',enemy.boss?100:enemy.heavy?60:24);tone(enemy.heavy?65:140,enemy.heavy?.65:.22,'sawtooth',.11);
  if(enemy.boss){for(const side of[-1,1])additions.push(createHeavy(Math.max(60,Math.min(W-60,enemy.x+side*70)),enemy.y));heavyNoticeUntil=elapsed+5;$('heavyNotice').hidden=false;$('heavyNotice').textContent='Boss 解体 · 两架蓝色飞机释放';if(!reducedMotion)shake=.55}
  if(enemy.heavy){for(let i=0;i<3;i++){const x=Math.max(38,Math.min(W-38,enemy.x+(i-1)*85));additions.push(createEnemy('large',x,enemy.y+(i===1?0:35)))}heavyNoticeUntil=elapsed+4;$('heavyNotice').hidden=false;$('heavyNotice').textContent='重型敌机击破 · 3 架黄色敌机释放'}
}
function drawMuzzle(x,y,life,heavy=false){if(!(life>0))return;ctx.save();ctx.globalAlpha=Math.min(1,life*12);ctx.fillStyle=heavy?'#b6e9ff':'#fff2b0';ctx.shadowColor=ctx.fillStyle;ctx.shadowBlur=20;ctx.beginPath();ctx.arc(x,y,heavy?11:6,0,Math.PI*2);ctx.fill();ctx.restore()}

// Browsers unlock sound after a user gesture; menu playback then runs without starting combat.
function activateMenuAudio(){unlockAudio();applyVolumes()}
document.addEventListener('pointerdown',activateMenuAudio,{capture:true,passive:true});
document.addEventListener('keydown',activateMenuAudio,{capture:true});
window.addEventListener('storage',event=>{if(event.key==='plane-best'){const saved=Number(event.newValue);if(Number.isFinite(saved)&&saved>=0){best=Math.max(best,saved);hud()}}});
unlockAudio();

function drawAtmosphere(){
  const activeBoss=enemies.find(e=>e.boss&&e.hp>0);if(activeBoss){ctx.fillStyle=activeBoss.phase===2?'#7e204819':'#402b7512';ctx.fillRect(0,0,W,H)}
  const drift=reducedMotion?0:Math.sin(visualTime*.06)*W*.08;
  for(const [x,y,r,color] of [[W*.18+drift,H*.3,H*.48,'#14548b20'],[W*.83-drift,H*.65,H*.5,'#395b8f19'],[W*.5,H*.05,H*.4,'#207c8715']]){const glow=ctx.createRadialGradient(x,y,0,x,y,r);glow.addColorStop(0,color);glow.addColorStop(1,'#00000000');ctx.fillStyle=glow;ctx.fillRect(0,0,W,H)}
  ctx.save();ctx.globalAlpha=.18;ctx.strokeStyle='#96deff';ctx.lineWidth=.5;const offset=(visualTime*12)%190;for(let y=offset;y<H;y+=190){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(18,y);ctx.moveTo(W-18,y);ctx.lineTo(W,y);ctx.stroke()}ctx.restore();
}

function currentBulletDamage(){return Math.round((BALANCE.playerShot*damageBoost*cannonDamageBoost*(perfectUpgrade==='damage'?1.95:1)+1e-9)*100)/100}
function currentShotInterval(){return .14/(fireBoost*cannonFireBoost*(perfectUpgrade==='speed'?2:1))}
function nextLevelXP(){return 100+(runLevel-1)*50}
function exclusiveCount(){return Object.values(weaponUpgrades).filter(Boolean).length}
function resetProgress(){runLevel=1;runXP=0;pendingChests=0;chest=null;damageBoost=fireBoost=1;weaponUpgrades={speed:false,damage:false,rotation:false};perfectUpgrade=null;rewardChoices=[];weaponQuality=0;cannonFireBoost=cannonDamageBoost=1;wing90=wing180=ricochet=false;splitChance=explosionChance=0;qualityChoices=[];updateProgressHUD()}
function updateProgressHUD(){const visible=['playing','paused','reward','perfect','over'].includes(state);$('progressHUD').hidden=!visible;if(!visible)return;hudText('runLevel','等级 '+runLevel);$('runXP').textContent=runXP+' / '+nextLevelXP()+' XP';$('xpFill').style.width=(runXP/nextLevelXP()*100)+'%';$('xpTrack').setAttribute('aria-valuenow',runXP);$('xpTrack').setAttribute('aria-valuemax',nextLevelXP());hudText('weaponProgress',perfectUpgrade?'速射机炮 · 完美品质 · '+({speed:'速度至上',damage:'伤害至上',firepower:'火力至上'}[perfectUpgrade]):'速射机炮 · '+['普通品质','较好品质','很好品质','完美品质'][weaponQuality]+' · 专属升级 '+exclusiveCount()+' / 3');hudText('pendingChestCount',pendingChests>0?'待领取宝箱 '+pendingChests:'')}
function awardExperience(enemy){if(state!=='playing')return;runXP+=ENEMY_XP[enemy.boss?'boss':enemy.heavy?'heavy':enemy.fast?'fast':enemy.strong?'large':'normal'];let levels=0;while(runXP>=nextLevelXP()){runXP-=nextLevelXP();runLevel++;pendingChests++;levels++}if(levels){ensureLevelChest();tone(740,.15,'triangle',.05)}updateProgressHUD()}
function ensureLevelChest(){if(pendingChests>0&&!chest)chest={x:W/2,y:H/2}}
function updateChest(){ensureLevelChest();if(chest&&Math.hypot(player.x-chest.x,player.y-chest.y)<38){chest=null;pendingChests--;state='reward';keys={};pointer=null;applyVolumes();renderRewardChoices();$('rewardDialog').showModal();tone(880,.3,'triangle',.07);updateProgressHUD();return true}return false}
function rewardPool(){const pool=[
 {id:'heal',name:'治疗药水',desc:'恢复 20% 最大生命值，不超过生命上限。',type:'通用增益'},
 {id:'armor',name:'增厚药剂',desc:'最大生命值增加 10%，当前生命值不变。',type:'通用增益'},
 {id:'damage',name:'伤害增强',desc:'所有子弹伤害增加 10%，本局可叠加。',type:'通用增益'},
 {id:'speed',name:'速度增强',desc:'所有机炮射击频率增加 10%，本局可叠加。',type:'通用增益'}
 ];if(weaponQuality>=3)return pool;if(!weaponUpgrades.speed)pool.push({id:'cannonSpeed',name:'机炮加速',desc:'速射机炮射击频率增加 15%。',type:'速射机炮专属'});if(!weaponUpgrades.damage)pool.push({id:'cannonDamage',name:'机炮增伤',desc:'速射机炮子弹伤害增加 15%。',type:'速射机炮专属'});if(!weaponUpgrades.rotation)pool.push(weaponQuality===0?{id:'rotation',name:'旋转机炮',desc:'两侧机翼各安装一座旋转机炮，向外扫射最多 90°，单颗伤害为主炮的 50%。',type:'速射机炮专属'}:weaponQuality===1?{id:'rotation',name:'概率分裂',desc:'命中：10% 分裂 ×2 · 小子弹伤害 50%',type:'速射机炮专属'}:{id:'rotation',name:'爆炸弹头',desc:'命中：30% 范围爆炸 · 优先级：爆炸 > 分裂 > 弹射',type:'速射机炮专属'});return pool}
function renderRewardChoices(){const pool=rewardPool();for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]]}rewardChoices=pool.slice(0,3);$('rewardChoices').replaceChildren();for(const item of rewardChoices){const card=document.createElement('button');card.type='button';card.className='reward-card'+(item.type==='速射机炮专属'?' exclusive-reward':'');const type=document.createElement('small'),title=document.createElement('b'),desc=document.createElement('span');type.textContent=item.type;title.textContent=item.name;desc.textContent=item.desc;card.append(type,title,desc);card.onclick=()=>chooseReward(item.id);$('rewardChoices').append(card)}$('rewardWeaponStatus').textContent='速射机炮 · '+['普通品质','较好品质','很好品质','完美品质'][weaponQuality]+' · 专属升级 '+exclusiveCount()+' / 3'}
function chooseReward(kind){if(state!=='reward'||!rewardChoices.some(item=>item.id===kind))return;
 if(kind==='heal')player.hp=Math.min(player.maxHp,player.hp+Math.round(player.maxHp*.2));else if(kind==='armor')player.maxHp=Math.round(player.maxHp*1.1);else if(kind==='damage')damageBoost*=1.1;else if(kind==='speed')fireBoost*=1.1;else if(kind==='cannonSpeed'){weaponUpgrades.speed=true;cannonFireBoost*=1.15}else if(kind==='cannonDamage'){weaponUpgrades.damage=true;cannonDamageBoost*=1.15}else if(kind==='rotation'){weaponUpgrades.rotation=true;if(weaponQuality===0)wing90=true;else if(weaponQuality===1)splitChance=Math.max(splitChance,.1);else explosionChance=.3;}else return;
 rewardChoices=[];$('rewardDialog').close();shot=Math.min(shot,currentShotInterval());if(exclusiveCount()===3&&weaponQuality<3){showQualityUpgrade();return}resumeAfterReward(kind)
}
function resumeAfterReward(kind){state='playing';keys={};pointer=null;document.activeElement?.blur();applyVolumes();hud();ensureLevelChest();burst(player.x,player.y,kind==='heal'?'#b8f875':'#9ee6ff',25)}
function showQualityUpgrade(){state='perfect';qualityChoices=weaponQuality===0?['wide','rapid']:weaponQuality===1?['split','bounce']:['speed','damage','firepower'];const labels={wide:['双翼扩展','机翼机炮 +2 · 旋转 180° · 伤害 50%'],rapid:['射速进化','速射机炮 · 射击频率 +35%'],split:['必定分裂','命中：100% 分裂 ×2 · 小子弹伤害 50%'],bounce:['单次弹射','命中或碰墙：50% 弹射 · 弹射上限 1'],speed:['速度至上','速射机炮射击频率增加 100%。'],damage:['伤害至上','速射机炮子弹伤害增加 95%。'],firepower:['火力至上','机头新增三座普通双联装速射机炮，每轮额外发射 6 颗子弹。']};$('perfectTitle').textContent=['晋升较好品质','晋升很好品质','晋升完美品质'][weaponQuality];$('qualityDescription').textContent=weaponQuality===2?'选择一种至上形态，完成后不再出现机炮专属升级。':'选择一种品质进化，随后可继续收集三种新专属升级。';$('qualityChoices').replaceChildren();for(const id of qualityChoices){const button=document.createElement('button');button.type='button';button.className='reward-card';const title=document.createElement('b'),desc=document.createElement('span');title.textContent=labels[id][0];desc.textContent=labels[id][1];button.append(title,desc);button.onclick=()=>choosePerfect(id);$('qualityChoices').append(button)}$('perfectDialog').showModal();updateProgressHUD()}
function choosePerfect(kind){if(state!=='perfect'||exclusiveCount()!==3||!qualityChoices.includes(kind)||weaponQuality>=3)return;if(kind==='wide')wing180=true;else if(kind==='rapid')cannonFireBoost*=1.35;else if(kind==='split')splitChance=1;else if(kind==='bounce')ricochet=true;else perfectUpgrade=kind;weaponQuality++;weaponUpgrades={speed:false,damage:false,rotation:false};qualityChoices=[];$('perfectDialog').close();shot=Math.min(shot,currentShotInterval());resumeAfterReward(kind)}
$('rewardDialog').addEventListener('cancel',event=>event.preventDefault());$('perfectDialog').addEventListener('cancel',event=>event.preventDefault());
function rotationAngle(){return (Math.sin(elapsed*2.2)+1)*Math.PI/4}
function cannonMounts(){const mounts=[];if(wing90)for(const side of[-1,1])mounts.push({x:side*28,y:3,angle:side*rotationAngle(),barrels:[0],length:18,kind:'rotary'});if(wing180)for(const side of[-1,1])mounts.push({x:side*36,y:10,angle:side*Math.sin(elapsed*1.8)*Math.PI/2,barrels:[0],length:22,kind:'wide'});if(perfectUpgrade==='firepower')for(const x of[-18,0,18])mounts.push({x,y:-26,angle:0,barrels:[-4,4],length:14,kind:'front'});return mounts}
function cannonWorldPoint(m,barrel=0){const bank=player.bank||0,angle=m.angle+bank;return{x:player.x+m.x*Math.cos(bank)-m.y*Math.sin(bank)+barrel*Math.cos(angle)+Math.sin(angle)*m.length,y:player.y+m.x*Math.sin(bank)+m.y*Math.cos(bank)+barrel*Math.sin(angle)-Math.cos(angle)*m.length,angle}}
function firePlayerVolley(){const damage=currentBulletDamage();for(const offset of[-11,11])bullets.push({x:player.x+offset,y:player.y-22,damage});for(const mount of cannonMounts())for(const barrel of mount.barrels){const p=cannonWorldPoint(mount,barrel),rotary=mount.kind!=='front';bullets.push({x:p.x,y:p.y,vx:Math.sin(p.angle)*600,vy:-Math.cos(p.angle)*600,damage:rotary?Math.round(damage*.5*100)/100:damage,rotary})}}

function drawPlayerCannons(){if(!wing90&&!wing180&&perfectUpgrade!=='firepower')return;ctx.save();ctx.translate(player.x,player.y);ctx.strokeStyle='#dafaf7';ctx.lineWidth=1;const sweep=rotationAngle();if(wing90)for(const side of[-1,1]){ctx.save();ctx.translate(side*28,3);ctx.rotate(side*sweep);ctx.fillStyle='#255868';ctx.fillRect(-5,-3,10,10);ctx.fillStyle='#b3edf1';ctx.fillRect(-2,-18,4,18);ctx.strokeRect(-2,-18,4,18);if(player.muzzle>0){ctx.fillStyle='#ffe2a0';ctx.fillRect(-3,-23,6,6)}ctx.restore()}if(wing180)for(const side of[-1,1]){ctx.save();ctx.translate(side*36,10);ctx.rotate(side*Math.sin(elapsed*1.8)*Math.PI/2);ctx.fillStyle='#b2a3ea';ctx.fillRect(-5,-4,10,12);ctx.fillStyle='#e0dcff';ctx.fillRect(-2,-22,4,22);ctx.restore()}if(perfectUpgrade==='firepower')for(const mount of[-18,0,18]){ctx.fillStyle='#294d66';ctx.fillRect(mount-6,-34,12,14);ctx.fillStyle='#c4f1ec';for(const side of[-1,1])ctx.fillRect(mount+side*4-1.5,-42,3,13)}ctx.restore()}
function drawChest(){if(!chest)return;ctx.save();ctx.translate(chest.x,chest.y);const pulse=1+Math.sin(visualTime*3)*.07;ctx.scale(pulse,pulse);ctx.shadowColor='#ffcf72';ctx.shadowBlur=22;ctx.strokeStyle='#e6c47d66';ctx.lineWidth=1;ctx.beginPath();ctx.arc(0,0,33,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#a57735';ctx.fillRect(-20,-11,40,28);ctx.fillStyle='#f6d58a';ctx.fillRect(-22,-17,44,12);ctx.strokeStyle='#ffe6af';ctx.strokeRect(-20,-17,40,34);ctx.fillStyle='#ffe8a8';ctx.fillRect(-4,-3,8,11);drawChestOrbit();ctx.shadowBlur=0;ctx.fillStyle='#f9de9f';ctx.textAlign='center';ctx.font='11px system-ui';ctx.fillText(window.gameI18n?.t('增益宝箱')||'增益宝箱',0,51);ctx.restore()}

function createHeavy(x=W/2,y=-65){return decorateSoloEnemy({x,y,age:0,base:0,hp:5000,maxHp:5000,heavy:true,strong:false,fast:false,r:46,cycle:3,emitted:6,summon:10})}
function updateBossTimeline(){if(elapsed<nextBossAt)return;nextBossAt+=300;const adds=[];for(const enemy of enemies.filter(e=>e.boss&&e.hp>0))destroyEnemy(enemy,adds,false);enemies=enemies.filter(e=>e.hp>0&&!e.destroyed);enemies.push(...adds,createSoloBoss());heavyNoticeUntil=elapsed+6;$('heavyNotice').hidden=false;$('heavyNotice').textContent='五分钟 Boss 来袭 · 全向扫射 / 追踪导弹';tone(70,.6,'sawtooth',.11)}
function updateBoss(enemy,dt,additions){
 if(enemy.hp<=enemy.maxHp*.5&&enemy.phase===1){enemy.phase=2;enemy.wingClock=enemy.noseClock=enemy.noseShot=0;enemy.summon=Math.min(enemy.summon,7.5);burst(enemy.x,enemy.y,'#f3a1df',55);heavyNoticeUntil=elapsed+5;$('heavyNotice').hidden=false;$('heavyNotice').textContent='Boss 二阶段 · 攻击强度翻倍';if(!reducedMotion)shake=.4}
 const phase=enemy.phase,rate=phase*(elapsed<rapidFireUntil?1.5:1)*(enemy.difficulty||1);enemy.y=enemy.y<110?Math.min(110,enemy.y+42*dt*phase*(enemy.difficulty||1)):110+Math.sin(enemy.age*1.1)*9;const margin=28*enemyScale(enemy)+12;enemy.x=Math.max(margin,Math.min(W-margin,W/2+Math.sin(enemy.age*.28*phase)*Math.max(0,W*.22-45)));
 enemy.wingClock-=dt;if(enemy.wingClock<=0){enemy.wingClock+=.17/rate;const angle=Math.PI/2+Math.sin(enemy.age*.9*phase)*Math.PI/2;for(const side of[-1,1])for(let i=0;i<phase;i++){const a=side===-1?angle:Math.PI-angle;hostile.push({x:enemy.x+side*25*enemyScale(enemy),y:enemy.y+9,speed:180*phase,vx:Math.cos(a+(i-.5)*.05)*180*phase,vy:Math.sin(a+(i-.5)*.05)*180*phase,damage:150*phase,bossShot:true})}enemy.muzzle=.1}
 enemy.noseClock-=dt;if(enemy.noseClock<=0){enemy.noseClock+=5/phase;enemy.burst=3;enemy.noseShot=0}if(enemy.burst>0){enemy.burst-=dt;enemy.noseShot-=dt;if(enemy.noseShot<=0){enemy.noseShot+=.12/rate;for(let i=0;i<phase;i++){const x=enemy.x+(i-(phase-1)/2)*12,y=enemy.y+26*enemyScale(enemy),angle=Math.atan2(player.y-y,player.x-x);hostile.push({x,y,angle,homing:true,life:2.5,speed:420*phase,turn:3.2*phase,damage:200*phase})}enemy.muzzle=.1}}
 enemy.summon-=dt;if(enemy.summon<=0){enemy.summon+=15/phase;const roll=Math.random(),type=roll<1/3?'large':roll<2/3?'normal':'fast',count=(type==='large'?1:type==='normal'?3:5)*phase;for(let i=0;i<count;i++)additions.push(createEnemy(type,Math.max(30,Math.min(W-30,enemy.x+(i-(count-1)/2)*50)),enemy.y+50));burst(enemy.x,enemy.y+50,'#dac9ff',20)}
}
function updateBossHUD(){const boss=enemies.find(e=>e.boss&&e.hp>0);$('bossHUD').hidden=!boss;if(!boss)return;hudText('bossName','苍穹堡垒 · 阶段 '+boss.phase);$('bossHealth').textContent=Math.ceil(boss.hp)+' / '+boss.maxHp;$('bossFill').style.width=(boss.hp/boss.maxHp*100)+'%';$('bossHUD').dataset.phase=String(boss.phase)}
function drawBoss(enemy){const scale=enemyScale(enemy),phase=enemy.phase;ctx.save();ctx.translate(enemy.x,enemy.y);ctx.rotate(Math.sin(enemy.age)*.025);ctx.scale(scale,scale);ctx.shadowColor=phase===2?'#ff74c4':'#b299ff';ctx.shadowBlur=24;const metal=ctx.createLinearGradient(-34,-30,32,32);metal.addColorStop(0,enemy.hit>0?'#ffffff':phase===2?'#dfa4c9':'#9ba4d7');metal.addColorStop(.45,'#405878');metal.addColorStop(1,phase===2?'#994774':'#53678c');ctx.fillStyle=metal;ctx.strokeStyle='#e1dfff';ctx.lineWidth=.5;ctx.beginPath();ctx.moveTo(0,32);ctx.lineTo(10,13);ctx.lineTo(38,-4);ctx.lineTo(35,-18);ctx.lineTo(12,-12);ctx.lineTo(8,-30);ctx.lineTo(-8,-30);ctx.lineTo(-12,-12);ctx.lineTo(-35,-18);ctx.lineTo(-38,-4);ctx.lineTo(-10,13);ctx.closePath();ctx.fill();ctx.stroke();ctx.shadowBlur=0;for(const side of[-1,1]){ctx.fillStyle='#162a47';ctx.fillRect(side*25-3,-15,6,26);ctx.fillStyle=phase===2?'#ff8dcf':'#b6c6ff';ctx.beginPath();ctx.arc(side*25,10,2.7,0,Math.PI*2);ctx.fill();ctx.fillStyle='#a9f3ff';ctx.fillRect(side*13-2,-35-Math.sin(visualTime*29)*3,4,8)}ctx.fillStyle=phase===2?'#ff8fc8':'#b0dbff';ctx.shadowColor=ctx.fillStyle;ctx.shadowBlur=12;ctx.beginPath();ctx.arc(0,3,5+Math.sin(visualTime*4),0,Math.PI*2);ctx.fill();drawReactorDetail(phase);ctx.strokeStyle='#d8eaff77';ctx.beginPath();ctx.moveTo(0,-21);ctx.lineTo(0,-7);ctx.moveTo(-30,-6);ctx.lineTo(-12,2);ctx.moveTo(30,-6);ctx.lineTo(12,2);ctx.stroke();ctx.restore()}

function initSoloEncounter(){soloWaveIndex=0;soloWaveQueue=[];soloWaveClock=.6;soloWaveStarted=false}
function decorateSoloEnemy(enemy){const factor=soloStage(soloStageIndex).factor;enemy.difficulty=factor;enemy.hp=enemy.maxHp=Math.round(enemy.maxHp*factor);if(enemy.speed)enemy.speed*=factor;return enemy}
function createSoloBoss(){return decorateSoloEnemy({x:W/2,y:-130,age:0,base:0,hp:30000,maxHp:30000,boss:true,phase:1,r:70,wingClock:0,noseClock:5,burst:0,noseShot:0,summon:15})}
function scaleHostile(bullet,enemy){if(bullet.difficulty)return;const factor=enemy.difficulty||1;bullet.difficulty=factor;bullet.damage=(bullet.damage||150)*factor;if(bullet.speed)bullet.speed*=factor;if(bullet.vx)bullet.vx*=factor;if(bullet.vy)bullet.vy*=factor}
function updateSoloWaves(dt){
 soloWaveClock-=dt;
 if(soloWaveQueue.length){for(const entry of soloWaveQueue)entry.delay-=dt;const ready=soloWaveQueue.filter(e=>e.delay<=0);soloWaveQueue=soloWaveQueue.filter(e=>e.delay>0);for(const entry of ready){const x=30+entry.lane*(W-60),enemy=entry.type==='boss'?createSoloBoss():entry.type==='heavy'?createHeavy(x):createEnemy(entry.type,x);enemy.waveUnit=true;enemies.push(enemy)}return}
 if(enemies.some(e=>e.hp>0)){soloWaveClock=1.2;return}if(soloWaveClock>0)return;
 if(soloWaveStarted&&soloWaveIndex>=10){if(soloMode==='campaign'){state='cleared';keys={};pointer=null;hostile=[];bullets=[];applyVolumes();window.soloBridge?.cleared();return}soloStageIndex++;soloWaveIndex=0;$('heavyNotice').textContent='关卡完成 · 敌人属性增加 5%';$('heavyNotice').hidden=false;heavyNoticeUntil=elapsed+4}
 soloWaveIndex++;soloWaveStarted=true;soloWaveClock=1.2;soloWaveQueue=soloWave(soloStageIndex,soloWaveIndex).filter(e=>soloMode==='campaign'||!['heavy','boss'].includes(e.type));
}
function segmentDistance(x1,y1,x2,y2,x,y){const dx=x2-x1,dy=y2-y1,t=Math.max(0,Math.min(1,((x-x1)*dx+(y-y1)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(x-x1-dx*t,y-y1-dy*t)}
function drawSoloBackground(){if(soloMode!=='campaign')return;const chapter=(soloStage(soloStageIndex).chapter-1)%5,time=visualTime;ctx.save();ctx.globalAlpha=.48;const base=['#225c7280','#8d492e99','#3b7c9f88','#49347899','#502b4f99'][chapter];ctx.fillStyle=base;ctx.fillRect(0,0,W,H);if(chapter===0){ctx.fillStyle='#b1e5e9';ctx.globalAlpha=.07;for(let i=0;i<8;i++){ctx.beginPath();ctx.ellipse((i*173)%W,((i*149+time*15)%(H+160))-80,110,30,0,0,Math.PI*2);ctx.fill()}}else if(chapter===1){ctx.strokeStyle='#e4c38a';ctx.lineWidth=18;ctx.globalAlpha=.12;for(let i=0;i<8;i++){ctx.beginPath();ctx.moveTo(-80,i*120+(time*12)%120);ctx.bezierCurveTo(W*.3,i*120-80,W*.6,i*120+100,W+80,i*120+20);ctx.stroke()}}else if(chapter===2){ctx.fillStyle='#c9f1ff';ctx.strokeStyle='#9dd5ff';ctx.globalAlpha=.1;for(let i=0;i<15;i++){const x=(i*131)%W,y=((i*167+time*18)%(H+100))-50;ctx.beginPath();ctx.moveTo(x,y-45);ctx.lineTo(x+24,y+15);ctx.lineTo(x,y+40);ctx.lineTo(x-20,y+10);ctx.closePath();ctx.fill();ctx.stroke()}}else if(chapter===3){for(let i=0;i<5;i++){const x=W*(.15+i*.2)+Math.sin(time*.12+i)*30,y=H*(.2+(i%3)*.3),g=ctx.createRadialGradient(x,y,0,x,y,180);g.addColorStop(0,i%2?'#ab71da35':'#67b7d235');g.addColorStop(1,'#35235500');ctx.fillStyle=g;ctx.fillRect(x-180,y-180,360,360)}}else{ctx.strokeStyle='#d9a4c7';ctx.fillStyle='#263549';ctx.globalAlpha=.22;for(let x=0;x<W;x+=100)for(let y=-100+(time*20)%100;y<H;y+=100){ctx.fillRect(x+4,y+4,86,86);ctx.strokeRect(x+8,y+8,78,78);ctx.fillStyle='#e8aa7b';ctx.fillRect(x+12,y+12,14,3);ctx.fillStyle='#263549'}}ctx.restore()}
function damageSoloEnemy(enemy,amount,additions){if(enemy.hp<=0||enemy.destroyed)return;enemy.hp=Math.max(0,enemy.hp-amount);enemy.hit=.12;if(enemy.hp<=0)destroyEnemy(enemy,additions)}
function hitPlayerBullet(bullet,enemy,additions){
 if(bullet.lastHit===enemy)return;const amount=bullet.damage??currentBulletDamage();damageSoloEnemy(enemy,amount,additions);burst(enemy.x,enemy.y,'#f4cf91',3);bullet.dead=true;if(bullet.child||bullet.procSpent)return;
 if(explosionChance>0&&Math.random()<explosionChance){bullet.procSpent=true;burst(enemy.x,enemy.y,'#e4a8ff',24);for(const nearby of enemies)if(nearby!==enemy&&Math.hypot(nearby.x-enemy.x,nearby.y-enemy.y)<85)damageSoloEnemy(nearby,amount,additions)}
 else if(splitChance>0&&Math.random()<splitChance){bullet.procSpent=true;const angle=Math.atan2(bullet.vy??-600,bullet.vx||0);for(const side of[-1,1]){const a=angle+side*.45;bullets.push({x:enemy.x+Math.cos(a)*(enemy.r+7),y:enemy.y+Math.sin(a)*(enemy.r+7),vx:Math.cos(a)*600,vy:Math.sin(a)*600,damage:Math.round(amount*.5*100)/100,child:true})}}
 else if(ricochet&&!bullet.bounced&&Math.random()<.5){bullet.dead=false;bullet.bounced=bullet.procSpent=true;bullet.lastHit=enemy;const target=enemies.filter(e=>e!==enemy&&e.hp>0).sort((a,b)=>Math.hypot(a.x-enemy.x,a.y-enemy.y)-Math.hypot(b.x-enemy.x,b.y-enemy.y))[0],angle=target?Math.atan2(target.y-enemy.y,target.x-enemy.x):Math.atan2(-(bullet.vy??-600),-(bullet.vx||0));bullet.vx=Math.cos(angle)*600;bullet.vy=Math.sin(angle)*600;bullet.x=enemy.x+Math.cos(angle)*(enemy.r+8);bullet.y=enemy.y+Math.sin(angle)*(enemy.r+8);bullet.prevX=bullet.x;bullet.prevY=bullet.y}
}
function bouncePlayerWall(bullet){const x=bullet.x<0||bullet.x>W,y=bullet.y<0||bullet.y>H;if(!x&&!y)return;if(!ricochet||bullet.child||bullet.bounced||bullet.procSpent||Math.random()>=.5){bullet.dead=true;return}bullet.bounced=bullet.procSpent=true;bullet.vx=bullet.vx||0;bullet.vy=bullet.vy??-600;if(x)bullet.vx=-bullet.vx;if(y)bullet.vy=-bullet.vy;bullet.x=Math.max(1,Math.min(W-1,bullet.x));bullet.y=Math.max(1,Math.min(H-1,bullet.y))}

// Bounded vector detail passes: no additional gameplay objects or full-screen blur.
function drawAirframeDetail(enemy,heavy){
 ctx.save();ctx.shadowBlur=0;const t=reducedMotion?0:visualTime;
 ctx.lineWidth=.55;ctx.strokeStyle='#ecffff80';ctx.beginPath();ctx.moveTo(-5,-4);ctx.lineTo(-4,18);ctx.moveTo(5,-4);ctx.lineTo(4,18);ctx.stroke();
 for(const side of[-1,1]){
  ctx.fillStyle='#071c3499';for(let i=0;i<3;i++)ctx.fillRect(side*10-1,6+i*2.4,2.5,1);
  ctx.fillStyle='#e6ffffaa';ctx.fillRect(side*19-.6,10,.9,2);
  ctx.fillStyle=side<0?'#ff927d':'#97f5d6';ctx.globalAlpha=.55+.35*Math.sin(t*3+side);ctx.fillRect(side*23-1,10,2,2);ctx.globalAlpha=1;
  ctx.fillStyle=enemy?'#ffcb8e22':'#8cf7ee22';ctx.beginPath();ctx.moveTo(side*5,23);ctx.lineTo(side*10,54+Math.sin(t*18)*4);ctx.lineTo(side*2,26);ctx.closePath();ctx.fill();
 }
 const glass=ctx.createLinearGradient(-3,-14,3,3);glass.addColorStop(0,'#e4ffffcc');glass.addColorStop(.4,'#78bbdc55');glass.addColorStop(1,'#16304d');ctx.fillStyle=glass;ctx.beginPath();ctx.moveTo(0,-13);ctx.lineTo(3,0);ctx.lineTo(-3,0);ctx.closePath();ctx.fill();
 ctx.strokeStyle='#ffffff55';ctx.beginPath();ctx.moveTo(-1,-9);ctx.lineTo(-1,-2);ctx.stroke();ctx.restore();
}
function drawReactorDetail(phase){
 ctx.save();ctx.shadowBlur=0;ctx.strokeStyle=phase===2?'#ffabd6':'#c3caff';ctx.lineWidth=.65;
 const t=reducedMotion?0:visualTime;for(let i=0;i<3;i++){ctx.beginPath();ctx.arc(0,3,8,i*Math.PI*2/3+t,i*Math.PI*2/3+t+1.1);ctx.stroke()}
 for(const side of[-1,1]){ctx.strokeStyle='#e1e7ff55';for(let n=0;n<4;n++){ctx.beginPath();ctx.moveTo(side*(14+n*4),-10);ctx.lineTo(side*(13+n*4),-4);ctx.stroke()}}
 ctx.restore();
}
function drawBlastDetail(ring){
 ctx.save();const k=Math.max(0,1-ring.age/.65),r=8+ring.age*80;ctx.globalAlpha=k*.35;ctx.fillStyle=ring.color;
 ctx.beginPath();ctx.arc(ring.x,ring.y,r*.55,0,Math.PI*2);ctx.fill();ctx.globalAlpha=k*.6;ctx.strokeStyle='#fff0ce';ctx.lineWidth=1;
 for(let i=0;i<8;i++){const a=i*Math.PI/4;ctx.beginPath();ctx.moveTo(ring.x+Math.cos(a)*r,ring.y+Math.sin(a)*r);ctx.lineTo(ring.x+Math.cos(a)*(r+12*k),ring.y+Math.sin(a)*(r+12*k));ctx.stroke()}ctx.restore();
}
function drawChestOrbit(){
 ctx.save();ctx.shadowBlur=0;ctx.strokeStyle='#ffe0a388';ctx.lineWidth=1;const t=reducedMotion?0:visualTime;
 for(let i=0;i<3;i++){const a=t+i*Math.PI*2/3;ctx.beginPath();ctx.arc(0,0,27,a,a+.65);ctx.stroke();ctx.fillStyle='#fff4cd';ctx.fillRect(Math.cos(a)*27-1.5,Math.sin(a)*27-1.5,3,3)}ctx.restore();
}
function drawDepthLayers(){
 ctx.save();const t=reducedMotion?0:visualTime;ctx.strokeStyle='#9cddf2';ctx.lineWidth=.6;ctx.globalAlpha=.065;
 // Sparse distant orbital paths retain contrast around combat objects.
 for(let i=0;i<3;i++){ctx.beginPath();ctx.ellipse(W*(.2+i*.3),H*.4,100+i*90,220+i*65,.3+Math.sin(t*.05)*.05,0,Math.PI*2);ctx.stroke()}
 ctx.globalAlpha=.16;ctx.fillStyle='#ccf6ff';for(let i=0;i<18;i++){const x=(i*137.9)%W,y=(i*83+t*(5+i%3*4))%H;ctx.fillRect(x,y,.8,2+i%3)}ctx.restore();
}
