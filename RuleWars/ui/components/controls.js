import {artwork} from '../../core/navigation/release.js';
import {localizedSpan, localizedText, number} from '../../i18n.js';

export function escapeMarkup(value) {
 return String(value ?? '').replace(/[&<>"']/g, char=>({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[char]);
}

export function pixelIcon(name, klass='') {
 return '<img class="pixel-icon '+klass+'" aria-hidden="true" alt="" draggable="false" src="'+artwork+'icons/'+name+'.png">';
}

export function scene(name, klass='') {
 return '<img class="pixel-scene '+klass+'" aria-hidden="true" alt="" draggable="false" decoding="async" src="'+artwork+'scenes/'+name+'.webp">';
}

// The existing delegated routes still own each action. New screens share the same control markup.
export function actionButton({action, id='', key, label='', icon, type='secondary', channel='action', extra=''}) {
 const copy=key?localizedSpan(key):label;
 return '<button type="button" class="pixel-button pixel-'+type+'" data-'+channel+'="'+action+'"'+
  (id?' data-id="'+escapeMarkup(id)+'"':'')+(extra?' '+extra:'')+'>'+
  (icon?pixelIcon(icon):'')+(copy?'<span>'+copy+'</span>':'')+'</button>';
}

export function pageHeading(title,{back='', channel='action', summary='', tail='', icon='flag'}={}) {
 const control=back?actionButton({channel,action:back,icon:'back',type:'icon',extra:'aria-label="'+escapeMarkup(localizedText('interstellar.back'))+'"'}):'';
 return '<header class="station-heading">'+control+'<div class="station-heading-title">'+pixelIcon(icon)+
  '<div><h1>'+title+'</h1>'+(summary?'<p>'+summary+'</p>':'')+'</div></div>'+tail+'</header>';
}

export function energyMeter(value,max,key) {
 const fill=max?Math.max(0,Math.min(100,100*value/max)):0;
 return '<div class="energy-meter" role="progressbar" aria-label="'+escapeMarkup(localizedText(key))+'" aria-valuemin="0" aria-valuemax="'+max+'" aria-valuenow="'+Math.min(max,value)+'"><i style="--charge:'+fill+'%"></i></div>';
}

export function metric(icon,label,value) {
 return '<div class="station-metric">'+pixelIcon(icon)+'<div><dt>'+label+'</dt><dd>'+value+'</dd></div></div>';
}

export function emptyScene(name,key,action='') {
 return '<section class="station-empty">'+scene(name)+'<p>'+localizedSpan(key)+'</p>'+action+'</section>';
}

export function countPair(current,total) {
 return '<b class="station-count" dir="ltr">'+number(current)+' <span>/</span> '+number(total)+'</b>';
}
