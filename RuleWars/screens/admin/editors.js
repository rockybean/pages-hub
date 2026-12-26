import {languages} from '../../locale-codes.js';
import {blocks,levels} from '../../data.js';
import {noticeTemplates} from '../../announcement-copy.js';
import {cosmeticAsset,cosmetics,skinById,themes} from '../../cosmetics.js';
import {display,localizedSpan,localizedText,number} from '../../i18n.js';

const refs=value=>value.trim().toLowerCase().split(/[\s,，、]+/).filter(Boolean);
const localInput=value=>{
 if(!value)return '';
 const date=new Date(value);
 return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
};
const fields=form=>form.elements;
const localDrafts=new Map();
const status=(root,message,failed=false)=>{
 const node=root.querySelector('[data-editor-status]');
 if(!node)return;
 node.textContent=message;
 node.classList.toggle('ops-danger-text',failed);
};
function pending(control){
 control.disabled=true;
 control.setAttribute('aria-busy','true');
 return ()=>{control.disabled=false;control.removeAttribute('aria-busy');};
}

export function announcements(root,ops){
 const {viewer,esc,date,query,write,confirm,invalidate,alive}=ops;
 root.insertAdjacentHTML('beforeend',`
 <form class="ops-compose" data-editor>
  <div class="ops-editing" data-editing hidden><span data-editing-label></span><button type="button" data-notice="new">新公告</button></div>
  <label>公告标题（选填）<input name="title" maxlength="64" autocomplete="off" placeholder="${esc(localizedText('ops.announcement.default'))}"></label>
  <label>公告正文<textarea name="text" rows="4" maxlength="800" required></textarea></label>
  <details data-options><summary>高级设置</summary>
   <div class="ops-fields">
    <label>显示位置<select name="kind"><option value="normal">系统公告频道</option><option value="important">系统频道和主菜单</option><option value="emergency">维护公告</option><option value="update">版本更新公告</option></select></label>
    <label>发布时间<input type="datetime-local" name="starts"></label>
    <label>公告结束时间<input type="datetime-local" name="ends"></label>
    <label>发布范围<select name="scope"><option value="all">全体玩家</option><option value="specified">指定玩家</option></select></label>
    <label data-recipient hidden>指定 UID<input name="recipientInput" placeholder="以空格或逗号分隔"></label>
    <label class="ops-check"><input type="checkbox" name="pinned">置顶公告</label>
    <label>公告模板<select name="template"><option value="">正文原文</option>${Object.entries(noticeTemplates).map(([key,text])=>'<option value="'+key+'">'+esc(text)+'</option>').join('')}</select></label>
   </div>
   <div class="ops-fields ops-translations">
    <label>多语言公告<select name="language">${Object.entries(languages).map(([code,name])=>'<option value="'+code+'" data-user-text>'+name+'</option>').join('')}</select></label>
    <label>公告译文<textarea name="variant" rows="2" maxlength="800"></textarea></label>
   </div>
   <div class="ops-actions"><button type="button" data-notice="draft">保存草稿</button></div>
  </details>
  <div class="ops-actions"><button class="ops-primary" type="submit" name="publish">发布公告</button><p role="status" data-editor-status></p></div>
 </form>
 <section class="ops-subsection"><div class="ops-row-title"><h3>历史公告</h3><button type="button" data-notice="refresh">刷新</button></div>
 <div data-notice-list><p role="status">正在读取公告…</p></div><button type="button" data-notice="more" hidden>下一页</button></section>`);
 const form=root.querySelector('form'),f=fields(form),list=root.querySelector('[data-notice-list]');
 const draftKey=viewer.id+':announcement';
 let id=null,revision=null,translations={},draftChanged=null,next=null,nonce=crypto.randomUUID(),dirty=false,readVersion=0;
 const records=new Map();
 function adapt(){
  root.querySelector('[data-recipient]').hidden=f.scope.value!=='specified';
  f.text.disabled=!!f.template.value;
  f.text.required=!f.template.value;
 }
 function formData(){
  const input=f.recipientInput.value.trim();
  return {id,revision,title:f.title.value,text:f.text.value,kind:f.kind.value,starts:f.starts.value?Date.parse(f.starts.value):undefined,
   ends:f.ends.value?Date.parse(f.ends.value):null,pinned:f.pinned.checked,audience:f.scope.value==='specified'?refs(input):null,recipientInput:f.scope.value==='specified'?input:'',
   translations:{...translations},messageKey:f.template.value||null,draftChanged,nonce};
 }
 function loadForm(data={}){
  id=data.id??data.editing??null;revision=data.revision??null;nonce=data.nonce??crypto.randomUUID();
  f.title.value=data.title||'';f.text.value=data.body??data.text??'';f.kind.value=data.kind||'normal';
  f.starts.value=localInput(data.starts??data.start);f.ends.value=localInput(data.ends??data.end);
  f.scope.value=data.audience||data.recipientInput?'specified':'all';
  f.recipientInput.value=data.recipientInput??data.audience?.join(', ')??'';f.pinned.checked=!!data.pinned;
  f.template.value=data.messageKey||'';translations={...data.translations};f.variant.value=translations[f.language.value]||'';
  root.querySelector('[data-editing]').hidden=!id;
  root.querySelector('[data-editing-label]').textContent=id?'正在编辑 · '+(f.title.value||'#'+id):'';
  f.publish.textContent=id?'保存并发布':'发布公告';
  root.querySelector('[data-options]').open=!!(data.kind&&data.kind!=='normal'||data.audience||data.recipientInput||data.pinned||data.ends||data.messageKey||Object.keys(translations).length||data.starts>Date.now());
  adapt();
 }
 const memory=localDrafts.get(draftKey);
 if(memory){loadForm(memory);dirty=true;draftChanged=memory.draftChanged;}
 function changes(){
  dirty=true;
  nonce=crypto.randomUUID();
  localDrafts.set(draftKey,formData());
 }
 form.addEventListener('input',event=>{
  if(event.target===f.variant){
   const text=f.variant.value.trim();
   if(text)translations[f.language.value]=text;else delete translations[f.language.value];
  }
  changes();
 });
 form.addEventListener('change',event=>{
  if(event.target===f.language){f.variant.value=translations[f.language.value]||'';return;}
  if(event.target===f.scope||event.target===f.template)adapt();
 });
 function draw(){
  list.innerHTML=[...records.values()].map(n=>{
   const state=n.removed?'已撤销':n.starts>Date.now()?'待发布':n.ends&&n.ends<=Date.now()?'已结束':'已发布';
   return '<article class="ops-record ops-notice-row"><div><strong data-user-text dir="auto">'+esc(n.title||n.body.slice(0,46))+'</strong><small>'+date(n.starts)+' · '+state+(n.pinned?' · 已置顶':'')+(n.audience?' · '+n.audience.length+' 人':' · 全体玩家')+'</small></div>'+
    '<div class="ops-actions"><button type="button" data-notice="edit" data-id="'+n.id+'">编辑</button>'+
    (n.removed?'':'<button type="button" data-notice="pin" data-id="'+n.id+'">'+(n.pinned?'取消置顶':'置顶')+'</button><button type="button" data-notice="withdraw" data-id="'+n.id+'">撤销</button>')+
    '<button type="button" class="ops-danger" data-notice="delete" data-id="'+n.id+'">删除</button></div></article>';
  }).join('')||'<p class="ops-muted">暂无公告记录。</p>';
  root.querySelector('[data-notice="more"]').hidden=!next;
 }
 async function history(more=false){
  const sequence=++readVersion;
  try{
   const data=await query('announcements',more&&next?{before:next}:{},10000);
   if(!alive()||sequence!==readVersion)return;
   if(!more)records.clear();
   for(const n of data.items)records.set(n.id,n);
   next=data.next;draw();
   if(!more&&!dirty&&data.draft){draftChanged=data.draft.changed;loadForm(data.draft);status(root,'已载入服务器草稿。');}
  }catch(error){if(alive()&&sequence===readVersion)list.textContent=error.message;}
 }
 async function save(control,draft=false){
  if(control.disabled)return;
  const done=pending(control),payload=formData();
  status(root,draft?'正在保存草稿…':'正在发布公告…');
  try{
   if(draft){
    const result=await write('announcement-draft',{...payload,audience:null});
    draftChanged=result.draft.changed;
    localDrafts.set(draftKey,formData());
    status(root,'草稿已保存。');
    return;
   }
   const result=await write('announcement',payload);
   invalidate('announcements');
   if(result.item){records.delete(Number(result.item.id));const tail=[...records];records.clear();records.set(result.item.id,result.item);for(const [key,row] of tail)records.set(key,row);}
   draw();
   if(nonce===payload.nonce){
    loadForm();draftChanged=null;
    dirty=true;localDrafts.delete(draftKey);
   }
   status(root,result.item?.starts>Date.now()?'公告已安排发布。':'公告已发布。');
  }catch(error){status(root,error.message,true);}
  finally{done();}
 }
 form.addEventListener('submit',event=>{event.preventDefault();void save(f.publish);});
 root.addEventListener('click',async event=>{
  const control=event.target.closest('[data-notice]');
  if(!control||control.disabled)return;
  const action=control.dataset.notice,n=records.get(Number(control.dataset.id));
  if(action==='draft'){void save(control,true);return;}
  if(action==='refresh'||action==='more'){
   if(action==='refresh')invalidate('announcements');
   const done=pending(control);try{await history(action==='more');}finally{done();}return;
  }
  if(action==='edit'||action==='new'){
   loadForm(n||{});changes();f.title.focus({preventScroll:true});form.scrollIntoView({block:'nearest'});return;
  }
  if(!n)return;
  const done=pending(control);
  try{
   if(action!=='pin'&&!await confirm(action==='delete'?'删除公告':'撤销公告',n.title||n.body.slice(0,80)))return;
   status(root,'正在保存公告变更…');
   const result=await write('announcement',{id:n.id,revision:n.revision,action,pinned:!n.pinned});
   invalidate('announcements');
   if(result.item)records.set(n.id,result.item);else records.delete(n.id);
   if(id===n.id){
    if(action==='delete'){loadForm();localDrafts.delete(draftKey);}
    else{revision=result.item.revision;if(action==='pin')f.pinned.checked=!!result.item.pinned;changes();}
   }
   draw();status(root,action==='delete'?'公告已删除。':action==='withdraw'?'公告已撤销。':'置顶状态已更新。');
  }catch(error){status(root,error.message,true);}
  finally{done();}
 });
 void history();
}

