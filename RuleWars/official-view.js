import {localizedSpan,localizedText} from './i18n.js';
export const officialBadge=()=>'<span class="official-tag"><img src="/RuleWars/assets/social/official.png" alt="">'+localizedSpan('glossary.official')+'</span>';
export function setOfficial(node){
 node.classList.add('official-account');
 const tag=document.createElement('span');
 tag.className='official-tag';
 const icon=document.createElement('img');icon.src='/RuleWars/assets/social/official.png';icon.alt='';
 const caption=document.createElement('span');caption.dataset.i18n='glossary.official';caption.textContent=localizedText('glossary.official');
 tag.append(icon,caption);
 node.append(tag);
}
export const canManagePlayers=profile=>['owner','admin'].includes(profile?.role);
export const canManageMessages=profile=>['owner','admin','community'].includes(profile?.role);
export const adminLink=(label,path='')=>'<a class="official-link" href="/admin'+path+'" target="rule-wars-operations">'+(label==='官方管理中心'?localizedSpan('glossary.admin'):label)+'</a>';
