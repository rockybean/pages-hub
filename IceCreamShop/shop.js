const shopSprites = ['bg','mascot','coin'];
for (const [prefix,size] of Object.entries({kid:6,joy:6,cut:6,jar:6,cream:4,fruit:4,cone:3,sauce:3}))
 for (let i=0;i<size;i++) shopSprites.push(prefix+i);
const assets=Object.fromEntries(shopSprites.map(key=>[key,art(key)]));
const artwork={
 cross:'<path d="M6 6l12 12M18 6L6 18" stroke-width="3.6"/>',
 music:'<path d="M9 17V6l12-3v12M9 10l12-3"/><ellipse cx="5.7" cy="17.8" rx="3.6" ry="2.7" fill="currentColor"/><ellipse cx="17.75" cy="15" rx="3.6" ry="2.7" fill="currentColor"/>',
 pause:'<path d="M5 5l14 14M9 17V6l12-3v12M9 10l12-3"/><ellipse cx="5.7" cy="17.8" rx="3.6" ry="2.7" fill="currentColor"/><ellipse cx="17.75" cy="15" rx="3.6" ry="2.7" fill="currentColor"/><path d="M3 2l19 19" stroke="#fff5de" stroke-width="5"/><path d="M3 2l19 19" stroke-width="2.6"/>',
 sound:'<path d="M3 9h4l6-5v16l-6-5H3z" fill="currentColor" stroke-width="1.6"/><path d="M16.7 9q2.8 3 0 6M20 5.7q6 6.3 0 12.6"/>',
 mute:'<path d="M3 9h4l6-5v16l-6-5H3z" fill="currentColor"/><path d="M17 10l5 5m0-5-5 5"/>',
 full:'<path d="M3 9V4q0-1 1-1h5m6 0h5q1 0 1 1v5M3 15v5q0 1 1 1h5m6 0h5q1 0 1-1v-5"/>',
 exit:'<path d="M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6"/>',
 help:'<path d="M6.6 7.4C6.6.6 18 0 18 6.6 18 11 12 10 12 14.3" stroke-width="3.9"/><circle cx="12" cy="20" r="2.2" fill="currentColor" stroke="none"/>',
 heart:'<path d="M12 21C9 19 1.6 14.4 1.6 8.2 1.6 2 8 1 12 5.6 16 1 22.4 2 22.4 8.2 22.4 14.4 15 19 12 21Z" fill="#ff5174" stroke="#dc3751" stroke-width="1.3"/><path d="M4.6 8Q5 5.3 7.5 5.6" stroke="#ffddce" stroke-width="1.8"/>',
 sun:'<g stroke="#ff981a" stroke-width="2.1"><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4.1 4.1l1.5 1.5m12.8 12.8 1.5 1.5M4.1 19.9l1.5-1.5M18.4 5.6l1.5-1.5"/><circle cx="12" cy="12" r="6.65" fill="#ffd438" stroke-width="1.25"/></g><path d="M8 10Q9 7.4 12 7.7" stroke="#fffbd0" stroke-width="1.8"/>',
 undo:'<path d="M5 10h10a5.5 5.5 0 0 1 0 11H9M9 4l-6 6 6 5" stroke-width="3.2"/>',
 trash:'<path d="M3 6h18M9 5V3h6v2M5 7l1 13q0 1 2 1h8q2 0 2-1l1-13M10 10v7m4-7v7" stroke-width="2.2"/>',
 check:'<path d="M4 12l5.1 5.5L20 6.6" stroke="white" stroke-width="4.7"/>',
 hand:'<path d="M5 9a5 5 0 1 1 10 0" stroke="white" stroke-width="1.5"/><path d="M8 14V7a1.7 1.7 0 1 1 3.4 0v5c1-2 3.2-2 3.6.1 1.3-1.7 3-1 3.3.4 1.2-1 3-.5 3 1.7 0 4.7-2.4 6.5-2.4 8.2H9C8 20 5.3 18 3 14.7 1.6 12 4 10.6 6 12.6Z" fill="white" stroke="none"/>',
 serve:'<path d="M2 17h20M4 14a8 8 0 0 1 16 0ZM12 4V2" stroke="white" stroke-width="2.3"/><path d="M7 21h10" stroke="white"/>'
};
const icon=name=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+artwork[name]+'</svg>';
const img={};
for (const key in assets){img[key]=new Image();img[key].src=assets[key]}
document.querySelectorAll('[data-src]').forEach(el=>el.src=assets[el.dataset.src]);
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
$('scenery').style.backgroundImage='url('+assets.bg+')';
$('awning').innerHTML='<i></i>'.repeat(15);
const flavors=['草莓','香草','巧克力','蓝莓'],containers=['原味甜筒','巧克力筒','纸杯'],tops=['彩虹糖','巧克力豆','棉花糖','樱桃','花生碎','小饼干'],sauces=['草莓酱','巧克力酱','蓝莓酱'],names=['朵朵','乐乐','米娅','小宇','可可','安安'];
const groups=[['flavors','fruit',flavors],['containers','cone',containers],['toppings','jar',tops],['syrups','sauce',sauces]];
groups.forEach(([id,key,list],g)=>$(id).innerHTML=list.map((name,n)=>'<button class="choice" data-g="'+g+'" data-n="'+n+'"><img src="'+assets[key+n]+'" alt=""><span>'+name+'</span><i class="check">'+icon('check')+'</i></button>').join(''));
const choices=[...document.querySelectorAll('.choice')];
const blank=()=>({flavor:0,second:-1,cone:0,fill:0,extras:[],sauce:-1,face:0,fresh:-1});
let count=0,coins=0,muted=false,state=blank(),historyStack=[],order,locked=false,pouring=false,frames,pressStart,baseFill,anim=null,noteTimer,voiceToken=0;
try{[count,coins,muted]=JSON.parse(localStorage.getItem('sweet-shop-1'))||[0,0,false]}catch{}
if(!Number.isSafeInteger(count)||count<0)count=0;
if(!Number.isSafeInteger(coins)||coins<0)coins=0;
muted=muted===true;
function save(){try{localStorage.setItem('sweet-shop-1',JSON.stringify([count,coins,muted]))}catch{}}
function recipe(n){
 const starter=[[0,0,[0],-1],[1,2,[3],-1],[2,1,[2],-1],[3,0,[],2],[0,2,[5],1],[2,2,[4],-1],[3,1,[1],0],[1,0,[0,3],-1]];
 let [flavor,cone,extras,sauce]=starter[n]||[n%4,(n*5+Math.floor(n/4))%3,[(n*5+Math.floor(n/3))%6],n%5===0?-1:(n+Math.floor(n/5))%3];
 extras=extras.slice();
 if(n>=8&&n%3===0)extras.push((extras[0]+1+n%5)%6);
 return {flavor,cone,fill:1,extras,sauce};
}
const selected=(g,n)=>[state.flavor===n||state.second===n,state.cone===n,state.extras.includes(n),state.sauce===n][g];
let creative=false;
let friend=0;
let deliveryDraft=null;
let creativeDraft={state:blank(),history:[]};
let creations=[];
let albumSaved=true;
// Keep the two work surfaces independent. An unfinished order can survive an
// iPad tab eviction. The delivered recipe is cleared as soon as it is credited.
const draftKey='sweet-counter-drafts';
let restoring=true;
function storeDraft(delivered=false){
 if(restoring||(locked&&!delivered))return;
 const active=delivered?{state:blank(),history:[]}:{state,history:historyStack};
 const value={count,friend,creative,delivery:creative?deliveryDraft:active,gift:creative?active:creativeDraft};
 try{localStorage.setItem(draftKey,JSON.stringify(value))}catch{}
}
function validRecipe(r){
 const index=(n,len,none=false)=>Number.isInteger(n)&&n>=(none?-1:0)&&n<len;
 return r&&index(r.flavor,4)&&index(r.cone,3)&&index(r.second??-1,4,true)
  &&Number.isFinite(r.fill)&&r.fill>=0&&r.fill<=1&&Array.isArray(r.extras)&&r.extras.length<=6
  &&r.extras.every(id=>index(id,6))&&index(r.sauce,3,true)&&index(r.face??0,4)&&index(r.fresh??-1,6,true);
}
function restoreDraft(){
 const restore=draft=>{
  if(!validRecipe(draft?.state))return {state:blank(),history:[]};
  const history=Array.isArray(draft.history)?draft.history.filter(validRecipe).slice(-48):[];
  return {state:{...blank(),...draft.state},history};
 };
 try{
  const saved=JSON.parse(localStorage.getItem(draftKey));
  if(!saved)return;
  deliveryDraft=restore(saved.count===count?saved.delivery:null);
  creativeDraft=restore(saved.gift);
  creative=saved.creative===true;
  if(Number.isInteger(saved.friend)&&names[saved.friend])friend=saved.friend;
  const current=creative?creativeDraft:deliveryDraft;
  state=current.state;historyStack=current.history;
  $('game').classList.toggle('creative',creative);
  $('mode').textContent=creative?'回小铺':'自由做';
  $('album').hidden=!creative;
  showFriends();
  update();
 }catch{}finally{restoring=false}
}

