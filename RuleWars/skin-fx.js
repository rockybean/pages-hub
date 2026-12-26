// Transparent, integer-grid detail cels. No image decoding or canvas creation on import.
import {blocks} from './data.js';
import {arsenal,classic} from './arsenal.js';
import {skinById,themeById} from './cosmetics.js';

const tau=Math.PI*2, round=Math.round, clamp=n=>Math.max(0,Math.min(1,n));
const ink='#081221', white='#f7fffa', brass='#ffc16d', aqua='#89fff3';
const colors=new Map();
function rgb(hex){
 if(!colors.has(hex))colors.set(hex,parseInt(hex.slice(1),16));
 return colors.get(hex);
}
function mix(c,d,f){
 const a=rgb(c),b=rgb(d);
 const channel=k=>round(((a>>k)&255)*(1-f)+((b>>k)&255)*f);
 return '#'+((channel(16)<<16)+(channel(8)<<8)+channel(0)).toString(16).padStart(6,'0');
}
export const idleFrames=skin=>({rare:16,uncommon:10,common:6})[skinById[skin]?.tier]||6;

const finishes=new Map();
function finish(id,skin){
 const item=skinById[skin]?.weapon===id?skinById[skin]:null;
 const key=item?.id||id;
 if(finishes.has(key))return finishes.get(key);
 const theme=item?.theme,style=themeById[theme],honor=theme==='honor';
 const c=item?.color||blocks[id]?.color||'#ff6054';
 const h=item?.flash||mix(c,white,.72),d=style?.dark||mix(ink,c,.21);
 const m=style?.plate||mix(ink,c,.5),n=idleFrames(item?.id);
 const info={id,key,theme,n,c,h,d,m,honor,frames:[],lit:mix(c,h,.52)};
 finishes.set(key,info);
 return info;
}

// The same rasterizer produces the in-game atlas and the transparent card overlay.
function tools(pixels){
 const point=(color,x,y)=>{
  if(x<0||x>31||y<0||y>31)return;
  const k=(x+y*32)*4,v=rgb(color);
  pixels[k]=v>>16;pixels[k+1]=(v>>8)&255;pixels[k+2]=v&255;pixels[k+3]=255;
 };
 const rect=(color,x,y,w=1,h=1)=>{
  for(let j=0;j<h;j++)for(let i=0;i<w;i++)point(color,x+i,y+j);
 };
 const line=(color,x,y,...path)=>{
  for(let i=0;i<path.length;i+=2){
   const a=path[i]-x,b=path[i+1]-y,len=Math.max(1,Math.abs(a),Math.abs(b));
   for(let j=0;j<=len;j++)point(color,x+round(j*a/len),y+round(j*b/len));
   x+=a;y+=b;
  }
 };
 const glint=(color,x,y,r=1)=>{
  rect(color,x-r,y,1+r*2);rect(color,x,y-r,1,r*2+1);point(white,x,y);
 };
 const gem=(s,x,y,r=2)=>{
  for(let j=-r;j<=r;j++){
   const w=r-Math.abs(j);
   rect(j>0?s.m:s.c,x-w,y+j,1+2*w);
   rect(j>0?s.c:s.h,x-w,y+j,1+w);
  }
  point(white,x-1,y);point(white,x,y-1);
 };
 return {point,rect,line,glint,gem};
}

