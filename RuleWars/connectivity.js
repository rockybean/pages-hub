import {api,lastSuccessfulSync,signalSync} from './account-service.js';
import {currentLanguage,localizedText,number} from './i18n.js';
import {sfx} from './audio.js';

const reconnectDelays=[1000,2000,4000,8000,15000,30000];
export const median=values=>{
 const sorted=[...values].sort((a,b)=>a-b),i=Math.floor(sorted.length/2);
 return sorted.length?(sorted[i]+sorted[Math.floor((sorted.length-1)/2)])/2:null;
};
export function signalClass(ms){
 return ms===null?'unknown':ms<80?'excellent':ms<=150?'good':ms<=250?'fair':ms<=400?'poor':'critical';
}

export function monitorConnectivity({onStatus,onRetry}){
 const button=document.querySelector('#net-indicator'),panel=document.querySelector('#net-panel');
 const readings=[],elapsed=[];
 let connected=false,probed=false,failures=0,observed,scheduled,inFlight=null,suspended=false;
 const t=key=>localizedText('net210.'+key);
 const ms=n=>n===null?t('unavailable'):localizedText('net210.milliseconds',{n:number(Math.round(n))});
 function positionPanel(){
  if(!panel.hidden)panel.style.setProperty('--net-top',Math.ceil(button.getBoundingClientRect().bottom)+6+'px');
 }
 function repaint(){
  const level=connected?signalClass(median(readings)):'unknown';
  const status=!probed?'checking':connected?'connected':navigator.onLine?'recovering':'offline';
  const label=t(status);
  button.dataset.quality=level;
  button.dataset.connection=status;
  button.title=label;button.setAttribute('aria-label',t('title')+' · '+label);
  panel.querySelector('[data-net=state]').textContent=label;
  panel.querySelector('[data-net=rtt]').textContent=connected?ms(median(readings)):t('unavailable');
  panel.querySelector('[data-net=jitter]').textContent=connected?ms(median(elapsed)):t('unavailable');
  panel.querySelector('[data-net=sync]').textContent=lastSuccessfulSync()?new Date(lastSuccessfulSync()).toLocaleTimeString(currentLanguage()):t('unavailable');
 }
 function schedule(ms){
  clearTimeout(scheduled);
  if(!document.hidden&&!suspended&&navigator.onLine)scheduled=setTimeout(probe,ms);
 }
 function offline(){
  observed=null;readings.length=0;elapsed.length=0;
  failures=0;connected=false;probed=true;repaint();signalSync('offline');
 }
 function probe(){
  if(inFlight||document.hidden||suspended||!navigator.onLine)return inFlight;
  clearTimeout(scheduled);
  const started=performance.now();
  inFlight=(async()=>{
   try{
    const data=await api('network',undefined,{quiet:true,timeoutMs:4200});
    if(data.ok!==true)throw Error('Probe failed');
    if(!navigator.onLine)return;
    const now=performance.now()-started,previous=readings.at(-1);
    if(previous!==undefined){elapsed.push(Math.abs(now-previous));if(elapsed.length>4)elapsed.shift();}
    readings.push(now);if(readings.length>5)readings.shift();
    const resumed=observed===false;
    connected=true;probed=true;observed=true;failures=0;
    repaint();
    if(resumed){signalSync('ready');sfx('network-recovered');}
    // Synchronization is independent of calculating the measured RTT.
    Promise.resolve(onStatus?.(data,resumed)).catch(()=>{});
    schedule(5000);
   }catch(error){
    if(error.code==='banned'){
     connected=true;observed=true;probed=true;failures=0;repaint();schedule(5000);return;
    }
    const was=connected;connected=false;observed=false;probed=true;
    if(was||!failures)signalSync('offline');
    if(was){readings.length=0;elapsed.length=0;}
    repaint();
    const ms=reconnectDelays[Math.min(failures++,reconnectDelays.length-1)];
    schedule(Math.min(30000,ms+Math.floor(Math.random()*180)));
   }finally{inFlight=null;}
  })();
  return inFlight;
 }
 button.addEventListener('click',()=>{
  panel.hidden=!panel.hidden;button.setAttribute('aria-expanded',String(!panel.hidden));
  if(!panel.hidden){positionPanel();repaint();if(!probed)void probe();}
 });
 panel.querySelector('[data-net=reconnect]').addEventListener('click',()=>{
  failures=0;observed=false;onRetry?.();void probe();
 });
 document.addEventListener('pointerdown',event=>{
  if(!panel.hidden&&!panel.contains(event.target)&&!button.contains(event.target)){panel.hidden=true;button.setAttribute('aria-expanded','false');}
 },true);
 document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!panel.hidden){panel.hidden=true;button.setAttribute('aria-expanded','false');button.focus({preventScroll:true});}
 });
 document.addEventListener('rw-language',repaint);
 window.addEventListener('resize',positionPanel,{passive:true});
 window.visualViewport?.addEventListener('resize',positionPanel,{passive:true});
 window.addEventListener('rw-sync',()=>{if(!panel.hidden)repaint();});
 window.addEventListener('offline',()=>{clearTimeout(scheduled);offline();observed=false;});
 window.addEventListener('online',()=>{observed=false;failures=0;void probe();});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)clearTimeout(scheduled);else void probe();});
 window.addEventListener('pagehide',()=>{suspended=true;clearTimeout(scheduled);});
 window.addEventListener('pageshow',()=>{suspended=false;void probe();});
 repaint();void probe();
 return {probe};
}
