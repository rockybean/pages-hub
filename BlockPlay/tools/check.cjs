const {models,shapes}=require('../models.js')
require('../catalog.js')(models)
const assert=require('node:assert/strict')
const seen=new Map(), counts={}
for(const {id,flat,steps,theme,level} of models){
  const blocks=[]
  const signature=[]
  for(const [key,color,x,y,,,,turn,z=0,part] of steps){
    const [,w,h]=shapes[key],l=x-(turn?h:w)/2,r=x+(turn?h:w)/2,t=y+(turn?w:h),xs=[]
    signature.push([key,x,y,turn||false,z])
    for(const b of blocks){
      if(z!==b.z||Math.min(r,b.r)-Math.max(l,b.l)<.00001)continue
      if(Math.min(t,b.t)>Math.max(y,b.y)+.00001)throw Error(id+' overlap')
      if(b.t===y&&b.key!=='roof')xs.push(Math.max(l,b.l),Math.min(r,b.r))
    }
    if(!flat&&y>0)assert.ok(Math.min(...xs)<=x-.24&&Math.max(...xs)>=x+.24,id+' missing support at '+part)
    blocks.push({l,r,t,y,z,key})
  }
  const sig=JSON.stringify(signature)
  assert.ok(!seen.has(sig),id+' duplicates '+seen.get(sig))
  seen.set(sig,id)
  counts[theme]=(counts[theme]||0)+1
  counts[level]=(counts[level]||0)+1
}
assert.equal(models.length,100)
assert.equal(new Set(models.map(m=>m.id)).size,models.length)
assert.equal(new Set(models.map(m=>m.name)).size,models.length)
console.log(counts,models.length,models.reduce((n,m)=>n+m.steps.length,0),Math.max(...models.map(m=>m.steps.length)))
