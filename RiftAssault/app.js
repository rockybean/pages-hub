import {initChat} from './chat-ui.js';
import {formatCombat} from './combat-format.js';
import {CloudAccounts,CLOUD_CACHE_KEY} from './cloud-accounts.js';
import {AccountUI} from './account-ui.js';
import {tr,LANGUAGES,getLanguage,setLanguage} from './i18n.js';
import {Game,UPGRADES,makeProfile,validateProfile,permanentStats,upgradeCost} from './engine.js';
import {bindJoystick} from './controls.js';
import {Soundtrack} from './audio.js';
const sound=new Soundtrack();
import {drawScene,drawMenu} from './art.js';
const $=id=>document.getElementById(id), KEY='rift-assault-save-v1';
const localPlayer={id:'local',name:'离线玩家',progress:JSON.parse(localStorage.getItem('rift.local')||'{}')};
const accounts={
 current:()=>localPlayer,
 updateProgress(progress){
  localStorage.setItem('rift.local',JSON.stringify(progress));
  localPlayer.progress=structuredClone(progress);
 },
 async flush(){}
};let accountUI=null;let activeAccountId=null;let raw={};
let profile={...validateProfile(raw),unlockedLevels:[1],highestWave:Math.min(100,Math.max(0,Number(raw.highestWave)||0)),clears:Math.max(0,Number(raw.clears)||0)};
let killPulse=0;
let game=null,paused=false,keys={},pointer=null,last=0,ended=false,shownWave=0,flash=0,modalMode='';
let officialContext=null,officialBusy=false;let chat=null,chatContext=null;
const ctx=$('game').getContext('2d'), menuCtx=$('hangar').getContext('2d');
function save(){try{if(accounts.current()?.id!==activeAccountId){queueMicrotask(accountChanged);return}accounts.updateProgress(profile);}catch{$('status').textContent=tr('saveError');}renderStats();}
function renderStats(){accountUI?.render();const s=permanentStats(profile);$('gold').textContent=profile.gold.toLocaleString();$('statAttack').textContent=formatCombat(s.attack);$('statHp').textContent=formatCombat(s.maxHp);$('statSpeed').textContent=s.speed.toLocaleString(undefined,{maximumFractionDigits:1});$('statRate').textContent=tr('perSecond',{value:s.rate.toFixed(1)});$('record').textContent=profile.highestWave?tr('record',{wave:profile.highestWave,clears:profile.clears}):tr('chapter');}
function upgradeLabel(id,kind=0){if(kind===0)return tr(id+'Name');if(['missile','shield','rail','tesla','scatter','drone','plasma','railPower','dronePower'].includes(id))return tr(id);const key=id==='bullet'?'bullets':id;const value=kind===2?{attack:25,hp:30,rate:6,propulsion:5}[id]:{attack:15,hp:20,rate:10,speed:10,bullet:1}[id];return tr(key,{value});}
function button(text,action,cls=''){const b=document.createElement('button');b.textContent=text;b.className=cls;b.onclick=action;return b;}
function openModal(title,kicker,mode){chat?.close();resetStick();modalMode=mode;$('dialogTitle').textContent=title;$('dialogKicker').textContent=kicker;$('dialogBody').replaceChildren();$('modal').hidden=false;keys={};pointer=null;return $('dialogBody');}
function closeModal(){$('modal').hidden=true;modalMode='';}
function upgrades(feedback=null){if(accounts.blocked){cloudPanel();return}if(!accountUI?.current()){accountUI?.openAuth();return}const body=openModal(tr('upgrades'),tr('permanent')+' · '+tr('price',{value:profile.gold}),'permanent');const list=document.createElement('div');list.className='upgrade-list';for(const u of UPGRADES){let l=profile.upgrades[u.id],cost=upgradeCost(u.id,l);const row=document.createElement('div');row.className='upgrade-row';row.dataset.upgrade=u.id;row.innerHTML=`<div><h3>${upgradeLabel(u.id)}</h3><p>${upgradeLabel(u.id,2)} · ${tr('level',{value:l})}${Number.isFinite(u.max)?'/'+u.max:''}</p></div>`;const b=button(Number.isFinite(cost)?tr('price',{value:cost}):tr('maxed'),async()=>{if(!Number.isFinite(cost)||b.disabled)return;if(profile.gold<cost){sound.effect('denied');upgrades({id:u.id,ok:false});return}b.disabled=true;profile.gold-=cost;profile.upgrades[u.id]++;save();try{await accounts.sync();sound.effect('upgrade');upgrades({id:u.id,ok:true});}catch{cloudPanel();}},'primary');b.disabled=!Number.isFinite(cost);b.classList.toggle('unaffordable',profile.gold<cost);row.append(b);if(feedback?.id===u.id){row.classList.add(feedback.ok?'purchase-success':'purchase-denied');const note=document.createElement('p');note.className='purchase-feedback';note.setAttribute('role','status');note.textContent=tr(feedback.ok?'purchaseSuccess':'insufficientGold');row.append(note);}list.append(row);}body.append(list,button(tr('back'),closeModal,'wide'))}
async function start(){launchGame();}
function launchGame(challengeWave=null,sourceProfile=profile){chat?.close();sound.unlock();sound.setMode('battle');closeModal();paused=false;ended=false;shownWave=0;keys={};pointer=null;game=new Game(validateProfile(sourceProfile),{...(challengeWave===null?{}:{challengeWave}),onEvent:e=>{sound.effect(e.type,e);if(e.type==='kill'){killPulse=performance.now()+140;}if(e.type==='reward'&&challengeWave===null){profile.gold+=e.gold;save();}}});$('menu').hidden=true;$('battle').hidden=false;document.body.classList.add('playing');last=performance.now();}
function home(){chat?.close();resetStick();sound.setMode('menu');closeModal();game=null;paused=false;keys={};pointer=null;document.body.classList.remove('playing');$('battle').hidden=true;$('menu').hidden=false;renderStats();}
function pause(){accounts.flush().catch(()=>{});if(!game||game.state!=='playing'||paused)return;paused=true;sound.setMode('pause');const body=openModal(tr('pause'),tr('wave',{value:game.wave}),'pause');body.append(button(tr('resume'),()=>{paused=false;sound.setMode('battle');closeModal();last=performance.now();},'primary wide'),button(tr('endRun'),()=>{if(!game.challengeWave){profile.highestWave=Math.max(profile.highestWave,game.wave);save();accounts.flush().catch(()=>{});}home();},'wide'));}
function offer(){sound.setMode('pause');const body=openModal(tr('choose'),tr('runOnly',{value:game.level}),'upgrade');const grid=document.createElement('div');grid.className='choices';for(const u of game.options){const b=button('',()=>{game.chooseUpgrade(u.id);sound.setMode('battle');sound.effect('upgrade');closeModal();last=performance.now();});b.innerHTML=`<span class="choice-icon">${{attack:'✦',hp:'▣',rate:'»',speed:'⇧',bullet:'⋮',missile:'⋀',shield:'⬡',rail:'⇈',tesla:'ϟ',scatter:'⋔',drone:'◈',plasma:'◎'}[u.id]}</span><h3>${upgradeLabel(u.id)}</h3><p>${upgradeLabel(u.id,1)}</p><small>${Number.isFinite(u.max)?tr('enhanced',{value:game.upgrades[u.id],max:u.max}):tr('level',{value:game.upgrades[u.id]})}</small>`;grid.append(b);}body.append(grid);}
function result(){sound.setMode('menu');ended=true;if(game.challengeWave){const wave=game.challengeWave,body=openModal(tr(game.state==='victory'?'challengeVictory':'challengeDefeat'),tr('wave',{value:wave}),'result');const note=document.createElement('p');note.textContent=tr('challengeInfo');body.append(note,button(tr('retry'),()=>{home();openOfficial();waveChallenge(wave);},'primary wide'),button(tr('back'),home,'wide'));return}profile.highestWave=Math.max(profile.highestWave,game.wave);if(game.state==='victory')profile.clears++;save();accounts.flush().catch(()=>{});const body=openModal(tr(game.state==='victory'?'victory':'defeat'),tr(game.state==='victory'?'complete':'finished'),'result');const stats=document.createElement('div');stats.className='result-grid';stats.innerHTML=`<div><strong>${game.wave}/100</strong><span>${tr('reached')}</span></div><div><strong>+${game.runGold}</strong><span>${tr('saved')}</span></div><div><strong>${game.level}</strong><span>${tr('runLevel')}</span></div>`;body.append(stats,button(tr('retry'),start,'primary wide'),button(tr('back'),home,'wide'));}
function hud(){const p=game.player;$('wave').textContent=tr('wave',{value:game.wave});$('runCoins').textContent='+'+game.runGold;$('level').textContent=tr('level',{value:game.level});$('hpText').textContent=`${formatCombat(p.hp)} / ${formatCombat(p.maxHp)}`;$('hpFill').style.width=Math.max(0,p.hp/p.maxHp*100)+'%';$('xpFill').style.width=Math.min(100,game.xp/game.xpNext*100)+'%';$('xpText').textContent=`${game.xp} / ${game.xpNext}`;let boss=game.enemies.find(e=>e.boss);sound.setCombat(game.wave,!!boss);$('bossHud').hidden=!boss;if(boss){$('bossName').textContent=tr(boss.type);$('bossCurrentHp').textContent=formatCombat(boss.hp);$('bossMaxHp').textContent=formatCombat(boss.maxHp);$('bossFill').style.width=boss.hp/boss.maxHp*100+'%';}if(shownWave!==game.wave){shownWave=game.wave;$('waveFlash').textContent=tr('waveOnly',{value:game.wave});$('waveFlash').classList.add('show');flash=performance.now()+1200;}if(performance.now()>flash)$('waveFlash').classList.remove('show');}
function frame(now){const dt=Math.min((now-last)/1000,.05);last=now;if(game){$('viewport').classList.toggle('kill-pulse',now<killPulse);if(!paused&&!accounts.blocked){let x=(keys.d||keys.ArrowRight?1:0)-(keys.a||keys.ArrowLeft?1:0),y=(keys.s||keys.ArrowDown?1:0)-(keys.w||keys.ArrowUp?1:0);if(pointer){x=pointer.x;y=pointer.y;}const before=game.shotTimer;game.update(dt,{x,y});if(game.shotTimer>before)sound.effect('shot');}drawScene(ctx,game,now);$('game').dataset.playerX=game.player.x.toFixed(2);$('game').dataset.playerY=game.player.y.toFixed(2);hud();if(game.state==='upgrade'&&modalMode!=='upgrade'&&modalMode!=='cloud'&&modalMode!=='official')offer();if(['victory','defeat'].includes(game.state)&&!ended&&modalMode!=='cloud'&&modalMode!=='official')result();}else drawMenu(menuCtx,now);document.body.dataset.audioState=sound.ctx?.state||'locked';document.body.dataset.audioRms=sound.meter().toFixed(5);document.body.dataset.musicRms=sound.meter('music').toFixed(5);document.body.dataset.effectsRms=sound.meter('effects').toFixed(5);requestAnimationFrame(frame);}
$('start').onclick=start;$('openUpgrades').onclick=upgrades;$('pause').onclick=pause;$('brand').onclick=e=>{e.preventDefault();if(game)pause();};
window.addEventListener('keydown',e=>{let k=e.key.length===1?e.key.toLowerCase():e.key;if(['w','a','s','d','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Escape'].includes(k)){if(game)e.preventDefault();keys[k]=true;if(k==='Escape'){if(modalMode==='official'){closeOfficial();return}if(modalMode==='pause'){paused=false;sound.setMode('battle');closeModal();}else if(!game)closeModal();else pause();}}});window.addEventListener('keyup',e=>{keys[e.key.length===1?e.key.toLowerCase():e.key]=false;});
const resetStick=bindJoystick($('joystick'),v=>{pointer=v;},()=>!!game&&!paused&&game.state==='playing'&&$('modal').hidden);window.addEventListener('blur',()=>{keys={};resetStick();pause();});document.addEventListener('visibilitychange',()=>{if(document.hidden){resetStick();pause();}});
renderStats();requestAnimationFrame(frame);

