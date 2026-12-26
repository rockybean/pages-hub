import {rebirthScores,tickRebirth} from './core/audio/rebirth-score.js';
import {effects as rebirthEffects,effectPatch,fromEffectIndex,fromEvent} from './core/audio/rebirth-effects.js';
import {stationCues} from './core/audio/station-cues.js';
import {rate,hz,scores,scoreTrim,tick,synth,patches,renderPatch} from './scores.js';
export {scoreNames,effectNames} from './scores.js';
let ctx,master,musicBus,channel,timer,next,step=0,track=-1,stage=1;
let duckUntil=0, duckTimer, warnUntil=0, warnTimer;
let muted=false,started=false,ducked=false,settings={},pending,resolution;
const buses={},voices=new Set(),cache=new Map(),recent=new Map();
const defaults={master:80,music:55,attack:70,hit:65,ambient:30,ui:60,honor:65};
try{muted=localStorage.getItem('rw-audio-muted')==='1';}catch{}
export const audioMuted=()=>muted;
export const audioCount=()=>voices.size;
export function muteAudio(state){
 muted=!!state;if(muted)syncSustains(null);
 try{localStorage.setItem('rw-audio-muted',muted?'1':'0');}catch{}
 volume(settings);
}
export function musicDuck(state){ducked=state;volume(settings);}
export function volume(value){
 settings=value||{};
 if(!ctx)return;
 const level=k=>Math.max(0,Math.min(100,Number(settings[k]??defaults[k])))/100;
 const change=(node,v,speed=.023)=>{
  node.gain.cancelScheduledValues(ctx.currentTime);
  node.gain.setTargetAtTime(v,ctx.currentTime,speed);
 };
 change(master,muted?0:level('master'));
 const duck=ducked||ctx.currentTime<duckUntil;
 change(musicBus,level('music')*(duck?.6:1),duck?.03:.13);
 for(const [id,bus] of Object.entries(buses))change(bus,level(id)*Math.min(1.4,(settings.sfx??70)/70)*(id==='ambient'&&ctx.currentTime<warnUntil?.5:1));
}
// Timed gain automation on the audio clock, separate from the UI reveal.
function focusMix(award,seconds){
 if(award){
  duckUntil=Math.max(duckUntil,ctx.currentTime+seconds);
  clearTimeout(duckTimer);
  duckTimer=setTimeout(()=>{duckUntil=0;volume(settings);},(duckUntil-ctx.currentTime)*1000);
 }else{
  warnUntil=Math.max(warnUntil,ctx.currentTime+seconds);
  clearTimeout(warnTimer);
  warnTimer=setTimeout(()=>{warnUntil=0;volume(settings);},(warnUntil-ctx.currentTime)*1000);
 }
 volume(settings);
}
function gain(output,value=1){
 const bus=ctx.createGain();bus.gain.value=value;bus.connect(output);return bus;
}
export function primeAudio(){
 if(ctx&&ctx.state!=='closed')return;
 if(ctx){clearInterval(timer);voices.clear();beds.clear();cache.clear();channel=null;started=false;}
 const Context=globalThis.window?.AudioContext||globalThis.window?.webkitAudioContext;
 if(!Context)return;
 try{
  ctx=new Context({latencyHint:'interactive'});
  const limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-9;limiter.ratio.value=12;
  if(limiter.attack)limiter.attack.value=.002;
  if(limiter.knee)limiter.knee.value=8;
  if(limiter.release)limiter.release.value=.14;
  limiter.connect(gain(ctx.destination,.84));
  master=gain(limiter,0);musicBus=gain(master,0);
  for(const k of ['attack','hit','ambient','ui','honor'])buses[k]=gain(master,0);
  volume(settings);
 }catch{ctx=null;}
}
export function unlock(activate=true){
 if(!activate){if(started)schedule();return;}
 primeAudio();
 if(!ctx)return;
 if(!started){started=true;if(track<0)track='home';startTrack();}
 if(ctx.state!=='running'&&ctx.state!=='closed'){
  ctx.resume().then(()=>{
   schedule();
   if(pending){const action=pending;pending=null;action();}
  }).catch(()=>{});
  const pulse=ctx.createBufferSource();pulse.buffer=ctx.createBuffer(1,1,ctx.sampleRate);pulse.connect(ctx.destination);pulse.start();
 }
 return ctx.state;
}
function buffer(id,produce){
 if(cache.has(id))return cache.get(id);
 const pcm=produce(),data=ctx.createBuffer(1,pcm.length,rate);
 data.getChannelData(0).set(pcm);
 if(cache.size>=420)cache.delete(cache.keys().next().value);
 cache.set(id,data);
 return data;
}
function play(bus,when,data,level,musical=false,priority=false,loop=false){
 if(voices.size>=(priority?32:musical?27:31))return;
 const src=ctx.createBufferSource(),out=gain(bus,level);
 src.buffer=data;src.loop=loop;src.connect(out);
 const voice={src,out,musical};
 voices.add(voice);
 src.onended=()=>{voices.delete(voice);src.disconnect();out.disconnect();};
 src.start(when);
 const stop=()=>{
  const at=ctx.currentTime;
  out.gain.setTargetAtTime(0,at,.012);
  src.stop(at+.06);
 };
 return Object.assign(stop,{src,out});
}
const trackScore=id=>rebirthScores[id]||scores[id];
function schedule(){
 if(!ctx||!started||ctx.state!=='running'||!channel)return;
 const song=trackScore(track),unit=15/song.bpm,at=ctx.currentTime,limit=song.seconds/unit;
 if(resolution&&at>=resolution.at){
  clearInterval(timer);
  releaseTrack(channel);channel=null;track=-1;
  return;
 }
 if(next<at-.035)next=at+.02;
 while(next<Math.min(at+.18,resolution?.at??Infinity)){
  if(!muted&&settings.music!==0&&!globalThis.document?.hidden)(song.key?tickRebirth:tick)(song,step,stage,(id,f,d,v,pan,end=f)=>{
   const data=buffer([id,f,d,end].join('/'),()=>synth(id,f,d,end));
   play(channel[pan+1],next,data,v,true);
  });
  next+=Math.min(1,limit-step)*unit;
  if(++step>=limit-1e-8)step=0;
 }
}
function releaseTrack(output){
 for(const node of new Set([...output,...(output.echo||[])]))node.disconnect();
}
function startTrack(){
 if(!ctx||!started)return;
 clearInterval(timer);
 const at=ctx.currentTime;
 if(channel){
  const old=channel[1];
  const duration=trackScore(track)?.85:.4;
  old.gain.cancelScheduledValues(at);old.gain.setValueAtTime(old.gain.value,at);
  old.gain.linearRampToValueAtTime(0,at+duration);
  const outgoing=channel;
  setTimeout(()=>releaseTrack(outgoing),duration*1000+100);channel=null;
  for(const voice of voices)if(voice.musical&&!voice.retiring){
   voice.retiring=true;voice.src.stop(at+duration);
  }
 }
 const score=trackScore(track);
 if(!score)return;
 const bus=gain(musicBus,0);
 const stereo=position=>{
  if(!ctx.createStereoPanner)return bus;
  const pan=ctx.createStereoPanner();pan.pan.value=position;pan.connect(bus);return pan;
 };
 channel=[stereo(-.42),bus,stereo(.42)];
 bus.gain.setValueAtTime(0,at);bus.gain.linearRampToValueAtTime(scoreTrim[track]??.94,at+.76);
 if(ctx.createDelay&&ctx.createBiquadFilter){
  const echo=ctx.createDelay(1),rolloff=ctx.createBiquadFilter();
  echo.delayTime.value=45/score.bpm;
  rolloff.type='lowpass';rolloff.frequency.value=3200;
  const returnGain=gain(musicBus,.103);
  bus.connect(echo);echo.connect(rolloff);rolloff.connect(returnGain);
  channel.echo=[echo,rolloff,returnGain];
 }
 step=0;next=at+.025;timer=setInterval(schedule,60);schedule();
}
export function scoreStage(value){stage=Math.max(1,Math.min(5,Number(value)|0));}
export function playScore(index,value=1){
 if((index===10||index==='endless')&&value===0)stage=0;else scoreStage(value);
 if(resolution){
  resolution.stop?.();resolution=null;
 }else if(track===index)return;
 track=trackScore(index)?index:-1;
 startTrack();
}
export function worldScore(zone,bossIndex=0,value=1,elite=false){
 const key=zone>=16?'build':zone>=11?'endless':zone===10?'genesis':bossIndex?'boss':elite?'elite':'routine';
 playScore(key,key==='boss'?Math.max(2,value):value);
}
// Keep scheduling the score through the fade. The chord is on the same audio
// clock, so backgrounding the tab cannot move it relative to the fade.
export function resolveFinal(){
 if(!started||!ctx||resolution)return;
 const now=ctx.currentTime,at=now+1.2;
 if(channel){
  const g=channel[1].gain;
  g.cancelScheduledValues(now);g.setValueAtTime(g.value,now);
  g.linearRampToValueAtTime(0,at);
 }
 const chord=buffer('genesis-ending',()=>renderPatch([
  ['round',hz(38),hz(38),2050,0,.53],['organ',hz(45),hz(45),1890,20,.28],
  ['cloud',hz(54),hz(54),1740,48,.29],['reed',hz(62),hz(62),1450,57,.23],
  ['celesta',hz(69),hz(69),1380,120,.22],['celesta',hz(76),hz(76),1280,230,.18]
 ]));
 resolution={at,stop:play(musicBus,at,chord,.38,true,true)};
}
export function music(name){
 if(name==='win'&&resolution&&ctx?.currentTime<resolution.at)return;
 const id={home:'home',chart:'chart',shop:'shop',build:'build',code:'build',fight:'routine',boss:'boss',final:'genesis',trial:'endless',honor:'glory',win:'glory'}[name];
 playScore(id??-1,name==='boss'?3:1);
 if(name==='win')rebirthCue('resolve/victory',0,true);
 if(name==='fail')rebirthCue('resolve/loss',0,true);
}
export function competitionMusic(name){
 const index={lobby:'arena',queue:'arena',prep:'arena',versus:'arena',casual:'duel',ranked:'duel',final:'duel',win:'glory',loss:'glory',done:'arena',promotion:'glory',sovereign:'glory'}[name];
 if(index!==undefined)playScore(index,name==='ranked'?3:2);
}
export function trialMusic(wave,kind,preparing=false){
 playScore('endless',preparing?0:wave===100?5:kind==='boss'?4:kind==='elite'?3:wave>=20?2:1);
}
function clip(key,group,parts,index=0,level=.48,delay=0,priority=false,authored=false){
 if(!ctx||!started||muted||globalThis.document?.hidden)return;
 if(ctx.state!=='running'){
  if(group==='ui'||group==='honor')pending=()=>clip(key,group,parts,index,level,delay,priority,authored);
  return;
 }
 const now=ctx.currentTime;
 const id=key+'#'+index;
 const interval=group==='hit'?.060:group==='attack'?.048:.038;
 if(now-(recent.get(key)??-1)<interval)return;
 if(voices.size>=(priority?32:group==='ambient'?23:30))return;
 let active=0;
 for(const voice of voices)if(!voice.musical)active++;
 if(!priority&&active>=(group==='ui'||group==='honor'?15:13))return;
 recent.set(key,now);
 if(recent.size>300)recent.delete(recent.keys().next().value);
 const data=buffer(id,()=>renderPatch(parts,authored?0:index));
 return play(group==='bgm'?musicBus:buses[group],now+delay,data,level/Math.sqrt(1+Math.max(0,active-2)*(priority?.028:.14)),false,priority);
}
const rebirthTakes=new Map();
export function rebirthCue(key,take,priority=false){
 const effect=rebirthEffects[key];
 if(!effect)return;
 const next=take==null?((rebirthTakes.get(key)??-1)+1)%4:Math.abs(Number(take)|0)%4;
 rebirthTakes.set(key,next);
 // Variation changes both the attack material and envelope, not the pitch.
 return clip('rebirth:'+key,effect.bus,effectPatch(effect,next),next,.49,0,priority,true);
}
const materialTakes=new Map();
export function playEffect(index,variant=0){
 const sequence=((materialTakes.get(index)??-1)+1)%12;
 materialTakes.set(index,sequence);
 const key=fromEffectIndex(index,variant||sequence);
 if(!key)return;
 const warning=index>=58&&index<=65,priority=warning||index===47||index===52||index>=70;
 const stop=rebirthCue(key,variant||undefined,priority);
 if(stop&&warning)focusMix(false,.65);
 if(stop&&(index===79||index===72))focusMix(true,index===79?1.35:1.12);
 return stop;
}
export function worldSound(key,index=0){
 const id={latch:10,fracture:46,settle:50,assemble:60,charge:61,phase:62,break:47,skin:78,intro:58,labStart:1,labStop:2}[key];
 const variant=Math.abs(Number(index)|0)%256;
 if(id!==undefined)playEffect(id,variant);
}
const eventMap={
 hover:6,click:0,open:3,close:4,tab:5,param:5,pick:9,place:10,rotate:11,remove:12,reclaim:12,
 buy:13,ruleBuy:13,connect:14,poor:15,invalid:15,test:1,shot:16,rapid:17,spread:18,charge:21,cannon:22,
 laser:24,laserEnd:25,arc:26,blade:29,melee:40,trap:32,hit:36,chain:38,split:19,bounce:20,slow:67,
 pierce:30,blast:41,mine:43,break:44,core:47,shield:51,bossWarn:58,trialElite:59,trialBoss:58,
 spawn:60,dashWarn:64,pull:65,abyssWarn:68,vaultNew:78,vaultExchange:78,chapterClear:79
};
for(const [i,key] of 'pulse ricochet charge siege missile laser continuous prism sweep focus orbit lance hammer crawler magnet detonator satellite'.split(' ').entries())eventMap['arm-'+key]=i+19;
for(const suffix of ['1','2'])eventMap['arm-pulse'+suffix]=19;
for(let i=0;i<7;i++)eventMap['arm-focus'+i]=28;
for(let i=1;i<4;i++)eventMap['arm-hop'+i]=20;
for(const [i,key] of 'siege missile hammer crawler magnet detonator satellite'.split(' ').entries())eventMap['arm-'+key+'Hit']=[43,42,40,41,38,42,39][i];
const medals='composite reactive barrier shield broken welder thruster disruptor buffer overload'.split(' ');
const badges='common uncommon rare title frame honor'.split(' ');
export function medalTone(name){
 const i=medals.indexOf(name),j=badges.indexOf(name);
 if(i>=0)playEffect(i+48);
 if(j>=0)playEffect(j===5?78:j+70);
}
// Additional social and inventory cues from earlier releases.
const effects={
 friendAdd:[415,.17],friendAccept:[597,.23],privateSend:[734,.09],mailNew:[330,.21],mailClaim:[512,.27],
 socialLike:[930,.09],socialStar:[1180,.15],socialPublish:[290,.31],socialCopy:[620,.16,-1],
 chatReceive:[528,.11],chatSend:[675,.11],chatCard:[304,.14],
 vaultStart:[132,.35],vaultLock:[402,.11,-1],vaultLock2:[491,.12,-1],vaultCharge:[185,.52],
 vaultLid:[118,.29,-1],vaultBurst:[1240,.23],vaultRise:[659,.41],vaultDup:[380,.21,-1],vaultShard:[1183,.16],
 vaultEquip:[578,.19,-1],tutorial:[795,.19],points:[960,.27],unlock:[824,.35]
};
const lobbyCues={
 trialStart:[[0,180,.16,.14,300],[.07,529,.15,.10,740],[.16,770,.19,.08,860]],
 trialDone:[[0,392,.13,.10,490],[.085,587,.20,.09,620],[.17,880,.27,.08,880]],
 trialElite:[[0,109,.29,.15,123],[.19,339,.18,.12,275],[.39,521,.33,.07,602]],
 trialBoss:[[0,68,.51,.21,48],[.09,152,.33,.12,116],[.44,287,.29,.11,228]],
 trialRepair:[[0,171,.13,.13,103],[.06,706,.17,.11,497],[.15,1051,.18,.055,780]],
 trialCoreRepair:[[0,98,.21,.14,135],[.085,398,.17,.10,530],[.17,795,.24,.08,1078]],
 trialPoints:[[0,683,.14,.08,802],[.1,1012,.18,.07,1420]],
 trialRecord:[[0,489,.15,.10,510],[.13,650,.23,.11,660],[.25,982,.38,.09,1087]],
 trialMilestone:[[0,195,.33,.16,209],[.18,392,.27,.09,398],[.38,659,.35,.10,662],[.64,988,.55,.08,1180]],
 trialEnd:[[0,313,.24,.10,248],[.19,238,.31,.09,179],[.39,115,.45,.11,83]],
 trialRank:[[0,540,.12,.08,591],[.09,766,.21,.07,822]],
 'lobby-account':[[0,472,.081,.11,208],[.024,1260,.044,.06,640]],
 'lobby-mail':[[0,330,.105,.095,185],[.037,1620,.059,.046,822]],
 'lobby-friends':[[0,440,.075,.088,506],[.046,659,.103,.072,745]],
 'lobby-settings':[[0,181,.114,.11,312],[.026,524,.043,.06,263],[.067,850,.044,.048,617]],
 'lobby-language':[[0,515,.074,.073,630],[.048,805,.11,.060,977]],
 'lobby-start':[[0,114,.145,.103,189],[.036,411,.127,.073,552]],
 'lobby-close':[[0,386,.100,.09,221],[.037,240,.075,.047,108]]
};
export const refitCues={
 'station-confirm':[['steel',474,226,77,0,.24],['round',166,86,108,0,.24],['celesta',523,533,155,25,.34],['harp',784,786,135,65,.20]],
 'station-cancel':[['dust',1880,382,67,0,.21],['coral',436,257,100,9,.31],['round',161,124,94,34,.23]],
 'station-back':[['pick',498,430,70,0,.26],['steel',493,268,113,27,.25],['round',196,117,125,38,.26]],

 'lobby-vault':[['steel',1310,580,88,0,.39],['dust',1600,431,54,32,.26],['celesta',392,468,230,44,.29],['steel',704,821,146,128,.16]],
 'lobby-inventory':[['round',162,55,165,0,.44],['dust',900,270,116,14,.31],['steel',340,207,85,66,.23]],
 'lobby-rank':[['steel',1450,440,68,0,.28],['organ',261,262,190,31,.27],['celesta',522,523,160,78,.25],['harp',783,783,183,112,.14]],
 'lobby-community':[['steel',874,690,69,0,.27],['pick',306,251,58,34,.25],['dust',2040,671,64,56,.19],['coral',411,689,126,82,.25]]
};
const eveSounds={
 rating:['honor',[['steel',624,302,91,0,.21],['harp',517,530,210,44,.35]]],
 'rating-s':['honor',[['round',220,165,208,0,.22],['celesta',587,587,260,52,.28],['harp',784,793,288,114,.28],['celesta',1175,1180,350,200,.25]]],
 'rating-record':['honor',[['pick',732,488,83,0,.27],['harp',523,527,130,51,.23],['celesta',784,810,190,100,.3]]],
 'rank-locate':['ui',[['coral',416,624,95,0,.27],['steel',1050,575,65,28,.14]]],
 'choose-stage':['ui',[['steel',416,234,92,0,.26],['round',233,345,97,18,.25]]],
 'arena-works':['ambient',[['round',77,83,420,0,.09],['steel',181,98,100,80,.09],['dust',640,187,150,284,.09]]],
 'avatar-upload':['ui',[['round',172,206,110,0,.22],['pick',670,850,97,30,.28]]],
 'avatar-approved':['honor',[['celesta',494,512,160,0,.29],['harp',740,781,220,82,.27]]],
 'avatar-rejected':['ui',[['coral',330,240,139,0,.21],['steel',412,208,103,34,.15]]],
 'message-menu':['ui',[['steel',840,430,64,0,.21],['pick',512,647,65,21,.20]]],
 'report-sent':['ui',[['round',242,190,95,0,.25],['celesta',485,715,143,62,.22]]],
 'chat-transmit':['ui',[['coral',485,695,98,0,.25],['steel',599,393,71,24,.12]]],
 'chat-arrival':['ui',[['round',284,315,106,0,.17],['harp',569,590,143,35,.21]]]
};
const arenaCues={
 'arena-enter':['harp',278,617,222,.28],
 'arena-mode':['pick',450,573,94,.22],
 'arena-found':['brass',392,784,285,.42],
 'arena-scan':['round',123,325,138,.27],
 'arena-cancel':['round',302,133,143,.28],
 'arena-map':['coral',235,582,277,.26],
 'arena-load':['steel',470,688,154,.29],
 'arena-ready':['steel',225,465,137,.34],
 'arena-versus':['grit',166,522,315,.38],
 'arena-count':['pick',340,630,132,.31],
 'arena-start':['coral',226,905,270,.41],
 'arena-hit':['grit',183,96,117,.23],
 'arena-break':['round',156,43,508,.41],
 'arena-alert':['hollow',190,442,211,.27],
 'arena-win':['harp',505,1010,456,.40],
 'arena-loss':['organ',296,148,411,.31],
 'arena-up':['celesta',549,1123,239,.33],
 'arena-down':['reed',382,195,207,.28],
 'arena-protect':['round',294,224,274,.27],
 'arena-promotion':['brass',279,852,430,.37],
 'arena-rank':['spark',422,591,128,.23],
 'arena-stellar':['cloud',139,227,615,.18],
 'arena-magma':['grit',103,62,584,.19],
 'arena-frost':['celesta',606,487,688,.17],
 'arena-derelict':['steel',238,161,455,.17],
 'arena-quantum':['hollow',204,404,530,.15]
};
const cueCycle=new Map();
export function sfx(name){
 if(Object.hasOwn(fromEvent,name))return rebirthCue(fromEvent[name]);
 if(Object.hasOwn(stationCues,name)){const [bus,parts]=stationCues[name];return clip(name,bus,parts,0,.35);}
 if(Object.hasOwn(arenaCues,name)){const [voice,a,b,d,v]=arenaCues[name],cycle=((cueCycle.get(name)??-1)+1)%3;cueCycle.set(name,cycle);const ambient=['stellar','magma','frost','derelict','quantum'].some(key=>name==='arena-'+key);return clip(name,ambient?'ambient':'ui',[[voice,a,b,d,0,v],['steel',610+cycle*46,280,80,16,.19],['dust',3300,830,98,0,.16]],cycle,ambient?.20:.44);}
 if(Object.hasOwn(eveSounds,name)){const [group,parts]=eveSounds[name];return clip(name,group,parts,0,name==='arena-works'?.17:.39);}
 if(Object.hasOwn(refitCues,name)){
  const cycle=((cueCycle.get(name)??-1)+1)%3;
  cueCycle.set(name,cycle);
  return clip(name,'ui',refitCues[name],cycle,.36);
 }
 if(name==='arm-cool'||name==='laserEnd')return clip('beam-off','attack',[
  ['round',297,92,117,0,.36],['dust',2980,470,91,5,.21],['steel',557,184,64,18,.15]
 ]);
 if(name==='arm-alert')return playEffect(58);
 if(name==='arm-amplifier')return playEffect(50);
 if(typeof name==='string'&&name.startsWith('arm-focus')&&name.length>9)return clip('focus-notch','attack',[
  ['round',263,394,84,0,.16],['pick',660,665,63,6,.16]
 ],Number(name.at(-1))||0,.27);
 if(Object.hasOwn(eventMap,name)){
  const ix=eventMap[name];
  const rotating=ix<16||[16,17,18,36,37,38,39,40,44,45,51].includes(ix);
  const cycle=rotating?((cueCycle.get(ix)??-1)+1)%3:0;
  if(rotating)cueCycle.set(ix,cycle);
  const variant=/^arm-(pulse|hop)\d$/.test(name)?Number(name.at(-1)):cycle;
  return playEffect(eventMap[name],variant);
 }
 if(Object.hasOwn(lobbyCues,name)){
  const rows=lobbyCues[name].map(([o,f,d,v,e],i)=>[i===0?'coral':'harp',f,e,d*1000,o*1000,v*2.4]);
  return clip(name,'ui',[...rows,['dust',2180,680,51,0,.21],['round',164,73,69,8,.19]]);
 }
 if(!Object.hasOwn(effects,name))return;
 const [f,d,dir=1]=effects[name];
 return clip(name,'ui',[['coral',f,dir>0?f*1.5:f*.6,d*1000,0,.42],['celesta',f*2,f*1.52,d*570,d*280,.24]]);
}
export function gemSound(index){
 const f=hz(67+[0,3,7,10,12][index%5]);
 clip('gem'+index%5,'honor',[['round',f,f*1.5,90,0,.26],['celesta',f*2,f*2.04,110,46,.21]],0,.28);
}
export function playVaultAudio({tier,duplicate=false,exchange=false}={}){
 if(!ctx||!started||ctx.state!=='running'||muted)return ()=>{};
 if(exchange)return clip('station-reactor','honor',[
  ['round',82,122,640,50,.28],['steel',782,432,168,130,.19],['steel',849,562,158,205,.16],
  ['celesta',392,588,310,282,.24],['organ',129,268,680,572,.28],['dust',2300,179,475,774,.19],
  ['round',163,53,520,1330,.51],['coral',523,540,410,1580,.23],['celesta',664,691,310,1700,.23],
  ['harp',784,793,470,1875,.20],['celesta',1047,1047,285,2040,.16]
 ],0,.56)||(()=>{});
 if(duplicate)return clip('station-recover','honor',[
  ...effectPatch(rebirthEffects['prize/duplicate'],0),
  ['round',170,98,280,0,.26],['steel',584,275,160,155,.28],['harp',663,800,340,410,.23],
  ['dust',3280,620,260,680,.23],['celesta',730,568,300,895,.21],['organ',138,216,550,1140,.22],
  ['pick',960,623,110,1660,.24],['celesta',1047,1020,380,1790,.28],['celesta',1396,1396,475,1890,.18]
 ],0,.55)||(()=>{});
 const schedule=[
  [0,'platform'],[250,'latch'],[650,'crystal'],[1100,'unlock'],
  [1500,'steam'],[1920,'lid'],[2240,'pixels'],[2700,tier||'common']
 ];
 const parts=schedule.flatMap(([time,key])=>effectPatch(rebirthEffects['prize/'+key]).map(
  ([wave,f,end,decay,offset,level])=>[wave,f,end,decay,offset+time,level*.68]
 ));
 return clip('rebirth-vault-'+tier,'honor',parts,0,.62,0,true)||(()=>{});
}