// Recessed circuit track, burnished rim, paired stepped fasteners, shaded undercut.
function chassis(g,s,f,v){
 const {rect:r,line:l,point:p,glint,gem}=g,{c,h,d,m,n,lit,theme}=s;
 const tick=Math.floor(v*16),wave=round(2-2*Math.cos(v*tau));
 if(!s.honor){
  r(ink,7,2,18,3);r(m,8,2,16);r(lit,8,2,6);r(h,8,2,3);
  r(d,7,27,18,3);r(ink,8,29,16);
  for(let j=0;j<4;j++){
   const x=8+4*j;
   r(j===wave?lit:m,x,27,3);r(ink,x+1,28,3);
  }
  for(const [x,y] of [[3,3],[25,3],[3,25],[25,25]]){
   r(ink,x,y,4,4);r(m,x,y,3,3);r(lit,x,y,3);r(c,x,y,1,2);
   p(y<5?white:h,x,y);p(d,x+1,y+1);
  }
  r(c,2,7,1,6);r(m,2,13,1,9);r(ink,29,19,1,6);
  r(m,2,23,3);r(d,26,24,3);
 }
 // Each theme has a different etched path or moving piece anchored to the casing.
 switch(theme){
  case 'ember':
   for(let x=8;x<23;x+=5){const a=(x+f)%5;l(c,x,28,x+1,26,x+2,26,x+2,26-a);p(h,x+1,26-a);}
   break;
  case 'cinder':
   for(let x=7;x<=20;x+=4){l(ink,x,29,x+3,25);l(x===7+wave*4?h:c,x+1,29,x+4,25);}
   break;
  case 'frost':
   for(const [x,y] of [[5,8],[23,5],[26,23]]){l(c,x-2,y,x,y+4,x+2,y);r(h,x,y,1,1+wave);}
   break;
  case 'glacier':
   for(const x of [8,16,24]){l(c,x-3,27,x,24,x+3,27);r(h,x,24,1,1+wave);p(white,x-1,26);}
   break;
  case 'abyss':
   l(c,4,21,7,18,7,11,10,8);l(lit,7,16,4,13,4,9);glint(h,4,17-f,1);break;
  case 'reef':
   for(let i=0;i<4;i++){const x=6+i*6,y=28-round(Math.cos(v*tau+i)*2);l(c,x-2,y-1,x,y+1,x+2,y-1);p(h,x,y);}
   break;
  case 'thunder':
   l(lit,3,18,9,12,5,12,11,6);p(h,11-f,6+f);glint(h,4,17,1);break;
  case 'surge':
   l(c,6,27,12,27,14,23,16,30,19,25,20,27,26,27);r(h,6+tick,26,2,2);break;
  case 'gold':
   for(let i=0;i<3;i++)l(i===wave?h:c,3+i*2,14,3+i*2,4+i*2,13,4+i*2);
   gem(s,6,7,2);break;
  case 'void':
   l(m,4,25,8,19,4,14,8,7);l(c,5,25,9,19,5,14,9,7);r(h,6,9+wave*3,2);break;
  case 'rift':
   l(c,3,22,8,16,4,15,9,7);l(h,28,8,23,14,27,15,21,23);
   r(lit,4,8+tick,3);r(h,23,24-tick,4);break;
  case 'jade':
   for(const [x,y] of [[4,19],[4,10],[22,26]]){l(c,x,y,x+2,y-3,x+5,y-3,x+2,y,x,y);r(h,x+1,y-1,1+wave%3);}
   break;
  case 'verdant':
   l(m,5,26,11,26,15,22,20,26,26,26);for(let i=0;i<3;i++)gem(s,9+7*i,26,i===wave?3:1);break;
  case 'arcade':
   for(let j=0;j<6;j++)r([h,c,m][(j+f)%3],3,7+j*3,2+(j+f)%3,2);break;
  case 'retro':
   for(let j=0;j<4;j++){r(j===wave?h:c,8+j*4,26,3,3);r(ink,9+j*4,27);}
   r(h,4,8+f*2,3);break;
  case 'star':
   l(m,5,18,9,8,20,6,26,12);glint(h,9,8,1+wave%2);glint(h,22,25,1+wave%3);p(white,26,12);break;
  case 'forge':
   for(let j=0;j<5;j++){const x=8+j*3;l(ink,x,29,x+1,25);l(j===wave?h:c,x+1,29,x+2,25);}
   break;
  case 'dune':
   for(const [x,y] of [[4,7],[20,23],[6,26],[22,5]]){r(d,x,y,5,2);r(m,x+3,y-1,3,2);r(c,x+1,y+1,3);}
   p(h,7+tick,26);break;
  case 'origin':
   for(const [x,y] of [[6,8],[23,6],[8,24],[25,23]]){
    l(lit,x-3,y,x,y-3,x+3,y,x,y+3,x-3,y);gem(s,x,y,1+wave%2);
   }
   break;
  case 'astral':
   for(let i=0;i<4;i++){
    const a=v*tau+i*tau/4,x=round(15.5+13*Math.cos(a)),y=round(15.5+13*Math.sin(a));
    glint(h,x,y,i%2?2:1);
   }
   for(const x of [5,26])for(const y of [5,26])gem(s,x,y,2);
   break;
 }
 // Travelling contact, two staggered return paths for higher tiers.
 r(c,8+tick,3,2);r(h,8+tick,3,1,2);
 if(n>=10){
  l(m,3,10,5,12,5,19,3,21);r(h,4,10+f%10,2,2);
  l(m,19,28,22,28,25,25);r(lit,23-tick,28,2);
 }
 if(n>=16){glint(h,8+tick,3,1);r(h,26,23-tick,1,2);}
}

