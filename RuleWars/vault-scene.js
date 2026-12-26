import {cosmeticAsset} from './cosmetics.js';

export const vaultDuration=3.4;
const width=192,height=128,center=96;
const cache=new Map(),readiness=new Map();
const clamp=x=>Math.max(0,Math.min(1,x));
const segment=(t,from,to)=>clamp((t-from)/(to-from));
const ease=x=>x*x*(3-2*x);
const easeOut=x=>1-(1-x)**3;
const mix=(a,b,p)=>a+(b-a)*p;
const stationParts=['floor','base','lid'];
const stationAsset=id=>'/RuleWars/assets/station/vault-'+id+'.png';
function image(id,source=cosmeticAsset(id)){
 if(!cache.has(id)){
  const img=new Image();
  const ready=new Promise(resolve=>{
   img.onload=()=>resolve();img.onerror=()=>resolve();
  });
  img.src=source;cache.set(id,img);readiness.set(id,ready);
 }
 return cache.get(id);
}
function paint(ctx,id,...args){
 const img=image(id);
 if(img.complete&&img.naturalWidth)ctx.drawImage(img,...args);
}
let loaded;
export function preloadVault(){
 if(!loaded){
  stationParts.forEach(id=>image('station-'+id,stationAsset(id)));
  image('stage-origin');
  loaded=Promise.all([...stationParts.map(id=>readiness.get('station-'+id)),readiness.get('stage-origin')]);
 }
 return loaded;
}
const dot=(ctx,x,y,size,color)=>{
 ctx.fillStyle=color;ctx.fillRect(Math.round(x),Math.round(y),size,size);
};
function pixelRing(ctx,x,y,r,color,alpha=1){
 ctx.save();ctx.globalAlpha*=alpha;
 for(let i=0;i<40;i++){
  const a=i*Math.PI/20;
  dot(ctx,x+Math.cos(a)*r,y+Math.sin(a)*r*.24,i%5?1:2,color);
 }
 ctx.restore();
}
function chest(ctx,t,idle,accent='#9cd7f5'){
 const lift=idle?Math.round(Math.sin(t*2.3)*2):Math.round(8*ease(segment(t,.05,.47)));
 const lockLeft=idle?0:ease(segment(t,.28,.62)),lockRight=idle?0:ease(segment(t,.49,.74));
 const charge=idle?.24+.15*Math.sin(t*2.8):ease(segment(t,.71,1.24));
 const slit=idle?0:ease(segment(t,1.2,1.67));
 const open=idle?0:ease(segment(t,1.64,2.07));
 const fade=idle?1:1-.88*ease(segment(t,2.43,3.25));
 for(const id of stationParts)image('station-'+id,stationAsset(id));
 paint(ctx,'station-floor',0,0,192,128);
 ctx.save();ctx.globalAlpha=fade;ctx.translate(0,-lift);
 for(let i=0;i<19;i++){
  const x=23+i*8;dot(ctx,x,110,2,charge>i/19?accent:'#4c4e75');
 }
 if(slit){
  const edges=5+open*10;
  for(let i=0;i<16;i++){
   dot(ctx,32+i*8,61-edges-(i*5)%Math.floor(edges+1),i%3===0?3:1,i%2?accent:'#f6eaff');
  }
  const pulse=ease(segment(t,1.63,2.63));
  pixelRing(ctx,96,106,18+67*pulse,accent,(1-pulse)*charge);
 }
 paint(ctx,'station-lid',0,-Math.round(open*34),192,128);
 paint(ctx,'station-base',0,0,192,128);
 for(const [x,k] of [[54,lockLeft],[138,lockRight]]){
  const step=Math.round(k*10)*(x<96?-1:1);
  ctx.fillStyle='#2e3053';ctx.fillRect(x+step-8,65,16,13);
  ctx.fillStyle='#9ba9c2';ctx.fillRect(x+step-7,65,14,3);
  ctx.fillStyle=accent;ctx.fillRect(x+step-3,70,6,5);
  ctx.fillStyle='#fcf0ff';ctx.fillRect(x+step-3,70,2,2);
 }
 ctx.globalAlpha*=charge;
 dot(ctx,93,79,6,'#e4d1fb');dot(ctx,95,81,3,'#fff1ff');
 ctx.restore();
}
export function idleVault(ctx,t,reduced=false){
 ctx.clearRect(0,0,width,height);paint(ctx,'stage-origin',0,0);
 chest(ctx,reduced?0:t,true);
}

