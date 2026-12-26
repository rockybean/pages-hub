import {chestPreview,preloadChest,revealDuration} from './reveal-art.js';
import {pixelIcon,scene,countPair,emptyScene} from '../../ui/components/controls.js';
import {previewWeapon} from '../../weapon-guide.js';
import {arsenal} from '../../arsenal.js';
import {tiers,rates,pools,odds} from '../../cosmetics.js';
import {localizedText as t,currentLanguage,localizedSpan,number} from '../../i18n.js';
import {entityLabel,entityName} from '../../game-text.js';
import {gameConfig} from '../../operational-config.js';
import {blocks} from '../../data.js';
import {sprite} from '../../battle.js';
import {sfx,musicDuck,playVaultAudio} from '../../audio.js';

import {fusionScene,fusionSlots} from '../../fusion.js';
import {catalog,cosmetics as baseSkins,allThemes,themes as baseThemes,cosmeticAsset,collection,themeById,skinById,vaultConfig} from '../../cosmetics.js';

const badge=s=>'<span class="grade '+s.tier+'">'+pixelIcon(s.tier==='rare'?'star':s.tier==='uncommon'?'elite':'work')+localizedSpan('lab.'+s.tier)+'</span>';
const chance=s=>s.achievement?t('honor.skins'):number(odds(s)/100,{style:'percent',maximumFractionDigits:3});
const art=(id,alt='')=>'<img loading="lazy" decoding="async" src="'+cosmeticAsset(id)+'" alt="'+alt+'">';
const msg=(label,action,value='',className='',attrs='')=>'<button class="'+className+'" data-gallery="'+action+'" data-id="'+value+'" '+attrs+'>'+label+'</button>';
const weapons=[...new Set(baseSkins.map(x=>x.weapon))];
const atlas=new Map();
function image(id){
 if(!atlas.has(id)){const im=new Image();im.src=cosmeticAsset(id);atlas.set(id,im);}
 return atlas.get(id);
}
function draw(ctx,id,...args){const im=image(id);if(im.complete&&im.naturalWidth)ctx.drawImage(im,...args);}
const owned=(c,id)=>Object.hasOwn(c.owned,id);
function lockedFor(skin,save,bestWave=1){
 const spec=arsenal[skin.weapon];
 if(!spec)return false;
 const tuned=gameConfig().weapons?.[skin.weapon];
 return (save.progress||0)+1<(tuned?.chapter??spec.chapter)&&bestWave<(tuned?.wave??spec.wave);
}
function reveal(root,save,result,{close,reduced,again,dress,bestWave}){
 const skin=skinById[result.id],theme=themeById[skin.theme],c=collection(save);
 const locked=lockedFor(skin,save,bestWave);
 const fusion=result.kind==='exchange'||result.duplicate;
 root.innerHTML='<div class="modal-veil vault-veil"><section class="panel reveal-box'+(fusion?' fusion-reveal':'')+'" role="dialog" aria-modal="true" aria-label="外观宝箱">'+
   '<div class="vault-kicker">'+(fusion?localizedSpan('station.fusion'):'外观宝箱')+'</div>'+msg('跳过动画','skip','','skip-vault')+'<canvas id="reveal-canvas" width="192" height="128" aria-label="像素宝箱开启"></canvas>'+
   '<div class="reveal-info" hidden>'+badge(skin)+'<div class="reveal-flag">'+(result.duplicate?'已拥有 · 获得 1 个兑换碎片':result.kind==='exchange'?'兑换成功 · 新外观':'新外观')+'</div><h2>'+entityLabel('skin',skin.id)+'</h2><p>'+entityLabel('block',skin.weapon)+' · '+entityLabel('series',theme.id)+'</p><p>收藏 '+baseSkins.filter(s=>c.owned[s.id]).length+' / 250</p>'+fusionSlots(c.shards)+(result.duplicate&&c.shards>=5?'<p class="exchange-ready">可以兑换全新外观</p>':'')+(again?'<div class="lab-tools">'+(locked?localizedSpan('lab.locked'):msg('装配外观','dress-result'))+msg('开启宝箱','again-result','','',save.coins<gameConfig().lootPrice||baseSkins.every(s=>owned(c,s.id))?'disabled':'')+'</div>':'')+msg('完成','reveal-close','','primary')+'</div></section></div>';
 const canvas=root.querySelector('canvas'),ctx=canvas.getContext('2d');
 ctx.imageSmoothingEnabled=false;
 const skip=root.querySelector('[data-gallery="skip"]'),info=root.querySelector('.reveal-info');
 const fusionArt=fusion?fusionScene(canvas,{shards:c.shards,kind:result.duplicate?'duplicate':'exchange',skin}):null;
 const duplicateAt=result.duplicate?revealDuration:0;
 const duration=(fusion?fusionArt.duration:revealDuration)+duplicateAt;
 const start=performance.now();
 let frame,jumped=reduced,disposed=false,settled=false,transferAudio;
 const stopAudio=reduced?()=>{}:playVaultAudio({tier:skin.tier,exchange:result.kind==='exchange'});
 if(!reduced)musicDuck(true);
 function expose(){
  if(!info.hidden)return;
  info.hidden=false;
  if(result.duplicate)info.classList.add('shard-earned');
 }
 function drawFrame(now){
  if(disposed)return;
  if(document.hidden){frame=requestAnimationFrame(drawFrame);return;}
  const elapsed=jumped?duration:Math.min(duration,(now-start)/1000);
  if(!fusion||elapsed<duplicateAt){
   chestPreview(ctx,elapsed,skin,reduced||jumped);
  }else{
   if(result.duplicate&&!jumped&&!transferAudio)transferAudio=playVaultAudio({tier:skin.tier,duplicate:true});
   fusionArt.draw(elapsed-duplicateAt,reduced||jumped);
  }
  if(elapsed>=duration){
   if(!settled){settled=true;skip.hidden=true;musicDuck(false);expose();}
   if(now-start<5000&&fusionArt?.ready===false)frame=requestAnimationFrame(drawFrame);
  }else frame=requestAnimationFrame(drawFrame);
 }
 function jump(){
  if(jumped)return;
  jumped=true;stopAudio();transferAudio?.();musicDuck(false);
  sfx(result.duplicate?'vaultShard':result.kind==='exchange'?'vaultExchange':'vaultNew');
  cancelAnimationFrame(frame);drawFrame(performance.now());
 }
 function click(e){
  if(e.target.closest('[data-gallery="again-result"]')){close();again();return;}
  if(e.target.closest('[data-gallery="dress-result"]')){close();dress();return;}
  if(e.target.closest('[data-gallery="skip"]'))jump();
  if(e.target.closest('[data-gallery="reveal-close"]'))close();
 }
 root.addEventListener('click',click);drawFrame(start);
 if(reduced)sfx(result.duplicate?'vaultShard':result.kind==='exchange'?'vaultExchange':'vaultNew');
 return ()=>{disposed=true;cancelAnimationFrame(frame);root.removeEventListener('click',click);stopAudio();transferAudio?.();musicDuck(false);};
}

