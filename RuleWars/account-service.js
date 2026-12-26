import {readWithRetry} from './core/navigation/read-retry.js';
import {languagePreference,localizedText} from './i18n.js';
import {gameConfig,useGameConfig} from './operational-config.js';
import {apiTiming} from './perf.js';
import {levels} from './data.js';

export const renamePrice=()=>gameConfig().renamePrice;
export function refreshConfig(){return readApi('runtime',30000).then(useGameConfig);}
export const renameCooldown=168*60*60*1000;
const marker='rule-wars-cloud-introduced';
const accountChanges=typeof BroadcastChannel==='function'?new BroadcastChannel('rw-cloud-account-changes'):null;
let active="local",lastSync=0,serverOffset=null;
export const lastSuccessfulSync=()=>lastSync;
export const serverNow=()=>serverOffset===null?Date.now():performance.now()+serverOffset;
export class AccountError extends Error{
 constructor(message,code='invalid',details={}){super(message);this.code=code;Object.assign(this,details);}
}
export function onAccountChange(fn){accountChanges?.addEventListener('message',e=>fn(e.data));}
const emit=type=>accountChanges?.postMessage(type);
export function signalBan(ban){active=null;clearReadCache();setMarker();window.dispatchEvent(new CustomEvent('rw-banned',{detail:ban}));}
export function signalSync(state){window.dispatchEvent(new CustomEvent('rw-sync',{detail:{state,lastSync}}));}
const setMarker=()=>{try{localStorage.setItem(marker,'1');}catch{}};
function hasMarker(){try{return !!localStorage.getItem(marker);}catch{return false;}}
export function sessionIsActive(){return !!active;}
export function currentAccount(){return active;}
const responses=new Map(),pending=new Map();
export function clearReadCache(prefix=''){
 if(!prefix){responses.clear();pending.clear();return;}
 // A mutation must never re-fill a cache from an older, still-running request.
 for(const key of pending.keys())if(key.startsWith(prefix))pending.delete(key);
 for(const key of responses.keys())if(key.startsWith(prefix))responses.delete(key);
}
export function readApi(path,maxAge=0){
 if(path==='access')return Promise.resolve({accountId:'local'});

 const cached=responses.get(path);
 if(cached&&performance.now()-cached.at<maxAge)return Promise.resolve(cached.data);
 const running=pending.get(path);
 if(running)return running;
 const request=readWithRetry(()=>api(path,undefined,{quiet:true}),()=>pending.get(path)===request).then(data=>{
  if(pending.get(path)===request&&maxAge){
   if(responses.size>=96)responses.delete(responses.keys().next().value);
   responses.set(path,{at:performance.now(),data});
  }
  return data;
 }).finally(()=>{if(pending.get(path)===request)pending.delete(path);});
 pending.set(path,request);return request;
}
export async function api(path,body,{quiet=false,timeoutMs=18000}={}){
 throw new AccountError('离线版无法连接账号、社交及排行服务。','offline');

}
export async function generateUsername(){return (await api('name')).name;}
export function validateUsername(raw){
 const name=String(raw||'').normalize('NFKC');
 if(!/^[\p{Script=Han}A-Za-z0-9_]{2,16}$/u.test(name)||/^_+$/.test(name))throw new AccountError('名称须为 2 至 16 个中文、英文、数字或下划线字符。');
 return name;
}
export async function restoreSession(){
 const previous=active;
 const res=await readWithRetry(()=>api('session'),()=>active===previous);const next=res.data?.profile.accountId||null;if(next!==active)clearReadCache();active=next;
 if(active){setMarker();void refreshConfig().catch(()=>{});}
 return {first:!hasMarker(),data:res.data};
}
async function signIn(path,args){
 const data=await api(path,args);
 clearReadCache();active=data.profile.accountId;setMarker();void refreshConfig().catch(()=>{});emit('session');return data;
}
export const register=fields=>signIn('register',{...fields,language:languagePreference()});
export const login=(name,password)=>signIn('login',{name,password});
export const recover=(name,code,password,confirmation)=>signIn('recover',{name,code,password,confirmation});
export async function logout(){
 await api('logout',{});active=null;clearReadCache();setMarker();emit('session');
}
export async function deleteAccount(current){
 await api('delete',{current});active=null;clearReadCache();setMarker();emit('session');
}
export const getProfile=()=>readApi('profile',1500);
export const getStatistics=async()=>statistics((await getProfile()).save);
export const getInventory=async()=>{const d=await getProfile();return {cosmetics:d.save.cosmetics,renameCards:d.profile.renameCards};};
function mutate(path,body={}){
 return api(path,{...body,nonce:crypto.randomUUID()}).then(data=>{clearReadCache('profile');emit('data');return data;});
}
const tickets=new Map(),ticketPrefix='rw-transaction:';
const ticketName=scope=>ticketPrefix+active+':'+scope;
const ticketStorage=key=>key.endsWith(':rename')?sessionStorage:localStorage;
function ticketAt(key){
 if(tickets.has(key))return tickets.get(key);
 try{
  const stored=JSON.parse(ticketStorage(key).getItem(key)??sessionStorage.getItem(key));
  if(stored&&typeof stored.nonce==='string')return stored;
 }catch{}
 return null;
}
function remember(key,ticket){
 tickets.set(key,ticket);
 try{ticketStorage(key).setItem(key,JSON.stringify(ticket));}catch{}
}
function forget(key){
 tickets.delete(key);
 try{ticketStorage(key).removeItem(key);sessionStorage.removeItem(key);}catch{}
}
const receipt=nonce=>api('transaction?id='+encodeURIComponent(nonce),undefined,{quiet:true});
export function recoverableTransaction(scope,path,action,body){
 const owner=active,key=ticketName(scope);
 if(!owner)return Promise.reject(new AccountError(localizedText('net210.transactionConflict'),'unauthenticated'));
 let ticket=ticketAt(key);
 if(ticket?.promise)return ticket.promise;
 const remembered=!!ticket;
 if(!ticket){ticket={path,action,body,nonce:crypto.randomUUID()};remember(key,ticket);}
 const current=ticket;
 current.promise=(async()=>{
  try{
   const previous=remembered?await receipt(current.nonce):null;
   if(owner!==active)throw new AccountError(localizedText('net210.transactionConflict'),'unauthenticated');
   if(previous?.found&&previous.action!==current.action)throw new AccountError(localizedText('net210.transactionConflict'));
   if(!previous?.found&&remembered&&JSON.stringify(current.body)!==JSON.stringify(body))throw new AccountError(localizedText('net210.transactionConflict'),'network');
   const data=previous?.found?previous.data:await api(current.path,{...current.body,nonce:current.nonce,account:owner});
   forget(key);clearReadCache('profile');emit('data');return data;
  }catch(error){
   if(error.code==='network'||error.code==='unauthenticated'||error.status===429){
    delete current.promise;remember(key,current);
   }else forget(key);
   throw error;
  }
 })();
 return current.promise;
}
export async function recoverTransactions(){
 if(!active)return [];
 const prefix=ticketPrefix+active+':',account=active,todo=new Set(tickets.keys());
 for(const storage of [()=>sessionStorage,()=>localStorage]){
  try{const items=storage();for(let i=0;i<items.length;i++)todo.add(items.key(i));}catch{}
 }
 const recovered=[];
 for(const key of todo){
  if(!key?.startsWith(prefix))continue;
  const ticket=ticketAt(key);
  // Crate/exchange results wait for their existing reveal screen.
  if(!ticket||ticket.promise||ticket.action==='loot')continue;
  const found=await receipt(ticket.nonce);
  if(active!==account)break;
  if(found.found&&found.action===ticket.action&&ticketAt(key)?.nonce===ticket.nonce){
   forget(key);recovered.push(found.data);
  }
 }
 if(recovered.length){clearReadCache('profile');emit('data');}
 return recovered;
}
export function pendingLootKind(){
 if(!active)return undefined;
 for(const kind of ['open','exchange']){
  const key=ticketName('loot:'+kind);
  if(ticketAt(key))return kind;
  const old='rw-loot-receipt:'+active+':'+kind;
  try{
   const ticket=JSON.parse(sessionStorage.getItem(old));
   if(ticket?.nonce){
    remember(key,{path:'loot',action:'loot',body:{kind,expectedPrice:ticket.expectedPrice},nonce:ticket.nonce});
    sessionStorage.removeItem(old);return kind;
   }
  }catch{}
 }
}
export function purchaseLootBox(kind,expectedPrice=gameConfig().lootPrice){
 pendingLootKind();
 return recoverableTransaction('loot:'+kind,'loot','loot',{kind,expectedPrice});
}
export const equipCosmetic=(id,attach)=>mutate('equip',{id,attach});
export const markSkinSeen=id=>mutate('read-skin',{id});
export const saveSettings=settings=>mutate('settings',settings);
export const purchaseRenameCard=(expectedPrice=renamePrice())=>recoverableTransaction('rename-card','rename-card','rename-card',{expectedPrice});
export const renameAccount=name=>recoverableTransaction('rename','rename','rename',{name});
export async function changePassword(current,password,confirmation){
 const data=await api('password',{current,password,confirmation});
 emit('session');return data;
}
export async function updateAvatar(avatar){
 if(avatar?.kind==='default')return mutate('avatar',avatar);
 const bytes=new Uint8Array(await avatar.image.arrayBuffer());
 let ascii='';
 for(let i=0;i<bytes.length;i+=8192)ascii+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return mutate('avatar',{kind:'custom',data:btoa(ascii)});
}
export const startChallenge=async(level,config,guided)=>({config,guided,id:crypto.randomUUID(),seed:Date.now()>>>0,maxTicks:54000});
export async function settleChallenge(payload){
 const data=await api('settle',payload);clearReadCache('profile');emit('data');return data;
}
export function statistics(save){
 if(save.statistics)return {...save.statistics};
 const history=(save.history||[]).filter(r=>typeof r.win==='boolean');
 const wins=history.filter(r=>r.win).length;
 return {challenges:history.length,wins,losses:history.length-wins,exits:0,
  seconds:history.reduce((sum,r)=>sum+(Number(r.seconds)||0),0),kills:0,bosses:history.filter(r=>r.win&&levels[r.level-1]?.boss).length,partial:history.length>0||save.progress>0};
}
