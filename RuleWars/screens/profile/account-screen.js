import {dossierTabs,dossierFact,dossierIdentity,dossierProgress} from './shell.js';
import {arenaRecord} from '../arena/records.js';
import {actionButton,pixelIcon} from '../../ui/components/controls.js';
import {stationDialog} from '../../ui/components/dialog.js';
import {icon as qIcon,copyText,qText} from '../../quality.js';
import {title as equippedTitle,openHonors,frame,publicHonors} from '../honors/collection.js';
import {currentLanguage,localizedSpan,localizedText,battleRecord,number} from '../../i18n.js';
import {levelTextKey} from '../../locale-codes.js';
import {entityLabel} from '../../game-text.js';
import {officialBadge,adminLink} from '../../official-view.js';
import {migrateLegacy} from '../../legacy-import.js';
import * as accounts from '../../account-service.js';
import {levels} from '../../data.js';
import {publicWall} from '../../honors.js';
import {collection,cosmetics,themes} from '../../cosmetics.js';
import {sfx} from '../../audio.js';
import {trialRecord} from '../endless/challenge.js';

const avatarNames=['初始核心','赤焰核心','极地核心','雷霆核心','星辰核心','黄金核心','暗影核心','翡翠核心','街机核心','规则核心'];
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(text,action,cls='',attrs='')=>'<button type="button" data-account="'+action+'" class="'+cls+'" '+attrs+'>'+text+'</button>';
const avatarReviewStatus=(review,pending=false)=>{
 const state=review?.appealed?'review':review?.status||(pending?'queued':'');
 if(!state||state==='superseded')return '';
 const queued=['queued','checking'].includes(state),code=queued?'checking':state;
 const mark=queued?'clock':code==='approved'?'read':code==='rejected'?'notice':'inspect';
 return '<section class="avatar-review-status status-'+code+'" role="status"><img src="/RuleWars/assets/station/review-'+mark+'.png" alt=""><div><strong>'+localizedSpan('avatar.'+code)+'</strong>'+
  (queued?'<small>'+localizedSpan('avatar.eta')+'</small>':code==='rejected'?'<small>'+localizedSpan('avatar.reason',{category:localizedText('avatar.reason.'+(review.reason||'other'))})+'</small>':'')+
  (code==='rejected'?'<div class="actions">'+btn(localizedSpan('avatar.reupload'),'avatars')+btn(localizedSpan('avatar.appeal'),'avatar-appeal','','data-id="'+review.id+'"')+'</div>':'')+'</div></section>';
};
const asset=id=>'assets/accounts/avatar-'+id+'.png';
const deviceNote='云端账户 · 可用同一游戏账户在其他设备登录。';
const renameCard='assets/accounts/rename-card.png';
const since=milliseconds=>{
 const total=Math.ceil(milliseconds/60000);
 return duration(total*60);
};
function duration(seconds){
 const values=[['day',Math.floor(seconds/86400)],['hour',Math.floor(seconds%86400/3600)],['minute',Math.floor(seconds%3600/60)]];
 const parts=values.filter(([,value],i)=>value||i===2).map(([unit,value])=>number(value,{style:'unit',unit,unitDisplay:'short'}));
 return new Intl.ListFormat(currentLanguage(),{type:'unit',style:'short'}).format(parts);
}
const progress=dossierProgress;
const field=(label,name,autocomplete,extra='')=>'<label>'+label+'<input name="'+name+'" type="'+(name==='name'?'text':'password')+'" autocomplete="'+autocomplete+'" '+extra+' required></label>';

function fileFormat(bytes){
 if(bytes.length>=8&&[137,80,78,71,13,10,26,10].every((n,i)=>bytes[i]===n))return 'image/png';
 if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return 'image/jpeg';
 if(bytes.length>=12&&String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP')return 'image/webp';
 return '';
}
async function decodeAvatar(file){
 if(!file||file.size>5*1024*1024)throw new Error(localizedText('avatar.size'));
 const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer()),type=fileFormat(bytes);
 if(!type)throw new Error(localizedText('avatar.format'));
 const image=await createImageBitmap(file.slice(0,file.size,type)).catch(()=>null);
 if(!image||image.width<128||image.height<128||image.width*image.height>32e6){image?.close();throw new Error(localizedText('avatar.invalid'));}
 return image;
}
function cropController(canvas,slider,image){
 const ctx=canvas.getContext('2d'),size=canvas.width,minimum=size/Math.min(image.width,image.height);
 const fingers=new Map();
 let x=0,y=0,zoom=1;
 function draw(){
  const w=image.width*minimum*zoom,h=image.height*minimum*zoom;
  x=Math.max((size-w)/2,Math.min((w-size)/2,x));
  y=Math.max((size-h)/2,Math.min((h-size)/2,y));
  ctx.fillStyle='#132034';ctx.fillRect(0,0,size,size);
  ctx.drawImage(image,(size-w)/2+x,(size-h)/2+y,w,h);
  slider.value=zoom;
 }
 function adjust(level,cx=0,cy=0){
  const next=Math.max(1,Math.min(4,level)),ratio=next/zoom;
  x=cx+(x-cx)*ratio;y=cy+(y-cy)*ratio;zoom=next;
 }
 const distance=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
 const middle=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
 function pointer(event){
  const box=canvas.getBoundingClientRect(),p={x:(event.clientX-box.left)*size/box.width-size/2,y:(event.clientY-box.top)*size/box.height-size/2};
  if(event.type==='pointerdown'){
   if(fingers.size>=2)return;
   fingers.set(event.pointerId,p);canvas.setPointerCapture(event.pointerId);return;
  }
  if(event.type!=='pointermove'){fingers.delete(event.pointerId);return;}
  const before=fingers.get(event.pointerId);if(!before)return;
  const other=[...fingers].find(([id])=>id!==event.pointerId)?.[1];
  if(other){
   const m=middle(before,other),next=middle(p,other);
   adjust(zoom*distance(p,other)/Math.max(1,distance(before,other)),m.x,m.y);
   x+=next.x-m.x;y+=next.y-m.y;
  }else{x+=p.x-before.x;y+=p.y-before.y;}
  fingers.set(event.pointerId,p);draw();
 }
 for(const type of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,pointer);
 slider.addEventListener('input',()=>{adjust(Number(slider.value));draw();});
 draw();
 return ()=>new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error(localizedText('avatar.invalid'))),'image/png'));
}