// Each mechanism rides on the original silhouette. Keep the centre open for
// existing insignia, damage art and the battle engine's moving attachments.
function mechanism(g,s,f,v){
 const {rect:r,line:l,point:p,glint,gem}=g,{id,c,h,d,m,lit}=s;
 const phase=round(1-Math.cos(v*tau)),run=Math.floor(v*12),blade=Math.sin(v*tau);
 const orbit=(x,y,rad,count,color,angle=v*tau)=>{
  for(let j=0;j<count;j++){
   const a=angle+j*tau/count;
   r(j%2?c:color,round(x+rad*Math.cos(a)),round(y+rad*Math.sin(a)),2,2);
  }
 };
 function piston(x,y,w){
  r(ink,x,y,w,4);r(m,x,y+1,w-2,2);r(lit,x,y+1,w-3);
  r(c,x+2+phase,y,2,4);r(h,x+2+phase,y,1,2);
 }
 switch(id){
  case 'core':case 'enemy':
   orbit(15,15,9,4,h,v*tau/4);
   for(const x of [5,24]){r(m,x,14,3,4);r(c,x,15,3,2);r(h,x,15,2);}
   glint(h,15,14,1+phase);break;
  case 'plain':case 'light':
   for(const x of [9,20]){
    r(d,x,9,3,3);r(c,x,9,2);r(lit,x,9);
    if(id==='light')l(m,x,12,x,19);else {r(m,x,20,3,3);r(h,x,20,2);}
   }
   r(ink,14,14,4,4);r(m,14,14,3,3);r(c,14,14,3);p(h,15,15);break;
  case 'steel':case 'heavy':
   for(let j=0;j<3;j++){
    const y=11+j*4,x=id==='steel'?10:8;
    r(ink,x,y,32-2*x,4);r(m,x,y,31-2*x,3);r(c,x,y,31-2*x);r(lit,x,y,6);
    r(h,x+1,y+1);r(d,28-x,y+1,2,2);
    if(id==='heavy')l(d,17,y,15,y+2);
   }break;
  case 'shot':
   piston(9,14,11);r(h,20+phase,14,4,2);r(d,24,17,2);break;
  case 'rapid':case 'spread':{
   const pair=id==='rapid';
   for(const y of pair?[12,17]:[9,14,19]){
    const x=13+(f+y)%3;
    r(ink,x,y,11,3);r(m,x,y,9);r(c,x+2,y+1,7);
    r((y+f)%2?h:lit,22,y,3,2);p(white,x,y);
   }break;
  }
  case 'cannon':
   piston(9,14,12);r(d,20,12,4,8);r(lit,20,12,4);
   r(c,22,14,2,4);r(h,24,13+phase,2,3);break;
  case 'arc':
   for(let i=0;i<3;i++){const y=11+4*i;r(c,16,y,10);r(h,16+(run+3*i)%10,y,2,2);}
   gem(s,12,15,2+phase);break;
  case 'pulse':
   for(let j=0;j<3;j++){
    const x=8+6*j;
    r(m,x,12,3,7);r(j===Math.floor(v*3)?h:c,x,12,2,6);
    r(white,x,12+(j+f)%5,2,2);
   }break;
  case 'ricochet':
   for(const x of [5,13,21]){
    const a=run%6;l(lit,x,9,x+6,15,x,21);
    r(h,x+(run<6?a:6-a),9+run,2,2);
   }break;
  case 'siege':
   gem(s,10,15,3);for(let i=0;i<3;i++)r(i===phase?h:c,15+3*i,11,1,8);
   r(d,25,12,4,8);r(c,26,13,3,6);r(h,26,13+phase,3,2);break;
  case 'missile':
   for(const y of [9,19]){piston(7,y,11);l(h,18,y,23,y,26,y+2);r(c,5,y,2,3);}
   break;
  case 'beam':
   l(c,9,16,25,16);r(h,10+run,15,4,2);glint(h,20,15,phase+1);break;
  case 'charge':case 'focus':
   orbit(15,15,id==='charge'?7:9,id==='charge'?3:4,h);
   gem(s,15,15,2+phase);if(id==='focus')orbit(15,15,5,2,white,-v*tau);
   break;
  case 'prism':
   l(h,9,21,15,8,21,21);l(c,13,18,16,15,22,15);
   glint(white,15,9+run,1);break;
  case 'sweep':
   l(lit,12,15,26,15+round(blade*8));gem(s,11,16,3);break;
  case 'orbit':case 'blade':
   orbit(15,15,8,id==='orbit'?2:4,h);gem(s,15,15,2);
   if(id==='orbit')orbit(15,15,11,2,c,v*tau-.28);break;
  case 'lance':
   for(let i=0;i<3;i++){const x=6+4*i+phase;r(ink,x,9+i,3,14-2*i);r(lit,x,9+i,2,12-2*i);}
   l(white,17,13,26,15);break;
  case 'ram':case 'spike':
   piston(8,14,12);
   if(id==='ram'){
    r(ink,20+phase,10,4,12);r(c,21+phase,10,2,11);r(h,21+phase,10,2,3);
   }else l(lit,16+phase,10,23+phase,15,16+phase,21);
   break;
  case 'hammer':
   for(const y of [9,19])piston(6,y,10);
   r(h,22+phase,11,2,9);gem(s,13,15,2);break;
  case 'mine':case 'snare':
   r(d,12,11,8,3);r(c,13,12,6);r(h,12+round(v*6),11,2,3);
   if(id==='snare')l(lit,9,18,12,21,15,18,18,21,21,18);
   else for(const x of [10,15,20])l(c,x,22,x+3,19);
   break;
  case 'crawler':
   for(const y of [7,22])for(let i=0;i<4;i++){
    const x=5+(i*5+f)%20;r(ink,x,y,4,3);r(m,x,y,3,3);r(lit,x,y,3);
   }
   orbit(15,15,5,2,h);break;
  case 'magnet':
   for(const y of [8,18]){
    r(h,22,y,2,5);r(lit,15+phase*2,y,2,5);
   }
   l(c,18+phase,13,20+phase,15,18+phase,17);break;
  case 'drone':case 'guard':case 'detonator':case 'satellite':
   for(const x of [8-phase,21+phase]){
    r(ink,x,9,3,14);r(m,x,9,2,13);r(lit,x,9,2,2);
    for(let j=0;j<3;j++)r(phase===j?h:d,x,12+3*j,2,2);
   }
   if(id==='guard')l(h,11,18,15,21,20,18);
   if(id==='detonator')glint(h,15,15,2+phase);
   if(id==='satellite'){gem(s,15,10,2);gem(s,15,20,2);r(white,15,11+run%9,2,2);}
   if(id==='drone')r(h,13+phase,14,3,2);
   break;
  case 'amplifier':
   orbit(15,15,7,4,h,v*tau/4);gem(s,15,15,2+phase);
   for(const j of [5,23]){r(c,j,15,4,2);r(h,15,j,2,4);}break;
  case 'shield':case 'barrier':
   for(const x of [5,24]){r(m,x,10,2,11);r(h,x,11+run%8,2,3);}
   l(lit,10,17,10,19,15,23,21,18);glint(h,15,14,1+phase);break;
  case 'repair':case 'welder':
   for(const y of [9,20])r(h,14,y,3,1+phase);
   orbit(15,15,id==='welder'?10:8,4,c,v*tau/4);break;
  case 'boost':case 'thruster':
   for(const y of [12,17]){r(d,3,y,8,3);r(c,4,y,5,2);r(h,4+phase,y,3,2);}
   l(h,14+phase*3,11,18+phase*3,15,14+phase*3,19);break;
  case 'composite':
   for(const y of [7,21]){
    l(m,9,y,12,y+3,19,y+3,22,y);r(lit,12,y,8);r(h,12+phase*2,y,3);
   }
   r(h,13+phase,14,3,2);break;
  case 'reactive':
   for(const x of [4,25]){
    r(d,x,12,3,8);r(c,x,13,2,6);r(h,x,13+phase*2,2,2);
   }
   gem(s,16,15,3);break;
  case 'disruptor':
   for(const a of [-1,1]){const x=15+a*(7+phase);l(h,x-2*a,11,x,14,x,17,x-2*a,20);}
   orbit(15,15,6,2,c);break;
  case 'buffer':
   for(const x of [7,22])for(let j=0;j<4;j++)r((j+f)%4?h:m,x,10+3*j,2,2);
   gem(s,15,15,2+phase);break;
  case 'overload':
   for(let i=0;i<6;i++){
    const a=i*tau/6;r(i===f?h:c,round(15+10*Math.cos(a)),round(15+10*Math.sin(a)),2,2);
   }
   l(h,18,9,12,16,18,15,13,22);break;
 }
}