// Four phase-continuous textures, each with integer cycle counts over a full
// second. Adjacent identical modules share a single source and mute together.
const beds=new Map();
const textures=[
 [[132,.35,4,6],[264,.22,2,4],[395,.12,6,1],[528,.08,12,3]],
 [[110,.35,2,1],[165,.19,1,3],[221,.18,3,7],[550,.086,1,2]],
 [[231,.21,10,1],[520,.09,13,4],[821,.078,23,3],[1280,.04,19,5]],
 [[66,.39,4,11],[97,.25,7,8],[133,.17,2,3],[268,.092,13,4]]
];
function bedSamples(id){
 const data=new Float32Array(rate),tau=Math.PI*2;
 for(let j=0;j<rate;j++){
  const t=tau*j/rate;
  for(const [pitch,amp,tremolo,bend] of textures[id]){
   data[j]+=amp*(.72+.28*Math.cos(tremolo*t))*Math.sin(pitch*t+.32*Math.sin(bend*t));
  }
  if(id>=2)data[j]+=.09*Math.sin(t*431+.7*Math.sin(t*793)+1.9*Math.sin(t*97));
 }
 return data;
}
function bed(id,want,speed=1){
 let active=beds.get(id);
 if(!want){
  if(active){active.stop();beds.delete(id);}
  return;
 }
 const now=ctx.currentTime;
 if(!active){
  if(voices.size>=28)return;
  const stop=play(buses[id?'hit':'attack'],now,buffer('sustain'+id,()=>bedSamples(id)),0,false,false,true);
  if(!stop)return;
  active={stop};beds.set(id,active);
  stop.out.gain.setTargetAtTime([.116,.052,.084,.092][id],now,.032);
 }
 if(active.speed!==speed){
  active.stop.src.playbackRate?.setTargetAtTime(speed,now,.05);
  active.speed=speed;
 }
}
export function syncSustains(player){
 if(!ctx||!started)return;
 let laser=0,shield=false,repair=false,thrust=false;
 if(player&&!muted&&ctx.state==='running'){
  for(const b of player.mods){
   if(b.hp<=0||(b.manual&&!b.enabled))continue;
   if(b.id==='barrier'&&b.charge>0)shield=true;
   if(b.id==='welder'&&b.reserve>0&&b.fix?.hp>0)repair=true;
   if(b.id==='thruster'&&(Math.abs(player.vx)+Math.abs(player.vy))>1)thrust=true;
   if(b.active>0&&(b.id==='focus'||b.id==='sweep'||b.id==='prism'))
    laser=Math.max(laser,1+(b.id==='focus'?(b.level||0)*.045:b.id==='prism'?.08:.12));
  }
 }
 bed(0,laser>0,laser);bed(1,shield);bed(2,repair);bed(3,thrust);
}
if(typeof document!=='undefined'){
 document.addEventListener('visibilitychange',()=>{
  if(!ctx||!started)return;
  if(document.hidden){
   pending=null;syncSustains(null);ctx.suspend?.().catch(()=>{});
  }else unlock();
 });
}
