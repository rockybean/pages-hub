import {artwork} from '../../core/navigation/release.js';
import {cosmeticAsset} from '../../cosmetics.js';

export const revealDuration=3.2;
const palette={
 common:{ink:'#a3d9f7',inner:'#e6f8ff',trails:13,towers:1,shape:'bars'},
 uncommon:{ink:'#55edce',inner:'#e4fff3',trails:27,towers:3,shape:'facets'},
 rare:{ink:'#bd85ff',inner:'#fff1ff',trails:42,towers:5,shape:'crown'}
};
const atlas=new Map();
const clamp=(now,start,end)=>Math.min(1,Math.max(0,(now-start)/(end-start)));
const smooth=x=>x*x*(3-2*x);
const W=192,H=128;

function texture(source){
 if(!atlas.has(source)){
  const image=new Image();
  image.src=source;
  atlas.set(source,image);
 }
 return atlas.get(source);
}
function image(ctx,asset,...coordinates){
 const source=texture(asset);
 if(source.complete&&source.naturalWidth)ctx.drawImage(source,...coordinates.map(Math.round));
}
const body=artwork+'supplies/chest-body.png',lid=artwork+'supplies/chest-lid.png',bay=artwork+'scenes/shop.webp';

export function preloadChest(){
 return Promise.all([body,lid,bay].map(asset=>texture(asset).decode().catch(()=>{})));
}

function vent(ctx,time,y,ink){
 const life=clamp(time,1.48,1.90);
 if(!life||life===1)return;
 ctx.globalAlpha=.65*Math.sin(life*Math.PI);
 for(const sign of [-1,1])for(let i=0;i<15;i++){
  const x=Math.floor(W/2+sign*(23+i%5*4+28*life));
  const level=Math.floor(y+i%6-24*life-(i%4)*2);
  ctx.fillStyle=i%4?'#97b3d4':ink;
  ctx.fillRect(x,level,1+i%4,2+i%3);
 }
 ctx.globalAlpha=1;
}

function revealLight(ctx,time,{ink,inner,trails,towers,shape}){
 const load=clamp(time,2.04,2.34),spread=clamp(time,2.17,2.76);
 if(!load)return;
 ctx.globalAlpha=load*.62;
 for(let i=0;i<towers;i++){
  const x=W/2+11*(i-(towers-1)/2),top=Math.floor(62-43*load+Math.abs(x-W/2)*.6);
  ctx.fillStyle=ink;ctx.fillRect(x-3,top,7,64-top);
  ctx.fillStyle=inner;ctx.fillRect(x-1,top,2,64-top);
 }
 ctx.globalAlpha=load*(1-.55*clamp(time,2.77,3.18));
 for(let i=0;i<trails;i++){
  const a=i*2.39996,d=12+spread*(18+(i*17)%67);
  const x=Math.floor(W/2+Math.cos(a)*d),y=Math.floor(66+Math.sin(a)*d*.63-17*spread);
  ctx.fillStyle=i%4?ink:inner;
  if(shape==='facets'&&i%4===0){
   ctx.fillRect(x,y-2,2,6);ctx.fillRect(x-2,y,6,2);
  }else if(shape==='crown'&&i%3===0){
   ctx.fillRect(x,y,3,3);ctx.fillRect(x+1,y-2,1,7);
  }else ctx.fillRect(x,y,i%5?1:3,i%3?2:1);
 }
 ctx.globalAlpha=1;
}

export function chestPreview(ctx,clock,skin,still=false){
 const w=ctx.canvas.width,h=ctx.canvas.height,s=Math.min(w/W,h/H);
 ctx.clearRect(0,0,w,h);ctx.save();
 ctx.translate(Math.round((w-W*s)/2),Math.round((h-H*s)/2));
 ctx.scale(s,s);ctx.imageSmoothingEnabled=false;
 ctx.fillStyle='#121a32';ctx.fillRect(0,0,W,H);image(ctx,bay,0,0,W,H);
 ctx.fillStyle='#09142966';ctx.fillRect(0,0,W,H);
 const t=skin?clock:0,design=palette[skin?.tier]||palette.rare;
 const power=skin?clamp(t,.65,1.1):.38+Math.floor((.5+.5*Math.sin(clock*2))*5)/27;
 const open=smooth(clamp(t,1.9,2.2));
 const lift=skin?Math.round(8*clamp(t,0,.25)):still?0:Math.round(2*Math.sin(clock*1.2));
 const x=21,y=16-lift,ww=150,hh=112;
 image(ctx,body,x,y,ww,hh);
 if(skin&&!still)revealLight(ctx,t,design);
 image(ctx,lid,x,y-22*open,ww,hh);
 for(let i=0;i<8;i++){
  const latch=clamp(t,1.1+i*.033,1.21+i*.034);
  const xx=Math.round(x+19+i*15.2+(i<4?-1:1)*6*latch);
  const yy=Math.round(y+49-9*latch-22*open);
  ctx.fillStyle='#12213c';ctx.fillRect(xx-2,yy-2,7,6);
  ctx.fillStyle=i/8<clamp(t,.25,.65)?design.ink:'#6a7896';ctx.fillRect(xx,yy,3,2);
 }
 ctx.globalAlpha=.24+power*.70;ctx.fillStyle=design.ink;
 ctx.fillRect(84,84-lift,Math.round(24*power),2);ctx.globalAlpha=1;
 if(skin){
  if(!still)vent(ctx,t,y+51,design.inner);
  const appear=clamp(t,2.21,2.7);
  if(appear){
   const tSize=Math.round(16+44*appear),x=W/2-tSize/2,y=66-tSize/2-27*appear;
   ctx.save();
   if(appear<1&&!still){
    ctx.beginPath();
    for(let i=0;i<10;i++)if((i*7%10)/10<appear)ctx.rect(x+i*tSize/10,y,tSize/10+1,tSize);
    ctx.clip();
   }
   image(ctx,cosmeticAsset(skin.id),x,y,tSize,tSize);
   ctx.restore();
  }
 }
 ctx.restore();
}
