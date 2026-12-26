import {localizedText,display} from './i18n.js';
export const qText=(key,args)=>localizedText('quality.'+key,args);
export const icon=name=>'<img class="q-icon" src="/RuleWars/assets/quality/'+name+'.png" alt="" draggable="false">';
let pending;
export function confirmPanel(message){
 if(pending)return Promise.resolve(false);
 const node=document.createElement('dialog');
 node.className='q-prompt panel';node.setAttribute('aria-labelledby','q-prompt-text');
 node.innerHTML=icon('report')+'<p id="q-prompt-text"></p><form method="dialog"><button value="cancel" autofocus></button><button value="yes" class="primary"></button></form>';
 node.querySelector('p').textContent=display(message);
 node.querySelector('[value=cancel]').textContent=localizedText('trial.cancel');
 node.querySelector('[value=yes]').textContent=localizedText('ops.action.confirm');
 document.body.append(node);pending=node;
 return new Promise(resolve=>{
  node.onclose=()=>{pending=null;node.remove();resolve(node.returnValue==='yes');};
  node.showModal();
 });
}
export async function copyText(value,notify){
 try{await navigator.clipboard.writeText(value);notify(qText('copied'));}
 catch{notify(qText('copyError'),true);}
}
document.addEventListener('error',event=>{
 const img=event.target;
 if(!img.matches?.('img.chat-emote,.chat-emotes-grid img')||img.dataset.fallback)return;
 img.dataset.fallback='1';img.src='/RuleWars/assets/quality/chat.png';
},true);
