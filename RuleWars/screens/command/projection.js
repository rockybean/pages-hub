import {visibleLoop} from '../../core/rendering/visible-loop.js';
import {sprite} from '../../battle.js';
import {hangar} from '../../hangar.js';

export function mountProjection({root,items,parts,preferences,covered}) {
 const canvas=root.querySelector('#preview');
 if(!canvas||!items.length)return ()=>{};
 const ctx=canvas.getContext('2d');
 const banner=root.querySelector('.hero-fx'),transport=root.querySelector('.orbit-transit');
 const sky=banner?.getContext('2d');
 const demo=sky?hangar(sprite):null;
 const x=items.map(b=>b.x),y=items.map(b=>b.y);
 const bounds={left:Math.min(...x),right:Math.max(...x),top:Math.min(...y),bottom:Math.max(...y)};
 let size=1,resized=true,nextTransport=performance.now()+12000;
 const media=matchMedia('(prefers-reduced-motion: reduce)');
 function fit(){
  canvas.width=canvas.clientWidth||324;canvas.height=canvas.clientHeight||154;
  ctx.imageSmoothingEnabled=false;
  size=Math.min(canvas.width*.82/(bounds.right-bounds.left+1),canvas.height*.82/(bounds.bottom-bounds.top+1));
  resized=false;
 }
 const observer=new ResizeObserver(()=>resized=true);
 observer.observe(canvas);
 const stop=visibleLoop(now=>{
  if(!canvas.isConnected)return false;
  if(resized)fit();
  const t=preferences().reducedMotion||media.matches?0:now/1000;
  if(transport&&t&&preferences().backdrop!==false&&now>=nextTransport){
   nextTransport=now+12000+Math.random()*8000;
   transport.animate([{opacity:0,transform:'translateX(22px)'},{opacity:.64,offset:.24},{opacity:0,transform:'translate3d(-'+transport.parentElement.clientWidth+'px,20px,0)'}],
    {duration:1380,easing:'linear'});
  }
  ctx.clearRect(0,0,canvas.width,canvas.height);
  for(const block of items){
   const cx=canvas.width/2+(block.x-(bounds.left+bounds.right)/2)*size;
   const cy=canvas.height/2+(block.y-(bounds.top+bounds.bottom)/2)*size;
   sprite(ctx,block.id,Math.round(cx),Math.round(cy),size,t,0,block.rot*Math.PI/2,parts[block.id]);
  }
  if(sky){
   sky.imageSmoothingEnabled=false;
   sky.clearRect(0,0,banner.width,banner.height);
   demo(sky,preferences().backdrop===false?0:t*1000);
   sky.globalAlpha=1;
  }
 },{frameInterval:32,covered});
 return ()=>{stop();observer.disconnect();};
}
