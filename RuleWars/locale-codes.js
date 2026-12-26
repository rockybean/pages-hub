export const languages=Object.freeze({
 'zh-CN':'简体中文','zh-TW':'繁體中文',en:'English',ja:'日本語',ko:'한국어',fr:'Français',
 de:'Deutsch',es:'Español','pt-BR':'Português',ru:'Русский',it:'Italiano',nl:'Nederlands',pl:'Polski',
 tr:'Türkçe',ar:'العربية',hi:'हिन्दी',th:'ไทย',vi:'Tiếng Việt',id:'Bahasa Indonesia',ms:'Bahasa Melayu'
});
export const validLanguage=code=>typeof code==='string'&&Object.hasOwn(languages,code);
export const validLanguagePreference=code=>code==='auto'||validLanguage(code);
export const levelTextKey=(number,field)=>'level.'+String(number).padStart(3,'0')+'.'+field;

export function matchLanguage(preferences){
 for(const preference of preferences){
  const parts=String(preference||'').toLowerCase().split('-');
  const base=parts[0];
  if(base==='zh'){
   if(parts.includes('hans'))return 'zh-CN';
   return parts.some(part=>['hant','tw','hk','mo'].includes(part))?'zh-TW':'zh-CN';
  }
  if(base==='pt')return 'pt-BR';
  if(validLanguage(base))return base;
 }
 return null;
}

const regions=Object.freeze({
 CN:'zh-CN',HK:'zh-TW',TW:'zh-TW',MO:'zh-TW',US:'en',GB:'en',AU:'en',NZ:'en',
 JP:'ja',KR:'ko',FR:'fr',DE:'de',ES:'es',BR:'pt-BR',RU:'ru',IT:'it',NL:'nl',
 PL:'pl',TR:'tr',SA:'ar',EG:'ar',AE:'ar',DZ:'ar',BH:'ar',IQ:'ar',JO:'ar',
 KW:'ar',LB:'ar',LY:'ar',MA:'ar',OM:'ar',PS:'ar',QA:'ar',SD:'ar',SY:'ar',
 TN:'ar',YE:'ar',IN:'hi',TH:'th',VN:'vi',ID:'id',MY:'ms'
});
export const regionalLanguage=country=>Object.hasOwn(regions,country)?regions[country]:null;