const audioButton=$('audioToggle');function updateAudio(){audioButton.setAttribute('aria-label',tr(sound.enabled?'mute':'unmute'));audioButton.setAttribute('aria-pressed',String(sound.enabled));audioButton.classList.toggle('muted',!sound.enabled);}updateAudio();audioButton.onclick=()=>{sound.toggle();updateAudio();};document.addEventListener('pointerdown',()=>{sound.unlock();},{passive:true});document.addEventListener('click',e=>{if(e.target.closest('button'))sound.unlock().then(()=>sound.effect('ui'));});window.addEventListener('pageshow',()=>{if(sound.ctx)sound.unlock();});document.addEventListener('visibilitychange',()=>{if(!document.hidden&&sound.ctx)sound.unlock();});
const fs=$('fullscreen');function fullState(){const active=!!document.fullscreenElement;fs.setAttribute('aria-label',tr(active?'exitFullscreen':'fullscreen'));fs.setAttribute('aria-pressed',String(active));fs.classList.toggle('active',active);}fs.onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else{$('status').textContent=tr('noFullscreen');setTimeout(()=>{$('status').textContent='';},6500);}}catch{$('status').textContent=tr('deniedFullscreen');}fullState();};document.addEventListener('fullscreenchange',fullState);fullState();

function applyLanguage(){accountUI?.render();
 document.documentElement.lang=getLanguage();document.documentElement.dir=getLanguage()==='ar'?'rtl':'ltr';document.title=tr('title');
 document.querySelectorAll('[data-i18n]').forEach(el=>{el.textContent=tr(el.dataset.i18n);});
 document.querySelectorAll('[data-i18n-aria]').forEach(el=>{el.setAttribute('aria-label',tr(el.dataset.i18nAria));});
 renderStats();updateAudio();fullState();shownWave=0;
}
function settings(){
 const body=openModal(tr('settings'),'','settings');
 for(const channel of ['music','effects']){
  const row=document.createElement('div');row.className='setting-row';
  const label=document.createElement('label');label.htmlFor=channel+'Volume';label.textContent=tr(channel);
  const output=document.createElement('output');output.htmlFor=channel+'Volume';output.textContent=Math.round(sound[channel+'Volume']*100)+'%';
  const input=document.createElement('input');input.type='range';input.id=channel+'Volume';input.min='0';input.max='100';input.step='1';input.value=String(Math.round(sound[channel+'Volume']*100));
  input.oninput=()=>{const value=Number(input.value);sound.setVolume(channel,value/100);output.textContent=value+'%';sound.unlock();};
  input.onchange=()=>{if(channel==='effects')sound.unlock().then(()=>sound.effect('ui'));};
  row.append(label,output,input);body.append(row);
 }
 const row=document.createElement('div');row.className='setting-row language-row';const label=document.createElement('label');label.htmlFor='languageSelect';label.textContent=tr('language');
 const select=document.createElement('select');select.id='languageSelect';for(const [code,name] of LANGUAGES){const option=document.createElement('option');option.value=code;option.textContent=name;option.lang=code;option.dir=code==='ar'?'rtl':'ltr';select.append(option);}select.value=getLanguage();
 select.onchange=()=>{setLanguage(select.value);applyLanguage();settings();$('languageSelect').focus();};
 row.append(label,select);body.append(row,button(tr('back'),closeModal,'wide'));sound.unlock();
}
$('openSettings').onclick=settings;$('officialFunctions').onclick=openOfficial;applyLanguage();

