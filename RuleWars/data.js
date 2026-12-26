import {partById} from './defense.js';
import {arsenal} from './arsenal.js';
import {advancedLevels} from './sectors.js';
import {chapterLevels} from './chapter-one.js';
const specs = [
 ['plain','普通方块','基础',20,48,1,'交叉加固的通用连接模块。','#697f9a'],
 ['steel','钢铁方块','基础',50,88,1.8,'铆接钢板可以保护核心。','#a3b5c7'],
 ['heavy','重型装甲方块','基础',100,160,3.4,'层叠装甲抵御持续火力。','#667084'],
 ['light','轻型方块','基础',40,32,.35,'轻量合金有利于移动。','#70aeae'],
 ['shot','单发射击方块','射击',80,62,1.4,'发射精准的高速弹丸。','#59cee0'],
 ['rapid','连发射击方块','射击',150,58,1.6,'以短间隔持续发射。','#4cb0d0'],
 ['spread','散射方块','射击',180,72,1.8,'扇形发射五颗弹丸。','#6fc8ed'],
 ['cannon','重炮方块','射击',220,85,2.5,'慢速高伤害弹丸。','#f1a96a'],
 ['mine','地雷方块','陷阱',100,66,1.5,'部署感应爆炸地雷。','#ffb753'],
 ['snare','减速陷阱方块','陷阱',130,62,1.4,'在敌方路径上部署减速场。','#72dfdb'],
 ['beam','持续激光方块','激光',200,64,1.7,'短蓄力后投射持续激光。','#b685ed'],
 ['charge','蓄能激光方块','激光',280,80,2.1,'蓄力 800 毫秒后发射高伤害光束。','#db9bff'],
 ['blade','旋转刀片方块','近战',120,84,1.8,'旋转刀刃打击周围方块。','#c4dae7'],
 ['spike','尖刺方块','近战',90,95,1.4,'近距离伸出装甲尖刺。','#eab487'],
 ['ram','冲击方块','近战',180,110,2.2,'对近处目标施加冲击。','#fa8f6d'],
 ['drone','攻击召唤方块','召唤',250,68,2,'释放会追击并射击的方块。','#64edab'],
 ['guard','防御召唤方块','召唤',220,78,2,'释放拦截弹丸的防御方块。','#9ee585'],
 ['shield','护盾方块','辅助',150,98,1.8,'减轻相邻方块受到的伤害。','#5ad7ff'],
 ['repair','修复方块','辅助',180,70,1.5,'自动修复一块受损模块。','#8edd98'],
 ['boost','加速方块','辅助',120,57,1.1,'提高战斗结构移动速度。','#ffd179'],
 ['arc','脉冲连发方块','射击',205,68,1.7,'沿瞄准方向依次发射三枚青蓝电脉冲。','#89dbff'],
 ['core','核心方块','核心',0,165,0,'控制整个结构。被摧毁时战斗结束。','#55e9ed']
];
export const blocks=Object.fromEntries(specs.map(([id,name,group,price,hp,weight,desc,color])=>[id,{id,name,group,price,hp,weight,desc,color}]));
Object.assign(blocks,arsenal,partById);
export const rules=[
 ['split','分裂','命中后分裂并均分弹丸伤害',2,5,3],['seek','追踪','在限定时间内转向敌人',1,4,2],['bounce','反弹','触及竞技场边界时反弹',1,3,2],['blast','爆炸','命中后造成范围伤害',12,36,24],['pierce','穿透','穿过命中的方块',1,4,2],['slow','减速','降低敌人的移动速度',1,4,2],['accelerate','加速','弹丸在飞行中加速',1,4,2],['chain','连锁','在附近方块之间传递伤害',1,4,3],['pull','吸引','短暂牵引敌方结构',1,4,2],['spawn','召唤','命中后生成战斗小方块',1,3,1],['delay','延时','发射前等待指定时间',1,5,2],['recycle','能量回收','命中后恢复攻击能量',1,8,4]
].map(([id,name,desc,min,max,value],i)=>({id,name,desc,min,max,value,price:90+i*10,phase:['seek','bounce','accelerate','delay','pierce'].includes(id)?'飞行':'命中'}));
const cross=[[0,0],[0,-1],[-1,0],[1,0],[0,1]];
const line=(n,y=0)=>Array.from({length:n},(_,i)=>[i-(n>>1),y]);
const rect=(w,h)=>Array.from({length:w*h},(_,i)=>[i%w-(w>>1),Math.floor(i/w)-(h>>1)]);
const ring=rect(5,4).filter(([x,y])=>Math.abs(x)===2||y===-2||y===1);
const layouts=[
 cross,line(7),rect(3,3),[[0,0],[0,-1],[0,-2],[0,1],[0,2],[-1,0],[1,0]],
 [...line(5,1),[-2,0],[2,0],[-2,-1],[2,-1],[0,0],[0,2]],
 line(13),[[0,0],...ring],
 [...rect(5,3),[-2,-2],[-1,-2],[2,2],[3,2]],
 rect(5,5).filter(([x,y])=>!(x===2&&Math.abs(y)===2)),
 rect(7,7).filter(([x,y])=>Math.abs(x)+Math.abs(y)<5||Math.abs(x)===3&&Math.abs(y)===2)
];
const origins=[
 ['初次接触',1,'十字形结构','基础移动与单发射击','shot'],
 ['双重火力',2,'横向结构','双向射击覆盖','rapid'],
 ['钢铁防线',2,'实心装甲结构','装甲防御与重炮','cannon'],
 ['追逐者',2,'箭头形结构','高速追击与近战','blade'],
 ['危险区域',3,'U 形结构','地雷与区域封锁','mine'],
 ['紫色光束',3,'长条形结构','蓄能激光','charge'],
 ['方块蜂群',3,'空心结构','持续召唤与支援','drone'],
 ['双向威胁',4,'不对称结构','射击与近战组合','spread'],
 ['规则守卫',4,'多层结构','多规则协同攻击','beam'],
 ['核心暴君',5,'大型多层结构','三阶段首领战','charge']
].map(([name,cap,shape,desc,weapon],index)=>({number:index+1,name,cap,shape,desc,weapon,reward:120+index*35,layout:layouts[index],region:0,boss:index===9,elite:false,barriers:[]}));
export const levels=[...origins,...advancedLevels,...chapterLevels];
export const initial={
 coins:500, inventory:{core:1,plain:6,shot:1}, ownedRules:['split','seek','bounce'], equipped:[], progress:0,best:{},
 build:[[0,0,'core'],[1,0,'shot'],[-1,0,'plain'],[0,-1,'plain'],[0,1,'plain'],[-2,0,'plain'],[1,1,'plain'],[0,2,'plain']].map(([x,y,id])=>({x,y,id,rot:0})),
 tutorialComplete:false,settings:{music:55,sfx:70,quality:'auto'}
};
export function connected(items){
 const origin=items.find(item=>item.id==='core');
 if(!origin) return new Set();
 const map=new Map(items.map(item=>[item.x+','+item.y,item]));
 const seen=new Set([origin]), queue=[origin];
 for(const item of queue) for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
  const next=map.get((item.x+dx)+','+(item.y+dy));
  if(next&&!seen.has(next)){seen.add(next);queue.push(next);}
 }
 return seen;
}
export function attributes(build,specs={}){
 const weight=build.reduce((n,b)=>n+blocks[b.id].weight,0);
 const hp=build.reduce((n,b)=>n+(specs[b.id]||blocks[b.id]).hp,0);
 const speed=Math.round(103/(1+weight*.039)+build.filter(b=>b.id==='boost').length*12);
 const attack=build.filter(b=>!['核心','基础','辅助'].includes(blocks[b.id].group)).length;
 return {hp,weight:weight.toFixed(1),speed,attack};
}
