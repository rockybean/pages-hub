import {messageAction} from './message-ui.js';
import {pixelIcon,scene} from '../../ui/components/controls.js';
import {avatarSource} from '../../avatar-sync.js';
import {renderChatText} from '../../chat-render.js';
import {publicHonors} from '../honors/collection.js';
import {currentLanguage,noticeText,localizedText,number} from '../../i18n.js';
import {gameConfig} from '../../operational-config.js';
import {setOfficial,canManagePlayers,canManageMessages,adminLink} from '../../official-view.js';
import {emotes,presets,reasons,messageReasons,chatParts,presetMessage} from '../../community.js';
import {skinById,cosmeticAsset} from '../../cosmetics.js';
import {api,signalSync} from '../../account-service.js';
import {sfx} from '../../audio.js';

const svg=(name)=>'<img src="assets/network/'+name+'.png" alt="">';
const button=(text,action,attrs='')=>'<button type="button" data-chat="'+action+'" '+attrs+'>'+text+'</button>';
const newNode=(tag,cls,text)=>{
 const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;
};
const avatarPath=a=>avatarSource(a,64);

const segmenter=new Intl.Segmenter('zh',{granularity:'grapheme'});
const length=s=>chatParts(s.normalize('NFKC').trim()).reduce((n,v)=>n+(typeof v==='number'?1:Array.from(segmenter.segment(v)).length),0);

