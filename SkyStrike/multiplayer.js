'use strict';
const pvpSoloStart=start,pvpBaseMenu=mainMenu,pvpBasePause=pause;
const pvpText=s=>window.gameI18n?.t(s)||s;
let duel=null,queueTimer=null,queueToken=0,queueBusy=false,queueMap='ruins',pvpSeq=0,pvpInFlight=false,pvpLastSend=0,pvpPointer=null,pvpHistory=[],pvpView=null,pvpCorrection=null,pvpPeer=null,pvpChannel=null,pvpPeerSample=null,pvpSignalTimer=null,pvpSignalOut=[],pvpSignalAfter=0,pvpSignalBusy=false,pvpIce=[],pvpConnectionSent=0;
function pvpClose(id){if($(id).open)$(id).close()}
function pvpOpen(id){document.activeElement?.blur();$(id).showModal()}
function pvpError(message){$('pvpError').textContent=message}
start=function(){if(state!=='ready'&&state!=='over')return pvpSoloStart();if(!account){showAccount();return}pvpOpen('modeDialog');$('multiMode').disabled=!!account.isBanned};
$('singleMode').onclick=()=>{pvpClose('modeDialog');pvpSoloStart()};
$('multiMode').onclick=()=>{pvpClose('modeDialog');pvpMaps()};
$('closeMode').onclick=()=>pvpClose('modeDialog');
function pvpMaps(){pvpError('');$('pvpMapGrid').replaceChildren();for(const map of PVP_MAPS){const card=document.createElement('button');card.type='button';card.className='pvp-map';const preview=document.createElement('canvas');preview.width=300;preview.height=210;pvpMapPaint(preview.getContext('2d'),map,300,210,0);const name=document.createElement('b');name.textContent=map.name;card.append(preview,name);card.onclick=()=>pvpQueue(map.id);$('pvpMapGrid').append(card)}pvpOpen('mapsDialog')}
$('closeMaps').onclick=()=>pvpClose('mapsDialog');
async function pvpQueue(mapId){if(queueBusy||!account||account.isBanned)return;queueBusy=true;queueMap=mapId;const token=++queueToken;pvpClose('mapsDialog');$('queueMapName').textContent=PVP_MAPS.find(m=>m.id===mapId).name;$('queueStatus').textContent='正在寻找同地图的对手…';pvpOpen('queueDialog');try{await finishCoinRun(true);if(token===queueToken)await pvpQueuePoll(token)}catch(error){$('queueStatus').textContent=error.message}finally{queueBusy=false}}
async function pvpQueuePoll(token){if(token!==queueToken)return;try{const sent=performance.now();const response=await apiCall('pvp/queue',{map:queueMap,protocol:2});if(token!==queueToken){await apiCall('pvp/cancel',{}).catch(()=>{});return}if(response.matchId){pvpClose('queueDialog');pvpEnter(response,performance.now()-sent);return}$('queueStatus').textContent='正在寻找同地图的对手…'}catch(error){if(token===queueToken)$('queueStatus').textContent=error.message}if(token===queueToken)queueTimer=setTimeout(()=>pvpQueuePoll(token),1200)}
async function pvpCancelQueue(){++queueToken;clearTimeout(queueTimer);pvpClose('queueDialog');try{await apiCall('pvp/cancel',{})}catch(error){notifyMail(error.message)}}
$('cancelQueue').onclick=pvpCancelQueue;$('queueDialog').addEventListener('cancel',e=>{e.preventDefault();pvpCancelQueue()});
function pvpEnter(response,rtt=0){pvpCleanup();resetEvents();state='pvp';$('progressHUD').hidden=true;window.chatBridge?.sync();enemies=[];bullets=[];hostile=[];particles=[];keys={};pointer=null;pvpPointer=null;$('overlay').style.display='none';$('pause').hidden=false;$('pause').textContent='Ⅱ';$('flight').textContent='双人对战';$('battleCoins').hidden=true;$('scoreLabel').textContent='对战生命';$('wave').textContent='PVP / 1 VS 1';duel={id:response.matchId,you:response.you,revision:-1,samples:[],received:performance.now(),rtt,finished:false};pvpSeq=response.state.players[response.you].ack;pvpLastSend=0;pvpAccept(response,rtt);unlockAudio();applyVolumes();if(!duel.finished)pvpSetupPeer()}
function pvpLegacyAccept(response,rtt){if(!duel||response.matchId!==duel.id||response.revision<duel.revision)return;const now=performance.now();duel.revision=response.revision;pvpSeq=Math.max(pvpSeq,response.state.players[duel.you].ack);duel.rtt=rtt||duel.rtt;const previous=duel.state;duel.hitTimes=duel.hitTimes||[0,0];if(previous)response.state.players.forEach((p,i)=>{if(p.hp<previous.players[i].hp){duel.hitTimes[i]=now;tone(i===duel.you?130:420,.045,'triangle',.022)}});duel.state=response.state;duel.received=now;duel.serverNow=response.serverNow;duel.samples.push({time:response.state.updatedAt,players:response.state.players.map(p=>({x:p.x,y:p.y}))});duel.samples=duel.samples.slice(-12);acceptCoinWallet(response.wallet);$('battleCoins').hidden=true;const me=response.state.players[duel.you];if(!pvpView)pvpView={x:me.x,y:me.y};else{const predicted={x:me.x,y:me.y},cut=now-rtt/2,map=PVP_MAPS.find(m=>m.id===response.state.mapId);for(const h of pvpHistory){if(h.end>cut)pvpMove(predicted,h.input,Math.min(.05,(h.end-Math.max(h.start,cut))/1000),map)}pvpCorrection=predicted}pvpHistory=pvpHistory.filter(h=>h.end>now-1000);$('score').textContent=Math.ceil(me.hp)+' / 1000';$('pvpConnection').textContent=pvpChannel?.readyState==='open'?'直连加速':'服务端同步';$('pvpPing').textContent=Math.round(duel.rtt)+' ms';if(response.state.phase==='finished'&&!duel.finished){duel.finished=true;keys={};pvpPointer=null;pvpClose('pvpPauseDialog');const win=response.state.winner===duel.you,draw=response.state.winner===null;$('pvpResultTitle').textContent=draw?'对战结束':win?'对战胜利':'对战失败';$('pvpResultReward').textContent=win?'胜利奖励：50 蓝币已入账':draw?'本局平局，不结算奖励':'调整战术，再战一局。';pvpOpen('pvpResultDialog');pvpStopPeer();tone(win?880:180,.3,'triangle',.05)}}
function pvpInput(){if(document.hidden||$('pvpPauseDialog').open||$('settings').open)return{dx:0,dy:0};const dx=(keys.d||keys.ArrowRight?1:0)-(keys.a||keys.ArrowLeft?1:0),dy=(keys.s||keys.ArrowDown?1:0)-(keys.w||keys.ArrowUp?1:0);return dx||dy?{dx,dy}:pvpPointer?{target:{...pvpPointer}}:{dx:0,dy:0}}
async function pvpLegacySend(){if(!duel||duel.finished||pvpInFlight)return;pvpInFlight=true;const id=duel.id,sent=performance.now(),seq=++pvpSeq;try{const response=await apiCall('pvp/tick',{matchId:id,seq,input:pvpInput()});if(duel?.id===id){pvpAccept(response,performance.now()-sent);$('pvpNetworkError').hidden=true}}catch(error){if(duel?.id===id){if(account?.isBanned){mainMenu();return}$('pvpNetworkError').hidden=false;$('pvpNetworkError').textContent=error.message}}finally{if(duel?.id===id)pvpInFlight=false}}
function pvpLegacyUpdate(dt){if(!duel)return;const now=performance.now();if(!duel.finished&&now-pvpLastSend>100){pvpLastSend=now;pvpSend()}const input=pvpInput(),map=PVP_MAPS.find(m=>m.id===duel.state.mapId);if(duel.state.phase==='active'&&!duel.finished){pvpMove(pvpView,input,dt,map);pvpHistory.push({start:now-dt*1000,end:now,input});pvpHistory=pvpHistory.filter(h=>h.end>now-1000);if(pvpCorrection){pvpMove(pvpCorrection,input,dt,map);const distance=Math.hypot(pvpView.x-pvpCorrection.x,pvpView.y-pvpCorrection.y),k=distance>120?1:1-Math.exp(-dt*10),nx=pvpView.x+(pvpCorrection.x-pvpView.x)*k,ny=pvpView.y+(pvpCorrection.y-pvpView.y)*k;if(!pvpBlocked(nx,ny,19,map)||k===1){pvpView.x=nx;pvpView.y=ny}}if(pvpChannel?.readyState==='open'&&now-pvpConnectionSent>33){pvpConnectionSent=now;try{if(pvpChannel.bufferedAmount<4096)pvpChannel.send(JSON.stringify({x:pvpView.x,y:pvpView.y}))}catch{}}}const seconds=duel.state.startsAt?Math.max(0,Math.floor((duel.serverNow+now-duel.received-duel.state.startsAt)/1000)):0;if(duel.displaySeconds!==seconds){duel.displaySeconds=seconds;$('time').textContent=$('survive').textContent=clock(seconds)}}
function pvpLayout(){const scale=Math.min(W/1000,H/700);return{scale,x:(W-1000*scale)/2,y:(H-700*scale)/2}}
function pvpMapPaint(c,map,width,height,time){const scale=Math.min(width/1000,height/700);c.save();c.scale(scale,scale);c.fillStyle=map.background;c.fillRect(0,0,1000,700);const g=c.createRadialGradient(500,350,10,500,350,620);g.addColorStop(0,map.color+'22');g.addColorStop(1,'#050f1c88');c.fillStyle=g;c.fillRect(0,0,1000,700);c.strokeStyle=map.color+'12';c.lineWidth=1;for(let x=0;x<1000;x+=50){c.beginPath();c.moveTo(x,0);c.lineTo(x,700);c.stroke()}for(let y=0;y<700;y+=50){c.beginPath();c.moveTo(0,y);c.lineTo(1000,y);c.stroke()}for(const o of map.obstacles){c.fillStyle='#00000055';c.fillRect(o.x+7,o.y+9,o.w,o.h);const block=c.createLinearGradient(o.x,o.y,o.x+o.w,o.y+o.h);block.addColorStop(0,map.color+'88');block.addColorStop(.5,map.color+'33');block.addColorStop(1,'#0a172a');c.fillStyle=block;c.fillRect(o.x,o.y,o.w,o.h);c.strokeStyle=map.color+'aa';c.lineWidth=2;c.strokeRect(o.x+1,o.y+1,o.w-2,o.h-2);c.strokeStyle=map.color+'33';c.strokeRect(o.x+9,o.y+9,o.w-18,o.h-18);c.fillStyle=map.color+'66';for(let x=o.x+14;x<o.x+o.w-8;x+=25)c.fillRect(x,o.y+o.h-7,10,2)}c.strokeStyle=map.color+'77';c.lineWidth=2;c.strokeRect(2,2,996,696);c.restore()}
function pvpLegacyRemote(now){const samples=duel.samples,target=duel.serverNow+now-duel.received-110,i=1-duel.you;let a=samples[0],b=samples.at(-1);for(let j=1;j<samples.length;j++)if(samples[j].time>=target){a=samples[j-1];b=samples[j];break}let result;if(a===b||b.time===a.time)result={...b.players[i]};else{const t=Math.max(0,Math.min(1+150/(b.time-a.time),(target-a.time)/(b.time-a.time)));result={x:a.players[i].x+(b.players[i].x-a.players[i].x)*t,y:a.players[i].y+(b.players[i].y-a.players[i].y)*t}}if(pvpPeerSample&&now-pvpPeerSample.at<300){const t=Math.min(.08,(now-pvpPeerSample.at)/1000);result={x:pvpPeerSample.x+pvpPeerSample.vx*t,y:pvpPeerSample.y+pvpPeerSample.vy*t}}const map=PVP_MAPS.find(m=>m.id===duel.state.mapId);if(pvpBlocked(result.x,result.y,19,map))return b.players[i];return result}
function pvpDraw(){ctx.fillStyle='#060f1a';ctx.fillRect(0,0,W,H);if(!duel)return;const layout=pvpLayout(),map=PVP_MAPS.find(m=>m.id===duel.state.mapId),now=performance.now(),positions=[];positions[duel.you]=pvpView;positions[1-duel.you]=pvpRemote(now);ctx.save();ctx.translate(layout.x,layout.y);ctx.scale(layout.scale,layout.scale);pvpDrawMap(map);const age=duel.protocol===2?0:Math.min(.16,(now-duel.received)/1000);for(const b of duel.state.bullets){const x=b.x+b.vx*age,y=b.y+b.vy*age;if(x<0||y<0||x>1000||y>700||pvpBlocked(x,y,3,map))continue;ctx.strokeStyle=b.owner===duel.you?'#a3f8e6':'#ffa1a5';ctx.shadowColor=ctx.strokeStyle;ctx.shadowBlur=window.visualQuality?.details===0?0:6;ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x-b.vx*.018,y-b.vy*.018);ctx.lineTo(x,y);ctx.stroke()}ctx.shadowBlur=0;for(let i=0;i<2;i++){const p=duel.state.players[i],pos=positions[i],op=positions[1-i],angle=Math.atan2(op.y-pos.y,op.x-pos.x)+Math.PI/2;ctx.save();ctx.translate(pos.x,pos.y);ctx.rotate(angle);ctx.scale(.8,.8);const skin=wardrobeCatalog.find(s=>s.id===p.skin)||null;pvpDrawingSkin=skin;plane(0,0,1,false,false,false,{bank:Math.sin(visualTime*4+i)*.025,hit:now-(duel.hitTimes?.[i]||0)<150?.1:0});pvpDrawingSkin=undefined;ctx.restore();healthBar(pos.x,pos.y+45,p.hp,1000,i===duel.you?'#b8f875':'#ffa1a5',100);ctx.fillStyle=i===duel.you?'#c4fff0':'#ffd3d7';ctx.textAlign='center';ctx.font='12px system-ui';ctx.fillText(p.name+(p.official?' · '+pvpText('官方账号'):''),pos.x,pos.y-41)}const phase=duel.state.phase;if(phase==='waiting'||phase==='countdown'){const remain=Math.max(1,Math.ceil((duel.state.startsAt-pvpServerTime(now))/1000));ctx.fillStyle='#061420bb';ctx.fillRect(300,273,400,125);ctx.fillStyle='#e4faff';ctx.textAlign='center';ctx.font='bold 44px system-ui';ctx.fillText(phase==='waiting'?pvpText('等待对手连接'):remain,500,333);ctx.font='14px system-ui';ctx.fillText(pvpText('双方 1000 HP · 自动瞄准射击'),500,370)}ctx.restore()}
let pvpDrawingSkin;const pvpOriginalPaint=window.appearanceBridge.paint;window.appearanceBridge.paint=context=>{if(state==='pvp'&&pvpDrawingSkin!==undefined)paintSkin(context,pvpDrawingSkin);else pvpOriginalPaint(context)};
function pvpPoint(e){const rect=canvas.getBoundingClientRect(),layout=pvpLayout();pvpPointer={x:Math.max(19,Math.min(981,((e.clientX-rect.left)*W/rect.width-layout.x)/layout.scale)),y:Math.max(19,Math.min(681,((e.clientY-rect.top)*H/rect.height-layout.y)/layout.scale))}}
canvas.addEventListener('pointerdown',e=>{if(state!=='pvp'||duel?.finished)return;canvas.setPointerCapture(e.pointerId);pvpPoint(e)});canvas.addEventListener('pointermove',e=>{if(state==='pvp'&&canvas.hasPointerCapture(e.pointerId))pvpPoint(e)});for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,()=>{pvpPointer=null});
pause=function(){if(state==='pvp'&&duel&&!duel.finished){keys={};pvpPointer=null;pvpOpen('pvpPauseDialog');return}pvpBasePause()};$('pause').onclick=()=>pause();
$('pvpLeaveMenu').onclick=()=>mainMenu();
$('pvpContinue').onclick=()=>pvpClose('pvpPauseDialog');$('pvpSurrender').onclick=async()=>{if(!duel)return;$('pvpSurrender').disabled=true;try{const response=await apiCall('pvp/leave',{matchId:duel.id});pvpAccept(response,0)}catch(error){notifyMail(error.message)}finally{$('pvpSurrender').disabled=false}};
$('pvpAgain').onclick=()=>{pvpClose('pvpResultDialog');pvpCleanup();pvpBaseMenu();pvpMaps()};$('pvpMenu').onclick=()=>{pvpClose('pvpResultDialog');mainMenu()};
function pvpStopPeer(){clearInterval(pvpSignalTimer);pvpSignalTimer=null;try{pvpChannel?.close();pvpControl?.close();pvpPeer?.close()}catch{}pvpChannel=pvpPeer=pvpControl=null;pvpPeerSample=null;pvpSignalOut=[];pvpIce=[];pvpSignalAfter=0;pvpSignalBusy=false;pvpPeerSamples=[];pvpPeerSeq=-1}
function pvpCleanup(){pvpStopPeer();duel=null;pvpView=null;pvpCorrection=null;pvpHistory=[];pvpPointer=null;pvpInFlight=false;pvpMapCache=null;$('pvpHUD').hidden=true;$('pvpNetworkError').hidden=true;pvpClose('pvpPauseDialog');pvpClose('pvpResultDialog')}
mainMenu=function(){if(duel&&!duel.finished)apiCall('pvp/leave',{matchId:duel.id}).catch(()=>{});pvpCleanup();pvpBaseMenu()};
// Direct input transport and fixed-step prediction run independently of HTTP checkpoints.
let pvpControl=null,pvpPeerSamples=[],pvpPeerSeq=-1,pvpPacketSeq=0,pvpLastControl=0,pvpLastPing=0,pvpLastIceRestart=0,pvpMapCache=null;
function pvpClone(value){return JSON.parse(JSON.stringify(value))}
function pvpServerTime(now=performance.now()){return duel?.clockServer!==undefined?duel.clockServer+now-duel.clockAt:duel.serverNow+now-duel.received}
function pvpCleanInput(input){const result={dx:Math.max(-1,Math.min(1,Number(input?.dx)||0)),dy:Math.max(-1,Math.min(1,Number(input?.dy)||0))};if(input?.target&&Number.isFinite(input.target.x)&&Number.isFinite(input.target.y))return{target:{x:Math.round(Math.max(19,Math.min(981,input.target.x))*10)/10,y:Math.round(Math.max(19,Math.min(681,input.target.y))*10)/10}};return result}
function pvpStreams(){return duel.journals.map(j=>({events:[...j.values()].sort((a,b)=>a.frame-b.frame)}))}
function pvpAccept(response,rtt){
 if(response.state.protocol!==2)return pvpLegacyAccept(response,rtt);
 if(!duel||response.matchId!==duel.id||response.revision<duel.revision)return;
 const now=performance.now(),first=duel.protocol!==2;duel.protocol=2;
 if(first){duel.journals=[new Map(),new Map()];duel.recordedThrough=response.state.frame||0;duel.ownKey='';duel.liveTarget=duel.recordedThrough}
 const transport=Math.max(0,(rtt||duel.rtt||0)-(response.processingMs||0));
 duel.clockServer=response.serverNow+transport/2;duel.clockAt=now;duel.rtt=rtt||duel.rtt;duel.revision=response.revision;duel.serverNow=response.serverNow;duel.received=now;
 duel.base=pvpClone(response.state);duel.liveTarget=Math.max(duel.liveTarget,duel.state?.frame||0,duel.base.frame||0);duel.rebuild=true;
 for(let i=0;i<2;i++){for(const [frame]of duel.journals[i])if(frame<=duel.base.frame)duel.journals[i].delete(frame);for(const e of duel.base.streams[i].events)duel.journals[i].set(e.frame,e)}
 if(first){duel.state=pvpClone(duel.base);pvpView={x:duel.state.players[duel.you].x,y:duel.state.players[duel.you].y}}
 acceptCoinWallet(response.wallet);$('battleCoins').hidden=true;
 if(response.state.phase==='finished'){
  // Only a server replay can finalize a result or pay coins. Peer packets contain no health/winner.
  pvpLegacyAccept(response,rtt);return;
 }
 pvpUpdateConnection();
}
async function pvpSend(){
 if(duel?.protocol!==2)return pvpLegacySend();if(!duel||duel.finished||pvpInFlight)return;
 const current=duel,id=current.id,sent=performance.now();pvpInFlight=true;
 const ack=current.base.streams[current.you].through,events=[...current.journals[current.you].values()].filter(e=>e.frame>ack).sort((a,b)=>a.frame-b.frame);
 try{const response=await apiCall('pvp/stream',{matchId:id,through:current.recordedThrough,events,ready:pvpChannel?.readyState==='open'||pvpControl?.readyState==='open'||current.rtt>0&&current.rtt<250});if(duel===current){pvpAccept(response,performance.now()-sent);$('pvpNetworkError').hidden=true}}
 catch(error){if(duel===current){if(account?.isBanned){mainMenu();return}$('pvpNetworkError').hidden=false;$('pvpNetworkError').textContent=error.message}}
 finally{if(duel===current)pvpInFlight=false}
}
function pvpUpdateConnection(){if(!duel)return;const direct=pvpChannel?.readyState==='open'||pvpControl?.readyState==='open';$('pvpConnection').textContent=direct?'直连加速':pvpPeer?.connectionState==='connecting'||pvpPeer?.connectionState==='new'?'正在建立直连…':'服务端同步';$('pvpPing').textContent=direct?(duel.peerRtt===undefined?'—':Math.round(duel.peerRtt))+' ms':Math.round(duel.rtt)+' ms'}
function pvpUpdate(dt){
 if(duel?.protocol!==2)return pvpLegacyUpdate(dt);if(!duel)return;
 const now=performance.now(),current=duel;
 if(!duel.finished&&now-pvpLastSend>(duel.base.startsAt?700:350)){pvpLastSend=now;pvpSend()}
 if(duel.rebuild){const replayThrough=Math.max(duel.base.frame||0,duel.state.frame||0);duel.state=pvpClone(duel.base);if(!duel.state.startsAt&&duel.peerStart){duel.state.startsAt=duel.peerStart;duel.state.phase='countdown'}if(duel.state.startsAt&&pvpServerTime(now)>=duel.state.startsAt)pvpReplay(duel.state,replayThrough,pvpStreams());duel.rebuild=false}
 const live=duel.state,elapsed=live.startsAt?pvpServerTime(now)-live.startsAt:-1;
 if(!duel.finished&&elapsed>=0){
  const target=Math.min((duel.base.frame||0)+1200,Math.max(duel.liveTarget,Math.floor(elapsed*60/1000))),through=Math.min(target,Math.max(duel.recordedThrough,live.frame||0)+24);
  const input=pvpCleanInput(pvpInput()),key=JSON.stringify(input);
  for(let frame=duel.recordedThrough+1;frame<=through;frame++)if(frame%3===1||frame===1){if(key!==duel.ownKey){duel.journals[duel.you].set(frame,{frame,input});duel.ownKey=key}}
  duel.recordedThrough=Math.max(duel.recordedThrough,through);duel.liveTarget=through;
  const old=live.players.map(p=>p.hp);pvpReplay(live,Math.min(through,(live.frame||0)+24),pvpStreams());
  duel.hitTimes=duel.hitTimes||[0,0];for(let i=0;i<2;i++)if(live.players[i].hp<old[i]){duel.hitTimes[i]=now;tone(i===duel.you?130:420,.04,'triangle',.018)}
  const me=live.players[duel.you],map=PVP_MAPS.find(m=>m.id===live.mapId);
  // Replayed corrections blend visually; input movement never waits for a server response.
  if(!pvpView)pvpView={x:me.x,y:me.y};const distance=Math.hypot(pvpView.x-me.x,pvpView.y-me.y);
  if(distance<14||distance>180){pvpView.x=me.x;pvpView.y=me.y}else{const k=1-Math.exp(-dt*18),x=pvpView.x+(me.x-pvpView.x)*k,y=pvpView.y+(me.y-pvpView.y)*k;if(!pvpBlocked(x,y,19,map)){pvpView.x=x;pvpView.y=y}else{pvpView.x=me.x;pvpView.y=me.y}}
  $('score').textContent=Math.ceil(me.hp)+' / 1000';
  if(live.phase==='finished'){$('pvpNetworkError').hidden=false;$('pvpNetworkError').textContent='正在确认对战结果…'}
 }
 if(duel!==current)return;
 if(!duel.finished){if(now-pvpConnectionSent>=33){pvpConnectionSent=now;pvpSendPeer(false)}if(now-pvpLastControl>=250){pvpLastControl=now;pvpSendPeer(true)}if(now-pvpLastPing>1000){pvpLastPing=now;pvpPeerSend({v:2,k:'ping',t:now},true)}}
 const seconds=live.startsAt?Math.max(0,Math.floor(elapsed/1000)):0;if(duel.displaySeconds!==seconds){duel.displaySeconds=seconds;$('time').textContent=$('survive').textContent=clock(seconds)}
}
function pvpPeerSend(packet,reliable=false){const channel=reliable?pvpControl||pvpChannel:pvpChannel||pvpControl;if(channel?.readyState!=='open'||channel.bufferedAmount>4096)return false;try{channel.send(JSON.stringify(packet));return true}catch{return false}}
function pvpSendPeer(reliable){if(!duel)return;if(duel.protocol!==2){if(pvpView)pvpPeerSend({x:pvpView.x,y:pvpView.y});return}const recent=[...duel.journals[duel.you].values()].sort((a,b)=>a.frame-b.frame).slice(reliable?-120:-20);pvpPeerSend({v:2,k:'input',start:duel.base.startsAt||duel.peerStart||0,n:++pvpPacketSeq,f:duel.recordedThrough,e:recent.map(e=>e.input.target?[e.frame,0,0,e.input.target.x,e.input.target.y]:[e.frame,e.input.dx||0,e.input.dy||0]),p:pvpView?[pvpView.x,pvpView.y]:null},reliable)}
function pvpReceivePeer(value){
 if(!duel||value.v!==2)return;
 const now=performance.now();
 if(value.k==='ping'){pvpPeerSend({v:2,k:'pong',t:value.t},true);return}
 if(value.k==='pong'){if(Number.isFinite(value.t)&&value.t<=now&&now-value.t<10000){duel.peerRtt=now-value.t;pvpUpdateConnection()}return}
 if(value.k!=='input'||!Number.isSafeInteger(value.f)||!Array.isArray(value.e)||value.e.length>120)return;
 const ceiling=Math.max(duel.liveTarget||0,duel.state.startsAt?Math.floor(Math.max(0,pvpServerTime(now)-duel.state.startsAt)*60/1000):0)+240;
 if(value.f<0||value.f>ceiling)return;
 if(duel.protocol===2&&!duel.base.startsAt&&!duel.peerStart&&Number.isFinite(value.start)&&value.start>0&&Math.abs(value.start-pvpServerTime(now))<15000){duel.peerStart=value.start;duel.rebuild=true}
 if(duel.protocol===2){const journal=duel.journals[1-duel.you];for(const row of value.e){if(!Array.isArray(row)||!Number.isSafeInteger(row[0])||row[0]<=duel.base.frame||row[0]>value.f||journal.has(row[0]))continue;const input=row.length===5?{target:{x:row[3],y:row[4]}}:{dx:row[1],dy:row[2]};if(row.slice(1).some(x=>!Number.isFinite(x)))continue;journal.set(row[0],{frame:row[0],input:pvpCleanInput(input)});if(row[0]<=duel.state.frame)duel.rebuild=true}}
 if(Array.isArray(value.p)&&value.p.length===2&&value.p.every(Number.isFinite)&&value.p[0]>=19&&value.p[0]<=981&&value.p[1]>=19&&value.p[1]<=681&&Number.isSafeInteger(value.n)&&value.n>pvpPeerSeq){
  pvpPeerSeq=value.n;const sample={x:value.p[0],y:value.p[1],at:now};pvpPeerSamples.push(sample);pvpPeerSamples=pvpPeerSamples.slice(-8);pvpPeerSample=sample;
 }
}
function pvpRemote(now){
 if(duel?.protocol!==2)return pvpLegacyRemote(now);
 const remote=duel.state.players[1-duel.you],samples=pvpPeerSamples;
 if(samples.length&&now-samples.at(-1).at<500){const target=now-45;let a=samples[0],b=samples.at(-1);for(let i=1;i<samples.length;i++)if(samples[i].at>=target){a=samples[i-1];b=samples[i];break}
  if(a===b)return{x:b.x,y:b.y};const t=Math.max(0,Math.min(1+60/Math.max(1,b.at-a.at),(target-a.at)/(b.at-a.at))),x=Math.max(19,Math.min(981,a.x+(b.x-a.x)*t)),y=Math.max(19,Math.min(681,a.y+(b.y-a.y)*t)),map=PVP_MAPS.find(m=>m.id===duel.state.mapId);return pvpBlocked(x,y,19,map)?{x:b.x,y:b.y}:{x,y};
 }
 return{x:remote.x,y:remote.y};
}
function pvpDrawMap(map){if(!pvpMapCache||pvpMapCache.id!==map.id){const image=document.createElement('canvas');image.width=1000;image.height=700;pvpMapPaint(image.getContext('2d'),map,1000,700,0);pvpMapCache={id:map.id,image}}ctx.drawImage(pvpMapCache.image,0,0)}
function pvpBindChannel(channel){
 const id=duel?.id;if(channel.label==='control')pvpControl=channel;else pvpChannel=channel;
 channel.onmessage=e=>{if(duel?.id!==id||typeof e.data!=='string'||e.data.length>16000)return;try{const value=JSON.parse(e.data);if(value.v===2)pvpReceivePeer(value);else if(duel.protocol!==2&&Number.isFinite(value.x)&&Number.isFinite(value.y))pvpPeerSample={x:value.x,y:value.y,vx:0,vy:0,at:performance.now()}}catch{}};
 channel.onopen=()=>{if(duel?.id===id){pvpUpdateConnection();pvpSendPeer(channel.label==='control');pvpPeerSend({v:2,k:'ping',t:performance.now()},true)}};
 channel.onclose=()=>{if(duel?.id===id)pvpUpdateConnection()};channel.onerror=()=>{};
}
async function pvpMakeOffer(peer,restart=false){if(peer.signalingState!=='stable')return;const offer=await peer.createOffer(restart?{iceRestart:true}:{});await peer.setLocalDescription(offer);pvpSignalOut.push({description:{type:offer.type,sdp:offer.sdp}})}
async function pvpSetupPeer(){
 if(!duel)return;$('pvpHUD').hidden=false;if(!window.RTCPeerConnection){pvpUpdateConnection();$('pvpNetworkError').hidden=false;$('pvpNetworkError').textContent='当前浏览器不支持设备直连，请使用 Safari 或 Chrome 打开游戏。';return}
 const id=duel.id;try{
  const peer=pvpPeer=new RTCPeerConnection({iceServers:[{urls:['stun:stun.cloudflare.com:3478','stun:stun.l.google.com:19302']}],bundlePolicy:'max-bundle'});
  peer.onicecandidate=e=>{if(e.candidate&&duel?.id===id)pvpSignalOut.push({candidate:e.candidate.toJSON()})};peer.ondatachannel=e=>pvpBindChannel(e.channel);peer.onconnectionstatechange=()=>{if(duel?.id===id)pvpUpdateConnection()};
  if(duel.you===0){try{pvpBindChannel(peer.createDataChannel('position',{ordered:false,maxRetransmits:0}))}catch{pvpBindChannel(peer.createDataChannel('position',{ordered:false}))}pvpBindChannel(peer.createDataChannel('control',{ordered:false}));await pvpMakeOffer(peer)}
  if(duel?.id!==id)return;pvpLastIceRestart=performance.now();pvpSignalTimer=setInterval(()=>pvpSignals(id),500);pvpSignals(id);pvpUpdateConnection();
 }catch{if(duel?.id===id)pvpStopPeer()}
}
async function pvpSignals(id){
 if(duel?.id!==id||!pvpPeer||pvpSignalBusy||duel.finished)return;
 const now=performance.now(),peer=pvpPeer;if((peer.connectionState==='connected'||pvpChannel?.readyState==='open'||pvpControl?.readyState==='open')&&!pvpSignalOut.length)return;
 pvpSignalBusy=true;const outgoing=pvpSignalOut.splice(0,25);
 try{
  const response=await apiCall('pvp/signals',{matchId:id,after:pvpSignalAfter,signals:outgoing});if(duel?.id!==id||pvpPeer!==peer)return;
  for(const message of response.signals){const s=message.data;
   if(s.description){if(s.description.type==='offer'&&duel.you===0){pvpSignalAfter=message.id;continue}if(s.description.type==='answer'&&peer.signalingState!=='have-local-offer'){pvpSignalAfter=message.id;continue}await peer.setRemoteDescription(s.description);for(const ice of pvpIce)await peer.addIceCandidate(ice).catch(()=>{});pvpIce=[];if(s.description.type==='offer'){const answer=await peer.createAnswer();await peer.setLocalDescription(answer);pvpSignalOut.push({description:{type:answer.type,sdp:answer.sdp}})}}
   else if(s.candidate){if(peer.remoteDescription)await peer.addIceCandidate(s.candidate).catch(()=>{});else pvpIce.push(s.candidate)}
   pvpSignalAfter=message.id;
  }
  if(duel.you===0&&performance.now()-pvpLastIceRestart>10000&&peer.signalingState==='stable'&&peer.connectionState!=='connected'){pvpLastIceRestart=performance.now();await pvpMakeOffer(peer,true)}
 }catch{if(duel?.id===id)pvpSignalOut.unshift(...outgoing)}finally{if(duel?.id===id)pvpSignalBusy=false}
}
window.pvpBridge={update:pvpUpdate,draw:pvpDraw};
