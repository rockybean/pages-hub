import {inputTick,interpolate} from './interpolation.js';

const delay=[1000,2000,4000,8000,15000];
const center=values=>{
 const sorted=[...values].sort((a,b)=>a-b);
 return sorted.length?sorted[Math.floor(sorted.length/2)]:0;
};

// The internal display reads snapshots through frame(). It never reports damage or rewards.
export function matchClient({getTicket,onEvent=()=>{},openSocket=url=>new WebSocket(url)}){
 let socket=null,opening=null,closed=false,room=null,ready=false,sequence=0,rate=30,latency=0,resumeMs=30000;
 let retryCount=0,retryUntil=0,attemptTimer,pingTimer,nextPing=0;
 const pendingPings=new Map(),pings=[],snapshots=[];
 function send(message){if(socket?.readyState!==1||!ready)return false;socket.send(JSON.stringify(message));return true;}
 function schedule(){
  if(closed||!room||Date.now()>=retryUntil){
   if(room){room=null;onEvent({type:'resume-expired'});}
   return;
  }
  clearTimeout(attemptTimer);
  const ms=delay[Math.min(delay.length-1,retryCount++)]+Math.round(100*Math.random());
  attemptTimer=setTimeout(()=>{void connect().catch(()=>{});},Math.min(ms,retryUntil-Date.now()));
 }
 function ping(){
  const id=++nextPing;
  if(pendingPings.size>=5)pendingPings.delete(pendingPings.keys().next().value);
  if(send({type:'ping',id}))pendingPings.set(id,performance.now());
 }
 function connect(){
  if(opening)return opening;
  if(ready)return Promise.resolve();
  if(closed)return Promise.reject(Error('Match client closed'));
  opening=(async()=>{
   try{
    const {url,ticket}=await getTicket();
    if(closed)return;
    await new Promise((resolve,reject)=>{
     const link=socket=openSocket(url);
     const timeout=setTimeout(()=>link.close(4000),5000);
     link.addEventListener('open',()=>{
      link.send(JSON.stringify({type:'auth',ticket,...(room?{room:room.id,resumeKey:room.resumeKey}:{})}));
     });
     link.addEventListener('message',event=>{
      let message;try{message=JSON.parse(event.data);}catch{return;}
      if(message.type==='hello'||message.type==='joined'){
       if(!ready){
        clearTimeout(timeout);ready=true;retryCount=0;retryUntil=0;resumeMs=message.resumeMs??resumeMs;
        rate=message.tickRate??rate;ping();pingTimer=setInterval(ping,2000);resolve();
       }
       if(message.type==='joined'){room={id:message.id,resumeKey:message.resumeKey};snapshots.length=0;}
      }else if(message.type==='snapshot'){
       snapshots.push({...message,received:performance.now()});
       if(snapshots.length>8)snapshots.shift();
      }else if(message.type==='pong'&&pendingPings.has(message.id)){
       pings.push(performance.now()-pendingPings.get(message.id));pendingPings.delete(message.id);
       if(pings.length>5)pings.shift();
       latency=center(pings);
      }else if(message.type==='left'||message.type==='result'){
       room=null;snapshots.length=0;
      }
      onEvent(message);
     });
     link.addEventListener('close',event=>{
      if(socket!==link)return;
      clearTimeout(timeout);clearInterval(pingTimer);pendingPings.clear();snapshots.length=0;
      const wasReady=ready;
      ready=false;socket=null;
      if(!wasReady)reject(Error('WebSocket closed before authentication'));
      if(!closed&&wasReady&&room){
       retryUntil=Date.now()+resumeMs;onEvent({type:'reconnecting'});schedule();
      }
      if(event.code===4409&&room){room=null;onEvent({type:'resume-expired'});}
     });
    });
   }catch(error){schedule();throw error;}
  })().finally(()=>{opening=null;});
  return opening;
 }
 function frame(now=performance.now()){
  const last=snapshots.at(-1);
  if(!last)return null;
  const target=last.tick+Math.min(3,(now-last.received)*rate/1000)-3;
  const i=snapshots.findIndex(s=>s.tick>=target);
  if(i<=0)return (i<0?last:snapshots[0]).state;
  return interpolate(snapshots[i-1],snapshots[i],target);
 }
 function input(x,y){
  const last=snapshots.at(-1),magnitude=Math.max(1,Math.hypot(x,y));
  if(!last||!Number.isFinite(magnitude))return false;
  return send({type:'input',seq:++sequence,tick:inputTick(last.tick,latency,rate),
   x:Math.trunc(x/magnitude*127),y:Math.trunc(y/magnitude*127)});
 }
 return {connect,send,frame,input,get rtt(){return latency;},close(){
  closed=true;clearTimeout(attemptTimer);clearInterval(pingTimer);socket?.close();room=null;snapshots.length=0;
 }};
}