export function createChat({getAccount,getSettings,openProfile,notify,onSessionLost,onBan,openCommunityCard}){
 const preview=document.querySelector('#chat-preview');
 const host=document.querySelector('#world-chat');
 const sync=document.querySelector('#cloud-state');
 let user=null,onHome=false,open=false,channel='world',poll=null,epoch=0,syncState='offline';
 let messages=[],cursor=0,earliest=0,more=true,paging=false,inflight=false,connected=false,delay=1400;
 let unread=0,cooldownAt=0,serverOffset=0,sending=false,pending=null,hold=null,closeTimer;
 let feed,form,input,send,count,network,jump,earlier,layer,drawer,placeholder,previewLines;
 let pinnedNotices=[],pinsKey='',restriction=null,lastSound=0,resumeSelf=false,stream=null,streamFailures=0,openFromSettings=false;
 const cards=new Map();
 const stopStream=()=>{stream?.close();stream=null;};
 const rail=()=>form.querySelector('.chat-cooldown i');
 function status(detail){
  syncState=detail.state;
  const names={ready:'云端已同步',syncing:'正在同步',pending:'有战斗等待核验',offline:'网络已断开',error:'同步失败'};
  sync.dataset.status=detail.state;
  sync.title=names[detail.state]+(detail.lastSync?' · '+new Date(detail.lastSync).toLocaleTimeString(currentLanguage()):'');
  sync.setAttribute('aria-label',sync.title);
  const label=document.querySelector('[data-foot-sync]');if(label)label.textContent=names[detail.state]||'等待云端连接';
 }
 window.addEventListener('rw-sync',e=>status(e.detail));
 document.addEventListener('rw-language',()=>{
  showPreview();
  if(!open||channel!=='system'||!feed)return;
  pinsKey='';showPins(pinnedNotices);
  for(const row of feed.querySelectorAll('[data-message]')){
   const message=messages.find(item=>String(item.id)===row.dataset.message);
   if(message)row.replaceWith(messageNode(message));
  }
 });
 sync.addEventListener('click',()=>notify(sync.title||'尚未完成云端同步。'));
 function paintMessage(bubble,textValue){
  bubble.insertAdjacentHTML('beforeend',renderChatText(textValue));
 }
 function makePreview(){
  preview.innerHTML=button(pixelIcon('mail','refit-chat-icon')+'<span class="chat-preview-lines"></span><i class="chat-expand" aria-hidden="true"></i>','open','aria-label="展开世界聊天"');
  previewLines=preview.querySelector('.chat-preview-lines');
 }
 function showPreview(){
  const wanted=onHome&&!!user&&getSettings().chatPreview!==false;
  preview.hidden=!wanted;
  if(!wanted)return;
  if(!previewLines)makePreview();
  const recent=messages.filter(m=>m.channel==='world').slice(-2);
  const key=String(connected)+recent.map(m=>m.id).join(',');
  if(previewLines.dataset.key===currentLanguage()+key&&previewLines.childElementCount)return;
  previewLines.dataset.key=currentLanguage()+key;
  previewLines.replaceChildren();
  if(!recent.length){previewLines.append(newNode('span','',localizedText('quality.public')+' · '+localizedText(connected?'quality.emptyChat':'quality.loading')));return;}
  for(const m of recent){
   const row=newNode('span','',localizedText('quality.world')+' ｜ ');const name=newNode('b','',m.player.name);name.dataset.userText='';name.dir='auto';row.append(name);
   if(m.player.official)setOfficial(row);
   const previewText=newNode('span','',' · ');paintMessage(previewText,m.text);previewText.dataset.userText='';previewText.dir='auto';row.append(previewText);previewLines.append(row);
  }
 }
 function setConnection(value){
  changedConnection(value);
  if(value&&syncState==='offline')signalSync('ready');
 }
 function changedConnection(value){
  connected=value;
  if(network){network.textContent=value?'已连接':'正在重新连接……';network.classList.toggle('offline',!value);}
  refreshComposer();showPreview();
 }
 function refreshComposer(){
  if(!form)return;
  const cooldown=Math.max(0,cooldownAt-(performance.now()+serverOffset));
  const safeHint=form.querySelector('.chat-safe-hint');
  safeHint.hidden=!!getSettings().chatAdult;
  safeHint.textContent=localizedText('chat209.safe');
  send.disabled=channel!=='world'||sending||!connected||cooldown>0||!length(input.value)||length(input.value)>120||(!getSettings().chatAdult&&!presetMessage(input.value));
  const restrictionBox=form.querySelector('.chat-penalty');
  const restricted=restriction&&restriction.until>performance.now()+serverOffset;
  restrictionBox.hidden=!restricted;
  if(restricted){
   const line=restrictionBox.querySelector('span');
   if(!line.firstElementChild){
    const reason=newNode('bdi','',restriction.reason);reason.dataset.userText='';reason.translate=false;
    line.append(document.createTextNode(' · '),reason,document.createTextNode(' · '),newNode('span'));
   }
   if(line.firstElementChild.textContent!==restriction.reason)line.firstElementChild.textContent=restriction.reason;
   line.lastElementChild.textContent=localizedText('format.cooldown',{seconds:Math.max(0,Math.ceil((restriction.until-performance.now()-serverOffset)/1000))});
   restrictionBox.querySelector('button').dataset.penalty=restriction.id;
  }
  send.textContent=sending?'发送中':cooldown>0?localizedText('chat.sendDelay',{n:Math.ceil(cooldown/1000)}):'发送';
  count.textContent=number(length(input.value))+' / '+number(120);
  rail().style.transform='scaleX('+Math.min(1,cooldown/(gameConfig().worldInterval*1000))+')';
 }
 function clock(serverTime,cooldown,penalty){
  if(penalty!==undefined)restriction=penalty;
  if(Number.isFinite(serverTime))serverOffset=serverTime-performance.now();
  if(Number.isFinite(cooldown))cooldownAt=cooldown;
  refreshComposer();
 }
 function construct(){
  if(drawer)return;
  host.innerHTML='<div class="chat-backdrop" data-chat="close"></div><section class="chat-drawer panel orbital-chat" aria-label="世界聊天">'+
   '<header>'+pixelIcon('mail','refit-chat-icon')+'<div><h2>世界聊天</h2><span class="chat-network">正在连接</span></div>'+button(pixelIcon('close'),'close','class="square" aria-label="关闭聊天"')+'</header>'+
   '<div class="chat-tabs">'+button('世界','world','class="active"')+button('系统','system')+button('屏蔽名单','blocks')+'</div>'+
   '<aside class="chat-pins" aria-label="置顶公告" hidden></aside><div class="chat-viewport" aria-label="聊天消息" tabindex="0">'+button('载入更早消息','history','class="chat-history" hidden')+'<p class="chat-empty" hidden></p><div class="chat-feed"></div></div>'+
   button('查看新消息','bottom','class="chat-jump" hidden')+
   '<form class="chat-composer"><p class="chat-safe-hint" hidden></p><textarea rows="2" placeholder="和其他玩家交流……" aria-label="世界聊天内容" maxlength="1200"></textarea>'+
   '<div class="chat-compose-bar">'+button('像素表情','emotes','class="chat-emotes"')+'<span class="chat-count">0 / 120</span><button type="submit" class="primary chat-send">发送</button></div>'+
   '<div class="chat-cooldown"><i></i></div><div class="chat-penalty" hidden><span>你当前处于禁言状态。</span>'+button('申诉','appeal-form')+'</div><p class="chat-error" role="status" hidden></p></form><div class="chat-layer"></div></section>';
  drawer=host.querySelector('.chat-drawer');feed=host.querySelector('.chat-feed');placeholder=host.querySelector('.chat-empty');
  form=host.querySelector('.chat-composer');input=form.querySelector('textarea');send=form.querySelector('.chat-send');count=form.querySelector('.chat-count');
  network=host.querySelector('.chat-network');jump=host.querySelector('.chat-jump');earlier=host.querySelector('.chat-history');layer=host.querySelector('.chat-layer');
  input.addEventListener('input',refreshComposer);
  input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(!send.disabled)form.requestSubmit();}});
  form.addEventListener('submit',sendMessage);
  const viewport=feed.parentElement;
  viewport.addEventListener('scroll',()=>{
   if(atBottom()){unread=0;renderJump();}
   if(viewport.scrollTop<30&&earliest&&more&&!paging)void history();
  },{passive:true});
  input.addEventListener('input',()=>{input.style.height='auto';input.style.height=Math.min(110,input.scrollHeight+4)+'px';});
  feed.addEventListener('pointerdown',event=>{
   const row=event.target.closest('[data-message]');
   if(!row||event.target.closest('button')||event.button!==0)return;
   const start={x:event.clientX,y:event.clientY};
   clearTimeout(hold?.timer);
   hold={...start,timer:setTimeout(()=>openReportMenu(row),410)};
  });
  feed.addEventListener('pointermove',e=>{if(hold&&Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>8)stopHold();});
  for(const type of ['pointerup','pointercancel','pointerleave'])feed.addEventListener(type,stopHold);
  feed.addEventListener('contextmenu',e=>{const row=e.target.closest('[data-message]');if(row){e.preventDefault();openReportMenu(row);}});
 }
 function stopHold(){clearTimeout(hold?.timer);hold=null;}
 const atBottom=()=>!feed||feed.parentElement.scrollHeight-feed.parentElement.clientHeight-feed.parentElement.scrollTop<32;
 function bottom(animate=false){
  const box=feed.parentElement;
  box.scrollTo({top:box.scrollHeight,behavior:animate&&!getSettings().reducedMotion?'smooth':'instant'});
  unread=0;renderJump();
 }
 function renderJump(){
  if(!jump)return;
  jump.hidden=!unread;jump.textContent=localizedText('quality.newMessages',{count:unread});
 }
 function messageNode(m,entry=false){
  const mine=m.player?.id===user;
  const row=newNode('article','chat-message'+(mine?' self':'')+(m.channel==='system'?' announcement':'')+(entry?' chat-in':''));
  if(m.id)row.dataset.message=m.id;
  if(m.player){
   const player=m.player,portrait=newNode('button','chat-portrait');portrait.type='button';portrait.dataset.chat='player';portrait.dataset.player=player.id;
   portrait.setAttribute('aria-label',localizedText('glossary.profile')+' · '+player.name);
   portrait.dataset.userText='';
   const art=newNode('img');art.alt='';art.src=avatarPath(player.avatar);art.dataset.avatarPlayer=player.id;art.dataset.avatarSize=64;art.loading='lazy';portrait.append(art);row.append(portrait);
  }else if(m.channel==='system'){
   const art=newNode('img','chat-announcement');art.src='assets/network/notice.png';art.alt='';row.append(art);
  }
  const body=newNode('div','chat-message-body'),line=newNode('div','chat-message-meta');
  if(m.player){
   const link=newNode('button','chat-author',m.player.name);link.type='button';link.dataset.chat='player';link.dataset.player=m.player.id;
   link.dataset.userText='';link.dir='auto';line.append(link);if(m.player.official){setOfficial(line);row.classList.add('official-account');}
   line.append(newNode('span','',mine?localizedText('quality.mine'):m.player.progress?localizedText('battle.levelNumber',{n:m.player.progress}):''));
  }else if(m.channel==='system')line.append(newNode('strong','','官方公告'));
  if(m.time){
   const date=new Date(m.time),when=newNode('time','',date.toLocaleTimeString(currentLanguage(),{hour:'2-digit',minute:'2-digit'}));when.dateTime=date.toISOString();line.append(when);
  }
  const bubble=newNode('p','chat-bubble');
  if(m.channel==='system'&&m.title&&m.title!=='官方公告'){const title=newNode('strong','chat-notice-title',m.title);title.dataset.userText='';title.dir='auto';bubble.append(title);}
  if(m.channel==='system')bubble.append(newNode('span','',noticeText(m)));
  else paintMessage(bubble,m.text);
  bubble.dataset.userText='';bubble.dir='auto';
  const content=newNode('div','message-content');
  content.append(bubble);
  if(m.player&&m.id)content.insertAdjacentHTML('beforeend',messageAction('chat',m.id));
  body.append(line,content);row.append(body);
  return row;
 }
 function replaceFeed(list){
  if(!feed)return;
  feed.replaceChildren(...list.map(m=>messageNode(m)));
  placeholder.hidden=list.length>0;
  const key=channel==='system'?'ui.9d91a4137587':'quality.emptyChat';
  placeholder.innerHTML=scene(channel==='system'?'mail':'social')+'<span></span>';
  const caption=placeholder.lastElementChild;caption.dataset.i18n=key;caption.textContent=localizedText(key);
 }
 function showPins(items){
  const panel=drawer?.querySelector('.chat-pins');
  if(!panel)return;
  pinnedNotices=items;
  const key=JSON.stringify(items);
  panel.hidden=channel!=='system'||!items.length;
  if(key===pinsKey)return;
  pinsKey=key;
  panel.replaceChildren(...items.map(item=>{
   const node=newNode('p','',item.title?item.title+' · '+noticeText(item):noticeText(item));
   node.dataset.userText='';node.dir='auto';return node;
  }));
 }
 function applySystem(result){
  if(channel!=='system')return;
  if(result.pins)showPins(result.pins);
  const expired=messages.filter(m=>m.ends&&m.ends<=result.serverTime).map(m=>m.id);
  removeMessages([...(result.removed||[]),...expired]);
 }
 function removeMessages(removed){
  if(!removed.length)return;
  const ids=new Set(removed);
  for(const el of feed?.querySelectorAll('[data-message]')||[])if(ids.has(Number(el.dataset.message)))el.remove();
  messages=messages.filter(m=>!ids.has(m.id));
  if(placeholder)placeholder.hidden=messages.length>0;
  showPreview();
 }
 function applyInitial(result){
  messages=result.messages;cursor=messages.at(-1)?.id||0;earliest=messages[0]?.id||0;more=result.more;
  if(earlier)earlier.hidden=!earliest||!more;
  replaceFeed(messages);if(feed&&open)bottom();
  clock(result.serverTime,result.cooldown,result.restriction);applySystem(result);showPreview();
 }
 function appendIncoming(batch){
  const fresh=batch.filter(m=>m.id>cursor);
  if(!fresh.length)return;
  cursor=fresh.at(-1).id;
  if(open&&getSettings().chatSound!==false&&performance.now()-lastSound>=10000&&fresh.some(m=>m.player?.id!==user)){
   lastSound=performance.now();sfx('chat-arrival');
  }
  if(!open){messages=[...messages,...fresh].slice(-12);showPreview();return;}
  const follow=atBottom();
  if(!follow&&(unread||messages.length>=200)){unread+=fresh.length;renderJump();return;}
  messages.push(...fresh);
  const tail=document.createDocumentFragment();
  for(const m of fresh){
   feed.querySelector(`[data-transient="${m.id}"]`)?.remove();
   tail.append(messageNode(m,true));
  }
  feed.append(tail);placeholder.hidden=true;
  if(follow){
   while(messages.length>200){messages.shift();feed.firstElementChild?.remove();more=true;}
   earliest=messages[0]?.id||0;earlier.hidden=!more;bottom();
  }else{unread+=fresh.length;renderJump();}
 }
 function connectStream(){
  if(!open||stream||streamFailures>=2||document.hidden||typeof EventSource!=='function')return;
  const source=new EventSource('/api/chat/events?channel='+channel+'&after='+cursor);
  stream=source;
  const original=epoch;
  const bind=(name,fn)=>source.addEventListener(name,e=>{if(stream===source&&original===epoch)fn(e);});
  bind('connected',()=>{streamFailures=0;setConnection(true);});
  bind('batch',e=>{const data=JSON.parse(e.data);clock(data.serverTime);appendIncoming(data.messages);applySystem(data);});
  bind('removed',e=>removeMessages(JSON.parse(e.data)));
  bind('expired',()=>{stopStream();onSessionLost();});
  bind('banned',e=>{stopStream();onBan?.(JSON.parse(e.data));});
  bind('renew',()=>{stopStream();void refresh(false);});
  const failed=()=>{
   streamFailures++;stopStream();clearTimeout(poll);
   poll=setTimeout(()=>void refresh(false),1000+Math.floor(Math.random()*200));
  };
  bind('retry',failed);bind('error',failed);
 }
 async function refresh(initial=false){
  if(!user||document.hidden||!navigator.onLine||!open&&!onHome)return;
  if(inflight){clearTimeout(poll);poll=setTimeout(()=>void refresh(initial),350);return;}
  const requestEpoch=epoch,ch=open?channel:'world';inflight=true;
  const params=new URLSearchParams({channel:ch});
  if(!initial&&cursor)params.set('after',String(cursor));
  if(open&&ch==='world')params.set('status','1');
  let retryDelay=null;
  try{
   const result=await api('chat?'+params,undefined,{quiet:true});
   if(requestEpoch!==epoch)return;
   setConnection(true);delay=1400;
   if(initial||!cursor)applyInitial(result);
   else{clock(result.serverTime,result.cooldown,result.restriction);appendIncoming(result.messages);applySystem(result);}
   if(result.more&&params.has('after'))retryDelay=150;
   else if(open)connectStream();
  }catch(error){
   if(requestEpoch!==epoch)return;
   if(error.code==='unauthenticated'){onSessionLost();return;}
   setConnection(false);retryDelay=delay+Math.floor(Math.random()*350);delay=Math.min(delay*2,30000);
  }finally{
   inflight=false;
   if(requestEpoch===epoch&&user&&(open||onHome)){
    clearTimeout(poll);poll=setTimeout(()=>void refresh(),retryDelay??(document.hidden?18000:open&&stream?14000:open?1400:4500));
   }
  }
 }
 async function history(){
  if(paging||!earliest||!more||!connected)return;
  paging=true;
  const requestEpoch=epoch,box=feed.parentElement;
  try{
   const result=await api('chat?channel='+channel+'&before='+earliest,undefined,{quiet:true});
   if(requestEpoch!==epoch)return;
   const anchor=box.scrollHeight-box.scrollTop;
   const previous=result.messages.filter(m=>m.id<earliest);
   messages.unshift(...previous);feed.prepend(...previous.map(m=>messageNode(m)));
   earliest=messages[0]?.id||0;more=result.more;earlier.hidden=!more;
   box.scrollTop=box.scrollHeight-anchor;
   while(messages.length>235){messages.pop();feed.lastElementChild?.remove();unread++;}
   renderJump();
  }catch(error){notify(error.message,true);}finally{paging=false;}
 }
 function resetChannel(next){
  showPins([]);
  stopStream();streamFailures=0;epoch++;channel=next;cursor=0;earliest=0;unread=0;more=true;pending=null;sending=false;renderJump();
  messages=[];replaceFeed([]);
  if(form)form.hidden=next==='system';
  if(earlier)earlier.hidden=true;
  if(drawer)drawer.querySelectorAll('.chat-tabs button').forEach(item=>item.classList.toggle('active',item.dataset.chat===next));
  if(layer)layer.replaceChildren();
  clearTimeout(poll);void refresh(true);
 }
 function openChat(fromSettings=false){
  if(!user||!onHome&&!fromSettings)return;
  openFromSettings=fromSettings;
  clearTimeout(closeTimer);construct();host.hidden=false;open=true;host.classList.remove('chat-closing');
  resetChannel('world');sfx('open');
 }
 function closeChat(immediate=false){
  if(!open&&!immediate)return;
  stopStream();open=false;epoch++;stopHold();
  clearTimeout(closeTimer);clearTimeout(poll);
  if(layer)layer.replaceChildren();
  const close=()=>{host.hidden=true;host.classList.remove('chat-closing');};
  if(immediate)close();else{host.classList.add('chat-closing');closeTimer=setTimeout(close,150);}
  if(user&&onHome){cursor=0;poll=setTimeout(()=>void refresh(true),200);}
 }
 function clearUser(){
  closeChat(true);resumeSelf=false;cards.clear();epoch++;clearTimeout(poll);messages=[];cursor=0;earliest=0;pending=null;sending=false;cooldownAt=0;connected=false;
  if(input)input.value='';
  replaceFeed([]);showPreview();
 }
 function setView(who,isHome){
  const next=who?.accountId||null,changed=next!==user;
  const wasHome=onHome;onHome=isHome;
  if(changed){user=next;clearUser();}
  sync.hidden=!next;showPreview();
  if(next&&isHome&&resumeSelf){
   resumeSelf=false;open=true;host.hidden=false;host.classList.remove('chat-closing');
   clearTimeout(poll);void refresh(false);return;
  }
  if(!next||!isHome){clearTimeout(poll);poll=null;if(open)closeChat(true);return;}
  if(!open&&(changed||!wasHome||!poll)){clearTimeout(poll);void refresh(true);}
 
 }
 function error(message){
  const output=form.querySelector('.chat-error');output.textContent=message;output.hidden=!message;
  if(message)sfx('invalid');
 }
 async function sendMessage(event){
  event.preventDefault();
  if(send.disabled||sending||!user)return;
  const text=input.value.trim(),own=getAccount();
  const nonce=pending?.text===text?pending.nonce:crypto.randomUUID();
  const requestEpoch=epoch;
  error('');sending=true;
  const ghost=messageNode({channel:'world',text,player:{id:user,name:own.username,avatar:own.avatar,official:own.official}},true);
  ghost.classList.add('chat-pending');ghost.querySelector('.chat-bubble').append(newNode('span','chat-sending',' · 正在发送'));
  feed.append(ghost);bottom();refreshComposer();
  try{
   const result=await api('chat/send',{channel:'world',text,nonce},{quiet:true});
   if(requestEpoch!==epoch)return;
   if(feed.querySelector('[data-message="'+result.message.id+'"]'))ghost.remove();
   else{
    const confirmed=messageNode(result.message,true);
    confirmed.dataset.transient=result.message.id;confirmed.classList.add('chat-confirmed');
    ghost.replaceWith(confirmed);
   }
   pending=null;if(input.value.trim()===text)input.value='';
   // Let the cursor fetch any intervening messages before displaying the confirmed row.
   clock(result.serverTime,result.cooldown);sfx('chat-transmit');void refresh();
  }catch(e){
   if(requestEpoch!==epoch)return;
   ghost.classList.remove('chat-pending');ghost.classList.add('chat-rejected');
   ghost.querySelector('.chat-sending').textContent=' · '+e.message;
   setTimeout(()=>ghost.remove(),7000);
   pending=e.code==='network'?{text,nonce}:null;
   clock(e.serverTime,e.retryAt,e.restriction);error(e.message);
   if(e.code==='network'){setConnection(false);void refresh();}
   if(e.code==='unauthenticated')onSessionLost();
  }finally{if(requestEpoch===epoch){sending=false;refreshComposer();}}
 }
 function card(title){
  layer.innerHTML='<div class="chat-card-shade"></div><section class="chat-card panel" role="dialog" aria-label="'+title+'"><header><h3>'+title+'</h3>'+button('×','card-close','aria-label="关闭窗口"')+'</header><div class="chat-card-content"></div></section>';
  return layer.querySelector('.chat-card-content');
 }
 async function playerCard(id){
  const body=card('玩家名片');body.innerHTML='<div class="chat-card-skeleton" aria-label="正在加载资料"><i></i><i></i><i></i></div>';
  try{
   const saved=cards.get(id);
   const player=saved&&performance.now()-saved.at<18000?saved.data:await api('player/'+encodeURIComponent(id),undefined,{quiet:true});
   cards.set(id,{data:player,at:performance.now()});if(cards.size>40)cards.delete(cards.keys().next().value);
   if(!body.isConnected)return;
   body.replaceChildren();
   const title=newNode('div','chat-card-id');
   const art=newNode('img','profile-avatar');art.alt='';art.src=avatarPath(player.avatar);art.dataset.avatarPlayer=player.id;art.dataset.avatarSize=64;
   const name=newNode('div'),heading=newNode('h3','',player.name);heading.dataset.userText='';heading.dir='auto';name.append(heading,newNode('small','','UID '+player.id.toUpperCase()));
   name.insertAdjacentHTML('beforeend',button('复制 UID','copy-uid','data-player="'+id+'"'));
   title.append(art,name);body.append(title);body.insertAdjacentHTML('beforeend',publicHonors(player.wall));
   const data=newNode('div','chat-card-stats');
   if(player.battle){
    const {wins,losses,bosses}=player.battle,total=wins+losses;
    data.append(newNode('h4','','关卡战绩'),newNode('p','','最高通关：'+(player.progress?'第 '+player.progress+' 关':'尚未通关')+' · 已完成 '+player.progress+' 关'),
     newNode('p','','第一章节 '+player.progress+' / 100 · 开放关卡 '+player.progress+' / 100'),
     newNode('p','','胜利 '+wins+' · 失败 '+losses+' · 胜率 '+(total?Math.round(wins/total*100)+'%':'—')+' · 击败 Boss '+bosses));
   }
   if(Number.isInteger(player.skins)){
    const shelf=newNode('div','chat-gear');
    for(const [i,id] of player.equipped.entries()){
     if(!skinById[id])continue;
     const item=newNode('img');item.src=cosmeticAsset(id,true);item.alt=skinById[id].name;item.title=item.alt;item.style.animationDelay=(i*48)+'ms';shelf.append(item);
    }
    const meter=newNode('div','chat-meter'),bar=newNode('i');
    bar.style.setProperty('--collection',player.skins/2.5+'%');meter.append(bar);
    data.append(newNode('h4','','外观收藏'),newNode('p','','拥有 '+player.skins+' / 260 · 集齐系列 '+player.series+' / 20'),meter,shelf);
   }
   body.append(data);
   body.insertAdjacentHTML('beforeend',player.self?button('打开个人资料','own-profile'):button(player.blocked?'解除屏蔽':'屏蔽玩家','block-one','data-player="'+player.id+'" data-blocked="'+(!player.blocked)+'"')+
    button('举报玩家','report-form','data-player="'+player.id+'"'));
   sfx('chatCard');
  }catch(e){if(body.isConnected)body.textContent=e.message;}
 }
 function openReportMenu(row){
  const m=messages.find(m=>String(m.id)===row.dataset.message);
  if(!m?.player)return;
  const body=card(localizedText('chat209.actions'));sfx('message-menu');
  const d=drawer.getBoundingClientRect(),r=row.getBoundingClientRect();
  const panel=body.closest('.chat-card');panel.classList.add('chat-context');
  panel.style.setProperty('--context-top',Math.max(6,Math.min(drawer.clientHeight-300,r.bottom-d.top))+'px');
  body.insertAdjacentHTML('beforeend',button(localizedText('chat209.view'),'message-view','data-message-id="'+m.id+'"')+button('复制消息','copy-message','data-message-id="'+m.id+'"')+(m.player.id===user?'':button('查看名片','player','data-player="'+m.player.id+'"'))+
    (canManagePlayers(getAccount())?adminLink('管理该玩家','/players/'+m.player.id):'')+(canManageMessages(getAccount())?adminLink('处理该消息','/messages/'+m.id):'')+
    (m.player.id===user?'':button('屏蔽玩家','block-one','data-player="'+m.player.id+'" data-blocked="true"')+button('举报消息','report-form','data-message-id="'+m.id+'"')));
 }
 function reportForm(id,player){
  const body=card(id?'举报消息':'举报玩家');
  const m=messages.find(row=>String(row.id)===id);
  const target=m?.player?.name||cards.get(player)?.data.name||player;
  const identity=newNode('p','','被举报玩家：'),author=newNode('bdi','',target);
  author.dataset.userText='';author.translate=false;identity.append(author);body.append(identity);
  if(m){const evidence=newNode('p','chat-bubble');paintMessage(evidence,m.text);evidence.dataset.userText='';evidence.dir='auto';body.append(evidence);}
  body.insertAdjacentHTML('beforeend','<select aria-label="举报原因">'+(id?messageReasons.map(r=>'<option value="'+r+'">'+localizedText('chat209.reason.'+r)+'</option>'):reasons.map(r=>'<option>'+r+'</option>')).join('')+'</select><textarea maxlength="500" placeholder="补充说明（选填）" aria-label="补充说明"></textarea>'+
   button('提交举报','report',(id?'data-message-id="'+id+'"':'data-player="'+player+'"')+' class="primary"'));
 }
 async function blockList(){
  const body=card('屏蔽名单');body.textContent='正在载入…';
  try{
   const result=await api('blocks',undefined,{quiet:true});
   if(!body.isConnected)return;
   body.replaceChildren();
   if(!result.players.length){body.textContent='暂无已屏蔽玩家。';return;}
   for(const player of result.players){
    const line=newNode('div','chat-blocked-row'),art=newNode('img','chat-portrait');art.src=avatarPath(player.avatar);art.alt='';const name=newNode('span','',player.name);name.dataset.userText='';name.dir='auto';line.append(art,name);
    line.insertAdjacentHTML('beforeend',button('解除屏蔽','block-one','data-player="'+player.id+'" data-blocked="false"'));body.append(line);
   }
  }catch(e){if(body.isConnected)body.textContent=e.message;}
 }
 async function action(event){
  const target=event.target.closest('[data-chat]');
  if(!target||!user)return;
  const {chat:action,player,blocked,messageId}=target.dataset;
  if(action==='open'){openChat();return;}
  if(action==='close'){closeChat();sfx('close');return;}
  if(action==='card-close'){const node=layer.firstElementChild;layer.classList.add('chat-card-closing');setTimeout(()=>{if(node===layer.firstElementChild)layer.replaceChildren();layer.classList.remove('chat-card-closing');},140);return;}
  if(action==='world'||action==='system'){if(channel!==action){sfx('tab');resetChannel(action);}return;}
  if(action==='history'){void history();return;}
  if(action==='bottom'){
   const last=messages.at(-1)?.id||0;
   if(last<cursor)resetChannel(channel);else bottom(true);
   return;
  }
  if(action==='player'){sfx('click');if(player===user){resumeSelf=true;host.hidden=true;open=false;stopStream();clearTimeout(poll);poll=null;openProfile();}else if(openCommunityCard)openCommunityCard(player);else void playerCard(player);return;}
  if(action==='own-profile'){closeChat(true);openProfile();return;}
  if(action==='message-menu'){const row=target.closest('[data-message]');if(row)openReportMenu(row);return;}
  if(action==='report-form'){reportForm(messageId,player);return;}
  if(action==='message-view'){
   const m=messages.find(row=>String(row.id)===target.dataset.messageId);
   if(m){const box=card(localizedText('chat209.view')),bubble=newNode('p','chat-bubble');bubble.dataset.userText='';bubble.dir='auto';paintMessage(bubble,m.text);box.append(bubble,newNode('time','',new Date(m.time).toLocaleString(currentLanguage())));}
   return;
  }
  if(action==='copy-uid'||action==='copy-message'){
   const text=action==='copy-uid'?player.toUpperCase():messages.find(m=>String(m.id)===messageId)?.text;
   if(text)try{await navigator.clipboard.writeText(text);notify('已复制。');}catch{notify('当前浏览器无法访问剪贴板。',true);}
   return;
  }
  if(action==='appeal-form'){
   const body=card('禁言申诉');
   body.innerHTML='<textarea maxlength="500" aria-label="申诉理由"></textarea>'+button('提交申诉','appeal','data-penalty="'+target.dataset.penalty+'"');return;
  }
  if(action==='block-one'&&blocked==='true'){
   const body=card('确认屏蔽玩家');body.innerHTML='<p>屏蔽该玩家后，你将不再看到其世界聊天消息。</p>'+button('取消','card-close')+
    button('确认屏蔽','block-confirm','data-player="'+player+'" data-blocked="true"');return;
  }
  if(action==='emotes'){
   const body=card('像素表情');
   body.innerHTML='<div class="chat-emotes-grid">'+emotes.map((name,i)=>button('<img src="assets/network/emotes/'+(i+1)+'.png" alt="">','insert-emote','data-symbol="'+(i+1)+'" aria-label="'+name+'" class="pixel-emote"')).join('')+
    '</div><h4>安全快捷消息</h4><div class="chat-presets">'+presets.map((text,i)=>button(text,'insert-preset','data-symbol="'+i+'"')).join('')+'</div>';return;
  }
  if(action==='insert-emote'||action==='insert-preset'){
   const n=Number(target.dataset.symbol);
   input.value=action==='insert-emote'?(input.value+' [:'+n+':]').trim():presets[n];
   layer.replaceChildren();input.focus();refreshComposer();return;
  }
  if(action==='blocks'){void blockList();return;}
  if(!['block-one','block-confirm','report','appeal'].includes(action))return;
  const requestEpoch=epoch;target.disabled=true;
  try{
   if(action==='block-one'||action==='block-confirm'){
    await api('chat/block',{id:player,blocked:blocked==='true'},{quiet:true});
    if(requestEpoch===epoch){cards.delete(player);resetChannel(channel);if(openFromSettings)void blockList();notify(blocked==='true'?'已屏蔽该玩家。':'已解除屏蔽。');}
   }else if(action==='appeal'){
    await api('chat/appeal',{id:Number(target.dataset.penalty),detail:layer.querySelector('textarea').value},{quiet:true});
    if(requestEpoch===epoch){layer.replaceChildren();notify('申诉已提交。');}
   }else{
    await api('chat/report',{...(messageId?{id:Number(messageId)}:{player}),reason:layer.querySelector('select').value,detail:layer.querySelector('textarea').value},{quiet:true});
    if(requestEpoch===epoch){layer.replaceChildren();notify('举报已提交，感谢维护游戏交流环境。');sfx('chat-transmit');}
   }
  }catch(e){if(requestEpoch===epoch)notify(e.message,true);}
  finally{target.disabled=false;}
 }
 preview.addEventListener('click',action);host.addEventListener('click',action);
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&open){if(layer.childElementCount)layer.replaceChildren();else closeChat();}});
 const catchUp=()=>{if(user&&(open||onHome)&&!document.hidden){streamFailures=0;clearTimeout(poll);void refresh(false);}};
 window.addEventListener('online',catchUp);
 window.addEventListener('pagehide',()=>{stopStream();clearTimeout(poll);poll=null;});
 window.addEventListener('pageshow',event=>{if(event.persisted)catchUp();});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){stopStream();clearTimeout(poll);poll=null;}else catchUp();});
 window.addEventListener('offline',()=>{stopStream();changedConnection(false);});
 const visualChatViewport=()=>{
  host.style.setProperty('--chat-height',window.visualViewport.height+'px');
  host.style.setProperty('--chat-top',window.visualViewport.offsetTop+'px');
 };
 if(window.visualViewport){
  window.visualViewport.addEventListener('resize',visualChatViewport);
  window.visualViewport.addEventListener('scroll',visualChatViewport);
  visualChatViewport();
 }
 setInterval(()=>{if(open&&!document.hidden)refreshComposer();},160);
 return {setView,catchUp,openBlocks(){openChat(true);void blockList();}};
}
