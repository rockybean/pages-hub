// Finite-difference wave equation. Heights drive refraction and surface highlights.
function surface(boats){
 const w=Math.round(W/4),h=Math.round(H/4),N=w*h
 let current=new Float32Array(N),old=new Float32Array(N),acc=0
 const map=new Uint8Array(N*4),view=document.createElement('canvas')
 map.fill(128)
 view.width=Math.round(W*min(1.5,scale));view.height=Math.round(H*min(1.5,scale))
 const gl=view.getContext('webgl',{alpha:false,antialias:false,depth:false})
 let ready=false
 if(gl){
  const program=gl.createProgram()
  function shader(type,code){
   let s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s)
   gl.attachShader(program,s);gl.deleteShader(s)
  }
  shader(gl.VERTEX_SHADER,'attribute vec2 p;varying vec2 uv;void main(){uv=vec2(.5+.5*p.x,.5-.5*p.y); gl_Position=vec4(p,0.,1.);}')
  shader(gl.FRAGMENT_SHADER,`precision mediump float;
    varying vec2 uv;
    uniform sampler2D normalMap,stones;
    uniform vec2 span;
    uniform float t,blue;
    void main(){
     vec2 n=texture2D(normalMap,uv).rg*2.-1.;
     vec2 a=uv*span;
     float wind=sin(a.x*26.+a.y*12.-t*.87);
     float wave=sin(a.y*95.+t*1.14+sin(a.x*36.+t)+wind);
     n+=.038*vec2(wave,cos(a.x*57.-t+sin(a.y*28.)));
     vec2 q=uv*vec2(1.,1.7);
     float rip=sin(q.y*57.+sin(q.x*23.+t*.83)*1.8+wave*.18+t);
     n.y+=blue*(.08*rip+.037*cos(uv.y*253.+t*1.9+wind*4.));
     vec2 pos=(uv-.5)*span+.5;
     vec3 bottom=texture2D(stones,(.01+.98*clamp(pos+n*.044,0.,1.))*.5).rgb;
     vec3 col;
     if(blue>.5) {
       // Reflect cloud banks in deeper water and scatter sun along short crests.
       vec2 c=vec2(uv.x,1.-uv.y)+vec2(n.x*.18+n.y*.05,n.y*.47);
       vec3 sky=texture2D(stones,(.02+.96*clamp(c,0.,1.)+vec2(0.,1.))*.5).rgb;
       vec3 lake=mix(vec3(.012,.17,.42),vec3(.064,.77,.84),smoothstep(-.18,1.,uv.y+wind*.071));
       col=mix(lake,sky,.21+.16*(1.-uv.y));
       col+=bottom*(.06+uv.y*uv.y*.14);
       float crest=smoothstep(.76,1.14,n.y*6.3+wave*.25);
       float sun=1.-smoothstep(.05,.38,abs(uv.x-.72+.14*uv.y));
       col+=(crest*(.11+.51*sun*sun)+.13*sun*(1.-uv.y))*vec3(1.,.91,.56);
     }else{
       float depth=smoothstep(.16,.73,length((uv-.5)*vec2(.87,1.)));
       col=bottom*vec3(.91,.93,.93)*(1.-.31*depth)+vec3(.004,.05,.058);
       col+=smoothstep(.96,1.,sin(a.x*38.+rip+wind)*wave)*.045;
     }
     col+=vec3(.31,.49,.58)*(n.x*.56+n.y*.82);
     col+=vec3(.79,.92,1.)*smoothstep(.67,1.,1.-length(n-vec2(.29,.31)));
     gl_FragColor=vec4(col,1.);
    }`)
  gl.linkProgram(program)
  if(gl.getProgramParameter(program,gl.LINK_STATUS)){
   gl.useProgram(program)
   let loc=gl.getAttribLocation(program,'p')
   gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
   gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
   gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0)
   function texture(i,name){
    gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
    for(let k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
    gl.uniform1i(gl.getUniformLocation(program,name),i)
   }
   gl.uniform2f(gl.getUniformLocation(program,'span'),min(1,W/H/1.5),min(1,1.5*H/W))
   gl.uniform1f(gl.getUniformLocation(program,'blue'),+boats)
   texture(1,'stones');texture(0,'normalMap')
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,map)
   ready=true
  }
 }
 let loaded=false,lightTime=ready&&gl.getUniformLocation(gl.getParameter(gl.CURRENT_PROGRAM),'t')
 function stamp(x,y,k){
  x=Math.round(x/4);y=Math.round(y/4)
  for(let j=max(1,y-6);j<=min(h-2,y+6);j++)for(let i=max(1,x-6);i<=min(w-2,x+6);i++){
   let idx=j*w+i,dist=(i-x)**2+(j-y)**2
   current[idx]=clamp(current[idx]-k*exp(-dist/8),-6,6)
  }
 }
 function draw(dt){
  if(!ready||gl.isContextLost()||!$('#nature').naturalWidth){
   backdrop(boats?2:0)
   if(boats){g.fillStyle=linear(0,0,0,H,'#053960d9','#09aeb69a');g.fillRect(0,0,W,H)}
   return
  }
  if(!loaded){
   // Browsers may isolate sibling assets under file://. Keep the 2D
   // simulation playable if a local image is ineligible for a GPU upload.
   gl.activeTexture(gl.TEXTURE1)
   try{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,$('#nature'))}
   catch{ready=false;draw(dt);return}
   gl.activeTexture(gl.TEXTURE0);loaded=true
  }
  acc+=dt*95
  while(acc>=1){
   for(let j=1;j<h-1;j++)for(let i=j*w+1,end=i+w-2;i<end;i++){
    let v=current[i],lap=current[i-1]+current[i+1]+current[i-w]+current[i+w]-4*v
    old[i]=v+(v-old[i])*.975+.46*lap
   }
   let tmp=old;old=current;current=tmp;acc--
  }
  for(let i=w;i<N-w;i++){
   map[i*4]=clamp(128+65*(current[i-1]-current[i+1]),0,255)
   map[i*4+1]=clamp(128+65*(current[i-w]-current[i+w]),0,255)
  }
  gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,map)
  gl.uniform1f(lightTime,time%512);gl.drawArrays(gl.TRIANGLES,0,3);g.drawImage(view,0,0,W,H)
 }
 return {stamp,draw,dispose:()=>gl?.getExtension('WEBGL_lose_context')?.loseContext()}
}