export function accountUI({root,modal,badge,getData,activate,update,leave,navigate,notify,communitySummary,showWorks}){
 let cachedReview,approvalsSeen=new Set();
 let popup=false,closingPopup,quotedRename=1000,flow='',busy=false,suggestion='',picked=0,renameDraft='',cropImage,exportCrop,avatarUrl,avatarBlob;
 let nextAttempt=0,toolOwner=null;
 const current=()=>getData()?.profile;
 function avatarSrc(avatar){
  if(avatar?.kind==='custom'&&avatar.url)return avatar.url;
  if(avatar?.kind!=='custom'){
   if(avatarUrl)URL.revokeObjectURL(avatarUrl);
   avatarBlob=avatarUrl=null;
   return asset(avatar?.id??0);
  }
  if(avatarBlob!==avatar.image){if(avatarUrl)URL.revokeObjectURL(avatarUrl);avatarBlob=avatar.image;avatarUrl=URL.createObjectURL(avatarBlob);}
  return avatarUrl;
 }
 let badgeKey=null;
 function badgeView(){
  const p=current();
  const key=p?JSON.stringify([p.accountId,p.username,p.avatar?.kind,p.avatar?.id,p.avatar?.url,p.role,p.official,getData()?.save.honors?.wall?.frame,getData()?.save.honors?.wall?.title,popup]):'';
  if(key===badgeKey)return;badgeKey=key;
  badge.hidden=!p;
  badge.classList.toggle('account-open',popup);badge.classList.toggle('official-account',!!p?.official);
  badge.innerHTML=p?btn('<span class="lobby-portrait"><img class="avatar-art" src="'+avatarSrc(p.avatar)+'" alt=""><i aria-hidden="true"></i>'+frame(getData().save.honors?.wall?.frame,true)+'</span><span class="lobby-identity"><b dir="auto" data-user-text title="'+escape(p.username)+'">'+escape(p.username)+'</b>'+(p.official?officialBadge():'')+equippedTitle(getData().save.honors?.wall?.title)+'<small dir="ltr" title="'+p.accountId.toUpperCase()+'">UID '+p.accountId.slice(0,8).toUpperCase()+'</small></span><i class="account-chevron" aria-hidden="true"></i>','dropdown','account-badge','aria-label="账户菜单" data-sfx="lobby-account" aria-expanded="'+popup+'"')+
   '<div class="panel account-dropdown" '+(popup?'':'hidden')+'>'+btn(qIcon('profile')+'个人资料','profile')+btn(qIcon('honors')+localizedText('honor.wall'),'honors')+(p.role?adminLink('官方管理中心'):'')+btn(qIcon('logout')+'退出登录','logout-ask','danger')+'</div>':'';
 }
 function closeDropdown(){
  if(!popup)return;
  popup=false;
  const panel=badge.querySelector('.account-dropdown'),button=badge.querySelector('.account-badge');
  button?.setAttribute('aria-expanded','false');badge.classList.remove('account-open');
  panel?.classList.add('account-fold');panel?.setAttribute('inert','');
  clearTimeout(closingPopup);
  closingPopup=setTimeout(()=>{if(!popup)badgeView();},110);
 }
 function dialog(title,content,{required=false,klass=''}={}){
  const dialogHtml=stationDialog({
   title,body:content,icon:'friends',labelId:'account-title',klass:'account-dialog '+klass,
   close:required?'':btn(pixelIcon('close'),'dialog-close','square close','aria-label="关闭账户窗口"')
  });
  modal.innerHTML='<div class="modal-veil account-veil">'+dialogHtml+'</div>';
  sfx('flight-window');
 }
 function closeDialog(){
  nextAttempt++;cropImage?.close();cropImage=null;exportCrop=null;toolOwner=null;
  modal.replaceChildren();flow='';sfx('flight-close');
 }
 function discard(){
  nextAttempt++;cropImage?.close();cropImage=null;exportCrop=null;
  flow='';toolOwner=null;popup=false;renameDraft='';picked=0;cachedReview=null;approvalsSeen.clear();clearTimeout(closingPopup);
  if(avatarUrl){URL.revokeObjectURL(avatarUrl);avatarUrl=avatarBlob=null;}
 }
 function auth(which){
  flow=which;
  const auto=which==='automatic',signIn=which==='login';
  dialog(auto?'欢迎来到规则战争！':signIn?'登录账户':'注册账户',
   (!auto?'<div class="account-tabs" role="group" aria-label="账户操作">'+btn('登录账户','login',signIn?'active':'')+btn('注册账户','register',signIn?'':'active')+'</div>':
    '<div class="account-issued"><img src="'+asset(0)+'" alt=""><div><small>专属账户名称</small><strong>'+escape(suggestion)+'</strong></div></div>'+
    '<p>系统已经为你创建专属账户名称，请设置密码，方便以后重新登录。</p>')+
   '<form class="account-form" data-account-form="'+which+'">'+
   (auto?'':field('账户名称','name','username','maxlength="16" autocapitalize="none" spellcheck="false"'))+
   field('密码','password',signIn?'current-password':'new-password',signIn?'':'minlength="8"')+
   (signIn?'':field('再次确认密码','confirmation','new-password','minlength="8"'))+
   btn('显示密码','password-toggle','password-toggle','aria-pressed="false"')+
   '<p class="account-error" role="alert" hidden></p><button type="submit" class="primary">'+(auto?'创建账户并进入游戏':signIn?'登录账户':'创建账户')+'</button></form><div class="account-links">'+(auto?btn('已有云端账户','login'):signIn?btn('使用恢复码','recover'):'')+
   btn('隐私说明','privacy')+'<a href="/legacy/">打开 V1.6 本地存档</a></div><p class="device-notice">'+deviceNote+'</p>',{required:auto});
 }
 async function start(){
  try{suggestion=await accounts.generateUsername();auth('automatic');}
  catch{notify('暂时无法获取云端账户名称，请检查网络。',true);}
 }
 function profileView(){
  const data=getData();
  if(!data)return;
  const {profile:p,save}=data,c=collection(save),stats=accounts.statistics(save),wall=publicWall(save);
  const count=Object.keys(c.owned).length,results=stats.wins+stats.losses;
  const rate=results?stats.wins/results:0;
  const winRate=results?number(rate,{style:'percent',maximumFractionDigits:0}):'—';
  const best=Object.entries(save.best||{}).filter(([id,time])=>levels[id-1]&&Number.isFinite(time)).sort((a,b)=>a[1]-b[1])[0];
  const groups=themes.map(t=>{
   const target=cosmetics.filter(x=>x.theme===t.id);
   return {id:t.id,total:target.length,owned:target.filter(x=>Object.hasOwn(c.owned,x.id)).length};
  });
  const complete=groups.filter(g=>g.total&&g.owned===g.total).length;
  const toggle=(id,label,yes)=>'<label class="privacy-toggle"><input type="checkbox" name="'+id+'" '+(yes?'checked':'')+'> '+label+'</label>';
  const pref=save.settings;
  const privacy='<details class="profile-preferences"><summary>资料展示与消息通知</summary><form class="account-form" data-account-form="privacy">'+
   toggle('battle','展示关卡与战斗统计',pref.publicBattle!==false)+toggle('arena',localizedSpan('interstellar.shareArena'),(pref.publicArena??pref.publicBattle)!==false)+toggle('gear','展示外观收藏',pref.publicGear!==false)+
   toggle('works','展示作品和获赞',pref.publicWorks!==false)+toggle('sound','世界聊天提示音',pref.chatSound!==false)+
   toggle('dm-sound','好友消息提示音',pref.dmSound!==false)+
   '<button type="submit">保存展示与通知</button></form></details>';
  const stat=dossierFact;
  const tabButton=([id,key,art],i)=>'<button type="button" role="tab" data-glory="'+id+'" aria-controls="profile-'+id+'" aria-selected="'+(i===0)+'" aria-pressed="'+(i===0)+'">'+art+localizedSpan(key)+'</button>';
  const date=new Date(p.createdAt).toLocaleDateString(currentLanguage());
  root.innerHTML='<section class="page profile-page flight-profile"><header class="page-head"><h1>'+localizedSpan('glossary.profile')+'</h1>'+
   btn(pixelIcon('close'),'profile-back','square close','aria-label="关闭个人资料"')+'</header><div class="flight-layout">'+
   dossierIdentity({name:p.username,avatar:avatarSrc(p.avatar),frame:frame(wall.frame,true),official:p.official?officialBadge():'',title:equippedTitle(wall.title),
    uid:p.accountId,date,bio:save.bio,status:avatarReviewStatus(cachedReview,p.avatar.pending),pins:publicHonors(wall),
    actions:btn(pixelIcon('work')+'修改头像','avatars')+btn(pixelIcon('flag')+'修改名称','rename')+
      btn(pixelIcon('settings')+'修改个人资料','profile-edit')+(p.role?adminLink('官方管理中心'):'')})+
   '<div class="flight-record">'+dossierTabs(tabButton)+
   '<section id="profile-base" role="tabpanel" class="flight-sheet"><h2>第一章节 · 规则觉醒</h2><div class="flight-progress">'+
   localizedSpan('chapter.001.progress',{completed:save.progress,total:levels.length})+progress(save.progress,levels.length,'章节进度')+'</div>'+
   '<div class="flight-twin"><article><h3>'+localizedSpan('glossary.skinCollection')+'</h3><b>'+number(count)+' / '+number(260)+'</b>'+
   progress(count,260,'外观收藏')+'<p>'+localizedSpan('format.collection',{equipped:Object.keys(c.equipped).length,complete,total:groups.length,shards:c.shards})+'</p>'+
   '<details><summary>系列进度</summary><div class="collection-pair">'+groups.map(g=>'<span>'+entityLabel('series',g.id)+' <b>'+number(g.owned)+' / '+number(g.total)+'</b></span>').join('')+'</div></details>'+
   '<details><summary>武器进度</summary><div class="collection-pair">'+[...new Set(cosmetics.map(x=>x.weapon))].map(id=>{const items=cosmetics.filter(x=>x.weapon===id);return '<span>'+entityLabel('block',id)+' <b>'+number(items.filter(x=>Object.hasOwn(c.owned,x.id)).length)+' / '+number(items.length)+'</b></span>';}).join('')+'</div></details>'+
   btn('打开背包','inventory')+'</article><article><h3>账户管理</h3><div class="flight-card"><img src="'+renameCard+'" alt=""><strong>改名卡 × '+number(p.renameCards)+'</strong></div><p>'+cooldown(p)+'</p><p>'+localizedSpan('format.wallet',{coins:save.coins})+'</p>'+
   btn('修改密码','change-password')+'</article></div>'+
   '<article class="flight-options"><h3>社区档案</h3><p class="profile-community-stats">正在读取云端记录…</p>'+btn('查看作品','works')+
   '<div class="account-links">'+btn('迁移 V1.6 本地档','legacy-import')+btn('隐私说明','privacy')+(p.official?'':btn('删除账户','delete-account','danger'))+'</div>'+
   '<p class="device-notice">'+deviceNote+'</p>'+privacy+'</article></section>'+
   '<section id="profile-stats" role="tabpanel" class="flight-sheet" hidden><h2>'+localizedSpan('glossary.battleStats')+'</h2>'+
   '<div class="flight-progress"><span>'+battleRecord(stats.wins,stats.losses)+'</span>'+progress(rate,1,'胜率')+'<b>'+winRate+'</b></div><ul class="flight-stats">'+
   stat('挑战 / 退出',number(stats.challenges)+' / '+number(stats.exits),'archive')+stat('正式战斗时间',duration(stats.seconds),'timer')+stat('摧毁敌方方块',number(stats.kills),'damage')+
   stat('击败 Boss',number(stats.bosses),'boss')+stat('最快通关',best?localizedSpan(levelTextKey(best[0],'name'))+' · '+localizedSpan('time.seconds',{n:number(best[1],{maximumFractionDigits:1})}):'—','flag')+
   ['damage','record','absorb','buffered','healed','uptime'].map((k,i)=>stat(localizedSpan('honor.'+k),number(Math.round(save.honors?.totals?.[k]||0)),['launch','rank','shield','cloud','check','pulse'][i])).join('')+'</ul>'+
   (stats.partial?'<p class="hint">旧版本仅保留了近期战斗记录。累计统计从可迁移的记录接续。</p>':'')+'</section>'+
   '<section id="profile-trial" role="tabpanel" class="flight-sheet" hidden><h2>'+localizedSpan('trial.title')+'</h2><div data-trial-profile>正在读取云端记录…</div></section>'+
   '<section id="profile-arena" role="tabpanel" class="flight-sheet" hidden><div data-profile-arena role="status">'+localizedSpan('competition.loading')+'</div>'+
   actionButton({action:'arena-history',key:'competition.details',icon:'archive'})+'</section>'+
   '<section id="profile-wall" role="tabpanel" class="flight-sheet" hidden><h2>'+localizedSpan('honor.wall')+'</h2>'+publicHonors(wall)+
   btn(localizedSpan('honor.wall'),'honors','primary')+'</section></div></div></section>';
  const panel=root.querySelector('.flight-profile');
  const code=panel.querySelector('.flight-uid code');
  const copy=document.createElement('button');copy.className='q-copy';copy.setAttribute('aria-label',qText('copy'));
  copy.innerHTML=qIcon('copy');copy.onclick=()=>copyText(p.accountId.toUpperCase(),notify);code.after(copy);
  let readingTrial=false,readingArena=false;
  panel.querySelector('.gTabs').addEventListener('click',e=>{
   const tab=e.target.closest('[data-glory]');
   if(!tab)return;
   const id=tab.dataset.glory;
   panel.querySelectorAll('[role=tab]').forEach(n=>{
    n.setAttribute('aria-selected',n===tab);n.setAttribute('aria-pressed',n===tab);
   });
   panel.querySelectorAll('[role=tabpanel]').forEach(n=>n.hidden=n.id!=='profile-'+id);
   if(id==='arena'&&!readingArena){
    readingArena=true;
    const slot=panel.querySelector('[data-profile-arena]');
    void accounts.readApi('arena/history').then(records=>{
     if(slot.isConnected){
      slot.removeAttribute('role');
      slot.innerHTML=arenaRecord(records);
     }
    }).catch(error=>{readingArena=false;if(slot.isConnected)slot.textContent=error.message;});
   }
   if(id!=='trial'||readingTrial)return;
   readingTrial=true;
   const node=panel.querySelector('[data-trial-profile]');
   void accounts.readApi('trial/home',12000).then(({statistics})=>{
    if(node.isConnected)node.innerHTML=trialRecord(statistics);
   }).catch(error=>{readingTrial=false;if(node.isConnected)node.textContent=error.message;});
  });
  const node=panel.querySelector('.profile-community-stats');
  if(communitySummary)void communitySummary().then(records=>{
   if(node.isConnected&&records)node.innerHTML=localizedSpan('format.communityStats',records);
  }).catch(error=>{if(node.isConnected)node.textContent=error.message;});
 }
 function cooldown(p){
  const left=p.renameAvailableAt-accounts.serverNow();
  return left>0?localizedText('format.renameAfter',{duration:since(left)}):'现在可以修改名称';
 }
 function avatarView(){
  const p=current();if(!p)return;
  flow='avatars';toolOwner=p.accountId;
  dialog('更换头像','<div class="avatar-selector"><div class="avatar-catalog">'+avatarNames.map((name,i)=>btn(
   '<img src="'+asset(i)+'" alt=""><span>'+name+'</span>'+(p.avatar.kind==='default'&&p.avatar.id===i?'<small>使用中</small>':''),
   'pick-avatar','avatar-card '+(picked===i?'selected':''),'data-id="'+i+'" aria-pressed="'+(picked===i)+'"')).join('')+'</div>'+
   '<aside><img class="profile-avatar" src="'+asset(picked)+'" alt=""><strong>'+avatarNames[picked]+'</strong></aside></div>'+
   '<p class="account-error" role="alert" hidden></p><div class="actions"><label class="upload-avatar">上传自定义头像<input type="file" data-avatar-file accept="image/png,image/jpeg,image/webp" aria-label="上传自定义头像"></label>'+btn('确认使用','avatar-apply','primary')+'</div>',{klass:'avatar-dialog'});
 }
 function cropView(image){
  cropImage?.close();cropImage=image;flow='crop';
  dialog('裁剪自定义头像','<div class="avatar-crop"><canvas width="512" height="512" aria-label="头像裁剪预览"></canvas><label>缩放<input type="range" min="1" max="4" step=".01" value="1"></label></div><p class="hint">拖动调整位置，也可以用双指缩放。</p><p class="account-error" role="alert" hidden></p><div class="actions"><label class="upload-avatar">重新选择<input type="file" data-avatar-file accept="image/png,image/jpeg,image/webp" aria-label="重新选择头像"></label>'+btn('返回头像库','avatars')+btn('确认使用','crop-apply','primary')+'</div>');
  exportCrop=cropController(modal.querySelector('canvas'),modal.querySelector('input[type=range]'),image);
 }
 function renameView(){
  const p=current(),save=getData()?.save;if(!p)return;
  flow='rename';toolOwner=p.accountId;
  const waiting=p.renameAvailableAt>accounts.serverNow(),missing=Math.max(0,accounts.renamePrice()-save.coins);
  dialog('修改账户名称','<p>当前名称：<b data-user-text dir="auto">'+escape(p.username)+'</b></p><p>改名卡 × '+p.renameCards+' · 每 168 小时可成功修改一次。</p><p>'+cooldown(p)+'</p>'+
   (waiting?'':!p.renameCards?'<p>购买一张改名卡需要 '+accounts.renamePrice()+' 金币。</p>'+btn(missing?'还差 '+missing+' 金币':'购买改名卡','card-ask','primary',missing?'disabled':''):
    '<form class="account-form" data-account-form="rename">'+field('新账户名称','name','off','maxlength="16"')+'<button type="submit" class="primary">继续</button></form>')+
   (waiting&&!p.renameCards?'<p class="hint">可以预先购买改名卡，冷却结束后使用。</p>'+btn(missing?'还差 '+missing+' 金币':'购买改名卡','card-ask','',missing?'disabled':''):'')+'<p class="account-error" role="alert" hidden></p>');
  if(renameDraft&&modal.querySelector('input[name=name]'))modal.querySelector('input[name=name]').value=renameDraft;
 }
 function confirm(title,text,proceed,danger=false,back='dialog-close'){
  dialog(title,'<p>'+text+'</p><p class="account-error" role="alert" hidden></p><div class="actions">'+btn('取消',back)+btn('确认'+(danger?'退出':'提交'),proceed,danger?'danger':'primary')+'</div>',{klass:'account-confirm'});
 }
 function showError(error){
  const target=modal.querySelector('.account-error');
  const message=error?.code==='unauthenticated'?'登录会话已失效，请重新登录。':error?.message||'无法保存账户数据，请重试。';
  if(!target){notify(message,true);return;}
  target.textContent=message;target.hidden=false;
  target.animate([{transform:'translateX(0)'},{transform:'translateX(-3px)'},{transform:'translateX(3px)'},{transform:'translateX(0)'}],{duration:150});
  sfx('invalid');
 }
 async function operate(work,done){
  if(busy)return;
  busy=true;
  const controls=Array.from(modal.querySelectorAll('button,input')).filter(el=>!el.disabled);
  controls.forEach(el=>el.disabled=true);
  const origin=modal.firstElementChild;
  try{const result=await work();if(origin===modal.firstElementChild)done(result);}
  catch(error){if(origin===modal.firstElementChild)showError(error);}
  finally{controls.forEach(el=>el.disabled=false);busy=false;}
 }
 function refreshed(data){update(data);badgeView();if(root.querySelector('.profile-page'))profileView();}
 async function submit(event){
  const form=event.target.closest('[data-account-form]');if(!form)return;
  event.preventDefault();
  const fields=new FormData(form),type=form.dataset.accountForm;
  const name=fields.get('name'),password=fields.get('password'),confirmation=fields.get('confirmation');
  if(type==='rename'){
   renameDraft=name;
   try{const next=accounts.validateUsername(name);confirm('确定修改账户名称？','将使用 1 张改名卡，并启用 168 小时冷却。新名称为 <strong data-user-text dir="auto">'+escape(next)+'</strong>。','rename-confirm',false,'rename');}
   catch(error){showError(error);}
   return;
  }
  if(type==='legacy'){
   await operate(()=>migrateLegacy(name,password),data=>{refreshed(data);closeDialog();notify('旧档允许迁移的资料已保存。');});
   return;
  }
  if(type==='privacy'){
   const settings={publicBattle:fields.has('battle'),publicArena:fields.has('arena'),publicGear:fields.has('gear'),publicWorks:fields.has('works'),chatSound:fields.has('sound'),dmSound:fields.has('dm-sound')};
   if(fields.has('bio'))settings.bio=fields.get('bio');
   await operate(()=>accounts.saveSettings(settings),data=>{refreshed(data);closeDialog();notify('个人资料展示与通知已同步。');});
   return;
  }
  if(type==='delete'){
   await operate(()=>accounts.deleteAccount(fields.get('current')),()=>{closeDialog();leave();notify('云端账户已删除。');});
   return;
  }
  if(type==='recover'){
   await operate(()=>accounts.recover(name,fields.get('code'),password,confirmation),finishSignIn);
   return;
  }
  if(type==='password'){
   await operate(()=>accounts.changePassword(fields.get('current'),password,confirmation),data=>{
    refreshed(data);closeDialog();notify('密码已更新。');sfx('unlock');if(data.recoveryCode)showRecovery(data.recoveryCode);
   });return;
  }
  await operate(()=>type==='login'?accounts.login(name,password):accounts.register({name:type==='automatic'?suggestion:name,password,confirmation,automatic:type==='automatic'}),
   finishSignIn);
 }
 function finishSignIn(data){
  closeDialog();sfx('unlock');activate(data);
  if(data.recoveryCode)showRecovery(data.recoveryCode);
 }
 function showRecovery(code){
  flow='recovery-code';
  dialog('保存账户恢复码','<p>如忘记密码，可以使用这组一次性恢复码。请保存到密码管理器，切勿发到聊天中。</p><output class="recovery-key">'+escape(code)+'</output>'+
    '<div class="actions">'+btn('我已保存','dialog-close','primary')+'</div>',{required:true});
 }
 function recoveryForm(){
  flow='recover';
  dialog('使用恢复码重置密码','<form class="account-form" data-account-form="recover">'+field('账户名称','name','username')+
   '<label>恢复码<input type="text" name="code" autocomplete="off" maxlength="55" required></label>'+
   field('新密码','password','new-password','minlength="8"')+field('再次输入密码','confirmation','new-password','minlength="8"')+
   '<p class="account-error" role="alert" hidden></p><button type="submit" class="primary">重置并登录</button></form>');
 }
 function click(event){
  const control=event.target.closest('[data-account]');
  if(!control){if(!badge.contains(event.target))closeDropdown();return;}
  if(control.disabled||busy)return;
  const action=control.dataset.account;
  if(['login','register','auth'].includes(action)){if(!current())auth(action==='register'?'register':'login');return;}
  if(action==='dialog-close'){if(!['automatic','privacy-first'].includes(flow))closeDialog();return;}
  if(action==='password-toggle'){
   const inputs=modal.querySelectorAll('input[name=password],input[name=confirmation],input[name=current]');
   const show=control.getAttribute('aria-pressed')!=='true';
   inputs.forEach(el=>el.type=show?'text':'password');control.setAttribute('aria-pressed',show);
   control.textContent=show?'隐藏密码':'显示密码';return;
  }
  if(action==='recover'){if(!current())recoveryForm();return;}
  if(action==='privacy'){
   const was=flow;
   flow=was==='automatic'?'privacy-first':'privacy';
   dialog('账户隐私说明','<p>云端保存账户名称、密码验证数据、个人资料、游戏资产与战绩。世界频道内容、举报和禁言记录也保存在云端。</p>'+
    '<p>其他已登录玩家可查看你的名称、头像、最高通关与收藏数量。恢复码与金币余额仅供账户本人使用。</p>'+
    '<p>可在个人资料中删除账户。删除会撤销登录会话，并移除账号、头像和公开消息内容。历史备份可能保留至平台保留期结束。</p>'+
    '<div class="actions">'+btn('返回',was==='automatic'?'automatic':'dialog-close','primary')+'</div>',{required:was==='automatic'});return;
  }
  if(action==='automatic'){auth('automatic');return;}
  if(!current())return;
  if(action==='dropdown'){
   if(popup){closeDropdown();return;}
   clearTimeout(closingPopup);popup=true;badgeView();return;
  }
  closeDropdown();
  if(action==='honors'){popup=false;badgeView();openHonors(getData,refreshed,notify);return;}
  if(action==='profile'){navigate('profile');return;}
  if(action==='profile-edit'){
   const preferences=getData().save.settings;
   const toggle=(id,label,value)=>'<label class="privacy-toggle"><input type="checkbox" name="'+id+'" '+(value?'checked':'')+'> '+label+'</label>';
   dialog('修改个人资料','<div class="actions">'+btn('修改名称','rename')+btn('修改密码','change-password')+'</div>'+
   '<form class="account-form" data-account-form="privacy"><label>'+localizedSpan('interstellar.intro')+'<input type="text" name="bio" maxlength="160" value="'+escape(getData().save.bio||'')+'"></label>'+
   toggle('battle','展示战绩',preferences.publicBattle!==false)+toggle('arena',localizedSpan('interstellar.shareArena'),(preferences.publicArena??preferences.publicBattle)!==false)+toggle('gear','展示外观收藏',preferences.publicGear!==false)+
   toggle('works','展示作品和获赞',preferences.publicWorks!==false)+toggle('sound','世界聊天提示音',preferences.chatSound!==false)+
   toggle('dm-sound','好友消息提示音',preferences.dmSound!==false)+
   '<p class="account-error" role="alert" hidden></p><button type="submit">保存展示与通知</button></form>');return;
  }
  if(action==='profile-back'){navigate('home');return;}
  if(action==='inventory'){navigate('inventory');return;}
  if(action==='works'){showWorks?.(current().accountId);return;}
  if(action==='logout-ask'){
   flow='logout';confirm('确定退出登录？','退出登录后，你需要重新输入账户名称和密码才能继续游戏。你的金币、外观和关卡进度将被保留。','logout-confirm',true);return;
  }
  if(action==='logout-confirm'){void operate(accounts.logout,()=>{closeDialog();leave();});return;}
  if(action==='avatar-appeal'){
   void operate(()=>accounts.api('avatar/appeal',{id:control.dataset.id}),()=>{
    if(cachedReview)cachedReview={...cachedReview,appealed:Date.now()};
    refreshAvatar(cachedReview);notify(localizedText('avatar.appealed'));
   });return;
  }
  if(action==='avatars'){
   cropImage?.close();cropImage=null;exportCrop=null;
   picked=current().avatar.kind==='default'?current().avatar.id:0;
   avatarView();return;
  }
  if(action==='pick-avatar'){picked=Number(control.dataset.id);avatarView();return;}
  if(action==='avatar-apply'||action==='crop-apply'){
   if(toolOwner!==current().accountId)return;
   const owner=toolOwner;
   void operate(async()=>{
    const avatar=action==='avatar-apply'?{kind:'default',id:picked}:{kind:'custom',image:await exportCrop()};
    if(current()?.accountId!==owner)throw new Error('账户已切换，请重新选择头像。');
    const result=await accounts.updateAvatar(avatar);
    if(avatar.kind==='custom'){cachedReview=null;sfx('avatar-upload');}
    return result;
   },
    data=>{refreshed(data);closeDialog();notify(data.reviewId?localizedText('avatar.checking'):'头像已更新。');});return;
  }
  if(action==='rename'){renameView();return;}
  if(action==='card-ask'){
   quotedRename=accounts.renamePrice();
   confirm('购买改名卡？','消耗 '+quotedRename+' 金币购买 1 张改名卡。购买后余额 '+(getData().save.coins-quotedRename)+' 金币。','card-buy',false,'rename');return;
  }
  if(action==='card-buy'){void operate(()=>accounts.purchaseRenameCard(quotedRename),data=>{refreshed(data);notify('已获得 1 张改名卡。');sfx('buy');renameView();});return;}
  if(action==='rename-confirm'){
   void operate(()=>accounts.renameAccount(renameDraft),data=>{renameDraft='';refreshed(data);closeDialog();notify('账户名称已更新。');sfx('unlock');});return;
  }
  if(action==='legacy-import'){
   flow='legacy';
   dialog('迁移 V1.6 本地账户','<p>在持有旧档的浏览器中验证原密码。可迁移设置和头像，旧金币、外观、通关和战绩仍可在 V1.6 入口查看。</p><p>当前云端名称将保留，迁移不消耗改名卡。</p>'+
    '<form class="account-form" data-account-form="legacy">'+field('V1.6 账户名称','name','username')+field('V1.6 账户密码','password','current-password')+
    '<p class="account-error" role="alert" hidden></p><button type="submit" class="primary">校验并迁移</button></form>');
   return;
  }
  if(action==='delete-account'){
   flow='delete';
   dialog('永久删除云端账户','<p>将删除金币、外观、关卡、头像和战绩，并退出所有设备。此操作无法撤销。</p><form class="account-form" data-account-form="delete">'+
    field('当前密码','current','current-password')+'<p class="account-error" role="alert" hidden></p><button type="submit" class="danger">确认永久删除</button></form>');
   return;
  }
  if(action==='change-password'){
   flow='password';
   dialog('修改密码','<form class="account-form" data-account-form="password">'+field('当前密码','current','current-password')+
    field('新密码','password','new-password','minlength="8"')+field('再次确认新密码','confirmation','new-password','minlength="8"')+
    btn('显示密码','password-toggle','password-toggle','aria-pressed="false"')+'<p class="account-error" role="alert" hidden></p><button type="submit" class="primary">保存新密码</button></form>');
  }
 }
 document.addEventListener('click',click);
 document.addEventListener('submit',submit);
 document.addEventListener('change',async event=>{
  const input=event.target.closest('[data-avatar-file]');
  if(!input?.files?.length||!current()||busy||toolOwner!==current().accountId)return;
  const version=++nextAttempt,owner=current().accountId;
  try{
   const image=await decodeAvatar(input.files[0]);
   if(version!==nextAttempt||current()?.accountId!==owner){image.close();return;}
   cropView(image);
  }catch(error){if(version===nextAttempt)showError(error);}
  finally{input.value='';}
 });
 document.addEventListener('keydown',event=>{
  if(event.key!=='Escape'||busy)return;
  if(popup)closeDropdown();
  else if(flow&&!['automatic','privacy-first'].includes(flow))closeDialog();
 });
 window.visualViewport?.addEventListener('resize',()=>{
  const height=window.visualViewport.height,top=window.visualViewport.offsetTop;
  modal.style.setProperty('--account-viewport',height+'px');
  modal.style.setProperty('--account-top',top+'px');
  if(modal.querySelector('.account-dialog')?.contains(document.activeElement))document.activeElement.scrollIntoView({block:'nearest'});
 });
 function refreshAvatar(review){
  const old=cachedReview;cachedReview=review;
  const p=current(),identity=root.querySelector('.flight-identity');
  if(!p)return;
  badgeView();
  if(identity){
   const image=identity.querySelector('.flight-avatar .profile-avatar'),slot=identity.querySelector('[data-avatar-status]');
   if(image&&image.getAttribute('src')!==avatarSrc(p.avatar))image.src=avatarSrc(p.avatar);
   identity.dataset.review=review?.status||'';
   if(slot)slot.innerHTML=avatarReviewStatus(review,p.avatar.pending);
  }
  if(old?.id===review?.id&&old?.status!==review?.status&&['approved','rejected'].includes(review?.status)&&!approvalsSeen.has(review.id)){
   approvalsSeen.add(review.id);
   sfx(review.status==='approved'?'avatar-approved':'avatar-rejected');
   notify(localizedText('avatar.'+review.status));
   if(review.status==='approved'&&identity&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const portrait=identity.querySelector('.flight-avatar');
    const sparks=document.createElement('i');sparks.className='eval-sparks avatar-sparks';sparks.setAttribute('aria-hidden','true');
    sparks.innerHTML=Array.from({length:10},(_,i)=>'<i style="--ray:'+i+'"></i>').join('');portrait.append(sparks);setTimeout(()=>sparks.remove(),620);
   }
  }
 }
 return {start,auth,badgeView,profileView,closeDropdown,discard,renameView,refreshAvatar};
}
