import {tr} from './i18n.js';
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e};
export function vehicleAvatar(index){
 const colors=['#5ee3ed','#c6d9e3','#eab95c','#84d6a4','#849ce9','#e0a8c5','#9cc5cf','#ddb380','#9cadd6','#a2ddb9'];
 const silhouettes=[
 '<path d="M20 26h24v28H20zM14 24h6v33h-6m30-33h6v33h-6"/><path d="M29 8h6v25h-6z"/>',
 '<path d="M20 17h24l7 34H13z"/><path d="M18 46h28v9H18zM28 9h8v13h-8z"/>',
 '<path d="M14 21h36v30H14zM20 12h24v15H20z"/><path d="M8 27h8v27H8m40-27h8v27h-8"/>',
 '<path d="M14 31h36v21H14zM20 19h24v17H20zM29 8h6v17h-6z"/>',
 '<path d="M29 9h6l6 18 15 17-5 6-15-8v13h-8V42l-15 8-5-6 15-17z"/>',
 '<path d="M20 14h24v40H20zM10 25h10v25H10m34-25h10v25H44"/><path d="M28 6h8v17h-8z"/>',
 '<path d="M22 12h20l11 32-8 11H19l-8-11z"/><path d="M17 23h30v8H17z"/>',
 '<path d="M15 22h34v30H15zM21 10h22v18H21z"/><path d="M8 30h7v24H8m41-24h7v24h-7"/>',
 '<path d="M26 7h12v20l14 8v17H12V35l14-8z"/><path d="M18 38h28v13H18z"/>',
 '<path d="M17 18h30v37H17zM11 28h6v26h-6m36-26h6v26h-6"/><path d="M23 7h5v20h-5m13-20h5v20h-5"/>'
 ];
 return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#0a1724"/><g fill="${colors[index%10]}" stroke="#263e50" stroke-width="2">${silhouettes[index%10]}</g><rect x="25" y="32" width="14" height="10" fill="#213b4e"/><rect x="28" y="34" width="8" height="4" fill="#ebffff"/><path d="M20 58h24" stroke="#426072" stroke-width="2"/></svg>`);
}
export class AccountUI{
 constructor(accounts,{openModal,closeModal,onChange}){this.accounts=accounts;this.openModal=openModal;this.closeModal=closeModal;this.onChange=onChange;document.getElementById('openAuth').onclick=()=>this.openAuth();document.getElementById('openProfile').onclick=()=>this.profile();this.render();}
 current(){try{return this.accounts.current()}catch{return null}}
 image(a,cls='account-avatar'){const i=el('img',cls);i.alt=tr('profile');i.src=typeof a.avatar==='number'?vehicleAvatar(a.avatar):a.avatar||vehicleAvatar(0);return i;}
 render(){const a=this.current(),auth=document.getElementById('openAuth'),profile=document.getElementById('openProfile');auth.hidden=!!a;profile.hidden=!a;auth.textContent=tr('auth');profile.replaceChildren();if(a){profile.append(this.image(a),el('span','',a.name));if(a.official===true)profile.append(el('span','official-badge',tr('officialBadge')));}const official=document.getElementById('officialFunctions');if(official)official.hidden=a?.official!==true;}
 error(e,node){const map={INVALID_NAME:'nameInvalid',INVALID_PASSWORD:'passwordInvalid',NAME_TAKEN:'nameTaken',INVALID_CREDENTIALS:'invalidCredentials',RENAME_COOLDOWN:'renameCooldown',STORAGE_UNAVAILABLE:'storageError',CORRUPT_STORAGE:'corruptStorage',INVALID_AVATAR:'avatarError',CRYPTO_UNAVAILABLE:'cryptoError',NO_LEGACY_SAVE:'noLegacy',CLOUD_OFFLINE:'cloudOffline',CLOUD_PENDING:'cloudPending',CLOUD_LOADING:'cloudLoading',HOST_AUTH_REQUIRED:'cloudAuthRequired',REVISION_CONFLICT:'cloudConflict',RATE_LIMITED:'cloudRateLimited',OFFICIAL_REQUIRED:'officialOnly',INVALID_AMOUNT:'invalidGoldAmount',INSUFFICIENT_GOLD:'insufficientBalance',GOLD_PRECISION:'goldPrecision'};const key=map[e.code]||e.code||'storageError';node.textContent=tr(key,{days:Math.max(1,Math.ceil(((e.retryAt||(e.code==='RENAME_COOLDOWN'?(this.current()?.lastRename||Date.now())+7*86400000:Date.now()))-Date.now())/86400000))});if(node.textContent===key)node.textContent=tr('storageError');}
 button(label,fn,cls=''){const b=el('button',cls,label);b.type='button';b.onclick=fn;return b;}
 field(label,type,id){const l=el('label','account-field',label),i=el('input');i.type=type;i.id=id;i.required=true;l.htmlFor=id;l.append(i);return [l,i];}
 openAuth(mode='login'){
  const body=this.openModal(tr('auth'),tr(mode==='migrate'?'cloudMigrateConfirm':'cloudInfo'),'account'),tabs=el('div','account-tabs');for(const m of ['login','register','migrate'])tabs.append(this.button(tr(m==='migrate'?'cloudMigrate':m),()=>this.openAuth(m),m===mode?'primary':''));
  const form=el('form','account-form'),[nl,n]=this.field(tr('accountName'),'text','accountName'),[pl,p]=this.field(tr('password'),'password','accountPassword');n.autocomplete='username';n.autocapitalize='none';n.spellcheck=false;n.setAttribute('autocorrect','off');n.maxLength=24;p.autocomplete=mode==='login'?'current-password':'new-password';p.maxLength=128;
  const eye=this.button('',()=>{p.type=p.type==='password'?'text':'password';eye.setAttribute('aria-label',tr(p.type==='password'?'showPassword':'hidePassword'));eye.setAttribute('aria-pressed',String(p.type==='text'));},'password-eye');eye.setAttribute('aria-label',tr('showPassword'));eye.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12q10-14 20 0-10 14-20 0Z"/><circle cx="12" cy="12" r="3"/></svg>';pl.append(eye);
  const status=el('p','account-status');status.setAttribute('role','status');const submit=el('button','primary wide',tr(mode==='migrate'?'cloudMigrate':mode));submit.type='submit';
  form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;status.textContent=tr('authBusy');try{await this.accounts[mode](n.value,p.value);p.value='';this.closeModal();this.onChange();}catch(err){this.error(err,status)}finally{submit.disabled=false}};
  form.append(nl,pl,status,submit);body.append(tabs,form,this.button(tr('close'),()=>this.closeModal(),'wide'));
 }
 confirm(message,action){const body=this.openModal(tr('confirm'),message,'account-confirm'),status=el('p','account-status');body.append(status,this.button(tr('confirm'),async()=>{try{await action()}catch(e){this.error(e,status)}},'primary wide'),this.button(tr('cancel'),()=>this.profile(),'wide'));}
 profile(){
  const a=this.current();if(!a){this.openAuth();return}const body=this.openModal(tr('profile'),tr('cloudInfo'),'profile');body.append(this.image(a,'account-avatar large'),el('h3','account-name',a.name));if(a.official===true)body.append(el('span','official-badge profile-official',tr('officialBadge')));body.append(el('p','',tr('defaultAvatars')));const grid=el('div','avatar-grid'),status=el('p','account-status');status.setAttribute('role','status');
  for(let i=0;i<10;i++){const b=this.button('',async()=>{try{await this.accounts.setAvatar(i);this.render();this.profile()}catch(e){this.error(e,status)}},a.avatar===i?'selected':'');b.setAttribute('aria-label',tr('avatarLabel',{value:i+1}));b.setAttribute('aria-pressed',String(a.avatar===i));b.append(this.image({avatar:i}));grid.append(b)}body.append(grid);
  const upload=el('input');upload.type='file';upload.accept='image/png,image/jpeg,image/webp';upload.id='customAvatar';upload.setAttribute('aria-label',tr('customAvatar'));
  upload.onchange=async()=>{const f=upload.files?.[0];if(!f)return;try{if(f.size>2*1024*1024||!['image/png','image/jpeg','image/webp'].includes(f.type))throw {code:'INVALID_AVATAR'};await this.accounts.setAvatar(await prepareAvatar(f));this.render();this.profile()}catch(e){this.error(e.code?e:{code:'INVALID_AVATAR'},status)}};
  const ul=el('label','account-field',tr('customAvatar'));ul.htmlFor=upload.id;ul.append(upload);body.append(ul,status);
  const [nl,n]=this.field(tr('accountName'),'text','renameName');n.value=a.name;n.maxLength=24;body.append(nl,el('p','account-rule',tr('renameRule')),this.button(tr('rename'),async()=>{try{await this.accounts.rename(n.value);this.render();this.profile()}catch(e){this.error(e,status)}},'wide'));
  try{if(this.accounts.legacy()&&!a.importedLegacy)body.append(this.button(tr('importLegacy'),()=>this.confirm(tr('importConfirm'),()=>{this.accounts.importLegacy();this.onChange();this.profile();}),'wide'));}catch(e){this.error(e,status)}
  body.append(this.button(tr('logout'),()=>this.confirm(tr('logoutConfirm'),async()=>{await this.accounts.logout();this.closeModal();this.onChange()}),'wide danger'),this.button(tr('close'),()=>this.closeModal(),'wide'));
 }
}

export async function prepareAvatar(file){if(file.size>2*1024*1024||!['image/png','image/jpeg','image/webp'].includes(file.type))throw {code:'INVALID_AVATAR'};const bitmap=await createImageBitmap(file);try{if(!bitmap.width||!bitmap.height||bitmap.width>8192||bitmap.height>8192)throw {code:'INVALID_AVATAR'};const c=document.createElement('canvas');c.width=c.height=128;const side=Math.min(bitmap.width,bitmap.height);c.getContext('2d').drawImage(bitmap,(bitmap.width-side)/2,(bitmap.height-side)/2,side,side,0,0,128,128);return c.toDataURL('image/png')}finally{bitmap.close()}}