try{
 const saved=JSON.parse(localStorage.getItem('sweet-shop-album')||'[]');
 if(Array.isArray(saved))creations=saved.filter(item=>validRecipe(item)&&Number.isInteger(item.friend)&&names[item.friend]).slice(0,12);
}catch{}

function drawSample(canvas,recipe){
 const ctx=canvas.getContext('2d');
 ctx.clearRect(0,0,360,600);
 ctx.save();
 ctx.translate(180,recipe.cone===2?535:570);
 if(recipe.cone===2)ctx.scale(1.1,1.1);
 drawCone(ctx,recipe,null);
 ctx.restore();
}

function showFriends(){
 const active=creative?friend:count%names.length;
 $('kid').src=assets['kid'+active];
 $('name').textContent=names[active];
 const queue=$('queue');
 queue.replaceChildren();
 const waiting=creative?names.length-1:4-count%5;
 $('waiting').querySelector('.ribbon').textContent=creative?'送给谁':waiting?'排队中':'今日最后一单';
 for(let i=1;i<=waiting;i++){
  const id=(active+i)%names.length;
  const button=document.createElement('button');
  button.className='avatar';
  button.setAttribute('aria-label',creative?'送给'+names[id]:'看看'+names[id]+'的订单');
  const portrait=img['kid'+id].cloneNode();
  portrait.alt=names[id];
  button.append(portrait);
  button.onclick=()=>{
   if(locked||pouring||!ready)return;
   sound();
   if(creative){
    friend=id;storeDraft();
    showFriends();
    showDesign();
   }else{
    previewOrder(id,recipe(count+i));
   }
  };
  queue.append(button);
 }
 $('customer').animate([{transform:'translateY(8%)',opacity:.5},{transform:'none',opacity:1}],{duration:330,easing:'ease-out'});
}

function previewOrder(id,request){
 const ingredients=[flavors[request.flavor]+'味',containers[request.cone],...request.extras.map(i=>tops[i])];
 if(request.sauce>=0)ingredients.push(sauces[request.sauce]);
 modal('<h3>'+names[id]+'的订单</h3><div class="preview"><img alt="" src="'+assets['kid'+id]+'"><canvas width="360" height="600"></canvas></div><div>'+ingredients.join(' · ')+'</div>','继续做当前订单');
 drawSample($('details').querySelector('canvas'),request);
}

function showDesign(){
 $('read').hidden=true;
 $('order').setAttribute('aria-label','再听一次制作提示');
 $('customer').setAttribute('aria-label','再听一次制作提示');
 $('words').style.fontSize='';
 $('words').innerHTML=state.second>=0
  ? '<em>'+flavors[state.flavor]+'＋'+flavors[state.second]+'</em><br>双拼好好吃！'
  : '做个<em>双拼</em>吧！<br>再选一种口味';
 if(ready)drawSample($('example'),{...state,fill:1});
}

function describeDesign(){
 if(state.fill>=1)return '选好小料，点一下橙色按钮，送给好朋友吧！';
 if(state.second>=0)return '好漂亮的双拼！点一下粉色按钮，挤冰激凌吧！';
 return '再挑一种口味，做个双拼，送给好朋友吧！';
}
$('mode').onclick=()=>{
 if(locked)return;
 if(!ready){prepareShop();return}
 if(pouring){pressing=null;endPour()}
 cancelAnimation();
 stopVoice();
 note('');
 const draft={state,history:historyStack};
 if(creative)creativeDraft=draft;
 else deliveryDraft=draft;
 creative=!creative;
 const resume=creative?creativeDraft:deliveryDraft;
 state=resume.state;
 historyStack=resume.history;
 $('game').classList.toggle('creative',creative);
 $('mode').textContent=creative?'回小铺':'自由做';
 $('album').hidden=!creative;
 lastExample=null;
 showFriends();
 if(!creative)showOrder();
 update();
 Island.speak(creative?describeDesign():$('words').innerText.replaceAll('\n','，'));
 sound();
};

function saveCreation(){
 creations.unshift({...state,extras:state.extras.slice(),friend});
 creations=creations.slice(0,12);
 try{
  localStorage.setItem('sweet-shop-album',JSON.stringify(creations));
  albumSaved=true;
 }catch{albumSaved=false}
}

function openAlbum(newGift=false){
 if(locked||pouring)return;
 const message=creations.length
  ? '点作品可以再做一份，最近 12 份会留在这里。'
  : '挑好口味、配料和朋友，送出第一份作品吧！';
 modal('<h3>'+(newGift?'已送给'+names[friend]+'！':'我的作品册')+'</h3><div>'+message+'</div><div class="gallery"></div>'+(albumSaved?'':'<p>本次作品仅在当前页面保留。</p>'),'继续创作');
 for(const entry of creations){
  const card=document.createElement('button');
  const flavorsText=flavors[entry.flavor]+(entry.second>=0?'＋'+flavors[entry.second]:'');
  card.innerHTML='<canvas width="360" height="600"></canvas><b>'+flavorsText+'</b><small>送给'+names[entry.friend]+'</small>';
  drawSample(card.querySelector('canvas'),entry);
  card.onclick=()=>{
   $('modal').close();
   cancelAnimation();
   keep();
   const {friend:recipient,...recipe}=entry;
   friend=recipient;
   state={...recipe,extras:recipe.extras.slice(),fill:0};
   showFriends();
   update();
   note('配好啦，点一下挤吧！');
  };
  $('details').querySelector('.gallery').append(card);
 }
}
$('album').onclick=()=>openAlbum();

