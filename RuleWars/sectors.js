// The next two regions add their own opponents, terrain and bound battle programs.
const cells=(rows,types)=>{
 const h=Math.floor(rows.length/2),w=Math.floor(rows[0].length/2);
 return rows.flatMap((row,y)=>[...row].flatMap((ch,x)=>ch==='.'?[]:[{
  x:x-w,y:y-h,id:ch==='O'?'core':types[ch],rot:x<w?2:0
 }]));
};
const pattern=[
 ['..L..','SSORR','.SSS.','..B..'],
 ['.SRRS.','PSOSRP','..RR..'],
 ['.SLS.','BSOSB','..L..'],
 ['..C..','.SBS.','CSOSC','.SBS.','..C..'],
 ['.CLLC.','SLSLSL','CSOLSC','SLSSLS','.CLLC.'],
 ['.RRS.','LSOSL','..S..','.CRS.'],
 ['.LLL.','CSOSC','.LSS.'],
 ['.SHHHS.','CHHHHHC','CHHOHHC','SHHHHHS','.CHHHC.'],
 ['.DGSD.','DSSOGD','SDSDSS','..DD..'],
 ['..CLL..','.CSDSC.','CHHHSSC','LSHOSSL','CDSSSSC','.LSDSC.','..CLC..'],
 ['..C..','.SBS.','RSOSR','.SBS.','..C..'],
 ['.CSA.','ASOSA','CSASC','.ACA.'],
 ['..R..','.SRB.','BSORB','.BRB.','..B..'],
 ['.CHRC.','SHDSHS','CSOSHC','SHDSHS','.RHRC.'],
 ['.CLBC.','BCSSLB','LSOSLL','BSDSBC','.CCBC.'],
 ['.CLLC.','RSLSSR','CSOSLC','RRSSSR'],
 ['.DLLD.','DSRSRD','LSOSSL','DSSSSD','.DRRD.'],
 ['..CBB..','.SRSSL.','CBRSDLC','RSOHSBR','LBSSSRC','.SDSSB.','..RLC..'],
 ['.CRLSR.','CSLSSRC','RLHOSLD','CDSSRLC','.CRLSC.'],
 ['..CLLCC..','.CLDHLCC.','CSHSSSHLC','LRSSHSSCL','CLSHOHSSC','LSDHSSSLL','CSHSSHCDC','.CLCSLCC.','..CCLLC..']
];
const types={S:'steel',H:'heavy',L:'beam',C:'cannon',R:'rapid',P:'spread',B:'mine',D:'drone',G:'guard',A:'light'};
const presets=[
 {B:'ram',L:'shot',R:'rapid'},{R:'spread',L:'rapid'},{B:'snare',L:'beam'},{B:'mine',C:'shot'},
 {C:'charge',L:'beam'},{R:'rapid',C:'charge'},{L:'shot',C:'cannon'},{C:'cannon',H:'heavy'},
 {D:'drone',G:'guard'},{C:'spread',L:'charge',D:'drone'},
 {R:'cannon',B:'snare',C:'rapid'},{A:'plain',C:'cannon'},{R:'spike',B:'ram'},{D:'repair',H:'shield'},
 {C:'cannon',L:'charge',B:'mine'},{L:'charge',R:'shot'},{R:'spread',L:'beam'},
 {B:'ram',L:'charge',C:'cannon'},{C:'spread',R:'rapid',L:'beam'},
 {C:'spread',L:'charge',D:'drone',R:'rapid'}
];
const metadata=[
 ['钢铁猎手',340,5,34,'高速不对称阵列','侧翼射击与冲刺',140,'hunter'],
 ['弹幕回廊',360,5,36,'散射双翼','反射墙与散射弹幕',155,'corridor'],
 ['寒冰禁区',380,5,38,'冰晶防线','减速激光与冰晶陷阱',165,'frost'],
 ['引力牢笼',400,6,40,'引力环列','预警引力井和范围爆炸',175,'gravity'],
 ['激光审判者',430,6,42,'精英光束阵列','直线、追踪扫射和分支激光',190,'judgment'],
 ['反射矩阵',450,6,44,'反射格栅','追踪、延时和折返弹道',192,'reflect'],
 ['连锁风暴',470,6,46,'多极导电阵列','相邻目标之间传递伤害',200,'chain'],
 ['装甲堡垒',490,7,48,'装甲防线','外围炮台与多层防御',208,'fort'],
 ['机械蜂巢',510,7,50,'蜂巢框架','攻击、防御与干扰召唤物',217,'hive'],
 ['规则吞噬者',550,7,54,'多层吞噬阵列','反弹、爆炸、引力与阶段组合',435,'eater'],
 ['双重领域',580,8,56,'双层火力阵列','远程压制与近域封锁',218,'dual'],
 ['破碎回响',600,8,58,'回响晶格','标记模块破坏后延迟爆炸',224,'echo'],
 ['极速猎杀者',630,8,60,'冲刺阵列','近战预警与连续突进',232,'sprint'],
 ['能量壁垒',660,8,62,'辅助装甲栅格','护盾与有限修复',245,'barrier'],
 ['深渊守卫',700,9,66,'深渊精英阵列','引力陷阱、激光与炸裂',258,'abyss'],
 ['规则迷宫',730,9,68,'迷宫炮阵','多通道、反弹、追踪、穿透',261,'maze'],
 ['无限假象',760,9,70,'投影阵列','分裂、连锁和召唤',277,'illusion'],
 ['多维火力',800,10,72,'综合火力阵列','随距离切换四种攻击',285,'multi'],
 ['混沌矩阵',850,10,76,'综合规则矩阵','多个规则程序与剩余武器调度',295,'chaos'],
 ['规则主宰',900,10,80,'源晶主宰阵列','五种攻击、三阶段终局',580,'sovereign']
];
const metal=(x,y,w,h)=>({x,y,w,h,reflect:true});
const walls={
 corridor:[metal(223,28,112,20),metal(315,308,112,20)],
 reflect:[metal(258,18,20,49),metal(360,307,20,42)],
 maze:[metal(226,0,26,60),metal(316,306,26,54),metal(407,0,25,63)],
 dual:[metal(242,31,68,21)],
 fortress:[metal(235,31,90,18),metal(354,315,86,18)]
};
const byType={
 hunter:{fire:[['accelerate',30]]},corridor:{wall:[['bounce',2]]},
 frost:{hit:[['slow',32]],trapped:[['slow',36]]},
 gravity:{hit:[['pull',46],['blast',35]],trapped:[['pull',40]]},
 judgment:{fire:[['seek',32]],charged:[['split',3,55]]},
 reflect:{fire:[['seek',26],['delay',.52]],wall:[['bounce',2]],laserWall:[['bounce',2]]},
 chain:{hit:[['chain',3,74]]},fort:{fire:[['pierce',1]]},
 hive:{summoned:[['seek',55]],summonHit:[['slow',22]]},
 eater:{hit:[['blast',38]],wall:[['bounce',2]],charged:[['split',3]]},
 dual:{trapped:[['pull',25]],hit:[['blast',29]]},
 echo:{hit:[['chain',2,60]]},sprint:{fire:[['accelerate',35],['pierce',1]]},
 barrier:{hit:[['recycle',10]]},
 abyss:{charged:[['split',3,65]],trapped:[['pull',55]],hit:[['blast',35]]},
 maze:{fire:[['seek',36],['pierce',2]],wall:[['bounce',2]],laserWall:[['bounce',1]]},
 illusion:{hit:[['split',3,59],['chain',3,62]],summoned:[['split',2]]},
 multi:{fire:[['accelerate',35]],hit:[['slow',24]],summonHit:[['pull',35]]},
 chaos:{fire:[['seek',43],['pierce',2]],wall:[['bounce',2]],hit:[['split',3,55],['chain',4,50]],charged:[['split',3,42]]},
 sovereign:{hit:[['split',3,52],['chain',3,62]],fire:[['seek',40]],wall:[['bounce',1]],charged:[['split',3,68]],summonHit:[['chain',3]]}
};
const allocation=[
 'rapid ram steel boost shot','spread shot shield cannon repair','snare beam light rapid boost','mine cannon ram guard shield',
 'beam charge rapid shield repair','charge shot cannon beam boost','cannon blade drone beam repair','heavy ram cannon charge repair',
 'drone guard blade beam shield','spread charge mine drone repair','cannon snare charge shield rapid','cannon beam ram guard shield',
 'spike ram snare boost rapid','shield repair charge cannon steel','charge mine cannon guard shield',
 'shot cannon beam rapid boost','drone guard rapid spread snare','ram charge drone beam rapid','spread charge cannon shield drone',
 'charge drone guard cannon repair'
];
export function sectorProgram(level){
 const chosen=level.program||byType[level.tactic]||{};
 return Object.entries(chosen).map(([event,body])=>({event,body:body.map(([id,value,chance=100])=>({id,value,chance,body:[],otherwise:[]}))}));
}
export const advancedLevels=metadata.map(([name,budget,cap,limit,shape,desc,coreHp,tactic],i)=>{
 const number=11+i, region=number<=20?1:2, boss=number%10===0, elite=number%10===5;
 const layout=cells(pattern[i],{...types,...presets[i]}).map(b=>({...b,echo:tactic==='echo'&&b.id!=='core'&&((b.x+b.y)%3===0),disrupt:tactic==='hive'&&b.id==='drone'&&b.y>=1}));
 const core=layout.find(b=>b.id==='core');
 const dx=core.x,dy=core.y;
 for(const b of layout){
  b.x-=dx;b.y-=dy;
  const ring=Math.abs(b.x)+Math.abs(b.y);
  if(tactic==='fort'){
   if(b.id==='heavy'&&ring>=4)b.id='steel';
   if(b.y<0&&b.id==='heavy')b.id=b.y===-2?'light':'steel';
   if(b.id==='cannon'&&!(Math.abs(b.x)===3&&b.y===1||b.y===2&&Math.abs(b.x)===1||b.x===3&&b.y===-1))b.id=b.y<0?'light':'plain';
  }
  if(tactic==='maze'&&b.id==='steel'&&ring>1)b.id=ring%2===0?'plain':'light';
  if(tactic==='sovereign'&&b.id==='steel'&&ring>=3)b.id=ring%2===0?'plain':'light';
 }
 const stock={plain:9,light:6,steel:6,heavy:4,shot:3,rapid:2,spread:2,cannon:2,mine:2,snare:2,beam:2,charge:2,blade:2,spike:2,ram:2,drone:2,guard:2,shield:2,repair:2,boost:2};
 for(const id of allocation[i].split(' '))stock[id]+=2;
 stock.plain+=Math.floor(i/3);
 return {number,name,budget,cap,limit,shape,desc,coreHp,tactic,region,boss,elite,layout,stock,barriers:walls[tactic]||[],
  reward:470+i*41+(boss?180:0),mark:number===30?'主宰':boss?'首领':elite?'精英':''};
});
