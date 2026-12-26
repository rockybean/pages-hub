'use strict';
const medalNames=['铜牌','银牌','金牌','钻石奖牌','大师奖牌','传奇奖牌'],medalGoals=[10,25,50,100,200,500];
let freshMedals=[],museumReturn=false;
function reconcileMedals(legacy=false){
 data.medals=data.medals||{};
 const earned=[];
 medalGoals.forEach((n,i)=>{if(Math.max(data.best,data.mutationBest||0)>=n&&!Object.prototype.hasOwnProperty.call(data.medals,i)){data.medals[i]={date:legacy?null:new Date().toISOString()};earned.push(i)}});
 save();return earned;
}
reconcileMedals(true);
const iconMaps={
 play:['000000000000','000110000000','000111100000','000111111000','000111111110','000111111000','000111100000','000110000000'],
 trophy:['001111111100','111111111111','101111111101','101111111101','111111111111','001111111100','000111111000','000011110000','000001100000','000111111000','001111111100'],
 gear:['000110011000','001111111100','111111111111','111100001111','011001100110','011001100110','111100001111','111111111111','001111111100','000110011000'],
 home:['000001100000','000011110000','000111111000','001111111100','011111111110','111111111111','001111111100','001100001100','001100001100','001100001100'],
 sound:['000001100100','000011100010','011111100001','011111100101','011111100101','011111100001','000011100010','000001100100'],
 mute:['000001100000','000011100000','011111100101','011111100010','011111100101','011111100000','000011100000','000001100000'],
 full:['111100001111','100000000001','100000000001','100000000001','000000000000','000000000000','100000000001','100000000001','100000000001','111100001111'],
 pause:['001110011100','001110011100','001110011100','001110011100','001110011100','001110011100','001110011100','001110011100'],
 lock:['000111111000','001100001100','001100001100','001100001100','011111111110','011111111110','011110011110','011110011110','011111111110'],
 bird:['000011111000','001111111100','011111101110','111111101111','111111111100','111111111111','011111111100','001111110000'],
 scene:['000000001100','000110001100','001111000000','011111100000','111111110110','111111111111','111111111111','111111111111'],
 record:['000010000000','000111000000','001111100000','000010000000','000010000000','011111111110','010010000010','010010000010','011111111110']
};
iconMaps.note=['000011111100','000010000100','000010000100','000010000100','000010000100','001110011100','011110111100','011100111000','000000000000'];
iconMaps.close=['110000000011','011000000110','001100001100','000110011000','000011110000','000011110000','000110011000','001100001100','011000000110','110000000011'];
function icon(name){let rows=iconMaps[name==='noteOff'?'note':name]||iconMaps.trophy;return '<svg class="pixel-icon" viewBox="0 0 14 14" aria-hidden="true" shape-rendering="crispEdges">'+rows.map((r,y)=>[...r].map((v,x)=>v==='1'?'<rect x="'+(x+1)+'" y="'+(y+2)+'" width="1" height="1"/>':'').join('')).join('')+(name==='noteOff'?Array.from({length:12},(_,i)=>'<rect x="'+(i+1)+'" y="'+(13-i)+'" width="1" height="1"/>').join(''):'')+'</svg>'}
function action(a,t,i='home',cls=''){return '<button class="'+cls+'" data-action="'+a+'">'+icon(i)+'<span>'+t+'</span></button>'}
function medal(ctx,rank,locked=false){
 ctx.clearRect(0,0,64,64);ctx.imageSmoothingEnabled=false;
 let pal=locked?['#343d48','#59606b','#737c87','#9aa0a5']: [
 ['#623f36','#ad734b','#e6ac73','#ffe0a3'],['#3b5265','#8299ae','#cfdfdf','#f8ffff'],['#72501b','#c8902a','#ffcf54','#fff4b5'],['#304f77','#519fae','#a1f1eb','#efffff'],['#46325f','#9864b4','#d9a5f0','#fff0ff'],['#70462f','#d19b36','#ffe38b','#ffffde']][rank];
 const r=(x,y,w,h,k)=>rect(x,y,w,h,pal[k],ctx);
 r(18,1,10,17,0);r(36,1,10,17,0);r(20,2,6,15,1);r(38,2,6,15,1);
 if(!locked){rect(20,2,3,14,'#bd5c54',ctx);rect(38,2,3,14,'#4d8aab',ctx)}
 function bands(widths,start=16,step=4){widths.forEach((w,j)=>{r((64-w)/2,start+j*step,w,step,0);r((64-w)/2+2,start+j*step,w-4,step-1,1);if(w>10)r((64-w)/2+4,start+j*step,w-8,1,2)})}
 if(rank===0){bands([20,32,40,44,44,40,32,20]);r(29,23,6,22,2);r(24,28,16,5,2)}
 if(rank===1){bands([16,28,40,48,40,28,16],17,5);r(29,26,6,17,3);r(24,31,16,5,2)}
 if(rank===2){bands([28,40,44,48,48,44,40,28]);r(21,26,4,13,3);r(30,22,4,17,3);r(39,26,4,13,3);r(21,39,22,4,2)}
 if(rank===3){bands([32,44,52,44,36,28,20,12],16,4);r(12,23,40,2,3);r(29,21,6,22,3);r(24,20,4,14,2);r(37,20,4,14,2)}
 if(rank===4){bands([8,28,20,44,36,52,32,16],16,5);r(29,24,6,23,3);r(21,32,22,6,2);r(23,34,18,2,3)}
 if(rank===5){bands([8,16,32,48,56,48,36,24],14,5);r(6,30,13,4,2);r(45,30,13,4,2);r(11,38,13,4,2);r(40,38,13,4,2);r(28,24,8,24,3);r(23,30,18,7,2);r(29,28,6,16,3)}
 r(23,20,6,2,3);r(20,23,2,5,3);
 if(locked){r(24,30,16,14,0);r(27,24,10,8,0);r(29,26,6,5,2);r(30,34,4,6,2)}
}
function medalCanvas(id,rank,locked=false){medal($('#'+id).getContext('2d'),rank,locked)}
panel=function(html,kind=''){
 const paused=state==='paused';
 if(!paused)html=html.replace(/<button\b[^>]*data-action="(?:home|backresult)"[^>]*>[\s\S]*?<\/button>/g,'');
 $('#menu').hidden=true;$('#ready').hidden=true;
 $('#modal').innerHTML='<div class="panel '+kind+'"><div class="frame-stud a"></div><div class="frame-stud b"></div>'+(paused?'':'<button class="icon panel-close" data-action="close" aria-label="关闭">'+icon('close')+'</button>')+html+'</div>';
 $('#modal').hidden=false;
};
const baseHit=hit;
hit=function(){if(state!=='playing')return;baseHit();freshMedals=reconcileMedals(false)};
function nextCollection(){const i=medalGoals.findIndex((_,i)=>!Object.prototype.hasOwnProperty.call(data.medals,i));return i<0?'六枚奖牌已全部收藏':'下一枚收藏 · '+medalNames[i]+'：还需 '+Math.max(0,medalGoals[i]-Math.max(data.best,data.mutationBest||0))+' 分'}
function renderResults(){
 const rank=medalGoals.filter(v=>score>=v).length-1;
 panel('<h2>'+icon('record')+'游戏结束</h2><div class="result-layout"><div class="award-stage"><span class="section-label">本次飞行奖牌</span><canvas id="runMedal" width="64" height="64"></canvas><strong>'+(rank<0?'本次未获奖牌':medalNames[rank])+'</strong></div><div class="result-numbers"><div class="score-slot"><span>本次得分</span><b>'+score+'</b></div><div class="score-slot"><span>历史最高</span><b>'+(typeof mode!=='undefined'&&mode==='mutation'?data.mutationBest:data.best)+'</b></div>'+(newBest?'<span class="new-record">新纪录</span>':'')+'</div></div><p class="next-medal">'+nextCollection()+'</p>'+(freshMedals.length?'<div class="unlock-once">新收藏入馆 · '+freshMedals.map(i=>medalNames[i]).join(' / ')+'</div>':'')+'<div class="result-actions">'+action('start','再玩一次','play','primary')+action('home','返回主菜单','home')+action('medals','查看奖牌','trophy')+'</div>','results-panel');
 medalCanvas('runMedal',Math.max(0,rank),rank<0);
}
results=function(){state='over';sound(newBest?'record':'end');if(freshMedals.length)sound('medal');renderResults();freshMedals=[]};
function museum(){
 museumReturn=state==='over';state='medals';
 panel('<h2>'+icon('trophy')+'奖牌收藏馆</h2><p class="section-label">永久收藏 '+Object.keys(data.medals).length+' / 6</p><div class="medal-cabinet">'+medalNames.map((name,i)=>{
 const earned=data.medals[i],progress=Math.min(100,Math.max(data.best,data.mutationBest||0)/medalGoals[i]*100);
 return '<article class="medal-card '+(earned?'earned':'unearned')+'"><div class="display-niche"><canvas id="collectionMedal'+i+'" width="64" height="64"></canvas></div><h3>'+name+'</h3><p>最高分达到 '+medalGoals[i]+'</p><span class="medal-status">'+(earned?'已收藏':icon('lock')+'未解锁')+'</span><div class="progress-track"><i style="width:'+progress+'%"></i></div><small>'+Math.min(Math.max(data.best,data.mutationBest||0),medalGoals[i])+' / '+medalGoals[i]+'</small><time>'+(earned?(earned.date?new Date(earned.date).toLocaleDateString('zh-CN'):'历史纪录补发'):'尚未获得')+'</time></article>'
 }).join('')+'</div>'+action(museumReturn?'backresult':'home',museumReturn?'返回结算':'返回主菜单'),'museum-panel');
 medalGoals.forEach((_,i)=>medalCanvas('collectionMedal'+i,i,!data.medals[i]));
}
sceneMenu=function(){state='scenes';panel('<h2>'+icon('scene')+'选择场景</h2><div class="grid scene-grid">'+scenes.map((p,i)=>'<button data-scene="'+i+'" class="'+(data.scene===i?'selected':'')+'"><canvas id="scenePreview'+i+'" width="120" height="58"></canvas><span>'+p[0]+'</span><small>'+(data.scene===i?'当前场景':'选择场景')+'</small></button>').join('')+'</div>'+action('home','返回主菜单'),'scenes-panel');
 scenes.forEach((p,i)=>{const q=$('#scenePreview'+i).getContext('2d');q.imageSmoothingEnabled=false;rect(0,0,120,58,p[1],q);rect(90,9,9,9,i===2?'#fffde0':'#ffdb9e',q);for(let n=0;n<7;n++){let h=9+(n*13)%19;rect(n*20,48-h,16,h,p[3],q);rect(n*20+3,49-h,2,2,p[2],q)}rect(0,48,120,5,p[5],q);rect(0,53,120,5,p[6],q);if(i===3||i===4)for(let n=0;n<5;n++){rect(n*26+8,28,4,22,'#7e7956',q);for(let k=0;k<3;k++)rect(n*26+2+k*2,25+k*4,16-k*4,6,i===4?'#eaf5f5':'#438268',q)}if(i===5)for(let n=0;n<3;n++){rect(15+n*39,25,4,25,'#6a915b',q);rect(10+n*39,30,12,4,'#6a915b',q)}if(i===2)for(let n=0;n<12;n++)rect(n*31%120,n*17%35,1,1,'#fff',q)})};
