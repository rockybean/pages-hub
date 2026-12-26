import {messageAction} from './message-ui.js';
import {arenaRecord} from '../arena/records.js';
import {pixelIcon,scene,emptyScene} from '../../ui/components/controls.js';
import {avatarSource} from '../../avatar-sync.js';
import {renderChatText as msgHtml} from '../../chat-render.js';
import {icon as qIcon,qText,confirmPanel,copyText} from '../../quality.js';
import {speedChoice} from '../../controls.js';
import {currentLanguage,localizedText,localizedSpan,localizedUserText,battleRecord,number} from '../../i18n.js';
import {entityName,entityLabel} from '../../game-text.js';
import {trialHistoryRows,trialRecord,trialTime} from '../endless/challenge.js';
import {levelTextKey} from '../../locale-codes.js';
import {officialBadge,canManagePlayers,adminLink} from '../../official-view.js';
import {api,readApi,clearReadCache,serverNow,recoverableTransaction} from '../../account-service.js';
import {startBattle,sprite,onBattleArt} from '../../battle.js';
import {blocks,attributes,levels} from '../../data.js';
import {bricks,events,conditions} from '../../program.js';
import {cosmeticAsset,skinById} from '../../cosmetics.js';
import {emotes,reasons} from '../../community.js';
import {sfx} from '../../audio.js';

