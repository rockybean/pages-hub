import {localizedSpan as L,number} from './i18n.js';
export const speeds=[.75,1,1.25,1.5,2];
export const speedChoice=(v=1,ranked=false)=>'<label class="speed-select">'+L('logic.speed')+' <select data-speed>'+speeds.map(n=>'<option value="'+n+'" '+(n===v?'selected':'')+'>'+number(n)+'×</option>').join('')+'</select></label>'+(ranked?'<small>'+L('logic.noRank')+'</small>':'');
export function controls(settings,camera=false){
 const t=k=>L(k==='combo'?'honor.combo':'logic.'+k);
 const row=(key,content)=>'<label class="setting">'+t(key)+content+'</label>';
 const check=(key,d=false)=>row(key,'<input type="checkbox" data-combat="'+key+'" '+((settings[key]??d)?'checked':'')+'>');
 const range=(key,d,lo=0,hi=100)=>row(key,'<input type="range" data-combat="'+key+'" min="'+lo+'" max="'+hi+'" value="'+(settings[key]??d)+'">');
 const pick=(key,n,d)=>row(key,'<select data-combat="'+key+'">'+Array.from({length:n},(_,i)=>'<option value="'+i+'" '+((settings[key]??d)===i?'selected':'')+'>'+t(['off','low','medium','high'][i])+'</option>').join('')+'</select>');
 return camera?check('follow')+check('zoom')+check('dynamic')+pick('shakeLevel',4,0)+check('blastShake')+pick('flash',3,1)+check('numbers',true)+check('combo',true):
 check('fixedStick')+range('stickSize',122,112,132)+range('stickX',12)+range('stickY',16)+range('stickAlpha',80,20);
}
export const fullscreenButton=()=>!document.fullscreenElement&&!document.webkitFullscreenElement&&(document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen)?'<button data-action="fullscreen">'+L('logic.fullscreen')+'</button>':'';
