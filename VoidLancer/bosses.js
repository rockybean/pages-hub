'use strict';
const BossEngine={fields:[],devices:[],serial:0,
 names:[['双重轨道炮','机械炮塔展开','地震冲击炮','装甲破片风暴','磁力牵引炮','钢铁防御阵列','末日歼灭炮'],['舰载机群','鱼雷矩阵','侧舷齐射','无人机自爆阵','空投能源炸弹','舰体分离攻击','深渊舰队总攻'],['连锁闪电','电磁脉冲环','雷云标记','电弧牢笼','雷电长矛','球状闪电','天罚雷暴'],['瞬间三连狙击','高速残影突袭','交叉刀光','回旋弹刃','幻影诱导射击','极限追击','猩红超载'],['空间裂隙','引力漩涡','空间折射','虚空吞噬球','维度切割','时空延迟弹','虚空坍缩'],['冰晶长枪','冰晶分裂','寒冰墙壁','暴风雪领域','冰刺喷发','冰晶镜面','绝对零度'],['火焰喷射器','熔岩爆弹','燃烧旋轮','火焰喷泉','燃烧陨石','热能超载','恒星熔炉'],['量子瞬移射击','幽灵分身','相位穿梭弹','残影陷阱','镜像弹幕','虚实交替','量子风暴'],['导弹发射井','重型迫击炮','防空火力网','机械地雷阵','旋转炮塔','堡垒装甲展开','毁灭火力覆盖'],['裁决光刃','能量棱镜','审判标记','轨道能量环','自适应弹幕','核心过载','终焉裁决']],
 clear(){this.fields=[];this.devices=[]},
 later(e,delay,fn){FX.later(delay,()=>{if(state==='play'&&e.hp>0&&enemies.includes(e))fn()})},
 field(e,kind,x,y,opt={}){if(this.fields.length>=100)return;const f={kind,x,y,c:colors[e.id],d:e.atk,warn:1,life:1,age:0,r:55,owner:e,uid:++this.serial,...opt};this.fields.push(f);return f},
 device(e,kind,x,y,opt={}){if(this.devices.length>=32)return;const d={kind,x,y,owner:e,id:++this.serial,hp:kind==='armor'?P.damage*9:P.damage*4,r:20,age:0,life:6,cd:1,c:colors[e.id],...opt};this.devices.push(d);return d},
 bullet(e,x,y,a,s=230,r=6,opt={}){this.emit(e);const b=shot(x,y,a,s,e.atk,colors[e.id],r,opt.home||0);if(b)Object.assign(b,{theme:e.id,age:0,originX:x,originY:y,startVx:Math.cos(a)*s,startVy:Math.sin(a)*s,owner:e,...opt});return b},
 aim(x,y){return Math.atan2(P.y-y,P.x-x)},
 fan(e,x,y,n=5,gap=.16,s=220,a=this.aim(x,y),opt={}){for(let i=0;i<n;i++)this.bullet(e,x,y,a+(i-(n-1)/2)*gap,s,6,opt)},
 lock(e,x,y,delay=.6,speed=660,opt={}){const tx=P.x,ty=P.y;this.field(e,'line',x,y,{xx:tx,yy:ty,warn:delay,life:.09,width:2,d:0});this.later(e,delay,()=>this.bullet(e,x,y,Math.atan2(ty-y,tx-x),speed,5,opt))},
 dash(e,x,y){FX.add('afterimage',e.x,e.y,colors[e.id],1,.45,{id:e.id});e.travel={x:clamp(x,W*.45,W*.88),y:clamp(y,170,H-130),left:.24};this.field(e,'ghost',e.travel.x,e.travel.y,{warn:0,life:.3,d:0,r:45})},
 begin(e){e.skill=(e.skill+1+Math.floor(Math.random()*(this.skills[e.id].length-1)))%this.skills[e.id].length;e.cast=1.05+(e.id%3)*.14+(e.skill===6?1.6:0)+(e.id===0&&e.skill===6?.7:0);e.castTotal=e.cast;e.cd=e.cast+(3.1+e.id*.17+e.skill*.28)*(e.hp/e.max<.5?.8:1);e.plan={x:P.x,y:P.y};e.animationKey=e.id*10+e.skill;e.fired=false;this.sound(e,'prepare');toast(bossNames[e.id]+' / '+this.names[e.id][e.skill],Math.min(2,e.cast))},
 sound(e,phase){if(!VAudio.ctx)return;const i=e.id*10+e.skill,f=75+e.id*24+e.skill*11,bus=VAudio.sfx;if(phase==='prepare'){VAudio.grit(.14,.08,500+e.id*200);VAudio.note(f,.4,'triangle',.09,f*(1.3+e.skill*.12),bus);return}const families=['cannon','missile','emp','rail','skill','rail','cannon','emp','missile','laser'];VAudio.play(families[e.id]);VAudio.note(f*2,.12+e.skill*.025,e.id%2?'triangle':'sine',.14,f*(e.skill%2?4:.5),bus);if(e.skill===6)VAudio.grit(.8,.2,700+e.id*170,.1);VAudio.note(500+i*19,.05,'sine',.06,120+i*9,bus,.08)},
 fire(e){e.recoil=.25;e.recover=1.2+e.skill*.1;e.fired=true;this.skills[e.id][e.skill](e);FX.add('flash',e.x-70,e.y,colors[e.id],20+e.skill*6,.15)},
 damage(e,d){if(!e.boss)return d;if(e.phaseUntil>FX.time)return 0;if(e.armorUntil>FX.time)return d*.25;if(e.coreUntil>FX.time)return d*1.75;return d},
 tick(dt){if(state!=='play')return;for(const e of enemies)if(e.boss&&e.travel){const k=Math.min(1,dt/Math.max(dt,e.travel.left));e.x+=(e.travel.x-e.x)*k;e.y+=(e.travel.y-e.y)*k;e.travel.left-=dt;if(e.travel.left<=0)e.travel=null}
 for(const b of bullets.a)if(b.active&&!b.friendly&&b.owner){b.age+=dt;const age=b.age;if(b.path==='sine')b.vy=b.startVy+Math.cos(age*4+b.originY*.02)*90;if(b.path==='arc')b.vy+=280*dt;if(b.path==='wheel'){b.vy=Math.sin(age*3)*180;b.vx=-170+Math.cos(age*3)*35}if(b.path==='return'){b.vx=b.startVx*Math.cos(Math.min(Math.PI,age*1.3));b.vy=b.startVy+Math.sin(age*3)*70}if(b.path==='vertical'&&age>.45){b.path='sine';b.home=1.4;b.vx=-190;b.vy=60}if(b.path==='delay'){const live=age<.5||age>1.3;b.vx=live?b.startVx*(age>1.3?2.2:1):0;b.vy=live?b.startVy:0;if(age>1&&age<1.3)FX.add('flash',b.x,b.y,b.c,8,.05)}if(b.path==='phase'){const p=age%1.5;b.hidden=p>.4&&p<.95;b.phaseImmune=b.hidden;if(p>.85&&p<1.05)this.field(b.owner,'cue',b.x,b.y,{warn:0,life:.12,d:0,r:18})}if(b.splitAt&&age>b.splitAt){b.splitAt=0;for(let i=0;i<6;i++)this.bullet(b.owner,b.x,b.y,i*Math.PI/3,145,4);b.active=false}if(b.burstAt&&age>b.burstAt){b.active=false;this.field(b.owner,'circle',b.x,b.y,{warn:.7,life:1.7,r:65});b.burstAt=0}if(b.path==='electric'&&age>(b.nextArc||.9)){b.nextArc=age+1.2;this.field(b.owner,'circle',b.x,b.y,{warn:.6,life:.2,r:65})}}
 for(const d of this.devices){d.age+=dt;d.cd-=dt;if(d.owner.hp<=0){d.hp=0;continue}if(d.vx)d.x+=d.vx*dt;if(d.kind==='suicide'){d.y+=(P.y-d.y)*dt*.6;if(Math.hypot(P.x-d.x,P.y-d.y)<130&&!d.trigger){d.trigger=true;d.vx=0;this.field(d.owner,'circle',d.x,d.y,{warn:.85,life:.3,r:90});d.life=d.age+.9}}if(d.kind==='drone'||d.kind==='subship'||d.kind==='clone'){if(d.cd<=0){d.cd=d.kind==='clone'?1.5:1.3;this.fan(d.owner,d.x,d.y,d.kind==='subship'?3:1,.18,190)}}if(d.kind==='mine'&&d.cd<=0){d.cd=1.5;this.field(d.owner,'circle',d.x,d.y,{warn:.6,life:.2,r:45})}for(const b of bullets.a)if(b.active&&b.friendly&&Math.hypot(b.x-d.x,b.y-d.y)<d.r+4){if(d.kind==='mirror'){b.friendly=false;b.visualSource='boss';b.visualId=d.owner.id;b.vx=-Math.abs(b.vx)*.4;b.vy+=80;b.damage=d.owner.atk;b.c='#e6b18c';b.life=3}else{d.hp-=b.damage*(d.kind==='clone'?.25:1);b.active=false;burst(b.x,b.y,d.c,4)}}if(d.hp<=0){FX.add('fire',d.x,d.y,d.c,28,.4);burst(d.x,d.y,d.c,10,true)}}this.devices=this.devices.filter(d=>d.hp>0&&d.age<d.life&&d.x>-60);
 for(const f of this.fields){f.age+=dt;if(f.owner.hp<=0){f.age=999;continue}const active=f.age>f.warn;if(active&&!f.activated&&f.d){f.activated=true;this.emit(f.owner)}const a=f.age-f.warn;if(f.kind==='wall'&&active)f.x-=f.speed*dt;if(f.kind==='cloud'&&active){f.x+=(f.vx||0)*dt;f.y+=(f.vy||0)*dt}if(f.kind==='ring'&&active)f.radius=(f.start||0)+a*f.speed;if(f.kind==='beam'&&active&&f.sweep)f.angle+=f.sweep*dt;if((f.kind==='gravity'||f.kind==='blackhole')&&active){const dx=f.x-P.x,dy=f.y-P.y,dist=Math.hypot(dx,dy);if(dist<f.r&&dist>10){P.x=clamp(P.x+dx/dist*f.pull*dt,45,W-50);P.y=clamp(P.y+dy/dist*f.pull*dt,130,H-65)}if(f.kind==='blackhole'){for(const b of bullets.a)if(b.active&&b.friendly&&Math.hypot(b.x-f.x,b.y-f.y)<f.r*.55){b.active=false;f.r=Math.min(f.maxR||130,f.r+.6)}}}if(!active||!f.d)continue;let hit=false;const dx=P.x-f.x,dy=P.y-f.y,dist=Math.hypot(dx,dy);if(['circle','cloud','blackhole'].includes(f.kind))hit=dist<f.r+12;if(f.kind==='ring'){const angle=Math.atan2(dy,dx),gap=f.gap??-.1;hit=Math.abs(dist-f.radius)<13&&Math.abs(Math.atan2(Math.sin(angle-gap),Math.cos(angle-gap)))>.4}if(f.kind==='wall')hit=Math.abs(dx)<18&&Math.abs(P.y-f.gapY)>f.gapSize/2-12;if(f.kind==='line'||f.kind==='beam'){const xx=f.kind==='beam'?f.x+Math.cos(f.angle)*(f.length||W):f.xx,yy=f.kind==='beam'?f.y+Math.sin(f.angle)*(f.length||W):f.yy;hit=segmentDistance(P.x,P.y,f.x,f.y,xx,yy)<(f.width||12)+12}if(f.kind==='cone'){const ang=Math.atan2(dy,dx);hit=dist<f.r&&Math.abs(Math.atan2(Math.sin(ang-f.angle),Math.cos(ang-f.angle)))<f.spread}if(hit)hurt(f.d)}this.fields=this.fields.filter(f=>f.age<f.warn+f.life)
 },
 draw(){for(const f of this.fields){const active=f.age>f.warn,a=Math.max(0,f.age-f.warn);g.save();g.strokeStyle=active?f.c:'#e7af78';g.fillStyle=active?f.c+'20':'#c5a6790c';g.lineWidth=active?2:1;g.setLineDash(active?[]:[8,7]);if(['circle','cloud','gravity','blackhole','cue','ghost'].includes(f.kind)){g.beginPath();g.arc(f.x,f.y,f.r,0,7);g.fill();g.stroke();if(f.kind==='blackhole'||f.kind==='gravity'){g.setLineDash([]);for(let j=0;j<3;j++){g.beginPath();g.ellipse(f.x,f.y,f.r*(.3+j*.22),f.r*(.2+j*.15),t*(j%2?-1:1),0,6);g.stroke()}}if(f.kind==='ghost'&&[3,7].includes(f.owner.id)){g.globalAlpha=.22;drawAtlas(art.bosses,f.owner.id,f.x,f.y,180,0)}if(f.kind==='cloud')for(let i=0;i<9;i++)rect(f.x+Math.sin(i*4+t)*f.r*.7,f.y+Math.cos(i+t)*f.r*.7,2,5,'#d3effe99')}if(f.kind==='ring'){g.beginPath();g.arc(f.x,f.y,active?Math.max(1,f.radius):10,(f.gap||0)+.4,(f.gap||0)+Math.PI*2-.4);g.stroke()}if(f.kind==='wall'){for(const y of [130,f.gapY+f.gapSize/2]){const end=y===130?f.gapY-f.gapSize/2:H-50;for(let yy=y;yy<end;yy+=26)poly([[f.x-8,yy],[f.x+12,yy+10],[f.x+8,yy+26],[f.x-12,yy+18]],active?'#bde9ff77':'#bcdae511',f.c)}}if(f.kind==='line'||f.kind==='beam'){let xx=f.xx,yy=f.yy;if(f.kind==='beam'){xx=f.x+Math.cos(f.angle)*(f.length||W);yy=f.y+Math.sin(f.angle)*(f.length||W)}line(f.x,f.y,xx,yy);if(active){g.setLineDash([]);g.globalAlpha=.2;g.lineWidth=(f.width||12)*2+12;line(f.x,f.y,xx,yy);g.globalAlpha=1;g.lineWidth=Math.max(2,(f.width||12)*.55);g.strokeStyle='#f5f6e9';line(f.x,f.y,xx,yy);if(f.owner.id===2)arc((f.x+xx)/2,(f.y+yy)/2,30,f.c,t*4)}}if(f.kind==='cone'){g.beginPath();g.moveTo(f.x,f.y);g.arc(f.x,f.y,f.r,f.angle-f.spread,f.angle+f.spread);g.closePath();g.fill();g.stroke();if(active)for(let j=0;j<10;j++){const ang=f.angle+Math.sin(j+t*7)*f.spread;glow(f.x+Math.cos(ang)*(j+1)*f.r/11,f.y+Math.sin(ang)*(j+1)*f.r/11,20,'#e9a26033')}}g.restore()}
 for(const d of this.devices){g.save();g.translate(d.x,d.y);if(d.kind==='drone'||d.kind==='suicide'){drawAtlas(art.enemies,0,0,0,60,Math.sin(t*4)*.1)}else if(d.kind==='subship'){drawAtlas(art.bosses,1,0,0,130,0)}else if(d.kind==='clone'){g.globalAlpha=.45;drawAtlas(art.bosses,d.owner.id,0,0,180,0)}else{g.rotate(d.kind==='prism'||d.kind==='mirror'?Math.sin(t)*.2:0);poly([[-d.r,-d.r*.6],[0,-d.r],[d.r,-d.r*.6],[d.r,d.r*.6],[0,d.r],[-d.r,d.r*.6]],d.kind==='armor'?'#536777':'#7faec044',d.c);if(d.kind==='mine')arc(0,0,d.r,d.c,t);rect(-2,-d.r*.5,4,d.r,d.c)}g.restore()}
 },
 prepareDraw(e){if(e.cast<=0&&!(e.recover>0))return;const k=e.skill,theme=e.id,p=e.cast>0?1-e.cast/e.castTotal:1,r=100;g.save();g.translate(e.x,e.y);g.strokeStyle=colors[theme];g.lineWidth=2;g.globalAlpha=e.cast>0?.75:Math.min(.5,e.recover*.4);const angle=(theme*7+k)*.37;for(let i=0;i<2+k%3;i++){g.save();g.rotate(angle+i*Math.PI);let offset=18+p*(12+k*2);poly([[-20,-offset],[35,-offset-8],[40,-offset-1],[-10,-offset+6]],'#405363', '#a2b7c2');g.restore()}if([0,8].includes(theme)){for(let i=0;i<2+k%4;i++){const y=-35+i*24;line(-85+e.recoil*10,y,-135+e.recoil*14,y);g.strokeRect(-105+p*7,y-5,25,10)}}else if(theme===1){for(let i=0;i<3;i++)g.strokeRect(-40+i*30,30+p*20,18,14);if(k===5||k===6){line(0,-25,-p*70,-70);line(0,25,-p*70,70)}}else if(theme===2){arc(0,0,50+p*50,colors[theme],t+k);for(let i=0;i<k+2;i++){let a=i*2.4+t;line(Math.cos(a)*35,Math.sin(a)*35,Math.cos(a)*80,Math.sin(a)*80)}}else if(theme===3){g.save();g.rotate(p*(k%2?-.8:.8));line(-80,-40,-150,-70);line(-80,40,-150,70);g.restore()}else if(theme===4){for(let i=0;i<2+k%3;i++){g.beginPath();g.ellipse(0,0,65+i*16,35+i*12,t*(i%2?-1:1)+k,0,7);g.stroke()}}else if(theme===5){for(let i=0;i<5;i++){const a=i*1.26+k*.2;poly([[Math.cos(a)*60,Math.sin(a)*60],[Math.cos(a+.15)*(70+p*35),Math.sin(a+.15)*(70+p*35)],[Math.cos(a+.3)*60,Math.sin(a+.3)*60]],'#a5dce922',colors[theme])}}else if(theme===6){for(let i=0;i<3;i++){const y=-30+i*30;g.strokeRect(-90-p*15,y-7,28,14);glow(-90,y,12+p*10,'#eea56844')}}else if(theme===7){g.setLineDash([4,8]);g.beginPath();g.ellipse(0,0,80+p*25,100-p*30,t+k,0,7);g.stroke();for(let i=0;i<3;i++)line(-90-i*15, -40+i*30, -60-i*15,-40+i*30)}else{for(let i=0;i<3;i++){g.save();g.rotate(t*.3+i*2.09+k);poly([[70,0],[95+p*20,-14],[95+p*20,14]],'#d6d7bc33',colors[theme]);g.restore()}}g.font='12px sans-serif';g.textAlign='center';g.fillStyle='#d4e6ec';g.fillText(this.names[theme][k],0,-155);g.restore()}
};
function segmentDistance(px,py,ax,ay,bx,by){const d=(bx-ax)**2+(by-ay)**2;if(!d)return Math.hypot(px-ax,py-ay);const q=clamp(((px-ax)*(bx-ax)+(py-ay)*(by-ay))/d,0,1);return Math.hypot(px-ax-q*(bx-ax),py-ay-q*(by-ay))}
const B=BossEngine;
B.skills=[
// 钢铁巨像：独立炮管、炮塔、地面冲击、破片、磁场、可破坏装甲、胸炮。
[
e=>{for(let i=0;i<2;i++)B.later(e,i*.65,()=>B.lock(e,e.x-95,e.y+(i?25:-25),.5,720,{penetrating:true}))},
e=>{for(let i=0;i<4;i++){let d=B.device(e,'turret',e.x-50,e.y-75+i*50,{life:3});for(let j=0;j<4;j++)B.later(e,.3+j*.45,()=>B.fan(e,d.x,d.y,2,.12,210,Math.PI+(i-1.5)*.2))}},
e=>{B.bullet(e,e.x-60,e.y,2.5,220,14,{path:'arc',burstAt:.9});B.later(e,1,()=>B.field(e,'ring',W*.6,H-55,{warn:.5,life:2.4,speed:220,start:20,gap:-Math.PI/2}))},
e=>{for(let i=-3;i<=3;i++)B.bullet(e,e.x-70,e.y,Math.PI+i*.2,190,10,{splitAt:.9,shape:'plate'})},
e=>{B.field(e,'gravity',e.x-200,e.y,{r:185,pull:75,warn:.5,life:2.3,d:0});B.later(e,1.8,()=>B.lock(e,e.x-80,e.y,.85,600,{r:19}))},
e=>{for(let i=0;i<4;i++)B.device(e,'armor',e.x-145,e.y-105+i*70,{hp:P.damage*12,r:25,life:6});for(let j=0;j<5;j++)B.later(e,.5+j*.65,()=>{for(let i=-1;i<=1;i++)B.bullet(e,e.x-160,e.y+i*70+35,Math.PI,210)})},
e=>{B.field(e,'beam',e.x-85,e.plan.y,{angle:Math.PI,warn:2.4,life:1.8,width:34,length:W});B.later(e,2.4,()=>{e.recoil=1.8;FX.add('wave',e.x-80,e.plan.y,colors[e.id],160,.7);sound('cannon')})}
],
// 深渊母舰：舰载攻击目标和多来源联合火力。
[
e=>{for(let i=0;i<4;i++)B.device(e,'drone',e.x-70,e.y-90+i*60,{vx:-45,life:5,cd:.9+i*.25})},
e=>{for(let i=0;i<6;i++)B.bullet(e,e.x-40,e.y+40+i*6,Math.PI+(i-2.5)*.12,170,8,{path:'sine',home:0})},
e=>{for(let i=0;i<10;i++)B.later(e,i*.16,()=>B.bullet(e,e.x-70,e.y-100+i*22,Math.PI,270,6))},
e=>{for(let i=0;i<3;i++)B.device(e,'suicide',e.x-80,180+i*(H-350)/2,{vx:-75,life:7,r:24})},
e=>{for(let i=0;i<4;i++)B.later(e,i*.3,()=>B.field(e,'circle',W*.2+i*W*.17,clamp(e.y+80,170,H-80),{warn:1.5+i*.15,life:.5,r:70}))},
e=>{for(const side of [-1,1])B.device(e,'subship',W*.62,clamp(e.y+side*170,160,H-110),{life:5,cd:1.2});e.separatedUntil=FX.time+5},
e=>{for(let i=0;i<5;i++)B.device(e,'drone',e.x-90,150+i*(H-270)/4,{vx:-25,life:6,cd:1.1+i*.18});B.field(e,'beam',e.x-90,e.plan.y,{angle:Math.PI,warn:2,life:1.5,width:20});B.later(e,3,()=>B.skills[1][2](e))}
],
// 雷霆主宰：位置连锁、电极连线、带缺口环与区域雷暴。
[
e=>{let points=Array.from({length:5},(_,i)=>({x:W*.15+i*W*.14,y:clamp(e.plan.y+Math.sin(i*2)*150,160,H-100)}));for(let i=0;i<4;i++)B.field(e,'line',points[i].x,points[i].y,{xx:points[i+1].x,yy:points[i+1].y,warn:.7+i*.35,life:.25,width:9})},
e=>{for(let i=0;i<3;i++)B.later(e,i*.6,()=>B.field(e,'ring',e.x-30,e.y,{warn:.35,life:3,speed:180+i*20,start:15,gap:Math.PI+.5}))},
e=>{for(let i=0;i<3;i++)B.field(e,'line',clamp(e.plan.x+(i-1)*100,65,W-180),120,{xx:clamp(e.plan.x+(i-1)*100,65,W-180),yy:H-50,warn:1+i*.22,life:.25,width:14})},
e=>{const x=clamp(e.plan.x,180,W*.6),y=clamp(e.plan.y,240,H-200),pts=[[x-130,y-110],[x+130,y-110],[x+130,y+110],[x-130,y+110]];for(let i=0;i<4;i++)B.device(e,'electrode',...pts[i],{life:3,r:12});for(let i=0;i<3;i++)B.field(e,'line',...pts[i],{xx:pts[i+1][0],yy:pts[i+1][1],warn:1.1,life:1.5,width:5})},
e=>B.lock(e,e.x-85,e.y,1,830,{shape:'spear',r:8}),
e=>{for(let i=-1;i<=1;i++)B.bullet(e,e.x-80,e.y+i*55,Math.PI,70,13,{path:'electric',nextArc:.8+i*.2})},
e=>{for(let phase=0;phase<3;phase++)B.later(e,phase*1.1,()=>{const safe=(phase+2)%6;for(let i=0;i<6;i++)if(i!==safe)B.field(e,'line',W*(.12+i*.135),120,{xx:W*(.12+i*.135),yy:H-50,warn:.85,life:.25,width:16})})}
],
// 猩红歼灭者：锁定、停顿突袭、回旋刃和镜像诱导。
[
e=>{for(let i=0;i<3;i++)B.later(e,i*.65,()=>B.lock(e,e.x-60,e.y,.48,730))},
e=>{B.dash(e,W*.58,e.plan.y+130);B.later(e,.45,()=>B.fan(e,e.x-60,e.y,5,.12,320))},
e=>{for(const s of [-1,1])B.bullet(e,e.x-80,e.y+s*70,Math.PI+s*.24,290,10,{shape:'slash'})},
e=>{for(let i=-1;i<=1;i++)B.bullet(e,e.x-50,e.y+i*40,Math.PI+i*.12,260,9,{path:'return',shape:'blade'})},
e=>{for(let i=0;i<3;i++){const y=160+i*(H-300)/2;B.field(e,'ghost',W*.69,y,{d:0,warn:0,life:2,r:45});B.later(e,.8+i*.3,()=>B.lock(e,W*.69,y,.55,400))}},
e=>{for(let i=0;i<3;i++)B.later(e,i*1.1,()=>{B.dash(e,W*(.6+i*.08),160+(i%2)*(H-320));B.later(e,.35,()=>B.fan(e,e.x-50,e.y,3,.18,340))})},
e=>{e.overloadUntil=FX.time+5;for(let i=0;i<5;i++)B.later(e,i*.9,()=>{B.dash(e,W*(i%2?.62:.83),170+((i*137)%(Math.max(1,H-340))));B.later(e,.32,()=>B.lock(e,e.x-55,e.y,.45,650))})}
],
// 虚空之眼：传送出口、牵引、吞弹、延时和坍缩空间。
[
e=>{for(let i=0;i<4;i++){const x=W*(.25+i*.16),y=160+((i*173)%(Math.max(1,H-330)));B.field(e,'ghost',x,y,{r:32,warn:0,life:2,d:0});B.later(e,.9+i*.15,()=>B.fan(e,x,y,3,.3,155))}},
e=>{B.field(e,'gravity',W*.45,H*.52,{r:210,pull:85,warn:1,life:3,d:0});for(let i=0;i<8;i++)B.bullet(e,e.x,e.y,Math.PI+i*.2-.7,150,6,{path:'sine'})},
e=>{const x=W*.4,y=clamp(H-e.plan.y,170,H-100);B.field(e,'ghost',e.x-170,e.y,{warn:0,life:2,d:0,r:35});B.field(e,'ghost',x,y,{warn:0,life:2,d:0,r:35});B.bullet(e,e.x-70,e.y,Math.PI,220,8,{life:.6});B.later(e,1.2,()=>B.fan(e,x,y,5,.14,225))},
e=>B.field(e,'blackhole',W*.48,H*.5,{warn:1.1,life:4,r:85,maxR:140,pull:55}),
e=>{for(let i=0;i<3;i++){let x=W*(.18+i*.23);B.field(e,'line',x,135,{xx:x+W*.18,yy:H-65,warn:1.3+i*.25,life:.35,width:10})}},
e=>{for(let i=-3;i<=3;i++)B.bullet(e,e.x-70,e.y,Math.PI+i*.19,170,7,{path:'delay'})},
e=>{B.field(e,'gravity',W*.5,H*.53,{warn:1,life:4,r:240,pull:45,d:0});B.field(e,'circle',W*.5,H*.53,{warn:3.6,life:.6,r:230});for(let i=0;i<2;i++)B.later(e,i*.9,()=>B.field(e,'ring',W*.5,H*.53,{warn:.5,life:2,speed:-70,start:230,gap:Math.PI}))}
],
// 冰霜君王：冰墙缺口、反射镜面和移动雪区。
[
e=>{for(let i=-1;i<=1;i++)B.lock(e,e.x-75,e.y+i*40,.65+i*.18,570,{shape:'spear'})},
e=>{for(let i=-1;i<=1;i++)B.bullet(e,e.x-70,e.y+i*60,Math.PI+i*.15,145,14,{splitAt:1.15,shape:'ice'})},
e=>B.field(e,'wall',W*.76,0,{warn:1,life:5,speed:110,gapY:clamp(e.plan.y,230,H-180),gapSize:165}),
e=>B.field(e,'cloud',W*.65,H*.5,{warn:1,life:4,r:100,vx:-65,vy:12}),
e=>{for(let i=0;i<6;i++)B.field(e,'line',W*(.1+i*.12),H-55,{xx:W*(.1+i*.12),yy:H-210,warn:.9+i*.22,life:.45,width:13})},
e=>{for(let i=0;i<3;i++)B.device(e,'mirror',W*.53,190+i*(H-350)/2,{r:28,life:5,hp:P.damage*10});B.later(e,1,()=>B.fan(e,e.x,e.y,7,.2,145))},
e=>{for(let i=0;i<3;i++)B.later(e,i*1.7,()=>{B.field(e,'wall',W*.8,0,{warn:1.3,life:4.5,speed:145,gapY:clamp(210+i*(H-400)/2,220,H-170),gapSize:170});B.field(e,'cloud',W*.72,170+i*65,{warn:1,life:2,r:65,vx:-40})})}
],
// 烈焰暴君：锥形火焰、落地熔岩、曲线火轮与旋转恒星核心。
[
e=>B.field(e,'cone',e.x-80,e.y,{angle:Math.PI,spread:.38,r:370,warn:1.1,life:2.5}),
e=>{for(let i=0;i<3;i++)B.bullet(e,e.x-65,e.y,-2.6+i*.13,230,15,{path:'arc',burstAt:1.5+i*.18})},
e=>{for(let i=-1;i<=1;i++)B.bullet(e,e.x-70,e.y+i*50,Math.PI,200,14,{path:'wheel',shape:'blade'})},
e=>{for(let i=0;i<4;i++){const x=W*(.16+i*.17);B.field(e,'line',x,H-55,{xx:x,yy:140,warn:1+i*.35,life:.5,width:18})}},
e=>{for(let i=0;i<5;i++){const x=W*(.12+i*.15),y=clamp(e.plan.y+(i%2?100:-60),180,H-100);B.field(e,'circle',x,y,{warn:1.1+i*.2,life:.6,r:55});B.later(e,.35+i*.2,()=>B.bullet(e,x,-30,Math.PI/2,350,14,{life:Math.max(.2,(y+30)/350),shape:'meteor'}))}},
e=>{e.overheatUntil=FX.time+4;for(let i=0;i<4;i++)B.later(e,i*.8,()=>B.field(e,'ring',e.x,e.y,{warn:.3,life:1.3,speed:145,start:20,gap:Math.PI}))},
e=>{const x=W*.58,y=H*.5;B.field(e,'circle',x,y,{warn:4,life:.8,r:160});for(let i=0;i<7;i++)B.later(e,.6+i*.38,()=>{for(let j=0;j<4;j++)B.bullet(e,x,y,j*Math.PI/2+i*.22,150,7,{path:'wheel'})});B.field(e,'ghost',x,y,{warn:0,life:4,d:0,r:65})}
],
// 量子幽灵：可破坏假身、相位提示、路径残影及轮流射击。
[
e=>{B.dash(e,W*.6,clamp(H-e.plan.y,160,H-120));B.later(e,.4,()=>B.lock(e,e.x-50,e.y,.65,600))},
e=>{for(let i=0;i<3;i++)B.device(e,'clone',W*(.58+i*.11),180+i*(H-340)/2,{life:4.8,hp:P.damage*3,r:35,cd:1+i*.25})},
e=>{for(let i=-2;i<=2;i++)B.bullet(e,e.x-65,e.y,Math.PI+i*.18,160,7,{path:'phase'})},
e=>{const old={x:e.x,y:e.y};B.field(e,'ghost',old.x,old.y,{warn:0,life:2,d:0,r:60});B.field(e,'circle',old.x,old.y,{warn:1.5,life:.45,r:115});B.dash(e,W*.6,H*.3)},
e=>{for(const sy of [-1,1]){const x=W*.58,y=clamp(e.plan.y+sy*160,155,H-100);B.field(e,'ghost',x,y,{warn:0,life:2,d:0,r:40});B.later(e,.9,()=>B.fan(e,x,y,5,.14,205))}},
e=>{e.phaseUntil=FX.time+2;B.field(e,'ghost',e.x,e.y,{warn:0,life:2,d:0,r:110});B.later(e,2,()=>{B.fan(e,e.x-60,e.y,9,.15,170);FX.add('wave',e.x,e.y,colors[e.id],130,.5)})},
e=>{for(let i=0;i<6;i++)B.later(e,i*.7,()=>{const x=W*(.5+(i%3)*.13),y=170+(i%2)*(H-330);B.device(e,'clone',x,y,{life:1.3,hp:P.damage*4,r:30,cd:.9});B.field(e,'line',x,y,{xx:e.plan.x,yy:e.plan.y,warn:.6,life:.15,width:3});B.later(e,.7,()=>B.fan(e,x,y,4,.22,160,Math.atan2(e.plan.y-y,e.plan.x-x)))})}
],
// 毁灭要塞：垂直起飞导弹、重力炮弹、缺口火网、可摧毁地雷。
[
e=>{for(let i=0;i<6;i++)B.later(e,i*.18,()=>B.bullet(e,e.x-60+i*13,e.y-40,-Math.PI/2,190,8,{path:'vertical',home:0}))},
e=>{for(let i=0;i<4;i++)B.later(e,i*.3,()=>B.bullet(e,e.x-60,e.y,Math.PI+.55+i*.05,260,15,{path:'arc'}))},
e=>{const gap=Math.floor(clamp(e.plan.y/H*9,2,7));for(let phase=0;phase<3;phase++)B.later(e,phase*.65,()=>{for(let row=1;row<10;row++)if(Math.abs(row-gap)>1)B.bullet(e,e.x-100,110+row*(H-180)/10,Math.PI,200+phase*15,6)})},
e=>{for(let i=0;i<4;i++)B.device(e,'mine',W*(.3+i*.13),180+((i*173)%(Math.max(1,H-340))),{life:7,r:22,cd:1.2+i*.2,hp:P.damage*3})},
e=>B.field(e,'beam',e.x-70,e.y,{angle:Math.PI-.5,sweep:.24,warn:1.4,life:3,width:7}),
e=>{e.armorUntil=FX.time+3.5;B.device(e,'armor',e.x-130,e.y-70,{r:30,life:3.5});B.device(e,'armor',e.x-130,e.y+70,{r:30,life:3.5});for(let i=0;i<4;i++)B.later(e,.7+i*.65,()=>B.fan(e,e.x-100,e.y,3,.2,260))},
e=>{B.skills[8][1](e);B.later(e,1.6,()=>B.skills[8][0](e));B.later(e,3.1,()=>B.skills[8][2](e));e.recover=4}
],
// 终焉裁决者：棱镜折射、预测方向、核心暴露以及分阶段裁决。
[
e=>{for(let i=-2;i<=2;i++)B.bullet(e,e.x-75,e.y,Math.PI+i*.3,250,9,{shape:'slash'})},
e=>{const x=e.x-160,y=e.y;B.device(e,'prism',x,y,{r:23,life:3});B.field(e,'beam',e.x-65,e.y,{angle:Math.PI,length:110,warn:1,life:1.5,width:8});for(let i=-1;i<=1;i++)B.field(e,'beam',x,y,{angle:Math.PI+i*.5,warn:1.2,life:1.3,width:7})},
e=>{for(let i=0;i<3;i++)B.later(e,i*.65,()=>B.field(e,'circle',P.x,P.y,{warn:.9,life:.2,r:48}))},
e=>{for(let i=0;i<3;i++)B.later(e,i*.55,()=>B.field(e,'ring',e.x,e.y,{warn:.4,life:3,speed:170+i*15,start:45+i*15,gap:Math.PI+(i-1)*.4}))},
e=>{const vx=P.recentVX||0,vy=P.recentVY||0,tx=clamp(P.x+vx*.35,40,W-100),ty=clamp(P.y+vy*.35,140,H-80),a=Math.atan2(ty-e.y,tx-e.x);B.field(e,'line',e.x,e.y,{xx:tx,yy:ty,warn:.9,life:.1,d:0});B.later(e,1,()=>B.fan(e,e.x-65,e.y,7,.15,250,a))},
e=>{e.coreUntil=FX.time+4;for(let i=0;i<4;i++)B.later(e,i*.8,()=>B.field(e,'ring',e.x,e.y,{warn:.3,life:2.8,speed:190,start:15,gap:Math.PI+(i%2?.6:-.6)}))},
e=>{B.skills[9][0](e);B.later(e,1.2,()=>B.skills[9][1](e));B.later(e,3,()=>B.skills[9][5](e));B.later(e,4.3,()=>B.field(e,'beam',e.x-80,e.plan.y,{angle:Math.PI,warn:1.4,life:.9,width:23}));e.recover=5}
]
];
const oldBossStart=start;start=function(...args){B.clear();return oldBossStart(...args)};
bossAttack=e=>B.fire(e);bossRitual=e=>B.prepareDraw(e);
const bossUpdate=update;update=function(dt){const px=P.x,py=P.y;B.tick(dt);bossUpdate(dt);if(state==='play'){P.recentVX=(P.x-px)/Math.max(dt,.001);P.recentVY=(P.y-py)/Math.max(dt,.001)}};
const bossDraw=draw;draw=function(){bossDraw();B.draw()};const regularEnemyMovement=moveEnemy;moveEnemy=function(e,dt){if(!e.travel)regularEnemyMovement(e,dt)};
window.VL.bossAttack=bossAttack;window.VL.bossSkills=B.skills;

