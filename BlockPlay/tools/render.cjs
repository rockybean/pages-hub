// Rebuild the local WebP illustrations with Node + ffmpeg: node tools/render.cjs
const { Worker, isMainThread, workerData } = require('node:worker_threads')
const { spawnSync } = require('node:child_process')
const { join } = require('node:path')
const { models, shapes, palette } = require('../models.js')
const sprites = isMainThread ? process.argv.includes('--sprites') : !!workerData.mode
const W = sprites ? 416 : 960, H = sprites ? 256 : 640

if (isMainThread) {
  const jobs = []
  if (sprites) {
    for (const mode of ['stack','flat','deep']) {
      for (const shape of ['cube','brick','beam','roof','cyl','arch']) {
        for(const color of Object.keys(palette)){
          jobs.push({id:mode+'-'+shape+'-'+palette[color],n:1,steps:[[shape,color,0,0]],mode})
        }
      }
    }
  } else {
  const samples = {cube:'黄',brick:'蓝',beam:'绿',roof:'红',cyl:'青',arch:'蓝',lid:'橙'}
  for(const [shape,color] of Object.entries(samples)) {
    jobs.push({id:shape,n:1,steps:[[shape,color,0,0]]})
  }
  const pieces = new Map()
  for (const { id, steps, flat } of models) {
    for(const [shape,color] of steps) pieces.set(shape+'-'+palette[color],[[shape,color,0,0]])
    if (process.argv.length > 2 && !process.argv.includes(id)) continue
    for (let i = steps.length; i > 0; i--) jobs.push({id, n:i, steps, flat})
  }
  for (const [id,steps] of pieces) jobs.push({id,n:1,steps})
  }
  function launch() {
    if (!jobs.length) return
    new Worker(__filename,{workerData:jobs.shift()}).on('exit', code => {
      if (code) process.exitCode = code
      else launch()
    })
  }
  for(let i=0;i<6;i++) launch()
} else render(workerData)

