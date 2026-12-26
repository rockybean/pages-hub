import {createServer} from 'node:http';
import {link,mkdir,open,unlink} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {WebSocket,WebSocketServer} from 'ws';
import {checkTicket} from './ticket.js';
import {levels} from '../data.js';
import {startBattle} from '../battle.js';
import {checkedBuild,seededRandom} from '../replay.js';
import {randomHex} from '../worker/security.js';

export const tickRate=30,snapshotRate=15,resumeMs=30000;
const tickMs=1000/tickRate,arena={...levels[19],boss:false,barriers:[],stations:[],runtime:undefined};
const idleTimeout=120000,maxRounds=90*tickRate;
const resultMode='internal';
const validAxes=(x,y)=>Number.isInteger(x)&&Number.isInteger(y)&&Math.hypot(x,y)<=127.01;

async function writeOnce(directory,result){
 const dest=resolve(directory,result.id+'.json'),temp=resolve(directory,'.'+result.id+'-'+randomHex(6));
 const file=await open(temp,'wx',0o600);
 try{
  await file.writeFile(JSON.stringify(result)+'\n');await file.sync();await file.close();
  try{await link(temp,dest);}catch(error){if(error.code!=='EEXIST')throw error;}
 }finally{await file.close().catch(()=>{});await unlink(temp).catch(()=>{});}
}

