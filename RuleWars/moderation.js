import {icon as qIcon,qText,confirmPanel,copyText} from './quality.js';
import {resourcePanel} from './resource-panel.js';
let clearResources;
import {adminGlory} from './screens/honors/collection.js';
import {entityName} from './game-text.js';
import {speedChoice} from './controls.js';
import {mountWeaponAdmin} from './weapon-guide.js';
import {arsenal,resolveWeapons,stockFor} from './arsenal.js';
import {languages,levelTextKey} from './locale-codes.js';
import {noticeTemplates} from './announcement-copy.js';
import {currentLanguage,initializeLanguage,display,localizedText,setLanguage} from './i18n.js';
import {buildStation} from './screens/pre-battle/editor.js';
import {configuredLevel} from './balance-config.js';
import {bricks} from './program.js';
import {previewLootAnimation} from './screens/inventory/wardrobe.js';
import {startBattle} from './battle.js';
import {levels,blocks} from './data.js';
import {preparation,challenge} from './run-data.js';
import {cosmetics,tiers,pools,rates,odds} from './cosmetics.js';
import {installDiagnostic,initFeedback} from './perf.js';
import {unlock,sfx,audioCount} from './audio.js';
import {api,readApi,clearReadCache} from './account-service.js';

initFeedback({unlock,sfx});
let simulation=null,sandboxEditor=null,lootPreview=null,integratedGrant=null,selectedTitles=null,context=null,loadEpoch=0;
const root=document.querySelector('#mod-workspace'),navigation=document.querySelector('#mod-nav'),status=document.querySelector('#mod-status');
const el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;n.className=cls;return n;};
function field(text,type='text'){const x=el('input');x.type=type;x.placeholder=text;x.setAttribute('aria-label',text);return x;}
function block(parent,title){
 const n=el('section','','panel moderation-section');n.append(el('h2',title));
 if(parent===root&&selectedTitles&&!selectedTitles.includes(title)&&title!=='管理操作验证')return n;
 parent.append(n);
 if(parent===root){
  const iconId=/邮件/.test(title)?'official-mail':/公告/.test(title)?'official-announcement':/举报|审|日志/.test(title)?'official-evidence':/服务|配置|测试/.test(title)?'official-server':'official-scepter';
  const link=el('button');link.type='button';const icon=el('img');icon.src='/RuleWars/assets/social/'+iconId+'.png';icon.alt='';
  link.append(icon,document.createTextNode(title));navigation.append(link);
  link.onclick=()=>{
   for(const l of navigation.children)l.removeAttribute('aria-current');
   link.setAttribute('aria-current','location');
   n.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  };
 }
 return n;
}
function item(parent,data){const n=el('article','','panel mod-card'),list=el('dl');for(const [k,v] of Object.entries(data)){list.append(el('dt',k),el('dd',String(v??'')));}n.append(list);parent.append(n);return n;}
function button(parent,label,work){
 const n=el('button',label);n.type='button';n.onclick=async()=>{
  n.disabled=true;n.setAttribute('aria-busy','true');
  try{await work();}catch(error){status.textContent=error.message;}finally{n.disabled=false;n.removeAttribute('aria-busy');}
 };
 parent.append(n);
}
const approve=(label,text)=>context?.confirm?context.confirm(label,text):Promise.resolve(confirmPanel(display(label)+'\n'+text));
async function quickAction(label,path,body,reason,target){
 if(path!=='feature'&&!await approve(label,target))return;
 status.textContent='服务器确认中…';
 await api('official/'+path,{...body,reason,confirm:true});
 clearReadCache('official/'+(path==='rank'?'rank-records':'works'));
 status.textContent='服务器已确认并写入日志。';
 return true;
}
function itemRow(parent,title,description){
 const row=el('article','','ops-record'),text=el('div'),name=el('strong',title),details=el('small',description),actions=el('div','','ops-actions');
 name.dataset.userText='';text.append(name,details);row.append(text,actions);parent.append(row);
 return {row,actions,details};
}
function submitOfficial(container,controls,updated){
 const note=el('details'),reason=field('备注（选填）');note.append(el('summary','备注（选填）'),reason);container.append(note);
 for(const [label,path,payload] of controls){
  button(container,label,async()=>{
   const request=payload();
   let quote='';
   if(path==='assets'){
    const {player}=await api('official/player?q='+encodeURIComponent(request.player),undefined,{quiet:true});
    quote='\n金币 '+player.coins+' → '+(player.coins+request.coins)+'，改名卡 '+player.cards+' → '+(player.cards+request.cards)+
     '，碎片 '+player.shards+' → '+(player.shards+request.shards)+(request.skin?'，指定外观 '+request.skin:'');
   }
   if(path==='config'&&request.values){const c=request.values;quote=' · '+[localizedText('ui.5ec093d7d0d1')+' '+c.lootPrice,localizedText('ops.asset.cards')+' '+c.renamePrice,localizedText('glossary.world')+' '+localizedText('time.seconds',{n:c.worldInterval}),localizedText('ui.6add2714c40f')+' '+localizedText('time.seconds',{n:c.dmInterval}),localizedText(c.maintenance?'ui.d7021d9f37f1':'ui.24be08a2f1ad')].join(' · ');}
   if(!await approve(label,(request.player||request.id||'当前配置')+quote))return;
   const result=await api('official/'+path,{...request,reason:reason.value,confirm:true,nonce:crypto.randomUUID()});
   clearReadCache('official/');
   status.textContent=result.id?'已经发布，公告编号 '+result.id:'服务器已确认并写入日志。';
   if(updated)await updated();
  });
 }
}
function advanced(p,canTest){
 if(p.has('players')){
  const section=block(root,selectedTitles?.includes('玩家资产')?'玩家资产':selectedTitles?.includes('账户权限')?'账户权限':'玩家查询'),query=field('完整名称或 UID'),output=el('div');
  section.append(query);
  button(section,'查询',async()=>{
   const data=await api('official/player?q='+encodeURIComponent(query.value));
   output.replaceChildren();
   const a=data.player;
   query.value=a.id;
   item(output,{玩家:a.name,UID:a.id,角色:a.role||'普通玩家',状态:a.banned?'封禁':'正常',通关:a.progress,金币:a.coins,改名卡:a.cards,外观:a.skins});
   for(const [title,records] of [['封禁',data.bans],['禁言',data.mutes],['举报',data.reports],['交易',data.transactions]])if(records.length)item(output,{[title]:records.map(r=>[r.action||r.reason,new Date(r.created).toLocaleString()].join(' · ')).join(' / ')});
  });
  section.append(output);
  const player=()=>({player:query.value.trim().toLowerCase()});
  if(p.has('penalty')&&!selectedTitles){
   const duration=field('封禁分钟数','number');duration.value=60;section.append(duration);
   submitOfficial(section,[['临时封禁','ban',()=>({...player(),minutes:Number(duration.value)})],['永久封禁','ban',()=>({...player(),permanent:true})],['解除封禁','unban',player]]);
  }
  if(p.has('roles')){
   const choice=el('select');
   for(const [value,label] of [['player','普通玩家'],['tester','测试员'],['community','社区管理员'],['admin','官方管理员']]){
    const option=el('option',label);option.value=value;choice.append(option);
   }
   section.append(choice);
   submitOfficial(section,[['分配／撤销角色','role',()=>({...player(),role:choice.value})],['撤销该玩家登录会话','sessions',player]]);
  }
  if(p.has('assets')){
   const coins=field('金币调整','number'),cards=field('改名卡调整','number'),shards=field('碎片调整','number'),skin=field('外观 ID');
   section.append(coins,cards,shards,skin);
   const values=()=>({...player(),coins:Number(coins.value),cards:Number(cards.value),shards:Number(shards.value),skin:skin.value.trim()});
   submitOfficial(section,[['确认调整资产','assets',values],['移除指定外观','assets',()=>({...values(),removeSkin:true})]]);
  }
 }
 if(p.has('roles')&&selectedTitles?.includes('二次认证')){
  const section=block(root,'二次认证'),readout=el('p'),password=field('当前账户密码','password'),factor=field('已配置的独立口令','password'),key=el('code'),otp=field('认证应用的 6 位验证码');
  password.autocomplete='current-password';otp.inputMode='numeric';otp.maxLength=6;
  key.hidden=true;otp.hidden=true;section.append(readout,password,factor,key,otp);
  let enabled=false;
  const refresh=async()=>{
   const result=await api('official/mfa/status',undefined,{quiet:true});enabled=result.enabled;
   readout.textContent=enabled?'独立动态认证已启用。重要操作需要当前密码和认证应用的动态码。':result.available?'绑定认证应用。设置期间请保留本页，并妥善保管认证应用中的条目。':'托管端尚未设置验证密钥。';
  };
  button(section,'查看二次认证状态',refresh);
  button(section,'生成绑定密钥',async()=>{
   if(enabled)throw new Error('已启用二次认证。');
   const data=await api('official/mfa/start',{current:password.value,factor:factor.value});
   password.value='';factor.value='';key.hidden=false;otp.hidden=false;key.textContent=data.secret;
   readout.textContent='在认证应用中手动添加「规则战争」，输入下面的密钥，再录入 6 位动态码。密钥五分钟内有效。';
   otp.focus();
  });
  button(section,'确认启用动态认证',async()=>{
   if(otp.hidden)throw new Error('请先生成绑定密钥。');
   await api('official/mfa/enable',{otp:otp.value});
   key.textContent='';key.hidden=true;otp.value='';otp.hidden=true;integratedGrant.verifiedUntil=0;await refresh();
  });
 }
 if(p.has('rank')){
  const section=block(root,'排行榜处置'),kind=el('select'),level=el('select'),list=el('div');
  kind.setAttribute('aria-label','排行榜类型');level.setAttribute('aria-label','速通关卡');
  for(const [value,label] of [['progress','关卡'],['speed','速通'],['skins','外观'],['likes','创造']]){
   const option=el('option',label);option.value=value;kind.append(option);
  }
  for(const l of levels){const option=el('option','第 '+l.number+' 关');option.value=l.number;level.append(option);}
  let offset=0,marker=0;
  const controls=el('div','','ops-filter');controls.append(kind,level);
  const show=async more=>{
   const ticket=++marker,k=kind.value,n=Number(level.value);
   if(!more)list.replaceChildren(el('p','正在读取排行…'));
   try{
    const data=await readApi('official/rank-records?'+new URLSearchParams({kind:k,level:n,offset:more?offset:0}),10000);
    if(ticket!==marker||!section.isConnected)return;
    if(!more)list.replaceChildren(el('p',data.verified,'ops-muted'));
    offset=data.next??0;moreButton.hidden=data.next===null;
    for(const r of data.items){
     const {actions,details}=itemRow(list,r.name,r.score+' · '+(r.excluded?'已移除':'显示中'));
     function action(){
      actions.replaceChildren();
      const label=r.excluded?'恢复排行记录':'下架排行记录';
      button(actions,label,async()=>{
       if(await quickAction(label,'rank',{player:r.id,kind:k,...(k==='speed'?{level:n}:{}),active:!r.excluded},reason.value.trim()||'排行榜审核',r.name+' · '+r.score)){
        r.excluded=!r.excluded;details.textContent=r.score+' · '+(r.excluded?'已移除':'显示中');action();
       }
      });
     }
     action();
    }
    if(!data.items.length)list.append(el('p','暂无排行记录。','ops-muted'));
   }catch(error){if(ticket===marker)list.textContent=error.message;}
  };
  const reason=field('操作原因（选填）');
  kind.onchange=()=>{level.hidden=kind.value!=='speed';void show(false);};level.onchange=()=>void show(false);level.hidden=true;
  controls.append(reason);
  button(controls,'刷新排行',()=>{clearReadCache('official/rank-records');return show(false);});
  section.append(controls,list);
  button(section,'下一页',()=>show(true));
  const moreButton=section.lastElementChild;moreButton.hidden=true;
  if(section.isConnected)void show(false);
 }
 if(p.has('community')){
  const section=block(root,'作品管理'),keyword=field('作品名称或作者 UID'),reason=field('操作原因（选填）'),voter=field('待移除点赞的玩家 UID'),list=el('div'),controls=el('div','','ops-filter');
  keyword.value=context?.query||'';controls.append(keyword,reason);
  let offset=0,marker=0;
  const show=async more=>{
   const ticket=++marker;
   if(!more)list.replaceChildren(el('p','正在读取作品…'));
   try{
    const data=await readApi('official/works?'+new URLSearchParams({q:keyword.value,offset:more?offset:0}),10000);
    if(ticket!==marker||!section.isConnected)return;
    if(!more)list.replaceChildren();
    offset=data.next??0;moreButton.hidden=data.next===null;
    const why=()=>reason.value.trim()||'社区构筑审核';
    for(const r of data.items){
     const {actions,details}=itemRow(list,r.title,'');
     const caption=()=>{details.textContent=r.name+' · '+r.likes+' 赞 · '+r.reports+' 条待审 · '+(r.deleted?'已下架':r.featured?'官方精选':'公开');};
     const paint=()=>{
      caption();actions.replaceChildren();
      const visibility=r.deleted?'恢复作品':'下架作品',feature=r.featured?'取消精选':'设为官方精选';
      button(actions,visibility,async()=>{if(await quickAction(visibility,'build',{id:r.id,active:!!r.deleted},why(),r.title)){r.deleted=r.deleted?null:Date.now();paint();}});
      button(actions,feature,async()=>{if(await quickAction(feature,'feature',{id:r.id,active:!r.featured},why(),r.title)){r.featured=!r.featured;paint();}});
      button(actions,'核验规则',async()=>{
       const report=await api('official/work-check?id='+r.id,undefined,{quiet:true});
       status.textContent=report.valid?'规则核验通过 · '+report.parts+' 个方块 · '+report.groups+' 组程序':report.reason;
      });
      button(actions,'移除指定点赞',async()=>{
       if(!voter.value.trim())throw Error('请在高级操作填写玩家 UID。');
       if(await quickAction('移除指定点赞','remove-like',{id:r.id,voter:voter.value.trim().toLowerCase()},why(),r.title)){r.likes--;caption();}
      });
     };
     paint();
    }
    if(!data.items.length)list.append(el('p','没有匹配的作品。','ops-muted'));
   }catch(error){if(ticket===marker)list.textContent=error.message;}
  };
  const extras=el('details');extras.append(el('summary','高级操作'),voter);
  keyword.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();void show(false);}};
  button(controls,'搜索作品',()=>show(false));
  section.append(controls,extras,list);
  button(section,'下一页',()=>show(true));
  const moreButton=section.lastElementChild;moreButton.hidden=true;
  if(section.isConnected)void show(false);
 }
 if(p.has('announce')){
  const section=block(root,'公告发布与撤销'),target=field('公告编号（发布时留空）','number'),text=field('公告文字');
  const kind=el('select'),start=field('生效时间','datetime-local'),end=field('结束时间','datetime-local'),pin=field('置顶','checkbox'),pinLabel=el('label','置顶于公告条'),items=el('div');
  for(const [value,label] of [['normal','普通'],['important','重要'],['emergency','紧急'],['update','版本更新']]){
   const option=el('option',label);option.value=value;kind.append(option);
  }
  const template=el('select'),language=el('select'),variant=el('textarea'),pending={};
  template.setAttribute('aria-label','公告模板');language.setAttribute('aria-label','公告译文语言');variant.setAttribute('aria-label','公告译文');variant.maxLength=120;
  function option(select,value,label){const opt=el('option',label);opt.value=value;select.append(opt);}
  option(template,'','自定义公告');for(const [key,value] of Object.entries(noticeTemplates))option(template,key,value);
  for(const [code,label] of Object.entries(languages)){option(language,code,label);language.lastElementChild.dataset.userText='';}
  template.onchange=()=>{text.disabled=!!template.value;text.required=!template.value;};
  language.onchange=()=>{variant.value=pending[language.value]||'';};
  variant.oninput=()=>{const value=variant.value.trim();if(value)pending[language.value]=value;else delete pending[language.value];};
  pinLabel.prepend(pin);section.append(target,text,kind,start,end,pinLabel,template,el('p','可逐一选择语言并填写译文，未填写时显示默认公告。'),language,variant,items);
  button(section,'读取已发布公告',async()=>{
   const data=await api('official/announcements');items.replaceChildren();
   for(const a of data.items)item(items,{编号:a.id,类别:a.kind,公告:a.body,状态:a.removed?'已撤销':'已保存',生效:new Date(a.starts).toLocaleString()});
  });
  const notice=active=>({id:Number(target.value),text:text.value,active,kind:kind.value,pinned:pin.checked,messageKey:template.value||null,...(Object.keys(pending).length?{translations:pending}:{}),
   ...(start.value?{starts:Date.parse(start.value)}:{}),...(end.value?{ends:Date.parse(end.value)}:{})});
  submitOfficial(section,[['发布或更新公告','announcement',()=>notice(true)],['撤销公告','announcement',()=>notice(false)]]);
 }
 if(p.has('audit')){
  const section=block(root,'管理日志'),actor=field('管理员 UID'),target=field('对象 UID'),action=field('操作类型'),output=el('div');
  let cursor=0;
  section.append(actor,target,action);
  const fetchPage=async reset=>{
   if(reset){cursor=0;output.replaceChildren();}
   const params=new URLSearchParams({actor:actor.value.trim(),target:target.value.trim(),action:action.value.trim(),...(cursor?{before:cursor}:{})});
   const {items}=await api('official/audit?'+params);
   if(!items.length){output.append(el('p','已无更多记录。'));return;}
   cursor=items.at(-1).id;
   for(const r of items)item(output,{操作:r.action,管理员:r.actor,对象:r.target,依据:r.reason,修改前:r.previous,修改后:r.updated,时间:new Date(r.created).toLocaleString()});
  };
  button(section,'查找操作',()=>fetchPage(true));button(section,'加载下一页',()=>fetchPage(false));section.append(output);
 }
 if(p.has('diagnostics')){
  const section=block(root,'性能与服务状态'),output=el('pre','','diagnostic'),remote=el('p');section.append(remote,output);
  button(section,'测量服务器',async()=>{
   const started=performance.now();
   const r=await api('official/metrics');
   remote.textContent='HTTP 往返 '+Math.round(performance.now()-started)+' ms · 账户 '+r.accounts+' · 心跳在线 '+r.active+' · 邮件 '+r.mails+' · 构筑 '+r.builds;
  });
  installDiagnostic(output,()=>['粒子 '+(simulation?.diagnostics?.().particles??0)+' · 子弹 '+(simulation?.diagnostics?.().bullets??0)+' · 活动音效 '+audioCount()]);
 }
 if(p.has('config')){
  const section=block(root,'正式运营配置'),loot=field('宝箱金币价格','number'),card=field('改名卡金币价格','number'),reset=field('回滚版本（0 为初始值）','number'),worldGap=field('世界聊天间隔（秒）','number'),dmGap=field('私聊间隔（秒）','number'),maintenance=field('暂停新挑战','checkbox');
  const label=el('label','暂停开启新的正式挑战','ops-check');label.prepend(maintenance);
  const labeled=node=>{const row=el('label',node.getAttribute('aria-label')||'');row.append(node);return row;};
  const inputs=el('div','','ops-config-fields');inputs.append(...[loot,card,worldGap,dmGap].map(labeled));
  const summary=el('p'),history=el('div');let version=null;
  let stages={},weapons={};
  const stage=el('select'),weapon=el('select'),stockBlock=el('select');
  const budget=field('本关规则分','number'),cap=field('积木上限','number'),limit=field('方块上限','number'),ai=field('AI 强度倍率','number'),
   quantity=field('所选商品库存','number'),power=field('武器伤害倍率','number'),cadence=field('武器冷却倍率','number');
  for(const input of [ai,power,cadence])input.step='.01';
  const choose=(node,id,text)=>{const option=el('option',text);option.value=id;node.append(option);};
  stage.setAttribute('aria-label','关卡');weapon.setAttribute('aria-label','武器');stockBlock.setAttribute('aria-label','商品');
  for(const l of levels)choose(stage,l.number,'第 '+l.number+' 关 · '+localizedText(levelTextKey(l.number,'name')));
  for(const [id,spec] of Object.entries(blocks))if(id!=='core')choose(stockBlock,id,localizedText('entity.block.'+id));
  for(const id of ['shot','rapid','spread','cannon','mine','snare','beam','charge','blade','spike','ram','drone','arc'])choose(weapon,id,localizedText('entity.block.'+id));
  const readStage=()=>{
   const n=Number(stage.value),current=stages[n]||{},base=challenge[n-1];
   budget.value=current.budget??base.budget;limit.value=current.limit??base.limit;cap.value=current.cap??levels[n-1].cap;ai.value=current.ai??1;
   quantity.value=current.stock?.[stockBlock.value]??(arsenal[stockBlock.value]?stockFor(resolveWeapons(weapons)[stockBlock.value],n,false):base.stock[stockBlock.value]??0);
  };
  const saveStage=()=>{
   const n=Number(stage.value);
   stages[n]={...stages[n],budget:Number(budget.value),limit:Number(limit.value),cap:Number(cap.value),ai:Number(ai.value)};
  };
  const readWeapon=()=>{const w=weapons[weapon.value]||{};power.value=w.damage??1;cadence.value=w.cadence??1;};
  stage.onchange=readStage;stockBlock.onchange=readStage;weapon.onchange=readWeapon;
  for(const control of [budget,limit,cap,ai])control.onchange=saveStage;
  quantity.onchange=()=>{
   saveStage();const n=Number(stage.value);
   stages[n].stock={...stages[n].stock,[stockBlock.value]:Number(quantity.value)};
  };
  for(const control of [power,cadence])control.onchange=()=>{weapons[weapon.value]={damage:Number(power.value),cadence:Number(cadence.value)};};
  const balance=el('details'),balanceFields=el('div','','ops-config-fields');
  balanceFields.append(...[stage,budget,cap,limit,ai,stockBlock,quantity,weapon,power,cadence].map(labeled));
  balance.append(el('summary','关卡、库存、AI 与武器'),balanceFields);
  button(balance,'恢复所选关卡默认配置',()=>{delete stages[stage.value];readStage();});
  button(balance,'恢复所选武器默认配置',()=>{delete weapons[weapon.value];readWeapon();});
  const tools=el("div"),refreshWeapons=mountWeaponAdmin(tools,()=>weapons);
  const fetchConfig=async()=>{
   const result=await api('official/config');version=result.version;stages={...result.values.stages};weapons={...result.values.weapons};readStage();readWeapon();refreshWeapons();
   loot.value=result.values.lootPrice;card.value=result.values.renamePrice;worldGap.value=result.values.worldInterval;dmGap.value=result.values.dmInterval;maintenance.checked=result.values.maintenance;
   summary.textContent=[localizedText('ui.837bc9576721')+' '+version,localizedText('ui.5ec093d7d0d1')+' '+loot.value,localizedText('ops.asset.cards')+' '+card.value,localizedText(maintenance.checked?'ui.d7021d9f37f1':'ui.24be08a2f1ad')].join(' · ');
   history.replaceChildren();
   for(const v of result.versions)item(history,{版本:v.id,原因:v.reason,配置:v.body});
  };
  const versions=el('details');
  versions.append(el('summary',localizedText('ops.config.history')),labeled(reset));
  clearResources?.();clearResources=resourcePanel(section,canTest);adminGlory(section);poolPanel(section);section.append(summary,inputs,label,tools,balance);
  submitOfficial(section,[[localizedText('ops.config.save'),'config',()=>{
   if(version===null)throw Error('请先读取正式配置。');
   const values={lootPrice:Number(loot.value),renamePrice:Number(card.value),worldInterval:Number(worldGap.value),dmInterval:Number(dmGap.value),stages,weapons,maintenance:maintenance.checked};
   return {version,values};
  }]],fetchConfig);
  submitOfficial(versions,[[localizedText('ops.config.rollback'),'config',()=>{
   if(version===null||reset.value==='')throw Error('请先读取当前配置，再填写版本号。');
   return {version,rollback:Number(reset.value)};
  }]],fetchConfig);
  versions.append(history);
  section.append(versions);
  if(section.isConnected)void fetchConfig().catch(error=>{status.textContent=error.message;});
 }
 if(p.has('test')){
  const section=block(root,'独立测试场'),level=el('select'),weapon=el('select'),finish=el('p');
  for(const l of levels){const n=el('option',l.number+' · '+localizedText(levelTextKey(l.number,'name')));n.value=l.number;level.append(n);}
  for(const id of Object.keys(blocks).filter(id=>blocks[id].group!=='核心')){const n=el('option',blocks[id].name);n.value=id;weapon.append(n);}
  const skin=el('select');
  const refresh=()=>{skin.replaceChildren(el('option','默认外观'));skin.firstChild.value='';for(const c of cosmetics.filter(c=>c.weapon===weapon.value)){const n=el('option',c.name);n.value=c.id;skin.append(n);}};
  const hp=field('敌方核心测试生命值','number'),meter=field('半透明碰撞边界','checkbox');
  const boundary=el('label','显示边界');boundary.prepend(meter);
  const rule=el('select'),param=field('规则参数值','number'),selection=el('option','无额外规则');selection.value='';rule.append(selection);
  for(const [id,spec] of Object.entries(bricks)){
   if(spec.type==='control')continue;
   const opt=el('option',spec.name);opt.value=id;rule.append(opt);
  }
  rule.onchange=()=>{const s=bricks[rule.value];param.value=s?.base??'';};
  weapon.onchange=refresh;refresh();section.append(level,weapon,skin,hp,boundary,rule,param,finish);
  const log=el('pre','','diagnostic');section.append(log);
  const canvas=el('canvas','','staff-arena');canvas.width=640;canvas.height=360;canvas.hidden=true;section.append(canvas);
  const performanceReadout=el('pre','','diagnostic');section.append(performanceReadout);
  if(section.isConnected)installDiagnostic(performanceReadout,()=>[simulation?'测试竞技场渲染中':'测试竞技场待命','粒子 '+(simulation?.diagnostics().particles??0)+' · 子弹 '+(simulation?.diagnostics().bullets??0)+' · 活动音效 '+audioCount()]);
  canvas.insertAdjacentHTML('beforebegin',speedChoice());const speedField=canvas.previousElementSibling.querySelector('select');speedField.onchange=e=>simulation?.setSpeed(+e.target.value);
  button(section,'启动独立测试',async()=>{
   await api('official/test');
   simulation?.dispose();canvas.hidden=false;
   const l=levels[Number(level.value)-1],config=preparation(l).snapshot();
   if(config.build.length>=2)config.build[1]={...config.build[1],id:weapon.value};
   const spec=bricks[rule.value];
   const limits=spec?[spec.base,spec.max]:[];
   const raw=Number(param.value||limits[0]),value=spec?Math.max(limits[0],Math.min(limits[1],raw)):0;
   if(spec){
    const entry=Array.isArray(spec.at)?spec.at[0]:spec.at;
    config.program=[{event:entry,body:[{id:rule.value,target:'all',value,chance:100,body:[],otherwise:[]}]}];
   }
   log.textContent='';
   simulation=startBattle(canvas,l,config.build,config.program,{quality:'high',debug:{health:hp.value?Number(hp.value):NaN,boxes:meter.checked},
    event:(name,details)=>{if(name==='execute')log.textContent=entityName('rule',details.id)+' · '+details.outcome;},skins:skin.value?{[weapon.value]:skin.value}:{},
    hud:v=>{finish.textContent='用时 '+v.time.toFixed(1)+' 秒 · 敌方核心 '+Math.ceil(v.enemy.hp);},
    result:()=>{finish.textContent='独立测试结束。';}});simulation.setSpeed(+speedField.value);
  });
  for(const stage of [2,3])button(section,'测试 Boss 第 '+stage+' 阶段',()=>{
   if(!simulation?.debugPhase(stage))status.textContent='请先运行首领关卡测试。';
  });
  const vault=el('div');section.append(vault);
  button(section,'试播开箱演出',()=>{
   lootPreview?.();lootPreview=previewLootAnimation(vault,skin.value||cosmetics.find(c=>c.weapon===weapon.value)?.id||cosmetics[0].id,()=>{
    lootPreview?.();lootPreview=null;vault.replaceChildren();
   });
  });
  const workbench=el('div','','ops-sandbox');section.append(workbench);
  const localStart=(l,config)=>{
   simulation?.dispose();canvas.hidden=false;
   canvas.scrollIntoView({block:'nearest'});
   simulation=startBattle(canvas,l,config.build,config.program,{quality:'high',skins:skin.value?{[weapon.value]:skin.value}:{},
    debug:{health:hp.value?Number(hp.value):NaN,boxes:meter.checked},
    hud:v=>{finish.textContent='测试 · '+v.time.toFixed(1)+' 秒 · 敌方核心 '+Math.ceil(v.enemy.hp);},
    event:(event,node)=>{if(event==='execute')log.textContent=(entityName('rule',node.id)||node.id)+' · '+node.outcome;},
    result:()=>{finish.textContent='独立测试结束。';}});simulation.setSpeed(+speedField.value);
  };
  button(section,'打开全量积木测试工坊',async()=>{
   await api('official/test',undefined,{quiet:true});
   sandboxEditor?.dispose();workbench.replaceChildren();
   const base=levels[Number(level.value)-1],stock=Object.fromEntries(Object.keys(blocks).filter(x=>x!=='core').map(x=>[x,80]));
   const model=preparation(configuredLevel(base,{stage:{budget:1000000,limit:80,cap:10,stock}}));
   model.ruleStock=Object.fromEntries(Object.keys(bricks).map(x=>[x,12]));
   const go=()=>{const config=model.snapshot();if(config)localStart(base,config);else finish.textContent=localizedText('logic.invalid');};
   sandboxEditor=buildStation({root:workbench,state:model,notify:message=>{finish.textContent=message;},step:()=>0,advance:()=>{},
    preview:go,confirm:go,exit:()=>{sandboxEditor?.dispose();sandboxEditor=null;workbench.replaceChildren();},track:()=>{},paintGuide:()=>{}});
   workbench.onclick=e=>{
    const tool=e.target.closest('[data-field]');
    if(tool&&!sandboxEditor?.suppressed(tool))sandboxEditor?.action(tool.dataset.field,tool.dataset.id);
   };
   sandboxEditor.render();workbench.scrollIntoView({block:'nearest'});
  });
  button(section,'退出测试',()=>{simulation?.dispose();simulation=null;sandboxEditor?.dispose();sandboxEditor=null;workbench.replaceChildren();canvas.hidden=true;finish.textContent='';});
 }
}
function withReason(container,controls){
 const row=el('div','','mod-fields'),reason=field('备注（选填）');
 row.append(reason);container.append(row);
 for(const [label,path,body] of controls){
  button(row,label,async()=>{if(!await confirmPanel('确认执行「'+label+'」？'))return;await api('moderation/'+path,{...body(),reason:reason.value});await load('已记录处理操作。');});
 }
}
async function load(note){
 simulation?.dispose();simulation=null;sandboxEditor?.dispose();sandboxEditor=null;lootPreview?.();lootPreview=null;root.replaceChildren();navigation.replaceChildren();
 const epoch=++loadEpoch;
 status.textContent=note||'正在检查值班权限…';
 let grant=integratedGrant,data;
 try{
  grant=grant||await api('official/access');
  if(!integratedGrant&&grant.language)void setLanguage(grant.language).catch(()=>{});
 }catch{
  grant={permissions:['reports'],role:'legacy'};
 }
 const scoped=selectedTitles&&Object.entries({'作品管理':['community'],'排行榜处置':['rank'],'正式运营配置':['config'],'独立测试场':['test'],'账户权限':['roles','players'],'管理日志':['audit']}).find(([title])=>selectedTitles.includes(title))?.[1];
 const permissions=new Set(scoped?grant.permissions.filter(p=>scoped.includes(p)):grant.permissions);
 if(selectedTitles?.includes('玩家资产'))permissions.delete('roles');
 if(selectedTitles?.includes('账户权限'))permissions.delete('assets');
 if(permissions.has('reports')&&!selectedTitles){
  try{data=await api('moderation/reports');}catch(error){status.textContent=error.message;return;}
 }
 if(epoch!==loadEpoch)return;
 status.textContent=note||'服务器已核验管理身份 · '+({owner:'游戏所有者',admin:'官方管理员',community:'社区管理员',tester:'游戏测试员',legacy:'社区值班'}[grant.role]||'');
 if(!integratedGrant)button(root,'刷新',()=>load());
 if(grant.role!=='legacy'&&permissions.has('roles')){
  const verify=el('details','','panel moderation-section'),password=field('当前账户密码','password'),factor=field('动态验证码或已配置的独立口令','password');
  password.autocomplete='current-password';factor.autocomplete='off';
  verify.append(el('summary','敏感权限验证'));root.append(verify);
  verify.append(el('p',grant.verifiedUntil>Date.now()?'当前会话已通过验证。':'敏感操作前请验证身份，验证有效期为 10 分钟。'),password,factor);
  button(verify,'验证身份',async()=>{
   const verified=await api('official/verify',{current:password.value,factor:factor.value});
   if(integratedGrant)integratedGrant.verifiedUntil=verified.verifiedUntil;password.value='';factor.value='';verify.open=false;status.textContent='管理身份已验证。';
  });
 }
 if(grant.role!=='legacy')advanced(permissions,grant.permissions.includes('test'));
 if(!data&&!selectedTitles?.includes('定向官方邮件'))return;
 data??={reports:[],players:[],avatars:[],appeals:[],builds:[],privateReports:[],audit:[]};
 const queue=block(root,'消息举报');
 if(!data.reports.length)queue.append(el('p','暂无待处理消息举报。'));
 for(const report of data.reports){
  const card=item(queue,{'消息编号':report.message,'被举报 UID':report.target,'原因':report.reason,'补充说明':report.detail,'正文':report.body||report.evidence});
  button(card,'查看上下文',async()=>{
   const log=await api('moderation/context?id='+report.message);
   let list=card.querySelector('ol');if(!list){list=el('ol');card.append(list);}
   list.replaceChildren(...log.messages.map(m=>el('li',m.id+' · '+m.name+' · '+m.body)));
  });
  withReason(card,[['结案并保留','close',()=>({id:report.message})],['结案并删除','close',()=>({id:report.message,remove:true})]]);
 }
 const users=block(root,'玩家举报');
 for(const report of data.players){
  const card=item(users,{'玩家 UID':report.target,'原因':report.reason,'补充说明':report.detail,'证据':report.evidence});
  withReason(card,[['结案','player-report',()=>({player:report.target})]]);
 }
 const images=block(root,'待审头像');
 for(const profile of data.avatars){
  const card=item(images,{名称:profile.name,UID:profile.id});
  const img=el('img');img.alt='待审核头像';img.loading='lazy';img.src='/api/moderation/avatar?id='+profile.id+'&v='+profile.rev;card.prepend(img);
  withReason(card,[['批准公开','avatar-review',()=>({player:profile.id,rev:profile.rev,approve:true})],['拒绝','avatar-review',()=>({player:profile.id,rev:profile.rev})]]);
 }
 const penalty=block(root,'账户处置'),uid=field('玩家 UID'),minutes=field('分钟数','number');penalty.append(uid,minutes);
 withReason(penalty,[['禁言','mute',()=>({player:uid.value.trim(),minutes:Number(minutes.value)})],['解除禁言','unmute',()=>({player:uid.value.trim()})],
  ['移除头像','avatar-remove',()=>({player:uid.value.trim()})],['重置名称','name-reset',()=>({player:uid.value.trim()})]]);
 const appeals=block(root,'禁言申诉');
 for(const appeal of data.appeals){
  const card=item(appeals,{'玩家 UID':appeal.player,'申诉理由':appeal.detail,编号:appeal.id});
  withReason(card,[['接受并解除','appeal',()=>({id:appeal.id,accept:true})],['驳回','appeal',()=>({id:appeal.id})]]);
 }
 if(permissions.has('announce')){
 const announcements=block(root,'系统公告'),text=el('textarea');text.setAttribute('aria-label','公告内容');announcements.append(text);
 withReason(announcements,[['发布公告','announce',()=>({text:text.value})]]);
 }
 if(permissions.has('mail')){
 const mail=block(root,'定向官方邮件');
 const receiver=field('收件玩家 UID，可用逗号隔开'),mailTitle=field('标题'),mailText=field('正文'),gold=field('金币附件','number'),cards=field('改名卡附件','number'),shards=field('碎片附件','number'),skins=field('外观 ID（逗号分隔）');
 const mailKind=el('select');for(const [id,label] of [['system','系统公告'],['notice','游戏通知'],['reward','奖励邮件']]){const op=el('option',label);op.value=id;mailKind.append(op);}
 mail.append(receiver,mailKind,mailTitle,mailText,gold,cards,shards,skins);
 const reason=field('处理依据'),scope=el('select'),level=field('最低通关关卡','number');
 const scopes=grant.role==='owner'?[['specified','指定账户'],['progress','按通关关卡群发'],['all','全服发送']]:[['specified','指定账户']];
 for(const [value,label] of scopes){const option=el('option',label);option.value=value;scope.append(option);}
 mail.append(scope,level,reason);
 const adapt=()=>{receiver.hidden=scope.value!=='specified';level.hidden=scope.value!=='progress';};
 scope.onchange=adapt;adapt();
 button(mail,'预览后发送',async()=>{
  const players=receiver.value.toLowerCase().split(/[，,\s]+/).filter(Boolean);
  const payload={players,scope:scope.value,minimumLevel:Number(level.value),kind:mailKind.value,title:mailTitle.value,text:mailText.value,reason:reason.value,
   ...(mailKind.value==='reward'?{attachment:{coins:Number(gold.value),cards:Number(cards.value),shards:Number(shards.value),skins:skins.value.split(',').map(s=>s.trim()).filter(Boolean)}}:{})};
  const preview=await api('moderation/mail',{...payload,preview:true});
  const t=preview.total;
  if(!await confirmPanel('收件人 '+preview.count+' 人 · '+payload.title+(t?' · 总附件 '+t.coins+' 金币 / '+t.cards+' 改名卡 / '+t.shards+' 碎片 / '+t.skins+' 外观':'')+'。确认发送？'))return;
  const result=await api('moderation/mail',{...payload,confirm:true,expectedCount:preview.count,cutoff:preview.cutoff,nonce:crypto.randomUUID()});
  status.textContent='服务器已记录 '+result.count+' 封官方邮件。';
 });
 }
 const builds=block(root,'构筑举报');
 for(const report of data.builds||[]){
  const card=item(builds,{编号:report.build,作者:report.owner,原因:report.reason,证据:report.evidence});
  withReason(card,[['结案','build-report',()=>({id:report.build})],['下架作品','build-report',()=>({id:report.build,remove:true})]]);
 }
 const privateQueue=block(root,'私聊举报');
 for(const report of data.privateReports||[]){
  const card=item(privateQueue,{消息:report.message,被举报:report.target,原因:report.reason,证据:report.body});
  withReason(card,[['结案','private-report',()=>({id:report.message})],['移除消息','private-report',()=>({id:report.message,remove:true})]]);
 }
 const audit=block(root,'最近操作记录');
 for(const row of data.audit)item(audit,{操作:row.action,管理员:row.moderator,对象:row.target,依据:row.reason,时间:new Date(row.created).toLocaleString(currentLanguage())});
}
export function mountTools(grant,titles,options){integratedGrant=grant;selectedTitles=titles;context=options;void load();}
export function unmountTools(){clearResources?.();clearResources=null;loadEpoch++;simulation?.dispose();simulation=null;sandboxEditor?.dispose();sandboxEditor=null;lootPreview?.();lootPreview=null;}
if(!document.body.classList.contains('admin-page'))void load();