settings=function(){state='settings';panel('<h2>'+icon('gear')+'游戏设置</h2><div class="sound-console">'+['music','sfx'].map((k,i)=>'<div class="audio-channel"><span>'+icon('sound')+(i?'游戏音效':'背景音乐')+'</span><button data-volume-step="'+k+':-0.1" aria-label="降低'+(i?'音效':'音乐')+'">−</button><input aria-label="'+(i?'音效音量':'音乐音量')+'" type="range" min="0" max="100" value="'+Math.round(data[k]*100)+'" data-volume="'+k+'"><output id="'+(i?'sv':'mv')+'">'+Math.round(data[k]*100)+'%</output><button data-volume-step="'+k+':0.1" aria-label="提高音量">+</button></div>').join('')+'</div><h3 class="section-label">画面分辨率</h3><div class="resolution-grid">'+resolutions.map(r=>'<button data-resolution="'+r+'" class="'+(r===data.resolution?'selected':'')+'">'+(r==='auto'?'自动适配':r.replace('x',' × '))+'</button>').join('')+'</div><small id="renderSize"></small><p class="control-note">点击 / 空格振翅 · P / Esc 暂停<br>进度自动保存在此浏览器</p>'+action('home','返回主菜单'),'settings-panel');resizeGame()};
const oldCollection=collection;collection=function(){oldCollection();$('.panel').classList.add('skins-panel');};
const originalSound=sound;sound=function(s){if(s==='medal'){[659,784,988,1319,1568].forEach((f,i)=>setTimeout(()=>tone(f,.25,data.sfx*.12,'triangle'),i*95))}else originalSound(s)};
const baseShowMenu=showMenu;showMenu=function(){baseShowMenu();freshMedals=[];navigation.length=0};
function syncTools(){
 $('#sound').innerHTML=icon(data.music>0?'note':'noteOff');
 $('#sound').setAttribute('aria-pressed',String(data.music>0));
 $('#sound').setAttribute('aria-label',data.music>0?'关闭背景音乐':'开启背景音乐');
 $('#fullscreen').innerHTML=icon('full');$('#pause').innerHTML=icon('pause')
}
syncTools();
$('#menu').innerHTML='<div class="logo-plaque"><div class="logo-wings"><i></i>'+icon('bird')+'<i></i></div><h1>飞翔的小鸟</h1><span class="logo-subtitle">SKY WING</span></div><div class="bird-space"><canvas id="menuBird" width="120" height="80"></canvas></div><div class="menu-controls"><div class="record-pill">'+icon('record')+'<span>最高纪录</span><b id="menuBest">'+data.best+'</b></div>'+action('start','开始游戏','play','primary')+'<div class="menu-row">'+action('skins','小鸟外观','bird')+action('scenes','场景选择','scene')+action('records','最高纪录','record')+action('settings','游戏设置','gear')+'</div>'+action('medals','奖牌收藏馆','trophy','museum-entry')+'<span class="scene-link" hidden></span></div>';
// Decorative pixels enrich the existing world without touching its simulation.
const oldBackground=background;background=function(){oldBackground();for(let i=-1;i<Math.ceil(viewW/110)+1;i++){let x=i*110-scroll*.38%110;
 if(data.scene===5){for(let k=0;k<8;k++)rect(x+k*5,500-k*5,66-k*9,5,k%2?'#d9ad68':'#e6bd7b');rect(x+80,468,5,45,'#61835a');rect(x+71,478,20,5,'#61835a')}
 else if(data.scene===4){rect(x+22,450,6,69,'#737e89');for(let k=0;k<5;k++){rect(x+7+k*2,442+k*10,38-k*4,8,'#638b8f');rect(x+7+k*2,442+k*10,30-k*4,3,'#f5ffff')}}
 else if(data.scene===3){rect(x+18,410,9,110,'#616b45');for(let k=0;k<4;k++){rect(x-5+k*4,398+k*16,55-k*6,25,'#3d785a');rect(x+k*4,398+k*16,24,4,'#8cba71')}rect(x+63,508,10,6,'#d48162');rect(x+65,514,5,6,'#f6dfaf')}
 else {rect(x+12,471,33,2,'#dee9c7');rect(x+62,491,9,2,'#e7dcac');if(data.scene===1)for(let k=0;k<3;k++)rect(x+27+k*4,370-k%2*3,2,1,'#6b6877')}
 for(let k=0;k<3;k++){rect(x+k*29,534,2,4,scenes[data.scene][2]);rect(x+7+k*29,548,3,2,'#a28051')}
 }};