export function openGallery({root,modal,mode,getSave,markSeen,drawLoot,pendingLootKind,equip,back,notify,getProfile,onRename}){
 let grade='all',needle='',page=0,engine=null,angle=0,compare=false;
 const cosmetics=mode==='vault'?baseSkins:catalog,themes=mode==='vault'?baseThemes:allThemes;
 let tab=mode==='vault'?'open':'catalog',filter='all',weapon='all',theme='all',sort='theme',selected=cosmetics[0].id,attack=false;
 let frame=0,playing=null,busy=false,dead=false,issued=false,quotedPrice=0;
 if(mode==='vault')void preloadChest();
 const get=()=>collection(getSave());
 const collators=new Map();
 function order(list,key,kind){
  const lang=currentLanguage();
  if(!collators.has(lang))collators.set(lang,new Intl.Collator(lang));
  const compare=collators.get(lang).compare,labels=new Map();
  for(const item of list)if(!labels.has(item[key]))labels.set(item[key],entityName(kind,item[key]));
  list.sort((a,b)=>compare(labels.get(a[key]),labels.get(b[key])));
 }
 function itemDetail(skin,save,c){
  const suite=themeById[skin.theme];
  return '<aside class="panel gallery-detail"><div class="eyebrow">'+badge(skin)+' '+entityLabel('series',suite.id)+'</div><h2>'+entityLabel('skin',skin.id)+'</h2><canvas id="skin-display" width="192" height="128" aria-label="武器外观动态预览"></canvas><p>'+entityLabel('block',skin.weapon)+' · '+(owned(c,skin.id)?'已收藏':'未拥有')+'</p>'+
    (skin.achievement?'<p class="hint">'+t('honor.skins')+' · '+t('honor.condition.'+skin.achievement)+'</p>':'')+'<div class="gallery-ops">'+msg(attack?'暂停攻击预览':'攻击预览','attack')+msg(t('ui.68eb90fa809e'),'rotate')+msg(t(compare?'glossary.skin':'lab.default'),'default')+
    (owned(c,skin.id)&&lockedFor(skin,save,getProfile()?.bestWave)?localizedSpan('lab.locked'):msg(c.equipped[skin.weapon]===skin.id?'已装配':'装配外观','equip',skin.id,'primary',owned(c,skin.id)&&c.equipped[skin.weapon]!==skin.id?'':'disabled'))+
    msg('恢复默认外观','unequip',c.equipped[skin.weapon]||'','',c.equipped[skin.weapon]?'':'disabled')+'</div>'+fusionSlots(c.shards)+'</aside>';
 }
 // Preserve the list, its scroll position and the active filters on preview changes.
 function previewOnly(){
  const pane=root.querySelector('.gallery-catalog .gallery-detail');
  if(!pane)return render();
  const save=getSave();
  cancelAnimationFrame(frame);engine?.dispose();engine=null;
  pane.outerHTML=itemDetail(skinById[selected],save,get());
  startPreview(save);
 }
 const render=(scroll=0)=>{
  cancelAnimationFrame(frame);engine?.dispose();engine=null;
  const save=getSave(),c=get(),have=cosmetics.filter(s=>c.owned[s.id]).length,complete=baseSkins.every(s=>c.owned[s.id]);
  const title=mode==='vault'?'外观商店':'外观背包';
  const ownedBase=baseSkins.filter(s=>owned(c,s.id)).length;
  const counts=mode==='vault'?number(ownedBase)+' / '+number(baseSkins.length):[['station.base',ownedBase,baseSkins.length],['station.total',have,catalog.length],['honor.skins',have-ownedBase,catalog.length-baseSkins.length]].map(([name,n,total])=>'<span><small>'+localizedSpan(name)+'</small><b dir="ltr">'+number(n)+' / '+number(total)+'</b></span>').join('');
  let content='';
  if(tab==='open'){
   content='<div class="vault-showroom cargo-bay"><div class="vault-platform"><canvas id="gallery-chest" width="384" height="256" aria-label="外观宝箱陈列"></canvas><div class="stage-caption">源晶外观宝箱</div></div>'+
    '<section class="panel gallery-detail"><div class="eyebrow">外观补给</div><h2>源晶外观宝箱</h2><p class="hint">'+localizedSpan('lab.odds')+' · '+localizedSpan('lab.each')+'</p><div class="vault-odds">'+pools.map((p,i)=>'<div>'+badge(p[0])+' <b>'+number(rates[i]/100,{style:'percent'})+'</b> · '+chance(p[0])+'</div>').join('')+'</div><p>'+localizedSpan('lab.pity',{n:20-c.pity})+'</p>'+
    '<div class="statlist"><span>单次开启<b>'+gameConfig().lootPrice+' 金币</b></span><span>已收藏<b>'+have+' / 250</b></span></div>'+
    (complete?'<div class="collection-complete">全图鉴已集齐</div>':msg(save.coins<gameConfig().lootPrice?localizedSpan('quality.needCoins',{amount:gameConfig().lootPrice-save.coins}):'开启宝箱','ask-open','','primary',save.coins<gameConfig().lootPrice?'disabled data-buy-cosmetic':'data-buy-cosmetic'))+
    fusionSlots(c.shards)+'<div class="hint">'+localizedSpan('lab.fragments')+'</div>'+msg('查看全部外观','tab','catalog')+'</section></div>';
  }else if(tab==='exchange'){
   content='<section class="fusion-bay"><div class="fusion-viewport"><canvas id="fusion-rig" aria-hidden="true"></canvas></div>'+
    '<aside class="fusion-controls"><h2>'+localizedSpan('station.fusion')+'</h2><p class="hint">'+localizedSpan('ui.c4f74546971d')+'</p>'+
    '<div class="fusion-readout"><img src="/RuleWars/assets/station/crystal-0.png" alt="">'+fusionSlots(c.shards)+'</div>'+
    (complete?'<div class="collection-complete">250 / 250 · 全收藏完成</div>':msg('兑换全新外观','ask-exchange','','primary',c.shards<vaultConfig.exchange?'disabled':''))+'</aside></section>';
  }else if(tab==='items'){
   const cards=getProfile()?.renameCards??0;
   content='<div class="inventory-props"><section class="panel account-prop"><img src="assets/accounts/rename-card.png" alt=""><div><h2>改名卡 × '+cards+'</h2><p>每次成功修改名称消耗 1 张。</p>'+msg('前往改名','rename-item')+'</div></section>'+
    '<section class="panel account-prop">'+art('origin-charge')+'<div><h2>兑换碎片 × '+c.shards+'</h2>'+fusionSlots(c.shards)+msg('前往兑换','tab','exchange')+'</div></section></div>';
  }else if(tab==='log'){
   content='<div class="panel chest-log"><h2>开箱与兑换记录</h2>'+(c.history.length?c.history.slice().reverse().map(h=>{
    const x=skinById[h.id];if(!x)return '';
    return '<article>'+art(x.id)+'<div><strong>'+entityLabel('skin',x.id)+'</strong>'+badge(x)+'</div><span>'+(h.duplicate?'重复 · +1 碎片':h.kind==='exchange'?'兑换':'首次获取')+'</span><time>'+new Date(h.at).toLocaleString(currentLanguage())+'</time><span class="cargo-cost">'+(h.kind==='exchange'?localizedSpan('economy.shardAmount',{n:5}):localizedSpan('economy.coinAmount',{n:number(h.price??100)}))+'</span></article>';
   }).join(''):emptyScene('shop','interstellar.noSupply'))+'</div>';
  }else {
   const subset=cosmetics.filter(s=>(grade==='all'||s.tier===grade)&&(!needle||entityName('skin',s.id).toLocaleLowerCase(currentLanguage()).includes(needle.toLocaleLowerCase(currentLanguage())))&&(weapon==='all'||s.weapon===weapon)&&(theme==='all'||s.theme===theme)&&
    (filter==='all'||filter==='recent'&&owned(c,s.id)||filter==='owned'&&owned(c,s.id)||filter==='locked'&&!owned(c,s.id)||filter==='equipped'&&c.equipped[s.weapon]===s.id));
   if(filter==='recent')subset.sort((a,b)=>c.owned[b.id]-c.owned[a.id]);else if(sort==='grade')subset.sort((a,b)=>tiers.indexOf(a.tier)-tiers.indexOf(b.tier));else if(sort==='time')subset.sort((a,b)=>(c.owned[b.id]||0)-(c.owned[a.id]||0));else if(sort==='weapon')order(subset,'weapon','block');else order(subset,'theme','series');
   page=Math.max(0,Math.min(page,Math.ceil(subset.length/24)-1));
   if(subset.length&&!subset.slice(page*24,page*24+24).some(s=>s.id===selected))selected=subset[page*24].id;
   const skin=skinById[selected];
   const items=type=>type==='weapon'?weapons.map(id=>[id,entityName('block',id)]):themes.map(x=>[x.id,entityName('series',x.id)]);
   const itemOptions=type=>items(type).map(([id,label])=>{
    const total=cosmetics.filter(s=>s[type]===id),num=total.filter(s=>owned(c,s.id)).length;
    return '<option value="'+id+'" '+((type==='weapon'?weapon:theme)===id?'selected':'')+'>'+label+' ('+num+'/'+total.length+')</option>';
   }).join('');
   content='<div class="gallery-catalog cargo-index"><aside class="panel collection-filters"><input type="search" data-needle placeholder="'+t('ops.skin.search')+'">'+msg(t('logic.all'),'grade','all',grade==='all'?'active':'')+pools.map((_,i)=>cosmetics.filter(s=>s.tier===tiers[i])).map((p,i)=>msg(badge(p[0])+' '+p.filter(s=>owned(c,s.id)).length+'/'+p.length,'grade',tiers[i],grade===tiers[i]?'active':'')).join('')+'<div class="skin-pages">'+msg(pixelIcon('back'),'page','-1','','aria-label="上一页" '+(page?'':'disabled'))+'<b>'+number(page+1)+' / '+number(Math.max(1,Math.ceil(subset.length/24)))+'</b>'+msg(pixelIcon('launch'),'page','1','','aria-label="下一页" '+(page*24+24>=subset.length?'disabled':''))+'</div>'+
    [['all','全部外观'],['recent',t('lab.recent')],['owned','已拥有'],['locked','未拥有'],['equipped','已装配']].map(([id,label])=>msg(label,'filter',id,filter===id?'active':'')).join('')+
    '<label>武器<select data-filter="weapon"><option value="all">全部武器</option>'+itemOptions('weapon')+'</select></label>'+
    '<label>系列<select data-filter="theme"><option value="all">全部系列</option>'+itemOptions('theme')+'</select></label>'+
    '<label>排序<select data-filter="sort">'+[['grade',t('lab.grade')],['theme','系列名称'],['time','获得时间'],['weapon','武器类型']].map(([id,label])=>'<option value="'+id+'" '+(sort===id?'selected':'')+'>'+label+'</option>').join('')+'</select></label>'+
    '</aside><div class="skin-grid" aria-label="外观图鉴">'+(subset.length?subset.slice(page*24,page*24+24).map(s=>{
     const own=owned(c,s.id),eq=c.equipped[s.weapon]===s.id;
     const pos=catalog.indexOf(s);
     return msg('<span class="finish-thumb"><img loading="lazy" decoding="async" src="'+cosmeticAsset(s.id,true)+'" alt=""><i style="background-position:'+((pos%16)*100/15)+'% '+(Math.floor(pos/16)*100/16)+'%"></i></span><strong>'+entityLabel('skin',s.id)+'</strong><small>'+entityLabel('block',s.weapon)+'</small><small>'+badge(s)+(mode==='vault'?' · '+chance(s):'')+'</small>'+
      (eq?'<i class="skin-status">'+art('check','已装配')+'</i>':!own?'<i class="skin-status"><img src="assets/icon-lock.png" alt="未拥有"></i>':!c.seen[s.id]?'<i class="skin-status new">'+localizedSpan('glossary.new')+'</i>':''),'inspect',s.id,'skin-card '+(own?'owned ':'locked ')+(selected===s.id?'selected':''));
    }).join(''):'<p class="hint">此筛选没有外观。</p>')+'</div>'+
    itemDetail(skin,save,c)+'</div>';
  }
  const labels=mode==='vault'?[['open','外观宝箱'],['catalog','奖池预览'],['exchange','重复兑换'],['log','开箱历史']]:[['catalog','收藏图鉴'],['items','道具'],['exchange','重复兑换'],['log','开箱历史']];
  root.innerHTML='<div class="page gallery-page cargo-station cargo-'+mode+'"><header class="page-head cargo-heading"><div>'+pixelIcon(mode==='vault'?'coin':'archive')+'<h1>'+title+'</h1></div><div class="gallery-wallet"><span class="wallet">'+art('coin')+'<b data-coins>'+number(save.coins)+'</b></span><span class="collection-count">'+counts+'</span>'+msg(pixelIcon('close'),'back','','square close','aria-label="关闭"')+'</div></header>'+
   '<div class="gallery-nav">'+labels.map(([id,label])=>msg(label,'tab',id,tab===id?'active':'')).join('')+'</div>'+
   (tab==='open'||tab==='catalog'?'<p class="hint gallery-help">'+(mode==='vault'?'可先查看完整奖池。每次开启消耗 '+gameConfig().lootPrice+' 金币。':'选择任意外观预览。已收藏的外观可按武器分别装配。')+'</p>':'')+content+'</div>';
  if(root.querySelector('[data-needle]'))root.querySelector('[data-needle]').value=needle;
  const grid=root.querySelector('.skin-grid');if(grid&&scroll)grid.scrollTop=scroll;
  if(grid&&!grid.querySelector('.skin-card')){root.querySelector('.gallery-detail').hidden=true;return;}
  startPreview(save);
 };
 function startPreview(save){
  const canvas=root.querySelector('canvas');if(!canvas)return;
  const picked=skinById[selected];
  const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;
  const reduced=save.settings.reducedMotion||matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(tab==='catalog'&&attack&&(!reduced||issued)){
   // Paint a preview immediately, then initialize the physical simulation
   // after the collection layout has had a frame to become interactive.
   draw(ctx,'stage-'+picked.theme,0,0,192,128);
   sprite(ctx,picked.weapon,96,64,88,0,0,0,compare?null:selected);
   frame=requestAnimationFrame(()=>{
    frame=requestAnimationFrame(()=>{
     if(dead||!root.contains(canvas))return;
     engine=previewWeapon(canvas,picked.weapon,gameConfig().weapons,[],undefined,compare?{}:{[picked.weapon]:selected});
    });
   });
   return;
  }
  const rig=tab==='exchange'?fusionScene(canvas,{shards:get().shards}):null;
  let last=-Infinity;
  const pulse=ms=>{
   if(!root.contains(canvas))return;
   frame=requestAnimationFrame(pulse);
   if(document.hidden||modal.firstChild||ms-last<(rig?50:30))return;
   last=ms;
   const t=ms/1000;ctx.clearRect(0,0,192,128);
   if(rig)rig.draw(reduced?0:t,reduced);
   else if(tab==='open')chestPreview(ctx,t,undefined,reduced);
   else{
    draw(ctx,'stage-'+picked.theme,0,0,192,128);sprite(ctx,picked.weapon,96,64,88,reduced?0:t,0,angle,compare?null:selected);
   }
  };
  frame=requestAnimationFrame(pulse);
 };
 function confirmation(kind){
  void preloadChest();
  if(busy||playing)return;
  const save=getSave(),c=get();
  if(baseSkins.every(s=>c.owned[s.id])){notify('已集齐全部外观。');return;}
  const price=gameConfig().lootPrice;quotedPrice=price;
  if(kind==='open'&&save.coins<price){sfx('poor');notify(t('quality.needCoins',{amount:price-save.coins}));return;}
  if(kind==='exchange'&&c.shards<vaultConfig.exchange)return;
  modal.innerHTML='<div class="modal-veil"><section class="panel modal-box" role="dialog" aria-modal="true"><h2>'+(kind==='open'?'开启外观宝箱？':'兑换全新外观？')+'</h2><p>'+
   (kind==='open'?localizedSpan('quality.buyChest',{price,balance:save.coins-price}):localizedSpan('ui.f9fa4233cdea'))+
   '</p><div class="actions">'+msg('取消','cancel')+msg(localizedSpan(kind==='open'?'quality.confirmOpen':'quality.confirmExchange'),'commit',kind,'primary')+'</div></section></div>';
 }
 async function commit(kind,recover=false){
  const confirm=modal.querySelector('[data-gallery="commit"]');
  if(playing||busy||(!recover&&!confirm))return;
  busy=true;
  if(confirm){confirm.disabled=true;confirm.textContent='云端确认中…';}
  try{
   const result=await drawLoot(kind,quotedPrice);
   if(dead)return;
   modal.innerHTML='';
   if(result.error){sfx('poor');notify(result.error);return;}
   if(recover)tab=result.result.kind==='exchange'?'exchange':mode==='vault'?'open':'log';
   selected=result.result.id;
   const options={reduced:getSave().settings.reducedMotion||matchMedia('(prefers-reduced-motion: reduce)').matches,
    bestWave:getProfile()?.bestWave,again:()=>confirmation('open'),dress:()=>saveEdit('equip',result.result.id).then(()=>{if(!dead)render();}),
    close(){playing?.();playing=null;modal.innerHTML='';render();}};
   render();cancelAnimationFrame(frame);playing=reveal(modal,getSave(),result.result,options);
  }catch(error){
   if(!dead){
    modal.innerHTML='';
    notify(error.code==='network'?'网络连接中断。请重连后查看开箱历史。':error.message||'交易未完成。',true);
   }
  }finally{busy=false;}
 }
 function recoverLoot(){
  const kind=pendingLootKind?.();
  if(kind&&!dead&&!modal.firstChild&&navigator.onLine)void commit(kind,true);
 }
 async function saveEdit(action,id){
  if(busy)return;
  busy=true;
  try{
   if(action==='seen'){
    const c=get();if(owned(c,id)&&!c.seen[id])await markSeen(id);
   }else await equip(id,action==='equip');
   if(action!=='seen'){sfx('vaultEquip');root.querySelector('.gallery-detail')?.classList.add('equip-flash');}
  }catch{notify('无法保存外观设置。');}
  finally{busy=false;}
 }
 async function click(event){
  const target=event.target.closest('[data-gallery]');if(!target)return;
  const {gallery:action,id}=target.dataset;
  if(playing&&!['skip','reveal-close','again-result','dress-result'].includes(action))return;
  if(!target.disabled&&!busy)sfx(action==='tab'||action==='filter'?'tab':'click');
  if(action==='back'){back();return;}
  if(action==='tab'){tab=id;render();return;}
  if(action==='rename-item'){onRename?.();return;}
  if(action==='filter'){filter=id;page=0;render();return;}
  if(action==='page'){page+=Number(id);render();return;}
  if(action==='grade'){grade=id;page=0;render();return;}
  if(action==='rotate'){angle+=Math.PI/2;attack=false;previewOnly();return;}
  if(action==='default'){compare=!compare;previewOnly();return;}
  if(action==='inspect'){
   root.querySelector('.skin-card.selected')?.classList.remove('selected');
   selected=id;compare=false;target.classList.add('selected');
   previewOnly();
   const state=get();
   if(owned(state,id)&&!state.seen[id]){
    void markSeen(id).then(()=>root.querySelector('[data-gallery=inspect][data-id="'+id+'"] .skin-status.new')?.remove()).catch(()=>{});
   }
   return;
  }
  if(action==='attack'){attack=!attack;issued=true;previewOnly();return;}
  if(action==='equip'||action==='unequip'){await saveEdit(action,id);if(!dead){render(root.querySelector('.skin-grid')?.scrollTop||0);root.querySelector('.gallery-detail')?.classList.add('equip-flash');}return;}
  if(action==='ask-open'||action==='ask-exchange'){confirmation(action==='ask-open'?'open':'exchange');return;}
  if(action==='cancel'){if(!busy)modal.innerHTML='';return;}
  if(action==='commit')await commit(id);
 }
 function change(e){
  const type=e.target.dataset.filter;page=0;
  if(type==='weapon')weapon=e.target.value;else if(type==='theme')theme=e.target.value;else if(type==='sort')sort=e.target.value;else return;
  render();
 }
 let delay;
 const search=e=>{if(!e.target.hasAttribute('data-needle'))return;needle=e.target.value;page=0;clearTimeout(delay);delay=setTimeout(()=>{if(!dead&&tab==='catalog'){render();root.querySelector('[data-needle]')?.focus();}},120);};
 root.addEventListener('input',search);
 const onConfig=()=>{if(!dead&&!busy&&!playing&&!modal.firstChild)render(root.querySelector('.skin-grid')?.scrollTop||0);};
 window.addEventListener('rw-config',onConfig);
 window.addEventListener('rw-assets-refreshed',onConfig);
 root.addEventListener('click',click);modal.addEventListener('click',click);root.addEventListener('change',change);
 render();recoverLoot();window.addEventListener('online',recoverLoot);
 return ()=>{window.removeEventListener('online',recoverLoot);dead=true;clearTimeout(delay);engine?.dispose();root.removeEventListener('input',search);window.removeEventListener('rw-config',onConfig);window.removeEventListener('rw-assets-refreshed',onConfig);cancelAnimationFrame(frame);playing?.();root.removeEventListener('click',click);modal.removeEventListener('click',click);root.removeEventListener('change',change);modal.innerHTML='';};
}

export function previewLootAnimation(root,id,close){
 const c={coins:0,cosmetics:{owned:{[id]:Date.now()},shards:0,equipped:{},seen:{},history:[]}};
 return reveal(root,c,{id,kind:'open',duplicate:false},{reduced:false,close});
}
