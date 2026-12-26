import {currentLanguage,number} from './i18n.js';
import {api,logout,serverNow} from './account-service.js';
export function showBan(root,ban,onLogout){
 root.querySelector('.ban-notice')?.remove();
 const view=document.createElement('section');
 view.className='panel ban-notice';
 view.innerHTML='<header><img src="/RuleWars/assets/social/official-evidence.png" alt=""><h1>你的账户已被封禁</h1></header><dl><dt>处理原因</dt><dd data-reason data-user-text dir="auto"></dd><dt>开始时间</dt><dd data-start></dd><dt>结束时间</dt><dd data-end></dd><dt>剩余时间</dt><dd data-left></dd></dl><details><summary>提交申诉</summary><form><textarea maxlength="500" required aria-label="申诉说明"></textarea><button type="submit">提交申诉</button></form></details><p role="status"></p><button type="button" class="danger" data-ban-logout>退出登录</button>';
 const get=s=>view.querySelector(s),date=value=>new Date(value).toLocaleString(currentLanguage());
 get('[data-reason]').textContent=ban.reason;
 get('[data-start]').textContent=date(ban.created);
 get('[data-end]').textContent=ban.expires===null?'永久封禁':date(ban.expires);
 const update=()=>{
  if(!view.isConnected)return;
  const seconds=Math.max(0,Math.ceil((ban.expires-serverNow())/1000)),mins=Math.ceil(seconds/60);
  const minute=number(mins%60,{style:'unit',unit:'minute',unitDisplay:'long'});
  const hour=number(Math.floor(mins/60),{style:'unit',unit:'hour',unitDisplay:'long'});
  get('[data-left]').textContent=ban.expires===null?'永久封禁':seconds<=0?'期限已到，请重新登录':
   mins>=60?new Intl.ListFormat(currentLanguage(),{type:'unit',style:'short'}).format([hour,minute]):minute;
  if(ban.expires!==null&&seconds>0)setTimeout(update,Math.min(30000,seconds*1000));
 };
 root.replaceChildren(view);update();
 get('form').onsubmit=async e=>{
  e.preventDefault();const button=get('[type=submit]');button.disabled=true;
  try{const data=await api('access/appeal',{detail:get('textarea').value},{quiet:true});get('[role=status]').textContent=data.existing?'该封禁已有一条申诉记录。':'申诉已提交。';}
  catch(error){get('[role=status]').textContent=error.message;}finally{button.disabled=false;}
 };
 get('[data-ban-logout]').onclick=async()=>{
  try{await logout();onLogout();}catch(error){get('[role=status]').textContent=error.message;}
 };
}