const weaponRects=[[6, 194, 301, 212], [307, 166, 307, 247], [614, 204, 308, 190], [922, 198, 307, 189], [1229, 139, 299, 296], [6, 623, 301, 210], [307, 622, 307, 213], [614, 607, 297, 237], [923, 608, 306, 234], [1229, 593, 298, 263]];
art.weapons=new Image();art.weapons.src='/VoidLancer/assets/weapons.webp';
B.rig=function(e){if(!art.weapons.naturalWidth)return;const r=weaponRects[e.id],width=105+e.id%3*12,height=width*r[3]/r[2],prep=e.cast>0?1-e.cast/e.castTotal:0,recoil=(e.recoil||0)*13;g.save();g.translate(e.x-35+recoil,e.y-5);let aim=e.plan?Math.atan2(e.plan.y-e.y,e.plan.x-e.x)-Math.PI:0;aim=clamp(aim,-.45,.45);g.rotate(aim*(prep||.25));const pairs=[0,1,8].includes(e.id)?2:1;for(let side=0;side<pairs;side++){g.save();g.translate(-prep*15,pairs===2?(side?1:-1)*(22+prep*15):0);if(e.id===3)g.rotate(-prep*.4);if(e.id===4||e.id===7)g.rotate(Math.sin(t*2+e.skill)*.08);g.drawImage(art.weapons,...r,-width*.65,-height*.5,width,height);g.restore()}g.restore();if(e.coreUntil>FX.time){g.save();g.strokeStyle='#ffe1a0';g.lineWidth=2;g.strokeRect(e.x-30,e.y-30,60,60);g.font='11px monospace';g.fillStyle='#ffe1a0';g.fillText('CORE EXPOSED ×1.75',e.x-65,e.y+65);g.restore()}};
const mountedMech=paintedMech;paintedMech=function(x,y,s,enemy,id,flash,boss){const e=enemy&&boss?enemies.find(v=>v.boss&&v.id===id&&Math.abs(v.x-x)<1):null;g.save();if(e?.phaseUntil>FX.time)g.globalAlpha=.25;if(e?.overheatUntil>FX.time)g.filter='sepia(.25)';const result=mountedMech(x,y,s,enemy,id,flash,boss);g.restore();if(e)B.rig(e);return result};
const oldBulletDetail=bulletDetails;bulletDetails=function(b){oldBulletDetail(b);if(!b.shape)return;g.save();g.translate(b.x,b.y);g.rotate(Math.atan2(b.vy,b.vx)+(b.shape==='blade'?t*6:0));g.strokeStyle=b.c;g.fillStyle=b.c+'55';g.lineWidth=1.5;if(['spear','ice','meteor'].includes(b.shape))poly([[b.r*2.2,0],[-b.r,-b.r*.6],[-b.r*.4,0],[-b.r,b.r*.6]],b.c+'55','#e4f4ff');if(b.shape==='slash'){g.beginPath();g.arc(0,0,25,-1,1);g.stroke();g.lineWidth=4;g.globalAlpha=.3;g.stroke()}if(b.shape==='blade')for(let i=0;i<3;i++){g.save();g.rotate(i*2.09);poly([[0,0],[25,-6],[10,7]],b.c+'55',b.c);g.restore()}if(b.shape==='plate')poly([[-8,-7],[10,-5],[7,8],[-11,5]],'#738996',b.c);g.restore()};
function crossing(ax,ay,bx,by,cx,cy,dx,dy,pad=0){const cross=(x,y,u,v)=>x*v-y*u;const rx=bx-ax,ry=by-ay,sx=dx-cx,sy=dy-cy,den=cross(rx,ry,sx,sy);if(Math.abs(den)>1e-8){const u=cross(cx-ax,cy-ay,rx,ry)/den,t0=cross(cx-ax,cy-ay,sx,sy)/den;if(u>=0&&u<=1&&t0>=0&&t0<=1)return true}return Math.min(segmentDistance(ax,ay,cx,cy,dx,dy),segmentDistance(bx,by,cx,cy,dx,dy),segmentDistance(cx,cy,ax,ay,bx,by),segmentDistance(dx,dy,ax,ay,bx,by))<pad}
B.sweep=function(ax,ay,bx,by){for(const f of this.fields){if(f.age<=f.warn||!f.d)continue;let hit=false;if(['circle','cloud','blackhole'].includes(f.kind))hit=segmentDistance(f.x,f.y,ax,ay,bx,by)<f.r+12;if(f.kind==='line'||f.kind==='beam'){let xx=f.xx,yy=f.yy;if(f.kind==='beam'){xx=f.x+Math.cos(f.angle)*(f.length||W);yy=f.y+Math.sin(f.angle)*(f.length||W)}hit=crossing(ax,ay,bx,by,f.x,f.y,xx,yy,(f.width||12)+12)}if(f.kind==='wall')hit=crossing(ax,ay,bx,by,f.x,130,f.x,f.gapY-f.gapSize/2,22)||crossing(ax,ay,bx,by,f.x,f.gapY+f.gapSize/2,f.x,H-50,22);if(f.kind==='ring'){const vx=bx-ax,vy=by-ay,ox=ax-f.x,oy=ay-f.y,A=vx*vx+vy*vy,C=ox*ox+oy*oy-f.radius*f.radius,bb=2*(ox*vx+oy*vy),dis=bb*bb-4*A*C;if(A&&dis>=0)for(const root of [(-bb-Math.sqrt(dis))/(2*A),(-bb+Math.sqrt(dis))/(2*A)])if(root>=0&&root<=1){const angle=Math.atan2(oy+vy*root,ox+vx*root)-(f.gap||0);if(Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle)))>.4)hit=true}}if(f.kind==='cone')for(let i=0;i<=64;i++){const px=ax+(bx-ax)*i/64-f.x,py=ay+(by-ay)*i/64-f.y,a=Math.atan2(py,px)-f.angle;if(Math.hypot(px,py)<f.r&&Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))<f.spread){hit=true;break}}if(hit)hurt(f.d)}};
window.addEventListener('keydown',()=>audio(),{once:true});
B.emit=function(e){e.recoil=1;if(FX.time-(e.lastEmission??-100)<.09)return;e.lastEmission=FX.time;this.sound(e,'fire');FX.add('flash',e.x-105,e.y,colors[e.id],20+(e.skill||0)*3,.12)};
B.mounts=[
 [[2,30,0,0],[4,40,.15,1],[1,0,-.6,2],[6,30,.4,3],[2,55,.8,4],[4,70,0,5],[1,0,0,6]],
 [[4,60,1.57,1],[6,25,.2,2],[8,32,0,0],[3,50,.6,3],[4,28,1.57,2],[2,110,.3,5],[6,75,.5,6]],
 [[3,70,.4,4],[1,0,0,6],[4,90,1.57,2],[4,120,.8,5],[1,0,0,0],[3,50,.4,3],[6,95,1.57,6]],
 [[1,0,0,0],[2,60,.6,5],[2,45,1,0],[3,45,.7,3],[3,95,.3,4],[2,80,-.7,1],[4,75,.8,6]],
 [[4,100,.7,4],[1,0,.6,3],[2,100,1,5],[1,0,0,6],[3,80,.2,0],[7,25,.3,1],[3,50,1.5,6]],
 [[3,25,0,0],[2,50,.3,3],[6,90,1.5,5],[4,60,.6,4],[5,70,1.57,2],[3,100,.6,5],[8,80,.9,6]],
 [[3,20,.2,0],[2,45,-.5,2],[3,70,1,3],[4,80,1.57,2],[5,60,-1,4],[4,45,.6,5],[1,0,0,6]],
 [[1,0,.6,5],[3,100,.4,4],[5,35,.2,1],[4,60,.8,3],[2,120,1,0],[1,0,1.5,5],[6,90,.6,6]],
 [[6,30,1.57,1],[2,45,-.7,2],[8,70,.1,0],[4,90,.3,4],[1,0,.7,0],[4,75,.6,5],[8,95,.4,6]],
 [[5,50,.4,0],[3,95,.6,4],[3,65,1.57,2],[3,90,.7,3],[7,50,.3,1],[1,0,0,5],[6,100,1,6]]
];
const basePrepareDraw=B.prepareDraw;B.prepareDraw=function(e){basePrepareDraw.call(this,e);if(e.cast<=0&&!(e.recover>0))return;const m=this.mounts[e.id][e.skill],p=e.cast>0?clamp(1-e.cast/e.castTotal,0,1):clamp(e.recover/1.2,0,1),count=m[0],span=m[1],mode=m[3];g.save();g.translate(e.x,e.y);for(let i=0;i<count;i++){const a=(i-(count-1)/2)/(Math.max(1,count-1)),theta=a*Math.PI*.7+m[2]*(mode===3?t*.6:1);let x=-40-p*25,y=a*span*2;if(mode===3||mode===4){x=Math.cos(theta+t*(mode===3?1:0))*span*.6;y=Math.sin(theta+t*(mode===3?1:0))*span}if(mode===6){x=-35+Math.cos(i*2.4+t*.3)*span*.4;y=Math.sin(i*2.4+t*.3)*span*.7}g.save();g.translate(x+(e.recoil||0)*8,y);g.rotate(mode===2?-p*.65:mode===1?p*.4:theta*.15);g.strokeStyle='#b1c4cf88';g.lineWidth=2;line(25,0,65+p*18,0);if(art.weapons.naturalWidth){const r=weaponRects[e.id],w=mode===6?55:37,h=w*r[3]/r[2];g.globalAlpha=.8;g.drawImage(art.weapons,...r,-w*.6,-h*.5,w,h)}if(e.cast>0){g.strokeStyle=colors[e.id];g.lineWidth=1;g.setLineDash(mode===1?[3,5]:[]);g.beginPath();g.arc(-23,0,4+p*6,0,p*Math.PI*2);g.stroke()}g.restore()}g.restore()};
