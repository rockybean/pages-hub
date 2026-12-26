import {localizedText as t,localizedSpan as L,number} from './i18n.js';
import {advanced,operators,defaults,sockets,inputs,output,heads} from './logic.js';
import {entityName} from './game-text.js';
import {getSellPrice} from './run-data.js';
import {repairCost} from './trial-data.js';
import {sfx} from './audio.js';
const esc=s=>String(s).replace(/[&<>"']/g,x=>'&#'+x.codePointAt(0)+';');
export const logicClass=id=>advanced[id]?' logic-tile logic-'+(output(id)||advanced[id].group):'';
const tag=id=>L('logic.'+id);
export function logicControls(n,id,state){
 if(!advanced[id])return '';
 const pick=(field,opts,current)=>'<select data-logic="'+field+'">'+(n.rebind&&field!=='op'?'<option selected disabled>'+esc(t('logic.invalid'))+'</option>':'')+opts.map(([k,label])=>'<option value="'+esc(k)+'" '+(k===current?'selected':'')+'>'+esc(label)+'</option>').join('')+'</select>';
 const op=operators[id];
 const parts=state.build.filter(b=>b.id!=='core').map(b=>[b.uid,entityName('block',b.id)+' ['+b.x+','+b.y+']']);
 let html=n.rebind?'<p class="logic-alert">'+tag('invalid')+'</p>':'';
 if(id==='below')html+=pick('subject',[['self',t('logic.self')],['enemy',t('logic.enemy')],...parts],n.subject)+'<input type="number" data-logic="threshold" min="1" max="99" value="'+n.threshold+'">%';
 if(id==='kill')html+=pick('binding',[['all',t('logic.all')],...parts],n.binding);
 if(op)html+=pick('op',op.map(k=>[k,/^[a-z]/.test(k)?t('logic.'+k):k]),n.op??op[0]);
 if(advanced[id].group==='variable')html+='<label>'+tag('variable')+'<input maxlength="24" translate="no" data-logic="variable" value="'+esc(n.variable??'A')+'"></label>';
 for(const [i,v] of (n.values||defaults[id]||[]).entries()){
  const k=sockets[i];
  const [low,high,step]=({sleep:[.1,10,.1],loop:[1,8,1],gate:[.5,30,.1],nearby:[2,20,1]})[id]||[-1e6,1e6,'any'];
  html+='<label>'+k.toUpperCase()+(id==='sleep'||id==='gate'?' · '+t('time.seconds',{n:v}):'')+'<input type="number" min="'+low+'" max="'+high+'" step="'+step+'" data-logic="'+i+'" value="'+v+'" '+(n[k]?.length?'disabled':'')+'></label>';
 }
 return '<div class="logic-controls">'+html+'</div>';
}
export function slotType(state,parent,key){
 if(!sockets.includes(key))return '';
 return inputs(state.owned[parent]?.id)[sockets.indexOf(key)]||'-';
}
export function logicSummary(n,id){
 const symbol=n.op||operators[id]?.[0]||'';
 const value=advanced[id]?.group==='variable'?n.variable??'A':symbol&&!/^[a-z]/.test(symbol)?symbol:'';
 return value?'<b data-user-text translate="no">'+esc(value)+'</b>':'';
}
export function sellDialog(state,preselect,refresh,notify){
 const d=document.createElement('dialog'),items=state.availableParts().filter(b=>b.paid&&b.hp!==0);
 if(!items.length){notify(t('logic.noSale'),true);return;}
 d.className='salvage';d.innerHTML='<header><strong>'+tag('sale')+'</strong><button class="close">×</button></header><section></section><aside></aside><footer><span></span><button class="primary">'+tag('sell')+'</button></footer>';
 document.body.append(d);
 const list=d.querySelector('section'),confirm=d.querySelector('.primary'),out=d.querySelector('footer span'),note=d.querySelector('aside');
 const label=b=>esc(entityName('block',b.id))+' · '+(state.build.includes(b)?'['+b.x+', '+b.y+']':'#'+b.uid.slice(5));
 const marked=new Set();
 for(const b of items){
  const cost=state.level.trial?repairCost(b,'all'):0;
  const button=document.createElement('button');
  button.disabled=!!cost;button.innerHTML='<img src="/RuleWars/assets/rebirth/blocks/'+b.id+'.png" alt=""><span>'+label(b)+'</span><b>'+number(b.paid)+' → +'+number(getSellPrice(b.paid))+'</b>'+(cost?'<small>'+tag('repair')+' −'+number(cost)+'</small>':'');
  button.dataset.item=b.uid;list.append(button);
  if(cost){
   const fix=document.createElement('button');
   fix.className='sale-fix';fix.disabled=cost>state.points;
   fix.innerHTML=tag('repair')+' −'+number(cost);
   fix.onclick=()=>{if(!state.repair('all',[b.uid]))return notify(t('trial.error.preparation'),true);sfx('trialRepair');d.close();refresh();sellDialog(state,b.uid,refresh,notify);};
   button.after(fix);
  }
  button.onclick=()=>{if(!marked.delete(b.uid))marked.add(b.uid);update();};
  if(b.uid===preselect&&!cost)marked.add(b.uid);
 }
 function update(){
  const quote=state.quoteSale([...marked]);
  [...list.querySelectorAll("[data-item]")].forEach((node,i)=>{node.setAttribute('aria-pressed',marked.has(items[i].uid));node.classList.toggle('loose',!!quote?.loose.includes(items[i]));});
  out.innerHTML=tag('sale')+' × '+number(marked.size)+'　+'+number(quote?.refund||0)+' '+L('glossary.points');
  note.innerHTML=quote?.loose.length?tag('returned')+' · '+quote.loose.map(label).join(' / '):'';
  confirm.disabled=!quote||!!quote.repair;
 }
 d.querySelector('.close').onclick=()=>d.close();d.onclose=()=>d.remove();
 confirm.onclick=()=>{
  const ids=[...marked],q=state.quoteSale(ids);if(!q||!state.sell(ids)){notify(t('logic.noSale'),true);return;}
  confirm.disabled=true;const a=confirm.getBoundingClientRect();d.close();refresh();sfx('reclaim');
  const b=document.querySelector('#field-points')?.getBoundingClientRect();if(!b)return;
  for(let i=0;i<9;i++){
   const p=document.createElement('i');p.className='sale-particle';document.body.append(p);
   if(!i)p.textContent='+'+number(q.refund);
   const path=(x,y)=>'translate('+x+'px,'+y+'px)';
   p.animate([{transform:path(a.x,a.y)},{transform:path(a.x+Math.sin(i*7)*38,a.y-38+i*8),offset:.35},{transform:path(b.x,b.y),opacity:.15}],{duration:380+i*7}).onfinish=()=>p.remove();
  }
 };
 update();d.showModal();
 if(preselect)list.querySelectorAll("[data-item]")[items.findIndex(b=>b.uid===preselect)]?.scrollIntoView({block:'nearest'});
}