// Always mark a concrete next action. Non-readers can follow the golden ring.
function guideShop(){
 const target=(g,n)=>$(groups[g][0]).children[n];
 let wanted=$('action');
 let remove=false;
 if(!creative&&order){
  if(order.cone!==state.cone)wanted=target(1,order.cone);
  else if(order.flavor!==state.flavor)wanted=target(0,order.flavor);
  else if(state.fill>=1){
   const extra=state.extras.find(id=>!order.extras.includes(id));
   const needed=order.extras.find(id=>!state.extras.includes(id));
   if(extra!==undefined){wanted=target(2,extra);remove=true}
   else if(needed!==undefined)wanted=target(2,needed);
   else if(order.sauce!==state.sauce){
    remove=order.sauce===-1;
    wanted=target(3,remove?state.sauce:order.sauce);
   }
  }
 }
 $('game').querySelectorAll('.guide-step,.remove-step').forEach(el=>el.classList.remove('guide-step','remove-step'));
 if(!locked&&!pouring&&(!creative||state.second>=0||state.fill>0)){
  wanted.classList.add('guide-step');
  if(remove)wanted.classList.add('remove-step');
 }
 $('faceCake').hidden=state.fill<1||locked;
 fruitCounter.show();
 $('faceCake').querySelector('img').src=art(['bunny','bear','kitty','cream0'][state.face||0]);
}
$('faceCake').onclick=()=>{
 if(locked||pouring||state.fill<1)return;
 keep();cancelAnimation();
 state.face=((state.face||0)+1)%4;
 Island.effect('shimmer',.28);sound(520,720+state.face*170,.2);
 $('work').animate([{transform:'scale(.96)'},{transform:'scale(1.05)'},{transform:'none'}],{duration:330});
 note(['变回来啦！','长耳朵小兔！','圆耳朵小熊！','喵，是小猫！'][state.face],1150);
 update();
};
function update(){
 storeDraft();
 if(creative)showDesign();
 $('day').textContent='第 '+(Math.floor(count/5)+1)+' 天';
 $('done').textContent=count%5+' / 5';
 $('money').textContent=coins;
 updateSound();
 choices.forEach(el=>el.setAttribute('aria-pressed',selected(+el.dataset.g,+el.dataset.n)));
 let full=state.fill>=1,a=$('action');
 a.classList.toggle('serve',full);
 a.querySelector('b').innerHTML=loadingProblem?'点我重试':pouring?'点我暂停':full?(creative?'送给朋友':'递给顾客'):state.fill>0&&!pouring?'继续挤' :'点我挤<span class=long>冰激凌</span>';
 a.querySelector('i').innerHTML=icon(full?'serve':'hand');
 a.querySelector('.meter').style.width=full?'0':state.fill*100+'%';
 guideShop();
 render();
}
function next(){
 locked=false;historyStack=[];state=blank();order=recipe(count);
 showFriends();
 showOrder();
 update();
 if(!$('game').hidden)Island.speak($('words').innerText.replaceAll('\n','，'));
}
function showOrder(){
 $('read').hidden=false;
 $('order').setAttribute('aria-label','听订单');
 $('customer').setAttribute('aria-label','再听一次订单');
 let {flavor:f,cone:c,extras:e,sauce:s}=order;
 let accent=x=>'<em>'+x+'</em>';
 let lines=['我想要'+accent(flavors[f])+(c===0?'甜筒':'味')];
 if(c===1)lines.push('用'+accent('巧克力筒')+'装');
 if(c===2)lines.push('用'+accent('纸杯')+'装');
 if(e.length)lines.push((e.length>1?'加':'再加')+accent(e.map(j=>tops[j]).join('、')));
 if(s>=0)lines.push('淋'+accent(sauces[s]));
 lines[lines.length-1]+='！';
 $('words').innerHTML=lines.join('<br>');
 let factor=Math.min(1,3.21/lines.length,8.15/Math.max(...lines.map(l=>l.replace(/<[^>]+>/g,'').length)));
 $('words').style.fontSize='';
 if(factor<1)$('words').style.fontSize='calc(var(--orderFont, min(1.6cqw,2.7cqh)) * '+factor+')';

}
function note(text,time=1800){
 clearTimeout(noteTimer);$('note').textContent=text;
 if(text){$('note').animate([{opacity:0,top:'0%'},{opacity:1,top:'4%'}],{duration:160});noteTimer=setTimeout(()=>note(''),time)}
}
let audioCtx;
function sound(freq=530,to=840,dur=.12,volume=.065,type='sine',delay=0){
 if(muted||document.hidden)return;
 try{
  audioCtx??=new (window.AudioContext||window.webkitAudioContext)();
  if(audioCtx.state==='suspended')audioCtx.resume();
  const a=audioCtx,o=a.createOscillator(),v=a.createGain(),time=a.currentTime+delay;
  o.type=type;o.frequency.setValueAtTime(freq,time);o.frequency.exponentialRampToValueAtTime(to,time+dur);
  v.gain.setValueAtTime(.0001,time);v.gain.exponentialRampToValueAtTime(volume,time+.014);v.gain.exponentialRampToValueAtTime(.0001,time+dur);
  o.connect(v);v.connect(a.destination);o.start(time);o.stop(time+dur);
 }catch{}
}
function stopVoice(){voiceToken++;window.speechSynthesis?.cancel();$('read').style.color=''}
function read(){
 if(celebration){highFive();return}
 if(locked||pouring)return;
 if(creative){
  Island.speak(describeDesign());
  if(state.second<0&&!state.fill){
   for(const b of $('flavors').children)if(+b.dataset.n!==state.flavor)b.animate(
    [{scale:'1'},{scale:'1.09'},{scale:'1'}],{duration:570,delay:+b.dataset.n*140}
   );
  }else note(state.fill===1?'选好小料，送给朋友！':'点一下粉色按钮吧');
  return;
 }
 if(muted){note('先点右上角打开声音吧');return}
 stopVoice();
 const token=voiceToken;
 const fallback=()=>{if(token===voiceToken){$('read').style.color='';note('暂无中文语音，看看闪动的食材吧',2700);
 const keys=[[0,order.flavor],[1,order.cone],...order.extras.map(t=>[2,t])];
 if(order.sauce!==-1)keys.push([3,order.sauce]);
 keys.forEach(([g,n],i)=>$(groups[g][0]).children[n].animate([{transform:'none'},{transform:'scale(1.12)',background:'#ffd185'},{transform:'none'}],{duration:690,delay:i*490,iterations:2}))
 }};
 if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){fallback();return}
 let u=new SpeechSynthesisUtterance($('words').innerText.replaceAll('\n','，'));
 u.lang='zh-CN';u.pitch=1.25;u.rate=.87;
 const v=speechSynthesis.getVoices().find(v=>/^zh[-_]CN/i.test(v.lang));if(v)u.voice=v;
 u.onerror=fallback;u.onend=()=>{if(token===voiceToken)$('read').style.color=''};
 $('read').style.color='#cf2854';speechSynthesis.speak(u);setTimeout(()=>{if(token===voiceToken&&$('read').style.color&&!speechSynthesis.speaking)fallback()},900);
}
$('customer').onclick=$('order').onclick=read;
$('sound').onclick=()=>{
 muted=!muted;
 stopVoice();
 save();
 updateSound();
 Island.openAudio();Island.audio();
 sound();
};
function updateSound(){
 $('sound').innerHTML=icon(muted?'mute':'sound');
 $('sound').setAttribute('aria-label',muted?'开启声音':'关闭声音');
}
document.addEventListener('fullscreenchange',()=>$('full').innerHTML=icon(document.fullscreenElement?'exit':'full'));
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{note('当前浏览器不支持全屏')}};
function modal(html,label){
 stopVoice();$('details').innerHTML=html;$('close').textContent=label;$('modal').showModal()
}
$('help').onclick=()=>{
 if(locked||pouring)return;
 const tips=[
  ['kid0','听一听','点小朋友听订单，跟着金色光圈选食材。'],
  ['cream0','挤冰激凌','轻点粉色按钮自动挤满，再点暂停。也能按住挤，松手停。'],
  ['jar0','加小料','点一下加上，再点一下拿掉。选错了还可以撤销。'],
  ['joy1','击个掌','送出冰激凌后，点小朋友举起的手和他击掌！'],
  ['bunny','装扮甜筒','点小兔子变出动物脸。点果篮切水果，多赚两枚金币。'],
  ['book','自由做','混合两种口味，选头像送给朋友。去贴纸乐园找你的作品吧！']
 ];
 const content=tips.map(([pic,title,text])=>
  '<div class="manual-step"><img src="'+art(pic)+'" alt=""><div><strong>'+title+'</strong>'+text+'</div></div>').join('');
 const parent=embeddedApp?'本文件已包含游戏图片与音效，可以离线打开。':
  '用 iPad 的 Safari 打开游戏，点“分享”，选择“添加到主屏幕”。从主屏幕打开后，请先联网等待第一次加载完成。';
 modal('<div class="manual-header"><img src="'+appIcon+'" alt=""><h3>小店长，欢迎开工！</h3></div>'+
  content+'<details id="forParents"><summary>给家长的小提示</summary><p>'+parent+'</p><p id="offlineStatus"></p><p>金币、作品和小铺进度保存在当前浏览器或主屏幕应用里，清除网站数据会一并删除。中文朗读需要设备支持普通话语音。</p></details>','开始制作');
 Island.showStatus();
};
$('close').onclick=()=>$('modal').close();
// All coordinates below use the same ice cream model for the order and the machine.
const syrupColors=[['#d71b49','#ff7995'],['#542115','#b36743'],['#542488','#bb82ef']];
const candyColors=['#ff275b','#ffc400','#3ae0c1','#44b5ff','#a352e0','#fffae6'];
function drop(c,x,y,r,color,light='#fff8'){
 let g=c.createRadialGradient(x-r*.32,y-r*.52,1,x,y,r);
 g.addColorStop(0,light);g.addColorStop(.55,color);g.addColorStop(1,color);
 c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
}
function piece(c,id,k){
 c.save();c.lineCap='round';c.shadowColor='#842a2477';c.shadowBlur=3;c.shadowOffsetY=3;
 if(id===0){
  c.rotate(k*8.32);c.fillStyle=candyColors[k%6];c.beginPath();c.roundRect(-12,-5,24,10,5);c.fill();
  c.shadowColor='transparent';c.fillStyle='#fff9';c.fillRect(-8,-3,13,2)
 }else if(id===1){
  c.rotate(Math.sin(k)*.76);
  c.fillStyle='#5a2519';c.beginPath();c.moveTo(0,-16);c.bezierCurveTo(2,-8,15,-3,13,6);c.bezierCurveTo(10,16,-16,14,-13,3);c.quadraticCurveTo(-12,-2,0,-16);c.fill();
  drop(c,-4,1,5,'#793f26','#dfa881')
 }else if(id===2){
  c.rotate(k*2.14);let clr=['#fb93ad','#93d9fa','#fff2ce'][k%3];
  c.fillStyle=clr;c.beginPath();c.roundRect(-17,-15,34,31,9);c.fill();
  c.fillStyle='#fff9';c.beginPath();c.ellipse(0,-9,15,6,0,0,7);c.fill()
 }else if(id===3){
  c.beginPath();c.strokeStyle='#603120';c.lineWidth=4;c.moveTo(0,2);c.quadraticCurveTo(-5,-38,23,-55);c.stroke();
  drop(c,0,0,30,'#d90b2a','#ffb6a6');drop(c,-10,-14,5,'#ffddd7')
 }else if(id===4){
  c.rotate(k*7.7);c.fillStyle=['#e78e2b','#ffc15a','#f5ae42','#fff0a5'][k%4];c.beginPath();c.roundRect(-9,-7,18,14,4);c.fill();
 }else{
  c.rotate(k%2?.39:-.5);c.scale(.84,1);drop(c,0,7,39,'#442325','#783621');drop(c,0,3,36,'#fffadc');drop(c,0,0,39,'#492627','#905035');
  c.shadowColor='transparent';c.lineWidth=3;c.strokeStyle='#2f1515';c.beginPath();c.arc(0,0,30,0,7);c.stroke();
  for(let j=0;j<10;j++){c.rotate(.628);drop(c,0,-20,4,'#311b17','#9b6448')}
 }
 c.restore()
}
const ease=x=>Math.max(0,Math.min(x,1));
// The squeeze bottle and the visible drizzle follow the same curve.
function syrupPoint(t){
 const y=-215+t*184;
 const width=25+77*Math.pow(t,.8);
 return {x:width*Math.sin(t*16.5+.42),y:y+6*Math.sin(t*16.5+2)};
}

