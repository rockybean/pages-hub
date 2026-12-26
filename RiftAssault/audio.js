// Original adaptive synth score: ambient command deck, driving battle, and boss escalation.
export class Soundtrack {
 constructor(){this.ctx=null;this.mode='menu';this.step=0;this.next=0;this.enabled=true;try{this.enabled=localStorage.getItem('rift-assault-audio')!=='off';}catch{}this.musicVolume=.8;this.effectsVolume=.85;try{const v=JSON.parse(localStorage.getItem('rift-assault-volumes')||'{}');for(const k of ['music','effects'])if(Number.isFinite(v[k]))this[k+'Volume']=Math.max(0,Math.min(1,v[k]));}catch{}this.bus='music';this.lastShot=0;this.lastEnemy=-1;this.lastKill=-1;this.lastBossWarning=-1;this.lastBossAttack=-1;this.combat={wave:1,boss:false};this.nodes=new Set();}
 async unlock(){try{if(!this.ctx){const C=window.AudioContext||window.webkitAudioContext;if(!C)return false;this.ctx=new C();this.master=this.ctx.createGain();this.musicGain=this.ctx.createGain();this.effectsGain=this.ctx.createGain();this.musicGain.gain.value=this.musicVolume;this.effectsGain.gain.value=this.effectsVolume;this.musicAnalyser=this.ctx.createAnalyser();this.effectsAnalyser=this.ctx.createAnalyser();this.musicAnalyser.fftSize=256;this.effectsAnalyser.fftSize=256;this.musicGain.connect(this.musicAnalyser);this.musicAnalyser.connect(this.master);this.effectsGain.connect(this.effectsAnalyser);this.effectsAnalyser.connect(this.master);this.master.gain.value=this.enabled?.58:0;this.compressor=this.ctx.createDynamicsCompressor();this.compressor.threshold.value=-16;this.compressor.ratio.value=5;this.analyser=this.ctx.createAnalyser();this.analyser.fftSize=256;this.samples=new Float32Array(256);this.master.connect(this.compressor);this.compressor.connect(this.analyser);this.analyser.connect(this.ctx.destination);this.noise=this.ctx.createBuffer(1,this.ctx.sampleRate,this.ctx.sampleRate);const a=this.noise.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;this.next=this.ctx.currentTime+.03;this.timer=setInterval(()=>this.schedule(),30);}if(this.ctx.state!=='running')await this.ctx.resume();this.schedule();return this.ctx.state==='running';}catch{return false;}}
 setVolume(kind,value){if(!['music','effects'].includes(kind))return;this[kind+'Volume']=Math.max(0,Math.min(1,Number(value)||0));try{localStorage.setItem('rift-assault-volumes',JSON.stringify({music:this.musicVolume,effects:this.effectsVolume}));}catch{}if(this.ctx)this[kind+'Gain'].gain.setTargetAtTime(this[kind+'Volume'],this.ctx.currentTime,.02);}
 setMode(mode){if(this.mode!==mode){this.mode=mode;this.step=0;if(this.ctx)this.next=this.ctx.currentTime+.025;}}
 setCombat(wave,boss){this.combat={wave,boss:!!boss};}
 toggle(){this.enabled=!this.enabled;try{localStorage.setItem('rift-assault-audio',this.enabled?'on':'off');}catch{}if(this.master)this.master.gain.setTargetAtTime(this.enabled?.58:0,this.ctx.currentTime,.03);this.unlock();return this.enabled;}
 tone(freq,time,duration,volume=.1,type='triangle',end){if(!this.ctx)return;const o=this.ctx.createOscillator(),g=this.ctx.createGain();o.type=type;o.frequency.setValueAtTime(freq,time);if(end)o.frequency.exponentialRampToValueAtTime(end,time+duration);g.gain.setValueAtTime(.0001,time);g.gain.exponentialRampToValueAtTime(volume,time+.008);g.gain.exponentialRampToValueAtTime(.0001,time+duration);o.connect(g);g.connect(this.bus==='effects'?this.effectsGain:this.musicGain);o.start(time);o.stop(time+duration+.01);o.onended=()=>{o.disconnect();g.disconnect();};}
 hiss(time,duration,volume,freq=6000){const n=this.ctx.createBufferSource(),f=this.ctx.createBiquadFilter(),g=this.ctx.createGain();n.buffer=this.noise;f.type='highpass';f.frequency.value=freq;g.gain.setValueAtTime(volume,time);g.gain.exponentialRampToValueAtTime(.0001,time+duration);n.connect(f);f.connect(g);g.connect(this.bus==='effects'?this.effectsGain:this.musicGain);n.start(time);n.stop(time+duration);n.onended=()=>{n.disconnect();f.disconnect();g.disconnect();};}
 schedule(){if(!this.ctx||this.ctx.state!=='running'||document.hidden)return;const now=this.ctx.currentTime;if(this.next<now-.2)this.next=now+.02;while(this.next<now+.12){this.beat(this.step++,this.next);this.next+=60/(this.mode==='battle'?(this.combat.boss?152:140):100)/4;}}
 beat(i,t){
  if(!this.enabled)return;this.bus='music';const battle=this.mode==='battle',boss=battle&&this.combat.boss,quiet=this.mode==='pause'?.25:1;
  const bar=Math.floor(i/16)%16,s=i%16,root=[73.416,65.406,58.27,65.406][Math.floor(bar/4)],section=Math.floor(bar/4);
  // Slow layered harmony in the hangar; persistent harmonic progression in combat.
  if(s===0)for(const n of [0,3,7,14])this.tone(root*2*2**(n/12),t,battle?1.5:2.2,.014*quiet,'sine');
  if(!battle){
   if(s===0||s===8)this.tone(root,t,.8,.055*quiet,'triangle');
   if(s%4===0)this.tone(root*4*2**([0,7,10,15][(s/4+section)%4]/12),t,.55,.025*quiet,'sine');
   if(s===4||s===12)this.hiss(t,.07,.016*quiet,5200);
   if(s===14)this.tone(root*8,t,.32,.012*quiet,'triangle');if(s===6||s===10)this.tone(root*4*2**([3,7,10,14][(bar+s)%4]/12),t,.45,.013*quiet,'triangle');if(s===15&&bar%4===3)this.hiss(t,.15,.008*quiet,2800);return;
  }
  const v=quiet;
  if(s%4===0||(boss&&s===10)){this.tone(155,t,.18,.24*v,'sine',42);this.hiss(t,.012,.035*v,4500);}
  if(s===4||s===12){this.hiss(t,.14,.085*v,1700);this.tone(185,t,.09,.055*v,'triangle',75);}
  if(s%2===0||section===3||boss)this.hiss(t,s===14?.075:.023,(s%2?.018:.036)*v,7200);
  const bass=[0,0,7,0,0,12,10,7];if(s%2===0)this.tone(root*2**(bass[(s/2+section)%8]/12),t,.15,.085*v,'triangle');
  const notes=section%2?[0,3,7,10,12,10,7,3]:[0,7,12,15,12,7,10,7];
  if(s%2===0||boss){const freq=root*4*2**(notes[(s+bar)%8]/12);this.tone(freq,t,.12,.033*v,'triangle');this.tone(freq,t+.19,.10,.008*v,'sine');}
  if(section>=2&&s%4===2)this.tone(root*8*2**([7,3,0,10][Math.floor(s/4)]/12),t,.25,.021*v,'sine');
  if(boss&&(s===6||s===14)){this.tone(root*2,t,.16,.032*v,'sawtooth',root);this.hiss(t,.05,.025*v,2200);}
  if(section>=1&&s===3)this.tone(root*8*2**(7/12),t,.19,.014*v,'sine');if(section===3&&s===11)this.tone(root*8,t,.32,.018*v,'triangle');
  if(bar%4===3&&s>=14){this.hiss(t,.055,.045*v,2400);this.tone(150,t,.08,.035*v,'triangle',65);}
 }
 effect(type,details={}){
  if(!this.ctx||this.ctx.state!=='running'||!this.enabled)return;this.bus='effects';const t=this.ctx.currentTime;
  if(type==='weaponFire'){this.lastWeapon??={};const id=details.equipment||'plasma';if(t-(this.lastWeapon[id]??-10)<.16)return;this.lastWeapon[id]=t;if(id==='rail'){this.tone(1600,t,.17,.045,'sawtooth',90);this.tone(72,t,.3,.065,'sine',30);this.hiss(t,.09,.035,4300);}else if(id==='tesla'){for(let i=0;i<3;i++)this.tone(460+i*370,t+i*.035,.055,.033,'square',150+i*80);this.hiss(t,.12,.025,5200);}else if(id==='scatter'){this.hiss(t,.13,.065,1800);this.tone(105,t,.16,.07,'triangle',37);}else if(id==='drone'){this.tone(1160,t,.06,.027,'triangle',540);this.tone(330,t,.08,.025,'sine',180);}else{this.tone(360,t,.28,.065,'sine',55);this.tone(680,t+.025,.18,.025,'triangle',120);this.hiss(t,.22,.026,2100);}}
  else if(type==='shot'){if(t-this.lastShot<.07)return;this.lastShot=t;this.tone(780,t,.045,.045,'square',220);this.tone(120,t,.06,.055,'triangle',65);this.hiss(t,.026,.032,4200);}
  else if(type==='enemyShot'){if(t-this.lastEnemy<.16)return;this.lastEnemy=t;this.tone(details.boss?190:300,t,.12,.038,'sawtooth',90);this.hiss(t,.03,.018,1600);}
  else if(type==='ultimateWarning'){if(t-(this.lastUltimateWarning??-10)<1)return;this.lastUltimateWarning=t;this.tone(330,t,.15,.045,'triangle',660);this.tone(440,t+.22,.15,.045,'triangle',880);this.tone(550,t+.44,.18,.04,'sine',1100);}
  else if(type==='ultimateAttack'){if(t-(this.lastUltimateAttack??-10)<.2)return;this.lastUltimateAttack=t;this.tone(70,t,.42,.085,'sine',24);this.hiss(t,.25,.045,1400);this.tone(700,t,.16,.035,'sawtooth',170);}
  else if(type==='bossWarning'){if(t-this.lastBossWarning<.7)return;this.lastBossWarning=t;this.tone(540,t,.11,.045,'triangle',720);this.tone(720,t+.15,.12,.038,'sine',960);}
  else if(type==='bossAttack'){if(t-this.lastBossAttack<.16)return;this.lastBossAttack=t;if(details.kind==='beam'){this.tone(170,t,.24,.055,'sawtooth',660);this.hiss(t,.18,.025,3200);}else if(details.kind==='ring'){this.tone(115,t,.48,.075,'sine',35);this.tone(320,t,.2,.03,'triangle',80);}else{this.tone(95,t,.26,.065,'sine',32);this.hiss(t,.19,.035,800);this.tone(950,t,.08,.023,'triangle',270);}}
  else if(type==='beam'){this.tone(220,t,.65,.07,'sawtooth',880);this.tone(110,t,.7,.05,'triangle',55);this.hiss(t,.5,.025,3500);}
  else if(type==='blast'||type==='kill'){
   if(type==='kill'&&t-this.lastKill<.04)return;this.lastKill=t;
   const big=type==='blast'||details.boss;this.tone(big?72:95,t,big?.65:.27,big?.2:.12,'sine',25);this.hiss(t,big?.55:.2,big?.18:.105,450);
   this.tone(155,t+.025,.11,.045,'sawtooth',40);this.tone(1400,t+.04,.08,.025,'triangle',280);
   if(big){this.hiss(t+.12,.45,.06,1300);this.tone(40,t+.14,.5,.09,'sine',22);}
  }else if(type==='hit'){this.tone(180,t,.15,.12,'square',50);this.hiss(t,.12,.075,900);this.tone(960,t,.035,.03,'sine');}
  else if(type==='wave'){this.tone(110,t,.25,.055,'triangle',220);this.tone(440,t+.08,.18,.035,'sine');}
  else if(type==='waveGrowth'){return;}
  else if(type==='denied'){this.tone(180,t,.12,.055,'triangle',100);this.tone(100,t+.1,.12,.04,'sine');}
  else if(type==='upgrade'){[0,7,12,19].forEach((n,i)=>this.tone(330*2**(n/12),t+i*.075,.3,.065));}
  else if(type==='victory'){[0,4,7,12,16,19].forEach((n,i)=>this.tone(330*2**(n/12),t+i*.13,.5,.075));this.tone(82.4,t,.8,.075,'sine');}
  else if(type==='defeat'){[0,-3,-7,-12].forEach((n,i)=>this.tone(220*2**(n/12),t+i*.18,.4,.065));this.hiss(t,.65,.035,700);}
  else{this.tone(850,t,.04,.038,'sine',1150);this.tone(1700,t+.035,.045,.018,'triangle');}
 }
 meter(kind){const a=kind==='music'?this.musicAnalyser:kind==='effects'?this.effectsAnalyser:this.analyser;if(!a)return 0;a.getFloatTimeDomainData(this.samples);return Math.sqrt(this.samples.reduce((a,x)=>a+x*x,0)/this.samples.length);}
}
