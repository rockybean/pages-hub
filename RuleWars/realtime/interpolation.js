// Interpolation is display-only. Transmitted HP and result remain authoritative.
export function interpolate(previous,next,tick){
 const f=Math.max(0,Math.min(1,(tick-previous.tick)/Math.max(1,next.tick-previous.tick)));
 const lerp=(a,b)=>a+(b-a)*f;
 const units=next.state.units.map((unit,index)=>{
  const from=previous.state.units[index]||unit;
  return {...unit,x:lerp(from.x,unit.x),y:lerp(from.y,unit.y)};
 });
 return {...next.state,units};
}
export function inputTick(serverTick,rtt,tickRate=30){
 return serverTick+Math.min(8,Math.max(1,Math.ceil(Math.max(0,rtt)/2*tickRate/1000)+1));
}