function render({ id, n, steps, flat, mode }) {
  // Orthographic projection. Coordinates represent the centre and base of each block.
  const a = mode==='deep' ? .42 : mode==='flat' ? .055 : flat ? .085 : .32
  const e = mode==='deep' ? .56 : mode==='flat' ? -.28 : flat ? -.41 : .285
  const c = Math.cos(a), s = Math.sin(a), u = Math.cos(e), v = Math.sin(e)
  const dx = u*s, dy = v, dz = u*c
  let left = Infinity, right = -Infinity, top = -Infinity, bottom = Infinity
  const parts = steps.map(([shape,color,x,y,,,,turn],i)=>{
    const [,w,h] = shapes[shape]
    const width=turn?h:w, height=turn?w:h
    left = Math.min(left,(x-width/2)*c-s/2)
    right = Math.max(right,(x+width/2)*c+s/2)
    const margin=(width*s+c)*Math.abs(v)/2
    top = Math.max(top,(y+height)*u-x*s*v+margin)
    bottom = Math.min(bottom,y*u-x*s*v-margin)
    const rgb = palette[color].match(/../g).map(hex=>parseInt(hex,16))
    return {shape, rgb, x, y:y+height/2, hw:width/2, hh:height/2, seed:13*i}
  }).slice(0,n)
  const scale = mode ? 120 : Math.min(W*.71/(right-left), H*.73/(top-bottom))
  const cx = (right+left)/2, cy = (bottom+top)/2+(mode?0:.025)
  const data = Buffer.alloc(W*H*4)
  const { abs,min,max,sqrt,sin,exp } = Math
  let nearest
  function distance(x,y,z) {
    let d=100
    for (let k=0;k<n;k++) {
      const b = parts[k], X=abs(x-b.x), Y=y-b.y
      const r=.048
      let A=X-b.hw, B=abs(Y)-b.hh, C=abs(z)-.5
      if (b.shape==='roof') {
        A=(X+Y-b.hh)*.707107
        B=-Y-b.hh
      }
      if (b.shape==='arch') B=max(B,.66-sqrt(X*X+(Y+b.hh)**2))
      if (b.shape==='cyl') {
        if(mode==='flat'){ A=sqrt(X*X+Y*Y)-.5; B=-1 }
        else { A=sqrt(X*X+z*z)-.5; C=-1 }
      }
      A+=r; B+=r; C+=r
      const q=max(A,B,C)
      if(q>=d+r) continue
      const dist=(q<=0?q:sqrt(max(0,A)**2+max(0,B)**2+max(0,C)**2))-r
      if(dist<d){d=dist; nearest=b}
    }
    return d
  }
  // Soft studio lighting, contact shading and layered, warped wood grain.
  function paint(p,x,y,z) {
    const b=nearest, h=.0003
    let X=distance(x+h,y,z)-distance(x-h,y,z)
    let Y=distance(x,y+h,z)-distance(x,y-h,z)
    let Z=distance(x,y,z+h)-distance(x,y,z-h)
    const l=sqrt(X*X+Y*Y+Z*Z)||1
    X/=l; Y/=l; Z/=l
    const facing=max(0,-.49*X+.76*Y+.42*Z)
    const glint= max(0, X*(-.143)+Y*.812+Z*.566)**20
    let occlusion=0
    for(const t of [.04,.14,.35]) {
      const q=distance(x+X*t,y+Y*t,z+Z*t)
      occlusion+=max(0,(t-(mode?q:min(q,flat?z+.5+Z*t:y+Y*t)))/t)*.105
    }
    if(facing>0){
      for(const t of [.08,.25,.55,1]){
        const q=distance(x-.49*t,y+.76*t,z+.42*t)
        occlusion+=max(0,.55-q/t)*.09*min(1,facing*4)
      }
    }
    const along=(b.hh>b.hw || b.shape==='cyl'?y:x)+z*.48+b.seed
    const cross=(b.hh>b.hw || b.shape==='cyl'?x:y)+z*.49+b.seed
    const g=cross*52+sin(along*3+cross*6)*.72+sin(along*7+cross*12)*.28
    const texture=.012*sin(g*3)+.013*sin(g*1.3+sin(g*.4))+.007*sin(g*7+along*2)+.045*(Math.random()-.5)
    const light=(.765+.41*facing+.06*Y+.028*Z-occlusion)*(1+texture)
    const spec=glint*48+max(0,Y)*16+max(0,-Y)*19+5
    for(let j=0;j<3;j++) data[p+j]=min(255,max(0,light*b.rgb[j]+spec))
    data[p+3]=255
  }
  function shadow(p,x,z) {
    let contact=0, shade=0
    for(const b of parts){
      if(!flat && b.y!==b.hh) continue
      if(flat){
        const d=max(0,abs(x-b.x-.06)-b.hw)**2+max(0,abs(z-b.y+.08)-b.hh)**2
        contact=max(contact,exp(-d*25))
        shade=max(shade,exp(-d*5))
        continue
      }
      const gx=x-b.x, gz=abs(z)
      let d=max(0,abs(gx)-b.hw)**2+max(0,gz-.45)**2
      if(b.shape==='cyl') d=max(0,sqrt(gx*gx+z*z)-.5)**2
      if(b.shape==='arch') d+=max(0,.65-abs(gx))**2
      contact=max(contact, exp(-d*26))
      const spread=max(0,abs(gx-.28)-b.hw*.87)**2+max(0,abs(z+.16)-.4)**2
      shade=max(shade,exp(-spread*2.45))
    }
    data[p]=87;data[p+1]=46;data[p+2]=18
    data[p+3]=(contact*.29+shade*.15)*255
  }
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
    const p=4*(j*W+i), U=(i-W/2)/scale+cx, V=(H/2-j)/scale+cy
    const x=U*c-V*v*s,y=V*u,z=-U*s-V*v*c
    let t=(.51-z)/dz, hit=false
    for(let it=0;it<72 && z+dz*t>-.51;it++){
      const dist=distance(x+t*dx,y+t*dy,z+t*dz)
      if(dist<.0001){ paint(p,x+t*dx,y+t*dy,z+t*dz);hit=true;break }
      t-=dist
    }
    if(mode)continue
    if(!hit && flat)shadow(p,x-dx*(z+.5)/dz,z-dz*(z+.5)/dz)
    else if(!hit)shadow(p,x-dx*y/dy,z-dz*y/dy)
  }
  const file=join(__dirname,'../assets',id+'-'+n+'.webp')
  const r=spawnSync('ffmpeg',['-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgba','-s',W+'x'+H,'-i','-','-frames:v','1','-quality','91',file],{input:data})
  if(r.status!==0)throw Error(r.stderr||r.error)
}
