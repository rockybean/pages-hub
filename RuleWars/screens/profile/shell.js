import {artwork} from '../../core/navigation/release.js';
import {localizedSpan as txt} from '../../i18n.js';
import {escapeMarkup, pixelIcon} from '../../ui/components/controls.js';

export function dossierTabs(tabButton){
 return '<nav class="gTabs dossier-tabs" role="tablist">'+[
  ['base','honor.base','flag'],['stats','honor.stats','damage'],['trial','trial.title','wave'],
  ['arena','competition.history','rank'],['wall','honor.wall','star']
 ].map(([id,key,icon],index)=>tabButton([id,key,pixelIcon(icon)],index)).join('')+'</nav>';
}
export function dossierFact(label,value,art){
 return '<li>'+pixelIcon(art)+'<span>'+label+'</span><b>'+value+'</b></li>';
}
export function dossierIdentity({name,avatar,frame,official,title,uid,date,bio,status,pins,actions}){
 return '<aside class="flight-identity dossier-id'+(official?' official-account':'')+'">'+
  '<div class="dossier-portrait"><img class="dossier-art" src="'+artwork+'scenes/profile.webp" alt="">'+
  '<div class="flight-avatar gWrap"><img class="profile-avatar" src="'+escapeMarkup(avatar)+'" alt="当前头像">'+frame+'</div></div>'+
  '<h2 data-user-text dir="auto">'+escapeMarkup(name)+'</h2>'+official+title+
  '<div class="flight-uid"><span>UID</span> <code dir="ltr">'+escapeMarkup(uid.toUpperCase())+'</code></div><small>'+txt('glossary.created')+' · '+date+'</small>'+
  (bio?'<p class="dossier-bio" dir="auto" data-user-text>'+escapeMarkup(bio)+'</p>':'')+'<div data-avatar-status>'+status+'</div><div class="flight-badges">'+pins+'</div><div class="flight-actions">'+actions+'</div></aside>';
}
export function dossierProgress(value,max){
 const fill=Math.round(Math.max(0,Math.min(1,value/max))*100);
 return '<div class="dossier-progressbar" role="presentation"><i style="--charge:'+fill+'%"></i></div>';
}
