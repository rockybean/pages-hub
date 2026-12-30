// Dye and momentum live on separate grids. Floating point textures retain
// fine filaments on capable tablets; the CPU solver below covers older devices.
function fluid(){
 const view=document.createElement('canvas')
 const gl=view.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false})
 if(!gl)return fluidCPU()
 const release=()=>gl.getExtension('WEBGL_lose_context')?.loseContext()
 if(!gl.getExtension('EXT_color_buffer_float')){
  release()
  return fluidCPU()
 }
 const large=min(1.3,1470/max(W,H),scale)
 const w=view.width=Math.round(W*large),h=view.height=Math.round(H*large)
 const dx=Math.round(W*min(.96,large)),dy=Math.round(H*min(.96,large))
 const nx=Math.round(W*.245),ny=Math.round(H*.245)
 let strokes=0,idle=-3,primed=false,lastSeed=0
 const taps=[],brush=new Float32Array(40),mixes=new Float32Array(40)
 const vertex=`#version 300 es
 out vec2 uv;
 void main(){
  uv=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
  gl_Position=vec4(uv*2.-1.,0.,1.);
 }`
 const common=`#version 300 es
 precision highp float;
 precision highp sampler2D;
 in vec2 uv;
 out vec4 color;
 uniform vec2 aspect;
 uniform sampler2D velocity,ink;
 uniform float now,dt,seed;
 uniform int count;
 uniform vec4 points[10],paints[10];
 const float tau=6.2831853;
 vec2 turn(vec2 q){return vec2(-q.y,q.x);}
 vec3 spectrum(float h){
  vec3 rgb=.5+.5*cos(tau*(h-vec3(.0,.33,.66)));
   rgb=rgb*rgb*rgb;
   // Turquoise shadows, violet halftones and amber instead of raw RGB primaries.
   return .006+vec3(rgb.r+.068*rgb.b,.84*rgb.g+.16*rgb.b+.054*rgb.r,
                     rgb.b+.49*rgb.g*(1.-rgb.r)+.094*rgb.r);
 }
 float sq(vec2 p){return dot(p,p);}
 vec2 delta(vec2 p,vec2 m){
  float f=clamp(dot(p,m)/max(dot(m,m),.000001),0.,1.);
  return p-f*m;
 }`
 function shader(type,code){
  const s=gl.createShader(type)
  gl.shaderSource(s,code);gl.compileShader(s)
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
  return s
 }
 function pass(code){
  const p=gl.createProgram()
  for(let s of [shader(gl.VERTEX_SHADER,vertex),shader(gl.FRAGMENT_SHADER,common+code)]){
   gl.attachShader(p,s);gl.deleteShader(s)
  }
  gl.linkProgram(p)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
  const uniform=k=>gl.getUniformLocation(p,k)
  gl.useProgram(p)
  gl.uniform2f(uniform('aspect'),W/760,H/760)
  gl.uniform1i(uniform('velocity'),0)
  gl.uniform1i(uniform('ink'),1)
  const t=uniform('now'),d=uniform('dt'),s=uniform('seed'),a=uniform('points[0]'),b=uniform('paints[0]'),n=uniform('count')
  return (out,seconds,reset,num)=>{
   gl.useProgram(p)
   gl.bindFramebuffer(gl.FRAMEBUFFER,out?out.fbo:null)
   gl.viewport(0,0,out?out.w:w,out?out.h:h)
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,vel.front.tex)
   gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,dye.front.tex)
   gl.uniform1f(t,time);gl.uniform1f(d,seconds);gl.uniform1f(s,reset);gl.uniform1i(n,num)
   if(num){gl.uniform4fv(a,brush);gl.uniform4fv(b,mixes)}
   gl.drawArrays(gl.TRIANGLES,0,3)
  }
 }
 function grid(w,h){
  const tex=gl.createTexture(),fbo=gl.createFramebuffer()
  gl.bindTexture(gl.TEXTURE_2D,tex)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,w,h,0,gl.RGBA,gl.HALF_FLOAT,null)
  for(let p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.LINEAR)
  for(let p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE)
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0)
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Framebuffer unavailable')
  return {tex,fbo,w,h}
 }
 function pair(w,h){
  return {front:grid(w,h),back:grid(w,h),run(pass,dt,reset=0,n=0){
   pass(this.back,dt,reset,n)
   const swap=this.front;this.front=this.back;this.back=swap
  }}
 }
 let vel,dye,push,project,paint,shade
 try{
  vel=pair(nx,ny);dye=pair(dx,dy)
  // Semi-Lagrangian transport. The local curl gradient counteracts
  // numerical diffusion; a short pressure solve then removes divergence.
  push=pass(`
  void main(){
   vec2 px=1./vec2(textureSize(velocity,0));
   vec2 pos=uv-texture(velocity,uv).xy*dt/aspect;
   vec4 a=texture(velocity,pos);
   vec4 l=texture(velocity,pos-vec2(px.x,0.)),r=texture(velocity,pos+vec2(px.x,0.));
   vec4 b=texture(velocity,pos-vec2(0.,px.y)),t=texture(velocity,pos+vec2(0.,px.y));
   float curl=.5*(r.y-l.y-t.x+b.x);
   vec2 grad=vec2(abs(r.w)-abs(l.w),abs(t.w)-abs(b.w));
   vec2 v=mix(a.xy,.25*(l.xy+r.xy+t.xy+b.xy),.16);
   v=v*exp(-dt*.86)-turn(grad)*curl*dt*6./max(.008,length(grad));
   vec2 c=(uv-.5)*aspect;
   if(seed>0.)v+=turn(c)*exp(-sq(c)*9.)*3.6*seed*(seed>.9?1.:-1.);
   for(int i=0;i<10;i++){
    if(i>=count)break;
    vec4 p=points[i],m=paints[i];
    vec2 q=(uv-p.xy)*aspect;
    vec2 ds=delta(q,-p.zw);
    float f=exp(-sq(ds)*186.);
    v+=clamp(p.zw*14.,vec2(-.9),vec2(.9))*f;
    float rotation=m.y*(m.w*12.+dt*73.);
    v+=turn(q)*rotation*exp(-sq(q)*139.);
    vec2 offset=vec2(cos(now*4.+m.x*5.),sin(now*4.+m.x*5.))*.067;
    vec2 e=q+offset;
    v-=turn(e)*rotation*1.2*exp(-sq(e)*760.);
   }
   v*=smoothstep(vec2(0.),vec2(.026),min(uv,1.-uv));
   color=vec4(clamp(v,vec2(-1.45),vec2(1.45)),a.z*.74,curl);
  }`)
  project=pass(`
  void main(){
   vec2 px=1./vec2(textureSize(velocity,0));
   vec4 a=texture(velocity,uv);
   vec4 l=texture(velocity,uv-vec2(px.x,0.)),r=texture(velocity,uv+vec2(px.x,0.));
   vec4 b=texture(velocity,uv-vec2(0.,px.y)),t=texture(velocity,uv+vec2(0.,px.y));
   float div=(r.x-l.x+t.y-b.y)*.5;
   float pressure=.25*(l.z+r.z+t.z+b.z-div);
   color=vec4(a.xy-.35*vec2(r.z-l.z,t.z-b.z),pressure,a.w);
  }`)
  paint=pass(`
  void main(){
   vec2 v=texture(velocity,uv).xy;
   vec2 mid=uv-v*dt*.5/aspect;
   vec2 from=uv-texture(velocity,mid).xy*dt/aspect;
   vec4 dye=texture(ink,from)*exp(-dt*.29);
   vec2 c=(uv-.5)*aspect;
   if(seed>0.){
    float angle=atan(c.y+.000001,c.x),r=length(c);
    float theta=angle+r*11.+.28*sin(3.*angle+r*17.);
    if(seed<.9){
     float petals=4.+mod(floor(now/8.),4.);
     r*=1.+.17*cos(angle*petals+6.*r);
     theta=angle-9.*r+.35*sin(petals*angle+4.*r);
    }
    float h=theta/tau+.35+.05*sin(9.*theta)+floor(now/8.)*.382;
    float q=theta*7.+sin(23.*theta+r*129.)*.27;
    float silk=.67+.31*cos(q)+.21*cos(q*3.+r*37.)+.13*cos(q*9.);
    float strength=(1.-smoothstep(.23,.55,r+.047*sin(theta*4.)))*seed;
    dye+=vec4(spectrum(h)*silk,silk)*strength;
   }
   for(int i=0;i<10;i++){
    if(i>=count)break;
    vec4 p=points[i],m=paints[i];
    vec2 q=(uv-p.xy)*aspect;
    vec2 ds=delta(q,-p.zw);
    float r=length(ds);
    float theta=atan(ds.y+.000001,ds.x)+m.y*(r*49.-now*4.);
    float stripe=sin(5.*theta+sin(theta*6.+now*4.)*.53);
    float k=.63+.28*stripe+.15*cos(11.*theta+now)+.075*sin(22.*theta+r*70.);
    float weight=exp(-r*r*(601.-m.w*370.));
    float f=clamp((dt*13.+18.*length(p.zw)+m.w)*weight,0.,1.);
    float h=m.x+.15*sin(theta*2.)+.042*stripe+m.z*.15;
    vec3 pigment=spectrum(h)*(k*1.55);
    dye=mix(dye,vec4(pigment,k),f);
   }
   color=min(dye,vec4(2.));
  }`)
  shade=pass(`
  float heightAt(vec2 p){vec4 d=texture(ink,p);return d.a+dot(d.rgb,vec3(.36,.45,.19));}
  void main(){
   vec2 px=1./vec2(textureSize(ink,0));
   vec4 d=texture(ink,uv);
   vec2 u=vec2(px.x,0.),v=vec2(0.,px.y);
   vec2 grad=vec2(heightAt(uv-u)-heightAt(uv+u),heightAt(uv-v)-heightAt(uv+v));
   vec3 normal=normalize(vec3(grad*3.8,1.));
   vec3 light=normalize(vec3(-.55,.77,1.));
   float sheen=pow(max(0.,dot(normal,light)),10.);
   float rim=min(1.,length(grad)*2.6);
   vec3 broad=(texture(ink,uv-u*8.).rgb+texture(ink,uv+u*8.).rgb+
                texture(ink,uv-v*8.).rgb+texture(ink,uv+v*8.).rgb)*.25;
   vec3 base=vec3(.005,.008,.031)+.02*vec3(.32,.46,1.)*(1.-length(uv-.5));
   vec3 rgb=base+d.rgb*(1.58+rim*1.47)+broad*.24+vec3(.75,.84,1.)*(sheen*.77+rim*.083);
   rgb=1.-exp(-rgb*1.45);
   color=vec4(pow(rgb,vec3(.88)),1.);
  }`)
 }catch(err){
  release();return fluidCPU()
 }
 function start(p){
  p.hue=(strokes++*.382)%1;p.spin=strokes%2?1:-1;p.fresh=true;p.dx=p.dy=0
  sfx('swirl',rand(.8,1.37))
 }
 function move(p,x,y){p.dx+=x;p.dy+=y}
 function end(p,cancel){if(!fallback&&!cancel&&(p.fresh||p.dx||p.dy))taps.push(p)}
 let fallback
 function draw(dt){
  if(gl.isContextLost()&&!fallback){
   fallback=fluidCPU()
   for(const p of fingers.values())fallback.start(p)
  }
  if(fallback){fallback.draw(dt);return}
  const hands=[...fingers.values(),...taps].slice(0,10)
  taps.length=0
  hands.forEach((p,i)=>{
   brush.set([p.x/W,1-p.y/H,p.dx/760,-p.dy/760],i*4)
   mixes.set([p.hue,p.spin,time-p.birth,+p.fresh],i*4)
   p.fresh=false;p.dx=p.dy=0
  })
  if(hands.length)idle=time
  let seed=primed?0:1
  if(time-idle>8&&time-lastSeed>8){seed=.78;lastSeed=time}
  primed=true
  vel.run(push,dt,seed,hands.length)
  for(let i=0;i<4;i++)vel.run(project,dt)
  dye.run(paint,dt,seed,hands.length)
  shade(null,dt,0,0)
  g.drawImage(view,0,0,W,H)
 }
 return {start:p=>fallback?fallback.start(p):start(p),move,end,draw,dispose:release}
}