export function mail(root,ops){
 const {viewer,grant,esc,query,write,confirm,detail}=ops;
 const key=viewer.id+':mail',selected=new Map();
 root.insertAdjacentHTML('beforeend',`
 <form class="ops-compose" data-editor>
  <label>接收对象<select name="scope">${grant.role==='owner'?'<option value="all">全服玩家</option><option value="progress">指定关卡进度</option>':''}<option value="search">指定玩家</option><option value="uid">指定 UID</option></select></label>
  <label data-mail-progress hidden>最低通关关卡<input type="number" name="minimumLevel" min="1" max="${levels.length}" value="1"></label>
  <div data-mail-search hidden><label>搜索收件人</label><div class="ops-filter"><input name="query" aria-label="搜索收件人" placeholder="名称或 UID"><button type="button" data-mail-find>搜索</button></div><div data-mail-results></div><div class="ops-actions" data-mail-selected></div></div>
  <label data-mail-uids hidden>收件人 UID<input name="uids" placeholder="以空格或逗号分隔"></label>
  <label>邮件标题<input name="title" required maxlength="64"></label>
  <label>邮件正文<textarea name="text" required rows="5" maxlength="1600"></textarea></label>
  <details><summary>附件（选填）</summary><div class="ops-fields">
   <label>金币<input name="coins" type="number" min="0" max="10000" value="0"></label><label>改名卡<input name="cards" type="number" min="0" max="10" value="0"></label>
   <label>兑换碎片<input name="shards" type="number" min="0" max="100" value="0"></label>
   <label>武器外观<select name="skins" multiple size="4">${cosmetics.map(s=>'<option value="'+s.id+'">'+esc(term("entity.skin."+s.id))+'</option>').join('')}</select></label>
  </div></details>
  <div class="ops-actions"><button type="submit" class="ops-primary" name="send">发送邮件</button><p role="status" data-editor-status></p></div>
 </form>`);
 const form=root.querySelector('form'),f=fields(form),results=root.querySelector('[data-mail-results]');
 const old=localDrafts.get(key);
 f.scope.value='search';
 let nonce=old?.nonce||crypto.randomUUID();
 if(old){
  for(const prop of ['scope','minimumLevel','uids','title','text','coins','cards','shards'])f[prop].value=old[prop];
  for(const opt of f.skins.options)opt.selected=old.skins.includes(opt.value);
  for(const [id,name] of old.selected)selected.set(id,name);
  if(old.coins>0||old.cards>0||old.shards>0||old.skins.length)root.querySelector('details').open=true;
 }
 if(detail){f.scope.value='uid';f.uids.value=detail;}
 const adapt=()=>{
  root.querySelector('[data-mail-progress]').hidden=f.scope.value!=='progress';
  root.querySelector('[data-mail-search]').hidden=f.scope.value!=='search';
  root.querySelector('[data-mail-uids]').hidden=f.scope.value!=='uid';
 };
 const record=()=>{
  nonce=crypto.randomUUID();
  const state=Object.fromEntries(['scope','minimumLevel','uids','title','text','coins','cards','shards'].map(prop=>[prop,f[prop].value]));
  localDrafts.set(key,{...state,skins:[...f.skins.selectedOptions].map(o=>o.value),selected:[...selected],nonce});
 };
 const showSelected=()=>{root.querySelector('[data-mail-selected]').innerHTML=[...selected].map(([id,name])=>'<button type="button" data-mail-remove="'+id+'"><bdi data-user-text>'+esc(name)+'</bdi> ×</button>').join('');};
 adapt();showSelected();
 form.addEventListener('input',event=>{if(event.target!==f.query)record();});
 f.scope.addEventListener('change',adapt);
 root.querySelector('[data-mail-find]').onclick=async function(){
  if(!f.query.value.trim()){status(root,'请输入名称或 UID。',true);return;}
  const done=pending(this);
  status(root,'正在搜索玩家…');
  try{
   const found=await query('players',{q:f.query.value},9000);
   results.innerHTML=found.items.slice(0,8).map(p=>'<button type="button" data-mail-pick="'+p.id+'" data-name="'+esc(p.name)+'"><bdi data-user-text>'+esc(p.name)+'</bdi> <small>'+p.id.slice(0,8)+'</small></button>').join(' ')||'<p>没有匹配的玩家。</p>';
   status(root,'');
  }catch(error){status(root,error.message,true);}finally{done();}
 };
 root.addEventListener('click',event=>{
  const item=event.target.closest('[data-mail-pick],[data-mail-remove]');
  if(!item)return;
  if(item.dataset.mailPick){
   if(selected.size>=30){status(root,'最多选择 30 位玩家。',true);return;}
   selected.set(item.dataset.mailPick,item.dataset.name);
  }else selected.delete(item.dataset.mailRemove);
  showSelected();record();
 });
 form.addEventListener('submit',async event=>{
  event.preventDefault();
  if(f.send.disabled)return;
  const done=pending(f.send),scope=f.scope.value,broad=['all','progress'].includes(scope);
  const players=scope==='search'?[...selected.keys()]:refs(f.uids.value);
  const attachment={coins:Number(f.coins.value),cards:Number(f.cards.value),shards:Number(f.shards.value),skins:[...f.skins.selectedOptions].map(o=>o.value)};
  const hasReward=attachment.coins||attachment.cards||attachment.shards||attachment.skins.length;
  const payload={scope:broad?scope:'specified',players,minimumLevel:Number(f.minimumLevel.value),kind:hasReward?'reward':'notice',
   title:f.title.value,text:f.text.value,nonce,...(hasReward?{attachment}:{})};
  try{
   if(!broad&&!players.length)throw Error('请选择收件人。');
   if(broad&&hasReward){
    status(root,'正在计算全服附件总量…');
    const preview=await write('mail',{...payload,preview:true});
    const {coins,cards,shards,skins}=preview.total;
    if(!await confirm('确认发放全服奖励',preview.count+' 位玩家 · '+coins+' 金币 / '+cards+' 改名卡 / '+shards+' 碎片 / '+skins+' 外观')){status(root,'');return;}
    Object.assign(payload,{expectedCount:preview.count,cutoff:preview.cutoff});
   }
   status(root,'正在发送邮件…');
   const result=await write('mail',payload);
   if(nonce===payload.nonce){form.reset();if(detail){f.scope.value='uid';f.uids.value=detail;}selected.clear();showSelected();adapt();localDrafts.delete(key);nonce=crypto.randomUUID();}
   status(root,result.duplicate?'此邮件已发送。':'服务器已记录 '+result.count+' 封官方邮件。');
  }catch(error){status(root,error.message,true);}finally{done();}
 });
}

