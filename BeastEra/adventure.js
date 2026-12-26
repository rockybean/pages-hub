/* Persistent exploration changes. Terrain generation itself is never modified. */
(function(root){
'use strict';
const MAX_BYTES=20000,MAX_RECORDS=220,MAX_HEIGHT=100;
const WOODS=['oak','pine','cypress','bamboo','mangrove'];
const DROP_ITEMS=['wood','stick',...WOODS.map(wood=>wood+'_wood')];
const entityItemValid=e=>e.kind==='plank'?WOODS.some(wood=>e.item?.id===wood+'_plank'):e.item==null||e.kind==='workbench'&&e.item.id==='workbench'||e.kind==='boat'&&(['wood_boat','boat',...WOODS.map(wood=>wood+'_boat')].includes(e.item.id));
const clone=v=>JSON.parse(JSON.stringify(v));
const key=(x,y)=>Math.floor(x)+','+Math.floor(y);
const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Math.abs(p.x)<1e9&&Math.abs(p.y)<1e9;
const validHeight=(z,solid=false)=>Number.isInteger(z)&&z>=0&&z<=(solid?MAX_HEIGHT-1:MAX_HEIGHT);
const entityHeight=e=>e&&(e.kind==='plank'||e.kind==='workbench')?1:0;
const base=e=>e.z===undefined?0:e.z;
const size=v=>new TextEncoder().encode(JSON.stringify(v)).length;
const validTreeKey=k=>typeof k==='string'&&/^[-]?\d+,[-]?\d+$/.test(k)&&k.split(',').every(n=>Math.abs(Number(n))<1e9);
const sameColumn=(e,x,y)=>key(e.x,e.y)===key(x,y);
// A block occupies [z,z+1). Standing on its top is not a collision.
function solidAt(a,x,y,z=0){
 if(!valid({x,y})||!Number.isFinite(z)||z<0||z>MAX_HEIGHT)return null;
 return a.entities.find(e=>entityHeight(e)&&sameColumn(e,x,y)&&z>=base(e)&&z<base(e)+1)||null;
}
// Highest surface at or below a descending player's feet. Ground is height 0.
function supportHeight(a,x,y,maxZ=MAX_HEIGHT){
 if(!valid({x,y})||!Number.isFinite(maxZ)||maxZ<0)return 0;
 let top=0;
 for(const e of a.entities)if(entityHeight(e)&&sameColumn(e,x,y)&&base(e)+1<=Math.min(MAX_HEIGHT,maxZ))top=Math.max(top,base(e)+1);
 return top;
}
// Terrain and player overlap checks belong to the caller. Each column has
// explicit support directly below it, so unloaded/floating stacks are invalid.
function canPlace(a,kind,x,y,z=0){
 if(!['boat','workbench','plank'].includes(kind)||!valid({x,y})||!validHeight(z,kind!=='boat')||(kind==='boat'&&z!==0))return false;
 if(a.entities.some(e=>sameColumn(e,x,y)&&base(e)===z))return false;
 return z===0||!!solidAt(a,x,y,z-1);
}
// Mutate a transaction draft after removing a support. Nothing is discarded:
// higher blocks retain their IDs, material and metadata as they fall together.
function settleColumn(a,x,y){
 const column=a.entities.filter(e=>entityHeight(e)&&sameColumn(e,x,y)).sort((a,b)=>base(a)-base(b));
 let changed=0;
 column.forEach((e,z)=>{if(base(e)!==z)changed++;e.z=z;});
 return changed;
}
function restore(saved){
 if(saved==null)return {version:1,trees:[],drops:[],entities:[],aboard:null,next:1};
 if(saved.version!==1||!Array.isArray(saved.trees)||!Array.isArray(saved.drops)||!Array.isArray(saved.entities)||size(saved)>MAX_BYTES||saved.trees.length>MAX_RECORDS||saved.entities.length>MAX_RECORDS||saved.drops.length>MAX_RECORDS*2)throw Error('探索存档无法读取；原记录未修改。');
 const a=clone(saved);
 if(a.trees.some(v=>!validTreeKey(v))||a.entities.some(v=>!valid(v)||(v.item!=null&&(typeof v.item!=='object'||Array.isArray(v.item)||typeof v.item.id!=='string'))||!['boat','workbench','plank'].includes(v.kind)||!validHeight(base(v),v.kind!=='boat')||(v.kind==='boat'&&base(v)!==0)||!entityItemValid(v)||(v.hits!=null&&(v.kind!=='boat'||!Number.isInteger(v.hits)||v.hits<0||v.hits>3)))||a.drops.some(v=>!valid(v)||!DROP_ITEMS.includes(v.item)||!Number.isSafeInteger(v.count)||v.count<1||(v.z!==undefined&&!validHeight(v.z))))throw Error('探索存档数据无效；原记录未修改。');
 if(a.treeHits!=null&&(!a.treeHits||Array.isArray(a.treeHits)||typeof a.treeHits!=='object'||Object.keys(a.treeHits).length>MAX_RECORDS||Object.entries(a.treeHits).some(([k,v])=>!validTreeKey(k)||![1,2].includes(v)||a.trees.includes(k))))throw Error('树木砍伐进度无效；原记录未修改。');
 for(const drop of a.drops)if(drop.item==='wood')drop.item='oak_wood';
 const occupied=new Set();
 for(const entity of a.entities){
  if(entity.kind==='boat'){if(!entity.item)entity.item={id:'oak_boat'};else if(entity.item.id==='wood_boat'||entity.item.id==='boat')entity.item.id='oak_boat';}
  if(entityHeight(entity)){
   const cell=key(entity.x,entity.y)+','+base(entity);
   if(occupied.has(cell))throw Error('建筑高度重叠；原记录未修改。');
   occupied.add(cell);
  }
 }
 for(const entity of a.entities)if(entityHeight(entity)&&base(entity)>0&&!occupied.has(key(entity.x,entity.y)+','+(base(entity)-1)))throw Error('建筑缺少下方支撑；原记录未修改。');
 if(size(a)>MAX_BYTES)throw Error('探索存档超出大小限制；原记录未修改。');
 a.next=Number.isSafeInteger(a.next)&&a.next>0?a.next:1;return a;
}
function commit(a,mutate,budget){
 const draft=clone(a);mutate(draft);let next;
 try{next=restore(draft);}catch{return false;}
 if(budget&&!budget(next))return false;
 Object.assign(a,next);return true;
}
function height(hash){return 3+(hash>>>0)%4;}
function treeWood(hash,biome=3){return biome===6?'cypress_wood':biome===8?'bamboo_wood':biome===9?'mangrove_wood':biome===5||hash%5===0?'pine_wood':'oak_wood';}
function isTree(sample){return !!sample&&(sample.decoration===1||sample.type===8&&(sample.decoration===2||sample.decoration===5));}
function harvest(a,x,y,hash,budget,biome=3){if(!valid({x,y}))return false;const k=key(x,y);if(a.trees.includes(k))return false;return commit(a,d=>{d.trees.push(k);if(d.treeHits)delete d.treeHits[k];d.drops.push({id:d.next++,x:x+.5,y:y+.8,item:treeWood(hash,biome),count:height(hash)},{id:d.next++,x:x+.8,y:y+.6,item:'stick',count:1+(hash>>>3)%2});},budget);}
function hitTree(a,x,y,hash,budget,biome=3){if(!valid({x,y}))return false;const k=key(x,y);if(a.trees.includes(k)||a.trees.length>=MAX_RECORDS)return false;const hits=(a.treeHits?.[k]||0)+1;if(hits===3)return harvest(a,x,y,hash,budget,biome)?{hits,felled:true}:false;return commit(a,d=>{d.treeHits=d.treeHits||{};d.treeHits[k]=hits;},budget)?{hits,felled:false}:false;}
function place(a,kind,x,y,budget,item=null,z=0){
 if(!canPlace(a,kind,x,y,z))return null;
 let id;
 return commit(a,d=>{id=d.next++;d.entities.push({id,kind,x,y,z,item:clone(item||{id:kind==='boat'?'oak_boat':kind==='plank'?'oak_plank':kind})});},budget)?id:null;
}
function passable(world,a,x,y,jumping=false,aboard=false,z=0){
 if(!valid({x,y})||!Number.isFinite(z)||z<0||z>MAX_HEIGHT)return false;
 const s=world.sample(Math.floor(x),Math.floor(y));
 if(aboard)return z===0&&s.type===0;
 if(s.type===0||solidAt(a,x,y,z))return false;
 if(s.decoration===1)return a.trees.includes(key(x,y));
 if(s.decoration===3)return jumping;
 return true;
}
const api={MAX_BYTES,MAX_RECORDS,MAX_HEIGHT,key,height,treeWood,isTree,validHeight,entityHeight,solidAt,supportHeight,canPlace,settleColumn,restore,commit,harvest,hitTree,place,passable,size};root.BeastAdventure=Object.freeze(api);if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