function drizzle(c,id,progress){
 const [dark,light]=syrupColors[id];
 const t=ease((progress-.17)/.63);
 const path=new Path2D();
 const start=syrupPoint(0),end=syrupPoint(t);
 path.moveTo(start.x,start.y);
 for(let i=1;i<120*t;i++){
  const p=syrupPoint(i/120);
  path.lineTo(p.x,p.y);
 }
 path.lineTo(end.x,end.y);
 c.save();
 c.lineCap='round';
 c.lineJoin='round';
 if(t>0){
  c.shadowColor='#64291c80';
  c.shadowOffsetY=4;
  c.shadowBlur=3;
  c.lineWidth=16;
  c.strokeStyle=dark;
  c.stroke(path);
  c.shadowColor='transparent';
  const drip=12*ease((t-.92)/.08);
  c.lineWidth=10;
  c.beginPath();c.moveTo(end.x,end.y);c.lineTo(end.x,end.y+drip);c.stroke();
  c.save();
  c.translate(-1,-3);
  c.lineWidth=3.6;
  c.strokeStyle=light;
  c.stroke(path);
  c.restore();
 }
 if(progress<1){
  const visible=Math.min(ease(progress/.17),ease((1-progress)/.2));
  const tipX=85+end.x*.43+(1-visible)*190;
  const tipY=end.y-95-(1-visible)*65;
  if(t>0&&t<1){
   c.beginPath();
   c.moveTo(tipX,tipY);
   c.bezierCurveTo(tipX-12,tipY+30,end.x,end.y-30,end.x,end.y);
   c.lineWidth=9;c.strokeStyle=dark;c.stroke();
   c.lineWidth=2;c.strokeStyle=light;c.stroke();
  }
  c.translate(tipX,tipY);
  c.rotate(-2.59);
  c.globalAlpha=visible;
  c.drawImage(img['sauce'+id],-55,0,110,175);
 }
 c.restore();
}

