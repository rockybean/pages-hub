import {pixelIcon} from '../../ui/components/controls.js';
import {localizedSpan as txt,number} from '../../i18n.js';

const channels=[
 ['master','world.master',80,'audio'],['music','ui.3c3638bb300c',55,'wave'],['sfx','ui.dc4dc6db508d',70,'pulse'],
 ['attack','world.attack',70,'damage'],['hit','world.hit',65,'shield'],['ambient','world.ambient',30,'cloud'],
 ['ui','world.ui',60,'settings'],['honor','world.honor',65,'rank']
];

export function mixer(settings){
 return '<div class="station-mixer">'+channels.map(([id,key,fallback,icon])=>{
  const value=settings[id]??fallback;
  return '<label class="mix-strip">'+pixelIcon(icon)+'<span>'+txt(key)+'</span>'+
   '<output id="'+id+'-value">'+number(value/100,{style:'percent'})+'</output>'+
   '<input type="range" data-setting="'+id+'" min="0" max="100" value="'+value+'"></label>';
 }).join('')+'</div>';
}

export function joystickPreview(settings){
 return '<div class="stick-preview" aria-hidden="true"><i></i><span></span></div>';
}
export function setPreview(root,settings) {
 const box=root.querySelector('.stick-preview');
 if(!box)return;
 const value=(id,fallback)=>Number(root.querySelector('[data-combat="'+id+'"]')?.value??settings[id]??fallback);
 box.style.setProperty('--stick-x',value('stickX',12)/100);
 box.style.setProperty('--stick-y',value('stickY',16)/100);
 box.style.setProperty('--stick-size',value('stickSize',122)/2+'px');
 box.style.setProperty('--stick-alpha',value('stickAlpha',80)/100);
}