function trophy(g,s,f,v){
 const {rect:r,line:l,point:p,gem,glint}=g,{h,c,m}=s;
 const wave=round(1-Math.cos(v*tau)),a=v*tau;
 switch(s.key){
  case 'honor-1': // Furnace heart and a staggered bank of glowing exhaust ports.
   gem(s,8,15,3);glint(brass,8,15,1+wave);
   for(let j=0;j<3;j++){
    const height=round(3+2*Math.sin(a+2*j));r(m,13+2*j,13,1,6);r(h,13+2*j,19-height,1,height);
   }
   r(h,27,13+wave,2,3);break;
  case 'honor-2':
   for(let j=0;j<6;j++){
    const angle=j*tau/6,radius=9+wave;
    const x=round(15+radius*Math.cos(angle)),y=round(15+radius*Math.sin(angle));
    gem(s,x,y,1+(j===f%6?1:0));
   }
   l(h,13,12,19,15,13,18);break;
  case 'honor-3':
   gem(s,8,15,3);
   for(let j=0;j<3;j++){const x=12+(j*4+f)%12;l(j===wave?h:c,x,13,x+2,15,x,17);}
   break;
  case 'honor-4':
   l(h,12,10,8,16,12,15,9,20);
   for(const y of [10,20])r(h,17+f%9,y,3,2);
   glint(white,19+f%10,15,2);break;
  case 'honor-5':
   for(let j=0;j<3;j++)gem(s,18+(j===1?4:0),9+7*j,1+((j+f)%3===0?1:0));
   l(h,25,6,22+wave,12,28,18,23,26);glint(h,25,16,1+wave);break;
  case 'honor-6':
   for(let j=0;j<4;j++)glint(h,round(11+9*Math.cos(a+j*tau/4)),round(15+9*Math.sin(a+j*tau/4)),j%2+1);
   r(white,11+f,15,4);break;
  case 'honor-7': // Three suspended jewels lock into the crown's prongs.
   l(brass,10,13,14,16,15,11,17,16,21,13,19,19,12,19,10,13);
   for(const x of [10,15,21])gem(s,x,(x===15?9:12)-wave,x===15?2:1);
   r(h,13,17,6);glint(h,15,16,1);
   for(let j=0;j<4;j++){
    const angle=j*tau/4,radius=14-f%5;
    r(h,round(15+radius*Math.cos(angle)),round(15+radius*Math.sin(angle)),2,2);
   }break;
  case 'honor-8': // Opposed gems cross at the hub, highlights run up both blades.
   for(let j=0;j<24;j++){
    const a=j*tau/24;p(j%2?h:c,round(15+5*Math.sin(a)),round(15+2*Math.sin(a*2)));
   }
   for(const sign of [-1,1]){
    gem(s,round(15+sign*5*Math.sin(a)),round(15+2*Math.sin(a*2)),1);
    glint(h,round(15+sign*(f-8)),round(15+sign*(8+f/6)),1);
   }break;
  case 'honor-9': // Two asymmetric logic buses feed a levitating split crystal.
   for(const j of [-1,1]){
    const x=15+j*10;
    l(aqua,x,9,x,12,x-3*j,15,x,18,x,22);
    for(let i=0;i<3;i++)r(i===f%3?h:m,12+i*3,15+10*j,2,2);
    gem(s,x,10+f%12,1);
   }
   gem(s,15,14-wave,3);gem(s,15,18+wave,2);r(white,13,15,5);break;
  case 'honor-10': // Four retracting gold vanes around a white star and split aperture.
   for(let j=0;j<4;j++){
    const angle=a/4+j*tau/4,x=round(12+7*Math.cos(angle)),y=round(15+7*Math.sin(angle));
    l(brass,x,y,x+round(3*Math.sin(angle)),y-round(3*Math.cos(angle)));gem(s,x,y,1);
   }
   glint(h,12,15,2+wave);
   for(let j=0;j<3;j++)r(j===wave?h:c,20+3*j,13,1,6);
   r(white,17+f%11,15,3);break;
 }
}

