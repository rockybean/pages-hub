import {foeAt,applySpecial,addStock} from './defense.js';
import {stocked} from './logic.js';
import {resolveWeapons,equipRival,supplyStock} from './arsenal.js';
import {blocks} from './data.js';
import {bricks} from './program.js';

export const trialRules=Object.freeze({defense:1,logic:1,arsenal:1,budgetBase:80,budgetStep:5,bossBonus:150,healthGrowth:5,damageGrowth:3});
export const trialTiers=[[1,24,3],[10,40,5],[20,64,7],[30,88,9],[50,128,12],[75,176,16],[100,224,20],[150,280,23],[200,320,25]];
export const trialMilestones=[[10,30],[25,50],[50,100],[75,150],[100,300]];
export const trialThemes=['industrial','molten','frost','storm','source'];
export const trialEnemies=['gunner','hunter','scatter','siege','pursuit','blade','laser','mirror','split','trapper','gravity','hive','shield','repair','executor'];
export const trialBosses=['steel','flame','glacier','depth','voltage','void','stellar','machine','logic','genesis'];
export const trialSkills=['split','sweep','gravity','pulse','chain','delay','swarm','mirror','pierce','shift','overload','protocol'];

const sym={C:'core',s:'shot',r:'rapid',f:'spread',c:'cannon',p:'plain',a:'steel',h:'heavy',l:'light',b:'beam',q:'charge',m:'mine',n:'snare',v:'blade',x:'spike',j:'ram',d:'drone',g:'guard',w:'shield',e:'repair',u:'boost',z:'arc'};
const formation=rows=>{
 const cy=rows.findIndex(row=>row.includes('C')),cx=rows[cy].indexOf('C');
 return rows.flatMap((row,y)=>[...row].flatMap((symbol,x)=>sym[symbol]?[{id:sym[symbol],x:x-cx,y:y-cy,rot:2}]:[]));
};
const enemies=[
 [['.p.','sCp','.p.'],110,49,132,1.5],
 [['.rl','lCl','.r.'],98,91,151,.44,['seek']],
 [['.a.','fCa','.f.'],136,62,144,.78,['accelerate']],
 [['.ha','cCh','.h.'],165,46,176,.95,['blast']],
 [['..l','jxC','.ll'],115,109,27,.46],
 [['.vl','vCa','.xl'],151,92,40,.61,['slow']],
 [['.b.','qCa','.a.'],149,63,196,.90,['pierce']],
 [['.al','rCa','.b.'],154,74,177,.63,['bounce']],
 [['.fs','aCa','..f'],167,66,144,.67,['split']],
 [['.am','nCa','.m.'],173,76,119,.76,['slow','blast']],
 [['.an','bCa','.r.'],152,69,166,.75,['pull','slow']],
 [['.ad','gCa','.d.'],185,57,202,.79,['accelerate']],
 [['.wh','cCw','.h.'],212,50,170,.92,['chain']],
 [['.lg','eCa','.es'],148,76,190,.89,['heal']],
 [['.qz','fCh','.rm'],231,79,153,.62,['seek','split','chain','jam']]
];
const bosses=[
 [['..c.c..','.hhahh.','chhChhc','.hhahh.','..j.c..'],['pulse','pierce','shift']],
 [['..f.m..','.faaha.','faCahcf','.ahmaa.','..f.m..'],['split','delay','pulse','overload']],
 [['..b.n..','.aqaha.','qbCahbn','.anaha.','..n.b..'],['sweep','delay','gravity','pierce']],
 [['..d.g..','.dahaa.','nbCahbd','.agdha.','..n.m..'],['gravity','swarm','pulse','delay']],
 [['..z.u..','.azala.','zzCalrz','.aauaa.','..z.b..'],['chain','shift','overload','sweep']],
 [['..r.b..','.qaaha.','fcCahbr','.ahaaa.','..u.f..'],['shift','mirror','split','sweep']],
 [['..b.q..','.qbaha.','qbCahqb','.ahaba.','..r.z..'],['sweep','split','pierce','chain']],
 [['..g.d..','.ggaha.','gdCahdg','.adhae.','..d.g..'],['swarm','delay','overload','pulse']],
 [['..w.e..','.raaha.','zqCahfw','.ahama.','..b.n..'],['mirror','chain','delay','gravity','overload']],
 [['..q.c.g..','.baahwaa.','fzahChadz','.qaaahnm.','..u.e.b..'],trialSkills]
];
const modifiers={seek:40,split:2,chain:2,bounce:1,slow:35,accelerate:35,pierce:1,blast:35,pull:28,jam:22};
const supplies=[
 ['plain','steel','light','shot','rapid','spread','cannon','spike','blade','mine','boost'],
 ['heavy','beam','charge','ram','shield','repair'],
 ['drone','snare','guard'],
 ['arc']
];
const advancedRules={
 10:['pierce','delay','recycle','shieldRule','repairRule'],
 20:['spawn','else','repeat'],30:['accelerate','chain','pull'],50:['jam']
};
const builtRules=new Set(Object.values(advancedRules).flat());
export const trialKind=wave=>wave%10===0?'boss':wave%5===0?'elite':'normal';
export const trialBonus=(wave,rules=trialRules)=>rules.budgetBase+rules.budgetStep*(wave-1)+(trialKind(wave-1)==='boss'?rules.bossBonus:0);
export const earnedTrialCoins=wave=>Math.floor(wave/10)*15+(Math.floor(wave/5)-Math.floor(wave/10))*5+(wave-Math.floor(wave/5))*2;
const hash=n=>{
 n=Math.imul((n^(n>>>16))>>>0,0x45d9f3b);n=Math.imul(n^(n>>>16),0x45d9f3b);return (n^(n>>>16))>>>0;
};
export const trialSeed=(wave,version=0)=>hash(hash(wave>>>0)^hash(Math.floor(wave/4294967296))^hash(version+19));
const compressed=(wave,pct,k,cap)=>1+cap*(-Math.expm1(-Math.log1p(pct/100)*(wave-1)*k/cap));
const rule=(id,value)=>({id,value,chance:100,body:[],otherwise:[]});
function enemyProgram(ids){
 return ['fire','hit','wall','laserWall'].map(event=>({event,body:ids.filter(id=>modifiers[id]&&
  (event==='wall'||event==='laserWall'?id==='bounce':event==='hit'?['split','chain','slow','blast','pull','jam'].includes(id):['seek','accelerate','pierce'].includes(id))).map(id=>rule(id,modifiers[id]))}));
}
export function trialWave(wave,version=0,rules=trialRules,testBoss=''){
 if(!Number.isSafeInteger(wave)||wave<1)throw RangeError('Invalid trial wave');
 const [,limit,cap]=trialTiers.findLast(([from])=>from<=wave);
 const chosen=trialBosses.indexOf(testBoss),kind=chosen>=0?'boss':trialKind(wave),seed=trialSeed(wave,version),theme=trialThemes[Math.floor((wave-1)/20)%trialThemes.length];
 const hp=compressed(wave,rules.healthGrowth,rules.defense?.45:.68,rules.defense?5:13),damage=rules.defense?compressed(wave,rules.damageGrowth,.24,.65)*(kind==="boss"?.66:.87/Math.sqrt(wave>100?5:wave>50?4:wave>20?2:1)):compressed(wave,rules.damageGrowth,.65,2.1);
 const pool=wave<5?[0,1,2]:wave<10?[0,1,2,3,4,5]:wave<20?[1,2,3,4,5,6,7,8,12]:wave<30?[3,4,6,7,8,9,10,11,12,13]:trialEnemies.map((_,i)=>i);
 const count=wave<10?1:wave<20?1+seed%2:wave<30?2+seed%2:wave<50?3+seed%2:wave<100?4+seed%3:5+seed%4;
 const makeEnemy=(n,i)=>{
  const [rows,core,speed,range,cadence,ids=[]]=enemies[n];
  const elite=kind==='elite'&&i===0;
  const layout=formation(elite?[...rows,'axm']:rows);
  return {id:trialEnemies[n],layout,core:core*hp*(elite?1.7:1),armor:Math.sqrt(hp)*(elite?1.26:1),speed:Math.min(115,speed+Math.min(13,wave*.1)),range,cadence,heal:ids.includes('heal'),elite,
   tactic:n===4||n===5?'rush':n===9||n===10?'zone':n===12||n===13?'escort':'orbit',
   skills:elite?['shift',n%2?'gravity':'split']:[],program:enemyProgram(elite?[...ids,'slow','pierce']:ids)};
 };
 const bossIndex=chosen>=0?chosen:wave<=100?wave/10-1:seed%bosses.length;
 const roster=kind==='boss'?(()=>{
  const [rows,skills]=bosses[bossIndex];
  return [{id:trialBosses[bossIndex],boss:true,layout:formation(rows),core:(265+bossIndex*32)*Math.pow(hp,.88),armor:Math.sqrt(hp)*1.08,
   speed:54+bossIndex*2,range:155,cadence:1.02,tactic:'orbit',skills,phases:bossIndex===9?5:3,program:enemyProgram(['pierce','slow'])}];
 })():Array.from({length:count},(_,i)=>makeEnemy(wave===1?0:pool[hash(seed+i*101)%pool.length],i));
 const stock={};
 for(const [i,from] of [1,10,20,30].entries())if(wave>=from)
  for(const id of supplies[i])stock[id]=(i===0&&['plain','light','steel'].includes(id)?5:2)+(wave>=50?2:0)+(wave>=100?1:0);
 const ruleStock=Object.fromEntries(Object.keys(bricks).filter(id=>!builtRules.has(id)||Object.entries(advancedRules).some(([from,list])=>wave>=Number(from)&&list.includes(id))).map(id=>[id,wave>=50?4:wave>=20?3:1]));
 if(rules.arsenal){
  const specs=resolveWeapons(rules.weapons);
  Object.assign(stock,supplyStock({trial:{wave}},specs,stock));
  if(kind!=='normal'||wave%3===0)equipRival(roster[0].layout,wave,specs,true);
 }
 if(rules.defense){addStock(stock,wave,true);applySpecial(roster[0],foeAt(wave,true));}
 const trial={defense:rules.defense,logic:rules.logic,legacy:!rules.arsenal,wave,kind,theme,roster,seed,damage,version,limit,cap,extent:limit>=176?12:limit>=64?9:7,stock,ruleStock:stocked(ruleStock,rules.logic?wave:0,true)};
 return {number:101,runtime:{weapons:rules.weapons},trial,layout:roster[0].layout,coreHp:roster[0].core,cap,boss:kind==='boss',elite:kind==='elite',weapon:'shot',name:'',barriers:[],pressure:1,skin:kind==='boss'&&bossIndex===9};
}
export function trialInitial(){
 return {points:300,serial:0,groups:[],owned:{},stash:[],build:formation(['.p..','ppCs','.pp.','..p.']).map((part,i)=>({...part,rot:0,uid:'trial-'+i,hp:blocks[part.id].hp}))};
}
export function repairCost(block,priority){
 if(block.hp>=(block.maxHp??blocks[block.id].hp))return 0;
 if(priority==='core'&&block.id!=='core'||priority==='attack'&&!['射击','激光','近战','陷阱','召唤'].includes(blocks[block.id].group)||priority==='defense'&&(block.id==='core'||['射击','激光','近战','陷阱','召唤'].includes(blocks[block.id].group)))return 0;
 const fraction=1-block.hp/(block.maxHp??blocks[block.id].hp);
 return block.id==='core'?20*(priority==='core'?1:Math.max(1,Math.ceil(fraction*10-1e-8))):({plain:5,steel:10,heavy:15,light:5}[block.id]??Math.max(1,Math.ceil(fraction*18)));
}
