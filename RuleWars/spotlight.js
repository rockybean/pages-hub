const padding=5;
export function spotlight(layer,read){
 const shade=layer.querySelector('.spot-shade'),outline=layer.querySelector('.spot-outline'),path=layer.querySelector('.spot-route'),arrow=layer.querySelector('.spot-arrow'),text=layer.querySelector('.spot-copy');
 let frame=0,last='',lastTarget=null,lastText='',rects=[];
 const box=(element,logical)=>{
  const b=element.getBoundingClientRect();
  return logical?{left:b.left+logical.x*b.width/element.width,top:b.top+logical.y*b.height/element.height,
   width:logical.width*b.width/element.width,height:logical.height*b.height/element.height}:b;
 };
 const visible=(el,clampTo)=>{
  if(!el?.isConnected)return false;
  const b=el.getBoundingClientRect();
  return b.width>0&&b.height>0&&(!clampTo||b.bottom>clampTo.top&&b.top<clampTo.top+clampTo.height);
 };
 const square=r=>'M'+r.x+' '+r.y+'h'+r.w+'v'+r.h+'h-'+r.w+'Z';
 function paint(){
  frame=0;
  const step=read();
  if(!step?.target){layer.hidden=true;lastTarget=null;last='';rects=[];return;}
  frame=requestAnimationFrame(paint);
  const {target,source,logical,message}=step;
  if(!visible(target)){layer.hidden=true;return;}
  const viewport=window.visualViewport;
  const view={left:viewport?.offsetLeft||0,top:viewport?.offsetTop||0,width:viewport?.width||innerWidth,height:viewport?.height||innerHeight};
  const vRight=view.left+view.width,vBottom=view.top+view.height;
  const targetBox=box(target,logical);
  if(lastTarget!==target){
   lastTarget=target;
   if(!logical&&(targetBox.bottom+padding>vBottom||targetBox.top-padding<view.top||targetBox.right>vRight))target.scrollIntoView({block:'center',inline:'nearest'});
  }
  const local=layer.getBoundingClientRect();
  const toRect=b=>({x:b.left-padding-local.left,y:b.top-padding-local.top,w:b.width+2*padding,h:b.height+2*padding});
  if(layer.hidden){layer.hidden=false;return;}
  const a=toRect(box(target,logical));
  const extra=source!==target&&visible(source,view)?toRect(box(source)):null;
  rects=[a,...(extra?[extra]:[])];
  const shape=[local.width,local.height,...rects.flatMap(r=>[r.x,r.y,r.w,r.h]),message,view.left,view.top,view.width,view.height].join('|');
  if(shape===last)return;
  last=shape;
  shade.setAttribute('d',square({x:0,y:0,w:local.width,h:local.height})+rects.map(square).join(''));
  outline.setAttribute('d',rects.map(r=>{
   const {x,y,w,h}=r,n=2;
   return 'M'+(x+n)+' '+y+'H'+(x+w-n)+'v'+n+'h'+n+'V'+(y+h-n)+'h-'+n+'v'+n+'H'+(x+n)+'v-'+n+'h-'+n+'V'+(y+n)+'h'+n+'Z';
  }).join(''));
  layer.dataset.holes=String(rects.length);
  const ac={x:a.x+a.w/2,y:a.y+a.h/2};
  const ar=extra?{x:extra.x+extra.w/2,y:extra.y+extra.h/2}:null;
  const left=extra&&ar.x<ac.x,down=extra&&Math.abs(ar.y-ac.y)>Math.abs(ar.x-ac.x);
  const end=extra?down?{x:ac.x,y:ar.y<ac.y?a.y:a.y+a.h}:{x:left?a.x:a.x+a.w,y:ac.y}:{x:ac.x,y:a.y};
  const start=extra?down?{x:ar.x,y:ar.y<ac.y?extra.y+extra.h:extra.y}:{x:left?extra.x+extra.w:extra.x,y:ar.y}:null;
  if(start){
   const bend=down?(start.y+end.y)/2:(start.x+end.x)/2;
   path.setAttribute('d',down?'M'+start.x+' '+start.y+'V'+bend+'H'+end.x+'V'+end.y:'M'+start.x+' '+start.y+'H'+bend+'V'+end.y+'H'+end.x);
  }else path.removeAttribute('d');
  const side=extra?(down?(start.y<end.y?'down':'up'):(left?'right':'left')):'down';
  arrow.style.cssText='left:'+end.x+'px;top:'+end.y+'px';
  arrow.dataset.side=side;
  if(message!==lastText){text.textContent=message;lastText=message;}
  const vx=view.left-local.left,vy=view.top-local.top;
  const width=Math.min(292,view.width-20);text.style.width=width+'px';
  const height=text.getBoundingClientRect().height;
  const fit=(n,min,max)=>Math.max(min,Math.min(max,n));
  const candidates=[
   [a.x,a.y+a.h+12],[a.x,a.y-height-24],[a.x+a.w+13,a.y],[a.x-width-13,a.y],
   [vx+10,vy+10],[vx+10,vy+view.height-height-10]
  ].map(([x,y])=>[fit(x,vx+9,vx+view.width-width-9),fit(y,vy+9,vy+view.height-height-9)]);
  const clear=([x,y])=>!rects.some(r=>x<r.x+r.w+5&&x+width>r.x-5&&y<r.y+r.h+5&&y+height>r.y-5);
  const [x,y]=candidates.find(clear)||candidates.at(-1);
  text.style.left=x+'px';text.style.top=y+'px';
 }
 return {
  update(){if(frame)cancelAnimationFrame(frame);paint();},
  hide(){if(frame)cancelAnimationFrame(frame);frame=0;layer.hidden=true;lastTarget=null;last='';rects=[];}
 };
}
