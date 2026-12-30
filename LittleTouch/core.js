'use strict'
const $=s=>document.querySelector(s), canvas=$('#stage'), g=canvas.getContext('2d',{alpha:false})
const {sin,cos,exp,atan2,hypot,min,max,sqrt,abs,floor,PI,random}=Math, TAU=PI*2
const clamp=(x,a,b)=>max(a,min(x,b)),rand=(a,b)=>a+(b-a)*random(),pick=list=>list[floor(random()*list.length)]
const fingers=new Map(), palette=['#ffd36a','#ff7779','#51e4ef','#ff89c3','#a891ff','#92f9ac']
let W,H,scale,time=0,game=null
function oval(x,y,w,h,color,a=0){
 g.beginPath();g.ellipse(x,y,w,h,a,0,TAU);g.fillStyle=color;g.fill()
}
function fill(color){g.fillStyle=color;g.fill()}
function line(color,w=1){g.lineWidth=w;g.strokeStyle=color;g.stroke()}
function path(color,...xy){
 g.beginPath();for(let i=0;i<xy.length;i+=2)g.lineTo(xy[i],xy[i+1]);g.closePath();fill(color)
}
function box(x,y,w,h,r,color){
 g.beginPath();if(g.roundRect)g.roundRect(x,y,w,h,r);else g.rect(x,y,w,h);fill(color)
}
function stops(gradient,list){
 list.forEach((v,i)=>gradient.addColorStop(i/(list.length-1),v));return gradient
}
function linear(x,y,X,Y,...list){return stops(g.createLinearGradient(x,y,X,Y),list)}
function radial(x,y,r,...list){return stops(g.createRadialGradient(x,y,0,x,y,r),list)}
function glow(x,y,r,color){oval(x,y,r,r,radial(x,y,r,color,color.slice(0,7)+'00'))}
function star(x,y,r,color){
 g.save();g.translate(x,y);g.beginPath();g.moveTo(r,0)
 for(let i=0;i<4;i++){g.quadraticCurveTo(0,0,0,r);g.rotate(PI/2)}
 fill(color);g.restore()
}
function backdrop(id){
 const img=$('#nature'),w=img.naturalWidth/2,h=img.naturalHeight/2
 if(!w){g.fillStyle='#239dda';g.fillRect(0,0,W,H);return}
 let sw=min(w-6,(h-6)*W/H), sh=min(h-6,(w-6)*H/W)
 if(id===1||id===3)sh=h-6
 g.drawImage(img,(id%2)*w+(w-sw)/2,floor(id/2)*h+(h-sh)/2,sw,sh,0,0,W,H)
}
let ctx,master,sound=true,lastSound=-1
try{sound=localStorage.getItem('little-touch-audio')!=='off'}catch{}
function unlock(){
 if(!sound)return
 try{
  if(!ctx){
   ctx=new (window.AudioContext||window.webkitAudioContext)()
   master=ctx.createGain();master.gain.value=.32;master.connect(ctx.destination)
  }
  if(ctx.state!=='running')ctx.resume().catch(()=>{})
 }catch{}
}
// Each effect uses short gain envelopes to avoid sharp transients on repeated taps.
let noiseBuffer
function sfx(type,size=1){
 if(!sound||!master||ctx.currentTime-lastSound<.055)return
 let t=lastSound=ctx.currentTime
 function sweep(a,b,d,level,delay=0,shape='sine'){
  const env=ctx.createGain(),start=t+delay
  let source,freq
  if(shape==='air'){
   if(!noiseBuffer){
    noiseBuffer=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate)
    const samples=noiseBuffer.getChannelData(0)
    for(let i=0;i<samples.length;i++)samples[i]=random()*2-1
   }
   source=ctx.createBufferSource();source.buffer=noiseBuffer
   const filter=ctx.createBiquadFilter()
   filter.type='bandpass';filter.Q.value=1.25;freq=filter.frequency
   source.connect(filter);filter.connect(env)
  }else{
   source=ctx.createOscillator();source.type=shape;freq=source.frequency;source.connect(env)
  }
  freq.setValueAtTime(a/size,start);freq.exponentialRampToValueAtTime(b/size,start+d*.76)
  env.gain.setValueAtTime(.0001,start);env.gain.linearRampToValueAtTime(level,start+min(.045,d*.095))
  env.gain.exponentialRampToValueAtTime(.0001,start+d)
  env.connect(master);source.start(start);source.stop(start+d+.008)
 }
 switch(type){
  case 'water':
   sweep(950,280,.24,.16,0,'air');sweep(320,910,.135,.2)
   sweep(595,1130,.116,.083,.049);break
  case 'pop':
   sweep(865,154,.096,.27);sweep(2800,810,.083,.15,0,'air');break
  case 'bud':
   sweep(1310,3140,.36,.09,0,'air');sweep(458,832,.238,.11);sweep(935,1708,.26,.044,.015);break
  case 'fizz':
   sweep(170,46,.52,.21);sweep(630,108,.58,.36,0,'air')
   for(let j=0;j<6;j++)sweep(rand(962,3580),704,.112,.061,.115+j*.056,'air')
   break
  case 'beep':
   sweep(339,299,.211,.127,0,'triangle');sweep(416,378,.185,.079,.017,'triangle');break
  case 'whistle':
   sweep(382,479,.31,.13);sweep(668,798,.26,.042);sweep(1150,1546,.48,.11,0,'air');break
  case 'bump':
   sweep(181,85,.156,.15);sweep(570,210,.11,.1,0,'air');break
  case 'hydraulic':
   sweep(160,270,.48,.09,0,'triangle');sweep(355,965,.61,.18,.01,'air');sweep(390,108,.16,.13,.41);break
  case 'swirl':
   sweep(640,188,.7,.19,0,'air');sweep(179,363,.41,.106)
 }
}
function particles(){
 const dots=[]
 function spray(x,y,n,color,power=145){
  for(let i=0;i<n;i++){
   let a=rand(0,TAU),v=rand(.26,1)*power
   dots.push({x,y,u:v*cos(a),v:v*sin(a)-power*.25,r:rand(2,6),life:rand(.34,.92),age:0,color:color||pick(palette)})
  }
  if(dots.length>280)dots.splice(0,dots.length-280)
 }
 function draw(dt){
  for(let i=dots.length-1;i>=0;i--){
   let p=dots[i];p.age+=dt
   if(p.age>=p.life){dots.splice(i,1);continue}
   p.x+=dt*p.u;p.y+=dt*p.v;p.v+=dt*245
   g.globalAlpha=1-p.age/p.life
   if(i%3)oval(p.x,p.y,p.r,p.r,p.color);else star(p.x,p.y,p.r*2,p.color)
  }
  g.globalAlpha=1
 }
 return {spray,draw}
}
