import {artwork} from '../../core/navigation/release.js';
import {pixelIcon} from '../../ui/components/controls.js';

const idText=(id,pad)=>String(id).padStart(pad,'0');
export function frameArt(id,animate=false){
 return '<span class="gSprite gf orbital-avatar-frame'+(animate?' frame-live':'')+'" aria-hidden="true" style="--frame-art:url('+artwork+'honors/frame-'+idText(id,2)+'.png)"></span>';
}
export function medalArt(id,animate=false){
 if(!id)return '<span class="gSprite gb medal-hidden">'+pixelIcon('lock')+'</span>';
 return '<img class="gSprite gb'+(animate?' medal-live':'')+'" alt="" width="96" height="96" loading="lazy" decoding="async" src="'+artwork+'honors/medal-'+idText(id,3)+'.png">';
}
export function titlePlate(id,grade,name){
 return '<span class="gTitle orbital-citation '+grade+'" style="--citation:url('+artwork+'honors/citation-'+idText(id,2)+'.png)" translate="no">'+name+'</span>';
}
export function relicPlate(id,look){
 return '<span class="orbital-relic">'+
  '<img aria-hidden="true" alt="" loading="lazy" src="'+artwork+'honors/relic-'+idText(id,2)+'.png">'+look+'</span>';
}
