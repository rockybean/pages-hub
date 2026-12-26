
'use strict';
const $=s=>document.querySelector(s),KEY='beast-era-local-v1',CLOUD_KEY='beast-era-cloud-cache-v1';
const API_PREFIX='/api/beast';
// The legacy store is read-only. Password verifiers never leave this browser.
let db={accounts:[],session:null,settings:{music:45,sfx:65}};
let cloudCache={version:1,accounts:{},settings:{},unsynced:[],clearedCandidates:{},registrationRequests:{}};
let storageOK=true,serverAccount=null,cloudVerified=false,cloudBusy=false,sessionLoading=false,sessionGeneration=0;
let cloudStatus='正在连接账号服务…';
try{const raw=localStorage.getItem(KEY);if(raw){const value=JSON.parse(raw);if(Array.isArray(value.accounts))db.accounts=value.accounts;if(value.settings)db.settings={...db.settings,...value.settings}}}catch{storageOK=false}
try{const raw=localStorage.getItem(CLOUD_KEY);if(raw){const value=JSON.parse(raw);if(value.version===1){if(value.accounts&&typeof value.accounts==='object')cloudCache.accounts=value.accounts;if(value.settings&&typeof value.settings==='object')cloudCache.settings=value.settings;if(Array.isArray(value.unsynced))cloudCache.unsynced=value.unsynced;if(value.clearedCandidates&&typeof value.clearedCandidates==='object')cloudCache.clearedCandidates=value.clearedCandidates;if(value.registrationRequests&&typeof value.registrationRequests==='object')cloudCache.registrationRequests=value.registrationRequests}}}catch{storageOK=false}
for(const key of ['music','sfx']){const value=Number(cloudCache.settings[key]??db.settings[key]);db.settings[key]=Number.isFinite(value)?Math.min(100,Math.max(0,value)):key==='music'?45:65}
function clone(value){return JSON.parse(JSON.stringify(value))}
function mergePendingCopies(value){if(!value||value.version!==1)return;for(const [id,account] of Object.entries(value.accounts||{})){if(!validServerAccount(account)||id!==account.id)continue;const local=cloudCache.accounts[id];if(!local||account.revision>local.revision)cloudCache.accounts[id]=localAccountCopy(account)}cloudCache.clearedCandidates={...value.clearedCandidates,...cloudCache.clearedCandidates};const merged=new Map();for(const item of [...(Array.isArray(value.unsynced)?value.unsynced:[]),...cloudCache.unsynced]){const key=item.candidateId||item.accountId+'|'+item.saveId+'|'+item.updatedAt;if(cloudCache.clearedCandidates[key])continue;const previous=merged.get(key);if(!previous||item.updatedAt>=previous.updatedAt)merged.set(key,item)}cloudCache.unsynced=[...merged.values()]}
function save(){try{const raw=localStorage.getItem(CLOUD_KEY);if(raw){try{mergePendingCopies(JSON.parse(raw))}catch{}}cloudCache.settings={...db.settings};localStorage.setItem(CLOUD_KEY,JSON.stringify(cloudCache));storageOK=true;return true}catch{storageOK=false;return false}}
function current(){return serverAccount}
function isOfficialAccount(account){return cloudVerified&&account===serverAccount&&account?.official===true}
function open(id){const dialog=$(id);if(!dialog.open){dialog.showModal();try{window.BeastAudio?.event('open')}catch{}}}
function notice(msg){$('#noticeText').textContent=msg;open('#notice')}
function canonicalName(name){return String(name).trim().normalize('NFKC').toLowerCase()}
function legacyAccount(name){return db.accounts.find(account=>canonicalName(account.name)===canonicalName(name))}
function newRequestId(){return hex(crypto.getRandomValues(new Uint8Array(16)))}
const cloudErrorMessages={
 host_auth_required:'请先使用此网站的 ChatGPT 登录入口验证身份，再重试。',
 invalid_credentials:'名称或密码不正确。旧账号请使用下方“登录并同步旧账号”。',
 active_account_changed:'当前云端账号已改变，请重新连接并确认账号。',
 revision_conflict:'云端资料或存档已在别处更新，不会覆盖云端。',
 revision_or_selection_conflict:'云端账号或存档已改变，不会覆盖云端。',
 immutable_seed:'存档的固定种子与进度不一致，不能同步。原始本机数据已保留，请先检查这个旧存档。',
 save_changed:'这个栏位的存档已改变，请重新选择。',
 slot_occupied:'该栏位已有云端存档，请重新选择空栏位。',
 name_taken:'此名称已被使用，请使用原账号密码登录，或选择其他名称。',
 rename_cooldown:'每 7 天只能改名一次，请等待下次可修改时间。',
 rate_limited:'尝试过于频繁，请稍等后重试。',
 storage_unavailable:'云端暂时无法保存，请稍后重试。本机原始数据未改变。',
 invalid_name:'请输入 1–16 个字符的名称。',
 invalid_password:'密码至少 6 位，且不能超过 1024 个 UTF-8 字节。',
 invalid_save:'存档数据格式不受支持，原始本机备份仍然保留。',
 invalid_avatar:'头像格式不受支持，请重新选择图片。'
};
class CloudError extends Error{constructor(message,code,status=0){super(message);this.name='CloudError';this.code=code;this.status=status}}
function syncStatus(){const badge=$('#officialBadge');if(badge)badge.hidden=!isOfficialAccount(current());const status=$('#cloudStatus'),text=$('#cloudStatusText'),retry=$('#retryCloud');if(!status)return;const pending=cloudCache.unsynced.filter(item=>item.accountId===current()?.id).length;$('#exportAllUnsynced').hidden=!pending;let message=cloudStatus;if(!message&&!storageOK)message='本机副本无法写入。请检查浏览器存储空间；未同步进度请勿关闭页面。';if(!message&&pending)message='本机有未同步进度，已单独保留。请在对应存档详情查看。';status.hidden=!message;text.textContent=message;retry.hidden=cloudVerified&&!cloudStatus;retry.disabled=cloudBusy||sessionLoading;retry.textContent=sessionLoading?'正在连接…':'重新连接'}
function localAccountCopy(account){const {id,legacyId,name,avatar,customAvatar,renamedAt,createdAt,revision,saves}=account;return clone({id,legacyId,name,avatar,customAvatar,renamedAt,createdAt,revision,saves})}
function validServerAccount(account){return account&&/^#[0-9]{12}$/.test(account.id)&&typeof account.name==='string'&&Number.isSafeInteger(account.revision)&&account.revision>=0&&Array.isArray(account.saves)&&account.saves.length===10&&account.saves.every(item=>item===null||(item&&typeof item.id==='string'&&typeof item.seed==='string'&&typeof item.name==='string'))}
function acceptSession(payload){if(payload?.hostAuthenticated!==true||!(payload.account===null||validServerAccount(payload.account)))throw new CloudError('账号服务返回了无法识别的数据，请重新连接。','invalid_response');serverAccount=payload.account?clone(payload.account):null;cloudVerified=true;cloudStatus='';if(serverAccount){cloudCache.accounts[serverAccount.id]=localAccountCopy(serverAccount);save()}refresh();return serverAccount}
async function api(path,{method='GET',body}={}){
 if(path.startsWith('/saves/')){
  const index=Number(path.split('/').pop());
  const account=clone(serverAccount);
  if(method==='DELETE')account.saves[index]=null;
  else if(body.create)account.saves[index]={...body.create,id:crypto.randomUUID(),createdAt:Date.now(),updatedAt:Date.now()};
  else account.saves[index]={...account.saves[index],...body,updatedAt:Date.now()};
  account.revision++;
  localStorage.setItem('beast.local',JSON.stringify(account));
  return {hostAuthenticated:true,account};
 }

 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),20000);
 let response,payload;
 try{response=await fetch(API_PREFIX+path,{method,credentials:'same-origin',cache:'no-store',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined,signal:controller.signal});try{payload=await response.json()}catch{throw new CloudError('账号服务暂时没有响应，请重新连接。','invalid_response',response.status)}}
 catch(error){if(error instanceof CloudError){if(error.code==='invalid_response'){cloudVerified=false;cloudStatus=error.message;syncStatus()}throw error}cloudVerified=false;cloudStatus=storageOK?'网络连接失败。已写入的本机备份仍然保留，请重新连接后重试。':'网络连接失败，本机备份也无法写入。请勿关闭页面，联网后重试。';syncStatus();throw new CloudError(cloudStatus,'network_error')}
 finally{clearTimeout(timeout)}
 if(!response.ok){const code=payload?.error?.code||payload?.code||'request_failed';const message=typeof payload?.error?.message==='string'?payload.error.message:typeof payload?.message==='string'?payload.message:cloudErrorMessages[code]||(response.status===413?'数据太大，无法同步。原始本机备份仍然保留。':'云端操作未完成，请稍后重试。');if(code==='host_auth_required'||code==='active_account_changed'){cloudVerified=false;cloudStatus=message;syncStatus()}throw new CloudError(message,code,response.status)}
 return payload;
}
async function loadSession(){if(cloudBusy)return false;const generation=++sessionGeneration;sessionLoading=true;syncStatus();try{serverAccount=JSON.parse(localStorage.getItem('beast.local'))||{id:'#000000000001',name:'离线玩家',revision:0,saves:Array(10).fill(null)};cloudVerified=true;cloudStatus='';syncStatus();return true}catch(error){if(generation===sessionGeneration){cloudVerified=false;cloudStatus=error.message;syncStatus()}return false}finally{if(generation===sessionGeneration){sessionLoading=false;syncStatus()}}}
async function mutate(path,body,method='POST',{requireAccount=true}={}){
 if(cloudBusy||sessionLoading)throw new CloudError('正在连接或保存，请稍候再试。','busy');
 if(requireAccount&&(!cloudVerified||!current()))throw new CloudError('请先重新连接云端账号。本机数据和未同步进度仍然保留。','not_connected');
 if(requireAccount&&body.accountId!==current().id)throw new CloudError('账号已改变，请关闭后重新选择。','active_account_changed');
 const generation=++sessionGeneration;cloudBusy=true;syncStatus();
 try{const payload=await api(path,{method,body});if(generation!==sessionGeneration)throw new CloudError('账号状态已改变，请重新连接。','active_account_changed');return acceptSession(payload)}
 catch(error){if(error.status===409){cloudStatus=error.message;cloudBusy=false;await loadSession();cloudStatus=error.message;syncStatus()}throw error}
 finally{cloudBusy=false;syncStatus()}
}
function requireCurrent(){const account=current();if(!account||!cloudVerified)throw new CloudError('请先重新连接云端账号，再进行修改。','not_connected');return account}
async function updateProfile(changes){const account=requireCurrent();return mutate('/profile',{accountId:account.id,expectedRevision:account.revision,...changes},'PATCH')}
function pendingProgress(accountId,saveId){return cloudCache.unsynced.find(item=>item.accountId===accountId&&item.saveId===saveId)}
function keepProgress(candidate){const index=cloudCache.unsynced.findIndex(item=>item.candidateId===candidate.candidateId);if(index<0)cloudCache.unsynced.push(clone(candidate));else cloudCache.unsynced[index]=clone(candidate);const persisted=save();syncStatus();return persisted}
function clearProgress(candidateId){cloudCache.clearedCandidates[candidateId]=Date.now();cloudCache.unsynced=cloudCache.unsynced.filter(item=>item.candidateId!==candidateId);save();syncStatus()}
async function withButton(button,task,onError){if(button.disabled)return;button.disabled=true;try{await task()}catch(error){onError(error.message||'操作未完成，请重试。')}finally{button.disabled=false}}
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close());$('#noticeOk').onclick=()=>$('#notice').close();
$('#retryCloud').onclick=()=>loadSession();
function exportProgress(data,filename){const link=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify({format:'beast-era-progress-backup-v1',data},null,2)],{type:'application/json'}));link.href=url;link.download=filename;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
$('#exportAllUnsynced').onclick=()=>{const account=current();if(!account)return;const candidates=cloudCache.unsynced.filter(item=>item.accountId===account.id);if(candidates.length)exportProgress(candidates,'巨兽纪元-未同步备份-'+account.id.slice(1)+'.json')};
window.addEventListener('storage',event=>{if(event.key===CLOUD_KEY&&event.newValue){try{mergePendingCopies(JSON.parse(event.newValue));syncStatus()}catch{}}});
window.addEventListener('offline',()=>{cloudVerified=false;cloudStatus=storageOK?'当前离线。云端修改已暂停，已写入的本机备份仍然保留。':'当前离线，本机备份也无法写入。请勿关闭页面，联网后重试。';syncStatus()});
window.addEventListener('online',()=>{if(!cloudVerified){cloudStatus='网络已恢复，请重新连接云端账号。';syncStatus()}});
window.addEventListener('beforeunload',event=>{if(cloudBusy||document.body.classList.contains('playing')){event.preventDefault();event.returnValue=''}});
const iconSVG=path=>'<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false" shape-rendering="crispEdges"><path fill="currentColor" d="'+path+'"/></svg>';
function renderEye(shown){const b=$('#togglePassword');b.innerHTML=iconSVG(shown?'M1 1h2v2H1zm2 2h2v2H3zm2 2h2v2H5zm2 2h2v2H7zm2 2h2v2H9zm2 2h2v2h-2zm2 2h2v2h-2zM5 3h6v2H7zM3 5h2v2H3zM1 7h2v2H1zm2 2h2v2H3zm2 2h4v2H5zm6-6h2v2h-2zm2 2h2v2h-2z':'M5 3h6v2H5zM3 5h2v2H3zM1 7h2v2H1zm2 2h2v2H3zm2 2h6v2H5zm6-2h2v2h-2zm2-2h2v2h-2zm-2-2h2v2h-2zM6 6h4v4H6z');b.setAttribute('aria-pressed',String(shown));b.setAttribute('aria-label',shown?'隐藏密码':'显示密码');b.title=shown?'隐藏密码':'显示密码'}renderEye(false);
function fullscreenActive(){return !!(document.fullscreenElement||document.webkitFullscreenElement)}
function syncFullscreen(){const active=fullscreenActive(),b=$('#fullscreen');b.innerHTML=iconSVG(active?'M5 1h2v6H1V5h4zm4 0h2v4h4v2H9zM1 9h6v6H5v-4H1zm8 0h6v2h-4v4H9z':'M1 1h6v2H3v4H1zm8 0h6v6h-2V3H9zM1 9h2v4h4v2H1zm12 0h2v6H9v-2h4z');b.setAttribute('aria-pressed',String(active));b.setAttribute('aria-label',active?'退出全屏':'进入全屏');b.title=active?'退出全屏':'进入全屏'}
let fullscreenBusy=false;
$('#fullscreen').onclick=async()=>{if(fullscreenBusy)return;const root=document.documentElement,enter=root.requestFullscreen||root.webkitRequestFullscreen,leave=document.exitFullscreen||document.webkitExitFullscreen;if(!fullscreenActive()&&!enter){notice('当前浏览器不支持网页全屏。iPhone 的 Safari 可尝试通过“分享 → 添加到主屏幕”打开；这不是浏览器原生全屏。');return}fullscreenBusy=true;$('#fullscreen').disabled=true;try{if(fullscreenActive()){if(leave)await leave.call(document)}else await enter.call(root)}catch{notice('浏览器未允许全屏，请在支持全屏的浏览器中直接打开此链接后再试。')}finally{fullscreenBusy=false;$('#fullscreen').disabled=false;syncFullscreen()}};
document.addEventListener('fullscreenchange',syncFullscreen);document.addEventListener('webkitfullscreenchange',syncFullscreen);syncFullscreen();
const names=['林间木屋','石砌城堡','风车磨坊','钟楼教堂','铁匠工坊','旅人酒馆','守望高塔','粮食谷仓','城门堡垒','王家宫殿'];
function building(ctx,x,y,k,scale=1){ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);const r=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)};const roof=['#a46144','#707e81','#c2a36b','#63758b','#795655','#9d5840','#687c78','#bd8952','#7b7d76','#8a5d68'][k];r(0,0,32,32,'#213e33');r(2,27,28,3,'#63784b');const tower=(x,y,w,h)=>{r(x,y,w,h,'#a5a184');r(x,y,w,3,'#d1c29b');r(x+2,y+6,2,4,'#344a43');r(x,y-3,3,4,roof);r(x+w-3,y-3,3,4,roof)};if([1,6,8,9].includes(k)){tower(4,k===6?4:10,8,k===6?23:17);tower(21,10,7,17);r(10,16,13,11,'#9a977c');if(k===9)tower(13,4,7,23);r(13,22,6,5,'#3a4037')}else{let h=k===3?16:12;r(6,27-h,20,h,'#c1af7e');for(let i=0;i<6;i++)r(3+i*2,11-i,26-i*4,2,roof);r(6,17,20,2,'#6b5941');r(9,14,2,13,'#705c42');r(22,14,2,13,'#705c42');r(14,21,5,6,'#554b36');r(12,16,3,3,'#f1cc6b');r(21,18,3,3,'#f1cc6b');if(k===2){r(15,2,3,18,'#d7cfaa');r(5,11,24,3,'#d7cfaa');r(16,10,2,4,'#735c42')}if(k===3){tower(12,4,7,14);r(14,0,2,6,'#d6c195');r(12,2,6,2,'#d6c195')}if(k===4){r(23,3,4,12,'#898d7c');r(22,23,5,3,'#d89547')}if(k===5){r(23,15,6,5,'#8b633d');r(25,16,2,3,'#f1c77f')}if(k===7){r(4,22,6,5,'#dfb565');r(23,22,6,5,'#dfb565')}}ctx.restore()}
const avatarDrawTokens=new WeakMap();
function avatar(canvas,k,account){const token=(avatarDrawTokens.get(canvas)||0)+1;avatarDrawTokens.set(canvas,token);const data=account?.customAvatar;if(k==='custom'&&typeof data==='string'&&data.length<150000&&/^data:image\/(jpeg|png|webp);base64,/.test(data)){canvas.width=canvas.height=128;canvas.classList.add('custom-avatar-image');const context=canvas.getContext('2d');context.fillStyle='#213e33';context.fillRect(0,0,128,128);const pic=new Image();pic.onload=()=>{if(avatarDrawTokens.get(canvas)!==token)return;context.drawImage(pic,0,0,128,128)};pic.onerror=()=>{if(avatarDrawTokens.get(canvas)===token)avatar(canvas,0)};pic.src=data;return}canvas.width=canvas.height=32;canvas.classList.remove('custom-avatar-image');building(canvas.getContext('2d'),0,0,Number.isInteger(k)&&k>=0&&k<10?k:0)}
for(let i=0;i<10;i++){
 const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',names[i]);b.title=names[i];const c=document.createElement('canvas');c.width=c.height=32;b.append(c);avatar(c,i);
 b.onclick=()=>withButton(b,async()=>{await updateProfile({avatar:i});refresh();renderProfile()},message=>$('#avatarError').textContent=message);$('#avatars').append(b)
}
function refresh(){const a=current();$('#profile').hidden=!a;$('#account').hidden=!!a;if(a){$('#profile span').textContent=a.name;$('#profileAccountNumber').textContent=a.id;avatar($('#profile canvas'),a.avatar,a)}syncStatus()}
function renderProfile(){const a=current();if(!a)return;$('#officialBadge').hidden=!isOfficialAccount(a);$('#accountNumber').value=a.id;$('#accountNumberStatus').textContent='按注册顺序分配的永久编号，不能修改。';avatar($('#largeAvatar'),a.avatar,a);$('#useCustomAvatar').hidden=!a.customAvatar;$('#useCustomAvatar').setAttribute('aria-pressed',String(a.avatar==='custom'));[...$('#avatars').children].forEach((b,i)=>{b.classList.toggle('selected',a.avatar===i);b.setAttribute('aria-pressed',a.avatar===i)});$('#newName').value=a.name;const left=a.renamedAt+7*86400000-Date.now();$('#renameHint').textContent=a.renamedAt&&left>0?'下次可改名：'+new Date(a.renamedAt+7*86400000).toLocaleString('zh-CN'):'每 7 天可改名一次。现在可以修改。'}
$('#profile').onclick=()=>{renderProfile();$('#renameError').textContent='';$('#avatarError').textContent='';open('#identity')};
$('#copyAccountNumber').onclick=async()=>{const a=current();if(!a||!/^#[0-9]{12}$/.test(a.id))return;const input=$('#accountNumber'),status=$('#accountNumberStatus');input.value=a.id;try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(a.id);status.textContent='账号编号已复制。';return}}catch{}input.focus();input.select();input.setSelectionRange(0,input.value.length);let copied=false;try{copied=document.execCommand('copy')}catch{}status.textContent=copied?'账号编号已复制。':'请长按上面的编号并选择复制。';};
$('#logout').onclick=()=>{$('#logoutError').textContent='';open('#confirmLogout')};
$('#cancelLogout').onclick=()=>$('#confirmLogout').close();
$('#acceptLogout').onclick=()=>withButton($('#acceptLogout'),async()=>{const a=requireCurrent();await mutate('/logout',{accountId:a.id,expectedRevision:a.revision});$('#confirmLogout').close();$('#identity').close();$('#password').value='';refresh();$('#account').focus()},message=>$('#logoutError').textContent=message);
let pendingSlot=null,pendingAccount=null,detailSlot=null,detailAccount=null;
function readSlots(account){return Array.from({length:10},(_,i)=>account?.saves?.[i]||null)}
function randomSeed(){return String(crypto.getRandomValues(new Uint32Array(1))[0])}
function seedFor(account,index){const item=readSlots(account)[index];if(item?.seed!==undefined&&item.seed!==null)return String(item.seed);let hash=2166136261;for(const c of account.id+'|'+index+'|'+(item?.createdAt||0)){hash=Math.imul(hash^c.charCodeAt(0),16777619)}return String(hash>>>0)}
function validSaveName(name){return !!name&&[...name].length<=20&&!/[\u0000-\u001f]/.test(name)}
function validSeed(seed){return !!seed&&[...seed].length<=32&&!/[\u0000-\u001f]/.test(seed)}
function renderSlots(){const a=current();if(!a)return;const grid=$('#slotGrid');grid.replaceChildren();readSlots(a).forEach((item,index)=>{const b=document.createElement('button');b.type='button';b.className='pixel save-slot '+(item?'filled':'empty');const label=document.createElement('small'),title=document.createElement('strong');label.textContent='存档 '+String(index+1).padStart(2,'0');title.textContent=item?item.name:'＋ 创建存档';b.title=item?item.name:'创建存档';b.setAttribute('aria-label','存档 '+(index+1)+'，'+(item?item.name:'空栏位，创建存档'));b.append(label,title);b.onclick=()=>{if(item){detailSlot=index;detailAccount=a.id;renderDetails();open('#saveDetails');return}pendingSlot=index;pendingAccount=a.id;$('#saveName').value='';$('#saveSeed').value=randomSeed();$('#saveError').textContent='';$('#saveSlotLabel').textContent='存档 '+(index+1)+' · 名称';open('#createSave');$('#saveName').focus()};grid.append(b)})}
function detailRecord(){const a=current();if(!a||a.id!==detailAccount||!Number.isInteger(detailSlot)||detailSlot<0||detailSlot>=10)return null;const item=readSlots(a)[detailSlot];return item?{account:a,item}:null}
function renderDetails(){const record=detailRecord();if(!record)return;$('#detailTitle').textContent=record.item.name;$('#detailName').value=record.item.name;$('#detailSeed').value=seedFor(record.account,detailSlot);$('#detailError').textContent='';const pending=pendingProgress(record.account.id,record.item.id);$('#unsyncedProgress').hidden=!pending;$('#exportUnsynced').hidden=!pending;$('#unsyncedProgress').textContent=pending?'此存档有本机未同步进度，已单独保留。进入游戏会读取云端进度，不会覆盖这份备份。':''}
$('#exportUnsynced').onclick=()=>{const record=detailRecord(),pending=record&&cloudCache.unsynced.filter(item=>item.accountId===record.account.id&&item.saveId===record.item.id);if(!pending?.length)return;const link=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify({format:'beast-era-progress-backup-v1',data:pending},null,2)],{type:'application/json'}));link.href=url;link.download='巨兽纪元-未同步进度-'+record.account.id.slice(1)+'-'+(detailSlot+1)+'.json';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)};
$('#randomCreateSeed').onclick=()=>$('#saveSeed').value=randomSeed();
$('#start').onclick=()=>{if(!current()){notice(cloudVerified?'请先登录或注册账号。没有账号无法开始游戏。':'账号服务尚未连接，请点击“重新连接”后登录。旧账号和本机备份不会丢失。');return}if(!cloudVerified){notice('请先重新连接云端账号，再开始游戏。本机备份和未同步进度仍然保留。');return}renderSlots();open('#saveSlots')};
$('#cancelSave').onclick=()=>$('#createSave').close();
$('#createSaveForm').onsubmit=async e=>{e.preventDefault();const name=$('#saveName').value.trim(),seed=$('#saveSeed').value.trim(),a=current(),index=pendingSlot,button=$('#createSaveForm button[type=submit]');const fail=t=>$('#saveError').textContent=t;if(!validSaveName(name))return fail('请输入 1–20 个字符的存档名称。');if(!validSeed(seed))return fail('请输入 1–32 个字符的地图种子。');if(!a||a.id!==pendingAccount||!Number.isInteger(index)||index<0||index>=10)return fail('账号或栏位已改变，请关闭后重新选择。');if(readSlots(a)[index])return fail('该栏位已有存档，请选择空栏位。');await withButton(button,async()=>{await mutate('/saves/'+index,{accountId:a.id,expectedRevision:a.revision,create:{name,seed}},'PUT');detailSlot=index;detailAccount=a.id;$('#createSave').close();pendingSlot=null;renderSlots();renderDetails();open('#saveDetails');fail('存档已保存到云端。')},fail)};
$('#saveDetailsForm').onsubmit=async e=>{e.preventDefault();const record=detailRecord(),name=$('#detailName').value.trim(),seed=$('#detailSeed').value.trim();const fail=t=>$('#detailError').textContent=t;if(!record)return fail('存档已改变，请关闭后重新选择。');if(!validSaveName(name))return fail('请输入 1–20 个字符的存档名称。');if(seed!==seedFor(record.account,detailSlot))return fail('地图种子已固定，不能修改。');await withButton($('#saveDetailsForm button[type=submit]'),async()=>{await mutate('/saves/'+detailSlot,{accountId:record.account.id,expectedRevision:record.account.revision,saveId:record.item.id,name},'PUT');renderSlots();renderDetails();fail('修改已保存到云端。')},fail)};
let gameStarting=false;
$('#enterSave').onclick=async()=>{
 if(gameStarting)return;const record=detailRecord();if(!record)return;
 if(!cloudVerified){$('#detailError').textContent='请先重新连接云端账号，再进入游戏。';return}
 const accountId=record.account.id,index=detailSlot,seed=seedFor(record.account,index),saveId=record.item.id,baseRevision=record.account.revision,previousSave=clone(record.item),candidateId=newRequestId();
 if($('#detailName').value.trim()!==record.item.name||$('#detailSeed').value.trim()!==seed){$('#detailError').textContent='请先保存名称的修改，再进入游戏。地图种子不能修改。';return}
 gameStarting=true;$('#enterSave').disabled=true;
 try{
  document.querySelectorAll('dialog[open]').forEach(d=>d.close());document.body.classList.add('playing');
  const ready=await BeastGame.start({seed,name:record.item.name,state:record.item.game,official:isOfficialAccount(record.account),onSaveExit:async state=>{
   const candidate={candidateId,accountId,saveId,slot:index,name:previousSave.name,seed,expectedRevision:baseRevision,game:clone(state),previousSave,updatedAt:Date.now()};const localPersisted=keepProgress(candidate);
   try{
   if(!cloudVerified)await loadSession();
   const a=current(),item=readSlots(a)[index];
   if(!cloudVerified)throw new CloudError('尚未连接云端，游戏仍在暂停中。请联网后重试。','not_connected');
   if(!a||a.id!==accountId||!item||item.id!==saveId||seedFor(a,index)!==seed)throw new CloudError('云端账号或存档已改变，不会覆盖其他存档。','save_changed');
   if(a.revision!==baseRevision){
    // A timeout may have happened after the server committed. Only an exact
    // matching save proves that this candidate has already reached the cloud.
    if(JSON.stringify(item.game)!==JSON.stringify(state))throw new CloudError('云端已出现较新的内容，不能覆盖。','revision_conflict');
   }else await mutate('/saves/'+index,{accountId,expectedRevision:baseRevision,saveId,game:state},'PUT');
   clearProgress(candidateId);document.body.classList.remove('playing');refresh();renderSlots();return true;
   }catch(error){const persisted=localPersisted||storageOK;throw new CloudError((error.message||'云端保存未完成。')+(persisted?' 当前进度已单独保留在本机；刷新后可在存档详情或主菜单导出备份。':' 本机备份也无法写入，请勿关闭页面，可联网重试。'),error.code,error.status)}
  }});
  if(!ready){document.body.classList.remove('playing');notice('地图加载未完成，请重新进入。')}
 }catch{BeastGame.exit();document.body.classList.remove('playing');notice('游戏加载失败，请刷新重试。云端存档与本机备份未改变。')}
 finally{gameStarting=false;$('#enterSave').disabled=false}
};
$('#deleteSave').onclick=()=>{const record=detailRecord();if(!record)return;$('#deleteSaveText').textContent='确定删除“'+record.item.name+'”吗？云端删除后无法恢复。已保留的本机未同步备份不会被删除。';$('#deleteSaveError').textContent='';open('#confirmDeleteSave')};
$('#cancelDeleteSave').onclick=()=>$('#confirmDeleteSave').close();
$('#acceptDeleteSave').onclick=()=>withButton($('#acceptDeleteSave'),async()=>{const record=detailRecord();if(!record)throw Error('存档已改变，请关闭后重新选择。');await mutate('/saves/'+detailSlot,{accountId:record.account.id,expectedRevision:record.account.revision,saveId:record.item.id},'DELETE');$('#confirmDeleteSave').close();$('#saveDetails').close();detailSlot=null;renderSlots()},message=>$('#deleteSaveError').textContent=message);
let registering=false,authBusy=false;
function migrationHint(){const local=legacyAccount($('#username').value);$('#migrateLegacy').hidden=registering||!local;$('#legacyHint').hidden=!local;$('#legacyHint').textContent=local?'检测到本机旧账号：'+local.name+' · 等待云迁移。点击“登录并同步旧账号”会先在本机核验密码，再把名称、头像和 10 个存档同步到此网站的云端。原始本机账号保留不变。':''}
function authMode(reg){if(authBusy)return;registering=reg;$('#loginTab').classList.toggle('selected',!reg);$('#registerTab').classList.toggle('selected',reg);$('#submitAuth').textContent=reg?'注册并登录':'登录';$('#password').autocomplete=reg?'new-password':'current-password';$('#authError').textContent='';migrationHint()}
$('#loginTab').onclick=()=>authMode(false);$('#registerTab').onclick=()=>authMode(true);$('#account').onclick=()=>{if(authBusy)return;$('#password').value='';$('#password').type='password';renderEye(false);authMode(false);open('#auth');migrationHint()};
$('#username').oninput=()=>{if(!authBusy)migrationHint()};
$('#togglePassword').onclick=()=>{const show=$('#password').type==='password';$('#password').type=show?'text':'password';renderEye(show)};
function validName(n){return n.length>=1&&[...n].length<=16&&!/[\u0000-\u001f]/.test(n)}
function hex(bytes){return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('')}
async function derive(password,salt){const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:new TextEncoder().encode(salt),iterations:180000,hash:'SHA-256'},key,256))}
function legacyMigrationData(account,password){return {name:account.name,password,legacyId:account.id,avatar:account.avatar??0,customAvatar:account.customAvatar??null,renamedAt:account.renamedAt||0,saves:readSlots(account).map((item,index)=>item?{name:item.name,seed:seedFor(account,index),createdAt:item.createdAt||0,...(item.updatedAt!==undefined?{updatedAt:item.updatedAt}:{}),...(item.game!==undefined?{game:clone(item.game)}:{})}:null)}}
function setAuthBusy(busy){authBusy=busy;for(const id of ['username','password','loginTab','registerTab','submitAuth','migrateLegacy'])$('#'+id).disabled=busy}
async function submitAuth(mode){
 if(authBusy)return;const n=$('#username').value.trim(),p=$('#password').value;
 if(!validName(n)){$('#authError').textContent='请输入 1–16 个字符的名称。';return}
 if(!p||new TextEncoder().encode(p).length>1024){$('#authError').textContent='请输入密码，最多 1024 个 UTF-8 字节。';return}
 setAuthBusy(true);$('#authError').textContent=mode==='migrate'?'正在本机核验并同步…':'正在连接云端…';
 try{
  const local=legacyAccount(n);
  if(mode==='register'){
   if(local)throw Error('此名称已有本机旧账号。请切换到登录，输入原密码后同步旧账号，避免丢失原有资料。');
   if(p.length<6)throw Error('密码至少需要 6 位。');
   const key='name:'+canonicalName(n);if(!cloudCache.registrationRequests[key]){cloudCache.registrationRequests[key]=newRequestId();save()}
   await mutate('/register',{name:n,password:p,requestId:cloudCache.registrationRequests[key]},'POST',{requireAccount:false});delete cloudCache.registrationRequests[key];save();
  }else if(mode==='migrate'){
   if(!local)throw Error('没有找到这个名称的本机旧账号。请使用登录或注册。');
   if(!crypto.subtle)throw Error('此打开方式不支持安全核验旧密码，请使用 HTTPS 网页或现代浏览器。');
   if(typeof local.salt!=='string'||typeof local.hash!=='string'||await derive(p,local.salt)!==local.hash)throw Error('本机旧账号密码不正确。没有同步或修改任何旧资料。');
   await mutate('/migrate',legacyMigrationData(local,p),'POST',{requireAccount:false});
  }else await mutate('/login',{name:n,password:p},'POST',{requireAccount:false});
  $('#password').value='';$('#auth').close();refresh();
 }catch(error){$('#authError').textContent=error.message||'登录未完成，请重试。'}finally{setAuthBusy(false)}
}
$('#authForm').onsubmit=e=>{e.preventDefault();return submitAuth(registering?'register':'login')};
$('#migrateLegacy').onclick=()=>submitAuth('migrate');
$('#auth').addEventListener('close',()=>{$('#password').value='';$('#password').type='password';renderEye(false)});
$('#renameForm').onsubmit=async e=>{e.preventDefault();const a=current(),n=$('#newName').value.trim();const fail=t=>$('#renameError').textContent=t;if(!a)return fail('请先登录。');if(!validName(n))return fail('请输入 1–16 个字符的名称。');if(n===a.name)return fail('名称未改变。');await withButton($('#renameForm button[type=submit]'),async()=>{await updateProfile({name:n});refresh();renderProfile();fail('名称已保存到云端。')},fail)};
$('#settings').onclick=()=>open('#options');
function levels(){try{window.BeastAudio?.setLevels(db.settings)}catch{}}
function initAudio(){try{levels();const result=window.BeastAudio?.unlock();result?.catch?.(()=>{})}catch{}}
levels();
document.addEventListener('pointerdown',initAudio,{passive:true});
// Safari may grant audio activation at gesture completion rather than touch-down.
// Capture also covers gameplay controls that stop propagation. Saved levels stay unchanged.
document.addEventListener('touchend',initAudio,{passive:true,capture:true});
document.addEventListener('pointerup',initAudio,{passive:true,capture:true});
document.addEventListener('keydown',e=>{if(!e.repeat)initAudio()},{passive:true});
document.addEventListener('click',e=>{const button=e.target.closest?.('button');if(button&&!button.closest?.('#gameRoot')){initAudio();try{window.BeastAudio?.event('click')}catch{}}});
document.addEventListener('pointerover',e=>{const button=e.target.closest?.('button');if(e.pointerType==='mouse'&&button&&!button.closest?.('#gameRoot')&&!button.contains?.(e.relatedTarget)){try{window.BeastAudio?.event('hover')}catch{}}},{passive:true});
document.querySelectorAll('dialog').forEach(dialog=>dialog.addEventListener('close',()=>{try{window.BeastAudio?.event('close')}catch{}}));
for(const id of ['sfx','music']){$('#'+id).value=db.settings[id];$('#'+id+'Value').textContent=db.settings[id]+'%';$('#'+id).oninput=e=>{db.settings[id]=+e.target.value;$('#'+id+'Value').textContent=db.settings[id]+'%';levels();if(id==='sfx'){try{window.BeastAudio?.event('click')}catch{}}$('#settingsError').textContent=save()?'':'设置无法保存，下次打开会恢复默认。'}}refresh();loadSession();
// The menu is original, procedurally drawn pixel art. Cache tree sprites so the
// animated scene does not rebuild thousands of canopy pixels on every frame.
function paintTitle(){
 const title=$('#title'),tc=title.getContext('2d');tc.clearRect(0,0,240,45);tc.imageSmoothingEnabled=false;
 tc.font='38px BeastPixel';tc.textAlign='center';
 tc.fillStyle='#102b25';for(const [x,y] of [[118,35],[122,35],[120,31],[120,39]])tc.fillText('巨兽纪元',x,y);
 tc.fillStyle='#4e4431';tc.fillText('巨兽纪元',120,38);tc.fillStyle='#a0824d';tc.fillText('巨兽纪元',120,35);
 const gold=tc.createLinearGradient?.(0,3,0,34);if(gold){gold.addColorStop(0,'#fff3cb');gold.addColorStop(.54,'#f1d69b');gold.addColorStop(.56,'#d9b574');gold.addColorStop(1,'#b58d51')}tc.fillStyle=gold||'#f1d69b';tc.fillText('巨兽纪元',120,32);
 for(const x of [15,222]){tc.fillStyle='#bba169';tc.fillRect(x,40,3,1);tc.fillRect(x+1,39,1,3)}
 tc.fillStyle='#bba169';tc.fillRect(22,40,47,1);tc.fillRect(171,40,47,1);tc.fillStyle='#8b875c';tc.fillRect(71,40,14,1);tc.fillRect(155,40,14,1);
}
document.fonts.ready.then(paintTitle);paintTitle();
const canvas=$('#world'),ctx=canvas.getContext('2d');let w,h;
const creature=document.createElement('canvas');creature.width=260;creature.height=190;const bc=creature.getContext('2d');
const menuMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
const menuTrees=new Map(),menuDetail=Array.from({length:150},(_,i)=>({x:hash(i+10),y:hash(i+401),size:hash(i+913),color:i%5}));
let menuClock=0,menuLastFrame=null,menuLastPaint=-Infinity;
function resize(){const ratio=Math.max(.1,innerWidth/Math.max(1,innerHeight));w=ratio<1?320:640;h=Math.round(w/ratio);if(h>900){h=900;w=Math.max(1,Math.round(h*ratio))}canvas.width=w;canvas.height=h;ctx.imageSmoothingEnabled=false;menuLastPaint=-Infinity}
addEventListener('resize',resize);resize();
function px(c,x,y,a,b,color){c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(a)),Math.max(1,Math.round(b)))}
function poly(c,points,color){c.fillStyle=color;c.beginPath();points.forEach((v,i)=>i?c.lineTo(Math.round(v[0]),Math.round(v[1])):c.moveTo(Math.round(v[0]),Math.round(v[1])));c.closePath();c.fill()}
function hash(n){return((Math.sin(n*127.1+311.7)*43758.5453)%1+1)%1}
const MENU_TREE_COLORS=[
 {bark:['#697d69','#8f9576','#5e7669'],leaf:['#738b74','#8c9e7d','#9fa884','#647f6d','#81967a']},
 {bark:['#455b48','#78805a','#344d40'],leaf:['#355e4c','#587a53','#718d5b','#2b5346','#466c4e']},
 {bark:['#253f34','#546147','#1b362d'],leaf:['#163e34','#2c5941','#446c48','#10372f','#214d39']}
];
function leaf(c,x,y,size,colors,seed){
 // Interlocking stepped boughs, not noisy rectangles on a circular canopy.
 const silhouette=[[-.9,.12],[-1,-.06],[-.85,-.06],[-.85,-.3],[-.64,-.3],[-.64,-.48],[-.27,-.48],[-.27,-.59],[.16,-.59],[.16,-.48],[.56,-.48],[.56,-.32],[.83,-.32],[.83,-.13],[1,-.13],[1,.14],[.81,.14],[.81,.34],[.41,.34],[.41,.48],[-.05,.48],[-.05,.4],[-.55,.4],[-.55,.25],[-.9,.25]];
 poly(c,silhouette.map(([a,b])=>[x+a*size,y+b*size]),colors[3]);
 for(let j=0;j<7;j++){
  const xx=x+([-0.53,-.08,.4,-.66,-.22,.27,.65][j])*size,yy=y+([-.27,-.38,-.25,.04,.08,.06,.1][j])*size,r=size*(.25+hash(seed+j)*.09);
  poly(c,[[xx-r,yy],[xx-r,yy-r*.28],[xx-r*.55,yy-r*.28],[xx-r*.55,yy-r*.52],[xx+r*.35,yy-r*.52],[xx+r*.35,yy-r*.34],[xx+r,yy-r*.34],[xx+r,yy+r*.23],[xx+r*.55,yy+r*.23],[xx+r*.55,yy+r*.48],[xx-r*.5,yy+r*.48],[xx-r*.5,yy+r*.2],[xx-r,yy+r*.2]],colors[j<3?1:0]);
  px(c,xx-r*.55,yy-r*.52,r*.8,1,colors[2]);
  if(j<4){px(c,xx-r*.77,yy-r*.24,r*.4,2,colors[2]);px(c,xx+r*.25,yy+r*.23,r*.45,1,colors[4])}
 }
 for(let j=0;j<8;j++){const xx=x+(hash(seed+j+81)*1.4-.7)*size,yy=y+(hash(seed+j+97)*.55-.3)*size;px(c,xx,yy,2,1,j%3?colors[4]:colors[2])}
}
function menuTreeSprite(layer,variant,pineTree=false){
 const key=layer+':'+variant+':'+pineTree;if(menuTrees.has(key))return menuTrees.get(key);
 const sprite=document.createElement('canvas');sprite.width=128;sprite.height=155;const c=sprite.getContext('2d'),pal=MENU_TREE_COLORS[layer],seed=variant*53+layer*119;c.translate(64,151);
 if(pineTree){
  px(c,-3,-111,6,113,pal.bark[0]);px(c,-1,-106,2,105,pal.bark[1]);
  for(let i=0;i<6;i++){const width=10+i*6,y=-137+i*19;poly(c,[[-width,y+32],[-width+6,y+23],[-width+4,y+23],[0,y],[width-4,y+23],[width-7,y+23],[width,y+32]],pal.leaf[i%2?0:3]);px(c,-width+7,y+28,width-2,2,pal.leaf[1]);px(c,-width+11,y+26,width*.6,1,pal.leaf[2])}
 }else{
  const lean=(variant%3-1)*5;
  poly(c,[[-9,0],[-6,-46],[-5+lean,-84],[-17+lean,-107],[-13+lean,-109],[1+lean,-89],[3+lean,-121],[8+lean,-122],[8+lean,-81],[24,-104],[27,-102],[10,-64],[12,-16],[19,0]],pal.bark[0]);
  poly(c,[[-5,0],[-2,-53],[1+lean,-83],[4+lean,-113],[6+lean,-111],[6,-58],[3,-10],[8,0]],pal.bark[1]);
  for(let j=0;j<9;j++){px(c,-4+(j%3)*4,-8-j*8,2,5,pal.bark[2]);if(j%3===0)px(c,2,-12-j*8,2,2,pal.bark[1])}
  poly(c,[[-22,0],[-7,-10],[10,-10],[25,1]],pal.bark[0]);px(c,-12,-1,10,2,pal.leaf[1]);
  leaf(c,-27,-78,24,pal.leaf,seed);leaf(c,29,-85,26,pal.leaf,seed+60);leaf(c,-22,-108,29,pal.leaf,seed+110);leaf(c,18,-116,31,pal.leaf,seed+160);leaf(c,-2,-133,27,pal.leaf,seed+210);leaf(c,0,-94,29,pal.leaf,seed+260);
 }
 menuTrees.set(key,sprite);return sprite;
}
function oak(x,y,s,layer,seed){const sprite=menuTreeSprite(layer,Math.abs(seed)%4);ctx.drawImage(sprite,Math.round(x-64*s),Math.round(y-151*s),Math.round(128*s),Math.round(155*s))}
function pine(x,y,s,layer,seed=0){const sprite=menuTreeSprite(layer,Math.abs(seed)%3,true);ctx.drawImage(sprite,Math.round(x-64*s),Math.round(y-151*s),Math.round(128*s),Math.round(155*s))}
function menuFern(x,y,s,seed){
 const colors=['#355b3b','#4c7046','#7b8c51'];px(ctx,x,y-11*s,s,14*s,colors[0]);for(let j=0;j<5;j++){const spread=(5-j)*s;px(ctx,x-spread,y-j*3*s,spread,s*2,colors[seed%2]);px(ctx,x+s,y-j*3*s-s,spread,s*2,colors[1]);px(ctx,x-spread,y-j*3*s-s,2*s,s,colors[2])}
}
function houseBase(x,y,width,height,roof,kind){const c=bc;px(c,x-1,y,width+2,height+2,'#403c2c');px(c,x,y,width,height,'#d2ba86');px(c,x,y+height-4,width,4,'#9c946a');px(c,x+2,y+2,width-4,2,'#e7d5a3');px(c,x+3,y,2,height,'#6c5135');px(c,x+width-5,y,2,height,'#6c5135');px(c,x,y+7,width,2,'#7d5e3b');poly(c,[[x,y+8],[x+width-4,y+height],[x+width-1,y+height],[x+3,y+8]],'#9a8052');px(c,x+Math.floor(width/2)-3,y+height-10,6,10,'#574b32');px(c,x+Math.floor(width/2)-2,y+height-9,3,8,'#84704a');px(c,x+Math.floor(width/2)+1,y+height-5,1,1,'#e9cc74');for(let j=0;j<2;j++){let xx=x+5+j*(width-14);px(c,xx,y+3,5,5,'#4f4731');px(c,xx+1,y+4,3,3,'#f4d780');px(c,xx+2,y+3,1,5,'#917442')}poly(c,[[x-4,y+1],[x-4,y-2],[x+width/2,y-16],[x+width+4,y-2],[x+width+4,y+1]],'#483e2f');poly(c,[[x-2,y-2],[x+width/2,y-14],[x+width+2,y-2]],roof);for(let j=0;j<4;j++)px(c,x+width/2-j*4-2,y-13+j*3,j*8+4,1,j%2?'#b0754b':'#d1945c');px(c,x+width-8,y-17,4,12,'#77796a');px(c,x+width-9,y-18,6,2,'#a2a28a');if(kind===1){px(c,x-3,y+height-5,5,5,'#846d40');px(c,x+width-1,y+height-6,4,6,'#b99a59')}}
function house(x,y,width,height,roof,kind){
 houseBase(x,y,width,height,roof,kind);
 const c=bc;
 // Right wall recedes, with exposed beams and a dark eave over plaster.
 poly(c,[[x+width-7,y+1],[x+width,y-2],[x+width,y+height],[x+width-7,y+height]],'#a29770');
 px(c,x+width-8,y+1,2,height,'#695239');px(c,x+width-1,y,1,height,'#4d4533');
 px(c,x-1,y+1,width+2,2,'#654d35');px(c,x+1,y+3,2,height-5,'#f0d6a0');
 for(let row=0;row<4;row++){const yy=y-11+row*3,span=5+row*7,left=x+width/2-span/2;
  px(c,left,yy,span,1,row%2?'#c38c59':'#d3a267');
  for(let col=0;col<span/5;col++)px(c,left+col*5+(row%2)*2,yy+1,1,2,'#85583e');
 }
 px(c,x+width/2-2,y-15,5,2,'#e0b77b');
 px(c,x+4,y+9,6,2,'#4e4b35');px(c,x+4,y+8,6,1,'#e3c98d');
 if(kind){px(c,x+3,y+7,7,2,'#65804e');px(c,x+4,y+6,1,2,'#d9ae68');px(c,x+8,y+6,1,2,'#c6714b')}
}
function villager(x,y,t,k){const c=bc,walk=Math.floor(t*6+k)%2;px(c,x,y-7,3,3,'#d7ae7b');px(c,x-1,y-8,4,2,k%2?'#735239':'#ba9656');px(c,x-1,y-4,5,4,['#b96946','#d4b565','#6f9390','#966b83'][k%4]);px(c,x-2,y-3,1,3,'#d7ae7b');px(c,x+4,y-3,1,3,'#d7ae7b');px(c,x,y,1,2+walk,'#3e4031');px(c,x+3,y,1,3-walk,'#3e4031')}
function paintBeast(t,reduced=false){const c=bc;c.clearRect(0,0,260,190);const R=(x,y,a,b,col)=>px(c,x,y,a,b,col);c.save();c.translate(0,Math.round(Math.sin(t*2.8)*1));
// Four articulated, broad pillar legs. The near knees and toes catch the light.
for(let i=0;i<4;i++){
 const x=[69,161,43,139][i],phase=t*2.8+(i%2)*Math.PI,foot=Math.round(Math.sin(phase)*5),lift=Math.max(0,Math.round(Math.cos(phase)*3)),near=i>1;
 poly(c,[[x-2,118],[x+21,118],[x+23,132],[x+17,146],[x+18+foot,159-lift],[x+21+foot,163-lift],[x+21+foot,168-lift],[x-8+foot,168-lift],[x-8+foot,162-lift],[x-3+foot,157-lift],[x,141],[x-4,130]],near?'#314b3b':'#304d40');
 poly(c,[[x+1,121],[x+17,121],[x+19,133],[x+12,145],[x+14+foot,159-lift],[x+17+foot,164-lift],[x-4+foot,164-lift],[x+1+foot,156-lift],[x+4,140]],near?'#87916a':'#526c51');
 if(near){poly(c,[[x+1,125],[x+8,124],[x+10,137],[x+7,144],[x+6+foot,158-lift],[x+1+foot,161-lift],[x+3,140]],'#a6ad7b');R(x+3,137,9,2,'#536b4c');R(x+5,143,6,1,'#b8b987')}
 R(x-4+foot,161-lift,22,2,near?'#a2a675':'#6a805c');
 for(let j=0;j<3;j++){R(x-3+foot+j*7,163-lift,5,3,near?'#d6cda0':'#969c76');R(x-3+foot+j*7,163-lift,3,1,near?'#f0dfad':'#b2af87')}
}
poly(c,[[41,117],[22,126],[8,122],[4,117],[18,120],[31,107]],'#71815c');poly(c,[[25,113],[10,115],[4,111],[18,110]],'#9ba071');
// Outlined rounded, armored body.
poly(c,[[35,94],[48,76],[72,67],[150,67],[179,81],[193,102],[189,129],[174,144],[62,145],[37,131]],'#344b38');poly(c,[[38,96],[50,79],[73,71],[151,71],[176,84],[188,103],[185,128],[171,139],[63,141],[41,129]],'#718360');poly(c,[[48,97],[62,82],[85,77],[149,77],[172,91],[176,115],[157,125],[71,127],[47,115]],'#8f9b6c');poly(c,[[43,117],[65,130],[157,129],[181,117],[179,131],[167,139],[64,139],[43,129]],'#596f50');
// Large interlocked armor scutes describe the curvature, with dark seams and chipped edges.
for(let row=0;row<3;row++)for(let col=0;col<6;col++){
 const x=48+col*21+(row%2)*9,y=88+row*14;if(x>169)continue;
 const pw=Math.min(23,181-x),dark=row===2;
 poly(c,[[x,y+3],[x+5,y],[x+pw-5,y],[x+pw,y+5],[x+pw-2,y+11],[x+pw-7,y+14],[x+4,y+12]],'#415c42');
 poly(c,[[x+2,y+4],[x+6,y+1],[x+pw-6,y+1],[x+pw-2,y+5],[x+pw-4,y+10],[x+pw-8,y+12],[x+5,y+10]],dark?'#6f8458':(col+row)%3?'#929f6d':'#a5ad79');
 poly(c,[[x+3,y+4],[x+7,y+2],[x+pw-6,y+2],[x+pw-9,y+5],[x+7,y+6],[x+6,y+9]],dark?'#8c9c68':'#bcc38d');
 R(x+7,y+3,Math.max(2,pw-14),1,dark?'#a6b17d':'#d9d49d');R(x+pw-8,y+10,4,1,'#536d48');
 if((col+row)%3===0){R(x+8,y+7,2,2,'#778d58');R(x+10,y+8,3,1,'#687f50')}
}
// Neck fold and shoulder ridge make the weight of the settlement readable.
poly(c,[[163,88],[174,93],[183,106],[179,123],[169,133],[165,130],[175,116],[174,104]],'#b0b788');
R(168,100,3,5,'#d0cd96');R(175,111,2,6,'#607a50');
// Long neck, gentle ancient face, ear, horns and amber eye.
poly(c,[[172,88],[190,85],[201,98],[209,105],[235,105],[248,114],[249,125],[239,132],[214,132],[194,123],[181,124]],'#344b38');poly(c,[[179,91],[190,90],[199,103],[211,111],[235,109],[244,116],[245,124],[238,128],[215,128],[198,119],[185,120]],'#8a956c');poly(c,[[187,102],[199,115],[215,122],[241,121],[241,126],[215,128],[197,121]],'#6c805a');R(218,111,8,3,'#aeb18a');R(224,113,5,4,'#344638');R(225,113,2,Math.sin(t*.19)> .998?1:2,'#ffd789');R(239,116,3,2,'#506346');R(233,126,10,2,'#4c6447');poly(c,[[200,106],[194,95],[193,87],[200,91],[206,103]],'#bab38a');poly(c,[[214,107],[211,97],[215,98],[220,106]],'#d4c9a0');R(242,126,3,7,'#e0cfa2');R(242,126,2,4,'#f0e0b6');
// Faceted brow, cheek scales, nostril, and a small hanging moss beard.
poly(c,[[215,110],[221,107],[230,108],[233,111],[222,111]],'#c2bd8b');
R(225,113,1,1,'#fff1c2');R(226,116,3,1,'#53694b');R(235,114,5,1,'#b5b487');
R(240,116,2,2,'#344f3c');R(234,124,5,1,'#afae80');
for(let j=0;j<4;j++){R(202+j*4,119+j%2,3,2,'#a3ab79');R(215+j*4,130,2,3+j%3,'#577349')}
// Turf island: soil sides, moss and small rock edges.
poly(c,[[40,77],[47,65],[70,60],[153,60],[177,70],[182,79],[170,85],[55,86]],'#354932');poly(c,[[42,73],[57,64],[151,63],[173,71],[177,77],[167,81],[55,82]],'#8a9655');for(let j=0;j<22;j++){R(47+j*6,78+(j%3),4,3,j%2?'#a2aa64':'#566d41');if(j%4===0)R(48+j*6,81,3,6,'#657e44')}R(58,74,104,3,'#cbb984');R(74,72,72,2,'#e0cc95');
// Exposed rock strata anchor the soil shelf to the shell.
for(let i=0;i<10;i++){const x=49+i*12,y=82+(i%3===1?1:0);R(x,y,10,3,'#4e6042');R(x+1,y,8,1,'#b0a87a');R(x+2,y+3,6,2,'#71814e');if(i%3===0){R(x+4,y+2,2,6,'#79914c');R(x+6,y+5,2,4,'#94a55a')}}
// Tiny village: stone watchtower, timber cottages, golden windows.
R(117,35,17,34,'#555b4a');R(119,35,13,32,'#a7a48a');for(let j=0;j<7;j++){R(119+(j%2)*4,39+j*4,6,1,'#797f6b');R(128,39+j*4,3,1,'#c1ba99')}R(116,32,19,6,'#bdb38d');for(let j=0;j<4;j++)R(116+j*5,28,3,6,'#a49e7f');R(124,43,4,7,'#3f4c3f');R(125,44,2,4,'#e6c36a');R(123,59,5,9,'#4d5141');R(126,12,1,17,'#d0b67b');poly(c,[[127,13],[141,15+Math.sin(t*2)*2],[137,19+Math.sin(t*2+.6)*2],[127,21]],'#b96845');R(129,15,3,2,'#e6c478');house(53,53,28,20,'#b27446',1);house(83,48,30,21,'#a45c43',0);house(139,53,28,20,'#92664b',1);
// Well, flower boxes, sacks, railings and ladder.
R(108,70,9,5,'#767e61');R(109,69,7,2,'#c4bc91');R(110,70,5,2,'#394e42');R(107,64,1,8,'#9e8550');R(117,64,1,8,'#9e8550');R(106,63,13,2,'#b9a064');for(let j=0;j<3;j++){R(57+j*5,75,3,2,'#a96944');R(57+j*5,73,2,2,'#d5b660')}for(let j=0;j<14;j++){R(45+j*9,78,2,8,'#756644');R(45+j*9,78,1,6,'#c6b27b');R(45+j*9,80,9,1,'#b49b66')}for(let j=0;j<8;j++){R(86+j,86+j*4,13,1,'#bb9e6e');R(86+j,86+j*4,1,4,'#765f40');R(98+j,86+j*4,1,4,'#765f40')}
// Five villagers stroll independently in front of the buildings.
for(let i=0;i<5;i++){const phase=(t*(4+i*.6)+i*23)%210,xx=53+(phase<105?phase:210-phase);villager(xx,75+(i%2)*3,t,i)}
// Slow drifting square chimney smoke.
for(let i=0;i<(reduced?2:6);i++){let age=(t*.8+i*.47)%3;let x=105+Math.sin(age+i)*3+age*2,y=29-age*7; c.globalAlpha=(1-age/3)*.45;R(x,y,3+age,2+age,'#d9d0ac')}c.globalAlpha=1;c.restore()}