const esc=x=>String(x??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
const redrawnSocial={mail:'mail',notice:'flag',unread:'mail',claim:'coin',read:'check',scrap:'close',friends:'friends',request:'add',community:'work',rank:'rank',dm:'mail',favorite:'star',like:'star',accept:'check',reject:'close'};
const stationIcons=new Set(['mail','notice','unread','claim','read','scrap']);
export const socialIcon=id=>redrawnSocial[id]&&redrawnSocial[id]!=='add'?pixelIcon(redrawnSocial[id],'social-icon'):'<img class="social-icon" src="/RuleWars/assets/'+(stationIcons.has(id)?'station':'social')+'/'+id+'.png" alt="">';
const button=(title,act,id='',icon='',extra='')=>'<button type="button" data-social="'+act+'" data-id="'+esc(id)+'" '+extra+'>'+(icon?socialIcon(icon):'')+esc(title)+'</button>';
const verbatim=localizedUserText;
const portrait=p=>'<img class="social-avatar" loading="lazy" data-avatar-player="'+esc(p.id||p.accountId)+'" data-avatar-size="64" src="'+esc(avatarSource(p.avatar,64))+'" alt="">';
const face=p=>'<button type="button" class="social-face'+(p.official?' official-account':'')+'" data-social="profile" data-user-text data-id="'+esc(p.id)+'" aria-label="'+esc(p.name)+'">'+portrait(p)+'</button>';
import {publicHonors} from '../honors/collection.js';
const officialName=p=>verbatim(p.name)+'<span data-honor-name="'+esc(p.id)+'"></span>'+(p.official?officialBadge():'');
const when=t=>new Date(t).toLocaleString(currentLanguage(),{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
const enc=x=>encodeURIComponent(x??'');
const presenceStates=['online','menu','build','program','battle','trial','away','offline'];
const presenceLabel=state=>localizedSpan('net210.presence.'+(presenceStates.includes(state)?state:'offline'));
const categories=['射击流','激光流','近战流','陷阱流','召唤流','防御流','混合流','轻型高速','重型装甲','自定义规则组合'];
const sfxBy={request:'friendAdd',accept:'friendAccept',send:'privateSend',claim:'mailClaim',like:'socialLike',favorite:'socialStar',publish:'socialPublish',copy:'socialCopy'};
const tr=(key,args)=>localizedSpan('quality.'+key,args);
const score=(type,n)=>type==='speed'?localizedSpan('time.seconds',{n:number(n,{maximumFractionDigits:2})}):type==='skins'?number(n)+' / '+number(260):type==='likes'?tr('likes',{count:n}):localizedSpan('battle.levelNumber',{n});
function empty(key,img,tools=''){
 return '<div class="q-empty">'+qIcon(img)+tr(key)+tools+'</div>';
}
function boardView(items,describe,more,self){
 const top=items.filter(r=>r.place<=3),rows=items.filter(r=>r.place>3);
 const mark=r=>' data-place="'+r.place+'" tabindex="-1"';
 const yours=r=>r.id===self.accountId?' rank-self':'';
 const winners=top.map(r=>'<article class="podium '+['gold','silver','bronze'][r.place-1]+yours(r)+ '"'+mark(r)+'><div class="q-platform">'+face(r)+
  '<b><img class="rank-medal" src="/RuleWars/assets/rebirth/ranks/'+['gold','silver','bronze'][r.place-1]+'.png" alt=""><span>'+number(r.place)+'</span></b></div><strong>'+officialName(r)+'</strong><small>'+describe(r)+'</small></article>');
 if(winners.length>=2)winners.unshift(winners.splice(1,1)[0]);
 return (top.length?'<div class="podiums podium-count-'+top.length+'">'+winners.join('')+'</div>':items.length?'':emptyScene('rank','quality.emptyBoard'))+
  (rows.length?'<div class="rank-rows"><div class="q-columns">'+tr('place')+tr('player')+tr('score')+'</div>'+rows.map(r=>'<article class="social-row'+yours(r)+'"'+mark(r)+'><strong>#'+number(r.place)+'</strong>'+face(r)+'<span>'+officialName(r)+'</span><strong>'+describe(r)+'</strong></article>').join('')+'</div>':'')+
  (more?button(qText('more'),'rank-more'):'');
}

const form=(kind,body,label)=>'<form data-social-form="'+kind+'">'+body+'<button type="submit" class="primary">'+label+'</button></form>';
const input=(name,title,value='',extra='')=>'<label>'+title+'<input name="'+name+'" value="'+esc(value)+'" '+extra+'></label>';
export function makeSocial({account,settings,getState,canOpen,notify,update,copyBuild,openOwn}){
 const host=document.querySelector('#social-layer'),card=document.querySelector('#social-card');
 let section='',generation=0,drawId=0,battle=null,tab='',selection=null,mailId=null,
  stateAt=0,visibleTimer=null,composeTimer=null,prepared=null,dm=null,friendData=null,rankData=null,shelf=null;
 onBattleArt(()=>{
  if(section!=='community'||host.hidden)return;
  if(selection&&body()?.querySelector('.build-preview-large'))prepared?.refresh();
  else if(body()?.querySelector('.build-grid'))paintPreviews();
 });
 let rankType='progress',rankScope='global',rankLevel=1,trialScope='global',trialVersion=null,trialRows=[],trialNext=null,mode='featured',author='',filters={},seenUnread=0,seenDM=null;
 const freshness={friends:12000,mail:20000,rank:45000,build:30000,'build/detail':30000};
 const q=(path,params={},fresh=false)=>readApi('social/'+path+(Object.keys(params).length?'?'+new URLSearchParams(params):''),fresh?0:(freshness[path]||0));
 async function post(path,body={}){
  const value=await api('social/'+path,body,{quiet:true});
  if(path.startsWith('friend/')){
   for(const name of ['social/friends','social/mail','player/','social/rank','trial/board'])clearReadCache(name);
  }
  if(path.startsWith('dm/'))clearReadCache('social/friends');
  if(path.startsWith('mail/'))clearReadCache('social/mail');
  if(path.startsWith('build/')){
   clearReadCache('social/build');clearReadCache('social/rank');clearReadCache('player/');
  }
  return value;
 }
 const token=()=>crypto.randomUUID();
 let me=null,heartbeatBusy=false,requestBusy=false,seenRequests=null,lastState=null,queuedState=null;
 async function heartbeat(state,force=false){
  if(!account()||document.hidden&&state!=='away')return;
  if(heartbeatBusy){if(force&&state!==lastState)queuedState=state;return;}
  const uid=account().accountId;heartbeatBusy=true;
  try{
   const send=force||Date.now()-stateAt>=29000;
   const result=send?await post('status',{state}):await q('status');
   if(account()?.accountId!==uid)return;
   if(result.mail!==seenUnread||result.requests!==seenRequests){clearReadCache('social/mail');clearReadCache('social/friends');}
   seenRequests=result.requests;
   if(send){stateAt=Date.now();lastState=state;}
   for(const el of document.querySelectorAll('[data-social-count]')){
    const count=result[el.dataset.socialCount]||0;
    el.textContent=count>99?'99+':count;el.hidden=!count;
   }
   if(result.mail>seenUnread&&seenUnread>0&&canOpen())sfx('mailNew');
   seenUnread=result.mail;
   if(seenDM!==null&&result.dm>seenDM&&canOpen()&&section!=='private'&&settings()?.dmSound!==false)sfx('chatReceive');
   seenDM=result.dm;
  }catch{document.querySelectorAll('[data-social-count]').forEach(el=>el.hidden=true);}
  finally{heartbeatBusy=false;const wanted=queuedState;queuedState=null;if(wanted!==null&&wanted!==lastState)void heartbeat(wanted,true);}
 }
 const clearBattle=()=>{battle?.dispose();battle=null;cancelAnimationFrame(drawId);};
 let departing,rankObserver,currentMine,rankOffset=0;
 function close(animate=false){
  departing?.remove();departing=null;rankObserver?.disconnect();currentMine=null;rankOffset=0;
  const panel=host.querySelector('.social-panel');
  if(animate&&panel&&!host.hidden&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   const side=host.classList.contains('side');
   const exit=departing=document.createElement('div');
   exit.className=host.className;exit.dataset.view=host.dataset.view;exit.inert=true;
   exit.style.pointerEvents='none';exit.setAttribute('aria-hidden','true');
   exit.append(panel);document.body.append(exit);
   panel.style.animation='none';
   const offset=document.documentElement.dir==='rtl'?-40:40;
   panel.animate([{transform:'none'},{transform:side?'translateX('+offset+'px)':'translateY(5px) scale(.988)'}],{duration:135,fill:'forwards'});
   exit.animate([{opacity:1},{opacity:0}],135).finished.finally(()=>{exit.remove();if(departing===exit)departing=null;});
  }
  generation++;clearTimeout(visibleTimer);clearTimeout(composeTimer);visibleTimer=null;section='';selection=null;dm=null;
  host.hidden=true;host.replaceChildren();card.hidden=true;card.replaceChildren();clearBattle();overlays();
 }
 function overlays(){
  document.body.classList.toggle('social-open',!host.hidden||!card.hidden);
 }
 function shell(title){
  host.dataset.view=section;host.className='social-layer '+(section==='friends'||section==='private'?'side':'');
  host.innerHTML='<div class="social-veil" data-social="close"></div><section class="panel social-panel orbital-social" role="dialog" aria-label="'+esc(title)+'"><header>'+pixelIcon(({mail:'mail',friends:'friends',private:'mail',community:'work',rank:'rank'})[section]||'flag')+'<div><h2>'+esc(title)+'</h2></div><button type="button" data-social="close" aria-label="关闭">'+pixelIcon('close')+'</button>'+'</header><nav class="social-tabs"></nav><div class="social-body"><p class="social-loading">正在连接云端…</p></div></section>';
  if(section==='rank'){host.classList.add('q-intro');setTimeout(()=>host.classList.remove('q-intro'),720);}
  host.hidden=false;overlays();
 }
 const body=()=>host.querySelector('.social-body');
 const nav=()=>host.querySelector('.social-tabs');
 function tabs(items,current){
  nav().innerHTML=items.map(([id,title,icon])=>button(title,'tab',id,icon,'aria-pressed="'+(current===id)+'"')).join('');
 }
 async function load(next,details){
  if(!account()||!canOpen())return;
  if(me!==account().accountId){me=account().accountId;shelf=null;friendData=null;rankData=null;}
  close();section=next;tab=next==='friends'?'list':'all';mailId=null;rankData=null;
  if(next==='rank'){trialScope='global';trialVersion=null;}
  if(next==='rank')rankType=details?.type==='trial'?'trial':'progress';
  if(next==='community'){mode=details?.author?'latest':'featured';author=details?.author??'';filters={};shelf=null;}
  const request=generation;
  shell(({friends:'好友',mail:'邮件',rank:'排行榜',community:'创造社区',private:'好友私人聊天'})[next]);
  try{
   if(next==='friends')await friends();
   if(next==='private')await direct(details?.peer);
   if(next==='mail')await mail();
   if(next==='rank')await leaderboard();
   if(next==='community')await workshop();
  }catch(error){if(request===generation)errorView(error);}
 }
 function errorView(error){
  if(!body())return;
  body().innerHTML='<p class="social-error">'+esc(error.message)+'</p>'+button('重新连接','refresh');
 }
 function updateContext(state){
  if(!account()){if(section||!card.hidden)close();me=null;seenDM=null;seenUnread=0;seenRequests=null;lastState=null;queuedState=null;stateAt=0;return;}
  if(state==='battle'||state==='program'||state==='build'){if(section||!card.hidden)close();}
  if(state!==lastState||!stateAt)void heartbeat(state,true);
 }
 window.visualViewport?.addEventListener('resize',()=>{
  host.style.setProperty('--social-height',window.visualViewport.height+'px');
  host.style.setProperty('--social-top',window.visualViewport.offsetTop+'px');
 });
 const interval=setInterval(()=>{if(account()&&canOpen())void heartbeat(getState());else if(account()&&Date.now()-stateAt>30000)void heartbeat(getState(),true);},12000);
 const goAway=()=>{
  if(!account())return;
  if(navigator.sendBeacon)navigator.sendBeacon('/api/social/status',new Blob(['{"state":"away"}'],{type:'application/json'}));
  else void heartbeat('away',true);
 };
 window.addEventListener('pagehide',event=>{if(!event.persisted)clearInterval(interval);goAway();});
 window.addEventListener('pageshow',event=>{if(event.persisted)void heartbeat(getState(),true);});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)goAway();else void heartbeat(getState(),true);});
 let stateBusy=false;
 const stateTimer=setInterval(async()=>{
  if(stateBusy||section!=='friends'||document.hidden||!navigator.onLine||!body())return;
  const request=generation,nodes=[...body().querySelectorAll('[data-presence-player]')];
  if(!nodes.length)return;
  stateBusy=true;
  try{
   const data=await readApi('social/presence?'+new URLSearchParams({ids:[...new Set(nodes.map(node=>node.dataset.presencePlayer))].join(',')}));
   if(request!==generation)return;
   const states=new Map(data.players.map(row=>[row.id,row.state]));
   for(const node of nodes){const state=states.get(node.dataset.presencePlayer)||'offline';if(node.dataset.presence!==state){
    node.dataset.presence=state;node.innerHTML='<i class="social-lamp '+state+'"></i>'+presenceLabel(state);
   }}
  }catch{}finally{stateBusy=false;}
 },2500);
 window.addEventListener('pagehide',event=>{if(!event.persisted)clearInterval(stateTimer);});
 window.addEventListener('online',()=>void heartbeat(getState(),true));
 function renderFriend(p,tools){
  return '<article class="social-row">'+face(p)+'<div class="social-row-name"><strong>'+officialName(p)+'</strong><small><span data-presence-player="'+esc(p.id)+'" data-presence="'+esc(p.state||'offline')+'"><i class="social-lamp '+esc(p.state||'offline')+'"></i>'+presenceLabel(p.state)+'</span>'+(Number.isInteger(p.progress)?' · '+localizedSpan('battle.levelNumber',{n:p.progress}):'')+(p.created?' · '+when(p.created):'')+'</small>'+(tab==='recent'&&p.activity?'<small>'+tr('private')+' · '+when(p.activity)+'</small><bdi class="q-excerpt" data-user-text translate="no">'+msgHtml(p.excerpt||'')+'</bdi>':'')+'</div><div class="social-actions">'+tools+'</div></article>';
 }
 async function friends(silent=false){
  const request=generation;
  friendData=await q('friends',{},tab==='recent');
  if(request!==generation||section!=='friends')return;
  nav().setAttribute('aria-label','好友分类');
  tabs([['list','好友列表','friends'],['requests','好友申请','request'],['find','添加好友','add'],['recent','最近互动','dm']],tab);
  const title=host.querySelector('h2');title.textContent='好友（'+friendData.friends.length+' / 100）';
  const box=body();if(tab==='find'){
   if(!silent||!box.querySelector('form'))box.innerHTML=form('search',input('query','完整名称或 UID','','required maxlength="24"'),'搜索')+'<div class="search-results"></div>';
   return;
  }
  if(!silent||!box.querySelector('.friend-entries'))box.innerHTML='<div class="friend-entries"></div>';
  const list=box.querySelector('.friend-entries');
  const content=tab==='requests'?friendData.requests.map(p=>renderFriend(p,p.incoming?button('接受','relation-accept',p.id,'accept')+button('拒绝','relation-reject',p.id,'reject'):button('取消申请','relation-cancel',p.id,'reject'))):
   (tab==='recent'?friendData.friends.filter(p=>p.activity).sort((a,b)=>b.activity-a.activity):friendData.friends).map(p=>renderFriend(p,button('私聊'+(p.unread?' '+p.unread:''),'dm',p.id,'dm')+button('更多','profile',p.id)));
  const html=content.join('')||empty(tab==='requests'?'emptyRequests':tab==='recent'?'emptyRecent':'emptyFriends',tab==='requests'?'request':tab==='recent'?'recent':'friends',button('添加好友','tab','find','add'));
  if(list.dataset.content!==html){list.dataset.content=html;list.innerHTML=html;}
  clearTimeout(visibleTimer);visibleTimer=setTimeout(()=>friends(true).catch(()=>{}),8000);
 }
 function dmMarkup(m){
  const writer=m.sender===me?{id:me,name:account().username,avatar:account().avatar,official:account().official}:dm.player;
  return '<article class="dm-line '+(m.sender===me?'self ':'')+(writer.official?'official-account':'')+'" data-message="'+m.id+'">'+face(writer)+'<div class="dm-body"><small>'+officialName(writer)+' · '+when(m.created)+'</small><div class="message-content"><p class="chat-bubble" data-user-text dir="auto" translate="no" data-original="'+esc(m.text)+'">'+msgHtml(m.text)+'</p>'+
   messageAction('private',m.id)+'</div></div></article>';
 }
 function coolDm(send,until,muted=false){
  clearTimeout(composeTimer);
  const paint=()=>{
   if(!send.isConnected)return;
   const left=until-serverNow();
   send.disabled=left>0;send.textContent=left>0?(muted?'禁言 · '+Math.max(1,Math.ceil(left/60000))+' 分钟':Math.ceil(left/1000)+' 秒后发送'):'发送';
   if(left>0)composeTimer=setTimeout(paint,Math.min(left,muted?10000:250));
  };
  paint();
 }
 function showDirectActions(row){
    const key=Number(row.dataset.message);
    card.hidden=false;overlays();
    card.innerHTML='<div class="social-veil" data-social="card-close"></div><section class="panel player-card"><h3>私聊消息</h3><div class="social-actions">'+
     button('复制消息','dm-copy',key)+(row.classList.contains('self')?'':button('举报消息','dm-report',key)+button('查看好友名片','profile',dm.peer))+button('关闭','card-close')+'</div></section>';
 }
 async function direct(peer,before=null){
  if(!peer)return friends();
  const epoch=generation,query={peer,...(dm?{summary:'0'}:{}),...(before?{before}:dm?.after?{after:dm.after}:{})};
  const reply=await q('dm',query);
  if(epoch!==generation||section!=='private')return;
  if(!dm){
   dm={peer,after:0,first:0,items:new Set(),player:reply.player};
   host.querySelector('h2').innerHTML='私聊 · '+verbatim(reply.player.name);
   nav().innerHTML=button('好友列表','open','friends','friends')+button('更早记录','dm-older')+button('隐藏记录','dm-hide',peer)+button('表情','dm-emoji');
   body().innerHTML='<div class="dm-feed"></div>'+form('dm','<label>私聊文字<input name="message" autocomplete="off" required maxlength="600"></label>','发送');
   const list=body().querySelector('.dm-feed');
   let hold=null;
   const stop=()=>{clearTimeout(hold?.timer);hold=null;};
   list.addEventListener('contextmenu',e=>{const row=e.target.closest('[data-message]');if(row){e.preventDefault();showDirectActions(row);}});
   list.addEventListener('pointerdown',e=>{
    const row=e.target.closest('[data-message]');if(!row||e.target.closest('button'))return;
    stop();hold={x:e.clientX,y:e.clientY,timer:setTimeout(()=>showDirectActions(row),410)};
   });
   list.addEventListener('pointermove',e=>{if(hold&&Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>8)stop();});
   for(const type of ['pointerup','pointercancel','pointerleave'])list.addEventListener(type,stop);

  }
  if(reply.restriction){dm.mute=true;coolDm(body().querySelector('[data-social-form=dm] button'),reply.restriction.until,true);}
  else if(dm.mute){dm.mute=false;coolDm(body().querySelector('[data-social-form=dm] button'),0);}
  const feed=body().querySelector('.dm-feed'),stick=feed.scrollHeight-feed.scrollTop-feed.clientHeight<35,beforeHeight=feed.scrollHeight;
  for(const m of reply.messages){dm.after=Math.max(dm.after,m.id);dm.first=dm.first?Math.min(dm.first,m.id):m.id;}
  const markup=reply.messages.filter(m=>!dm.items.has(m.id)).map(m=>{
   dm.items.add(m.id);return dmMarkup(m);
  }).join('');
  feed.insertAdjacentHTML(before?'afterbegin':'beforeend',markup);
  while(feed.childElementCount>250){const old=before?feed.lastElementChild:feed.firstElementChild;dm.items.delete(Number(old.dataset.message));old.remove();}
  if(before)feed.scrollTop+=feed.scrollHeight-beforeHeight;else if(stick)feed.scrollTop=feed.scrollHeight;
  clearTimeout(visibleTimer);visibleTimer=setTimeout(()=>direct(peer).catch(()=>{if(section==='private')visibleTimer=setTimeout(()=>direct(peer).catch(errorView),3000);}),1400);
 }
 async function mail(){
  const epoch=generation;
  const {items}=await q('mail',tab==='all'?{}:{kind:tab});
  if(epoch!==generation||section!=='mail')return;
  tabs([['all','全部','mail'],['system','系统公告','notice'],['notice','游戏通知','unread'],['reward','奖励','claim']],tab);
  const shown=items.find(m=>m.id===mailId)||items[0];
  mailId=shown?.id??null;
  if(!shown){
   body().innerHTML='<div class="mail-empty"><img src="/RuleWars/assets/station/mailbay.png" alt="">'+empty('emptyMail','mail')+'</div>';
   return;
  }
  const rowIcon=m=>m.attachment?'claim':m.kind==='system'?'notice':m.read_at?'mail':'unread';
  body().innerHTML='<div class="mail-actions">'+button('全部已读','read-all','','read')+button('一键领取','claim','all','claim')+button('清理已读','clean','','scrap')+'</div><div class="mail-layout postal-layout"><aside>'+
   items.map(m=>'<button type="button" data-social="read-mail" data-id="'+m.id+'" class="mail-row '+(!m.read_at?'unread ':'')+(m.id===mailId?'selected':'')+'">'+socialIcon(rowIcon(m))+'<span><strong>'+verbatim(m.title)+'</strong><small>'+when(m.created)+(m.attachment?pixelIcon(m.claimed?'check':'coin'):'')+'</small></span></button>').join('')+
   '</aside><article class="mail-body"><header>'+socialIcon(rowIcon(shown))+'<div><h3>'+verbatim(shown.title)+'</h3><small>'+esc(shown.sender)+(shown.sender==='官方邮件'?'<img class="social-icon" src="/RuleWars/assets/social/official.png" alt="官方认证">':'')+' · '+when(shown.created)+'</small></div></header><div class="mail-letter"><p>'+verbatim(shown.body)+'</p>'+
   (shown.attachment?'<div class="social-attachment">'+socialIcon('claim')+' <strong>附件</strong><p>'+awardText(shown.attachment)+'</p></div>':'')+'</div>'+
   '<footer>'+(shown.attachment&&!shown.claimed?button('领取','claim',shown.id,'claim')+'<p class="hint">领取附件后可删除这封邮件。</p>':button('删除','delete-mail',shown.id,'scrap'))+'</footer></article></div>';
  if(!shown.read_at)void post('mail/read',{id:shown.id}).then(()=>{
   if(epoch!==generation||section!=='mail'||mailId!==shown.id)return;
   body().querySelector('.mail-row.selected')?.classList.remove('unread');
   void heartbeat(getState());
  },()=>{});
 }
 function mailDelivery(button,award){
  if(document.body.classList.contains('rw-low-motion')||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  const wallet=document.querySelector('.wallet');
  if(!wallet||!button.isConnected)return;
  const from=button.getBoundingClientRect(),to=wallet.getBoundingClientRect();
  const token=document.createElement('img');
  token.alt='';token.className='mail-flight';token.src=award.coins?'/RuleWars/assets/refit/coin.png':'/RuleWars/assets/station/claim.png';
  token.style.left=from.left+from.width/2+'px';
  token.style.top=from.top+from.height/2+'px';
  document.body.append(token);
  const x=to.left+to.width/2-from.left-from.width/2,y=to.top+to.height/2-from.top-from.height/2;
  const anim=token.animate([{transform:'translate(-50%,-50%) scale(.75)'},{transform:'translate('+x*.39+'px,'+(y*.56-30)+'px) scale(1)'},{transform:'translate('+x+'px,'+y+'px) scale(.45)'}],
   {duration:430,easing:'cubic-bezier(.25,.71,.28,1)'});
  anim.finished.then(()=>token.remove(),()=>token.remove());
 }
 function awardText(x,asHtml=true){
  const currency=asHtml?localizedSpan:localizedText;
  return [x.coins?currency('economy.coinAmount',{n:x.coins}):'',x.cards?number(x.cards)+' 张改名卡':'',x.shards?currency('economy.shardAmount',{n:x.shards}):'',...(x.skins||[]).map(id=>skinById[id]?(asHtml?entityLabel('skin',id):entityName('skin',id)):asHtml?esc(id):id)].filter(Boolean).join(' · ')||'无附件';
 }
 function rankFooter(mine,describe){
  rankObserver?.disconnect();currentMine=mine;
  const pane=body();
  pane.parentElement.querySelector('.rank-footer')?.remove();
  const dock=document.createElement('footer');dock.className='rank-footer';
  dock.innerHTML=mine?
   '<button class="my-rank" type="button" data-social="rank-locate" data-sfx="rank-locate" aria-label="'+esc(localizedText('rank209.locate'))+'"><b>'+tr('rankMe')+'</b>'+portrait(account())+
    '<strong>#'+number(mine.place)+' · '+describe(mine)+'</strong><small>'+localizedSpan('rank209.locate')+'</small></button>':
   '<p class="my-rank">'+tr('rankMe')+' · '+tr('unranked')+'</p>';
  pane.after(dock);
  const row=mine&&pane.querySelector('[data-place="'+mine.place+'"]');
  if(row){
   rankObserver=new IntersectionObserver(([entry])=>{dock.classList.toggle('row-visible',entry.intersectionRatio>=.75);},{root:pane,threshold:[.75]});
   rankObserver.observe(row);
  }
 }
 async function locateRank(){
  if(!currentMine)return;
  const target=currentMine.place;
  if(!body().querySelector('[data-place="'+target+'"]'))await leaderboard(false,Math.max(0,target-12));
  const row=currentMine&&body().querySelector('[data-place="'+currentMine.place+'"]');
  if(!row){notify(localizedText('rank209.moved'));return;}
  row.scrollIntoView({block:'center',behavior:'instant'});row.focus({preventScroll:true});
  row.classList.remove('rank-located');requestAnimationFrame(()=>row.classList.add('rank-located'));
 }
 async function leaderboard(more=false,start=0){
  const epoch=generation;
  if(!more){rankOffset=start;rankObserver?.disconnect();body().parentElement.querySelector('.rank-footer')?.remove();}
  if(!more)body().innerHTML='<p class="social-loading">'+tr('loading')+'</p>';
  tabs([['progress',qText('progress'),'rank'],['speed',qText('speed'),'gold'],['skins',localizedText('glossary.skinCollection'),'favorite'],['likes',qText('builds'),'community'],['trial',localizedText('trial.title'),'rank']],rankType);
  nav().querySelectorAll('button').forEach((b,i)=>{b.translate=false;b.querySelector('img').src='/RuleWars/assets/quality/'+['chapter','speed','skins','build','trial'][i]+'.png';});
  if(rankType==='trial'){await trialLeaderboard(more,epoch);return;}
  const old=more?rankData?.items||[]:[];
  const data=await q('rank',{type:rankType,scope:rankScope,level:rankLevel,offset:rankOffset+old.length});
  if(epoch!==generation||section!=='rank')return;
  rankData={...data,items:[...old,...data.items]};
  const scroll=more?body().scrollTop:0;
  body().innerHTML='<div class="social-filters">'+button('全球排行','scope','global','','aria-pressed="'+(rankScope==='global')+'"')+
   button('好友排行','scope','friends','','aria-pressed="'+(rankScope==='friends')+'"')+(rankType==='speed'?'<select aria-label="速通关卡" data-social-select="rank-level">'+levels.map(l=>'<option value="'+l.number+'" '+(l.number===rankLevel?'selected':'')+'>第 '+l.number+' 关</option>').join('')+'</select><p class="hint">测试榜 · 仅收录服务端回放核验后的有效战斗时间。</p>':'')+
   '</div>'+boardView(rankData.items,r=>score(rankType,r.score),data.more,account());
  rankFooter(data.mine,r=>score(rankType,r.score));
  body().scrollTop=scroll;
 }
 async function trialLeaderboard(more,epoch){
  const filters=['global','friends','history'].map(key=>'<button type="button" data-social="trial-scope" data-id="'+key+'" aria-pressed="'+(trialScope===key)+'">'+localizedSpan('trial.scope.'+key)+'</button>').join('');
  if(!more){trialRows=[];trialNext=null;}
  const history=trialScope==='history',path=history?'history':'board';
  const query=history?{...(trialNext?{before:trialNext}:{})}:{scope:trialScope,offset:rankOffset+trialRows.length,...(trialVersion===null?{}:{version:trialVersion})};
  const data=await readApi('trial/'+path+'?'+new URLSearchParams(query),30000);
  if(epoch!==generation||section!=='rank'||rankType!=='trial')return;
  trialRows.push(...data.items);trialNext=data.next??null;
  const standing=r=>localizedSpan('trial.wave',{wave:r.wave})+' · '+trialTime(r.ticks)+'<br>'+tr('bosses',{count:r.bosses})+' · '+localizedSpan('trial.version',{version:data.version+1});
  const version=()=>'<label>'+tr('version')+' <select data-social-select="trial-version">'+data.versions.map(v=>'<option value="'+(v+1)+'" '+(data.version===v?'selected':'')+'>'+number(v+1)+(v===data.latestVersion?' · '+esc(qText('latest')):'')+'</option>').join('')+'</select></label>';
  const scroll=more?body().scrollTop:0;
  body().innerHTML='<section class="trial-rank"><div class="social-filters">'+filters+(history?'':version())+'</div>'+
   (history?'<div class="rank-rows">'+(trialRows.length?trialHistoryRows(trialRows):empty('emptyBoard','recent'))+'</div>'+(trialNext?button(qText('more'),'rank-more'):''):
   boardView(trialRows,standing,data.more,account()))+'</section>';
  if(!history)rankFooter(data.mine,standing);
  body().scrollTop=scroll;
 }
 function draw(canvas,items,scale=1,xOffset=0,yOffset=0){
  if(!canvas||!items.length)return;
  const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  const minX=Math.min(...items.map(x=>x.x)),maxX=Math.max(...items.map(x=>x.x)),minY=Math.min(...items.map(x=>x.y)),maxY=Math.max(...items.map(x=>x.y));
  const size=Math.max(3,Math.floor(Math.min((canvas.width-20)/(maxX-minX+1),(canvas.height-16)/(maxY-minY+1),25)*scale));
  const origin=[canvas.width/2-(maxX+minX)*size/2+xOffset,canvas.height/2-(maxY+minY)*size/2+yOffset];
  const points=[];
  for(const b of items){
   const x=origin[0]+b.x*size,y=origin[1]+b.y*size;
   sprite(ctx,b.id,x,y,size,0,0,b.rot*Math.PI/2);points.push({x,y,size,id:b.id});
  }
  return points;
 }
 function paintPreviews(){
  cancelAnimationFrame(drawId);
  const paint=()=>{
   if(section!=='community'||!body())return;
   for(const cv of body().querySelectorAll('[data-blueprint]')){
    const model=shelf?.items.find(b=>b.id===cv.dataset.blueprint);
    if(model)draw(cv,model.config.build);
   }
  };
  paint();drawId=requestAnimationFrame(paint);
 }
 async function workshop(more=false){
  const epoch=generation,old=more?shelf?.items||[]:[];
  const data=await q('build',{mode,...(author?{author}:{}),...filters,offset:old.length});
  if(epoch!==generation||section!=='community')return;
  shelf={...data,items:[...old,...data.items]};selection=null;clearBattle();
  tabs([['featured','推荐','community'],['latest','最新发布','publish'],['popular','热门','like'],['favorites','我的收藏','favorite'],['mine','我的作品','request']],mode);
  body().innerHTML=form('filters','<div class="workshop-filter">'+input('q','搜索构筑',filters.q,'maxlength="60"')+
   '<details'+(filters.category||filters.budget||filters.parts||filters.rules?' open':'')+'><summary>'+localizedSpan('station.filters')+'</summary><div class="social-filters">'+
   '<label>构筑类型<select name="category"><option value="">全部</option>'+categories.map(x=>'<option '+(filters.category===x?'selected':'')+'>'+x+'</option>').join('')+'</select></label>'+
   input('budget','规则分 ≤',filters.budget,'type="number" min="1" max="5000"')+input('parts','方块 ≤',filters.parts,'type="number" min="1" max="80"')+input('rules','规则 ≤',filters.rules,'type="number" min="1" max="20"')+'</div></details></div>','筛选')+
   (author?button('查看全部作品','all-works'):'')+
   (mode==='mine'?'<p class="hint">通过关卡后在胜利结算选择「保存构筑」，即可在这里发布。</p>':'')+
   (shelf.items.length?'<div class="build-grid works-'+Math.min(shelf.items.length,7)+'">'+shelf.items.map(b=>{
    const metric=(key,value)=>'<span><b>'+number(value)+'</b>'+localizedSpan(key)+'</span>';
    return '<article class="build-card"><button type="button" data-social="build-detail" data-id="'+b.id+'"><canvas width="256" height="144" data-blueprint="'+b.id+'"></canvas><strong>'+verbatim(b.title)+'</strong>'+
    (b.author.official?'<small>官方作品</small>':b.featured?'<small>官方精选</small>':'')+'</button><div class="build-card-author">'+face(b.author)+officialName(b.author)+'</div>'+
    '<div class="build-specs">'+metric('glossary.points',b.cost)+metric('glossary.block',b.parts)+metric('station.rules',b.rules)+'</div>'+
    '<div class="build-foot"><span>'+socialIcon('like')+number(b.likes)+'</span><span>'+socialIcon('favorite')+number(b.favorites)+'</span><time>'+when(b.published||b.created)+'</time></div></article>';
   }).join('')+'</div>':'<div class="build-empty">'+scene('community')+'<p>当前没有符合条件的构筑。</p></div>')+(data.more?button('加载更多','build-more'):'');
  paintPreviews();
 }
 function programHtml(list){
  return list.map(n=>{
   const def=bricks[n.id],condition=n.test?.id?conditions[n.test.id]:null;
   const nested=['a','b','c'].map((slot,i)=>n[slot]?.length?'<section><b>'+slot.toUpperCase()+'</b>'+programHtml(n[slot])+'</section>':'').join('');
   const extra=(n.variable?verbatim(n.variable):'')+(n.op?esc(/^[a-z]/.test(n.op)?localizedText('logic.'+n.op):n.op):'')+(n.values||[]).map((v,i)=>n['abc'[i]]?.length?'':esc(number(v))).filter(Boolean).join(' · ');
   const variables=[!extra&&!nested&&Number.isFinite(n.value)?n.value+(def?.unit||''):'',Number.isFinite(n.chance)?n.chance+'%':'',n.target&&n.target!=='all'?n.target:'',condition?condition[0]+' '+n.test.value:''].filter(Boolean).join(' · ');
   return '<div class="social-rule"><b>'+entityLabel('rule',n.id)+'</b><small>'+extra+esc(variables)+'</small>'+nested+((n.body||[]).length?'<section>'+programHtml(n.body)+'</section>':'')+((n.otherwise||[]).length?'<section><b>否则</b>'+programHtml(n.otherwise)+'</section>':'')+'</div>';
  }).join('');
 }
 async function details(id){
  const req=generation;
  const {build:b}=await q('build/detail',{id});
  if(req!==generation||section!=='community')return;
  selection=b;clearBattle();nav().innerHTML=button('返回构筑列表','community-back');
  const a=attributes(b.config.build);
  body().innerHTML='<div class="build-detail"><header><h3>'+verbatim(b.title)+'</h3><div>' +face(b.author)+officialName(b.author)+'</div></header><p>'+verbatim(b.description)+'</p><div class="build-detail-grid"><section><h3>结构展示</h3><canvas class="build-preview-large" width="256" height="170"></canvas><p class="build-part hint">点击方块查看功能，拖动移动视图。</p><div class="social-actions">'+button('−','zoom-out')+button('＋','zoom-in')+'<select data-social-select="block-filter" aria-label="显示方块"><option value="all">全部方块</option><option value="attack">攻击方块</option><option value="defense">防御方块</option><option value="support">辅助方块</option></select></div></section>'+
   '<section><h3>规则程序</h3>'+(b.config.program.map(g=>'<div class="social-event"><b>'+entityLabel('event',g.event)+(g.event==='below'?' · '+number(g.threshold)+'%':'')+'</b>'+programHtml(g.body)+'</div>').join('')||'<p class="hint">使用基础武器行为。</p>')+'</section>'+
   '<section><h3>构筑属性</h3><p>'+b.cost+' 规则分 · '+b.parts+' 方块 · '+b.rules+' 积木</p><p>估算生命 '+a.hp+' · 武器模块 '+a.attack+' · 速度 '+a.speed+'</p><p>'+esc(b.category)+' · 推荐第 '+b.level+' 关</p></section></div>'+
   '<div class="social-actions">'+(b.published?(!b.mine?button((b.liked?'取消点赞':'点赞')+' · '+b.likes,'like',b.id,'like'):'')+button((b.starred?'取消收藏':'收藏')+' · '+b.favorites,'favorite',b.id,'favorite'):'')+
   button('测试构筑','build-test',b.id)+button('复制蓝图','copy',b.id,'community')+(b.mine?button(b.published?'更新作品':'发布构筑','publish-form',b.id,'publish')+button('删除作品','build-delete',b.id):button('举报作品','build-report',b.id))+'</div></div>';
  const canvas=body().querySelector('canvas');let x=0,y=0,scale=1,points=[],filter='all',drag=null;
  const render=()=>{
   const items=b.config.build.filter(p=>filter==='all'||filter==='attack'&&['射击','激光','近战','陷阱','召唤'].includes(blocks[p.id].group)||filter==='defense'&&['基础','核心'].includes(blocks[p.id].group)||filter==='support'&&blocks[p.id].group==='辅助');
   canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);points=draw(canvas,items,scale,x,y)||[];
  };
  prepared={refresh:render,zoom:d=>{scale=Math.max(.55,Math.min(3,scale+d));render();},filter:f=>{filter=f;render();}};
  canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,travel:0};});
  canvas.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;x+=dx;y+=dy;drag={x:e.clientX,y:e.clientY,travel:drag.travel+Math.abs(dx)+Math.abs(dy)};render();});
  canvas.addEventListener('pointerup',e=>{
   if(drag&&drag.travel<6){
    const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*canvas.width/r.width,y=(e.clientY-r.top)*canvas.height/r.height;
    const block=points.find(p=>Math.abs(p.x-x)<p.size/2&&Math.abs(p.y-y)<p.size/2);
    if(block)body().querySelector('.build-part').textContent=blocks[block.id].name+' · '+blocks[block.id].desc;
   }drag=null;
  });
  render();drawId=requestAnimationFrame(render);
 }
 function publishForm(){
  const b=selection;
  body().innerHTML='<h3>发布构筑</h3>'+form('publish',
   input('title','构筑名称',b.title,'required maxlength="30"')+'<label>构筑简介<textarea name="description" required maxlength="120">'+esc(b.description)+'</textarea></label>'+
   '<label>构筑分类<select name="category">'+categories.map(x=>'<option '+(b.category===x?'selected':'')+'>'+x+'</option>').join('')+'</select></label>'+
   '<label>推荐关卡<select name="level">'+levels.map(l=>'<option value="'+l.number+'" '+(b.level===l.number?'selected':'')+'>'+l.number+' · '+esc(localizedText(levelTextKey(l.number,'name')))+'</option>').join('')+'</select></label>','确认发布')+
   button('返回','build-detail',b.id);
 }
 async function showPlayer(id){
  if(!account()||!canOpen())return;
  card.hidden=false;overlays();card.innerHTML='<div class="social-veil" data-social="card-close"></div><section class="panel player-card" role="dialog" aria-label="玩家名片"><header><h2>玩家名片</h2>'+button('关闭','card-close')+'</header><p class="social-loading">正在加载资料…</p></section>';
  const current=card.querySelector('section');
  try{
   const p=await readApi('player/'+enc(id),60000);
   if(!current.isConnected)return;
   current.classList.toggle('official-compact',!!p.official);
   current.querySelector('p').outerHTML='<div class="player-scroll"><div class="player-identity">'+portrait(p)+'<div><h3>'+officialName(p)+'</h3><small>UID '+esc(p.id.toUpperCase())+'</small>'+button('复制 UID','copy-uid',p.id)+'</div></div>'+
    (p.battle?'<p>'+localizedSpan('glossary.progress')+' · '+localizedSpan('battle.levelNumber',{n:p.progress})+'</p><p>'+battleRecord(p.battle.wins,p.battle.losses)+' · '+localizedSpan('trial.bossCount',{count:p.battle.bosses})+'</p>':'')+
    (p.bio?'<p class="dossier-bio">'+verbatim(p.bio)+'</p>':'')+trialRecord(p.trial)+publicHonors(p.wall)+'<div data-public-arena></div>'+
    (p.skins!==undefined?'<p>收藏 '+p.skins+' / 260 · 系列 '+p.series+' / 20</p><div class="player-gear">'+(p.official?[]:p.equipped||[]).filter(x=>skinById[x]).map(x=>'<img src="'+cosmeticAsset(x,true)+'" alt="'+esc(skinById[x].name)+'">').join('')+'</div>':'')+
    (p.official?'':'<p>好友 '+p.friends+(p.works!==undefined?' · 作品 '+p.works+' · 获赞 '+p.likes:'')+(p.self?' · 收藏构筑 '+p.favorites:'')+'</p>')+'<div class="social-actions">'+
    (p.self?button('管理个人资料','own'):p.friend?button('发送消息','dm',p.id,'dm'):(!p.pending&&!p.blocked?button('添加好友','card-request',p.id,'add'):'<span>'+ (p.pending?'等待同意':'已屏蔽')+'</span>'))+
    (p.works!==undefined&&!p.official?button('查看作品','works',p.id,'community'):'')+
    (!p.self&&canManagePlayers(account())?adminLink('管理此玩家','/players/'+p.id):'')+'</div>'+
    (!p.self?'<details><summary>更多操作</summary>'+button(p.blocked?'解除屏蔽':'屏蔽玩家','card-block',p.id,'','data-active="'+(!p.blocked)+'"')+button('举报玩家','player-report',p.id)+(p.friend?button('删除好友','card-remove',p.id):'')+'</details>':'')+'</div>';
   void readApi('arena/public?player='+encodeURIComponent(p.id)).then(record=>{
    const slot=current.querySelector('[data-public-arena]');
    if(slot&&record.visible&&(record.aggregate.matches||record.synthetic.matches))slot.innerHTML=arenaRecord(record);
   }).catch(()=>{});
  }catch(error){if(current.isConnected)current.querySelector('p').textContent=error.message;}
 }
 function hideCard(){card.hidden=true;card.replaceChildren();overlays();}
 async function addCopy(b){
  const own=account()?.accountId;
  const result=await post('build/copy',{id:b.id});
  if(account()?.accountId!==own)return;
  copyBuild(result.build);sfx('socialCopy');notify('蓝图已保存至云端，可在战前工坊按本关预算重新计算。');
 }
 function showTest(b){
  clearBattle();
  body().innerHTML='<div class="social-actions">'+button('返回详情','build-detail',b.id)+'</div><canvas class="arena" id="social-arena" width="640" height="360"></canvas><p id="social-test-stat" class="hint">测试场 · WASD、方向键或触控移动。</p>';
  const node=body().querySelector('#social-arena');
  node.previousElementSibling.insertAdjacentHTML('beforeend',speedChoice());node.previousElementSibling.querySelector('[data-speed]').onchange=e=>battle.setSpeed(+e.target.value);
  battle=startBattle(node,levels[b.level-1],b.config.build,b.config.program,{quality:'medium',hud(state){const n=document.querySelector('#social-test-stat');if(n)n.textContent='测试场 · '+Math.floor(state.time)+' 秒 · 敌方核心 '+Math.floor(state.enemy.hp);},result(){notify('测试结束。');}});
 }
 async function act(event){
  const el=event.target.closest('[data-social]');if(!el||el.disabled)return;
  const {social:key,id}=el.dataset;
  if(key==='open'){await load(id);return;}
  if(key==='close'){close(true);return;}
  if(key==='profile'){await showPlayer(id);return;}
  if(key==='card-close'){hideCard();return;}
  if(key==='copy-uid'){await copyText(id.toUpperCase(),notify);return;}
  if(key==='own'){hideCard();close();openOwn();return;}
  if(key==='works'){hideCard();await load('community',{author:id});return;}
  if(key==='refresh'){const peer=dm?.peer;await load(section,{peer,type:rankType});return;}
  if(key==='dm'){hideCard();await load('private',{peer:id});return;}
  if(key==='tab'){
   generation++;clearTimeout(visibleTimer);tab=id;
   if(section==='friends')await friends();
   if(section==='mail')await mail();
   if(section==='rank'){rankType=id;await leaderboard();}
   if(section==='community'){mode=id;await workshop();}
   return;
  }
  if(key==='scope'){rankScope=id;generation++;await leaderboard();return;}
  if(key==='trial-scope'){trialScope=id;generation++;await leaderboard();return;}
  if(key==='rank-locate'){if(!el.disabled){el.disabled=true;try{await locateRank();}finally{el.disabled=false;}}return;}
  if(key==='rank-more'){if(el.disabled)return;el.disabled=true;try{await leaderboard(true);}finally{el.disabled=false;}return;}
  if(key==='build-more'){await workshop(true);return;}
  if(key==='all-works'||key==='community-back'){if(key==='all-works')author='';await workshop();return;}
  if(key==='build-detail'){await details(id);return;}
  if(key==='publish-form'){publishForm();return;}
  if(key==='build-test'){showTest(selection);return;}
  if(key==='copy'){await addCopy(selection);return;}
  if(key==='zoom-in'||key==='zoom-out'){prepared?.zoom(key==='zoom-in'?.2:-.2);return;}
  if(key==='dm-older'){if(dm?.first)await direct(dm.peer,dm.first);return;}
  if(key==='dm-emoji'){
   const n=body().querySelector('[data-social-form="dm"]');
   if(n?.querySelector('.dm-emotes')){n.querySelector('.dm-emotes').remove();return;}
   n?.insertAdjacentHTML('beforeend','<div class="dm-emotes">'+emotes.map((t,i)=>'<button type="button" data-social="dm-token" data-id="'+(i+1)+'" aria-label="'+esc(qText('emoji')+' '+number(i+1))+'">'+msgHtml('[:'+(i+1)+':]')+'</button>').join('')+'</div>');return;
  }
  if(key==='dm-token'){const field=body().querySelector('input[name="message"]');field.value+=' [:'+id+':]';field.focus();el.closest('.dm-emotes')?.remove();return;}
  if(key==='dm-more'){const row=el.closest('[data-message]');if(row){sfx('message-menu');showDirectActions(row);}return;}
  if(key==='dm-copy'){const msg=body().querySelector('[data-message="'+Number(id)+'"] .chat-bubble');if(msg)await copyText(msg.dataset.original,notify);return;}
  const title={ 'dm-report':'举报该私聊消息','build-report':'举报该构筑','player-report':'举报该玩家' }[key];
  if(title){card.hidden=false;overlays();card.innerHTML='<div class="social-veil" data-social="card-close"></div><section class="panel player-card"><h3>'+title+'</h3>'+
   form(key,'<input type="hidden" name="id" value="'+esc(id)+'">'+'<label>举报原因<select name="reason">'+reasons.map(x=>'<option>'+x+'</option>').join('')+'</select></label><label>补充说明（选填）<textarea name="detail" maxlength="500"></textarea></label>','提交举报')+button('取消','card-close')+'</section>';return;}
  if(requestBusy)return;
  requestBusy=true;el.disabled=true;
  try{
   if(key.startsWith('relation-')||key==='card-request'||key==='card-remove'){
    const action=key==='card-request'?'request':key==='card-remove'?'remove':key.slice(9);
    if(action==='remove'&&!await confirmPanel('确定删除好友？'))return;
    await post('friend/'+action,{peer:id});sfx(sfxBy[action]||'click');
    if(key.startsWith('card-'))await showPlayer(id);
    if(section==='friends'){if(tab==='find'&&action==='request'){el.textContent='等待同意';return;}await friends();}
   }else if(key==='card-block'){
    const blocked=el.dataset.active==='true';if(blocked&&!await confirmPanel('屏蔽后将停止私聊，并隐藏对方的世界消息。'))return;
    await api('chat/block',{id,blocked},{quiet:true});clearReadCache('player/');clearReadCache('social/friends');await showPlayer(id);if(section==='friends')await friends();
   }else if(key==='read-mail'){mailId=Number(id);await mail();}
   else if(key==='claim'){
    const specific=id==='all'?null:Number(id),owner=account()?.accountId;
    const granted={coins:0,cards:0,shards:0,skins:[]};let claimed=0,data;
    do{
     data=await recoverableTransaction('mail:'+(specific??'all'),'social/mail/claim','mail-claim',{id:specific});
     clearReadCache('social/mail');
     if(account()?.accountId!==owner)return;
     update(data);
     claimed+=data.claimed;
     for(const key of ['coins','cards','shards'])granted[key]+=data.granted[key];
     granted.skins.push(...data.granted.skins);
    }while(specific===null&&data.claimed===100&&account()?.accountId===owner);
    if(claimed){sfx(granted.skins.length?'socialPublish':'mailClaim');if(section==='mail')mailDelivery(el,granted);}
    notify(claimed?'已领取 '+claimed+' 封邮件：'+awardText(granted,false):'没有待领取的附件。');await mail();
   }else if(['read-all','clean','delete-mail'].includes(key)){
    if(key!=='read-all'&&!await confirmPanel('确定清理已确认可删除的邮件？'))return;
    await post('mail/'+(key==='delete-mail'?'delete':key),{id:Number(id)});if(key==='delete-mail')mailId=null;await mail();
   }else if(['like','favorite'].includes(key)){
    await post('build/'+key,{id,active:key==='like'?!selection.liked:!selection.starred});sfx(sfxBy[key]);await details(id);
   }else if(key==='build-delete'){
    if(!await confirmPanel('确定删除这个作品？'))return;
    await post('build/delete',{id});await workshop();
   }else if(key==='dm-hide'){
    if(!await confirmPanel('仅隐藏自己看到的已加载私聊历史？'))return;
    await post('dm/hide',{peer:id});await load('private',{peer:id});
   }
   void heartbeat(getState());
  }finally{requestBusy=false;if(el.isConnected&&el.textContent!=='等待同意')el.disabled=false;}
 }
 function dataOf(form){return Object.fromEntries(new FormData(form));}
 async function submit(event){
  const element=event.target.closest('[data-social-form]');if(!element)return;
  event.preventDefault();
  const data=dataOf(element),kind=element.dataset.socialForm,submit=element.querySelector('[type="submit"]');
  if(submit.disabled)return;
  submit.disabled=true;
  try{
   if(kind==='search'){
    const target=body().querySelector('.search-results');
    target.innerHTML=tr('loading');
    const found=await q('search',{q:data.query});
    if(!target.isConnected)return;
    target.innerHTML=found.player?renderFriend(found.player,found.friend?button('已添加','profile',found.player.id):found.pending?'<span>'+ (found.pending==='sent'?'等待同意':'有待处理申请')+'</span>':button('发送申请','relation-request',found.player.id,'add')):empty('emptySearch','search');
   }else if(kind==='filters'){filters=Object.fromEntries(Object.entries(data).filter(([,v])=>v));generation++;await workshop();}
   else if(kind==='publish'){const id=selection.id;await post('build/publish',{id,...data,level:Number(data.level)});sfx('socialPublish');await details(id);}
   else if(kind==='dm'){
    const msg=data.message.trim();if(!msg||!dm){submit.disabled=false;return;}
    const peer=dm.peer,thread=dm,entry=element.elements.message,feed=body().querySelector('.dm-feed');
    feed.querySelector('.dm-pending.failed')?.remove();
    const pending=document.createElement('article');pending.className='dm-line self dm-pending';
    const inner=document.createElement('div'),bubble=document.createElement('p'),status=document.createElement('small');
    bubble.className='chat-bubble';bubble.dataset.userText='';bubble.dir='auto';bubble.textContent=msg;status.textContent='发送中…';inner.append(bubble,status);pending.append(inner);
    feed.append(pending);feed.scrollTop=feed.scrollHeight;submit.textContent='发送中…';
    const nonce=thread.pendingSend?.text===msg?thread.pendingSend.nonce:token();
    thread.pendingSend={text:msg,nonce};
    try{
     const {message,cooldown}=await post('dm/send',{peer,text:msg,nonce});
     thread.pendingSend=null;
     if(!pending.isConnected||dm!==thread)return;
     if(!thread.items.has(message.id)){
      thread.items.add(message.id);pending.insertAdjacentHTML('beforebegin',dmMarkup(message));
     }
     pending.remove();feed.scrollTop=feed.scrollHeight;
     if(entry.value.trim()===msg)entry.value='';
     sfx('privateSend');coolDm(submit,cooldown??message.created+2000);
    }catch(error){
     if(pending.isConnected){
      pending.classList.add('failed');status.textContent=error.message;
      coolDm(submit,error.retryAt||0,!!error.restriction);
     }
     throw error;
    }
   }else if(kind==='dm-report'){await post('dm/report',{peer:dm.peer,id:Number(data.id),reason:data.reason,detail:data.detail});hideCard();notify('举报已提交。');}
   else if(kind==='build-report'){await post('build/report',data);hideCard();notify('举报已提交。');}
   else if(kind==='player-report'){await api('chat/report',{player:data.id,reason:data.reason,detail:data.detail},{quiet:true});hideCard();notify('举报已提交。');}
  }finally{if(submit.isConnected&&kind!=='dm')submit.disabled=false;}
 }
 document.addEventListener('click',e=>{if(e.target.closest('[data-social]')&&account()&&canOpen())void act(e).catch(error=>notify(error.message,true));});
 host.addEventListener('submit',e=>void submit(e).catch(error=>notify(error.message,true)));
 card.addEventListener('submit',e=>void submit(e).catch(error=>notify(error.message,true)));
 host.addEventListener('change',e=>{
  const kind=e.target.dataset.socialSelect;
  if(kind==='rank-level'){rankLevel=Number(e.target.value);generation++;void leaderboard().catch(errorView);}
  if(kind==='trial-version'){trialVersion=Math.max(0,Math.trunc(Number(e.target.value)||1)-1);generation++;void leaderboard().catch(errorView);}
  if(kind==='block-filter')prepared?.filter(e.target.value);
 });
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!card.hidden)hideCard();else if(!host.hidden)close(true);}});
 return {load,showPlayer,updateContext,close,loadCopy:()=>q('build/copy'),
  async saveRun(source){const result=await post('build/save',{source});sfx('socialPublish');return result;},
  async profileSummary(){
   const p=account();if(!p)return null;
   return readApi('player/'+p.accountId,60000);
  }};
}
