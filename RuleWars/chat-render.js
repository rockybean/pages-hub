import {chatParts} from './community.js';
import {localizedText,number} from './i18n.js';

function escape(text){
 return String(text).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
export function renderChatText(text){
 return chatParts(text,{legacy:true}).map(part=>{
  if(typeof part==='string')return '<span data-user-text translate="no" dir="auto">'+escape(part)+'</span>';
  const legacy=part===98;
  const label=legacy?localizedText('quality.legacyEmote'):localizedText('quality.emoji')+' '+number(part);
  const art=legacy?'/RuleWars/assets/refit/legacy-emote.png':'/RuleWars/assets/network/emotes/'+part+'.png';
  return '<img class="chat-emote'+(legacy?' legacy-emote':'')+'" src="'+art+'" alt="'+escape(label)+'" title="'+escape(label)+'" decoding="async">';
 }).join('');
}