function sprinkle(c,id,idx,progress){
 const n=[25,12,8,1,37,2][id];
 const startX=92,startY=-277;
 if(progress<1){
  c.save();
  const visible=Math.min(ease(progress/.16),ease((1-progress)/.26));
  c.globalAlpha=visible;
  c.translate(startX+140*(1-visible),startY);
  c.rotate(-2+.16*Math.sin(progress*24));
  c.drawImage(img['jar'+id],-63,0,126,130);
  c.restore();
 }
 for(let k=0;k<n;k++){
  let y=-35-((k*71+idx*37+9)%155);
  let x=(108+(y+30)*.39)*Math.sin(5.1*k+idx*6+2.6);
  if(id===3){x=39;y=-214}
  if(id===5){x=k?86:-60;y=k?-88:-163}
  const v=ease((progress-.15-.42*k/n)/.41);
  if(v<=0)continue;
  const fall=ease(v/.86);
  const bounce=v>.86?Math.sin((v-.86)*Math.PI/.14)*7:0;
  c.save();
  c.translate(startX+(x-startX)*fall,startY+(y-startY)*fall*fall-bounce);
  c.rotate((1-v)*5);
  piece(c,id,k);
  c.restore();
 }
}
function decorate(c,r,animation){
 if(r.sauce>=0)drizzle(c,r.sauce,animation?.kind==='sauce'?animation.t:1);
 if(r.fresh>=0&&!animation?.sequence?.some(step=>step.kind==='fresh')){
  fruitGarnish(c,r.fresh,animation?.kind==='fresh'?animation.t:1,r.face);
 }
 r.extras.forEach((id,idx)=>{
  if(animation?.sequence?.some(step=>step.kind==='top'&&step.id===id))return;
  const active=animation?.kind==='top'&&animation.id===id;
  sprinkle(c,id,idx,active?animation.t:1);
 });
}

// Candy animals are drawn in recipe coordinates, so the same face appears
// on the machine, during the handoff, in the child's hands and on stickers.
function animalCookie(c,face){
 c.save();
 const shell=face===1?'#ffefdf':face===2?'#bb6332':'#ffb544';
 const dark=face===1?'#ba734c':face===2?'#784122':'#b05921';
 c.shadowColor='#63261266';c.shadowBlur=5;c.shadowOffsetY=4;
 for(const side of [-1,1]){
  c.save();c.translate(side*65,-160);c.rotate(side*.39);
  for(let i=0;i<2;i++){
   c.beginPath();
   if(face===1)c.ellipse(0,-27,i?10:21,i?32:48,0,0,7);
   if(face===2)c.arc(0,-7,i?17:31,0,7);
   if(face===3){
    c.moveTo(i?-14:-27,i?9:17);
    c.quadraticCurveTo(-2,i?-49:-80,i?4:7,i?-23:-48);
    c.lineTo(i?14:28,i?6:15);c.closePath();
   }
   if(!i){
    c.fillStyle=shell;c.strokeStyle=dark;c.lineWidth=5;c.stroke();c.fill();
    c.shadowColor='transparent';
   }else{c.fillStyle=face===2?'#fcab65':'#ff8996';c.fill()}
  }
  c.restore();
 }
 c.translate(0,-78);
 c.beginPath();c.ellipse(0,0,89,50,0,0,7);
 c.strokeStyle=dark;c.lineWidth=6;c.stroke();
 const biscuit=c.createLinearGradient(0,-50,0,50);
 biscuit.addColorStop(0,'#fff9dc');biscuit.addColorStop(1,'#ffca8a');
 c.fillStyle=biscuit;c.fill();
 c.shadowColor='transparent';
 for(const side of [-1,1]){
  c.fillStyle='#ff8893';c.beginPath();c.ellipse(side*55,9,12,8,0,0,7);c.fill();
  drop(c,side*37,-6,11,'#431926','#934b39');
  drop(c,side*37-3,-10,3.7,'white');
 }
 c.strokeStyle='#56262c';c.lineWidth=5;c.lineCap='round';
 c.beginPath();c.moveTo(-14,10);
 if(face===1)c.quadraticCurveTo(0,31,14,10);
 else{c.quadraticCurveTo(-6,24,0,10);c.quadraticCurveTo(8,24,16,10)}
 c.stroke();
 if(face!==1){c.beginPath();c.ellipse(0,4,9,6.5,0,0,7);c.fillStyle='#632d22';c.fill()}
 c.restore();
}

function drawCone(c,r,animation){
 let cup=r.cone===2,h=cup?190:288,w=cup?232:189;
 c.save();c.translate(0,-h);
 c.drawImage(img['cone'+r.cone],-w/2,-20,w,h+20);
 if(r.fill>0){
  c.save();if(cup)c.scale(1.06,1.06);
  const f=r.fill;
  if(f<1){
   c.beginPath();let edge=-263*f,dx=Math.sin(f*21)*47;
   c.moveTo(-150,28);c.lineTo(-150,edge+26);c.quadraticCurveTo(dx,edge-35,150,edge+26);c.lineTo(150,28);c.closePath();c.clip()
  }
  c.drawImage(img['cream'+r.flavor],-126,-253,252,274);
  if(r.second>=0){
   c.save();
   const twist=new Path2D('M-130 -265 H130 V-212 C90 -170 -73 -205 -130 -116 Z M-130 -20 C-76 -103 103 -48 122 -160 L130 -92 C98 -14 -75 -55 -130 42Z');
   c.clip(twist);
   c.drawImage(img['cream'+r.second],-126,-253,252,274);
   c.restore();
  }
  c.restore();
  if(f>=1){decorate(c,r,animation);if(r.face)animalCookie(c,r.face)}
 }
 c.restore()
}
function support(c,front){
 c.save();
 const gold=c.createLinearGradient(-85,0,85,0);
 ['#9b5023','#ffb140','#ffeda4','#ffbb54','#d4701d','#fff1bb','#ffab38','#933c1b'].forEach((a,i)=>gold.addColorStop(i/7,a));
 c.lineWidth=11;c.strokeStyle=gold;c.fillStyle=gold;c.lineCap='round';
 if(!front){
  c.beginPath();c.ellipse(0,1,91,16,0,0,Math.PI*2);c.fill();
  c.beginPath();c.ellipse(0,-4,78,11,0,0,Math.PI*2);c.fillStyle='#ffedb8';c.fill();
  for(let s of [-1,1]){
   c.beginPath();c.moveTo(66*s,-7);c.quadraticCurveTo(42*s,-54,54*s,-114);c.stroke()
  }
 }
 c.beginPath();c.ellipse(0,-114,56,10,0,front?0:Math.PI,front?Math.PI:2*Math.PI);c.stroke();
 c.restore()
}
function render(){
 if(!order||!ready||!$('work').clientHeight)return;
 if(!creative&&order!==lastExample){
  lastExample=order;
  drawSample($('example'),order);
 }
 let el=$('work'),c=el.getContext('2d'),ratio=el.clientWidth/el.clientHeight;
 c.clearRect(0,0,760,880);c.save();c.translate(380,0);
 c.scale(760/880/ratio,1);
 const size=Math.min(1.06,ratio*2.36),r=state,base=818,lip=r.cone===2?190:288;
 c.save();c.translate(0,base);c.scale(size,size);
 if(r.cone!==2)support(c,false);
 drawCone(c,r,anim);
 if(r.cone!==2)support(c,true);
 c.restore();
 if(pouring){
  let y=base-size*(lip+Math.min(1,r.fill)*(r.cone===2?259:244));
  let x=Math.sin(r.fill*23)*62*(1-r.fill);
  let g=c.createLinearGradient(-26,0,26,0);
  let palette=[['#ee648d','#ffdde5','#ff94ae'],['#f4c680','#fffefa','#ffe2a8'],['#8d4c34','#f8c79a','#b76547'],['#ae75cc','#ead8fc','#d49ae9']][r.second>=0&&Math.sin(r.fill*12)<0?r.second:r.flavor];
  palette.forEach((v,i)=>g.addColorStop(i/2,v));
  const reach=ease((performance.now()-pressStart)/115);
  y=194+(y-194)*reach;
  c.beginPath();c.moveTo(0,194);c.bezierCurveTo(0,Math.min(250,y),x*.64,Math.max(194,y-90),x,y);
  c.lineWidth=42-20*Math.pow(r.fill,12);c.strokeStyle=g;c.lineCap='round';c.stroke();
  c.lineWidth=7;c.strokeStyle='#ffffff77';c.stroke()
 }
 c.restore()
}
let ready=false,lastExample=null,preparing=false,loadingProblem=false;
async function loadShopImage(key){
 const image=img[key];
 try{await image.decode();return true}catch{}
 // Safari may remember a failed URL, so a retry gets a new cache key.
 if(!/^https?:/.test(image.src))return false;
 const url=new URL(image.src);
 const previous=url.href;
 url.searchParams.set('retry',Date.now());
 assets[key]=image.src=url.href;
 for(const node of $('game').querySelectorAll('img'))if(node.src===previous)node.src=url.href;
 if(key==='bg'&&$('game').dataset.look==='beach')$('scenery').style.backgroundImage='url("'+url.href+'")';
 try{await image.decode();return true}catch{return false}
}
async function prepareShop(){
 if(ready||preparing)return;
 preparing=true;
 const ok=await Promise.all(shopSprites.map(loadShopImage));
 preparing=false;
 loadingProblem=!ok.every(Boolean);
 ready=!loadingProblem;
 if(!$('game').hidden){
  update();
  if(!ready)note('图片还没准备好，点粉色按钮重试吧',5500);
  else note('');
 }
}
$('work').onclick=()=>{
 if(!ready)prepareShop();
 else if(state.fill===1&&!locked)$('faceCake').click();
};
prepareShop();
new ResizeObserver(render).observe($('work'));
function keep(){
 historyStack.push({...state,extras:state.extras.slice()});
 if(historyStack.length>48)historyStack.shift()
}
function cancelAnimation(){
 cancelAnimationFrame(frames);
 anim=null;
}

