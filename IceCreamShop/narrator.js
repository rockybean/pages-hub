// Load only the tracks used in this scene. A cue is a whole spoken phrase.
// One scheduled sequence owns the music fade, highlights and stop button.
const narrator=(()=>{
 const buffers=new Map();
 let session=0,playing=[],highlight=null,frame=0,limit=0,status=false,announcement=null;
 function loadTrack(track){
  if(!buffers.has(track)){
   const task=fetch(voiceTracks[track]).then(response=>{
    if(!response.ok)throw new Error('Audio unavailable');
    return response.arrayBuffer();
   }).then(data=>audioCtx.decodeAudioData(data)).catch(error=>{
    buffers.delete(track);
    throw error;
   });
   buffers.set(track,task);
  }
  return buffers.get(track);
 }
 function mark(node){
  if(highlight===node)return;
  highlight?.classList.remove('spoken');
  highlight=node;
  highlight?.classList.add('spoken');
 }
 function duck(active){
  status=active;
  Island.syncSong();
 }
 function stop(){
  session++;
  cancelAnimationFrame(frame);
  clearTimeout(limit);
  for(const node of playing){node.onended=null;node.stop();node.disconnect()}
  playing=[];
  if(announcement){
   announcement.onend=announcement.onerror=null;
   try{window.speechSynthesis.cancel()}catch{}
   announcement=null;
  }
  mark(null);
  $('read').style.color='';
  if(status)duck(false);
 }
 function finish(id){
  if(id===session)stop();
 }
 // Only used if the audio pack can't load. Never let a device with
 // no Mandarin voices read Chinese through its default English voice.
 function fallback(id,text,onFail){
  if(session!==id)return;
  stop();
  const token=session;
  try{
   const synth=window.speechSynthesis;
   const score=v=>Number(/premium|增强|优质|enhanced|natural|neural/i.test(v.name))*4+
    Number(/ting.?ting|tingting|婷婷|xiaoxiao|晓晓/i.test(v.name))*2+Number(v.localService);
   const voice=synth.getVoices().filter(v=>/^zh([-_](cn|hans)\b|$)|^cmn/i.test(v.lang))
    .sort((a,b)=>score(b)-score(a))[0];
   if(!voice)throw new Error('No Mandarin voice');
   const u=announcement=new SpeechSynthesisUtterance(text);
   u.voice=voice;u.lang=voice.lang;u.rate=.9;
   u.onend=()=>finish(token);
   u.onerror=()=>{if(token===session){stop();onFail?.()}};
   duck(true);
   limit=setTimeout(()=>finish(token),Math.max(8000,text.length*680));
   synth.speak(u);
  }catch{stop();onFail?.()}
 }
 async function say(cues,{text='',target,onFail}={}){
  stop();
  if(muted||document.hidden||!cues)return;
  const id=session;
  const keys=Array.isArray(cues)?cues:[cues];
  if(!keys.length)return;
  const parts=keys.map(k=>lines[k]);
  if(!text)text=parts.map(p=>p?.[3]).join('');
  if(!audioCtx||audioCtx.state!=='running')Island.openAudio();
  if(!audioCtx||parts.some(p=>!p))return fallback(id,text,onFail);
  limit=setTimeout(()=>fallback(id,text,onFail),5000);
  try{
   const tracks=await Promise.all(parts.map(([track])=>loadTrack(track)));
   if(id!==session||document.hidden||muted)return;
   clearTimeout(limit);
   if(audioCtx.state==='closed')return fallback(id,text,onFail);
   duck(true);
   if(target)$('read').style.color='#cf2854';
   let when=audioCtx.currentTime+.035;
   const timeline=[];
   for(const [i,[,start,duration]] of parts.entries()){
    const source=audioCtx.createBufferSource();
    source.buffer=tracks[i];
    source.connect(audioCtx.destination);
    playing.push(source);
    if(target)timeline.push([when,target(keys[i])]);
    if(i===parts.length-1)source.onended=()=>finish(id);
    source.start(when,start,duration);
    when+=duration+.075;
   }
   // Use the audio clock so highlights stay in step on a busy tablet.
   function tick(){
    if(id!==session)return;
    while(timeline.length&&timeline[0][0]<=audioCtx.currentTime)mark(timeline.shift()[1]);
    if(timeline.length)frame=requestAnimationFrame(tick);
   }
   tick();
  }catch{fallback(id,text,onFail)}
 }
 return {say,stop,get speaking(){return status}};
})();