function accountChanged(){officialContext=null;const a=accountUI.current();activeAccountId=a?.id??null;const data=a?.progress||{};profile={...validateProfile(data),unlockedLevels:[1],highestWave:Math.min(100,Math.max(0,Number(data.highestWave)||0)),clears:Math.max(0,Number(data.clears)||0)};home();accountUI.render();}
accountUI=new AccountUI(accounts,{openModal,closeModal,onChange:accountChanged});
chat=initChat({getAccount:()=>accounts.current(),onOpen:()=>{chatContext={game,paused};resetStick();keys={};pointer=null;if(game){paused=true;sound.setMode('pause');}},onClose:()=>{const before=chatContext;chatContext=null;if(before&&game===before.game){paused=before.paused;if(game&&!paused&&$('modal').hidden){sound.setMode('battle');last=performance.now();}}}});

window.addEventListener('storage',e=>{if(e.key===CLOUD_CACHE_KEY){if(game)pause();accounts.blocked=true;cloudPanel();}});
window.addEventListener('pagehide',()=>{accounts.flush().catch(()=>{});});
accountChanged();
function cloudStatus(code){
 if(!accountUI)return;
 if(code==='CLOUD_SYNCED'){$('status').textContent='';return}
 const key={CLOUD_LOADING:'cloudLoading',CLOUD_SYNCED:'cloudSynced',CLOUD_PENDING:'cloudPending',CLOUD_CONFLICT:'cloudConflict',CLOUD_OFFLINE:'cloudOffline',HOST_AUTH_REQUIRED:'cloudAuthRequired',RATE_LIMITED:'cloudRateLimited'}[code]||'cloudOffline';
 $('status').textContent=tr(key);
 if(accounts.blocked&&code!=='CLOUD_LOADING')queueMicrotask(cloudPanel);
}
function cloudPanel(){
 if(game){paused=true;resetStick();sound.setMode('pause')}
 const key=accounts.status==='CLOUD_CONFLICT'?'cloudConflict':accounts.status==='HOST_AUTH_REQUIRED'?'cloudAuthRequired':accounts.pending?'cloudPending':accounts.status==='CLOUD_LOADING'?'cloudLoading':'cloudOffline';
 const body=openModal(tr('cloudPending'),tr(key),'cloud');
 const retry=button(tr('cloudRetry'),async()=>{retry.disabled=true;try{await accounts.retry();accountChanged()}catch{retry.disabled=false}},'primary wide');body.append(retry);
 if(accounts.pending||accounts.status==='CLOUD_CONFLICT')body.append(button(tr('cloudRefresh'),async()=>{try{await accounts.useCloud();accountChanged()}catch{cloudPanel()}},'wide'));
 body.append(button(tr('close'),closeModal,'wide'));
}


