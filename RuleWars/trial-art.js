const signature={industrial:'#68b9be',molten:'#f8a268',frost:'#bcf0ff',storm:'#f7d37d',source:'#cfb2ff'};
export function paintTrialFloor(ctx,trial,image,width,height){
 const name=trial.theme;
 const atlas=image('trial/'+name);
 ctx.fillStyle='#19222d';ctx.fillRect(0,0,width,height);
 if(!atlas?.complete)return false;
 if(!atlas.naturalWidth)return true;
 for(let y=0;y<Math.ceil(height/32);y++)for(let x=0;x<Math.ceil(width/32);x++){
  const index=(x*11+y*17+x*y*7+trial.seed%24)%24;
  ctx.drawImage(atlas,index%6*32,Math.floor(index/6)*32,32,32,x*32,y*32,32,32);
 }
 ctx.fillStyle='#09131a';ctx.fillRect(0,0,width,8);ctx.fillRect(0,height-8,width,8);
 const color=trial.kind==='boss'?'#ffac83':trial.kind==='elite'?'#d4a4ff':signature[name];
 ctx.strokeStyle=color;ctx.strokeRect(8.5,8.5,width-17,height-17);
 ctx.fillStyle=color;
 for(const x of [10,width-32])for(const y of [10,height-20])ctx.fillRect(x,y,22,2);
 return true;
}
export function paintTrialSignals(ctx,trial,t,width,height){
 const color=signature[trial.theme];
 ctx.fillStyle=color;
 if(trial.kind!=='normal'){
  ctx.globalAlpha=.4+Math.sin(t*4)*.23;
  for(let i=0;i<12;i++){const x=18+i*(width-40)/12;ctx.fillRect(x,11,14,3);ctx.fillRect(width-x-14,height-14,14,3);}
  ctx.globalAlpha=1;
 }
 ctx.globalAlpha=.45;
 for(let i=0;i<14;i++){
  const x=(i*71+t*(trial.theme==='storm'?32:10))%width;
  const y=(i*49+t*(trial.theme==='frost'?12:-4)+height*5)%height;
  ctx.fillRect(x,y,2+(i%3),trial.theme==='frost'?2:1);
 }
 ctx.globalAlpha=1;
}