export function skinPixels(id,skin,frame=0){
 if(id!=='enemy'&&!Object.hasOwn(blocks,id))return null;
 const s=finish(id,skin),pixels=new Uint8ClampedArray(4096),g=tools(pixels);
 const f=frame%s.n,v=f/s.n;
 chassis(g,s,f,v);
 if(s.honor)trophy(g,s,f,v);else mechanism(g,s,f,v);
 return pixels;
}

// Lazy pages of 256 cels. The key space is the catalog + block IDs only, never
// size, time, UID, damage, language or colors. At most ten 1 MiB RGBA pages.
let page,slot=256;
function pack(pixels){
 if(slot===256){
  const canvas=typeof OffscreenCanvas==='function'?new OffscreenCanvas(512,512):globalThis.document?.createElement('canvas');
  if(!canvas)return null;
  canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d');
  if(!ctx?.createImageData)return null;
  page={canvas,ctx,buffer:ctx.createImageData(32,32)};slot=0;
 }
 const x=32*(slot%16),y=32*(slot>>4);slot++;
 page.buffer.data.set(pixels);
 page.ctx.putImageData(page.buffer,x,y);
 return {canvas:page.canvas,x,y};
}
const damageLayers=[];
function wear(damage){
 const pixels=new Uint8ClampedArray(4096),{rect:r,line:l}=tools(pixels);
 l('#dab993',10,4,10,8,14,12);
 l('#070d16',11,3,11,9,15,13,13,17);
 l('#080f1c',11,9,8,10,7,13);r('#ff8846',10,9,1,2);
 if(damage>=2){
  l(ink,13,17,17,22,17,26,20,29);
  l('#070d16',23,4,20,10,26,15,25,19);
  l('#040915',21,10,26,14,27,18);
  r('#923b34',23,12,2,2);r('#ffb765',24,13);
  r(ink,13,26,6,3);r('#602f35',14,27,3);
 }
 return pack(pixels);
}
export function finishSprite(ctx,id,x,y,size,time=0,damage=0,angle=0,skin=null,settings){
 if(size<7||(id!=='enemy'&&!Object.hasOwn(blocks,id)))return;
 const s=finish(id,skin);
 const f=settings?.reducedMotion||settings?.weaponFX===false?0:Math.floor(Math.max(0,time)*10)%s.n;
 const cel=s.frames[f]??=pack(skinPixels(id,skin,f));
 if(!cel)return;
 let left=round(x-size/2),top=round(y-size/2);
 if(angle){ctx.save();ctx.translate(round(x),round(y));ctx.rotate(angle);left=top=-size/2;}
 ctx.drawImage(cel.canvas,cel.x,cel.y,32,32,left,top,size,size);
 if(damage){
  const rank=damage>=2?2:1;
  const mask=damageLayers[rank]??=wear(rank);
  if(mask)ctx.drawImage(mask.canvas,mask.x,mask.y,32,32,left,top,size,size);
 }
 if(angle)ctx.restore();
}

