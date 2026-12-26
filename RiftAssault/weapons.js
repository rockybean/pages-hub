// Shared by simulation and renderer: one barrel has one physical muzzle.
export function barrelLayout(player,aim=-Math.PI/2){
 const count=Math.max(1,Math.min(5,Math.floor(player.bulletCount||1)));
 const side={x:-Math.sin(aim),y:Math.cos(aim)};
 return Array.from({length:count},(_,i)=>{
  const offset=(i-(count-1)/2)*7,angle=aim+(i-(count-1)/2)*.105;
  const baseX=player.x+side.x*offset,baseY=player.y+side.y*offset;
  return {baseX,baseY,x:baseX+Math.cos(angle)*32,y:baseY+Math.sin(angle)*32,angle};
 });
}
