import {arsenal,resolveWeapons,classic} from './arsenal.js';
import {startBattle} from './battle.js';
import {blocks} from './data.js';
import {modulePrices} from './run-data.js';
import {bricks,events,eligible,weaponFamily} from './program.js';
import {localizedText as t,localizedSpan as label,number} from './i18n.js';
import {entityLabel,entityName} from './game-text.js';

const ids=[...Object.keys(arsenal),...Object.keys(classic),'shield','repair','boost'];
const categories={shot:'glossary.ranged',laser:'weapon.laser',melee:'weapon.melee',trap:'glossary.traps',summon:'weapon.summon',support:'weapon.support'};
const family=id=>weaponFamily(blocks[id].group);
const icon=id=>'<img alt="" src="/RuleWars/assets/rebirth/blocks/'+id+'.png">';
export function combinations(id){
 const part={id,family:family(id)};
 return Object.keys(bricks).filter(k=>bricks[k].type==='action').flatMap(k=>{
  const event=Object.keys(events).find(e=>eligible([part],k,e).length);
  return event?[{id:k,event}]:[];
 });
}
export function example(id,weapons={},actions=[]){
 const close=family(id)==='melee',support=family(id)==='support';
 const guardDemo=id==='guard';
 const gap=close?3.55:id==='magnet'?8.1:id==='mine'?4.35:id==='snare'?5:guardDemo?7:10;
 const layout=[[0,0],[-1,0],[-1,1],[-1,-1],[0,1],[0,-1],[1,0]].map(([x,y],i)=>({x,y,rot:2,id:!i?'core':guardDemo&&i===1?'shot':'steel'}));
 const build=[{id:'core',x:0,y:0,rot:0},{id,x:1,y:0,rot:0}];
 if(support)build.push({id:'pulse',x:2,y:0,rot:0});
 const program=actions.map(({id,event})=>({event,body:[{id,target:'all',value:bricks[id].base,chance:100,body:[],otherwise:[]}]}));
 return {level:{number:11,runtime:{weapons},layout,barriers:[]},build,program,options:{preview:true,showcase:gap,guardDemo}};
}
export function previewWeapon(canvas,id,weapons,actions=[],onHit,skins={}){
 const {level,build,program,options}=example(id,weapons,actions);
 canvas.width=640;canvas.height=360;
 return startBattle(canvas,level,build,program,{...options,skins,quality:'medium',result(){},event(k,v){if(k==='sample'||k==='guard-sample')onHit?.(v);}});
}
export function openGuide(level,state,start='pulse',resume=null){
 const d=document.createElement('dialog');
 d.className='arm-guide';d.setAttribute('aria-label',t('weapon.guide'));
 const mods=level.runtime?.weapons||{},specs=resolveWeapons(mods);
 const unavailable=id=>!!state&&(arsenal[id]?level.trial?.legacy||(level.trial?level.trial.wave<specs[id].wave:level.number<specs[id].chapter):!(id in state.stock));
 const dropdown=(choices)=>choices.map(([id,k])=>'<option value="'+id+'">'+t(k)+'</option>').join('');
 d.innerHTML='<header><strong>'+label('weapon.guide')+'</strong><button class="arm-close" aria-label="'+t('trial.close')+'">×</button></header>'+
  '<div class="arm-filters"><input type="search" placeholder="'+t('weapon.search')+'" aria-label="'+t('weapon.search')+'"><select>'+dropdown([['','weapon.all'],...Object.entries(categories)])+'</select>'+
  (state?'<select>'+dropdown([['','weapon.status'],['1','weapon.unlocked'],['2','weapon.locked']])+'</select>':'')+
  '</div><div class="arm-body"><section class="arm-index"></section><section class="arm-focus"></section></div>';
 const [close,query,type,status]=[d.querySelector('button'),d.querySelector('input'),...d.querySelectorAll('select')];
 const index=d.querySelector('.arm-index'),detail=d.querySelector('.arm-focus');
 let current=ids.includes(start)?start:'pulse',demo;
 function show(id){
  demo?.dispose();demo=null;
  current=id;
  for(const row of index.children)row.classList.toggle('active',row.dataset.arm===id);
  detail.scrollTop=0;
  if(!id){detail.replaceChildren();return;}
  const s=specs[id],old=classic[id],rules=combinations(id),kind=family(id),points=state?.prices[id]??s?.price??modulePrices[id];
  const duration=v=>t('time.seconds',{n:Math.round(v*1000)/1000});
  const stats=[['glossary.points',number(points)],['glossary.health',number(s?.hp??blocks[id].hp)]];
  const damage=s?.damage??(old?.[1]||0)*(mods[id]?.damage??1),cycle=s?.cycle??(old?.[0]||0)*(mods[id]?.cadence??1);
  if(damage)stats.push([s&&(kind==='laser'||id==='satellite')?'weapon.dps':'weapon.damage',number(damage)+(id==='pulse'?' × 3':id==='focus'?' → '+number(damage*2.2):'')]);
  if(cycle)stats.push(['weapon.cycle',duration(cycle)]);
  if(s?.range)stats.push(['weapon.range',number(s.range)]);
  if(s?.charge)stats.push(['weapon.charge',duration(s.charge)]);
  if(s?.duration)stats.push(['weapon.duration',duration(s.duration)]);
  if(state)stats.push(['glossary.stock',number(state.stock[id]||0)],['glossary.purchased',number(state.bought[id]||0)]);
  detail.innerHTML='<div class="arm-title">'+icon(id)+'<div><small>'+label(categories[kind])+'</small><h2>'+entityLabel('block',id)+'</h2></div></div>'+
   '<div class="arm-range"><canvas></canvas><output></output><small>'+label('glossary.preview')+'</small></div>'+
   '<p>'+entityLabel('blockDescription',id)+'</p><div class="arm-stats">'+stats.map(([k,v])=>'<div>'+label(k)+'<b>'+v+'</b></div>').join('')+'</div>'+
   (s?'<p class="arm-gate">'+(s.chapter>1?label('weapon.chapter',{n:s.chapter-1})+' ':label('weapon.first',{n:1})+' ')+label('weapon.wave',{n:s.wave})+'</p>':'')+
   (state&&!unavailable(id)&&!state.stock[id]?'<p>'+label('weapon.empty')+'</p>':'')+
   '<h3>'+label('weapon.compatible')+'</h3><div class="arm-rules">'+(rules.map(({id:k})=>'<button data-rule="'+k+'" aria-pressed="false">'+entityLabel('rule',k)+'</button>').join('')||'—')+'</div>'+
   '<p class="arm-muted">'+label('weapon.unsupported')+' · '+['split','blast','slow','chain','seek'].filter(k=>!rules.some(r=>r.id===k)).map(k=>entityLabel('rule',k)).join(' · ')+'</p>';
  const output=detail.querySelector('output'),chosen=new Set();
  function play(){
   demo?.dispose();output.textContent='';
   let count=0;
   demo=previewWeapon(detail.querySelector('canvas'),id,mods,rules.filter(r=>chosen.has(r.id)),v=>{
    count+=v;const rounded=Math.round(count*10)/10;
    if(output.value!==("−"+number(rounded)))output.value='−'+number(rounded);
   });
  }
  for(const b of detail.querySelectorAll('[data-rule]'))b.onclick=()=>{
   const key=b.dataset.rule;
   if(chosen.has(key))chosen.delete(key);else chosen.add(key);
   b.setAttribute('aria-pressed',String(chosen.has(key)));play();detail.scrollTop=0;
  };
  play();
 }
 function filter(){
  const text=query.value.trim().toLocaleLowerCase();
  const matching=ids.filter(id=>(!type.value||family(id)===type.value)&&(!status?.value||unavailable(id)===(status.value==='2'))&&entityName('block',id).toLocaleLowerCase().includes(text));
  index.innerHTML=matching.map(id=>'<button data-arm="'+id+'">'+icon(id)+entityLabel('block',id)+(unavailable(id)?'<i class="arm-lock" aria-label="'+t('weapon.locked')+'"></i>':'')+'</button>').join('')||'<p>'+label('weapon.noMatch')+'</p>';
  show(matching.includes(current)?current:matching[0]);
 }
 index.onclick=e=>{const b=e.target.closest('button');if(b)show(b.dataset.arm);};
 query.oninput=type.onchange=filter;if(status)status.onchange=filter;
 const release=()=>{demo?.dispose();d.remove();};
 d.onclose=()=>{release();resume?.();};close.onclick=()=>d.close();d.onkeydown=e=>e.stopPropagation();
 document.body.append(d);d.showModal();filter();
 index.querySelector('.active')?.scrollIntoView({block:'nearest'});
 return ()=>{resume=null;d.close();release();};
}

