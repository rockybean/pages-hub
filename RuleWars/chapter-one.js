// Region terrain, formations and attack programs for levels 31–100.
// Stable identifiers connect combat events, previews and locale catalogs.
const formations=[
 ['.A...','RSC..','.OSRH','..SR.'],
 ['.R.R.','SS.SS','SSOSS','.CRC.'],
 ['..L..','.SSS.','BSOLB','.SCR.'],
 ['.C.C.','BS.SB','LSOSL','.SSS.'],
 ['.CLLC.','.SSSS.','RSOSSR','.SHHS.'],
 ['..B..','R.S.L','CSOSC','.SSS.','.R.C.'],
 ['.DHG.','DSSSD','RSOSR','.D.S.'],
 ['.LHL.','CSHSC','RHOHR','BSHSB','.SDS.'],
 ['.C.L.','BS.SD','RSOSR','SSBSS','L...C'],
 ['..CLS..','.RSSSC.','LSHHSSL','CSHOSSD','DSHRHSC','.SSBSS.','..SDS..']
];
const armor={S:'steel',H:'heavy'};
const families=[
 {id:'vanguard',tactic:'hunter',weapons:{R:'rapid',C:'spike',A:'boost'},program:{fire:[['accelerate',26]]}},
 {id:'crossfire',tactic:'corridor',weapons:{R:'spread',C:'cannon'},program:{wall:[['bounce',1]],hit:[['slow',18,40]]}},
 {id:'frost',tactic:'frost',weapons:{L:'beam',B:'snare',C:'rapid'},program:{hit:[['slow',30]],trapped:[['pull',19,45]]}},
 {id:'gravity',tactic:'gravity',weapons:{B:'mine',C:'cannon',L:'beam'},program:{hit:[['blast',23,55]],trapped:[['pull',34]]}},
 {id:'lance',tactic:'judgment',weapons:{C:'charge',L:'beam',R:'rapid'},program:{charged:[['split',2,55]],laserWall:[['bounce',1,45]]}},
 {id:'pursuit',tactic:'sprint',weapons:{B:'ram',C:'blade',R:'spike',L:'light'},program:{hit:[['blast',17,60],['slow',14,40]]}},
 {id:'swarm',tactic:'hive',weapons:{R:'shot',D:'drone',G:'guard'},program:{summoned:[['seek',36]],summonHit:[['slow',26,50]]}},
 {id:'bastion',tactic:'barrier',weapons:{R:'repair',L:'shield',C:'cannon',B:'blade',D:'charge'},program:{hit:[['recycle',8]],fire:[['pierce',1,45]]}},
 {id:'weave',tactic:'chaos',weapons:{R:'rapid',C:'spread',L:'beam',B:'mine',D:'drone'},program:{hit:[['split',2,45],['chain',2,55]],fire:[['seek',30,65]],wall:[['bounce',1]]}},
 {id:'warden',tactic:'sovereign',weapons:{R:'rapid',C:'spread',L:'charge',B:'mine',D:'drone'},program:{hit:[['chain',2,52]],charged:[['split',2,55]],wall:[['bounce',1]]}}
];
const regions=[
 {id:'foundry',veil:'#81371d65',metal:'#ad7355',light:'#f5ae6e',terrain:'rails',special:{C:'cannon'},focus:['steel','cannon','ram'],rule:['blast',20,35],boss:[['fan','ricochet'],['well','fan','pulse'],['ricochet','pulse','laser']]},
 {id:'crystal',veil:'#12577d62',metal:'#5085aa',light:'#93dafa',terrain:'crystals',special:{A:'light'},focus:['snare','beam','boost'],rule:['slow',24,55],boss:[['laser','ricochet'],['frost','laser','fan'],['frost','laser','pulse']]},
 {id:'grid',veil:'#62467466',metal:'#8773aa',light:'#cdb5ff',terrain:'circuits',special:{R:'arc'},focus:['arc','spread','shield'],rule:['jam',12,46],boss:[['ricochet','fan'],['laser','ricochet','summon'],['cross','ricochet','laser']]},
 {id:'abyss',veil:'#38245685',metal:'#75599b',light:'#db9dfb',terrain:'rifts',special:{B:'snare'},focus:['mine','snare','charge'],rule:['pull',28,47],boss:[['well','fan'],['well','cross','summon'],['cross','pulse','well']]},
 {id:'hive',veil:'#31562f69',metal:'#688955',light:'#bfec83',terrain:'honeycomb',special:{A:'boost'},focus:['drone','guard','repair'],rule:['spawn',1,22],boss:[['summon','fan'],['summon','well','laser'],['summon','pulse','cross']]},
 {id:'citadel',veil:'#78602969',metal:'#ad9469',light:'#ffe3a0',terrain:'bulwarks',special:{A:'shield'},focus:['heavy','shield','cannon'],rule:['pierce',1,55],boss:[['pulse','ricochet'],['laser','fan','pulse'],['cross','pulse','ricochet']]},
 {id:'nexus',veil:'#27377280',metal:'#616db0',light:'#b8cdff',terrain:'orbits',special:{C:'charge'},focus:['charge','beam','light'],rule:['split',2,43],boss:[['laser','fan','ricochet'],['well','summon','frost','laser'],['cross','frost','pulse','ricochet']]}
];
const stock={plain:10,steel:7,heavy:5,light:7,shot:3,rapid:3,spread:3,cannon:3,beam:3,charge:3,mine:3,snare:3,blade:2,spike:3,ram:3,drone:3,guard:3,shield:3,repair:3,boost:3,arc:2};
const mirror=(x,mirrorX)=>mirrorX?-x:x;
function formation(stage,region,kind,local){
 const rows=formations[local],coreY=rows.findIndex(row=>row.includes('O')),coreX=rows[coreY].indexOf('O');
 const opposite=(stage+local)%2!==0;
 const blocks=rows.flatMap((row,y)=>Array.from(row,(c,x)=>{
  if(c==='.')return null;
  const dx=mirror(x-coreX,opposite),dy=y-coreY;
  let id=c==='O'?'core':armor[c]||kind.weapons[c]||'plain';
  if(c==='S'&&Math.abs(dx)+Math.abs(dy)>1&&((x+y+stage)%3===0))id=(stage+local)%2?'light':'plain';
  if(region.special[c]&&c!=='O'&&((x+y+stage)%3===0)&&!['sprint','sovereign','hive','barrier'].includes(kind.tactic))id=region.special[c];
  if(local===6&&y!==coreY+1&&c==='D'&&(x+y+stage)%2===0)id='light';
  return {x:dx,y:dy,id,rot:dx<0?2:0,echo:stage===3&&c==='B'&&local===8,disrupt:stage===4&&c==='D'&&y===coreY+1};
 }).filter(Boolean));
 // Add a connected side socket to change exposed modules and flanking routes.
 const tip=[...blocks].sort((a,b)=>Math.abs(b.x)+Math.abs(b.y)-Math.abs(a.x)-Math.abs(a.y))[0];
 const end={x:tip.x+(tip.x<0?-1:1),y:tip.y,id:local===9?['snare','snare','shield','mine','guard','shield','snare'][stage]:stage%2?'light':'plain',rot:tip.rot};
 if(!blocks.some(b=>b.x===end.x&&b.y===end.y))blocks.push(end);
 return blocks;
}
function obstacles(region,local){
 // Low and high islands leave a broad central lane even for legal large builds.
 const t=(region*3+local)%7, lane=(local*7)%24;
 const make=(x,y,w,h)=>({x,y,w,h,reflect:[1,2,5,6].includes(region)});
 const upper=make(219+t*13,15+lane/3,38+(local%3)*9,15+t);
 const lower=make(338-t*8,307+lane/4,49+(region%3)*12,18+(local%4));
 if([0,5,9].includes(local))return [upper,lower];
 const wing=make(374+(region%3)*11,57+(local%3)*5,26+local,14);
 return [upper,lower,wing];
}
export const newRegions=regions;
export const chapterBossSkillIds=['fan','ricochet','well','laser','summon','pulse','frost','cross'];
export const chapterLevels=regions.flatMap((region,r)=>families.map((kind,s)=>{
 const number=31+r*10+s,boss=s===9,elite=s===4;
 const layout=formation(r,region,kind,s);
 const ownStock={...stock};
 for(const id of region.focus)if(Object.hasOwn(ownStock,id))ownStock[id]+=2;
 for(const id of new Set(Object.values(kind.weapons)))if(Object.hasOwn(ownStock,id))ownStock[id]++;
 const base=structuredClone(kind.program);
 const changes=base.hit||[];
 if(!changes.some(([id])=>id===region.rule[0]))base.hit=[...changes,region.rule];
 const phases=boss?region.boss.map(skills=>({skills})):undefined;
 return {
  number,region:r+3,scenario:kind.id,tactic:kind.tactic,boss,elite,skin:r===6?'origin':null,
  layout,stock:ownStock,barriers:obstacles(r,s),
  palette:region,stations:(s===2||r===1&&s===9)?[{x:270,y:116,r:32},{x:370,y:242,r:32}]:undefined,
  program:base,localization:{enemies:[kind.id],...(phases?{phases}:{})},
  cap:Math.min(10,8+Math.floor(r/2)),limit:Math.min(80,54+r*4+s),
  budget:920+r*65+s*17,coreHp:number===80?518:(boss?515:elite?267:187)+r*22+s*5,
  pressure:.66+r*.015-(s===4?.10:s===8?.13:s===6?.04:number===80?.09:0),
  cadence:.54-r*.014+(s===4||s===8?.15:s===1?.07:0),
  reward:750+r*89+s*22+(boss?140:0)
 };
}));
