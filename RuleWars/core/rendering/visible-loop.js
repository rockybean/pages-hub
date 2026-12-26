// A hidden tab owns no idle timers. Returning tabs resume at the current time.
export function visibleLoop(render,{frameInterval=32,idleInterval=250,covered=()=>false}={}) {
 let raf=0,timer=0,last=-Infinity,disposed=false;
 function stop(){
  cancelAnimationFrame(raf);clearTimeout(timer);raf=timer=0;
 }
 function schedule(){
  if(!disposed&&!document.hidden)raf=requestAnimationFrame(loop);
 }
 function loop(now){
  raf=0;
  if(disposed||document.hidden)return;
  if(covered()){timer=setTimeout(schedule,idleInterval);return;}
  if(now-last>=frameInterval){last=now;if(render(now)===false){dispose();return;}}
  schedule();
 }
 function visible(){stop();last=-Infinity;if(!document.hidden)schedule();}
 function dispose(){disposed=true;stop();document.removeEventListener('visibilitychange',visible);}
 document.addEventListener('visibilitychange',visible);
 schedule();
 return dispose;
}
