const PVP_MAPS=[
{id:'ruins',name:'星环废墟',english:'Orbital Ruins',color:'#70bfc5',background:'#102b36',description:'中央断墙与侧翼石柱，绕过掩体寻找射击角度。',obstacles:[{x:465,y:260,w:70,h:180},{x:245,y:100,w:90,h:100},{x:665,y:500,w:90,h:100},{x:245,y:500,w:90,h:100},{x:665,y:100,w:90,h:100}]},
{id:'ice',name:'冰川裂谷',english:'Glacier Rift',color:'#a2d6ff',background:'#132a44',description:'狭长冰墙分割通道，利用开口穿梭。',obstacles:[{x:305,y:80,w:55,h:220},{x:640,y:400,w:55,h:220},{x:305,y:400,w:55,h:220},{x:640,y:80,w:55,h:220},{x:440,y:315,w:120,h:70}]},
{id:'forge',name:'熔岩工厂',english:'Lava Foundry',color:'#efaa76',background:'#30232a',description:'大型设备构成折线路线，直线火力会被挡住。',obstacles:[{x:225,y:180,w:180,h:65},{x:595,y:455,w:180,h:65},{x:225,y:455,w:180,h:65},{x:595,y:180,w:180,h:65},{x:465,y:90,w:70,h:140},{x:465,y:470,w:70,h:140}]},
{id:'desert',name:'沙海遗迹',english:'Desert Relics',color:'#d7bf8c',background:'#2e2b24',description:'分散的遗迹掩体，射击路线多变。',obstacles:[{x:285,y:140,w:80,h:80},{x:635,y:480,w:80,h:80},{x:285,y:480,w:80,h:80},{x:635,y:140,w:80,h:80},{x:460,y:310,w:80,h:80},{x:150,y:315,w:60,h:70},{x:790,y:315,w:60,h:70}]},
{id:'aurora',name:'极光要塞',english:'Aurora Citadel',color:'#a8b4f1',background:'#242542',description:'交错的防御墙与中央开口，适合快速变向。',obstacles:[{x:240,y:100,w:70,h:180},{x:690,y:420,w:70,h:180},{x:240,y:420,w:70,h:180},{x:690,y:100,w:70,h:180},{x:415,y:175,w:170,h:55},{x:415,y:470,w:170,h:55}]}
];
const PVP_RULES={width:1000,height:700,radius:19,speed:285,bulletSpeed:650,bulletDamage:50,shotInterval:.28,reward:50};
function pvpNewState(mapId,participants,now){return{mapId,phase:'waiting',updatedAt:now,startsAt:0,winner:null,reason:'',tick:0,bulletId:0,bullets:[],players:participants.map((p,i)=>({id:p.id,name:p.display_name,skin:p.equipped_skin||'default',official:Number(p.id)===1,x:i?890:110,y:350,hp:1000,ready:false,lastSeen:now,lastInputAt:now,ack:0,input:{dx:0,dy:0},cooldown:0,epoch:p.score_epoch}))}}
function pvpBlocked(x,y,r,map){return map.obstacles.some(o=>{const cx=Math.max(o.x,Math.min(o.x+o.w,x)),cy=Math.max(o.y,Math.min(o.y+o.h,y));return(x-cx)**2+(y-cy)**2<r*r})}
function pvpMove(player,input,dt,map){let dx=input?.dx||0,dy=input?.dy||0;if(input?.target){dx=input.target.x-player.x;dy=input.target.y-player.y;const d=Math.hypot(dx,dy);if(d<1)return;dx/=d;dy/=d;const step=Math.min(d,PVP_RULES.speed*dt);dx*=step;dy*=step}else{const length=Math.hypot(dx,dy);if(length>1){dx/=length;dy/=length}dx*=PVP_RULES.speed*dt;dy*=PVP_RULES.speed*dt}const r=PVP_RULES.radius,nx=Math.max(r,Math.min(1000-r,player.x+dx)),ny=Math.max(r,Math.min(700-r,player.y+dy));if(!pvpBlocked(nx,player.y,r,map))player.x=nx;if(!pvpBlocked(player.x,ny,r,map))player.y=ny}
function pvpAdvance(state,now){
 if(state.phase==='finished'){state.updatedAt=now;return state}const map=PVP_MAPS.find(m=>m.id===state.mapId);
 if(state.phase==='waiting'){if(state.players.every(p=>p.ready)){state.phase='countdown';state.startsAt=now+3000}state.updatedAt=now;return state}
 if(state.phase==='countdown'&&now<state.startsAt){state.updatedAt=now;return state}if(state.phase==='countdown'){state.phase='active';state.updatedAt=Math.max(state.updatedAt,state.startsAt)}
 for(let time=Math.max(state.updatedAt,now-2000);time<now&&state.phase==='active';){const dt=Math.min(1/60,(now-time)/1000);time+=dt*1000;state.tick++;
  pvpStep(state,dt,time);
 }
 state.updatedAt=now;return state;
}

function pvpStep(state,dt=1/60,time=0){const map=PVP_MAPS.find(m=>m.id===state.mapId);
  for(let i=0;i<2;i++){const p=state.players[i],opponent=state.players[1-i];const online=state.protocol===2||time-p.lastSeen<1500;pvpMove(p,online?p.input:{dx:0,dy:0},dt,map);p.cooldown=Math.max(0,p.cooldown-dt);if(online&&p.cooldown<=0){p.cooldown+=PVP_RULES.shotInterval;const angle=Math.atan2(opponent.y-p.y,opponent.x-p.x),vx=Math.cos(angle)*650,vy=Math.sin(angle)*650;for(const side of[-1,1])state.bullets.push({id:++state.bulletId,owner:i,x:p.x+Math.cos(angle)*25-Math.sin(angle)*side*7,y:p.y+Math.sin(angle)*25+Math.cos(angle)*side*7,vx,vy,life:2.5})}}
  const hits=[0,0];for(const b of state.bullets){b.life-=dt;b.x+=b.vx*dt;b.y+=b.vy*dt;if(b.x<0||b.y<0||b.x>1000||b.y>700||pvpBlocked(b.x,b.y,3,map)){b.life=0;continue}const target=state.players[1-b.owner];if(b.life>0&&Math.hypot(b.x-target.x,b.y-target.y)<22){hits[1-b.owner]+=50;b.life=0}}
  state.bullets=state.bullets.filter(b=>b.life>0);for(let i=0;i<2;i++)state.players[i].hp=Math.max(0,state.players[i].hp-hits[i]);
  if(state.players.some(p=>p.hp<=0)){state.phase='finished';state.reason='hp';state.winner=state.players[0].hp===0&&state.players[1].hp===0?null:state.players[0].hp>0?0:1}
}
function pvpReplay(state,through,streams=state.streams){
 if(!state.startsAt||state.phase==='finished')return state;state.phase='active';state.frame=state.frame||0;
 const events=streams.map(s=>s.events||[]),cursors=[0,0];
 for(let i=0;i<2;i++)while(cursors[i]<events[i].length&&events[i][cursors[i]].frame<=state.frame){state.players[i].input=events[i][cursors[i]++].input}
 while(state.frame<through&&state.phase==='active'){
  const next=state.frame+1;for(let i=0;i<2;i++)while(cursors[i]<events[i].length&&events[i][cursors[i]].frame<=next)state.players[i].input=events[i][cursors[i]++].input;
  state.frame=next;state.tick++;pvpStep(state);state.updatedAt=state.startsAt+state.frame*1000/60;
 }
 return state;
}
