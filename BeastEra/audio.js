/* Original Beast Era score and procedural sound design, generated locally.
 * No samples, network requests or autoplay. Call unlock() from a user gesture.
 * Music: a quiet D-Dorian lute/flute menu and a slower exploration variation.
 * Wildlife uses species-specific vocal / movement motifs, not literal recordings.
 * updateGame positions and audible ranges are in world tiles, never pixels.
 */
(function (root) {
  'use strict';
  const RATE=22050, MAX_VOICES=40, MAX_CACHE=120, PI=Math.PI, TAU=PI*2;
  const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
  const finite=(n,fallback=0)=>Number.isFinite(n)?n:fallback;
  const hz=n=>440*Math.pow(2,(n-69)/12);
  function hash(s){let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;}
  function random(seed){let n=seed||1;return()=>{n^=n<<13;n^=n>>>17;n^=n<<5;return(n>>>0)/4294967296;};}
  // Silent-in-nature species get tiny movement/wing/water sounds, not invented
  // loud voices. Every entry has its own pitch, cadence, timbre and audible radius.
  const rows=[
    ['rabbit','sniff',690,.31,2,3,.15],['spotted_deer','bleat',330,.78,2,11,.31],
    ['red_fox','yip',680,.44,2,10,.27],['bison','rumble',82,1.35,1,13,.36],
    ['wild_boar','grunt',136,.55,3,9,.29],['hedgehog','sniff',1160,.24,3,2.6,.12],
    ['wild_horse','whinny',470,1.28,1,14,.32],['butterfly','flutter',74,.28,5,1.6,.075],
    ['gray_wolf','howl',310,1.95,1,17,.28],['brown_bear','growl',91,1.12,1,12,.32],
    ['squirrel','chitter',1740,.48,4,7,.19],['raccoon','chitter',920,.69,3,7,.21],
    ['badger','grunt',213,.63,2,6,.23],['owl','hoot',410,1.25,3,15,.25],
    ['woodpecker','woodtap',890,.64,9,12,.20],['red_panda','chitter',1260,.54,2,6,.17],
    ['camel','rasp',155,1.15,2,12,.28],['fennec','yip',1140,.41,3,7,.19],
    ['meerkat','whistle',1480,.52,3,7,.20],['tortoise','rustle',160,.46,2,1.8,.11],
    ['scorpion','click',1250,.26,3,1.6,.09],['gecko','chitter',2050,.32,3,3,.14],
    ['carp','splash',570,.44,2,4,.17],['salmon','splash',410,.56,3,5,.20],
    ['pufferfish','bubble',790,.41,3,2.7,.13],['ray','splash',220,.85,1,3.5,.15],
    ['sea_turtle','splash',310,.71,2,3.5,.15],['mallard','quack',440,.74,3,11,.27],
    ['swan','honk',265,1.09,2,13,.29],['mountain_goat','bleat',510,.74,2,12,.26],
    ['ibex','bleat',365,.89,1,13,.28],['eagle','screech',1550,1.08,2,18,.23],
    ['marmot','whistle',2260,.68,2,14,.22],['snow_leopard','growl',182,.83,2,10,.25],
    ['polar_bear','growl',69,1.42,1,14,.34],['arctic_fox','yip',850,.58,3,11,.23],
    ['arctic_hare','sniff',940,.33,2,3,.13],['reindeer','grunt',208,.74,3,11,.25],
    ['penguin','rasp',750,.83,3,9,.23],['seal','honk',350,.73,2,11,.26],
    ['musk_ox','rumble',64,1.61,2,14,.35],['snowy_owl','hoot',530,1.07,2,16,.22],
    ['frog','croak',310,.82,3,10,.22],['crocodile','rumble',56,1.53,1,10,.30],
    ['heron','rasp',510,.65,2,12,.22],['flamingo','honk',660,.91,3,11,.22],
    ['otter','whistle',1870,.61,3,8,.20],['rock_agama','rustle',280,.36,3,2.3,.10],
    ['lava_lizard','hiss',1450,.57,1,3.6,.13],['darkling_beetle','click',1890,.29,4,1.6,.075],
    ['giant_panda','bleat',235,0.29,1,7,0.22],
    ['golden_pheasant','screech',1680,0.41,2,8,0.22],
    ['bamboo_rat','sniff',880,0.53,3,9,0.22],
    ['golden_snub_nosed_monkey','chitter',1520,0.65,4,10,0.22],
    ['pangolin','rustle',180,0.77,1,2,0.11],
    ['bamboo_partridge','whistle',1870,0.89,2,12,0.22],
    ['masked_palm_civet','chitter',1050,1.01,3,13,0.22],
    ['moon_moth','flutter',67,0.29,4,2,0.11],
    ['bamboo_viper','rustle',260,0.41,1,2,0.11],
    ['red_billed_blue_magpie','chitter',2130,0.53,2,9,0.22],
    ['fiddler_crab','click',1320,0.65,3,10,0.22],
    ['mudskipper','splash',620,0.77,4,11,0.22],
    ['proboscis_monkey','honk',285,0.89,1,12,0.22],
    ['fishing_cat','growl',225,1.01,2,13,0.22],
    ['scarlet_ibis','honk',610,0.29,3,7,0.22],
    ['spoonbill','rasp',460,0.41,4,8,0.22],
    ['horseshoe_crab','rustle',140,0.53,1,2,0.11],
    ['monitor_lizard','rasp',120,0.65,2,10,0.22],
    ['kingfisher','whistle',2450,0.77,3,11,0.22],
    ['mangrove_snake','rustle',320,0.89,4,2,0.11],
    ['yak','rumble',72,1.01,1,13,0.22],
    ['tibetan_antelope','bleat',420,0.29,2,7,0.22],
    ['pika','whistle',2670,0.41,3,8,0.22],
    ['himalayan_monal','whistle',1760,0.53,4,9,0.22],
    ['bharal','bleat',455,0.65,1,10,0.22],
    ['tibetan_fox','yip',760,0.77,2,11,0.22],
    ['lammergeier','screech',1380,0.89,3,12,0.22],
    ['snow_finch','whistle',2850,1.01,4,13,0.22],
    ['kiang','whinny',540,0.29,1,7,0.22],
    ['apollo_butterfly','flutter',88,0.41,2,2,0.11]
  ];
  const SPECIES=Object.freeze(Object.fromEntries(rows.map(([id,family,pitch,duration,pulses,radius,volume])=>[
    id,Object.freeze({id,family,pitch,duration,pulses,radius,volume})
  ])));
  const MENU=[62,69,65,69,64,69,65,72,62,69,65,69,67,69,65,64,60,67,64,67,62,67,64,71,60,67,64,67,65,67,64,62,59,66,62,66,61,66,62,69,59,66,62,66,64,66,62,61,57,64,60,64,59,64,60,67,57,64,60,64,62,64,60,null];
  const FIELD=[62,null,69,null,65,null,72,null,67,null,65,null,64,null,null,null,60,null,67,null,64,null,71,null,65,null,64,null,62,null,null,null,59,null,66,null,62,null,69,null,64,null,62,null,61,null,null,null,57,null,64,null,60,null,67,null,62,null,60,null,62,null,null,null];
  const UI_NAMES=new Set(['hover','click','open','close','equip']);
  const WORLD_NAMES=new Set(['punch','hit','damage','death','revive','mount','dismount']);
  const COOLDOWNS={hover:.09,click:.055,open:.15,close:.12,equip:.14,punch:.23,hit:.12,damage:.24,death:1,revive:1,mount:.3,dismount:.3};
  let context=null,master=null,musicBus=null,musicDuck=null,sfxBus=null,ambienceBus=null,ambientFilter=null,wetBus=null;
  let analyser=null,analyserData=null,sampledClips=0,lastEvent=null,graphReady=false,lastError=null;
  let unlocked=false,scene='menu',paused=false,hidden=!!root.document?.hidden,disposed=false;
  let levels={music:45,sfx:65},ticker=null,nextBeat=0,beat=0,nextStep=0,nextAnimal=0,lastUpdate=-Infinity,lastWalking=false;
  let game={biome:2,walking:false,mounted:false,player:{x:0,y:0},animals:[]};
  let ambientKey='',foot=0,callCounter=0,duckUntil=0,nodeCount=0,maxNodes=0,peakVoices=0,dropped=0,played=0,animalCalls=0,steps=0;
  const voices=new Set(),cache=new Map(),cooldowns=new Map(),animalCooldowns=new Map(),graph=[];
  const ALIASES={attack:'punch',sword:'punch',uiHover:'hover',uiClick:'click',playerDamage:'damage',animalHit:'hit'};
  function node(n){nodeCount++;maxNodes=Math.max(maxNodes,nodeCount);return n;}
  function disposeNode(n){try{n.disconnect();}catch{/* Already disconnected. */}nodeCount=Math.max(0,nodeCount-1);}
  function own(n){graph.push(node(n));return n;}
  function ramp(param,value,seconds=.045){if(!context||!param)return;const now=context.currentTime;try{if(param.cancelAndHoldAtTime)param.cancelAndHoldAtTime(now);else{param.cancelScheduledValues(now);param.setValueAtTime(param.value,now);}param.linearRampToValueAtTime(value,now+seconds);}catch{param.value=value;}}
  function envelope(t,d,attack=.008,release=.03){return Math.max(0,Math.min(1,t/attack,(d-t)/release));}
  function cached(key,seconds,fill){
    if(cache.has(key))return cache.get(key);
    const buffer=context.createBuffer(1,Math.ceil(seconds*RATE),RATE),data=buffer.getChannelData(0);
    fill(data,seconds);if(cache.size>=MAX_CACHE)cache.delete(cache.keys().next().value);cache.set(key,buffer);return buffer;
  }
  function instrument(type,midi){
    const d=type==='flute'?1.7:type==='bass'?2.1:1.45;
    return cached(type+':'+midi,d,(a)=>{const f=hz(midi),rand=random(hash(type+midi));let smooth=0;
      for(let i=0;i<a.length;i++){const t=i/RATE;let v;
        if(type==='flute'){smooth=smooth*.67+(rand()*2-1)*.33;const phase=TAU*f*t+.018*Math.sin(TAU*4.7*t);v=(Math.sin(phase)+.18*Math.sin(phase*2)+.035*Math.sin(phase*3)+smooth*.065)*Math.exp(-t*.48)*envelope(t,d,.13,.4)*.29;}
        else if(type==='bass'){v=(Math.sin(TAU*f*t)+.15*Math.sin(TAU*f*2*t)+.05*Math.sin(TAU*f*3*t))*Math.exp(-t*1.8)*envelope(t,d,.035,.15)*.35;}
        else{const phase=TAU*f*t;v=(Math.sin(phase)*Math.exp(-t*2.9)+.38*Math.sin(phase*2+.12)*Math.exp(-t*5.8)+.17*Math.sin(phase*3+.3)*Math.exp(-t*8)+.075*Math.sin(phase*5)*Math.exp(-t*13)+(rand()*2-1)*Math.exp(-t*65)*.08)*envelope(t,d,.003,.12)*.34;}
        a[i]=v;
      }
    });
  }
  function effect(name,variant=0){
    const durations={hover:.075,click:.12,open:.29,close:.22,equip:.28,punch:.18,hit:.26,damage:.37,death:1.5,revive:1.2,mount:.44,dismount:.3,step:.19,hoof:.27,drum:.22};
    const d=durations[name]||.2;
    return cached('fx:'+name+':'+variant,d,a=>{const rand=random(hash(name+variant));let low=0,prev=0,phase=0;
      for(let i=0;i<a.length;i++){const t=i/RATE,u=t/d,n=rand()*2-1;low=low*.87+n*.13;const bright=n-prev;prev=n;let v=0;
        if(name==='punch'){v=(low*.95+bright*.055)*Math.pow(Math.sin(PI*u),1.8)*Math.exp(-u*.8)+Math.sin(TAU*92*t)*.11*Math.exp(-t*25);}
        else if(name==='hit'){v=(low*.9*Math.exp(-t*24)+n*.16*Math.exp(-t*53)+Math.sin(TAU*(114*t-95*t*t))*.24*Math.exp(-t*19));}
        else if(name==='damage'){v=(Math.sin(TAU*(125*t-70*t*t))*.34+low*.43)*Math.exp(-t*12);}
        else if(name==='step'||name==='hoof'){
          const stone=[1,4,7].includes(variant),water=variant===0||variant===6||variant===9;
          const pulse=Math.exp(-t*(name==='hoof'?24:32));
          v=(low*(water?.9:stone?.32:.68)+n*(stone?.2:.075))*pulse;
          v+=Math.sin(TAU*(name==='hoof'?86:stone?155:95)*t)*pulse*(name==='hoof'?.36:.12);
          if(water)v+=Math.sin(TAU*(420*t+850*t*t))*.09*Math.exp(-t*24);
          if(variant===5)v+=bright*.17*Math.exp(-t*22);
          if(name==='hoof'&&t>.10)v+=Math.sin(TAU*120*(t-.1))*.2*Math.exp(-(t-.1)*43);
        }
        else if(name==='death'||name==='revive'){
          const notes=name==='death'?[50,45,38]:[62,69,74,77];
          for(let j=0;j<notes.length;j++){const tt=t-j*.14;if(tt>0)v+=Math.sin(TAU*hz(notes[j])*tt)*Math.exp(-tt*3.4)*envelope(tt,d-j*.14,.02,.2)*.20;}
        }
        else if(name==='drum'){v=(Math.sin(TAU*(76*t-54*t*t))*.5+low*.3)*Math.exp(-t*20);}
        else if(name==='mount'||name==='dismount'){v=low*.6*Math.exp(-t*14)+Math.sin(TAU*137*t)*Math.exp(-t*20)*.18;const tt=t-.14;if(tt>0)v+=Math.sin(TAU*92*tt)*Math.exp(-tt*25)*.3;}
        else{
          const f=name==='hover'?960:name==='click'?610:name==='equip'?520:name==='open'?490:660;
          phase+=TAU*(f+(name==='open'?520*u:name==='close'?-340*u:0))/RATE;
          v=(Math.sin(phase)*.25+Math.sin(phase*2.02)*.08+low*.12)*Math.exp(-t*(name==='hover'?42:18));
          if(name==='equip')v+=Math.sin(TAU*1250*t)*Math.exp(-t*34)*.08;
        }
        a[i]=clamp(v*envelope(t,d,.004,.025),-.8,.8);
      }
    });
  }
  function animalBuffer(profile){return cached('animal:'+profile.id,profile.duration,a=>{
    const rand=random(hash(profile.id)),d=profile.duration,f=profile.pitch,k=profile.pulses,family=profile.family;
    let low=0,prev=0,phase=0;
    for(let i=0;i<a.length;i++){
      const t=i/RATE,u=t/d,n=rand()*2-1;low=low*.91+n*.09;const high=n-prev;prev=n;
      const cycle=(u*k)%1,pulse=Math.pow(Math.max(0,Math.sin(PI*clamp(cycle/.78,0,1))),1.5);
      let pitch=f*(1+.06*Math.sin(TAU*5.3*t)),v=0;
      if(['whistle','chitter','yip','screech'].includes(family))pitch*=1+(.25+f/10000)*Math.sin(PI*cycle)-.12*u;
      else if(family==='howl')pitch*=.82+.22*Math.sin(PI*u*.85);
      else if(family==='whinny')pitch*=1.4-.65*u+.12*Math.sin(TAU*(6+u*6)*t);
      else if(family==='bubble')pitch*=1+2.4*cycle;
      else if(family==='hoot')pitch*=1-.13*cycle;
      phase+=TAU*pitch/RATE;
      const sine=Math.sin(phase),harmonic=sine+.38*Math.sin(phase*2)+.16*Math.sin(phase*3)+.08*Math.sin(phase*5);
      if(family==='hoot')v=(sine+.07*Math.sin(phase*2))*pulse*.65;
      else if(family==='howl')v=(sine+.2*Math.sin(phase*2)+low*.09)*Math.pow(Math.sin(PI*u),1.25)*.54;
      else if(family==='whinny')v=(harmonic*.38+low*.2)*Math.sin(PI*u)*(.7+.3*Math.sin(TAU*(7+u*10)*t));
      else if(['rumble','growl','grunt','rasp'].includes(family))v=(harmonic*.32+low*(family==='rasp'?1.8:1.1))*pulse*(.7+.3*Math.sin(TAU*(family==='growl'?33:23)*t));
      else if(['bleat','honk','quack','croak'].includes(family)){const rate=family==='croak'?36:family==='bleat'?17:8;v=(harmonic*.34+low*.35)*pulse*(.66+.34*Math.sin(TAU*rate*t));}
      else if(family==='woodtap'||family==='click'){const decay=Math.exp(-cycle*(family==='woodtap'?22:32));v=(Math.sin(phase)*.5+high*.14)*decay;}
      else if(family==='splash')v=(low*1.5+n*.09+Math.sin(phase+phase*u)*.05)*pulse;
      else if(family==='bubble')v=sine*pulse*.44;
      else if(family==='flutter')v=(high*.12+low*.2)*pulse;
      else if(family==='rustle'||family==='sniff'||family==='hiss')v=(low*.7+high*(family==='hiss'?.12:.06))*pulse;
      else v=(sine*.47+Math.sin(phase*2)*.09+high*.02)*pulse;
      a[i]=clamp(v*envelope(t,d,.014,.07),-.9,.9);
    }
  });}
  function noiseBuffer(kind){return cached('bed:'+kind,6,a=>{
    const rand=random(hash(kind));let low=0,slow=0;
    for(let i=0;i<a.length;i++){const t=i/RATE,n=rand()*2-1;low=low*.93+n*.07;slow=slow*.998+n*.002;
      const swell=.7+.18*Math.sin(TAU*t/6)+.12*Math.sin(TAU*t/3+.7);
      a[i]=(kind==='water'?low*.7+n*.055:kind==='marsh'?low*.3+n*.014+Math.sin(TAU*2840*t)*.014*Math.pow(Math.max(0,Math.sin(TAU*8*t)),5):kind==='fire'?slow*2+low*.3+n*.025:low*.6+slow*2)*swell;
    }
    // Seamless loop: overlap the endpoints, with no abrupt reset or fade gap.
    const blend=Math.floor(RATE*.18);for(let i=0;i<blend;i++){const x=i/blend;a[i]=a[a.length-blend+i]*(1-x)+a[i]*x;}
  });}
  function cleanup(voice){if(voice.cleaned)return;voice.cleaned=true;voices.delete(voice);voice.source.onended=null;for(const n of voice.nodes)disposeNode(n);}
  function stop(voice,fade=.045){if(voice.cleaned||voice.stopping)return;voice.stopping=true;const now=context.currentTime;ramp(voice.gain.gain,0,fade);voice.end=now+fade+.015;try{voice.source.stop(voice.end);}catch{cleanup(voice);}}
  function stopKinds(kinds,fade=.035){for(const voice of voices)if(kinds.includes(voice.kind))stop(voice,fade);}
  function reap(){if(!context)return;for(const voice of voices)if(voice.end<context.currentTime-.1)cleanup(voice);}
  function play(buffer,{kind='sfx',volume=.3,pan=0,at,loop=false,rate=1}={}){
    if(!context||context.state!=='running'||hidden)return false;
    if((kind==='music'?levels.music:levels.sfx)===0)return false;
    reap();
    // Reserve capacity for meaningful combat/UI effects. Refuse rather than
    // accumulate stale scheduled notes when a slow device cannot keep up.
    const softLimit=kind==='music'||kind==='animal'||kind==='ambience'?MAX_VOICES-6:MAX_VOICES;
    if(voices.size>=softLimit){dropped++;return false;}
    const source=node(context.createBufferSource()),gain=node(context.createGain()),nodes=[source,gain];
    const now=context.currentTime,start=Math.max(now,finite(at,now)),vol=clamp(finite(volume,.3),0,.8);
    source.buffer=buffer;source.loop=loop;source.playbackRate.value=clamp(finite(rate,1),.75,1.3);
    gain.gain.setValueAtTime(loop?0:vol,start);if(loop)gain.gain.linearRampToValueAtTime(vol,start+.7);
    source.connect(gain);let out=gain;
    if(context.createStereoPanner){const panner=node(context.createStereoPanner());nodes.push(panner);panner.pan.value=clamp(finite(pan),-1,1);gain.connect(panner);out=panner;}
    out.connect(kind==='music'?musicBus:kind==='ambience'?ambienceBus:sfxBus);
    const voice={source,gain,nodes,kind,start,end:loop?Infinity:start+buffer.duration/source.playbackRate.value+.035,cleaned:false,stopping:false};
    voices.add(voice);peakVoices=Math.max(peakVoices,voices.size);source.onended=()=>cleanup(voice);
    try{source.start(start);if(!loop)source.stop(voice.end);}catch{cleanup(voice);return false;}
    played++;return true;
  }
  function applyLevels(){if(!context)return;ramp(master.gain,hidden?0:.72,.08);ramp(musicBus.gain,levels.music/100*.65*(paused?.32:1),.09);ramp(sfxBus.gain,levels.sfx/100*.72,.045);ramp(ambienceBus.gain,levels.sfx/100*.48*(paused?.2:1),.25);ramp(wetBus.gain,levels.music===0?0:.19,.09);}
  function duck(){if(!context)return;duckUntil=context.currentTime+.36;ramp(musicDuck.gain,.68,.025);}
  function ambience(){
    if(!context||hidden||levels.sfx===0)return;
    const key=scene==='menu'?'menu':String(game.biome);if(ambientKey===key)return;ambientKey=key;stopKinds(['ambience'],.75);
    const biome=scene==='menu'?3:game.biome,wet=biome===0||biome===6||biome===9;
    ramp(ambientFilter.frequency,biome===5?850:(biome===4||biome===10)?1200:1900,.9);
    play(noiseBuffer('wind'),{kind:'ambience',loop:true,volume:biome===5?.32:(biome===4||biome===10)?.29:.18,pan:-.16});
    if(wet||biome===7)play(noiseBuffer(biome===7?'fire':(biome===6||biome===9)?'marsh':'water'),{kind:'ambience',loop:true,volume:wet?.29:.23,pan:.27});
    else if(scene==='menu'||biome===3||biome===8)play(noiseBuffer('marsh'),{kind:'ambience',loop:true,volume:.07,pan:.34});
  }
  function scheduleMusic(){
    if(levels.music===0)return;
    const now=context.currentTime,menu=scene==='menu',seconds=60/(menu?86:73)/2;
    if(nextBeat<now-.1)nextBeat=now+.04;
    let scheduled=0;
    while(nextBeat<now+.17&&scheduled++<3){
      const n=beat%64,part=Math.floor(n/16),note=(menu?MENU:FIELD)[n];
      if(note!==null)play(instrument('lute',note),{kind:'music',volume:menu?.40:.29,pan:n%2?-.19:.23,at:nextBeat});
      if(n%8===0)play(instrument('bass',[38,36,35,33][part]),{kind:'music',volume:.34,pan:-.04,at:nextBeat});
      if((menu?n%16===4:n%16===8))play(instrument('flute',(menu?[74,72,71,69]:[77,76,74,72])[part]),{kind:'music',volume:menu?.22:.19,pan:.16,at:nextBeat+.018});
      if(menu&&n%8===4)play(effect('drum'),{kind:'music',volume:.105,pan:-.27,at:nextBeat});
      beat++;nextBeat+=seconds;
    }
  }
  function animalSound(id,options={}){
    const p=SPECIES[id];if(!p||scene!=='game'||paused||hidden||levels.sfx===0)return false;
    const now=context.currentTime,key=String(options.id||id),last=animalCooldowns.get(key)??-Infinity;
    if(now-last<(options.hurt?2.7:8))return false;
    if([...voices].filter(v=>v.kind==='animal'&&!v.stopping).length>=2)return false;
    const distance=clamp(finite(options.distance),0,p.radius),falloff=Math.pow(Math.max(0,1-distance/p.radius),1.45);
    if(falloff<=.025)return false;
    const ok=play(animalBuffer(p),{kind:'animal',volume:p.volume*falloff*(options.hurt?.65:1),pan:options.pan,rate:options.hurt?1.12:1+(hash(key)%7-3)*.009});
    if(ok){animalCooldowns.set(key,now);animalCalls++;if(animalCooldowns.size>128)animalCooldowns.delete(animalCooldowns.keys().next().value);}
    return ok;
  }
  function worldSounds(){
    if(scene!=='game'||paused||hidden||levels.sfx===0||context.currentTime-lastUpdate>.4)return;
    const now=context.currentTime;
    if(game.walking){if(now>=nextStep){const mounted=game.mounted;play(effect(mounted?'hoof':'step',game.biome),{kind:'step',volume:mounted?.35:.27,pan:foot++%2?.08:-.08});nextStep=now+(mounted?.34:.43);steps++;}}
    else nextStep=now+.06;
    if(now<nextAnimal)return;
    nextAnimal=now+2.3+(hash(callCounter++)%170)/100;
    const player=game.player,candidates=[];
    for(const a of game.animals){const speciesId=a.speciesId||a.species?.id,p=SPECIES[speciesId];if(!p||a.health<=0||!Number.isFinite(a.x)||!Number.isFinite(a.y))continue;
      const dx=a.x-player.x,dy=a.y-player.y,distance=Math.hypot(dx,dy);if(distance>=p.radius)continue;
      const last=animalCooldowns.get(String(a.id||speciesId))??-Infinity;if(now-last<8)continue;
      candidates.push({id:a.id,speciesId,distance,pan:clamp(dx/12,-.85,.85),score:distance/p.radius+(hash(a.id+':'+callCounter)%100)/300});
    }
    candidates.sort((a,b)=>a.score-b.score);if(candidates[0])animalSound(candidates[0].speciesId,candidates[0]);
  }
  function tick(){if(!context||context.state!=='running'||hidden||disposed)return;reap();ambience();scheduleMusic();worldSounds();if(duckUntil&&context.currentTime>duckUntil){duckUntil=0;ramp(musicDuck.gain,1,.28);}}
  function startTicker(){if(ticker!==null)return;ticker=root.setInterval(tick,80);}
  function stopTicker(){if(ticker!==null){root.clearInterval(ticker);ticker=null;}}
  function createGraph(){
    master=own(context.createGain());musicBus=own(context.createGain());musicDuck=own(context.createGain());sfxBus=own(context.createGain());ambienceBus=own(context.createGain());ambientFilter=own(context.createBiquadFilter());wetBus=own(context.createGain());
    ambientFilter.type='lowpass';ambientFilter.frequency.value=1700;
    const lowpass=own(context.createBiquadFilter());lowpass.type='lowpass';lowpass.frequency.value=4600;
    musicBus.connect(musicDuck);musicDuck.connect(lowpass);lowpass.connect(master);sfxBus.connect(master);ambienceBus.connect(ambientFilter);ambientFilter.connect(master);
    // Short, dark algorithmically generated room. It does not contain recordings.
    if(context.createConvolver){let reverb=null;try{
      reverb=own(context.createConvolver());
      // Unlike a BufferSource, ConvolverNode requires the buffer's sample rate
      // to exactly match its context (commonly 44.1 or 48 kHz, not our 22.05 kHz).
      const impulseRate=context.sampleRate,impulse=context.createBuffer(2,Math.floor(impulseRate*1.35),impulseRate);
      for(let c=0;c<2;c++){const a=impulse.getChannelData(c),rand=random(404+c);for(let i=0;i<a.length;i++)a[i]=(rand()*2-1)*Math.pow(1-i/a.length,3)*.13;}
      reverb.buffer=impulse;musicDuck.connect(reverb);reverb.connect(wetBus);wetBus.connect(master);
    }catch{if(reverb){graph.splice(graph.indexOf(reverb),1);disposeNode(reverb);}/* Optional reverb must never silence the dry path. */}}
    let output=master;
    if(context.createDynamicsCompressor){const limiter=own(context.createDynamicsCompressor());limiter.threshold.value=-13;limiter.knee.value=10;limiter.ratio.value=4;limiter.attack.value=.006;limiter.release.value=.18;master.connect(limiter);output=limiter;}
    if(context.createAnalyser){analyser=own(context.createAnalyser());analyser.fftSize=512;analyserData=new Float32Array(analyser.fftSize);output.connect(analyser);analyser.connect(context.destination);}else output.connect(context.destination);
    master.gain.value=0;musicBus.gain.value=0;sfxBus.gain.value=0;ambienceBus.gain.value=0;musicDuck.gain.value=1;wetBus.gain.value=0;applyLevels();graphReady=true;lastError=null;
  }
  function releaseContext(){
    stopTicker();const old=context;if(old)old.onstatechange=null;
    for(const v of [...voices]){try{v.source.stop();}catch{/* Already stopped. */}cleanup(v);}
    for(const n of graph)disposeNode(n);graph.length=0;cache.clear();cooldowns.clear();animalCooldowns.clear();
    context=null;graphReady=false;unlocked=false;analyser=null;analyserData=null;ambientKey='';
    lastUpdate=-Infinity;lastWalking=false;game.walking=false;duckUntil=0;nextStep=0;beat=0;
    try{Promise.resolve(old?.close?.()).catch(()=>{});}catch{/* A closed device needs no further cleanup. */}
  }
  function activate(current){
    if(disposed||hidden||context!==current||!graphReady||current.state!=='running')return false;
    unlocked=true;
    // Recover the muted master even when a pending suspend has not completed.
    applyLevels();
    if(ticker===null){nextBeat=current.currentTime+.045;nextAnimal=current.currentTime+2.5;startTicker();tick();}
    return true;
  }
  function suspendContext(current){
    try{Promise.resolve(current.suspend()).then(()=>{
      // Visibility can change before the audio thread finishes suspending.
      if(!disposed&&!hidden&&context===current)unlock();
    }).catch(()=>{});}catch{/* Device may already be closed. */}
  }
  function unlock(){
    if(disposed||hidden)return Promise.resolve(false);
    if(unlocked&&context?.state==='running')return Promise.resolve(activate(context));
    try{
      if(context?.state==='closed')releaseContext();
      if(!context){const Audio=root.AudioContext||root.webkitAudioContext;if(!Audio)return Promise.resolve(false);context=new Audio();createGraph();
        const current=context;current.onstatechange=()=>{
          if(disposed||context!==current)return;
          if(current.state!=='running')stopTicker();
          else if(hidden)suspendContext(current);
          else if(unlocked)activate(current);
        };
      }
      const current=context;
      // Each gesture must call resume synchronously, even if an earlier resume
      // promise is still waiting for permission. Never gate retries on it.
      const resume=current.state==='suspended'||current.state==='interrupted'?current.resume():Promise.resolve();
      return Promise.resolve(resume).then(()=>{
        if(context!==current||disposed)return false;
        if(hidden){if(current.state==='running')suspendContext(current);return false;}
        return activate(current);
      }).catch(()=>false);
    }catch(error){
      lastError=typeof error?.name==='string'?error.name:'AudioInitializationError';
      releaseContext();return Promise.resolve(false);
    }
  }
  function setLevels(value={}){let changed=false;for(const k of ['music','sfx'])if(Number.isFinite(value[k])){const next=clamp(value[k],0,100);if(next!==levels[k]){levels[k]=next;changed=true;}}
    if(!changed)return {...levels};
    if(context){applyLevels();if(levels.music===0)stopKinds(['music']);if(levels.sfx===0){stopKinds(['sfx','step','animal','ambience']);ambientKey='';}else ambience();}return {...levels};
  }
  function setScene(value){if(value!=='menu'&&value!=='game')return;if(scene===value)return;scene=value;paused=false;game.walking=false;lastWalking=false;lastUpdate=-Infinity;ambientKey='';animalCooldowns.clear();
    if(context){stopKinds(['music','animal','step','sfx'],.09);beat=0;nextBeat=context.currentTime+.15;nextAnimal=context.currentTime+2.5;nextStep=context.currentTime+.08;applyLevels();ambience();}
  }
  function setPaused(value){const next=!!value;if(paused===next)return;paused=next;game.walking=false;lastWalking=false;lastUpdate=-Infinity;
    if(context){if(paused)stopKinds(['animal','step','sfx']);nextStep=context.currentTime+.08;nextAnimal=context.currentTime+2.5;applyLevels();}
  }
  function event(name,options={}){
    name=ALIASES[name]||name;if(!context||!unlocked||context.state!=='running'||hidden||disposed||levels.sfx===0)return false;
    if(name==='animal')return animalSound(options.speciesId||options.species,options);
    if(!UI_NAMES.has(name)&&!WORLD_NAMES.has(name))return false;
    if(WORLD_NAMES.has(name)&&(scene!=='game'||(paused&&!['death','revive'].includes(name))))return false;
    const now=context.currentTime;if(now-(cooldowns.get(name)??-Infinity)<COOLDOWNS[name])return false;
    cooldowns.set(name,now);
    if(name==='death')stopKinds(['animal','step','sfx']);
    const volume=name==='hover'?.23:name==='click'?.33:name==='punch'?.43:name==='hit'?.62:name==='damage'?.58:.38;
    const ok=play(effect(name),{kind:'sfx',volume,pan:options.pan});
    if(ok){lastEvent=name;if(!['hover','click'].includes(name))duck();}
    if(name==='hit'){const a=options.animal||options;const id=a.speciesId||a.species?.id||(typeof a.species==='string'?a.species:null);if(id)animalSound(id,{id:a.id,pan:options.pan,hurt:true});}
    return ok;
  }
  function updateGame(value={}){
    if(Number.isInteger(value.biome)&&value.biome>=0&&value.biome<11)game.biome=value.biome;
    game.walking=!!value.walking;game.mounted=!!value.mounted;
    if(value.player&&Number.isFinite(value.player.x)&&Number.isFinite(value.player.y))game.player={x:value.player.x,y:value.player.y};
    if(Array.isArray(value.animals))game.animals=value.animals.slice(0,50);
    if(context){lastUpdate=context.currentTime;if(!game.walking&&lastWalking)stopKinds(['step'],.025);if(game.walking&&!lastWalking)nextStep=context.currentTime+.035;lastWalking=game.walking;}
  }
  function visibility(){hidden=!!root.document?.hidden;if(!context)return;
    if(hidden){stopTicker();game.walking=false;lastWalking=false;lastUpdate=-Infinity;stopKinds(['music','animal','step','sfx','ambience'],.02);ambientKey='';ramp(master.gain,0,.02);suspendContext(context);}
    else{unlock();}
  }
  function getState(){let rms=0,peak=0;if(analyser?.getFloatTimeDomainData&&context?.state==='running'){analyser.getFloatTimeDomainData(analyserData);let sum=0;for(const x of analyserData){sum+=x*x;peak=Math.max(peak,Math.abs(x));if(Math.abs(x)>=.999)sampledClips++;}rms=Math.sqrt(sum/analyserData.length);}
    const active={music:0,sfx:0,animal:0,step:0,ambience:0};for(const v of voices)active[v.kind]=(active[v.kind]||0)+1;
    return {version:1,supported:!!(root.AudioContext||root.webkitAudioContext),graphReady,lastError,sampleRate:context?.sampleRate||0,unlocked,contextState:context?.state||'locked',scene,paused,hidden,levels:{...levels},voices:voices.size,activeVoices:voices.size,totalVoices:played,lastEvent,rms,peak,sampledClips,maxVoices:MAX_VOICES,peakVoices,nodes:nodeCount,peakNodes:maxNodes,persistentNodes:graph.length,active,cacheSize:cache.size,cacheLimit:MAX_CACHE,speciesCount:rows.length,familyCount:new Set(rows.map(r=>r[1])).size,played,dropped,animalCalls,steps,scheduled:voices.size>0,tickerActive:ticker!==null};
  }
  function dispose(){disposed=true;root.document?.removeEventListener?.('visibilitychange',visibility);releaseContext();}
  root.document?.addEventListener?.('visibilitychange',visibility);
  root.BeastAudio=Object.freeze({unlock,setLevels,setScene,setPaused,event,updateGame,getState,dispose,SPECIES});
})(typeof window!=='undefined'?window:globalThis);