const oldPipe=pipe;pipe=function(x,y,h,cap){oldPipe(x,y,h,cap);for(let j=28;j<h-22;j+=46){rect(x+7,y+j,3,7,'#e6f6a868');rect(x+28,y+j+5,8,2,'#304f352f')}if(data.scene===4){let yy=cap?y+h-21:y;rect(x-2,yy,52,3,'#f2ffff');rect(x+2,yy+3,3,4,'#d4edf0')}if(data.scene===3)for(let j=31;j<h-20;j+=55){rect(x+37,y+j,6,3,'#4c873d');rect(x+33,y+j+3,4,3,'#9cc65d')}};
const oldBird=drawBird;drawBird=function(ctx,x,y,scale,index,frame,angle){oldBird(ctx,x,y,scale,index,frame,angle);ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.rotate(angle||0);rect(6*scale,-4*scale,scale,scale,'#ffffff',ctx);rect(2*scale,3*scale,2*scale,scale,'#f2ad77',ctx);rect(-5*scale,-5*scale,2*scale,scale,'#fff6c5',ctx);ctx.restore()};
pause=function(){if(state!=='playing'&&state!=='ready')return;window.resumeState=state;state='paused';panel('<h2>'+icon('pause')+'游戏暂停</h2><div class="pause-emblem">'+icon('bird')+'</div><div class="result-actions">'+action('resume','继续飞行','play','primary')+action('home','返回主菜单','home')+action('medals','奖牌收藏馆','trophy')+'</div>','pause-panel')};
document.addEventListener('input',syncTools);