function trimmings(kind,id,sequence=null){
 Island.effect(kind!=='top'||id===3?'plop':'candy',.22,.16,sequence?1.5:1.15);
 cancelAnimation();
 const start=performance.now();
 const duration=sequence?(kind==='sauce'?750:550):(kind==='sauce'?1100:830);
 anim={kind,id,t:0,sequence};
 function tick(now){
  anim.t=ease((now-start)/duration);
  if(anim.t===1){
   const nextStep=anim.sequence?.shift();
   if(nextStep){
    trimmings(nextStep.kind,nextStep.id,anim.sequence);
    return;
   }
   anim=null;
  }
  render();
  if(anim)frames=requestAnimationFrame(tick);
 }
 frames=requestAnimationFrame(tick);
}

function autoDecorate(){
 const steps=state.extras.map(id=>({kind:'top',id}));
 if(state.fresh>=0)steps.push({kind:'fresh',id:state.fresh});
 if(state.sauce>=0)steps.unshift({kind:'sauce',id:state.sauce});
 const first=steps.shift();
 if(first)trimmings(first.kind,first.id,steps);
}

function choose(g,n){
 if(locked||!ready)return;
 if(pouring&&g<2)endPour();
 note('');
 if(!pouring)cancelAnimation();
 const chosen=selected(g,n);
 if(g<2&&chosen&&!(creative&&g===0&&state.second>=0)){
  sound();
  render();
  return;
 }
 keep();
 if(pouring)duringPour.push(historyStack[historyStack.length-1]);
 if(g<2){
  if(g===1)state.cone=n;
  else if(!creative)state.flavor=n;
  else if(chosen){
   if(n===state.flavor)state.flavor=state.second;
   state.second=-1;
  }else state.second=n;
  if(!creative&&g===0&&state.fill>0){
   state.fill=0;
   note('口味换好啦，再挤一次吧');
  }
  sound();
  $('work').animate([{opacity:.45,transform:'translateY(-3%)'},{opacity:1,transform:'none'}],{duration:250});
 }else{
  const name=groups[g][2][n];
  if(g===2){
   if(chosen)state.extras=state.extras.filter(j=>j!==n);
   else state.extras.push(n);
  }else state.sauce=chosen?-1:n;
  if(chosen){
   sound(640,400);
   note('已去掉'+name,950);
  }else if(state.fill<1){
   sound();
   note('选好'+name+'，挤满后加上！',1550);
  }else if(g===2){
   trimmings('top',n);
   for(let i=0;i<5;i++)sound(700+Math.random()*500,370,.06,.036,'triangle',.22+i*.075);
  }else{
   trimmings('sauce',n);
   sound(520,180,.39);
  }
 }
 update();
}

