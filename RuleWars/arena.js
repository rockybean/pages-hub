export function blockHitsBarrier(x,y,half,barriers){
 return barriers.some(r=>x+half>r.x&&x-half<r.x+r.w&&y+half>r.y&&y-half<r.y+r.h);
}
export function wallRay(x,y,dx,dy,barriers,max=Infinity){
 let best=null;
 for(const wall of barriers){
  const nearX=dx>0?(wall.x-x)/dx:dx<0?(wall.x+wall.w-x)/dx:x>=wall.x&&x<=wall.x+wall.w?-Infinity:Infinity;
  const farX=dx>0?(wall.x+wall.w-x)/dx:dx<0?(wall.x-x)/dx:x>=wall.x&&x<=wall.x+wall.w?Infinity:-Infinity;
  const nearY=dy>0?(wall.y-y)/dy:dy<0?(wall.y+wall.h-y)/dy:y>=wall.y&&y<=wall.y+wall.h?-Infinity:Infinity;
  const farY=dy>0?(wall.y+wall.h-y)/dy:dy<0?(wall.y-y)/dy:y>=wall.y&&y<=wall.y+wall.h?Infinity:-Infinity;
  const distance=Math.max(nearX,nearY);
  if(distance>=0&&distance<=Math.min(farX,farY,max)&&(!best||distance<best.distance))best={distance,xAxis:nearX>=nearY,wall};
 }
 return best;
}
