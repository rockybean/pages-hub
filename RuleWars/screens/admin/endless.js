import {localizedSpan as label,localizedText as t,number} from '../../i18n.js';
import {mountTrialTest,trialTime} from '../endless/challenge.js';
import {trialBosses} from '../../trial-data.js';
import {music} from '../../audio.js';

const text=key=>label('trial.admin.'+key);
const btn=(key,data)=>'<button type="button" '+data+'>'+text(key)+'</button>';
export function trialAdmin(root,{grant,query,write,confirm,alive,esc}){
 const permits=key=>grant.permissions.includes(key);
 const settings={budgetBase:[40,160],budgetStep:[1,12],bossBonus:[50,240],healthGrowth:[1,9],damageGrowth:[1,7]};
 let page=0,current=null,loop=null,revision=0,loaded=false;
 root.insertAdjacentHTML('beforeend',
  (permits('rank')?'<form class="ops-filter" data-trial-filter><input name="player" maxlength="24" pattern="[a-fA-F0-9]{24}" aria-label="UID" placeholder="UID">'+
   '<label><input name="review" type="checkbox">'+text('anomalies')+'</label><button type="submit">'+text('search')+'</button></form><div class="ops-rows" data-trial-records></div>'+
   '<div class="ops-actions">'+btn('prev','data-trial-page="prev" hidden')+btn('next','data-trial-page="next" hidden')+'</div>':'')+
  (permits('config')?'<details class="ops-subsection" data-trial-config><summary>'+text('config')+'</summary><form class="ops-config-fields">'+
   Object.entries(settings).map(([key,[min,max]])=>'<label>'+text(key)+'<input name="'+key+'" type="number" step="1" min="'+min+'" max="'+max+'" required></label>').join('')+
   '<div class="ops-actions"><button type="submit">'+text('save')+'</button></div></form></details>':'')+
  (permits('test')?'<details class="ops-subsection" data-trial-test><summary>'+text('test')+'</summary><form class="ops-filter">'+
   '<label>'+text('wave')+'<input name="wave" type="number" min="1" max="9007199254740991" required value="100"></label>'+
   '<label>'+text('boss')+'<select name="boss"><option value="">'+text('autoBoss')+'</option>'+trialBosses.map(id=>'<option value="'+id+'">'+label('trial.boss.'+id)+'</option>').join('')+'</select></label>'+
   '<button type="submit">'+text('launch')+'</button>'+btn('stop','data-trial-stop hidden')+'</form><div data-trial-sandbox></div></details>':'')+
  '<p data-trial-admin-status role="status"></p>');
 const q=s=>root.querySelector(s),records=q('[data-trial-records]'),filter=q('[data-trial-filter]'),settingsForm=q('[data-trial-config] form'),test=q('[data-trial-test] form');
 const status=(msg,bad=false)=>{const node=q('[data-trial-admin-status]');node.textContent=msg;node.classList.toggle('ops-danger',bad);};
 const publishConfig=data=>{
  current=data;
  if(settingsForm&&!loaded){for(const key of Object.keys(settings))settingsForm.elements[key].value=data.rules[key];loaded=true;}
 };
 const renderRow=r=>'<article class="ops-trial-row"><div><strong data-user-text>'+esc(r.name)+'</strong><small>'+esc(r.player)+'</small></div>'+
  '<strong>'+label('trial.wave',{wave:r.wave})+'</strong><span>'+trialTime(r.ticks)+'</span><small>'+label('trial.version',{version:r.version+1})+'</small>'+
  '<small>'+text(r.ending?'closed':'active')+(r.flagged?' · '+label('trial.admin.flagCount',{count:r.flagged}):'')+'</small>'+
  (r.ending?btn(r.excluded?'restore':'exclude','data-trial-rank="'+esc(r.id)+'" data-excluded="'+r.excluded+'"'):'')+'</article>';
 async function list(){
  const request=++revision;
  try{
   const data=await query('trial/records',{player:filter.elements.player.value.trim(),review:filter.elements.review.checked?'1':'0',offset:page*50});
   if(!alive()||request!==revision)return;
   publishConfig(data);records.innerHTML=data.items.map(renderRow).join('')||'<p>'+label('trial.noRecord')+'</p>';
   q('[data-trial-page="prev"]').hidden=!page;q('[data-trial-page="next"]').hidden=!data.more;status('');
  }catch(error){if(alive()&&request===revision)status(error.message,true);}
 }
 const pending=label('trial.connecting');
 if(filter){
  records.innerHTML='<p>'+pending+'</p>';
  filter.onsubmit=event=>{event.preventDefault();page=0;void list();};
  for(const button of root.querySelectorAll('[data-trial-page]'))button.onclick=()=>{page+=button.dataset.trialPage==='next'?1:-1;void list();};
  records.onclick=async event=>{
   const button=event.target.closest('[data-trial-rank]');if(!button||button.disabled)return;
   const excluded=button.dataset.excluded==='0';
   if(!await confirm(t('trial.admin.'+(excluded?'exclude':'restore')))||!alive())return;
   button.disabled=true;status(t('trial.connecting'));
   try{
    await write('trial/rank',{id:button.dataset.trialRank,excluded});
    if(alive()){button.dataset.excluded=excluded?'1':'0';button.innerHTML=text(excluded?'restore':'exclude');status(t('trial.admin.saved'));}
   }catch(error){if(alive())status(error.message,true);}
   finally{button.disabled=false;}
  };
  void list();
 }
 if(settingsForm)settingsForm.onsubmit=async event=>{
  event.preventDefault();if(!current)return;
  const button=settingsForm.querySelector('button');
  if(button.disabled||!await confirm(t('trial.admin.save'))||!alive())return;
  button.disabled=true;status(t('trial.connecting'));
  try{
   const values=Object.fromEntries(Object.keys(settings).map(key=>[key,Number(settingsForm.elements[key].value)]));
   publishConfig(await write('trial/config',{version:current.version,values}));
   if(alive())status(t('trial.admin.saved'));
  }catch(error){if(alive())status(error.message,true);}
  finally{button.disabled=false;}
 };
 function stop(){
  if(!loop)return;
  loop();loop=null;music('');
  q('[data-trial-sandbox]').replaceChildren();q('[data-trial-stop]').hidden=true;
 }
 if(test){
  const chosen=test.elements.wave;
  test.onsubmit=async event=>{
   event.preventDefault();
   const button=test.querySelector('button[type=submit]');if(button.disabled)return;
   const wave=Number(chosen.value),boss=test.elements.boss.value;
   status(t('trial.connecting'));button.disabled=true;
   try{
    const data=await query('trial/test',{wave});
    if(alive()){stop();loop=mountTrialTest(q('[data-trial-sandbox]'),data.wave,data.version,data.rules,{boss});q('[data-trial-stop]').hidden=false;status('');}
   }catch(error){if(alive())status(error.message,true);}
   finally{button.disabled=false;}
  };
  q('[data-trial-stop]').onclick=stop;
  q('[data-trial-test]').ontoggle=event=>{if(!event.target.open)stop();};
 }
 return stop;
}
