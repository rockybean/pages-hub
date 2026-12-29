// A single island wallet and sticker collection. Shop progress keeps its
// original keys, so an update leaves existing customers and albums intact.
window.Island = (() => {
 'use strict';
 const friends = [
  ['seal','海豹店长'],['rainbow','笑脸彩虹'],['bee','小蜜蜂'],['bunny','草莓兔'],
  ['panda','奶茶熊猫'],['pup','柠檬小狗'],['kitty','美人鱼猫'],['dino','小恐龙'],
  ['pony','独角兽'],['astronaut','太空仓鼠'],['bear','游泳小熊'],['crab','小螃蟹'],['whale','喷水鲸鱼']
 ];
 const themes=[
  {key:'beach',name:'海风小屋',price:0},
  {key:'blossom',name:'樱花花园',price:20},
  {key:'stars',name:'星星城堡',price:40}
 ];
 const storeKey='sweet-island-1';
 const studioKey='sweet-postcard-1';
 function load(key,defaults) {
  try{return {...defaults,...JSON.parse(localStorage.getItem(key))}}catch{return defaults}
 }
 function store(key,value) {
  try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}
 }
 const book=load(storeKey,{unlocked:3,newStar:false,music:true,skins:['beach'],theme:'beach',projects:[],fruits:[]});
 const postcard=load(studioKey,{back:'beach',pieces:[]});
 let scene='',leave=null,lastHint='',prizeTimer,whisperTimer,epoch=0;
 let songSource=null,songGain=null,decoding=false,activated=false;
 // A single locally cached sample reel for the dispenser, fruit, ice and juice.
 const cues={
  flow:[.12,1.7,.88],candy:[1.96,1.71,1.29],plop:[3.81,.58,1],water:[4.53,1.28,1.45],
  juice:[5.95,1.59,1.32],frost:[7.68,1.65,1.32],bite:[9.47,.36,.75],
  shimmer:[9.97,.65,1],photo:[10.76,1.05,1],double:[11.95,.645,1]
 };
 let reel=null,loadingReel=false;
 const playing=new Set();
 function loadEffects(){
  if(!audioCtx||reel||loadingReel||muted)return;
  loadingReel=true;
  fetch(effectsTrack).then(res=>res.arrayBuffer()).then(data=>audioCtx.decodeAudioData(data))
   .then(buffer=>{reel=buffer}).catch(()=>{}).finally(()=>{loadingReel=false});
 }
 function stopEffects(){
  playing.forEach(source=>source.stop());
  playing.clear();
 }
 function effect(name,level=.28,delay=0,rate=1){
  if(!reel||muted||document.hidden||!audioCtx)return;
  const [offset,duration,speed]=cues[name];
  const node=audioCtx.createBufferSource(),gain=audioCtx.createGain();
  node.buffer=reel;
  node.playbackRate.value=speed*rate;
  gain.gain.value=level;
  node.connect(gain).connect(audioCtx.destination);
  playing.add(node);
  node.onended=()=>playing.delete(node);
  node.start(audioCtx.currentTime+delay,offset,duration);
  return ()=>{if(playing.delete(node))node.stop()};
 }
 const speakText='点一下建筑去玩，或者点小海豹贴贴纸吧！';
 const image=(name,cls='')=>{
  const pic=new Image();
  pic.className=cls;
  pic.alt='';
  pic.src=art(name);
  return pic;
 };
 function persist(){
  if(!store(storeKey,book))whisper('空间不够啦，今天的新作品暂时留在这里。');
 }
 function whisper(text,time=2350){
  clearTimeout(whisperTimer);
  $('whisper').hidden=!text;
  $('whisper').textContent=text;
  if(text)whisperTimer=setTimeout(()=>whisper(''),time);
 }
 // Let the tablet speak in its own Chinese voice. Visual prompts stay in
 // each game even on devices which have no installed Mandarin voice.
 function speak(text,manual=false){
  if(!text||document.hidden)return;
  if(manual)whisper(text,Math.max(2800,text.length*145));
  if(muted)return;
  stopVoice();
  if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)return;
  const request=new SpeechSynthesisUtterance(text);
  request.lang='zh-CN';
  request.pitch=1.17;
  request.rate=.91;
  const voices=speechSynthesis.getVoices();
  const cn=voices.find(v=>/^zh[-_](CN|Hans)/i.test(v.lang))||voices.find(v=>/^zh/i.test(v.lang));
  if(cn)request.voice=cn;
  try{speechSynthesis.speak(request)}catch{}
 }
 // Web Audio keeps the music soft on iOS, where HTMLMediaElement.volume
 // cannot reliably be changed. A gesture is required to start or resume.
 function playSong(){
  if(!activated||document.hidden||muted||!book.music||!audioCtx)return;
  if(audioCtx.state!=='running')audioCtx.resume().catch(()=>{});
  if(songSource||decoding)return;
  decoding=true;
  fetch(song)
   .then(response=>response.arrayBuffer())
   .then(data=>audioCtx.decodeAudioData(data))
   .then(buffer=>{
    songSource=audioCtx.createBufferSource();
    songSource.buffer=buffer;
    songSource.loop=true;
    songGain=audioCtx.createGain();
    songGain.gain.value=0;
    songSource.connect(songGain).connect(audioCtx.destination);
    songSource.start();
    syncSong();
   })
   .catch(()=>{if(!muted&&book.music)whisper('音乐还没准备好，点音符再试试')})
   .finally(()=>{decoding=false});
 }
 function syncSong(){
  if(!songGain)return;
  const active=book.music&&!muted&&!document.hidden;
  const target=active ? .13 : 0;
  songGain.gain.setTargetAtTime(target,audioCtx.currentTime,.055);
 }
 function audio(){
  updateSound();
  $('volume').innerHTML=icon(muted?'mute':'sound');
  $('volume').setAttribute('aria-pressed',!muted);
  $('volume').setAttribute('aria-label',muted?'开启声音':'关闭声音');
  $('music').innerHTML=icon(book.music&&!muted?'music':'pause');
  $('music').setAttribute('aria-pressed',book.music&&!muted);
  $('music').setAttribute('aria-label',book.music&&!muted?'关闭背景音乐':'开启背景音乐');
  $('listen').innerHTML=icon(muted?'mute':'sound');
  $('listen').setAttribute('aria-label',muted?'开启声音并听提示':'再听一遍提示');
  if(muted)stopEffects();
  syncSong();
  playSong();
 }
 function openAudio(){
  if(muted)return;
  try{
   audioCtx??=new (window.AudioContext||window.webkitAudioContext)();
   if(audioCtx.state!=='running')audioCtx.resume().catch(()=>{});
   activated=true;loadEffects();
   playSong();
  }catch{}
 }
 for(const type of ['pointerdown','touchend','keydown']){
  document.addEventListener(type,openAudio,{capture:true,passive:true});
 }
 function silence(){
  stopVoice();
  stopEffects();
  if(audioCtx?.state==='running')audioCtx.suspend().catch(()=>{});
 }
 window.addEventListener('pagehide',silence);
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden)silence();
  else if(activated){openAudio();syncSong()}
 });
 $('music').onclick=()=>{
  book.music=muted||!book.music;
  muted=false;openAudio();persist();save();audio();sound();
 };
 $('volume').onclick=()=>{
  muted=!muted;stopVoice();save();openAudio();audio();sound();
  if(!muted)speak(speakText);
 };
 $('listen').onclick=()=>{
  if(muted){muted=false;save();openAudio();audio()}
  sound();speak(lastHint,true);
 };
 function fullscreen(){
  const active=document.fullscreenElement||document.webkitFullscreenElement;
  for(const button of [$('expand'),$('full')]){
   button.innerHTML=icon(active?'exit':'full');
   button.setAttribute('aria-label',active?'退出全屏':'全屏');
   button.hidden=!(document.fullscreenEnabled||document.webkitFullscreenEnabled);
  }
 }
 function toggleFull(){
  const d=document,el=d.documentElement;
  const fail=()=>whisper('在 Safari 里添加到主屏幕，就能全屏玩啦');
  try{
   if(d.fullscreenElement||d.webkitFullscreenElement)(d.exitFullscreen||d.webkitExitFullscreen).call(d)?.catch(fail);
   else (el.requestFullscreen||el.webkitRequestFullscreen).call(el)?.catch(fail);
  }catch{fail()}
 }
 $('expand').onclick=$('full').onclick=toggleFull;
 document.addEventListener('fullscreenchange',fullscreen);
 document.addEventListener('webkitfullscreenchange',fullscreen);

 function updateMap(){
  $('purse').textContent=coins;
  $('purse').classList.toggle('wideValue',coins>=1000);
  $('purse').classList.toggle('longValue',coins>=10000);
  $('newStar').hidden=!book.newStar;
  $('closet').setAttribute('aria-label','装扮小铺，还有'+coins+'枚金币');
  $('game').dataset.look=book.theme;
  $('scenery').style.backgroundImage='url("'+(book.theme==='beach'?assets.bg:art(book.theme))+'")';
 }
 function notify(pic,label,amount=0){
  const bar=$('prize');
  clearTimeout(prizeTimer);
  bar.replaceChildren(pic,document.createTextNode(label));
  if(amount){
   const text=document.createElement('b');
   text.textContent='+'+amount;
   bar.append(image('coin','coin'),text);
  }
  bar.hidden=false;
  if(!gentle.matches)bar.animate([
   {transform:'translate(-50%,-140%) scale(.8)'},
   {transform:'translate(-50%,7%) scale(1.04)'},
   {transform:'translate(-50%,0)'}
  ],{duration:340,easing:'ease-out'});
  prizeTimer=setTimeout(()=>{bar.hidden=true},1980);
 }
 // Keep only thumbnails in localStorage. A sticker already placed on a
 // postcard has its own copy, so rotating the album never breaks a scene.
 function keepProject(source,title){
  const width=source.naturalWidth||source.width;
  const height=source.naturalHeight||source.height;
  const factor=Math.min(1,230/Math.max(width,height));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(width*factor));
  canvas.height=Math.max(1,Math.round(height*factor));
  const ctx=canvas.getContext('2d');
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(source,0,0,canvas.width,canvas.height);
  const src=canvas.toDataURL('image/webp',.88);
  book.projects=[{src,title},...book.projects.filter(p=>p.src!==src)].slice(0,12);
  persist();
 }
 function earn({title,picture,fruits},addCoins=true){
  if(fruits)book.fruits=[...new Set([...fruits,...book.fruits])];
  if(addCoins){coins+=10;save();effect('double',.17,.1)}
  let earned=null;
  if(book.unlocked<friends.length)earned=friends[book.unlocked++];
  book.newStar=true;
  persist();updateMap();
  if(earned)notify(image(earned[0]),earned[1]+'贴纸',addCoins?10:0);
  else notify(image('book'),'作品变成贴纸啦',addCoins?10:0);
  if(picture instanceof HTMLCanvasElement)keepProject(picture,title);
  else if(/^data:image\/(png|webp);base64,/.test(picture)){
   const source=new Image();
   source.onload=()=>keepProject(source,title);
   source.src=picture;
  }
 }
 function recordShop(recipe){
  const sample=document.createElement('canvas');
  sample.width=360;sample.height=600;
  drawSample(sample,recipe);
  const flavor=flavors[recipe.flavor]+(recipe.second>=0?'和'+flavors[recipe.second]:'');
  earn({title:flavor+'冰激凌',picture:sample},false);
 }
 let picked=0;
 function selectLook(index){
  picked=index;
  const look=themes[picked],owned=book.skins.includes(look.key);
  const need=look.price-coins;
  [...$('pickTheme').children].forEach((btn,i)=>btn.setAttribute('aria-pressed',index===i));
  $('closetInfo').textContent=owned?'你有 '+coins+' 枚金币':need>0?'再攒 '+need+' 枚金币就够啦！':'你有 '+coins+' 枚金币，换好后还剩 '+(coins-look.price)+' 枚';
  $('wear').textContent=owned?'去小铺玩':need>0?'去赚金币':'用 '+look.price+' 枚金币换装';
 }
 $('closet').onclick=()=>{
  sound();$('pickTheme').replaceChildren();
  themes.forEach(({key,name,price},index)=>{
   const item=document.createElement('button'),cost=document.createElement('small');
   if(book.skins.includes(key))cost.textContent=key===book.theme?'使用中':'已拥有';
   else cost.append(image('coin'),document.createTextNode(price));
   item.append(image(key),document.createTextNode(name),cost);
   item.onclick=()=>{
    sound();selectLook(index);
    speak(name+(book.skins.includes(key)?'':'，需要'+price+'枚金币'));
   };
   $('pickTheme').append(item);
  });
  selectLook(themes.findIndex(t=>t.key===book.theme));
  $('wardrobe').showModal();
  speak('想给小铺换什么颜色呢？');
 };
 $('exitWardrobe').onclick=()=>$('wardrobe').close();
 $('wardrobe').addEventListener('close',()=>{if(scene==='home')stopVoice()});
 $('wear').onclick=()=>{
  const look=themes[picked];
  const owned=book.skins.includes(look.key);
  if(!owned&&coins<look.price){$('wardrobe').close();visit('shop');return}
  if(!owned){
   coins-=look.price;save();
   book.skins.push(look.key);
  }
  book.theme=look.key;
  persist();updateMap();$('wardrobe').close();
  visit('shop');
  if(!owned)notify(image('treasure'),'换好新装啦！');
 };
 function burst(x,y){
  if(gentle.matches)return;
  for(let i=0;i<13;i++){
   const particle=document.createElement('i');
   particle.className='popping';
   particle.style.cssText='left:'+x+'px;top:'+y+'px;background:'+['#fff','#ffde58','#febbf1','#92eaff'][i%4];
   document.body.append(particle);
   const angle=6.28*i/13,r=45+Math.random()*47;
   particle.animate([
    {transform:'scale(.2)'},{transform:'translate('+Math.cos(angle)*r*.65+'px,'+Math.sin(angle)*r*.65+'px)',offset:.45},
    {transform:'translate('+Math.cos(angle)*r+'px,'+(Math.sin(angle)*r+22)+'px) scale(0)'}
   ],{duration:440+Math.random()*230,easing:'ease-out'}).onfinish=()=>particle.remove();
  }
 }
 const tall=matchMedia('(max-aspect-ratio:1/1)');
 function positionBubbles(){
  const coords=tall.matches?[[9,48],[91,48],[50,87]]:[[6,38],[94,45],[47,86]];
  for(const el of $('soap').children){
   const [x,y]=coords[+el.dataset.n];
   el.style.left=x+'%';el.style.top=y+'%';
  }
 }
 function bubbles(){
  $('soap').replaceChildren();
  for(let i=0;i<3;i++){
   const bubble=document.createElement('button');
   bubble.dataset.n=i;bubble.style.animationDelay=-i*1.9+'s';
   bubble.setAttribute('aria-label','戳破星星泡泡');
   bubble.innerHTML='<i>★</i>';
   bubble.onclick=()=>{
    const rect=bubble.getBoundingClientRect();
    burst(rect.left+rect.width/2,rect.top+rect.height/2);
    bubble.remove();effect('plop',.24,0,1.25);sound(390,1240,.145);
    if(!$('soap').children.length){
     coins+=3;save();updateMap();
     notify(image('rainbow'),'泡泡小能手',3);
     speak('一，二，三。三个泡泡都找到啦！');
    }
   };
   $('soap').append(bubble);
  }
  positionBubbles();
 }
 tall.addEventListener('change',positionBubbles);
 const sparkles=[[10,15],[27,16],[40,26],[84,24],[67,22],[62,39],[12,66],[31,53],[84,60],[71,68],[42,42],[58,50],[81,83],[23,88],[50,94],[91,10]];
 sparkles.forEach(([x,y],i)=>{
  const s=document.createElement('i');
  s.style.cssText='left:'+x+'%;top:'+y+'%;animation-delay:-'+(i*.82%3.5)+'s';
  $('islandLights').append(s);
 });
 function route(key){
  const games={popsicle:window.PopsicleGame,orchard:window.OrchardGame,scoops:window.ScoopsGame,studio:window.StickerStudio};
  if(!Object.hasOwn(games,key)&&key!=='shop')key='home';
  if(scene===key)return;
  epoch++;
  const session=epoch;
  if(leave)leave();
  leave=null;
  if(scene==='shop')pauseShop();
  if($('wardrobe').open)$('wardrobe').close();
  stopVoice();stopEffects();whisper('');lastHint='';
  $('prize').hidden=true;
  $('mini').replaceChildren();
  scene=key;
  document.body.dataset.scene=key;
  $('island').hidden=scene!=='home';
  $('mini').hidden=$('islandTools').hidden=scene==='home'||scene==='shop';
  if(scene==='home'){updateMap();audio();bubbles();return}
  if(scene==='shop'){resumeShop();return}
  const api={
   asset:art,sound,effect,
   deliver:()=>{
    if(session!==epoch)return;
    visit('shop');
    if(ready&&state.fill>=1)fruitCounter.open();
    else{note('果篮送到啦！点左边的小篮子吧',3200);speak('水果送到啦，点小篮子，来切水果吧！')}
   },
   speak:text=>{if(session===epoch)speak(text,true)},
   hint:text=>{
    if(session!==epoch)return;
    whisper('');
    if(text===lastHint)return;
    lastHint=text;speak(text);
   },
   home:()=>{if(session===epoch)visit('home')},
   complete:entry=>{if(session===epoch)earn(entry)},
   burst
  };
  if(scene==='studio'){
   api.focusNewest=book.newStar;
   book.newStar=false;persist();
   api.friends=friends.slice(0,book.unlocked);
   api.nextFriend=friends[book.unlocked];
   api.total=friends.length;
   api.projects=book.projects;
   api.themes=themes;
   api.postcard=postcard;
   api.save=()=>{if(!store(studioKey,postcard))whisper('空间不够啦，这幅画暂时留在这里。')};
   api.notify=whisper;
  }
  leave=games[scene].mount($('mini'),api);
 }
 function visit(key){
  sound();
  try{
   const url=location.pathname+location.search+(key==='home'?'':'#'+key);
   if(key==='home'&&history.length>1&&history.state?.islandEntry){history.back();return}
   const replace=key==='home'||scene!=='home';
   history[replace?'replaceState':'pushState']({islandEntry:key!=='home'&&(!replace||!!history.state?.islandEntry)},'',url);
  }catch{}
  route(key);
 }
 const fromUrl=()=>route(location.hash.slice(1));
 window.addEventListener('popstate',fromUrl);
 window.addEventListener('hashchange',fromUrl);
 document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&scene!=='home'&&!document.querySelector('dialog[open]')&&!document.fullscreenElement)visit('home');
 });
 $('return').onclick=$('shopHome').onclick=()=>visit('home');
 document.querySelectorAll('[data-visit]').forEach(el=>el.onclick=()=>visit(el.dataset.visit));
 document.querySelectorAll('#mapTitle b').forEach(el=>el.dataset.letter=el.textContent);
 let offlineMessage='';
 function showStatus(text){
  if(text!==undefined)offlineMessage=text;
  const el=$('offlineStatus');
  if(el)el.textContent=offlineMessage;
 }
 function offline(){
  if(embeddedApp||!window.isSecureContext||location.protocol==='file:'||!('serviceWorker' in navigator))return;
  const done=()=>showStatus('图片和音效已存好，可以离线玩。');
  const failed=()=>{if(!navigator.serviceWorker.controller)showStatus('离线资源还没存好，联网后重新打开就能继续准备。')};
  function install(){
   showStatus('正在保存离线资源…');
   navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(reg=>{
    const worker=reg.installing;
    if(worker)worker.addEventListener('statechange',()=>{
     if(worker.state==='redundant'&&!reg.active)failed();
    });
    return navigator.serviceWorker.ready;
   }).then(done,failed);
  }
  install();
  window.addEventListener('online',()=>{if(!navigator.serviceWorker.controller)install()});
 }
 function start(){
  fullscreen();updateMap();audio();fromUrl();offline();
 }
 return {recordShop,showStatus,speak,audio,openAudio,effect,start,visit,harvest:()=>book.fruits};
})();
Island.start();
