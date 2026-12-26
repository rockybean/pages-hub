import {arenaRecord,arenaSplash,arenaRegulations,outcomeReason,rankName,rankCrest as crest} from './records.js';
import {actionButton,emptyScene,pageHeading,pixelIcon} from '../../ui/components/controls.js';
import {api,getProfile,saveSettings} from '../../account-service.js';
import {arenaMaps,competitiveLevel,defaultArenaBuild,rankLabel,worldBuild} from '../../competitive.js';
import {preparation} from '../../run-data.js';
import {buildStation} from '../pre-battle/editor.js';
import {sprite} from '../../battle.js';
import {plasma} from '../../core/rendering/rebirth.js';
import {localizedSpan,localizedText,localizedUserText,number,currentLanguage} from '../../i18n.js';
import {competitionMusic,sfx,volume} from '../../audio.js';
import {blockHitsBarrier} from '../../arena.js';
import {entityLabel} from '../../game-text.js';
import {avatarSource} from '../../avatar-sync.js';
import {frame as honorFrame} from '../honors/collection.js';

const label=(key,args)=>localizedSpan('competition.'+key,args);
const t=(key,args)=>localizedText('competition.'+key,args);
const button=(key,action,cls='',id='',extra='')=>'<button type="button" class="'+cls+'" data-competition="'+action+'" data-id="'+id+'" '+extra+'>'+label(key)+'</button>';
const time=(n)=>Math.max(0,Math.ceil(n/1000));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rankKey=(rank)=>rankLabel(rank).key;
const parse=(s,fallback=null)=>{try{return JSON.parse(s)||fallback;}catch{return fallback;}};

function identity(p,fill=false){
 const path=p?avatarSource(p.custom?{kind:'custom',url:'/api/avatar/'+p.id+'?v='+p.avatar_version}:{kind:'default',id:p.avatar},64):'/RuleWars/assets/competition/system-core.png';
 return '<div class="competition-player"><div class="gWrap competition-avatar"><img src="'+path+'" alt="">'+honorFrame(p?.frame)+'</div><span>'+(p?localizedUserText(p.name):label(fill?'system':'human'))+(p?.official?'<small>'+localizedSpan('glossary.official')+'</small>':'')+(p?.step!==undefined?'<small>'+rankName({step:p.step??0})+'</small>':'')+'</span></div>';
}
function paintConfig(canvas,config,now){
 if(!canvas||!config?.build?.length)return;
 const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,parts=config.build;
 ctx.clearRect(0,0,w,h);ctx.imageSmoothingEnabled=false;
 const minX=Math.min(...parts.map(b=>b.x)),maxX=Math.max(...parts.map(b=>b.x)),minY=Math.min(...parts.map(b=>b.y)),maxY=Math.max(...parts.map(b=>b.y));
 const size=Math.floor(Math.min(w*.74/(maxX-minX+1),h*.74/(maxY-minY+1),45));
 for(const b of parts)sprite(ctx,b.id,Math.round(w/2+(b.x-(minX+maxX)/2)*size),Math.round(h/2+(b.y-(minY+maxY)/2)*size),size,now/1000,0,b.rot*Math.PI/2);
}
function waitDialog(title,value){
 return '<dialog class="panel competition-dialog"><form method="dialog"><h2>'+label(title)+'</h2>'+value+'<div class="actions"><button value="cancel">'+label('back')+'</button><button class="primary" value="confirm">'+label('confirm')+'</button></div></form></dialog>';
}

