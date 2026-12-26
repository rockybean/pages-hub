import {adminIcon,auditEvent,consoleSection,evidenceIdentity,metricDeck} from './console.js';
import {arenaAdmin} from './arena.js';
import {messageReasons} from '../../community.js';
import {avatarSource,syncAvatarViews} from '../../avatar-sync.js';
import {renderChatText} from '../../chat-render.js';
import {announcements,mail,assets,assetForm} from './editors.js';
import {currentLanguage,languagePreference,localizedSpan,localizedText,setLanguage} from '../../i18n.js';
import {languages} from '../../locale-codes.js';
import {api,readApi,clearReadCache,saveSettings,serverNow} from '../../account-service.js';
import {officialBadge} from '../../official-view.js';
import {initFeedback,installDiagnostic} from '../../perf.js';
import {unlock,sfx} from '../../audio.js';
import {trialAdmin} from './endless.js';

initFeedback({unlock,sfx});
syncAvatarViews({viewer:()=>grant?.viewer?.id});
const $=(q,root=document)=>root.querySelector(q);
const main=$('#ops-main'),nav=$('#ops-nav'),dialog=$('#ops-dialog'),tools=$('#ops-tools'),live=$('#ops-live'),server=$('#ops-state');
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const reportReason=value=>messageReasons.includes(value)?localizedText('chat209.reason.'+value):value;
const date=v=>v===null||v===undefined?'—':new Date(v).toLocaleString(currentLanguage());
const avatar=p=>'<img class="ops-avatar" '+(p?.id?'data-avatar-player="'+esc(p.id)+'" data-avatar-size="64" ':'')+'src="'+esc(avatarSource(p?.avatar,p?.id?64:0))+'" alt="" loading="lazy" decoding="async">';
const playerName=p=>p?.role==='owner'?'<strong class="ops-official-name" data-user-text dir="auto">'+esc(p.name)+'</strong> '+officialBadge():p?.name?'<strong data-user-text dir="auto">'+esc(p.name)+'</strong>':'<strong>已离开玩家</strong>';
const say=x=>{live.textContent=x;clearTimeout(say.timer);if(x)say.timer=setTimeout(()=>live.textContent='',3600);};
const btn=(label,task,id='',style='')=>'<button type="button" class="'+style+'" data-task="'+task+'" data-id="'+esc(id)+'"'+
 (task==='close-dialog'?' aria-label="'+esc(localizedText('ops.action.close'))+'"':'')+'>'+label+'</button>';
const routes=[
 ['overview','管理总览','diagnostics','official-scepter'],['players','玩家管理','players','friends'],
 ['reports','举报中心','reports','official-evidence'],['avatar-reviews','Avatar Review','reports','official-evidence'],['bans','封禁管理','penalty','official'],
 ['mutes','禁言管理','players','ops-mute'],['messages','聊天管理','chat','ops-chat'],
 ['mail','官方邮件','mail','official-mail'],['announcements','官方公告','announce','official-announcement'],
 ['assets','游戏资产管理','assets','ops-assets'],['builds','创造社区管理','community','community'],
 ['ranks','排行榜管理','rank','rank'],['config','游戏配置','config','ops-config'],
 ['test','官方测试中心','test','ops-test'],['server','服务器状态','diagnostics','official-server'],['performance','性能监控','diagnostics','ops-perf'],
 ['roles','管理员权限','roles','ops-roles'],['logs','操作日志','audit','ops-audit'],['trial','无限试炼','trial','rank'],['arena','竞技管理','reports','rank']
];
const groups=[
 ['overview',['overview']],['players',['players','bans','mutes']],['messages',['messages']],['reports',['reports']],['avatar-reviews',['avatar-reviews']],
 ['announcements',['announcements']],['mail',['mail']],['assets',['assets']],['community',['builds','ranks']],
 ['config',['config','test']],['system',['logs','server','performance','roles']],['trial',['trial']],['arena',['arena']]
];
const sectionKey=id=>id==='arena'?'competition.admin':id==='trial'?'trial.title':id==='avatar-reviews'?'avatar.title':'ops.nav.'+id;
const routeTab={builds:'ops.nav.community',ranks:'ops.tab.ranks',config:'ops.nav.config',test:'ops.tab.test',
 logs:'ops.tab.logs',server:'net210.monitor',performance:'ops.tab.performance',roles:'ops.tab.roles'};
const toolTitles={builds:['作品管理','构筑举报'],ranks:['排行榜处置'],config:['正式运营配置'],test:['独立测试场'],roles:['账户权限','二次认证'],logs:['管理日志']};
const editors={announcements,mail,assets};
const stateText={pending:'待处理',reviewing:'处理中',resolved:'已处理',dismissed:'已驳回'};
const kindText={world:'世界消息',private:'私聊举报证据',player:'玩家',build:'社区作品'};
let grant=null,epoch=0,playerSearchTimer,view,toolModule,mountedTools,latestRows=new Map(),caseData=null,focusUser=null,nextPage=null,formState={},selectionToken=0,caseListToken=0,playerListToken=0,worldListToken=0,searchToken=0,resolveConfirmation=null;
let unmountTrial=null;
const permitted=perm=>!!grant?.permissions.includes(perm);
const query=(path,values={},age=0)=>readApi('official/'+path+(Object.keys(values).length?'?'+new URLSearchParams(values):''),age);
async function write(path,body){
 try{return await api('official/'+path,{...body,confirm:true},{quiet:true});}
 catch(error){
  if(error.code==='unauthenticated'){
   server.textContent=localizedText('ops.error.session');
   throw new Error(server.textContent);
  }
  throw error;
 }
}
const allowedRoutes=ids=>ids.map(id=>routes.find(route=>route[0]===id)).filter(route=>permitted(route[2]));
const activeGroup=()=>groups.find(([,ids])=>ids.includes(view?.id));
const headingKeys={...routeTab,arena:'competition.admin','avatar-reviews':'avatar.title',overview:'ops.nav.overview',players:'ui.ecc344ef922e',reports:'ui.efa150f27a5f',
 bans:'ui.f16ac557bdc9',mutes:'ui.20b79158ddb0',messages:'ui.7b87e05182d5',mail:'ui.cf0b3fef3ee5',announcements:'ops.announcement.default',
 assets:'ui.fa489b4c7572',builds:'ui.39290211b7b6',test:'ui.7e5ee382359c',trial:'trial.title'};
