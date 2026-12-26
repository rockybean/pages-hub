import {workbenchLayout} from './workbench.js';
import {gradeOf} from '../../evaluation.js';
import {logicControls,logicClass,slotType,logicSummary,sellDialog} from '../../logic-ui.js';
import {advanced,defaults,heads,sockets,inputs,output,containers} from '../../logic.js';
import {validateProgram,validBindings} from '../../program.js';
import {getSellPrice} from '../../run-data.js';
import {openGuide,previewWeapon} from '../../weapon-guide.js';
import {currentLanguage,localizedSpan,localizedText,number} from '../../i18n.js';
import {entityLabel,entityName,entityKey} from '../../game-text.js';
import {levelTextKey} from '../../locale-codes.js';
import {cosmeticAsset,skinById} from '../../cosmetics.js';
import {blocks,attributes} from '../../data.js';
import {enemyBuild,sprite,coveredMuzzle,enemyCoreDurability} from '../../battle.js';
import {bricks,events,conditions,condition,countProgram,compatible,eligible,families,weaponFamily} from '../../program.js';
import {locate,makeBrick,parameterCost,STATES} from '../../run-data.js';
import {sfx} from '../../audio.js';

const brickKind=id=>{
 if(id==='split')return 'split';
 if(['seek','bounce','pierce','slow','accelerate','pull'].includes(id))return 'movement';
 if(['shieldRule','repairRule'].includes(id))return 'defense';
 if(id==='spawn')return 'summon';
 if(['blast','chain','jam'].includes(id))return 'attack';
 if(bricks[id]?.unit==='%')return 'percent';
 return 'control';
};
const brickGlyph=id=>'<img data-rule-glyph src="/RuleWars/assets/rebirth/rules/'+id+'.png" alt="">';
const img=(id,kind='block')=>'<img src="/RuleWars/assets/'+(kind==='block'?'rebirth/blocks/'+id:'rebirth/rules/'+id)+'.png" alt="">';
const btn=(label,action,id='',cls='',attributes='')=>'<button class="'+cls+'" data-field="'+action+'" data-id="'+id+'" '+attributes+'>'+label+'</button>';
const crystal=n=>'<span class="field-currency"><i></i><b>'+number(n)+'</b> '+localizedSpan('glossary.points')+'</span>';
const price=n=>'<span class="points-price"><i></i>'+number(n)+'</span>';
const categories=['全部','基础','射击','陷阱','激光','近战','召唤','辅助','规则积木'];
const categoryKeys={'射击':'glossary.ranged','陷阱':'glossary.traps'};
const meter=(key,count,max)=>localizedSpan('format.'+key,{count,max});
const effectText=(value,unit)=>unit==='%'?number(value/100,{style:'percent'}):unit==='秒'?localizedText('time.seconds',{n:value}):number(value);
const groupColor={flow:'#dd914e',event:'#e6b94f',logic:'#60b98b',variable:'#b87ec8',math:'#55b7ae',sensor:'#5e9fd3',shot:'#e78b42',flight:'#528edc',laser:'#a56de2',summon:'#48b884',assist:'#7899b6',control:'#c67d35'};
export function buildStation({root,state,notify,step,advance,preview,confirm,exit,track,paintGuide,skins={},blueprints=[],repair=null,waveSummary='',confirmLabel=null}){
 const partImg=id=>skinById[skins[id]]?.weapon===id?'<img src="'+cosmeticAsset(skins[id])+'" alt="">':img(id);
 let conditionPick=null;
 let tab='work',category='全部',part=null,brick=null,selectedItem=null,selectedEvent=null,zoom=1,offset={x:0,y:0};
 let continuous='single',pack=1,suppressedSource=null,blueprintPick=0,needle='',onlyCompatible=false;
 const folded=new Set();
 let demoEngine=null,closeGuide=null;
 let frame=0,drag=null,disposePointers=null,hintFx='',pointTween=null,paramHold=null;
 const $=s=>root.querySelector(s);
 const level=state.level,trial=level.trial;
 const selected=()=>state.owned[brick];
 const current=()=>state.status===STATES.PREPARATION;

 function stock(){
  const isRules=category==='规则积木';
  const ids=isRules?Object.keys(state.ruleStock):Object.keys(state.stock).filter(id=>category==='全部'||blocks[id].group===category);
  const inventory={};
  for(const item of isRules?Object.values(state.owned):[...state.build,...state.stash])inventory[item.id]=(inventory[item.id]||0)+1;
  return '<div class="field-tabs">'+categories.map(c=>btn(categoryKeys[c]?localizedSpan(categoryKeys[c]):c,'category',c,c===category?'active':'')).join('')+'</div>'+
   '<div class="stock-cards">'+ids.map(id=>{
    const spec=isRules?bricks[id]:blocks[id],left=isRules?state.ruleStock[id]:state.stock[id];
    const purchased=(isRules?state.ruleBought[id]:state.bought[id])||0;
    const cost=isRules?spec.price:state.prices[id];
    return '<article class="supply-card refit-supply '+(left?'':'sold ')+(selectedItem===id?'selected ':'')+(hintFx===id?'sold-flash':'')+'">'+
     btn('<span class="supply-socket">'+img(id,isRules?'icon':'block')+'</span><strong>'+entityLabel(isRules?'rule':'block',id)+'</strong>','inspect',id,'supply-pick')+
     '<div class="supply-meter"><small>'+localizedSpan('format.stock',{stock:left,purchased,owned:inventory[id]||0})+'</small></div>'+
     '<small class="supply-spec">'+(isRules?(advanced[id]?localizedSpan('logic.'+spec.group):spec.type==='control'?'控制积木':id==='jam'?localizedSpan('rules.jam.compatibility'):'动作积木 · '+[].concat(spec.at).map(k=>entityLabel('event',k)).join(' / ')):entityLabel('blockDescription',id))+'</small>'+
     btn(left?price(cost)+(cost>state.points?'<small>'+localizedSpan('ui.d686ab0c68ba')+'</small>':''):'售罄',isRules?'buy-brick':'buy-part',id,'buy-field',!left||cost>state.points?'disabled':'')+
     (!step()&&!isRules&&selectedItem===id?'<div class="bulk-tools">'+
       [['1','1 个'],['3','3 个'],['max','最多']].map(([n,label])=>btn(label,'pack',n,pack===n?'active':'')).join('')+
       '<label>数量 <input aria-label="购买数量" data-pack-size type="number" min="1" max="'+Math.max(1,state.maxPurchase(id))+'" value="'+
       (pack==='max'?state.maxPurchase(id):pack)+'"></label>'+
       '<small data-pack-balance>'+localizedSpan('format.afterPurchase',{points:Math.max(0,state.points-cost*(pack==='max'?state.maxPurchase(id):Number(pack)))})+'</small>'+
       btn('批量购买','buy-pack',id,'primary')+'</div>':'')+'</article>';
   }).join('')+'</div>';
 }
 const offsets=[[1,0],[-1,0],[0,1],[0,-1]];
 const extent=state.extent??7,boardWidth=extent*2+1;
 const boardKeys=Array.from({length:boardWidth**2},(_,i)=>(i%boardWidth-extent)+','+(Math.floor(i/boardWidth)-extent));
 const neighbors=b=>offsets.map(([dx,dy])=>(b.x+dx)+','+(b.y+dy));
 function validSquares(build,picked){
  if(!picked||picked.id==='core')return new Set();
  const fixed=new Map(build.filter(b=>b.uid!==picked.uid).map(b=>[b.x+','+b.y,b]));
  if(fixed.size+1>state.limit)return new Set();
  const unvisited=new Set(fixed.keys()),edges=new Map();
  let mask=0,component=1;
  while(unvisited.size){
   const start=unvisited.values().next().value,queue=[start];
   unvisited.delete(start);
   for(const key of queue){
    for(const adjacent of neighbors(fixed.get(key))){
     if(unvisited.delete(adjacent))queue.push(adjacent);
     else if(!fixed.has(adjacent))edges.set(adjacent,(edges.get(adjacent)||0)|component);
    }
   }
   mask|=component;
   component<<=1;
  }
  return new Set([...edges].filter(([,adjacent])=>adjacent===mask).map(([key])=>key));
 }
 function boardState(){
  const build=state.build,picked=part&&[...state.stash,...build].find(b=>b.uid===part);
  return {build,byKey:new Map(build.map(b=>[b.x+','+b.y,b])),legal:validSquares(build,picked)};
 }
 function square(key,b,legal){
  return {
   label:b?blocks[b.id].name+(trial?' · '+Math.ceil(b.hp)+' / '+(state.specs[b.id]||blocks[b.id]).hp:''):'网格 '+key,action:b?'module':'cell',id:b?.uid||key,
   art:b?'<span style="transform:rotate('+b.rot*90+'deg)">'+partImg(b.id)+'</span>'+(trial&&b.hp<(state.specs[b.id]||blocks[b.id]).hp?'<i class="trial-wear" style="--hp:'+Math.round(b.hp/(state.specs[b.id]||blocks[b.id]).hp*100)+'%"></i>':''):'',
   classes:[b?'filled':'',!b&&legal?'legal':'',b?.uid===part?'active':'',hintFx===key?'snapping':''].filter(Boolean).join(' '),
   drag:b&&b.id!=='core'?'part:'+b.uid:''
  };
 }
 function stashHtml(build){
  const stats=attributes(build,state.specs);
  return '<h3>备用方块</h3>'+(state.stash.map(b=>btn(partImg(b.id)+entityLabel('block',b.id),'pick-part',b.uid,part===b.uid?'active':'','data-drag="part:'+b.uid+'"')).join('')||'<p class="hint">从商店补充部件，或将已装方块拆回库存。</p>')+
   '<dl><dt>耐久</dt><dd>'+stats.hp+'</dd><dt>速度</dt><dd>'+stats.speed+'</dd><dt>武器</dt><dd>'+stats.attack+'</dd></dl>';
 }
 function workTools(build){
  const picked=state.availableParts().find(b=>b.uid===part);
  const obscured=build.filter(b=>['射击','激光','近战'].includes(blocks[b.id].group)&&coveredMuzzle(build,b));
  return (picked?'<div class="part-info">'+partImg(picked.id)+entityLabel('block',picked.id)+' · '+localizedSpan('glossary.health')+' '+number(Math.ceil(picked.hp??(state.specs[picked.id]||blocks[picked.id]).hp))+(picked.paid?' · '+price(picked.paid):'')+'</div>':'')+(obscured.length?'<p class="muzzle-note">正前方被遮挡：'+obscured.map(b=>blocks[b.id].name).join('、')+'。旋转炮口或移到外侧。</p>':'')+
   '<div class="toolbar assembly-tools">'+btn('旋转','rotate')+btn('拆下','uninstall')+(!step()&&!root.closest('.ops-sandbox')?btn('<img src="/RuleWars/assets/icon-reclaim.png">'+localizedSpan('logic.sale')+(picked?.paid?' +'+number(getSellPrice(picked.paid)):''),'sell',part||'','sale-button'):'')+btn('撤销','undo','build')+btn('重做','redo','build')+btn('清空','clear','build')+'</div>'+
   (!step()?'<div class="toolbar assembly-tools">'+btn('连续建造','continuous','build',continuous==='build'?'active':'')+
    btn('连续拆除','continuous','remove',continuous==='remove'?'active':'')+
    [['-1,0','←'],['1,0','→'],['0,-1','↑'],['0,1','↓']].map(([xy,label])=>btn(label,'shift',xy,'','aria-label="平移结构 '+label+'"')).join('')+
    btn('核心归中','center')+btn('检查连接','verify')+'</div>'+blueprintPanel():'');
 }
 function workshop(){
  const {build,byKey,legal}=boardState();
  const cells=boardKeys.map(key=>{
   const s=square(key,byKey.get(key),legal.has(key));
   const item=byKey.get(key);
   return btn(s.art,s.action,s.id,s.classes,'aria-label="'+s.label+'" data-square="'+key+'" data-visual="'+(item?item.rot+'-'+item.id+(trial?'-'+item.hp:''):'empty')+'" '+(s.drag?'data-drag="'+s.drag+'"':''));
  }).join('');
  return '<div class="assembly"><div class="field-stash">'+stashHtml(build)+'</div><div class="field-grid assembly-grid"'+(trial||level.lab?' style="grid-template-columns:repeat('+boardWidth+',minmax(0,1fr))"':'')+'>'+cells+'</div></div><div class="work-tools">'+workTools(build)+'</div>';
 }
 let boardSlots=null,boardMarks=new Set();
 const markup=new WeakMap();
 const patchHTML=(node,html)=>{
  if(markup.get(node)===html)return;
  markup.set(node,html);node.innerHTML=html;
 };
 function patchMeters(){
  const meters=root.querySelectorAll('.prep-meters strong'),count=countProgram(state.groups);
  patchHTML(meters[0],meter('blockCapacity',state.build.length,state.limit));
  patchHTML(meters[1],meter('ruleCapacity',count,level.cap));meters[1].classList.toggle('at-cap',count===level.cap);
  const points=$('#field-points b'),value=number(pointTween??state.points);
  if(points&&points.textContent!==value)points.textContent=value;
 }
 function patchWorkshop(){
  const {build,byKey,legal}=boardState();
  const nextMarks=new Set([...byKey.keys(),...legal,...(hintFx?[hintFx]:[])]);
  for(const key of new Set([...boardMarks,...nextMarks])){
   const el=boardSlots.get(key);
   if(!el)continue;
   const b=byKey.get(key),mark=square(key,b,legal.has(key));
   if(el.className!==mark.classes)el.className=mark.classes;
   const appearance=b?b.rot+'-'+b.id+(trial?'-'+b.hp:''):'empty';
   if(el.dataset.field!==mark.action||el.dataset.id!==mark.id||el.dataset.visual!==appearance){
    el.dataset.field=mark.action;el.dataset.id=mark.id;el.dataset.visual=appearance;
    el.setAttribute('aria-label',mark.label);el.innerHTML=mark.art;
    if(mark.drag)el.dataset.drag=mark.drag;else delete el.dataset.drag;
   }
  }
  boardMarks=nextMarks;
  patchHTML($('.field-stash'),stashHtml(build));
  patchHTML($('.work-tools'),workTools(build));
  patchMeters();
  paintGuide();
 }
 const omissions=new Set();
 let removeRules=false;
 function blueprintDraft(){
  const source=blueprints[blueprintPick];
  if(!source)return null;
  const build=source.build.filter((_,i)=>!omissions.has(i));
  const minX=Math.min(...build.map(x=>x.x)),maxX=Math.max(...build.map(x=>x.x));
  const minY=Math.min(...build.map(x=>x.y)),maxY=Math.max(...build.map(x=>x.y));
  const dx=Math.max(-7-minX,Math.min(0,7-maxX)),dy=Math.max(-7-minY,Math.min(0,7-maxY));
  return {...source,build:build.map(x=>({...x,x:x.x+dx,y:x.y+dy})),program:removeRules?[]:source.program};
 }
 function blueprintPanel(){
  if(!blueprints.length)return '';
  const source=blueprints[blueprintPick],quote=state.blueprint(blueprintDraft());
  const label=entry=>entry.title?'社区蓝图 · 第 '+entry.level+' 关 · '+entry.build.length+' 块':'第 '+entry.level+' 关 · '+entry.build.length+' 块 · '+entry.seconds+' 秒';
  return '<details class="blueprint-panel" open><summary>历史与社区蓝图</summary><label>选择蓝图 <select data-blueprint>'+
   blueprints.map((entry,i)=>'<option value="'+i+'" '+(blueprintPick===i?'selected':'')+'>'+label(entry)+'</option>').join('')+
   '</select></label><p>'+(quote.error||('方块 '+quote.parts+' · 积木 '+quote.rules+' · 升级 '+quote.upgrades+' · 剩余 '+quote.remaining+' 规则分'))+
   '</p>'+btn('应用蓝图','blueprint','','primary',quote.error?'disabled title="'+quote.error+'"':'')+
   (source.title?'<details class="blueprint-trim" '+(omissions.size||removeRules?'open':'')+'><summary>购买前调整副本</summary><div class="blueprint-trim-items">'+
    source.build.map((b,i)=>b.id==='core'?'':'<label><input type="checkbox" data-blueprint-part="'+i+'" '+(omissions.has(i)?'':'checked')+'>'+blocks[b.id].name+'（'+b.x+'，'+b.y+'）</label>').join('')+
    '<label><input type="checkbox" data-blueprint-rules '+(removeRules?'checked':'')+'>先跳过规则程序</label></div></details>':'')+'</details>';
 }
 function annotatedBuild(){return state.build.map(b=>({...b,family:weaponFamily(blocks[b.id].group)}));}
 function brickReport(id,event,target='all'){
  const build=annotatedBuild();
  if(!compatible(id,event))return {state:'bad',label:heads.includes(event)?entityName('event',event)+' · '+localizedText('logic.invalid'):'这条规则不能接在「'+events[event]+'」下。'};
  if(bricks[id].type==='control')return {state:'good',label:'控制流程与所有兼容动作共享本关规则槽。'};
  const candidates=build.filter(b=>b.family&&(target==='all'||target==='family:'+b.family||target==='part:'+b.uid));
  const active=eligible(build,id,event,target);
  const supported=Object.keys(families).filter(f=>eligible([{id:id==='shieldRule'?'shield':'repair',family:f}],id,event).length).map(f=>families[f]);
  if(!active.length)return {state:'bad',label:'当前对象无法执行。该事件下支持：'+(supported.join('、')||'无')+'。'};
  return {state:active.length<candidates.length?'partial':'good',label:'可执行：'+[...new Set(active.map(b=>entityName('block',b.id)))].join('、')+'。',active};
 }
 function blockEvent(uid){
  return state.groups.find(g=>locate([g],uid))?.event;
 }
 const fxStyle=id=>' style="--brick:'+((groupColor[bricks[id]?.group])||'#e9b949')+'"';
 const slot=(key,uid,branch,index)=>btn('＋','slot',[key,uid,branch,index].join('|'),'brick-slot','data-slot="'+[key,uid,branch,index].join('|')+'" aria-label="拼接积木"');
 function row(nodes,key,parent='',branch='body',expression=false){
  return nodes.map((n,i)=>{
   const r=state.owned[n.uid],spec=bricks[r.id],c=conditions[n.test?.id],quality=brickReport(r.id,state.groups.find(g=>g.key===key)?.event,n.target);
   const label=img(r.id,'icon')+entityLabel('rule',r.id)+
    (spec.unit?'<b class="socket">'+effectText(r.value,spec.unit)+'</b>':'')+(spec.chance<100?'<b class="socket">'+number(r.chance/100,{style:'percent'})+'</b>':'');
   const shell=btn(brickGlyph(r.id)+label+logicSummary(n,r.id),'pick-brick',n.uid,'scratch '+logicClass(r.id)+' '+(spec.type==='control'?'control-cap':'action-brick')+(brick===n.uid?' selected':'')+(hintFx===n.uid?' snapping':'')+' compatibility-'+quality.state,'title="'+quality.label+'" data-brick-kind="'+brickKind(r.id)+'" data-drag="brick:'+n.uid+'"'+fxStyle(r.id));
   const args=Array.from(inputs(r.id),(kind,index)=>{
    const k=sockets[index],value=(n.values||defaults[r.id])?.[index];
    return '<div class="arg arg-'+kind+'"><small>'+k.toUpperCase()+'</small>'+(n[k]?.length?row(n[k],key,n.uid,k,true):btn(value===undefined?'＋':number(value),'slot',[key,n.uid,k,0].join('|'),'arg-hole','data-slot="'+[key,n.uid,k,0].join('|')+'"'))+'</div>';
   }).join('');
   return (expression?'':slot(key,parent,branch,i))+(spec.type==='action'?shell:
    '<div class="c-brick '+(advanced[r.id]?'logic-c':'')+'"'+fxStyle(r.id)+'>'+shell+args+
     (['if','else'].includes(r.id)?btn(entityLabel('condition',n.test.id)+(c[2]===c[3]?'':' '+number(n.test.value)),'condition-slot',n.uid,'condition-brick','data-condition-slot="'+n.uid+'"'):'')+
     (containers.includes(r.id)?'<div class="nested-branch">'+row(n.body||[],key,n.uid,'body')+'</div>':'')+
     (['else','branch'].includes(r.id)?'<span class="else-label">否则</span><div class="nested-branch">'+row(n.otherwise||[],key,n.uid,'otherwise')+'</div>':'')+
     '</div>');
  }).join('')+(expression?'':slot(key,parent,branch,nodes.length));
 }
 function parameterInputs(r,s,kind){
  const chance=kind==='chance',min=chance?10:s.base,max=chance?r.maxChance:r.maxValue,step=chance?10:s.step;
  const attrs=' min="'+min+'" max="'+max+'" step="'+step+'" value="'+r[kind]+'" data-param-value="'+kind+'"';
  return '<div class="parameter-inputs"><input type="range" aria-label="调整'+(chance?'概率':'效果')+'"'+attrs+
   '><input type="number" aria-label="输入'+(chance?'概率':'效果')+'"'+attrs+'></div>';
 }
 function parameters(){
  const r=selected(),s=r&&bricks[r.id],found=r&&locate(state.groups,r.uid);
  let details='';
  if(r){
   const report=found?brickReport(r.id,blockEvent(r.uid),found.node.target):null;
   const scope=found?.node.rebind?'':found?.node.target||'all';
   const option=(value,label)=>'<option value="'+value+'" '+(scope===value?'selected':'')+'>'+label+'</option>';
   details='<h3>'+entityLabel('rule',r.id)+'</h3>'+
    (found&&s.type==='action'?'<label>适用对象<select data-input="scope">'+(!scope?'<option selected disabled>'+localizedText('logic.invalid')+'</option>':'')+option('all','所有兼容武器')+
     Object.entries(families).map(([id,name])=>option('family:'+id,name+'类')).join('')+
     annotatedBuild().filter(b=>b.family).map(b=>option('part:'+b.uid,entityName('block',b.id)+' ['+b.x+','+b.y+']')).join('')+'</select></label>'+
     '<p class="compat-text compatibility-'+report.state+'">'+report.label+'</p><canvas class="brick-preview" width="116" height="65" aria-label="规则参数预览"></canvas>':'')+
    (s.unit?'<p>效果 <strong>'+effectText(r.value,s.unit)+'</strong> / '+effectText(r.maxValue,s.unit)+'</p>'+parameterInputs(r,s,'value')+'<div class="toolbar">'+btn('−','param','value:-1')+btn('+','param','value:1')+(parameterCost(r,'value')?btn('提升上限 '+price(parameterCost(r,'value')),'upgrade','value'):'')+'</div>':'')+
    (s.chance<100?'<p>触发 <strong>'+number(r.chance/100,{style:'percent'})+'</strong> / '+number(r.maxChance/100,{style:'percent'})+'</p>'+parameterInputs(r,s,'chance')+'<div class="toolbar">'+btn('−','param','chance:-1')+btn('+','param','chance:1')+(parameterCost(r,'chance')?btn('提升上限 '+price(parameterCost(r,'chance')),'upgrade','chance'):'')+'</div>':'')+
    (found&&['if','else'].includes(r.id)?'<label>条件<select data-input="condition">'+Object.keys(conditions).map(id=>'<option value="'+id+'" data-i18n="'+entityKey('condition',id)+'" '+(found.node.test.id===id?'selected':'')+'>'+entityName('condition',id)+'</option>').join('')+'</select></label><label>阈值<input type="number" data-input="condition-value" min="'+conditions[found.node.test.id][2]+'" max="'+conditions[found.node.test.id][3]+'" step="'+conditions[found.node.test.id][4]+'" value="'+found.node.test.value+'"></label>':'')+
    (found?logicControls(found.node,r.id,state)+btn(localizedSpan('logic.copy'),'copy',r.uid)+btn('退回积木库','detach',r.uid):'');
  }else if(selectedEvent){
   const g=state.groups.find(g=>g.key===selectedEvent);
   if(g)details='<h3>'+entityLabel('event',g.event)+'</h3>'+logicControls(g,g.event,state)+(g.event==='low'?'<label>核心生命阈值 <input type="number" data-input="threshold" min="5" max="95" value="'+g.threshold+'">%</label>':'')+btn('拆除程序组','remove-group',g.key);
  }
  return '<div class="code-params">'+(details||'<p class="hint">选中积木可调整参数。把适用的动作接到事件下方。</p>')+'</div>';
 }
 function editor(){
  const query=needle.toLocaleLowerCase(currentLanguage());
  const matches=(kind,id,name)=>!query||[name,entityName(kind,id)].some(text=>text.toLocaleLowerCase(currentLanguage()).includes(query));
  const conditionLibrary=Object.entries(conditions).filter(([id,c])=>matches('condition',id,c[0])).map(([id])=>btn(entityLabel('condition',id),'pick-condition',id,'condition-brick','data-drag="condition:'+id+'"')).join('');
  const library=Object.entries(events).filter(([id,name])=>matches('event',id,name)&&(!heads.includes(id)||Object.values(state.owned).some(b=>b.id===id))).map(([id])=>btn(entityLabel('event',id),'pick-event',id,'scratch event-brick'+(selectedEvent===id?' event-selected':''),'data-drag="event:'+id+'"')).join('')+
   '<h3>已购积木</h3>'+Object.values(state.owned).filter(r=>!heads.includes(r.id)&&matches('rule',r.id,bricks[r.id].name)&&(!onlyCompatible||Object.keys(events).some(event=>brickReport(r.id,event).state!=='bad'))).map(r=>btn(img(r.id,'icon')+entityLabel('rule',r.id),'pick-brick',r.uid,'scratch '+logicClass(r.id)+' '+(bricks[r.id].type==='control'?'control-cap':'action-brick')+(brick===r.uid?' selected':''),'data-brick-kind="'+brickKind(r.id)+'" data-drag="brick:'+r.uid+'"'+fxStyle(r.id))).join('');
  const stacks=state.groups.map((g,i)=>'<section class="program-stack" style="left:'+(g.x??(i%2)*190)+'px;top:'+(g.y??Math.floor(i/2)*190)+'px">'+
   btn(entityLabel('event',g.event)+(g.event==='low'?' · '+number(g.threshold/100,{style:'percent'}):''),'focus-group',g.key,'scratch event-brick','data-drag="group:'+g.key+'"')+(!step()?btn(folded.has(g.key)?'展开':'折叠','fold',g.key,'fold-stack'):'')+(folded.has(g.key)?'':row(g.body,g.key))+'</section>').join('');
  return '<div class="scratch-editor"><aside class="brick-library">'+(!step()?'<input type="search" aria-label="搜索积木" placeholder="搜索积木" data-brick-search><label><input type="checkbox" data-brick-filter '+(onlyCompatible?'checked':'')+'> 仅兼容</label>':'')+'<h3>事件积木</h3>'+library+'<h3>条件</h3>'+conditionLibrary+'</aside><div class="scratch-board" data-board><div class="board-space" style="transform:translate('+offset.x+'px,'+offset.y+'px) scale('+zoom+')">'+stacks+'</div>'+
   (!stacks?btn('放置事件积木','board-place','','board-place','data-board-place'):'<button data-field="board-place" class="board-add" title="放置所选事件">＋</button>')+'</div>'+parameters()+'</div>'+
   '<div class="toolbar code-tools">'+btn('−','zoom','-1')+btn(Math.round(zoom*100)+'%','zoom','0')+btn('+','zoom','1')+btn('撤销','undo','program')+btn('重做','redo','program')+btn('清空','clear','program')+btn('保存程序','save-code')+(!step()?btn('整理','arrange')+btn('检查程序','validate-program'):'')+'</div>';
 }
 function intelligence(){
  const module=enemyBuild(level).find(b=>state.specs[b.id]);
  const extra=module?'<p class="arm-intel">'+localizedSpan('weapon.enemy')+' · '+entityLabel('block',module.id)+'<br>'+entityLabel('blockDescription',module.id)+'</p>':'';
  if(level.competitive)return '<aside class="panel enemy-file"><h2>'+localizedSpan('competition.title')+'</h2><p>'+localizedSpan('competition.rulesText')+'</p>'+extra+'</aside>';
  if(trial){
   const labels=trial.roster.map(spec=>localizedSpan('trial.'+(spec.boss?'boss.':'enemy.')+spec.id));
   return '<aside class="panel enemy-file trial-file"><div class="eyebrow">'+localizedSpan('trial.intel')+'</div><h2>'+localizedSpan('trial.kind.'+trial.kind)+'</h2><canvas id="enemy-design" width="168" height="97"></canvas>'+
    '<h3>'+localizedSpan('trial.theme.'+trial.theme)+'</h3><p>'+localizedSpan('trial.remaining',{count:labels.length})+'</p><ol>'+labels.map(label=>'<li>'+label+'</li>').join('')+'</ol>'+
    extra+(tab==='shop'?'<h3>'+localizedSpan('glossary.preview')+'</h3><canvas id="supply-preview" width="168" height="88"></canvas>':'')+'</aside>';
  }
  const enemy=enemyBuild(level),hp=Math.ceil(enemyCoreDurability(level));
  const n=level.number,best=state.chapterBest;
  const record=best?'<p class="stage-best">'+localizedSpan('evaluation.best',{grade:gradeOf(best.score),score:best.score,time:localizedText('time.seconds',{n:number(best.timeMs/1000,{maximumFractionDigits:2})})})+'</p>':'';
  const title=n<=30?levelTextKey(n,'name'):level.boss?'boss.'+n.toString().padStart(3,'0')+'.name':
    level.elite?'elite.'+n.toString().padStart(3,'0')+'.name':'enemy.'+n.toString().padStart(3,'0')+'.'+level.scenario+'.name';
  const brief=n>30?'<div class="field-brief"><p>'+localizedSpan(levelTextKey(n,'background'))+'</p>'+
   (level.boss?'<p>'+localizedSpan(levelTextKey(n,'briefing'))+'</p>':'')+'</div>':'';
  return '<aside class="panel enemy-file"><div class="eyebrow">对手情报</div><h2>'+localizedSpan(title)+'</h2><canvas id="enemy-design" width="168" height="97"></canvas><dl><dt>结构</dt><dd>'+localizedSpan(levelTextKey(level.number,'structure'))+' · '+localizedSpan('glossary.block')+' × '+number(enemy.length)+'</dd><dt>核心耐久</dt><dd>≈ '+number(hp)+'</dd><dt>主要攻击</dt><dd>'+localizedSpan(levelTextKey(level.number,'description'))+'</dd><dt>走位</dt><dd>'+(['缓慢靠近','调整射击距离','装甲护航','快速追击','封锁通路','拉开距离蓄力','远距部署','按距离切换','侧移规避','分阶段压迫'][level.number-1]||localizedSpan(levelTextKey(level.number,level.number>30?'movement':'description')))+'</dd></dl>'+record+brief+
   extra+(tab==='shop'?'<h3>'+localizedSpan('glossary.preview')+'</h3><canvas id="supply-preview" width="168" height="88"></canvas>':'')+'</aside>';
 }
 function render(){
  if(tab==='work'&&boardSlots?.values().next().value?.isConnected){patchWorkshop();return;}
  cancelAnimationFrame(frame);
  const count=countProgram(state.groups);
  const section=tab==='shop'?stock():tab==='work'?workshop():editor();
  if($('.prep-main')){
   const oldTab=$('.prep-nav .active')?.dataset.id;
   const panel=$('.prep-main');patchHTML(panel,section);
   if(oldTab!==tab){$('.enemy-file').outerHTML=intelligence();for(const el of root.querySelectorAll('.prep-nav button'))el.classList.toggle('active',el.dataset.id===tab);}
   patchMeters();
  }else{
   root.innerHTML=workbenchLayout({
    level,trial,tab,budget:state.budget,points:pointTween??state.points,count,limit:state.limit,headcount:state.build.length,
    meters:meter,brief:intelligence(),content:section,waveSummary,step:step(),repair,confirmLabel,button:btn,currency:crystal
   });
  }
  boardSlots=tab==='work'?new Map([...root.querySelectorAll('.assembly-grid>[data-square]')].map(el=>[el.dataset.square,el])):null;
  boardMarks=boardSlots?new Set([...boardSlots].filter(([,el])=>el.className).map(([key])=>key)):new Set();
  const search=$('[data-brick-search]');if(search)search.value=needle;
  animate();
  paintGuide();
 }
 function animate(){
  demoEngine?.dispose();demoEngine=null;
  const enemy=enemyBuild(level),canvas=$('#enemy-design'),ctx=canvas?.getContext('2d'),demo=$('#supply-preview'),draw=demo?.getContext('2d');
  if(demo&&state.specs[selectedItem]){
   demoEngine=previewWeapon(demo,selectedItem,level.runtime?.weapons,[],undefined,skins);
  }else if(demo){demo.width=168;demo.height=88;}
  const ruleCanvas=$('.brick-preview'),ruleCtx=ruleCanvas?.getContext('2d');
  const currentRule=selected(),node=currentRule&&locate(state.groups,currentRule.uid)?.node;
  const sample=node&&brickReport(currentRule.id,blockEvent(node.uid),node.target).active?.[0];
  if(!ctx)return;
  ctx.imageSmoothingEnabled=false;if(draw)draw.imageSmoothingEnabled=false;
  const extent=Math.max(...enemy.map(b=>Math.max(Math.abs(b.x),Math.abs(b.y))));
  const tile=Math.min(15,Math.floor(91/(extent*2+1)));
  let lastPaint=-Infinity;
  const tick=ms=>{
   if(!root.contains(canvas))return;
   frame=requestAnimationFrame(tick);
   if(document.hidden||ms-lastPaint<32)return;
   lastPaint=ms;
   const t=ms/1000;ctx.clearRect(0,0,168,97);
   for(const b of enemy)sprite(ctx,b.id==='core'?'enemy':b.id,84+b.x*tile,49+b.y*tile,tile,t);
   if(draw&&!demoEngine){
    draw.clearRect(0,0,168,88);const id=selectedItem&&blocks[selectedItem]?selectedItem:Object.keys(state.stock)[0],b=blocks[id],p=t%2;
    sprite(draw,id,51,45,51,t,0,b.id==='blade'?Math.floor(t*15)*Math.PI/8:0,skins[id]);
    draw.fillStyle=b.color;
    if(b.group==='激光'&&p>.7&&p<1.18){draw.fillRect(72,42,84,8);draw.fillStyle='#fff1ff';draw.fillRect(73,45,84,2);}
    else if(b.group==='激光')for(let i=0;i<10;i++){const a=i*.63+t*3,r=18-Math.min(p,.7)*16;draw.fillRect(51+Math.cos(a)*r,45+Math.sin(a)*r,2,2);}
    else if(b.group==='射击')draw.fillRect(78+p*42,44,6,3);
    else if(b.group==='召唤'&&p>.4){draw.fillRect(42,38,18,15);sprite(draw,id,77+p*27,45,17,t);}
   }
   if(ruleCtx&&sample){
    const d=ruleCtx,phase=t%1.8,v=currentRule.value;
    d.imageSmoothingEnabled=false;d.clearRect(0,0,116,65);
    sprite(d,sample.id,26,31,32,t);
    sprite(d,'enemy',96,31,24,t);
    d.fillStyle='#d5b3ff';
    if(currentRule.id==='split'&&sample.family==='laser'){
     for(let j=0;j<v;j++)for(let x=54;x<105&&phase>.58;x+=3)d.fillRect(x,30+Math.round((x-54)*(j-(v-1)/2)*.11),3,2);
    }else if(currentRule.id==='split'&&sample.family==='trap'){
     for(let j=0;j<v&&phase>.60;j++)sprite(d,'mine',77+Math.cos(j*6.28/v)*15,31+Math.sin(j*6.28/v)*15,12,t);
    }else if(sample.family==='summon'){
     for(let j=0;j<(currentRule.id==='split'?v:1);j++)sprite(d,'drone',39+(phase*(currentRule.id==='accelerate'?28*(1+v/100):28))%54,23+j*8,14,t);
    }else if(currentRule.id==='blast'||currentRule.id==='pull'){
     const rr=currentRule.id==='pull'?22*(1-phase/1.8):6+phase*v*.36;
     for(let j=0;j<20;j++){const a=j*6.28/20;d.fillRect(Math.round(86+Math.cos(a)*rr),Math.round(31+Math.sin(a)*rr),2,2);}
    }else d.fillRect(Math.round(41+phase*33),30,5,3);
   }
  };
  frame=requestAnimationFrame(tick);
 }
 function fail(message){sfx('invalid');notify(message,true);}
 function flash(id){hintFx=id;setTimeout(()=>{if(hintFx===id)hintFx='';},330);}
 function purchased(n){
  const old=state.points+n,start=performance.now();
  pointTween=old;render();
  const show=now=>{
   if(!current())return;
   const p=Math.min(1,(now-start)/180);
   pointTween=Math.round(old-(old-state.points)*p);
   const el=$('#field-points b');if(el)el.textContent=number(pointTween);
   if(p<1)requestAnimationFrame(show);else pointTween=null;
  };
  requestAnimationFrame(show);
  const target=$('.sold-flash'),meter=$('#field-points');
  if(target&&meter){
   const a=meter.getBoundingClientRect(),b=target.getBoundingClientRect();
   for(let i=0;i<6;i++){
    const el=document.createElement('i');el.className='buy-crystal';document.body.append(el);
    const animation=el.animate([{transform:'translate('+(a.x+a.width/2)+'px,'+(a.y+i*2)+'px)'},{transform:'translate('+(b.x+18+i*3)+'px,'+(b.y+18)+'px)',opacity:0}],{duration:310+i*8,easing:'ease-out'});
    animation.finished.then(()=>el.remove(),()=>el.remove());
   }
  }
 }
 function addEvent(id,x=16,y=18){
  if(step()===10&&id!=='hit')return fail('先放置「当子弹命中敌人时」。');
  if(!state.addEvent(id,x,y))return fail(localizedText('logic.invalid'));
  selectedEvent=null;
  sfx('connect');if(step()===10)advance(11);render();
 }
 function place(uid,socket){
  const [key,parent,branch,slotIndex]=socket.split('|'),idx=Number(slotIndex);
  const g=state.groups.find(g=>g.key===key),report=brickReport(state.owned[uid]?.id,g?.event,locate(state.groups,uid)?.node.target);
  if(!g||!compatible(state.owned[uid]?.id,g.event))return fail(report.label);
  if(output(state.owned[uid].id)!==slotType(state,parent,branch))return fail(localizedText('logic.invalid'));
  if(step()===11&&state.owned[uid]?.id!=='split')return fail('将分裂积木接在命中事件下方。');
  const ok=state.edit(groups=>{
   const g=groups.find(g=>g.key===key);
   if(!g)return false;
   const p=parent&&locate([g],parent);
   if(parent&&!p)return false;
   let into=p?(p.node[branch]??=[]):g.body;
   const found=locate(groups,uid);
   if(found){
    if(parent===uid||parent&&locate([{body:[found.node]}],parent))return false;
    const [node]=found.body.splice(found.i,1);
    if(found.body===into&&found.i<idx)into.splice(idx-1,0,node);else into.splice(idx,0,node);
   }else into.splice(idx,0,makeBrick(uid));
  });
  if(!ok){
   root.querySelector('[data-slot="'+socket+'"]')?.classList.add('invalid-socket');
   return fail('这里无法拼接。检查事件兼容性、积木库存或共享规则槽。');
  }
  brick=uid;selectedEvent=null;flash(uid);sfx('connect');if(step()===11)advance(12);render();if(report.state==='bad')notify(report.label,true);
 }
 function setCondition(uid,id){
  if(!conditions[id]||!state.edit(groups=>{
   const found=locate(groups,uid);
   if(!found||!['if','else'].includes(state.owned[uid]?.id))return false;
   found.node.test=condition(id);
  }))return fail('条件只能插入如果或如果……否则的六边形槽。');
  brick=uid;conditionPick=null;sfx('connect');render();
 }
 function fitPart(uid,key){
  const [x,y]=key.split(',').map(Number);
  if(!state.install(uid,x,y))return fail('方块必须连接核心，且不能超过方块上限。');
  const installed=state.build.find(b=>b.uid===uid);
  part=continuous==='build'?state.stash.find(b=>b.id===installed.id)?.uid??null:uid;flash(key);sfx('place');if(step()===7)advance(8);render();
  const target=root.querySelector('[data-square="'+key+'"]');
  if(target){
   const box=target.getBoundingClientRect();
   for(let i=0;i<6;i++){
    const spark=document.createElement('i'),a=i*Math.PI/3;spark.className='buy-crystal';
    spark.style.background='#9effdd';document.body.append(spark);
    const x=box.x+box.width/2,y=box.y+box.height/2;
    spark.animate([{transform:'translate('+x+'px,'+y+'px)'},{transform:'translate('+(x+Math.cos(a)*13)+'px,'+(y+Math.sin(a)*13)+'px)',opacity:0}],{duration:120}).finished.then(()=>spark.remove(),()=>spark.remove());
   }
  }
 }
 function action(action,id){
  if(!current())return;
  if(action==='sell'){if(root.closest('.ops-sandbox'))return;sellDialog(state,id,()=>{part=null;render();},notify);return;}
  if(action==='copy'){
   const source=locate(state.groups,id),claimed=new Set();
   function clone(n){
    const match=Object.values(state.owned).find(r=>r.id===state.owned[n.uid].id&&!claimed.has(r.uid)&&!locate(state.groups,r.uid));
    if(!match)throw Error();claimed.add(match.uid);
    const copy={...n,uid:match.uid};
    for(const key of ['body','otherwise',...sockets])if(n[key])copy[key]=n[key].map(clone);
    return copy;
   }
   try{
    const fresh=clone(source.node);
    if(!state.edit(groups=>{const slot=locate(groups,id);slot.body.splice(slot.i+1,0,fresh);}))throw Error();
    brick=fresh.uid;render();sfx('connect');
   }catch{fail(localizedText('logic.needCopy'));}return;
  }
  if(['test','confirm','validate-program','save-code'].includes(action)&&(!validBindings(state.groups,state.build)||!validateProgram(state.groups,state.owned,level.cap,true)))return fail(localizedText('logic.invalid'));
  if(action==='guide'){
   demoEngine?.dispose();demoEngine=null;
   closeGuide=openGuide(level,state,selectedItem,()=>{if(current()&&root.isConnected)render();});return;
  }
  if(action==='repair'){repair?.();return;}
  if(action==='tab'){
   tab=id;sfx('tab');track(id==='code'?'code':'build');
   if(step()===4&&id==='shop'){category='全部';advance(5);}
   else if(step()===6&&id==='work')advance(7);
   else if(step()===8&&id==='shop')category='全部';
   else if(step()===9&&id==='code')advance(10);
   render();return;
  }
  if(action==='category'){category=id;sfx('tab');render();return;}
  if(action==='inspect'){selectedItem=id;pack='1';render();return;}
  if(action==='pack'){pack=id;render();return;}
  if(action==='buy-part'||action==='buy-pack'){
   const qty=action==='buy-part'?1:pack==='max'?state.maxPurchase(id):Number(pack);
   if(!state.buyPart(id,qty))return fail(!state.stock[id]?'商品已售罄。':qty>state.stock[id]?'剩余库存不足。':'规则分不足或数量无效。');
   selectedItem=id;part=state.stash.at(-1).uid;flash(id);sfx('buy');
   if(step()===5)advance(6);purchased(state.prices[id]*qty);return;
  }
  if(action==='buy-brick'){
   const uid=state.buyBrick(id);
   if(!uid)return fail(state.ruleStock[id]?'规则分不足。':'积木已售罄。');
   brick=uid;selectedItem=id;flash(id);sfx('ruleBuy');
   if(step()===8)advance(9);purchased(bricks[id].price);return;
  }
  if(action==='blueprint'){
   const result=state.blueprint(blueprintDraft(),true);
   if(result.error)return fail(result.error);
   part=null;brick=null;sfx('place');notify('已按本关预算应用蓝图。');render();return;
  }
  if(action==='fold'){if(!folded.delete(id))folded.add(id);render();return;}
  if(action==='arrange'){
   if(state.edit(groups=>groups.forEach((g,i)=>{g.x=12;g.y=16+i*(42+level.cap*52);}))){zoom=1;offset={x:0,y:0};render();}
   return;
  }
  if(action==='validate-program'){
   const first=state.groups.find(g=>g.body.length&&g.body.some(n=>brickReport(state.owned[n.uid].id,g.event,n.target).state==='bad'));
   if(!first){notify('当前程序连接有效。');return;}
   folded.delete(first.key);offset={x:12-first.x*zoom,y:20-first.y*zoom};render();fail('该程序组中有无法执行的积木。');return;
  }
  if(action==='continuous'){continuous=continuous===id?'single':id;render();return;}
  if(action==='shift'||action==='center'){
   if(action==='shift'?state.translate(...id.split(',').map(Number)):state.center()){sfx('place');render();}
   else if(action==='shift')fail('结构已到达网格边缘。');
   return;
  }
  if(action==='verify'){notify(state.checkBuild()?'全部方块与核心连接。':'请修复未与核心相连的方块。');sfx(state.checkBuild()?'connect':'invalid');return;}
  if(action==='module'&&continuous==='remove'){
   if(state.uninstall(id)){sfx('remove');render();}else fail('核心或维持连接的方块无法拆除。');
   return;
  }
  if(action==='pick-part'||action==='module'){part=id;sfx('pick');render();return;}
  if(action==='cell'){if(part)fitPart(part,id);return;}
  if(action==='pick-condition'){conditionPick=id;sfx('pick');return;}
  if(action==='condition-slot'){if(conditionPick)setCondition(id,conditionPick);else{brick=id;selectedEvent=null;render();}return;}
  if(action==='pick-brick'){
   const group=state.groups.find(g=>g.key===selectedEvent);
   if(!output(state.owned[id].id)&&!step()&&group&&!locate(state.groups,id)&&compatible(state.owned[id].id,group.event)){
    folded.delete(group.key);place(id,[group.key,'','body',group.body.length].join('|'));return;
   }
   brick=id;selectedEvent=null;sfx('pick');render();return;
  }
  if(action==='pick-event'){selectedEvent=id;brick=null;sfx('pick');render();return;}
  if(action==='focus-group'){selectedEvent=id;brick=null;render();return;}
  if(action==='board-place'){
   if(events[selectedEvent])addEvent(selectedEvent,15+(state.groups.length%2)*190,18+Math.floor(state.groups.length/2)*165);
   return;
  }
  if(action==='slot'){if(brick)place(brick,id);return;}
  if(action==='rotate'){if(state.rotate(part)){sfx('rotate');render();}return;}
  if(action==='uninstall'){if(state.uninstall(part)){sfx('remove');render();}else fail('核心及维持连接的方块无法拆除。');return;}
  if(action==='undo'||action==='redo'){if(state[action](id))render();return;}
  if(action==='clear'){if(id==='build')state.clearBuild();else state.edit(g=>{g.length=0;});render();return;}
  if(action==='detach'){if(state.edit(g=>{const f=locate(g,id);if(!f)return false;f.body.splice(f.i,1);}))render();return;}
  if(action==='remove-group'){if(state.edit(g=>{const i=g.findIndex(q=>q.key===id);if(i<0)return false;g.splice(i,1);}))render();return;}
  if(action==='param'||action==='upgrade'){
   const [kind,dir]=id.split(':'),upgrade=action==='upgrade',before=state.points;
   if(!state.param(brick,kind,upgrade?1:Number(dir),upgrade))return fail('无法调整，检查规则分与已解锁上限。');
   sfx('param');if(upgrade&&step()===12&&selected().id==='split'&&selected().value===3)advance(13);
   if(upgrade)purchased(before-state.points);else render();return;
  }
  if(action==='zoom'){zoom=id==='0'?1:Math.max(.55,Math.min(1.6,zoom+Number(id)*.1));render();return;}
  if(action==='save-code'){sfx('connect');notify('已保存本次挑战的程序。');if(step()===15)advance(15);render();return;}
  if(action==='test'){preview(id);return;}
  if(action==='confirm'){confirm();return;}
  if(action==='exit')exit();
 }
 function previewPack(event){
  if(!current()||!event.target.hasAttribute('data-pack-size'))return;
  pack=event.target.value;
  const balance=$('[data-pack-balance]');
  const count=Number(pack);
  const possible=Number.isSafeInteger(count)&&count>0&&count<=state.maxPurchase(selectedItem);
  if(balance)balance.innerHTML=possible?localizedSpan('format.afterPurchase',{points:state.points-state.prices[selectedItem]*count}):'超出预算或剩余库存';
 }
 function input(event){
  if(!current())return;
  if(event.target.hasAttribute('data-blueprint')){blueprintPick=Number(event.target.value);omissions.clear();removeRules=false;render();return;}
  if(event.target.hasAttribute('data-blueprint-part')){
   const i=Number(event.target.dataset.blueprintPart);if(event.target.checked)omissions.delete(i);else omissions.add(i);render();return;
  }
  if(event.target.hasAttribute('data-blueprint-rules')){removeRules=event.target.checked;render();return;}
  if(event.target.hasAttribute('data-brick-search')){needle=event.target.value.trim();render();return;}
  if(event.target.hasAttribute('data-brick-filter')){onlyCompatible=event.target.checked;render();return;}
  if(event.target.dataset.paramValue){
   if(state.setParam(brick,event.target.dataset.paramValue,Number(event.target.value)))sfx('param');
   render();return;
  }
  if(event.target.hasAttribute('data-pack-size')){previewPack(event);return;}
  const key=event.target.dataset.logic;
  if(key!==undefined){
   const val=event.target.value;
   if(!state.edit(groups=>{
    const n=selectedEvent?groups.find(g=>g.key===selectedEvent):locate(groups,brick)?.node;
    if(!n)return false;
    if(['op','binding','subject','variable'].includes(key)){n[key]=val;if(['binding','subject'].includes(key))delete n.rebind;}
    else if(key==='threshold')n.threshold=Number(val);
    else {n.values??=[...defaults[state.owned[brick].id]];n.values[Number(key)]=Number(val);}
   }))fail(localizedText('logic.invalid'));
   render();return;
  }
  const type=event.target.dataset.input;
  if(!type)return;
  state.edit(groups=>{
   const n=locate(groups,brick)?.node;
   if(type==='scope'&&n){n.target=event.target.value;delete n.rebind;return;}
   if(type==='condition'&&n){n.test=condition(event.target.value);return;}
   if(type==='threshold'){
    const g=groups.find(g=>g.key===selectedEvent);if(!g)return false;
    g.threshold=Math.max(5,Math.min(95,Number(event.target.value)));return;
   }
   if(!n)return false;
   const c=conditions[n.test.id];n.test.value=Math.max(c[2],Math.min(c[3],Number(event.target.value)));
  });
  render();
 }
 function pointer(event){
  if(!current()||event.button>0)return;
  const target=event.target.closest('[data-drag]'),board=event.target.closest('[data-board]');
  if(!target&&!board)return;
  if(!target&&event.target.closest('button'))return;
  const [kind,id]=target?.dataset.drag.split(':')||['pan',''];
  if(drag){
   if(board&&drag.kind==='pan'){
    drag.touch2={id:event.pointerId,x:event.clientX,y:event.clientY};drag.zoom=zoom;
    drag.first={x:drag.lastX??drag.x,y:drag.lastY??drag.y};
    drag.pinch=Math.max(16,Math.hypot(drag.touch2.x-drag.first.x,drag.touch2.y-drag.first.y));
   }
   return;
  }
  drag={kind,id,p:event.pointerId,x:event.clientX,y:event.clientY,ox:offset.x,oy:offset.y};
  const source=target||board;
  source.setPointerCapture?.(event.pointerId);
  const picked=kind==='part'?[...state.stash,...state.build].find(b=>b.uid===id):null;
  const legalDrop=picked?validSquares(state.build,picked):null;
  let ghost=null,drop=null,slots=null;
  const potential=[];
  function highlightSockets(){
   const rule=state.owned[id]?.id;
   if(!rule)return;
   const picked=locate(state.groups,id)?.node,groups=new Map(state.groups.map(g=>[g.key,g]));
   for(const socket of root.querySelectorAll('[data-slot]')){
    const [key,parent,branch]=socket.dataset.slot.split('|'),g=groups.get(key);
    if(!g||!compatible(rule,g.event)||output(rule)!==slotType(state,parent,branch))continue;
    if(parent===id||parent&&picked&&locate([{body:[picked]}],parent))continue;
    socket.classList.add('socket-candidate');potential.push(socket);
   }
  }
  const invalidateSlots=()=>{slots=null;};
  const dropTarget=(x,y)=>{
   const hit=document.elementFromPoint(x,y)?.closest('[data-slot],[data-square],[data-board],[data-condition-slot]');
   if(kind!=='brick'||hit?.dataset.slot||!hit?.closest('[data-board]'))return hit;
   slots??=Array.from(root.querySelectorAll('[data-slot]'),slot=>({slot,box:slot.getBoundingClientRect()}));
   let candidate=hit,distance=16;
   for(const {slot,box} of slots){
    if(box.width===0||box.height===0||!slot.classList.contains('socket-candidate'))continue;
    if(x<box.left-9||x>box.right+9)continue;
    const next=Math.abs(y-box.top-box.height/2);
    if(next<distance){distance=next;candidate=slot;}
   }
   return candidate;
  };
  function move(e){
   if(!drag)return;
   if(drag.touch2){
    const finger=e.pointerId===drag.touch2.id?drag.touch2:e.pointerId===drag.p?drag.first:null;
    if(finger){
     finger.x=e.clientX;finger.y=e.clientY;
     zoom=Math.max(.55,Math.min(1.6,drag.zoom*Math.hypot(drag.touch2.x-drag.first.x,drag.touch2.y-drag.first.y)/drag.pinch));
     const space=$('.board-space');if(space)space.style.transform='translate('+offset.x+'px,'+offset.y+'px) scale('+zoom+')';
    }
    drag.moved=true;return;
   }
   if(e.pointerId!==drag.p||!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return;
   if(!drag.moved){sfx('pick');drag.moved=true;if(kind==='brick')highlightSockets();}
   if(kind==='pan'){
    drag.lastX=e.clientX;drag.lastY=e.clientY;
    offset={x:drag.ox+e.clientX-drag.x,y:drag.oy+e.clientY-drag.y};
    const space=$('.board-space');if(space)space.style.transform='translate('+offset.x+'px,'+offset.y+'px) scale('+zoom+')';
    return;
   }
   if(!ghost){ghost=target.cloneNode(true);ghost.classList.add('drag-ghost');document.body.append(ghost);}
   ghost.style.transform='translate3d('+(e.clientX+8)+'px,'+(e.clientY+8)+'px,0)';
   const hovered=dropTarget(e.clientX,e.clientY);
   if(drop===hovered)return;
   drop?.classList.remove('drop-ready','drop-partial','drop-invalid');
   drop=hovered;
   if(drop&&kind==='brick'&&drop.dataset.slot){
    const g=state.groups.find(g=>g.key===drop.dataset.slot.split('|')[0]);
    const report=brickReport(state.owned[id].id,g?.event,locate(state.groups,id)?.node.target);
    const [,parent,branch]=drop.dataset.slot.split('|');
    if(output(state.owned[id].id)!==slotType(state,parent,branch))report.state='bad';
    drop.classList.add(report.state==='good'?'drop-ready':report.state==='partial'?'drop-partial':'drop-invalid');
    ghost.title=report.label;
    let tip=ghost.querySelector('.drag-compat');
    if(!tip){tip=document.createElement('small');tip.className='drag-compat';ghost.append(tip);}
    tip.textContent=report.label;
   }else if(kind==='part'&&drop?.dataset.square){
    const legal=!drop.classList.contains('filled')&&legalDrop?.has(drop.dataset.square);
    drop.classList.add(legal?'drop-ready':'drop-invalid');
   }else drop?.classList.add('drop-ready');
  }
  function done(e){
   if(!drag||e.pointerId!==drag.p&&e.pointerId!==drag.touch2?.id)return;
   const moved=drag.moved;
   const dest=dropTarget(e.clientX,e.clientY);
   disposePointers?.();drag=null;
   if(!moved||(e.type==='pointercancel'||e.type==='lostpointercapture'))return;
   suppressedSource=source;
   setTimeout(()=>{if(suppressedSource===source)suppressedSource=null;},0);
   if(kind==='part'){const square=dest?.closest('[data-square]');if(square)fitPart(id,square.dataset.square);}
   if(kind==='condition'){
    const slot=dest?.closest('[data-condition-slot]');
    if(slot)setCondition(slot.dataset.conditionSlot,id);else fail('将条件拖入六边形输入槽。');
   }
   if(kind==='brick'){const slot=dest?.closest('[data-slot]');if(slot)place(id,slot.dataset.slot);else fail('请松开到发光接槽。');}
   if(kind==='event'||kind==='group'){
    const work=dest?.closest('[data-board]');if(!work)return fail('请将程序组拖入编程画布。');
    const box=work.getBoundingClientRect(),x=Math.max(6,(e.clientX-box.left-offset.x)/zoom-20),y=Math.max(6,(e.clientY-box.top-offset.y)/zoom-12);
    if(kind==='event')addEvent(id,x,y);
    else if(state.edit(groups=>{const g=groups.find(g=>g.key===id);g.x=x;g.y=y;}))render();
   }
  }
  let dragFrame=0,latest=null;
  function moveOnFrame(e){
   if(!drag)return;
   if(drag.touch2){move(e);return;}
   if(e.pointerId!==drag.p)return;
   latest=e.getCoalescedEvents?.().at(-1)??e;
   if(!dragFrame)dragFrame=requestAnimationFrame(()=>{dragFrame=0;move(latest);});
  }
  function release(e){
   if(dragFrame){
    cancelAnimationFrame(dragFrame);dragFrame=0;
    if(e.type==='pointerup'&&latest)move(latest);
   }
   done(e);
  }
  source.addEventListener('lostpointercapture',release);
  window.addEventListener('scroll',invalidateSlots,true);window.addEventListener('resize',invalidateSlots);
  window.addEventListener('pointermove',moveOnFrame);window.addEventListener('pointerup',release);window.addEventListener('pointercancel',release);
  disposePointers=()=>{cancelAnimationFrame(dragFrame);source.removeEventListener('lostpointercapture',release);window.removeEventListener('scroll',invalidateSlots,true);window.removeEventListener('resize',invalidateSlots);window.removeEventListener('pointermove',moveOnFrame);window.removeEventListener('pointerup',release);window.removeEventListener('pointercancel',release);drop?.classList.remove('drop-ready','drop-partial','drop-invalid');ghost?.remove();potential.forEach(node=>node.classList.remove('socket-candidate'));};
 }
 function startHold(event){
  const button=event.target.closest('[data-field="param"]');
  if(!current()||!button||event.button!==0||paramHold)return;
  const uid=brick,[kind,direction]=button.dataset.id.split(':');
  const hold={button,id:event.pointerId,changed:false};
  paramHold=hold;
  const tick=()=>{
   if(!current()||!root.contains(button)||!selected()||brick!==uid)return;
   const before=selected()[kind];
   if(state.param(uid,kind,Number(direction))&&selected()[kind]!==before){
    hold.changed=true;sfx('param');
    root.querySelectorAll('[data-param-value="'+kind+'"]').forEach(input=>input.value=selected()[kind]);
    const caption=button.closest('.toolbar')?.previousElementSibling?.previousElementSibling?.querySelector('strong');
    if(caption)caption.textContent=effectText(selected()[kind],kind==='chance'?'%':bricks[selected().id].unit);
   }
   hold.timer=setTimeout(tick,100);
  };
  hold.timer=setTimeout(tick,350);
 }
 function stopHold(event){
  const hold=paramHold;
  if(!hold||event&&hold.id!==event.pointerId)return;
  clearTimeout(hold.timer);paramHold=null;
  if(hold.changed&&root.contains(hold.button)){
   suppressedSource=hold.button;
   setTimeout(()=>{if(suppressedSource===hold.button)suppressedSource=null;if(current()&&root.contains(hold.button))render();},0);
  }
 }
 root.addEventListener('input',previewPack);
 root.addEventListener('pointerdown',startHold);
 window.addEventListener('pointerup',stopHold);
 window.addEventListener('pointercancel',stopHold);
 root.addEventListener('pointerdown',pointer);root.addEventListener('change',input);
 return {render,action,suppressed:target=>!!suppressedSource&&suppressedSource.contains(target),dispose(){demoEngine?.dispose();closeGuide?.();cancelAnimationFrame(frame);root.removeEventListener('pointerdown',pointer);root.removeEventListener('change',input);root.removeEventListener('input',previewPack);root.removeEventListener('pointerdown',startHold);window.removeEventListener('pointerup',stopHold);window.removeEventListener('pointercancel',stopHold);stopHold();disposePointers?.();}};
}