const assetTypes={coins:'ops.asset.coins',skins:'ops.asset.skins',cards:'ops.asset.cards',shards:'ops.asset.shards'};
const assetLimits={coins:100000,cards:100,shards:1000};
const term=key=>localizedText(key);
export function assetForm(root,ops){
 const {esc,query,write,player,grantOnly=false,invalidate,alive,onSaved}=ops;
 const assetTitle=(id)=>localizedSpan(assetTypes[id]);
 const weapons=[...new Set(cosmetics.map(skin=>skin.weapon))];
 const option=(value,label)=>'<option value="'+esc(value)+'">'+esc(label)+'</option>';
 root.innerHTML=`
  <div class="ops-asset-player"><img class="ops-avatar" src="${esc(player.avatar?.url??'/RuleWars/assets/accounts/avatar-'+(player.avatar?.id??0)+'.png')}" alt="">
  <bdi data-user-text>${esc(player.name)}</bdi><small class="ops-uid">${esc(player.id)}</small></div>
  <form class="ops-compose" data-asset-form>
   <div class="ops-fields"><label>${localizedSpan('ops.asset.type')}<select name="asset">${Object.keys(assetTypes).map(id=>option(id,term(assetTypes[id]))).join('')}</select></label>
   <label ${grantOnly?'hidden':''}>${localizedSpan('ops.asset.direction')}<select name="direction">${option('1',term('ops.asset.add'))+option('-1',term('ops.asset.subtract'))}</select></label>
   <label data-amount>${localizedSpan('ops.asset.amount')}<input type="number" name="amount" value="1" min="1" step="1" required></label></div>
   <div data-skin hidden>
    <input type="hidden" name="skin">
    <div class="ops-skin-filters">
     <input name="skinQuery" type="search" aria-label="${esc(term('ops.skin.search'))}" placeholder="${esc(term('ops.skin.search'))}" autocomplete="off">
     <select name="weapon" aria-label="${esc(term('ops.skin.weapon'))}">${option('',term('ops.skin.allWeapons'))+weapons.map(id=>option(id,display(blocks[id].name))).join('')}</select>
     <select name="series" aria-label="${esc(term('ops.skin.series'))}">${option('',term('ops.skin.allSeries'))+themes.map(theme=>option(theme.id,term('entity.series.'+theme.id))).join('')}</select>
    </div>
    <div class="ops-skin-grid" data-skin-grid></div><p class="ops-muted" data-skin-selected></p>
   </div>
   <p class="ops-asset-preview" data-asset-preview></p>
   <details class="ops-note"><summary>${localizedSpan('ops.note.optional')}</summary><textarea name="reason" rows="2" maxlength="240" aria-label="${esc(term('ops.note.optional'))}"></textarea></details>
   <div class="ops-actions"><button class="ops-primary" type="submit" name="save"></button>
    <p role="status" data-editor-status></p></div>
  </form>`;
 const form=root.querySelector('[data-asset-form]'),f=fields(form),skinGrid=root.querySelector('[data-skin-grid]');
 let lastOperation=null;
 const subtracting=()=>f.direction.value==='-1';
 const selectedPool=()=>{
  const owned=new Set(player.owned||[]),remove=subtracting();
  return cosmetics.filter(skin=>owned.has(skin.id)===remove);
 };
 function preview(){
  const id=f.asset.value,skin=id==='skins',delta=Number(f.direction.value)*(skin?Number(!!f.skin.value):Number(f.amount.value));
  const box=root.querySelector('[data-asset-preview]');
  box.innerHTML=assetTitle(id)+' <bdi>'+number(player[id])+' → '+number(player[id]+delta)+'</bdi>';
  root.querySelector('[data-skin-selected]').textContent=f.skin.value?term('entity.skin.'+f.skin.value):'';
  f.save.textContent=term(subtracting()?'ops.asset.confirmSubtract':'ops.asset.confirmGrant');
  f.save.classList.toggle('ops-danger',subtracting());
 }
 function filter(){
  const word=f.skinQuery.value.trim().normalize('NFKC').toLocaleLowerCase();
  const pool=selectedPool().filter(skin=>(!f.weapon.value||skin.weapon===f.weapon.value)&&(!f.series.value||skin.theme===f.series.value)&&
   (!word||[term('entity.skin.'+skin.id),skin.name,skin.id].some(name=>name.normalize('NFKC').toLocaleLowerCase().includes(word))));
  skinGrid.innerHTML=pool.map(skin=>'<button type="button" data-pick-skin="'+skin.id+'" aria-pressed="'+(skin.id===f.skin.value)+'">'+
   '<img src="/'+cosmeticAsset(skin.id,true)+'" width="32" height="32" loading="lazy" alt=""><span>'+esc(term('entity.skin.'+skin.id))+'</span></button>').join('')||
   '<p class="ops-muted">'+localizedSpan('ops.skin.empty')+'</p>';
 }
 function adapt(){
  const id=f.asset.value,skin=id==='skins';
  root.querySelector('[data-amount]').hidden=skin;root.querySelector('[data-skin]').hidden=!skin;
  f.amount.required=!skin;f.amount.disabled=skin;
  if(skin){
   if(!selectedPool().some(item=>item.id===f.skin.value))f.skin.value='';
   filter();
  }else f.amount.max=subtracting()?Math.min(assetLimits[id],player[id]):assetLimits[id];
  preview();
 }
 f.asset.onchange=adapt;f.direction.onchange=adapt;
 f.amount.oninput=preview;f.skinQuery.oninput=filter;f.weapon.onchange=filter;f.series.onchange=filter;
 skinGrid.addEventListener('click',event=>{
  const node=event.target.closest('[data-pick-skin]');
  if(!node)return;
  f.skin.value=node.dataset.pickSkin;
  for(const control of skinGrid.querySelectorAll('[data-pick-skin]'))control.setAttribute('aria-pressed',String(control===node));
  preview();
 });
 form.onsubmit=async event=>{
  event.preventDefault();if(f.save.disabled)return;
  const done=pending(f.save),id=f.asset.value,remove=subtracting(),skin=id==='skins';
  try{
   if(skin&&!f.skin.value)throw Error(term('ops.skin.select'));
   const delta=Number(f.direction.value)*Number(f.amount.value);
   const payload={player:player.id,reason:f.reason.value,expected:{asset:id,count:player[id]},...(skin?{skin:f.skin.value,removeSkin:remove}:{[id]:delta})};
   const signature=JSON.stringify(payload);
   if(signature!==lastOperation?.signature)lastOperation={signature,nonce:crypto.randomUUID()};
   status(root,term('ops.state.pending'));
   const result=await write('assets',{...payload,nonce:lastOperation.nonce});
   invalidate('player');
   if(!alive())return;
   Object.assign(player,result.after,{owned:result.after.skins,skins:result.after.skins.length});
   lastOperation=null;f.reason.value='';adapt();status(root,term('ops.asset.saved'));onSaved?.(result);
  }catch(error){
   if(alive())status(root,error.message,true);
   if(error.status===409){
    try{const current=await query('player',{q:player.id});if(alive()){Object.assign(player,current.player);adapt();}}
    catch{}
   }
  }finally{done();}
 };
 adapt();
}
export function assets(root,ops){
 const {query,detail,esc,alive}=ops;
 root.insertAdjacentHTML('beforeend',`<form class="ops-filter" data-asset-search><input name="q" aria-label="完整名称或 UID" placeholder="完整名称或 UID" required maxlength="24"><button type="submit">查询玩家</button></form>
  <p role="status" data-editor-status></p><div data-asset-work></div>`);
 const search=root.querySelector('[data-asset-search]'),work=root.querySelector('[data-asset-work]');
 async function load(value){
  const done=pending(search.querySelector('button'));
  status(root,term('ops.state.loading'));
  try{
   const {player}=await query('player',{q:value});
   if(!alive())return;
   search.q.value=player.id;assetForm(work,{...ops,esc,player});status(root,'');
  }catch(error){if(alive())status(root,error.message,true);}
  finally{done();}
 }
 search.onsubmit=event=>{event.preventDefault();void load(search.q.value.trim());};
 if(detail){search.q.value=detail;void load(detail);}
}
