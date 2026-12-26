import {version} from './core/navigation/release.js';
import {languages,matchLanguage,validLanguage,validLanguagePreference} from './locale-codes.js';

const sourceLocale='zh-CN', storageKey='rw-device-language';
const word=/[\u3400-\u9fff]/, words=/[\u3400-\u9fff]/g;
const attributes=['title','placeholder','aria-label','aria-description','aria-valuetext','alt'];
const htmlEscape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const variablePhrases=[
 [/^第[　 ]*(\d+)[　 ]*关/u,'battle.levelNumber'],
 [/^(\d+(?:\.\d+)?)[　 ]*秒后发送/u,'chat.sendDelay'],
 [/^(\d+(?:\.\d+)?)[　 ]*规则分/u,'battle.rulePoints'],
 [/^(\d+)[　 ]*规则槽/u,'battle.ruleSlots'],
 [/^(\d+)[　 ]*金币/u,'economy.coinAmount'],
 [/^(\d+)[　 ]*碎片/u,'economy.shardAmount'],
 [/^(\d+(?:\.\d+)?)[　 ]*秒/u,'time.seconds']
];
const protectedTree='[data-user-text],[translate="no"],script,style,canvas,textarea,iframe,[contenteditable]';
const userOrKey=protectedTree+', [data-i18n]';
const nodeHistory=new WeakMap(),attributeHistory=new WeakMap(),pendingPackages=new Map();
const emptyCatalog={};
let locale=sourceLocale,source=emptyCatalog,messages={},english={},lookup=new Map(),fragments=new Map();
let latestLocale=0;
const formats=new Map(),pluralFormats=new Map();
const aliases={
 '规则分':'points','方块':'block','核心':'core','生命值':'health','耐久':'health','无限试炼':'trial','波次':'wave',
 '方块工坊':'workshop','规则编程':'programming','外观':'skin','背包':'inventory','排行榜':'leaderboard',
 '官方管理中心':'admin','官方账号':'official','方块商店':'shop','射击':'ranged','陷阱':'traps',
 '下一波情报':'nextBrief','商品演示':'preview','最高通关':'progress','战斗记录':'battleStats','外观收藏':'skinCollection',
 '创建时间':'created','个人资料':'profile','库存':'stock','已购':'purchased','好友':'friends','邮件':'mail','世界聊天':'world',
 '私人聊天':'private','系统公告':'announcements'
};
// Check downloaded files against the loaded source dictionary, without fallbacks.
export function matchesCatalog(candidate){
 const keys=Object.keys(source);
 const args=s=>[...new Set(Array.from(s.matchAll(/\{([\w-]+)\}/g),m=>m[1]))].sort().join(',');
 return keys.length>0&&Object.keys(candidate).length===keys.length&&keys.every(k=>{
  const v=candidate[k];
  return typeof v==='string'&&v.trim()&&args(v)===args(source[k]);
 });
}
export const currentLanguage=()=>locale;
export const browserLanguage=()=>matchLanguage(navigator.languages?.length?navigator.languages:[navigator.language]);
export function languagePreference(accountLanguage){
 if(validLanguagePreference(accountLanguage))return accountLanguage;
 try{const value=localStorage.getItem(storageKey);if(validLanguagePreference(value))return value;}catch{}
 return 'auto';
}
export function rememberLanguage(preference){
 if(validLanguagePreference(preference))try{localStorage.setItem(storageKey,preference);}catch{}
}
function regionalHint(){return "zh-CN"}
function loadPackage(code){
 if(!pendingPackages.has(code)){
  const task=fetch('/RuleWars/locales/'+code+'.json?v='+version).then(res=>{
   if(!res.ok)throw new Error('Locale '+res.status);
   return res.json();
  }).catch(error=>{pendingPackages.delete(code);throw error;});
  pendingPackages.set(code,task);
 }
 return pendingPackages.get(code);
}
function initIndex(base){
 if(source===base)return;
 source=base;lookup=new Map(Object.entries(base).map(([key,value])=>[value,key]));
 for(const [copy,key] of Object.entries(aliases))if(base['glossary.'+key])lookup.set(copy,'glossary.'+key);
 fragments=new Map();
 for(const [phrase,key] of lookup){
  if(phrase.length<2||!word.test(phrase[0])||phrase.length>80)continue;
  const start=phrase[0];
  if(!fragments.has(start))fragments.set(start,[]);
  fragments.get(start).push([phrase,key]);
 }
 for(const list of fragments.values())list.sort((a,b)=>b[0].length-a[0].length);
}
export function t(key,params={}){
 const translated=messages[key]??english[key]??source[key]??key;
 return translated.replace(/\{([\w-]+)\}/g,(token,name)=>Object.hasOwn(params,name)?String(params[name]):token);
}
// Legacy labels use display(). New content binds a catalog key directly so a
// language change can update the text in place, including during a cutscene.
export function localizedText(key,params={}){
 const translated=messages[key];
 if(!Object.hasOwn(messages,key)||!translated)return '';
 if(key==='format.battleRecord'&&Number.isFinite(params?.wins)&&Number.isFinite(params?.losses))
  params={wins:quantity('count.wins',params.wins),losses:quantity('count.losses',params.losses)};
 return translated.replace(/\{([\w-]+)\}/g,(token,name)=>{
  if(!Object.hasOwn(params??{},name))return token;
  return typeof params[name]==='number'?number(params[name],{useGrouping:false}):String(params[name]);
 });
}
export function localizedSpan(key,params){
 const args=params?' data-i18n-args="'+htmlEscape(JSON.stringify(params))+'"':'';
 return '<span data-i18n="'+htmlEscape(key)+'"'+args+'>'+htmlEscape(localizedText(key,params))+'</span>';
}
export function localizedUserText(value){
 return '<bdi data-user-text translate="no">'+htmlEscape(value??'')+'</bdi>';
}
export function quantity(key,n){
 if(!pluralFormats.has(locale))pluralFormats.set(locale,new Intl.PluralRules(locale));
 const category=pluralFormats.get(locale).select(Number(n));
 return localizedText(key+'.'+category,{n})||localizedText(key+'.other',{n});
}
export function battleRecord(wins,losses){
 return localizedSpan('format.battleRecord',{wins,losses});
}
export function noticeText(notice){
 const key=notice.messageKey;
 return notice.translations?.[locale]||(key&&messages[key])||notice.body||notice.text||'';
}
export function display(value){
 if(locale===sourceLocale||typeof value!=='string'||!word.test(value))return value;
 const trimmed=value.trim(),key=lookup.get(trimmed);
 if(key)return value.replace(trimmed,t(key));
 // Legacy UI labels sometimes append measured values in separate literals.
 // Translate recognized runs while retaining those numbers and protocol data.
 const allHanzi=(trimmed.match(words)||[]).length;
 let matched=0,output='',i=0;
 while(i<value.length){
  if(value[i]==='第'||/\d/.test(value[i])){
   const tail=value.slice(i);
   const range=variablePhrases.map(([pattern,id])=>[pattern.exec(tail),id]).find(([candidate])=>candidate);
   if(range){
    const [candidate,id]=range;
    output+=t(id,{n:number(Number(candidate[1]),{minimumFractionDigits:candidate[1].split('.')[1]?.length||0})});
    matched+=(candidate[0].match(words)||[]).length;
    i+=candidate[0].length;continue;
   }
  }
  const match=fragments.get(value[i])?.find(([phrase])=>value.startsWith(phrase,i));
  if(match){
   const [phrase,id]=match;
   const rendered=t(id);
   const pad=output!==''&&/[\d%/+]$/.test(output)&&/^\p{L}/u.test(rendered)?' ':'';
   output+=pad+rendered;
   matched+=(phrase.match(words)||[]).length;
   i+=phrase.length;
  }else output+=value[i++];
 }
 return matched>=Math.min(2,allHanzi)&&matched/allHanzi>=.5?output:value;
}
export function number(value,options={}){
 const cacheKey=locale+'|'+JSON.stringify(options);
 if(!formats.has(cacheKey))formats.set(cacheKey,new Intl.NumberFormat(locale,options));
 return formats.get(cacheKey).format(value);
}
export function localDate(value,options){return new Date(value).toLocaleString(locale,options);}
export function languageName(code){
 try{return new Intl.DisplayNames([locale],{type:'language'}).of(code);}catch{return languages[code];}
}
function localizeText(node){
 const prior=nodeHistory.get(node);
 if(prior?.rendered===node.data&&prior.language===locale||!prior&&!word.test(node.data))return;
 const parent=node.parentElement;
 if(!parent||parent.closest(userOrKey))return;
 if(parent.tagName==='OPTION'&&!parent.hasAttribute('value'))parent.value=parent.textContent;
 const raw=prior?.rendered===node.data?prior.raw:node.data;
 if(!word.test(raw))return;
 const next=display(raw);
 if(next!==node.data)node.data=next;
 nodeHistory.set(node,{raw,rendered:next,language:locale});
}
function localizeAttributes(element,only){
 let remembered=attributeHistory.get(element);
 for(const name of only?[only]:attributes){
  if(!element.hasAttribute(name))continue;
  const current=element.getAttribute(name),prior=remembered?.get(name);
  if(prior?.rendered===current&&prior.language===locale)continue;
  const raw=prior?.rendered===current?prior.raw:current;
  if(!word.test(raw))continue;
  if(element.closest(protectedTree))return;
  const next=display(raw);
  if(next!==current)element.setAttribute(name,next);
  if(!remembered){remembered=new Map();attributeHistory.set(element,remembered);}
  remembered.set(name,{raw,rendered:next,language:locale});
 }
}
function localizeTree(root,{legacy=true}={}){
 if(root.nodeType===Node.TEXT_NODE){if(legacy)localizeText(root);return;}
 if(root.nodeType!==Node.ELEMENT_NODE||root.closest(protectedTree))return;
 localizeKey(root);
 if(!legacy){
  for(const element of root.querySelectorAll('[data-i18n]'))localizeKey(element);
  return;
 }
 localizeAttributes(root);
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{
  acceptNode(node){return node.nodeType===Node.ELEMENT_NODE&&node.matches(protectedTree)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT;}
 });
 for(let node=walker.nextNode();node;node=walker.nextNode()){
  if(node.nodeType===Node.TEXT_NODE)localizeText(node);
  else{localizeKey(node);localizeAttributes(node);}
 }
}
function localizeKey(element){
 const key=element.dataset?.i18n;
 if(!key)return;
 const params=element.dataset.i18nArgs?JSON.parse(element.dataset.i18nArgs):undefined;
 const text=element.hasAttribute('data-i18n-plural')?quantity(key,params.n):localizedText(key,params);
 if(text!==element.textContent)element.textContent=text;
}
const observe=typeof document!=='undefined'?new MutationObserver(changes=>{
 const added=new Set();
 for(const change of changes)if(change.type==='childList')for(const node of change.addedNodes)if(node.isConnected)added.add(node);
 for(const change of changes){
  if(!change.target.isConnected)continue;
  if(change.type==='characterData'){if(locale!==sourceLocale&&!added.has(change.target))localizeText(change.target);}
  else if(change.type==='attributes'){
   if(change.attributeName==='data-i18n')localizeKey(change.target);
   else if(locale!==sourceLocale)localizeAttributes(change.target,change.attributeName);
  }
 }
 for(const node of added){
  let parent=node.parentNode;
  while(parent&&!added.has(parent))parent=parent.parentNode;
  if(!parent)localizeTree(node,{legacy:locale!==sourceLocale});
 }
}):null;
const watchText={childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:[...attributes,'data-i18n']};
export async function setLanguage(preference){
 if(!validLanguagePreference(preference))return false;
 const ticket=++latestLocale;
 const code=preference==='auto'?(browserLanguage()??await regionalHint()??'en'):preference;
 if(ticket!==latestLocale)return false;
 if(code===locale&&source!==emptyCatalog)return true;
 const [base,catalog]=await Promise.all([loadPackage(sourceLocale),loadPackage(code)]);
 if(ticket!==latestLocale)return false;
 const previous=locale;
 observe.disconnect();
 initIndex(base);locale=code;messages=catalog;
 if(code==='en')english=catalog;
 formats.clear();
 document.documentElement.lang=code;
 document.documentElement.dir=code==='ar'?'rtl':'ltr';
 if(code!==sourceLocale||previous!==sourceLocale) localizeTree(document.documentElement);
 else for(const element of document.querySelectorAll('[data-i18n]'))localizeKey(element);
 observe.observe(document.documentElement,watchText);
 document.documentElement.classList.remove('language-changed');
 requestAnimationFrame(()=>{if(ticket===latestLocale)document.documentElement.classList.add('language-changed');});
 document.dispatchEvent(new CustomEvent('rw-language',{detail:{locale}}));
 return true;
}
export const initializeLanguage=()=>setLanguage(languagePreference()).catch(()=>false);
