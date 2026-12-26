import {api} from '../../account-service.js';
import {localizedSpan,localizedText,localizedUserText,number,currentLanguage} from '../../i18n.js';
import {arenaMaps,rankLabel,rankTiers} from '../../competitive.js';

const h=(k)=>localizedSpan('competition.'+k);
const n=value=>number(value??0,{maximumFractionDigits:1});
const moment=value=>new Date(value).toLocaleString(currentLanguage());
const field=(name,label,value,min,max)=>'<label>'+label+'<input name="'+name+'" type="number" min="'+min+'" max="'+max+'" value="'+value+'" required></label>';
const name=p=>localizedUserText(p??'');
const format=ms=>ms===null?localizedSpan('net210.unavailable'):localizedSpan('net210.milliseconds',{n:n(ms)});
export async function arenaAdmin(root,{signal,editable,notify}){
 const load=async(q='')=>api('arena/admin?'+new URLSearchParams({q}),undefined,{quiet:true});
 async function render(search=''){
  const data=await load(search);
  if(!signal())return;
  const {control:c,counts,reports,rooms,ranks}=data;
  const metrics=[['matchmaking',n(counts.queue)],['lobby',n(counts.rooms)],['human',n(counts.humans)],['system',n(counts.ai)],
   ['void',n(counts.faults)],['reward',n(counts.coins)]];
  root.innerHTML='<h2>'+h('admin')+'</h2><div class="ops-grid">'+metrics.map(([key,value])=>'<article class="ops-stat"><b>'+h(key)+'</b><strong>'+value+'</strong></article>').join('')+
   '<article class="ops-stat"><b>'+localizedSpan('net210.rtt')+'</b><strong>'+format(counts.rtt)+'</strong></article><article class="ops-stat"><b>'+h('searching')+'</b><strong>'+format(counts.averageWait)+'</strong></article></div>'+
   (editable?'<details><summary>'+h('control')+'</summary><form data-arena-control class="ops-form"><label><input name="closed" type="checkbox" '+(c.closed?'checked':'')+'>'+h('closed')+'</label><label><input name="ai" type="checkbox" '+(c.ai?'checked':'')+'>'+h('system')+'</label>'+
   field('casual',h('casual')+' · '+h('seconds'),c.casual/1000,5,120)+field('ranked',h('ranked')+' · '+h('seconds'),c.ranked/1000,5,120)+field('difficulty',h('maxDifficulty'),c.difficulty,1,7)+
   rankTiers.map(([key],i)=>field('tier'+i,h(key),JSON.parse(c.tiers)[i],1,7)).join('')+'<button type="submit">'+h('save')+'</button></form></details>':'')+
   '<p><a href="/admin/announcements">'+localizedSpan('ops.nav.announcements')+'</a></p><h3>'+h('history')+'</h3><form data-arena-search class="ops-filter"><input name="q" type="search" maxlength="48" aria-label="'+localizedText('competition.name')+'"><button>'+h('searching')+'</button></form>'+
   (rooms.map(room=>{
    const r=JSON.parse(room.result);
    return '<details><summary>'+name(room.id)+' · '+h(room.mode)+' · '+h(arenaMaps[room.map].id)+' · '+moment(room.closed)+'</summary><div>'+name(room.first)+' · '+(room.second?name(room.second):h('system'))+' · '+n(r.seconds)+'</div><pre data-arena-match=""></pre></details>';
   }).join('')||'<p>'+h('empty')+'</p>')+
   '<h3>'+h('report')+'</h3>'+(reports.map(q=>'<details><summary>'+h(q.category)+' · '+name(q.name)+' · '+name(q.match_id)+'</summary><p>'+name(q.detail)+'</p></details>').join('')||'<p>'+h('empty')+'</p>')+
   '<h3>'+h('board')+'</h3><ul>'+ranks.map(row=>'<li>'+h(rankLabel({step:row.step}).key)+' · '+n(row.amount)+'</li>').join('')+'</ul>';
  root.querySelectorAll('pre[data-arena-match]').forEach((node,i)=>{
   const {draft_a,draft_b,result}=rooms[i];node.textContent=JSON.stringify({result:JSON.parse(result),blue:JSON.parse(draft_a),red:JSON.parse(draft_b)},null,2);
  });
  root.querySelector('[data-arena-search] input').value=search;
  root.querySelector('[data-arena-search]').onsubmit=e=>{e.preventDefault();void render(new FormData(e.currentTarget).get('q')).catch(x=>notify(x.message));};
  const controls=root.querySelector('[data-arena-control]');
  if(controls)controls.onsubmit=async e=>{
   e.preventDefault();
   const form=new FormData(controls);
   try{
    await api('arena/admin',{closed:form.has('closed'),ai:form.has('ai'),casual:Number(form.get('casual'))*1000,ranked:Number(form.get('ranked'))*1000,
     difficulty:Number(form.get('difficulty')),tiers:Array.from({length:7},(_,i)=>Number(form.get('tier'+i)))},{quiet:true});
    await render(search);
   }catch(error){notify(error.message);}
  };
 }
 await render();
}
