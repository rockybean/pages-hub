import {bossBlock,nodes,phaseColors} from './world.js';
import {localizedText} from './i18n.js';
import {effectFrame} from './core/rendering/rebirth.js';
import {worldSound} from './audio.js';
const clamp=x=>Math.min(1,Math.max(0,x)), ease=x=>1-(1-clamp(x))**3;
export function ceremony(canvas,level,world,ground,atlas,parts,id,kind,settings,profile,image){
 const final=id===10,ending=kind==='victory',duration=ending?(final?7:1.3):kind==='short'?1.5:final?(level.runtime?.chapter?.finale?3.7:7.5):2.4+(id%4)*.32;
 const root=document.createElement('div'),caption=document.createElement('strong'),skip=document.createElement('button'),view=document.createElement('canvas');
 root.className='world-scene';root.dir=document.documentElement.dir;
 view.width=640;view.height=360;const c=view.getContext('2d');c.imageSmoothingEnabled=false;
 const title=ending&&final?'chapter.001.complete':level.trial?'trial.boss.'+level.trial.roster[0].id:(level.palette?'boss.':'level.')+String(level.number).padStart(3,'0')+'.name';
 function translate(){caption.textContent=localizedText(title)+(ending&&final?' · 100/100':'');skip.textContent=localizedText('honor.skip');}
 translate();document.addEventListener('rw-language',translate);
 root.append(view,caption,skip);canvas.parentElement.append(root);
 const unit=Math.min(44,Math.floor(188/(1+2*Math.max(1,...parts.map(b=>Math.max(Math.abs(b.x),Math.abs(b.y)))))));
 const pieces=parts.map((b,i)=>({b,x:b.x*unit,y:b.y*unit,a:i*2.39996,order:(i*19%31)/31,d:Math.hypot(b.x,b.y)}));
 let resolve,frame=0,elapsed=0,last=null,done=false,paused=false,beat=-1;
 const finished=new Promise(r=>resolve=r);
 function stop(){
  if(done)return;done=true;cancelAnimationFrame(frame);root.remove();
  document.removeEventListener('rw-language',translate);resolve();
 }
 skip.onclick=stop;
 function paint(now){
  if(done)return;
  if(!paused&&last!==null)elapsed+=Math.min(.1,(now-last)/1000);last=now;
  if(elapsed>=duration){stop();return;}
  if(!paused){
   const t=ending?elapsed*7/duration:elapsed*7.5/duration;
   const cue=ending?t<.8?0:t<1.8?1:t<4.4?2:3:t<1.5?0:t<2.6?1:t<4.4?2:t<5.6?3:4;
   if(cue!==beat){beat=cue;const sound=(ending?['break','charge','fracture','settle']:['intro','assemble','latch','charge','phase'])[cue];if(sound)worldSound(sound,id);}
   const r=settings.reducedMotion?0:Math.floor(elapsed*30)/30;
   const light=phaseColors[ending?4:(id-1)%5];
   c.fillStyle='#070d1c';c.fillRect(0,0,640,360);
   c.globalAlpha=ending?.85:clamp(t/.6)*.82;c.drawImage(ground,0,0);c.globalAlpha=1;
   world.animate(c,r,ending?4:0);
   const intensity=ending?1-clamp((t-3.2)/2.4):clamp((t-.6)/.9);
   for(const [i,[x,y]] of world.towers.entries()){
    c.globalAlpha=intensity*(ending?1:clamp((t-.6-.21*i)*7));
    nodes(c,x,y,16,22,r,light,3);
    for(let j=0;j<32;j++){
     const f=(j+r*9)%32/32;c.fillStyle=j%4?'#ad95e8':'#ffe6a0';
     c.fillRect(Math.round(x+(320-x)*f),Math.round(y+(170-y)*f),j%4?1:3,2);
    }
   }
   c.globalAlpha=intensity;
   const reach=ending?1:ease((t-1.5)/1.1);
   if(reach)for(let i=0;i<=profile.layers;i++)
    nodes(c,320,170,52+i*12,(95+12*i)*reach,(i%2?-.24:.18)*r,i%2?'#dfb372':light,2,.83);
   // Segmented guide rails follow the actual assembly, then collapse into the socket.
   if(final&&!settings.reducedMotion){
    const open=ending?1-clamp((t-3.2)/1.3):reach;
    const sweep=ending?clamp(t/1.8):clamp((t-2.55)/1.9);
    for(let j=0;j<4;j++){
     const vx=j%2?0:(j?-1:1),vy=vx?0:j===1?1:-1;
     const hub=Math.floor(145-42*open);
     for(let k=0;k<11;k++){
      const d=hub+5*k;
      const x=320+d*vx,y=170+d*vy;
      c.fillStyle='#10162f';c.fillRect(x-5,y-5,10,10);
      c.fillStyle=k%3?'#534271':'#b99960';
      c.fillRect(x-3,y-3,6,6);
      c.fillStyle=k<=sweep*10?light:'#1b233b';c.fillRect(x-1,y-1,3,3);
     }
     for(let k=0;k<7;k++){
      const d=hub-3-k*2;
      for(const side of [-1,1]){
       const x=320+d*vx+k*3*vy*side,y=170+d*vy-k*3*vx*side;
       c.fillStyle=k<3?'#ffe59c':'#927790';c.fillRect(x-2,y-2,5,5);
       c.fillStyle='#2f2856';c.fillRect(x-1,y-1,2,2);
      }
     }
    }
   }
   for(const p of pieces){
    const shift=ending?clamp((t-1.8-p.d*.13-p.order*.32)/1.15):1-ease((t-2.6-p.order*.92)/.88);
    c.globalAlpha=ending?1-clamp((t-3.2-p.order*.2)/1.02):clamp(1-shift);
    if(!c.globalAlpha)continue;
    const f=settings.reducedMotion?0:shift*(ending?160:370);
    const x=320+p.x+Math.cos(p.a)*f,y=170+p.y+Math.sin(p.a)*f;
    if(final&&shift>0&&shift<1&&!settings.reducedMotion){
     for(let k=1;k<6;k++){
      const distance=k*(ending?-5:5);
      const xx=Math.round(x+Math.cos(p.a)*distance),yy=Math.round(y+Math.sin(p.a)*distance);
      c.fillStyle=k%2?light:'#ffe2a2';c.fillRect(xx,yy,k>3?1:2,k>3?1:2);
     }
    }
    if(atlas?.naturalWidth)bossBlock(c,atlas,p.b,x,y,unit,r,ending?4:0,ending&&t>.25?Math.min(3,Math.floor(t*4)):0);
   }
   c.globalAlpha=intensity;
   if(!settings.reducedMotion&&image){
    const reveal=ending?clamp((t-.7)/4.8):clamp((t-2.2)/4.5);
    effectFrame(c,image,ending?'collapse':'intro',reveal,320,170,final?300:205);
   }
   if(ending||t>4.4){
    const f=ending?clamp((t-.8)/2.5):1-clamp((t-4.4)/1.2);
    for(let i=0;i<profile.particles/3;i++){
     const a=i*2.4+r*.3,d=(10+(i%83)*f*2.3);
     c.fillStyle=i%3?'#f8dc96':light;c.fillRect(Math.round(320+Math.cos(a)*d),Math.round(170+Math.sin(a)*d),i%4+1,2);
    }
   }
   c.globalAlpha=1;caption.hidden=t<(ending?5.6:6.5);
  }
  frame=requestAnimationFrame(paint);
 }
 frame=requestAnimationFrame(paint);
 return {finished,stop,get done(){return done;},pause(v){paused=v;last=null;}};
}
