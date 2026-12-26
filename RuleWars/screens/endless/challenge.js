import {modeSelection} from '../campaign/modes.js';
import {pageHeading} from '../../ui/components/controls.js';
import {mountLab} from '../../lab.js';
import {api,readApi,clearReadCache} from '../../account-service.js';
import {localizedText as t,localizedSpan as label,number,currentLanguage} from '../../i18n.js';
import {blocks,levels} from '../../data.js';
import {levelTextKey} from '../../locale-codes.js';
import {trialWave,repairCost} from '../../trial-data.js';
import {trialPreparation,trialMaxTicks,testTrialLoadout} from '../../trial-model.js';
import {startBattle,warmArena} from '../../battle.js';
import {seededRandom} from '../../replay.js';
import {buildStation} from '../pre-battle/editor.js';
import {STATES} from '../../run-data.js';
import {sfx,trialMusic} from '../../audio.js';

const safe=x=>String(x??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const control=(key,id,cls='',extra='')=>'<button type="button" class="'+cls+'" data-trial="'+id+'" '+extra+'>'+label('trial.'+key)+'</button>';
const closeButton=(id,key='close')=>'<button type="button" class="square close" data-trial="'+id+'" aria-label="'+safe(t('trial.'+key))+'">×</button>';
let clockLanguage='',clockFormat;
const fmt=ticks=>{
 const seconds=Math.floor((ticks||0)/60);
 const lang=currentLanguage();
 if(lang!==clockLanguage){clockLanguage=lang;clockFormat=new Intl.NumberFormat(lang,{minimumIntegerDigits:2,useGrouping:false});}
 return clockFormat.format(Math.floor(seconds/60))+':'+clockFormat.format(seconds%60);
};
export const trialTime=fmt;
const outboxKey='rw-trial-settle';
const stored=()=>{
 try{return JSON.parse(sessionStorage.getItem(outboxKey)||'null');}catch{return null;}
};
const persistResult=packet=>{
 try{if(packet)sessionStorage.setItem(outboxKey,JSON.stringify(packet));else sessionStorage.removeItem(outboxKey);}catch{}
};
function metrics(pairs){
 return '<dl class="trial-metrics">'+pairs.map(([key,value])=>'<div><dt>'+label('trial.'+key)+'</dt><dd>'+value+'</dd></div>').join('')+'</dl>';
}
export function trialRecord(stats){
 return stats?'<section class="trial-profile flight-trial-summary"><div class="trial-peak"><small>'+label('trial.best')+'</small><b>'+
  (stats.best?number(stats.best):'—')+'</b></div>'+metrics([
  ['peak',stats.peak?'#'+number(stats.peak):'—'],['runs',number(stats.runs)],
  ['bosses',number(stats.bosses)],['duration',fmt(stats.ticks)],...(stats.recent?[['recent',stats.recent.ticks?label('trial.wave',{wave:stats.recent.completed}):label('trial.noRecord')]]:[])
 ])+'</section>':'';
}
export function trialHistoryRows(items){
 return items.map(row=>{
  const active=row.ticks>0;
  return '<article class="social-row trial-history-row" data-record="'+(row.recordEligible?'eligible':active?'played':'empty')+'"><strong>'+
   (active?label('trial.wave',{wave:row.completed}):label('trial.noRecord'))+'</strong><span>'+
   (active?fmt(row.ticks):'—')+'</span><span>'+label('trial.bossCount',{count:row.bosses})+
   '</span><span>'+label('trial.version',{version:row.version+1})+'</span><time>'+new Date(row.closed).toLocaleDateString(currentLanguage())+'</time></article>';
 }).join('');
}
import {speedChoice,fullscreenButton} from "../../controls.js";
import {title as honorTitle} from "../honors/collection.js";
export function makeTrial({root,overlays,getSave,getAccount,showModes,showHome,openRank,notify,update,activity}){
 let lab=null,view='',active=null,station=null,workshop=null,engine=null,packet=null,latest=null,level=null;
 let ticket=0,retryTimer=0,transition=0,busy=false,paused=false,retryDelay=1000,nonce=null;
 const q=(s,scope=root)=>scope.querySelector(s);
 const life=value=>ticket===value&&!!getAccount();
 const setMode=(inRun,status)=>{
  document.body.classList.toggle('in-challenge',inRun);
  activity(status);
 };
 function stop(){
  lab?.dispose();lab=null;ticket++;clearTimeout(retryTimer);clearTimeout(transition);busy=false;paused=false;
  station?.dispose();station=null;engine?.dispose();engine=null;workshop=null;
 }
 function reset(){if(!view)return;stop();view='';active=null;latest=null;packet=null;nonce=null;overlays.replaceChildren();}
 function dialog(title,content,actions){
  overlays.innerHTML='<div class="modal-veil"><section class="panel modal-box trial-dialog" role="dialog" aria-modal="true"><h2>'+label('trial.'+title)+'</h2>'+content+'<div class="actions">'+actions+'</div></section></div>';
 }
 const hide=()=>overlays.replaceChildren();
 function modes(){
  reset();view='modes';const id=ticket;
  root.innerHTML='<section class="page trial-mode-page interstellar-modes">'+pageHeading(label('trial.selectMode'),{back:'home',channel:'trial',icon:'launch'})+modeSelection(getSave().progress)+'</section>';
  void readApi('trial/home',12000).then(data=>{
   if(!life(id))return;
   latest=data;const dl=q('[data-trial-score]');if(!dl)return;
   const values=dl.querySelectorAll('dd');
   values[0].innerHTML=data.statistics.best?label('trial.wave',{wave:data.statistics.best}):label('trial.noRecord');
   values[1].textContent=data.rank?'#'+number(data.rank.place):'—';
   dl.setAttribute('aria-busy','false');
   if(data.active)q('[data-trial="begin"]').innerHTML=label('trial.resume');
  }).catch(()=>{if(life(id)){const dl=q('[data-trial-score]');for(const dd of dl.querySelectorAll('dd'))dd.innerHTML=label('trial.offline');dl.setAttribute('aria-busy','false');}});
 }
 function showPrep(next){
  stop();hide();view='prep';active=next;nonce=null;
  level=trialWave(next.wave,next.version,next.rules);
  workshop=trialPreparation(level,next.carry);
  const settings=getSave().settings;
  warmArena(workshop.build,level.trial.roster.flatMap(e=>e.layout),getSave().cosmetics?.equipped||{},level.trial);
  setMode(true,'build');trialMusic(next.wave,level.trial.kind,true);
  const last=next.last;
  const change=next.wave>1&&(next.wave-1)%20===0;
  const waveSummary=last?'<aside class="trial-wave-review'+(change&&!settings.reducedMotion?' trial-sector-shift':'')+'"><strong>'+label('trial.cleared',{wave:last.wave})+
   '</strong><span>'+fmt(last.ticks)+'</span><span>'+label('trial.coreValue',{hp:Math.ceil(last.hp)})+'</span><span>'+label('trial.lost',{count:last.lost})+
   '</span><b>'+label('trial.budgetGain',{points:last.bonus})+'</b>'+(change?'<span>'+label('trial.theme.'+level.trial.theme)+'</span>':'')+'</aside>':'';
  station=buildStation({root,state:workshop,notify,step:()=>0,advance:()=>{},track:where=>activity(where==='code'?'program':'build'),
   paintGuide:()=>{},skins:getSave().cosmetics?.equipped,preview:openPreview,exit:askExit,confirm:askLaunch,repair:repairDialog,waveSummary});
  station.render();
 }
 async function execute(button,action){
  if(busy||!getAccount())return;
  const id=ticket;busy=true;
  const before=button?.innerHTML;
  if(button){button.disabled=true;button.innerHTML=label('trial.connecting');}
  try{await action(id);}
  catch(error){if(life(id))notify(error.message,true);}
  finally{if(life(id)){busy=false;if(button?.isConnected){button.disabled=false;button.innerHTML=before;}}}
 }
 function begin(button){
  void execute(button,async id=>{
   const {run}=await api('trial/begin',{});
   if(!life(id))return;
   if(run.state==='prep'){showPrep(run);return;}
   stop();view='recover';active=run;setMode(true,'online');
   root.innerHTML='<section class="page trial-result"><header class="page-head"><h1>'+label('trial.resume')+'</h1></header><article class="panel"><h2>'+
    label('trial.wave',{wave:run.wave})+'</h2><p>'+label('trial.interrupted')+'</p><div class="actions">'+control('settle','abort','danger')+'</div></article></section>';
   const saved=stored();
   if(saved?.owner===getAccount().accountId&&saved.id===run.id&&saved.token===run.token){packet=saved;verifying();}
  });
 }
 function repairDialog(){
  const options=['all','core','attack','defense'].map(key=>{
   const cost=workshop.quoteRepair(key);
   return '<div class="trial-repair-item"><strong>'+label('trial.repair.'+key)+'</strong><span>'+
    (cost?label('trial.repairCost',{points:cost}):label('trial.noRepair'))+'</span>'+
    (cost&&cost>workshop.points?'<small>'+label('trial.shortPoints',{points:cost-workshop.points})+'</small>':'')+
    control('repairApply','repair-'+key,key==='all'?'primary':'',!cost||cost>workshop.points?'disabled':'')+'</div>';
  }).join('');
  dialog('repair','<p>'+label('trial.balance',{points:workshop.points})+'</p><div class="trial-repair-list">'+options+'</div>',control('close','dismiss'));
 }
 function repair(prio){
  const ids=workshop.build.filter(part=>repairCost(part,prio)).map(part=>part.uid);
  if(!workshop.repair(prio,ids)){notify(t('trial.error.preparation'),true);return;}
  hide();sfx(prio==='core'?'trialCoreRepair':'trialRepair');station.render();
  const board=q('.assembly-grid');
  board?.animate?.([{filter:'brightness(1.37) drop-shadow(0 0 8px #78e8ad)'},{filter:'none'}],{duration:310});
 }
 function askLaunch(){
  dialog('launch','<p>'+label('trial.locked')+'</p>',control('backPrep','dismiss')+control('confirm','launch','primary'));
 }
 function launch(button){
  if(!navigator.onLine){notify(t('trial.offline'),true);return;}
  if(busy||view!=='prep')return;
  void execute(button,async id=>{
   nonce??=crypto.randomUUID();
   const back=q('[data-trial="dismiss"]',overlays);
   if(back)back.disabled=true;
   let response;
   try{response=await api('trial/launch',{id:active.id,wave:active.wave,nonce,...workshop.trialPacket()});}
   finally{if(back?.isConnected)back.disabled=false;}
   if(!life(id))return;
   station?.dispose();station=null;workshop=null;hide();view='battle';setMode(true,'battle');
   packet={owner:getAccount().accountId,id:active.id,token:response.token,ticks:0,inputs:[]};
   battleView(response.config,response.seed,response.maxTicks,false);
  });
 }
 function battleView(config,seed,maxTicks,practice){
  const wave=level.trial.wave,kind=level.trial.kind,special=level.trial.roster[0],settings=getSave().settings;
  const opponent=kind==='normal'?label('trial.remaining',{count:level.trial.roster.length}):label('trial.'+(special.boss?'boss.':'enemy.')+special.id);
  root.innerHTML='<section class="battle-wrap page trial-battle" data-kind="'+kind+'"><header class="battle-hud"><div><strong>'+label('trial.playerCore')+' <b data-trial-hp></b></strong><div class="bar"><i data-trial-bar></i></div></div>'+
   '<div class="battle-time"><strong>'+label(practice?'trial.test':'trial.wave',{wave})+'</strong><b data-trial-time dir="ltr">00:00</b></div><div><strong>'+opponent+'</strong>'+
   '<div class="bar enemybar" '+(kind==='normal'?'hidden':'')+'><i data-trial-enemy></i></div><small data-trial-left></small></div>'+
   (practice?closeButton('back-test'): '<div class="trial-combat-tools">'+label('trial.bestShort',{wave:latest?.statistics?.best??0})+'<button type="button" class="square" data-trial="pause" aria-label="'+safe(t('trial.pause'))+'">Ⅱ</button></div>')+
   '</header><div class="arena-shell"><canvas width="640" height="360" aria-label="'+safe(t('trial.title'))+'"></canvas><div class="trial-cue" hidden aria-hidden="true"><strong></strong><span></span></div></div>'+
   '<div class="battle-bottom"><span data-trial-weapons></span><span data-trial-execute></span><span data-trial-energy></span></div></section>';
  const arena=q('canvas'),cue=q('.trial-cue'),hp=q('[data-trial-hp]'),bar=q('[data-trial-bar]'),enemy=q('[data-trial-enemy]'),remaining=q('[data-trial-left]'),time=q('[data-trial-time]'),energy=q('[data-trial-energy]');
  const execution=q('[data-trial-execute]'),weapon=q('[data-trial-weapons]'),identifier=ticket;
  const cooldowns=Array.from({length:6},()=>{
   const item=document.createElement('span'),img=document.createElement('img'),value=document.createElement('small');
   img.alt='';item.hidden=true;item.append(img,value);weapon.append(item);return {item,img,value,id:null};
  });
  let lastDraw='',lastRule=0;
  function announce(key,subtitle,length,values){
   cue.innerHTML='<strong>'+label(key,values)+'</strong><span>'+subtitle+'</span>';
   cue.hidden=false;
   cue.getAnimations().forEach(a=>a.cancel());
   const animation=cue.animate([{opacity:0,transform:'translate(-50%,-42%) scale(.90)'},{opacity:1,transform:'translate(-50%,-50%) scale(1)',offset:.2},
    {opacity:1,transform:'translate(-50%,-50%) scale(1)',offset:.82},{opacity:0,transform:'translate(-50%,-65%) scale(.91)'}],{duration:settings.reducedMotion?250:length});
   animation.finished.then(()=>{if(life(identifier))cue.hidden=true;},()=>{});
  }
  trialMusic(wave,kind);sfx(kind==='boss'?'trialBoss':kind==='elite'?'trialElite':'trialStart');
  announce('trial.wave',opponent,kind==='elite'?1050:wave===100?1850:820,{wave});
  if(practice){arena.insertAdjacentHTML('afterend',speedChoice());arena.nextElementSibling.querySelector('select').onchange=e=>engine.setSpeed(+e.target.value);}
  engine=startBattle(arena,level,config.build,config.program,{
   maxTicks,opening:kind==='boss'?'full':false,random:seededRandom(seed),quality:settings.quality,settings,ranked:!practice,skins:getSave().cosmetics?.equipped,
   ...(practice?{capture(){}}:{capture(i,x,y){const prev=packet.inputs.at(-1);packet.ticks=i+1;if(!prev||prev[1]!==x||prev[2]!==y)packet.inputs.push([i,x,y]);}}),
   pause(){if(practice)backTest();else togglePause();},
   event(name,value){
    if(name==='execute'&&value?.outcome==='triggered'&&performance.now()-lastRule>120){
     lastRule=performance.now();
     execution.innerHTML='<img src="/RuleWars/assets/icon-'+safe(value.id)+'.png" alt=""><span>'+label('trial.ruleActive')+'</span>';
    }
    if(name==='trial-phase')announce('trial.phase',opponent,1200,{phase:value});
    if(name==='trial-skill')announce('trial.skill.'+value.kind,label('trial.warning'),Math.max(760,value.lead*1000+240));
   },
   hud(data){
    const key=[Math.floor(data.time*10),Math.ceil(data.player.hp),data.remaining].join(':');
    if(lastDraw===key)return;
    lastDraw=key;
    hp.textContent=Math.ceil(data.player.hp)+' / '+Math.ceil(data.player.max);bar.style.width=100*data.player.hp/data.player.max+'%';
    enemy.style.width=100*data.enemy.hp/data.enemy.max+'%';
    if(kind==='boss')enemy.parentNode.style.setProperty('--segments',special.phases);
    remaining.textContent=t('trial.remaining',{count:data.remaining});time.textContent=fmt(data.time*60);energy.textContent=Math.floor(data.energy)+'%';
    for(const [i,slot] of cooldowns.entries()){
     const part=data.modules[i];slot.item.hidden=!part;if(!part)continue;
     if(slot.id!==part.id){slot.id=part.id;slot.img.src='/RuleWars/assets/block-'+part.id+'.png';}
     const value=part.cool>0?part.cool.toFixed(1):'●';
     if(slot.value.textContent!==value)slot.value.textContent=value;
    }
   },
   result(result){
    if(!life(identifier))return;
    if(practice){
     announce(result.win?'trial.testWin':'trial.testEnd',control('backPrep','back-test'),1600);
     dialog(result.win?'testWin':'testEnd','<p>'+label('trial.noTestReward')+'</p>',control('backPrep','back-test','primary'));
     return;
    }
    persistResult(packet);verifying();
   }
  });
 }
 function openPreview(){
  if(workshop?.status!==STATES.PREPARATION)return;
  const config=workshop.snapshot();if(!config)return;
  station.dispose();station=null;view='test';workshop.status=STATES.TESTING;
  setMode(true,'battle');battleView(config,level.trial.seed,trialMaxTicks,true);
 }
 function backTest(){
  const current=workshop;
  if(!current)return;
  engine?.dispose();engine=null;hide();view='prep';current.status=STATES.PREPARATION;
  setMode(true,'build');trialMusic(active.wave,level.trial.kind,true);
  station=buildStation({root,state:current,notify,step:()=>0,advance:()=>{},preview:openPreview,confirm:askLaunch,exit:askExit,
   track:where=>activity(where==='code'?'program':'build'),paintGuide:()=>{},skins:getSave().cosmetics?.equipped,repair:repairDialog});
  station.render();
 }
 function togglePause(){
  if(view!=='battle')return;
  paused=!paused;engine?.pause(paused);
  if(paused)dialog('pause','<p>'+label('trial.pausedText')+'</p>',fullscreenButton()+control('resume','pause','primary')+control('exit','ask-exit'));
  else hide();
 }
 function askExit(){
  if(view==='prep'&&busy)return;
  if(view==='test'){backTest();return;}
  if(!active)return;
  if(view==='battle'&&!paused){paused=true;engine.pause(true);}
  dialog('exit','<p>'+label('trial.exitWarning')+'</p>',control('cancel','cancel-exit')+control('settle','abort','danger'));
 }
 function end(button){
  void execute(button,async id=>{
   const result=await api('trial/close',{id:active.id});
   if(life(id))resultScreen(result);
  });
 }
 function verifying(){
  engine?.dispose();engine=null;hide();view='verifying';setMode(true,'online');
  dialog('verify','<p role="status" data-trial-status>'+label('trial.verifying')+'</p>',control('retry','verify')+control('exit','ask-exit'));
  void submit();
 }
 async function submit(){
  if(busy||!packet||view!=='verifying')return;
  const id=ticket,attempt=packet;
  clearTimeout(retryTimer);busy=true;
  const status=q('[data-trial-status]',overlays);
  if(status)status.innerHTML=label('trial.verifying');
  try{
   const result=await api('trial/settle',{id:attempt.id,token:attempt.token,ticks:attempt.ticks,inputs:attempt.inputs});
   if(!life(id))return;
   packet=null;persistResult(null);retryDelay=1000;
   if(result.run.state==='closed'){resultScreen(result);return;}
   if(result.save)update(result);active=result.run;view='cleared';hide();setMode(true,'build');
   const last=active.last,milestone=last.wave===100;
   root.innerHTML='<section class="page trial-break'+(milestone?' milestone':'')+'"><div class="trial-sparks" aria-hidden="true">'+Array.from({length:26},(_,i)=>'<i style="--a:'+i+';--distance:'+ (35+i%6*22)+'px"></i>').join('')+
    '</div><img src="/RuleWars/assets/trial/trial-badge.png" alt=""><h1>'+label(milestone?'trial.hundred':'trial.cleared',{wave:last.wave})+
    '</h1><p>'+label('trial.budgetGain',{points:last.bonus})+'</p>'+control('backPrep','after-wave','primary')+'</section>';
   sfx(milestone?'trialMilestone':'trialDone');
   if(last.wave===(latest?.statistics?.best??Infinity)+1){const tip=document.createElement('small');tip.innerHTML=label('trial.newRecord');q('.trial-break h1').after(tip);if(!milestone)sfx('trialRecord');}
   transition=setTimeout(()=>{if(life(id)&&view==='cleared')showPrep(active);},milestone&&!getSave().settings.reducedMotion?3000:630);
  }catch(error){
   if(!life(id))return;
   const message=q('[data-trial-status]',overlays);
   if(message){message.textContent=error.message;message.classList.add('notice-danger');}
   if(error.code==='network'||error.status===429){
    retryTimer=setTimeout(()=>void submit(),retryDelay);retryDelay=Math.min(30000,retryDelay*2);
   }
  }finally{if(life(id))busy=false;}
 }
 function resultScreen(result){
  stop();hide();packet=null;persistResult(null);active=result.run;view='result';setMode(false,'online');
  update(result);
  for(const path of ['trial/home','trial/board','trial/history','player/'])clearReadCache(path);
  const r=result.run;
  root.innerHTML='<section class="page trial-result"><header class="page-head"><div><p>'+label('trial.title')+'</p><h1>'+label(r.ending==='exit'?'trial.finished':r.ending==='timeout'?'trial.timeout':'trial.defeat')+'</h1></div>'+closeButton('modes')+
   '</header><article class="panel trial-results-panel"><div class="trial-result-wave"><img src="/RuleWars/assets/trial/trial-badge.png" alt=""><div><strong>'+number(r.completed)+'</strong><span>'+label('trial.completed')+'</span></div>'+
   (r.last?.record?'<b>'+label('trial.newRecord')+'</b>':'')+'</div>'+
   honorTitle(getSave().honors?.wall?.title)+metrics([['failedAt',r.ending!=='exit'?number(r.wave):'—'],['best',number(result.statistics?.best??r.completed)],['rank',result.rank?'#'+number(result.rank.place):'—'],
    ['duration',fmt(r.ticks)],['rivals',number(r.rivals)],['elites',number(r.elites)],['bosses',number(r.bosses)],['destroyed',number(r.blocks)],['rulesUsed',number(r.rulesUsed)],['coins','+'+number(r.reward)]])+
   '<div class="actions">'+control('again','begin','primary')+control('leaderboard','rank')+control('return','modes')+'</div></article></section>';
  sfx(r.last?.record?'trialRecord':'trialEnd');if(result.rank)sfx('trialRank');
 }
 function click(e){
  const el=e.target.closest('[data-trial],[data-field]');if(!el||!view||el.disabled)return;
  if(el.dataset.field){
   if(view==='prep'&&!overlays.firstChild&&!station.suppressed(el)){e.stopPropagation();station.action(el.dataset.field,el.dataset.id||'');}
   return;
  }
  e.stopPropagation();
  const target=el.dataset.trial;
  if(target==='lab'){stop();view='lab';setMode(true,'build');lab=mountLab({root,getSave,notify,exit:showModes});}
  else if(target==='home')showHome();
  else if(target==='modes')showModes();
  else if(target==='rank')openRank();
  else if(target==='begin')begin(el);
  else if(target==='dismiss'&&!busy)hide();
  else if(target==='launch')launch(el);
  else if(target==='pause')togglePause();
  else if(target==='verify')void submit();
  else if(target==='after-wave')showPrep(active);
  else if(target==='back-test')backTest();
  else if(target==='ask-exit')askExit();
  else if(target==='abort')end(el);
  else if(target==='cancel-exit'){hide();if(view==='battle'){paused=false;engine?.pause(false);}else if(view==='verifying')verifying();}
  else if(target.startsWith('repair-'))repair(target.slice(7));
 }
 root.addEventListener('click',click);overlays.addEventListener('click',click);
 window.addEventListener('online',()=>{if(view==='verifying')void submit();});
 document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||!view)return;
  if(view==='lab')showModes();else if(view==='modes')showHome();
  else if(view==='prep'&&overlays.firstChild&&!busy)hide();
  else if(view==='test')backTest();
 });
 return {modes,reset,pauseIfPlaying(){lab?.pause();if(view==='battle'&&!paused)togglePause();},exit:()=>lab?showModes():askExit(),get busy(){return ['lab','prep','battle','test','verifying','cleared','recover'].includes(view);}};
}

