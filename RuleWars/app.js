import {setPreview} from './screens/settings/instruments.js';
import {competitionUI} from './screens/arena/competition-screen.js';
import {monitorConnectivity} from './connectivity.js';
import {syncAvatarViews} from './avatar-sync.js';
import {gradeOf} from './evaluation.js';
import {mountProjection} from './screens/command/projection.js';
import {socialBadges} from './screens/honors/collection.js';
socialBadges();
import {entityName} from './game-text.js';
import {speedChoice,fullscreenButton} from './controls.js';
import {activeTuning,configuredLevel} from './balance-config.js';
import {gameConfig,gameConfigVersion} from './operational-config.js';
import {showBan} from './ban-view.js';
import {initFeedback} from './perf.js';
import {makeSocial} from './screens/social/desk.js';
import {createChat} from './screens/social/chat.js';
import {seededRandom} from './replay.js';
import {queueSettlement,removeSettlement,flushSettlements} from './sync-queue.js';
import * as accounts from './account-service.js';
import {accountUI} from './screens/profile/account-screen.js';
import {openGallery} from './screens/inventory/wardrobe.js';
import {preloadChest} from './screens/inventory/reveal-art.js';
import {collection,cosmeticAsset,cosmetics} from './cosmetics.js';
import {blocks,levels,initial,attributes} from './data.js';
import {startBattle,sprite,joystickArea,warmArena,enemyBuild} from './battle.js';
import {preparation,STATES} from './run-data.js';
import {buildStation} from './screens/pre-battle/editor.js';
import {bricks} from './program.js';
import {spotlight} from './spotlight.js';
import {resolveFinal,playEffect,unlock,primeAudio,sfx,music,volume,muteAudio,audioMuted} from './audio.js';
import {commandDeck,commandAccess} from './screens/command/deck.js';
import {campaignMap,currentSector} from './screens/campaign/route.js';
import {noticeText,setLanguage,currentLanguage,number,languagePreference,rememberLanguage,localizedSpan,localizedText} from './i18n.js';
import {levelTextKey,validLanguagePreference} from './locale-codes.js';
import {settingsView,updateLanguageOptions} from './screens/settings/screen.js';
import {makeTrial} from './screens/endless/challenge.js';

initFeedback({unlock,sfx});
if(typeof requestIdleCallback==='function')requestIdleCallback(primeAudio,{timeout:900});
const $=(s,root=document)=>root.querySelector(s);
const screen=$('#screen'),toast=$('#toast');
let currentBan=null,accountRevision=null;
let save=structuredClone(initial),account=null,accountEpoch=0,booting=true;
let preferenceWrites=Promise.resolve(),preferenceTimer,pendingPreferences={};
let homeEntered=false,savedLobby=null;
let gallery=null,page='home',session=null,station=null,engine=null,toastTimer=0,returnState=null;
let artworkWarmed=false;
let tutorial=0,guideTimer=0,trainingPreview=false,celebration=false;
const asset=(id,kind='block')=>'assets/'+kind+'-'+id+'.png';
const img=(id,kind='block')=>'<img src="'+asset(id,kind)+'" alt="">';
const ico=id=>img(id,'icon');
const button=(label,action,cls='',attrs='')=>'<button class="'+cls+'" data-action="'+action+'" '+attrs+'>'+label+'</button>';
const showCoins=()=>document.querySelectorAll('[data-coins]').forEach(el=>{
 const value=account?number(save.coins):'';
 if(el.textContent===value)return;
 const prior=el.textContent;el.textContent=value;
 if(prior&&value&&!save.settings.reducedMotion)el.animate?.([{transform:'translateY(4px)',opacity:.5},{transform:'none',opacity:1}],{duration:200,easing:'ease-out'});
});
const unseenSkins=()=>{const c=collection(save);return Object.keys(c.owned).filter(id=>!c.seen[id]).length;};
function freshHonors(data){
 if(account&&data.profile?.accountId===account.accountId&&data.revision>=accountRevision){updateAccount(data);auth.badgeView();}
}
let honorTimer;
function syncHonors(){
 if(account?.accountId==='local')return;
 clearTimeout(honorTimer);
 honorTimer=setTimeout(()=>{if(account)accounts.api('glory',{nonce:crypto.randomUUID()},{quiet:true}).then(freshHonors).catch(()=>{});},600);
}
window.addEventListener('rw-sync-honors',syncHonors);
window.addEventListener('rw-honors',e=>freshHonors(e.detail));
function updateAccount(data){
 if(account?.accountId===data.profile.accountId&&Number.isInteger(accountRevision)&&Number.isInteger(data.revision)&&data.revision<accountRevision)return;
 account=data.profile;save=data.save;accountRevision=data.revision??accountRevision;showCoins();
 updateChapterFooter();
 const badge=document.querySelector('[data-unseen-skins]');if(badge){const count=unseenSkins();badge.hidden=!count;badge.textContent=number(count);}
}
function updateSyncedAccount(data){
 const assets=gallery?[save.coins,account?.renameCards,JSON.stringify(save.cosmetics)]:null;
 updateAccount(data);
 if(assets&&(assets[0]!==save.coins||assets[1]!==account?.renameCards||assets[2]!==JSON.stringify(save.cosmetics)))
  window.dispatchEvent(new Event('rw-assets-refreshed'));
}
function updateChapterFooter(){
 const marker=$('[data-foot-progress]');
 if(!marker)return;
 marker.innerHTML=localizedSpan('chapter.001.title')+' · <bdi dir="ltr">'+number(save.progress)+' / '+number(100)+'</bdi>';
}
async function accountAction(operation){
 if(!account)throw new accounts.AccountError('请登录账户后继续游戏。','unauthenticated');
 const epoch=accountEpoch;
 try{
  const result=await operation();
  if(epoch===accountEpoch)updateAccount(result);
  return result;
 }catch(error){
  if(error.code==='unauthenticated'&&epoch===accountEpoch)await restoreAccount(false);
  throw error;
 }
}
const persist=patch=>{
 if(!account)return;
 Object.assign(pendingPreferences,patch);
 clearTimeout(preferenceTimer);
 const epoch=accountEpoch;
 preferenceTimer=setTimeout(()=>{
  const settings=pendingPreferences;pendingPreferences={};
  preferenceWrites=preferenceWrites.catch(()=>{}).then(()=>{
   if(epoch===accountEpoch)return accountAction(()=>accounts.saveSettings(settings));
  }).catch(()=>notify('浏览器存储不可用，本次会话仍可继续。'));
 },180);
};
let copied=null,fieldTrack='build';
const auth=accountUI({root:screen,modal:$('#modal-layer'),badge:$('#account-slot'),getData:()=>account?{profile:account,save}:null,
 activate:activateAccount,update:updateAccount,leave:leaveAccount,navigate:next=>trials.busy?trials.exit():menu(next),notify,communitySummary:()=>social.profileSummary(),showWorks:id=>social.load('community',{author:id})});
syncAvatarViews({viewer:()=>account?.accountId,onOwn:(review,avatar)=>{
 if(!account)return;
 const pending=['queued','checking','retry','review'].includes(review?.status);
 const own=pending?{kind:'custom',pending:true,url:'/api/avatar/'+account.accountId+'?pending=1&v='+review.id}:avatar;
 if(own)account={...account,avatar:own};
 auth.refreshAvatar(review);
}});

const chat=createChat({getAccount:()=>account,getSettings:()=>save.settings,openProfile:()=>menu('profile'),notify,
 onSessionLost:()=>void restoreAccount(false),onBan:accounts.signalBan,openCommunityCard:id=>social.showPlayer(id)});