// Incompressible 2D dye. Velocities are grid cells per simulation step.
function fluidCPU(){
 const w=Math.round(W/4.3),h=Math.round(H/4.3),n=w*h
 const field=()=>new Float32Array(n)
 let u=field(),v=field(),red=field(),green=field(),blue=field()
 const curl=field(),pressure=field(),div=field(),temp=field(),density=field()
 const layer=document.createElement('canvas');layer.width=w;layer.height=h
 const c=layer.getContext('2d'),frame=c.createImageData(w,h),rgba=frame.data
 const inks=[[1,.035,.16],[1,.24,.005],[.99,.72,.015],[.012,.92,.58],[.004,.48,1],[.2,.05,1],[.83,.01,.84]]
 let slot=0,acc=0,lastStir=0
 function inject(x,y,dx,dy,r,spin,color,strength){
  let reach=r*2.25
  for(let j=max(1,floor(y-reach));j<min(h-1,y+reach);j++)
   for(let i=max(1,floor(x-reach));i<min(w-1,x+reach);i++){
    let k=j*w+i,a=(i-x)/r,b=(j-y)/r,f=exp(-a*a-b*b)
    u[k]=clamp(u[k]+(dx-spin*b)*f,-6,6)
    v[k]=clamp(v[k]+(dy+spin*a)*f,-6,6)
    let mix=f*f*strength
    red[k]+=mix*(color[0]-red[k]);green[k]+=mix*(color[1]-green[k]);blue[k]+=mix*(color[2]-blue[k])
   }
 }
 for(let j=1;j<h-1;j++)for(let i=1;i<w-1;i++){
  const x=i-w/2,y=j-h/2,k=j*w+i,r=hypot(x,y),a=atan2(y,x)
  const q=a+r*.059+.21*sin(a*3+r*.116),ribbon=7*q+sin(q*12)*.36
  const strength=clamp((93-r)/39,0,1)*(.54+.22*cos(ribbon)+.11*sin(ribbon*2+r*.31))
  const hue=(q+2.5+TAU)*7/TAU,m=floor(hue),f=hue-m
  const c1=inks[m%7],c2=inks[(m+1)%7]
  red[k]=(c1[0]*(1-f)+c2[0]*f)*strength
  green[k]=(c1[1]*(1-f)+c2[1]*f)*strength
  blue[k]=(c1[2]*(1-f)+c2[2]*f)*strength
  const spin=.042*exp(-r*r*.00027)
  u[k]=-y*spin;v[k]=x*spin
 }
 // Tracer threads ride the same velocity field as the dye.
 const trails=[]
 function thread(x,y,r,color){
  let a=rand(0,TAU),rad=rand(.2,1.1)*r
  trails.push({x:x+cos(a)*rad,y:y+sin(a)*rad,life:rand(.7,2.2),color,points:[]})
  if(trails.length>1300)trails.splice(0,trails.length-1300)
 }
 for(let i=0;i<420;i++)thread(w*.5,h*.5,62,i%7)
 function trace(dt){
  g.save();g.globalCompositeOperation='lighter'
  for(let i=trails.length-1;i>=0;i--){
   let s=trails[i],x=s.x,y=s.y
   s.life-=dt
   if(x<1||x>w-2||y<1||y>h-2||s.life<=0){trails.splice(i,1);continue}
   let a=floor(x),b=floor(y),dx=x-a,dy=y-b,k=a+b*w
   let speed=field=>(field[k]*(1-dx)+field[k+1]*dx)*(1-dy)+(field[k+w]*(1-dx)+field[k+w+1]*dx)*dy
   s.points.push(x*W/w,y*H/h);if(s.points.length>22)s.points.splice(0,2)
   s.x+=speed(u)*dt*48;s.y+=speed(v)*dt*48
   g.globalAlpha=min(1,s.life)*.32
   g.beginPath()
   for(let j=0;j<s.points.length;j+=2)g.lineTo(s.points[j],s.points[j+1])
   line(['#ffc28c','#ff9064','#ffff68','#8fffe4','#71cdff','#d1acff','#ff9adf'][s.color],i%3?.84:1.65)
  }
  g.restore()
 }
 function advect(field,xVel,yVel,loss){
  for(let j=1;j<h-1;j++)for(let i=1;i<w-1;i++){
   let k=i+j*w,x=clamp(i-xVel[k],.5,w-1.51),y=clamp(j-yVel[k],.5,h-1.51)
   let ix=floor(x),iy=floor(y),a=x-ix,b=y-iy,id=ix+iy*w
   temp[k]=loss*((field[id]*(1-a)+field[id+1]*a)*(1-b)+(field[id+w]*(1-a)+field[id+w+1]*a)*b)
  }
  field.set(temp)
 }
 function step(){
  for(let p of fingers.values()){
   let d=hypot(p.dx,p.dy),nSteps=clamp(Math.ceil(d/27),1,10)
   let hue=floor(p.color+(time-p.birth)*2)%7
   for(let k=0;k<nSteps;k++){
    inject((p.x-p.dx*k/nSteps)*w/W,(p.y-p.dy*k/nSteps)*h/H,
     clamp(p.dx/14,-4,4),clamp(p.dy/14,-4,4),6+2*sin(time*3),p.spin*(d<3?.61:1.3),inks[hue],.58)
   }
   let a=time*4*p.spin
   for(let side of [-1,1]){
    let x=p.x*w/W+cos(a)*side*9,y=p.y*h/H+sin(a)*side*9
    inject(x,y,-sin(a)*side*.74,cos(a)*side*.74,3.7,.39*p.spin,inks[(hue+side+7)%7],.58)
    for(let j=0;j<4;j++)thread(x,y,4,hue)
   }
   p.dx=p.dy=0
  }
  // Confinement preserves small eddies lost to interpolation.
  for(let i=w;i<n-w;i++)curl[i]=.5*(v[i+1]-v[i-1]-u[i+w]+u[i-w])
  for(let j=1;j<h-1;j++)for(let i=j*w+1,e=i+w-2;i<e;i++){
   let x=abs(curl[i+1])-abs(curl[i-1]),y=abs(curl[i+w])-abs(curl[i-w])
   let s=.125*curl[i]/sqrt(x*x+y*y+.0001)
   u[i]+=y*s;v[i]-=x*s
  }
  for(let i=w;i<n-w;i++)div[i]=.5*(u[i+1]-u[i-1]+v[i+w]-v[i-w])
  pressure.fill(0)
  for(let pass=0;pass<8;pass++)for(let j=1;j<h-1;j++)for(let i=j*w+1,e=i+w-2;i<e;i++){
   pressure[i]=.25*(pressure[i-1]+pressure[i+1]+pressure[i-w]+pressure[i+w]-div[i])
  }
  for(let j=1;j<h-1;j++)for(let i=j*w+1,e=i+w-2;i<e;i++){
   u[i]-=.5*(pressure[i+1]-pressure[i-1]);v[i]-=.5*(pressure[i+w]-pressure[i-w])
  }
  advect(red,u,v,.991);advect(green,u,v,.991);advect(blue,u,v,.991)
  curl.set(u);advect(u,curl,v,.985);advect(v,curl,v,.985)
 }
 function start(p){
  p.color=slot++*4%7;p.spin=slot%2?1:-1;p.dx=p.dy=0
  inject(p.x*w/W,p.y*h/H,0,0,12,4*p.spin,inks[p.color],1)
  for(let j=0;j<105;j++)thread(p.x*w/W,p.y*h/H,18,p.color)
  sfx('swirl',rand(.85,1.32))
 }
 function move(p,x,y){p.dx+=x;p.dy+=y}
 function draw(dt){
  if(fingers.size)lastStir=time
  if(time-lastStir>7){
   let x=w*rand(.33,.67),y=h*rand(.32,.68)
   for(let i=0;i<7;i++){
    let a=i*TAU/7
    inject(x+17*cos(a),y+17*sin(a),-sin(a)*2,cos(a)*2,9,1,inks[i],.85)
    for(let j=0;j<14;j++)thread(x,y,23,i)
   }
   lastStir=time
  }
  acc+=dt*48
  while(acc>=1){step();acc--}
  for(let i=0;i<n;i++)density[i]=red[i]+green[i]+blue[i]
  for(let i=0;i<n;i++){
   let edge=i>w&&i<n-w?clamp(1.1*(density[i-1]+density[i-w]-density[i+1]-density[i+w]),-.35,.94):0
   let l=355+edge*245,shine=max(0,edge)*137
   rgba[4*i]=6+red[i]*l+shine;rgba[4*i+1]=12+green[i]*l+shine
   rgba[4*i+2]=36+blue[i]*l+shine;rgba[4*i+3]=255
  }
  c.putImageData(frame,0,0)
  g.drawImage(layer,0,0,W,H)
  trace(dt)
  for(let p of fingers.values())glow(p.x,p.y,57,'#fff7c58a')
 }
 return {draw,start,move}
}
