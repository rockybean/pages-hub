// Telegraph geometry matches collision geometry; all hazards remain below vehicles/bullets.
const TAU=Math.PI*2;
function arc(ctx,x,y,r,start,end){const steps=Math.max(8,Math.min(96,Math.ceil((end-start)*Math.max(8,r)/12)));ctx.beginPath();for(let i=0;i<=steps;i++){const a=start+(end-start)*i/steps,px=Math.round(x+Math.cos(a)*r),py=Math.round(y+Math.sin(a)*r);if(i)ctx.lineTo(px,py);else ctx.moveTo(px,py);}ctx.stroke();}
function corners(ctx,x,y,w,h){const d=Math.min(10,w/3,h/3);ctx.beginPath();for(const [sx,sy] of [[-1,-1],[1,-1],[1,1],[-1,1]]){const px=x+sx*w/2,py=y+sy*h/2;ctx.moveTo(px-sx*d,py);ctx.lineTo(px,py);ctx.lineTo(px,py-sy*d);}ctx.stroke();}
export function drawBossHazards(ctx,game){
 for(const h of (game.bossHazards||[]).slice(0,32)){
  if(!Number.isFinite(h.x)||!Number.isFinite(h.y))continue;
  const active=!!h.active,charge=Math.min(1,Math.max(0,h.age/Math.max(.01,h.delay))),pulse=.65+.25*Math.sin(h.age*12);
  ctx.save();ctx.lineJoin='miter';ctx.lineCap='butt';ctx.strokeStyle=active?'#ff563f':`rgba(255,154,91,${pulse})`;ctx.fillStyle=active?'#ff402b30':'#ff65450c';ctx.lineWidth=active?2:1;ctx.setLineDash(active?[]:[6,5]);
  if(h.kind==='rect'){
   ctx.fillRect(h.x-h.width/2,h.y-h.height/2,h.width,h.height);ctx.strokeRect(h.x-h.width/2,h.y-h.height/2,h.width,h.height);ctx.setLineDash([]);ctx.lineWidth=2;corners(ctx,h.x,h.y,h.width,h.height);
   if(!active){ctx.fillStyle='#ffc184';ctx.fillRect(h.x-h.width/2,h.y-h.height/2,Math.min(h.width,h.width*charge),2);}
  }else if(h.kind==='circle'){
   ctx.beginPath();ctx.arc(h.x,h.y,h.radius,0,TAU);ctx.fill();arc(ctx,h.x,h.y,h.radius,0,TAU);ctx.setLineDash([]);ctx.strokeStyle=active?'#ffe3bb':'#ffb779';ctx.lineWidth=2;
   arc(ctx,h.x,h.y,h.radius+4,-Math.PI/2,-Math.PI/2+TAU*(active?1:charge));
   ctx.beginPath();ctx.moveTo(h.x-7,h.y);ctx.lineTo(h.x+7,h.y);ctx.moveTo(h.x,h.y-7);ctx.lineTo(h.x,h.y+7);ctx.stroke();
  }else if(h.kind==='beam'){
   ctx.translate(h.x,h.y);ctx.rotate(h.angle);ctx.fillRect(0,-h.width/2,h.length,h.width);ctx.strokeRect(0,-h.width/2,h.length,h.width);ctx.setLineDash([]);
   if(active){ctx.strokeStyle='#ffe8bf';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(h.length,0);ctx.stroke();}
   else {ctx.fillStyle='#ffc184';ctx.fillRect(0,-h.width/2,Math.min(h.length,36*charge),h.width);}
  }else if(h.kind==='ring'){
   const start=h.gapAngle+h.gapWidth/2,end=h.gapAngle+TAU-h.gapWidth/2;
   ctx.lineWidth=h.width;ctx.strokeStyle=active?'#ff472d66':'#ff70442b';arc(ctx,h.x,h.y,h.radius,start,end);
   ctx.lineWidth=active?2:1;ctx.strokeStyle=active?'#ffdfb3':'#ffb471';arc(ctx,h.x,h.y,h.radius-h.width/2,start,end);arc(ctx,h.x,h.y,h.radius+h.width/2,start,end);
   ctx.setLineDash([]);ctx.lineWidth=2;ctx.beginPath();for(const a of [start,end]){ctx.moveTo(h.x+Math.cos(a)*(h.radius-h.width),h.y+Math.sin(a)*(h.radius-h.width));ctx.lineTo(h.x+Math.cos(a)*(h.radius+h.width),h.y+Math.sin(a)*(h.radius+h.width));}ctx.stroke();
   if(!active){ctx.strokeStyle='#ff9b67';ctx.lineWidth=2;arc(ctx,h.x,h.y,Math.max(8,h.radius-12),start,start+(end-start)*charge);}
  }
  ctx.restore();
 }
}
