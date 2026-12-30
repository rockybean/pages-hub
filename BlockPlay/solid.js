// Rounded wooden solids in model units. Local +Z points towards the front face.
const Solids=(()=>{
  const {PI, sin, cos, atan2, min, max}=Math
  const cache=new Map()
  function outline(key,w,h,r){
    const W=w/2-r,H=h/2-r
    if(key==='cyl')return Array.from({length:56},(_,i)=>{
      const a=i*PI/28
      return [W*cos(a),W*sin(a),cos(a),sin(a)]
    })
    let corners=[[-W,-H],[W,-H],[W,H],[-W,H]]
    if(key==='roof'){
      const peak=h/2-r*Math.SQRT2
      corners=[[-(peak+H),-H],[peak+H,-H],[0,peak]]
    }
    if(key==='arch'){
      const cut=.66+r, end=Math.asin(r/cut)
      const arc=Array.from({length:33},(_,i)=>{
        const a=PI-end-i*(PI-2*end)/32
        return [cut*cos(a),cut*sin(a)-h/2]
      })
      corners.splice(1,0,...arc)
    }
    // Sweep a small circular fillet around each convex corner.
    const contour=[]
    const angle=([x,y],[u,v])=>atan2(x-u,v-y)
    corners.forEach(([x,y],i)=>{
      const a=angle(corners[(i+corners.length-1)%corners.length],[x,y])
      let b=angle([x,y],corners[(i+1)%corners.length])
      if(b-a < -PI)b+=2*PI
      if(b-a > PI)b-=2*PI
      if(b<a)contour.push([x,y,cos((a+b)/2),sin((a+b)/2)])
      else for(let j=0;j<=5;j++){
        const t=a+(b-a)*j/5
        contour.push([x,y,cos(t),sin(t)])
      }
    })
    return contour
  }
  function cap(points){
    // Ear clipping keeps the opening of the concave arch clear.
    const p=points.filter(([x,y],i)=>!i||x!==points[i-1][0]||y!==points[i-1][1])
    const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
    const result=[]
    while(p.length>2){
      const i=p.findIndex((b,j)=>{
        const a=p[(j+p.length-1)%p.length], c=p[(j+1)%p.length]
        return cross(a,b,c)>1e-8&&!p.some(q=>q!==a&&q!==b&&q!==c&&
          cross(a,b,q)>=-1e-8&&cross(b,c,q)>=-1e-8&&cross(c,a,q)>=-1e-8)
      })
      if(i<0)throw Error('Invalid block outline')
      result.push(p[(i+p.length-1)%p.length],p[i],p[(i+1)%p.length])
      p.splice(i,1)
    }
    return result
  }
  function geometry(key){
    if(cache.has(key))return cache.get(key)
    const [,w,h]=shapes[key],r=.05
    const pts=outline(key,w,h,r), face=cap(pts), verts=[]
    for(const side of [1,-1]){
      for(const [x,y] of face)verts.push(x,y,side*.5,0,0,side)
    }
    let prev
    for(const side of [-1,1]){
      for(let j=0;j<=4;j++){
        const t=side*(side===1?j:4-j)*PI/8
        const ring=pts.map(([x,y,nx,ny])=>[
          x+r*nx*cos(t),y+r*ny*cos(t),side*(.5-r)+r*sin(t),
          nx*cos(t),ny*cos(t),sin(t)
        ])
        if(prev)ring.forEach((v,i)=>{
          const k=(i+1)%ring.length
          verts.push(...prev[i],...prev[k],...v,...prev[k],...ring[k],...v)
        })
        prev=ring
      }
    }
    const data=new Float32Array(verts)
    cache.set(key,data)
    return data
  }

  // Transform a horizontal layout to the floor. The cylinders always stand upright.
  function blocks(model,n){
    return model.steps.slice(0,n).map(([key,color,x,base,,,,turn,z=0],i)=>{
      const [,width,height]=shapes[key]
      const w=turn?height:width,h=turn?width:height
      const flat=model.flat
      const center=flat?[x,.5,-base-h/2]:[x,base+h/2,z]
      const dimensions=flat?[w,1,h]:[w,h,1]
      const rgb=palette[color].match(/../g).map(hex=>parseInt(hex,16)/255)
      return {key,center,dimensions,rgb,rotate:!!turn,floor:!!flat||key==='cyl',seed:i*.71}
    })
  }
  function orient(x,y,z,b){
    if(b.rotate)[x,y]=[-y,x]
    return b.floor?[x,z,-y]:[x,y,z]
  }
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
  // Trace the marker's sight line towards the viewer. A hidden block should
  // never have its marker painted over another piece on the reverse side.
  function occluded(items,point,eye){
    return items.some((b,i)=>{
      if(i===items.length-1)return false
      const origin=point.map((v,k)=>v-b.center[k])
      let near=0,far=Infinity
      function clip(start,dir,limit){
        if(Math.abs(dir)<1e-7)return start<limit
        const t=(limit-start)/dir
        if(dir>0)far=min(far,t)
        else near=max(near,t)
        return near<far
      }
      for(let k=0;k<3;k++){
        const r=b.dimensions[k]/2
        if(!clip(origin[k],eye[k],r)||!clip(-origin[k],-eye[k],r))return false
      }
      if(b.key==='roof'){
        const y=b.floor?-origin[2]:origin[1],dy=b.floor?-eye[2]:eye[1]
        return clip(y+origin[0],dy+eye[0],.5)&&clip(y-origin[0],dy-eye[0],.5)
      }
      if(b.key==='arch'){
        const radius=t=>Math.hypot(origin[0]+eye[0]*t,origin[1]+eye[1]*t+.5)
        return max(radius(near),radius(far))>.66
      }
      if(b.key==='cyl'){
        const speed=eye[0]*eye[0]+eye[2]*eye[2]
        const t=speed<1e-8?near:max(near,min(far,-(origin[0]*eye[0]+origin[2]*eye[2])/speed))
        return Math.hypot(origin[0]+eye[0]*t,origin[2]+eye[2]*t)<.5
      }
      return true
    })
  }
  function camera(items,yaw,pitch,zoom,dx,dy,w,h){
    const right=[cos(yaw),0,-sin(yaw)]
    const up=[-sin(yaw)*sin(pitch),cos(pitch),-cos(yaw)*sin(pitch)]
    const eye=[sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch)]
    const extent=(b,axis)=>b.dimensions.reduce((v,d,i)=>v+Math.abs(axis[i])*d/2,0)
    function limits(axis){
      return [min(...items.map(b=>dot(b.center,axis)-extent(b,axis))),
              max(...items.map(b=>dot(b.center,axis)+extent(b,axis)))]
    }
    const [l,r]=limits(right),[d,t]=limits(up)
    const scale=zoom*min(w*.86/max(r-l,2.7),h*.81/max(t-d,2.45))
    const ox=w*(.5+dx)-scale*(l+r)/2,oy=h*(.5+dy)+scale*(t+d)/2
    function project(p){return [ox+scale*dot(p,right),oy-scale*dot(p,up),dot(p,eye)]}
    return {right,up,eye,scale,ox,oy,w,h,project}
  }

  function gpu(canvas){
    const gl=canvas.getContext('webgl',{antialias:true,alpha:true,preserveDrawingBuffer:true})
    if(!gl)return null
    const program=gl.createProgram()
    function attach(type,source){
      const shader=gl.createShader(type)
      gl.shaderSource(shader,source)
      gl.compileShader(shader)
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
      gl.attachShader(program,shader)
      gl.deleteShader(shader)
    }
    attach(gl.VERTEX_SHADER,`
      attribute vec3 position, normal;
      uniform vec3 right,up,eye,center;
      uniform vec4 viewport;
      uniform vec2 rotation;
      varying vec3 n,p;
      vec3 orient(vec3 a){
        if(rotation.x>0.5)a.xy=vec2(-a.y,a.x);
        if(rotation.y>0.5)a.yz=vec2(a.z,-a.y);
        return a;
      }
      void main(){
        vec3 pos=orient(position)+center;
        p=position;
        n=orient(normal);
        vec2 xy=vec2(dot(pos,right),dot(pos,up))*viewport.xy+viewport.zw;
        gl_Position=vec4(xy,-dot(pos,eye)/64.0,1.);
      }`)
    attach(gl.FRAGMENT_SHADER,`
      precision highp float;
      varying vec3 n,p;
      uniform vec3 color,eye,right,up;
      uniform float seed;
      void main(){
        vec3 N=normalize(n);
        vec3 key=normalize(vec3(-.42,.86,.53)-.24*right+.14*eye);
        float diff=max(dot(N,key),0.);
        float spec=pow(max(dot(N,normalize(key+eye*1.25)),0.),26.);
        float x=p.x+.35*p.z+seed;
        float g=(p.y+.51*p.z)*68.+seed+sin(x*3.+p.y*5.)*.75+.33*sin(x*8.+p.z*3.);
        float grain=.013*sin(g*3.1)+.012*sin(g*1.31)+.008*sin(g*7.+x*2.);
        float light=.78+.37*diff+.042*N.y+.06*max(dot(N,eye),0.)+grain;
        vec3 rgb=color*light+vec3(.036,.027,.02)+.13*spec;
        gl_FragColor=vec4(rgb,1.);
      }`)
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
    const uniform=name=>gl.getUniformLocation(program,name)
    const locations=Object.fromEntries(['right','up','eye','viewport','center','color','rotation','seed'].map(k=>[k,uniform(k)]))
    const pos=gl.getAttribLocation(program,'position'),normal=gl.getAttribLocation(program,'normal')
    const buffers=new Map()
    gl.useProgram(program)
    gl.enable(gl.DEPTH_TEST)
    gl.enableVertexAttribArray(pos)
    gl.enableVertexAttribArray(normal)
    return (items,cam)=>{
      gl.viewport(0,0,canvas.width,canvas.height)
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      for(const k of ['right','up','eye'])gl.uniform3fv(locations[k],cam[k])
      const {scale,w,h,ox,oy}=cam
      gl.uniform4f(locations.viewport,2*scale/w,2*scale/h,2*ox/w-1,1-2*oy/h)
      for(const b of items){
        const verts=geometry(b.key)
        if(!buffers.has(b.key)){
          const buffer=gl.createBuffer()
          gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
          gl.bufferData(gl.ARRAY_BUFFER,verts,gl.STATIC_DRAW)
          buffers.set(b.key,buffer)
        }
        gl.bindBuffer(gl.ARRAY_BUFFER,buffers.get(b.key))
        gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0)
        gl.vertexAttribPointer(normal,3,gl.FLOAT,false,24,12)
        gl.uniform3fv(locations.center,b.center)
        gl.uniform3fv(locations.color,b.rgb)
        gl.uniform2f(locations.rotation,+b.rotate,+b.floor)
        gl.uniform1f(locations.seed,b.seed)
        gl.drawArrays(gl.TRIANGLES,0,verts.length/6)
      }
    }
  }

  // Depth-buffered fallback for webviews that disable WebGL on local files.
  function software(canvas){
    const ctx=canvas.getContext('2d')
    return (items,cam)=>{
      const w=canvas.width,h=canvas.height,s=w/cam.w
      const image=ctx.createImageData(w,h),depth=new Float32Array(w*h).fill(-Infinity)
      const data=image.data
      for(const b of items){
        const mesh=geometry(b.key)
        function vertex(i){
          const [x,y,z]=orient(mesh[i],mesh[i+1],mesh[i+2],b)
          const [a,c,d]=cam.project([x+b.center[0],y+b.center[1],z+b.center[2]])
          const n=orient(mesh[i+3],mesh[i+4],mesh[i+5],b)
          const light=.8+.4*max(0,dot(n,[-.4,.8,.5]))+.08*max(0,dot(n,cam.eye))
          return [a*s,c*s,d,light]
        }
        for(let i=0;i<mesh.length;i+=18){
          const A=vertex(i),B=vertex(i+6),C=vertex(i+12)
          const ax=A[0],ay=A[1],bx=B[0]-ax,by=B[1]-ay,cx=C[0]-ax,cy=C[1]-ay
          const det=bx*cy-by*cx
          if(Math.abs(det)<.001)continue
          const left=max(0,Math.floor(min(ax,B[0],C[0]))),right=min(w-1,max(ax,B[0],C[0]))
          const top=max(0,Math.floor(min(ay,B[1],C[1]))),bottom=min(h-1,max(ay,B[1],C[1]))
          for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
            const u=((x-ax)*cy-(y-ay)*cx)/det,v=(bx*(y-ay)-by*(x-ax))/det
            if(u<-.00001||v<-.00001||u+v>1.00001)continue
            const t=1-u-v,z=t*A[2]+u*B[2]+v*C[2],q=y*w+x
            if(depth[q]>=z)continue
            depth[q]=z
            const light=(t*A[3]+u*B[3]+v*C[3])*255
            for(let j=0;j<3;j++)data[4*q+j]=b.rgb[j]*light+7
            data[4*q+3]=255
          }
        }
      }
      ctx.putImageData(image,0,0)
    }
  }
  return {blocks,camera,gpu,software,occluded}
})()
