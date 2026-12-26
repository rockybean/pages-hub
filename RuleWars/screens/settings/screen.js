import {languages} from '../../locale-codes.js';
import {actionButton,pageHeading,pixelIcon} from '../../ui/components/controls.js';
import {mixer,joystickPreview} from './instruments.js';
import {localizedText,currentLanguage,languageName,localizedSpan,number} from '../../i18n.js';

const categories=[
 ['general','基础设置','settings'],['audio','声音设置','audio'],['quality','画质设置','work'],
 ['controls','操作设置','launch'],['language','语言设置','network']
];
const toggle=(id,label,value)=>'<label class="setting"><span>'+label+'</span><input id="'+id+'" type="checkbox" '+(value?'checked':'')+'></label>';
const control=(text,id)=>'<button type="button" data-action="'+id+'">'+text+'</button>';
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function options(){
 const selected=currentLanguage();
 return Object.entries(languages).map(([code,original])=>{
  const local=languageName(code),active=code===selected;
  return '<button type="button" class="language-option" data-action="language" data-id="'+code+'" aria-pressed="'+active+'">'+
   '<span><strong lang="'+code+'" dir="auto" data-user-text>'+escape(original)+'</strong><small data-user-text>'+escape(local)+'</small></span>'+
   '<i aria-hidden="true" class="select-check"></i></button>';
 }).join('');
}
export function updateLanguageOptions(root,query){
 if(!root)return;
 const needle=query.trim().normalize('NFKC').toLocaleLowerCase();
 let visible=0;
 for(const option of root.querySelectorAll('.language-option')){
  const searchable=(option.textContent+' '+option.dataset.id).normalize('NFKC').toLocaleLowerCase();
  option.hidden=!!needle&&!searchable.includes(needle);
  if(!option.hidden)visible++;
 }
 const empty=root.querySelector('[data-empty-languages]');
 if(empty)empty.hidden=visible>0;
}
function language(preference){
 return '<section class="language-panel"><div class="language-header"><h2>语言设置</h2>'+
  '<p>当前使用语言 <b dir="auto" data-user-text>'+escape(languages[currentLanguage()])+'</b></p>'+
  '<input type="search" autocomplete="off" aria-label="搜索语言" placeholder="搜索语言" data-language-query></div>'+
  '<label class="setting language-auto">'+localizedSpan('settings.languageAuto')+'<input id="language-auto" type="checkbox" '+(preference==='auto'?'checked':'')+'></label>'+
  '<p class="hint" data-language-status role="status" hidden></p><div class="language-grid">'+options()+'</div>'+
  '<p class="hint" data-empty-languages hidden>没有匹配的语言。</p></section>';
}
import {controls} from '../../controls.js';
function content(settings,category,signedIn,preference){
 const locked=!signedIn&&category!=='language';
 const tab={
  general:()=>'<h2>基础设置</h2>'+toggle('chat-preview-setting','主菜单聊天预览',settings.chatPreview!==false)+'<div class="actions">'+control('重看新手教程','tutorial-replay')+'</div>',
  audio:()=>'<h2>声音设置</h2>'+mixer(settings)+'<div class="actions">'+control('启用声音','audio')+'</div>',
  quality:()=>'<h2>画质设置</h2><label class="setting"><span>特效质量</span><select id="quality">'+[['auto',localizedText('world.auto')],['low','低'],['medium','中'],['high','高'],['ultra',localizedText('world.ultra')]].map(([key,label])=>'<option value="'+key+'" '+(settings.quality===key?'selected':'')+'>'+label+'</option>').join('')+
   '</select></label>'+
   '<label class="setting"><span>'+localizedSpan('world.frameLimit')+'</span><select data-combat="frameLimit">'+[30,60,90,120].map(n=>'<option value="'+n+'" '+((settings.frameLimit||60)===n?'selected':'')+'>'+number(n)+'</option>').join('')+'</select></label>'+
   ['backdrop','environment','weaponFX','lighting'].map(k=>'<label class="setting">'+localizedSpan('world.'+k)+'<input type="checkbox" data-combat="'+k+'" '+(settings[k]!==false?'checked':'')+'></label>').join('')+toggle('reduced-motion','减少动态效果',settings.reducedMotion)+controls(settings,true),
  controls:()=>'<h2>操作设置</h2><p class="hint">电脑使用 WASD 或方向键移动。触屏使用左下角摇杆。所有武器自动攻击。</p><div class="stick-workbench"><div>'+controls(settings)+'</div>'+joystickPreview(settings)+'</div>',
  language:()=>language(preference)
 };
 return locked&&category==='general'?'<h2>基础设置</h2><p class="hint">请登录账户后继续游戏。</p>':tab[category]();
}
export function settingsView(settings,category,signedIn,preference){
 return '<section class="panel settings-window control-station">'+pageHeading('游戏设置',{back:'home',icon:'settings'})+
  '<div class="settings-layout"><nav aria-label="游戏设置">'+categories.map(([id,label,icon])=>'<button type="button" data-action="setting-tab" data-sfx="flight-tab" data-id="'+id+'" aria-pressed="'+(id===category)+'">'+pixelIcon(icon)+'<span>'+label+'</span></button>').join('')+
  '</nav><div class="settings-body">'+content(settings,category,signedIn,preference)+'</div></div></section>';
}
