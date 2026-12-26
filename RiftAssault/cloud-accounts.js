import {LocalAccounts,normalizeProgress,AccountError} from './accounts.js';
export const CLOUD_CACHE_KEY='rift-assault-cloud-cache-v1';
const copy=v=>v==null?v:JSON.parse(JSON.stringify(v));
const error=code=>new AccountError(code);
// The platform owns authentication. This cache is never an authentication token.
export class CloudAccounts {
 constructor({fetcher=globalThis.fetch?.bind(globalThis),storage,local,onStatus=()=>{},delay=2500}={}){
  try{this.storage=storage??globalThis.localStorage}catch{this.storage=null}this.local=local??new LocalAccounts(this.storage);this.fetcher=fetcher;this.onStatus=onStatus;this.delay=delay;this.account=null;this.ready=false;this.blocked=true;this.pending=null;this.flight=null;this.timer=null;this.sequence=0;this.cache={accounts:{},pending:{},backups:[]};
  try{const c=JSON.parse(this.storage?.getItem(CLOUD_CACHE_KEY)||'null');if(c?.accounts&&c?.pending&&Array.isArray(c.backups))this.cache=c}catch{}
 }
 _cache(){try{this.storage?.setItem(CLOUD_CACHE_KEY,JSON.stringify(this.cache))}catch{throw error('STORAGE_UNAVAILABLE')}}
 current(){return copy(this.account)}
 _status(code){this.status=code;this.onStatus(code)}
 async _request(path,method='GET',body){let response;try{response=await this.fetcher('/api/rift/'+path,{method,credentials:'same-origin',cache:'no-store',headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined})}catch{throw error('CLOUD_OFFLINE')}
  let data;try{data=await response.json()}catch{throw error('CLOUD_OFFLINE')}if(!response.ok)throw error(data?.error?.code||'CLOUD_OFFLINE');if(data?.hostAuthenticated!==true)throw error('HOST_AUTH_REQUIRED');return data;
 }
 _accept(data){this.account=copy(data.account);this.ready=true;if(this.account)this.cache.accounts[this.account.id]=copy(this.account);this.pending=this.account?copy(this.cache.pending[this.account.id]||null):null;this.blocked=!!this.pending;this._cache();this._status(this.pending?'CLOUD_PENDING':'CLOUD_SYNCED');return this.current()}
 async init(){this._status('CLOUD_LOADING');try{return this._accept(await this._request('session'))}catch(e){this.ready=false;this.blocked=true;this._status(e.code||'CLOUD_OFFLINE');throw e}}
 async register(name,password){await this._drain();return this._accept(await this._request('register','POST',{name,password,requestId:crypto.randomUUID()}))}
 async login(name,password){await this._drain();return this._accept(await this._request('login','POST',{name,password}))}
 async migrate(name,password){await this._drain();const local=await this.local.login(name,password);return this._accept(await this._request('migrate','POST',{name:local.name,password,legacyId:local.id,progress:local.progress,avatar:local.avatar,lastRename:local.lastRename}))}
 async _drain(){while(this.pending){if(this.blocked)throw error('CLOUD_PENDING');await this.flush();}clearTimeout(this.timer);this.timer=null;}
 async sync(){await this._drain();return this.current()}
 updateProgress(progress){if(!this.account||!this.ready)throw error('NOT_LOGGED_IN');if(this.blocked)throw error('CLOUD_PENDING');const normalized=normalizeProgress(progress);this.pending={accountId:this.account.id,expectedRevision:this.account.revision,progress:normalized,sequence:++this.sequence};this.account.progress=copy(normalized);this.cache.pending[this.account.id]=copy(this.pending);this.cache.accounts[this.account.id]=copy(this.account);try{this._cache()}catch(e){this.blocked=true;this._status(e.code||'STORAGE_UNAVAILABLE');throw e}if(!this.timer){this.timer=setTimeout(()=>{this.timer=null;this.flush().catch(()=>{})},this.delay);this.timer?.unref?.();}return this.current()}
 async flush(){clearTimeout(this.timer);this.timer=null;if(this.flight)return this.flight;if(!this.pending)return this.current();if(this.blocked)throw error('CLOUD_PENDING');const sent=copy(this.pending);this.flight=(async()=>{try{const data=await this._request('progress','PUT',{accountId:sent.accountId,expectedRevision:sent.expectedRevision,progress:sent.progress});const newer=this.pending&&this.pending.sequence!==sent.sequence?copy(this.pending):null;this.account=copy(data.account);if(!this.account||this.account.id!==sent.accountId)throw error('REVISION_CONFLICT');if(newer){newer.expectedRevision=this.account.revision;this.pending=newer;this.account.progress=copy(newer.progress);this.cache.pending[sent.accountId]=copy(newer)}else{this.pending=null;delete this.cache.pending[sent.accountId]}this.cache.accounts[sent.accountId]=copy(this.account);this._cache();this._status('CLOUD_SYNCED');return this.current()}catch(e){this.blocked=true;this._status(e.code==='REVISION_CONFLICT'?'CLOUD_CONFLICT':e.code||'CLOUD_OFFLINE');throw e}finally{this.flight=null;clearTimeout(this.timer);this.timer=null;if(this.pending&&!this.blocked)this.timer=setTimeout(()=>this.flush().catch(()=>{}),this.delay);this.timer?.unref?.();}})();return this.flight}
 async retry(){if(!this.pending)return this.init();const latest=await this._request('session');if(!latest.account||latest.account.id!==this.pending.accountId||latest.account.revision!==this.pending.expectedRevision){this.blocked=true;this._status('CLOUD_CONFLICT');throw error('REVISION_CONFLICT')}this.account=copy(latest.account);this.account.progress=copy(this.pending.progress);this.blocked=false;return this.flush()}
 // Explicit user choice. Keep the abandoned local snapshot as a backup, never merge spent coins.
 async useCloud(){if(this.flight)await this.flight.catch(()=>{});const data=await this._request('session');if(this.pending){this.cache.backups.push({...copy(this.pending),savedAt:Date.now()});delete this.cache.pending[this.pending.accountId];this.pending=null;this._cache()}return this._accept(data)}
 async _profile(body){await this._drain();if(this.blocked)throw error('CLOUD_PENDING');if(!this.account)throw error('NOT_LOGGED_IN');try{return this._accept(await this._request('profile','PATCH',{accountId:this.account.id,expectedRevision:this.account.revision,...body}))}catch(e){if(e.code==='REVISION_CONFLICT'){this.blocked=true;this._status('CLOUD_CONFLICT')}throw e}}
 async adjustGold(operation,amount){
  await this._drain();
  if(this.blocked)throw error('CLOUD_PENDING');
  if(!this.account||this.account.official!==true)throw error('OFFICIAL_REQUIRED');
  if(!['add','subtract'].includes(operation)||!Number.isSafeInteger(amount)||amount<1)throw error('INVALID_AMOUNT');
  try{return this._accept(await this._request('official/gold','POST',{accountId:this.account.id,expectedRevision:this.account.revision,operation,amount}))}
  catch(e){if(['REVISION_CONFLICT','CLOUD_OFFLINE','STORAGE_UNAVAILABLE'].includes(e.code)){this.blocked=true;this._status(e.code==='REVISION_CONFLICT'?'CLOUD_CONFLICT':e.code)}throw e}
 }
 async authorizeChallenge(wave){
  await this._drain();
  if(this.blocked)throw error('CLOUD_PENDING');
  if(!this.account||this.account.official!==true)throw error('OFFICIAL_REQUIRED');
  if(!Number.isInteger(wave)||wave<1||wave>100)throw error('INVALID_WAVE');
  try{
   const data=await this._request('official/challenge','POST',{accountId:this.account.id,expectedRevision:this.account.revision,wave});
   if(data.account?.id!==this.account.id||data.account?.official!==true||data.challenge?.wave!==wave)throw error('REVISION_CONFLICT');
   this._accept(data);return copy(data.challenge);
  }catch(e){if(['REVISION_CONFLICT','CLOUD_OFFLINE','STORAGE_UNAVAILABLE'].includes(e.code)){this.blocked=true;this._status(e.code==='REVISION_CONFLICT'?'CLOUD_CONFLICT':e.code)}throw e}
 }
 async rename(name){return this._profile({name})}
 async setAvatar(avatar){return this._profile({avatar})}
 async logout(){await this._drain();if(!this.account)return;return this._accept(await this._request('logout','POST',{accountId:this.account.id,expectedRevision:this.account.revision}))}
 // Original local data remains accessible only for explicit migration, never implicit upload.
 legacy(){return null}
}