let drag=null;
function endDrag(){
 drag?.ghost?.remove();
 drag=null;
}
function inside(el,event,pad=0){
 const box=el.getBoundingClientRect();
 return event.clientX>=box.left-pad&&event.clientX<=box.right+pad&&
        event.clientY>=box.top-pad&&event.clientY<=box.bottom+pad;
}
choices.forEach(el=>{
 const g=Number(el.dataset.g),n=Number(el.dataset.n);
 el.style.touchAction='none';
 el.onpointerdown=e=>{
  if(e.button!==0||!e.isPrimary||drag||locked)return;
  el.setPointerCapture(e.pointerId);
  drag={x:e.clientX,y:e.clientY,id:e.pointerId};
 };
 el.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return;
  const threshold=e.pointerType==='touch'?16:8;
  if(!drag.ghost&&!inside(el,e,4)&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>threshold){
   const ghost=el.querySelector('img').cloneNode();
   ghost.style.cssText='width:9vmin;height:11vmin;transform:translate(-50%,-65%) rotate(-15deg);filter:drop-shadow(0 5px 4px #78443166)';
   $('fx').append(ghost);
   drag.ghost=ghost;
  }
  if(drag.ghost)Object.assign(drag.ghost.style,{left:e.clientX+'px',top:e.clientY+'px'});
 };
 el.onpointerup=e=>{
  if(drag?.id!==e.pointerId)return;
  const apply=inside(el,e,6)||inside($('machine'),e);
  endDrag();
  if(apply)choose(g,n);
 };
 el.onpointercancel=el.onlostpointercapture=e=>{
  if(e.pointerId===drag?.id)endDrag();
 };
 el.onclick=e=>{if(e.detail===0)choose(g,n)};
});
window.addEventListener('blur',endDrag);
function undo(){
 if(locked)return;
 if(pouring)endPour();
 note('');cancelAnimation();
 if(historyStack.length){state=historyStack.pop();sound(590,330);update()}
 else note('还没有可以撤销的步骤')
}
$('undo').onclick=undo;
$('trash').onclick=()=>{
 if(locked)return;
 if(pouring)endPour();
 cancelAnimation();
 if(state.fill===0&&state.extras.length===0&&state.sauce===-1&&state.flavor===0&&state.cone===0&&state.second===-1&&!(state.fresh>=0)){
  note('已经是空甜筒啦！');
  return;
 }
 keep();
 state=blank();
 sound(390,105,.29);
 update();
 note('已清空，点左边箭头可恢复')
};
let stopFlow;
const duringPour=[];
function endPour(){
 if(!pouring)return;
 stopFlow?.();stopFlow=null;
 for(const snapshot of duringPour.splice(0))snapshot.fill=state.fill;
 pouring=false;cancelAnimation();$('machine').classList.remove('pouring');
 update();
 if(state.fill===1){autoDecorate();sound(810,1300,.24);$('work').animate([{transform:'translateY(0)'},{transform:'translateY(1%)'},{transform:'none'}],{duration:245})}
}
function startPour(){
 if(!ready){prepareShop();return}
 if(locked||pouring||state.fill>=1)return;
 note('');keep();cancelAnimation();pouring=true;
 $('machine').classList.add('pouring');
 $('action').querySelector('b').textContent='点我暂停';
 guideShop();
 pressStart=performance.now();baseFill=state.fill;
 stopFlow=Island.effect('flow',.18);
 let last=-1;
 function tick(now){
  state.fill=Math.min(1,baseFill+Math.max(65,now-pressStart)/1850);
  if(now-last>118||last<0){sound(135+state.fill*90,74,.17,.072,'triangle');last=now}
  $('action').querySelector('.meter').style.width=state.fill*100+'%';
  render();if(state.fill===1)endPour();else frames=requestAnimationFrame(tick)
 }
 tick(pressStart)
}
let action=$('action');
let pressing=null;
action.onpointerdown=e=>{
 if(e.button!==0||!e.isPrimary||pressing||locked)return;
 if(!ready){prepareShop();return}
 if(pouring){if(performance.now()-pressStart>430)endPour();return}
 action.setPointerCapture(e.pointerId);
 pressing={id:e.pointerId,serve:state.fill>=1};
 if(!pressing.serve)startPour();
};
function releaseAction(e){
 if(pressing?.id!==e.pointerId)return;
 const onButton=e.type==='pointerup'&&inside(action,e,9);
 const deliver=pressing.serve&&onButton;
 const quickTap=onButton&&!pressing.serve&&performance.now()-pressStart<275;
 pressing=null;
 if(!quickTap)endPour();
 if(deliver)serve();
}
action.onpointerup=action.onpointercancel=action.onlostpointercapture=releaseAction;
action.oncontextmenu=e=>e.preventDefault();
action.onkeydown=e=>{
 if(![' ','Enter'].includes(e.key))return;
 e.preventDefault();if(e.repeat)return;
 if(celebration){highFive();return}
 if(state.fill>=1)serve();else startPour()
};
action.onkeyup=e=>{if([' ','Enter'].includes(e.key)&&performance.now()-pressStart>=275)endPour()};
action.onclick=e=>{
 if(celebration?.received){highFive();return}
 if(e.detail===0&&!pouring){
  if(state.fill===1)serve();
  else startPour();
 }
};
window.addEventListener('blur',()=>{pressing=null;endPour()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){pressing=null;endDrag();endPour();stopVoice()}});
function mismatch(){
 if(order.cone!==state.cone)return '请换成'+containers[order.cone]+'哦';
 if(order.flavor!==state.flavor)return '我想要'+flavors[order.flavor]+'味哦';
 for(const id of state.extras)if(!order.extras.includes(id))return '再点一下，去掉'+tops[id]+'吧';
 for(const id of order.extras)if(!state.extras.includes(id))return '还要加'+tops[id]+'哦';
 if(order.sauce!==state.sauce)return order.sauce===-1?'再点一下，去掉淋酱吧':'还需要'+sauces[order.sauce]+'哦';
 return ''
}
// Each portrait has a different grip and raised palm. Coordinates use the 512px sprite.
const poses=[
 {x:352,y:322,palm:[116,299],grip:360},
 {x:358,y:320,palm:[108,297],grip:358},
 {x:346,y:321,palm:[110,298],grip:359},
 {x:370,y:342,palm:[119,318],grip:381},
 {x:361,y:346,palm:[115,326],grip:384},
 {x:365,y:341,palm:[111,319],grip:380}
];
const applause=['耶！击掌成功！','最佳搭档！','一起比个心！','我们真默契！','好耶！再来玩！','给你一颗星！'];
let celebration=null;
const gentle=window.matchMedia('(prefers-reduced-motion: reduce)');

function paintPortrait(id){
 const {x,y,grip}=poses[id];
 const canvas=$('happy');
 const ctx=canvas.getContext('2d');
 const portrait=img['joy'+id];
 ctx.clearRect(0,0,512,512);
 ctx.drawImage(portrait,0,0);
 // Draw the actual order under the child's fingers.
 ctx.save();
 const cup=state.cone===2;
 const scale=cup ? .42 : .334;
 ctx.translate(x,y+(cup?-15:0)+scale*(cup?190:288));
 ctx.scale(scale,scale);
 drawCone(ctx,state,null);
 ctx.restore();
 ctx.save();
 ctx.beginPath();
 ctx.moveTo(x-48,grip+66);
 ctx.bezierCurveTo(x-24,grip+44,x-22,grip+25,x-14,grip+10);
 ctx.quadraticCurveTo(x+9,grip-9,x+41,grip+11);
 ctx.lineTo(x+58,grip+64);
 ctx.closePath();
 ctx.clip();
 ctx.drawImage(portrait,0,0);
 ctx.restore();
}

function portraitPoint(x,y){
 const rect=$('customer').getBoundingClientRect();
 const size=Math.min(rect.width,rect.height);
 return {x:rect.left+rect.width/2+(x-256)*size/512,y:rect.bottom-size+y*size/512,size};
}

function sendTreat(id){
 const pose=poses[id];
 const hand=portraitPoint(pose.x,pose.y);
 const box=$('work').getBoundingClientRect();
 const unit=Math.min(1.06,box.width/box.height*2.36)*box.height/880;
 const cup=state.cone===2;
 const lip=cup?190:288;
 const startX=box.left+box.width/2;
 const startY=box.top+box.height*818/880-unit*lip;
 const dx=hand.x-startX;
 const dy=hand.y-startY-(cup?15*hand.size/512:0);
 const scale=hand.size/512*(cup ? .42 : .334)/unit;
 const flight=document.createElement('canvas');
 flight.width=360;
 flight.height=600;
 const ctx=flight.getContext('2d');
 ctx.translate(180,280+lip);
 drawCone(ctx,state,null);
 Object.assign(flight.style,{
  left:(startX-unit*180)+'px',top:(startY-unit*280)+'px',
  width:(unit*360)+'px',height:(unit*600)+'px',transformOrigin:'50% 46.667%'
 });
 $('fx').append(flight);
 $('work').style.opacity=0;
 const duration=gentle.matches?100:530;
 flight.animate(gentle.matches?[{opacity:1},{opacity:0}]:[
  {transform:'none'},
  {transform:'translate('+dx*.48+'px,'+(dy*.5-hand.size*.24)+'px) rotate(-9deg) scale('+(1+scale)/2+')'},
  {transform:'translate('+dx+'px,'+dy+'px) scale('+scale+')'}
 ],{duration,fill:'forwards',easing:'ease-in-out'});
 sound(420,930,.32);
 celebration.timer=setTimeout(()=>{
  flight.remove();
  receiveTreat();
 },duration);
}

