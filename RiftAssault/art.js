import {formatCombat,combatLines} from './combat-format.js';
import {drawBossHazards} from './boss-attack-art.js';
import {barrelLayout} from './weapons.js';
// RIFT ASSAULT • handmade, cached pixel artwork; logical battlefield 480 × 720.
const sprites = new Map();
const damageMemory = new WeakMap();
let deckTile=null,hangarBackdrop=null;
const attackMemory=new WeakMap();
const P = {outline:'#080f1b',dark:'#172535',mid:'#31465b',metal:'#6b8599',light:'#a5c4d2',white:'#e9fbff',cyan:'#52e4f4',blue:'#188aa9',red:'#ff5c45',orange:'#ffb34d',purple:'#b28aff'};
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
function makeSprite(type,frame=0){
 const hullOnly=type==='playerHull';if(hullOnly)type='player';
 const palette=type==='player'?P:{...P,dark:'#2c171e',mid:'#71313a',metal:'#ad5055',light:'#e28b83',purple:'#ff5c45',white:'#ffe5d7'};
 const c=canvas(96,96),g=c.getContext('2d');g.translate(48,48);
 const step=[-2,0,2,0][frame%4];
 const r=(x,y,w,h,color)=>{g.fillStyle=palette[color]||color;g.fillRect(x,y,w,h)};
 const poly=(pts,color)=>{g.fillStyle=palette[color]||color;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 // Small mechanical pieces are baked into sprite atlases, never rebuilt per frame.
 const vent=(x,y,w,h)=>{r(x,y,w,h,'outline');for(let j=1;j<h;j+=3){r(x+1,y+j,w-2,1,'metal');r(x+2,y+j+1,w-3,1,'dark')}};
 const bolt=(x,y)=>{r(x,y,2,2,'outline');r(x,y,1,1,'light')};
 const track=(x,y,w,h)=>{r(x-1,y-1,w+2,h+2,'outline');r(x,y,w,h,'dark');for(let i=0;i<h;i+=4){r(x,y+i,w,2,'metal');r(x+2,y+i,w-3,1,'mid');r(x+1,y+i+1,1,1,'light')}r(x+w-2,y,2,h,'outline');for(let i=3;i<h-3;i+=9){r(x+2,y+i,3,4,'outline');r(x+3,y+i+1,1,2,'metal')}};
 const plate=(x,y,w,h,color='mid')=>{r(x-1,y-1,w+2,h+2,'outline');r(x,y,w,h,color);r(x+1,y,w-2,2,'metal');r(x,y+1,2,h-2,'metal');r(x+2,y+2,w-4,1,'light');r(x+w-2,y+2,2,h-2,'dark');r(x+2,y+h-2,w-3,2,'dark');if(w>8&&h>8){bolt(x+2,y+3);bolt(x+w-4,y+3);bolt(x+2,y+h-4);bolt(x+w-4,y+h-4)}};
 if(type==='player'){
  track(-15,-15,7,32);track(8,-15,7,32);
  poly([[-8,-16],[8,-16],[12,-10],[10,17],[-10,17],[-12,-10]],'outline');
  poly([[-7,-14],[7,-14],[10,-8],[8,15],[-8,15],[-10,-8]],'mid');
  r(-7,-12,3,20,'metal');r(4,-12,3,20,'dark');r(-6,11,12,3,'cyan');r(-4,14,8,3,'blue');
  plate(-8,-7,16,15,'metal');r(-6,-5,12,10,'mid');r(-5,-4,10,2,'light');r(-4,0,8,4,'cyan');r(-2,0,4,2,'white');
  if(!hullOnly){r(-4,-24,8,18,'outline');r(-3,-24,6,18,'metal');r(-1,-24,2,18,'light');r(-4,-26,8,4,'dark');r(-2,-26,4,2,'cyan');}
  r(-12,-10,3,4,'cyan');r(9,-10,3,4,'cyan');r(-7,15,3,3,'orange');r(4,15,3,3,'orange');
 }else if(type==='robot'){
  r(-9,9+step,6,8,'dark');r(3,9-step,6,8,'dark');plate(-10,14+step,8,5);plate(2,14-step,8,5);
  plate(-13,-5,6,15);plate(7,-5,6,15);r(-12,5,4,8,'metal');r(8,5,4,8,'metal');
  plate(-8,-5,16,16);r(-5,-2,10,9,'dark');r(-3,0,6,4,'red');r(-1,1,2,2,'orange');
  plate(-6,-14,12,9,'metal');r(-5,-10,10,3,'outline');r(-4,-10,8,2,'red');r(-2,-17,4,3,'mid');
  r(-14,10,6,5,'outline');r(8,10,6,5,'outline');r(-13,14,4,2,'orange');r(9,14,4,2,'orange');
 }else if(type==='drone'){
  for(const s of [-1,1]){r(s<0?-22:9,-3,13,6,'dark');plate(s<0?-25:14,-9,11,18);r(s<0?-23:16,-6,7,11,'outline');r(s<0?-21:18,-4,3,7,'red');r(s<0?-23:16,10,7,3,'orange')}
  poly([[0,-15],[12,-3],[8,10],[0,15],[-8,10],[-12,-3]],'outline');poly([[0,-12],[9,-2],[6,9],[0,12],[-6,9],[-9,-2]],'metal');
  plate(-5,-5,10,11,'dark');r(-3,-3,6,6,'red');r(-1,-2,2,3,'orange');r(-2,12,4,6,'mid');r(-1,17,2,3,'orange');
 }else if(type==='sniper'){
  track(-19,-14,7,31);track(12,-14,7,31);plate(-11,-13,22,27,'dark');
  plate(-9,-10,18,18,'metal');r(-7,-8,14,14,'mid');r(-5,-5,10,7,'purple');r(-2,-4,4,4,'white');
  r(-4,4,8,32,'outline');r(-3,5,6,29,'metal');r(-1,7,2,25,'purple');r(-6,28,12,5,'dark');r(-3,32,6,3,'purple');
  for(const x of [-16,13]){r(x,-10,3,5,'purple');r(x,7,3,5,'purple');}
 }else if(type==='heavy'){
  track(-21,-17,9,37);track(12,-17,9,37);plate(-12,-17,24,35);plate(-15,-8,30,17,'metal');
  r(-12,-5,24,12,'dark');r(-8,-3,16,8,'mid');r(-5,-1,10,4,'red');r(-2,0,4,2,'orange');
  plate(-12,9,8,15);plate(4,9,8,15);r(-10,21,4,5,'outline');r(6,21,4,5,'outline');r(-10,-14,20,3,'light');
 }else if(type==='tank'){
  track(-38,-30,14,65);track(24,-30,14,65);plate(-25,-30,50,61);plate(-29,-19,58,35,'metal');
  for(const x of [-22,10]){plate(x,-26,12,18);r(x+3,-22,6,3,'orange');plate(x,18,12,14)}
  poly([[-16,-15],[16,-15],[22,-6],[18,17],[-18,17],[-22,-6]],'outline');poly([[-14,-13],[14,-13],[19,-5],[16,14],[-16,14],[-19,-5]],'mid');
  plate(-11,-7,22,16,'dark');r(-7,-3,14,8,'red');r(-3,-2,6,5,'orange');
  for(const x of [-14,6]){r(x,12,8,29,'outline');r(x+1,12,6,27,'metal');r(x+3,12,2,24,'light');r(x-1,36,10,6,'dark');r(x+1,40,6,2,'red')}
 }else if(type==='spider'){
  poly([[0,-33],[20,-20],[24,12],[13,30],[-13,30],[-24,12],[-20,-20]],'outline');poly([[0,-29],[17,-17],[20,10],[10,27],[-10,27],[-20,10],[-17,-17]],'mid');
  plate(-13,-16,26,33,'metal');r(-10,-13,20,27,'dark');r(-7,-9,14,18,'purple');r(-3,-6,6,12,'white');
  for(const x of [-13,7]){plate(x,21,6,17);r(x+1,36,4,4,'red')}
 }else if(type==='fortress'){
  // A low, wide siege chassis with four tread pods and paired heavy barrels.
  for(const x of [-43,29]){track(x,-25,14,27);track(x,7,14,27);plate(x+2,-20,10,16,'mid');r(x+4,-15,6,3,'red')}
  plate(-30,-27,60,57,'dark');plate(-37,-17,74,32,'metal');plate(-27,-23,54,44,'mid');
  for(const x of [-25,13]){plate(x,-20,12,12,'dark');for(let k=0;k<3;k++)r(x+2,-17+k*3,8,1,'red');plate(x,16,12,13,'metal')}
  plate(-12,-14,24,28,'metal');plate(-9,-11,18,18,'dark');r(-6,-7,12,10,'red');r(-3,-5,6,6,'orange');r(-1,-4,2,3,'white');
  for(const x of [-21,11]){r(x-2,3,14,39,'outline');r(x,4,10,35,'metal');r(x+2,5,3,29,'light');r(x+7,5,2,29,'dark');plate(x-2,31,14,10,'dark');r(x+1,39,8,3,'red')}
  r(-9,23,18,4,'dark');r(-7,24,14,2,'red');
 }else if(type==='sovereign'){
  // Four articulated weapons surround an exposed, bright reactor core.
  for(const side of [-1,1])for(const row of [-1,1]){
   const x=side<0?-41:28,y=row<0?-32:12;
   poly([[side*12,row*12],[side*30,row*25],[side*35,row*19],[side*18,row*4]],'outline');
   poly([[side*14,row*11],[side*29,row*22],[side*32,row*19],[side*18,row*7]],'metal');
   plate(x,y,13,22,'metal');plate(x+2,y+3,9,11,'dark');r(x+4,y+5,5,7,'red');
   r(x+3,y+18,7,13,'outline');r(x+4,y+18,5,12,'mid');r(x+5,y+27,3,3,'orange');
  }
  poly([[0,-36],[18,-25],[24,-7],[20,21],[0,36],[-20,21],[-24,-7],[-18,-25]],'outline');
  poly([[0,-32],[15,-23],[20,-5],[16,19],[0,31],[-16,19],[-20,-5],[-15,-23]],'metal');
  plate(-13,-19,26,39,'dark');poly([[0,-17],[11,-6],[11,9],[0,23],[-11,9],[-11,-6]],'red');
  poly([[0,-12],[7,-4],[7,7],[0,17],[-7,7],[-7,-4]],'orange');r(-3,-5,6,14,'white');
  for(const x of [-18,13]){plate(x,-32,5,14,'mid');r(x+1,-30,3,7,'red')}
  r(-8,-28,16,3,'red');r(-6,26,12,3,'light');
 }else if(type==='shield'){
  plate(-11,7,8,13,'dark');plate(3,7,8,13,'dark');plate(-13,17,10,5);plate(3,17,10,5);
  plate(-11,-8,22,23,'metal');plate(-7,-18,14,11,'mid');r(-5,-14,10,3,'red');r(-2,-14,4,2,'orange');
  plate(-7,-4,14,13,'dark');r(-3,0,6,5,'red');plate(-18,-6,7,17);plate(11,-6,7,17);
  // Downward shield projector, not a permanent invulnerable barrier.
  plate(-17,12,34,8,'metal');r(-14,16,28,3,'dark');r(-12,17,8,2,'red');r(4,17,8,2,'red');
 }else if(type==='hound'){
  // Top-down quadruped with rear haunches, four paws, ears and a forward muzzle.
  for(const side of [-1,1])for(const row of [-1,1]){
   const x=side<0?-19:11,y=(row<0?-17:8)+step*side*row;plate(x,y,8,13,'dark');r(x+1,y+2,6,5,'metal');r(x+2,y+10,4,4,'red');
  }
  poly([[-8,-23],[8,-23],[12,-12],[9,12],[-9,12],[-12,-12]],'outline');plate(-8,-19,16,29,'mid');
  r(-2,-17,4,22,'metal');for(let j=0;j<4;j++)r(-5,-14+j*5,10,2,'dark');r(-3,-9,6,4,'red');
  poly([[-10,6],[-10,22],[-6,29],[6,29],[10,22],[10,6],[4,11],[-4,11]],'outline');
  plate(-8,12,16,11,'metal');r(-7,15,5,3,'red');r(2,15,5,3,'red');plate(-5,22,10,7,'dark');r(-3,27,6,2,'light');
  r(-2,-29,4,9,'outline');r(-1,-28,2,8,'metal');
 }else if(type==='beast'){
  for(const s of [-1,1]){poly([[s*14,-17],[s*31,-29],[s*40,-14],[s*37,12],[s*28,27],[s*20,17]],'outline');poly([[s*19,-14],[s*30,-23],[s*35,-12],[s*32,11],[s*26,20],[s*23,13]],'metal');r(s<0?-35:28,-7,7,14,'dark');r(s<0?-33:29,-4,4,8,'orange');poly([[s*29,15],[s*37,27],[s*25,22]],'light')}
  poly([[-14,-31],[14,-31],[24,-16],[22,20],[12,35],[-12,35],[-22,20],[-24,-16]],'outline');poly([[-12,-27],[12,-27],[20,-14],[18,18],[9,30],[-9,30],[-18,18],[-20,-14]],'mid');
  plate(-15,-17,30,15,'metal');r(-12,-13,24,6,'outline');r(-11,-12,8,3,'red');r(3,-12,8,3,'red');
  plate(-12,0,24,21,'dark');r(-9,3,18,14,'red');r(-6,5,12,10,'orange');r(-3,7,6,6,'white');
  for(const x of [-17,11]){r(x,-37,6,15,'outline');r(x+1,-36,4,13,'light')}
  r(-8,25,16,3,'metal');r(-5,30,3,7,'light');r(2,30,3,7,'light');
 }
 // Distinct hard-surface kits: nested armor, hydraulic pistons, vents and unit markings.
 if(type==='player'){
  // Split glacis armor, white rescue stripes and cyan optics identify the player.
  for(const side of [-1,1]){const x=side<0?-14:9;
   plate(x,-13,5,10,'metal');r(x+1,-11,3,2,'white');r(x+1,-8,3,3,'cyan');
   plate(x,4,5,10,'mid');r(x+1,6,3,2,'white');r(x+1,10,3,2,'blue');
   vent(side<0?-8:4,8,4,6);r(side<0?-10:8,-3,2,7,'light');
  }
  poly([[-7,-8],[0,-11],[7,-8],[7,-2],[0,0],[-7,-2]],'outline');
  poly([[-5,-7],[0,-9],[5,-7],[5,-3],[0,-1],[-5,-3]],'metal');
  r(-4,-6,8,2,'light');r(-2,-5,4,3,'cyan');r(-1,-5,2,1,'white');
  plate(-5,0,10,7,'dark');r(-3,2,6,2,'cyan');r(-1,2,2,1,'white');
  r(-8,-17,2,6,'outline');r(-7,-18,1,6,'light');r(-8,-18,2,2,'cyan');
  r(6,0,1,5,'white');r(4,1,1,3,'white');
  if(!hullOnly){r(-4,-23,8,4,'outline');r(-3,-23,6,2,'light');r(-1,-20,1,8,'white');r(-3,-27,6,2,'cyan');}
 }else if(type==='robot'){
  plate(-15,-6,7,8,'metal');plate(8,-6,7,8,'metal');r(-14,-4,5,2,'red');r(9,-4,5,2,'red');
  for(const x of [-7,3]){r(x,8,4,5,'outline');r(x+1,8,2,5,'light');vent(x-1,14,6,4)}
  plate(-5,-4,10,9,'dark');r(-3,-2,6,2,'red');r(-2,1,4,2,'orange');r(-6,-13,12,2,'light');r(6,-18,1,6,'metal');r(5,-19,3,2,'red');
  r(-15,4,4,7,'outline');r(-14,4,2,6,'light');r(11,4,4,7,'outline');r(12,4,2,6,'metal');
 }else if(type==='drone'){
  for(const x of [-24,15]){plate(x,-9,9,6,'metal');vent(x,-1,9,8);r(x+2,-7,5,2,'red');r(x+3,8,3,3,'orange')}
  poly([[-8,-6],[0,-13],[8,-6],[4,-4],[-4,-4]],'light');plate(-4,-3,8,10,'dark');r(-2,-1,4,5,'red');r(-1,0,2,2,'white');
 }else if(type==='sniper'){
  vent(-10,-10,6,12);vent(4,-10,6,12);plate(-4,-13,8,9,'dark');r(-2,-11,4,4,'red');r(-1,-10,2,2,'white');
  for(let j=0;j<5;j++){r(-4,7+j*4,8,2,'dark');r(-3,7+j*4,2,1,'light');}plate(-6,26,12,6,'metal');r(-3,32,6,3,'red');
 }else if(type==='heavy'||type==='tank'||type==='fortress'){
  const big=type!=='heavy',extent=big?23:11,top=big?-22:-13;
  for(const side of [-1,1]){const x=side<0?-extent:extent-7;vent(x,top,7,12);plate(x,8,7,8,'metal');r(x+1,10,5,2,'red');r(x+2,14,3,2,'orange');}
  plate(-7,-8,14,13,'dark');r(-5,-6,10,2,'light');r(-4,-2,8,3,'red');r(-2,-2,4,1,'white');
  for(const side of [-1,1]){r(side<0?-10:8,-4,2,8,'light');r(side<0?-9:7,-3,2,7,'dark');}
  if(big){for(const x of [-22,16]){plate(x,-31,6,8,'mid');r(x+1,-30,4,2,'orange');}r(-3,-28,6,12,'outline');r(-2,-27,4,9,'metal');r(-1,-27,2,4,'red');
   for(const x of (type==='fortress'?[-21,11]:[-14,6]))for(let j=0;j<4;j++){r(x,15+j*5,8,2,'dark');r(x+1,15+j*5,2,1,'light');}}
 }else if(type==='spider'){
  for(const side of [-1,1])for(let i=0;i<3;i++){const x=side<0?-23:15,y=-20+i*19;plate(x,y,8,9,'metal');r(x+2,y+3,4,3,'red')}
  vent(-11,-13,6,21);vent(5,-13,6,21);plate(-5,-20,10,8,'dark');r(-3,-18,6,2,'red');r(-3,10,6,6,'orange');
  poly([[-10,16],[0,20],[10,16],[7,25],[-7,25]],'metal');r(-5,20,10,2,'light');
 }else if(type==='shield'){
  for(const x of [-17,11]){plate(x,-7,6,12,'dark');r(x+1,-4,4,2,'red');r(x+2,0,2,4,'light')}
  vent(-6,-2,5,10);vent(2,-2,5,10);plate(-15,12,30,7,'dark');for(let x=-12;x<14;x+=6){r(x,13,3,3,'metal');r(x,17,3,2,'red')}
 }else if(type==='hound'){
  for(const x of [-18,12]){plate(x,-14,6,8,'metal');r(x+1,-12,4,2,'red');plate(x,9,6,8,'metal');r(x+1,11,4,2,'red')}
  vent(-6,-17,4,20);vent(3,-17,4,20);r(-1,-20,2,29,'light');plate(-6,13,12,8,'dark');r(-5,15,4,2,'red');r(2,15,4,2,'red');r(-3,23,6,3,'metal');
 }else if(type==='beast'){
  for(const side of [-1,1]){const x=side<0?-34:27;plate(x,-18,8,13,'mid');vent(x,-3,8,15);r(x+2,-15,4,5,'red');r(side<0?-18:13,1,5,18,'metal');r(side<0?-17:14,3,2,12,'light');}
  plate(-11,-23,22,8,'dark');r(-8,-21,16,2,'red');r(-9,4,3,10,'metal');r(6,4,3,10,'metal');for(let j=0;j<3;j++)r(-5,6+j*3,10,1,'white');
  plate(-10,22,20,6,'metal');r(-7,24,14,2,'red');
 }else if(type==='sovereign'){
  for(const x of [-39,30])for(const y of [-29,15]){vent(x,y,9,9);r(x+2,y+10,5,2,'orange');r(x,y+15,2,8,'light');}
  for(const side of [-1,1]){const x=side<0?-18:13;plate(x,-15,5,24,'metal');r(x+1,-12,2,17,'red');}r(-2,-27,4,7,'orange');r(-2,22,4,7,'orange');
 }
 return c;
}
export function drawSprite(ctx,type,x,y,scale=1,time=0){
 type=({scout:'robot',gunner:'drone',brute:'heavy',overlord:'beast'})[type]||type;
 const frame=['robot','hound','shield'].includes(type)?Math.floor(time/125)%4:0,key=type+':'+frame;
 if(!sprites.has(key))sprites.set(key,makeSprite(type,frame));
 ctx.save();ctx.imageSmoothingEnabled=false;ctx.translate(Math.round(x),Math.round(y));ctx.scale(scale,scale);
 if(type==='spider'){
  for(const side of [-1,1])for(let i=0;i<3;i++){const gait=Math.sin(time*.007+i*2+side)*5, y=-20+i*20;ctx.strokeStyle='#080f1b';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(side*14,y);ctx.lineTo(side*31,y-7+gait);ctx.lineTo(side*43,y+12+gait);ctx.stroke();ctx.strokeStyle='#b55a60';ctx.lineWidth=3;ctx.stroke();ctx.fillStyle='#ff7953';ctx.fillRect(side*31-2,y-9+gait,4,4);}
 }
 ctx.drawImage(sprites.get(key),-48,-48,96,96);
 if(['tank','heavy','beast','fortress','sovereign'].includes(type)){const wide=['fortress','sovereign'].includes(type)?29:type==='tank'?23:13;for(const side of [-1,1]){ctx.fillStyle='#23141b';ctx.fillRect(side*wide-3,-5,6,15);for(let j=0;j<3;j++){ctx.fillStyle=(j+Math.floor(time/190))%3===0?'#ffb18b':'#71343c';ctx.fillRect(side*wide-2,j*4-3,4,2);}}}
 if(type==='playerHull'){ctx.strokeStyle='#7197a8';ctx.lineWidth=1;for(const side of [-1,1]){ctx.beginPath();ctx.moveTo(side*8,-11);ctx.lineTo(side*15,-7);ctx.lineTo(side*15,13);ctx.stroke();}ctx.fillStyle='#d3faff';ctx.fillRect(-2,-4,4,2);}
 if(['player','playerHull','tank','heavy','sniper'].includes(type)){const large=type==='tank', x=large?31:['heavy','sniper'].includes(type)?17:12, h=large?60:28, offset=Math.floor(time/70)%4;ctx.fillStyle='#91a9b960';for(const side of [-1,1])for(let y=-h/2+offset;y<h/2;y+=5)ctx.fillRect(side*x-2,y,4,1);}
 if(type==='drone'){for(const x of [-19,19]){const l=5+Math.sin(time*.027+x)*3;ctx.fillStyle='#ff7b4288';ctx.fillRect(x-3,12,6,l+3);ctx.fillStyle='#ffe4a2';ctx.fillRect(x-1,12,2,l);}}
 if(type==='fortress'){ctx.fillStyle='#e28b8380';for(const x of [-38,34])for(let y=-22+Math.floor(time/75)%4;y<32;y+=5)ctx.fillRect(x,y,4,1);}
 if(type==='robot'||type==='shield'){ctx.fillStyle='#ffb381';ctx.fillRect(-4,-10,2+(Math.floor(time/240)%3),1);}
 if(type==='spider'){ctx.fillStyle='#ffd3a0';for(let i=0;i<3;i++)ctx.fillRect(-2,-8+i*6,4,2);}
 if(type==='sovereign'){
  ctx.strokeStyle='#ffae6f';ctx.lineWidth=1;for(let i=0;i<4;i++){const a=time*.001+i*Math.PI/2;ctx.beginPath();ctx.arc(0,0,15,a,a+.5);ctx.stroke();}
  ctx.globalAlpha=.2+.15*Math.sin(time*.006);ctx.fillStyle='#fff3cc';ctx.fillRect(-5,-4,10,13);
 }
 if(type==='beast'){ctx.globalAlpha=.25+.2*Math.sin(time*.006);ctx.fillStyle='#fff0b2';ctx.fillRect(-6,5,12,10);}
 ctx.restore();
}
function buildDeck(){
 const c=canvas(480,240),g=c.getContext('2d');
 const r=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h)};
 r(0,0,480,240,'#080f18');
 // Sunken conveyor/service trenches outside the open central firing lane.
 for(const x of [0,438]){
  r(x,0,42,240,'#050b12');r(x+4,0,32,240,'#172533');r(x+8,0,23,240,'#0b1520');
  for(let y=0;y<240;y+=20){r(x+8,y+2,23,3,'#31414e');r(x+10,y+5,19,2,'#172936');r(x+10,y+7,3,8,'#223544');r(x+27,y+7,2,8,'#040a10');}
  r(x+34,0,3,240,'#3a4b57');r(x+37,0,2,240,'#03080e');
  for(const y of [22,142]){r(x+1,y,8,48,'#02070c');r(x+2,y+2,5,42,'#203e4b');r(x+3,y+5,2,18,'#448495');}
 }
 for(let y=0;y<240;y+=120){
  // Chamfered slabs, recessed panels, bolt heads and restrained painted markings.
  r(44,y,392,118,'#131e29');r(44,y,392,2,'#293744');r(44,y+115,392,3,'#050b12');
  r(46,y+3,388,110,'#111b25');r(238,y+3,4,112,'#070f18');r(242,y+3,1,112,'#26313c');
  for(const x of [54,252]){
   r(x,y+15,174,84,'#0b1520');r(x+1,y+16,172,1,'#25323f');r(x+2,y+18,170,79,'#15212c');
   r(x+8,y+23,157,64,'#121d27');r(x+8,y+86,157,2,'#22303b');
   for(let k=0;k<4;k++){r(x+12+k*40,y+29,29,1,'#1c2b36');r(x+12+k*40,y+31,1,46,'#192833');}
   for(const dx of [4,166])for(const dy of [20,91]){r(x+dx,y+dy,3,3,'#060c13');r(x+dx,y+dy,2,1,'#41515d');}
   r(x+12,y+104,34,1,'#2e3a42');r(x+12,y+107,13,1,'#2e3a42');
  }
  for(const x of [45,422])for(let j=0;j<3;j++){r(x+j*4,y+5,2,6,'#766642');r(x+j*4,y+105,2,6,'#766642');}
 }
 // Sparse deterministic scuffs and oil stains: no random flicker, no bright floor noise.
 for(let i=0;i<32;i++){const x=60+(i*137%350),y=(i*79)%238;r(x,y,3+i%8,1,i%3?'#26313a':'#090f17')}
 return c;
}
function floor(ctx,time){
 if(!deckTile)deckTile=buildDeck();
 const off=Math.floor((time||0)*.025)%240;
 for(let y=off-240;y<720;y+=240)ctx.drawImage(deckTile,0,y);
 // Sparse moving perimeter beacons, intentionally absent from the firing lane.
 drawDeckMachinery(ctx,time);
 ctx.fillStyle='#75cbd5';for(const x of [5,473]){const y=Math.floor(time*.045+(x===5?0:350))%760-20;ctx.fillRect(x,y,2,9);}
}
function glow(ctx,x,y,r,color){ctx.save();ctx.globalAlpha=.18;ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.restore()}
function bullet(ctx,b,enemy,time){
 const x=b.x||0,y=b.y||0,r=b.radius||b.r||(enemy?5:3);ctx.save();if(!enemy&&drawArsenalProjectile(ctx,b,time)){ctx.restore();return;}
 if(b.kind==='missile'&&!enemy){ctx.translate(x,y);ctx.rotate(Math.atan2(b.vy,b.vx)+Math.PI/2);ctx.fillStyle='#129bb077';ctx.fillRect(-3,6,6,16);ctx.fillStyle='#9ffaff';ctx.fillRect(-1,7,2,11);ctx.fillStyle='#07121c';ctx.fillRect(-4,-8,8,17);ctx.fillStyle='#a5c4d2';ctx.fillRect(-3,-6,6,12);ctx.fillStyle='#41e6ff';ctx.fillRect(-2,-9,4,5);ctx.fillRect(-6,3,3,5);ctx.fillRect(3,3,3,5);ctx.restore();return;}
 if(enemy){glow(ctx,x,y,r*2.5,'#ff5945');ctx.fillStyle='#5f1b24';ctx.fillRect(x-r-2,y-r-2,r*2+4,r*2+4);ctx.fillStyle=b.color||'#ff664c';ctx.fillRect(x-r,y-r,r*2,r*2);ctx.fillStyle='#fff2bd';ctx.fillRect(x-r*.45,y-r*.45,r*.9,r*.9)}
 else{ctx.translate(x,y);if(Number.isFinite(b.vx)&&Number.isFinite(b.vy))ctx.rotate(Math.atan2(b.vy,b.vx)+Math.PI/2);ctx.fillStyle='#1a6d8a';ctx.fillRect(-3,-1,6,17);ctx.fillStyle='#41e6ff';ctx.fillRect(-2,-7,4,15);ctx.fillStyle='#e9ffff';ctx.fillRect(-1,-8,2,10)}ctx.restore();
}
// Telegraphs use the same world-space origins and angles as enemy attacks.
function drawEnemySignals(ctx,e,type,scale,time){
 ctx.save();
 if(e.charge||e.dash){
  const attack=e.charge||e.dash,a=attack.angle??e.facing??Math.PI/2;
  ctx.save();ctx.translate(e.x,e.y);ctx.rotate(a);ctx.fillStyle=e.dash?'#ff593b22':'#ff45352a';ctx.fillRect(0,-16,900,32);
  ctx.strokeStyle=e.dash?'#ffb38b':'#ff5745';ctx.lineWidth=2;ctx.setLineDash([10,7]);
  ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(900,0);ctx.stroke();ctx.setLineDash([]);
  for(let x=55;x<900;x+=70){ctx.beginPath();ctx.moveTo(x-8,-7);ctx.lineTo(x,0);ctx.lineTo(x-8,7);ctx.stroke();}ctx.restore();
 }
 for(const s of e.strikes||[]){
  const radius=s.radius||35,active=!!s.active,pulse=.65+.25*Math.sin(time*.018);
  ctx.save();ctx.translate(s.x,s.y);ctx.strokeStyle=active?'#ffe6ae':'#ff5946';ctx.lineWidth=active?3:2;
  ctx.fillStyle=active?'#ff653d66':'#ff493429';ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.globalAlpha=active?1:pulse;ctx.strokeRect(-radius*.72,-radius*.72,radius*1.44,radius*1.44);
  if(active){
   ctx.fillStyle='#ff813b';ctx.fillRect(-radius*.55,-radius*.7,radius*1.1,radius*1.4);ctx.fillStyle='#ffd188';ctx.fillRect(-radius*.36,-radius*.45,radius*.72,radius*.9);ctx.fillStyle='#fff5da';ctx.fillRect(-radius*.16,-radius*.28,radius*.32,radius*.56);
   for(let j=0;j<8;j++){const a=j*Math.PI/4+time*.001;ctx.fillStyle=j%2?'#ff9b54':'#fff0b4';ctx.fillRect(Math.cos(a)*radius-2,Math.sin(a)*radius-2,4,4);}
  }else{ctx.beginPath();ctx.moveTo(-radius-6,0);ctx.lineTo(-radius+10,0);ctx.moveTo(radius-10,0);ctx.lineTo(radius+6,0);ctx.moveTo(0,-radius-6);ctx.lineTo(0,-radius+10);ctx.moveTo(0,radius-10);ctx.lineTo(0,radius+6);ctx.stroke();ctx.fillStyle='#ffad82';ctx.fillRect(-2,-2,4,4);}
  ctx.restore();
 }
 if(e.sweep){
  const s=e.sweep,a=s.angle??Math.PI/2;ctx.save();ctx.translate(e.x,e.y);ctx.rotate(a);
  ctx.fillStyle=s.active?'#ff4f3e66':'#ff594522';ctx.fillRect(0,s.active?-13:-9,1000,s.active?26:18);
  ctx.strokeStyle=s.active?'#ffd8a0':'#ff6c55';ctx.lineWidth=s.active?5:2;ctx.setLineDash(s.active?[]:[10,7]);ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(1000,0);ctx.stroke();
  if(s.active){ctx.strokeStyle='#fff7df';ctx.lineWidth=2;ctx.stroke();}ctx.restore();
 }
 if(e.shieldActive){
  const a=type==='fortress'?Math.PI/2:(e.facing??Math.PI/2),r=(type==='fortress'?45:26)*scale;
  ctx.save();ctx.translate(e.x,e.y);ctx.rotate(a);ctx.fillStyle='#ff694225';ctx.strokeStyle='#ff7957';ctx.lineWidth=3;
  ctx.beginPath();ctx.arc(0,0,r,-Math.PI*.39,Math.PI*.39);ctx.lineTo(Math.cos(Math.PI*.39)*(r-6),Math.sin(Math.PI*.39)*(r-6));ctx.arc(0,0,r-6,Math.PI*.39,-Math.PI*.39,true);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.strokeStyle='#ffd3a1';ctx.lineWidth=1;ctx.beginPath();ctx.arc(0,0,r+3,-Math.PI*.36,Math.PI*.36);ctx.stroke();ctx.restore();
 }
 ctx.restore();
}
function enemyMechanics(ctx,e,type,scale,time){
 const old=attackMemory.get(e),reset=old&&Number.isFinite(e.fireTimer)&&e.fireTimer>old.timer+.05;
 const until=reset?time+145:old?.until||0;attackMemory.set(e,{timer:e.fireTimer,until});
 ctx.save();ctx.translate(e.x,e.y);ctx.scale(scale,scale);
 // Damaged armor smoke and hot vents are deterministic and bounded per unit.
 if(e.hp<e.maxHp*.35){
  for(let k=0;k<3;k++){const phase=(time*.0007+k*.33)%1;ctx.globalAlpha=(1-phase)*.38;ctx.fillStyle='#68717a';const q=3+phase*5;ctx.fillRect(7+Math.sin(k+phase*4)*3,-11-phase*22,q,q);}
  ctx.globalAlpha=1;ctx.fillStyle='#080e16';ctx.fillRect(4,-9,5,3);ctx.fillStyle='#ee7855';ctx.fillRect(5,-8,2,1);
 }
 if(time<until){
  const progress=1-(until-time)/145;
  // Mechanical firing kick and hot gas, not an additional projectile or hitbox.
  const ports=type==='tank'?[-10,10]:type==='fortress'?[-16,16]:type==='spider'?[-10,10]:[0];
  const y=['tank','fortress'].includes(type)?42:type==='spider'?39:type==='sniper'?35:12;
  for(const x of ports){ctx.fillStyle='#ff743c';ctx.fillRect(x-3,y,6,5*(1-progress));ctx.fillStyle='#ffe6b0';ctx.fillRect(x-1,y,2,8*(1-progress));ctx.fillStyle='#d49b6a';ctx.fillRect(x+5+progress*5,y+progress*6,2,2);}
  ctx.strokeStyle='#ffb679';ctx.globalAlpha=(1-progress)*.7;ctx.lineWidth=1;ctx.beginPath();ctx.arc(0,3,5+progress*12,0,Math.PI*2);ctx.stroke();
 }
 if(e.aim||e.charge||e.sweep&&!e.sweep.active){ctx.globalAlpha=.65+.3*Math.sin(time*.025);ctx.fillStyle='#ffdf9b';ctx.fillRect(-3,-3,6,3);ctx.fillStyle='#ff593e';ctx.fillRect(-6,-1,3,2);ctx.fillRect(3,-1,3,2);}
 ctx.restore();
}
function enemyLabels(ctx,enemies){
 const displayScale=Math.max(.35,(ctx.canvas.getBoundingClientRect?.().width||480)/480),placed=[];
 ctx.save();ctx.textAlign='center';ctx.textBaseline='top';
 for(const e of enemies){
  if(e.boss||e.y<0||e.y>720)continue;
  const current=formatCombat(e.hp),maximum=formatCombat(e.maxHp);
  const lines=current.length+maximum.length>12?[...combatLines(current,16),...combatLines('/'+maximum,16)]:[current+'/'+maximum];
  let font=10/displayScale;ctx.font=`600 ${font}px ui-monospace,monospace`;
  const longest=Math.max(...lines.map(t=>ctx.measureText(t).width)),maxWidth=112;
  if(longest>maxWidth-8){font*=((maxWidth-8)/longest);ctx.font=`600 ${font}px ui-monospace,monospace`;}
  const w=Math.min(maxWidth,Math.max(...lines.map(t=>ctx.measureText(t).width))+8),lineH=font+2,h=lineH*lines.length+4;
  const baseX=Math.max(w/2+3,Math.min(477-w/2,e.x)),baseY=Math.max(4,Math.min(716-h,e.y-33-h));
  let best=null,bestScore=Infinity;
  // Bounded placement avoids stacked exact-number labels in crowded later waves.
  for(const [dx,dy] of [[0,0],[0,-h-3],[-w*.65,0],[w*.65,0],[0,-2*h-6],[-w,0],[w,0],[0,52+h]]){
   const x=Math.max(3,Math.min(477-w,baseX+dx-w/2)),y=Math.max(4,Math.min(716-h,baseY+dy));
   let score=Math.abs(dx)*.08+Math.abs(dy)*.12;
   for(const q of placed){const ix=Math.min(x+w,q.x+q.w)-Math.max(x,q.x),iy=Math.min(y+h,q.y+q.h)-Math.max(y,q.y);if(ix>0&&iy>0)score+=ix*iy;}
   if(score<bestScore){best={x,y,w,h};bestScore=score;}if(score===0)break;
  }
  placed.push(best);const {x,y}=best;
  if(Math.abs(x+w/2-e.x)>8||Math.abs(y-baseY)>8){ctx.strokeStyle='#9a5d4b88';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(e.x,e.y-23);ctx.lineTo(x+w/2,y+h);ctx.stroke();}
  ctx.fillStyle='#071019ed';ctx.fillRect(x,y,w,h);ctx.fillStyle='#ad5c43';ctx.fillRect(x,y,2,h);ctx.fillStyle='#fff0d8';lines.forEach((t,i)=>ctx.fillText(t,x+w/2,y+2+i*lineH));
 }
 ctx.restore();
}
export function drawScene(ctx,game={},time=0){
 ctx.save();ctx.imageSmoothingEnabled=false;floor(ctx,time);drawBossHazards(ctx,game);drawUltimateTelegraphs(ctx,game);
 for(const e of game.enemies||[]){const type=({scout:'robot',gunner:'drone',brute:'heavy',overlord:'beast'})[e.type]||e.type||'robot';const boss=e.boss||['tank','spider','beast','fortress','sovereign'].includes(type);const scale=e.scale||(type==='beast'?1.6:type==='fortress'?1.55:type==='sovereign'?1.65:boss?1.25:1.1);
  drawEnemySignals(ctx,e,type,scale,time);
  if(e.aim){ctx.save();ctx.strokeStyle=e.aim.timer<.3?'#fff0df':'#ff6257bb';ctx.lineWidth=e.aim.timer<.3?2:1;ctx.setLineDash([6,7]);ctx.beginPath();ctx.moveTo(e.x,e.y);ctx.lineTo(e.x+Math.cos(e.aim.angle)*900,e.y+Math.sin(e.aim.angle)*900);ctx.stroke();ctx.restore();}
  if(e.laser){ctx.save();const l=e.laser;ctx.fillStyle=l.active?'#ff503c77':'#ff55451c';ctx.fillRect(l.x-l.width/2,e.y,l.width,720-e.y);ctx.strokeStyle=l.active?'#fff7d0':'#ff6b58';ctx.lineWidth=l.active?3:1;ctx.setLineDash(l.active?[]:[8,8]);ctx.strokeRect(l.x-l.width/2,e.y,l.width,720-e.y);if(l.active){ctx.fillStyle='#fff3c7';ctx.fillRect(l.x-4,e.y,8,720-e.y)}ctx.restore();}ctx.save();ctx.fillStyle='#02070baa';ctx.beginPath();ctx.ellipse(e.x+3,e.y+12,boss?42:20,boss?25:12,0,0,Math.PI*2);ctx.fill();
  const previous=damageMemory.get(e);let hitUntil=previous?.until||0;if(previous&&e.hp<previous.hp)hitUntil=time+95;damageMemory.set(e,{hp:e.hp,until:hitUntil});
  if(time<hitUntil){ctx.save();ctx.strokeStyle='#fff0ba';ctx.lineWidth=2;for(let k=0;k<5;k++){const a=k*1.256+(e.id||0);ctx.beginPath();ctx.moveTo(e.x+Math.cos(a)*12,e.y+Math.sin(a)*12);ctx.lineTo(e.x+Math.cos(a)*24,e.y+Math.sin(a)*24);ctx.stroke();}ctx.restore();ctx.globalAlpha=.65;}
  if(e.flash>0||e.hitFlash>0)ctx.globalAlpha=.5;
  if(type==='hound'||type==='shield'){ctx.translate(e.x,e.y);ctx.rotate((e.dash?.angle??e.charge?.angle??e.facing??Math.PI/2)-Math.PI/2);drawSprite(ctx,type,0,0,scale,time);}else drawSprite(ctx,type,e.x,e.y+(type==='drone'?Math.sin(time*.005+e.x)*2:0),scale,time);ctx.restore();
  enemyMechanics(ctx,e,type,scale,time);
  if(!boss){const w=28;ctx.fillStyle='#050a11';ctx.fillRect(e.x-w/2,e.y-30,w,3);ctx.fillStyle='#ff7157';ctx.fillRect(e.x-w/2,e.y-30,w*Math.max(0,e.hp/e.maxHp),2)}
 }
 // Exact current/max values adapt to long numbers and choose non-overlapping rows.
 enemyLabels(ctx,game.enemies||[]);
 const p=game.player;
 if(p&&p.hp!==0){ctx.save();const inv=game.invulnerable||p.invulnerable||p.invuln||p.invincible;ctx.globalAlpha=inv&&Math.floor(time/70)%2?.45:1;glow(ctx,p.x,p.y+14,24,'#37dfff');const firing=game.shotFlash>0;
 drawSprite(ctx,'playerHull',p.x,p.y,1.3,time);drawArsenalMounts(ctx,game,time);
 // Mounting bridges visually join both missile pods to the tank's side armor.
 if(p.missileLevel>0){for(const side of [-1,1]){const x=p.x+side*25;ctx.fillStyle='#31465b';ctx.fillRect(Math.min(p.x+side*14,x),p.y-5,12,8);ctx.fillStyle='#080f1b';ctx.fillRect(x-7,p.y-16,14,28);ctx.fillStyle='#6b8599';ctx.fillRect(x-5,p.y-14,10,24);ctx.fillStyle='#172535';ctx.fillRect(x-3,p.y-15,6,14);ctx.fillStyle='#52e4f4';ctx.fillRect(x-2,p.y-15,4,3);for(let i=0;i<p.missileLevel;i++)ctx.fillRect(x-3+i*2,p.y+5,1,3);if(game.missileFlash>0){ctx.fillStyle='#b9ffff';ctx.fillRect(x-2,p.y-24,4,9);}}}
 if(p.shieldLevel>0){ctx.fillStyle='#080f1b';ctx.fillRect(p.x-10,p.y+15,20,14);ctx.fillStyle='#6b8599';ctx.fillRect(p.x-8,p.y+16,16,11);ctx.fillStyle='#188aa9';ctx.fillRect(p.x-5,p.y+18,10,7);ctx.fillStyle=p.shield>0?'#b9ffff':'#31465b';ctx.fillRect(p.x-2,p.y+18,4,6);for(let i=0;i<p.shieldLevel;i++){ctx.fillStyle='#52e4f4';ctx.fillRect(p.x-6+i*5,p.y+26,3,2);}if(game.shieldFlash>0){ctx.strokeStyle='#b9ffff';ctx.lineWidth=3;ctx.beginPath();ctx.arc(p.x,p.y,32+(1-game.shieldFlash/.3)*7,0,Math.PI*2);ctx.stroke();}}

 // The rotating receiver is attached to the armored hull; barrels and bullets share geometry.
 const aim=game.aimAngle??-Math.PI/2,barrels=barrelLayout(p,aim),half=Math.max(10,(barrels.length-1)*3.5+5);
 ctx.save();ctx.translate(p.x,p.y);ctx.rotate(aim+Math.PI/2);ctx.fillStyle='#080f1b';ctx.fillRect(-half-2,-8,half*2+4,20);ctx.fillStyle='#6b8599';ctx.fillRect(-half,-6,half*2,16);ctx.fillStyle='#31465b';ctx.fillRect(-half+2,-4,half*2-4,12);ctx.fillStyle='#52e4f4';ctx.fillRect(-3,5,6,3);ctx.restore();
 for(const b of barrels){ctx.save();ctx.translate(b.baseX,b.baseY);ctx.rotate(b.angle+Math.PI/2);const recoil=firing?2:0;ctx.fillStyle='#080f1b';ctx.fillRect(-3,-32+recoil,6,35-recoil);ctx.fillStyle='#6b8599';ctx.fillRect(-2,-31+recoil,4,31-recoil);ctx.fillStyle='#a5c4d2';ctx.fillRect(-1,-28+recoil,1,27-recoil);ctx.fillStyle='#188aa9';ctx.fillRect(-3,-32,6,4);ctx.fillStyle='#52e4f4';ctx.fillRect(-1,-32,2,2);if(firing){ctx.fillStyle='#21ccf088';ctx.fillRect(-4,-43,8,11);ctx.fillStyle='#e9ffff';ctx.fillRect(-1,-43,2,11);ctx.fillRect(-3,-38,6,3);}ctx.restore();}
 const old=damageMemory.get(p);if(old&&Math.hypot(p.x-old.x,p.y-old.y)>.1){ctx.fillStyle='#60d9eb35';for(const x of [-15,15]){ctx.fillRect(p.x+x-3,p.y+21,6,6+(Math.floor(time/60)%3)*2);}}damageMemory.set(p,{x:p.x,y:p.y});if(p.shield>0){ctx.strokeStyle='#6ff0ff88';ctx.lineWidth=2;ctx.beginPath();ctx.arc(p.x,p.y,31,0,Math.PI*2);ctx.stroke()}ctx.restore()}
 for(const fx of (game.weaponFx||[]).slice(-48)){ctx.save();ctx.globalAlpha=Math.min(1,Math.max(0,fx.life/(fx.maxLife||.3)));drawArsenalEffect(ctx,{...fx,type:({rail:'railBeam',tesla:'teslaArc',plasma:'plasmaBurst'})[fx.kind]},time);ctx.restore();}
 for(const b of game.playerBullets||[])bullet(ctx,b,false,time);for(const b of game.enemyBullets||[])bullet(ctx,b,true,time);
 for(const e of (game.effects||[]).slice(-60)){const life=e.life??e.ttl??.3,max=e.maxLife??e.duration??.6;let a=Math.min(1,Math.max(0,life/max));const r=e.radius||e.size||18;const x=e.x||0,y=e.y||0;ctx.save();ctx.globalAlpha=a;const t=e.type||'explosion';if(drawArsenalEffect(ctx,e,time)){ctx.restore();continue;}if(t==='missileImpact'){ctx.strokeStyle='#67f1ff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,4+(1-life/.25)*14,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#dfffff';ctx.fillRect(x-3,y-3,6,6)}else if(t==='spark'||t==='particle'){ctx.fillStyle=e.color||'#ffc878';ctx.fillRect(x-2,y-2,4,4)}else{const age=1-Math.min(1,life/.45),size=r*(.25+age*1.5);
 // Smoke fragments trail the hot expanding shock wave, with a short bright impact core.
 ctx.fillStyle='#263444';for(let j=0;j<5;j++){const ang=j*1.256+x*.01,d=r*(.4+age),q=r*(.2+age*.22);ctx.fillRect(Math.round(x+Math.cos(ang)*d-q/2),Math.round(y+Math.sin(ang)*d-age*12-q/2),q,q);}
 if(age<.16){ctx.fillStyle='#fff3c9';ctx.globalAlpha=.7*(1-age/.16);ctx.fillRect(x-r*1.8,y-2,r*3.6,4);ctx.fillRect(x-2,y-r*1.2,4,r*2.4);ctx.globalAlpha=a;}
 glow(ctx,x,y,size*1.3,'#ff743d');
 ctx.strokeStyle='#e4a26d';ctx.lineWidth=1;for(let j=0;j<6;j++){const a=j*1.047+x*.17,d=size*(1.1+j%2*.4);ctx.beginPath();ctx.moveTo(x+Math.cos(a)*d,y+Math.sin(a)*d);ctx.lineTo(x+Math.cos(a)*(d+4*(1-age)),y+Math.sin(a)*(d+4*(1-age)));ctx.stroke();}ctx.strokeStyle='#9cbed43b';ctx.beginPath();for(let j=0;j<=8;j++){const a=j*Math.PI/4,q=size*1.5;const xx=Math.round(x+Math.cos(a)*q),yy=Math.round(y+Math.sin(a)*q);j?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy);}ctx.stroke();
 ctx.strokeStyle='#ffb96a';ctx.lineWidth=Math.max(1,4*(1-age));ctx.beginPath();ctx.arc(x,y,size,0,Math.PI*2);ctx.stroke();
 for(let i=0;i<9;i++){const angle=i*2.399+(x%9),d=size*(.6+(i%3)*.25);ctx.fillStyle=i%2?'#ffd58b':'#a8b2bc';const q=2+(i%2);ctx.fillRect(Math.round(x+Math.cos(angle)*d),Math.round(y+Math.sin(angle)*d),q,q);}
 ctx.translate(x,y);ctx.scale(Math.max(.1,1-age),Math.max(.1,1-age));ctx.translate(-x,-y);ctx.fillStyle='#fe653e';ctx.fillRect(x-r*.6,y-r*.8,r*1.2,r*1.6);ctx.fillRect(x-r*.9,y-r*.4,r*1.8,r*.8);ctx.fillStyle='#ffc763';ctx.fillRect(x-r*.5,y-r*.5,r,r);ctx.fillStyle='#fff7cc';ctx.fillRect(x-r*.25,y-r*.25,r*.5,r*.5);ctx.strokeStyle='#ffd185';ctx.lineWidth=2;ctx.strokeRect(x-r,y-r,r*2,r*2)}ctx.restore()}
 ctx.restore();
}
function buildHangar(){
 const c=canvas(800,720),g=c.getContext('2d');
 const r=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h)};
 const poly=(pts,color)=>{g.fillStyle=color;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 const panel=(x,y,w,h)=>{r(x-2,y-2,w+4,h+4,'#030a10');r(x,y,w,h,'#233644');r(x+3,y+3,w-6,h-6,'#0e1b27');r(x+3,y+3,w-6,2,'#3b5363');for(const a of [x+7,x+w-9])for(const b of [y+8,y+h-10])r(a,b,2,2,'#6c7b81')};
 r(0,0,800,720,'#060e17');
 const light=g.createRadialGradient(500,315,10,500,315,530);light.addColorStop(0,'#294654');light.addColorStop(1,'#060d16');g.fillStyle=light;g.fillRect(0,0,800,720);
 // Back wall: blast shutters, three overhead gantries, and deep mechanical alcoves.
 for(let x=260;x<800;x+=90){panel(x,38,82,331);for(let y=65;y<350;y+=24){r(x+8,y,65,10,'#162835');r(x+8,y,65,1,'#36505d');r(x+8,y+10,65,2,'#060f19');}r(x+38,43,4,310,'#0b1620');}
 panel(354,63,260,280);r(361,71,246,264,'#070e17');
 for(let y=83;y<330;y+=29){r(368,y,232,23,'#182b38');r(368,y+1,232,2,'#344a57');r(368,y+22,232,3,'#030a12');r(482,y,4,23,'#020811')}
 r(368,314,232,8,'#50717b');r(382,317,68,2,'#6caab3');r(516,317,68,2,'#6caab3');
 // Chunky load-bearing structures and bundled pipes.
 for(const x of [258,640,747]){
  r(x-9,0,57,405,'#030910');r(x,0,38,405,'#253b49');r(x+5,0,24,405,'#101e2b');r(x+2,0,3,405,'#4a6069');
  for(let y=24;y<398;y+=70){panel(x-5,y,48,30);r(x+1,y+8,35,7,'#172a38');for(let j=0;j<4;j++)r(x+5+j*8,y+11,3,2,'#6c6250');}
 }
 for(const x of [317,324,695,704]){r(x,30,5,350,'#040b12');r(x+1,30,2,350,'#4a5660');for(let y=65;y<350;y+=61)r(x-2,y,9,4,'#253743')}
 // Heavy overhead crossbeam with gussets and recessed cyan strips.
 panel(220,2,580,42);for(let x=236;x<790;x+=49){poly([[x,8],[x+32,8],[x+16,35]],'#314655');poly([[x+6,10],[x+26,10],[x+16,26]],'#0a1722')}
 r(380,47,217,8,'#030b13');r(393,48,191,3,'#a1d7dc');r(393,52,191,2,'#355c6b');
 // Floor perspective and a recessed service pit with a massive lift platform.
 poly([[0,365],[800,365],[800,720],[0,720]],'#101d28');
 for(let j=0;j<9;j++){const y=365+j*j*5; r(0,y,800,2,'#293946');r(0,y+2,800,2,'#080f18')}
 for(let x=-600;x<=1600;x+=160){g.strokeStyle='#293945';g.lineWidth=2;g.beginPath();g.moveTo(490+(x-490)*.16,365);g.lineTo(x,720);g.stroke();}
 poly([[377,342],[619,342],[735,633],[254,633]],'#030a10');
 poly([[383,349],[613,349],[712,614],[278,614]],'#334751');
 poly([[392,352],[604,352],[687,592],[302,592]],'#111e28');
 poly([[397,357],[600,357],[673,575],[315,575]],'#20323d');
 for(let j=0;j<8;j++){const y=373+j*25;const pad=(y-350)*.33;g.strokeStyle='#344954';g.lineWidth=2;g.beginPath();g.moveTo(390-pad,y);g.lineTo(606+pad,y);g.stroke();}
 for(const side of [-1,1]){
  const x=side<0?378:617,dx=side*90;
  poly([[x,347],[x+8,347],[x+dx+8,610],[x+dx,610]],'#070e16');
  poly([[x+2,351],[x+5,351],[x+dx+5,605],[x+dx+2,605]],'#5c8591');
  for(let j=0;j<7;j++){const y=404+j*27,xx=x+dx*(y-347)/263;r(xx-3,y,9,4,j%2?'#6e6244':'#b49d62')}
 }
 // Industrial props grounded in the hangar: cargo blocks, cable coils, power cabinets.
 for(const [x,y,w,h] of [[696,399,78,96],[221,411,80,70],[723,543,59,62]]){panel(x,y,w,h);r(x+8,y+8,w-16,9,'#364852');r(x+8,y+h-20,w-16,7,'#050c14');for(let j=0;j<4;j++)r(x+13+j*10,y+h-17,5,2,'#968254');r(x+w-10,y+22,3,23,'#53737c')}
 panel(682,208,53,127);r(690,221,37,29,'#020a11');r(695,226,25,2,'#598d98');r(695,231,15,2,'#598d98');r(695,238,29,5,'#224e5e');for(let j=0;j<7;j++)r(691,261+j*8,34,3,'#324751');r(721,320,4,4,'#dca66d');
 g.strokeStyle='#03090f';g.lineWidth=8;g.beginPath();g.moveTo(708,334);g.lineTo(708,378);g.lineTo(664,404);g.lineTo(677,472);g.stroke();g.strokeStyle='#3b4c52';g.lineWidth=2;g.stroke();
 // Hoist hanging over the launch vehicle, with black/yellow safety bar.
 r(571,52,5,92,'#030a11');r(572,52,1,92,'#6a838b');panel(552,142,44,21);for(let j=0;j<6;j++)poly([[554+j*7,145],[560+j*7,145],[555+j*7,160],[549+j*7,160]],j%2?'#8a774c':'#15222c');
 g.font='bold 14px monospace';g.fillStyle='#68818a';g.fillText('BAY  /  07',406,86);g.font='10px monospace';g.fillStyle='#62737b';g.fillText('HEAVY ASSAULT DIVISION',388,648);
 // Fine scratches, seams and rivets baked at native pixel resolution.
 for(let i=0;i<65;i++){const x=250+i*113%540,y=70+i*67%610;r(x,y,2+i%7,1,'#3f525725')}
 return c;
}
export function drawMenu(ctx,time=0){
 const W=ctx.canvas.width,H=ctx.canvas.height;ctx.save();ctx.imageSmoothingEnabled=false;ctx.scale(W/800,H/720);
 if(!hangarBackdrop)hangarBackdrop=buildHangar();ctx.drawImage(hangarBackdrop,0,0);drawHangarReactor(ctx,time);
 // Small localized work lights, never a screen-wide glow or strobe.
 ctx.globalAlpha=.5+Math.sin(time*.0015)*.1;ctx.fillStyle='#9bcbd4';ctx.fillRect(393,48,191,2);ctx.restore();
 ctx.save();ctx.imageSmoothingEnabled=false;ctx.scale(W/800,H/720);
 // Grounded tank: oversized hero armor and a gun assembly independent of the hull.
 ctx.fillStyle='#02070dcc';ctx.beginPath();ctx.ellipse(507,507,113,41,-.14,0,Math.PI*2);ctx.fill();
 ctx.save();ctx.translate(498,414);ctx.rotate(.22);drawSprite(ctx,'playerHull',0,0,6.3,time*.24);ctx.save();ctx.scale(4.2,4.2);drawArsenalMounts(ctx,{player:{x:0,y:0,railLevel:3,teslaLevel:2,scatterLevel:3,droneLevel:2,plasmaLevel:3},time:time/1000,arsenalFlashes:{}},time);ctx.restore();
 // Trailer cables and heavy turret retain the same visual vocabulary as the in-game tank.
 ctx.save();ctx.rotate(-.38);ctx.fillStyle='#020710';ctx.fillRect(-50,-51,100,98);ctx.fillStyle='#667f8d';ctx.fillRect(-44,-47,88,84);ctx.fillStyle='#a2b4b9';ctx.fillRect(-40,-47,80,7);ctx.fillStyle='#253d4f';ctx.fillRect(-36,-35,72,61);ctx.fillStyle='#091621';ctx.fillRect(-26,-25,52,36);ctx.fillStyle='#2586a0';ctx.fillRect(-21,-20,42,22);ctx.fillStyle='#6fe8ec';ctx.fillRect(-16,-17,32,7);ctx.fillStyle='#e2ffff';ctx.fillRect(-10,-17,12,3);
 ctx.fillStyle='#050b12';ctx.fillRect(-18,-173,36,126);ctx.fillStyle='#627f91';ctx.fillRect(-13,-170,26,124);ctx.fillStyle='#c3d5d9';ctx.fillRect(-10,-165,6,112);ctx.fillStyle='#253f53';ctx.fillRect(5,-164,6,111);
 for(let y=-145;y<-55;y+=22){ctx.fillStyle='#0d1b29';ctx.fillRect(-15,y,30,7);ctx.fillStyle='#91b6c0';ctx.fillRect(-14,y,6,3)}
 ctx.fillStyle='#07111d';ctx.fillRect(-22,-180,44,22);ctx.fillStyle='#385e72';ctx.fillRect(-18,-178,36,14);ctx.fillStyle='#91eff1';ctx.fillRect(-12,-181,24,5);ctx.fillStyle='#efffff';ctx.fillRect(-5,-181,10,2);
 for(const x of [-38,32]){ctx.fillStyle='#08121b';ctx.fillRect(x,0,7,24);ctx.fillStyle='#c0d0d3';ctx.fillRect(x+1,1,3,4);ctx.fillRect(x+1,18,3,4)}ctx.restore();ctx.restore();
 // Animated articulated maintenance arms sit in front of the tank, attached to pylons.
 for(const side of [-1,1]){const x=side<0?331:674,y=450,reach=side<0?404:600,tip=404+Math.sin(time*.0007+side)*5;
  ctx.strokeStyle='#030910';ctx.lineWidth=19;ctx.beginPath();ctx.moveTo(x,y+75);ctx.lineTo(x,y-15);ctx.lineTo(reach,tip);ctx.stroke();ctx.strokeStyle='#49606b';ctx.lineWidth=11;ctx.stroke();ctx.strokeStyle='#83949a';ctx.lineWidth=3;ctx.stroke();ctx.fillStyle='#0a1520';ctx.fillRect(x-12,y-24,24,21);ctx.fillStyle='#b69d65';ctx.fillRect(x-6,y-20,12,4);ctx.fillStyle='#101e29';ctx.fillRect(reach-7,tip-6,14,12);ctx.fillStyle='#75e5e9';ctx.fillRect(reach-3,tip-2,6,3);}
 // Very light drifting dust is bounded to eighteen pixels/sparks.
 for(let i=0;i<18;i++){const x=300+i*97%440,y=(i*83+time*(.004+i%3*.002))%625+30;ctx.fillStyle=i%4?'#b9d4d51c':'#7ad3df45';ctx.fillRect(x,y,1+(i%2),1+(i%2));}
 // Reserve the title area without flattening the detailed hero side.
 const shade=ctx.createLinearGradient(0,0,800,0);shade.addColorStop(0,'#06111af5');shade.addColorStop(.27,'#06111ad0');shade.addColorStop(.47,'#06111a35');shade.addColorStop(.7,'#06111a00');ctx.fillStyle=shade;ctx.fillRect(0,0,800,720);
 ctx.restore();
}

