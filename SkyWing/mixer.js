'use strict';
// One music transport, two-buffer LRU, crossfading gain buses. No per-scene timers.
const musicTransport={buffers:new Map(),pending:new Map(),current:null,key:null,requested:null,generation:0,failures:new Map()};
function loadAudio(key){
 if(typeof fetch!=='function'||!ac?.decodeAudioData)return Promise.resolve(null);
 if((musicTransport.failures.get(key)||0)>Date.now())return Promise.resolve(null);
 if(musicTransport.buffers.has(key))return Promise.resolve(musicTransport.buffers.get(key));
 if(musicTransport.pending.has(key))return musicTransport.pending.get(key);
 const p=fetch('assets/'+key+'.wav').then(r=>{if(!r.ok)throw Error(key);return r.arrayBuffer()}).then(b=>ac.decodeAudioData(b)).then(buffer=>{
  musicTransport.buffers.set(key,buffer);musicTransport.pending.delete(key);
  const tracks=[...musicTransport.buffers.keys()].filter(k=>k.startsWith('music-'));
  if(tracks.length>2){const old=tracks.find(k=>k!==key&&k!==musicTransport.key);if(old)musicTransport.buffers.delete(old)}
  return buffer;
 }).catch(()=>{musicTransport.pending.delete(key);musicTransport.failures.set(key,Date.now()+30000);return null});
 musicTransport.pending.set(key,p);return p;
}
audio=function(){
 const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
 if(!ac)ac=safeAudioCall(()=>new C());if(!ac)return;
 if(ac.state==='suspended')safeAudioCall(()=>ac.resume());
};
function musicKey(){return encounter&&['entry','fight','exit'].includes(encounter.phase)?'boss'+encounter.id:state==='menu'||!['playing','ready','dying','paused'].includes(state)?'menu':mode==='mutation'?'mutation':'classic'}
function updateMusic(){
 if(!ac||ac.state!=='running')return;
 const key='music-'+musicKey(),pauseMusic=document.hidden||state==='paused';
 const gain=data.music*(pauseMusic?0:.5);
 const current=musicTransport.current;
 if(current&&current.volume!==gain){safeAudioCall(()=>{current.gain.gain.setTargetAtTime(gain,ac.currentTime,.2);current.volume=gain})}
 if(musicTransport.key===key||musicTransport.requested===key)return;
 musicTransport.requested=key;const request=++musicTransport.generation;
 loadAudio(key).then(buffer=>{
  if(request!==musicTransport.generation||!buffer){if(request===musicTransport.generation)musicTransport.requested=null;return}
  safeAudioCall(()=>{
   const source=ac.createBufferSource(),bus=ac.createGain();source.buffer=buffer;source.loop=true;bus.gain.value=0;source.connect(bus);bus.connect(ac.destination);
   const old=musicTransport.current;
   if(old){old.gain.gain.cancelScheduledValues(ac.currentTime);old.gain.gain.setTargetAtTime(0,ac.currentTime,.4);old.source.stop(ac.currentTime+2)}
   source.start();bus.gain.setTargetAtTime(data.music*(document.hidden||state==='paused'?0:.5),ac.currentTime,.4);
   source.onended=()=>{source.disconnect();bus.disconnect()};
   musicTransport.current={source,gain:bus,volume:data.music*.5};musicTransport.key=key;musicTransport.requested=null;
  });
 });
}
const soundBusy=new Map();
sound=function(key){
 audio();if(!ac||ac.state!=='running'||!data.sfx)return;
 const now=ac.currentTime;if(now-(soundBusy.get(key)??-10)<(key==='flap'?.065:.12))return;
 soundBusy.set(key,now);
 loadAudio('sfx-'+key).then(buffer=>{if(!buffer)return;safeAudioCall(()=>{
  const s=ac.createBufferSource(),g=ac.createGain();s.buffer=buffer;if(s.playbackRate)s.playbackRate.value=key==='release'?(.8+(encounter?.id||0)*.08+(encounter?.attack?.j||0)*.03):key==='special'?(.75+Math.max(0,specialSfxAt)*.07):1;g.gain.value=data.sfx*.65;s.connect(g);g.connect(ac.destination);s.onended=()=>{s.disconnect();g.disconnect()};s.start()
 })});
};
const musicUpdate=update;update=function(dt){musicUpdate(dt);updateMusic()};
document.addEventListener('visibilitychange',updateMusic);

document.addEventListener('click',updateMusic);