function fracture(ctx,b,p,t,tile,settings){
 const lost=b.charge<=0,age=lost?t-b.shattered:0;
 if(lost&&!(age>=0&&age<.46))return;
 if(!lost&&b.charge>=70&&b.hp>=b.max*.25)return;
 const radius=tile*2.5,step=Math.max(1,round(tile/14));
 const alpha=ctx.globalAlpha,progress=age/.46;
 ctx.globalAlpha=alpha*(1-progress)*.83;
 const count=lost?12:4;
 for(let j=0;j<count;j++){
  const a=j*tau/count+.34,dx=Math.cos(a),dy=Math.sin(a);
  const lift=lost&&!settings.reducedMotion?progress*tile*(.2+j%3*.18):0;
  const x=p.x+dx*(radius+lift),y=p.y+dy*(radius+lift);
  ctx.fillStyle=j%2?'#8bdfff':'#d6fbff';
  if(lost){
   for(let k=-3;k<4;k++)ctx.fillRect(round(x-dy*k*step),round(y+dx*k*step),step,step);
  }
  for(let k=0;k<8;k++){
   const bend=k<=3?k-2:6-k;
   ctx.fillRect(round(x-step*(dx*k+dy*bend)),round(y-step*(dy*k-dx*bend)),step,step);
   if(k>4)ctx.fillRect(round(x-step*(dx*k+dy*(k-3))),round(y-step*(dy*k-dx*(k-3))),step,step);
  }
 }
 ctx.globalAlpha=alpha;
}