export function competitionUI({root,overlays,getAccount,getSettings,exit,notify,update,setPlaying}){
 let active=false,epoch=0,view='',phase='',mode='casual',lobby=null,match=null,editor=null,editing=null,pending=null;
 let timer,frame,requesting=false,nextAction=null,latest=null,previous=null,shift=0,lastDraft='',lastPoll=Infinity,retries=0,hudStamp=0,lastAmbient=-20,lastSecond=-1,warning=-1;
 let interval=0,rankScope='global',lastMatchId=null,stageSound='';
 let keys=new Set(),pointer=null,axes=[0,0],pressAt=0,battlePaint=null;
 const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
 const find=(s)=>root.querySelector(s);
 function score(name){if(stageSound===name)return;stageSound=name;competitionMusic(name);}
 function notice(error){notify(error?.message||t('error'),true);}
 async function ask(title,inner){
  keys.clear();axes=[0,0];
  overlays.innerHTML=waitDialog(title,inner);
  const dialog=overlays.querySelector('dialog');
  dialog.showModal();
  return new Promise(resolve=>dialog.addEventListener('close',()=>{const values=Object.fromEntries(new FormData(dialog.querySelector('form')));
   const pass=dialog.returnValue==='confirm';dialog.remove();resolve(pass?values:null);},{once:true}));
 }
 function cleanView(){editor?.dispose();editor=null;editing=null;cancelAnimationFrame(frame);battlePaint=null;keys.clear();pointer=null;axes=[0,0];}
 function stop(){active=false;epoch++;clearTimeout(timer);clearInterval(interval);cleanView();setPlaying(false);match=null;pending=null;nextAction=null;requesting=false;phase='';view='';stageSound='';}
 function shell(title,content){
  root.innerHTML='<section class="page competition-page arena-station">'+pageHeading(label(title),{back:'back',channel:'competition',icon:'rank'})+content+'</section>';
 }
 async function open(sportsHistory=false){
  stop();active=true;view='lobby';mode='casual';interval=setInterval(animateClock,140);const life=epoch;
  shell('title','<p role="status">'+label('loading')+'</p>');
  try{
   const start=performance.now();lobby=await api('arena/lobby',undefined,{quiet:true});lastPoll=performance.now()-start;
   if(!active||life!==epoch)return;
   if(sportsHistory){await history();return;}
   if(lobby.entry){phase=lobby.entry.room?'prep':'queue';void send();return;}
   renderLobby();sfx('arena-enter');
  }catch(e){if(active&&life===epoch){shell('title',button('retry','reload'));notice(e);}}
 }
 function renderLobby(){
  cleanView();view='lobby';phase='';setPlaying(false);score('lobby');
  const limit=mode==='ranked'?10:1;
  const navigation=key=>actionButton({channel:'competition',action:key,key:'competition.'+key,icon:({history:'archive',board:'rank',rules:'flag'})[key]});
  const select=key=>actionButton({channel:'competition',action:'choose',id:key,key:'competition.'+key,extra:'aria-pressed="'+(mode===key)+'"'});
  shell('title',arenaSplash(mode,lobby.rank,{
   buttons:select('casual')+select('ranked'),
   edit:actionButton({channel:'competition',action:'slots',key:'competition.builds',icon:'work',type:'primary'}),
   recent:'<div class="arena-recent">'+navigation('history')+navigation('board')+navigation('rules')+'</div>',
   footer:actionButton({channel:'competition',action:'queue',key:'competition.match',icon:'launch',type:'launch',extra:lobby.progress<limit?'disabled':''}),
   modeNote:label(lobby.progress<limit?(mode==='ranked'?'unlockRank':'unlockCasual'):'rulesText')
  }));
  const art=find('.arena-simulator canvas'),config=lobby.slots.find(x=>x.slot===lobby.picked)?.config||defaultArenaBuild();
  let last=-100;
  function podium(now){if(!art.isConnected)return;frame=requestAnimationFrame(podium);if(!document.hidden&&now-last>=70){last=now;paintConfig(art,config,now);}}
  frame=requestAnimationFrame(podium);
 }
 function search(){
  cleanView();view='queue';phase='queue';score('queue');
  shell('title','<section class="competition-search"><div class="competition-radar" aria-hidden="true"><i></i><b></b></div><h2>'+label('searching')+'</h2><output data-match-clock>0</output>'+button('cancel','cancel','primary')+'</section>');
  if(!pressAt)pressAt=Date.now();
 }
 function staticField(map,backdrop){
  const field=document.createElement('canvas');
  field.width=640;field.height=360;
  const ctx=field.getContext('2d');
  ctx.imageSmoothingEnabled=false;
  ctx.fillStyle='#101e31';ctx.fillRect(0,0,640,360);
  if(backdrop?.naturalWidth)ctx.drawImage(backdrop,0,0);
  for(const box of map.barriers){
   ctx.fillStyle='#0a1322';ctx.fillRect(box.x-2,box.y-2,box.w+4,box.h+4);
   ctx.fillStyle=map.color;ctx.fillRect(box.x,box.y,box.w,box.h);
   ctx.fillStyle='#96b4c6';ctx.fillRect(box.x+2,box.y+2,box.w-4,2);
   ctx.fillStyle='#1c2936';ctx.fillRect(box.x+3,box.y+box.h-5,box.w-6,3);
  }
  return field;
 }
 function drawMatch(now){
  const render=battlePaint,state=latest?.frame;
  if(!active||!render?.canvas?.isConnected)return;
  frame=requestAnimationFrame(drawMatch);
  if(!state||document.hidden)return;
  const {ctx,backdrop}=render,map=arenaMaps[match.map];
  const ready=!!backdrop.naturalWidth;
  if(!render.floor||ready!==render.floorReady){
   render.floor=staticField(map,backdrop);render.floorReady=ready;
  }
  ctx.drawImage(render.floor,0,0);
  if(render.builds!==match.builds){
   render.builds=match.builds;render.config=match.builds?.map((build,i)=>worldBuild(build,i))||[];
  }
  if(render.state!==state){
   render.state=state;render.parts=state.units.map(unit=>new Map(unit.parts.map(part=>[part[0],part])));
  }
  const factor=previous?Math.max(0,Math.min(1,(now-latest.at)/Math.max(45,latest.at-previous.at))):1;
  const reduced=reduceMotion.matches||getSettings()?.reducedMotion;
  if(!reduced){
   ctx.globalAlpha=.43;ctx.fillStyle=map.color;
   for(let i=0;i<12;i++){const d=Math.floor(now/(63+match.map*13))+i*47;const x=(d*(match.map+2))%632+4,y=i%2?17+(d%18):326+(d%18);ctx.fillRect(x,y,2+match.map%3,2);}
   ctx.globalAlpha=1;
  }
  state.units.forEach((unit,i)=>{
   const from=previous?.frame.units[i]||unit,blockState=render.parts[i];
   const config=render.config[i];
   let x=Math.round(from.x+(unit.x-from.x)*factor),y=Math.round(from.y+(unit.y-from.y)*factor);
   if(i===match.side&&match.tick>0&&(axes[0]||axes[1])){
    const lead=Math.min(4,Math.max(0,(lastPoll||0)*.056)),px=x+Math.round(axes[0]/127*lead),py=y+Math.round(axes[1]/127*lead);
    if(px>18&&px<622&&py>18&&py<342&&!blockHitsBarrier(px,py,8,map.barriers)){x=px;y=py;}
   }
   ctx.fillStyle=i?'#ef6166':'#4acfe5';ctx.fillRect(x-9,y+14,18,2);
   for(const b of config?.build||[]){
    const actual=blockState.get(b.uid);
    if(actual?.[1]>0)sprite(ctx,i&&b.id==='core'?'enemy':b.id,x+b.x*16,y+b.y*16,16,now/1000,0,actual[2]??b.rot*Math.PI/2);
   }
  });
  for(const [side,x,y] of state.projectiles){
   ctx.fillStyle=side?'#ffd099':'#83fff0';ctx.fillRect(Math.round(x)-1,Math.round(y)-1,3,3);
  }
  for(const [side,x,y,xx,yy,w] of state.rays||[]){
   plasma(ctx,{x,y},{x:xx,y:yy},w,side?'#ff9f9d':'#a4fbff',reduced?0:now/1000);
  }
  for(const [side,x,y,id] of state.pets||[])sprite(ctx,id,x,y,13,now/1000);
 }
 function renderBattle(){
  cleanView();setPlaying(true);view='battle';score('versus');sfx('arena-versus');lastAmbient=-20;
  const others=match.players||[];
  shell('title','<div class="competition-battle"><div class="competition-hud">'+identity(others[0])+
   '<output data-match-clock>—</output>'+identity(others[1],match.ai)+'<progress max="165" data-core="0" aria-label="'+esc(t('core'))+'"></progress><span data-match-latency></span><progress max="165" data-core="1" aria-label="'+esc(t('core'))+'"></progress></div>'+
   '<div class="competition-field"><img class="competition-map-texture" src="/RuleWars/assets/rebirth/fields/arena-'+match.map+'.png" alt="" hidden><canvas id="competition-arena" width="640" height="360"></canvas>'+
   '<div class="competition-versus"><div><canvas width="200" height="120"></canvas>'+identity(others[0])+'</div><b>VS</b><div><canvas width="200" height="120"></canvas>'+identity(others[1],match.ai)+'</div></div>'+
   '<div class="competition-countdown" aria-live="off"></div><button class="competition-stick" type="button" aria-label="'+esc(t('move'))+'"><i></i></button></div>'+
   '<div class="competition-match-actions">'+button('settings','settings')+button('leaveMatch','forfeit')+'</div></div>');
  const canvas=find('#competition-arena'),ctx=canvas.getContext('2d');
  ctx.imageSmoothingEnabled=false;
  battlePaint={canvas,ctx,backdrop:find('.competition-map-texture')};
  for(const [i,c] of [...root.querySelectorAll('.competition-versus canvas')].entries())paintConfig(c,match.builds?.[i],performance.now());
  const stick=find('.competition-stick');
  const shiftStick=e=>{
   if(pointer!==e.pointerId)return;
   const box=stick.getBoundingClientRect();
   let x=(e.clientX-box.x-box.width/2)/(box.width*.35),y=(e.clientY-box.y-box.height/2)/(box.height*.35);
   const length=Math.max(1,Math.hypot(x,y));x/=length;y/=length;
   axes=[Math.trunc(x*127),Math.trunc(y*127)];stick.style.setProperty('--x',x*23+'px');stick.style.setProperty('--y',y*23+'px');
  };
  stick.addEventListener('pointerdown',e=>{pointer=e.pointerId;stick.setPointerCapture(e.pointerId);shiftStick(e);});
  stick.addEventListener('pointermove',shiftStick);
  const release=()=>{pointer=null;axes=[0,0];stick.style.removeProperty('--x');stick.style.removeProperty('--y');};
  for(const evt of ['pointercancel','lostpointercapture','pointerup'])stick.addEventListener(evt,release);
  frame=requestAnimationFrame(drawMatch);
 }
 function prep(){
  cleanView();view='prep';phase='prep';score('prep');sfx('arena-map');
  shell('preparing','<div class="competition-intro" style="--arena:url(/RuleWars/assets/competition/'+arenaMaps[match.map].id+'.png)"><h2>'+label(arenaMaps[match.map].id)+'</h2><output data-match-clock></output></div>'+
   '<div class="competition-prep"><div><h2>'+label('builds')+'</h2><canvas width="270" height="130"></canvas>'+button('edit','editPrep')+'</div>'+
   '<div><p data-prep-status></p><label>'+label('slot')+' <select data-build-slot>'+lobby.slots.map(s=>'<option value="'+s.slot+'">'+esc(s.name)+'</option>').join('')+'</select></label>'+
   button('load','loadPrep','','',lobby.slots.length?'':'disabled')+button('ready','ready','primary')+button('unready','unready')+button('settings','settings')+button('leaveMatch','forfeit')+'</div></div>');
  const art=find('canvas');requestAnimationFrame(now=>paintConfig(art,match?.own,now));
 }
 function animateClock(){
  if(!active)return;
  const clock=find('[data-match-clock]'),now=Date.now()+shift;
  if(clock){
   const seconds=phase==='queue'?Math.max(0,Math.floor((now-pressAt)/1000)):time((phase==='prep'?match?.deadline:(match?.battleAt??now)+120000)-now);
   clock.textContent=number(seconds);
   if(view==='battle'){
    clock.dataset.danger=seconds<=10?'critical':seconds<=30?'warn':'';
    if(seconds!==warning&&(seconds===30||seconds===10||seconds>0&&seconds<=5))sfx(seconds>=10?'arena-alert':'arena-count');
    warning=seconds;
   }
  }
  if(view==='prep'){
   const own=match.ready[match.side],other=match.ready[1-match.side],status=find('[data-prep-status]');
   status.innerHTML=label(other?'opponentReady':'waitingOpponent');
   find('[data-competition=ready]').hidden=own;
   find('[data-competition=unready]').hidden=!own;
   find('[data-competition=editPrep]').disabled=own;find('[data-competition=loadPrep]').disabled=own||!lobby.slots.length;
  }
  if(view==='battle'){
   const remaining=(match.battleAt??now)-now,display=find('.competition-countdown');
   find('.competition-versus').hidden=remaining<=3000;
   const n=remaining>0&&remaining<=3000?time(remaining):0;
   display.textContent=n?number(n):'';
   if(n&&n!==lastSecond)sfx('arena-count');
   if(n!==lastSecond&&!n&&lastSecond>0)sfx('arena-start');
   lastSecond=n;
   if(remaining<=0){
    score(now>match.battleAt+90000?'final':match.mode);
    const sec=(now-match.battleAt)/1000;
    if(sec-lastAmbient>=18){lastAmbient=sec;sfx('arena-'+arenaMaps[match.map].id);}
   }
   if(latest&&performance.now()-hudStamp>170){
    hudStamp=performance.now();
    latest.frame.units.forEach((u,i)=>{const bar=find('[data-core="'+i+'"]');bar.max=u.coreMax;bar.value=u.hp;bar.dataset.shield=String(!!u.shield);});
    find('[data-match-latency]').textContent=localizedText('net210.milliseconds',{n:Math.round(lastPoll)});
   }
  }
 }
 function setResult(data,showBuilds=false){
  cleanView();phase='done';view='finish';setPlaying(false);
  const result=data.result,rank=parse(result.new_rank),old=parse(result.old_rank),stats=parse(result.stats,{});
  mode=result.mode;if(!showBuilds&&lobby)lobby.rank=rank;
  if(!showBuilds&&result.outcome==='win')sfx(rank.step>old.step?'arena-promotion':rank.stars>old.stars?'arena-up':'arena-win');
  else if(!showBuilds&&result.outcome==='loss')sfx(rank.protection<old.protection||rank.points<old.points?'arena-protect':rank.step<old.step||rank.stars<old.stars?'arena-down':'arena-loss');
  else if(!showBuilds&&result.outcome==='draw')sfx('arena-draw');
  if(!showBuilds)score(result.outcome==='win'?rank.step>old.step?rankKey(rank)==='sovereign'?'sovereign':'promotion':'win':result.outcome==='loss'?'loss':'done');
  shell('history','<section class="competition-finish'+(showBuilds?' skip-animation historic-result':'')+'" data-outcome="'+result.outcome+'">'+crest(rank)+'<h2>'+label(result.outcome)+'</h2><p>'+label(arenaMaps[data.map].id)+' · '+label(result.mode)+' · '+label(result.ai?'system':'human')+' · '+outcomeReason(data.finish.reason)+'</p>'+
   '<div class="competition-result-ranks'+(rank.step>old.step?' promotion':rank.stars>old.stars?' gained':'')+'">'+rankName(old)+' <b>→</b> '+rankName(rank)+' · '+label('stars',{n:rank.stars})+'</div><dl>'+
   [['damage',stats.damage],['taken',stats.taken],['destroyed',stats.destroyed],['remaining',stats.blocks],['core',stats.hp],['combo',stats.combo],['ruleTriggers',stats.rules],['seconds',data.finish.seconds],['reward',result.coins]].map(([key,n])=>'<div><dt>'+label(key)+'</dt><dd>'+number(n??0)+'</dd></div>').join('')+'</dl>'+
   (showBuilds&&data.builds?'<div class="competition-dual-build">'+data.builds.map((cfg,i)=>'<article>'+identity(data.players?.[i],i===1&&data.ai)+'<canvas width="180" height="110"></canvas></article>').join('')+'</div>':'')+
   '<div class="competition-links">'+button('again','again','primary')+button('builds','slots')+button('lobby','lobby')+button('history','history')+(showBuilds?'':button('skip','skip'))+(!data.ai?button('report','report'):'')+'</div></section>');
  if(showBuilds&&data.builds)requestAnimationFrame(now=>root.querySelectorAll('.competition-dual-build canvas').forEach((c,i)=>paintConfig(c,data.builds[i],now)));
  void getProfile().then(update).catch(()=>{});
 }
 function handle(data){
  if(data.phase==='idle'){renderLobby();return;}
  if(data.phase==='closed'){renderLobby();notify(t('closed'),true);return;}
  if(data.phase==='queue'){if(view!=='queue')search();pressAt=data.since??pressAt;shift=(data.now??Date.now())-Date.now();return;}
  if(data.id!==lastMatchId){lastMatchId=data.id;latest=previous=null;sfx('arena-found');}
  const old=match;
  if(data.id===old?.id)match={...old,...data};
  else match=data;
  phase=data.phase;shift=(data.now??Date.now())-Date.now();
  if(data.phase==='prep'&&!['prep','matchEditor'].includes(view))prep();
  else if(data.phase==='running'){
   if(view!=='battle'&&match.players&&match.builds){lastSecond=-1,warning=-1;renderBattle();}
   if(data.frame&&data.frame.tick!==latest?.frame?.tick){
    if(latest&&data.frame.units.some((u,i)=>u.hp<latest.frame.units[i].hp))sfx('arena-hit');
    previous=latest;latest={frame:data.frame,at:performance.now()};
   }
  }else if(data.phase==='done'){if(data.finish.reason==='core')sfx('arena-break');setResult(data);}
  animateClock();
 }
 function schedule(ms){clearTimeout(timer);if(active&&['queue','prep','running'].includes(phase))timer=setTimeout(()=>void send(),ms);}
 async function send(){
  if(!active||requesting)return;
  clearTimeout(timer);requesting=true;
  const life=epoch,started=performance.now();
  let action=nextAction;nextAction=null;
  if(!action&&view==='matchEditor'&&editing){
   const draft=editing.snapshot(),encoded=JSON.stringify(draft);
   if(draft&&encoded!==lastDraft){lastDraft=encoded;action={action:'draft',config:draft,ready:false};}
  }
  try{
   const reply=await api('arena/sync',{axes,detail:!match?.builds||!!action,...action},{quiet:true,timeoutMs:3800});
   if(epoch!==life)return;
   lastPoll=performance.now()-started;retries=0;find('.competition-page')?.removeAttribute('data-connection-lost');
   handle(reply);
  }catch(error){
   if(epoch!==life)return;
   if(action)lastDraft='';
   if(error.code==='network'){retries++;find('.competition-page')?.setAttribute('data-connection-lost',t('reconnecting'));}
   else notice(error);
  }finally{
   if(epoch===life){requesting=false;if(pending==='cancel'&&phase==='queue'){void cancel();return;}schedule(nextAction?0:retries?[1000,2000,4000,8000][Math.min(retries-1,3)]:phase==='running'?55:phase==='prep'?480:550);}
  }
 }
 function submit(action){nextAction=action;void send();}
 async function startQueue(){
  search();pressAt=Date.now();requesting=true;sfx('arena-scan');const life=epoch;
  try{const data=await api('arena/queue',{mode,rtt:Number.isFinite(lastPoll)?Math.round(lastPoll):0},{quiet:true});if(life===epoch)handle(data);}
  catch(e){if(life===epoch){notice(e);renderLobby();}}
  finally{if(life===epoch){requesting=false;if(pending==='cancel'&&phase==='queue')void cancel();else schedule(450);}}
 }
 async function cancel(){
  if(requesting){pending='cancel';return;}
  pending=null;sfx('arena-cancel');
  try{const data=await api('arena/cancel',{}, {quiet:true});handle(data);schedule(450);}
  catch(e){notice(e);}
 }
 function slots(){
  cleanView();view='slots';shell('builds','<div class="competition-slots">'+Array.from({length:5},(_,i)=>{
   const s=lobby.slots.find(item=>item.slot===i+1),id=i+1;
   return '<article><span>'+number(id)+'</span><h2>'+(s?localizedUserText(s.name):label('empty'))+'</h2><canvas width="180" height="96" data-slot-art="'+id+'"></canvas>'+
    (s?'<small>'+label('budget',{n:s.config.budget})+'</small>':'')+'<div class="competition-links">'+button(s?'edit':'new','editSlot','primary',id)+
    (s?button('copy','copySlot','',id)+button('default','defaultSlot',lobby.picked===id?'selected':'',id)+button('delete','deleteSlot','',id):'')+'</div></article>';
  }).join('')+'</div>');
  requestAnimationFrame(now=>{for(const s of lobby.slots)paintConfig(find('[data-slot-art="'+s.slot+'"]'),s.config,now);});
 }
 function edit(config,slot=null){
  cleanView();view=slot?'slotEditor':'matchEditor';editing=preparation(competitiveLevel(match?.map??0));
  editing.blueprint({win:true,...config},true);
  editor=buildStation({root,state:editing,notify,step:()=>0,advance(){},preview(){},track(){},paintGuide(){},exit:()=>slot?slots():prep(),
   confirmLabel:label(slot?'save':'confirm'),confirm:async()=>{
    const value=editing.snapshot();
    if(!value){notify(t('invalid'),true);return;}
    if(!slot){submit({action:'draft',config:value,ready:false});match.own=value;prep();return;}
    const old=lobby.slots.find(s=>s.slot===slot);
    const chosen=await ask(old?'overwrite':'save','<label>'+label('name')+'<input name="name" required maxlength="40" value="'+esc(old?.name||'')+'"></label>');
    if(!chosen)return;
    try{const s=await api('arena/slots',{action:'save',slot,revision:old?.updated,name:chosen.name,config:value});lobby.slots=[...lobby.slots.filter(o=>o.slot!==slot),s];slots();sfx('arena-ready');}
    catch(e){notice(e);}
   }});
  editor.render();
 }
 async function history(){
  cleanView();view='history';
  const data=await api('arena/history',undefined,{quiet:true});
  shell('history',arenaRecord(data,{
   details:row=>button('details','details','',row.id),
   avatar:row=>{
    const p=row.opponent_id;
    const url=p?avatarSource(row.custom?{kind:'custom',url:'/api/avatar/'+p+'?v='+row.avatar_version}:{kind:'default',id:row.avatar},64):'/RuleWars/assets/competition/system-core.png';
    return '<img alt="" src="'+url+'"'+(p?' data-avatar-player="'+p+'" data-avatar-size="64"':'')+'>';
   }
  }));

 }
 async function board(scope=rankScope,offset=0){
  cleanView();view='board';rankScope=scope;
  const data=await api('arena/board?'+new URLSearchParams({scope,offset}),undefined,{quiet:true});
  shell('board','<div class="competition-tabs">'+button('global','scope',scope==='global'?'selected':'','global')+button('friends','scope',scope==='friends'?'selected':'','friends')+'</div>'+
   (!offset&&data.items.length?'<div class="competition-podium-list">'+data.items.slice(0,3).sort((a,b)=>a.place===2?-1:b.place===2?1:a.place-b.place).map(row=>'<article data-place="'+row.place+'" tabindex="-1" class="'+(row.id===getAccount()?.accountId?'mine':'')+'"><strong>#'+number(row.place)+'</strong>'+crest(row)+identity(row)+'</article>').join('')+'</div>':'')+
   '<div class="competition-list">'+(data.items.filter(row=>row.place>3||offset).map(row=>'<article class="'+(row.id===getAccount()?.accountId?'mine':'')+'" tabindex="-1"><strong>#'+number(row.place)+'</strong>'+identity(row)+crest(row)+rankName(row)+'<b>'+label('stars',{n:row.stars})+'</b><small>'+number(100*row.wins/row.matches,{maximumFractionDigits:0})+'%</small></article>').join('')||(!data.items.length?emptyScene('rank','interstellar.noMatch',button('lobby','lobby','primary')):''))+'</div>'+
   '<footer class="competition-links">'+(offset?button('previous','rankPage','',offset-30):'')+(data.items.length===30?button('next','rankPage','',offset+30):'')+(data.mine?'<button type="button" data-competition="myRank" data-id="'+data.mine.place+'">'+label('myRank',{n:data.mine.place})+'</button>':'')+'</footer>');
 }
 const onKey=(e)=>{
  if(view!=='battle'||overlays.querySelector('dialog'))return;
  const k=e.key.toLowerCase();if(!['a','s','d','w','arrowleft','arrowright','arrowup','arrowdown'].includes(k))return;
  e.preventDefault();if(e.type==='keydown')keys.add(k);else keys.delete(k);
  const x=+(keys.has('d')||keys.has('arrowright'))-+(keys.has('a')||keys.has('arrowleft')),y=+(keys.has('s')||keys.has('arrowdown'))-+(keys.has('w')||keys.has('arrowup'));
  const n=Math.max(1,Math.hypot(x,y));axes=[Math.trunc(x/n*127),Math.trunc(y/n*127)];
 };
 window.addEventListener('keydown',onKey);window.addEventListener('keyup',onKey);
 window.addEventListener('blur',()=>{keys.clear();axes=[0,0];});
 root.addEventListener('click',async e=>{
  const field=e.target.closest('[data-field]');
  if(active&&editor&&field){if(!editor.suppressed(field))editor.action(field.dataset.field,field.dataset.id);return;}
  const node=e.target.closest('[data-competition]');
  if(!active||!node)return;
  const action=node.dataset.competition,id=node.dataset.id,n=Number(id);
  try{
   if(action==='back'){if(['queue','prep','running'].includes(phase)){if(phase==='queue')await cancel();return;}if(view==='lobby')exit();else renderLobby();}
   else if(action==='reload'||action==='lobby')await open();
   else if(action==='choose'&&view==='lobby'){mode=id;sfx('arena-mode');renderLobby();}
   else if(action==='queue'||action==='again'){if(action==='again')sfx('arena-retry');await startQueue();}
   else if(action==='cancel')await cancel();
   else if(action==='rules')await ask('rules',arenaRegulations(lobby?.fallback));
   else if(action==='slots')slots();
   else if(action==='editSlot')edit(lobby.slots.find(s=>s.slot===n)?.config||defaultArenaBuild(),n);
   else if(action==='copySlot'){
    const free=Array.from({length:5},(_,i)=>i+1).find(i=>!lobby.slots.some(s=>s.slot===i));
    if(free)edit(lobby.slots.find(s=>s.slot===n).config,free);else notify(t('conflict'),true);
   }else if(action==='deleteSlot'){
    const s=lobby.slots.find(s=>s.slot===n);
    if(s&&await ask('delete','<p>'+localizedUserText(s.name)+'</p>')){await api('arena/slots',{action:'delete',slot:n,revision:s.updated});lobby.slots=lobby.slots.filter(o=>o.slot!==n);slots();}
   }else if(action==='defaultSlot'){await api('arena/slots',{action:'default',slot:n});lobby.picked=n;slots();}
   else if(action==='editPrep')edit(match.own);
   else if(action==='loadPrep'){
    const s=lobby.slots.find(o=>o.slot===Number(find('[data-build-slot]').value));
    if(s){sfx('arena-load');match.own=s.config;submit({action:'draft',ready:false,config:s.config});prep();}
   }else if(action==='ready'||action==='unready'){sfx('arena-ready');submit({action:'draft',ready:action==='ready',config:match.own});}
   else if(action==='settings'){
    const prefs=getSettings(),answer=await ask('settings',
     '<label>'+localizedSpan('ui.3c3638bb300c')+'<input type="range" name="music" min="0" max="100" value="'+Number(prefs.music??55)+'"></label>'+
     '<label>'+localizedSpan('ui.dc4dc6db508d')+'<input type="range" name="sfx" min="0" max="100" value="'+Number(prefs.sfx??70)+'"></label>');
    if(answer){
     const patch={music:Number(answer.music),sfx:Number(answer.sfx)};volume({...prefs,...patch});
     void saveSettings(patch).then(update).catch(notice);
    }
   }else if(action==='forfeit'){if(await ask('leaveMatch','<p>'+label('exitConfirm')+'</p>'))submit({action:'exit'});}
   else if(action==='history'){await history();}
   else if(action==='board'){await board();}
   else if(action==='scope'){await board(id);}
   else if(action==='myRank'){sfx('arena-rank');await board(rankScope,Math.floor((n-1)/30)*30);find('.competition-page .mine')?.focus();}
   else if(action==='rankPage'){await board(rankScope,n);}
   else if(action==='details'){const data=await api('arena/match?id='+id,undefined,{quiet:true});match=data;setResult(data,true);}
   else if(action==='skip'){find('.competition-finish')?.classList.add('skip-animation');node.remove();}
   else if(action==='report'){
    const answer=await ask('report','<select name="category">'+['quit','inactive','abuse','cheat','other'].map(k=>'<option value="'+k+'">'+t(k)+'</option>').join('')+'</select><textarea name="detail" maxlength="300" aria-label="'+esc(t('details'))+'"></textarea>');
    if(answer){await api('arena/report',{match:match.id,...answer});notify(t('reported'));}
   }
  }catch(error){notice(error);}
 });
 window.addEventListener('online',()=>{if(active&&phase)void send();});
 return {open,stop};
}