function panel(title,body=''){
 const heading=view&&title===view.title?localizedSpan(headingKeys[view.id]):esc(title);
 if(main.contains(tools))document.body.append(tools);
 const group=activeGroup(),tabs=group&&['community','config','system'].includes(group[0])?allowedRoutes(group[1]):[];
 const links=tabs.length>1?'<nav class="ops-tabs" aria-label="'+esc(localizedText(sectionKey(group[0])))+'">'+tabs.map(([id])=>
  '<a href="/admin/'+id+'" data-section-tab '+(view.id===id?'aria-current="page"':'')+'>'+localizedSpan(routeTab[id])+'</a>').join('')+'</nav>':'';
 main.innerHTML=links+consoleSection(view?.id||'overview',heading,body);
 return $('.ops-panel',main);
}
function setNav(rebuild=false){
 if(rebuild||!nav.childElementCount){
  nav.innerHTML=groups.map(([group,items])=>{
   const route=allowedRoutes(items)[0];
   if(!route)return '';
   const [id]=route,label=esc(localizedText(sectionKey(group)));
   return '<a class="ops-nav-link" href="/admin/'+id+'" title="'+label+'" aria-label="'+label+'" data-section="'+id+'" data-group="'+group+'">'+adminIcon(group)+localizedSpan(sectionKey(group))+(id==='reports'?'<small data-nav-pending></small>':'')+'</a>';
  }).join('');
  if(grant)setPending(grant.pending);
 }
 for(const a of nav.querySelectorAll('[data-section]')){
  if(activeGroup()?.[0]===a.dataset.group)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
 }
}
function setPending(count){
 if(!permitted('reports')||!Number.isFinite(count))return;
 grant.pending=count;
 const badge=$('[data-nav-pending]',nav);if(badge){badge.textContent=count;badge.hidden=!count;}
}
const toggle=$('#ops-toggle');
function collapse(value){
 document.body.classList.toggle('ops-nav-collapsed',value);
 toggle.setAttribute('aria-expanded',!value);
}
const smallScreen=matchMedia('(max-width:700px)');
const fitAdmin=()=>document.body.style.setProperty('--ops-height',Math.round(window.visualViewport?.height??innerHeight)+'px');
window.visualViewport?.addEventListener('resize',fitAdmin);fitAdmin();
try{collapse(smallScreen.matches||localStorage.getItem('rw-ops-collapsed')==='1');}catch{collapse(smallScreen.matches);}
smallScreen.addEventListener('change',e=>collapse(e.matches));
toggle.onclick=()=>{
 const next=!document.body.classList.contains('ops-nav-collapsed');collapse(next);
 try{if(!smallScreen.matches)localStorage.setItem('rw-ops-collapsed',next?'1':'0');}catch{}
};
function confirmAction(title,text){
 const promise=new Promise(resolve=>resolveConfirmation=resolve);
 dialog.innerHTML='<section class="ops-modal"><header><h2 id="ops-dialog-title">'+esc(title)+'</h2>'+btn('×','close-dialog')+
  '</header><form method="dialog"><p data-user-text dir="auto">'+esc(text)+'</p><div class="ops-actions">'+btn('取消','close-dialog')+
  '<button type="submit" value="confirmed" class="ops-primary">确认</button></div></form></section>';
 dialog.returnValue='';
 dialog.showModal();
 return promise;
}
dialog.addEventListener('close',()=>{
 if(resolveConfirmation){const done=resolveConfirmation;resolveConfirmation=null;done(dialog.returnValue==='confirmed');}
});
const pathView=()=>{
 const [, ,raw,detail]=location.pathname.split('/');
 const route=routes.find(r=>r[0]===raw&&permitted(r[2]))||routes.find(r=>permitted(r[2]));
 return route?{id:route[0],title:route[1],detail}:null;
};
function go(path,replace=false){
 history[replace?'replaceState':'pushState']({},'',path);
 const match=/^\/admin\/reports\/(\d+)$/.exec(path);
 if(match&&view?.id==='reports'&&$('[data-case-detail]'))return selectCase(Number(match[1]));
 return render();
}
nav.addEventListener('click',e=>{const link=e.target.closest('a');if(!link)return;e.preventDefault();void go(link.getAttribute('href'));});
main.addEventListener('click',e=>{const tab=e.target.closest('[data-section-tab]');if(!tab)return;e.preventDefault();void go(tab.getAttribute('href'));});
window.addEventListener('popstate',()=>void render());
function playerStatus(p){
 return p.ban_id?(p.ban_end===null?'永久封禁':'临时封禁'):p.mute_id?'禁言中':'正常';
}
function playerLine(p){
 const manage=p.role!=='owner'&&(!p.role||grant.role==='owner');
 const actions=[btn('资料','player',p.id)];
 if(manage&&permitted('chat'))actions.push(p.mute_id?btn('解除禁言','unmute',p.id):btn('禁言','mute',p.id));
 if(manage&&permitted('penalty'))actions.push(p.ban_id?btn('解封','unban',p.id):btn('封号','ban',p.id,'ops-danger'));
 if(manage&&permitted('assets'))actions.push(btn(localizedSpan('ops.asset.grant'),'player-grant',p.id,'ops-gold'));
 const more=[
  manage&&permitted('chat')?btn('发送警告','warn',p.id):'',
  permitted('mail')?btn('发送邮件','player-mail',p.id):'',
  permitted('reports')?btn('查看举报记录','player-reports',p.id):'',
  btn('查看处罚记录','player-penalties',p.id),
  manage&&permitted('assets')?btn('调整游戏资产','player-assets',p.id):'',
  permitted('community')?btn('查看社区作品','player-builds',p.id):'',
  permitted('chat')?btn('查看世界消息','player-history',p.id):''
 ].join('');
 actions.push('<details class="ops-more"><summary>更多</summary><div class="ops-menu">'+more+'</div></details>');
 return '<article class="ops-row" data-player-row="'+p.id+'"><div class="ops-name">'+avatar(p)+'<span>'+playerName(p)+'<small class="ops-uid">'+p.id+'</small></span></div>'+
  '<div>第 '+p.progress+' 关</div><div><b class="ops-badge '+(p.ban_id?'is-ban':p.mute_id?'is-warn':'is-ok')+'">'+playerStatus(p)+'</b><small>'+(p.online?'在线':'离线')+'</small></div><div class="ops-actions">'+actions.join('')+'</div></article>';
}
async function players(current,more=false){
 const root=main.querySelector('.ops-panel'),list=$('[data-list]',root);
 const token=++playerListToken;
 const data=await query('players',{q:formState.q||'',filter:formState.filter||'all',...(more&&nextPage?{before:nextPage}:{})},9000);
 if(current!==epoch||token!==playerListToken)return;
 if(!more){list.replaceChildren();latestRows.clear();}
 for(const p of data.items)latestRows.set(p.id,p);
 list.insertAdjacentHTML('beforeend',data.items.map(playerLine).join('')||(!more?'<p>没有匹配的玩家。</p>':''));
 nextPage=data.next;$('.ops-next',root).hidden=!nextPage;
}
async function details(uid,current){
 const root=main.querySelector('.ops-panel');
 const data=await query('player',{q:uid},12000);
 if(current!==epoch)return;
 const p=data.player;focusUser=p;
 const muted=data.mutes.some(m=>m.until>serverNow());
 latestRows.set(p.id,{...p,ban_id:p.banned?1:null,mute_id:muted?1:null});
 const measures=[['最高通关','第 '+p.progress+' 关'],['战斗次数',p.battles??0],['金币',p.coins],['外观',p.skins],['改名卡',p.cards],['注册时间',date(p.created)]];
 root.innerHTML='<h2>玩家详情</h2>'+btn('返回玩家列表','players')+'<div class="ops-portrait">'+avatar(p)+'<div>'+playerName(p)+'<small class="ops-uid">'+p.id+'</small></div></div>'+stats(measures)+
 '<div class="ops-actions">'+(p.role!=='owner'&&permitted('chat')?(muted?btn('解除禁言','unmute',p.id):btn('禁言','mute',p.id)):'')+
 (p.role!=='owner'&&permitted('penalty')?(p.banned?btn('解封','unban',p.id):btn('封号','ban',p.id,'ops-danger')):'')+(permitted('chat')?btn('查找世界消息','player-history',p.id):'')+'</div>'+
 [['封禁记录',data.bans],['禁言记录',data.mutes],['举报记录',data.reports],['经济交易',data.transactions]].map(([title,list])=>'<details '+(new URLSearchParams(location.search).get('tab')===(title==='举报记录'?'reports':title==='经济交易'?'transactions':'penalties')?'open':'')+'><summary>'+title+' · '+list.length+'</summary><ul>'+list.map(x=>'<li>'+date(x.created)+' · '+esc(x.reason||x.action||x.state)+'</li>').join('')+'</ul></details>').join('');
}
const stats=metricDeck;
async function cases(current,more=false){
 const root=main.querySelector('.ops-panel'),list=$('[data-list]',root);
 const token=++caseListToken;
 const data=await query('cases',{state:formState.state||'pending',...(more&&nextPage?{before:nextPage}:{})},7000);
 if(current!==epoch||token!==caseListToken)return;
 if(!more)list.replaceChildren();
 setPending((data.counts.pending||0)+(data.counts.reviewing||0));
 list.insertAdjacentHTML('beforeend',data.items.map(c=>'<article class="ops-row ops-case-row" data-case-row="'+c.id+'"><div class="ops-name">'+avatar(c.player)+'<span>'+(c.player?playerName(c.player):evidenceIdentity(c.target,c.id))+'<small>'+esc(kindText[c.kind])+'</small></span></div>'+
 '<div>'+esc(reportReason(c.reason))+'<small>'+esc(c.summary||c.detail?.slice(0,70)||'')+'</small></div><div>'+date(c.created)+'<small>'+stateText[c.state]+'</small></div><div>'+btn('审阅证据','case',c.id)+'</div></article>').join('')||(!more?'<p>该分类暂无举报。</p>':''));
 nextPage=data.next;$('.ops-next',root).hidden=!nextPage;
}
async function selectCase(id){
 const root=$('[data-case-detail]');
 if(!root)return;
 const token=++selectionToken,current=epoch;caseData=null;
 root.hidden=false;root.innerHTML='<p role="status">正在读取必要证据…</p>';
 if(smallScreen.matches)root.scrollIntoView({block:'nearest'});
 try{
  const data=await query('case',{id});
  if(current!==epoch||token!==selectionToken)return;
  detailCase(root,data);
 }catch(error){if(current===epoch&&token===selectionToken)root.textContent=error.message;}
}
function detailCase(root,data){
 const c=data.case;caseData=c;
 if(c.player)latestRows.set(c.target,c.player);
 const evidence=data.evidence;
 const evidenceText=evidence.text||[evidence.name||evidence.title,evidence.description].filter(Boolean).join(' · ')||JSON.stringify(evidence);
 const active=['pending','reviewing'].includes(c.state);
 const canAct=c.player&&c.player.role!=='owner'&&(!c.player.role||grant.role==='owner');
 root.innerHTML='<div class="ops-row-title"><h3>举报 #'+c.id+'</h3>'+btn('关闭详情','close-case')+'</div>'+
 '<div class="ops-portrait">'+avatar(c.player)+'<div>'+(c.player?playerName(c.player):evidenceIdentity(c.target,c.id))+'<small class="ops-uid">'+esc(c.player?c.target:'')+'</small></div></div>'+
 stats([['状态',stateText[c.state]],['分类',kindText[c.kind]],['原因',reportReason(c.reason)],['提交',date(c.created)]])+
 '<p data-user-text dir="auto">'+esc(c.detail||'')+'</p><h3>必要证据</h3><p class="ops-evidence" data-user-text dir="auto">'+esc(evidenceText)+'</p>'+
 (evidence.avatarReview?'<p>'+localizedSpan('avatar.evidence')+'</p>'+avatar({avatar:{kind:'custom',url:'/api/official/avatar-review/image?id='+encodeURIComponent(evidence.avatarReview)}}):evidence.avatar?'<p>举报时头像</p>'+avatar({avatar:evidence.avatar}):'')+(evidence.version?'<p>作品版本 '+esc(evidence.version)+'</p>':'')+
 (active?'<div class="ops-actions">'+(c.state==='pending'?btn('转为处理中','review-case',c.id):'')+btn('驳回','dismiss-case',c.id)+btn('标记完成','resolve-case',c.id)+
 (canAct&&permitted('chat')?btn('警告并结案','case-warn',c.id)+btn('禁言并结案','case-mute',c.id):'')+
 (canAct&&permitted('penalty')?btn('封号并结案','case-ban',c.id,'ops-danger'):'')+
 (canAct&&['world','private'].includes(c.kind)&&permitted('chat')?btn('删除消息并结案','case-delete-content',c.id,'ops-danger'):'')+
 (canAct&&c.kind==='build'&&permitted('community')?btn('下架并结案','case-hide-build',c.id,'ops-danger'):'')+'</div>':'');
}
async function world(current,more=false){
 const root=main.querySelector('.ops-panel'),list=$('[data-list]',root);
 const token=++worldListToken;
 const data=await query(view.detail?'world-message':'world',view.detail?{id:view.detail}:{q:formState.q||'',player:formState.player||'',...(more&&nextPage?{before:nextPage}:{})},6500);
 if(current!==epoch||token!==worldListToken)return;
 if(!more)list.replaceChildren();
 list.insertAdjacentHTML('beforeend',data.items.map(m=>{
  if(m.player)latestRows.set(m.player.id,m.player);
  const canAct=m.player&&m.player.role!=='owner'&&(!m.player.role||grant.role==='owner');
  return '<article class="ops-panel" data-world-row="'+m.message_id+'"><div class="ops-name">'+avatar(m.player)+'<span>'+playerName(m.player)+' <small>#'+m.message_id+' · '+date(m.sent)+' · '+m.reports+' 条举报</small></span></div>'+
   '<p class="ops-evidence">'+(m.removed?'已移除的记录':'<span data-user-text dir="auto">'+renderChatText(m.body)+'</span>')+'</p><div class="ops-actions">'+(canAct&&!m.removed?btn('删除消息','delete-world',m.message_id+':'+m.player.id,'ops-danger'):'')+
   (canAct?btn('警告','warn',m.player.id)+btn('禁言','mute',m.player.id)+(permitted('penalty')?btn('封号','ban',m.player.id,'ops-danger'):''):'')+'</div></article>';
 }).join('')||(!more?'<p>没有匹配的世界消息。</p>':''));
 nextPage=data.next;const control=$('.ops-next',root);if(control)control.hidden=!nextPage;
}
async function appeals(current){
 const data=await query('ban-appeals',{},8000);
 if(current!==epoch)return;
 const node=$('[data-appeals]');
 node.innerHTML='<h3>待审封禁申诉</h3>'+data.items.map(r=>'<article class="ops-row"><div><b data-user-text dir="auto">'+esc(r.name)+'</b>'+'<small>'+esc(r.player)+'</small></div><div data-user-text dir="auto">'+esc(r.detail)+'</div>'+
 '<div>'+date(r.created)+'</div><div class="ops-actions">'+btn('批准申诉','appeal-yes',r.id)+btn('维持封禁','appeal-no',r.id)+'</div></article>').join('')+
 (data.items.length?'':'<p>暂无待审申诉。</p>');
}
const errorList=items=>items.length?'<ul class="ops-compact-list">'+items.map(x=>'<li>'+date(x.created)+' · HTTP '+x.status+' · '+esc(x.route)+'</li>').join('')+'</ul>':'<p class="ops-muted">近 7 天暂无已记录错误。</p>';
async function overviewRows(root,current){
 const cards=[
  ['待处理举报','reports',()=>query('cases',{state:'pending'},7000),data=>data.items.slice(0,5).map(c=>'<div class="ops-record"><span>'+(c.player?playerName(c.player):evidenceIdentity(c.target,c.id))+' <small>'+esc(reportReason(c.reason))+'</small></span>'+btn('审阅证据','case',c.id)+'</div>').join('')],
  ['最近注册玩家','players',()=>query('players',{filter:'new'},9000),data=>data.items.slice(0,5).map(p=>'<div class="ops-record"><span>'+avatar(p)+playerName(p)+' <small>'+date(p.created)+'</small></span>'+btn('资料','player',p.id)+'</div>').join('')],
  ['最近官方操作','audit',()=>query('audit',{},10000),data=>data.items.length?'<ul class="ops-compact-list">'+data.items.slice(0,6).map(x=>'<li>'+date(x.created)+' · '+auditEvent(x.action)+' '+esc(x.reason)+'</li>').join('')+'</ul>':''],
  ['最近服务器错误','diagnostics',()=>query('server-errors',{},15000),data=>errorList(data.items.slice(0,5))]
 ];
 const grid=document.createElement('div');grid.className='ops-overview-grid';root.append(grid);
 await Promise.all(cards.filter(r=>permitted(r[1])).map(async ([title,,read,draw])=>{
  const section=document.createElement('section');section.className='ops-overview-card';grid.append(section);
  section.innerHTML='<h3>'+title+'</h3><div><p role="status">正在读取…</p></div>';
  let html;
  try{html=draw(await read());}catch(error){html='<p class="ops-danger-text">'+esc(error.message)+'</p>';}
  if(current===epoch)section.lastElementChild.innerHTML=html||'<p class="ops-muted">暂无记录。</p>';
 }));
}
function registerExtras(){
 const box=$('[data-extra-reviews]'),content=$('[data-extra-data]',box);
 let loading=false,loaded=false;
 box.addEventListener('toggle',async()=>{
  if(!box.open||loading||loaded)return;
  loading=true;content.textContent='正在读取补充审核…';
  try{
   const data=await query('review-extras');
   content.innerHTML='<h3>禁言申诉</h3>'+
    data.appeals.map(p=>'<div class="ops-record"><div><strong data-user-text>'+esc(p.name)+'</strong><p data-user-text>'+esc(p.detail)+'</p><small>'+date(p.created)+'</small></div><div class="ops-actions">'+
    '<button type="button" data-extra="appeal-yes" data-id="'+p.id+'">接受并解除</button><button type="button" data-extra="appeal-no" data-id="'+p.id+'">驳回</button></div></div>').join('')+
    (data.appeals.length?'':'<p class="ops-muted">暂无待审禁言申诉。</p>');
   loaded=true;
  }catch(error){content.textContent=error.message;}
  finally{loading=false;}
 });
 box.addEventListener('click',async event=>{
  const control=event.target.closest('[data-extra]');
  if(!control||control.disabled)return;
  const row=control.closest('.ops-record'),action=control.dataset.extra,accept=action.endsWith('yes');
  control.disabled=true;
  try{
   if(!await confirmAction(control.textContent,row.textContent.trim().slice(0,110)))return;
   const isAvatar=action.startsWith('avatar');
   await api('moderation/'+(isAvatar?'avatar-review':'appeal'),{reason:'举报中心审核',...(isAvatar?{player:control.dataset.id,rev:Number(control.dataset.rev),approve:accept}:{id:Number(control.dataset.id),accept})},{quiet:true});
   row.remove();say('处理结果已由服务器保存。');
  }catch(error){say(error.message);}
  finally{control.disabled=false;}
 });
}
const reviewStates=['all','queued','checking','approved','rejected','review','retry'];
const reviewReasons=['sexual','minors','violence','harassment','hate','extremism','fraud','personal','impersonation','other'];
async function avatarReviews(current){
 const root=panel(view.title,'<form class="ops-filter" data-avatar-search><input type="search" name="q" maxlength="64" aria-label="'+esc(localizedText('avatar.search'))+'" placeholder="'+esc(localizedText('avatar.search'))+'"><select name="status" aria-label="'+esc(localizedText('avatar.title'))+'">'+
  reviewStates.map(k=>'<option value="'+k+'">'+esc(localizedText('avatar.'+(k==='queued'?'checking':k)))+'</option>').join('')+
  '</select><button type="submit">'+localizedSpan('avatar.searchButton')+'</button></form>'+
  '<form class="ops-filter" data-avatar-similar><label>'+localizedSpan('avatar.similarSearch')+' <input type="file" name="image" accept="image/png,image/jpeg,image/webp" required></label><button type="submit">'+localizedSpan('avatar.searchButton')+'</button></form>'+
  '<div data-avatar-counters></div><div data-avatar-list aria-live="polite"></div><p class="ops-muted" data-avatar-feedback role="status"></p>');
 const feedback=root.querySelector('[data-avatar-feedback]'),list=root.querySelector('[data-avatar-list]');
 const search=root.querySelector('[data-avatar-search]');
 const imageUrl=id=>'/api/official/avatar-review/image?id='+encodeURIComponent(id);
 const get=async(q,status)=>{
  const data=await query('avatar-review/list',{q,status});
  if(current!==epoch)return;
  root.querySelector('[data-avatar-counters]').innerHTML=stats(['today','approved','rejected','review'].map(k=>[localizedText('avatar.count.'+k),data.counts[k]??0]));
  list.innerHTML=data.items.map(item=>{
   const id=esc(item.id),active=['queued','checking','retry','review'].includes(item.status)||item.appealed;
   const act=(name,key)=>'<button type="button" data-avatar-decision="'+name+'" data-id="'+id+'">'+localizedSpan('avatar.'+key)+'</button>';
   const reason=item.reason?localizedSpan('avatar.reason.'+item.reason):'';
   return '<article class="ops-record avatar-review-row"><a href="'+imageUrl(item.id)+'" target="_blank" rel="noopener" aria-label="'+esc(localizedText('avatar.enlarge'))+'"><img src="'+imageUrl(item.id)+'" alt="" width="64" height="64" loading="lazy"></a>'+
    '<div><strong data-user-text dir="auto">'+esc(item.name)+'</strong><small><bdi>'+esc(item.player.toUpperCase())+'</bdi> · '+date(item.created)+'</small><small>#'+id+'</small><p>'+localizedSpan('avatar.'+(item.appealed?'review':item.status==='queued'?'checking':item.status))+' '+reason+'</p></div>'+
    '<div class="ops-actions"><button type="button" data-avatar-history="'+esc(item.player)+'">'+localizedSpan('avatar.history')+'</button>'+
    (active?act('approve','approve')+act('retry','retryAction')+'<select data-review-reason aria-label="'+esc(localizedText('avatar.selectReason'))+'">'+reviewReasons.map(k=>'<option value="'+k+'">'+esc(localizedText('avatar.reason.'+k))+'</option>').join('')+'</select>'+act('reject','reject'):'')+
    (item.status==='approved'&&!item.current?act('restore','restore'):'')+'</div></article>';
  }).join('')||'<p>'+localizedSpan('avatar.empty')+'</p>';
 };
 const reload=()=>get(search.elements.q.value,search.elements.status.value).catch(e=>{feedback.textContent=e.message;});
 search.addEventListener('submit',event=>{event.preventDefault();void reload();});
 search.elements.status.addEventListener('change',reload);
 root.addEventListener('click',async event=>{
  const history=event.target.closest('[data-avatar-history]');
  if(history){search.elements.q.value=history.dataset.avatarHistory;search.elements.status.value='all';void reload();return;}
  const button=event.target.closest('[data-avatar-decision]');
  if(!button||button.disabled)return;
  button.disabled=true;
  try{
   const action=button.dataset.avatarDecision,reason=button.closest('article').querySelector('[data-review-reason]')?.value;
   await write('avatar-review/'+action,{id:button.dataset.id,reason});
   feedback.textContent=localizedText('avatar.saved');
   await reload();
  }catch(e){feedback.textContent=e.message;}
  finally{button.disabled=false;}
 });
 root.querySelector('[data-avatar-similar]').addEventListener('submit',async event=>{
  event.preventDefault();
  const file=event.currentTarget.elements.image.files[0];
  if(!file||file.size>5*1024*1024){feedback.textContent=localizedText('avatar.size');return;}
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)){feedback.textContent=localizedText('avatar.format');return;}
  try{
   const source=await createImageBitmap(file),canvas=document.createElement('canvas');canvas.width=canvas.height=512;
   const side=Math.min(source.width,source.height);
   if(side<128||source.width*source.height>32e6){source.close();throw Error(localizedText('avatar.invalid'));}
   canvas.getContext('2d').drawImage(source,(source.width-side)/2,(source.height-side)/2,side,side,0,0,512,512);
   source.close();
   const data=await write('avatar-review/similar',{image:canvas.toDataURL('image/png').split(',')[1]});
   list.innerHTML=data.items.map(item=>'<article class="ops-record avatar-review-row"><a href="'+imageUrl(item.id)+'" target="_blank" rel="noopener"><img src="'+imageUrl(item.id)+'" alt="" width="64" height="64"></a><div><bdi>'+esc(item.player.toUpperCase())+'</bdi><small>#'+esc(item.id)+'</small><small>'+localizedSpan('avatar.distance',{count:item.distance})+'</small></div><button type="button" data-avatar-history="'+esc(item.player)+'">'+localizedSpan('avatar.history')+'</button></article>').join('')||'<p>'+localizedSpan('avatar.empty')+'</p>';
  }catch(e){feedback.textContent=e.message;}
 });
 await reload();
}
async function networkMonitor(root,current){
 const language=()=>currentLanguage(),label=key=>localizedText('net210.'+key);
 const fmt=(value,opts={maximumFractionDigits:1})=>value===null||value===undefined?label('unavailable'):new Intl.NumberFormat(language(),opts).format(value);
 const milliseconds=value=>value===null?label('unavailable'):localizedText('net210.milliseconds',{n:fmt(value)});
 root.innerHTML='<h2>'+localizedSpan('net210.monitor')+'</h2><div class="ops-actions" data-network-span><button type="button" data-span="hour" aria-pressed="false">'+localizedSpan('net210.hour')+'</button><button type="button" data-span="day" aria-pressed="false">'+localizedSpan('net210.day')+'</button></div><div data-server-summary role="status"></div><canvas class="ops-chart" width="540" height="160" role="img" hidden></canvas><p class="ops-chart-key" hidden><span><i style="background:#70efd0"></i>'+localizedSpan('net210.mean')+'</span> <span><i style="background:#f5c670"></i>'+localizedSpan('net210.p95')+'</span></p>';
 const target=root.querySelector('[data-server-summary]'),chart=root.querySelector('canvas');
 const key=root.querySelector('.ops-chart-key');
 let serial=0;
 function chartSeries(series){
  const context=chart.getContext('2d'),w=chart.width,h=chart.height;
  chart.hidden=key.hidden=!series.some(v=>v.samples);
  if(chart.hidden)return;
  chart.setAttribute('aria-label',label('mean')+' / '+label('p95'));
  const limit=Math.max(10,...series.map(v=>v.p95||0)),start=55,end=w-16,floor=h-26;
  context.clearRect(0,0,w,h);
  context.font='11px system-ui';context.fillStyle='#b0c0d4';
  for(let i=0;i<=4;i++){
   const y=12+(floor-12)*i/4;
   context.strokeStyle='#2b455e';context.beginPath();context.moveTo(start,y);context.lineTo(end,y);context.stroke();
   context.fillText(fmt(limit*(1-i/4),{maximumFractionDigits:0}),4,y+4);
  }
  const time=new Intl.DateTimeFormat(language(),{hour:'2-digit',minute:'2-digit'});
  const interval=series.length-1;
  context.fillText(time.format(series[0].at),start,h-4);
  context.fillText(time.format(series.at(-1).at),end-56,h-4);
  for(const [field,color] of [['mean','#70efd0'],['p95','#f5c670']]){
   context.strokeStyle=color;context.lineWidth=2;
   let prev=null;
   series.forEach((v,i)=>{
    if(v[field]===null){prev=null;return;}
    const x=start+(end-start)*i/interval,y=floor-(floor-12)*v[field]/limit;
    context.fillStyle=color;context.fillRect(x-2,y-2,4,4);
    if(prev){context.beginPath();context.moveTo(...prev);context.lineTo(x,y);context.stroke();}
    prev=[x,y];
   });
  }
  context.lineWidth=1;
 }
 async function load(span){
  const stamp=++serial;
  root.querySelectorAll('[data-span]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.span===span)));
  try{
   const data=await query('network-metrics',{span});
   if(current!==epoch||stamp!==serial)return;
   const {counts,current:perf,provider}=data;
   const rows=[['onlineCount',fmt(counts.online)],['loggedIn',fmt(counts.loggedIn)],['streams',fmt(counts.streams)],
    ['mean',milliseconds(perf.mean)],['p95',milliseconds(perf.p95)],['database',milliseconds(perf.database)],
    ['errorRate',fmt(perf.errorRate,{style:'percent',maximumFractionDigits:1})],['samples',fmt(perf.samples)],
    ['queue',fmt(counts.queued)],['avatarPending',fmt(counts.avatarPending)],['anomalies',fmt(counts.transactions)],
    ...['cpu','memory','traffic','dbConnections','uptime','realtime'].map(k=>[k,fmt(provider[k])])];
   target.innerHTML='<p class="ops-network-state" data-level="'+esc(data.status)+'">'+localizedSpan('net210.'+data.status)+'</p>'+stats(rows.map(([name,value])=>[label(name),value]));
   chartSeries(data.series);
  }catch(e){if(current===epoch&&stamp===serial)target.textContent=e.message;}
 }
 root.querySelector('[data-network-span]').addEventListener('click',e=>{const span=e.target.closest('[data-span]')?.dataset.span;if(span)void load(span);});
 await load('hour');
}
async function render(){
 if(!grant)return;
 if(dialog.open)dialog.close();
 clearTimeout(playerSearchTimer);
 const current=++epoch;view=pathView();setNav();if(smallScreen.matches)collapse(true);nextPage=null;caseData=null;focusUser=null;latestRows.clear();
 formState={filter:view.id==='bans'?'banned':view.id==='mutes'?'muted':'all',player:new URLSearchParams(location.search).get('player')||''};
 mountedTools?.unmountTools();unmountTrial?.();unmountTrial=null;tools.hidden=true;main.scrollTop=0;
 try{
  if(view.id==='arena'){await arenaAdmin(panel(view.title),{signal:()=>current===epoch,editable:permitted('config'),notify:say});}
  else if(view.id==='server'){await networkMonitor(panel(view.title),current);}
  else if(['overview','performance'].includes(view.id)){
   const shortcuts=[['announcements','announce','发布公告'],['mail','mail','发送邮件'],['players','players','搜索玩家'],['reports','reports','处理举报']];
   const root=panel(view.title,(view.id==='overview'?'<div class="ops-actions ops-shortcuts">'+shortcuts.filter(r=>permitted(r[1])).map(([id,,title])=>btn(title,'route',id)).join('')+'</div>':'')+'<p data-loading>读取服务器数据…</p>');
   const data=await query('overview',{},20000);
   if(current!==epoch)return;
   setPending(data.pending);
   $('[data-loading]',root).outerHTML=stats([['注册玩家',data.players],['在线玩家',data.online],['待处理举报',data.pending],['禁言账户',data.muted],['封禁账户',data.banned],['服务器状态','可用']]);
   if(view.id==='overview')void overviewRows(root,current);
   else{
    root.insertAdjacentHTML('beforeend',btn('刷新服务器状态','reload'));
    const pre=document.createElement('pre');pre.className='diagnostic';root.append(pre);
    installDiagnostic(pre,()=>['在线账户 '+data.online]);
    const start=performance.now();
    const [metrics,errors]=await Promise.all([query('metrics'),query('server-errors',{},15000)]);
    if(current===epoch)root.insertAdjacentHTML('beforeend',stats([['诊断往返',Math.round(performance.now()-start)+' ms'],['邮件总数',metrics.mails],['公开构筑',metrics.builds],['核验成绩',metrics.verified]])+'<h3>最近服务器错误</h3>'+
     (errors.items.length?'<ul>'+errors.items.map(x=>'<li>'+date(x.created)+' · HTTP '+x.status+' · '+esc(x.route)+'</li>').join('')+'</ul>':'<p>近 7 天暂无已记录错误。</p>'));
   }
  }else if(['players','bans','mutes'].includes(view.id)){
   if(view.id==='players'&&view.detail){panel('玩家详情','<p>正在载入玩家资料…</p>');await details(view.detail,current);}
   else{
    const options=[['all','全部玩家'],['online','在线玩家'],['offline','离线玩家'],['muted','被禁言玩家'],['banned','被封禁玩家'],['new','最近注册']];
    panel(view.title,'<form class="ops-filter" data-form="players"><input type="search" name="q" maxlength="24" placeholder="名称或 UID" aria-label="名称或 UID" autocomplete="off"><select name="filter" aria-label="玩家状态">'+options.map(([k,v])=>'<option value="'+k+'" '+(k===formState.filter?'selected':'')+'>'+v+'</option>').join('')+'</select></form><div class="ops-row ops-table-heading"><b>玩家</b><b>通关进度</b><b>账户状态</b><b>快捷操作</b></div><div class="ops-rows" data-list><p role="status">正在载入玩家…</p></div><button type="button" class="ops-next" data-task="more" hidden>下一页</button>'+(permitted('penalty')?'<details class="ops-subsection" '+(view.id==='bans'?'open':'')+' data-ban-appeals><summary>'+localizedSpan('ops.players.appeals')+'</summary><div data-appeals></div></details>':''));
    const appealsPanel=$('[data-ban-appeals]');
    if(appealsPanel)appealsPanel.addEventListener('toggle',()=>{
     if(appealsPanel.open)void appeals(epoch).catch(error=>say(error.message));
    });
    await Promise.all([players(current),...(appealsPanel?.open?[appeals(current)]:[])]);
   }
  }else if(view.id==='avatar-reviews'){
   await avatarReviews(current);
  }else if(view.id==='reports'){
   panel(view.title,'<div class="ops-split"><section><div class="ops-filter">'+Object.entries(stateText).map(([k,v])=>btn(v,'case-filter',k)).join('')+btn('刷新','refresh-cases')+'</div><div class="ops-rows" data-list><p role="status">正在读取举报队列…</p></div><button type="button" class="ops-next" data-task="more" hidden>下一页</button></section><aside class="ops-case-detail" data-case-detail hidden></aside></div><details class="ops-subsection" data-extra-reviews><summary>禁言申诉</summary><div data-extra-data></div></details>');
   registerExtras();
   $('[data-task="case-filter"][data-id="pending"]').setAttribute('aria-pressed','true');
   await Promise.all([cases(current),...(view.detail?[selectCase(Number(view.detail))]:[])]);
  }else if(view.id==='messages'){
   panel(view.title,(view.detail?btn('返回聊天记录','messages'):'<form class="ops-filter" data-form="messages"><input name="q" aria-label="搜索消息" placeholder="搜索世界消息"><input name="player" value="'+esc(formState.player)+'" aria-label="玩家 UID" placeholder="玩家 UID"><button type="submit">搜索</button></form>')+'<div data-list><p>正在读取世界消息…</p></div><button type="button" class="ops-next" data-task="more" hidden>下一页</button>');
   await world(current);
  }else if(view.id==='trial'){
   unmountTrial=trialAdmin(panel(view.title),{grant,query,write,confirm:confirmAction,alive:()=>current===epoch,esc});
  }else if(editors[view.id]){
   const root=panel(view.title);
   editors[view.id](root,{viewer:grant.viewer,grant,esc,date,query,write,confirm:confirmAction,detail:view.detail,alive:()=>current===epoch,
    invalidate:key=>clearReadCache('official/'+key)});
  }else{
   const root=panel(view.title,'<p data-loading>正在加载运营工具…</p>');
   const mod=await (toolModule??=import('../../moderation.js'));
   if(current!==epoch)return;
   $('[data-loading]',root).replaceWith(tools);tools.hidden=false;
   mountedTools=mod;mod.mountTools(grant,toolTitles[view.id]||[],{confirm:confirmAction,query:new URLSearchParams(location.search).get('owner')||''});
  }
 }catch(error){if(current===epoch)panel(view.title,'<p class="ops-danger">'+esc(error.message)+'</p>'+btn('重试','reload'));}
}
function openOperation(task,id){
 if(dialog.open)return;
 const current=epoch;
 const isCase=task.startsWith('case-')||task.endsWith('-case'),action=task.startsWith('case-')?task.slice(5):isCase?'none':task;
 const states={'review-case':'reviewing','dismiss-case':'dismissed','resolve-case':'resolved'};
 const [reference,owner]=task==='delete-world'?id.split(':'):[null,id];
 if(isCase&&!caseData)return;
 const p=latestRows.get(isCase?caseData.target:owner);
 const labels={warn:'发送官方警告',ban:'封禁账户',mute:'禁言',unban:'解除封禁',unmute:'解除禁言','delete-world':'删除违规消息','delete-content':'删除违规消息','hide-build':'下架违规构筑','review-case':'标记处理中','dismiss-case':'驳回举报','resolve-case':'完成举报','appeal-yes':'批准申诉','appeal-no':'维持封禁'};
 const needsDuration=['ban','mute'].includes(action);
 const duration=action==='ban'?[[10,'10 分钟'],[60,'1 小时'],[1440,'24 小时'],[4320,'3 天'],[10080,'7 天'],[43200,'30 天'],['custom','自定义'],['permanent','永久封禁']]:
  [[1,'1 分钟'],[10,'10 分钟'],[60,'1 小时'],[1440,'24 小时'],[10080,'7 天'],[43200,'30 天'],['custom','自定义']];
 const title=labels[task]||labels[action];
 const detail=caseData;
 let operationForm;
 const apply=async({duration,minutes,reason,reasonCode}={})=>{
   const permanent=duration==='permanent';
   const time=needsDuration&&!permanent?{minutes:Number(duration==='custom'?minutes:duration)}:{};
   const parameters={reason,reasonCode,...time,...(permanent?{permanent:true}:{})};
   let response;
   if(isCase)response=await write('case-update',{id:Number(id),revision:detail.revision,state:states[task]||'resolved',action,...parameters});
   else if(task.startsWith('appeal-'))response=await write('ban-appeal',{id:Number(id),accept:task==='appeal-yes',...parameters});
   else if(task==='delete-world')response=await write(task,{id:Number(reference),...parameters});
   else response=await write(task,{player:id,...parameters});
   const affected=isCase?['cases','case','overview','players','player','world','works']:task.startsWith('appeal-')?['ban-appeals','players','player','overview']:
    task==='delete-world'?['world','world-message']:['players','player','overview'];
   for(const key of affected)clearReadCache('official/'+key);
   if(current!==epoch)return;
   if(operationForm&&dialog.open&&dialog.contains(operationForm))dialog.close();
   say('处理结果已由服务器保存。');
   if(isCase){
    setPending(response.pending);
    const row=$('[data-case-row="'+Number(id)+'"]');
    if(row&&response.state!==(formState.state||'pending'))row.remove();
    const list=$('[data-list]');if(list&&!list.childElementCount)list.innerHTML='<p class="ops-muted">该分类暂无举报。</p>';
    if(caseData===detail)await selectCase(Number(id));return;
   }
   if(task.startsWith('appeal-')){await appeals(epoch);return;}
   if(task==='delete-world'){
    const row=$('[data-world-row="'+Number(reference)+'"]');
    if(row){$('.ops-evidence',row).textContent='已移除的记录';$('[data-task="delete-world"]',row)?.remove();}
    return;
   }
   if(view.id==='players'&&view.detail){await details(view.detail,epoch);return;}
   const row=$('[data-player-row="'+id+'"]');
   if(row&&p){
    if(task==='ban'){p.ban_id=1;p.ban_end=response.expires;p.online=false;}
    if(task==='unban')p.ban_id=null;
    if(task==='mute'){p.mute_id=1;p.mute_until=response.until;}
    if(task==='unmute')p.mute_id=null;
    if((view.id==='bans'||formState.filter==='banned')&&!p.ban_id||(view.id==='mutes'||formState.filter==='muted')&&!p.mute_id)row.remove();
    else row.outerHTML=playerLine(p);
   }
 };
 if(isCase&&action==='none'){
  if(detail.submitting)return;
  detail.submitting=true;
  say(localizedText('ops.state.pending'));
  void apply().catch(error=>say(error.message)).finally(()=>{detail.submitting=false;});
  return;
 }
 const remark=localizedSpan('ops.note.optional');
 const reasons=['conduct','cheating','spam','other'];
 dialog.innerHTML='<section class="ops-modal"><header><h2 id="ops-dialog-title">'+title+'</h2>'+btn('×','close-dialog')+'</header><form>'+
  (p?'<div class="ops-portrait">'+avatar(p)+'<div><b data-user-text dir="auto">'+esc(p.name)+'</b><small class="ops-uid">'+esc(p.id)+'</small></div></div>':'')+
  (needsDuration?'<label>处理时长<select name="duration">'+duration.map(([key,label])=>'<option value="'+key+'">'+label+'</option>').join('')+'</select></label>'+
   '<label data-custom hidden>自定义（分钟）<input name="minutes" type="number" min="1" max="'+(action==='ban'?525600:43200)+'"></label>'+
   '<fieldset class="ops-presets"><legend>'+localizedSpan('ops.reason.optional')+'</legend>'+reasons.map(code=>
    '<label><input type="radio" name="reasonCode" value="'+code+'">'+localizedSpan('ops.reason.'+code)+'</label>').join('')+'</fieldset>':'')+
  '<details class="ops-note"><summary>'+remark+'</summary><textarea name="reason" maxlength="240" rows="2" aria-label="'+esc(localizedText('ops.note.optional'))+'"></textarea></details>'+
  '<p class="ops-danger-text" role="alert" hidden></p><div class="ops-actions">'+btn('取消','close-dialog')+
  '<button type="submit" class="'+(['ban','delete-content','delete-world','hide-build'].includes(action)?'ops-danger':'ops-primary')+'"></button></div></form></section>';
 const form=$('form',dialog),button=$('[type=submit]',form),errorBox=$('[role=alert]',form);
 operationForm=form;
 function durationState(){
  const value=form.elements.duration?.value;
  if(needsDuration){
   $('[data-custom]',form).hidden=value!=='custom';
   form.elements.minutes.required=value==='custom';
   form.elements.minutes.disabled=value!=='custom';
  }
  button.textContent=value==='permanent'?'确认永久封禁':localizedText('ops.action.confirm');
 }
 durationState();
 if(needsDuration)form.elements.duration.onchange=durationState;
 form.onsubmit=async event=>{
  event.preventDefault();
  if(button.disabled)return;
  button.disabled=true;button.textContent=localizedText('ops.state.pending');errorBox.hidden=true;
  try{await apply(Object.fromEntries(new FormData(form)));}
  catch(error){errorBox.textContent=error.message;errorBox.hidden=false;}
  finally{button.disabled=false;durationState();}
 };
 dialog.showModal();
}
async function openGrant(uid){
 if(dialog.open)return;
 const current=epoch;
 dialog.innerHTML='<section class="ops-modal"><header><h2 id="ops-dialog-title">'+localizedSpan('ops.asset.grant')+'</h2>'+btn('×','close-dialog')+'</header>'+
  '<div class="ops-modal-content" data-grant-body><p role="status">'+localizedSpan('ops.state.loading')+'</p></div></section>';
 dialog.showModal();
 const root=$('[data-grant-body]',dialog);
 const valid=()=>current===epoch&&dialog.open&&root.isConnected;
 const load=async()=>{
  root.innerHTML='<p role="status">'+localizedSpan('ops.state.loading')+'</p>';
  try{
   const {player}=await query('player',{q:uid});
   if(!valid())return;
   root.replaceChildren();
   assetForm(root,{esc,query,write,player,grantOnly:true,invalidate:key=>clearReadCache('official/'+key),alive:valid,
    onSaved:()=>{say(localizedText('ops.asset.saved'));dialog.close();if(view.id==='players'&&view.detail)void details(view.detail,current).catch(error=>say(error.message));}});
  }catch(error){
   if(valid()){
    root.innerHTML='<p role="alert" class="ops-danger-text">'+esc(error.message)+'</p><button type="button" data-grant-retry>'+localizedSpan('ops.action.retry')+'</button>';
    $('[data-grant-retry]',root).onclick=load;
   }
  }
 };
 await load();
}

document.addEventListener('click',e=>{
 const control=e.target.closest('[data-task]');if(!control||!grant)return;
 const {task,id}=control.dataset;
 if(task==='close-dialog'){dialog.close();return;}
 if(task==='reload'){void render();return;}
 if(['players','reports','messages'].includes(task)){void go('/admin/'+task);return;}
 if(task==='route'){void go('/admin/'+id);return;}
 if(task==='player'||task==='player-reports'||task==='player-penalties'){
  const tab=task==='player-reports'?'?tab=reports':task==='player-penalties'?'?tab=penalties':'';
  void go('/admin/players/'+id+tab);return;
 }
 if(task==='player-mail'||task==='player-assets'){void go('/admin/'+task.slice(7)+'/'+id);return;}
 if(task==='player-grant'){void openGrant(id);return;}
 if(task==='player-builds'){void go('/admin/builds?owner='+id);return;}
 if(task==='close-case'){
  caseData=null;selectionToken++;history.replaceState({},'','/admin/reports');$('[data-case-detail]').hidden=true;return;
 }
 if(task==='case'){void go('/admin/reports/'+id);return;}
 if(task==='player-history'){void go('/admin/messages?player='+id);return;}
 if(task==='refresh-cases'){
  clearReadCache('official/cases');void cases(epoch).catch(error=>say(error.message));return;
 }
 if(task==='case-filter'){
  formState.state=id;nextPage=null;
  for(const button of main.querySelectorAll('[data-task="case-filter"]'))button.setAttribute('aria-pressed',button===control);
  void cases(epoch).catch(error=>say(error.message));return;
 }
 if(task==='more'){
  control.disabled=true;
  const load=view.id==='reports'?cases:view.id==='messages'?world:players;
  void load(epoch,true).catch(error=>say(error.message)).finally(()=>control.disabled=false);return;
 }
 openOperation(task,id);
});
function search(form){
 clearTimeout(playerSearchTimer);
 const type=form.dataset.form;
 formState=Object.fromEntries(new FormData(form));nextPage=null;
 const load=type==='players'?players:world;
 const current=epoch,token=++searchToken,list=$('[data-list]');
 list.setAttribute('aria-busy','true');
 void load(current).catch(error=>{if(current===epoch&&token===searchToken)say(error.message);}).finally(()=>{
  if(current===epoch&&token===searchToken)list.removeAttribute('aria-busy');
 });
}
main.addEventListener('submit',event=>{
 if(!event.target.dataset.form)return;
 event.preventDefault();search(event.target);
});
main.addEventListener('keydown',event=>{
 const form=event.target.closest('[data-form="players"]');
 if(form&&event.key==='Enter'&&!event.isComposing){event.preventDefault();search(form);}
});
main.addEventListener('input',event=>{
 const form=event.target.closest('[data-form="players"]');
 if(!form||event.target.name!=='q'||event.isComposing)return;
 clearTimeout(playerSearchTimer);playerSearchTimer=setTimeout(()=>{if(form.isConnected)search(form);},260);
});
main.addEventListener('change',event=>{
 const form=event.target.closest('[data-form="players"]');
 if(form&&event.target.name==='filter')search(form);
});

function updateConnection(){
 server.classList.toggle('is-offline',!navigator.onLine);
 server.textContent=localizedText(navigator.onLine?'ops.state.online':'ops.state.offline');
}
function accountControls(){
 const account=$('#ops-account'),menu=$('.ops-account-menu');
 const picker=document.createElement('select');
 const label=document.createElement('label');
 label.innerHTML=localizedSpan('ops.header.language');
 const auto=new Option(localizedText('settings.languageAuto'),'auto');
 auto.dataset.i18n='settings.languageAuto';
 picker.add(auto);
 for(const [code,name] of Object.entries(languages)){
  const option=new Option(name,code);option.lang=code;option.dataset.userText='';picker.add(option);
 }
 const preferred=()=>languagePreference(grant.language);
 picker.value=preferred();
 label.append(picker);menu.replaceChildren(label);
 picker.onchange=async()=>{
  const previous=preferred(),next=picker.value;
  picker.disabled=true;
  try{
   if(!await setLanguage(next))return;
   const result=await saveSettings({language:next});
   grant.language=result.save.settings.language;
  }catch(error){
   await setLanguage(previous).catch(()=>{});
   say(error.message);
  }finally{picker.value=preferred();picker.disabled=false;}
 };
 account.addEventListener('focusout',event=>{if(event.relatedTarget&&!account.contains(event.relatedTarget))account.open=false;});
}
try{
 grant=await query('access',{},10000);
 const language=setLanguage(languagePreference(grant.language)).catch(()=>false);
 $('#ops-viewer').innerHTML=avatar(grant.viewer)+'<span data-user-text dir="auto">'+esc(grant.viewer.name)+'</span>'+
  (grant.role==='owner'?officialBadge():localizedSpan('ops.header.authorized'));
 document.addEventListener('rw-language',()=>{setNav(true);updateConnection();});
 for(const type of ['online','offline'])window.addEventListener(type,updateConnection);
 await language;
 updateConnection();accountControls();await render();
}catch(error){
 void setLanguage(languagePreference()).catch(()=>{});
 server.textContent='管理会话不可用';
 panel('无法进入管理中心','<p>'+esc(error.message)+'</p><a href="/">返回游戏</a>');
}
