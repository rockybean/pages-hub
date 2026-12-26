import {sprite} from '../battle.js';
import {blocks} from '../data.js';
import {matchClient} from './client.js';

// Internal tooling can mount the existing pixel sprites on a 640 × 360 view.
export function mountMatch(canvas,options){
 const ctx=canvas.getContext('2d');
 canvas.width=640;canvas.height=360;ctx.imageSmoothingEnabled=false;
 let loadouts=[],frame=0,stopped=false;
 const client=matchClient({...options,onEvent(message){
  if(message.type==='loadout')loadouts=message.players;
  options.onEvent?.(message);
 }});
 function render(now){
  if(stopped)return;
  if(document.hidden){frame=requestAnimationFrame(render);return;}
  const state=client.frame(now);
  if(state){
   ctx.fillStyle='#080f20';ctx.fillRect(0,0,640,360);
   ctx.strokeStyle='#263e54';ctx.strokeRect(11.5,11.5,617,337);
   state.units.forEach((unit,index)=>{
    const parts=new Map(unit.parts.map(part=>[part[0],part]));
    for(const part of loadouts[index]?.parts??[]){
     const hp=parts.get(part.uid)?.[1]??0;
     if(hp<=0)continue;
     const aim=parts.get(part.uid)[2]??part.rot*Math.PI/2;
     const base=blocks[part.id]?.hp||hp;
     const damage=hp/base>.75?0:hp/base>.30?1:2;
     sprite(ctx,part.id==='core'&&index?'enemy':part.id,Math.round(unit.x+part.x*22),
      Math.round(unit.y+part.y*22),22,state.time,damage,aim);
    }
   });
   for(const [side,x,y] of state.projectiles){
    ctx.fillStyle=side?'#ffc081':'#7ef0d3';ctx.fillRect(Math.round(x)-1,Math.round(y)-1,3,3);
   }
  }
  frame=requestAnimationFrame(render);
 }
 frame=requestAnimationFrame(render);
 return {...client,get rtt(){return client.rtt;},close(){stopped=true;cancelAnimationFrame(frame);client.close();}};
}