if(!document.body.classList.contains('admin-page'))void initializeLanguage();

function poolPanel(section){
 const panel=el('details','','pool-panel'),tier=el('select'),target=field('UID'),skin=el('select'),overview=el('p'),list=el('div'),stage=el('div'),view=el('p');
 panel.append(el('summary',localizedText('glossary.skinCollection')+' · '+localizedText('lab.odds')),overview,tier,skin,stage);
 const add=(select,value,text)=>{const x=el('option',text);x.value=value;select.append(x);};
 tiers.forEach((k,i)=>add(tier,k,localizedText('lab.'+k)+' · '+rates[i]+'% · '+pools[i].length));
 const refresh=()=>{
  skin.replaceChildren();for(const s of pools[tiers.indexOf(tier.value)])add(skin,s.id,entityName('skin',s.id)+' · '+(Math.round(odds(s)*1000)/1000).toLocaleString(currentLanguage())+'%');
 };
 tier.onchange=refresh;refresh();
 const sync=()=>{
  if(!panel.isConnected){document.removeEventListener('rw-language',sync);return;}
  panel.querySelector('summary').textContent=localizedText('glossary.skinCollection')+' · '+localizedText('lab.odds');
  for(const [i,k] of tiers.entries())tier.options[i].textContent=localizedText('lab.'+k)+' · '+rates[i]+'% · '+pools[i].length;
  const chosen=skin.value;refresh();skin.value=chosen;
  const controls=panel.querySelectorAll(':scope > button');
  controls[0].textContent=localizedText('glossary.preview');controls[1].textContent=localizedText('ops.refresh');
  if(panel.open)fetch();
 };
 document.addEventListener('rw-language',sync);
 button(panel,localizedText('glossary.preview'),()=>{
  lootPreview?.();lootPreview=previewLootAnimation(stage,skin.value,()=>{lootPreview?.();lootPreview=null;stage.replaceChildren();});
 });
 panel.append(target);
 const fetch=async()=>{
  try{
   const data=await api('official/pool'+(target.value?'?player='+encodeURIComponent(target.value.trim()):''));
   overview.textContent=tiers.map(k=>localizedText('lab.'+k)+' × '+(data.totals.find(row=>row.tier===k)?.n||0)).join(' · ');
   view.textContent=data.owned?Object.keys(data.owned).length+' / 250 · '+localizedText('lab.pity',{n:20-data.pity}):'';
   list.replaceChildren();
   for(const result of data.history||[])list.append(el('p',new Date(result.at).toLocaleString(currentLanguage())+' · '+entityName('skin',result.id)+' · '+(result.guaranteed?'★ ':'')+(result.pity??'—')));
   for(const id of Object.keys(data.owned||{}))list.append(el('span',' ◈ '+entityName('skin',id)));
  }catch(e){overview.textContent=e.message;}
 };
 button(panel,localizedText('ops.refresh'),fetch);panel.append(view,list);section.append(panel);
 panel.ontoggle=()=>{if(panel.open)fetch();};
}