export function mountTrialTest(root,wave,version,rules,options={}){
 const {boss,...callbacks}=options;
 const level=trialWave(wave,version,rules,boss),config=testTrialLoadout(wave);
 root.innerHTML='<div class="trial-sandbox"><p>'+label('trial.noTestReward')+'</p><canvas width="640" height="360"></canvas><p data-test-output role="status"></p></div>';
 const canvas=root.querySelector('canvas'),meter=root.querySelector('[data-test-output]');
 trialMusic(wave,level.trial.kind);
 let last=0;
 canvas.insertAdjacentHTML('afterend',speedChoice());root.querySelector('[data-speed]').onchange=e=>engine.setSpeed(+e.target.value);
 const engine=startBattle(canvas,level,config.build,config.program,{maxTicks:trialMaxTicks,random:seededRandom(level.trial.seed),quality:'medium',
  capture(){},hud(info){if(info.time-last<.25)return;last=info.time;meter.textContent=fmt(info.time*60)+' · '+t('trial.remaining',{count:info.remaining})+' · '+Math.ceil(info.player.hp);},
  event(name,data){if(name==='trial-skill')meter.textContent=t('trial.skill.'+data.kind);},
  result(value){meter.textContent=t(value.win?'trial.testWin':'trial.testEnd');},...callbacks
 });
 return ()=>engine.dispose();
}