// The koi pond is seen straight from above. Keep its lit bed in a texture,
// and composite moving highlights and wave fronts only where fingers touch.
function koiSurface(){
 const bed=document.createElement('canvas'),img=$('#nature')
 bed.width=Math.round(W);bed.height=Math.round(H)
 const c=bed.getContext('2d',{alpha:false})
 let loaded=false
 function draw(){
  if(!loaded){
   if(!img.naturalWidth){backdrop(0);return}
   const w=img.naturalWidth*.5,h=img.naturalHeight*.5
   const sw=min(w,h*W/H)*.98,sh=min(h,w*H/W)*.98
   c.drawImage(img,(w-sw)/2,(h-sh)/2,sw,sh,0,0,W,H)
   c.fillStyle=stops(c.createRadialGradient(W/2,H/2,90,W/2,H/2,hypot(W,H)*.54),
    ['#003d4f0a','#003a4a20','#00192a63'])
   c.fillRect(0,0,W,H)
   loaded=true
  }
  g.drawImage(bed,0,0,W,H)
 }
 return {draw,dispose(){bed.width=bed.height=1}}
}

// Generated by tools/pond-art.html, at two texture pixels per logical unit.
// Only the transforms of the body sections, fins and tail change each frame.
let pondArt
function makePondArt(){
 const sheet=$('#koi'),d=2
 function sprite(x,y,w,h,ox,oy){
  return (left=-ox,top=-oy,width=w,height=h)=>g.drawImage(sheet,x*d,y*d,w*d,h*d,left,top,width,height)
 }
 const fish=Array.from({length:8},(_,index)=>{
  const x=index%2*332,y=floor(index/2)*80
  const tail=sprite(x+166,y,100,70,91,10)
  const fin=sprite(x+270,y,60,53,38,7)
  function section(start,end){return sprite(x+88+start,y,end-start,64,-start,32)}
  return {tail,fin,head:section(-24,76),middle:section(-54,-23),rear:section(-88,-53)}
 })
 return {
  fish,pad:sprite(0,334,142,148,68,68),flower:sprite(148,334,128,128,64,64),
  shadow:sprite(284,334,128,64,64,32),sheen:sprite(284,403,116,24,58,12),
  flash:sprite(410,334,30,50,15,25),wave:sprite(462,323,184,184,92,92)
 }
}