function particles(){
 const pool=Array.from({length:139},(_,i)=>({
  i,angle:i*2.39996323,seed:(i*37%101)/101,delay:(i*53%73)/73
 }));
 return {
  draw(ctx,t,skin,foreground){
   if(t>=.3&&t<.84&&foreground){
    for(const [at,x] of [[.30,56],[.40,131]]){
     const p=segment(t,at,at+.25);if(!p||p===1)continue;
     for(let i=0;i<7;i++){
      const q=pool[i];dot(ctx,x+Math.cos(q.angle)*(4+13*p),63+Math.sin(q.angle)*10*p+6*p*p,i%3?1:2,i%2?'#d6fff4':'#ffd791');
     }
    }
   }
   if(t>=.84&&t<1.64&&!foreground){
    for(let i=0;i<28;i++){
     const q=pool[i],p=segment(t,.84+q.delay*.21,1.48+q.delay*.15),a=q.angle+p*2.3,r=(50+29*q.seed)*(1-ease(p));
     if(p>0&&p<1)dot(ctx,center+Math.cos(a)*r,73+Math.sin(a)*r*.54,1+i%2,i%3?'#a8fafa':'#dfb9ff');
    }
   }
   if(t>=1.87&&t<3.28){
    for(let i=28;i<98;i++){
     const q=pool[i],isFront=i%2===0;if(isFront!==foreground)continue;
     const age=t-1.87-q.delay*.18,life=.43+q.seed*.74,smoke=i>90;
     if(age<=0||age>=life)continue;
     const speed=(29+q.seed*76)*(smoke?.38:isFront?1:.68);
     const x=center+Math.cos(q.angle)*age*speed;
     const y=68+Math.sin(q.angle)*age*speed*.57-age*(smoke?26:48)+age*age*(smoke?2:47);
     ctx.globalAlpha=smoke?.34*(1-age/life):Math.min(1,(1-age/life)*2);
     dot(ctx,x,y,smoke?3+Math.floor(age*4):i<67?1+i%3:1,smoke?'#9e9ba9':i%5===0?skin.color:i%2?'#e6fff4':'#a1d3ed');
    }
    ctx.globalAlpha=1;
   }
   if(t>=2.05&&t<2.75&&foreground){
    const p=easeOut(segment(t,2.05,2.75));
    for(let i=98;i<139;i++){
     const q=pool[i],r=(1-p)*(22+56*q.seed);
     dot(ctx,center+Math.cos(q.angle+p)*r,57+Math.sin(q.angle+p)*r*.7,1+i%2,i%2?skin.color:skin.flash);
    }
   }
  }
 };
}
function themed(ctx,t,skin){
 const alpha=ease(segment(t,2.06,2.7));
 if(!alpha)return;
 ctx.save();ctx.globalAlpha=alpha*.8;
 const {theme,color,flash}=skin;
 for(let i=0;i<20;i++){
  const base=26+(i*47)%140;
  const p=(t*(.14+(i%4)*.04)+(i*13%23)/23)%1;
  let x=base,y=0;
  switch(theme){
   case 'ember':
    y=109-p*94;x+=Math.sin(p*9+i)*5;dot(ctx,x,y,2,i%2?color:flash);dot(ctx,x,y+3,1,'#b64d39');break;
   case 'frost':
    y=12+p*99;x+=Math.sin(t*4+i)*6;dot(ctx,x-1,y,3,color);dot(ctx,x,y-1,1,flash);break;
   case 'abyss':
    y=107-83*p;x+=Math.sin(t*3+i)*7;ctx.strokeStyle=i%2?flash:color;ctx.strokeRect(Math.round(x)+.5,Math.round(y)+.5,3,3);break;
   case 'thunder':
    y=26+(i*17)%78;x+=p*10;for(let j=0;j<5;j++)dot(ctx,x+j*2,y+(j%3)*2,1,j===2?flash:color);break;
   case 'gold':
    y=23+(i*17)%72;x+=p*7;dot(ctx,x,y,p>.65?3:1,p>.55?flash:color);break;
   case 'void':
    x+=Math.sin(p*6+i)*15;y=63+Math.cos(p*6+i)*31;dot(ctx,x,y,i%3===0?3:1,color);break;
   case 'jade':
    x+=Math.sin(p*7+i)*8;y=18+p*86;dot(ctx,x,y,2,color);dot(ctx,x+2,y-1,1,flash);break;
   case 'arcade':
    y=12+p*100;ctx.fillStyle=i%2?color:flash;ctx.fillRect(x,Math.round(y),3,1);dot(ctx,x+5,y,1,color);break;
   case 'star':
    x+=p*16;y=22+(i*17)%67+p*11;dot(ctx,x,y,2,flash);dot(ctx,x-3,y-2,1,color);break;
   default:
    x+=p*11;y=23+(i*19)%73;dot(ctx,x,y,2,color);if(i%3===0){ctx.fillStyle=flash;ctx.fillRect(Math.round(x)-4,Math.round(y),4,1);}break;
  }
 }
 ctx.restore();
}
export function vaultScene(ctx,skin){
 const chamber=skin.tier==='rare'?['left','right','lift'].map(part=>image('refit-'+part,'/RuleWars/assets/refit/vault-'+part+'.png')):[];
 const paintChamber=(t,reduced)=>{
  if(!chamber.length)return;
  const release=ease(segment(t,1.08,1.75)),deploy=ease(segment(t,.15,.65)),lift=ease(segment(t,1.9,2.6));
  const retreat=ease(segment(t,2.31,3.00));
  for(let i=0;i<2;i++){
   const x=i===0?Math.round(-38+22*deploy-15*release):Math.round(174-22*deploy+15*release);
   const img=chamber[i];if(img.complete&&img.naturalWidth)ctx.drawImage(img,x,24,56,74);
  }
  const podium=chamber[2];
  if(lift>0&&podium.complete&&podium.naturalWidth){
   const y=Math.round(128-37*lift+7*retreat);
   ctx.drawImage(podium,59,y,74,50);
  }
 };
 const pool=particles();
 const ornament=image('stage-'+skin.theme),item=image(skin.id);
 return {
  get ready(){return ornament.complete&&item.complete;},
  draw(t,reduced=false){
   ctx.clearRect(0,0,width,height);
   const focus=ease(segment(t,0,.3)),deco=ease(segment(t,2.05,2.75));
   const bg=1+.04*focus;
   ctx.fillStyle='#14263b';ctx.fillRect(0,0,width,height);
   paint(ctx,'stage-origin',center-width*bg/2,64-height*bg/2,width*bg,height*bg);
   ctx.fillStyle='#0e172b';ctx.globalAlpha=.4*focus*(1-deco);ctx.fillRect(0,0,width,height);
   ctx.globalAlpha=deco;paint(ctx,'stage-'+skin.theme,0,0);ctx.globalAlpha=1;
   if(!reduced){themed(ctx,t,skin);pool.draw(ctx,t,skin,false);}
   const rare=skin.tier==='rare',green=skin.tier==='uncommon';
   const accent=rare?'#ffd779':green?'#55ffd2':'#a8dcff';
   if(!reduced&&t>.5){
    for(let j=0;j<(rare?3:green?2:1);j++){
     const r=24+(t*29+j*14)%49;
     pixelRing(ctx,96,66,r,rare&&j===1?'#c88cff':accent,.5*(1-(r-24)/49));
     for(let i=0;i<12;i++){
      const a=t+j+i*Math.PI/6;
      dot(ctx,96+Math.cos(a)*r,66+Math.sin(a)*r*.75,i%3?1:2,accent);
     }
    }
   }
   // Move the two banks of contact pins apart before assembling the prize.
   if(!reduced&&(green||rare)&&t>.32){
    const charge=segment(t,.32,1.45),spread=ease(segment(t,1.45,2.28));
    const count=rare?8:5;
    for(const sign of [-1,1])for(let j=0;j<count;j++){
     const rung=Math.min(1,Math.max(0,charge*count-j));
     const x=Math.round(center+sign*(83-14*rung+11*spread));
     const y=Math.round(97-j*10-spread*6);
     ctx.fillStyle='#0e1625';ctx.fillRect(x-6,y-4,13,9);
     ctx.fillStyle=rare?'#775382':'#356164';ctx.fillRect(x-5,y-3,11,6);
     ctx.fillStyle='#e1eaff';ctx.fillRect(x-5,y-3,8,1);
     ctx.fillStyle=rung>.8?accent:'#26394b';ctx.fillRect(x-2,y-2,5,4);
     if(rare&&rung>.9)dot(ctx,x-6*sign,y+((j+Math.floor(t*15))%9)-4,2,'#ce9eff');
    }
   }
   paintChamber(t,reduced);
   chest(ctx,t,false,accent);
   if(!reduced)pool.draw(ctx,t,skin,true);
   if(t>=2.05){
    const p=easeOut(segment(t,2.05,2.75)),size=mix(26,64,p);
    const x=center-size/2,y=mix(80,53,p)-size/2+(reduced?0:Math.sin(t*3)*.8);
    if(p<1){
     ctx.save();ctx.globalAlpha=(1-p)*.7;
     const radius=size*.48;
     for(let i=0;i<18;i++){
      const a=i*Math.PI/9;dot(ctx,center+Math.cos(a)*radius,y+size/2+Math.sin(a)*radius,2,skin.flash);
     }
     ctx.restore();
    }
    if(rare&&t<2.75&&!reduced&&item.naturalWidth){
     const u=segment(t,2.05,2.75),k=item.naturalWidth/8;
     for(let i=0;i<64;i++){
      const col=i%8,row=i>>3,fall=1-clamp(u*1.5-((i*7)%11)/22);
      ctx.drawImage(item,col*k,row*k,k,k,Math.round(64+col*8+(col-3.5)*21*fall),Math.round(21+row*8+(row-3.5)*16*fall),8,8);
     }
    }else{
     ctx.globalAlpha=p;paint(ctx,skin.id,Math.round(x),Math.round(y),Math.round(size),Math.round(size));ctx.globalAlpha=1;
    }
    if(rare){ctx.fillStyle=accent;ctx.fillRect(61,92,70,2);ctx.fillStyle='#b17cff';ctx.fillRect(67,95,58,3);}
    const scan=t>3.4?(t-3.4)%3.3/.68:segment(t,2.65,3.25);
    if(!reduced&&scan>0&&scan<1){
     ctx.globalAlpha=Math.sin(scan*Math.PI)*.68;
     for(let i=0;i<7;i++)dot(ctx,center-21+i*6,y+size*(1-scan)+i*.6,2,skin.flash);
     ctx.globalAlpha=1;
    }
   }
  }
 };
}
