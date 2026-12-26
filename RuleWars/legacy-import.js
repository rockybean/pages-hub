// The password stays in the previous game's browser-side verification routine.
// The cloud accepts only non-economic preferences and a reviewed portrait.
import {api} from './account-service.js';
export async function migrateLegacy(name,password){
 const legacy=await import('/legacy/account-service.js');
 const old=await legacy.login(name,password);
 const art=old.profile.avatar;
 let avatar=art;
 if(art?.kind==='custom'){
  const bytes=new Uint8Array(await art.image.arrayBuffer());
  let text='';
  for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));
  avatar={kind:'custom',data:btoa(text)};
 }
 const key='rw-migrated:'+old.profile.accountId;
 const result=await api('legacy',{legacy:old.profile.accountId,settings:old.save.settings,avatar,nonce:crypto.randomUUID()});
 if(result.migrated){
  try{localStorage.setItem(key,result.profile.accountId);}catch{}
 }
 return result;
}
