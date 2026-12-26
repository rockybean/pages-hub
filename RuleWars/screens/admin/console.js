import {escapeMarkup,pixelIcon,scene} from '../../ui/components/controls.js';
import {localizedSpan as txt} from '../../i18n.js';

const symbols={
 overview:'pulse',players:'friends',messages:'mail',reports:'shield','avatar-reviews':'search',
 announcements:'flag',mail:'mail',assets:'coin',community:'work',config:'settings',system:'archive',trial:'wave',arena:'rank',
 bans:'lock',mutes:'mute',server:'network',performance:'pulse',roles:'shield',logs:'archive',test:'launch',ranks:'rank'
};
const auditText={
 'asset-grant':'ops.asset.grant','asset-update':'ops.nav.assets','announcement':'ops.announcement.default',
 'announcement-draft':'ops.nav.announcements','mail':'ops.nav.mail','avatar-review':'avatar.title',
 'delete-world':'ops.nav.messages','view-private-evidence':'ops.nav.reports','case-update':'ops.nav.reports',
 'arena-control':'competition.admin','trial-config':'trial.title'
};

export function adminIcon(id){return pixelIcon(symbols[id]||'flag');}
export function consoleSection(id,title,body=''){
 return '<section class="ops-panel ops-console" data-console="'+id+'"><div class="ops-deck-title">'+
  '<h2>'+adminIcon(id)+title+'</h2>'+scene('admin')+'</div>'+body+'</section>';
}
export function auditEvent(action){
 const key=auditText[action];
 return '<details class="ops-event"><summary>'+(key?txt(key):txt('interstellar.internalEvent'))+'</summary>'+
  '<code data-user-text dir="ltr">'+escapeMarkup(action)+'</code></details>';
}
export function evidenceIdentity(target,caseId){
 const code=target?escapeMarkup(target):'—';
 return '<span class="ops-evidence-id">'+txt('interstellar.evidenceCode')+' #'+caseId+'<small dir="ltr">'+code+'</small></span>';
}
export function metricDeck(list){
 const icons=['friends','network','shield','mute','lock','pulse'];
 return '<div class="ops-metrics ops-instruments">'+list.map(([label,data],index)=>'<div class="ops-stat">'+pixelIcon(icons[index%icons.length])+
  '<div><small>'+label+'</small><strong>'+escapeMarkup(data??'暂无数据')+'</strong></div></div>').join('')+'</div>';
}