// Contact attacks have no recoil timer. Keep their cue out of replay state.
const contacts=new WeakMap();
export function markModuleFire(b,t){
 if(!classic[b.id]&&b.family!=='shot'&&b.family!=='laser')contacts.set(b,t);
}

// Read the simulation clock and never advance animation on a paused frame.
export function moduleMotion(ctx,b,p,t,tile,u,skin,settings={}){
 if(!(b.hp>0))return;
 const id=b.id,manual=b.manual&&!b.enabled;
 if(id==='barrier'&&!manual)fracture(ctx,b,p,t,tile,settings);
 if(settings.weaponFX===false||settings.reducedMotion||manual)return;
 const spec=arsenal[id],wind=b.wind>0,charge=wind||b.release>t;
 const contact=t-(contacts.get(b)??-Infinity);
 const fire=b.active>0||b.recoil>0&&!wind||b.door>0||b.thrust>0||contact>=0&&contact<.22;
 const low=b.hp/b.max<.25,hit=b.flash>0&&settings.flash!==0;
 const speed=id==='thruster'?Math.hypot(u.vx,u.vy):0;
 const working=b.hot||b.rest||b.powered||b.fix?.hp>0&&b.reserve>0||speed>10||
  t-b.closed<.25||t-b.flashAt<.18||id==='buffer'&&b.resume-t>4.75;
 const cycle=spec?.cycle||classic[id]?.[0]||0;
 const cooling=tile>=15&&b.cool>0&&cycle>0&&!charge&&!fire;
 if(!fire&&!charge&&!low&&!hit&&!working&&!cooling)return;
 const s=finish(id,skin),a=b.aim||0,cos=Math.cos(a),sin=Math.sin(a);
 const x=round(p.x),y=round(p.y),k=Math.max(1,round(tile/16)),h=tile*.5;
 const phase=Math.floor(t*16),lit=settings.lighting!==false;
 const dot=(color,dx,dy,width=k,height=width)=>{
  ctx.fillStyle=color;ctx.fillRect(round(x+dx-width*.5),round(y+dy-height*.5),width,height);
 };
 const along=(color,r,side,width=k)=>dot(color,r*cos-side*sin,r*sin+side*cos,width);
 if(cooling){
  // A sliding breech and two hot vents close as the cycle completes.
  const remaining=clamp(b.cool/cycle),pull=remaining*h*.31;
  along(s.d,-pull-2*k,0,3*k);along(s.m,-pull-2*k,0,2*k);
  if(remaining>.34)for(const sign of [-1,1])along(s.c,-pull-2*k,sign*2*k);
 }
 if(charge){
  const fraction=1-clamp(wind?b.wind/b.windMax:(b.release-t)/(spec?.charge||.2));
  for(const sign of [-1,1]){
   const offset=sign*(.68-.46*fraction)*h;
   along(s.c,0,offset,2*k);along(s.h,h*(fraction-.5),offset,k);
   along(s.h,h*.55,offset,k);
  }
  if(lit)dot(s.h,0,0,k*(1+Math.floor(3*fraction)));
 }
 if(fire&&lit){
  if(b.door>0||b.family==='summon'&&contact<.22){
   const opening=Math.sin(clamp(b.door>0?b.door/.38:contact/.22)*Math.PI)*h*.6;
   for(const sign of [-1,1])dot(s.h,sign*opening,0,k,5*k);
  }else if(id==='orbit'||id==='hammer'||id==='crawler'||id==='magnet'){
   for(let i=0;i<6;i++){
    const angle=i*tau/6+t*3,radius=(.35+clamp(contact/.22)*.65)*h;
    dot(i%2?s.h:s.c,Math.cos(angle)*radius,Math.sin(angle)*radius,k);
   }
  }else if(b.family==='shot'||b.family==='laser'){
   const edge=h-(b.recoil>0?b.recoil*21:0);
   along(s.c,edge,0,k*3);along(s.h,edge+k,0,k*2);
   along(white,edge+(phase%2+2)*k,0);
   if(s.n>=10)for(const sign of [-1,1])along(s.h,edge+2*k,sign*2*k);
  }else for(const sign of [-1,1])along(s.h,h*.45,sign*2*k,k*2);
 }
 if(working){
  if(id==='reactive'&&t-b.closed<.25){
   const closure=Math.sin(clamp((t-b.closed)/.25)*Math.PI);
   for(const sign of [-1,1])dot(s.h,0,sign*(1-closure)*h*.5,k*6,k);
  }else if(id==='thruster'&&speed>10){
   const len=h*(.7+.1*(phase%3));
   dot(s.h,-u.vx*len/speed,-u.vy*len/speed,2*k);
  }else if(id==='welder'){
   dot(aqua,0,0,k*5,k);dot(white,0,0,k,k*5);
  }else if(id==='buffer'||id==='barrier'){
   for(let i=0;i<4;i++)dot(s.h,Math.cos(i*tau/4)*h*.66,Math.sin(i*tau/4)*h*.66,k*2);
  }else if(id==='overload'||id==='disruptor'||id==='amplifier'){
   for(let i=0;i<4;i++){
    const angle=(phase%12+i*3)*tau/12;
    dot(b.rest?s.m:s.h,Math.cos(angle)*h*.58,Math.sin(angle)*h*.58,k);
   }
  }
 }
 if(lit&&(hit||low&&phase%10<4)){
  const age=hit?1-clamp(b.flash/.055):phase%10/4;
  dot(brass,-h*.3-age*h*.4,-h*.35-age*h*.7,k);
  dot('#ff7748',h*.3+age*h*.6,-h*.12-age*h*.25,k);
  if(hit)dot(white,h*.2,h*.25,2*k);
 }
}