function koi(f,index){
 const art=pondArt.fish[index]
 const phase=f.beat,amp=clamp(f.v/360,.1,1),long=index===0||index===3||index===6
 const flex=x=>{
  const t=(8-x)/95
  return t*t*((13+amp*16)*sin(phase-t*1.95)+f.bank*17)
 }
 const middle=flex(-54),bend=flex(-84),yaw=atan2(flex(-72)-bend,12)
 g.save();g.translate(f.x,f.y);g.rotate(f.a);g.scale(f.size,f.size)
 const lag=sin(phase-3.5)*.38
 for(let side=-1;side<=1;side+=2){
  g.save();g.translate(-81,bend);g.rotate(yaw)
  g.scale((long?1:.675)*(1-.13*lag*side),side*(long?1:.732)*(1+lag*side))
  art.tail();g.restore()
  g.save();g.scale(1,side);g.translate(19,15);g.rotate(.2*sin(phase-.6)+f.bank*side*.17)
  art.fin();g.restore()
 }
 // Shear each short section about its front joint to keep the spine connected.
 const rearSlope=(middle-bend)/30,midSlope=-middle/30
 g.save();g.transform(1,rearSlope,0,1,0,middle+54*rearSlope);art.rear();g.restore()
 g.save();g.transform(1,midSlope,0,1,0,24*midSlope);art.middle();g.restore()
 art.head()
 pondArt.sheen(-45,sin(f.a-.4)*7-12)
 pondArt.flash(-6+sin(time*1.6+f.x*.018+f.y*.027)*25,-25)
 g.restore()
}
function lily(p){
 g.save();g.translate(p.x,p.y);g.rotate(p.a+.035*sin(time+p.x)+p.swing*.26);g.scale(p.r/60,p.r/62)
 pondArt.pad()
 if(p.bloom){
  g.translate(11,5);g.scale(p.bloom,p.bloom);g.rotate(-p.swing*.5);pondArt.flower()
 }
 g.restore()
}