function openOfficial(){
 if(officialBusy)return;
 if(accounts.blocked){cloudPanel();return}
 if(accounts.current()?.official!==true)return;
 if(modalMode!=='official')officialContext={paused,mode:modalMode,hidden:$('modal').hidden,title:$('dialogTitle').textContent,kicker:$('dialogKicker').textContent,nodes:[...$('dialogBody').childNodes]};
 if(game){paused=true;resetStick();sound.setMode('pause')}
 const body=openModal(tr('officialFunctions'),tr('officialBadge'),'official');
 body.append(button(tr('moneyTest'),moneyTest,'primary wide'),button(tr('waveChallenge'),()=>waveChallenge(),'primary wide'),button(tr('close'),closeOfficial,'wide'));
}
function closeOfficial(){
 if(officialBusy)return;
 const previous=officialContext;officialContext=null;
 if(!previous){closeModal();return}
 $('dialogTitle').textContent=previous.title;$('dialogKicker').textContent=previous.kicker;$('dialogBody').replaceChildren(...previous.nodes);$('modal').hidden=previous.hidden;modalMode=previous.mode;paused=previous.paused;last=performance.now();
 sound.setMode(!game?'menu':paused||game.state!=='playing'?'pause':'battle');
}
function moneyTest(){
 if(accounts.current()?.official!==true){closeOfficial();return}
 const body=openModal(tr('moneyTest'),tr('officialBadge'),'official');
 const balance=document.createElement('p');balance.className='official-balance';balance.textContent=tr('price',{value:profile.gold.toLocaleString()});
 const label=document.createElement('label');label.className='account-field';label.htmlFor='officialGoldAmount';label.textContent=tr('goldAmount');
 const input=document.createElement('input');input.id='officialGoldAmount';input.type='text';input.inputMode='numeric';input.autocomplete='off';input.maxLength=16;input.value='100';label.append(input);
 const message=document.createElement('p');message.className='account-status';message.setAttribute('role','status');
 const controls=document.createElement('div');controls.className='official-money-actions';
 const perform=async operation=>{
  if(officialBusy)return;
  const raw=input.value.trim(),amount=/^[0-9]+$/.test(raw)?Number(raw):NaN;
  if(!Number.isSafeInteger(amount)||amount<1){message.textContent=tr('invalidGoldAmount');sound.effect('denied');return}
  officialBusy=true;add.disabled=subtract.disabled=back.disabled=close.disabled=true;input.disabled=true;message.textContent=tr('authBusy');
  try{const updated=await accounts.adjustGold(operation,amount);if(updated.id!==activeAccountId)throw {code:'REVISION_CONFLICT'};profile={...profile,...updated.progress,upgrades:{...updated.progress.upgrades}};renderStats();balance.textContent=tr('price',{value:profile.gold.toLocaleString()});message.textContent=tr('goldUpdated');sound.effect('upgrade');}
  catch(e){accountUI.error(e,message);sound.effect('denied');if(accounts.blocked){officialContext=null;cloudPanel();}}
  finally{officialBusy=false;add.disabled=subtract.disabled=back.disabled=close.disabled=false;input.disabled=false;}
 };
 const add=button(tr('addGold'),()=>perform('add'),'primary'),subtract=button(tr('subtractGold'),()=>perform('subtract'),'danger'),back=button(tr('officialFunctions'),openOfficial,'wide'),close=button(tr('close'),closeOfficial,'wide');
 controls.append(add,subtract);body.append(balance,label,controls,message,back,close);
}

