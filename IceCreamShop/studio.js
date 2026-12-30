window.StickerStudio = (()=>{
 'use strict';
 const fruit=['苹果','橘子','桃子','樱桃','柠檬','梨'];
 const icons={
  right:'<path d="M9 5l7 7-7 7"/>',
  left:'<path d="M15 5l-7 7 7 7"/>',
  bigger:'<path d="M4 12h16M12 4v16"/>',
  smaller:'<path d="M4 12h16"/>',
  spin:'<path d="M20 10A8.1 8.1 0 1 0 19 16M20 4v6h-6"/>',
  camera:'<path d="M3 7h4l2-3h6l2 3h4a1 1 0 0 1 1 1v11H2V8z" stroke-width="2.4"/><circle cx="12" cy="13" r="3.45" stroke-width="2.2"/>'
 };
 const pairs=[['smaller','缩小'],['bigger','放大'],['spin','转一转'],['trash','拿掉'],['undo','撤销'],['camera','保存图片']];
 const tabNames=['小伙伴','我的作品','水果'];
 function mount(root,api){
  const {postcard:card,asset,sound}=api;
  const studio=document.createElement('div');
  studio.className='studio';
  studio.innerHTML=`
   <div id="cardTypes" class="studio-row" aria-label="选择背景"></div>
   <h2 id="studioName"><img alt="">贴纸乐园</h2>
   <div id="stickerBar" class="studio-row" aria-label="编辑贴纸"></div>
   <div id="cardDesign">
    <div id="cardArt"><img id="postcardBackground" alt=""></div>
    <div id="emptySign"><img alt="">选一张贴纸吧！</div>
   </div>
   <div id="stickerTray">
    <div id="cardTabs" class="studio-row"></div>
    <div class="studio-row studio-scroll"><div id="stickerList" class="studio-row"></div></div>
   </div>
   <dialog class="island-dialog" id="photoPreview">
    <h2>我的小岛画</h2><button class="toy dismiss" aria-label="关闭预览"></button>
    <img alt="我的贴纸画"><p>长按图片也能保存哦</p>
    <div class="studio-row"><a class="marshmallow" download="我的小岛画.png">保存图片</a>
    <button class="marshmallow" id="newPaper">再画一张</button></div>
   </dialog>`;
  root.append(studio);
  const find=id=>studio.querySelector('#'+id);
  const board=find('cardArt'),back=find('postcardBackground'),list=find('stickerList'),tabs=find('cardTabs');
  const bar=find('stickerBar'),preview=find('photoPreview');
  const undoStack=[];
  let sticker=-1,category=0,start=0,selected=null,dragging=null,closed=false;
  const sizeOf=piece=>Math.min(board.clientWidth,board.clientHeight)*piece.size;
  const sourceOf=entry=>entry.key?asset(entry.key):entry.src;
  const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
  const makeButton=(name,label,handler)=>{
   const el=document.createElement('button');
   el.setAttribute('aria-label',label);
   if(icons[name])el.innerHTML='<svg viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" fill="none" stroke-width="3" stroke-linejoin="round" aria-hidden="true">'+icons[name]+'</svg>';
   else if(name)el.innerHTML=icon(name);
   el.className='toy';
   el.onclick=handler;
   return el;
  };
  function picture(entry){
   const photo=new Image();
   photo.alt='';photo.draggable=false;photo.src=sourceOf(entry);
   return photo;
  }
  find('studioName').firstChild.src=asset('book');
  find('emptySign').firstChild.src=asset('seal');
  preview.querySelector('button').innerHTML=icon('cross');
  preview.querySelector('button').onclick=()=>preview.close();
  preview.querySelector('img').src=asset('book');
  find('newPaper').onclick=()=>{
   preview.close();
   if(!card.pieces.length)return;
   remember();card.pieces=[];redraw();api.save();
   api.notify('新画纸来啦！点撤销可以回到上一张。');
   sound();
  };

  function remember(){
   undoStack.push({back:card.back,pieces:card.pieces.map(p=>({...p}))});
   if(undoStack.length>35)undoStack.shift();
  }
  function place(el,p){
   const size=sizeOf(p);
   el.style.cssText='left:'+p.x*100+'%;top:'+p.y*100+'%;width:'+size+'px;height:'+size+'px;--angle:'+p.angle+'deg';
  }
  function tools(){
   pairs.forEach(([name],i)=>{
    const piece=card.pieces[sticker];
    const disabled=name==='undo'?!undoStack.length:name==='camera'?false:
      !piece||(name==='smaller'&&piece.size<=.13)||(name==='bigger'&&piece.size>=.53);
    bar.children[i].disabled=disabled;
   });
  }
  function focus(index){
   if(selected)selected.setAttribute('aria-pressed','false');
   sticker=index;
   selected=index<0?null:board.children[index+1];
   if(selected)selected.setAttribute('aria-pressed','true');
   tools();
  }
  function bound(p){
   const radius=sizeOf(p)*.42;
   p.x=clamp(p.x,radius/board.clientWidth,1-radius/board.clientWidth);
   p.y=clamp(p.y,radius/board.clientHeight,1-radius/board.clientHeight);
   return p;
  }
  // All positions are fractions of the visible paper, even after rotating a tablet.
  function redraw(index=-1){
   if(!board.clientWidth)return;
   board.replaceChildren(back);
   if(back.getAttribute('src')!==asset(card.back))back.src=asset(card.back);
   for(const btn of find('cardTypes').children)btn.setAttribute('aria-pressed',btn.dataset.key===card.back);
   card.pieces.forEach((p,i)=>{
    const el=makeButton('',p.title,evt=>{if(!evt.detail){focus(i);sound()}});
    el.className='stuck';
    el.append(picture(p));
    place(el,bound({...p}));
    onDrag(el,p,i);
    el.onkeydown=evt=>{
     const dx=(evt.key==='ArrowRight')-(evt.key==='ArrowLeft');
     const dy=(evt.key==='ArrowDown')-(evt.key==='ArrowUp');
     if(!dx&&!dy)return;
     evt.preventDefault();
     remember();focus(i);
     p.x+=dx*.035;p.y+=dy*.035;place(el,bound(p));api.save();
    };
    board.append(el);
   });
   find('emptySign').hidden=card.pieces.length>0;
   focus(index);
  }
  function operate(action){
   if(dragging)return;
   sound();
   if(action==='camera'){photo();return}
   if(action==='undo'){
    if(undoStack.length)Object.assign(card,undoStack.pop());
    redraw();api.save();return;
   }
   const piece=card.pieces[sticker];
   if(!piece)return;
   remember();
   switch(action){
    case 'bigger':piece.size=Math.min(.53,piece.size+.055);break;
    case 'smaller':piece.size=Math.max(.13,piece.size-.055);break;
    case 'spin':piece.angle=(piece.angle+30)%360;break;
    case 'trash':card.pieces.splice(sticker,1);sticker=-1;break;
   }
   if(action==='bigger'||action==='smaller')bound(piece);
   redraw(sticker);api.save();
  }
  // Give every tap its own patch of paper, even for 24 copies of one sticker.
  function openSpot(size){
   if(!card.pieces.length)return [.5,.65];
   const w=board.clientWidth,h=board.clientHeight;
   const gap=Math.min(w,h)*size*.51;
   const placed=card.pieces.map(p=>bound({...p}));
   let best,score=-Infinity;
   for(let y=0;y<=10;y++)for(let x=0;x<=12;x++){
    const px=gap+x*(w-2*gap)/12,py=gap+y*(h-2*gap)/10;
    const room=Math.min(...placed.map(p=>Math.hypot(p.x*w-px,p.y*h-py)-sizeOf(p)*.44));
    // Prefer the foreground and leave a little empty space around the edges.
    const value=Math.min(room,gap*1.65)-Math.hypot(px-w*.5,py-h*.64)*.14;
    if(value>score){score=value;best=[px/w,py/h]}
   }
   return best;
  }
  function add(entry,x,y){
   if(card.pieces.length>=24){api.speak('已经贴了好多啦！选一张，点小纸篓拿掉吧。','bin');return}
   remember();
   const natural=entry.key?.startsWith('farm') ? .19 : .29;
   const size=x===undefined?Math.min(natural,Math.max(.145,.36-card.pieces.length*.014)):natural;
   const [xx,yy]=x===undefined?openSpot(size):[x,y];
   card.pieces.push(bound({...entry,x:xx,y:yy,size,angle:0}));
   redraw(card.pieces.length-1);
   api.save();
   api.effect('plop',.25,0,1.35);sound(420,1040,.2);
   if(!matchMedia('(prefers-reduced-motion:reduce)').matches)selected.firstChild.animate(
    [{transform:'scale(.35)'},{transform:'scale(1.14) rotate(4deg)'},{transform:'none'}],{duration:325});
  }
  function cancelDrag(){
   if(!dragging)return;
   dragging.ghost?.remove();
   if(dragging.before&&dragging.moving){
    Object.assign(dragging.piece,dragging.before);
    undoStack.pop();
   }
   dragging=null;
  }
  function onDrag(el,entry,index=-1){
   const fresh=index===-1;
   el.onpointerdown=ev=>{
    if(dragging||ev.button!==0||!ev.isPrimary)return;
    el.setPointerCapture(ev.pointerId);
    const rect=el.getBoundingClientRect();
    dragging={id:ev.pointerId,x:ev.clientX,y:ev.clientY,dx:ev.clientX-rect.left-rect.width/2,
     dy:ev.clientY-rect.top-rect.height/2,piece:entry,before:fresh?null:{...entry}};
    if(!fresh)focus(index);
   };
   el.onpointermove=ev=>{
    const d=dragging;
    if(!d||d.id!==ev.pointerId)return;
    if(!d.moving){
     if(Math.hypot(ev.clientX-d.x,ev.clientY-d.y)<8)return;
     d.moving=true;
     if(fresh){
      d.ghost=document.createElement('div');d.ghost.className='ghostSticker';
      const size=Math.min(board.clientWidth,board.clientHeight)*.29;
      d.ghost.style.width=size+'px';d.ghost.style.height=size+'px';d.ghost.append(picture(entry));
      studio.append(d.ghost);
     }else{remember();el.style.zIndex='1'}
    }
    if(fresh){d.ghost.style.left=ev.clientX+'px';d.ghost.style.top=ev.clientY+'px'}
    else{
     const rect=board.getBoundingClientRect();
     entry.x=(ev.clientX-rect.left-d.dx)/rect.width;
     entry.y=(ev.clientY-rect.top-d.dy)/rect.height;
     place(el,bound(entry));el.style.zIndex='1';
    }
   };
   el.onpointerup=ev=>{
    const d=dragging;
    if(!d||d.id!==ev.pointerId)return;
    dragging=null;
    d.ghost?.remove();
    if(fresh){
     const rect=board.getBoundingClientRect();
     if(!d.moving)add(entry);
     else if(ev.clientX>=rect.left-14&&ev.clientX<=rect.right+14&&ev.clientY>=rect.top-14&&ev.clientY<=rect.bottom+18)
      add(entry,(ev.clientX-rect.left)/rect.width,(ev.clientY-rect.top)/rect.height);
    }else{
     if(d.moving){
      card.pieces.push(...card.pieces.splice(index,1));
      redraw(card.pieces.length-1);api.save();
     }
     sound(590,890,.12);
    }
   };
   el.onpointercancel=el.onlostpointercapture=ev=>{
    if(dragging?.id===ev.pointerId){cancelDrag();redraw(sticker)}
   };
  }
  function catalogue(){
   const items=api.friends.map(([key,title])=>({key,title}));
   if(api.nextFriend)items.push({key:api.nextFriend[0],title:'下一张是'+api.nextFriend[1],mystery:true});
   return [items,api.projects,fruit.map((title,i)=>({key:'farm_fruit'+i,title}))][category];
  }
  const prev=makeButton('left','上一页贴纸',()=>page(-1));
  const next=makeButton('right','下一页贴纸',()=>page(1));
  list.before(prev);list.after(next);
  const capacity=()=>clamp(Math.floor(list.clientWidth/(Math.max(44,list.clientHeight*.95)+Math.min(innerWidth,innerHeight)*.017)),2,12);
  function page(step){if(dragging)return;start+=step*capacity();sound();fill()}
  function fill(){
   const entries=catalogue(),count=capacity();
   start=Math.min(Math.max(0,start),Math.max(0,entries.length-1));
   start-=start%count;
   list.replaceChildren();
   for(let i=0;i<3;i++)tabs.children[i].setAttribute('aria-pressed',i===category);
   prev.disabled=start===0;next.disabled=start+count>=entries.length;
   if(entries.length===0){
    const msg=document.createElement('span');
    msg.id='noStickers';msg.textContent='完成一份甜品或摘一篮水果，就有作品贴纸啦！';list.append(msg);
   }
   for(const entry of entries.slice(start,start+count)){
    const el=makeButton('',entry.title,e=>{if(!e.detail)add(entry)});
    el.className='';
    el.append(picture(entry));
    el.style.maxWidth=(94/count)+'%';
    if(entry.mystery){
     el.className='mystery';
     el.onclick=()=>api.speak('玩完一局，就能得到'+api.nextFriend[1]+'贴纸哦！','unlock');
    }else onDrag(el,entry);
    list.append(el);
   }
  }
  for(const {key,name} of api.themes){
   const select=makeButton('',name,()=>{
    if(card.back===key||dragging)return;
    remember();card.back=key;redraw();api.save();sound(490,860,.25);
   });
   select.append(picture({key}));select.dataset.key=key;
   find('cardTypes').append(select);
  }
  for(const [name,label] of pairs){
   const control=makeButton(name,label,()=>operate(name));
   if(name==='camera')control.id='photograph';
   // Some touch browsers suppress the first click after a quick pan.
   // Handle that release here, leaving keyboard and mouse clicks alone.
   let touchId=null,lastTouch=-Infinity;
   control.onpointerdown=e=>{if(e.pointerType==='touch'&&e.isPrimary)touchId=e.pointerId};
   control.onpointercancel=()=>{touchId=null};
   control.onpointerup=e=>{
    if(touchId!==e.pointerId)return;
    touchId=null;lastTouch=performance.now();
    if(control.contains(document.elementFromPoint(e.clientX,e.clientY))&&!control.disabled)operate(name);
   };
   control.onclick=e=>{if(!e.detail||performance.now()-lastTouch>600)operate(name)};
   control.dataset.tool=name;bar.append(control);
  }
  tabNames.forEach((text,i)=>{
   const tab=makeButton('',text,()=>{
    if(dragging)return;
    category=i;start=0;fill();sound();
    if(i===1&&!api.projects.length)api.hint('完成一份甜品或摘一篮水果，就有作品贴纸啦！','unlock');
    else api.hint('点一下贴纸，或者拖到画里。点照相机保存图片！','snap');
   });
   tab.className='';
   tab.append(picture({key:['bunny','mascot','farm_fruit0'][i]}),document.createTextNode(text));
   if(i===0){
    const count=document.createElement('small');
    count.textContent=api.friends.length+'/'+api.total;
    tab.append(count);
   }
   tabs.append(tab);
  });
  board.onpointerdown=e=>{if(e.target===board)focus(-1)};
  async function photo(){
   const images=Array.from(board.querySelectorAll('img'));
   try{
    await Promise.all(images.map(i=>i.decode()));
    if(closed||!board.clientWidth)return;
    const canvas=document.createElement('canvas');
    const w=board.clientWidth,h=board.clientHeight,k=1920/Math.max(w,h);
    canvas.width=Math.round(w*k);canvas.height=Math.round(h*k);
    const c=canvas.getContext('2d');
    const ratio=Math.max(w/back.naturalWidth,h/back.naturalHeight);
    c.scale(k,k);c.imageSmoothingQuality='high';
    const bw=back.naturalWidth*ratio,bh=back.naturalHeight*ratio;
    c.drawImage(back,(w-bw)/2,(h-bh)/2,bw,bh);
    card.pieces.forEach((piece,i)=>{
     const img=images[i+1];
     const f=sizeOf(piece)/Math.max(img.naturalWidth,img.naturalHeight);
     const iw=img.naturalWidth*f,ih=img.naturalHeight*f;
     const paint=(x,y)=>c.drawImage(img,x-iw/2,y-ih/2,iw,ih);
     const spot=bound({...piece});
     c.save();c.translate(spot.x*w,spot.y*h);c.rotate(piece.angle*Math.PI/180);
     c.shadowColor='#67251480';c.shadowBlur=7;c.shadowOffsetY=5;
     paint(0,0);c.shadowColor='#fff';c.shadowBlur=0;
     for(let n=0;n<8;n++){
      c.shadowOffsetX=k*2*Math.cos(n*Math.PI/4);c.shadowOffsetY=k*2*Math.sin(n*Math.PI/4);paint(0,0);
     }
     c.restore();
    });
    const src=canvas.toDataURL('image/png');
    preview.querySelector('img').src=preview.querySelector('a').href=src;
    preview.showModal();
    api.effect('photo',.21);sound(650,1220,.22);
   }catch{api.notify('图片还在路上，再点一下相机吧。')}
  }
  const observer=new ResizeObserver(()=>{
   cancelDrag();redraw(sticker);fill();
  });
  observer.observe(board);observer.observe(list);
  if(api.focusNewest)start=api.friends.length-1;
  redraw();fill();
  api.hint('选一张贴纸，拖到画里，还可以放大、转一转哦！','stick');
  return ()=>{
   closed=true;observer.disconnect();cancelDrag();
   if(preview.open)preview.close();
   studio.remove();
  };
 }
 return {mount};
})();
