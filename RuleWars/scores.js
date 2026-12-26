// Original tracker score. Each line of the chart is one four-bar phrase.
// The first digit is the chord root, followed by its quality, then the melody.
// Pitch digits are semitones above the tonic in base 36. Dashes tie and dots rest.
const qualities={
 M:[0,4,7,12,16,19],m:[0,3,7,12,15,19],s:[0,5,7,12,17,19],d:[0,3,6,12,15,18],
 j:[0,4,7,11,14,19],n:[0,3,7,10,14,19],v:[0,4,7,10,14,19],p:[0,7,12,14,19,24],
 a:[0,4,8,12,16,20]
};
function song(title,bpm,seconds,tonic,lead,keys,bass,arp,drums,form,chart){
 const bars=chart.trim().split(/\s+/).map(token=>{
  const root=parseInt(token[0],36),shape=qualities[token[1]],line=token.slice(2);
  return {root,shape,line};
 });
 return {title,bpm,seconds,tonic,lead,keys,bass,arp,drums,form,bars};
}
export const scores=[
 song('Orbital Watch',92,160,38,'harp','cloud','0---.2..3--.1...','0..2.1..3..4.2..','K..h..s.k.h.S...','ABACADBABCABDAC',`
  0j..4-79---e--c-.. 2n5--.9c---j--e-.. 5j.c--9---7--9--.. 7s2---7-a---e---..
  0j7--.j-e--g--e-.. 5j7..c---f---c-9-. 2n9---5--2-5---9-. 7v7---a--e---b---.
  9nc----9-.79--c--. 4n.e--b---7--4---. 5j5--.9-c--h--e-.. 7s2----7-.a---7--.
  0j4-7-j--e--l--e-. 2n9-c-j--f--c--9-. 5j9---c---7--9--.. 7v7--.b-e-------..
 `),
 song('Lagrange Patrol',118,170,40,'reed','steel','0--2..0.3-.2..0.','0.3.2.1.4..2.3.1','K.hhS..kK.h.S.kh','ABACABCDACBADBCDABDC',`
  0m7.3.0.7-a.7-3-0. 3Ma.7---5-3-.7-a-. 8Mc--8-3.8-c---a-. 7vb--7-2.7-b---e-.
  0m0.7ac--g-f-e-c-. 5m5.8cf--c-a-8-5-. 3Ma--.7-3.a--7---. 7vb---7--2-.7-b-..
  8j3----8---c--.8-. an5----a---c--.a-. 5n5----8---c--.e-. 7s2----7---a--.7-.
  0m0-c-7-3-0-37a-7. 3M3-f-a-7-3-7ac-a. 8M8-f-c-8-3-7ac-c. 7v7-e-b-7-2-57-b-.
 `),
 song('Caldera Run',132,165,38,'grit','steel','0.00.20.0.00.13.','..3.2.1.3..21.2.','K.hKShh.Kk.hS.kh','ABCABDCAACBDCDABAACDBAD',`
 0m7--71-0-7--81-0- 1M8--8a-8-5---1-5- 0mc--.7-3-0-0-.3-7 7d8---7-5-1---.101
 5m5-58c---8-8a5-8- 8Mc---8-7-3--.7--8 1Mf--dc-8-5-8-.1-5 0m7-------.310.013
 8j3--.7--.8--.c--. aM5--.a--.d--.f--. 1Md---8--.5-1-.8-5 0m7-0-7-008-0-7-00
 0nc-cc7-a-3--.0-03 1Md-dd8-a-5--.1-15 5mf--dc-8-c--.a-8- 7d7---.8-75---1---
 `),
 song('Ice Lanterns',110,180,41,'flute','celesta','0----.2.1---..2.','3..2..1.4..3..2.','K..hs.h.k..hs.h.','ACABDACBDBACAADCBDAB',`
 0j7-----9-c---e--- 2nf---..e-c---9--- 5j9--.c-9-7---5--- 0j4-------..2-4-7-
 9ne---c---9--.4-7- 4nb-----.79---7--- 2n5---.4579---c--- 7se-------c---7---
 5jc--.9--.5---9--- 0j7----.4-2---4--- 2n5--.9--.c---f--- 7vb-----..7---2---
 4n4--7.b--g---e--- 9nc-----..9---4-7- 5j9---..9-c--.e-f- 7ve---b---7---....
 `),
 song('Blue Below',116,190,36,'coral','harp','0-----..2--.3---','..0..1..2..3..4.','K..h..h.S..h..k.','ACDBDACBDABACDBACABDCAB',`
 0n..3--.7-a-----7- 5v..5--.9-c-----a- 3j..a--.7-3-----2- 2n5---------..2-5-
 0nc----..ae----.c- an5----..7a----.5- 5v9--.7--.5--.2--. 0n3-------..0-2-3-
 3j7---..a-f---..e- 5v9---..5-c---..9- 0n7-----..3-----.. an5---2---..5-7-a-
 2n9-----a-c-----e- 3jf---..a-7-----3- 5v5---..9-c-----7- 7s7-------5---2---
 `),
 song('Flashover',145,170,42,'spark','pick','0.3.0.23..0.2.30','0.243.201.243.21','Khh.S.hkK.hhS.Kh','ABABDACBDACADBCADBCCADBDAB',`
 0m0-77.37a.c-7.3-0 8M8-33.38a.c-8.7-3 aMa-55.25a.e-a.7-5 3M3-a-.7-37---..a-
 5mc--.8-f-c-cc.8-5 7Mb--.7-e-b-bb.7-2 0mc--.7-f-e-c-.a-7 aM5-a-.5-27---5-2-
 8j8---..7-3--7.8-a 0nc-------..7-3-0- 5mf---..c-8--c.f-h 7ve---b---7-.5.2-5
 0m7-7ac-7-3-37a-7- 3Ma-acf-a-7-7ac-a- 8Mc-f-c-8-3-7-.8-c 7vb---7-.5.2-.7-b-
 `),
 song('Event Horizon',128,200,37,'hollow','steel','0--.0..2..3..1..','3....21...4..2..','K..h.k..S.h..kh.','ACADBCDACBADBCACDBACBCADAB',`
 0m0-------1-.0..7- 1j8-----5-1------- 5m5-----..8--.c--. 0m7---------..3-1-
 8j..7-8---c---..8- 5m..5-8---f---..d- 1jd-------8---5--- 7d7---1---a---..7-
 0nc--.7--.3--.0--- 6M6--.d--.a--.6--- 1M8-----..5---1--- 0m3---..1-0-----..
 5m5-..8-..c-..f-.. 1Md-..8-..5-..1-.. 0m0---..7-c----.7- 7d1-------..1-.7-1
 `),
 song('Solar Sails',138,190,39,'reed','harp','0..2.3..0.2..3.2','0.1.2.3.4.3.2.1.','K.hkS.h.K.h.S.kh','ABCBDABDACBADBCAACBDBCACDAB',`
 0j4-7-c---..7-.9-c 2Me-------9---6--- 9nc-9-4---..4-.7-9 7jb-------7---2---
 5j5---9--cg---f-e- 0je---c--9.7--4-7- 2n9---5--2.5--9-c- 7se---c---7---9-b-
 9n9--.c--.g--.e-c- 4nb---7---..4-7-9- 2M6--.9--.e--.9-6- 7j7-----..b---e---
 0jg----.e-c--.7-9- 7jb----.9-7--.2-4- 2M6-9-e---..9-.6-9 7vb---7-2-7---..2-
 `),
 song('Reactor Intercept',144,180,40,'brass','grit','00.2.300.1..2.0.','0.2.3.4.2.1.3.2.','K.hkS.hKK.h.S.kh','ABCBADBCDACBDABDCABCDABCDA',`
  0n0-c-a-7-3-0.37a. 5mf-c-a-8-5-8.cf-. 8Mc-a-8-7-3-8.c-e. 7ve-b-a-7-2-7.ab-.
  0m0-07-c-7.3-0.37. 3M3-3a-f-a.7-3.7a. 5m5-5c-h-c.a-5.ac. 7v7-7b-j-e.b-7.eb.
  8j8--c-f-j--h--f-. an5--9-e-h--f--e-. 5mf--c-a-8--5--8-. 7s7--a-e-j--e--a-.
  0mc-g-l-n-l-g-c-7. 5mc-h-l-o-l-h-f-c. 8Mf-j-n-p-n-j-f-c. 7ve-j-o-q-o-j-e-b.
 `),
 song('Eventide Core',156,240,38,'grit','brass','0.002.000.302.00','0242134202312431','K.hkS.hhKK.hShhk','ABACDBCDABCDBADACDBACBDACBADCDABCBADCBD',`
  0m0--7.c--0-.37a-. 1M1--8.d--1-.58a-. 6M6--a.d--6-.adf-. 7M7--b.e--7-.2be-.
  0mc-e-g-7-3-0-37a. 1Md-f-h-8-5-1-58a. 5mf-h-l-c-8-5-8ac. 7ve-j-n-e-b-7-bej.
  8j.8---c---h---f-. an.a---e---j---h-. 6M.6---a---d---f-. 7s.7---a---e---j-.
  0mc--l-g--e--c-7-. 1Md--n-h--f--d-8-. 5mf--o-l--h--f-c-. 7ve--q-n--j--e-b-.
 `),
 song('Long Orbit',140,210,43,'spark','steel','0-03..2.0-12..3.','0.214.3.02.143.2','K..hS.khk.hhS.hh','ABDACBCDABACDBACBDACABDCBADCB',`
  0n7--a-e-c--7-3-0. 5vc--a-8-5--9-c-e. 3jb--a-7-3--7-a-c. an9--5-2-5--9-c-e.
  0m0--7-3-0-.7a-c-. 3M3--a-7-3-.a-cf-. 5m5--c-8-5-.8a-c-. 7vb-.7-.2-.5-7-b..
  3j7---b---e---g--. an5---9---e---h--. 5j5---9---c---e--. 7s7---a---e---j--.
  0mc-h-j--h-c-a-7-. 5mf-j-l--j-f-c-8-. 8Mc-f-h--f-c-a-8-. 7ve-j-n--j-e-b-7-.
 `),
 song('Docking Sequence',96,170,41,'celesta','coral','0----.2..3..1.0.','..0...1.2...4.2.','K..h..s.k.h...s.','ACBABCDABACBDAB',`
  0j4---7---b---e--. 5j5---9---c---g--. 2n5---9---c---f--. 7s2---7---a---e--.
  0j7---4.7--b--e--. 9nc---9.c--e--g--. 5j9---5.9--c--g--. 7v7---2.7--b--e--.
  4n7----b-.e---j--. 2n5----a-.c---f--. 5j9----c-.g---h--. 7se----b-.7---2--.
  0je-c-b-7-4----7-. 5jg-f-c-9-5----9-. 2nf-e-c-9-5----2-. 7vb-7-5-2-7------.
 `)
 ,
 song('Return Signal',100,132,36,'flute','harp','0---.2..3---.1..','0...1..2..3..2..','K.h.s...k.h.S...','ABCDABACDBACD',`
  0j4---7--c-e--g--. 5j5---9--c-g--h--. 9n9---c--e-g--j--. 7s2---7--a-e--j--.
  0jc-e-g-j-l-g-e-7. 5jc-f-h-l-n-h-f-9. 2n9-c-f-j-l-f-c-5. 7ve-b-7-2-7-e-b-7.
  4nb-----e-.g---b-. 9nc-----e-.j---g-. 5jf-----c-.h---9-. 7se-----a-.b---7-.
  0jg-j-l--g-e-c-7-. 5jh-l-n--h-f-c-9-. 2nf-j-l--f-c-9-5-. 7ve-b-a--7-5-2---.
 `)
];
// Matching per-arrangement trim for both Web Audio and rendered masters.
// The laboratory uses more negative space, the final movement five layers.
const arenaArrangements=[
 ['Orbital Coliseum',101,82,45,'harp','cloud',[0,5,9,7,2,5,4,7],'j','7..c---e-.c-7---'],
 ['Signal Sweep',119,70,45,'coral','steel',[0,2,7,5,0,3,7,2],'n','0--7a---c---a-.7'],
 ['Assembly Ring',95,86,42,'celesta','harp',[0,4,5,9,2,5,7,4],'s','5---9-c-e--9--5-'],
 ['Twin Vectors',135,90,41,'reed','steel',[0,3,5,7,10,5,3,7],'m','7-c-a-5-7c.e.c-a'],
 ['Coequal Fire',148,94,40,'grit','spark',[0,5,8,10,2,3,8,7],'m','cc7-a--3.7-e-a-7'],
 ['Final Vector',162,42,40,'spark','steel',[0,1,7,8,3,1,7,10],'d','a.7..a7.ea7.3.7.'],
 ['Victory Beacon',111,18,43,'celesta','brass',[0,7,5,0,9,5,7,0],'M','4-7-c-e---j-p---'],
 ['Cold Drift',83,19,41,'reed','cloud',[0,8,5,3,10,8,5,0],'m','c-----a---7--3--'],
 ['Ascension Array',117,28,42,'harp','organ',[0,5,2,7,9,4,7,0],'j','4-7-a-c---e-j--c'],
 ['Crown Protocol',128,33,40,'brass','celesta',[0,5,9,7,0,7,5,0],'M','7-e-h-j-ann-p---']
];
for(const [title,bpm,length,key,lead,keys,roots,quality,motif] of arenaArrangements){
 const bars=Array.from({length:16},(_,i)=>{
  const leadLine=[motif,motif.slice(4)+motif.slice(0,4),motif.slice(8)+motif.slice(0,8),motif.slice(0,8)+'e---7---'][i%4];
  return roots[i%roots.length].toString(36)+quality+leadLine;
 });
 scores.push(song(title,bpm,length,key,lead,keys,'0--2..0.3-.2..0.','0.3.2.1.4..2.3.1','K.hhS..kK.h.S.kh','ABCDABDACABCDABC',bars.join(' ')));
}
export const scoreTrim=[.8,-.1,-.6,.1,.1,-.9,-.3,-.5,-.6,-1.4,-.65,1.5,.9,...Array(10).fill(-1)].map(db=>10**(db/20));
export const scoreNames='轨道瞭望 拉格朗日巡逻 熔火引擎 冰晶回声 深渊信号 雷霆脉冲 虚空回路 星轨边境 反应堆拦截 暮界核心 长轨试炼 入坞序曲 归航信号'.split(' ');
export const effectNames=('普通按钮点击 主要确认 返回 打开窗口 关闭窗口 切换分页 搜索反馈 开关启用 开关关闭 方块拾取 方块安装 方块旋转 出售 购买 积木吸附 失败 '+
 '单发 连射 散射 脉冲 弹射 重炮蓄力 重炮发射 追踪 普通激光启动 激光持续 折射 扫荡 聚能 回旋刃 伸缩刺 锤 移动陷阱 磁力 自爆召唤 激光召唤 '+
 '普通金属命中 重甲命中 能量命中 激光命中 近战命中 小爆炸 中爆炸 大爆炸 普通块损毁 武器损毁 断裂 核心碎裂 '+
 '轻型装甲承伤 反应装甲启动 护盾启动 护盾受击 护盾破碎 维修 推进 干扰 缓冲 超载 '+
 '首领警告 精英登场 平台开启 首领充能 阶段切换 能量冲击 折跃 引力 熔火 极寒 深海 雷霆 '+
 '普通成就 罕见成就 稀有成就 称号 头像框 普通宝箱 罕见宝箱 稀有宝箱 新外观获得 章节完成').split(' ');