function paintMenuSky(ground){
 const sky=['#607c75','#6d867a','#80927e','#94a188','#a8ad8e','#b9b997','#c8c3a0'];
 for(let i=0;i<18;i++)px(ctx,0,i*ground/18,w,Math.ceil(ground/18),sky[Math.min(6,Math.floor(i/3))]);
 const sx=w*.71,sy=ground*.32;
 ctx.globalAlpha=.11;px(ctx,sx-34,sy-22,68,46,'#f4e2aa');px(ctx,sx-24,sy-31,48,64,'#f4e2aa');ctx.globalAlpha=.27;px(ctx,sx-17,sy-15,34,32,'#f1dda4');
 ctx.globalAlpha=1;poly(ctx,[[sx-9,sy-12],[sx+9,sy-12],[sx+9,sy-9],[sx+13,sy-9],[sx+13,sy+9],[sx+9,sy+9],[sx+9,sy+13],[sx-9,sy+13],[sx-9,sy+9],[sx-13,sy+9],[sx-13,sy-9],[sx-9,sy-9]],'#e5d6a4');
 for(let layer=0;layer<3;layer++){
  const ridge=[[0,ground]];for(let x=0;x<=w+24;x+=24)ridge.push([x,ground*(.58+layer*.11)-hash(x/24+layer*31)*18]);ridge.push([w,ground]);poly(ctx,ridge,['#8c9c87','#7b927e','#6c8775'][layer]);
 }
}
function paintMenuGround(t,ground){
 const floor=['#748459','#697d50','#5d7448','#506c40','#415f37','#355431'];
 for(let i=0;i<20;i++)px(ctx,0,ground+i*(h-ground)/20,w,Math.ceil((h-ground)/20),floor[Math.min(5,Math.floor(i/3))]);
 // The path bends through the clearing rather than slicing across the trees.
 poly(ctx,[[w*.4,ground-2],[w*.52,ground-2],[w*.69,ground+22],[w*.67,ground+48],[w*.43,ground+91],[w*.31,h],[w*.02,h],[w*.25,ground+80],[w*.56,ground+39]],'#8c8c60');
 poly(ctx,[[w*.43,ground],[w*.5,ground],[w*.63,ground+25],[w*.61,ground+43],[w*.34,ground+94],[w*.22,h],[w*.12,h],[w*.3,ground+85],[w*.59,ground+35]],'#aca076');
 ctx.globalAlpha=.38;poly(ctx,[[w*.42,ground],[w*.49,ground],[w*.58,ground+25],[w*.48,ground+49],[w*.29,h],[w*.23,h],[w*.4,ground+47],[w*.54,ground+26]],'#c5b385');ctx.globalAlpha=1;
 for(let i=0;i<menuDetail.length;i++){
  const d=menuDetail[i],depth=d.y,xx=((d.x*w-t*(3+depth*8))%w+w)%w,yy=ground+depth*(h-ground);
  px(ctx,xx,yy,2+d.size*4,1,['#83915a','#5b7446','#91a365','#4b693d','#b3a774'][d.color]);
  if(i%6===0){px(ctx,xx+1,yy-2,1,3,'#8e9c60');px(ctx,xx+3,yy-1,1,2,'#657d46')}
 }
 // Long leafy shadows tie the canopy and floor together.
 ctx.globalAlpha=.14;for(let i=0;i<7;i++){const x=i*w/6-((t*2)%45);poly(ctx,[[x,ground+10],[x+8,ground+10],[x-44,h],[x-79,h]],'#173e32')}ctx.globalAlpha=1;
}
function paintMenuLight(t,ground){
 const drift=Math.sin(t*.14)*3;
 ctx.globalAlpha=.055;for(let i=0;i<4;i++){const x=w*.56+i*21+drift;poly(ctx,[[x,0],[x+9,0],[x-68,ground+75],[x-113,ground+75]],'#fff0bf')}
 ctx.globalAlpha=.045;poly(ctx,[[w*.69,0],[w*.73,0],[w*.48,ground+48],[w*.33,ground+48]],'#fff1c5');ctx.globalAlpha=1;
}
function paintMenuMotes(t,ground,reduced){
 const count=reduced?4:18;
 for(let i=0;i<count;i++){
  const x=(hash(i+821)*w+t*(.7+hash(i+11)))%w,y=ground*.23+hash(i+991)*ground*.9+Math.sin(t*.6+i)*3;
  ctx.globalAlpha=.14+Math.max(0,Math.sin(t*.7+i*3))*.32;px(ctx,x,y,i%7===0?2:1,1,i%3?'#e6d39b':'#f6e2a5');
 }
 ctx.globalAlpha=1;
}
function draw(ms){
 requestAnimationFrame(draw);
 const idle=document.hidden||document.body.classList.contains('playing');
 if(idle){menuLastFrame=null;return}
 const elapsed=menuLastFrame===null?0:Math.min(.05,Math.max(0,(ms-menuLastFrame)/1000));menuLastFrame=ms;
 const reduced=!!menuMotion?.matches;menuClock+=elapsed*(reduced?.3:1);
 if(ms-menuLastPaint<(reduced?50:1000/30))return;menuLastPaint=ms;
 const t=menuClock,wide=innerWidth>innerHeight,short=wide&&innerHeight<500,ground=h*(wide?.6:.56);
 ctx.imageSmoothingEnabled=false;ctx.globalAlpha=1;paintMenuSky(ground);
 // Three independently moving forest planes, each with a stable tree identity.
 const farTravel=t*1.1,farIndex=Math.floor(farTravel/36);
 for(let i=-2;i<w/36+3;i++){const id=i+farIndex,xx=i*36-farTravel%36;pine(xx,ground-16+hash(id+80)*8,.57+hash(id+20)*.2,0,id)}
 ctx.globalAlpha=.07;px(ctx,0,ground-32,w,20,'#c9c9a5');px(ctx,0,ground-14,w,9,'#d7cfaa');ctx.globalAlpha=1;
 const midTravel=t*2.5,midIndex=Math.floor(midTravel/76);
 for(let i=-2;i<w/76+3;i++){const id=i+midIndex,xx=i*76-midTravel%76;oak(xx,ground+hash(id+160)*7,.75+hash(id+101)*.18,0,id)}
 paintMenuGround(t,ground);
 const nearTravel=t*5,nearIndex=Math.floor(nearTravel/113);
 for(let i=-2;i<w/113+2;i++){const id=i+nearIndex,xx=i*113-nearTravel%113;if(xx<w*.2||xx>w*.81){ctx.globalAlpha=.2;poly(ctx,[[xx-9,ground+12],[xx+12,ground+12],[xx-38,ground+48],[xx-65,ground+48]],'#193e31');ctx.globalAlpha=1;oak(xx,ground+12+hash(id+171)*8,.97+hash(id+155)*.18,1,id)}}
 paintMenuLight(t,ground);
 // The feet and their contact shadow share one position; no floating creature.
 paintBeast(t,reduced);
 const scale=short?Math.min(w*.47/260,h*.7/190):wide?Math.min(w*.54/260,h*.61/190):Math.min(w*.91/260,h*.44/190);
 const cx=short?w*.26:w*.49,cy=short?h*.61:h*.43,top=Math.round(cy-91*scale),left=Math.round(cx-130*scale+Math.sin(t*.22)*2);
 ctx.globalAlpha=.13;poly(ctx,[[left+27*scale,top+166*scale],[left+198*scale,top+166*scale],[left+220*scale,top+174*scale],[left+11*scale,top+176*scale]],'#17382d');
 ctx.globalAlpha=.25;px(ctx,left+39*scale,top+165*scale,143*scale,5*scale,'#17382d');ctx.globalAlpha=1;ctx.drawImage(creature,left,top,Math.round(260*scale),Math.round(190*scale));
 // Dark, irregular edge trees frame the village without covering its skyline.
 oak(-25,ground+66,1.6,2,90);oak(w+35,ground+74,1.7,2,113);
 for(let i=0;i<17;i++){
  const x=hash(i+700)*w,y=h-8-hash(i+900)*Math.min(95,h*.2);if(x>w*.3&&x<w*.72)continue;
  menuFern(x,y,.8+hash(i+350)*.8,i);
  if(i%5===0){px(ctx,x+13,y+1,7,3,'#273e2f');px(ctx,x+14,y-1,5,2,'#65714a');px(ctx,x+16,y-3,2,3,'#b8ad80');px(ctx,x+14,y-4,6,2,'#b78b58');px(ctx,x+15,y-4,2,1,'#dfc58b')}
 }
 paintMenuMotes(t,ground,reduced);
 // Soft stepped edge shade replaces the old hard horizontal overlay.
 for(let i=0;i<7;i++){ctx.globalAlpha=.012+i*.003;px(ctx,0,h*(.64+i*.045),w,h,'#0a241f');ctx.globalAlpha=.035;px(ctx,0,0,6+i*3,h,'#092720');px(ctx,w-6-i*3,0,6+i*3,h,'#092720')}
 ctx.globalAlpha=1;
}
requestAnimationFrame(draw);


