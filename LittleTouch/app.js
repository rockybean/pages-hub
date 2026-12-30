const menu=$('main'),home=$('#home'),mute=$('#mute'),info=$('aside')
const garage=$('#garage'),showroom=$('#showroom')
function showGarage(open){
 showroom.hidden=!open
 garage.setAttribute('aria-expanded',String(open))
 garage.setAttribute('aria-label',open?'回到泡泡':'打开车库选车')
}
garage.onclick=()=>{
 if(selected!==3)return
 stopTouches()
 showGarage(showroom.hidden)
 if(!showroom.hidden)game.layout(garage.getBoundingClientRect().bottom+8)
}
;['挖掘机','云梯消防车','自卸车','汽车吊','水泥搅拌车','校车','装载拖拉机','压路机','跑车','警车','蒸汽机车','礼物货车'].forEach((name,id)=>{
 const button=document.createElement('button')
 button.setAttribute('aria-label',name)
 button.onclick=()=>{
  if(showroom.hidden)return
  showGarage(false);unlock();game.selectToy(id)
 }
 showroom.append(button)
})
const scenes=[['锦鲤游池',()=>pond(false)],['湖畔烟花',fireworks],['水上纸舟',()=>pond(true)],['泡泡车库',bubbles],['林间花园',garden],['流光幻彩',fluid]]
for(let j=0;j<65;j++){
 const mote=document.createElement('i')
 mote.style.cssText='left:'+random()*100+'%;top:'+random()*100+'%;animation-delay:-'+rand(1,13)+'s;animation-duration:'+rand(6,15)+'s'
 $('.dust').append(mote)
}
let selected=-1,frame,prev=0,backTimer,backId=null,hintTimer
function resize(pixelBudget=2400000){
 const w=innerWidth,h=innerHeight
 scale=min(devicePixelRatio||1,Math.sqrt(pixelBudget/(w*h)))*min(w,h)/760
 W=760*w/min(w,h);H=760*h/min(w,h)
 canvas.width=Math.round(W*scale);canvas.height=Math.round(H*scale)
 g.setTransform(scale,0,0,scale,0,0);g.lineCap=g.lineJoin='round'
}
// Keep input coordinates unchanged when a slow device needs fewer pixels.
// Ignore initial texture uploads and the first frame after returning to the app.
let pondBudget=1280000,slowFrames=0
function monitorPond(ms){
 if(pondBudget<=680000||time<.35||document.hidden||ms>500)return
 slowFrames=clamp(slowFrames+(ms>29?1:-2),0,12)
 if(slowFrames===12){
  pondBudget=680000;slowFrames=0
  if(canvas.width*canvas.height>pondBudget)resize(pondBudget)
 }
}
function stopTouches(){
 for(const p of fingers.values())game?.end?.(p,true)
 fingers.clear();releaseHome()
}
function choose(i){
 cancelAnimationFrame(frame);stopTouches();game?.dispose?.();game=null
 showGarage(false);garage.hidden=i!==3
 selected=i;menu.hidden=i>=0;canvas.hidden=home.hidden=i<0
 canvas.toggleAttribute('data-pond',i===0)
 info.hidden=true;clearTimeout(hintTimer)
 if(i<0){canvas.width=canvas.height=1;return}
 time=prev=slowFrames=0;resize(i===0?pondBudget:2400000)
 canvas.setAttribute('aria-label',scenes[i][0])
 game=scenes[i][1]();tick(performance.now())
}
function tick(now){
 if(selected===0&&prev)monitorPond(now-prev)
 let dt=prev?clamp((now-prev)*.001,.001,.043):.016
 prev=now;time+=dt;g.save();game.draw(dt);g.restore()
 frame=requestAnimationFrame(tick)
}
scenes.forEach(([name],i)=>{
 let b=document.createElement('button')
 b.className='tile';b.innerHTML='<span class="art"></span><b>'+name+'</b><svg aria-hidden="true" viewBox="0 0 40 40"><circle cx="20" cy="20" r="18"/><path d="m17 13 7 7-7 7"/></svg>'
 b.style.setProperty('--delay',-i*2.1+'s')
 b.style.setProperty('--x',i%3*50+'%');b.style.setProperty('--y',floor(i/3)*100+'%')
 b.onclick=()=>{unlock();choose(i)}
 $('#toys').append(b)
})
function audioState(){mute.setAttribute('aria-pressed',String(sound));if(master)master.gain.value=sound ? .32 : 0}
audioState()
mute.onclick=()=>{
 sound=!sound;unlock();audioState();sfx('water')
 try{localStorage.setItem('little-touch-audio',sound?'on':'off')}catch{}
}
function releaseHome(){
 clearTimeout(backTimer);home.classList.remove('hold');backId=null
}
home.onpointerdown=e=>{
 if(backId!==null||fingers.size)return
 home.setPointerCapture(e.pointerId);backId=e.pointerId
 home.classList.add('hold')
 backTimer=setTimeout(()=>choose(-1),730)
}
home.onpointerup=e=>{
 if(e.pointerId!==backId)return
 releaseHome();info.hidden=false;clearTimeout(hintTimer)
 hintTimer=setTimeout(()=>info.hidden=true,1750)
}
home.onpointercancel=home.onlostpointercapture=e=>{if(backId===e.pointerId)releaseHome()}
home.onclick=e=>{if(e.detail===0&&!e.pointerType)choose(-1)}
window.onkeydown=e=>{if(e.key==='Escape')choose(-1)}
function coords(e){return {x:clamp(e.clientX/innerWidth,0,1)*W,y:clamp(e.clientY/innerHeight,0,1)*H}}
canvas.onpointerdown=e=>{
 if(e.button!==0||fingers.size>=10||!game)return
 unlock();releaseHome();info.hidden=true;canvas.setPointerCapture(e.pointerId)
 let p={...coords(e),birth:time,last:time,travel:0,id:e.pointerId}
 fingers.set(e.pointerId,p);game.start(p)
}
canvas.onpointermove=e=>{
 let p=fingers.get(e.pointerId);if(!p)return
 let {x,y}=coords(e),dx=x-p.x,dy=y-p.y
 p.travel+=hypot(dx,dy);p.x=x;p.y=y;game.move?.(p,dx,dy);p.last=time
}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
 let p=fingers.get(e.pointerId);if(!p)return
 fingers.delete(e.pointerId);game?.end?.(p,e.type!=='pointerup')
}
for(let k of ['gesturestart','gesturechange','gestureend','contextmenu','touchmove','selectstart','dragstart'])document.addEventListener(k,e=>e.preventDefault(),{passive:false})
window.addEventListener('blur',stopTouches)
document.addEventListener('visibilitychange',()=>{if(document.hidden){stopTouches();ctx?.suspend().catch(()=>{})}else if(sound)ctx?.resume().catch(()=>{})})
window.onresize=()=>{
 if(game&&(abs(innerWidth/innerHeight-W/H)>.005))choose(selected)
}
if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol))navigator.serviceWorker.register('sw.js').catch(()=>{})