function hearts(id,highFive){
 if(gentle.matches)return;
 const point=highFive?portraitPoint(...poses[id].palm):portraitPoint(256,210);
 const amount=highFive?10:6;
 for(let i=0;i<amount;i++){
  const heart=document.createElement('i');
  heart.innerHTML=icon('heart');
  const size=point.size*(.064+.015*(i%3));
  const angle=2*Math.PI*i/amount;
  const distance=point.size*(highFive ? .31 : .5);
  const start=highFive?0:point.size*(i%2 ? .34 : -.34);
  Object.assign(heart.style,{
   left:point.x-size/2+'px',top:point.y-size/2+'px',width:size+'px',height:size+'px',
   filter:'hue-rotate('+[0,30,-20][i%3]+'deg) drop-shadow(0 2px 1px #a3444444)'
  });
  $('fx').append(heart);
  const x=highFive?Math.cos(angle)*distance:start*1.26;
  const y=highFive?Math.sin(angle)*distance:-distance;
  heart.animate([
   {transform:'translateX('+start+'px) scale(0)',opacity:0},
   {transform:'translate('+(.7*start+.3*x)+'px,'+y*.3+'px) scale(1.2)',opacity:1,offset:.32},
   {transform:'translate('+x+'px,'+y+'px) rotate('+(i%2?22:-22)+'deg) scale(.8)',opacity:0}
  ],{duration:highFive?680:1240,delay:highFive?0:i*135,fill:'both',easing:'ease-out'}).onfinish=()=>heart.remove();
 }
}

function clap(){
 if(muted||!audioCtx)return;
 const ctx=audioCtx;
 const buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.13),ctx.sampleRate);
 const samples=buffer.getChannelData(0);
 for(let i=0;i<samples.length;i++){
  const t=i/ctx.sampleRate;
  const envelope=Math.exp(-t*40)+.55*Math.exp(-Math.abs(t-.014)*180);
  samples[i]=(Math.random()*2-1)*envelope;
 }
 const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),level=ctx.createGain();
 source.buffer=buffer;
 filter.type='bandpass';
 filter.frequency.value=1350;
 level.gain.value=.36;
 source.connect(filter);filter.connect(level);level.connect(ctx.destination);
 source.start();
}

function highFive(){
 const event=celebration;
 if(!event?.received||event.tapped)return;
 event.tapped=true;
 clearTimeout(event.timer);
 clap();
 Island.speak(applause[event.id]);
 hearts(event.id,true);
 $('game').classList.add('clapped');
 $('words').innerHTML='<em>'+applause[event.id]+'</em><br>谢谢小店长！';
 action.querySelector('b').textContent='击掌成功';
 if(!gentle.matches){
  $('happy').animate([
   {transform:'none'},{transform:'translateY(-4%) rotate(3deg)',offset:.3},
   {transform:'translateY(1%) rotate(-2deg)',offset:.68},{transform:'none'}
  ],{duration:480});
 }
 event.timer=setTimeout(endCelebration,1160);
}

function receiveTreat(){
 const event=celebration;
 const {id,earn}=event;
 event.received=true;
 paintPortrait(id);
 $('game').classList.add('received');
 $('read').hidden=true;
 $('words').style.fontSize='';
 const treat=state.second>=0?'双拼':flavors[state.flavor]+'味';
 const replies=['我最爱'+treat+'！',treat+'真香！','哇！是'+treat+'！',treat+'太棒啦！','好喜欢'+treat+'！',treat+'真好吃！'];
 if(state.fresh>=0)replies[id]=fruitLabels[state.fresh]+'好好吃！';
 $('words').innerHTML='<em>'+replies[id]+'</em><br>谢谢你呀！';
 $('customer').setAttribute('aria-label','和'+names[id]+'击掌');
 $('order').setAttribute('aria-label','击个掌');
 action.querySelector('b').textContent='击个掌';
 action.querySelector('i').innerHTML=icon('hand');
 const palm=poses[id].palm;
 $('palm').style.left=palm[0]/512*100+'%';
 $('palm').style.top=palm[1]/512*100+'%';
 if(!gentle.matches){
  $('happy').animate([{transform:'translateY(3%)'},{transform:'translateY(-3%)'},{transform:'none'}],{duration:380});
  $('order').animate([{transform:'scale(.93)'},{transform:'scale(1.02)'},{transform:'none'}],{duration:320});
 }
 hearts(id,false);
 sound(580,970,.17);
 sound(780,1230,.19,.045,'sine',.14);
 if(creative){
  saveCreation();
  note('已收进作品册',1600);
 }else{
  count++;
  coins+=earn;
  save();
  reward();
  $('money').textContent=coins;
  $('done').textContent=((count-1)%5+1)+' / 5';
  $('money').animate([{transform:'scale(1.32)'},{transform:'none'}],{duration:340});
  note('收到 '+earn+' 枚金币',1600);
 }
 storeDraft(true);
 Island.recordShop(state);
 Island.speak(replies[id]+'来击个掌吧！');
 event.timer=setTimeout(endCelebration,5200);
}

function endCelebration(leaving=false){
 celebration=null;
 $('game').classList.remove('received','clapped');
 $('work').style.opacity='';
 note('');
 if(creative){
  locked=false;
  state=blank();
  historyStack=[];
  update();
  if(!leaving)openAlbum(true);
 }else if(!leaving&&count%5===0){
  modal('<img src="'+assets.coin+'" alt=""><h3>第 '+count/5+' 天营业结束！</h3>今天服务了 5 位小朋友<br>一共攒下 <strong>'+coins+' 枚金币</strong>','开始下一天');
  $('modal').addEventListener('close',next,{once:true});
 }else next();
}

function reward(){
 const cash=$('money').getBoundingClientRect();
 const {x,y}=portraitPoint(394,390);
 for(let j=0;j<5;j++){
  let coin=img.coin.cloneNode();coin.style.cssText='width:6vmin;height:6vmin;left:'+x+'px;top:'+y+'px;opacity:0';
  $('fx').append(coin);
  coin.animate([{opacity:1,transform:'scale(.8)'},{opacity:1,transform:'translate('+(cash.left-x)+'px,'+(cash.top-y)+'px) scale(.65)'}],{duration:620,delay:j*94,easing:'ease-in'}).onfinish=()=>{coin.remove();sound(1280,1640,.15,.043)}
 }
}
function serve(){
 if(locked||pouring||state.fill<1)return;
 cancelAnimation();render();
 const error=creative?'':mismatch();
 if(error){
  sound(280,165,.24);note(error,2450);Island.speak(error);
  $('order').animate([0,-2,2,-2,0].map(n=>({transform:'rotate('+n+'deg)'})),{duration:340});return
 }
 locked=true;stopVoice();note('');guideShop();
 const id=creative?friend:count%names.length;
 const earn=10+(state.fresh>=0?2:0)+2*order.extras.length+(order.sauce===-1?0:3);
 celebration={id,earn,tapped:false,received:false,timer:null};
 sendTreat(id);
}
next();
restoreDraft();

function pauseShop(){
 storeDraft();
 $('game').hidden=true;
 if($('modal').open)$('modal').close();
 if($('fruitBoard').open)$('fruitBoard').close();
 if(celebration){
  clearTimeout(celebration.timer);
  if(celebration.received)endCelebration(true);
  else{celebration=null;locked=false;$('work').style.opacity=''}
 }
 pressing=null;
 endDrag();endPour();cancelAnimation();note('');
 $('fx').replaceChildren();
}
function resumeShop(){
 $('game').hidden=false;
 update();
 if(!ready){
  note(loadingProblem?'点粉色按钮重新准备食材':'正在准备食材…',5500);
  prepareShop();
 }
 if(!creative)Island.speak($('words').innerText.replaceAll('\n','，'));
 else Island.speak(describeDesign());
}