export function mountWeaponAdmin(host,get){
 const panel=document.createElement('details');
 panel.className='arm-config';
 panel.innerHTML='<summary>'+label('weapon.tune')+'</summary><input type="search" placeholder="'+t('weapon.search')+'"><div class="arm-rows"></div>';
 host.append(panel);
 const rows=panel.querySelector('.arm-rows'),q=panel.querySelector('input');
 const fields={price:'glossary.points',hp:'glossary.health',damage:'weapon.damage',cycle:'weapon.cycle',chapter:'trial.chapter',wave:'glossary.wave',stock:'glossary.stock',waveStock:'glossary.wave'};
 function render(){
  const values=get(),specs=resolveWeapons(values);
  rows.replaceChildren();
  for(const [id,s] of Object.entries(specs)){
   if(!entityName('block',id).toLocaleLowerCase().includes(q.value.trim().toLocaleLowerCase()))continue;
   const row=document.createElement('div');row.className='arm-row';row.dataset.weapon=id;
   row.innerHTML='<button type="button">'+icon(id)+entityLabel('block',id)+'</button>';
   row.firstChild.onclick=()=>openGuide({runtime:{weapons:values}},null,id);
   for(const [field,key] of Object.entries(fields)){
    if(id==='amplifier'&&['damage','cycle'].includes(field))continue;
    const cell=document.createElement('label');
    cell.innerHTML=label(field==='damage'&&(s.group==='激光'||id==='satellite')?'weapon.dps':key);
    if(field==='waveStock')cell.append(' · '+t('glossary.stock'));
    if(field==='cycle')cell.append(' / '+t('time.seconds',{n:1}));
    const edit=document.createElement('input');edit.type='number';edit.step=field==='cycle'?'.01':'1';edit.dataset.key=field;
    edit.value=s[field]??'';edit.placeholder='—';
    edit.onchange=()=>{
     values[id]??={};
     if(edit.value==='')delete values[id][field];else values[id][field]=Number(edit.value);
    };
    cell.append(edit);row.append(cell);
   }
   const reset=document.createElement('button');reset.type='button';reset.textContent=t('weapon.reset');reset.onclick=()=>{delete values[id];render();};
   row.append(reset);rows.append(row);
  }
 }
 q.oninput=render;return render;
}
