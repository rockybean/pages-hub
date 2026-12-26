import {localizedText,number} from './i18n.js';
import {cosmeticAsset,vaultConfig} from './cosmetics.js';

const art=new Map();
const bays=[[63,126],[123,58],[200,48],[277,58],[337,126]];
const center=[200,140];
const max=vaultConfig.exchange;
const seconds={exchange:2.3,duplicate:2.4};
const progress=(t,start,end)=>Math.max(0,Math.min((t-start)/(end-start),1));
const ease=t=>t*t*(3-2*t);
const mix=(a,b,t)=>a+(b-a)*t;
const frame=(t,count)=>Math.floor(t*10)%count;
const sprite=(name)=>name.startsWith('crystal-')?'/RuleWars/assets/interstellar/supplies/shard.png':'/RuleWars/assets/station/'+name+'.png';

function image(url){
 if(!art.has(url)){const im=new Image();im.src=url;art.set(url,im);}
 return art.get(url);
}
function paint(ctx,url,...args){
 const im=image(url);
 if(im.complete&&im.naturalWidth)ctx.drawImage(im,...args.map(Math.round));
}
function point(ctx,x,y,color,size=2){
 ctx.fillStyle=color;ctx.fillRect(Math.round(x),Math.round(y),size,size);
}
function arcTo(from,to,i,p){
 return [mix(from[0],to[0],p)+Math.sin(p*Math.PI)*(i-2)*13,mix(from[1],to[1],p)-Math.sin(p*Math.PI)*17];
}
function sparks(ctx,x,y,t,color,id,n=16){
 if(t<=0||t>=1)return;
 ctx.save();ctx.globalAlpha=(1-t)*.9;
 for(let i=0;i<n;i++){
  const a=(i*17+id)*.83,r=(8+(i*19)%39)*t;
  point(ctx,x+Math.cos(a)*r,y+Math.sin(a)*r*.67,color,i%3===0?3:2);
 }
 ctx.restore();
}
function ring(ctx,x,y,r,c,alpha){
 ctx.save();ctx.globalAlpha=alpha;
 for(let i=0;i<52;i++){
  const a=i*Math.PI/26;
  point(ctx,x+Math.cos(a)*r,y+Math.sin(a)*r*.58,c,i%3===0?2:1);
 }
 ctx.restore();
}
export function fusionSlots(shards){
 const label=localizedText('economy.shardAmount',{n:shards});
 const slots=bays.map((_,i)=>'<i'+(i<shards?' class="charged"':'')+' aria-hidden="true"><img src="/RuleWars/assets/interstellar/supplies/shard.png" alt=""></i>').join('');
 return '<div class="fusion-meter" aria-label="'+label+'"><span aria-hidden="true">'+slots+'</span><b dir="ltr">'+number(shards)+'</b></div>';
}
export function fusionScene(canvas,{shards,kind='standby',skin}){
 const ctx=canvas.getContext('2d',{alpha:false});
 const strength=Math.min(max,shards),until=seconds[kind];
 const skinArt=skin?new URL(cosmeticAsset(skin.id),document.baseURI).href:null;
 canvas.width=400;canvas.height=248;ctx.imageSmoothingEnabled=false;
 for(const name of ['fusion-deck','slot','reactor',...Array.from({length:10},(_,i)=>'crystal-'+i)])image(sprite(name));
 if(skinArt)image(skinArt);
 function draw(t,still=false){
  const settled=until!==undefined&&t>=until;
  const time=still?0:t;
  const exchange=kind==='exchange',duplicate=kind==='duplicate';
  const activity=exchange?1-progress(t,1,1.55):strength/max;
  ctx.fillStyle='#101c33';ctx.fillRect(0,0,400,248);
  paint(ctx,sprite('fusion-deck'),0,0);
  for(let i=0;i<bays.length;i++){
   const [x,y]=bays[i],joint=136+32*i,lit=exchange||i<strength;
   ctx.beginPath();ctx.moveTo(x,y+25);ctx.lineTo(x,y+43);
   ctx.lineTo(joint,center[1]+43);ctx.lineTo(center[0],center[1]+22);
   ctx.strokeStyle='#100e27';ctx.lineWidth=7;ctx.stroke();
   ctx.strokeStyle=lit&&activity?'#8458c4':'#3b3a63';ctx.lineWidth=3;ctx.stroke();
   if(lit&&activity&&!still){
    const p=(time*.55+i*.18)%1;
    point(ctx,mix(x,center[0],p),mix(y+37,center[1]+21,p),'#dcd0ff',2);
   }
  }
  const [cx,cy]=center;
  const pulse=.55+.28*Math.sin(time*6);
  if(strength>=3||exchange||duplicate){
   ring(ctx,cx,cy+11,36+8*pulse,'#b28aef',activity*pulse);
   if(strength>=4)for(let i=0;i<8;i++){
    const a=time*.7+i*Math.PI/4;
    point(ctx,cx+Math.cos(a)*43,cy+12+Math.sin(a)*25,'#cdaef3',3);
   }
  }
  const showing=exchange&&t>=1.55;
  ctx.globalAlpha=showing?.24+.76*(1-progress(t,1.55,2)):1;
  paint(ctx,sprite('reactor'),cx-48,cy-48);
  ctx.globalAlpha=1;
  for(let i=0;i<bays.length;i++){
   const [x,y]=bays[i];
   const travel=exchange&&!settled?ease(progress(t,.25+i*.047,1)):0;
   const arrived=!duplicate||i!==Math.min(max-1,strength-1)||t>=1.82;
   const present=exchange?t<1.08||settled&&i<strength:i<strength&&arrived;
   paint(ctx,sprite('slot'),x-29,y-32,58,71);
   if(!present){
    ctx.globalAlpha=.24;paint(ctx,sprite('crystal-0'),x-29,y-32,58,71);ctx.globalAlpha=1;
   }else{
    const target=arcTo([x,y],center,i,travel);
    ctx.globalAlpha=exchange&&!settled?1-progress(t,1,1.13):1;
    const size=exchange?mix(58,31,travel):58;
    paint(ctx,sprite('crystal-'+frame(time+i*.19,10)),target[0]-size/2,target[1]-size*.55,size,size*1.22);
    ctx.globalAlpha=1;
   }
  }
  if(exchange){
   sparks(ctx,cx,cy,progress(t,1,1.58),'#ebc9ff',3,48);
   const wave=progress(t,1.35,1.86);
   ring(ctx,cx,cy,28+98*wave,'#d39dff',1-wave);
   if(skinArt&&showing){
    const assembled=ease(progress(t,1.55,2)),side=70;
    const cut=Math.floor(side*assembled);
    ctx.save();ctx.beginPath();
    for(let x=0;x<side;x+=5)ctx.rect(cx-35+x,cy+24-cut+Math.floor((x*13)%11*(1-assembled)),5,cut);
    ctx.clip();paint(ctx,skinArt,cx-35,cy-45,side,side);ctx.restore();
    sparks(ctx,cx,cy-4,progress(t,1.54,2.22),skin.flash,7,34);
   }
  }
  if(duplicate&&skinArt&&!settled){
   const cut=progress(t,.35,.96),side=68-32*cut;
   ctx.globalAlpha=1-cut;paint(ctx,skinArt,cx-side/2,cy-side/2,side,side);ctx.globalAlpha=1;
   sparks(ctx,cx,cy,progress(t,.48,1.36),skin.flash,4,38);
   const to=bays[Math.max(0,strength-1)];
   if(t>=.88&&t<1.82){
    const transfer=ease(progress(t,.88,1.82));
    const [x,y]=arcTo(center,to,4,transfer);
    paint(ctx,sprite('crystal-'+frame(time,10)),x-24,y-26,48,59);
    sparks(ctx,x,y,.44,'#edb8ff',5,10);
   }
  }
 }
 return {draw,duration:until,get ready(){return [...art.values()].every(im=>im.complete);}};
}
