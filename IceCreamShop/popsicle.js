(() => {
  'use strict';

  const fruitNames = ['草莓', '奇异果', '蓝莓', '橙子', '香蕉', '西瓜'];
  const juiceNames = ['草莓', '芒果', '蓝莓', '椰奶'];
  const liquidColors = [
    ['#ffc1c6', '#ff6079', '#d72562'],
    ['#ffe492', '#ffa81c', '#eb610b'],
    ['#ead4ff', '#bb82ed', '#7745c0'],
    ['#fffdf6', '#fff2d0', '#e9c59a']
  ];
  const fruitSize = [99, 99, 69, 107, 88, 102];
  const flavors = [
    ['草莓甜心', '芒果晚霞', '莓莓彩云', '草莓奶雪'],
    ['芒果晚霞', '金色芒果', '星空芒果', '芒果椰椰'],
    ['莓莓彩云', '星空芒果', '蓝莓精灵', '紫云椰椰'],
    ['草莓奶雪', '芒果椰椰', '紫云椰椰', '椰奶雪花']
  ];

  const designs = [
    {
      name: '爱心', color: ['#ffafd0', '#ff6490', '#c62b65'], base: 380, mid: 192,
      shape: 'M240 100 C124 -24 2 112 76 223 Q111 278 220 373 Q240 392 260 373 Q369 278 404 223 C478 112 356 -24 240 100Z'
    },
    {
      name: '小熊', color: ['#ffe7a1', '#ffb426', '#d26b1c'], base: 375, mid: 222,
      shape: 'M136 172 C60 148 83 44 152 53 Q194 56 204 96 Q240 90 276 96 Q286 56 328 53 C397 44 420 148 344 172 C413 268 383 375 240 375 C97 375 67 268 136 172Z'
    },
    {
      name: '星星', color: ['#b6fff1', '#41d6c8', '#137a90'], base: 332, mid: 224,
      shape: 'M214 64 Q240 15 266 64 L315 145 L400 157 Q465 166 418 211 L352 269 L367 353 Q380 414 323 383 L240 339 L157 383 Q100 414 113 353 L128 269 L62 211 Q15 166 80 157 L165 145Z'
    },
    {
      name: '经典', color: ['#e7caff', '#bd89fa', '#834fb2'], base: 390, mid: 220,
      shape: 'M110 169 C110 -4 370 -4 370 169 L370 325 Q370 390 311 390 L169 390 Q110 390 110 325Z'
    }
  ];

  const clamp = (n, min=0, max=1) => Math.max(min, Math.min(max,n));
  const lerp = (a,b,t) => a + (b-a)*t;
  const easeOut = t => 1 - (1-t)**3;
  const tau = Math.PI*2;

  function makeElement(tag, className, text) {
    const element = document.createElement(tag);
    element.className = className;
    if (text != null) element.textContent = text;
    return element;
  }

  function gradient(ctx, x, y, dx, dy, colors) {
    const g = ctx.createLinearGradient(x,y,dx,dy);
    colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));
    return g;
  }

  function circle(ctx,x,y,r,color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x,y,r,0,tau);
    ctx.fill();
  }

  function drawStick(ctx) {
    const path = new Path2D('M210 288 Q210 267 240 267 Q270 267 270 288 L270 522 C270 562 210 562 210 522 Z');
    ctx.save();
    ctx.fillStyle = gradient(ctx,210,300,270,300,['#bd6b30','#ffdfa2','#ffd289','#ffc575','#dd8e47']);
    ctx.strokeStyle = '#bc6629';
    ctx.lineWidth = 4;
    ctx.stroke(path);
    ctx.fill(path);
    ctx.clip(path);
    for (let i=0; i<17; i++) {
      ctx.beginPath();
      ctx.moveTo(210+i*4,330);
      ctx.bezierCurveTo(202+i*4,430,221+i*4,470,211+i*4,544);
      ctx.strokeStyle=i%2 ? '#a1572d38' : '#fffcd542';
      ctx.lineWidth=1+(i%3)*.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  function stroke(ctx,path,width,color) {
    ctx.strokeStyle=color;
    ctx.lineWidth=width;
    ctx.lineJoin='round';
    ctx.lineCap='round';
    ctx.stroke(path);
  }

  // The mold is an empty silicone well. It shares the precise outline of the frozen treat.
  function mold(ctx, design) {
    const [light,base,dark]=design.color, path=design.path;
    ctx.save();
    ctx.translate(0,12);
    stroke(ctx,path,56,dark);
    ctx.fillStyle=dark;
    ctx.fill(path);
    ctx.translate(0,-12);
    stroke(ctx,path,54,gradient(ctx,100,80,365,390,[light,base,dark]));
    stroke(ctx,path,44,gradient(ctx,128,70,345,330,['#ffffffb8',light,base]));
    stroke(ctx,path,30,base);
    stroke(ctx,path,14,dark);
    ctx.fillStyle=gradient(ctx,201,52,230,370,[base,light,'#fffcf4']);
    ctx.fill(path);
    ctx.clip(path);
    ctx.translate(0,7);
    stroke(ctx,path,35,dark+'3f');
    stroke(ctx,path,21,dark+'36');
    stroke(ctx,path,9,dark+'80');
    ctx.restore();
  }

  function shapeHint(ctx,design,index) {
    ctx.save();
    ctx.translate(240,design.mid+12);
    ctx.lineCap='round';
    ctx.lineWidth=7;
    ctx.strokeStyle=design.color[2];
    ctx.globalAlpha=.74;
    if(index===1){
      ctx.fillStyle='#fffcf5';
      ctx.beginPath();
      ctx.ellipse(0,21,46,34,0,0,tau);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0,8,16,10,0,0,tau);
      ctx.fillStyle='#93502f';
      ctx.fill();
    }
    for(const s of [-1,1]){
      circle(ctx,52*s,-12,11,design.color[2]);
      circle(ctx,52*s-2,-16,3,'white');
      ctx.fillStyle='#ff717d99';
      ctx.beginPath();
      ctx.ellipse(67*s,10,16,9,0,0,tau);
      ctx.fill();
    }
    ctx.beginPath();
    if(index===1) {
      ctx.moveTo(-20,23);
      ctx.quadraticCurveTo(-9,32,0,17);
      ctx.quadraticCurveTo(10,32,20,23);
    }else{
      ctx.moveTo(-19,6);
      ctx.quadraticCurveTo(0,27,19,6);
    }
    ctx.stroke();
    ctx.restore();
  }

  function wave(top,time,amplitude) {
    const path=new Path2D();
    path.moveTo(0,440);
    for(let x=0;x<=480;x+=4) {
      const ripple = Math.sin(x*.02+time*.012)+.5*Math.cos(x*.048-time*.018);
      path.lineTo(x,top+amplitude*ripple);
    }
    path.lineTo(480,440);
    path.closePath();
    return path;
  }

  function sparkle(ctx,x,y,r,color) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(r,r);
    ctx.fillStyle=color;
    ctx.beginPath();
    ctx.moveTo(0,-1);
    ctx.quadraticCurveTo(.1,-.1,.76,0);
    ctx.quadraticCurveTo(.1,.1,0,1);
    ctx.quadraticCurveTo(-.1,.1,-.76,0);
    ctx.quadraticCurveTo(-.1,-.1,0,-1);
    ctx.fill();
    ctx.restore();
  }

  function cutBites(ctx, amount) {
    if(!amount)return;
    ctx.save();
    ctx.globalCompositeOperation='destination-out';
    // Crisp scalloped bite marks advance from opposite corners towards the stick.
    const biteEnd=[0,140,267,405][amount];
    for(let i=-1;i<=12;i++){
      const x=i*42;
      const y=biteEnd+(amount===3?0:(x-240)*(amount===1?-.32:.3));
      ctx.fillRect(x,0,44,y-13);
      circle(ctx,x+21,y-18,29,'black');
    }
    ctx.restore();
  }

  function mount(root,api) {
    const scene=makeElement('div','pop-scene');
    root.append(scene);
    const shapes=designs.map(d=>({...d,path:new Path2D(d.shape)}));
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timers=new Set();
    const frames=new Set();
    let disposed=false;
    let pointer=null;
    let stage='shape',shape=0,juice=[],pieces=[],frost=0,bites=0;
    let history=[],busy=false,finished=false;
    let turn=0,board,ctx;
    let activePour=null,nextPour=null;
    const images={};

    function later(ms,fn){
      const t=setTimeout(()=>{timers.delete(t);if(!disposed)fn()},ms);
      timers.add(t);
      return t;
    }
    function cancelLater(t){clearTimeout(t);timers.delete(t)}
    function frame(fn){
      const f=requestAnimationFrame(t=>{frames.delete(f);if(!disposed)fn(t)});
      frames.add(f);
      return f;
    }
    function tween(duration,draw,done){
      const start=performance.now();
      const tick=now=>{
        const t=clamp((now-start)/duration);
        draw(t);
        if(t<1)frame(tick);
        else if(done)done();
      };
      frame(tick);
    }

    const tone=(from=610,to=930,dur=.13,volume=.064,type='sine')=>api.sound(from,to,dur,volume,type);
    const panel=makeElement('div','pop-sky');
    const sign=makeElement('div','pop-sign');
    const chef=makeElement('button','pop-chef');
    const chefImg=makeElement('img','pop-buddy');
    const bubble=makeElement('button','pop-bubble');
    const table=makeElement('div','pop-table');
    const effects=makeElement('div','pop-effects');
    const fetchPicture=key=>{
      const img=new Image();
      img.src=api.asset('pop_'+key);
      img.alt='';
      images[key]=img;
      return img.decode?.().catch(()=>{});
    };
    const downloads=[];
    for (let i=0;i<6;i++){
      downloads.push(fetchPicture('fruit'+i),fetchPicture('chef'+i));
      if(i<4)downloads.push(fetchPicture('jug'+i));
    }
    const loaded=Promise.all(downloads);
    scene.style.setProperty('--pop-shop','url("'+api.asset('pop_bg')+'")');
    chefImg.alt='小海豹';
    chef.append(chefImg);
    chef.type='button';
    chef.setAttribute('aria-label','听小海豹说');
    bubble.type='button';
    bubble.setAttribute('aria-live','polite');
    panel.append(chef,bubble);
    scene.append(sign,panel,table,effects);
    let hint='',lastChef=0,restoreChef;
    function pose(n){
      lastChef=n;
      chefImg.src=images['chef'+n].src;
      chef.classList.toggle('pop-cold',n===3);
    }
    function smile(n=1,duration=780){
      cancelLater(restoreChef);
      const current=turn;
      pose(n);
      animate(chefImg,[{transform:'translateY(0)'},{transform:'translateY(-8%) rotate(-4deg)'},{transform:'translateY(0)'}],340);
      restoreChef=later(duration,()=>{if(current===turn)pose(stage==='freeze'?3:stage==='ready'?4:stage==='done'?5:0)});
    }
    function instruct(short,long,cue){
      if(hint===long&&bubble.textContent===short)return;
      hint=long;
      bubble.textContent=short;
      bubble.setAttribute('aria-label',long);
      api.hint(long,cue);
    }
    chef.onclick=bubble.onclick=()=>{
      if(!busy)smile(lastChef===0?1:4);
      tone(550,940);
      api.repeat();
    };
    function animate(target,frames,duration,options={}){
      if(reduced||!target.animate)return;
      return target.animate(frames,{duration,easing:'ease-out',...options});
    }
    function pop(target){
      animate(target,[{transform:'scale(.95)'},{transform:'scale(1.045)'},{transform:'scale(1)'}],240);
    }
    function image(key){
      const img=images[key].cloneNode();
      img.draggable=false;
      return img;
    }
    function button(label,classes,fn){
      const b=makeElement('button',classes);
      b.type='button';
      b.setAttribute('aria-label',label);
      b.onclick=fn;
      return b;
    }
    function cta(label,fn,secondary=false){
      const result=button(label,secondary?'pop-cta pop-small':'pop-cta',fn);
      result.textContent=label;
      return result;
    }
    function makeCanvas(className,scale=1){
      const c=makeElement('canvas',className);
      c.width=480*scale;
      c.height=600*scale;
      c.getContext('2d').scale(scale,scale);
      return c;
    }

    const hitCanvas=document.createElement('canvas');
    const hit=hitCanvas.getContext('2d');
    const inside=(x,y)=>hit.isPointInPath(shapes[shape].path,x,y);
    function settle(x,y,size){
      const mid=shapes[shape].mid;
      for(let step=0;step<=20;step++){
        let ix=lerp(x,240,step/20),iy=lerp(y,mid,step/20);
        let fits=true;
        for(let i=0;i<12;i++){
          const a=i*tau/12;
          if(!inside(ix+size*.4*Math.cos(a),iy+size*.4*Math.sin(a))){fits=false;break}
        }
        if(fits)return {x:ix,y:iy};
      }
      return {x:240,y:mid};
    }
    function slot(size){
      const mid=shapes[shape].mid;
      const options=[[185,mid-40],[299,mid-42],[235,mid+60],[240,mid-85],[172,mid+33],[304,mid+42],[240,mid]];
      let best=settle(...options[0],size),score=-Infinity;
      if(!pieces.length)return best;
      for(let y=80;y<385;y+=19){
        for(let x=86;x<405;x+=20)if(inside(x,y))options.push([x,y]);
      }
      for(const candidate of options){
        const pos=settle(...candidate,size);
        const free=Math.min(...pieces.map(p=>Math.hypot(pos.x-p.x,pos.y-p.y)-(size+p.size)*.45));
        const weight=Math.min(free,8)-.04*Math.hypot(pos.x-240,pos.y-mid);
        if(weight>score){score=weight;best=pos}
      }
      return best;
    }

    function surface(level){
      if(level<=0)return 437;
      const {mid,base}=shapes[shape];
      return level<=1?lerp(base+33,mid,level):lerp(mid,18,level-1);
    }
    function safeDraw(context,img,x,y,w,h){
      if(img.complete&&img.naturalWidth)context.drawImage(img,x,y,w,h);
    }
    function drawLiquid(context,time){
      const current=activePour;
      const total=juice.length+(current?.t||0);
      const top=surface(total);
      const active=current?Math.sin(Math.PI*current.t):0;
      const first=juice[0]??current?.id;
      const second=juice[1]??(juice.length===1?current?.id:undefined);
      if(total>0){
        const outline=wave(top,time,8*active);
        const [a,b,c]=liquidColors[first];
        context.fillStyle=gradient(context,32,160,370,380,[a,b,b,c]);
        context.fill(outline);
        if(second!==undefined&&total>1&&first!==second){
          const [a2,b2,c2]=liquidColors[second];
          context.save();
          context.clip(outline);
          context.fillStyle=gradient(context,130,16,370,235,[a2,b2,b2,c2]);
          const seam=wave(surface(1),0,5);
          const upper=new Path2D();
          upper.rect(0,0,480,437);
          upper.addPath(seam);
          context.fill(upper,'evenodd');
          stroke(context,seam,5,'#fff5');
          context.restore();
        }
        stroke(context,outline,7,'#ffffffaa');
      }
      for(const piece of pieces){
        if(pointer?.dragged===piece&&pointer.moved)continue;
        context.save();
        const rise=active*Math.min(1,Math.max(0,(piece.y-top)/75));
        context.translate(piece.x+Math.sin(time*.006+piece.y)*rise*5,piece.y-rise*8);
        context.rotate(piece.angle+.1*rise);
        context.shadowColor='#6634195c';
        context.shadowOffsetY=5;
        context.shadowBlur=7;
        const radius=piece.size*(piece.grow??1)/2;
        safeDraw(context,images['fruit'+piece.id],-radius,-radius,radius*2,radius*2);
        context.restore();
      }
      if(total>0){
        context.save();
        context.clip(wave(top,time,8*active));
        context.fillStyle=gradient(context,80,0,408,350,['#fffffb35','#fff0','#fff8ed18']);
        context.fillRect(0,0,480,440);
        for(let i=0;i<35;i++){
          const x=61+(i*123)%374;
          const y=30+(i*53)%358-active*16;
          const r=1.8+(i*17)%5;
          circle(context,x,y,r,'#ffffff45');
          circle(context,x-r*.24,y-r*.32,r*.4,'#ffffffe0');
        }
        context.restore();
      }
    }
    function iceGlaze(context,path){
      context.save();
      context.globalAlpha=frost;
      const blur=gradient(context,75,55,382,405,['#fff8','#fff2','#fff1','#aef1ff38']);
      context.fillStyle=blur;
      context.fill(path);
      stroke(context,path,38,'#4f326517');
      stroke(context,path,25,'#43216819');
      stroke(context,path,13,'#72317337');
      context.translate(6,11);
      stroke(context,path,12,'#fff6');
      context.translate(-6,-11);
      context.beginPath();
      context.moveTo(35,179);
      context.lineTo(328,16);
      context.lineTo(369,57);
      context.lineTo(56,243);
      context.fillStyle='#ffffff2c';
      context.fill();
      for(let i=0;i<650;i++) {
        const x=47+(i*2783.57)%385,y=31+(i*i*91.79)%380;
        circle(context,x,y,.37+(i*.65)%1.4,'#fff8');
      }
      sparkle(context,195,147,13,'#fffffe');
      sparkle(context,182,162,6,'#fffffbcc');
      sparkle(context,296,269,11,'#fff9');
      context.restore();
    }
    function paintPop(context,{preview=false,floating=false,time=performance.now(),lift=0,scale=1,angle=0}={}){
      const design=shapes[shape];
      const path=design.path;
      context.save();
      context.clearRect(0,0,480,600);
      if(!floating){
        drawStick(context);
        mold(context,design);
      }
      if(preview){
        shapeHint(context,design,shape);
        context.restore();
        return;
      }
      if(lift||floating){
        context.translate(240,300-lift);
        context.rotate(angle);
        context.scale(scale,scale);
        context.translate(-240,-300);
        drawStick(context);
        context.save();
        context.translate(0,13);
        context.fillStyle=liquidColors[juice[0]][2];
        context.fill(path);
        context.restore();
        context.fillStyle='#fff8f1';
        context.fill(path);
      }
      context.save();
      context.clip(path);
      drawLiquid(context,time);
      if(frost>0)iceGlaze(context,path);
      context.restore();
      if(floating||lift)stroke(context,path,4,'#ffffffe0');
      if(floating)cutBites(context,bites);
      context.restore();
    }
    function repaint(){
      if(ctx)paintPop(ctx,{floating:finished});
    }

    function boardRect(){
      const rect=board.getBoundingClientRect();
      const scale=Math.min(rect.width/480,rect.height/600);
      return {scale,left:rect.left+(rect.width-480*scale)/2,top:rect.top+(rect.height-600*scale)/2};
    }
    function local(x,y){
      const rect=boardRect();
      return {x:(x-rect.left)/rect.scale,y:(y-rect.top)/rect.scale};
    }
    function global(x,y){
      const rect=boardRect();
      return {x:rect.left+x*rect.scale,y:rect.top+y*rect.scale};
    }
    function characterSpot(){
      const r=chef.getBoundingClientRect();
      return {x:r.left+r.width*.5,y:r.top+r.height*.57};
    }

    function burst(center,kind='spark',count=10){
      if(reduced||disposed)return;
      const size=Math.min(window.innerWidth,window.innerHeight);
      const frameBox=scene.getBoundingClientRect();
      for(let i=0;i<count;i++){
        const dot=makeElement('i','pop-particle pop-'+kind);
        if(kind==='snow')dot.textContent='❄︎';
        if(kind==='heart')dot.textContent='♥︎';
        const x=center.x-frameBox.left,y=center.y-frameBox.top;
        Object.assign(dot.style,{
          left:x+'px',top:y+'px',
          color:['#fff8d9','#f7b427','#ff6c94','#52ccdf','#fffcf5'][i%5],
          fontSize:(.02+Math.random()*.022)*size+'px'
        });
        const a=i*tau/count;
        const r=size*(.06+Math.random()*.13);
        effects.append(dot);
        const xx=Math.cos(a)*r,yy=Math.sin(a)*r;
        const motion=animate(dot,[
          {transform:'translate(-50%,-50%) scale(0)',opacity:0},
          {transform:'translate('+xx*.7+'px,'+(yy*.7-size*.05)+'px) scale(1.05) rotate(120deg)',opacity:1,offset:.5},
          {transform:'translate('+xx+'px,'+(yy+size*.06)+'px) scale(.55) rotate(180deg)',opacity:0}
        ],520+Math.random()*190);
        if(motion)motion.onfinish=()=>dot.remove();
        else dot.remove();
      }
    }

    function setStage(name){
      endPointer();
      turn++;
      stage=name;
      scene.dataset.stage=name;
      board=null;
      ctx=null;
      busy=false;
      activePour=null;
      nextPour=null;
      table.replaceChildren();
      sign.replaceChildren();
      if(name==='shape'){
        const text=makeElement('strong','pop-logo');
        text.innerHTML='<span>冰棒</span><span>工坊</span>';
        text.dataset.name='冰棒工坊';
        sign.append(text);
      }else if(finished){
        const text=makeElement('strong','pop-logo');
        text.textContent='冰棒做好啦！';
        text.dataset.name=text.textContent;
        sign.append(text);
      }else{
        const steps=['shape','fruit','juice','freeze'];
        const now=stage==='lift'?3:steps.indexOf(stage);
        const strip=makeElement('div','pop-steps');
        const names=['选形状','放水果','倒果汁','冻一冻'];
        for(const [i,step] of steps.entries()){
          const b=button(names[i],'pop-step',()=>{
            if(busy||pointer||i>=now)return;
            tone(630,420);
            frost=0;
            if(i===0)chooseShape();
            if(i===1){juice=[];addFruit()}
            if(i===2){juice=[];addJuice()}
          });
          b.disabled=i>=now;
          if(now===i)b.setAttribute('aria-current','step');
          if(i===0){
            const c=makeCanvas('pop-petite');
            paintPop(c.getContext('2d'),{preview:true});
            b.append(c);
          }
          if(i===1)b.append(image('fruit0'));
          if(i===2)b.append(image('jug1'));
          if(i===3)b.append(makeElement('span','pop-flake','❄'));
          if(i<now)b.append(makeElement('b','pop-done','✓'));
          if(i>0)strip.append(makeElement('i','pop-link'));
          strip.append(b);
        }
        sign.append(strip);
      }
    }

    function chooseShape(){
      setStage('shape');
      pieces=[];history=[];juice=[];bites=0;frost=0;finished=false;
      pose(0);
      instruct('想做什么形状？','欢迎来到冰棒工坊！选一个喜欢的形状吧。','mold');
      const row=makeElement('div','pop-choices');
      for(const [i,design] of shapes.entries()){
        const b=button(design.name+'模具','pop-mold',()=>{
          if(busy)return;
          busy=true;
          tone(450,850);
          loaded.then(()=>{
            if(disposed)return;
            shape=i;
            addFruit();
          });
        });
        const c=makeCanvas('pop-demo');
        shape=i;
        paintPop(c.getContext('2d'),{preview:true});
        b.style.setProperty('--pop-order',i);
        b.append(c,makeElement('span','pop-name',design.name));
        row.append(b);
      }
      table.append(row);
    }

    function workbench(){
      const bench=makeElement('div','pop-bench');
      const holder=makeElement('div','pop-holder');
      const rack=makeElement('div','pop-rack');
      board=makeCanvas('pop-board',1.5);
      ctx=board.getContext('2d');
      board.setAttribute('role','button');
      board.tabIndex=0;
      holder.append(board);
      bench.append(holder,rack);
      table.append(bench);
      repaint();
      return {holder,rack};
    }

    function keepFruit(){
      history.push(pieces.map(({id,size,x,y,angle})=>({id,size,x,y,angle})));
      if(history.length>24)history.shift();
    }
    function changeFruit(id,position=null){
      if(pieces.length>=7){
        smile(2);
        tone(450,350);
        const dialog=table.querySelector('.pop-cta');
        if(dialog)pop(dialog);
        instruct('装满啦，倒果汁吧！','水果满啦！点果汁壶就能倒果汁。','juice');
        return;
      }
      keepFruit();
      const size=fruitSize[id];
      const p=position?settle(position.x,position.y,size):slot(size);
      const piece={id,size,...p,angle:Math.random()*.55-.275,grow:1};
      pieces.push(piece);
      tone(470+pieces.length*55,850+pieces.length*26);
      smile(pieces.length%2?1:2);
      burst(global(p.x,p.y),'spark',5);
      const generation=turn;
      tween(250,t=>{
        if(generation!==turn)return;
        piece.grow=reduced?1:1-Math.cos(t*5.2)*Math.pow(1-t,1.7);
        repaint();
      });
      updateFruitActions();
    }

    function updateFruitActions(){
      const undo=table.querySelector('.pop-undo');
      const next=table.querySelector('.pop-next');
      if(!undo||!next)return;
      undo.disabled=!history.length;
      const choosing=!pieces.length;
      if(next.dataset.auto!==String(choosing)){
        next.dataset.auto=String(choosing);
        next.textContent=choosing?'帮我选水果':'倒果汁';
        next.setAttribute('aria-label',next.textContent);
        next.prepend(image(choosing?'chef1':'jug1'));
        if(!choosing)next.append(makeElement('i','pop-arrow'));
        pop(next);
      }
      if(choosing)instruct('挑几片水果吧！','点水果，或者把它拖进模具。小海豹也能帮你选！','place');
      else if(pieces.length===7)instruct('装满啦，倒果汁吧！','水果满啦！点果汁壶就能倒果汁。','juice');
      else instruct('还可以加水果哦！','再放几片水果，或者点果汁壶，开始倒果汁。','juice');
    }

    function undoButton(holder,fn){
      const b=button('撤销','pop-undo',()=>{
        if(pointer||busy)return;
        tone(700,350);
        fn();
        repaint();
      });
      b.textContent='↶';
      holder.append(b);
      return b;
    }

    function endPointer(){
      if(!pointer)return;
      const last=pointer;
      pointer=null;
      last.ghost?.remove();
      last.source.classList.remove('pop-held');
      if(last.source.hasPointerCapture?.(last.id))last.source.releasePointerCapture(last.id);
      return last;
    }
    function watchPointer(source,onStart,onMove,onFinish){
      source.onpointerdown=e=>{
        if(pointer||busy||!e.isPrimary||e.button!==0)return;
        e.preventDefault();
        source.setPointerCapture(e.pointerId);
        pointer={source,id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
        source.classList.add('pop-held');
        onStart?.(pointer,e);
      };
      source.onpointermove=e=>{
        if(pointer?.id!==e.pointerId||pointer.source!==source)return;
        if(Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y)>9)pointer.moved=true;
        onMove?.(pointer,e);
      };
      source.onpointercancel=source.onpointerup=source.onlostpointercapture=e=>{
        if(pointer?.id!==e.pointerId||pointer.source!==source)return;
        const ended=endPointer();
        onFinish(ended,e,e.type!=='pointerup');
      };
      source.oncontextmenu=e=>e.preventDefault();
    }

    function moveGhost(gesture,e,key,diameter){
      if(!gesture.moved)return;
      if(!gesture.ghost){
        gesture.ghost=image(key);
        gesture.ghost.className='pop-floating';
        const size=boardRect().scale*diameter;
        gesture.ghost.style.width=size+'px';
        gesture.ghost.style.height=size+'px';
        effects.append(gesture.ghost);
      }
      const boundary=scene.getBoundingClientRect();
      gesture.ghost.style.left=e.clientX-boundary.left+'px';
      gesture.ghost.style.top=e.clientY-boundary.top+'px';
    }

    function addSource(parent,id,kind,fn){
      const fruit=kind==='fruit';
      const name=fruit?fruitNames[id]:juiceNames[id];
      const source=button(name,'pop-source',e=>{
        if(!e.detail&&!pointer&&(!busy||!fruit))fn();
      });
      if(!fruit)source.addEventListener('pointerdown',e=>{
        if(!busy||!e.isPrimary||e.button!==0)return;
        e.preventDefault();
        fn();
      });
      const prop=makeElement('span','pop-prop');
      if(fruit){
        for(let i=0;i<3;i++)prop.append(image(kind+id));
      }else prop.append(image(kind+id));
      source.append(prop,makeElement('span','pop-ingredient',name));
      parent.append(source);
      watchPointer(source,null,
        (gesture,e)=>moveGhost(gesture,e,kind+id,fruit?fruitSize[id]:190),
        (gesture,e,cancelled)=>{
          if(cancelled||busy)return;
          const p=local(e.clientX,e.clientY);
          const inTray=p.x>=0&&p.x<=480&&p.y>=0&&p.y<=540;
          const r=source.getBoundingClientRect();
          const overSelf=e.clientX>r.left-7&&e.clientX<r.right+7&&e.clientY>r.top-7&&e.clientY<r.bottom+7;
          if(!gesture.moved||overSelf)fn();
          else if(inTray)fn(p);
        });
    }

    function addFruit(){
      setStage('fruit');
      pose(1);
      const {holder,rack}=workbench();
      board.setAttribute('aria-label','挪动水果，点一下取出');
      const options=makeElement('div','pop-fruits');
      for(let i=0;i<fruitNames.length;i++)addSource(options,i,'fruit',pos=>changeFruit(i,pos));
      const next=cta('倒果汁',()=>{
        if(pointer)return;
        if(!pieces.length){
          const options=[[0,1,2],[5,3,2],[3,4,0],[1,4,2],[5,1,4],[2,0,3]];
          for(const id of options[Math.floor(Math.random()*options.length)])changeFruit(id);
          return;
        }
        tone();
        for(const p of pieces)p.grow=1;
        juice=[];
        addJuice();
      });
      next.classList.add('pop-next');
      rack.append(options,next);
      undoButton(holder,()=>{pieces=history.pop()||[];updateFruitActions()});
      updateFruitActions();
      function nearest(e){
        const p=local(e.clientX,e.clientY);
        return pieces.slice().reverse().find(piece=>Math.hypot(piece.x-p.x,piece.y-p.y)<piece.size*.65);
      }
      watchPointer(board,(gesture,e)=>gesture.dragged=nearest(e),(gesture,e)=>{
        if(!gesture.dragged)return;
        moveGhost(gesture,e,'fruit'+gesture.dragged.id,gesture.dragged.size);
        repaint();
      },(gesture,e,cancelled)=>{
        const piece=gesture.dragged;
        if(!cancelled&&piece){
          keepFruit();
          if(gesture.moved){
            const p=local(e.clientX,e.clientY);
            Object.assign(piece,settle(p.x,p.y,piece.size));
          }else pieces.splice(pieces.indexOf(piece),1);
          tone(710,460);
          updateFruitActions();
        }
        repaint();
      });
      board.onkeydown=e=>{
        if(e.key==='Enter'||e.key===' '){
          e.preventDefault();
          if(pieces.length){
            keepFruit();pieces.pop();updateFruitActions();repaint();
          }
        }
      };
    }

    function pour(id,origin,from=null){
      if(busy){
        if(!activePour||juice.length>0)return;
        // Save a second choice made while the first pitcher is still pouring.
        nextPour={id,origin};
        showDrops([activePour.id,id]);
        pop(origin.firstElementChild);
        tone(550,850);
        return;
      }
      if(juice.length===2)return;
      busy=true;
      const screen=makeElement('canvas','pop-pour');
      const wide=screen.getContext('2d');
      effects.append(screen);
      const source=origin.getBoundingClientRect();
      const start=from?global(from.x,from.y):{x:source.left+source.width*.5,y:source.top+source.height*.42};
      const before=juice.length;
      const [light,base,dark]=liquidColors[id];
      activePour={id,t:0};
      api.effect?.('juice',.24,.22,reduced?2.3:1.35);
      pose(2);
      tone(420,710);
      for(let i=0;i<5;i++)later(245+i*141,()=>tone(245+i*32,130,.16,.035,'triangle'));
      tween(reduced?500:1400,t=>{
        const fill=clamp((t-.18)/.62);
        const amount=fill*fill*(3-2*fill);
        activePour.t=amount;
        repaint();
        const rect=scene.getBoundingClientRect();
        const resolution=Math.min(1.75,window.devicePixelRatio||1);
        const width=Math.round(resolution*rect.width),height=Math.round(resolution*rect.height);
        if(screen.width!==width||screen.height!==height){
          screen.width=width;
          screen.height=height;
        }
        const {scale,top,left}=boardRect();
        wide.resetTransform();
        wide.clearRect(0,0,screen.width,screen.height);
        wide.scale(resolution,resolution);
        wide.translate(left-rect.left,top-rect.top);
        wide.scale(scale,scale);
        const visible=Math.min(easeOut(clamp(t/.21)),easeOut(clamp((1-t)/.2)));
        const lipX=lerp((start.x-left)/scale,260+Math.cos(t*7)*28,visible);
        const lipY=lerp((start.y-top)/scale,15,visible);
        if(fill>0&&fill<1){
          wide.save();
          const level=Math.max(shape===3?64:105,surface(before+amount));
          const x0=230+Math.cos(t*7)*20;
          const y0=lerp(lipY,level,clamp(fill*12));
          const liquid=new Path2D();
          liquid.moveTo(lipX,lipY);
          liquid.bezierCurveTo(lipX-18,lipY+30,x0,Math.max(40,y0-45),x0,y0+4);
          const w=8+Math.sin(Math.PI*fill)*22;
          stroke(wide,liquid,w+3,dark);
          stroke(wide,liquid,w,base);
          wide.translate(-3,0);
          stroke(wide,liquid,w*.23,light);
          wide.restore();
          if(fill>.12){
            for(let i=0;i<6;i++){
              const u=(fill*5.3+i*.2)%1;
              circle(wide,x0+(i%2?1:-1)*(8+u*46),y0-30*(1-u)*u*4,6*(1-u),i%2?light:base);
            }
          }
        }
        wide.save();
        wide.translate(lipX,lipY);
        wide.rotate((-1.02-.26*fill)*visible);
        wide.globalAlpha=visible;
        const w=198;
        safeDraw(wide,images['jug'+id],-7,-18,w,w*.96);
        wide.restore();
      },()=>{
        screen.remove();
        juice.push(id);
        activePour=null;
        busy=false;
        repaint();
        burst(global(235,surface(juice.length)+30));
        tone(675,980);
        if(juice.length===2)freeze();
        else if(nextPour){
          const selected=nextPour;
          nextPour=null;
          pour(selected.id,selected.origin);
        }else{
          showDrops();
          smile(4);
          instruct('再倒一层！','再选一壶，还可以换个颜色哦！','again');
        }
      });
    }

    function showDrops(flavors=juice){
      const box=table.querySelector('.pop-drops');
      box.replaceChildren();
      for(let i=0;i<2;i++){
        const d=makeElement('i','pop-drop');
        if(flavors.length>i){
          const [l,m,s]=liquidColors[flavors[i]];
          d.style.background='linear-gradient(135deg,'+l+','+m+','+s+')';
          d.classList.add('pop-full');
        }else if(flavors.length===i)d.classList.add('pop-open');
        box.append(d);
      }
      const undo=table.querySelector('.pop-undo');
      undo.disabled=!juice.length;
    }

    function addJuice(){
      setStage('juice');
      const {holder,rack}=workbench();
      board.tabIndex=-1;
      board.removeAttribute('role');
      const options=makeElement('div','pop-jugs');
      for(let i=0;i<juiceNames.length;i++){
        addSource(options,i,'jug',pos=>pour(i,options.children[i],pos));
      }
      rack.append(options);
      const drops=makeElement('div','pop-drops');
      holder.append(drops);
      undoButton(holder,()=>{
        juice.pop();
        showDrops();
        instruct('先倒一层果汁！','点一壶果汁，倒进模具里。','juice');
      });
      showDrops();
      pose(0);
      instruct('先倒一层果汁！','选一壶喜欢的果汁，点一下，或者拖到模具上。','juice');
    }

    function freeze(){
      setStage('freeze');
      const {holder,rack}=workbench();
      board.tabIndex=-1;
      board.removeAttribute('role');
      holder.classList.add('pop-chiller');
      rack.classList.add('pop-panel');
      const dial=button('转动手柄，给冰棒降温','pop-wheel',e=>{
        if(!e.detail&&!busy&&!pointer)turnDial();
      });
      const rotor=makeElement('span','pop-rotor');
      const center=makeElement('b','pop-bearing','❄');
      const arm=makeElement('i','pop-crank');
      const knob=makeElement('i','pop-knob');
      arm.append(knob);
      rotor.append(arm,center);
      const track=makeElement('i','pop-track');
      const stars=makeElement('div','pop-chill');
      stars.setAttribute('aria-label','冷冻进度');
      for(let i=0;i<3;i++)stars.append(makeElement('i','pop-cube','❄'));
      const message=makeElement('span','pop-spinit','转一转');
      dial.append(track,rotor);
      rack.append(stars,dial,message);
      let frozenAt=0;
      let requested=0;
      let generation=0;
      let holdTimer;
      const setCold=progress=>{
        if(stage!=='freeze'||busy)return;
        frost=clamp(progress);
        rotor.style.transform='rotate('+(frost*720)+'deg)';
        track.style.background='conic-gradient(#3ce4ee '+frost*360+'deg,#4576a9 0)';
        const achieved=Math.floor(3*frost+.001);
        while(achieved>frozenAt){
          frozenAt++;
          const star=stars.children[frozenAt-1];
          star.classList.add('pop-light');
          pop(star);
          const r=star.getBoundingClientRect();
          burst({x:r.left+r.width*.5,y:r.top+r.height*.5},'snow',6);
          tone(610+115*frozenAt,1250,.32);
        }
        repaint();
        if(frost===1){
          busy=true;
          endPointer();
          cancelLater(holdTimer);
          burst(global(235,210),'snow',21);
          api.effect?.('frost',.26);
          later(430,()=>lift());
        }
      };
      function turnDial(rate=1/3){
        if(frost>=1||busy)return;
        const from=frost;
        // Count each tap even when a child taps faster than the animation.
        requested=Math.min(1,Math.max(requested,from)+rate);
        const target=requested;
        const current=++generation;
        tone(270,490,.22,.07,'triangle');
        tween(320,t=>{
          if(current===generation)setCold(lerp(from,target,easeOut(t)));
        });
      }
      function angle(e){
        const box=dial.getBoundingClientRect();
        return Math.atan2(e.clientY-box.top-box.height/2,e.clientX-box.left-box.width/2);
      }
      watchPointer(dial,(gesture,e)=>{
        gesture.previous=angle(e);
        gesture.started=performance.now();
        holdTimer=later(300,()=>{
          if(pointer!==gesture||gesture.moved||stage!=='freeze')return;
          gesture.holding=true;
          const id=++generation;
          tone(190,480,.3,.06,'triangle');
          const from=frost;
          tween(1800*(1-from),t=>{
            if(pointer===gesture&&generation===id&&!gesture.moved)setCold(lerp(from,1,t));
          });
        });
      },(gesture,e)=>{
        if(!gesture.moved)return;
        generation++;
        const a=angle(e);
        const distance=Math.abs(Math.atan2(Math.sin(a-gesture.previous),Math.cos(a-gesture.previous)));
        gesture.previous=a;
        setCold(frost+Math.min(.18,distance/(tau*1.8)));
      },(gesture,e,cancelled)=>{
        cancelLater(holdTimer);
        if(cancelled||busy)return;
        if(!gesture.moved&&!gesture.holding)turnDial();
        if(gesture.moved&&performance.now()-gesture.started<200)turnDial(.15);
      });
      pose(3);
      instruct('转动冰冰轮！','转动粉色的小手柄，或者按住它，让果汁变成冰棒！','freeze');
      setCold(0);
    }

    function lift(){
      setStage('lift');
      pose(1);
      const holder=makeElement('div','pop-holder pop-lift');
      table.append(holder);
      board=makeCanvas('pop-board',1.5);
      board.setAttribute('role','button');
      board.tabIndex=0;
      board.setAttribute('aria-label','拉出冰棒');
      ctx=board.getContext('2d');
      holder.append(board);
      const arrow=makeElement('i','pop-up');
      holder.append(arrow);
      const pullButton=cta('拔出来！',()=>{if(!pointer)release(0)});
      table.append(pullButton);
      instruct('冰棒冻好啦！','抓住冰棒，往上一拔！点一下也能拿出来。','pull');
      function release(start){
        if(busy||finished||pointer)return;
        busy=true;
        arrow.hidden=true;
        pullButton.style.visibility='hidden';
        tone(280,820,.23);
        tween(reduced?120:490,t=>{
          paintPop(ctx,{lift:lerp(start,31,easeOut(t)),angle:Math.sin(t*10)*.06,scale:1-.08*t});
        },()=>{
          burst(global(240,180),'snow',18);
          tone(810,1350,.27);
          finish();
        });
      }
      watchPointer(board,null,(g,e)=>{
        g.lift=clamp((g.y-e.clientY)/boardRect().scale,0,45);
        paintPop(ctx,{lift:g.lift,scale:1-g.lift/690,angle:clamp((e.clientX-g.x)/700,-.11,.11)});
      },(g,e,cancelled)=>{
        if(cancelled)repaint();
        else release(g.lift||0);
      });
      board.onkeydown=e=>{
        if(e.key==='Enter'||e.key===' '){e.preventDefault();release(0)}
      };
      repaint();
    }

    function finish(){
      finished=true;
      setStage('ready');
      const holder=makeElement('div','pop-holder pop-finished');
      table.append(holder);
      board=makeCanvas('pop-board',1.5);
      board.setAttribute('role','button');
      board.setAttribute('aria-label','尝一口冰棒');
      board.tabIndex=0;
      ctx=board.getContext('2d');
      const title=flavors[juice[0]][juice[1]]+shapes[shape].name+'冰棒';
      holder.append(board);
      const name=makeElement('div','pop-product',title);
      table.append(name);
      const actions=makeElement('div','pop-actions');
      actions.append(cta('回小岛',()=>api.home(),true),cta('再做一支',()=>{
        if(busy||pointer)return;
        tone();
        finished=false;
        chooseShape();
      }));
      table.append(actions);
      pose(4);
      instruct('喂我尝一口吧！','好漂亮！点一点冰棒，或者拖到小海豹嘴边吧。','bite');
      repaint();
      const photo=document.createElement('canvas');
      photo.width=192;
      photo.height=240;
      const miniature=photo.getContext('2d');
      miniature.scale(.4,.4);
      paintPop(miniature,{floating:true});
      const stableImage=photo.toDataURL('image/webp',.88);
      api.complete({title,picture:stableImage});
      animate(board,[{opacity:.2,transform:'translateY(18%) scale(.7)'},{opacity:1,transform:'translateY(-3%) scale(1.035)'},{transform:'none'}],450);
      let waitingBites=0;
      function allGone(){
        busy=false;
        stage='done';
        scene.dataset.stage=stage;
        cancelLater(restoreChef);
        pose(5);
        board.hidden=true;
        holder.classList.add('pop-keepsake');
        const souvenir=makeElement('img','pop-photo');
        souvenir.src=stableImage;
        souvenir.alt=title;
        holder.append(souvenir);
        burst(characterSpot(),'heart',12);
        instruct('好吃！再来一支？','太好吃啦！再做一支，还是回小岛玩？','more');
      }

      // Keep a stationary hit area so quick taps still reach the treat while it travels.
      function destination(rect,mouth){
        const {scale,left,top}=rect;
        const nibble=Math.min(.68,chef.offsetHeight/(520*scale));
        const dx=mouth.x-left-240*scale;
        const dy=mouth.y-top-300*scale+(300-[64,166,285][bites])*scale*nibble;
        return {dx,dy,nibble};
      }
      function taste(startX=0,startY=0,startSize=1){
        if(bites>=3||stage!=='ready')return;
        if(busy){
          waitingBites=Math.min(waitingBites+1,2);
          return;
        }
        busy=true;
        cancelLater(restoreChef);
        pose(2);
        for(const animation of board.getAnimations())animation.cancel();
        const rect=boardRect();
        const mouth=characterSpot();
        const box=scene.getBoundingClientRect();
        const snack=makeCanvas('pop-snack',1.5);
        const tiny=snack.getContext('2d');
        const scale=rect.scale;
        const {dx,dy,nibble}=destination(rect,mouth);
        Object.assign(snack.style,{
          width:480*scale+'px',height:600*scale+'px',
          left:rect.left-box.left+'px',top:rect.top-box.top+'px'
        });
        tiny.drawImage(board,0,0,480,600);
        board.style.opacity='0';
        effects.append(snack);
        const duration=reduced?170:478;
        let chomped=false;
        tween(duration,t=>{
          const distance=t<.4?easeOut(t/.4):1-easeOut(clamp((t-.65)/.35));
          const x=lerp(t<.4?startX:0,dx,distance);
          const y=lerp(t<.4?startY:0,dy,distance);
          const zoom=lerp(t<.4?startSize:1,nibble,distance);
          if(!reduced)snack.style.transform='translate('+x+'px,'+y+'px) rotate('+(-7*distance)+'deg) scale('+zoom+')';
          if(!chomped&&t>=.49){
            chomped=true;
            api.effect?.('bite',.29,0,.9+bites*.12);
            bites++;
            tone(450,95,.1,.064,'triangle');
            later(55,()=>tone(305,138,.12,.04,'triangle'));
            smile(5,800);
            burst(mouth,bites===2?'heart':'crumb',9);
            repaint();
            tiny.clearRect(0,0,480,600);
            tiny.drawImage(board,0,0,480,600);
          }
        },()=>{
          busy=false;
          snack.remove();
          board.style.opacity='';
          if(bites===3)allGone();
          else if(waitingBites){
            waitingBites--;
            taste();
          }
        });
      }
      watchPointer(board,g=>{
        for(const animation of board.getAnimations())animation.cancel();
        g.destination=destination(boardRect(),characterSpot());
      },(g,e)=>{
        if(!g.moved)return;
        const mouth=characterSpot();
        const {dx,dy,nibble}=g.destination;
        const distance=Math.hypot(mouth.x-e.clientX,mouth.y-e.clientY);
        const close=clamp(1.22-distance/(chef.offsetHeight*1.6));
        g.shiftX=lerp(e.clientX-g.x,dx,close);
        g.shiftY=lerp(e.clientY-g.y,dy,close);
        g.scale=lerp(1,nibble,close);
        board.style.transform='translate('+g.shiftX+'px,'+g.shiftY+'px) rotate(-7deg) scale('+g.scale+')';
      },(g,e,cancelled)=>{
        board.style.transform='';
        if(!cancelled)taste(g.shiftX,g.shiftY,g.scale);
      });
      board.addEventListener('pointerdown',e=>{
        if(!busy||!e.isPrimary||e.button!==0)return;
        e.preventDefault();
        taste();
      });
      board.onkeydown=e=>{
        if(e.key==='Enter'||e.key===' '){e.preventDefault();taste()}
      };
    }

    chooseShape();
    loaded.then(()=>{
      if(disposed)return;
      scene.classList.add('pop-ready');
    });

    return function unmount(){
      disposed=true;
      endPointer();
      for(const t of timers)clearTimeout(t);
      for(const f of frames)cancelAnimationFrame(f);
      scene.remove();
    };
  }

  window.PopsicleGame={mount};
})();