// Custom avatar decoding and cropping are local. Only the confirmed 128×128 result is synced.
let avatarUploadGeneration=0,pendingAvatar=null;
function avatarFileProblem(file){if(!file||!['image/png','image/jpeg','image/webp'].includes(file.type))return '请选择 PNG、JPEG 或 WebP 图片，不支持此文件类型。';if(file.size>5*1024*1024)return '图片不能超过 5 MB。';if(file.size===0)return '图片文件为空。';return ''}
function avatarSignatureMatches(bytes,type){if(type==='image/png')return [137,80,78,71,13,10,26,10].every((n,i)=>bytes[i]===n);if(type==='image/jpeg')return bytes[0]===255&&bytes[1]===216&&bytes[2]===255;return type==='image/webp'&&String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP'}
function decodeAvatarFile(file){return new Promise((resolve,reject)=>{const url=URL.createObjectURL(file),pic=new Image();pic.onload=()=>{URL.revokeObjectURL(url);if(!pic.naturalWidth||!pic.naturalHeight||pic.naturalWidth*pic.naturalHeight>16000000){reject(Error('图片尺寸过大，请选择不超过 1600 万像素的图片。'));return}resolve(pic)};pic.onerror=()=>{URL.revokeObjectURL(url);reject(Error('无法读取图片，请选择有效的 PNG、JPEG 或 WebP 文件。'))};pic.src=url})}
$('#uploadAvatar').onclick=()=>{if(!current())return;$('#avatarError').textContent='';$('#avatarFile').value='';$('#avatarFile').click()};
$('#avatarFile').onchange=async e=>{const file=e.target.files?.[0];if(!file)return;const generation=++avatarUploadGeneration,accountId=current()?.id,problem=avatarFileProblem(file);if(problem){$('#avatarError').textContent=problem;return}$('#avatarError').textContent='正在处理图片…';try{const bytes=new Uint8Array(await file.slice(0,16).arrayBuffer());if(!avatarSignatureMatches(bytes,file.type))throw Error('文件内容与图片格式不符，请重新选择。');const pic=await decodeAvatarFile(file);if(generation!==avatarUploadGeneration||current()?.id!==accountId||!$('#identity').open)return;const crop=$('#avatarCrop'),context=crop.getContext('2d'),side=Math.min(pic.naturalWidth,pic.naturalHeight);context.fillStyle='#213e33';context.fillRect(0,0,128,128);context.imageSmoothingEnabled=true;context.imageSmoothingQuality='high';context.drawImage(pic,(pic.naturalWidth-side)/2,(pic.naturalHeight-side)/2,side,side,0,0,128,128);const data=crop.toDataURL('image/jpeg',.84);if(data.length>150000)throw Error('图片压缩失败，请选择其他图片。');pendingAvatar={accountId,data};$('#avatarError').textContent='';$('#avatarPreviewError').textContent='';open('#avatarPreview')}catch(err){if(generation===avatarUploadGeneration&&current()?.id===accountId)$('#avatarError').textContent=err.message||'无法处理这张图片。'}};
$('#identity').addEventListener('close',()=>{avatarUploadGeneration++;pendingAvatar=null;$('#avatarFile').value=''});
$('#avatarPreview').addEventListener('close',()=>{pendingAvatar=null;$('#avatarFile').value=''});
$('#cancelAvatar').onclick=()=>$('#avatarPreview').close();
$('#saveAvatar').onclick=()=>withButton($('#saveAvatar'),async()=>{const a=current(),pending=pendingAvatar;if(!a||!pending||a.id!==pending.accountId)throw Error('账号已改变，请重新选择图片。');await updateProfile({customAvatar:pending.data,avatar:'custom'});$('#avatarPreview').close();refresh();renderProfile()},message=>$('#avatarPreviewError').textContent=message);
$('#useCustomAvatar').onclick=()=>withButton($('#useCustomAvatar'),async()=>{const a=current();if(!a?.customAvatar)return;await updateProfile({avatar:'custom'});refresh();renderProfile()},message=>$('#avatarError').textContent=message);
