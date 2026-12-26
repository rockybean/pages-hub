const text=new TextEncoder();
const alphabet=/^[A-Za-z0-9_-]+$/;
const encode=bytes=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const decode=value=>Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
const key=secret=>crypto.subtle.importKey('raw',text.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
export const ticketLifetime=90000;

export async function issueTicket(player,secret,now=Date.now()){
 if(typeof secret!=='string'||text.encode(secret).length<32||!/^[a-f0-9]{24}$/.test(player))throw Error('Match ticket unavailable');
 const claim=encode(text.encode(JSON.stringify({player,exp:now+ticketLifetime,nonce:crypto.randomUUID()})));
 const signature=encode(new Uint8Array(await crypto.subtle.sign('HMAC',await key(secret),text.encode(claim))));
 return claim+'.'+signature;
}
export async function checkTicket(ticket,secret,now=Date.now()){
 if(typeof ticket!=='string'||ticket.length>512||typeof secret!=='string'||text.encode(secret).length<32)return null;
 const parts=ticket.split('.');
 if(parts.length!==2||!parts.every(part=>alphabet.test(part)))return null;
 try{
  const [claim,signature]=parts;
  if(!await crypto.subtle.verify('HMAC',await key(secret),decode(signature),text.encode(claim)))return null;
  const data=JSON.parse(new TextDecoder().decode(decode(claim)));
  if(!/^[a-f0-9]{24}$/.test(data.player)||!Number.isSafeInteger(data.exp)||data.exp<=now||data.exp>now+ticketLifetime||typeof data.nonce!=='string')return null;
  return data;
 }catch{return null;}
}