const social=makeSocial({account:()=>account,settings:()=>save.settings,getState:()=>trials.busy?'trial':page==='combat'?'battle':page==='prep'?fieldTrack:page==='home'?'menu':'online',canOpen:()=>!session&&!trials.busy,notify,update:updateAccount,copyBuild:b=>{copied={owner:account.accountId,build:b};},openOwn:()=>menu('profile')});
const trials=makeTrial({root:screen,overlays:$('#modal-layer'),getSave:()=>save,getAccount:()=>account,showModes:()=>menu('modes'),showHome:()=>menu('home'),
 openRank:()=>social.load('rank',{type:'trial'}),notify,update:updateAccount,activity:state=>{social.updateContext(trials.busy?'trial':state);syncAccessStream();}});
const competition=competitionUI({root:screen,overlays:$('#modal-layer'),getAccount:()=>account,getSettings:()=>save.settings,exit:()=>menu('modes'),notify,update:updateAccount,setPlaying(active){document.body.classList.toggle('in-challenge',active);social.updateContext(active?'battle':'online');}});
function warmCommonArt(){
 if(artworkWarmed)return;
 artworkWarmed=true;
 const sources=[...Array.from({length:10},(_,i)=>'/RuleWars/assets/accounts/avatar-'+i+'.png'),
  ...cosmetics.slice(0,18).map(s=>cosmeticAsset(s.id,true))];
 const warm=()=>{
  for(const src of sources.splice(0,4)){
   const image=new Image();image.decoding='async';image.fetchPriority='low';image.src=src;
  }
  if(sources.length)setTimeout(warm,170);
  else void preloadChest();
 };
 setTimeout(warm,800);
}
function activateAccount(data){
 homeEntered=false;savedLobby=null;
 currentBan=null;clearTimeout(preferenceTimer);pendingPreferences={};pendingLanguage=null;accountEpoch++;auth.discard();updateAccount(data);
 booting=false;tutorial=save.tutorialComplete?0:1;trainingPreview=false;celebration=false;
 sessionStorage.removeItem('rule-wars-unlock');volume(save.settings);menu('home');
 applyAccountLanguage();
 if(account){
  warmCommonArt();void syncSettlements();void syncTransactions();syncHonors();
  const uid=account.accountId;
  void social.loadCopy().then(result=>{if(account?.accountId===uid&&result.build)copied={owner:uid,build:result.build};}).catch(()=>{});
 }
}
function leaveAccount(){
 copied=null;savedLobby=null;clearTimeout(preferenceTimer);pendingPreferences={};pendingLanguage=null;social.close();
 accountEpoch++;account=null;accountRevision=null;save=structuredClone(initial);booting=false;
 tutorial=0;trainingPreview=false;celebration=false;auth.discard();
 $('#modal-layer').replaceChildren();sessionStorage.removeItem('rule-wars-unlock');volume(save.settings);menu('home');
 applyAccountLanguage();
}
async function restoreAccount(initialVisit){
 const epoch=accountEpoch;
 try{
  const first=false,data={profile:{accountId:'local',username:'离线玩家',displayName:'离线玩家',nickname:'离线玩家',name:'离线玩家'},save:structuredClone(initial),revision:0};
  if(epoch!==accountEpoch)return;
  if(data){
   if(data.profile.accountId!==account?.accountId)activateAccount(data);
   else{const changed=accountRevision!==data.revision;updateSyncedAccount(data);applyAccountLanguage();if(changed&&page==='profile'&&!$('#modal-layer').firstChild)auth.profileView();}
  }else if(account||initialVisit){
   leaveAccount();
   if(first&&initialVisit){await setLanguage(languagePreference()).catch(()=>{});await auth.start();}
  }
 }catch(error){
  if(error.code==='banned')return;
  if(initialVisit){leaveAccount();notify('无法连接云端账户服务，请检查网络。',true);}
 }
}
window.addEventListener('rw-banned',event=>{
 if(currentBan?.id===event.detail.id)return;
 currentBan=event.detail;
 leaveAccount();
});
let accessInFlight=false,accessStream=null,accessConnected=false;
function syncAccessStream(){
 if(account?.accountId==='local')return;
 const shouldWatch=account&&(session||trials.busy)&&!document.hidden&&navigator.onLine&&typeof EventSource==='function';
 if(!shouldWatch){accessStream?.close();accessStream=null;accessConnected=false;return;}
 if(accessStream)return;
 const events=new EventSource('/api/access/events');accessStream=events;
 events.addEventListener('connected',()=>{if(accessStream===events)accessConnected=true;});
 events.addEventListener('banned',e=>{if(accessStream===events)accounts.signalBan(JSON.parse(e.data));});
 events.addEventListener('expired',()=>{if(accessStream===events)void restoreAccount(false);});
 events.onerror=()=>{if(accessStream===events){accessConnected=false;void checkAccess();}};
}
const checkAccess=async()=>{
 if(!account||document.hidden||accessInFlight||accessConnected||!navigator.onLine)return;
 if(page==='home')return; // Chat and social status already check access from the menu.
 accessInFlight=true;
 try{await accounts.readApi('access');}
 catch(error){if(error.code==='unauthenticated')void restoreAccount(false);}
 finally{accessInFlight=false;}
};
const accessTimer=setInterval(checkAccess,2500);
window.addEventListener('pagehide',event=>{
 if(!event.persisted)clearInterval(accessTimer);
 accessStream?.close();accessStream=null;accessConnected=false;
});
window.addEventListener('pageshow',event=>{if(event.persisted)syncAccessStream();});
document.addEventListener('visibilitychange',syncAccessStream);window.addEventListener('online',syncAccessStream);window.addEventListener('offline',syncAccessStream);
const editable='input:not([type=range]):not([type=checkbox]):not([type=button]),textarea';
let viewportKey='';
const fitProfile=()=>{
 const viewport=window.visualViewport,root=document.documentElement;
 const height=Math.min(root.clientHeight,viewport?.height??innerHeight);
 const width=Math.min(root.clientWidth,viewport?.width??innerWidth);
 const typing=!!viewport&&height<root.clientHeight*.73&&!!document.activeElement?.matches(editable);
 const key=[height,width,viewport?.offsetTop??0,viewport?.offsetLeft??0,typing].join('/');
 if(key===viewportKey)return;viewportKey=key;
 root.style.setProperty('--profile-height',Math.floor(height*.8)+'px');
 root.style.setProperty('--profile-screen-height',Math.floor(height)+'px');
 root.style.setProperty('--profile-screen-width',Math.floor(width)+'px');
 root.style.setProperty('--profile-top',(viewport?.offsetTop??0)+'px');
 root.style.setProperty('--profile-left',(viewport?.offsetLeft??0)+'px');
 root.classList.toggle('rw-keyboard-open',typing);
};
fitProfile();
document.addEventListener('focusin',e=>{if(e.target.matches(editable))fitProfile();});
document.addEventListener('focusout',e=>{if(e.target.matches(editable))requestAnimationFrame(fitProfile);});
window.visualViewport?.addEventListener('resize',fitProfile);window.visualViewport?.addEventListener('scroll',fitProfile);window.addEventListener('resize',fitProfile);
accounts.onAccountChange(kind=>{
 if(kind==='session')void restoreAccount(false);
 else if(kind==='data'&&account){
  const epoch=accountEpoch;
  accounts.getProfile().then(data=>{
   if(epoch!==accountEpoch)return;
   updateAccount(data);applyAccountLanguage();auth.badgeView();if(page==='profile'&&!$('#modal-layer').firstChild)auth.profileView();
  }).catch(error=>{if(error.code==='unauthenticated'&&epoch===accountEpoch)void restoreAccount(false);});
 }
});
const blueprint=()=>save.history?.at(-1)?.build||save.build;
function notify(text,error=false){toast.textContent=text;toast.classList.add('visible');toast.style.borderColor=error?'#ff8a78':'';clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('visible'),2200);}
function coins(from){
 if(from!==save.coins)showCoins();
}
function head(title,sub,back='home'){
 return '<section class="page-head"><div><h1>'+title+'</h1><p>'+sub+'</p></div><div class="head-right">'+button('×','close','square close','aria-label="关闭" data-back="'+back+'"')+'</div></section>';
}
let notices=[],noticeOwner=null;
const dismissed=new Set();
function showNotices(){
 const panel=$('#official-notice');
 if(!panel)return;
 const active=notices.find(n=>!dismissed.has(n.id+':'+(n.revision||0))&&(!n.ends||n.ends>accounts.serverNow()));
 panel.hidden=!active;if(!active)return;
 panel.querySelector('strong').textContent=active.kind==='emergency'?'紧急公告':active.kind==='update'?'版本更新公告':'官方公告';
 panel.querySelector('span').textContent=(active.title&&active.title!=='官方公告'?active.title+' · ':'')+noticeText(active);
 panel.querySelector('button').onclick=()=>{dismissed.add(active.id+':'+(active.revision||0));showNotices();};
}
function syncNotices(){
 if(account?.accountId==='local')return;
 if(!account||page!=='home'||document.hidden)return;
 const uid=account.accountId;
 if(noticeOwner!==uid){noticeOwner=uid;notices=[];dismissed.clear();}
 showNotices();
 void accounts.readApi('notices',12000).then(data=>{
  if(account?.accountId!==uid)return;
  notices=data.items;showNotices();
 },()=>{});
}
const noticeClock=setInterval(syncNotices,15000);
window.addEventListener('pagehide',event=>{if(!event.persisted)clearInterval(noticeClock);});
function lockedHome(){return commandAccess(booting);}
function home(){
 const build=blueprint();
 return commandDeck({build,stats:attributes(build),progress:save.progress,unseen:unseenSkins()});
}
const gradeBadge=(grade,compact=false)=>'<span class="eval-medal grade-'+grade+(compact?' mini':'')+'" aria-hidden="true"><img src="/RuleWars/assets/station/grade-'+grade+'.png" alt=""></span>';
function resultGrade(evaluation,personalBest){
 if(!evaluation)return '';
 const {grade,score,reference}=evaluation;
 const breakdown=[['victory',40],['health',25],['efficiency',20],['integrity',15]];
 return '<section class="battle-evaluation" aria-label="'+localizedText('evaluation.title')+'">'+
  gradeBadge(grade)+(grade==='S'?'<i class="eval-sparks" aria-hidden="true">'+Array.from({length:16},(_,i)=>'<i style="--ray:'+i+'"></i>').join('')+'</i>':'')+
  '<div class="eval-score"><strong>'+localizedSpan('evaluation.'+grade)+'</strong><b>'+localizedSpan('evaluation.points',{score})+'</b>'+
  (personalBest?'<small class="eval-record">'+localizedSpan('evaluation.newBest')+'</small>':'')+'</div>'+
  '<details class="eval-detail"><summary>'+localizedSpan('evaluation.breakdown')+'</summary>'+
  '<dl>'+breakdown.map(([key,max])=>'<div><dt>'+localizedSpan('evaluation.'+key)+'</dt><dd>'+number(evaluation[key])+' / '+number(max)+'</dd></div>').join('')+'</dl>'+
  '<small>'+localizedSpan('evaluation.reference',{seconds:reference})+'</small></details></section>';
}
let routeSector;
function levelMap(){
 return campaignMap({progress:save.progress,records:save.chapterScores},routeSector??currentSector(save.progress));
}
let settingCategory='general',pendingLanguage=null,languageChoice=0;
const playerLanguage=()=>languagePreference(account?save.settings.language:null);
function applyAccountLanguage(){
 if(pendingLanguage)return;
 void setLanguage(playerLanguage()).then(applied=>{
  if(applied&&page==='settings'&&settingCategory==='language')updateLanguageMode();
 }).catch(()=>{});
}
function settings(){
 return settingsView(save.settings,settingCategory,!!account,pendingLanguage??playerLanguage());
}
function updateLanguageMode(){
 const toggle=$('#language-auto');
 if(toggle)toggle.checked=(pendingLanguage??playerLanguage())==='auto';
}
async function selectLanguage(preference){
 if(!validLanguagePreference(preference))return;
 const ticket=++languageChoice;
 const epoch=accountEpoch;
 pendingLanguage=preference;
 const status=$('[data-language-status]');
 if(status){status.textContent='正在加载语言包…';status.hidden=false;}
 let loaded=false;
 try{
  loaded=await setLanguage(preference);
  if(!loaded||ticket!==languageChoice||epoch!==accountEpoch)return;
  sfx('lobby-language');
  if(!account){rememberLanguage(preference);return;}
  const write=preferenceWrites.catch(()=>{}).then(()=>epoch===accountEpoch?accounts.saveSettings({language:preference}):null);
  preferenceWrites=write;
  const result=await write;
  if(result&&ticket===languageChoice&&epoch===accountEpoch)updateAccount(result);
 }catch{
  if(ticket===languageChoice&&epoch===accountEpoch){
   notify(loaded?localizedText('settings.languageSyncError'):'无法加载语言包，请重试。',true);
   if(loaded)save.settings.language=preference;
  }
 }finally{
  if(ticket===languageChoice&&epoch===accountEpoch){
   pendingLanguage=null;updateLanguageMode();
   const status=$('[data-language-status]');if(status)status.hidden=true;
  }
 }
}
function renderSettingsBody(){
 const old=$('.settings-window',screen);
 const scroll=old?.querySelector('.settings-body')?.scrollTop??0;
 const query=old?.querySelector('[data-language-query]')?.value||'';
 if(old){
  old.outerHTML=settings();const content=$('.settings-body',screen);
  if(query&&settingCategory==='language'){
   const input=$('[data-language-query]',content);input.value=query;updateLanguageOptions(content,query);
  }
  if(content)content.scrollTop=scroll;
 }
}
let stopPreview;
function stopHomePreview(){stopPreview?.();stopPreview=null;}
function animateHome(){
 stopHomePreview();
 const chat=$('#world-chat');
 stopPreview=mountProjection({
  root:screen,items:blueprint(),parts:collection(save).equipped,preferences:()=>save.settings,
  covered:()=>document.body.classList.contains('social-open')||!chat.hidden||!!modalLayer.firstChild
 });
}
function history(){
 const latest=save.history?.at(-1);
 return head('历史结构','只读战斗记录')+'<section class="panel history-panel"><div class="preview"><canvas id="preview" width="240" height="108"></canvas></div>'+
  (latest?'<div class="statlist"><span>关卡<b>'+localizedSpan(levelTextKey(latest.level,'name'))+'</b></span><span>方块<b>'+latest.build.length+'</b></span><span>结果<b>'+(latest.win?'胜利':'失败')+'</b></span></div>':'<p class="hint">展示保留的蓝图。完成战斗后会记录本次出击的结构。</p>')+'</section>';
}
function menu(next){
 if(account&&page==='home'&&['settings','inventory','vault'].includes(next)&&screen.querySelector('.command-deck')){
  const children=document.createDocumentFragment();
  children.append(...screen.childNodes);
  savedLobby={children,language:currentLanguage(),build:JSON.stringify(blueprint()),progress:save.progress,skins:JSON.stringify(collection(save).equipped)};
 }else if(next!=='home'&&next!=='settings')savedLobby=null;
 if(!account&&!['home','settings'].includes(next))next='home';
 auth.closeDropdown();
 trials.reset();competition.stop();
 document.body.classList.toggle('signed-out',!account);
 document.body.classList.toggle('account-home',next==='home'&&!!account);
 chat.setView(account,next==='home'&&!booting);
 auth.badgeView();
 gallery?.();gallery=null;
 engine?.dispose();engine=null;station?.dispose();station=null;session=null;returnState=null;syncAccessStream();
 stopHomePreview();testOpen=false;page=next;social.updateContext(next==='home'?'menu':'online');
 document.body.classList.toggle('in-challenge',false);
 if(next==='vault'||next==='inventory'){
  if(next==='vault')void accounts.refreshConfig().catch(()=>{});
  gallery=openGallery({root:screen,modal:modalLayer,mode:next,getSave:()=>save,markSeen:id=>accountAction(()=>accounts.markSkinSeen(id)),drawLoot:(kind,price)=>accountAction(()=>accounts.purchaseLootBox(kind,price)),pendingLootKind:accounts.pendingLootKind,equip:(id,attach)=>accountAction(()=>accounts.equipCosmetic(id,attach)),back:()=>menu('home'),notify,getProfile:()=>account,onRename:()=>{menu('profile');auth.renameView();}});
  screen.querySelector('.gallery-page')?.classList.add('page-'+next);
  music('shop');paintGuide();return;
 }
 if(next==='profile'){auth.profileView();music('home');paintGuide();return;}
 if(next==='modes'){trials.modes();music('home');paintGuide();return;}
 if(next==='arena'||next==='arena-history'){void competition.open(next==='arena-history');return;}
 const content={home,levels:levelMap,settings,history};
 if(next==='home'&&account&&savedLobby?.language===currentLanguage()&&savedLobby.progress===save.progress&&savedLobby.build===JSON.stringify(blueprint())&&savedLobby.skins===JSON.stringify(collection(save).equipped)){
  screen.replaceChildren(savedLobby.children);
  updateAccount({profile:account,save,revision:accountRevision});
 }else screen.innerHTML=next==='home'?(account?home():lockedHome()):'<div class="page page-'+next+'">'+content[next]()+'</div>';
 if(next==='home')savedLobby=null;
 if(next==='home'&&account){screen.classList.remove('lobby-intro','lobby-return');screen.classList.add(homeEntered?'lobby-return':'lobby-intro');homeEntered=true;}else screen.classList.remove('lobby-intro','lobby-return');
 document.body.classList.toggle('rw-low-motion',!!save.settings.reducedMotion);
 if(next==='home'&&currentBan){
  showBan(screen,currentBan,()=>{currentBan=null;leaveAccount();});music('');paintGuide();return;
 }
 if(next==='home'||next==='history')animateHome();
 if(next==='settings')setPreview(screen,save.settings);
 if(next==='home'&&account)syncNotices();
 if(next==='levels'){screen.scrollTop=0;sessionStorage.removeItem('rule-wars-unlock');void accounts.refreshConfig().catch(()=>{});}
 music(next==='levels'?'chart':'home');paintGuide();
}
function enter(level){
 if(!account||!accounts.sessionIsActive()){void restoreAccount(false);return;}
 gallery?.();gallery=null;
 engine?.dispose();engine=null;station?.dispose();returnState=null;
 const version=gameConfigVersion();level=configuredLevel(level,activeTuning(level.number,gameConfig()));
 session=preparation(level);session.configVersion=version;session.chapterBest=save.chapterScores?.[level.number];warmArena(session.build,enemyBuild(level),collection(save).equipped,null,level);page='prep';fieldTrack='build';syncAccessStream();social.updateContext('build');chat.setView(account,false);document.body.classList.add('in-challenge');
 station=buildStation({root:screen,state:session,notify,step:()=>tutorial,advance,preview:openTest,confirm:confirmBattle,exit:confirmExit,track:n=>{music(n);const next=n==='code'?'program':'build';if(fieldTrack!==next){fieldTrack=next;social.updateContext(next);}},paintGuide,skins:collection(save).equipped,blueprints:[...(copied?.owner===account.accountId?[{...copied.build.config,level:copied.build.level,win:true,title:copied.build.title}]:[]),...(save.history||[]).filter(r=>r.win).slice().reverse()]});
 music('build');station.render();
}
function advance(next){
 if(next===15&&tutorial===15)trainingPreview=true;
 tutorial=next;sfx('tutorial');paintGuide();
}
const guide=$('#tutorial');
const modalLayer=$('#modal-layer');
function guideTarget(){
 const f=(a,id)=>'[data-field="'+a+'"]'+(id?'[data-id="'+id+'"]':'');
 const a=(action,id)=>'[data-action="'+action+'"]'+(id?'[data-id="'+id+'"]':'');
 const entries={
 1:[a('levels'),'欢迎来到规则战争！点击这里开始第一场战斗。'],
 2:[a('select-level','1'),'每100关为一个章节，现在挑战第一关吧！'],
 3:['#field-points','每一关都有固定规则分，这是你本次建造的全部预算。'],
 4:[f('tab','shop'),'打开方块商店，选购本关的部件。'],
 5:[f('buy-part','plain'),'花费15规则分，购买一个普通方块。'],
 6:[f('tab','work'),'前往方块工坊，将方块连接到结构。'],
 7:['.assembly-grid .legal','将库存中的普通方块拖到高亮空格，也可以点击该空格。','.field-stash [data-field="pick-part"]'],
 8:[screen.querySelector(f('buy-brick','split'))?f('buy-brick','split'):screen.querySelector(f('category','规则积木'))?f('category','规则积木'):f('tab','shop'),'在规则积木分类中花费30规则分购买分裂。规则可以改变武器的攻击方式。'],
 9:[f('tab','code'),'像拼积木一样，创造自己的战斗程序。'],
 10:[screen.querySelector('.brick-library .event-brick.selected')?f('board-place'):f('pick-event','hit'),'把「当攻击命中敌人时」拖到编程画布，也可以先选中再放置。',f('board-place')],
 11:[screen.querySelector('.brick-library .scratch.selected')?'.program-stack .brick-slot':'.brick-library [data-field="pick-brick"]','把分裂积木接在命中事件下方。','.brick-library [data-field="pick-brick"]','.program-stack .brick-slot'],
 12:[f('upgrade','value'),'花费15规则分解锁并设置为3颗分裂弹。'],
 13:[f('test','program'),'运行训练场，观察程序实际产生三颗分裂弹。'],
 14:[a('close-test'),'测试已观测到分裂。返回准备界面。'],
 15:[screen.querySelector(f('save-code'))&&!trainingPreview?f('save-code'):f('confirm'),'你的战斗结构已经准备完成。保存程序，然后开始战斗。'],
 16:[a('start-combat'),'确认开战后，结构、程序和预算都会锁定。'],
 17:['#move-guide','拖动摇杆控制移动。电脑也可以使用 WASD 或方向键。'],
 18:['#weapon-state','所有武器会自动瞄准并攻击，你只需要移动和躲避。'],
 20:[a('next'),'恭喜你完成第一关！现在你可以自由创造自己的战斗方式。']
 };
 return entries[tutorial];
}
function readGuide(){
 if(!account||page==='modes')return null;
 if(returnState==='exit'||testOpen&&tutorial===13)return null;
 const meta=guideTarget();
 if(!meta)return null;
 let target=document.querySelector(meta[0]),source=null,logical=null;
 if(tutorial===7)source=screen.querySelector('.field-stash [data-field="pick-part"]');
 if(tutorial===10){
  source=screen.querySelector('.brick-library [data-id="hit"]');
  target=screen.querySelector('[data-field="board-place"]');
 }
 if(tutorial===11){
  source=screen.querySelector('.brick-library [data-field="pick-brick"]');
  target=screen.querySelector('.program-stack .brick-slot');
 }
 if(tutorial===17){target=screen.querySelector('#arena');logical=joystickArea(target);}
 if(!target||tutorial===14&&!modalLayer.firstChild)return null;
 guide.dataset.step=tutorial;
 return {target,source,logical,message:meta[1]};
}
const highlight=spotlight(guide,readGuide);
let timerStep=0,testOpen=false;
function paintGuide(){
 if(timerStep!==tutorial){
  clearTimeout(guideTimer);timerStep=tutorial;
  if(tutorial===3)guideTimer=setTimeout(()=>{if(tutorial===3)advance(4);},1750);
 }
 highlight.update();
}
function allowed(el){
 if(!tutorial||[3,14,17,18,19,20].includes(tutorial)||returnState==='exit')return true;
 const meta=guideTarget();
 if(!meta)return true;
 if(el.matches('[data-field="exit"]'))return true;
 if(tutorial===10&&el.matches('[data-field="board-place"]'))return true;
 if(tutorial===7&&el.matches('[data-field="cell"]'))return el.classList.contains('legal');
 return meta.some((selector,i)=>i!==1&&selector&&el.matches(selector));
}
function modal(title,content,buttons){
 modalLayer.innerHTML='<div class="modal-veil"><section class="panel modal-box" role="dialog" aria-modal="true"><h2>'+title+'</h2>'+content+'<div class="actions">'+buttons+'</div></section></div>';
 paintGuide();
}
const closeModal=()=>{
 const last=modalLayer.firstElementChild;
 modalLayer.replaceChildren();
 if(last&&!save.settings.reducedMotion&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  last.classList.add('closing-veil');last.inert=true;last.setAttribute('aria-hidden','true');
  document.body.append(last);
  last.animate([{opacity:1},{opacity:0,transform:'scale(.985)'}],{duration:130}).finished.then(()=>last.remove(),()=>last.remove());
 }
 paintGuide();
};
function confirmBattle(){
 if(session?.status!==STATES.PREPARATION)return;
 if(tutorial===15)advance(16);
 modal('准备开始战斗？','<p>正式战斗开始后，将无法购买方块、修改结构或调整规则。</p>'+(session.points?'<p class="unspent">你还有 '+session.points+' 规则分未使用，开战后将无法继续使用。</p>':''),button('继续准备','cancel-confirm')+button('确认开战','start-combat','primary'));
}
function confirmExit(destination='home'){
 if(session?.resolving&&![STATES.VICTORY,STATES.DEFEAT].includes(session.status))return;
 if(!session||[STATES.VICTORY,STATES.DEFEAT].includes(session.status)){menu(destination);return;}
 const previous=session.status,previousHTML=modalLayer.innerHTML;
 if(previous===STATES.COMBAT){session.status=STATES.PAUSED;engine?.pause(true);}
 else if(previous===STATES.TESTING)engine?.pause(true);
 returnState='exit';guide.hidden=true;
 modal('确定退出当前关卡？','<div class="exit-warning"><p><b class="warning-pixel">!</b> 退出后，本次关卡的规则分、购买的方块、规则积木、编程配置及战斗进度将全部丢失。本次挑战不会保存。</p><p>已保存的金币和历史通关记录不会受到影响。</p></div>',button('取消退出','cancel-exit','primary')+button('确认退出','exit-run','danger','data-dest="'+destination+'"'));
 session.cancelExit=()=>{
  session.status=previous;
  modalLayer.innerHTML=previousHTML;
  if(previous===STATES.COMBAT||previous===STATES.TESTING)engine?.pause(false);
  paintGuide();
 };
}
function openTest(kind){
 if(!account)return;
 if(session?.status!==STATES.PREPARATION)return;
 const config=session.snapshot();if(!config)return;
 session.status=STATES.TESTING;
 music('code');sfx('test');
 const teaching=tutorial===13;
 if(teaching)config.program.forEach(g=>g.body.forEach(b=>{if(b.id==='split')b.chance=100;}));
 const timeline=nodes=>nodes.flatMap(n=>[n,...['body','otherwise','a','b','c'].flatMap(k=>timeline(n[k]||[]))]);
 const demo=teaching?'<p class="hint">教学演示保证触发一次。正式战斗仍使用已配置的30%概率。</p>':'<p class="hint">使用独立的模拟战场运行当前结构与程序。</p>';
 modalLayer.innerHTML='<div class="modal-veil"><section class="panel test-box" role="dialog"><h2>'+ (kind==='program'?'程序测试':'结构测试')+'</h2>'+demo+
  '<canvas width="640" height="360" id="test-arena"></canvas><div class="test-log"><b>执行记录</b><span id="trace-status">等待事件</span><strong id="trace-split"></strong></div><div class="test-bricks">'+config.program.flatMap(g=>timeline(g.body).map(n=>'<span data-trace="'+n.uid+'">'+entityName('rule',n.id)+'</span>')).join('')+'</div><div class="actions">'+speedChoice()+button('结束测试','close-test','primary')+'</div></section></div>';
 const status=$('#trace-status'),simulation=session;
 testOpen=true;highlight.hide();
 engine=startBattle($('#test-arena'),levels[0],config.build,config.program,{
  preview:true,settings:save.settings,skins:collection(save).equipped,wallPreview:config.program.some(g=>g.event==='wall'),quality:save.settings.quality,hud(){},
  event(event,data){
   if(session!==simulation||session.status!==STATES.TESTING)return;
   if(event==='execute'){
    const target=modalLayer.querySelector('[data-trace="'+data.uid+'"]');
    if(target){
     target.classList.remove('executing','chance-missed');
     target.classList.add(data.outcome==='missed'?'chance-missed':'executing');
    }
    status.textContent=entityName('rule',data.id)+(data.outcome==='missed'?' · 概率未触发':bricks[data.id].unit?' · '+data.value+bricks[data.id].unit:'');
   }
   if(event==='split'){$('#trace-split').textContent='已生成 '+data+' 颗分裂弹';if(teaching&&tutorial===13)advance(14);}
  },
  result(){status.textContent='模拟结束。关闭后返回准备界面。';}
 });
}
function closeTest(){
 if(session?.status!==STATES.TESTING)return;
 if(tutorial===13){notify('测试已结束，可以重新测试分裂。');}
 engine?.dispose();engine=null;testOpen=false;session.status=STATES.PREPARATION;
 if(tutorial===14)advance(15);
 closeModal();music('code');station.render();
}
const timeText=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t)%60).padStart(2,'0');
async function launch(){
 if(!account||!accounts.sessionIsActive()){void restoreAccount(false);return;}
 if(session?.status!==STATES.PREPARATION)return;
 const current=session;
 const draft=session.snapshot();if(!draft||current.starting)return;
 const wantedTutorial=tutorial===16;
 current.starting=true;
 const startControl=modalLayer.querySelector('[data-action="start-combat"]');
 if(startControl){startControl.disabled=true;startControl.textContent='正在连接云端…';}
 let challenge;
 try{challenge=await accounts.startChallenge(current.level.number,draft,wantedTutorial,current.configVersion);}
 catch(error){
  if(error.status===409){accounts.clearReadCache('runtime');void accounts.refreshConfig().catch(()=>{});}
  if(current===session){notify(error.message,true);if(startControl){startControl.disabled=false;startControl.textContent='确认开战';}}
  return;
 }finally{current.starting=false;}
 if(current!==session||!account||current.status!==STATES.PREPARATION||!startControl?.isConnected)return;
 const {config,guided}=challenge;
 current.cloud={id:challenge.id,ticks:0,inputs:[],owner:account.accountId};
 current.foughtBuild=config.build;
 session.status=STATES.COMBAT;social.updateContext('battle');session.started=true;session.seconds=0;station?.dispose();station=null;page='combat';
 closeModal();
 if(guided)advance(17);
 const l=configuredLevel(levels[session.level.number-1],challenge.tuning);
 screen.innerHTML='<div class="battle-wrap page"><header class="battle-hud"><div><strong>玩家核心 <span id="player-hp"></span></strong><div class="bar"><i class="trail"></i><i id="player-bar"></i></div></div>'+
 '<div class="battle-time"><strong>'+localizedSpan(levelTextKey(l.number,'name'))+'</strong><b id="time">00:00</b></div><div><strong>敌方核心 <span id="enemy-hp"></span></strong><div class="bar enemybar"><i class="trail"></i><i id="enemy-bar"></i></div></div>'+button('Ⅱ','pause','square','aria-label="暂停"')+'</header>'+
 '<div class="arena-shell"><div id="rule-chain" class="rule-chain" hidden></div><canvas id="arena" width="640" height="360" aria-label="竞技场"></canvas><div id="move-guide" aria-hidden="true"></div>'+
 (l.boss&&l.palette?'<div class="chapter-boss-cue" role="status" hidden><strong data-boss-title></strong><span data-boss-detail></span></div>':'')+'</div>'+
 '<div class="battle-bottom"><span id="rule-state"></span><span id="weapon-state">武器自动攻击</span><span id="energy"></span></div></div>';
 const health=['player','enemy'].map(id=>({value:$('#'+id+'-hp'),bar:$('#'+id+'-bar'),trail:$('#'+id+'-bar').previousElementSibling}));
 const clock=$('#time'),energy=$('#energy'),weapon=$('#weapon-state'),rules=$('#rule-state');
 const cue=$('.chapter-boss-cue');
 const bossKey='boss.'+String(l.number).padStart(3,'0');
 function bossCue(title,detail,duration){
  if(!cue)return;
  cue.querySelector('[data-boss-title]').dataset.i18n=title;
  cue.querySelector('[data-boss-detail]').dataset.i18n=detail;
  cue.hidden=false;
  for(const animation of cue.getAnimations())animation.cancel();
  const animation=cue.animate([{opacity:1},{opacity:1,offset:.82},{opacity:0}],{duration});
  animation.finished.then(()=>cue.hidden=true,()=>{});
 }

 const weaponMeters=Array.from({length:5},()=>{
  const node=document.createElement('span'),icon=document.createElement('img'),cooldown=document.createElement('small');
  node.className='weapon-meter';node.hidden=true;icon.alt='';node.append(icon,cooldown);
  return {node,icon,cooldown,id:null};
 });
 const auto=document.createElement('b');auto.textContent='自动攻击';
 weapon.replaceChildren(auto,...weaponMeters.map(m=>m.node));
 const setText=(node,value)=>{if(node.textContent!==value)node.textContent=value;};
 const ruleIds=[...new Set(config.program.flatMap(g=>{
  const walk=ns=>ns.flatMap(n=>[n.id,...walk(n.body),...walk(n.otherwise)]);
  return walk(g.body);
 }))];
 rules.innerHTML=ruleIds.map(id=>'<img data-rule="'+id+'" src="'+asset(id,'icon')+'" alt="'+entityName('rule',id)+'">').join('');
 const ruleLamps=[...rules.querySelectorAll('img')];
 let stamp='',firstTip=0;
 const repeat=l.number===100&&(save.progress>=100||sessionStorage.getItem('rw-final-intro'));
 if(l.number===100)sessionStorage.setItem('rw-final-intro','1');
 engine=startBattle($('#arena'),l,config.build,config.program,{
  opening:l.boss?(repeat?'short':'full'):false,
  tutorial:guided,random:seededRandom(challenge.seed),
  capture(tick,x,y){
   const log=current.cloud;
   if(tick>=challenge.maxTicks){if(!current.timeLimit){current.timeLimit=true;setTimeout(()=>{if(session===current)confirmExit();},0);}return;}
   log.ticks=tick+1;const prev=log.inputs.at(-1);
   if(!prev||prev[1]!==x||prev[2]!==y)log.inputs.push([tick,x,y]);
  },
  skins:{...collection(save).equipped},quality:save.settings.quality,settings:save.settings,pause:togglePause,
  event(event,data){
   if(event==='world-phase')bossCue(bossKey+'.name','world.phase'+data.phase,1300);
   if(event==='chapter-boss-phase'&&(l.number!==100||l.runtime?.chapter?.finale))bossCue(bossKey+'.name',bossKey+'.phase'+data.phase,1400);
   if(event==='chapter-boss-skill'){
    const skill=bossKey+'.skill.'+data.kind;
    bossCue(skill+'.name',skill+'.warning',Math.max(900,data.lead*1000+180));
   }
   if(event==='rule-chain'){
    const line=$('#rule-chain');
    if(line){
     line.innerHTML=data.map(id=>ico(id)+'<span>'+entityName('rule',id)+'</span>').join('<b>→</b>');
     line.hidden=false;
     for(const old of line.getAnimations())old.cancel();
     line.animate([{opacity:1},{opacity:1,offset:.7},{opacity:0}],{duration:1100}).finished.then(()=>line.hidden=true,()=>{});
    }
   }
   if(event==='resolved'){session.resolving=true;return;}
   if(event==='moved'&&tutorial===17){firstTip=performance.now();advance(18);}
   if(event==='auto-attack'&&tutorial===18)setTimeout(()=>{if(page==='combat'&&tutorial===18)advance(19);},Math.max(220,1100-(performance.now()-firstTip)));
  },
  hud(info){
   session.seconds=info.time;
   const key=Math.floor(info.time*12)+':'+Math.ceil(info.player.hp)+':'+Math.ceil(info.enemy.hp);if(key===stamp)return;stamp=key;
   [info.player,info.enemy].forEach((core,i)=>{
    const h=health[i],width=core.hp/core.max*100+'%';
    setText(h.value,Math.ceil(core.hp)+' / '+Math.ceil(core.max));
    if(h.width!==width){h.width=width;h.bar.style.width=width;h.trail.style.width=width;}
   });
   setText(clock,timeText(info.time)+(l.boss?l.palette?' · '+localizedText('battle.chapterPhase',{n:number(info.phase)}):' · 阶段 '+info.phase:''));
   setText(energy,'能量 '+Math.floor(info.energy)+'%');
   weaponMeters.forEach((h,i)=>{
    const b=info.modules[i];h.node.hidden=!b;
    if(!b)return;
    if(h.id!==b.id){h.id=b.id;h.node.title=blocks[b.id].name;h.icon.src=asset(b.id);}
    h.node.classList.toggle('locked-on',!!b.inRange);h.node.classList.toggle('cooling',b.cool>0);
    h.cooldown.hidden=b.cool<=0;if(b.cool>0)setText(h.cooldown,b.cool.toFixed(1));
   });
   for(const lamp of ruleLamps)lamp.classList.toggle('rule-hot',(info.hot[lamp.dataset.rule]||0)>info.time);
  },
  result:r=>showResult(r,guided)
 });
 paintGuide();
}
function syncSettlements(){
 const uid=account?.accountId;
 if(!uid)return;
 return flushSettlements(uid,()=>account?.accountId===uid,data=>{
  updateAccount(data);
  if(page==='home'&&save.tutorialComplete&&tutorial!==20){tutorial=0;paintGuide();}
  if(data.reward)notify('云端结算到账：+'+data.reward+' 金币。');
 },error=>notify(error.message,true));
}
async function syncTransactions(){
 const uid=account?.accountId;
 if(!uid)return;
 const receipts=await accounts.recoverTransactions().catch(()=>[]);
 const newest=receipts.reduce((latest,receipt)=>!latest||receipt.revision>=latest.revision?receipt:latest,null);
 if(newest&&uid===account?.accountId&&uid===newest.profile.accountId){
  updateSyncedAccount(newest);auth.badgeView();
  if(page==='profile'&&!modalLayer.firstChild)auth.profileView();
  notify(localizedText('net210.recovered'));
 }
}
monitorConnectivity({onStatus:async(data,resumed)=>{
 const previous=account?.accountId,epoch=accountEpoch;
 if(resumed||data.session!==previous&&Boolean(data.session||previous)){
  await restoreAccount(false);
  if(account){
   void syncTransactions();
   social.updateContext(trials.busy?'trial':page==='combat'?'battle':page==='prep'?fieldTrack:'menu');
   chat.catchUp?.();
   void syncSettlements();
  }
  return;
 }
 if(account&&Number.isInteger(data.revision)&&data.revision!==accountRevision){
  accounts.clearReadCache('profile');
  const fresh=await accounts.readApi('profile?after='+accountRevision).catch(()=>null);
  if(fresh?.profile&&epoch===accountEpoch&&previous===fresh.profile.accountId){
   updateSyncedAccount(fresh);auth.badgeView();
   if(page==='profile'&&!$('#modal-layer').firstChild)auth.profileView();
  }
 }
},onRetry:()=>chat.catchUp?.()});
const settleTimer=setInterval(()=>{if(account&&navigator.onLine)void syncSettlements();},15000);
window.addEventListener('pagehide',event=>{if(!event.persisted)clearInterval(settleTimer);});
async function showResult(local,guided){
 if(!account||!session||![STATES.COMBAT,STATES.PAUSED].includes(session.status))return;
 const current=session,l=current.level,{owner,id,ticks,inputs}=current.cloud;
 current.status=local.win?STATES.VICTORY:STATES.DEFEAT;
 let reward=0,confirmed=false,pending=false,r=local,evaluation=null,personalBest=false;
 const oldCoins=save.coins;
 if(local.win&&l.number===100)resolveFinal();
 const endingScene=local.win&&l.boss?engine?.victory():null;
 const payload={id,ticks,inputs};
 try{
  const settled=await accountAction(()=>accounts.settleChallenge(payload));
  r=settled.battle;reward=settled.reward;evaluation=settled.evaluation;personalBest=settled.personalBest;confirmed=true;current.source=settled.challengeId||id;
  if(settled.unlockNext){sfx('unlock');sessionStorage.setItem('rule-wars-unlock',String(l.number+1));}
 }catch(error){
  if(error.code==='network'||error.status===429){
   queueSettlement(owner,payload);pending=true;accounts.signalSync('pending');
  }
  if(session===current)notify(pending?'网络中断，战斗操作记录已排队等待云端核验。':error.message,true);
 }
 if(endingScene)await endingScene;
 if(session!==current)return;
 current.status=r.win?STATES.VICTORY:STATES.DEFEAT;
 if(r.win&&guided&&confirmed){tutorial=20;celebration=true;}
 music(r.win?'win':'fail');
 current.points=0;current.stock={};current.ruleStock={};current.stash=[];current.owned={};current.groups=[];current.build=[];
 const chapterComplete=r.win&&confirmed&&l.number===100;
 if(chapterComplete)sfx('chapterClear');
 const ending=chapterComplete?'<div class="chapter-ending"><div aria-hidden="true" class="chapter-ending-mark"><i></i><i></i><i></i><i></i><i></i></div><h3>'+localizedSpan('chapter.001.ending.title')+'</h3><p>'+localizedSpan('chapter.001.ending.body')+'</p></div>':'';
 modal(chapterComplete?localizedSpan('chapter.001.complete'):r.win?(l.boss?'挑战完成':'战斗胜利'):'核心失守',
  '<div class="station-result '+(r.win?'win':'loss')+'"><img src="/RuleWars/assets/quality/'+(r.win?'win':'loss')+'.png" alt=""><canvas id="result-blueprint" width="256" height="136" aria-hidden="true"></canvas></div>'+ending+resultGrade(evaluation,personalBest)+
  '<div class="statlist"><span>关卡<b>'+localizedSpan(levelTextKey(l.number,'name'))+'</b></span><span>用时<b>'+timeText(r.time)+'</b></span><span>摧毁方块<b>'+r.kills+'</b></span>'+
  (r.win?'<span>获得金币<b>'+(confirmed?'+'+reward:pending?'等待云端核验':'未发放')+'</b></span>':'')+
  (r.win&&l.number%10===0&&confirmed?'<span>第一章节进度<b>'+number(save.progress)+' / '+number(100)+'</b></span>':'')+'</div>',
  (r.win&&confirmed&&l.number<levels.length?button('下一关','next','primary'):'')+(r.win&&confirmed?button('保存构筑','save-build'):'')+button('重新挑战','retry')+
  button(chapterComplete?localizedSpan('chapter.001.ending.continue'):'返回关卡选择','leave-levels',chapterComplete?'primary':''));
 const view=$('#result-blueprint'),ctx=view?.getContext('2d'),built=current.foughtBuild;
 if(ctx&&built?.length){
  ctx.imageSmoothingEnabled=false;
  const xs=built.map(b=>b.x),ys=built.map(b=>b.y),cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2;
  const tile=Math.min(34,225/(Math.max(...xs)-Math.min(...xs)+1),120/(Math.max(...ys)-Math.min(...ys)+1));
  for(const part of built)sprite(ctx,part.id,128+(part.x-cx)*tile,68+(part.y-cy)*tile,tile,0,r.win?0:2,part.rot*Math.PI/2);
 }
 if(evaluation){
  sfx(evaluation.grade==='S'?'rating-s':'rating');
  if(personalBest)setTimeout(()=>{if(session===current&&modalLayer.querySelector('.battle-evaluation'))sfx('rating-record');},480);
 }
 if(reward)coins(oldCoins);
}
function togglePause(){
 if(!session||session.resolving||returnState==='exit')return;
 if(session.status===STATES.PAUSED){session.status=STATES.COMBAT;closeModal();engine.pause(false);return;}
 if(session.status!==STATES.COMBAT)return;
 session.status=STATES.PAUSED;engine.pause(true);
 modal('战斗暂停','<div class="station-pause-copy"><img src="/RuleWars/assets/rebirth/icons/archive.png" alt=""><p>移动与战斗计时已暂停。</p></div>'+speedChoice(engine.speed,true),fullscreenButton()+button('继续游戏','pause','primary')+button('重新挑战','pause-restart')+button('退出关卡','exit'));
}
function resetTutorial(){
 trainingPreview=false;
 tutorial=save.tutorialComplete?0:1;
}
document.addEventListener('touchend',e=>{if(e.target.closest('canvas'))unlock();},{capture:true,passive:true});
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape'){unlock();return;}
 if(returnState==='exit'){returnState=null;session.cancelExit();return;}
 if(session?.status===STATES.PREPARATION&&modalLayer.firstChild)closeModal();
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){unlock(false);if(account)void restoreAccount(false);}});
document.addEventListener('input',e=>{
 if(e.target.type==='search')playEffect(6);
 if(e.target.matches('[data-language-query]')){updateLanguageOptions($('.settings-body'),e.target.value);return;}
 if(/^stick/.test(e.target.dataset.combat||''))setPreview(screen,save.settings);
 const id=e.target.dataset.setting;if(!id)return;
 save.settings[id]=Number(e.target.value);$('#'+id+'-value').textContent=number(save.settings[id]/100,{style:'percent'});volume(save.settings);persist({[id]:save.settings[id]});
});
document.addEventListener('change',async e=>{
 const el=e.target,k=el.dataset.combat;
 if(el.matches('.station-mixer input'))sfx('mix-'+el.dataset.setting);
 if(el.type==='checkbox')playEffect(el.checked?7:8);
 if(k){
  const v=el.type==='checkbox'?el.checked:Number(el.value);
  save.settings[k]=v;persist({[k]:v});return;
 }
 if(el.matches('[data-speed]')&&engine&&session){
  const run=session,n=Number(el.value);
  if(n!==1&&run.cloud&&!run.unranked){
   el.disabled=true;
   try{await accounts.api('speed',{id:run.cloud.id});run.unranked=true;}
   catch(error){el.value=engine?.speed||1;notify(error.message,true);return;}
   finally{el.disabled=false;}
  }
  if(run===session)engine?.setSpeed(n);return;
 }
 if(e.target.id==='language-auto'){void selectLanguage(e.target.checked?'auto':currentLanguage());return;}if(e.target.id==='quality'){save.settings.quality=e.target.value;persist({quality:save.settings.quality});}if(e.target.id==='reduced-motion'){save.settings.reducedMotion=e.target.checked;document.body.classList.toggle('rw-low-motion',e.target.checked);persist({reducedMotion:save.settings.reducedMotion});}if(e.target.id==='screen-shake'){save.settings.screenShake=e.target.checked;persist({screenShake:save.settings.screenShake});}if(e.target.id==='chat-preview-setting'){save.settings.chatPreview=e.target.checked;persist({chatPreview:save.settings.chatPreview});}});
