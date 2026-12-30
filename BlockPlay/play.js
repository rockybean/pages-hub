// Share the same wooden pieces between all diagrams, including the offline edition.
const parts = new Map()
function loadPart(mode,key,color) {
  const file=mode+'-'+key+'-'+palette[color]+'-1'
  if(!parts.has(file)){
    const img=new Image()
    img.src=picture(file)
    parts.set(file,img.decode().then(()=>img))
  }
  return parts.get(file)
}
const visibleScenes = new IntersectionObserver(entries=>{
  for(const entry of entries) if(entry.isIntersecting){
    visibleScenes.unobserve(entry.target)
    entry.target.draw()
  }
},{rootMargin:'500px'})
class Diagram extends HTMLElement {
  connectedCallback(){
    if(this.closest('dialog')) this.draw()
    else visibleScenes.observe(this)
  }
  disconnectedCallback(){visibleScenes.unobserve(this)}
  async draw(){
    const m=models.find(m=>m.id===this.dataset.id)
    const n=Number(this.dataset.n)
    const detail=this.closest('dialog')!==null
    const canvas=document.createElement('canvas')
    canvas.width=detail?1080:540
    canvas.height=canvas.width*2/3
    const ctx=canvas.getContext('2d')
    ctx.scale(canvas.width/1080,canvas.width/1080)
    const mode=m.mode
    const a=mode==='deep' ? .42 : m.flat ? .055 : .32
    const e=mode==='deep' ? .56 : m.flat ? -.28 : .285
    const c=Math.cos(a),s=Math.sin(a),v=Math.sin(e),u=Math.cos(e)
    let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity
    const blocks=m.steps.map(([key,color,x,y,,,,,z],i)=>{
      const w=shapes[key][1]
      const X=x*c-z*s,Y=(x*s+z*c)*v-y*u
      const dw=(w*c+s)/2,dh=(u+Math.abs(v)*(w*s+c))/2
      left=Math.min(left,X-dw)
      right=Math.max(right,X+dw)
      top=Math.min(top,Y-dh)
      bottom=Math.max(bottom,Y+dh)
      return {key,color,X,Y,x,y,z,i}
    })
    const scale=Math.min((detail?980:890)/(right-left),(detail?603:515)/(bottom-top))
    const shown=blocks.slice(0,n).sort((a,b)=>a.z-b.z||(m.flat?b.y-a.y:a.y-b.y)||a.x-b.x)
    const images=await Promise.all(shown.map(b=>loadPart(mode,b.key,b.color)))
    if(!this.isConnected)return
    ctx.translate(540-(left+right)*scale/2,357-(top+bottom)*scale/2)
    ctx.scale(scale,scale)
    for(const b of shown){
      if(!m.flat&&b.y)continue
      const size=shapes[b.key][1]/2
      ctx.save()
      ctx.translate(b.X+.08,b.Y+(m.flat ? .13 :u/2))
      ctx.rotate(Math.atan2(v*s,c))
      ctx.scale(size+.35,.5)
      const shadow=ctx.createRadialGradient(0,0,0,0,0,1)
      shadow.addColorStop(0,'#4b24094d')
      shadow.addColorStop(1,'#4b240900')
      ctx.fillStyle=shadow
      ctx.fillRect(-1,-1,2,2)
      ctx.restore()
    }
    shown.forEach((b,i)=>{
      ctx.drawImage(images[i],b.X-208/120,b.Y-128/120,416/120,256/120)
    })
    if(this.hasAttribute('mark')){
      const {X,Y,key}=blocks[n-1]
      const y=Y+(key==='roof' ? .15 :key==='arch'?-.29:0)
      ctx.translate(X,y)
      ctx.scale(1/scale,1/scale)
      const r=Math.min(22,scale*.25)
      ctx.shadowBlur=5
      ctx.shadowColor='#34150399'
      ctx.beginPath()
      ctx.arc(0,0,r,0,Math.PI*2)
      ctx.fillStyle='#ff651a'
      ctx.fill()
      ctx.lineWidth=4
      ctx.strokeStyle='#fff'
      ctx.stroke()
      ctx.shadowBlur=0
      ctx.beginPath()
      ctx.moveTo(-r*.52,0);ctx.lineTo(r*.52,0)
      ctx.moveTo(0,-r*.52);ctx.lineTo(0,r*.52)
      ctx.stroke()
    }
    this.replaceChildren(canvas)
  }
}
customElements.define('block-scene',Diagram)

// Each burst is independent. Repeated taps add sparks to the same animation.
let frame=0, sparks=[], shots=[]
function stopShow(){
  cancelAnimationFrame(frame)
  frame=0
  sparks=[]
  shots.forEach(clearTimeout)
  shots=[]
}
function burst(x,y){
  const canvas=document.querySelector('#fireworks')
  if(!canvas)return
  const ctx=canvas.getContext('2d')
  const w=canvas.clientWidth,h=canvas.clientHeight
  const res=Math.min(devicePixelRatio,2)
  if(canvas.width!==Math.round(w*res)||canvas.height!==Math.round(h*res)){
    canvas.width=Math.round(w*res)
    canvas.height=Math.round(h*res)
    ctx.scale(res,res)
  }
  const colors=['#ff6431','#f4ad13','#31b56f','#437cea','#ac5ced','#f74c99']
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const hue=Math.floor(Math.random()*colors.length)
  const now=performance.now()
  for(let i=0;i<44;i++){
    const a=i*Math.PI/22
    const speed=(.42+Math.random()*.6)*Math.min(w,h)*(reduced ? .15 :.58)
    sparks.push({x,y,vx:speed*Math.cos(a),vy:speed*Math.sin(a),start:now,life:800+Math.random()*550,color:colors[(hue+i%3*2)%6],size:2+Math.random()*3})
  }
  if(sparks.length>900)sparks.splice(0,sparks.length-900)
  if(frame)return
  function tick(t){
    ctx.clearRect(0,0,w,h)
    sparks=sparks.filter(s=>t-s.start<s.life)
    for(const p of sparks){
      const k=Math.max(0,t-p.start)/p.life
      const d=(1-Math.exp(-3*k))*.53
      const left=p.x+p.vx*d,top=p.y+p.vy*d+(reduced?0:120*k*k)
      ctx.globalAlpha=1-k*k
      ctx.strokeStyle=p.color
      ctx.lineWidth=p.size
      ctx.lineCap='round'
      ctx.beginPath()
      ctx.moveTo(left,top)
      ctx.lineTo(left+p.vx*.053*(1-k),top+p.vy*.053*(1-k)+8*k)
      ctx.stroke()
    }
    frame=sparks.length?requestAnimationFrame(tick):0
  }
  frame=requestAnimationFrame(tick)
}
function celebrate(event){
  const canvas=document.querySelector('#fireworks')
  if(!canvas)return
  const r=canvas.getBoundingClientRect()
  if(event?.detail)burst(event.clientX-r.left,event.clientY-r.top)
  const count=event?2:state.done.length===models.length?10:5
  for(let i=0;i<count;i++){
    const id=setTimeout(()=>{
      shots=shots.filter(n=>n!==id)
      burst(r.width*(.13+Math.random()*.74),r.height*(.16+Math.random()*.55))
    },i*205)
    shots.push(id)
  }
}
