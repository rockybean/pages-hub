const Viewer=(()=>{
  const pi=Math.PI, clamp=(v,l,h)=>Math.max(l,Math.min(h,v))
  const host=document.createElement('div')
  host.className='orbit'
  host.innerHTML=`<canvas class="ground" aria-hidden="true"></canvas>
    <canvas class="solid" role="img" tabindex="0"></canvas>
    <span class="pin" aria-hidden="true">+</span>`
  let canvas=host.querySelector('.solid')
  const floor=host.querySelector('.ground'),pin=host.querySelector('.pin')
  let draw,hardware=false,model,items=[],active=false
  let yaw,pitch,zoom,panX,panY,requested=0
  const pointers=new Map()
  let moved=false,ignoreClickUntil=0

  function renderer(){
    try{ draw=Solids.gpu(canvas) }catch{draw=null}
    hardware=!!draw
    if(!draw){
      const fresh=canvas.cloneNode()
      canvas.replaceWith(fresh)
      canvas=fresh
      draw=Solids.software(canvas)
    }
  }
  host.addEventListener('webglcontextlost',e=>e.preventDefault(),true)
  host.addEventListener('webglcontextrestored',()=>{renderer();schedule()},true)
  function home(){
    yaw=model.flat ? .045:model.mode==='deep' ? .47:.34
    pitch=model.flat?1.22:model.mode==='deep' ? .55:.31
    zoom=1
    panX=panY=0
  }
  function schedule(){
    if(!requested)requested=requestAnimationFrame(paint)
  }
  function shade(cam,ratio){
    const ctx=floor.getContext('2d')
    ctx.setTransform(ratio,0,0,ratio,0,0)
    ctx.clearRect(0,0,cam.w,cam.h)
    if(pitch<=.02)return
    const opacity=Math.min(1,pitch*5)
    for(const b of items){
      if(b.center[1]-b.dimensions[1]/2>.001)continue
      const [x,,z]=b.center
      const [w,,d]=b.dimensions
      const feet=b.key==='arch'?[-.93,.93]:[0]
      for(const offset of feet){
        const [cx,cy]=cam.project([x+.09+offset,0,z+.04])
        ctx.save()
        ctx.translate(cx,cy)
        const s=cam.scale
        ctx.transform(cam.right[0]*s,-cam.up[0]*s,cam.right[2]*s,-cam.up[2]*s,0,0)
        ctx.scale(.64*(offset ? .54 : w)+.36,.64*d+.36)
        const g=ctx.createRadialGradient(0,0,0,0,0,1)
        g.addColorStop(0,'rgba(68,44,25,'+opacity*.37+')')
        g.addColorStop(.5,'rgba(68,44,25,'+opacity*.18+')')
        g.addColorStop(1,'rgba(68,44,25,0)')
        ctx.fillStyle=g
        ctx.fillRect(-1,-1,2,2)
        ctx.restore()
      }
    }
  }
  function paint(){
    requested=0
    const w=host.clientWidth,h=host.clientHeight
    if(!w||!h||!items.length||!host.isConnected)return
    const ratio=Math.min(devicePixelRatio||1,hardware?2:1,Math.sqrt((hardware?3500000:780000)/(w*h)))
    for(const surface of [floor,canvas]){
      const W=Math.round(w*ratio),H=Math.round(h*ratio)
      if(surface.width!==W||surface.height!==H){surface.width=W;surface.height=H}
    }
    const cam=Solids.camera(items,yaw,pitch,zoom,panX,panY,w,h)
    shade(cam,ratio)
    draw(items,cam)
    pin.hidden=!active
    if(active){
      const b=items.at(-1)
      const at=b.center.slice()
      const offset=b.key==='arch' ? .31:b.key==='roof'?-.16:0
      if(b.floor)at[2]-=offset
      else at[1]+=offset
      const [x,y]=cam.project(at)
      pin.hidden=Solids.occluded(items,at,cam.eye)
      pin.style.left=x+'px'
      pin.style.top=y+'px'
      pin.style.setProperty('--size',clamp(cam.scale*.48,14,29)+'px')
    }
    const readout=host.closest('.stage')?.querySelector('.ratio')
    if(readout)readout.textContent=Math.round(zoom*100)+'%'
  }
  function mount(stage,m,n,mark,reset){
    if(!draw)renderer()
    if(reset||model!==m){model=m;home()}
    pointers.clear()
    host.classList.remove('moving')
    stage.querySelector('.viewport').append(host)
    update(n,mark)
  }
  function update(n,mark){
    active=mark
    items=Solids.blocks(model,n)
    canvas.setAttribute('aria-label',model.name+'，'+n+' 块积木。拖动旋转，双指缩放，方向键旋转，按 0 复位。')
    schedule()
  }
  function command(action){
    switch(action){
      case 'reset':home();break
      case 'left':yaw-=pi/4;break
      case 'right':yaw+=pi/4;break
      case 'top':yaw=0;pitch=pi/2;break
      case 'front':yaw=pitch=0;break
      case 'up':pitch=clamp(pitch+.25,-pi/2,pi/2);break
      case 'down':pitch=clamp(pitch-.25,-pi/2,pi/2);break
      case 'in':zoom=clamp(zoom*1.2,.55,4);break
      case 'out':zoom=clamp(zoom/1.2,.55,4);break
    }
    if(['top','front'].includes(action)){zoom=1;panX=panY=0}
    schedule()
  }
  function center(){
    const [a,b]=[...pointers.values()]
    if(!b)return [a.x,a.y,0]
    return [(a.x+b.x)/2,(a.y+b.y)/2,Math.hypot(b.x-a.x,b.y-a.y)]
  }
  host.addEventListener('pointerdown',e=>{
    if(e.button!==0||pointers.size>=2)return
    if(!pointers.size)moved=false
    host.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,fromX:e.clientX,fromY:e.clientY})
    host.classList.add('moving')
  })
  host.addEventListener('pointermove',e=>{
    const point=pointers.get(e.pointerId)
    if(!point)return
    const before=center()
    point.x=e.clientX
    point.y=e.clientY
    if(pointers.size>1||Math.hypot(point.x-point.fromX,point.y-point.fromY)>4)moved=true
    const after=center()
    const dx=(after[0]-before[0])/host.clientWidth,dy=(after[1]-before[1])/host.clientHeight
    if(pointers.size===2||e.shiftKey){
      if(before[2]>4&&after[2]>4)zoom=clamp(zoom*after[2]/before[2],.55,4)
      panX=clamp(panX+dx,-.8,.8)
      panY=clamp(panY+dy,-.8,.8)
    }else{
      yaw-=dx*pi*1.55
      pitch=clamp(pitch+dy*pi,-pi/2,pi/2)
    }
    schedule()
  })
  function release(e){
    if(!pointers.delete(e.pointerId))return
    if(!pointers.size){
      host.classList.remove('moving')
      if(moved)ignoreClickUntil=performance.now()+350
    }
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])host.addEventListener(type,release)
  host.addEventListener('click',e=>{
    if(performance.now()<ignoreClickUntil)e.stopPropagation()
  })
  host.addEventListener('wheel',e=>{
    e.preventDefault()
    zoom=clamp(zoom*Math.exp(-e.deltaY*.0018),.55,4)
    schedule()
  },{passive:false})
  host.addEventListener('keydown',e=>{
    const op={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down','+':'in','=':'in','-':'out','0':'reset'}[e.key]
    if(op){e.preventDefault();command(op)}
  })
  new ResizeObserver(schedule).observe(host)
  return {mount,update,command}
})()