window.addEventListener('languagechange',applyAccountLanguage);
window.addEventListener('resize',paintGuide);
window.addEventListener('scroll',paintGuide,{passive:true});
const ipad=/iPad/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
document.documentElement.classList.toggle('rw-ipad',ipad);
const fullscreenDisplay=matchMedia('(display-mode: fullscreen)');
function toolbarState(){
 const active=!!(document.fullscreenElement||document.webkitFullscreenElement||fullscreenDisplay.matches),muted=audioMuted();
 document.documentElement.classList.toggle('rw-fullscreen',active);
 for(const [selector,pressed,icon,label] of [['.fullscreen-toggle',active,active?'restore':'full',active?'退出全屏':'全屏'],['.sound-toggle',muted,muted?'mute':'sound',muted?'启用声音':'关闭声音']]){
  const control=$(selector);control.setAttribute('aria-pressed',pressed);control.setAttribute('aria-label',label);control.title=label;control.querySelector('img').src='/RuleWars/assets/interstellar/icons/'+({full:'fullscreen',sound:'audio'}[icon]||icon)+'.png';
 }
}
let wasFull=!!(document.fullscreenElement||document.webkitFullscreenElement);
function viewport(){
 const h=window.visualViewport?.height||innerHeight;
 document.documentElement.style.setProperty('--play-height',h+'px');
 fitProfile();paintGuide();
}
window.visualViewport?.addEventListener('resize',viewport);
window.addEventListener('orientationchange',viewport);
for(const event of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(event,()=>{
 const active=!!(document.fullscreenElement||document.webkitFullscreenElement);
 if(wasFull&&!active){if(session?.status===STATES.COMBAT)togglePause();trials.pauseIfPlaying();}
 wasFull=active;toolbarState();viewport();
});
fullscreenDisplay.addEventListener?.('change',toolbarState);
document.addEventListener('rw-language',()=>{showCoins();toolbarState();updateChapterFooter();if(page==='settings')renderSettingsBody();fitProfile();if(page==='home')showNotices();});
window.visualViewport?.addEventListener('resize',paintGuide);
window.visualViewport?.addEventListener('scroll',paintGuide);
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-action],[data-field]');if(!el||el.disabled)return;
 const action=el.dataset.action||el.dataset.field,id=el.dataset.id||'';
 if(account&&!accounts.sessionIsActive()){void restoreAccount(false);return;}
 if(!account&&!['audio','fullscreen','home','settings','close','setting-tab','language'].includes(action))return;
 if(station?.suppressed(el))return;
 if(!allowed(el)&&!['audio','fullscreen','exit','pause','cancel-confirm','save-build','settings','setting-tab','language','close','chapter'].includes(action))return;
 if(e.detail===0)sfx(el.dataset.sfx||'click');
 if(el.dataset.field){if(session?.status===STATES.PREPARATION&&!modalLayer.firstChild)station?.action(action,id);return;}
 if(action==='audio'){unlock();if(el.classList.contains('sound-toggle')){muteAudio(!audioMuted());toolbarState();}else{muteAudio(false);toolbarState();notify('已请求启用声音。');}return;}
 if(action==='setting-tab'){settingCategory=id;renderSettingsBody();setPreview(screen,save.settings);$('[data-action=setting-tab][data-id="'+id+'"]')?.focus({preventScroll:true});return;}
 if(action==='language'){void selectLanguage(id);return;}
 if(action==='fullscreen'){
  const active=!!(document.fullscreenElement||document.webkitFullscreenElement);
  const target=active?document:document.documentElement;
  const toggle=active?(document.exitFullscreen||document.webkitExitFullscreen):(target.requestFullscreen||target.webkitRequestFullscreen);
  if(!toggle){notify('当前浏览器未允许全屏。');return;}
  try{Promise.resolve(toggle.call(target)).catch(()=>notify('当前浏览器未允许全屏。'));}catch{notify('当前浏览器未允许全屏。');}return;
 }
 if(action==='chat-blocks'&&account){chat.openBlocks();return;}
 if(action==='home'){if(trials.busy)trials.exit();else if(session)confirmExit();else menu('home');return;}
 if(action==='levels'){menu('modes');return;}
 if(action==='arena'||action==='arena-history'){menu(action);return;}
 if(action==='chapter'){routeSector=undefined;if(tutorial===1)advance(2);menu('levels');return;}
 if(action==='route-sector'||action==='route-locate'){
  if(page!=='levels')return;
  const next=action==='route-locate'?currentSector(save.progress):Number(id);
  if(next<0||next>9)return;
  routeSector=next;
  screen.querySelector('.page-levels').innerHTML=levelMap();
  const destination=action==='route-locate'?screen.querySelector('.route-node[aria-current]'):screen.querySelector('.atlas-destinations button[aria-pressed=true]');
  destination?.focus({preventScroll:true});
  return;
 }
 if(['settings','history','vault','inventory'].includes(action)&&!session&&!trials.busy){menu(action);return;}
 if(action==='close'){menu(el.dataset.back||'home');return;}
 if(action==='tutorial-replay'){tutorial=1;menu('home');return;}
 if(action==='select-level'){
  const l=levels[Number(id)-1];if(!l||l.number>save.progress+1){notify('请先通过上一关。',true);return;}
  if(tutorial===2)advance(3);
  enter(l);return;
 }
 if(action==='cancel-confirm'){if(tutorial===16){trainingPreview=true;advance(15);}closeModal();return;}
 if(action==='start-combat'){launch();return;}
 if(action==='close-test'){closeTest();return;}
 if(action==='pause'){togglePause();return;}
 if(action==='exit'){confirmExit();return;}
 if(action==='pause-restart'){confirmExit('restart');return;}
 if(action==='cancel-exit'){returnState=null;session.cancelExit();return;}
 if(action==='exit-run'){
  const run=session;
  if(run?.cloud&&![STATES.VICTORY,STATES.DEFEAT].includes(run.status)){
   const {id,ticks,inputs,owner}=run.cloud,payload={id,ticks,inputs,exit:true};
   void accountAction(()=>accounts.settleChallenge(payload)).catch(error=>{
    if(error.code==='network'||error.status===429)queueSettlement(owner,payload);
    else notify(error.message,true);
   });
  }
  resetTutorial();closeModal();
  if(el.dataset.dest==='restart'&&run)enter(levels[run.level.number-1]);
  else menu(el.dataset.dest||'home');return;
 }
 if(action==='save-build'&&session?.source){
  el.disabled=true;
  social.saveRun(session.source).then(()=>{el.textContent='已保存构筑';notify('构筑已加入创造社区的「我的作品」。');},error=>{el.disabled=false;notify(error.message,true);});
  return;
 }
 if(action==='retry'){
  const l=session.level;closeModal();
  if(tutorial&&!save.tutorialComplete){tutorial=3;enter(l);}else{tutorial=0;enter(l);}return;
 }
 if(action==='leave-levels'){routeSector=undefined;if(celebration)celebration=false;tutorial=save.tutorialComplete?0:2;closeModal();menu('levels');return;}
 if(action==='next'){tutorial=0;celebration=false;const l=levels[session.level.number];closeModal();if(l)enter(l);}
});
volume(save.settings);toolbarState();menu('home');
applyAccountLanguage();
void restoreAccount(true);
