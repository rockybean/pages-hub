const sheets={
 burst:[18,96],impact:[12,64],fracture:[14,96],muzzle:[8,64],arc:[12,64],
 restore:[16,64],summon:[22,72],intro:[40,128],collapse:[48,128]
};

export const effectTextures=Object.keys(sheets).map(name=>'rebirth/effects/'+name);

export function effectFrame(ctx,image,name,age,x,y,size,angle=0){
 const [frames,cell]=sheets[name],texture=image('rebirth/effects/'+name);
 if(!texture?.naturalWidth)return false;
 const index=Math.max(0,Math.min(frames-1,Math.floor(age*frames)));
 const draw=()=>ctx.drawImage(texture,cell*index,0,cell,cell,-size/2,-size/2,size,size);
 ctx.save();ctx.translate(Math.round(x),Math.round(y));if(angle)ctx.rotate(angle);
 draw();ctx.restore();
 return true;
}

export function plasma(ctx,from,to,width,ink,time,age=0){
 const distance=Math.hypot(to.x-from.x,to.y-from.y);
 if(distance<1)return;
 const angle=Math.atan2(to.y-from.y,to.x-from.x),span=Math.round(distance);
 const w=Math.max(2,Math.round(width)),half=Math.floor(w/2),tick=Math.floor(time*26);
 ctx.save();ctx.translate(Math.round(from.x),Math.round(from.y));ctx.rotate(angle);
 ctx.fillStyle='#182041';ctx.fillRect(0,-half-2,span,w+4);
 ctx.fillStyle=ink;ctx.fillRect(0,-half,span,w);
 ctx.fillStyle='#e9f6ff';ctx.fillRect(0,-Math.max(1,half-1),span,Math.max(1,w-2));
 // Discrete cells read as current moving through the beam at low resolution.
 for(let i=tick%9;i<span;i+=9){
  const k=(i+tick)%7;
  ctx.fillStyle=k>4?'#baeafe':ink;
  ctx.fillRect(i,k%2?-half:half-1,Math.min(span-i,k%3+2),1);
 }
 const spark=Math.max(1,Math.round((1-age)*w*.65));
 ctx.fillStyle='#fff5d9';ctx.fillRect(span-spark,-spark,spark*2+1,spark*2);
 ctx.restore();
}

export function hullCouplers(ctx,x,y,size,anchor,occupied,side){
 const length=Math.max(3,Math.round(size*.22)),half=Math.round(size/2),r=Math.floor(length/2);
 ctx.fillStyle=side?'#9b655c':'#6497a0';
 if(occupied.has((anchor.x+1)+','+anchor.y)){
  ctx.fillRect(Math.round(x)+half-1,Math.round(y)-r,3,length);
 }
 if(occupied.has(anchor.x+','+(anchor.y+1))){
  ctx.fillRect(Math.round(x)-r,Math.round(y)+half-1,length,3);
 }
}

export function drawStick(ctx,image,x,y,width,sx,sy){
 const base=image('rebirth/ui/stick-base'),head=image('rebirth/ui/stick-head');
 if(!base?.naturalWidth||!head?.naturalWidth)return false;
 const grip=Math.round(width*.46);
 ctx.drawImage(base,Math.round(x-width/2),Math.round(y-width/2),Math.round(width),Math.round(width));
 ctx.drawImage(head,Math.round(sx-grip/2),Math.round(sy-grip/2),grip,grip);
 return true;
}
