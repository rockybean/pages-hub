// Damage windows use simulation ticks, so changing playback speed cannot alter the report.
export function meters(){
 const modules=new Map(),log=[],bins=new Float64Array(60);
 let last=0,origin=0;
 const stats={total:0,peak:0,dps:0,time:0,attacks:0,hits:0,destroyed:0,triggers:0,created:0,live:0,modules,log,
  row(b){
   if(!modules.has(b.uid))modules.set(b.uid,{id:b.id,uid:b.uid,attacks:0,hits:0,total:0,series:new Float64Array(31)});
   return modules.get(b.uid);
  },
  fire(b){if(b.uid){this.attacks++;this.row(b).attacks++;}},
  hit(b,amount,kill,seq){
   this.total+=amount;this.dps+=amount;bins[last%60]+=amount;this.peak=Math.max(this.peak,this.dps);
   if(kill)this.destroyed++;
   if(!b?.uid)return;
   const m=this.row(b);
   m.series[Math.floor(this.time)%31]+=amount;m.total+=amount;
   const n=seq??m.attacks;
   if(n>0&&n<=m.attacks&&!(m.seen??=new Set()).has(n)){
    m.seen.add(n);m.seen.delete(n-100);this.hits++;m.hits++;
    if(m.seen.size>150)m.seen.delete(m.seen.values().next().value);
   }
  },
  tick(t,live){
   this.time=t-origin;this.live=live;
   const n=Math.round(this.time*60);
   if(n===last)return;
   if(Math.floor((last+1e-6)/60)!==Math.floor((n+1e-6)/60))for(const m of modules.values())m.series[Math.floor(n/60)%31]=0;
   last=n;this.dps=Math.max(0,this.dps-bins[n%60]);bins[n%60]=0;
  },
  record(id,value,kind='rule',uid){
   if(kind==='rule')this.triggers++;
   log.unshift({time:this.time,id,value,kind,uid});if(log.length>96)log.pop();
  },
  clear(){origin+=this.time;last=0;bins.fill(0);modules.clear();for(const k of ['total','time','peak','dps','attacks','hits','destroyed','triggers','created'])this[k]=0;}
 };
 return stats;
}
export function labFloor(ctx,lab){
 const space=lab.theme==='space';
 ctx.fillStyle=space?'#0d1128':'#0d2331';ctx.fillRect(0,0,640,360);
 for(let x=0;x<640;x+=32)for(let y=0;y<360;y+=32){
  if(space){ctx.fillStyle=(x*y)%5?'#796199':'#bfd1ee';ctx.fillRect(x+(y*7%23),y+(x%29),2,1);}
  else{ctx.fillStyle='#163647';ctx.fillRect(x,y,31,31);ctx.fillStyle='#255367';ctx.fillRect(x,y,30,1);ctx.fillRect(x,y,1,30);}
  ctx.fillStyle=space?'#795bb1':'#428690';ctx.fillRect(x,y,3,2);
 }
 ctx.strokeStyle=space?'#9d88ef':'#6bc6b6';ctx.strokeRect(9,9,622,342);ctx.strokeRect(13,13,614,334);
}