function waveChallenge(initial=1){
 if(accounts.current()?.official!==true){closeOfficial();return}
 const body=openModal(tr('waveChallenge'),tr('officialBadge'),'official');
 if(game){const note=document.createElement('p');note.textContent=tr('finishCurrentRun');body.append(note,button(tr('officialFunctions'),openOfficial,'wide'),button(tr('close'),closeOfficial,'wide'));return}
 const info=document.createElement('p');info.textContent=tr('challengeInfo');
 const label=document.createElement('label');label.className='account-field';label.htmlFor='officialChallengeWave';label.textContent=tr('challengeWave');
 const input=document.createElement('input');input.id='officialChallengeWave';input.type='number';input.inputMode='numeric';input.min='1';input.max='100';input.step='1';input.value=String(initial);label.append(input);
 const message=document.createElement('p');message.className='account-status';message.setAttribute('role','status');
 const launch=button(tr('challengeStart'),async()=>{
  if(officialBusy)return;
  const raw=input.value.trim(),wave=/^[0-9]+$/.test(raw)?Number(raw):NaN;
  if(!Number.isInteger(wave)||wave<1||wave>100){message.textContent=tr('invalidWave');sound.effect('denied');return}
  officialBusy=true;launch.disabled=back.disabled=close.disabled=input.disabled=true;message.textContent=tr('authBusy');
  try{const challenge=await accounts.authorizeChallenge(wave);const updated=accounts.current();if(updated?.id!==activeAccountId)throw {code:'REVISION_CONFLICT'};profile={...profile,...updated.progress,upgrades:{...updated.progress.upgrades}};officialContext=null;launchGame(challenge.wave,updated.progress);}
  catch(e){if(e.code==='INVALID_WAVE')message.textContent=tr('invalidWave');else accountUI.error(e,message);sound.effect('denied');if(accounts.blocked){officialContext=null;cloudPanel();}}
  finally{officialBusy=false;launch.disabled=back.disabled=close.disabled=input.disabled=false;}
 },'primary wide');
 const back=button(tr('officialFunctions'),openOfficial,'wide'),close=button(tr('close'),closeOfficial,'wide');
 body.append(info,label,message,launch,back,close);
}