function drawUltimateTelegraphs(ctx,game){
 const u=game.ultimate||game.bossAttackSafety;if(!u)return;
 drawBossHazards(ctx,{bossHazards:game.ultimateHazards||[]});
 ctx.save();ctx.strokeStyle='#70dcbb';ctx.lineWidth=2;ctx.setLineDash([8,12]);
 for(const x of [u.safeX-u.safeWidth/2,u.safeX+u.safeWidth/2]){ctx.beginPath();ctx.moveTo(x,25);ctx.lineTo(x,700);ctx.stroke();}
 ctx.setLineDash([]);ctx.fillStyle='#70dcbb';
 for(const y of [300,460,620]){ctx.beginPath();ctx.moveTo(u.safeX-8,y);ctx.lineTo(u.safeX,y-6);ctx.lineTo(u.safeX+8,y);ctx.stroke();}
 const owner=(game.enemies||[]).find(e=>e.id===u.ownerId);if(owner){ctx.strokeStyle='#ffbe85';ctx.lineWidth=2;ctx.strokeRect(owner.x-owner.radius-6,owner.y-owner.radius-6,owner.radius*2+12,owner.radius*2+12);}
 ctx.restore();
}

// Armor-connected equipment bays, not UI icons. Layout leaves the main gun's firing axis clear.
export function drawArsenalMounts(ctx,game,time=0){
 const p=game.player;if(!p)return;const flash=game.arsenalFlashes||{};
 const levels={rail:p.railLevel||0,tesla:p.teslaLevel||0,scatter:p.scatterLevel||0,drone:p.droneLevel||0,plasma:p.plasmaLevel||0};
 ctx.save();ctx.translate(p.x,p.y);
 const bay=(x,y,w,h)=>{ctx.fillStyle='#07101b';ctx.fillRect(x-w/2-2,y-h/2-2,w+4,h+4);ctx.fillStyle='#425e71';ctx.fillRect(x-w/2,y-h/2,w,h);ctx.fillStyle='#93b7c6';ctx.fillRect(x-w/2,y-h/2,w,2);ctx.fillStyle='#112c3d';ctx.fillRect(x-w/2+2,y-h/2+3,w-4,h-5)};
 if(levels.rail){ctx.save();ctx.translate(8,-5);ctx.fillStyle='#40576b';ctx.fillRect(-25,-12,12,8);bay(-26,-22,10,28);for(const x of [-30,-24]){ctx.fillStyle='#b7e1eb';ctx.fillRect(x,-45+(flash.rail>0?3:0),3,28);ctx.fillStyle='#43d7e8';for(let j=0;j<levels.rail;j++)ctx.fillRect(x,-32+j*5,3,2);}if(flash.rail>0){ctx.fillStyle='#ebffff';ctx.fillRect(-29,-51,6,9)}ctx.restore();}
 if(levels.scatter){ctx.save();ctx.translate(-52,33);ctx.fillStyle='#40576b';ctx.fillRect(15,-12,12,8);bay(27,-21,14,21);for(let i=-1;i<=1;i++){ctx.fillStyle='#8baabc';ctx.fillRect(26+i*4,-38+(flash.scatter>0?2:0),3,19);ctx.fillStyle='#7cf1df';ctx.fillRect(26+i*4,-38,3,3);}if(flash.scatter>0){ctx.fillStyle='#e4fff3';for(let i=-1;i<=1;i++)ctx.fillRect(25+i*5,-45,4,7)}ctx.restore();}
 if(levels.tesla){ctx.save();ctx.translate(52,-22);ctx.fillStyle='#40576b';ctx.fillRect(-30,8,18,5);bay(-30,14,13,13);ctx.fillStyle='#6396aa';ctx.fillRect(-32,-1,4,16);for(let i=0;i<3;i++){ctx.strokeStyle=i===Math.floor(time/160)%3?'#bfffff':'#3bb5cc';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(-30,3+i*4,6,2,0,0,Math.PI*2);ctx.stroke();}ctx.fillStyle='#bfffff';ctx.fillRect(-32,-3,4,4);ctx.restore();}
 if(levels.plasma){ctx.save();ctx.translate(-6,6);ctx.fillStyle='#40576b';ctx.fillRect(15,8,18,5);bay(30,14,15,16);ctx.fillStyle='#2c7999';ctx.fillRect(25,9,10,10);ctx.fillStyle=flash.plasma>0?'#efffff':'#6ce5ff';ctx.fillRect(28,11,4,6);for(let i=0;i<levels.plasma;i++){ctx.fillStyle='#a6d3e2';ctx.fillRect(24+i*4,21,2,2)}ctx.restore();}
 if(levels.drone){bay(0,30,20,10);ctx.fillStyle='#4fd9e3';ctx.fillRect(-6,27,12,2);const positions=game.dronePositions?.length?game.dronePositions:Array.from({length:levels.drone},(_,i)=>({x:p.x+Math.cos(time*.001+i*Math.PI*2/levels.drone)*43,y:p.y+Math.sin(time*.001+i*Math.PI*2/levels.drone)*43}));for(const d of positions){const x=d.x-p.x,y=d.y-p.y;ctx.fillStyle='#07101b';ctx.fillRect(x-8,y-4,16,9);ctx.fillStyle='#658da3';ctx.fillRect(x-6,y-3,12,6);ctx.fillStyle='#b9ffff';ctx.fillRect(x-2,y-5,4,7);ctx.fillStyle='#44cee97a';ctx.fillRect(x-5,y+5,3,4);ctx.fillRect(x+2,y+5,3,4)}}
 ctx.restore();
}
function drawArsenalProjectile(ctx,b,time){
 if(!['rail','scatter','drone','plasma'].includes(b.kind))return false;
 ctx.translate(b.x,b.y);ctx.rotate(Math.atan2(b.vy||-1,b.vx||0)+Math.PI/2);
 if(b.kind==='rail'){ctx.fillStyle='#39d9fc33';ctx.fillRect(-5,-7,10,38);ctx.fillStyle='#bfffff';ctx.fillRect(-1,-13,2,39);ctx.fillStyle='#4de9ff';ctx.fillRect(-3,-10,6,10);}
 if(b.kind==='scatter'){ctx.fillStyle='#1d826e';ctx.fillRect(-3,-3,6,11);ctx.fillStyle='#a7ffe3';ctx.fillRect(-2,-6,4,7);}
 if(b.kind==='drone'){ctx.fillStyle='#4da5e688';ctx.fillRect(-2,-2,4,14);ctx.fillStyle='#d9edff';ctx.fillRect(-1,-6,2,9);}
 if(b.kind==='plasma'){ctx.fillStyle='#3eb0e73b';ctx.fillRect(-8,-7,16,16);ctx.fillStyle='#35bedf';ctx.fillRect(-5,-5,10,11);ctx.fillStyle='#c6fbff';ctx.fillRect(-3,-3,6,6);ctx.fillStyle='#efffff';ctx.fillRect(-1,-4,2,4);}
 return true;
}
function drawArsenalEffect(ctx,e,time){
 if(e.type==='teslaArc'||e.type==='railBeam'){
  const x2=e.x2??e.toX??e.x,y2=e.y2??e.toY??e.y;ctx.strokeStyle=e.type==='teslaArc'?'#55e6ff':'#bfffff';ctx.lineWidth=e.type==='teslaArc'?2:3;ctx.beginPath();ctx.moveTo(e.x,e.y);for(let i=1;i<=8;i++){const f=i/8,j=e.type==='teslaArc'&&i<8?Math.sin(i*13+(e.x||0))*6:0;ctx.lineTo(e.x+(x2-e.x)*f+j,e.y+(y2-e.y)*f);}ctx.stroke();ctx.fillStyle='#e3ffff';ctx.fillRect(x2-3,y2-3,6,6);return true;
 }
 if(e.type==='plasmaBurst'){const t=1-Math.min(1,(e.life||0)/.4);ctx.strokeStyle='#6ef0ff';ctx.lineWidth=3*(1-t)+1;ctx.beginPath();ctx.arc(e.x,e.y,8+t*(e.radius||40),0,Math.PI*2);ctx.stroke();for(let i=0;i<8;i++){const a=i*Math.PI/4,d=t*(e.radius||40);ctx.fillStyle='#bfffff';ctx.fillRect(e.x+Math.cos(a)*d-1,e.y+Math.sin(a)*d-1,3,3)}return true;}return false;
}
function drawDeckMachinery(ctx,time){
 const off=Math.floor(time*.025)%240;
 for(let y=off-240;y<720;y+=240)for(const side of [-1,1]){const x=side<0?4:449;ctx.fillStyle='#030b12';ctx.fillRect(x,y+70,27,64);ctx.fillStyle='#25404f';ctx.fillRect(x+2,y+72,23,60);ctx.fillStyle='#0b1b28';ctx.fillRect(x+5,y+77,17,49);ctx.strokeStyle='#5d8c9b';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x+13,y+98,8,0,Math.PI*2);ctx.stroke();for(let i=0;i<3;i++){const a=time*.002+i*Math.PI*2/3;ctx.strokeStyle='#3a6274';ctx.beginPath();ctx.moveTo(x+13,y+98);ctx.lineTo(x+13+Math.cos(a)*7,y+98+Math.sin(a)*7);ctx.stroke()}ctx.fillStyle='#7aafb9';ctx.fillRect(x+7,y+117,12,2);}
}
function drawHangarReactor(ctx,time){
 // Launch-platform coupling ring and moving service scanners give the hangar a different silhouette.
 ctx.save();ctx.translate(510,470);ctx.scale(1,.36);for(const [r,c]of [[169,'#07121e'],[163,'#477182'],[151,'#183949']]){ctx.strokeStyle=c;ctx.lineWidth=r===169?18:3;ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke();}
 for(let i=0;i<16;i++){const a=i*Math.PI/8;ctx.strokeStyle=(i+Math.floor(time/300))%8===0?'#beffff':'#468394';ctx.lineWidth=6;ctx.beginPath();ctx.arc(0,0,158,a,a+.09);ctx.stroke();}ctx.restore();
 for(const x of [340,625]){const y=100+(Math.sin(time*.0006)*.5+.5)*210;ctx.fillStyle='#62c8d8';ctx.fillRect(x,y,4,28);ctx.fillStyle='#65e0ef0b';ctx.fillRect(x+4,y,65,28);}
}
