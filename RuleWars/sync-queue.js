import {settleChallenge,signalSync} from './account-service.js';

const prefix=uid=>'rw-pending-settlement:'+uid+':';
const memory=new Map();
let flushing=false;
function read(uid){
 const keys=new Map();
 for(const [key,item] of memory)if(key.startsWith(prefix(uid)))keys.set(key,item);
 try{
  for(let i=0;i<localStorage.length;i++){
   const key=localStorage.key(i);
   if(key?.startsWith(prefix(uid)))keys.set(key,JSON.parse(localStorage.getItem(key)));
  }
 }catch{}
 return [...keys.values()].filter(Boolean);
}
export function queueSettlement(uid,payload){
 const key=prefix(uid)+payload.id;memory.set(key,payload);
 try{localStorage.setItem(key,JSON.stringify(payload));}catch{}
}
export function removeSettlement(uid,id){
 const key=prefix(uid)+id;memory.delete(key);
 try{localStorage.removeItem(key);}catch{}
}
export async function flushSettlements(uid,stillCurrent,confirmed,failed){
 if(flushing||!read(uid).length)return;
 flushing=true;
 try{
  for(const item of read(uid)){
   if(!stillCurrent())return;
   try{
    const data=await settleChallenge(item);
    removeSettlement(uid,item.id);
    if(stillCurrent())confirmed(data);
   }catch(error){
    if(error.code==='network'||error.code==='unauthenticated'||error.status===429)return;
    removeSettlement(uid,item.id);
    if(stillCurrent())failed(error);
   }
  }
 }finally{flushing=false;if(read(uid).length&&stillCurrent())signalSync('pending');}
}