function paperBoat(b){
 const colors=[['#ff9261','#fb372b','#9e0625'],['#ffe683','#fcad17','#c35207'],['#ffc1e4','#ef5297','#9e1f7f'],['#8bfbff','#00bcb4','#044890']]
 let [light,red,shade]=colors[b.variant%colors.length]
 g.save();g.scale(1-.06*b.active,1+b.active*.12)
 path('#fffaf0',-64,4,0,-76,64,4)
 path(linear(0,-13,60,-40,'#ffe2b8','#f5b384'),0,-76,64,4,0,9)
 path(shade,-109,-32,0,-9,109,-32,54,32,-54,32)
 path(linear(-57,-32,-49,37,light,red,shade),-109,-32,54,32,-54,32)
 path(linear(65,-38,35,36,light,red,shade),109,-32,-54,32,54,32)
 path('#ffffff39',-109,-32,-46,25,-54,32)
 g.beginPath();g.moveTo(-109,-32);g.lineTo(0,11);g.lineTo(109,-32);line('#fff6d0',1.8)
 g.beginPath();g.moveTo(-54,32);g.lineTo(0,11);line('#ffdba8ba',1.5)
 g.restore()
}
function yacht(b){
 let stripe=['#d84b20','#127983','#9e406b','#f4bb21'][b.variant%4]
 g.beginPath();g.moveTo(-103,-8);g.bezierCurveTo(-82,1,31,2,105,-15)
 g.quadraticCurveTo(96,6,61,28);g.quadraticCurveTo(-23,36,-78,26);g.closePath()
 fill(linear(0,-12,0,32,'#499cc7','#183f5e','#082347'));line('#ffc274',3)
 g.beginPath();g.moveTo(-92,7);g.quadraticCurveTo(-25,26,90,3);line('#ffe6a1',2)
 g.beginPath();g.moveTo(-8,-4);g.lineTo(-8,-152);line('#865428',5);line('#f2cb92',1.7)
 g.beginPath();g.moveTo(-8,-134);g.lineTo(94,-15);line('#ffefd1d9',1)
 let sway=sin(time*2)*5-b.active*8
 g.beginPath();g.moveTo(-13,-140)
 g.quadraticCurveTo(-42+sway,-56,-95,-19);g.quadraticCurveTo(-53,-6,-13,-11);g.closePath()
 fill(linear(-90,-53,-12,-39,'#f5bc4a','#fff9cf','#ffe08a','#fff2bc'));line('#fff3be',1.4)
 g.save();g.clip()
 g.beginPath();g.moveTo(-85,-57);g.lineTo(5,-47);line(stripe,19)
 g.beginPath();g.moveTo(-95,-23);g.lineTo(5,-14);line(stripe,5)
 for(let i=0;i<6;i++){
  g.beginPath();g.moveTo(-108,-40-i*18);g.quadraticCurveTo(-58,-22-i*18,-13,-23-i*18);line('#8c5e303a',.8)
 }
 g.restore()
 g.beginPath();g.moveTo(-2,-128)
 g.bezierCurveTo(14+sway,-86,41,-62,86,-21)
 g.quadraticCurveTo(48,-11,-2,-11);g.closePath()
 fill(linear(-2,-30,79,-54,'#e2bd87','#fffff2','#f6dbb3'));line('#fff8db',1.5)
 g.beginPath();g.moveTo(0,-15);g.lineTo(0,-105);line('#fff7dc',1)
 let flutter=6*sin(time*5)
 path(stripe,-9,-152,-45,-146+flutter,-9,-135)
 oval(-8,-153,3.4,3.4,'#ffde72')
}
function tugboat(b){
 let body=['#f29e19','#18ac83','#d34243','#116eaf'][b.variant%4]
 // Funnel, horn and glazed cabin.
 box(-52,-94,25,67,4,'#264255');box(-55,-98,31,9,2,'#111e32')
 box(-52,-82,25,10,0,'#f45931')
 box(-29,-39,110,42,7,body);box(-5,-78,69,44,5,'#fff8df')
 for(let i=0;i<3;i++)box(1+i*20,-72,16,27,3,linear(0,-72,0,-45,'#153858','#40a8c6','#bdeff6'))
 box(-11,-83,82,8,3,'#d54420')
 box(21,-94,13,11,4,'#ffce35');oval(27,-92,4,4,'#fff4b0')
 if(b.active>.02)glow(27,-91,22,'#ffbb28ce')
 g.beginPath();g.moveTo(-85,-4);g.lineTo(-85,-34);g.lineTo(-21,-34);line('#ededdb',3)
 for(let i=0;i<3;i++){g.beginPath();g.moveTo(-71+i*19,-34);g.lineTo(-71+i*19,-1);line('#ffedcb',2)}
 g.beginPath();g.moveTo(-101,-10);g.bezierCurveTo(-43,-8,57,-5,103,-24)
 g.quadraticCurveTo(92,19,60,31);g.lineTo(-63,31);g.quadraticCurveTo(-96,26,-101,-10)
 fill(linear(0,-16,0,31,'#ffac61','#e34925','#8e251d'))
 g.beginPath();g.moveTo(-100,-8);g.quadraticCurveTo(46,-1,103,-21);line('#1b334e',11);line('#fae8cc',2)
 for(let x of [-64,-14,38]){
  oval(x,5,14,14,'#233347');oval(x,5,8,8,'#111f28');oval(x,5,6,6,'#b33921')
  g.beginPath();g.arc(x,5,11,3.45,5.65);line('#8da0af',1.7)
 }
 oval(37,-28,15,15,'#fff9e8');oval(37,-28,9,9,body)
 for(let i=0;i<4;i++){
  g.beginPath();g.arc(37,-28,12,i*PI*.5-.2,i*PI*.5+.2);line('#e23424',6)
 }
}
function mallard(b,chick){
 let wing=sin(time*5)*.04+b.active*.46,dy=sin(time*3+b.x*.02)*2
 g.save();g.scale(b.dir,1)
 g.beginPath();g.moveTo(-66,-17)
 g.bezierCurveTo(-42,-5,-45,-29,-1,-29);g.bezierCurveTo(38,-31,68,15,20,23)
 g.quadraticCurveTo(-49,32,-66,-17)
 fill(chick?radial(6,-14,60,'#ffffc1','#ffd451','#ba6827'):linear(0,-36,0,27,'#725440','#ede0bb','#bfac96','#504238'))
 g.save();g.translate(-8,-7);g.rotate(wing)
 oval(-9,0,36,16,chick?linear(0,-15,0,17,'#fdf6af','#efb837','#c66830'):linear(0,-15,0,17,'#b09977','#7b5a3a','#38281d'),.16)
 if(!chick){
  oval(-21,1,21,6,'#eae3cd',.15);oval(-20,1,20,4,'#344798',.15)
  for(let j=0;j<5;j++){
   g.beginPath();g.moveTo(-39+j*5,11);g.quadraticCurveTo(-22+j*4,12,-6+j*4,5);line('#f1e5c456',1)
  }
 }
 g.restore()
 if(!chick){
  oval(27,-10,20,24,linear(0,-38,0,15,'#402615','#9c4326','#592b1f'))
  oval(27,-26,18,8,'#fffbea',.12)
 }
 g.translate(29,-40+dy+b.active*7)
 oval(0,0,24,23,chick?radial(4,-11,35,'#fff698','#ffc335','#d56b11'):radial(10,-14,36,'#57c697','#006257','#09292e'))
 g.beginPath();g.moveTo(16,2);g.quadraticCurveTo(29,7,48,6);g.quadraticCurveTo(42,19,16,12);g.closePath()
 fill(linear(0,4,0,14,'#ffdf7e','#f7971d','#dd5313'))
 oval(30,8,2,1,'#8f4f1f');oval(10,-3,4,4.2,'#151818');oval(11,-4,1.4,1.4,'#fff')
 g.restore()
}
function vessel(b){
 let small=b.type>=3
 g.save();g.translate(b.x,b.y+sin(time*2.4+b.type)*2);g.scale(b.size,b.size)
 // Fold the actual hull silhouette into the water. Broken strips of
 // reflected sky interrupt its outline, without a costly pixel readback.
 let width=small?55:93,shade=['#fa6241','#ffda75','#dc581b','#2e4d4a','#ffcd31']
 function shape(){
  if(b.type===0)paperBoat(b)
  else if(b.type===1)yacht(b)
  else if(b.type===2)tugboat(b)
  else mallard(b,b.type>3)
 }
 let angle=.036*sin(time*2.4+b.type)+clamp(b.u/2600,-.16,.16)+b.roll
 let cut=small?22:30
 g.save()
 g.translate(0,cut);g.rotate(angle)
 g.beginPath()
 for(let i=0;i<20;i++){
  let y=i*4.1
  g.rect(-116,y,232,2.7+1.2*sin(time*3.3+i*3.7))
 }
 g.clip();g.globalAlpha=.26
 g.transform(.96,0,.1*sin(time*2),-.47,1,cut*.47)
 shape()
 g.restore()
 g.save()
 g.translate(0,small?22:30);g.rotate(clamp(b.roll,-.14,.14))
 oval(0,1,width,12,'#03233552')
 for(let j=0;j<12;j++){
  g.globalAlpha=.31-j*.025
  let y=4+j*4.1,shift=sin(time*2+j*6.7)*10,dx=width*(.81-j*.042)
  oval(shift,y,dx,1.6+sin(j*3.55)*1.4,shade[min(4,b.type)])
  oval(-dx+shift,y,dx*.4,1.7,'#e2f7ff93')
 }
 g.globalAlpha=.59
 for(let j=0;j<2;j++){
  let k=(time*.7+j*.5)%1
  g.beginPath();g.ellipse(0,2,width*(1+k*.65),8+20*k,0,.19,PI-.19)
  line('rgba(237,255,255,'+(1-k)+')',1.7)
 }
 g.restore()
 g.rotate(angle)
 shape()
 g.restore()
}