// PCM instrument bank. Each note is tuned before quantization, including
// ring modulation, pitch envelopes, and a seeded percussion noise source.
// The same renderer powers the game and the downloadable recordings.
export const rate=24000;
const tau=2*Math.PI;
export const hz=n=>440*2**((n-69)/12);
const spectra={
 round:[1],reed:[1,.13,.34,0,.15,0,.05],grit:[1,.64,.36,.29,.03,.18,.09,.08],
 brass:[1,.52,.37,.08,.16,.10],celesta:[1,.22,0,.20,0,.11],coral:[1,0,.29,0,-.08],
 spark:[1,-.42,.29,-.17,.14,-.09,.06],flute:[1,.09,.025],hollow:[1,0,.45,0,.1,0,.07],
 pick:[1,.25,.13,.32,0,.05,.11],steel:[1,.13,.35,.2,.18,.12,.15],harp:[1,.35,.05,.09],
 sub:[1,.48,.19,.05,.08],cloud:[1,.26,.10,.07],organ:[1,.54,0,.20,0,0,0,.07]
};
// The oscillator bank stays below the resampling cutoff. Build a small set of
// band-limited tables and interpolate rather than truncating phases to pixels.
const tables=new Map();
function wave(id,highest){
 const partials=spectra[id],count=Math.min(partials.length,Math.max(1,Math.floor(rate*.42/highest)));
 const key=id+count;
 if(tables.has(key))return tables.get(key);
 const table=new Float32Array(2049);
 for(let i=0;i<2048;i++)for(let j=0;j<count;j++)
  table[i]+=partials[j]*Math.sin(tau*i*(j+1)/2048);
 const peak=Math.max(...table);
 const scaled=table.map(t=>t/peak);tables.set(key,scaled);return scaled;
}
function osc(table,phase){
 const p=phase|0,i=p&2047;
 return table[i]+(table[i+1]-table[i])*(phase-p);
}
export function synth(id,f,d,end=f){
 const data=new Float32Array(Math.ceil(rate*d)),n=data.length;
 const noise=id==='dust',pad=id==='cloud'||id==='organ',pluck=['celesta','steel','pick','harp'].includes(id);
 const drum=id==='round'&&end<f*.45, sub=id==='sub';
 const tab=noise?null:wave(id,Math.max(f,end)*1.02);
 const attack=Math.min(n/4,rate*(pad?.071:pluck||noise||drum?.0014:sub?.003:.006));
 const release=Math.min(n*.4,rate*(pad?.25:pluck?.07:.08));
 const decay=noise?4.7:pluck?3.4:end!==f?2.5:pad?.22:.55;
 const sweep=(end/f)**(1/n),vibrato=d>.28&&end===f&&!pad&&!pluck&&!sub;
 const detune=id==='brass'?1.006:id==='reed'?.996:id==='grit'?1.003:1;
 const chime=id==='steel'?2.704:id==='celesta'?3.983:id==='harp'?2.017:3.058;
 const overtone=Math.max(f,end)*chime<rate*.41;
 let phase=0,seed=(812570+f*347+end*938+n)|0,lp=0,hp=0,delta=2048*f/rate;
 let body=0,pluckEnv=1,kick=1;
 const tension=Math.exp(-1/(rate*.036)),snap=Math.exp(-1/(rate*.008));
 for(let i=0;i<n;i++){
  let value;
  if(noise){
   seed=(Math.imul(1664525,seed)+1013904223)>>>0;
   const cutoff=Math.min(.90,delta*.0022);
   lp+=cutoff*(seed/2147483648-1-lp);
   hp+=cutoff*.20*(lp-hp);
   value=(lp-hp)*1.86;
  }else{
   phase+=delta*(vibrato?1+.0032*Math.sin(i*5.2*tau/rate):1);
   value=osc(tab,phase);
   if(pad)value=.52*value+.28*osc(tab,phase*1.004)+.2*osc(tab,phase*.995);
   if(detune!==1)value=.71*value+.29*osc(tab,phase*detune);
   if(pluck&&overtone)value+=.25*pluckEnv*Math.sin(phase*chime*tau/2048);
   if(drum)value+=kick*.33*Math.sin(tau*phase*.0021);
   // Resonance recedes behind the attack, especially on the bass and leads.
   const pole=Math.min(.9,delta*(sub?.061:.018)+.23*pluckEnv+.077);
   body+=pole*(value-body);value=body;
  }
  delta*=sweep;kick*=snap;pluckEnv*=tension;
  const tail=Math.min(1,(n-i-1)/release);
  const env=Math.min(i/attack,1)*tail*tail*(3-2*tail)*Math.exp(-decay*i/n);
  data[i]=value*env;
 }
 return data;
}
const tie=(line,s)=>{
 let n=1;
 while(line[s+n]==='-')n++;
 return n;
};
// Each theme has a counter-line in chord degrees. Leave room for held notes
// in the main melody, then answer across the stereo field at phrase endings.
const responses=[
 '...1..2...4..32.', '..2.1..2.3..41..', '0..02..1..2..10.',
 '...4..3.....2.1.', '2....1...0....3.', '..2.302..4.32.1.',
 '..0....1.0....2.', '.12.3.4..3..12..', '0..2..3.4..3.1..',
 '0..3.1.24..321.0', '0..3..12..3..2.1', '2....3.4...2..1.', '...2..4...3..1..'
];
const timbres=['harp','steel','grit','coral','flute','steel','hollow','celesta','brass','brass','reed','pick','harp'];
const phrases={A:0,B:4,C:8,D:12};