export async function startRooms({port=3300,host='127.0.0.1',secret,origin,directory,maxRooms=128}){
 if(typeof secret!=='string'||Buffer.byteLength(secret)<32||!origin||!directory)throw Error('Set an internal origin, secret and result directory');
 await mkdir(directory,{recursive:true,mode:0o700});
 const rooms=new Map(),connections=new Map(),usedTickets=new Map(),sockets=new Set();
 const http=createServer((req,res)=>{
  if(req.method==='GET'&&req.url==='/health'){
   res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});
   res.end(JSON.stringify({ok:true,mode:resultMode,tickRate,snapshotRate}));
  }else{res.writeHead(404);res.end();}
 });
 const ws=new WebSocketServer({noServer:true,maxPayload:28000,perMessageDeflate:false});
 http.on('upgrade',(request,socket,head)=>{
  if(request.url!=='/internal/ws'||request.headers.origin!==origin||sockets.size>=maxRooms*4){
   socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');return;
  }
  ws.handleUpgrade(request,socket,head,c=>ws.emit('connection',c));
 });
 function send(socket,body){
  if(socket?.readyState!==WebSocket.OPEN)return;
  if(socket.bufferedAmount>131072){socket.terminate();return;}
  socket.send(JSON.stringify(body));
 }
 function fan(room,body){for(const p of room.players.values())send(p.socket,body);}
 const roster=room=>[...room.players.values()].map(p=>({player:p.id,ready:!!p.build,connected:!!p.socket}));
 const phase=room=>fan(room,{type:'room',id:room.id,phase:room.phase,tick:room.tick,players:roster(room)});
 const loadout=(room,socket)=>send(socket,{type:'loadout',id:room.id,players:[...room.players.values()].map(p=>({player:p.id,parts:p.build.build}))});
 function attach(room,user){
  user.room=room.id;
  room.players.set(user.id,user);
  send(user.socket,{type:'joined',id:room.id,resumeKey:user.resumeKey});
  phase(room);
 }
 function finish(room,winner,reason){
  if(room.phase!=='running')return;
  room.phase='settling';phase(room);
  room.result={id:room.id,mode:resultMode,winner,reason,tick:room.tick,players:[...room.players.keys()],at:Date.now()};
  room.engine.dispose();
  settle(room);
 }
 function settle(room){
  if(room.writing||Date.now()<(room.writeAt||0))return;
  room.writing=true;
  void writeOnce(directory,room.result).then(()=>{
   room.phase='finished';room.expires=Date.now()+resumeMs;
   fan(room,{type:'result',result:room.result});
  }).catch(()=>{
   room.writeAt=Date.now()+2000;
   fan(room,{type:'notice',code:'RESULT_PENDING'});
  }).finally(()=>{room.writing=false;});
 }
 function detach(room,u){
  if(!room||room.players.get(u.id)!==u)return;
  if(room.phase==='running'){
   finish(room,[...room.players.values()].find(other=>other!==u)?.id??null,'left');
   return;
  }
  if(['waiting','finished'].includes(room.phase)){
   room.players.delete(u.id);u.room=null;u.build=null;u.input=[0,0];u.queue.clear();u.seq=u.ack=-1;
   if(!room.players.size)rooms.delete(room.id);else phase(room);
  }
 }
 function maybeStart(room){
  if(room.phase!=='waiting'||room.players.size!==2)return;
  const [a,b]=room.players.values();
  if(!a.build||!b.build||!a.socket||!b.socket)return;
  room.engine=startBattle(null,arena,a.build.build,a.build.program,{
   headless:true,random:seededRandom(new DataView(crypto.getRandomValues(new Uint8Array(4)).buffer).getUint32(0)),
   input:()=>a.input,opponent:{build:b.build.build,program:b.build.program,input:()=>b.input},
   result:report=>finish(room,report.win?a.id:b.id,'core')
  });
  room.phase='running';room.next=performance.now()+tickMs;
  phase(room);
  for(const p of room.players.values())loadout(room,p.socket);
  snapshot(room);
 }
 function snapshot(room){
  const client=room.engine.snapshot();
  fan(room,{type:'snapshot',tick:room.tick,at:Date.now(),state:client,ack:[...room.players.values()].map(p=>p.ack)});
 }
 async function connect(socket,data){
  const claim=await checkTicket(data.ticket,secret);
  if(socket.readyState!==WebSocket.OPEN)return null;
  if(!claim||usedTickets.has(claim.nonce)){socket.close(4401,'Unauthorized');return null;}
  usedTickets.set(claim.nonce,claim.exp);
  const old=connections.get(claim.player);
  if(old){
   const room=rooms.get(old.room);
   if(!room||old.socket||old.until<Date.now()||data.room!==room.id||data.resumeKey!==old.resumeKey){
    socket.close(4409,'Resume credentials required');return null;
   }
   old.socket=socket;old.until=0;
   send(socket,{type:'joined',id:room.id,resumeKey:old.resumeKey,tick:room.tick});
   phase(room);
   if(room.phase==='running'){loadout(room,socket);snapshot(room);}
   if(room.phase==='finished')send(socket,{type:'result',result:room.result});
   return old;
  }
  const u={id:claim.player,socket,room:null,resumeKey:randomHex(20),input:[0,0],queue:new Map(),seq:-1,ack:-1,until:0};
  connections.set(u.id,u);
  send(socket,{type:'hello',player:u.id,tickRate,snapshotRate,resumeMs});
  return u;
 }
 function handle(u,message){
  let room=rooms.get(u.room);
  const socket=u.socket;
  switch(message.type){
   case 'ping':
    if(Number.isSafeInteger(message.id))send(socket,{type:'pong',id:message.id,tick:room?.tick??null});
    return;
   case 'create':{
    if(room||rooms.size>=maxRooms)break;
    const id=randomHex(8);
    room={id,phase:'waiting',players:new Map(),tick:0,created:Date.now()};
    rooms.set(id,room);attach(room,u);return;
   }
   case 'join':{
    const to=typeof message.room==='string'&&rooms.get(message.room);
    if(!room&&to?.phase==='waiting'&&to.players.size===1){attach(to,u);return;}
    break;
   }
   case 'leave':
    if(room){detach(room,u);send(socket,{type:'left',id:room.id});return;}
    break;
   case 'ready':
    if(room?.phase==='waiting'){
     try{u.build=message.ready===false?null:checkedBuild(arena,message.config);phase(room);maybeStart(room);}
     catch{send(socket,{type:'error',code:'INVALID_BUILD'});}
     return;
    }
    break;
   case 'input':
    if(room?.phase==='running'){
     const {x,y,seq,tick}=message;
     if(!validAxes(x,y)||!Number.isSafeInteger(seq)||seq<=u.seq||!Number.isSafeInteger(tick)||tick<room.tick-20||tick>room.tick+8){
      send(socket,{type:'error',code:'INVALID_INPUT'});return;
     }
     u.seq=seq;
     const when=Math.max(room.tick+1,tick);
     u.queue.set(when,{axes:[x,y],seq});
     return;
    }
    break;
  }
  send(socket,{type:'error',code:'BAD_STATE'});
 }
 ws.on('connection',socket=>{
  sockets.add(socket);
  let user=null,authenticating=false,incoming=0,lastReset=Date.now();
  socket.seen=true;
  const authTimer=setTimeout(()=>{if(!user)socket.close(4401,'Authentication required');},4500);
  socket.on('pong',()=>{socket.seen=true;});
  socket.on('error',()=>{});
  socket.on('message',async(raw,binary)=>{
   if(Date.now()-lastReset>=1000){lastReset=Date.now();incoming=0;}
   if(binary||++incoming>65){socket.close(4408,'Too many messages');return;}
   let message;
   try{message=JSON.parse(raw.toString());}catch{socket.close(4400,'Invalid message');return;}
   if(!message||typeof message!=='object'||Array.isArray(message)||typeof message.type!=='string'){socket.close(4400,'Invalid message');return;}
   if(!user){
    if(message.type!=='auth'||authenticating){socket.close(4401,'Authentication required');return;}
    authenticating=true;
    user=await connect(socket,message);
    authenticating=false;
    if(user)clearTimeout(authTimer);
    return;
   }
   handle(user,message);
  });
  socket.once('close',()=>{
   clearTimeout(authTimer);sockets.delete(socket);
   if(!user||user.socket!==socket)return;
   user.socket=null;user.input=[0,0];user.queue.clear();user.until=Date.now()+resumeMs;
   const room=rooms.get(user.room);
   if(!room){connections.delete(user.id);return;}
   phase(room);
  });
 });
 const tick=setInterval(()=>{
  const now=performance.now(),wall=Date.now();
  for(const room of rooms.values()){
   if(room.phase==='waiting'&&wall-room.created>idleTimeout||room.phase==='finished'&&wall>=room.expires){
    rooms.delete(room.id);
    for(const u of room.players.values()){
     u.room=null;u.build=null;u.input=[0,0];u.queue.clear();u.seq=u.ack=-1;
     if(!u.socket&&connections.get(u.id)===u)connections.delete(u.id);
    }
    continue;
   }
   for(const u of room.players.values())if(!u.socket&&u.until&&wall>=u.until){
    u.until=0;
    if(connections.get(u.id)===u)connections.delete(u.id);
    if(room.phase==='running')finish(room,[...room.players.values()].find(p=>p!==u&&p.socket)?.id??null,'disconnect');
    else if(room.phase==='waiting')detach(room,u);
   }
   if(room.phase==='settling'){settle(room);continue;}
   if(room.phase!=='running')continue;
   // The game kernel keeps its 60 Hz fixed step. Input/snapshot cadence is independent.
   for(let i=0;room.phase==='running'&&now>=room.next&&i<3;i++,room.next+=tickMs){
    room.tick++;
    for(const u of room.players.values()){
     const next=u.queue.get(room.tick);
     if(next){u.queue.delete(room.tick);if(next.seq>u.ack){u.ack=next.seq;u.input=next.axes;}}
    }
    room.engine.step();if(room.phase==='running')room.engine.step();
    if(room.phase==='running'&&room.tick>=maxRounds){
     const [a,b]=room.engine.snapshot().units,first=[...room.players.keys()];
     finish(room,a.hp===b.hp?null:first[+(b.hp>a.hp)],'time');
    }
    if(room.phase==='running'&&room.tick%(tickRate/snapshotRate)===0)snapshot(room);
   }
   if(now-room.next>250)room.next=now+tickMs;
  }
 },8);
 const heartbeat=setInterval(()=>{
  for(const c of sockets)if(c.readyState===WebSocket.OPEN){if(!c.seen)c.terminate();else{c.seen=false;c.ping();}}
  for(const [id,until] of usedTickets)if(Date.now()>until)usedTickets.delete(id);
 },10000);
 await new Promise((ok,reject)=>{http.once('error',reject);http.listen(port,host,ok);});
 return {port:http.address().port,close:async()=>{
  clearInterval(tick);clearInterval(heartbeat);
  for(const room of rooms.values())if(room.phase==='running')finish(room,null,'shutdown');
  while([...rooms.values()].some(room=>room.writing))await new Promise(ok=>setTimeout(ok,10));
  for(const socket of sockets)socket.terminate();
  await new Promise(ok=>http.close(ok));
 }};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const service=await startRooms({host:process.env.RW_MATCH_HOST||'127.0.0.1',port:Number(process.env.RW_MATCH_PORT||3300),
  secret:process.env.RW_REALTIME_SECRET,origin:process.env.RW_MATCH_ORIGIN,directory:process.env.RW_MATCH_RESULTS});
 console.log('Internal Rule Wars WebSocket service on '+service.port);
 const stop=()=>{void service.close().catch(()=>{process.exitCode=1;});};
 process.once('SIGTERM',stop);process.once('SIGINT',stop);
}