function pond(boats){
 if(!boats&&!pondArt)pondArt=makePondArt()
 const sea=boats?surface(true):koiSurface(),ripples=[],drops=[],food=[],petals=[],smoke=[]
 const pads=[[.057,.168,77,1.12,1],[.16,.068,43,1.8,0],[.042,.336,34,-.8,0],[.94,.89,89,3.9,.85],[.819,.973,57,-1.4,0],[.976,.71,46,2.38,0]]
  .map(([x,y,r,a,bloom])=>({x:x*W,y:y*H,r,a,bloom,swing:0,open:!!bloom}))
 const swimmers=[[.29,.31,1.16,.5],[.74,.27,.82,2.52],[.8,.65,.84,3.7],[.42,.74,1.04,4.3],[.22,.55,.74,1.4],[.49,.49,.92,.1],[.54,.18,.71,-.6],[.6,.83,.75,2.48]]
  .map(([x,y,size,a],i)=>({x:x*W,y:y*H,size,a,v:48,bank:0,beat:i,alert:0,nibble:0}))
 const objects=[[.31,.35,1.06,100],[.73,.66,1.02,102],[.75,.256,.87,98],[.37,.72,.91,62],[.26,.773,.61,40],[.178,.729,.52,36],[.111,.816,.48,32]]
  .map(([x,y,size,r],type)=>({x:x*W,y:y*H,size,r,type,u:0,v:0,roll:0,active:0,dir:1,variant:0,wake:0}))
 let lastPuff=0,lastNibble=0,joined=false,lastMeeting=-2
 const sparkle=Array.from({length:boats?84:45},()=>({x:rand(0,W),y:rand(0,H),r:rand(1,4),phase:rand(0,TAU)}))
 function wave(x,y,k=1,force=true){
  if(boats)sea.stamp(x,y,2.8*k)
  ripples.push({x,y,k,age:0,hits:0,force})
  if(ripples.length>(boats?40:16))ripples.shift()
 }
 function splash(x,y,n=8,power=125){
  for(let j=0;j<n;j++){
   let a=rand(0,TAU),v=power*rand(.3,1)
   drops.push({x,y,u:cos(a)*v,v:sin(a)*v,z:0,dz:rand(56,149),r:rand(1.3,4.6)})
  }
  if(drops.length>100)drops.splice(0,drops.length-100)
 }
 function scatter(x,y,n,leaf=false){
  for(let i=0;i<n;i++){
   let a=rand(0,TAU),v=rand(30,145)
   let color=leaf?pick(['#ffc636','#e97939','#ffd66e']):pick(['#fff9ec','#f9a7be','#fdc2d9'])
   petals.push({x,y,u:cos(a)*v,v:sin(a)*v,a,color,size:rand(.55,1.25),age:0,leaf})
  }
  if(petals.length>38)petals.splice(0,petals.length-38)
 }
 function feed(p){
  if(food.length>18)food.splice(0,3)
  for(let i=0;i<3;i++){
   let a=rand(0,TAU),r=rand(16,46)
   food.push({x:clamp(p.x+r*cos(a),12,W-12),y:clamp(p.y+r*sin(a),12,H-12),age:0})
  }
 }
 function start(p){
  p.next=time+.55;p.dist=0;p.lastWave=time;wave(p.x,p.y)
  splash(p.x,p.y);sfx('water',rand(.81,1.28))
  if(boats){
   let b=objects.find(o=>{
    let top=[77,150,95,63,63,63,63][o.type]*o.size
    return !o.held&&abs(o.x-p.x)<o.r+16&&p.y>o.y-top-12&&p.y<o.y+50*o.size
   })
   if(b){
    b.held=p;p.boat=b;b.roll=.12;b.active=1
    p.ox=b.x-p.x;p.oy=b.y-p.y
    b.variant++
    if(b.type===0)scatter(b.x,b.y,4,true)
    if(b.type===2)lastPuff=time-.5
    if(b.type===3)objects.slice(4).forEach(o=>o.active=1)
   }else if(random()<.45)scatter(p.x,p.y,1,true)
  }else{
   let pad=pads.find(o=>hypot(o.x-p.x,o.y-p.y)<o.r+12)
   if(pad){pad.open=true;pad.swing=1;scatter(pad.x,pad.y,11);p.lily=true}
   else feed(p)
   for(let f of swimmers){
    if(hypot(f.x-p.x,f.y-p.y)<74*f.size){
     f.alert=.29
     f.away=atan2(f.y-p.y,f.x-p.x)
     splash(f.x,f.y,5)
    }
   }
  }
 }
 function move(p,dx,dy){
  p.dist+=hypot(dx,dy)
  if(p.dist>28&&(boats||time-p.lastWave>.068)){
   p.lastWave=time
   wave(p.x,p.y,.43,!p.boat);p.dist=0
   if(boats&&p.boat)splash(p.x,p.y,2,70)
   if(!boats&&p.lily&&random()<.35)scatter(p.x,p.y,1)
  }
 }
 function end(p,cancel){
  if(p.boat){
   let b=p.boat;b.held=null
   if(!cancel&&p.travel<23){
    let sign=b.x>W*.65?-1:1
    b.u+=sign*(b.type===1?370:b.type===2?250:158)
    b.v+=rand(-84,84)
    b.active=1
    if(b.type===1||b.type===2)sfx('swirl',1.4)
   }
  }
  if(!cancel)wave(p.x,p.y,.45,!p.boat)
 }
 function swim(dt){
  let hands=[...fingers.values()]
  for(let i=food.length-1;i>=0;i--){
   let b=food[i];b.age+=dt;b.y-=dt*2
   if(b.age>3)food.splice(i,1)
  }
  for(let [j,f] of swimmers.entries()){
   let p=hands[j%hands.length],a=j*2.4+time*.52,r=j<4?95:176
   let x=p?p.x+r*cos(a):W*(.5+.354*sin(time*.26+j*4.2))
   let y=p?p.y+r*sin(a):H*(.5+.33*cos(time*.33+j*1.83))
   let snoutX=f.x+cos(f.a)*66*f.size,snoutY=f.y+sin(f.a)*66*f.size
   if(time>f.nibble){
    let meal=null,distance=Infinity
    for(let piece of food){
     let d=hypot(snoutX-piece.x,snoutY-piece.y)
     if(d<distance){distance=d;meal=piece}
    }
    if(meal&&distance<34){
     food.splice(food.indexOf(meal),1);wave(snoutX,snoutY,.44,false)
     f.nibble=time+rand(.46,.89)
     if(time>lastNibble+.34){sfx('water',.68);lastNibble=time}
    }else if(meal&&(j%3===0||distance<175||!p&&j%2===0)){
     x=meal.x;y=meal.y
    }
   }
   if(f.alert>0){f.alert-=dt;x=f.x+cos(f.away)*211;y=f.y+sin(f.away)*211}
   x=clamp(x,62,W-62);y=clamp(y,64,H-64)
   for(let b of swimmers){
    if(b===f)continue
    let u=f.x-b.x,v=f.y-b.y,d=hypot(u,v)||1
    let gap=71*(b.size+f.size)
    if(d<gap){
     let weight=(gap-d)*(d<gap*.6?3.1:1.35)
     x+=u/d*weight;y+=v/d*weight
     f.x+=dt*u/d*weight*.42;f.y+=dt*v/d*weight*.42
    }
   }
   let dx=x-f.x,dy=y-f.y,theta=atan2(dy,dx)-f.a
   let fast=p||f.alert>0||food.length,turn=(fast?4.62:2.14)*dt
   theta=atan2(sin(theta),cos(theta))
   f.bank+=(clamp(theta*1.16,-1,1)-f.bank)*(1-exp(-dt*7))
   f.a+=clamp(theta,-turn,turn)
   let desired=min(p?508:f.alert>0?380:food.length?177:65+21*sin(time+j),hypot(dx,dy)*2.3)
   f.v+=(desired*max(.16,cos(theta))-f.v)*(1-exp(-dt*5.4))
   f.x=clamp(f.x+cos(f.a)*f.v*dt,32,W-32);f.y=clamp(f.y+sin(f.a)*f.v*dt,32,H-32)
   f.beat+=dt*(2.8+min(f.v*.027,9))
   g.save()
   g.translate(f.x+13,f.y+32);g.rotate(f.a);g.scale(f.size*1.6,f.size)
   pondArt.shadow()
   g.restore()
  }
  swimmers.forEach(koi)
  for(let b of food){
   g.globalAlpha=clamp(3-b.age,0,1)
   oval(b.x,b.y+5,6,4,'#103b466e')
   oval(b.x,b.y,5.5,5.5,radial(b.x-2,b.y-2,7,'#fffad1','#fdb94b','#a6450c'))
  }
  g.globalAlpha=1
 }
 function drift(dt){
  for(let [i,b] of objects.entries()){
   for(let other of objects){
    if(other===b)continue
    let x=b.x-other.x,y=b.y-other.y,d=hypot(x,y)||1,k=max(0,b.r+other.r-d)*32*dt
    b.u+=x/d*k;b.v+=y/d*k
   }
   if(b.held){
    b.u+=(b.held.x+b.held.ox-b.x)*dt*101;b.v+=(b.held.y+b.held.oy-b.y)*dt*101
   }else if(i>=4){
    // The dabblers trail their mother and each other, even when she is dragged.
    let lead=objects[i-1],x=lead.x-b.x,y=lead.y-b.y,d=hypot(x,y)||1
    let drag=max(0,d-(lead.r+b.r+10))*dt*4.2
    b.u+=x/d*drag;b.v+=y/d*drag
   }else if(i===3){
    b.u+=dt*56*cos(time*.35);b.v+=dt*26*sin(time*.72)
    if(b.x>W-115)b.u-=dt*92
    if(b.x<115)b.u+=dt*92
    if(b.y>H-87)b.v-=dt*48
    if(b.y<100)b.v+=dt*62
   }
   let drag=exp(-dt*(b.held?13:i>=4?3:1.24))
   b.u=clamp(b.u*drag,-840,840);b.v=clamp(b.v*drag,-840,840)
   b.x+=dt*(b.u+6*cos(time+i));b.y+=dt*(b.v+4*sin(time))
   b.roll*=exp(-dt*4);b.active*=exp(-dt*2)
   let top=[95,161,126,80,51,51,51][i]*b.size
   if(b.x<b.r||b.x>W-b.r){b.u*=-.49;b.x=clamp(b.x,b.r,W-b.r)}
   if(b.y<top||b.y>H-46){b.v*=-.49;b.y=clamp(b.y,top,H-46)}
   if(abs(b.u)>12)b.dir=b.u>0?1:-1
   b.wake+=hypot(b.u,b.v)*dt
   if(b.wake>19){
    b.wake=0;sea.stamp(b.x,b.y+20,.38)
    if(hypot(b.u,b.v)>124)splash(b.x,b.y+19,2,59)
   }
  }
  let tug=objects[2]
  if(time-lastPuff>(tug.active>.2 ? .1 : .67)){
   smoke.push({x:tug.x-35,y:tug.y-83,age:0});lastPuff=time
  }
  for(let i=smoke.length-1;i>=0;i--){
   let b=smoke[i];b.age+=dt;b.x-=dt*(26+sin(time*7)*8);b.y-=dt*49
   if(b.age>1.54){smoke.splice(i,1);continue}
   g.globalAlpha=.73*(1-b.age/1.54)
   glow(b.x,b.y,13+b.age*22,'#fffffa')
  }
  g.globalAlpha=1
  objects.slice().sort((a,b)=>a.y-b.y).forEach(vessel)
 }
 function surfaceDetails(dt){
  for(let i=petals.length-1;i>=0;i--){
   let p=petals[i];p.age+=dt
   if(p.age>7){petals.splice(i,1);continue}
   p.x+=dt*(p.u+8*sin(time*.36));p.y+=dt*(p.v+6*cos(time*.55))
   p.u*=exp(-dt*.92);p.v*=exp(-dt*.92);p.a+=dt*(.12+.003*p.u)
   g.save();g.translate(p.x,p.y);g.rotate(p.a);g.scale(p.size,p.size)
   g.globalAlpha=clamp(7-p.age,0,1)
   oval(2,3,13,5,'#05384840')
   g.beginPath();g.moveTo(-13,0);g.quadraticCurveTo(-3,-13,13,0);g.quadraticCurveTo(-1,11,-13,0)
   fill(linear(0,-6,0,6,'#fff3cf',p.color,p.leaf?'#d0661b':'#e381a6'))
   if(p.leaf){g.beginPath();g.moveTo(-17,0);g.lineTo(11,0);line('#98501d98',.9)}
   g.restore()
  }
  for(let i=drops.length-1;i>=0;i--){
   let b=drops[i];b.dz-=dt*610;b.z+=dt*b.dz;b.x+=b.u*dt;b.y+=b.v*dt
   if(b.z<0){drops.splice(i,1);continue}
   oval(b.x,b.y,3,1.7,'#002f4f50')
   oval(b.x,b.y-b.z,b.r,b.r*1.11,'#e3ffff92')
   oval(b.x-1,b.y-b.z-1,b.r*.46,b.r*.46,'#f9ffff')
  }
 }
 // A shared splash when two people bring their fingers together. Require
 // separation before retriggering so resting hands stay quiet.
 function meeting(){
  let a,b,distance=Infinity
  for(let p of fingers.values())for(let q of fingers.values()){
   if(p===q)continue
   let d=hypot(p.x-q.x,p.y-q.y)
   if(d<distance){a=p;b=q;distance=d}
  }
  if(distance>125)joined=false
  if(joined||distance>69||time-lastMeeting<1.15)return
  joined=true;lastMeeting=time
  let x=(a.x+b.x)/2,y=(a.y+b.y)/2
  scatter(x,y,12,boats);splash(x,y,21,248);wave(x,y,1.15)
  sfx('water',1.4)
 }
 function draw(dt){
  if(fingers.size>1)meeting()
  else joined=false
  for(let p of fingers.values())if(time>p.next){
   wave(p.x,p.y,.62,!p.boat);p.next=time+.73
   if(!boats&&!p.lily)feed(p)
  }
  sea.draw(dt)
  for(let b of sparkle){
   let k=max(0,sin(time*1.6+b.phase+b.x))**8
   if(k<.05)continue
   let x=b.x+7*cos(time*.43+b.phase),y=b.y+sin(time+b.x)*4
   g.globalAlpha=k*(boats ? .67 : .39)
   if(boats)oval(x,y,b.r*2.9,1.1,'#fff2bf')
   star(x,y,b.r*1.7,'#ffffdf')
  }
  g.globalAlpha=1
  if(!boats)swim(dt)
  for(let i=ripples.length-1;i>=0;i--){
   let q=ripples[i];q.age+=dt
   const lifetime=boats?1.97:1.38
   if(q.age>lifetime){ripples.splice(i,1);continue}
   let radius=q.age*258
   if(boats&&q.force)objects.forEach((b,j)=>{
    let dx=b.x-q.x,dy=b.y-q.y,d=hypot(dx,dy)
    if(q.hits&(1<<j)||d>radius+b.r*.55)return
    q.hits|=1<<j
    if(b.held)return
    let v=q.k*300*exp(-d/295),a=d>8?atan2(dy,dx):time*4
    b.u+=v*cos(a);b.v+=v*sin(a);b.roll=.125*cos(a)
   })
   if(!boats)pads.forEach((b,j)=>{
    if(q.hits&(1<<j)||hypot(b.x-q.x,b.y-q.y)>radius+b.r)return
    q.hits|=1<<j;b.swing=max(b.swing,q.k*.54)
   })
   if(!boats){
    const r=radius*1.08
    g.globalAlpha=q.k*(1-q.age/lifetime)**2
    if(g.globalAlpha<.032)continue
    pondArt.wave(q.x-r,q.y-r,2*r,2*r)
    continue
   }
   for(let j=0;j<3;j++){
    let r=radius-j*19;if(r<2)continue
    let strength=q.k*(1-q.age/1.97)**2
    g.globalAlpha=strength*(j ? .33 : .54)
    g.beginPath();g.arc(q.x,q.y,r,0,TAU);line(j===1?'#0038488c':'#e5ffff',j===0?2.4:1.5)
    g.beginPath();g.arc(q.x,q.y,r+1.6,3.52,4.9);line('#fffcec',2.8)
    g.beginPath();g.arc(q.x,q.y,r+1.6,.4,1.92);line('#effff8',2.2)
   }
  }
  g.globalAlpha=1
  if(boats)drift(dt)
  else for(let p of pads){
   p.swing*=exp(-dt*2.1)
   if(p.open)p.bloom=min(1,p.bloom+dt*1.3)
   lily(p)
  }
  surfaceDetails(dt)
 }
 if(!boats){scatter(W*.08,H*.2,5);scatter(W*.93,H*.87,6)}
 else{scatter(W*.06,H*.49,3,true);scatter(W*.48,H*.9,2,true)}
 return {start,move,end,draw,dispose:sea.dispose}
}