// A tick is a sixteenth note. The last pickup can have a fractional duration,
// preserving both the written tempo and the exact sample length of the loop.
export function tick(score,step,stage,play){
 const {bpm,tonic,lead,keys,bass,arp,drums,form,bars}=score;
 const bar=step>>4,s=step%16,part=bar>>2,letter=form[part],unit=15/bpm;
 const {line,root,shape}=bars[letter?phrases[letter]+bar%4:15];
 const low=tonic+root-(tonic+root>48?12:0),base=low+12;
 const frame=part%8,breakdown=frame===3||frame===6,up=frame===2||frame===5||frame===7;
 const index=scores.indexOf(score),finale=index===9,lift=stage>=3||up;
 const soft=index===0||index===3||index===4||index===11||index===12;
 const preparing=index===10&&stage===0;
 const rhythm=!preparing&&(!finale||stage>=2);
 const air=frame===3||frame===6;
 const answer=(responses[index]??arp)[s]??'.';
 const pitch=(tone,key,span,gain,pan=0)=>play(tone,hz(key),span*unit,gain,pan);
 const cue=(code,f,d,v,to,pan=0)=>play(code,f,d,v,pan,to);
 const drum=drums[s],accent=drum==='K'||drum==='S';
 const intensity=preparing?.45:breakdown?.67:1;
 if(answer!=='.'&&((bar%2===1&&frame!==0)||frame===7)&&(!finale||stage>=3)){
  const melody=shape[+answer];
  pitch(timbres[index]??lead,base+melody+(soft?12:0),soft?3.4:2.1,soft?.052:.061,bar%4===1?1:-1);
 }
 if(rhythm&&bar%4===3&&s===14)cue('dust',530,.22,soft?.12:.18,6700,-1);
 if(rhythm&&s===0&&part>0&&bar%4===0)cue('dust',5800,.48,air?.055:.12,3070,1);
 // During the coda the dominant is suspended until the downbeat resolves it.
 if(!letter){
  if(!s){
   pitch('sub',tonic+7,12,.15);
   for(const p of [7,14,17])pitch('cloud',tonic+12+p,16,.048,p===14?1:-1);
  }
  if(s%3===0)pitch(keys,tonic+24+[7,5,2,7][(s+bar)%4],3,.07,s%2?1:-1);
  if(score.seconds/unit-step<6)cue('dust',1800,.11,.11,4400);
  return;
 }
 // Foundation, plucked bass and pitched drums
 if(!breakdown||s===0||stage>=3||s===8){
  if(bass[s]!=='.'&&bass[s]!=='-')
   pitch('sub',low+shape[+bass[s]],breakdown&&s===0?6:tie(bass,s)*.96,.175*intensity);
  if(rhythm&&(drum==='k'||drum==='K')){
   cue('round',soft?124:168,.23,accent?(soft?.29:.4):.22,soft?48:38);
   if(!soft&&accent)cue('sub',84,.265,.126,43);
   cue('dust',1800,.033,.16,180);
  }
  if(rhythm&&(drum==='s'||drum==='S')){
   cue('dust',4300,.155,accent?.21:.125,1060);
   cue('coral',soft?191:223,.13,.15,108);
   if(!soft)cue('steel',411,.105,.085,229,1);
  }
  if(rhythm&&(drum==='h'||(lift&&s%2)))cue('dust',7600,s===14?.12:.057,.077*intensity,5300,s%4===2?1:-1);
 }
 if(rhythm&&(bar%8===7||stage>=4&&bar%4===3)&&s>=12&&s%2===0)cue('brass',245-s*6,.15,.16,70,s===12?-1:1);
 // Pads and the lead. Repeated phrases trade octaves and voices.
 if(s===0&&(!finale||stage>=4)){
  // Open inversions and the upper chord extension alternate every two bars.
  const degrees=bar%4<2?[0,1,2]:[1,2,3];
  for(const j of degrees)pitch('cloud',base+shape[j]-(j===2&&bar%4>=2?12:0),16.6,.059,j===1?1:-1);
 }
 const note=line[s];
 if(note!=='.'&&note!=='-'){
  const key=tonic+24+parseInt(note,36)-(frame===3?12:0);
  const len=tie(line,s);
  pitch(breakdown?keys:lead,key,len*.98,preparing?.083:(soft?.13:.154));
  if(s%4===0&&len>=3&&(!finale||stage>=3))pitch('coral',key+12,len*.8,.028,1);
  if((frame===7||stage>=4)&&len>=2)pitch('reed',key-12,len*.9,.069,-1);
 }
 // The upper register opens as the score develops.
 if(!preparing&&(!breakdown||stage>=2)&&arp[s]!=='.'&&(!finale||stage>=3)){
  const j=+arp[s];
  pitch(keys,base+shape[j]+(frame===5?12:0),1.96,.077,s<8?1:-1);
 }
 if(!preparing&&(finale?stage>=3:lift)&&s%4===2)pitch('pick',base+shape[(s>>2)+1],1.3,.075,1);
 if(stage>=4&&[0,3,6,10,12].includes(s))pitch('organ',base+shape[s===10?2:0],2.5,.084,-1);
 if(stage>=5&&s%2===0){
  const top=base+12+shape[(s/2+bar)%5];
  pitch('celesta',top,2.2,.073,1);
  if(s%4===0)pitch('reed',top-12,3.85,.052,-1);
 }
}

