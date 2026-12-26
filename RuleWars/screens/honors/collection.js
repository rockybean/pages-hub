import {frameArt,medalArt,relicPlate,titlePlate} from './plates.js';
import {pixelIcon} from '../../ui/components/controls.js';
import {icon as qIcon,qText,confirmPanel,copyText} from '../../quality.js';
import {honors,publicWall,owned,unlocks,titleIds,frameIds,skinIds} from '../../honors.js';
import {localizedText as t,currentLanguage,number} from '../../i18n.js';
import {catalog,cosmeticAsset} from '../../cosmetics.js';
import {api} from '../../account-service.js';
import {medalTone,music} from '../../audio.js';
const tx=k=>t('honor.'+k), name=i=>tx('name.'+i),grade=a=>t('lab.'+a.grade);
const date=n=>new Date(n).toLocaleDateString(currentLanguage());
const groups=['chapter','trial','build','logic','collection'],grades=['common','uncommon','rare'];
const nav=(id,label,active=false)=>'<button type="button" data-glory="'+id+'" aria-pressed="'+active+'">'+label+'</button>';
export const frame=(id,live=false)=>id&&frameIds[id-1]?frameArt(id,live):'';
const badge=(id,live=false)=>medalArt(id,live&&honors[id-1]?.grade==='rare');
export const title=id=>id&&titleIds[id-1]?titlePlate(id,honors[titleIds[id-1]-1].grade,tx('title.'+id)):'';
const look=id=>'<img loading="lazy" class="gLook" alt="" src="/'+cosmeticAsset(id,true)+'">';
const rewards=a=>'<b class="gCoins">'+pixelIcon('coin')+' +'+number(a.coins)+'</b>'+(a.title?title(a.title):'')+(a.frame?'<span class="gAvatar">'+frame(a.frame)+'</span>'+tx('frame.'+a.frame):'')+(a.skin?look('honor-'+a.skin)+t('entity.skin.'+'honor-'+a.skin):'');
const counts=w=>[['achievement',100],['titles',30],['frames',20],['skins',10]].map(([k,v])=>'<span>'+tx(k)+' <b>'+number(w[k]||0)+'/'+number(v)+'</b></span>').join('');
export const publicHonors=w=>!w?'':'<div translate="no" class="gPublic"><strong>'+tx('show')+'</strong> '+title(w.title)+'<div class="gCounts">'+counts(w)+'</div>'+(w.pins||[]).map(i=>'<span title="'+name(i)+'">'+badge(i)+'</span>').join('')+(w.looks||[]).map(look).join('')+'</div>';
export function tabs(root,getData,update,notify){
 const panel=root.querySelector('.profile-content,.profile-page'),identity=panel.querySelector('.profile-identity'),w=publicWall(getData().save);
 const bar=document.createElement('div');bar.className='gTabs';bar.translate=false;
 bar.innerHTML=nav('base',tx('base'),true)+nav('stats',tx('stats'))+nav('wall',tx('wall'));
 (panel.querySelector('.profile-grid')||identity).before(bar);
 identity.querySelector('h2,strong')?.insertAdjacentHTML('afterend',title(w.title));
 const avatar=identity.querySelector('.profile-avatar');
 if(avatar&&w.frame){const wrap=document.createElement('span');wrap.className='gWrap';avatar.before(wrap);wrap.append(avatar);wrap.insertAdjacentHTML('beforeend',frame(w.frame,true));}
 bar.onclick=e=>{
  const key=e.target.dataset.glory;if(!key)return;
  if(key==='wall')return openHonors(getData,update,notify);
  panel.classList.toggle('gShowStats',key==='stats');
  const metrics=panel.querySelector('.gMetrics');
  metrics?.remove();for(const btn of bar.children)btn.setAttribute('aria-pressed',btn.dataset.glory===key);
  if(key==='stats'){
   const stats=getData().save.honors?.totals||{};
   bar.insertAdjacentHTML('afterend','<div translate="no" class="gCounts gMetrics">'+['damage','record','absorb','buffered','healed','uptime'].map((k,i)=>'<span>'+qIcon(['damage','combo','shield','buffer','repair','overload'][i])+tx(k)+' <b>'+number(Math.round(stats[k]||0))+'</b></span>').join('')+'</div>');
  }
 };
}
export function openHonors(getData,update,notify,tab='chapter'){
 const root=document.createElement('div');root.className='glory orbital-honors';root.translate=false;root.role='dialog';root.setAttribute('aria-modal','true');
 const uid=getData().profile?.accountId;
 const h=()=>getData()?.save.honors||{},ok=i=>owned(h(),i),secret=a=>a.hidden&&!ok(a.id);
 let w=publicWall(getData().save),selected=1,filter='all',rank='all',pending=false;
 const prior=document.activeElement;document.body.append(root);music('honor');
 const viewport=window.visualViewport;
 const fit=()=>{if(!viewport)return;Object.assign(root.style,{top:viewport.offsetTop+'px',left:viewport.offsetLeft+'px',width:viewport.width+'px',height:viewport.height+'px'});};
 viewport?.addEventListener('resize',fit);viewport?.addEventListener('scroll',fit);fit();
 root.innerHTML='<div class="gWindow"><header><b>'+pixelIcon('star')+tx('wall')+'</b><strong></strong>'+nav('close',pixelIcon('close'))+'</header><div class="gLayout"><nav></nav><section class="gBody"></section></div><output role="status"></output></div>';
 const q=k=>root.querySelector(k),body=q('.gBody'),scroll=()=>q('.gList')?.scrollTop||0;
 function draw(keep=false){
  const top=keep?scroll():0;
  q('header strong').textContent=number(w.achievement)+' / '+number(100);
  q('nav').innerHTML=[...groups,'show','titles','frames','skins'].map((k,i)=>nav(k,(i<5?badge(i*20+1):'')+tx(k),k===tab)).join('');
  const panel=groups.indexOf(tab);
  if(panel>=0){
   const list=honors.slice(panel*20,panel*20+20).filter(a=>(filter==='all'||(filter==='hidden'?a.hidden:filter==='earned'?ok(a.id):!ok(a.id)))&&(rank==='all'||a.grade===rank));
   if(!list.some(a=>a.id===selected))selected=list[0]?.id;
   const dropdown=(k,values,value)=>'<label>'+qText(k==='filter'?'status':'grade')+'<select data-filter="'+k+'">'+values.map(v=>'<option value="'+v+'" '+(v===value?'selected':'')+'>'+(grades.includes(v)?t('lab.'+v):tx(v))+'</option>').join('')+'</select></label>';
   body.innerHTML='<div class="gFilter">'+dropdown('filter',['all','earned','locked','hidden'],filter)+dropdown('rank',['all',...grades],rank)+'</div><div class="gPair"><div class="gList honor-mosaic">'+list.map(a=>nav('a:'+a.id,badge(secret(a)?0:a.id)+'<span class="'+(ok(a.id)?'medal-earned':'medal-locked')+'">'+(secret(a)?tx('hidden'):name(a.id))+'<small class="'+a.grade+'">'+(ok(a.id)?pixelIcon('check'):'')+(secret(a)?tx('hidden'):grade(a))+'</small></span>',a.id===selected)).join('')+'</div><article></article></div>';
   details();
  }else{
   const preview=tab==='show'?publicHonors(w):'';
   let html='';
   if(tab==='show'){
    html='<h3>'+tx('select')+'</h3><div class="gGrid">'+honors.filter(a=>ok(a.id)).map(a=>nav('pin:'+a.id,badge(a.id)+name(a.id),w.pins.includes(a.id))).join('')+'</div><div class="gGrid">'+catalog.filter(s=>getData().save.cosmetics?.owned?.[s.id]).map(s=>nav('look:'+s.id,look(s.id)+t('entity.skin.'+s.id),w.looks.includes(s.id))).join('')+'</div>';
   }else{
    const ids=tab==='frames'?frameIds:tab==='titles'?titleIds:skinIds;
    if(!ids[selected-1])selected=1;
    const card=(n,live)=>tab==='frames'?'<span class="gAvatar">'+frame(n,live)+'</span>'+tx('frame.'+n):tab==='titles'?title(n):relicPlate(n,look('honor-'+n))+t('entity.skin.'+'honor-'+n);
    const key=tab==='frames'?'frame':'title',i=ids[selected-1];
    html='<div class="gFocus">'+card(selected,true)+' <span>'+tx('condition')+' · '+(secret(honors[i-1])?tx('hidden'):name(i))+'</span>'+(update&&tab!=='skins'&&ok(i)?nav('equip:'+key,tx(w[key]===selected?'remove':'equip')):'')+'</div><div class="gGrid">'+ids.map((id,i)=>nav('view:'+(i+1),card(i+1,false)+(ok(id)?pixelIcon('check'):pixelIcon('lock')),selected===i+1)).join('')+'</div>';
   }
   body.innerHTML='<div class="gList gWall">'+preview+html+'</div>';
   const previewFrame=tab==='frames'&&body.querySelector('.gFocus .gAvatar');
   const profile=getData()?.profile;
   if(previewFrame&&profile?.avatar){
    const img=document.createElement('img');img.alt='';img.className='frame-avatar-preview';
    img.src=profile.avatar.kind==='custom'&&profile.avatar.url?profile.avatar.url:'/RuleWars/assets/accounts/avatar-'+(profile.avatar.id??0)+'.png';
    previewFrame.prepend(img);
   }
  }
  q('.gList').scrollTop=top;
 }
 function details(){
  const a=honors[selected-1],box=q('article');
  if(!matchMedia('(prefers-reduced-motion:reduce)').matches&&!document.body.classList.contains('rw-low-motion'))box.animate([{transform:'translateY(6px)',opacity:.7},{transform:'none',opacity:1}],{duration:300,easing:'cubic-bezier(.18,.76,.19,1)'});
  if(!a||secret(a)){box.innerHTML=a?badge(0)+tx('hidden'):'—';return;}
  const i=a.id,progress=ok(i)?a.goal:h().revoked?.[i]?0:Math.min(a.goal,h().progress?.[i]||0);
  box.innerHTML='<div class="gMedal '+a.grade+'">'+badge(i,true)+'</div><h2>'+name(i)+'</h2><b class="'+a.grade+'">'+grade(a)+'</b><p>'+tx('condition.'+i)+'</p><progress max="'+a.goal+'" value="'+progress+'"></progress><p>'+number(progress)+' / '+number(a.goal)+' · '+(ok(i)?pixelIcon('check')+date(h().done[i]):tx('locked'))+'</p><small>'+tx('reward')+'</small><div class="gRewards">'+rewards(a)+'</div>'+(ok(i)?nav('pin:'+i,tx(w.pins.includes(i)?'remove':'show')):'');
 }
 async function commit(next){
  if(!update||pending)return;
  pending=true;q('output').textContent='…';
  try{
   const d=await api('glory',{nonce:crypto.randomUUID(),wall:next});
   if(getData()?.profile?.accountId!==uid)return;
   update(d);w=publicWall(getData().save);draw(true);q('output').textContent=next?tx('saved'):'';
  }catch(e){q('output').textContent=e.message;}finally{pending=false;}
 }
 root.onchange=e=>{if(e.target.dataset.filter==='rank')rank=e.target.value;else filter=e.target.value;draw();};
 const close=()=>{viewport?.removeEventListener('resize',fit);viewport?.removeEventListener('scroll',fit);root.remove();music('home');prior?.focus({preventScroll:true});};
 root.onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();close();}};
 root.onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  const [k,v]=b.dataset.glory.split(':');
  if(k==='close')return close();
  if(k==='a'){selected=+v;for(const btn of q('.gList').children)btn.setAttribute('aria-pressed',b===btn);details();q('article').scrollTop=0;return;}
  if(k==='view'){selected=+v;draw(true);return;}
  if(k==='equip')return commit({...w,[v]:w[v]===selected?0:selected});
  if(k==='pin'||k==='look'){
   const [field,id]=k==='pin'?['pins',+v]:['looks',v],values=w[field];
   if(!values.includes(id)&&values.length===3){q('output').textContent=tx('select');return;}
   return commit({...w,[field]:values.includes(id)?values.filter(x=>x!==id):[...values,id]});
  }
  tab=k;filter=rank='all';selected=1;draw();
 };
 draw();q('header button').focus();if(update)commit();
}
const queue=[];
let playing=false;
export function celebrate(ids){
 queue.push(...ids);if(playing)return;
 function next(){
  playing=!!queue.length;if(!playing)return;
  const a=honors[queue.shift()-1],rare=a.grade==='rare',duration=rare?2800:a.grade==='common'?1800:2500;
  const b=document.createElement('button');b.translate=false;b.className='gToast '+a.grade;
  b.innerHTML=badge(a.id,true)+'<span>'+tx('unlocked')+'<strong>'+name(a.id)+'</strong><span class="gRewards">'+rewards(a)+'</span></span>';
  b.title=tx('skip');b.setAttribute('aria-label',[tx('unlocked'),name(a.id),tx('skip')].join(' · '));
  // Login rewards can still be queued when the player starts a battle.
  // Use the space occupied by the wordmark, never the health/telegraph layer.
  const main=document.getElementById('screen');
  const position=()=>{
   const dock=main?.querySelector('.battle-wrap,.lab-running')&&document.querySelector('.lobby-account');
   const parent=dock||document.body;
   if(b.parentElement===parent)return;
   b.classList.toggle('grand',rare&&!dock);
   parent.append(b);
  };
  const observer=new MutationObserver(position);
  if(main)observer.observe(main,{childList:true});
  position();medalTone(a.grade);
  const extra=setTimeout(()=>{if(a.skin||a.frame||a.title)medalTone(a.skin?'honor':a.frame?'frame':'title');},duration*.65);
  const timer=setTimeout(finish,duration);
  function finish(){observer.disconnect();clearTimeout(timer);clearTimeout(extra);b.remove();next();}
  b.onclick=finish;
 }
 next();
}
window.addEventListener('rw-awards',e=>celebrate(e.detail));
export function adminGlory(section){
 const root=document.createElement('details');root.className='gAdmin';root.translate=false;section.append(root);
 const draw=()=>{
  root.innerHTML='<summary>'+tx('admin')+'</summary><div><select data-a>'+honors.map(a=>'<option value="'+a.id+'">'+a.id+' · '+name(a.id)+'</option>').join('')+'</select>'+nav('demo',tx('preview'))+'</div><div data-r></div><div><input placeholder="UID" maxlength="24">'+nav('history',tx('history'))+'</div><output></output><div class="gHistory"></div><div><b>'+tx('labtest')+'</b><select data-p>'+['composite','reactive','barrier','welder','thruster','disruptor','buffer','overload'].map(k=>'<option value="'+k+'">'+t('entity.block.'+k)+'</option>').join('')+'</select><select data-f>'+Array.from({length:10},(_,i)=>'<option value="'+(i+1)+'">'+tx('foe.'+(i+1))+'</option>').join('')+'</select>'+nav('sim',tx('test'))+'</div><p data-info></p><div data-stage></div>';
 };
 const q=s=>root.querySelector(s);
 let sim,watch;
 function stop(){clearInterval(watch);sim?.dispose();sim=null;q('[data-stage]').replaceChildren();}
 function describe(){
  const a=honors[+q('[data-a]').value-1];
  q('[data-r]').innerHTML=badge(a.id,true)+tx('condition.'+a.id)+' · '+grade(a)+rewards(a);
  q('[data-info]').textContent=tx('part.'+q('[data-p]').value)+' · '+tx('skill.'+q('[data-f]').value);
 }
 draw();describe();root.onchange=describe;
 root.ontoggle=()=>{if(!root.open)stop();else{draw();describe();}};
 root.onclick=async e=>{
  const btn=e.target.closest('button');if(!btn)return;
  const [key,v]=btn.dataset.glory.split(':'),out=q('output'),player=q('input').value.trim();
  btn.disabled=true;
  try{
   if(key==='demo')return celebrate([+q('[data-a]').value]);
   if(key==='stop')return stop();
   if(key==='sim'){
    stop();
    const [{laboratory,defaults,scenario,pack},{meters},{startBattle}]=await Promise.all([import('../../lab-model.js'),import('../../lab-stats.js'),import('../../battle.js')]);
    const lab={...defaults,mode:'special',foe:+q('[data-f]').value,stats:meters(),core:4},m=laboratory();
    if(!m.buyPart(q('[data-p]').value)||!m.install(m.stash.at(-1).uid,1,-1))throw Error(tx('invalid'));
    const snap=pack(m,{}),stage=q('[data-stage]');
    stage.innerHTML='<canvas width="640" height="360"></canvas>'+nav('stop','×');
    sim=startBattle(stage.firstChild,scenario(lab),snap.build,snap.program,{lab,skins:{},settings:{},debug:{},pause:stop,hud(){},result(){out.textContent=tx('damage')+' '+number(Math.round(lab.stats.total));}});
    watch=setInterval(()=>{if(!root.isConnected||!root.open)stop();},250);return;
   }
   if(key!=='history'){
    if(player!==btn.dataset.uid||!await confirmPanel(tx(key)+' · '+name(+v)+' · '+player+'?'))return;
    out.textContent='…';await api('official/glory',{player,achievement:+v,action:key,nonce:crypto.randomUUID(),confirm:true});
   }
   out.textContent='…';
   const d=await api('official/glory?player='+encodeURIComponent(player));
   out.textContent=tx('progress')+' '+number(unlocks(d.honors).achievement)+' / '+number(100);
   q('.gHistory').innerHTML=d.ledger.map(x=>{
    const act=owned(d.honors,x.achievement)?'revoke':'restore';
    return '<div>'+date(x.created)+' · '+name(x.achievement)+' · ◆ '+number(x.coins)+' '+nav(act+':'+x.achievement,tx(act))+'</div>';
   }).join('');
   for(const b of q('.gHistory').querySelectorAll('button'))b.dataset.uid=player;
  }catch(err){out.textContent=err.message;}finally{btn.disabled=false;}
 };
}
export function socialBadges(){
 const selector='.social-face[data-id],.chat-portrait[data-player],.chat-author[data-player],[data-honor-name]',pending=new Set(),cache=new Map();
 let scheduled;
 async function flush(){
  scheduled=0;const items=new Map();
  for(const el of pending){
   if(!el.isConnected)continue;
   const id=el.dataset.honorName||el.dataset.player||el.dataset.id;
   if(!/^[a-f0-9]{24}$/.test(id))continue;
   if(!items.has(id))items.set(id,[]);items.get(id).push(el);
  }
  pending.clear();
  const ids=[...items.keys()].filter(id=>!(cache.get(id)?.until>Date.now()));
  while(ids.length){
   try{
    const res=await api('honor-badges?ids='+ids.splice(0,60).join(','),undefined,{quiet:true});
    for(const p of res.players)cache.set(p.id,{...p,until:Date.now()+60000});
   }catch{break;}
  }
  for(const [id,list] of items){
   const p=cache.get(id);if(!p)continue;
   for(const el of list)if(el.isConnected&&!el.querySelector('.gf,.gTitle'))el.insertAdjacentHTML('beforeend',el.matches('.social-face,.chat-portrait')?frame(p.frame):title(p.title));
  }
  if(cache.size>600)cache.clear();
 }
 new MutationObserver(changes=>{
  for(const change of changes)for(const n of change.addedNodes)if(n.nodeType===1){
   if(n.matches(selector))pending.add(n);
   if(n.childElementCount)for(const el of n.querySelectorAll(selector))pending.add(el);
  }
  if(pending.size&&!scheduled)scheduled=setTimeout(flush,80);
 }).observe(document.body,{childList:true,subtree:true});
}