const navigation=[];
function records(){
 state='records';panel('<h2>'+icon('record')+'最高纪录</h2><div class="stat">历史最高分<b>'+data.best+'</b></div><div class="stat">累计飞行<b>'+data.plays+'</b></div><div class="stat">外观收藏<b>'+data.unlocked.length+' / 10</b></div><div class="stat">奖牌收藏<b>'+Object.keys(data.medals).length+' / 6</b></div>'+action('medals','查看收藏','trophy'),'records-panel');
}
function displayView(view){
 if(view==='menu')showMenu();
 else if(view==='over'){state='over';renderResults()}
 else if(view==='paused'){state=window.resumeState;pause()}
 else ({skins:collection,scenes:sceneMenu,settings,records,medals:museum}[view]||showMenu)();
}
function closeView(){const parent=state==='over'?'menu':navigation.pop()||'menu';displayView(parent)}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 audio();sound('click');
 const a=b.dataset.action;
 if(a==='start'){if(typeof modeMenu==='function'&&state!=='over'){navigation.push(state);modeMenu()}else{navigation.length=0;prepare()}b.blur()}
 else if(a==='resume'){state=window.resumeState;$('#modal').hidden=true;$('#ready').hidden=state!=='ready';navigation.length=0;b.blur()}
 else if(a==='home')showMenu();
 else if(a==='close')closeView();
 else if(['skins','scenes','settings','records','medals'].includes(a)){navigation.push(state);displayView(a)}
 else if(b.dataset.skin!==undefined){
  const i=Number(b.dataset.skin);
  if(data.unlocked.includes(i)){data.skin=i;save();collection()}else toast('历史最高分达到 '+req[i]+' 即可解锁');
 }
 else if(b.dataset.scene!==undefined){data.scene=Number(b.dataset.scene);save();sceneMenu()}
 else if(b.dataset.resolution){data.resolution=b.dataset.resolution;save();settings()}
 else if(b.dataset.volumeStep){const [k,n]=b.dataset.volumeStep.split(':');data[k]=Math.round(Math.max(0,Math.min(1,data[k]+Number(n)))*10)/10;save();settings()}
 syncTools();
});
$('#bestHud').textContent='BEST\n'+data.best;
