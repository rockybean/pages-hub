// Art never consumes the combat RNG. The same seed always produces the same floor.
import {trialBosses,trialThemes} from './trial-data.js';
const tau=Math.PI*2, R=Math.round, labZones=['base','industrial','molten','frost','space','source'];
const zones=[0,1,2,3,4,5,6,7,8,9,10,0,3,4,6,9,1,0,3,4,8,9];
const inks=['#7beac8','#62dfff','#ffce7c','#ff9965','#a1eaff','#72f6da','#ffe475','#c798ff','#95bbff','#ffda92','#88faff'];
export const phaseColors=['#63e0ff','#c08eff','#8a6aff','#ff844e','#ffe9ac'];
export const band=hp=>hp>.8?0:hp>.6?1:hp>.4?2:hp>.15?3:4;
export function worldZone(level,lab){
 if(lab)return 16+Math.max(0,labZones.indexOf(lab.theme));
 if(level.trial)return 11+Math.max(0,trialThemes.indexOf(level.trial.theme));
 return level.number===100?10:Math.min(9,Math.max(0,Math.floor((level.number-1)/10)));
}
export function bossIndex(level){
 if(level.trial){const k=trialBosses.indexOf(level.trial.roster[0].id);return k<0?0:11+k;}
 return level.boss?level.number/10:0;
}
export const profiles={
 low:{particles:80,lights:4,layers:0},medium:{particles:160,lights:8,layers:1},
 high:{particles:320,lights:12,layers:2},ultra:{particles:480,lights:20,layers:3}
};
let recommended;
export function qualityProfile(key){
 if(profiles[key])return profiles[key];
 if(recommended)return recommended;
 if(typeof document==='undefined')return profiles.high;
 const probe=document.createElement('canvas');probe.width=640;probe.height=360;
 const c=probe.getContext('2d',{willReadFrequently:true}),start=performance.now();
 for(let i=0;i<700;i++){c.fillStyle=i%2?'#9dceef64':'#6b97ee5a';c.fillRect(i*43%640,i*29%360,48,48);}
 c.getImageData(0,0,1,1);
 const cost=performance.now()-start;
 return recommended=cost>12?profiles.low:cost>5?profiles.medium:profiles.high;
}
export function nodes(c,x,y,n,r,time,ink,size=2,height=1){
 c.fillStyle=ink;
 for(let i=0;i<n;i++){const a=tau*i/n+time;c.fillRect(R(x+Math.cos(a)*r),R(y+Math.sin(a)*r*height),size,size);}
}
function cell(c,img,k,cols,src,x,y,s){
 if(img?.naturalWidth)c.drawImage(img,k%cols*src,Math.floor(k/cols)*src,src,src,R(x),R(y),s,s);
}
export function createWorld(level,lab,image,settings,q){
 const z=worldZone(level,lab),chapter=level.runtime?.chapter&&!level.trial&&!lab;
 const theme=chapter?([0,1,2,4,3,5,8,7,9,9,10][z]):zones[z],ink=inks[theme],seed=level.trial?.wave||level.number;
 const station=image('rebirth/fields/field-'+z,'high');
 const motion={2:'gear',3:'lava',5:'water',7:'rift'}[theme],stripe=motion&&image('world/'+motion);
 const fixtures=Array.from({length:12},(_,i)=>[(i%6)*99+40+((i+seed)*23)%39,i<6?13:347,(i+seed)%12]);
 const specks=Array.from({length:q.particles/4},(_,i)=>[i*137%640,i*71%357,i%3+1,i%12]);
 const towers=[[84,62],[556,62],[556,298],[84,298]];
 function paint(c,walls){
  c.save();c.fillStyle='#102333';c.fillRect(0,0,640,360);
  if(!station?.naturalWidth){c.restore();return false;}
  c.drawImage(station,0,0);
  if(lab){
   c.fillStyle='#82fce665';
   for(let x=320;x<640;x+=lab.size)for(const s of [-1,1])c.fillRect(320+s*(x-320),178,1,(x-320)%(5*lab.size)?5:10);
   c.fillRect(12,180,616,1);
   if(lab.hazard){c.fillStyle='#f5483540';c.fillRect(284,0,72,360);c.fillStyle='#ff9665';for(let i=0;i<360;i+=9)for(const x of [284,355])c.fillRect(x,i,1,5);}
  }
  for(const {x,y,w,h} of walls){
   c.fillStyle='#030b16';c.fillRect(x,y,w,h);c.fillStyle='#425775';c.fillRect(x+2,y+2,w-4,h-4);
   c.fillStyle='#a8c6ca';c.fillRect(x+1,y+1,w-2,2);c.fillRect(x+1,y+1,2,h-3);
   for(let i=5;i<w-4;i+=8){c.fillStyle='#1c3044';c.fillRect(x+i,y+4,3,h-7);c.fillStyle='#e7bb6b';c.fillRect(x+i,y+4,3,2);}
  }
  c.restore();return true;
 }
 let previous=0,last=0,start=0;
 function animate(c,seconds,phase=0){
  const t=settings.reducedMotion||settings.backdrop===false?0:seconds;
  const frame=Math.floor(t*12);
  c.save();
  if(theme===10){
   if(last!==phase){previous=last;last=phase;start=t;}
   const f=Math.min(1,(t-start)*2);
   for(const [k,a] of [[previous,1-f],[phase,f]]){
    c.globalAlpha=a*.35;c.strokeStyle=phaseColors[k];c.strokeRect(2.5,2.5,635,355);
    c.globalAlpha=a*.65;nodes(c,320,180,48,89,t*.12,phaseColors[k]);nodes(c,320,180,24,74,-t*.22,phaseColors[k],3);
    for(const [x,y] of towers)nodes(c,x,y,8,17,t*.5,phaseColors[k]);
   }
  }
  for(const [x,y,k] of fixtures){
   c.globalAlpha=.28+[0,.1,.23,.32,.23,.1][(k+Math.floor(t*5))%6];
   c.fillStyle=ink;c.fillRect(x-5,y,10,2);
   if(theme===1||theme>=9){c.fillRect(x-22+4*(Math.floor(t*4+k)%12),y<180?31:328,4,1);}
   if(motion&&k%3===0){const s=theme===2?64:32;cell(c,stripe,(frame+k)%16,16,s,x-s/2,y-s/2,s);}
   if((theme===0||theme===3||theme===4)&&k%3===0){
    const a=(t+k)%(theme===3?5+k%5:6+k%5);
    if(a<1.3){c.globalAlpha=.22*(1-a/1.3);nodes(c,x+Math.sin(a*4)*4,y+(y>180?-1:1)*38*a,10,a*8,0,'#d8e6ec',4);}
   }
   if(theme===6&&(t+k)%(4+k%4)<.54){c.fillStyle=ink;for(let i=0;i<26;i++)c.fillRect(x+i,y+Math.round(4*Math.sin((i+frame)*.71)),2,2);}
  }
  if(settings.environment!==false&&t&&level.number!==1){
   for(const [x,y,s,k] of specks){
    c.globalAlpha=.12+.08*s;c.fillStyle=ink;
    const v=(y+360-(t*s*11)%360)%360;
    if(theme===4)c.fillRect(R(x+Math.sin(t+y)*4),R(360-v),s===3?2:1,1);
    else if(theme===5){c.strokeStyle=ink;c.strokeRect(R(x+Math.cos(y+t)*4)+.5,R(v)+.5,s,s);}
    else if(theme===8&&s<=q.layers)c.fillRect(R((x+t*s*.8)%640),y,s===3?2:1,1);
    else if(theme>=9){c.fillStyle=k%2?'#ebc587':ink;c.fillRect(R(x+Math.sin(t+k)*k),R(v),1+k%4,1+(k%3));}
    else if(theme===3||theme===7)c.fillRect(x,R(v*.27)+262,1,s);
   }
  }
  c.restore();
 }
 return {paint,animate,z,towers};
}
export function bossBlock(c,atlas,b,x,y,s,t,phase,damage,angle=0){
 const k=b.id==='core'?0:({shot:2,shooting:2,laser:3,melee:4,summon:5,support:6,trap:7}[b.family]??1);
 c.save();c.translate(R(x),R(y));if((k===2||k===3)&&angle)c.rotate(angle);
 const v=-Math.floor(s/2);
 cell(c,atlas,k,4,64,v,v,s);
 if(!k){c.globalAlpha=.56+.38*Math.cos(t*5);cell(c,atlas,8+Math.floor(t*8)%4,4,64,v,v,s);c.globalAlpha=1;nodes(c,0,0,4,s*.32,t*.9,phaseColors[phase]);}
 if(damage){c.fillStyle='#0c0f23d9';for(let i=0;i<damage*5;i++)c.fillRect(i%4-3,R(s*.48)-i,2,2);}
 c.restore();
}
