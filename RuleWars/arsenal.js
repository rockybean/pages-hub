// Distances and velocities use one grid cell as the unit. Beam damage is per second.
const rows=[
 ['pulse','脉冲炮','射击',85,110,22,.85,13,6,5,'#4fe6e1',.1,22],
 ['ricochet','弹射炮','射击',110,120,38,1.2,14,16,10,'#ffda67',0,18],
 ['siege','蓄能重炮','射击',180,200,260,3.2,18,36,25,'#ff7543',1.4,13],
 ['missile','追踪导弹','射击',150,130,90,1.6,24,26,20,'#ff9455',.16,14],
 ['prism','折射激光','激光',140,120,95,1.8,22,21,15,'#af87ff',.12,0,.8],
 ['sweep','扫荡激光','激光',190,150,125,3,16,46,35,'#ff693e',.45,0,1.4],
 ['focus','聚能激光','激光',260,170,80,6,15,76,60,'#ce89ff',.15,0,4],
 ['orbit','能量回旋刃','近战',100,150,34,.45,1.6,11,8,'#66f6ff'],
 ['lance','伸缩尖刺','近战',80,135,60,1,1.8,4,3,'#b6efff',.12],
 ['hammer','震荡锤','近战',160,190,120,2.4,3,31,25,'#ffbe50',.45],
 ['crawler','移动陷阱','陷阱',105,100,130,4,2.2,16,12,'#ffa432',.17],
 ['magnet','磁力陷阱','陷阱',170,130,60,7,4.5,51,40,'#8084ff',.22],
 ['detonator','自爆召唤器','召唤',200,140,160,5,2.5,56,45,'#ff493a',.35],
 ['satellite','激光召唤器','召唤',280,160,45,8,8,81,70,'#80eaff',.42],
 ['amplifier','能量增幅器','辅助',240,180,0,0,1,91,85,'#ffe077']
];
export const arsenal=Object.fromEntries(rows.map(([id,name,group,price,hp,damage,cycle,range,chapter,wave,color,charge=0,speed=0,duration=0])=>
 [id,{id,name,group,price,hp,damage,cycle,range,chapter,wave,color,charge,speed,duration,weight:id==='siege'?4:hp/80,desc:name}]));
export const classic={
 shot:[.56,18,294,1],rapid:[.24,11,320,1],spread:[.75,11,240,5],cannon:[.85,54,190,1],
 mine:[2.25,52],snare:[2.5,10],beam:[1.2,36,.24],charge:[2.25,64,.8],
 blade:[.44,28,33],spike:[.59,36,30],ram:[.83,49,43],drone:[3.5,16],guard:[3.5,0],arc:[.96,21,282,3]
};
export function resolveWeapons(patches={}){
 return Object.fromEntries(Object.entries(arsenal).map(([id,spec])=>[id,{...spec,...patches?.[id]}]));
}
export function stockFor(spec,n,trial){
 const age=n-(trial?spec.wave:spec.chapter);
 if(age<0)return 0;
 const advanced=['激光','召唤'].includes(spec.group)||['amplifier','siege','magnet'].includes(spec.id);
 const tier=age>=100?4:age>=50?3:age>=25?2:age>=10?1:0;
 if(!trial&&age&&n%10&&n%4===spec.chapter%4)return 0;
 const count=(advanced?[1,1,2,3,3]:[1,2,3,4,5])[tier];
 return Math.min(spec.id==='amplifier'?2:advanced?3:5,trial?spec.waveStock??count:spec.stock??count);
}
export function supplyStock(level,specs,base){
 const out={...base},wave=level.trial?.wave;
 for(const spec of Object.values(specs)){
  const count=stockFor(spec,wave||level.number,!!wave);
  const amount=wave?count:level.number<spec.chapter?0:level.runtime?.stage?.stock?.[spec.id]??count;
  if(amount)out[spec.id]=amount;else delete out[spec.id];
 }
 return out;
}
export function allowedRule(id,rule,event){
 const spec=arsenal[id];
 if(!spec)return true;
 if(id==='amplifier')return false;
 if(event==='summonLost'||event==='end'&&spec.group!=='射击')return false;
 if(rule==='seek')return spec.group==='射击'&&id!=='missile';
 if(rule==='split')return spec.group!=='近战'&&id!=='magnet'&&(spec.group!=='召唤'||event==='summoned')&&(id!=='crawler'||event==='trapped');
 if(rule==='blast')return !['hammer','crawler','detonator'].includes(id);
 if(['bounce','pierce','accelerate','delay'].includes(rule))return spec.group==='射击';
 if(rule==='spawn')return spec.group!=='召唤';
 return true;
}
export function equipRival(layout,n,specs,trial=false){
 const choices=Object.values(specs).filter(s=>stockFor(s,n,trial));
 if(!choices.length)return layout;
 const chosen=choices.find(s=>n===(trial?s.wave:s.chapter))||choices[(n*7+Math.floor(n/10))%choices.length];
 const exposed=layout.filter(b=>b.id!=='core'&&!layout.some(q=>q.y===b.y&&q.x<b.x)&&!['shield','repair'].includes(b.id));
 const part=chosen.id==='amplifier'?exposed.find(b=>layout.some(q=>q.id!=='core'&&Math.abs(q.x-b.x)+Math.abs(q.y-b.y)===1)):
  exposed.find(b=>['steel','light','heavy','plain'].includes(b.id))||exposed[0];
 if(!part)return layout;
 part.id=chosen.id;part.rot=2;
 if(chosen.id==='amplifier'){
  const adjacent=layout.find(b=>b.id!=='core'&&Math.abs(b.x-part.x)+Math.abs(b.y-part.y)===1);
  if(adjacent)adjacent.id='shot';
 }
 return layout;
}