// Patches use independent oscillators or filtered noise. Tuple order is
// instrument, initial Hz, end Hz, length in ms, offset in ms, and velocity.
const layers=(...notes)=>notes;
const n=(f,e,d,o=0,v=.35)=>['dust',f,e,d,o,v];
const b=(f,e,d,o=0,v=.68)=>['round',f,e,d,o,v];
const p=(f,e,d,o=0,v=.48)=>['pick',f,e,d,o,v];
const r=(f,e,d,o=0,v=.48)=>['reed',f,e,d,o,v];
const g=(f,e,d,o=0,v=.48)=>['grit',f,e,d,o,v];
const chime=(sound,step,duration,...keys)=>keys.map((key,i)=>[sound,hz(key),hz(key),duration,i*step,.45]);
const blast=(f,d,c)=>[b(f,31,d),g(1.65*f,40,d*.7,12),n(c,240,d,4,.8),n(660,140,d,50,.5)];
export const patches=[
 layers(b(192,87,67),p(833,666,33,5,.30),n(3250,700,38,1,.25)),
 layers(b(261,292,114,0,.49),p(586,589,92,0,.38),p(875,877,103,43,.35),n(3300,1500,28)),
 layers(r(490,335,68,0,.33),b(266,141,95,13,.51),n(2070,322,43,6,.18)),
 layers(b(190,327,148,0,.45),n(520,2552,145,2,.24),p(496,493,81,85,.21)),
 layers(b(273,102,120,0,.42),n(1710,360,102,0,.27),p(452,237,46,78,.25)),
 layers(n(3300,1300,46,0,.23),p(752,475,58,4,.33),b(271,147,55,18,.39)),
 layers(b(464,485,66,0,.33),p(703,708,73,38,.29),n(3200,2600,41,3,.16)),
 layers(r(328,418,72,0,.31),p(659,660,97,34,.34),n(3340,670,35)),
 layers(p(653,497,54),b(397,264,90,24,.35),n(1710,950,30,24,.21)),
 layers(p(488,695,86),n(1240,2920,51),b(142,205,50,13,.42)),
 layers(b(164,72,134),n(3610,760,64),p(940,225,68,21),b(252,93,72,50,.42)),
 layers(n(2130,4400,55),r(370,630,64,4,.28),p(575,762,53,34,.33)),
 layers(n(1520,4250,74),b(318,182,141,12,.41),p(622,608,89,44,.42),p(933,933,92,93,.29)),
 layers(...chime('celesta',39,111,72,79,84),n(3260,4700,66,0,.22),b(261,261,120,22,.35)),
 layers(n(4350,350,55),b(209,107,82),p(854,863,99,20),n(1850,440,37,43,.33)),
 layers(g(156,137,105,0,.33),r(142,112,105,51,.27),b(94,63,142,12,.43)),
 // 17–36
 layers(p(452,79,76),b(132,62,96),n(4500,640,65)),layers(g(370,120,53),n(3600,990,46),p(337,60,40,30)),
 layers(n(4500,180,185,0,.6),g(244,42,144),n(2720,480,145,21)),layers(r(183,53,160,0,.56),g(472,152,87,0,.31),n(2200,440,58,0,.33),p(520,397,95,15,.36),n(1200,130,81,59,.17),b(241,105,112,74,.27)),
 layers(p(1020,554,104),b(761,1285,103,44),r(890,770,80,72)),
 layers(g(69,184,542),n(370,4800,505),r(180,677,323,155),p(458,929,179,310)),
 layers(...blast(164,420,3600),p(342,59,145)),layers(n(640,4100,280),r(243,805,234),b(225,450,199,72)),
 layers(g(277,912,173),b(373,1074,233),p(1245,1080,93,58)),layers(r(318,326,241),r(323,312,239),n(1450,1290,223,0,.13)),
 layers(b(614,1120,198),p(906,1570,163,30,.31),r(680,1004,214,81,.29)),
 layers(n(430,4660,382),g(166,799,396,.0,.34),r(277,1109,306,58,.24)),layers(b(238,537,344),r(399,626,320),p(801,782,149,95)),
 layers(n(3700,930,128),p(1230,710,110),p(710,1170,110,83)),layers(n(4670,1210,85),r(463,94,106),b(220,51,117)),
 layers(b(194,49,321),n(2240,210,189),g(288,80,225,11)),layers(n(1130,2250,130),g(153,216,84),p(230,160,72,70)),
 layers(r(523,94,318),b(539,102,341),n(5030,205,269)),layers(g(208,138,252),b(194,62,170,124),n(700,3300,274)),
 layers(p(416,860,275),b(397,782,274),p(785,1533,195,91)),
 // 37–48
 layers(n(4900,1140,70),p(1140,402,64),b(226,132,74)),layers(g(160,70,135),b(123,52,154),n(2550,350,104)),
 layers(b(727,254,106),p(1337,621,115)),layers(n(7540,2830,99),g(584,188,93),r(446,273,115)),
 layers(n(4300,470,116),r(221,51,141),b(142,86,124)),blast(183,200,4270),blast(143,345,3460),
 layers(...blast(108,654,2400),n(2400,360,398,98),b(77,28,540,77)),
 layers(n(2730,150,178),g(320,94,135),p(624,289,126,37)),layers(...blast(174,262,3400),p(1420,354,223,56)),
 layers(g(317,130,93),n(3870,860,93),p(1572,359,87,49),g(252,66,129,81)),
 layers(...blast(91,911,3880),...chime('steel',74,293,87,79,70,66,55),n(4210,160,730,130)),
 // 49–58
 layers(b(152,88,116),p(371,106,94),n(2570,610,80)),layers(n(1820,284,143),b(185,51,131),g(258,96,151,51)),
 layers(b(268,735,269),r(512,789,282),n(390,2330,214,31)),layers(b(593,450,152),r(783,387,117),p(780,554,144,34)),
 layers(n(7400,2150,230),...chime('celesta',38,231,82,97,84,75,67)),
 layers(n(2200,6000,123),...chime('pick',64,128,72,76,79)),layers(n(1370,670,297,0,.58),b(72,110,249),g(121,157,180)),
 layers(g(353,199,201),g(198,313,162,41),r(465,207,121,94)),layers(b(391,118,227),r(376,113,210),n(640,143,151,38)),
 layers(n(500,5720,457),...chime('grit',74,212,46,53,58,65,70),b(83,205,488)),
 // 59–70
 layers(g(123,132,376),b(65,72,493),g(122,126,404,321),p(349,312,395,321)),
 layers(b(106,44,576),...chime('brass',118,296,48,55,58,63),n(1200,3100,414)),
 layers(n(470,1420,560),g(113,87,503),p(742,163,156,126),b(159,72,181,452)),
 layers(b(75,244,763),r(133,803,702),n(130,4960,748),g(198,614,415,304)),
 layers(b(76,42,810),n(4300,1330,600),...chime('steel',90,366,49,56,61,65,68,73)),
 layers(...blast(183,593,4110),r(1501,456,492),p(824,276,213,95)),
 layers(p(1467,192,159),n(3700,515,156),b(211,1374,217,134),n(1170,4530,209,147)),
 layers(b(220,43,756),g(150,83,625),r(519,106,442,110)),layers(...blast(116,529,1420),n(3300,1360,245,137),n(2000,600,341,235)),
 layers(n(2230,5400,412),...chime('celesta',58,343,85,97,87,92,82)),layers(b(311,320,755),b(624,641,502),b(312,307,344,353)),
 layers(n(7100,300,176,0,.83),g(1330,79,159),n(3520,340,394,81),b(122,34,451,74)),
 // 71–80
 layers(...chime('harp',81,244,72,79),b(389,392,329)),layers(...chime('celesta',92,409,69,76,81,85),b(221,222,468)),
 layers(...chime('brass',148,483,60,67,72,76,79,84),...chime('celesta',78,482,72,76,79,83,84,88,91),n(6200,3800,658)),
 layers(...chime('steel',77,285,69,81,86),b(221,440,243)),layers(...chime('celesta',57,216,77,81,84,89),n(5200,2490,205)),
 layers(b(174,70,273),n(1930,630,180),...chime('pick',103,296,55,62,67)),
 layers(n(5390,1060,255),b(201,51,370),...chime('harp',127,347,62,69,74,78,81)),
 layers(b(142,44,826),n(1770,6800,792),...chime('brass',151,542,50,57,62,66,69,74),...chime('celesta',116,621,69,74,78,81,86,90,93)),
 layers(n(4650,6600,420),...chime('celesta',94,388,67,71,74,78,79,86),...chime('coral',191,402,55,62,67)),
 layers(...chime('brass',147,578,60,64,67,72,76,79,84),...chime('organ',294,687,48,55,60,64),n(5270,1940,620))
];
// Secondary transients and tails are offset from the primary envelope, not a
// second trigger. A single scheduled buffer accounts for every layer.
const foley=[
 // Launch latch, follow-up clicks, volley pressure, three individual pulse
 // events are already supplied by the simulation, and a struck metal bounce.
 [p(1310,819,43,8,.17)], [b(166,82,56,6,.32)], [b(111,46,165,12,.42)],
 [b(188,121,97,2,.31),n(1810,420,61,12,.24)], [p(1524,1440,181,19,.25),n(2510,1230,44,3,.28)],
 [b(42,108,468,23,.32),n(560,2540,180,374,.34)],
 [p(740,187,78,5,.29),b(62,34,371,57,.48),n(3260,740,186,213,.26),p(306,148,115,252,.3)],
 [n(3930,310,437,62,.55),b(145,63,315,34,.45)],
 [n(1750,4380,140,35,.19),b(122,208,181,8,.33)],
 [b(142,144,241,0,.25)], [b(158,316,191,7,.39),n(4380,1700,150,52,.14)],
 [b(93,258,355,3,.35)], [n(2730,1300,126,44,.18),b(141,181,201,40,.34)],
 [n(630,3800,105,69,.3)], [n(1710,370,60,78,.23)],
 [b(78,39,323,17,.49),p(328,115,105,6,.32)],
 [n(2610,830,73,99,.34)], [p(389,398,159,171,.21)],
 [n(2270,4080,147,38,.25)], [p(1486,1483,120,217,.14)],
 [p(1570,1520,94,3,.16)], [n(750,320,152,18,.42)], [n(4210,2710,68,19,.27)],
 [b(182,138,92,11,.27)], [n(1200,5400,71,31,.24)],
 [n(3670,380,108,68,.32)], [b(77,57,184,142,.24)], [n(2900,710,320,198,.36)],
 [p(413,289,77,78,.27)], [p(927,475,118,137,.26)], [n(4400,440,142,99,.24)],
 [b(71,38,655,52,.48),n(3400,610,184,442,.48),p(448,437,394,287,.3)],
 [n(2380,2100,46,18,.33)], [p(460,132,109,64,.27)],
 [p(1157,1172,155,95,.19)], [n(2230,410,122,17,.26)], [b(177,83,260,1,.39)],
 [n(4100,1980,124,94,.31)], [n(2140,930,156,84,.18)], [n(1430,659,127,62,.26)],
 [p(684,178,122,72,.27)], [n(3300,430,147,396,.21)]
];
for(const [i,layer] of foley.entries())patches[i+16].push(...layer);
const position=new Map(patches.map((p,i)=>[p,i]));
// Each existing guardian has a short recognition figure in semitones. The
// chamber's three-note answer becomes a staccato latch during assembly, and
// runs backwards as blocks break away. No extra playback voice is needed.
const signatures=[
 [40,'steel',91,0,7,3],[40,'pick',74,7,10,12],[40,'brass',111,0,3,8],
 [38,'grit',80,1,0,7],[41,'celesta',97,12,7,4],[36,'coral',124,3,10,7],
 [42,'spark',72,0,12,7],[37,'hollow',128,0,1,6],[39,'harp',86,7,11,14],
 [38,'brass',96,0,1,7,12],
 [43,'steel',124,0,3,7],[43,'brass',79,7,0,3],[43,'celesta',84,10,12,15],
 [43,'reed',64,3,7,0],[43,'hollow',119,12,10,0],[43,'cloud',122,7,3,10],
 [43,'grit',78,7,10,3],[43,'coral',108,0,10,7],[43,'pick',85,12,7,0],
 [43,'organ',108,0,7,10,12]
];
function guardianPatch(parts,ix,index){
 const [root,tone,space,...notes]=signatures[index-1];
 const closing=ix===47,fold=ix===60,charge=ix===61;
 if(closing)notes.reverse();
 const extra=notes.map((degree,i)=>{
  const pitch=hz(root+degree+(charge?24:12));
  return [fold?'steel':tone,pitch,fold?pitch*.4:charge?pitch*1.34:pitch,
          fold?77:charge?254:320,i*space,.22];
 });
 if(index===10||index===20){
  for(let k=0;k<3;k++)extra.push(['round',hz(root+7*k),hz(root+7*k),363,k*97,.18]);
 }
 return [...parts,...extra];
}
export function renderPatch(parts,variant=0){
 const ix=position.get(parts),heavy=[22,31,42,43,45,47,52,63,65,69].includes(ix);
 if(variant>0&&variant<=20&&[47,58,60,61,62].includes(ix)){
  parts=guardianPatch(parts,ix,variant);
  variant=0;
 }
 const len=Math.ceil(Math.max(...parts.map(([, , ,d,o])=>d+o))*rate/1000);
 const out=new Float32Array(len);
 const effectScale=ix===19?variant*.29:ix===20?variant*1.6:((variant*7)%19-9+variant/640);
 const scale=variant?2**(effectScale/12):1;
 for(const [i,[wave,f,end,d,delay,v]] of parts.entries()){
  const tone=variant&&i===1&&wave!=='dust'?['grit','brass','coral','steel','organ','flute'][variant%6]:wave;
  const samples=synth(tone,f*scale,d/1000,end*scale);
  const offset=Math.round(delay*rate/1000);
  for(let j=0;j<samples.length&&j+offset<len;j++)out[j+offset]+=v*samples[j];
 }
 // Damped reflections from the enclosure. The taps run at the same physical
 // time on the browser and 48 kHz offline master, including rate-dependent EQ.
 const tap1=Math.round(rate*(heavy?.047:.013)),tap2=Math.round(rate*(heavy?.081:.022));
 const decay=heavy?.21:ix<16?.052:.12;
 const alpha=1-Math.exp(-tau*(ix>=24&&ix<=28?3700:6500)/rate);
 const roll=1-Math.exp(-tau*25/rate);
 let low=0,dc=0;
 for(let j=0;j<out.length;j++){
  const sample=out[j]+decay*((out[j-tap1]||0)+.58*(out[j-tap2]||0));
  low+=alpha*(sample-low);dc+=roll*(low-dc);
  const end=Math.min(1,(len-j-1)/(rate*.01));
  out[j]=Math.tanh((low-dc)*1.13)*.72*end;
 }
 return out;
}
