import {icon as qIcon,qText,confirmPanel,copyText} from './quality.js';
import {api,clearReadCache} from './account-service.js';
import {buildStation} from './screens/pre-battle/editor.js';
import {worldSound} from './audio.js';
import {startBattle} from './battle.js';
import {gameConfig} from './operational-config.js';
import {defaults,laboratory,pack,restore,scenario} from './lab-model.js';
import {meters} from './lab-stats.js';
import {openHonors} from './screens/honors/collection.js';
import {catalog as cosmetics,skinById} from './cosmetics.js';
import {entityName} from './game-text.js';
import {localizedText as t,localizedUserText as user,number} from './i18n.js';
import {levelTextKey} from './locale-codes.js';
import {trialWave} from './trial-data.js';

const tx=k=>['DPS','X','Y'].includes(k)?k:t(k.includes('.')?k:'lab.'+k);
const fmt=x=>number(x,{maximumFractionDigits:1});
const button=(key,action=key,cls='')=>'<button class="'+cls+'" data-lab="'+action+'">'+tx(key)+'</button>';
const opt=(id,text,sel)=>'<option value="'+id+'" '+(id===sel?'selected':'')+'>'+text+'</option>';
const select=(name,choices,value)=>'<select data-opt="'+name+'">'+choices.map(o=>Array.isArray(o)?opt(...o,value):opt(o,tx(o),value)).join('')+'</select>';
const line=(k,input)=>'<label><span>'+tx(k)+'</span>'+input+'</label>';
const box=(title,html,open=false)=>'<details '+(open?'open':'')+'><summary>'+tx(title)+'</summary>'+html+'</details>';
const speeds=[.25,.5,.75,1,1.25,1.5,2,2.5,3].map(n=>[n,n+'×']);
export function mountLab({root,getSave,notify,exit}){
 const o={...defaults},weapons=gameConfig().weapons;
 let mine=laboratory(o,weapons),enemy=laboratory(defaults,weapons),editing=false,skins={...getSave().cosmetics?.equipped},weapon='pulse';
 let host,station,engine,stats,paused=false,done=false,disposed=false,timer,sort='total',filter='logic.all',busy=false,slots=[],slot=1,title='';
 const q=s=>root.querySelector(s),self=()=>editing?enemy:mine;
 const act=(name,label=name)=>button(label,name);
 const picker=(k,v,title=k)=>line(title,select(k,v,o[k]));
 const num=(k,min,max,step=1,title=k)=>line(title,'<input type="number" data-opt="'+k+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+o[k]+'">');
 const check=k=>line(k,'<input type="checkbox" data-opt="'+k+'" '+(o[k]?'checked':'')+'>');
 const fold=()=>'<button class="lab-fold" data-lab="fold" aria-label="'+tx('settings')+'">☷</button>';
 function controls(){
  const boss=o.mode==='boss',target=['static','mobile'].includes(o.mode);
  const modes=picker('mode',['static','mobile','aiMode','boss','custom'].map(k=>[k==='aiMode'?'ai':k,tx(k)]).concat([['special',tx('honor.labtest')]]),'trial.selectMode');
  return modes+(o.mode==='special'?picker('foe',Array.from({length:10},(_,i)=>[i+1,t('honor.foe.'+(i+1))]),'honor.special')+'<p>'+t('honor.skill.'+o.foe)+'</p>':'')+(boss?picker('boss',Array.from({length:20},(_,i)=>{
   const n=(i%10+1)*10;
   return i<10?[n,tx('trial.chapter')+' · '+n+' '+t(levelTextKey(n,'name'))]:[-n,tx('trial.title')+' · '+n+' '+t('trial.boss.'+trialWave(n).trial.roster[0].id)];
  }))+num('phase',1,o.boss>0?3:trialWave(-o.boss).trial.roster[0].phases):'')+
   (o.mode==='custom'?button(editing?'logic.self':'custom','switch','primary'):'')+
   (o.mode==='mobile'?picker('route',['line','circle','random','fast','evade']):'')+
   num('count',1,boss&&o.boss>0?1:boss?2:8,1,'ui.5e29d121dda0')+
   (target||o.mode==='custom'?num('life',1,10000000,1,'glossary.health'):'')+num('armor',0,95,1)+
   (!target?picker('ai',[1,2,3,4].map(v=>[v,tx('ai'+v)]),'aiMode')+check('attack'):'')+
   (o.mode!=='static'?check('moving')+num('move',25,300,5,'speed'):'')+
   num('hp',.1,100,.1,'glossary.health').replace('</span>',' ×</span>')+num('damage',0,100,.1,'weapon.damage').replace('</span>',' ×</span>')+
   num('x',36,605,1,'X')+num('y',35,325,1,'Y')+check('respawn');
 }
 function skinPicker(){
  const types=[...new Set(cosmetics.map(s=>s.weapon))];
  return act('honorFrames','honor.frames')+select('weapon',types.map(id=>[id,entityName('block',id)]),weapon)+select('skin',[['',tx('default')],...cosmetics.filter(s=>s.weapon===weapon).map(s=>[s.id,(s.achievement?entityName('skin',s.id):entityName('series',s.theme))+' · '+tx(s.tier)])],skins[weapon]||'')+
   (skinById[skins[weapon]]?'<img class="lab-skin" src="/RuleWars/assets/rebirth/cosmetics/'+skins[weapon]+'.png" alt="">':'');
 }
 // Keep slot controls mounted when a save triggers a list refresh. A second
 // tap must never target a button that looks ready but silently ignores it.
 function slotState(){
  const n=q('.lab-slot');if(!n||disposed)return;
  n.setAttribute('aria-busy',String(busy));
  for(const input of n.querySelectorAll('button,input,select'))input.disabled=busy;
  const label=n.querySelector('output');
  if(label){label.hidden=!busy;label.textContent=busy?tx('quality.loading'):'';}
 }
 function slotUI(){
  const n=q('.lab-slot');if(!n)return;
  if(!n.querySelector('[data-opt=slot]')){
   n.innerHTML=select('slot',[],slot)+'<input data-title maxlength="30" dir="auto"><div class="lab-tools">'+
    ['save','load','copy','share','delete'].map(k=>act(k,k==='copy'?'ui.63d90d977348':k==='delete'?'ui.2f9daa828907':k)).join('')+'</div><output aria-live="polite" hidden></output>';
  }
  const picker=n.querySelector('[data-opt=slot]');
  const labels=Array.from({length:20},(_,i)=>new Option(number(i+1)+' · '+(slots.find(s=>s.slot===i+1)?.title||'—'),i+1,false,i+1===slot));
  picker.replaceChildren(...labels);
  q('[data-title]').value=title;
  slotState();
 }
 let slotVersion=0;
 async function list(){
  const version=++slotVersion;
  const data=await api('lab/slots');if(disposed||version!==slotVersion)return;
  slots=data.slots;title=q('[data-title]')?.value||slots.find(s=>s.slot===slot)?.title||'';slotUI();
 }
 function stop(){
  if(engine)worldSound('labStop');clearInterval(timer);engine?.dispose();engine=null;station?.dispose();station=null;
 }
 function prepare(){
  stop();paused=false;done=false;
  root.innerHTML='<main class="laboratory" translate="no"><section class="lab-work"></section>'+fold()+'<aside class="lab-side panel"><h3>'+tx('title')+'</h3>'+
   '<section class="lab-enemy"></section>'+
   box('settings',check('god')+line('glossary.points','<input type="checkbox" data-free '+(!o.budget?'checked':'')+'>∞')+num('budget',100,100000,1,'glossary.points')+num('limit',10,320,1,'glossary.block')+num('cap',1,50,1,'ui.481e2669f292')+num('variables',1,8)+num('core',.1,100,.1,'glossary.core').replace('</span>',' ×</span>')+num('speed',25,300,5)+picker('clock',speeds,'logic.speed'))+
   box('arena',picker('theme',['base','trial.theme.industrial','trial.theme.molten','trial.theme.frost','space','trial.theme.source'].map(v=>[v.split('.').at(-1),tx(v)]),'arena')+'<div class="lab-tools" dir="ltr">'+[22,16,10].map(v=>'<button data-lab="arenaSize" data-size="'+v+'">'+Math.floor(640/v)+' × '+Math.floor(360/v)+'</button>').join('')+'</div>'+num('size',8,24,1,'size')+check('obstacles')+check('hazard'))+
   box('glossary.skin','<section class="lab-skins"></section>')+box('slots','<section class="lab-slot"></section>')+'</aside></main>';
  q('.laboratory').removeAttribute('translate');q('.lab-side').setAttribute('translate','no');
  q('.lab-enemy').innerHTML=controls();q('.lab-skins').innerHTML=skinPicker();slotUI();
  q('[data-opt=budget]').disabled=!o.budget;q('[data-opt=budget]').value=o.budget||1000;
  workshop();
 }
 function workshop(){
  station?.dispose();host=q('.lab-work');host.replaceChildren();
  host.classList.toggle('lab-free',editing||!o.budget);
  host.classList.toggle('lab-opponent',editing);
  station=buildStation({root:host,state:self(),notify,step:()=>0,advance(){},track(){},paintGuide(){},
   skins:editing?{}:skins,preview:start,confirm:start,exit});
  station.render();host.querySelector('h1').textContent=editing?tx('custom'):tx('title');
  host.querySelector('.eyebrow').textContent='RULE WARS';
  host.querySelector('.prep-actions').innerHTML='<button data-lab="left" aria-label="'+tx('glossary.shop')+'">☷</button>'+button('start','start','primary')+button('slots','openSlots')+button('trial.close','exit');
 }
 function start(){
  const m=pack(mine,skins,o.variables),custom=o.mode==='custom'?pack(enemy,{}):null;
  if(m.build.length>o.limit||mine.points<0)throw Error('logic.invalid');
  const config=scenario(o,custom,weapons);
  const program=[];
  JSON.stringify(m.program,(k,v)=>{if(v?.uid)program.push(v);return v;});
  stop();stats=meters();paused=false;done=false;
  const lab={...o,attack:o.attack&&!['static','mobile'].includes(o.mode),stats};
  root.innerHTML='<main class="laboratory lab-running"><section class="lab-field"><div class="lab-top"><b>'+tx('title')+'</b><span data-life></span>'+button('trial.close','exit')+'</div><canvas width="640" height="360" class="battle-canvas"></canvas><div class="lab-tools">'+
   act('pause','ui.8d12fc0d4eb2')+act('step')+act('restart')+act('stop')+act('purge')+act('restore')+select('clock',speeds,o.clock)+'</div></section>'+fold()+
   '<aside class="lab-side panel"><h3>'+tx('damageTest')+'</h3><div class="lab-figures"></div>'+
   box('honor.labtest','<div class="defense-metrics"></div>',true)+box('graph','<canvas width="240" height="88" data-chart></canvas>'+act('reset','ui.1ef3de06b32e'))+
   box('debug','<div class="lab-code">'+program.map(v=>'<span data-op="'+v.uid+'">'+entityName(v.event?'event':'rule',v.event||v.id)+'</span>').join('')+'</div><div data-vars></div>'+select('filter',['logic.all','logic.event','logic.sensor','error'],filter)+act('wipe','ui.1ef3de06b32e')+'<div class="lab-log"></div>',true)+
   box('glossary.block',select('order',['total','avg','attacks'],sort)+'<div class="lab-results"></div>',true)+'</aside></main>';
  worldSound('labStart');engine=startBattle(q('.battle-canvas'),config,m.build,m.program,{lab,skins:m.skins,quality:getSave().settings.quality,settings:getSave().settings,debug:{},pause:()=>pause(!paused),
   hud(h){const text=q('[data-life]');if(text)text.textContent='◆ '+fmt(h.player.hp)+'   ·   '+fmt(h.time)+' s';},
   result(){done=true;pause(true);report();}});
  engine.setSpeed(o.clock);if(o.mode==='boss')engine.debugPhase(o.phase);
  let ticket,ready;
  const instance=engine;
  if(!getSave().honors?.done?.[55])api('lab-check',{data:m},{quiet:true}).then(d=>{ticket=d.token;ready=performance.now()+1010;}).catch(e=>{if(engine===instance)notify(e.message,true);});
  timer=setInterval(()=>{
   if(!paused)report();
   if(stats.time>=4&&ticket&&performance.now()>ready){
    api('lab-check',{token:ticket},{quiet:true}).catch(e=>notify(e.message,true));ticket=null;
   }
  },180);report();
 }
 function pause(value){
  if(!engine)return;paused=value||done;engine.pause(paused);
  q('[data-lab=pause]').textContent=tx(paused?'ui.7c9691192f1b':'ui.8d12fc0d4eb2');
  q('[data-lab=pause]').disabled=done;q('[data-lab=step]').disabled=done;
 }
 function report(){
  if(!engine)return;
  const s=stats,d=Math.max(.001,s.time),entries=[...s.modules.values()];
  q('.lab-figures').innerHTML=[['DPS',s.dps],['avg',s.total/d],['peak',s.peak],['total',s.total],['accuracy',s.attacks?fmt(s.hits/s.attacks*100)+'%':'—'],['attacks',s.attacks],['trial.destroyed',s.destroyed],['triggers',s.triggers],['pets',s.live+' / '+s.created]].map(([k,v])=>'<div>'+tx(k)+'<b>'+(typeof v==='string'?v:fmt(v))+'</b></div>').join('');
  const data=s.defense||{};
  q('.defense-metrics').innerHTML=['absorb','reduced','buffered','healed','remaining','uptime','cover','boost','record'].map(k=>'<div>'+tx('honor.'+k)+' <b>'+fmt(data[k]||0)+(k==='boost'?'%':k==='uptime'?' s':'')+'</b></div>').join('');
  const graph=q('[data-chart]');
  entries.forEach((m,i)=>{m.color='hsl('+(165+i*137)%360+' 80% 70%)';m.avg=m.total/d;});
  if(graph.closest('details').open){
   const c=graph.getContext('2d');c.fillStyle='#0b1824';c.fillRect(0,0,240,88);
   c.fillStyle='#1d394a';for(let x=1;x<240;x+=16)c.fillRect(x,0,1,88);
   for(let y=5;y<88;y+=20)c.fillRect(0,y,240,1);c.lineWidth=1.75;const n=Math.floor(s.time);
   for(const m of entries){c.strokeStyle=m.color;c.beginPath();for(let i=0;i<30;i++)c.lineTo(i*8+2,85-80*m.series[(n+2+i)%31]/Math.max(1,s.peak));c.stroke();}
  }
  q('.lab-results').innerHTML=entries.sort((a,b)=>b[sort]-a[sort]).map(m=>'<p style="color:'+m.color+'">'+entityName('block',m.id)+' · '+user(m.uid)+' <b>'+fmt(m[sort])+'</b></p>').join('');
  const v=s.inspect();
  const entry=s.log.find(row=>row.uid);
  for(const node of root.querySelectorAll('[data-op]')){
   const current=node.dataset.op===entry?.uid;
   node.classList.toggle('hit',current);node.classList.toggle('bad',current&&s.log[0]?.kind==='error');
  }
  q('[data-vars]').innerHTML=v.vars.map(([k,x])=>user(k)+' = '+fmt(x)).join('<br>')+'<br>⏱ '+v.jobs.map(fmt).join(', ')+' ↻ '+v.gates.map(([k,x])=>user(k)+' '+fmt(x)).join(' ');
  q('.lab-log').innerHTML=s.log.filter(l=>filter==='logic.all'||filter.endsWith(l.kind)).slice(0,20).map(l=>'<p class="'+l.kind+'">'+fmt(l.time)+' '+(l.kind==='event'?entityName('event',l.id):l.kind==='error'?t(l.id):entityName('rule',l.id))+' '+user(l.uid)+' '+(l.value===true?'✓':l.value===false?'×':l.value==null?'':fmt(l.value))+'</p>').join('');
 }
 function error(e){notify(t(e.message)||e.message,true);}
 async function click(e){
  const el=e.target.closest('[data-lab],[data-field]');if(!el||!root.contains(el)||el.disabled)return;
  const a=el.dataset.lab;
  try{
   if(el.dataset.field){if(station&&!station.suppressed(el))station.action(el.dataset.field,el.dataset.id||'');return;}
   if(a==='arenaSize'){o.size=+el.dataset.size;q('[data-opt=size]').value=o.size;}
   if(a==='honorFrames')return openHonors(()=>({save:getSave(),profile:{}}),null,notify,'frames');
   if(a==='exit')exit();
   if(a==='left')q('.lab-work').classList.toggle('hidden-nav');
   if(a==='fold')q('.laboratory').classList.toggle('folded');
   if(a==='openSlots'){q('.laboratory').classList.remove('folded');q('.lab-slot').parentElement.open=true;q('.lab-slot').scrollIntoView({block:'nearest'});}
   if(a==='switch'){editing=!editing;workshop();q('.lab-enemy').innerHTML=controls();}
   if(a==='start'||a==='restart')start();
   if(a==='pause')pause(!paused);
   if(a==='step'){pause(true);engine.stepLogic();report();}
   if(a==='reset'){stats.clear();report();}
   if(a==='wipe'){stats.log.length=0;report();}
   if(a==='purge'){engine.clearEnemies();done=true;pause(true);report();}
   if(a==='stop'||a==='restore')prepare();
   if(!busy&&['load','save','delete','share','copy'].includes(a)){
    const key=slot;
    if(['share','delete'].includes(a)&&!await confirmPanel(tx(a==='delete'?'ui.2f9daa828907':'share')+' · '+key+'?'))return;
    if(disposed||busy||slot!==key||!el.isConnected)return;
    title=q('[data-title]').value.trim()||tx('title')+' '+key;
    slotVersion++;busy=true;slotState();
    try{
     if(a==='load'||a==='copy'){
      const saved=await api('lab/load',{slot:key});if(disposed||engine)return;
      if(a==='copy'){
       const free=Array.from({length:20},(_,i)=>i+1).find(i=>!slots.some(x=>x.slot===i));
       if(!free)throw Error('lab.full');
       await api('lab/save',{...saved,slot:free});slot=free;title=saved.title;
      }else{
       const next=restore(saved.data,o,weapons);mine=next.model;skins=next.data.skins;editing=false;title=saved.title;prepare();
      }
     }else await api('lab/'+a,{slot:key,title,...(a==='save'?{data:pack(mine,skins,o.variables)}:{})});
     if(disposed)return;
     if(a==='share')clearReadCache();
     notify('✓ '+tx(a==='delete'?'ui.2f9daa828907':a==='copy'?'ui.63d90d977348':a));await list();
    }finally{busy=false;slotState();}
   }
  }catch(err){error(err);}
 }
 function change(e){
  const el=e.target,k=el.dataset.opt;
  if(!k&&!el.hasAttribute('data-free'))return;
  if(k==='slot'){slot=+el.value;title=slots.find(s=>s.slot===slot)?.title||'';slotUI();return;}
  if(k==='filter'||k==='order'){if(k==='order')sort=el.value;else filter=el.value;report();return;}
  if(k==='weapon'||k==='skin'){
   if(k==='weapon')weapon=el.value;else{skins[weapon]=el.value;workshop();}
   q('.lab-skins').innerHTML=skinPicker();return;
  }
  if(k==='budget'||!k){
   const input=q('[data-opt=budget]'),amount=q('[data-free]').checked?0:+input.value;
   const spent=mine.budget-mine.points;
   if(amount&&(amount<spent||!input.checkValidity())){notify(tx('logic.invalid'),true);input.value=o.budget||1000;q('[data-free]').checked=!o.budget;return;}
   o.budget=amount;input.disabled=!amount;mine.budget=amount||10000000;mine.points=mine.budget-spent;workshop();return;
  }
  if(!el.checkValidity()||el.value===''){el.value=o[k];notify(tx('logic.invalid'),true);return;}
  o[k]=el.type==='checkbox'?el.checked:typeof o[k]==='number'?+el.value:el.value;
  if(k==='mode'||k==='boss'||k==='foe'){
   o.phase=1;o.count=Math.min(o.count,o.mode==='boss'?(o.boss>0?1:2):8);q('.lab-enemy').innerHTML=controls();
   if(editing&&o.mode!=='custom'){editing=false;workshop();}
  }
  if(k==='limit'||k==='cap'){mine.limit=o.limit;mine.level.cap=o.cap;workshop();}
  if(k==='clock')engine?.setSpeed(o.clock);
 }
 root.addEventListener('click',click);root.addEventListener('change',change);
 prepare();busy=true;slotState();list().catch(error).finally(()=>{busy=false;slotState();});
 return {pause:()=>pause(true),dispose(){disposed=true;stop();root.removeEventListener('click',click);root.removeEventListener('change',change);}};
}
