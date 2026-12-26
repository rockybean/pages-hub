export const titleIds=[2,3,4,5,6,7,8,9,10,11,12,15,16,20,23,27,30,33,34,36,44,47,58,59,76,80,84,93,88,100];
export const frameIds=[3,4,5,6,7,8,9,10,11,57,44,77,50,27,86,59,12,33,20,100];
export const skinIds=[6,7,8,9,10,11,12,30,80,20];
export const trophies=['siege','prism','magnet','pulse','missile','focus','amplifier','orbit','satellite','sweep'].map((weapon,i)=>({
 id:'honor-'+(i+1),weapon,theme:'honor',tier:'rare',achievement:skinIds[i],color:['#ff6144','#5ad6ff','#3988f2','#ffe258','#aa72ff','#6ee2ff','#a876fc','#60f0d8','#ee8bff','#ffce71'][i],flash:['#fff395','#edffff','#81fdec','#ecfffa','#ffb3f5','#fff193','#fff6a1','#f3ceff','#bcfff8','#fffde2'][i]
}));
const rare=[12,20,30,33,34,47,60,80,88,100];
const uncommon=[8,9,10,11,13,14,16,17,18,19,28,29,31,32,35,36,37,38,39,40,46,49,50,53,59,76,77,78,79,93];
export const chapters=[1,5,10,20,30,40,50,60,70,80,90,100],waves=[1,5,10,20,30,40,50,60,75,100,125,150,200,300];
const stages=(n,values)=>Object.fromEntries(values.map((v,i)=>[i+n,v]));
const goals={...stages(1,chapters),19:200,...stages(21,waves),35:50,36:50,37:2000,38:10,40:1000,...stages(42,[10,25,50,100,200,300,5,5,20,5,100]),55:50,56:10,58:10,59:100,71:10,72:50,76:10,77:15,78:25,79:10000,...stages(81,[1,10,25,50,100,150,200,250,1,1,5,10,25,150,75,10,1,1,5,10])};
export const honors=Array.from({length:100},(_,i)=>{
 const id=i+1,k=rare.includes(id)?2:uncommon.includes(id)?1:0;
 return Object.freeze({id,grade:['common','uncommon','rare'][k],coins:[15,50,150][k],hidden:[15,16,20,38,39,60,80].includes(id),goal:goals[id]||1,title:titleIds.indexOf(id)+1,frame:frameIds.indexOf(id)+1,skin:skinIds.indexOf(id)+1});
});
export const owned=(h,id)=>!!h?.done?.[id]&&!h.revoked?.[id];
export const unlocks=h=>({titles:titleIds.filter(i=>owned(h,i)).length,frames:frameIds.filter(i=>owned(h,i)).length,skins:skinIds.filter(i=>owned(h,i)).length,achievement:honors.filter(a=>owned(h,a.id)).length});
export function publicWall(save){
 const h=save.honors||{},w=h.wall||{};
 return {...unlocks(h),title:owned(h,titleIds[w.title-1])?w.title:0,frame:owned(h,frameIds[w.frame-1])?w.frame:0,pins:(w.pins||[]).filter(i=>owned(h,i)),looks:(w.looks||[]).filter(id=>save.cosmetics?.owned?.[id])};
}
// Commit only the execution path that actually reached an action or changed state.
export function logicProof(){
 const types=new Set(),instances=new Set(),variables=new Set(),e={events:0,branches:0,gates:0,flags:{}};
 return {data:e,accept(task,n){
  const path=task.stack||[],list=[...path,n],ids=list.map(x=>x.id);
  const has=(...opts)=>opts.some(k=>ids.includes(k));
  const isVar=['assign','change'].includes(n.id);
  if(isVar)variables.add(n.variable);
  if(!task.counted){task.counted=true;e.events++;}
  for(const x of list){types.add(x.id);if(x.uid)instances.add(x.uid);}
  types.add(task.event);if(task.key)instances.add(task.key);
  const f=e.flags;f[61]=1;
  if(has('branch','if','else')){f[62]=1;if(!task.branch){task.branch=true;e.branches++;}}
  if(has('sleep','wait'))f[63]=1;
  if(has('repeat','loop'))f[64]=1;
  if(list.some(x=>x.id==='read'&&variables.has(x.variable)))f[65]=1;
  if(has('sum','product','bound'))f[66]=1;
  const guard=has('shieldRule','repairRule');
  if(!isVar&&!guard&&has('compare'))f[67]=1;
  if(!isVar)for(const [i,id] of ['both','either','invert'].entries())if(has(id))f[68+i]=1;
  if(has('gate')&&!task.gated){e.gates++;task.gated=true;}
  if(has('distanceTo')&&has('compare'))f[73]=1;
  if(guard&&has('healthOf')&&has('compare'))f[74]=1;
  if(has('nearby')&&has('blast','split','chain'))f[75]=1;
  e.types=types.size;e.used=instances.size;e.full=types.has('assign')&&!!f[62]&&!!f[66];
 }};
}
