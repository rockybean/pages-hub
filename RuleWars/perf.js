const metrics={api:[],frames:[],press:[],errors:[]};
const record=(list,value)=>{list.push(value);if(list.length>120)list.shift();};
export function apiTiming(path,start,headers,status){
 record(metrics.api,{path:path.split('?')[0],ms:performance.now()-start,status,server:headers?.get('Server-Timing')||''});
}
let feedbackActive=false;
function controlSound(target){
 const key=target.dataset.action||target.dataset.gallery||target.dataset.social||target.dataset.account;
 if(target.dataset.sfx)return target.dataset.sfx;
 if(target.matches('[type=submit]')||['commit','start-combat','exit-run','claim'].includes(key))return 'station-confirm';
 if(key?.includes('cancel'))return 'station-cancel';
 if(['back','profile-back','leave-levels'].includes(key))return 'station-back';
 if(['tab','grade','filter','setting-tab'].includes(key))return 'tab';
 if(key==='close'||key==='reveal-close')return 'close';
 return 'click';
}
export function initFeedback({unlock,sfx}){
 if(feedbackActive)return;
 feedbackActive=true;
 let pressed=null,id=null;
 const release=()=>{pressed?.classList.remove('pixel-pressed');pressed=null;id=null;};
 document.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0)return;
  const target=e.target.closest('button:not(:disabled):not([aria-disabled="true"])');
  if(!target||target.matches('[data-drag],[data-adjust]'))return;
  release();pressed=target;id=e.pointerId;target.classList.add('pixel-pressed');
  if(e.isTrusted){const started=e.timeStamp;requestAnimationFrame(()=>record(metrics.press,performance.now()-started));}
  if(e.isTrusted){unlock();sfx(controlSound(target));}
 },true);
 for(const event of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(event,e=>{if(e.pointerId===id)release();},true);
 window.addEventListener('blur',release);
}
export function installDiagnostic(target,counts){
 let frame,last;
 const stop=()=>{cancelAnimationFrame(frame);last=0;};
 const show=(now)=>{
  if(!target.isConnected){stop();return;}
  if(last)record(metrics.frames,now-last);
  last=now;frame=requestAnimationFrame(show);
 };
 const error=e=>record(metrics.errors,(e.error?.name||'前端错误')+' · '+(e.filename||'').split('/').pop());
 window.addEventListener('error',error);
 frame=requestAnimationFrame(show);
 const readings=()=>{
  if(!target.isConnected){clearInterval(interval);window.removeEventListener('error',error);return;}
  const avg=metrics.frames.reduce((a,b)=>a+b,0)/Math.max(1,metrics.frames.length),slow=Math.max(0,...metrics.frames);
  const resources=performance.getEntriesByType('resource'),api=metrics.api.at(-1);
  const clicks=[...metrics.press].sort((a,b)=>a-b),images=resources.filter(entry=>entry.initiatorType==='img');
  target.textContent=[
   'FPS '+(avg?Math.round(1000/avg):'—')+' · 平均 '+avg.toFixed(1)+' ms · 最慢 '+slow.toFixed(1)+' ms',
   api?'最近 API '+api.path+' · '+api.ms.toFixed(1)+' ms · '+api.status+' · '+(api.server||'暂无服务端计时'):'暂无 API 采样',
   '按压反馈中位数 '+(clicks.length?clicks[Math.floor(clicks.length/2)].toFixed(1)+' ms · '+clicks.length+' 次':'暂无采样'),
   '图片 '+images.length+' 项 · 最慢 '+Math.max(0,...images.map(x=>x.duration)).toFixed(1)+' ms',
   ...counts(),...metrics.errors.slice(-4)
  ].join('\n');
 };
 const interval=setInterval(readings,500);readings();
}
