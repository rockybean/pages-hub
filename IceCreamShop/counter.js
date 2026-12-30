// Fruit harvested in the orchard can be used before or after squeezing.
// Both a swipe and a simple tap work on the cutting board.
const fruitLabels=['苹果','橘子','桃子','樱桃','柠檬','梨'];
const fruitCounter=(()=>{
 const board=$('fruitBoard'),table=$('fruitPlate'),list=$('fruitTypes');
 let selection=null,swipe=null,busy=false,closing;
 const label=n=>fruitLabels[n];
 const fruitPic=(n,cut=false)=>{
  const pic=new Image();pic.src=art((cut?'cut':'farm_fruit')+n);pic.alt='';pic.draggable=false;
  return pic;
 };
 function apply(fresh){
  keep();cancelAnimation();
  state.fresh=fresh;
  if(state.fill>=1&&fresh>=0)trimmings('fresh',fresh);
  update();
  if(fresh>=0){
   note(state.fill>=1?'加上'+label(fresh)+'啦！':'挤满后，加上'+label(fresh)+'！');
   Island.speak(state.fill>=1?'fresh':'pour');
  }else note('果片收起来啦');
 }
 function chooseFruit(id){
  if(busy)return;
  selection=id;
  table.replaceChildren(fruitPic(id));
  table.setAttribute('aria-label','划开'+label(id));
  for(const el of list.children)el.setAttribute('aria-pressed',+el.dataset.fruit===id);
  $('fruitCall').textContent='划开'+label(id)+'吧！';
  table.className='';
  const finger=document.createElement('i');
  finger.innerHTML=icon('hand');
  table.append(finger);
 }
 function open(){
  if(locked||pouring||!ready)return;
  const fruits=Island.harvest();
  const empty=!fruits.length;
  sound();
  note('');cancelAnimation();render();
  busy=false;swipe=null;selection=null;
  list.replaceChildren();
  $('noFruit').hidden=!empty;
  $('fruitTools').hidden=empty;
  $('fruitClear').hidden=!(state.fresh>=0);
  $('fruitGo').hidden=fruits.length===fruitLabels.length;
  $('fruitGo').textContent=empty?'去摘水果':'再去果园';
  $('fruitCall').textContent='果篮空空的';
  if(empty)Island.speak('garden','去果园摘水果吧。小铺里的冰激凌，会等你回来哦！');
  else{
   for(const id of fruits){
    const b=document.createElement('button');
    b.dataset.fruit=id;
    b.append(fruitPic(id),label(id));
    b.onclick=()=>{
     if(busy)return;
     sound();chooseFruit(id);
     Island.speak(['fruit'+id,'cut'],label(id)+'，用手指划一下吧！');
    };
    list.append(b);
   }
   chooseFruit(fruits.includes(state.fresh)?state.fresh:fruits[0]);
   Island.speak('slice','选一个水果，用手指划一划，或者点一下！');
  }
  board.showModal();
 }
 function slice(){
  if(busy||selection===null||!board.open)return;
  busy=true;swipe=null;
  const id=selection;
  table.className='cut';
  table.replaceChildren(fruitPic(id,true),fruitPic(id,true));
  Island.effect('bite',.38,0,1.16);sound(710,1100,.15,.03);
  $('fruitCall').textContent='变成两半啦！';
  for(let i=0;i<10;i++){
   const dot=document.createElement('b');
   const color=['#ffbc68','#ff8621','#ef7293','#d41b54','#ffdb05','#a2db38'][id];
   dot.style.cssText='--x:'+(i%2?1:-1)*(3+Math.random()*5)+'em;--y:'+(Math.random()*7-4)+'em;background:'+color;
   table.append(dot);
  }
  closing=setTimeout(()=>{
   if(!board.open)return;
   board.close();
   apply(id);
  },gentle.matches?360:1050);
 }
 table.onpointerdown=e=>{
  if(busy||e.button||!e.isPrimary)return;
  table.setPointerCapture(e.pointerId);swipe={id:e.pointerId,x:e.clientX,y:e.clientY};
 };
 table.onpointermove=e=>{
  if(swipe?.id===e.pointerId&&Math.hypot(e.clientX-swipe.x,e.clientY-swipe.y)>table.clientHeight*.16)slice();
 };
 table.onpointerup=e=>{if(swipe?.id===e.pointerId)slice()};
 table.onpointercancel=table.onlostpointercapture=e=>{if(swipe?.id===e.pointerId)swipe=null};
 table.onclick=e=>{if(!e.detail)slice()};
 board.addEventListener('close',()=>{clearTimeout(closing);swipe=null;busy=false});
 $('fruitClear').onclick=()=>{if(!busy){board.close();apply(-1);sound()}};
 $('fruitDismiss').onclick=()=>{stopVoice();board.close()};
 $('fruitGo').onclick=()=>{
  if(busy)return;
  board.close();
  Island.visit('orchard');
 };
 $('fruitCake').onclick=open;
 function show(){
  const harvest=window.Island?.harvest()||[];
  const btn=$('fruitCake');
  btn.hidden=locked||(!harvest.length&&state.fill<1)||pouring;
  btn.setAttribute('aria-label',harvest.length?'切水果装饰冰激凌':'去果园摘水果');
  const tray=btn.querySelector('span');
  tray.replaceChildren();
  for(const id of harvest.slice(0,3))tray.append(fruitPic(id));
  btn.classList.toggle('fresh-picked',harvest.length>0&&!(state.fresh>=0));
 }
 return {show,open};
})();

function fruitGarnish(c,id,t,face){
 const fruit=img['cut'+id];
 const span=face?90:74;
 const size=face?51:62;
 for(const side of [-1,1]){
  const progress=ease((t-(side===1 ? .2 : 0))*1.28);
  if(!progress)continue;
  const d=1-Math.pow(1-progress,2);
  const y=face?-42:(side===1?-85:-134);
  const x=side*span;
  c.save();
  c.globalAlpha=ease(progress*7);
  c.translate(x+(-160-x)*(1-d),y+(-264-y)*(1-progress*progress)-Math.sin(progress*Math.PI)*32);
  c.rotate(side*(.34+(1-progress)*3.8));
  c.scale(side*(1+.5*(1-progress)),1+.5*(1-progress));
  c.shadowColor='#73262985';c.shadowBlur=4;c.shadowOffsetY=4;
  const k=size/Math.max(fruit.naturalWidth,fruit.naturalHeight);
  const w=k*fruit.naturalWidth,h=k*fruit.naturalHeight;
  c.drawImage(fruit,-w/2,-h/2,w,h);
  c.restore();
 }
}
