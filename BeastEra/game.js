/* Beast Era exploration. Seed terrain is immutable; adventure changes persist separately. */
(() => {
  'use strict';
  const TILE = 16, HEIGHT_PX = 16, MAX_HEIGHT = 100, GRAVITY = 24, JUMP_SPEED = 7.8, LIMIT = 1e9 - 2048;
  const MAP_LIMIT = 1e9, MAP_MIN_SPAN = 16, MAP_MAX_SPAN = 4096;
  const MAP_COLORS = ['#527d7a','#b7ad78','#78965e','#496c43','#8b9182','#d9e7e6','#526f61','#615453','#72934b','#3f786a','#a4b79c'];
  const BIOME_NAMES = ['湖泊','浅滩沙地','林间草地','葱郁森林','岩石山地','雪原','沼泽','火山岩地','竹林','红树林','高山草甸'];
  const GROUND_COLORS = [
    ['#527d7a','#547f7c','#4e7877','#56817b'],['#b7ad78','#b2aa74','#b9b17e','#afa773'],
    ['#78965e','#7c985f','#77945d','#7b965c'],['#627f50','#668452','#648150','#688653'],
    ['#7f8b73','#859079','#7b876f','#818d74'],['#d9e7e6','#d1e1e2','#e0ebea','#d5e4e5'],
    ['#526f61','#577564','#4e6b5e','#597263'],['#615453','#665755','#5d504f','#685a56'],
    ['#72934b','#799b50','#6c8c47','#829d58'],['#3f786a','#467e70','#3c7166','#4a8170'],
    ['#a4b79c','#abbda4','#9caf96','#b0c1a6']
  ];
  // Presentation-only values. Terrain, collision and saved state remain untouched.
  const BIOME_LIGHT = ['#b8e0d1','#f4deb0','#e7dca2','#c2d59a','#d6d8bd','#f0f7ed','#b8d9ab','#e2b78f','#d5e6a3','#b2d8cb','#e5eddf'];
  const MAX_TRAILS=24, MAX_SPARKS=48;
  let active = null, generation = 0;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  function sound(method,...args) {
    // Sound is optional: browser policy, a failed module or an unavailable device
    // must never interrupt movement, combat, loading or saving.
    try {const result=window.BeastAudio?.[method]?.(...args);result?.catch?.(()=>{});}catch{/* Continue silently. */}
  }
  function syncAudio(game,force=false) {
    if(game.destroyed||!window.BeastAudio)return;
    const paused=game.mode!=='play'||!game.ready;
    if(force||game.audioPaused!==paused){sound('setPaused',paused);game.audioPaused=paused;}
    if(paused)return;
    if(!force&&game.time<(game.audioNext||0))return;
    game.audioNext=game.time+.1;
    const p=game.state.player;
    sound('updateGame',{biome:game.world.tile(p.x,p.y),walking:!!game.walking,mounted:game.state.mounted,player:{x:p.x,y:p.y},animals:(game.animals||[]).slice(0,50)});
  }
  function installMotionPreference(game) {
    const media=window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const apply=()=>{game.reducedMotion=!!media?.matches;game.root.classList.toggle('be-reduced-motion',game.reducedMotion);};
    apply();if(media?.addEventListener)listen(game,media,'change',apply);
  }
  const finitePosition = p => p && typeof p.x === 'number' && typeof p.y === 'number' && Number.isFinite(p.x) && Number.isFinite(p.y) && Math.abs(p.x) <= LIMIT && Math.abs(p.y) <= LIMIT;
  const icon = type => {
    const paths = {
      pause: '<path d="M5 3h5v18H5zm9 0h5v18h-5z"/>',
      map: '<path d="M2 5l6-3 8 3 6-3v17l-6 3-8-3-6 3zm3 2v11l2-1V6zm5-1v11l4 2V8zm7 2v11l2-1V7z"/>',
      fullscreen: '<path d="M2 2h8v3H5v5H2zm12 0h8v8h-3V5h-5zM2 14h3v5h5v3H2zm17 0h3v8h-8v-3h5z"/>',
      restore: '<path d="M7 2h3v8H2V7h5zm7 0h3v5h5v3h-8zM2 14h8v8H7v-5H2zm12 0h8v3h-5v5h-3z"/>',
      bag: '<path d="M8 2h8v3h3v3h2v14H3V8h2V5h3zm2 3v2h4V5zM6 10v9h12v-9zm2 4h8v2H8z"/>',
      up: '<path d="M11 4h2v3h3v3h3v3h-5v7h-4v-7H5v-3h3V7h3z"/>',
      right: '<path d="M20 11v2h-3v3h-3v3h-3v-5H4v-4h7V5h3v3h3v3z"/>',
      down: '<path d="M11 20h2v-3h3v-3h3v-3h-5V4h-4v7H5v3h3v3h3z"/>',
      left: '<path d="M4 11v2h3v3h3v3h3v-5h7v-4h-7V5h-3v3H7v3z"/>',
      use: '<path d="M5 3h10v3h4v6h-6V9H9v4H6v4H3v-5h3V8h3V6H5zM16 15h3v3h3v3h-6z"/>',
      jump: '<path d="M10 2h4v3h3v3h3v3h-6v6h-4v-6H4V8h3V5h3zM3 20h18v3H3z"/>',
      fist: '<path d="M5 5h3V3h3v2h2V3h3v3h3v3h2v8l-5 5H8l-5-7V9h3l2 4h2V7H5z"/>',
      mount: '<path d="M4 9h12V6h4v3h2v6h-5v5h-3v-5H8v5H5v-7H2V8h2zm14-1h1v2h-1zM7 4h5v4H7z"/>',
      close: '<path d="M5 3h3v3h3v3h2V6h3V3h3v5h-3v3h-3v2h3v3h3v5h-3v-3h-3v-3h-2v3H8v3H5v-5h3v-3h3v-2H8V8H5z"/>'
    };
    return '<svg viewBox="0 0 24 24" aria-hidden="true">' + paths[type] + '</svg>';
  };
  function hash(x, y, salt = 0) {
    let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ salt;
    n = Math.imul(n ^ n >>> 13, 1274126177);
    return (n ^ n >>> 16) >>> 0;
  }
  function createRoot(official = false) {
    const root = document.createElement('section');
    root.id = 'gameRoot'; root.tabIndex = -1;
    root.setAttribute('aria-label', '巨兽纪元：俯视探索世界');
    root.innerHTML = `
      <canvas class="be-game-canvas" aria-label="探索地图，WASD 或方向键移动，鼠标左键攻击动物，E 骑乘，B 背包，Esc 暂停。触屏使用摇杆和拳头按钮"></canvas>
      <div class="be-game-controls">
        <header class="be-world-info"><span class="be-world-overline">巨兽纪元 · 探索</span><strong class="be-world-name"></strong><span class="be-world-seed"></span></header>
        <div class="be-top-actions" role="group" aria-label="游戏菜单">${official === true ? `<button type="button" class="be-icon-button be-map-button" aria-label="打开世界地图" title="世界地图 · M">${icon('map')}</button>` : ''}<button type="button" class="be-icon-button be-fullscreen-button" aria-label="进入全屏" aria-pressed="false" title="进入全屏">${icon('fullscreen')}</button><button type="button" class="be-icon-button be-pause-button" aria-label="暂停游戏" title="暂停 · Esc">${icon('pause')}</button></div>
        <div class="be-location"><span class="be-location-mark">✦</span><span class="be-biome">林间草地</span><span class="be-coordinates">X 0 · Y 0 · Z 0</span></div>
        <div class="be-player-health" role="meter" aria-label="玩家生命" aria-valuemin="0" aria-valuemax="20" aria-valuenow="20"><span class="be-health-heart" aria-hidden="true">♥</span><div class="be-health-track"><i class="be-health-fill"></i></div><span class="be-health-value">20 / 20</span></div>
        <div class="be-game-tip" aria-live="polite">靠近小巨兽，开始同行</div>
        <button type="button" class="be-joystick" aria-label="移动摇杆：拖动控制方向，也可使用方向键或 WASD" title="拖动摇杆移动 · WASD / 方向键">
          <span class="be-joystick-base" aria-hidden="true"></span><span class="be-joystick-thumb" aria-hidden="true"></span>
        </button>
        <div class="be-action-cluster" role="group" aria-label="触屏动作">
        <button type="button" class="be-use-action" aria-label="采集或使用手持物品" title="采集 / 使用">${icon('use')}</button>
        <button type="button" class="be-attack-button" aria-label="攻击附近物体或动物，按住一秒回收工作台或木板" aria-pressed="false" title="攻击 · 按住回收方块">${icon('fist')}</button>
        <button type="button" class="be-jump-action" aria-label="跳跃" title="跳跃">${icon('jump')}</button>
        <button type="button" class="be-mount-button" aria-label="骑乘小巨兽" title="骑乘 / 下骑">${icon('mount')}</button>
        </div>
        <div class="be-hotbar-wrap"><span class="be-selected-item-name" aria-live="polite" hidden></span><div class="be-hotbar" role="group" aria-label="快捷栏，9 个物品格"></div><button type="button" class="be-backpack-button" aria-label="打开背包，27 个额外物品格" title="背包 · B">${icon('bag')}<kbd>B</kbd></button></div>
        <p class="be-keyboard-hint">W A S D 移动 <i>·</i> 鼠标左键攻击 <i>·</i> E 骑乘 <i>·</i> F 采集 / 使用 <i>·</i> 空格 跳跃 <i>·</i> B 背包</p>
      </div>
      <div class="be-loading" role="status" aria-live="polite"><div class="be-loading-card"><span class="be-world-overline">BEAST ERA</span><canvas width="80" height="56" class="be-loading-beast" aria-hidden="true"></canvas><h2>踏入新世界</h2><p>正在唤醒附近的山林…</p><div class="be-load-track"><i></i></div><small>同一种子，同一片天地</small></div></div>
      <div class="be-modal-layer" hidden></div>`;
    if(official === true)root.classList.add('be-official');
    document.body.appendChild(root); document.body.classList.add('beast-playing');
    return root;
  }
  function findPassable(world, x, y, max = 35) {
    const ix = Math.floor(x), iy = Math.floor(y);
    if (positionSafe(world,{x:ix+.5,y:iy+.5})) return { x: ix + .5, y: iy + .5 };
    for (let r = 1; r <= max; r++) for (let k = -r; k <= r; k++) {
      const options = [[ix+k,iy-r],[ix+k,iy+r],[ix-r,iy+k],[ix+r,iy+k]];
      for (const [a,b] of options) if (Math.abs(a)<LIMIT && Math.abs(b)<LIMIT && world.isPassable(a,b)) return {x:a+.5,y:b+.5};
    }
    return null;
  }
  function positionSafe(world, p) {
    const r=.18; return finitePosition(p) && world.isPassable(p.x-r,p.y-r) && world.isPassable(p.x+r,p.y-r) && world.isPassable(p.x-r,p.y+r) && world.isPassable(p.x+r,p.y+r);
  }
  function worldVersionForState(seed, saved) {
    if (saved && saved.version !== undefined && saved.version !== 1) {
      throw Error('此存档版本暂不受支持，请更新游戏后再试；原存档未修改。');
    }
    // The terrain generator is part of the save. Missing generation metadata
    // means the original world, never permission to regenerate an old journey.
    if (saved && saved.version === 1 && String(saved.seed) === seed) {
      if(saved.combat&&saved.combat.version!==undefined&&saved.combat.version!==1)throw Error('此存档的战斗版本暂不受支持，请更新游戏后再试；原存档未修改。');
      if(saved.equipmentVersion!==undefined&&saved.equipmentVersion!==1)throw Error('此存档的装备版本暂不受支持；原存档未修改。');
      const version = saved.worldVersion === undefined ? 1 : saved.worldVersion;
      if (version === 1 || version === 2 || version === 3) return version;
      throw Error('此存档的地图版本暂不受支持，请更新游戏后再试；原存档未修改。');
    }
    return window.BeastWorld.VERSION;
  }
  const EQUIPMENT_SLOTS = ['helmet','armor','leggings','boots','backpack','shield'];
  const EQUIPMENT_LABELS = {helmet:'头盔',armor:'护甲',leggings:'护腿',boots:'靴子',backpack:'背包',shield:'盾牌'};
  const ITEMS = Object.freeze({
    cloth_hat:{name:'旅行布帽',slot:'helmet'},cloth_tunic:{name:'亚麻上衣',slot:'armor'},
    cloth_leggings:{name:'束带布裤',slot:'leggings'},cloth_boots:{name:'皮边布靴',slot:'boots'},
    travel_pack:{name:'旅行背包',slot:'backpack'},wood_shield:{name:'木圆盾',slot:'shield'}
  });
  const copyItem = item => item == null ? null : JSON.parse(JSON.stringify(item));
  const itemInfo = item => ITEMS[typeof item === 'string' ? item : item?.id] || window.BeastCrafting?.ITEMS[typeof item === 'string' ? item : item?.id];
  const itemName = item => itemInfo(item)?.name || (typeof item?.name==='string' ? item.name.slice(0,60) : '物品');
  function startingEquipment() {
    return {helmet:{id:'cloth_hat'},armor:{id:'cloth_tunic'},leggings:{id:'cloth_leggings'},boots:{id:'cloth_boots'},backpack:{id:'travel_pack'},shield:null};
  }
  function restoreItems(saved) {
    if(saved?.equipmentVersion!==undefined&&saved.equipmentVersion!==1)throw Error('此存档的装备版本暂不受支持；原存档未修改。');
    if(saved?.inventory!==undefined&&!Array.isArray(saved.inventory))throw Error('存档物品栏无法读取；原存档未修改。');
    if(saved?.inventory?.length>36)throw Error('存档物品栏超出支持范围；原存档未修改。');
    const inventory=Array.from({length:36},(_,i)=>copyItem(saved?.inventory?.[i]));
    let equipment=startingEquipment();
    if(saved?.equipmentVersion===1){
      if(!saved.equipment||typeof saved.equipment!=='object')throw Error('存档装备无法读取；原存档未修改。');
      if(Object.keys(saved.equipment).some(slot=>!EQUIPMENT_SLOTS.includes(slot)&&saved.equipment[slot]!=null))throw Error('存档包含暂不支持的装备栏；原存档未修改。');
      equipment={};
      for(const slot of EQUIPMENT_SLOTS){
        const item=saved.equipment[slot]??null;
        if(item!==null&&itemInfo(item)?.slot!==slot)throw Error('存档包含暂不支持的装备；原存档未修改。');
        equipment[slot]=copyItem(item);
      }
    }
    // Legacy items are retained verbatim. Never trim overflow when a pack is absent.
    return {inventory,equipment,equipmentVersion:1};
  }
  const inventoryCapacity = state => state.equipment.backpack ? 36 : 9;
  function changeEquipment(game,slot,index=null) {
    if(game.mode!=='backpack'||!game.ready||game.destroyed||game.saving||!EQUIPMENT_SLOTS.includes(slot))return false;
    const {inventory,equipment}=game.state;
    const incoming=index===null?null:inventory[index];
    if(index!==null&&(!Number.isInteger(index)||index<0||index>=36||!incoming||itemInfo(incoming)?.slot!==slot))return false;
    const current=equipment[slot];
    if(!incoming&&!current)return false;
    let destination=index;
    const capacity=slot==='backpack'&&!incoming?9:inventoryCapacity(game.state);
    if(slot==='backpack'&&!incoming&&inventory.slice(9).some(item=>item!==null))return '请先清空额外背包格。';
    if(index===null){destination=inventory.slice(0,capacity).findIndex(item=>item===null);if(destination<0)return '物品栏已满。';}
    equipment[slot]=incoming;inventory[destination]=current;
    sound('event','equip');return true;
  }
  const elevation = point => Number.isFinite(point?.z) ? point.z : 0;
  const feet = (x,y) => [[x-.18,y-.18],[x+.18,y-.18],[x-.18,y+.18],[x+.18,y+.18]];
  function supportAt(adventure,x,y,maxZ=MAX_HEIGHT) {
    return Math.max(...feet(x,y).map(([a,b])=>window.BeastAdventure.supportHeight(adventure,a,b,maxZ+1e-7)));
  }
  function stablePoint(world,adventure,p) {
    const z=elevation(p);
    return finitePosition(p)&&Number.isInteger(z)&&z>=0&&z<=MAX_HEIGHT&&supportAt(adventure,p.x,p.y,z)===z&&feet(p.x,p.y).every(([x,y])=>window.BeastAdventure.passable(world,adventure,x,y,false,false,z));
  }
  function findAdventureGround(world,adventure,x,y,max=35) {
    const ix=Math.floor(x),iy=Math.floor(y);
    for(let r=0;r<=max;r++)for(let k=-r;k<=r;k++)for(const [a,b] of [[ix+k,iy-r],[ix+k,iy+r],[ix-r,iy+k],[ix+r,iy+k]]){
      const q={x:a+.5,y:b+.5};if(stablePoint(world,adventure,q))return q;
    }
    return null;
  }
  function savedPoint(game,p,fallback) {
    if(game.state.adventure.aboard)return {x:p.x,y:p.y,z:0};
    if(!game.jump&&Number.isInteger(elevation(p))&&supportAt(game.state.adventure,p.x,p.y,elevation(p))===elevation(p)&&feet(p.x,p.y).every(([x,y])=>!window.BeastAdventure.solidAt(game.state.adventure,x,y,elevation(p))))return {x:p.x,y:p.y,z:elevation(p)};
    const q={x:p.x,y:p.y,z:supportAt(game.state.adventure,p.x,p.y,elevation(p))};
    if(stablePoint(game.world,game.state.adventure,q))return q;
    if(fallback&&stablePoint(game.world,game.state.adventure,fallback))return {x:fallback.x,y:fallback.y,z:elevation(fallback)};
    const land=findAdventureGround(game.world,game.state.adventure,p.x,p.y,35)||findAdventureGround(game.world,game.state.adventure,0,0,100);
    return {x:land?.x??.5,y:land?.y??.5,z:0};
  }
  const altitudeReach = (p,q,tolerance=1.05) => Math.abs(elevation(p)-elevation(q))<=tolerance;
  const objectReach = (p,e) => Math.hypot(e.x-p.x,e.y-p.y)<2.4&&altitudeReach(p,e);
  function restore(world, seed, saved) {
    const savedVersion = saved?.worldVersion === undefined ? 1 : saved.worldVersion;
    const matching = saved && saved.version === 1 && savedVersion === world.version && String(saved.seed) === seed;
    const valid = matching && finitePosition(saved.player) && finitePosition(saved.beast);
    const origin = findPassable(world, 0, 0, 100);
    if (!origin) throw Error('未能找到可行走的出生地点，请重新进入。');
    const adventure=window.BeastAdventure.restore(matching?saved.adventure:null);
    if(matching)for(const point of [saved.player,saved.beast])if(point&&point.z!==undefined&&(!Number.isInteger(point.z)||point.z<0||point.z>MAX_HEIGHT))throw Error('高度存档无效；原记录未修改。');
    const safe=p=>stablePoint(world,adventure,{...p,z:elevation(p)});
    if(valid)for(const point of [saved.player,saved.beast])if(elevation(point)>0&&!safe(point))throw Error('高度位置缺少支撑或被阻挡；原记录未修改。');
    const player = valid ? (safe(saved.player) ? {...saved.player} : findAdventureGround(world,adventure,saved.player.x,saved.player.y) || findAdventureGround(world,adventure,origin.x,origin.y,100) || origin) : origin;
    let beast = valid ? (safe(saved.beast) ? {...saved.beast} : findAdventureGround(world,adventure,saved.beast.x,saved.beast.y) || {...player}) : findPassable(world,player.x+2,player.y+1) || {...player};
    if(elevation(player)===0&&saved?.player?.z===undefined)delete player.z;
    if(elevation(beast)===0&&saved?.beast?.z===undefined)delete beast.z;
    const mounted = !!(valid && saved.mounted === true);
    if (mounted) beast = {...player};
    return {version:1,worldVersion:world.version,seed,player,beast,mounted,selected:valid && Number.isInteger(saved.selected) ? clamp(saved.selected,0,8) : 0, ...restoreItems(matching?saved:null),combat:valid?saved.combat:undefined,adventure,craftingVersion:matching?saved.craftingVersion:undefined,pendingStarterAxe:matching?saved.pendingStarterAxe:undefined};
  }
  function serializedPoint(game,p,fallback){const q=savedPoint(game,p,fallback);if(q.z===0)delete q.z;return q;}
  const snapshot = game => ({version:1,worldVersion:game.world.version,seed:game.seed,player:serializedPoint(game,game.state.player,game.jump?.player||game.stablePlayer),beast:game.state.mounted?serializedPoint(game,game.state.player,game.jump?.player||game.stablePlayer):serializedPoint(game,game.state.beast,game.stableBeast),mounted:game.state.mounted,selected:game.state.selected,inventory:game.state.inventory.map(copyItem),equipmentVersion:1,equipment:JSON.parse(JSON.stringify(game.state.equipment)),combat:game.combat?.snapshot(),adventure:copyItem(game.state.adventure),craftingVersion:game.state.craftingVersion,pendingStarterAxe:game.state.pendingStarterAxe});
  function listen(game, target, event, callback, opts) {
    target.addEventListener(event,callback,opts); game.disposers.push(()=>target.removeEventListener(event,callback,opts));
  }
  function resize(game) {
    const box = game.root.getBoundingClientRect();
    const width = Math.max(1,box.width), height = Math.max(1,box.height);
    const scale = width < 480 ? 2 : width < 1000 ? 2.5 : 3;
    game.width = Math.ceil(width/scale); game.height = Math.ceil(height/scale);
    game.canvas.width = game.width; game.canvas.height = game.height;
    game.ctx.imageSmoothingEnabled = false;
  }
  function clearMovement(game) {
    cancelItemHold(game);closeItemDetails(game,false);cancelObjectHold(game);game.keys.clear(); resetJoystick(game); cancelTargeting(game);game.canvasTouch=null;game.hoveredAnimal=null;
  }
  function resetJoystick(game) {
    const input=game.joystickInput,node=game.joystickNode;
    if(!input)return;
    const pointerId=input.pointerId;
    input.pointerId=null;input.x=0;input.y=0;
    if(!node)return;
    node.classList.remove('is-held');
    node.style.setProperty('--be-stick-x','0px');node.style.setProperty('--be-stick-y','0px');
    // Clear ownership first: releasing capture may synchronously report its loss.
    try{if(pointerId!==null&&node.hasPointerCapture?.(pointerId))node.releasePointerCapture(pointerId);}catch{/* The pointer may already have ended. */}
  }
  function updateJoystick(game,event) {
    const input=game.joystickInput;
    if(!input||input.pointerId!==event.pointerId)return;
    if(game.mode!=='play'||!game.ready||game.destroyed){resetJoystick(game);return;}
    event.preventDefault();
    const node=game.joystickNode,box=node.getBoundingClientRect();
    const dx=event.clientX-box.left-box.width/2,dy=event.clientY-box.top-box.height/2;
    const distance=Math.hypot(dx,dy),travel=Math.min(box.width,box.height)*.27;
    if(!Number.isFinite(distance)||travel<=0){resetJoystick(game);return;}
    const reach=Math.min(distance,travel),amount=Math.max(0,(reach/travel-.14)/.86);
    input.x=distance?dx/distance*amount:0;input.y=distance?dy/distance*amount:0;
    node.style.setProperty('--be-stick-x',`${distance?dx/distance*reach:0}px`);
    node.style.setProperty('--be-stick-y',`${distance?dy/distance*reach:0}px`);
  }
  function installJoystick(game) {
    const node=game.joystickNode=game.root.querySelector('.be-joystick');
    listen(game,node,'pointerdown',event=>{
      event.preventDefault();
      if(event.pointerType==='mouse')return;
      if(game.mode!=='play'||!game.ready||game.destroyed||game.joystickInput.pointerId!==null||event.button!==0)return;
      setInputMode(game,'touch');
      game.joystickInput.pointerId=event.pointerId;node.classList.add('is-held');
      try{node.setPointerCapture?.(event.pointerId);}catch{/* Window listeners still handle release if capture is unavailable. */}
      updateJoystick(game,event);
    });
    // Window handlers also cover dragging/releasing outside the base without capture.
    listen(game,window,'pointermove',event=>updateJoystick(game,event));
    const release=event=>{if(game.joystickInput.pointerId===event.pointerId)resetJoystick(game);};
    listen(game,window,'pointerup',release);listen(game,window,'pointercancel',release);
    listen(game,node,'lostpointercapture',release);
  }
  // Controls follow device capability and the actual pointer, never viewport width.
  // Keyboard input remains available in both modes for tablets with a keyboard.
  function setInputMode(game,mode) {
    if(mode!=='touch'&&mode!=='mouse')return;
    if(game.inputMode!==mode){cancelObjectHold(game);resetJoystick(game);cancelTargeting(game);game.canvasTouch=null;}
    game.inputMode=mode;game.root.classList.toggle('be-input-touch',mode==='touch');game.root.classList.toggle('be-input-mouse',mode==='mouse');
    for(const selector of ['.be-joystick','.be-action-cluster','.be-attack-button','.be-mount-button','.be-use-action','.be-jump-action'])game.root.querySelector(selector).hidden=mode!=='touch';
  }
  function initialInputMode() {
    return window.matchMedia?.('(hover: hover) and (pointer: fine)').matches?'mouse':window.matchMedia?.('(pointer: coarse)').matches?'touch':'mouse';
  }
  function cancelTargeting(game) {
    game.targeting=false;
    game.attackButton?.classList.remove('is-targeting');game.attackButton?.setAttribute('aria-pressed','false');
  }
  function combatMessage(game,text) {game.combatTip=text;game.combatTipUntil=game.time+2.3;refreshHud(game);}
  function eligibleAnimals(game) {
    if(!game.combat||game.mode!=='play'||!game.ready||game.destroyed||game.combat.dead)return [];
    return (game.animals||[]).filter(animal=>animal.health>0&&altitudeReach(game.state.player,animal)&&game.combat.inRange(animal,game.state.player));
  }
  function attackAnimal(game,animal) {
    if(!game.combat||game.mode!=='play'||!game.ready||game.destroyed||game.combat.dead||!animal||!altitudeReach(game.state.player,animal))return false;
    const held=game.state.inventory[game.state.selected],usable=window.BeastCrafting.isAxe(held)&&!window.BeastCrafting?.durability(held)?.broken;
    const result=game.combat.attack(animal.id,game.state.player,usable?2:0);
    if(result.ok){
      game.animalHealthUntil=game.animalHealthUntil||new Map();
      for(const [id,until] of game.animalHealthUntil)if(until<=game.time)game.animalHealthUntil.delete(id);
      game.animalHealthUntil.set(animal.id,game.time+5);
      if(usable){game.state.inventory[game.state.selected]=window.BeastCrafting.wear(held,1);refreshHotbar(game);}
      const p=game.state.player;game.facing=animal.x<p.x?-1:1;
      game.swing={x:animal.x,y:animal.y,until:game.time+.32};
      sound('event','punch');sound('event','hit',{animal,speciesId:animal.speciesId||animal.species?.id,x:animal.x,y:animal.y,distance:Math.hypot(animal.x-p.x,animal.y-p.y),pan:clamp((animal.x-p.x)/8,-1,1),killed:result.killed});
      burst(game,animal.x,animal.y,false);
      game.damageEffects=(game.damageEffects||[]).filter(effect=>effect.until>game.time).slice(-11);
      game.damageEffects.push({x:animal.x,y:animal.y,value:result.damage,until:game.time+.7});
      combatMessage(game,result.killed?'动物已倒下 · 没有掉落物':'命中 −'+result.damage+' · 留意动物的反应');
    }else if(result.reason==='cooldown')combatMessage(game,'挥拳需要片刻间隔');
    else if(result.reason==='capacity')combatMessage(game,'附近战斗记录已满，请稍后再试');
    else combatMessage(game,'目标不在攻击范围内，或被地形挡住');
    return result.ok;
  }
  function punchAction(game) {
    if(game.mode!=='play'||!game.ready||game.destroyed||game.combat?.dead)return;
    if(game.targeting){cancelTargeting(game);combatMessage(game,'已取消选择目标');return;}
    const object=nearestAttackObject(game);if(object){attackObject(game,object);return;}
    const targets=eligibleAnimals(game);
    if(targets.length===1){attackAnimal(game,targets[0]);return;}
    if(!targets.length)return;
    game.targeting=true;game.attackButton?.classList.add('is-targeting');game.attackButton?.setAttribute('aria-pressed','true');
    combatMessage(game,'点选高亮动物 · 再点攻击或空地取消');
  }
  function screenPoint(game,event) {
    const box=game.canvas.getBoundingClientRect();
    if(!box.width||!box.height||!Number.isFinite(event.clientX)||!Number.isFinite(event.clientY))return null;
    return {x:(event.clientX-box.left)*game.width/box.width,y:(event.clientY-box.top)*game.height/box.height};
  }
  function animalSize(animal) {
    const shape=animal.species?.shape;
    const tall=['deer','horse','goat','camel','wader'].includes(shape),small=['butterfly','beetle','frog','scorpion','fish'].includes(shape);
    return {width:small?11:shape==='crocodile'?22:17,height:tall?35:small?13:24};
  }
  function animalAtPointer(game,event) {
    const point=screenPoint(game,event);if(!point||!game.camera)return null;
    // Match drawing order, choosing the frontmost visible silhouette on overlap.
    return [...(game.animals||[])].sort((a,b)=>b.y-a.y).find(animal=>{
      if(animal.health<=0)return false;
      const x=animal.x*TILE-game.camera.x,y=animal.y*TILE-game.camera.y,size=animalSize(animal);
      return point.x>=x-size.width&&point.x<=x+size.width&&point.y>=y-size.height&&point.y<=y+5;
    })||null;
  }
  function installCombatInput(game) {
    setInputMode(game,initialInputMode());
    const pointerMode=event=>{if(event.pointerType==='mouse')setInputMode(game,'mouse');else if(event.pointerType==='touch'||event.pointerType==='pen')setInputMode(game,'touch');};
    listen(game,game.root,'pointerdown',pointerMode,{capture:true});
    listen(game,window,'pointermove',event=>{
      if(event.pointerType!=='mouse')return;setInputMode(game,'mouse');
      game.hoveredAnimal=game.mode==='play'&&event.target===game.canvas?animalAtPointer(game,event)?.id:null;
    });
    game.attackButton=game.root.querySelector('.be-attack-button');
    game.attackButton.onclick=event=>{if(!event||event.detail===0)punchAction(game);};
    listen(game,game.attackButton,'pointerdown',event=>{
      if(event.button!==0||game.mode!=='play'||!game.ready||game.destroyed||game.combat?.dead)return;
      event.preventDefault();const object=nearestAttackObject(game);
      if(object&&(object.kind==='workbench'||object.kind==='plank'))startObjectHold(game,object,event.pointerId,false);
      else punchAction(game);
    });
    listen(game,window,'pointerup',event=>finishObjectHold(game,event));
    listen(game,window,'pointercancel',event=>{if(game.objectHold?.pointerId===event.pointerId)cancelObjectHold(game);});
    listen(game,game.canvas,'pointerdown',event=>{
      pointerMode(event);
      if(event.button!==0||game.mode!=='play'||!game.ready||game.destroyed)return;
      event.preventDefault();
      if(event.pointerType==='mouse'){
        cancelTargeting(game);const object=attackObjectAtPointer(game,event);
        if(object&&(object.kind==='workbench'||object.kind==='plank'))startObjectHold(game,object,event.pointerId,true);
        else if(object)attackObject(game,object);
        else attackAnimal(game,animalAtPointer(game,event));
      }
      else if(!game.canvasTouch)game.canvasTouch={id:event.pointerId,x:event.clientX,y:event.clientY};
    });
    listen(game,game.canvas,'pointerup',event=>{
      const touch=game.canvasTouch;if(!touch||touch.id!==event.pointerId)return;game.canvasTouch=null;
      if(Math.hypot(touch.x-event.clientX,touch.y-event.clientY)>12)return;
      if(openWorkbenchAtPointer(game,event)){cancelTargeting(game);return;}
      if(!game.targeting)return;
      event.preventDefault();const animal=animalAtPointer(game,event);cancelTargeting(game);
      if(animal)attackAnimal(game,animal);else combatMessage(game,'已取消选择目标');
    });
    listen(game,game.canvas,'pointercancel',()=>{game.canvasTouch=null;cancelTargeting(game);});
  }
  // Hand-drawn 16px sprites: item identity, not just equipment-slot silhouettes.
  const ITEM_ART = Object.freeze({
    cloth_hat:{colors:{o:'#192b29',a:'#5e8978',b:'#91bea0',c:'#355c53',d:'#d4ad62'},rows:[
      '................','................','.....oooooo.....','....oabbbbbo....',
      '...oabbbbaaao...','...oabbaaaaao...','...oaaaaaaaco...', '...oddddddddo...',
      '..ooddddddddoo..','.oaaaaaaaaaaaaco','.oacccccccccccco','..oooooooooooo..',
      '................','................','................','................']},
    cloth_tunic:{colors:{o:'#272b29',a:'#c6b787',b:'#eee1ad',c:'#928058',d:'#76563b'},rows:[
      '................','....ooo..ooo....','...obboooabbo...','..obbbboobbbbo..',
      '.obbbbbbbbbbbbo.','.obbbabbbbabbbo.','.oooaabbbbaaooo.','....aabbbbaa....',
      '....oabbbbao....','....oddddddo....','....oddbdddo....','....oabbbbao....',
      '....oabbaaco....','....oaaaaaco....','....oooooooo....','................']},
    cloth_leggings:{colors:{o:'#202b30',a:'#64768d',b:'#a1b4c5',c:'#3d4f67',d:'#bb8d50'},rows:[
      '................','...oooooooooo...','...oddddddddo...','...odddbddddo...',
      '...oabbaaaaco...','...oabbaaaaco...','...oabaoaaaco...','...oabaooaaco...',
      '...oabaooaaco...','...oabaooaaco...','...oabaooaaco...','...oabaooaaco...',
      '...oacaooacco...','...oacaooacco...','...oooo..oooo...','................']},
    cloth_boots:{colors:{o:'#25251f',a:'#996742',b:'#d29a61',c:'#60432f',d:'#dfc38a'},rows:[
      '................','..ooooo..ooooo..','..odddo..odddo..','..obaao..obaao..',
      '..obaco..obaco..','..obaco..obaco..','..obaco..obaco..','..obaco..obaco..',
      '..obaaao.obaaao.','..obbbbboobbbbbo','..oaaaaaooaaaaao','..occcccooccccco',
      '..oooooo.oooooo.','................','................','................']},
    travel_pack:{colors:{o:'#282d25',a:'#ac7843',b:'#d6a660',c:'#745031',d:'#e7d59a',e:'#565d38'},rows:[
      '.....oooooo.....','.....oddddo.....','...oooooooooo...','..oabbbbbbbaao..',
      '..oabbbbbbbaao..','..oaaaaaaaacco..','..oooodddooooo..','.oeoaadddaacoeo.',
      '.oeoaaaaaaacoeo.','.oeoaooooaacoeo.','.oeoobbbboacoeo.','.oeoobddboacoeo.',
      '.oeoaaaaaaacoeo.','..oaccccccccco..','...oooooooooo...','................']},
    wood_shield:{colors:{o:'#232d30',a:'#aa713f',b:'#d3a464',c:'#74472d',d:'#849aa0',e:'#dce1c5'},rows:[
      '.....oooooo.....','...ooddddddoo...','..oddaabcaaddo..','.odababcabcabdo.',
      '.odababcabcabdo.','odababcabcabcado','odababcddcabcado','odababdeedabcado',
      'odababdeedabcado','odababcddcabcado','odababcabcabcado','.odababcabcabdo.',
      '.odababcabcabdo.','..oddaabcaaddo..','...ooddddddoo...','.....oooooo.....']}
  });
  function itemIcon(item) {
    const id=typeof item==='string'?item:item?.id,art=Object.hasOwn(ITEM_ART,id)?ITEM_ART[id]:null;
    if(!art)return window.BeastCrafting?.icon?.(item)||'<span aria-hidden="true">◆</span>';
    let pixels='';
    art.rows.forEach((row,y)=>{
      for(let x=0;x<row.length;){
        const color=row[x];let end=x+1;while(end<row.length&&row[end]===color)end++;
        if(art.colors[color])pixels+='<rect x="'+x+'" y="'+y+'" width="'+(end-x)+'" height="1" fill="'+art.colors[color]+'"/>';
        x=end;
      }
    });
    return '<svg class="be-item-art" data-item-art="'+id+'" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">'+pixels+'</svg>';
  }
  function equipmentIcon(slot) {
    // An empty slot is intentionally muted and outlined, never an owned item.
    const shapes={helmet:'M4 14V8l4-5h8l4 5v6H4zm-2 1h20v3H2z',armor:'M7 3h3v3h4V3h3l5 5-3 4-2-2v12H7V10l-2 2-3-4z',leggings:'M5 3h14v7l-2 12h-5V11h-1v11H6z',boots:'M4 3h6v12h3v6H2v-6h2zm10 0h6v12h3v6H13v-6h1z',backpack:'M8 2h8v3h3v3h2v14H3V8h2V5h3zm2 3v2h4V5zM7 12v7h10v-7z',shield:'M3 3h18v11l-3 5-6 4-6-4-3-5zm8 3v13h2V6z'};
    return '<svg class="be-empty-equipment" viewBox="0 0 24 24" aria-hidden="true"><path d="'+shapes[slot]+'"/></svg>';
  }
  function refreshSelectedItemName(game) {
    const label=game.root.querySelector('.be-selected-item-name'),item=game.state.inventory[game.state.selected];
    if(label){label.textContent=item?itemName(item):'';label.hidden=!item;}
  }
  function itemDetails(item) {
    if(!item)return [];
    const info=itemInfo(item),rows=[itemName(item)],durability=window.BeastCrafting?.durability(item);
    if(Number.isFinite(info?.damageBonus)&&info.damageBonus>0)rows.push('攻击 +'+info.damageBonus);
    if(durability)rows.push('耐久 '+durability.current+' / '+durability.max);
    const names={tree:'树木',rock:'岩石',wood:'木材',workbench:'工作台'};
    if(Array.isArray(info?.minable)&&info.minable.length)rows.push('可挖掘：'+info.minable.map(id=>names[id]||'未知资源').join('、'));
    return rows;
  }
  function cancelItemHold(game) {
    if(game.itemHold){clearTimeout(game.itemHold.timer);game.itemHold=null;}
  }
  function closeItemDetails(game,restoreFocus=true) {
    const detail=game.itemDetails;if(!detail)return;
    game.itemDetails=null;detail.layer.remove();
    if(restoreFocus&&detail.anchor?.isConnected)detail.anchor.focus({preventScroll:true});
  }
  function showItemDetails(game,item,anchor) {
    const rows=itemDetails(item);if(!rows.length)return;
    clearMovement(game);
    const layer=document.createElement('div');layer.className='be-item-inspector';
    const panel=document.createElement('section');panel.className='be-item-inspector-panel';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label',rows[0]);
    const close=document.createElement('button');close.type='button';close.className='be-panel-close be-icon-button';close.setAttribute('aria-label','关闭物品详情');close.innerHTML=icon('close');close.onclick=()=>closeItemDetails(game);
    panel.appendChild(close);
    rows.forEach((text,index)=>{const row=document.createElement(index?'p':'h3');row.textContent=text;panel.appendChild(row);});
    layer.appendChild(panel);game.root.appendChild(layer);game.itemDetails={layer,anchor,close};
    layer.onclick=event=>{if(event.target===layer){event.stopPropagation();closeItemDetails(game);}};
    close.focus({preventScroll:true});
  }
  function installItemInspection(game) {
    const buttonFor=target=>target?.closest?.('.be-slot[data-slot], .be-equipment-slot[data-equipment]');
    const itemFor=button=>button.dataset.equipment?game.state.equipment[button.dataset.equipment]:game.state.inventory[Number(button.dataset.slot)];
    listen(game,game.root,'pointerdown',event=>{
      cancelItemHold(game);game.itemClickBlocked=null;
      const button=buttonFor(event.target);
      if(!button||button.disabled||game.destroyed||!game.ready||!['play','backpack'].includes(game.mode)||game.itemDetails||event.button!==0||!itemFor(button))return;
      const hold={button,id:event.pointerId,x:event.clientX,y:event.clientY,mode:game.mode};game.itemHold=hold;
      hold.timer=setTimeout(()=>{
        if(game.itemHold!==hold||game.destroyed||game.mode!==hold.mode||!button.isConnected)return;
        game.itemClickBlocked=button;showItemDetails(game,itemFor(button),button);
      },500);
    });
    listen(game,window,'pointermove',event=>{
      const hold=game.itemHold;
      if(hold&&hold.id===event.pointerId&&Math.hypot(event.clientX-hold.x,event.clientY-hold.y)>10){game.itemClickBlocked=hold.button;cancelItemHold(game);}
    });
    listen(game,window,'pointerup',event=>{if(game.itemHold?.id===event.pointerId)cancelItemHold(game);});
    listen(game,window,'pointercancel',event=>{if(game.itemHold?.id===event.pointerId){game.itemClickBlocked=game.itemHold.button;cancelItemHold(game);}});
    listen(game,game.root,'click',event=>{
      if(game.itemClickBlocked&&buttonFor(event.target)===game.itemClickBlocked){event.preventDefault();event.stopImmediatePropagation();game.itemClickBlocked=null;}
    },{capture:true});
    listen(game,game.root,'keydown',event=>{
      const button=buttonFor(event.target);
      if(button&&event.key==='F2'&&itemFor(button)){event.preventDefault();event.stopPropagation();showItemDetails(game,itemFor(button),button);}
    });
    listen(game,window,'resize',()=>{cancelItemHold(game);closeItemDetails(game);});
  }
  function getSlot(index, selected, hotbar, item=null) {
    const slot = document.createElement('button');
    slot.type='button'; slot.className='be-slot' + (selected ? ' is-selected':'');
    slot.dataset.slot=index; slot.setAttribute('aria-label',`${hotbar?'快捷栏':'背包'}第 ${hotbar?index+1:index-8} 格，${item?itemName(item):'空'}`);
    slot.title=item?itemName(item):'空';const itemDurability=window.BeastCrafting?.durability(item);if(itemDurability)slot.title+=' · 耐久 '+itemDurability.current+'/'+itemDurability.max;if(itemInfo(item)?.damageBonus)slot.title+=' · 攻击 +'+itemInfo(item).damageBonus;
    const durability=window.BeastCrafting?.durability(item);
    slot.innerHTML=(hotbar?`<small aria-hidden="true">${index+1}</small>`:'')+(item?itemIcon(item):'')+(item?.count>1?'<span class="be-item-count">'+item.count+'</span>':'')+(durability?'<span class="be-item-durability '+(durability.low?'is-low':'')+'"><i style="width:'+durability.ratio*100+'%"></i></span>':'');
    if(hotbar)slot.setAttribute('aria-pressed',String(selected));
    return slot;
  }
  function drawEquipmentPreview(game) {
    const canvas=game.modal.querySelector('.be-character-preview'),c=canvas?.getContext?.('2d');
    if(!c)return;
    c.imageSmoothingEnabled=false;c.clearRect(0,0,64,96);
    c.save();c.scale(3,3);player(c,11,28,1,0,false,false,{equipment:game.state.equipment,heldItem:game.state.inventory[game.state.selected],reducedMotion:true});c.restore();
  }
  function refreshInventory(game,focusSelector) {
    const perform=(slot,index=null)=>{
      const item=index===null?game.state.equipment[slot]:game.state.inventory[index];
      const result=changeEquipment(game,slot,index);
      game.modal.querySelector('.be-panel-error').textContent=typeof result==='string'?result:'';
      if(result===true){
        refreshInventory(game,index===null?'[data-equipment="'+slot+'"]':'[data-slot="'+index+'"]');
        game.modal.querySelector('.be-item-detail').textContent=(index===null?'已卸下 · ':'已装备 · ')+itemName(item);
      }
    };
    for(const slot of EQUIPMENT_SLOTS){
      const button=game.modal.querySelector('[data-equipment="'+slot+'"]'),item=game.state.equipment[slot];
      const d=window.BeastCrafting?.durability(item);button.innerHTML=(item?itemIcon(item):equipmentIcon(slot))+'<span></span><small></small>'+(d?'<div class="be-item-durability '+(d.low?'is-low':'')+'"><i style="width:'+d.ratio*100+'%"></i></div>':'');button.title=d?itemName(item)+' · 耐久 '+d.current+'/'+d.max:EQUIPMENT_LABELS[slot];
      button.querySelector('span').textContent=EQUIPMENT_LABELS[slot];button.querySelector('small').textContent=item?itemName(item):'空';
      button.classList.toggle('is-empty',!item);button.setAttribute('aria-label',EQUIPMENT_LABELS[slot]+'，'+(item?itemName(item)+'，卸下':'空'));button.onclick=()=>perform(slot);
    }
    const capacity=inventoryCapacity(game.state),grid=game.modal.querySelector('.be-backpack-grid');grid.replaceChildren();
    for(let i=0;i<36;i++){
      const item=game.state.inventory[i],button=getSlot(i,false,i<9,item),info=itemInfo(item);
      button.disabled=i>=capacity&&!item;button.classList.toggle('is-unavailable',i>=capacity&&!item);
      if(info?.slot){button.setAttribute('aria-label',button.getAttribute('aria-label')+'，装备');button.onclick=()=>perform(info.slot,i);}
      else button.onclick=()=>{if(i<9)selectSlot(game,i);game.craftPanel?.selectItem(i);game.modal.querySelector('.be-item-detail').textContent=item?itemName(item):'';};
      grid.appendChild(button);
    }
    game.modal.querySelector('.be-inventory-count').textContent=game.state.inventory.filter(item=>item!==null).length+' / '+capacity;
    const hotbar=game.root.querySelector('.be-hotbar');hotbar.replaceChildren();
    for(let i=0;i<9;i++){const button=getSlot(i,i===game.state.selected,true,game.state.inventory[i]);button.onclick=()=>selectSlot(game,i);hotbar.appendChild(button);}
    refreshSelectedItemName(game);drawEquipmentPreview(game);if(focusSelector)game.modal.querySelector(focusSelector)?.focus({preventScroll:true});
  }
  function selectSlot(game,index) {
    if(game.state.selected!==index)sound('event','equip');
    game.state.selected=index;
    refreshSelectedItemName(game);
    game.root.querySelectorAll('.be-hotbar .be-slot').forEach((slot,i)=>{slot.classList.toggle('is-selected',i===index);slot.setAttribute('aria-pressed',String(i===index));});
  }
  function refreshHud(game) {
    const p=game.state.player, b=game.state.beast, near=Math.hypot(p.x-b.x,p.y-b.y)<=3&&altitudeReach(p,b,.2)&&!game.jump;
    game.mount.disabled=!near&&!game.state.mounted;
    game.mount.classList.toggle('is-riding',game.state.mounted);
    game.mount.title=game.state.mounted?'下骑':'骑乘';
    game.mount.setAttribute('aria-label',game.state.mounted?'从小巨兽背上下骑':near?'骑乘小巨兽':'靠近小巨兽后可骑乘');
    const biomeId=game.world.tile(p.x,p.y),biome = BIOME_NAMES[biomeId] || '未知之地';
    game.root.style.setProperty('--be-biome-light',BIOME_LIGHT[biomeId]||BIOME_LIGHT[2]);
    game.root.querySelector('.be-biome').textContent=biome;
    game.root.querySelector('.be-coordinates').textContent=`X ${Math.floor(p.x)} · Y ${Math.floor(p.y)} · Z ${Math.floor(elevation(p)+1e-6)}`;
    const tip=game.root.querySelector('.be-game-tip');
    tip.textContent=game.targeting?'点选高亮动物 · 再点攻击或空地取消':game.combatTipUntil>game.time?game.combatTip:game.state.mounted?'与小巨兽一起，去更远的地方':near?'小巨兽就在身旁 · 可以骑乘':'小巨兽正在跟随你';
    if(game.combat){
      const hp=game.combat.playerHealth,max=game.combat.maxHealth,meter=game.root.querySelector('.be-player-health');
      meter.setAttribute('aria-valuenow',String(hp));meter.setAttribute('aria-valuemax',String(max));meter.setAttribute('aria-valuetext',hp+' / '+max);
      meter.classList.toggle('is-low',hp<=max*.3);meter.classList.toggle('is-hurt',game.combat.playerHurt>0);
      game.root.querySelector('.be-health-fill').style.width=(hp/max*100)+'%';game.root.querySelector('.be-health-value').textContent=hp+' / '+max;
      game.attackButton?.classList.toggle('is-cooling',game.combat.attackCooldown>0);
    }
  }
  function closeModal(game) {
    if(game.saving||game.mode==='death')return;
    stopMapRender(game);game.mapView=null;game.craftPanel?.destroy();game.craftPanel=null;
    game.modal.hidden=true; game.modal.replaceChildren(); game.mode='play';
    game.controls.inert=false; game.root.classList.remove('be-is-paused');clearMovement(game);
    syncAudio(game,true);sound('event','close');
    game.root.focus({preventScroll:true}); game.lastTime=performance.now();
  }
  function showModal(game,mode) {
    if(!game.ready||game.destroyed||game.saving||game.mode==='death')return;
    stopMapRender(game);game.mapView=null;
    clearMovement(game);game.mode=mode;game.controls.inert=true;game.root.classList.add('be-is-paused');
    syncAudio(game,true);sound('event','open');
    const backpack=mode==='backpack';
    game.modal.innerHTML=`<section class="be-panel ${backpack?'be-backpack-panel':''}" role="dialog" aria-modal="true" aria-labelledby="be-panel-title" tabindex="-1"><button class="be-panel-close be-icon-button" type="button" aria-label="${backpack?'关闭背包':'继续游戏'}">${icon('close')}</button><span class="be-panel-eyebrow">${backpack?'TRAVELLER’S PACK':'A MOMENT OF REST'}</span><h2 id="be-panel-title">${backpack?'旅人的背包':'旅途暂歇'}</h2>${backpack?'<div class="be-equipment-layout"><div class="be-equipment-left"><button type="button" class="be-equipment-slot" data-equipment="helmet"></button><button type="button" class="be-equipment-slot" data-equipment="armor"></button><button type="button" class="be-equipment-slot" data-equipment="leggings"></button><button type="button" class="be-equipment-slot" data-equipment="boots"></button></div><div class="be-character-frame"><canvas class="be-character-preview" width="64" height="96" aria-label="当前角色外观"></canvas></div><div class="be-equipment-right"><button type="button" class="be-equipment-slot" data-equipment="backpack"></button><button type="button" class="be-equipment-slot" data-equipment="shield"></button></div></div><p class="be-item-detail" aria-live="polite"></p><div class="be-inventory-heading"><span>物品栏</span><span class="be-inventory-count"></span></div><div class="be-backpack-grid" role="group" aria-label="物品栏，9 个快捷格与 27 个背包格"></div><button type="button" class="be-panel-action be-resume">继续探索</button>':'<p class="be-panel-description">山林会在这里等你。</p><div class="be-pause-beast" aria-hidden="true">✦</div><button type="button" class="be-panel-action be-resume">继续游戏</button><button type="button" class="be-panel-action be-save-exit">保存并退出</button><p class="be-save-note">当前位置、生命、动物战斗状态与骑乘状态将同步到云端，并保留本机副本。<br>离开前请保存，直接关闭或刷新会丢失未保存进度。</p>'}<p class="be-panel-error" role="alert"></p></section>`;
    game.modal.hidden=false;
    game.modal.querySelector('.be-panel-close').onclick=()=>closeModal(game);
    game.modal.querySelector('.be-resume').onclick=()=>closeModal(game);
    if(backpack){refreshInventory(game);const panel=document.createElement('div');panel.className='be-crafting-host';game.modal.querySelector('.be-backpack-grid').after(panel);game.craftPanel=window.BeastCrafting?.mountPanel({container:panel,state:game.state,capacity:()=>inventoryCapacity(game.state),station:game.craftStation||'personal',itemIcon,onSelect:index=>{if(index<9)selectSlot(game,index);},onChange:()=>refreshInventory(game)});game.craftStation=null;}
    else game.modal.querySelector('.be-save-exit').onclick=()=>saveAndExit(game);
    game.modal.querySelector('.be-resume').focus({preventScroll:true});
  }
  function showDeath(game) {
    if(!game.ready||game.destroyed||game.mode==='death')return;
    stopMapRender(game);game.mapView=null;clearMovement(game);game.mode='death';game.controls.inert=true;game.root.classList.add('be-is-paused');
    syncAudio(game,true);sound('event','death');
    game.modal.innerHTML='<section class="be-panel be-death-panel" role="dialog" aria-modal="true" aria-labelledby="be-panel-title" tabindex="-1"><span class="be-panel-eyebrow">REST & RETURN</span><h2 id="be-panel-title">暂时倒下了</h2><p class="be-panel-description">小巨兽守在你的身旁。<br>确认后，回到安全出生地并恢复全部生命。</p><button type="button" class="be-panel-action be-recover">回到出生地</button><button type="button" class="be-panel-action be-save-exit">保存并退出</button><p class="be-save-note">地图、行囊与存档都会保留。<br>所有动物已暂停，准备好后再继续。</p><p class="be-panel-error" role="alert"></p></section>';
    game.modal.hidden=false;game.modal.querySelector('.be-recover').onclick=()=>recoverPlayer(game);game.modal.querySelector('.be-save-exit').onclick=()=>saveAndExit(game);
    game.modal.querySelector('.be-recover').focus({preventScroll:true});refreshHud(game);
  }
  function recoverPlayer(game) {
    if(game.mode!=='death'||game.saving||game.destroyed)return;
    const origin=findAdventureGround(game.world,game.state.adventure,0,0,100);
    if(!origin){game.modal.querySelector('.be-panel-error').textContent='未能找到安全出生地，存档未修改。请保存并退出后重试。';return;}
    game.state.player={...origin};game.state.beast=game.state.mounted?{...origin}:findAdventureGround(game.world,game.state.adventure,origin.x+2,origin.y+1,15)||{...origin};
    game.state.adventure.aboard=null;game.jump=null;game.combat.revive();game.animals=[];game.damageEffects=[];game.sparks=[];game.trails=[];game.swing=null;game.combatTip='已恢复生命 · 小心探索山林';game.combatTipUntil=game.time+3;
    game.mode='pause';closeModal(game);refreshHud(game);
    sound('event','revive');
  }
  function fullscreenActive() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement);
  }
  function syncFullscreen(game) {
    if(game.destroyed)return;
    const button=game.root.querySelector('.be-fullscreen-button'), on=fullscreenActive();
    button.innerHTML=icon(on?'restore':'fullscreen');
    button.setAttribute('aria-pressed',String(on));
    button.setAttribute('aria-label',on?'退出全屏':'进入全屏');button.title=on?'退出全屏':'进入全屏';
  }
  function fullscreenNotice(game,text) {
    if(!game.ready||game.destroyed||game.saving||game.mode==='death')return;
    stopMapRender(game);game.mapView=null;clearMovement(game);
    game.mode='notice';game.controls.inert=true;game.root.classList.add('be-is-paused');
    syncAudio(game,true);
    game.modal.innerHTML='<section class="be-panel" role="dialog" aria-modal="true" aria-labelledby="be-panel-title" tabindex="-1"><button class="be-panel-close be-icon-button" type="button" aria-label="关闭提示">'+icon('close')+'</button><span class="be-panel-eyebrow">FULLSCREEN</span><h2 id="be-panel-title">全屏提示</h2><p class="be-panel-description be-fullscreen-message"></p><button type="button" class="be-panel-action be-resume">继续游戏</button></section>';
    game.modal.querySelector('.be-fullscreen-message').textContent=text;game.modal.hidden=false;
    game.modal.querySelector('.be-panel-close').onclick=()=>closeModal(game);
    const resume=game.modal.querySelector('.be-resume');resume.onclick=()=>closeModal(game);resume.focus({preventScroll:true});
  }
  async function toggleFullscreen(game) {
    if(game.destroyed||game.fullscreenBusy||!game.ready||game.mode==='death')return;
    const root=document.documentElement,enter=root?.requestFullscreen||root?.webkitRequestFullscreen,leave=document.exitFullscreen||document.webkitExitFullscreen;
    if(!fullscreenActive()&&!enter){
      fullscreenNotice(game,'当前浏览器不支持网页全屏。iPhone 的 Safari 可尝试通过“分享 → 添加到主屏幕”打开；这不是浏览器原生全屏。');return;
    }
    if(fullscreenActive()&&!leave){fullscreenNotice(game,'请使用浏览器的全屏控制退出全屏。');return;}
    game.fullscreenBusy=true;const button=game.root.querySelector('.be-fullscreen-button');button.disabled=true;
    try{if(fullscreenActive())await leave.call(document);else await enter.call(root);}
    catch{fullscreenNotice(game,'浏览器未允许全屏，请在支持全屏的浏览器中直接打开此链接后再试。');}
    finally{game.fullscreenBusy=false;if(!game.destroyed){button.disabled=false;syncFullscreen(game);resize(game);}}
  }
  // Sampling resolution is bounded independently of the world span. Distant
  // reads use world.tile(), which never allocates an out-of-radius chunk.
  function mapViewport(view,width,height) {
    width=Number.isFinite(width)?Math.max(1,width):1;height=Number.isFinite(height)?Math.max(1,height):1;
    const span=clamp(Number.isFinite(view.span)?view.span:256,MAP_MIN_SPAN,MAP_MAX_SPAN),longest=Math.max(width,height);
    // Integer spans keep the +/- 1e9 edges exact even on narrow screens.
    const across=Math.max(1,Math.round(span*width/longest)),down=Math.max(1,Math.round(span*height/longest));
    const x=clamp(Number.isFinite(view.x)?view.x:0,-MAP_LIMIT+across/2,MAP_LIMIT-across/2);
    const y=clamp(Number.isFinite(view.y)?view.y:0,-MAP_LIMIT+down/2,MAP_LIMIT-down/2);
    return {x,y,span,across,down,left:x-across/2,top:y-down/2};
  }
  function mapGrid(view,width,height,dragging=false) {
    width=Number.isFinite(width)?Math.max(1,width):1;height=Number.isFinite(height)?Math.max(1,height):1;
    const bounds=mapViewport(view,width,height),cap=dragging?48:384;
    // At close zoom visit every integer tile intersecting the viewport, including
    // both partial edge tiles. Never sample tile centers on a fractional grid.
    const detail=!dragging&&bounds.span<=128;
    const startX=Math.floor(bounds.left),startY=Math.floor(bounds.top);
    const cols=detail?Math.ceil(bounds.left+bounds.across)-startX:Math.max(1,Math.min(cap,Math.ceil(width/1.5),Math.ceil(bounds.across)));
    const rows=detail?Math.ceil(bounds.top+bounds.down)-startY:Math.max(1,Math.min(cap,Math.ceil(height/1.5),Math.ceil(bounds.down)));
    return {...bounds,cols,rows,count:cols*rows,detail,startX,startY};
  }
  // Four stratified samples represent an area's coverage, rather than one
  // arbitrary center tile. Mixed pixels retain narrow shoreline/biome evidence.
  function mapAreaColor(world,bounds,col,row,harvested) {
    let red=0,green=0,blue=0;
    for(const oy of [.25,.75])for(const ox of [.25,.75]){
      const x=clamp(Math.floor(bounds.left+(col+ox)*bounds.across/bounds.cols),-MAP_LIMIT,MAP_LIMIT-1);
      const y=clamp(Math.floor(bounds.top+(row+oy)*bounds.down/bounds.rows),-MAP_LIMIT,MAP_LIMIT-1);
      const sample=world.sample?world.sample(x,y):{type:world.tile(x,y)};
      const color=parseInt(MAP_COLORS[sample.type].slice(1),16);
      // Actual seeded ground variants and sampled vegetation/rocks contribute
      // coverage shading. These are surface marks, never invented elevation.
      const decoration=window.BeastAdventure.isTree(sample)&&harvested?.has(x+','+y)?0:sample.decoration;
      const shade=decoration===1?.62:decoration===2?.78:decoration===3?1.2:decoration===5?.80:decoration===4?1.08:1;
      const variant=Number.isInteger(sample.variant)?[-8,-3,3,8][sample.variant]:0;
      red+=clamp((color>>>16)*shade+variant,0,255);
      green+=clamp(((color>>>8)&255)*shade+variant,0,255);
      blue+=clamp((color&255)*shade+variant,0,255);
    }
    return 'rgb('+Math.round(red/4)+','+Math.round(green/4)+','+Math.round(blue/4)+')';
  }
  function stopMapRender(game) {
    if(game.mapFrame)cancelAnimationFrame(game.mapFrame);
    game.mapFrame=0;game.mapRevision=(game.mapRevision||0)+1;
  }
  function mapMarker(ctx,point,bounds,width,height,color,label,offset) {
    if(point.x<bounds.left||point.x>bounds.left+bounds.across||point.y<bounds.top||point.y>bounds.top+bounds.down)return;
    const x=(point.x-bounds.left)/bounds.across*width,y=(point.y-bounds.top)/bounds.down*height;
    ctx.fillStyle='#142b21';ctx.fillRect(Math.round(x)-5,Math.round(y)-5,10,10);
    ctx.fillStyle=color;ctx.fillRect(Math.round(x)-3,Math.round(y)-3,6,6);
    ctx.font='12px BeastPixel, monospace';ctx.textBaseline='middle';ctx.lineWidth=3;ctx.strokeStyle='#183428';
    const tx=clamp(x+9,4,width-42),ty=clamp(y+offset,9,height-9);
    ctx.strokeText(label,tx,ty);ctx.fillText(label,tx,ty);
  }
  function renderMap(game,dragging=false) {
    if(game.destroyed||game.mode!=='map'||!game.mapView)return;
    stopMapRender(game);const revision=game.mapRevision,canvas=game.modal.querySelector('.be-map-canvas'),box=canvas.getBoundingClientRect();
    const width=Math.max(1,Math.min(960,Math.round(box.width||640))),height=Math.max(1,Math.min(640,Math.round(box.height||360)));
    const finalBounds=mapGrid(game.mapView,width,height,dragging);
    let bounds=finalBounds.detail||dragging?finalBounds:mapGrid(game.mapView,width,height,true);
    Object.assign(game.mapView,{x:bounds.x,y:bounds.y,span:bounds.span});
    const buffer=document.createElement('canvas');buffer.width=width;buffer.height=height;
    const ctx=buffer.getContext('2d',{alpha:false}),display=canvas.getContext('2d',{alpha:false});
    if(!ctx||!display){game.modal.querySelector('.be-map-status').textContent='当前浏览器无法显示地图。';return;}
    ctx.imageSmoothingEnabled=false;ctx.fillStyle='#183428';ctx.fillRect(0,0,width,height);
    const status=game.modal.querySelector('.be-map-status');status.textContent='正在按种子绘制地形…';
    game.modal.querySelector('.be-map-scale').textContent='视野 '+Math.round(finalBounds.across)+' × '+Math.round(finalBounds.down)+' 格 · '+(finalBounds.detail?'逐格精绘 · 正在绘制':dragging?'拖动预览':'区域聚合 · 正在细化地表 / 植被');
    game.modal.querySelector('[data-map-zoom="in"]').disabled=bounds.span<=MAP_MIN_SPAN;
    game.modal.querySelector('[data-map-zoom="out"]').disabled=bounds.span>=MAP_MAX_SPAN;
    let cell=0,object=0;
    const objects=[],sx=width/bounds.across/TILE,sy=height/bounds.down/TILE;
    const harvested=new Set(game.state.adventure?.trees||[]);
    const detailGame={ctx,world:{tile:(x,y)=>game.world.tile(clamp(x,-MAP_LIMIT,MAP_LIMIT-1),clamp(y,-MAP_LIMIT,MAP_LIMIT-1))},salt:game.salt};
    const atTile=(x,y,paint)=>{
      ctx.save();ctx.translate((x-bounds.left)*width/bounds.across,(y-bounds.top)*height/bounds.down);ctx.scale(sx,sy);paint();ctx.restore();
    };
    const draw=()=>{
      if(game.destroyed||game.mode!=='map'||revision!==game.mapRevision)return;
      const began=performance.now();let batch=0;
      while(cell<bounds.count&&batch<(bounds.detail?128:256)){
        const col=cell%bounds.cols,row=Math.floor(cell/bounds.cols);
        const x=bounds.detail?bounds.startX+col:Math.floor(bounds.left+(col+.5)*bounds.across/bounds.cols);
        const y=bounds.detail?bounds.startY+row:Math.floor(bounds.top+(row+.5)*bounds.down/bounds.rows);
        if(bounds.detail){
          const raw=game.world.sample(x,y),sample=window.BeastAdventure.isTree(raw)&&harvested.has(x+','+y)?{...raw,decoration:0}:raw;
          atTile(x,y,()=>{
            ground(detailGame,sample.type,0,0,x,y,0,sample);
            // A subtle single-pixel tile edge makes individual blocks legible.
            ctx.globalAlpha=.14;ctx.fillStyle='#203a2c';ctx.fillRect(0,0,16,1);ctx.fillRect(0,0,1,16);ctx.globalAlpha=1;
            if(!window.BeastAdventure.isTree(sample)&&sample.decoration!==3)vegetation(ctx,0,0,sample.decoration,sample.type);
          });
          if(window.BeastAdventure.isTree(sample)||sample.decoration===3)objects.push({x,y,sample});
        }else{
          ctx.fillStyle=mapAreaColor(game.world,bounds,col,row,harvested);
          const x0=Math.floor(col*width/bounds.cols),y0=Math.floor(row*height/bounds.rows);
          ctx.fillRect(x0,y0,Math.ceil((col+1)*width/bounds.cols)-x0,Math.ceil((row+1)*height/bounds.rows)-y0);
        }
        cell++;batch++;if(performance.now()-began>=4)break;
      }
      if(!bounds.detail){
        if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
        display.imageSmoothingEnabled=false;display.drawImage(buffer,0,0);
        status.textContent='正在细化真实地形 · '+Math.floor(cell/bounds.count*100)+'%';
      }
      if(cell<bounds.count){game.mapFrame=requestAnimationFrame(draw);return;}
      if(bounds!==finalBounds){bounds=finalBounds;cell=0;game.mapFrame=requestAnimationFrame(draw);return;}
      // Paint tall sprites after ground, in world-row order, just like play.
      while(object<objects.length&&batch<256){
        const {x,y,sample}=objects[object++];
        atTile(x,y,()=>window.BeastAdventure.isTree(sample)?tree(ctx,8,13,hash(x,y,game.salt),1,sample.type):rock(ctx,8,11,hash(x,y,game.salt),sample.type));
        batch++;if(batch%16===0&&performance.now()-began>4)break;
      }
      if(object<objects.length){game.mapFrame=requestAnimationFrame(draw);return;}
      const columnTops=new Map();
      for(const entity of game.state.adventure?.entities||[]){const key=window.BeastAdventure.key(entity.x,entity.y),prior=columnTops.get(key);if(!prior||elevation(entity)+window.BeastAdventure.entityHeight(entity)>elevation(prior)+window.BeastAdventure.entityHeight(prior))columnTops.set(key,entity);}
      if(bounds.detail)for(const entity of columnTops.values()){
        if(!Number.isFinite(entity.x)||!Number.isFinite(entity.y)||entity.x<bounds.left||entity.x>=bounds.left+bounds.across||entity.y<bounds.top||entity.y>=bounds.top+bounds.down)continue;
        atTile(entity.x-.5,entity.y-.5,()=>{
          if(entity.kind==='boat'){
            const palette=woodPalette(entity.item);rect(ctx,1,5,14,7,palette.side);rect(ctx,3,4,10,9,palette.top);rect(ctx,5,6,6,5,'#5a4b35');rect(ctx,2,8,12,1,'#d4b87a');
          }else if(entity.kind==='workbench'){
            rect(ctx,3,5,2,9,'#604b34');rect(ctx,11,5,2,9,'#604b34');rect(ctx,1,3,14,5,'#b28d53');rect(ctx,2,3,12,1,'#dec087');
          }else if(entity.kind==='plank'){const palette=woodPalette(entity.item);rect(ctx,0,0,16,16,palette.top);for(const y of [4,9,14])rect(ctx,0,y,16,1,palette.dark);}
          if(entity.kind!=='boat'){ctx.font='5px monospace';ctx.textAlign='center';ctx.fillStyle='#21392c';ctx.fillText('Z'+(elevation(entity)+1),8,11);ctx.fillStyle='#fff1bb';ctx.fillText('Z'+(elevation(entity)+1),8,10);ctx.textAlign='start';}
        });
      }
      mapMarker(ctx,game.state.beast,bounds,width,height,'#e3b85d','巨兽',12);
      mapMarker(ctx,game.state.player,bounds,width,height,'#fff1bb','角色 Z'+Math.floor(elevation(game.state.player)),-12);
      canvas.width=width;canvas.height=height;display.imageSmoothingEnabled=false;display.drawImage(buffer,0,0);
      game.mapFrame=0;game.mapBounds=bounds;
      game.modal.querySelector('.be-map-scale').textContent='视野 '+Math.round(bounds.across)+' × '+Math.round(bounds.down)+' 格 · '+(bounds.detail?'逐格精绘 · 树木 / 岩石 / 水岸':'区域聚合 · 每像素单元约 '+Math.max(1,Math.round(bounds.across/bounds.cols*10)/10)+' × '+Math.max(1,Math.round(bounds.down/bounds.rows*10)/10)+' 格');
      status.textContent='中心 '+Math.round(bounds.x)+', '+Math.round(bounds.y)+' · '+(bounds.detail?'真实方块细览':dragging?'拖动预览，松开后精绘':'4 点区域采样 · 真实地表 / 植被 · 放大查看精确方块');
    };
    game.mapFrame=requestAnimationFrame(draw);
  }
  function panMap(game,dx,dy) {
    if(game.mode!=='map'||!game.mapView)return;
    const canvas=game.modal.querySelector('.be-map-canvas'),box=canvas.getBoundingClientRect();
    const b=mapViewport(game.mapView,box.width||640,box.height||360);
    game.mapView.x=b.x+dx*b.across*.3;game.mapView.y=b.y+dy*b.down*.3;renderMap(game);
  }
  function zoomMap(game,factor) {
    if(game.mode!=='map'||!game.mapView)return;
    game.mapView.span=clamp(game.mapView.span*factor,MAP_MIN_SPAN,MAP_MAX_SPAN);renderMap(game);
  }
  function showMap(game) {
    // This capability is supplied only by the account-ID allowlist in the app.
    // Never infer it from the account name, seed, save, or saved game state.
    if(game.official!==true||!game.ready||game.destroyed||game.saving||game.mode==='death')return;
    stopMapRender(game);clearMovement(game);game.mode='map';game.controls.inert=true;game.root.classList.add('be-is-paused');
    syncAudio(game,true);sound('event','open');
    game.mapView={x:game.state.player.x,y:game.state.player.y,span:64};
    game.modal.innerHTML='<section class="be-panel be-map-panel" role="dialog" aria-modal="true" aria-labelledby="be-panel-title" tabindex="-1"><button class="be-panel-close be-icon-button" type="button" aria-label="关闭世界地图">'+icon('close')+'</button><span class="be-panel-eyebrow">SEED ATLAS · OFFICIAL</span><h2 id="be-panel-title">世界地图</h2><p class="be-map-caption">俯视查看任意区域；建筑顶面标注高度 Z</p><div class="be-map-view"><canvas class="be-map-canvas" aria-label="按种子生成的地形地图，拖动平移，使用下方按钮缩放"></canvas><span class="be-map-north" aria-hidden="true">↑ 北</span></div><div class="be-map-readout"><span class="be-map-scale"></span><span class="be-map-status" role="status" aria-live="polite"></span></div><div class="be-map-legend" aria-label="地图图例"><span><i style="background:#527d7a"></i>湖泊</span><span><i style="background:#b7ad78"></i>沙地</span><span><i style="background:#78965e"></i>草地</span><span><i style="background:#496c43"></i>森林</span><span><i style="background:#8b9182"></i>岩地</span><span><i style="background:#d9e7e6"></i>雪原</span><span><i style="background:#526f61"></i>沼泽</span><span><i style="background:#615453"></i>火山</span><span><i style="background:#72934b"></i>竹林</span><span><i style="background:#3f786a"></i>红树林</span><span><i style="background:#a4b79c"></i>高山草甸</span><span><i style="background:#fff1bb"></i>角色</span><span><i style="background:#e3b85d"></i>巨兽</span></div><div class="be-map-tools"><div class="be-map-pan" role="group" aria-label="平移地图"><button type="button" data-map-pan="left" aria-label="地图向西平移">'+icon('left')+'</button><button type="button" data-map-pan="up" aria-label="地图向北平移">'+icon('up')+'</button><button type="button" data-map-pan="down" aria-label="地图向南平移">'+icon('down')+'</button><button type="button" data-map-pan="right" aria-label="地图向东平移">'+icon('right')+'</button></div><div class="be-map-zoom" role="group" aria-label="缩放地图"><button type="button" data-map-zoom="out" aria-label="缩小地图">−</button><button type="button" data-map-zoom="in" aria-label="放大地图">＋</button></div><button type="button" class="be-map-reset">回到角色</button></div><form class="be-map-jump" aria-label="按坐标定位地图"><label>X <input name="mapX" aria-label="地图 X 坐标" type="number" step="any" min="-1000000000" max="1000000000" required></label><label>Y <input name="mapY" aria-label="地图 Y 坐标" type="number" step="any" min="-1000000000" max="1000000000" required></label><button type="submit">定位</button></form><p class="be-map-note">可查看未探索地形，不移动角色。建筑显示每列最高方块，Z 为顶面高度（上限 100）。远景按屏幕像素聚合采样，不能显示每个方块；放大后逐格精绘。世界按需生成；安全坐标边界 ±10 亿格。</p></section>';
    game.modal.hidden=false;const close=game.modal.querySelector('.be-panel-close');close.onclick=()=>closeModal(game);
    game.modal.querySelectorAll('[data-map-pan]').forEach(button=>{button.onclick=()=>{const d={left:[-1,0],right:[1,0],up:[0,-1],down:[0,1]}[button.dataset.mapPan];panMap(game,...d);};});
    game.modal.querySelector('[data-map-zoom="in"]').onclick=()=>zoomMap(game,.5);
    game.modal.querySelector('[data-map-zoom="out"]').onclick=()=>zoomMap(game,2);
    game.modal.querySelector('.be-map-reset').onclick=()=>{Object.assign(game.mapView,{x:game.state.player.x,y:game.state.player.y,span:64});renderMap(game);};
    const form=game.modal.querySelector('.be-map-jump'),inputX=form.querySelector('[name="mapX"]'),inputY=form.querySelector('[name="mapY"]');
    inputX.value=Math.floor(game.state.player.x);inputY.value=Math.floor(game.state.player.y);
    form.onsubmit=e=>{e.preventDefault();const x=Number(inputX.value),y=Number(inputY.value);if(!inputX.value||!inputY.value||!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x)>MAP_LIMIT||Math.abs(y)>MAP_LIMIT)return;Object.assign(game.mapView,{x,y});renderMap(game);};
    const canvas=game.modal.querySelector('.be-map-canvas');let drag=null;
    canvas.onpointerdown=e=>{if(drag)return;e.preventDefault();canvas.setPointerCapture?.(e.pointerId);const box=canvas.getBoundingClientRect();drag={id:e.pointerId,x:e.clientX,y:e.clientY,view:{...game.mapView},width:box.width||640,height:box.height||360};canvas.classList.add('is-dragging');};
    canvas.onpointermove=e=>{if(!drag||drag.id!==e.pointerId)return;e.preventDefault();const b=mapViewport(drag.view,drag.width,drag.height);game.mapView.x=b.x-(e.clientX-drag.x)*b.across/drag.width;game.mapView.y=b.y-(e.clientY-drag.y)*b.down/drag.height;renderMap(game,true);};
    const endDrag=e=>{if(!drag||drag.id!==e.pointerId)return;drag=null;canvas.classList.remove('is-dragging');renderMap(game);};
    canvas.onpointerup=endDrag;canvas.onpointercancel=endDrag;canvas.onlostpointercapture=endDrag;
    renderMap(game);close.focus({preventScroll:true});
  }
  async function saveAndExit(game) {
    if(game.saving||game.destroyed)return;
    game.saving=true; const button=game.modal.querySelector('.be-save-exit');
    game.modal.querySelectorAll('button').forEach(b=>b.disabled=true);button.textContent='正在保存…';
    try {
      if(typeof game.onSaveExit!=='function')throw Error('保存接口暂不可用，请继续游戏后重试。');
      const ok=await game.onSaveExit(snapshot(game));
      if(ok!==true)throw Error('保存失败，游戏仍在暂停中。请检查网络连接后重试。');
      if(!game.destroyed)cleanup(game);
    } catch(error) {
      if(!game.destroyed){game.modal.querySelector('.be-panel-error').textContent=error?.message||'未能保存，请重试。';game.modal.querySelectorAll('button').forEach(b=>b.disabled=false);button.textContent='重试保存并退出';button.focus({preventScroll:true});}
    } finally {game.saving=false;}
  }
  function toggleMount(game) {
    if(game.mode!=='play'||!game.ready||game.combat?.dead||game.jump)return;
    if(game.state.adventure.aboard){adventureAction(game);return;}
    cancelTargeting(game);const s=game.state,from={...s.player},wasMounted=s.mounted;
    if(s.mounted){
      const opts=[[1.1,.5],[-1.1,.5],[0,1.2],[0,-1.2],[1,1],[-1,-1]];
      let spot=null;
      for(const [x,y] of opts){const p={x:s.beast.x+x,y:s.beast.y+y,z:elevation(s.beast)};if(canStand(game,p.x,p.y,p.z)&&supportAt(s.adventure,p.x,p.y,p.z)===p.z){spot=p;break;}}
      if(!spot){game.root.querySelector('.be-game-tip').textContent='这里太狭窄，请移到开阔处再下骑';return;}
      s.player=spot;s.mounted=false;sound('event','dismount');
    }else if(Math.hypot(s.player.x-s.beast.x,s.player.y-s.beast.y)<=3&&altitudeReach(s.player,s.beast,.2)){s.player={...s.beast};s.mounted=true;sound('event','mount');}
    if(wasMounted!==s.mounted)game.mountTransition={from,wasMounted,start:game.time,until:game.time+.42};
    syncAudio(game,true);
    refreshHud(game);
  }
  function canStand(game,x,y,z=elevation(game.state.player),jumping=!!game.jump) {
    if(!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x)>LIMIT||Math.abs(y)>LIMIT||!Number.isFinite(z)||z<0||z>MAX_HEIGHT)return false;
    return feet(x,y).every(([a,b])=>window.BeastAdventure.passable(game.world,game.state.adventure,a,b,jumping,!!game.state.adventure.aboard,z));
  }
  function move(game,point,dx,dy) {
    const oldX=point.x,oldY=point.y,z=elevation(point),jumping=point===game.state.player&&!!game.jump;
    if(canStand(game,point.x+dx,point.y,z,jumping))point.x+=dx;
    if(canStand(game,point.x,point.y+dy,z,jumping))point.y+=dy;
    return Math.hypot(point.x-oldX,point.y-oldY)>.0001;
  }
  function updateVertical(game,dt) {
    const p=game.state.player,a=game.state.adventure;
    if(a.aboard){p.z=0;game.jump=null;return;}
    const below=supportAt(a,p.x,p.y,elevation(p));
    if(!game.jump&&elevation(p)>below+1e-7)game.jump={start:game.time,updated:game.time,velocity:0,player:game.stablePlayer?{...game.stablePlayer}:{...p},beast:{...game.state.beast},falling:true};
    if(game.jump){
      const jump=game.jump,old=elevation(p),v=jump.velocity||0,next=Math.min(MAX_HEIGHT,old+v*dt-GRAVITY*dt*dt/2);
      jump.velocity=old+v*dt-GRAVITY*dt*dt/2>=MAX_HEIGHT?Math.min(0,v-GRAVITY*dt):v-GRAVITY*dt;jump.updated=game.time;
      const floor=supportAt(a,p.x,p.y,old);
      if(jump.velocity<=0&&next<=floor){
        p.z=floor;
        if(!canStand(game,p.x,p.y,p.z,false)){const safe=savedPoint(game,p,jump.player);Object.assign(p,safe);}
        game.jump=null;game.stablePlayer={...p};
      }else p.z=Math.max(0,next);
    }else {p.z=below;if(stablePoint(game.world,a,p))game.stablePlayer={...p};}
    const b=game.state.beast;
    if(!game.state.mounted){
      const floor=supportAt(a,b.x,b.y,elevation(b));b.z=Math.max(floor,elevation(b)-dt*7);
      if(stablePoint(game.world,a,b))game.stableBeast={...b};
    }
  }
  function step(game,dt) {
    if(game.mode!=='play'||!game.ready||game.destroyed){cancelObjectHold(game);return;}
    if(game.combat?.dead){cancelObjectHold(game);showDeath(game);return;}
    let dx=Number(game.keys.has('right'))-Number(game.keys.has('left')),dy=Number(game.keys.has('down'))-Number(game.keys.has('up'));
    if(!dx&&!dy){dx=game.joystickInput.x;dy=game.joystickInput.y;}
    const n=Math.hypot(dx,dy);if(n>1){dx/=n;dy/=n;}
    if(n)game.facing=dx<-.1?-1:dx>.1?1:game.facing;
    const speed=game.state.adventure.aboard?3.4:game.state.mounted?5.2:2.7;
    updateVertical(game,dt);
    game.walking=move(game,game.state.player,dx*dt*speed,dy*dt*speed);
    updateAdventure(game);
    if(game.walking)game.walkPhase+=dt*(game.state.mounted?10:12);
    leaveTrail(game);
    if(game.state.mounted||game.state.adventure.aboard){game.state.beast={...game.state.player};game.beastWalking=game.walking;game.beastFacing=game.facing;}
    else {
      const p=game.state.player,b=game.state.beast,d=Math.hypot(p.x-b.x,p.y-b.y);
      game.beastWalking=false;
      if(d>2){
        const x=(p.x-b.x)/d,y=(p.y-b.y)/d,spd=d>8?3.1:1.7;
        game.beastWalking=move(game,b,x*dt*spd,y*dt*spd);
        if(!game.beastWalking){const turn=Math.sin(game.time*.7)>0?1:-1;game.beastWalking=move(game,b,-y*dt*spd*turn,x*dt*spd*turn);}
        if(game.beastWalking){game.beastPhase+=dt*7;if(Math.abs(x)>.1)game.beastFacing=x<0?-1:1;}
      }
      // A following companion can lose a route behind a lake. Rejoin on nearby land,
      // only outside the visible area, so it cannot be stranded indefinitely.
      if(d>Math.max(22,game.width/TILE*.65)){const spot=findPassable(game.world,p.x-4,p.y+3,8);if(spot){const safe=findAdventureGround(game.world,game.state.adventure,spot.x,spot.y,8);if(safe)game.state.beast=safe;}}
    }
    if(game.combat){
      const result=game.combat.update(dt,game.state.player,game.state.mounted,viewBounds(game).bounds);
      if(result.damageTaken>0){game.damageEffects=(game.damageEffects||[]).filter(effect=>effect.until>game.time).slice(-11);game.damageEffects.push({x:game.state.player.x,y:game.state.player.y,value:result.damageTaken,player:true,until:game.time+.7});burst(game,game.state.player.x,game.state.player.y,true);sound('event','damage');refreshHud(game);}
      if(result.died||game.combat.dead)showDeath(game);
    }
  }
  // Lock the page, not the browser: native/system fullscreen exits remain available.
  function installPageLock(game) {
    const html=document.documentElement,body=document.body,x=window.scrollX||0,y=window.scrollY||0;
    const prior=[html,body].map(node=>({node,locked:node.classList.contains('be-game-scroll-lock')}));
    const top=body.style.getPropertyValue('--be-scroll-top'),left=body.style.getPropertyValue('--be-scroll-left');
    const topPriority=body.style.getPropertyPriority('--be-scroll-top'),leftPriority=body.style.getPropertyPriority('--be-scroll-left');
    body.style.setProperty('--be-scroll-top',`${-y}px`);body.style.setProperty('--be-scroll-left',`${-x}px`);
    prior.forEach(({node})=>node.classList.add('be-game-scroll-lock'));
    game.disposers.push(()=>{
      prior.forEach(({node,locked})=>{if(!locked)node.classList.remove('be-game-scroll-lock');});
      for(const [name,value,priority] of [['--be-scroll-top',top,topPriority],['--be-scroll-left',left,leftPriority]]){
        if(value)body.style.setProperty(name,value,priority);else body.style.removeProperty(name);
      }
      window.scrollTo({left:x,top:y,behavior:'instant'});
    });
  }
  function installTouchBoundary(game) {
    let previous=null;
    listen(game,game.root,'touchstart',event=>{previous=event.touches.length===1?event.touches[0].clientY:null;},{passive:true});
    listen(game,game.root,'touchmove',event=>{
      if(game.destroyed)return;
      const target=event.target,modal=target?.closest?.('.be-modal-layer');
      // Keep pinch zoom available in dialogs. The canvas and joystick own their gestures.
      if(modal&&event.touches.length!==1){previous=null;return;}
      const next=event.touches.length===1?event.touches[0].clientY:null,dy=previous===null||next===null?0:next-previous;
      previous=next;
      if(modal&&!target?.closest?.('.be-map-canvas')){
        for(let node=target;node&&node!==game.root;node=node.parentElement){
          if(!node.classList?.contains('be-panel')&&!node.classList?.contains('be-modal-layer'))continue;
          const max=node.scrollHeight-node.clientHeight;
          if(max>0&&((dy<0&&node.scrollTop<max-1)||(dy>0&&node.scrollTop>0)||dy===0))return;
        }
      }
      if(event.cancelable)event.preventDefault();
    },{passive:false});
    listen(game,game.root,'touchend',()=>{previous=null;},{passive:true});
    listen(game,game.root,'touchcancel',()=>{previous=null;clearMovement(game);game.canvasTouch=null;cancelTargeting(game);},{passive:true});
  }
  function installInput(game) {
    installTouchBoundary(game);installItemInspection(game);
    listen(game,game.root,'pointerdown',()=>sound('unlock'),{passive:true});
    const dirs={w:'up',W:'up',ArrowUp:'up',a:'left',A:'left',ArrowLeft:'left',s:'down',S:'down',ArrowDown:'down',d:'right',D:'right',ArrowRight:'right'};
    listen(game,window,'keydown',e=>{
      if(game.destroyed||e.altKey||e.ctrlKey||e.metaKey)return;
      if(game.itemDetails){e.preventDefault();if(e.key==='Escape'||((e.key==='Enter'||e.code==='Space')&&e.target===game.itemDetails.close))closeItemDetails(game);else if(e.key==='Tab')game.itemDetails.close.focus();return;}
      if(!e.repeat)sound('unlock');
      if(e.key==='Tab'&&game.mode!=='play'){
        const nodes=Array.from(game.modal.querySelectorAll('button:not([disabled]):not([tabindex="-1"]), input:not([disabled])'));
        if(!nodes.length){e.preventDefault();return;}const first=nodes[0],last=nodes[nodes.length-1];
        if(e.shiftKey&&(document.activeElement===first||!game.modal.contains(document.activeElement))){e.preventDefault();last.focus();}
        else if(!e.shiftKey&&(document.activeElement===last||!game.modal.contains(document.activeElement))){e.preventDefault();first.focus();}return;
      }
      if((/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName||'')||e.target?.isContentEditable)&&e.key!=='Escape')return;
      if(game.mode==='map'){
        const arrows={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
        if(arrows[e.key]){e.preventDefault();panMap(game,...arrows[e.key]);return;}
        if(e.key==='+'||e.key==='='){e.preventDefault();zoomMap(game,.5);return;}
        if(e.key==='-'){e.preventDefault();zoomMap(game,2);return;}
        if(e.key.toLowerCase()==='m'){e.preventDefault();if(!e.repeat)closeModal(game);return;}
      }
      if(dirs[e.key]){e.preventDefault();if(game.mode==='play')game.keys.add(dirs[e.key]);return;}
      if(e.key==='Escape'){e.preventDefault();if(e.repeat)return;if(game.craftPanel?.closeBook?.())return;if(game.mode==='play'&&game.targeting){cancelTargeting(game);combatMessage(game,'已取消选择目标');}else if(game.mode==='play')showModal(game,'pause');else closeModal(game);return;}
      if(e.key.toLowerCase()==='b'){e.preventDefault();if(e.repeat)return;if(game.mode==='play')showModal(game,'backpack');else if(game.mode==='backpack')closeModal(game);return;}
      if(game.mode!=='play')return;
      if(e.code==='Space'){e.preventDefault();if(!e.repeat)jumpAction(game);return;}
      if(e.key.toLowerCase()==='f'){e.preventDefault();if(!e.repeat)adventureAction(game);return;}
      if(e.key.toLowerCase()==='m'){e.preventDefault();if(!e.repeat)showMap(game);return;}
      if(e.key.toLowerCase()==='e'){e.preventDefault();if(!e.repeat)toggleMount(game);}
      else if(/^[1-9]$/.test(e.key)){e.preventDefault();selectSlot(game,Number(e.key)-1);}
    });
    listen(game,window,'keyup',e=>{if(dirs[e.key]){e.preventDefault();game.keys.delete(dirs[e.key]);}});
    listen(game,window,'blur',()=>{clearMovement(game);if(!game.ready)game.blurredDuringLoad=true;if(game.ready&&game.mode==='play')showModal(game,'pause');});
    listen(game,document,'visibilitychange',()=>{if(document.hidden){clearMovement(game);if(!game.ready)game.blurredDuringLoad=true;if(game.ready&&game.mode==='play')showModal(game,'pause');}});
    listen(game,window,'resize',()=>{resetJoystick(game);resize(game);if(game.mode==='map')renderMap(game);});
    const changedFullscreen=()=>{resetJoystick(game);syncFullscreen(game);resize(game);if(game.mode==='map')renderMap(game);};
    listen(game,document,'fullscreenchange',changedFullscreen);
    listen(game,document,'webkitfullscreenchange',changedFullscreen);
    listen(game,game.root,'contextmenu',e=>e.preventDefault());
    installJoystick(game);installCombatInput(game);
    game.root.querySelector('.be-use-action').onclick=()=>adventureAction(game);
    game.root.querySelector('.be-jump-action').onclick=()=>jumpAction(game);
    game.root.querySelector('.be-pause-button').onclick=()=>showModal(game,'pause');
    game.root.querySelector('.be-fullscreen-button').onclick=()=>toggleFullscreen(game);syncFullscreen(game);
    const mapButton=game.root.querySelector('.be-map-button');if(game.official===true&&mapButton)mapButton.onclick=()=>showMap(game);
    game.root.querySelector('.be-backpack-button').onclick=()=>game.mode==='play'?showModal(game,'backpack'):closeModal(game);
    game.mount.onclick=()=>toggleMount(game);
    const bar=game.root.querySelector('.be-hotbar');
    for(let i=0;i<9;i++){const b=getSlot(i,i===game.state.selected,true,game.state.inventory[i]);b.onclick=()=>selectSlot(game,i);bar.appendChild(b);}
    refreshSelectedItemName(game);
  }
  function refreshHotbar(game){
    const bar=game.root.querySelector('.be-hotbar');bar.replaceChildren();
    for(let i=0;i<9;i++){const b=getSlot(i,i===game.state.selected,true,game.state.inventory[i]);b.onclick=()=>selectSlot(game,i);bar.appendChild(b);}refreshSelectedItemName(game);
  }
  function adventureBudget(game,next,inventory){const data=snapshot(game);data.adventure=next;if(inventory)data.inventory=inventory;const combatBytes=window.BeastAdventure.size(data.combat||{});delete data.combat;return window.BeastAdventure.size(data)+Math.max(33000,combatBytes)<=62000;}
  function jumpAction(game){
    if(game.mode!=='play'||!game.ready||game.jump||game.state.adventure.aboard||game.combat?.dead)return;
    if(!stablePoint(game.world,game.state.adventure,{...game.state.player,z:elevation(game.state.player)}))return;
    game.jump={start:game.time,updated:game.time,velocity:JUMP_SPEED,player:{...game.state.player,z:elevation(game.state.player)},beast:{...game.state.beast}};sound('event','mount');
  }
  function updateAdventure(game){
    const a=game.state.adventure,p=game.state.player;
    updateObjectDamage(game);
    if(game.jump&&game.time>(game.jump.updated??game.jump.start)){let elapsed=Math.min(10,game.time-(game.jump.updated??game.jump.start));while(elapsed>0&&game.jump){const dt=Math.min(.025,elapsed);updateVertical(game,dt);elapsed-=dt;}}
    if(a.aboard){const boat=a.entities.find(e=>e.id===a.aboard);if(boat){boat.x=p.x;boat.y=p.y;}}
    let changed=false;
    for(const drop of a.drops){if(!altitudeReach(p,drop,.6)||Math.hypot(drop.x-p.x,drop.y-p.y)>1.2||game.falling?.some(t=>Math.hypot(t.x-drop.x,t.y-drop.y)<2&&game.time<t.until))continue;
      const result=window.BeastCrafting.addItem(game.state.inventory,{id:drop.item,count:drop.count},inventoryCapacity(game.state));
      if(result.added){drop.count-=result.added;changed=true;}
    }
    if(changed){a.drops=a.drops.filter(d=>d.count>0);window.BeastCrafting.restore(game.state,inventoryCapacity(game.state));refreshHotbar(game);}
  }
  function openWorkbenchAtPointer(game,event){
    if(game.mode!=='play'||!game.ready||game.destroyed||game.combat?.dead)return false;
    const point=screenPoint(game,event);if(!point||!game.camera)return false;
    const bench=game.state.adventure.entities.find(e=>e.kind==='workbench'&&objectReach(game.state.player,e)&&Math.abs(point.x-(e.x*TILE-game.camera.x))<=14&&Math.abs(point.y-(e.y*TILE-game.camera.y-elevation(e)*HEIGHT_PX-8))<=18);
    if(!bench)return false;game.craftStation='workbench';showModal(game,'backpack');return true;
  }
  // Discrete tree/boat hits persist. A bench requires one uninterrupted second.
  function cancelObjectHold(game){game.objectHold=null;}
  function startObjectHold(game,entity,pointerId,openOnTap){
    if(game.mode!=='play'||!game.ready||game.destroyed||game.combat?.dead)return;
    game.objectHold={id:entity.id,pointerId,start:game.time,openOnTap};
  }
  function finishObjectHold(game,event){
    const hold=game.objectHold;if(!hold||hold.pointerId!==event.pointerId)return;
    const short=game.time-hold.start<.22;cancelObjectHold(game);
    if(short&&hold.openOnTap)openWorkbenchAtPointer(game,event);
  }
  function nearbyAttackObjects(game){
    const p=game.state.player,a=game.state.adventure,A=window.BeastAdventure;
    const objects=a.entities.filter(e=>objectReach(p,e)).map(e=>({...e,d:Math.hypot(e.x-p.x,e.y-p.y)}));
    const held=game.state.inventory[game.state.selected];
    if(window.BeastCrafting.isAxe(held)&&!window.BeastCrafting.durability(held)?.broken)
      for(let y=Math.floor(p.y)-2;y<=Math.floor(p.y)+2;y++)for(let x=Math.floor(p.x)-2;x<=Math.floor(p.x)+2;x++){
        const d=Math.hypot(x+.5-p.x,y+.8-p.y);
        if(elevation(p)<=1.05&&d<2.25&&A.isTree(game.world.sample(x,y))&&!a.trees.includes(A.key(x,y)))objects.push({kind:'tree',x,y,d});
      }
    return objects.sort((x,y)=>x.d-y.d||elevation(y)-elevation(x));
  }
  function nearestAttackObject(game){return nearbyAttackObjects(game)[0]||null;}
  function attackObjectAtPointer(game,event){
    const point=screenPoint(game,event);if(!point||!game.camera)return null;
    return nearbyAttackObjects(game).filter(e=>{
      const x=(e.x+(e.kind==='tree'?.5:0))*TILE-game.camera.x,y=(e.y+(e.kind==='tree'?.8:0))*TILE-game.camera.y-elevation(e)*HEIGHT_PX;
      return Math.abs(point.x-x)<(e.kind==='boat'?21:14)&&point.y>=y-(e.kind==='tree'?45:e.kind==='plank'?24:20)&&point.y<=y+12;
    }).sort((a,b)=>b.y-a.y||elevation(b)-elevation(a))[0]||null;
  }
  function shorePosition(game){
    const a=game.state.adventure,p=game.state.player,A=window.BeastAdventure;
    for(let r=.8;r<=2.01;r+=.4)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[.707,.707],[-.707,.707],[.707,-.707],[-.707,-.707]]){
      const q={x:p.x+dx*r,y:p.y+dy*r,z:0};
      if([[-.18,-.18],[-.18,.18],[.18,-.18],[.18,.18]].every(([ox,oy])=>A.passable(game.world,a,q.x+ox,q.y+oy)))return q;
    }return null;
  }
  function recoverEntity(game,entity){
    const C=window.BeastCrafting,A=window.BeastAdventure,a=game.state.adventure;
    if(!a.entities.some(e=>e.id===entity.id)||!objectReach(game.state.player,entity))return false;
    if(entity.kind!=='boat'&&a.entities.some(e=>e.id!==entity.id&&e.kind!=='boat'&&A.key(e.x,e.y)===A.key(entity.x,entity.y)&&elevation(e)>elevation(entity))){combatMessage(game,'先回收上方的方块');return false;}
    const shore=a.aboard===entity.id?shorePosition(game):null;
    if(a.aboard===entity.id&&!shore){combatMessage(game,'靠近岸边才能回收木船');return false;}
    const inventory=game.state.inventory.map(copyItem),name=C.info(entity.item)?.name||(entity.kind==='plank'?'木板':entity.kind==='boat'?'橡树船':'工作台');
    if(C.addItem(inventory,entity.item||{id:entity.kind==='boat'?'oak_boat':'workbench'},inventoryCapacity(game.state),{atomic:true}).remainder){combatMessage(game,'物品栏已满，'+name+'保留在原地');return false;}
    if(!A.commit(a,d=>{d.entities=d.entities.filter(e=>e.id!==entity.id);if(d.aboard===entity.id)d.aboard=null;},next=>adventureBudget(game,next,inventory))){combatMessage(game,'探索记录无法保存，'+name+'保留在原地');return false;}
    game.state.inventory.splice(0,game.state.inventory.length,...inventory);
    if(shore){game.state.player=shore;game.state.beast={...shore};game.state.mounted=false;}
    refreshHotbar(game);return true;
  }
  function recoverWorkbench(game,bench){return recoverEntity(game,bench);}
  function attackObject(game,object){
    if(game.mode!=='play'||!game.ready||game.destroyed||game.combat?.dead)return false;
    if(object.kind==='tree')return chopTree(game,object);
    if(object.kind!=='boat')return false;
    if(game.time<(game.objectHitReady||0))return false;
    const entity=game.state.adventure.entities.find(e=>e.id===object.id);
    if(!entity||!objectReach(game.state.player,entity))return false;
    if(!window.BeastAdventure.commit(game.state.adventure,d=>{const e=d.entities.find(e=>e.id===entity.id);e.hits=Math.min(3,(e.hits||0)+1);},next=>adventureBudget(game,next)))return false;
    game.objectHitReady=game.time+.42;
    game.objectImpacts=game.objectImpacts||{};game.objectImpacts[entity.id]={start:game.time,until:game.time+.4};
    game.swing={x:entity.x,y:entity.y,until:game.time+.32};burst(game,entity.x,entity.y,false);sound('event','hit');
    if(game.state.adventure.entities.find(e=>e.id===entity.id).hits===3)game.pendingRecovery={id:entity.id,until:game.time+.4};
    return true;
  }
  function updateObjectDamage(game){
    if(game.mode!=='play'||!game.ready||game.destroyed||game.combat?.dead){cancelObjectHold(game);return;}
    for(const effects of [game.objectImpacts,game.treeImpacts])if(effects)for(const key of Object.keys(effects))if(effects[key].until<=game.time)delete effects[key];
    const hold=game.objectHold;
    if(hold){const e=game.state.adventure.entities.find(e=>e.id===hold.id&&(e.kind==='workbench'||e.kind==='plank'));
      if(!e||!objectReach(game.state.player,e))cancelObjectHold(game);
      else if(game.time-hold.start>=1){cancelObjectHold(game);recoverWorkbench(game,e);sound('event','hit');}
    }
    const pending=game.pendingRecovery;
    if(pending&&game.time>=pending.until){game.pendingRecovery=null;const e=game.state.adventure.entities.find(e=>e.id===pending.id);if(e)recoverEntity(game,e);}
  }
  function adventureAction(game){
    if(game.mode!=='play'||!game.ready||game.combat?.dead)return;
    const a=game.state.adventure,p=game.state.player,C=window.BeastCrafting,A=window.BeastAdventure;
    if(a.aboard){
      for(let r=.8;r<=2;r+=.4)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const q={x:p.x+dx*r,y:p.y+dy*r,z:0};if(A.passable(game.world,a,q.x,q.y)&&A.passable(game.world,a,q.x-.18,q.y-.18)&&A.passable(game.world,a,q.x+.18,q.y+.18)){a.aboard=null;game.state.player=q;game.state.beast={...q};return;}}
      combatMessage(game,'靠近岸边后再下船');return;
    }
    const held=game.state.inventory[game.state.selected],heldId=typeof held==='string'?held:held?.id,id=C.isBoat(held)?'boat':C.isPlank(held)?'plank':heldId;
    if(id==='workbench'||id==='boat'||id==='plank'){
      if(game.jump){combatMessage(game,'落地站稳后再放置');return;}
      const z=id==='boat'?0:elevation(p);
      if(id==='boat'&&elevation(p)!==0){combatMessage(game,'回到地面水边再放船');return;}
      const candidates=[];
      for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
        const x=Math.floor(p.x)+dx+.5,y=Math.floor(p.y)+dy+.5,d=Math.hypot(x-p.x,y-p.y);
        if(d<.8||d>2.4)continue;
        const targetZ=id==='boat'?0:A.supportHeight(a,x,y,z);
        if(id!=='boat'&&(targetZ>=MAX_HEIGHT||z-targetZ>1))continue;
        if(id!=='boat'&&[p,game.state.beast].some(actor=>elevation(actor)<targetZ+1&&elevation(actor)+1>targetZ&&feet(actor.x,actor.y).some(([fx,fy])=>A.key(fx,fy)===A.key(x,y))))continue;
        const sample=game.world.sample(x,y);
        if((id==='boat'?sample.type===0:A.passable(game.world,a,x,y,false,false,targetZ))&&A.canPlace(a,id,x,y,targetZ))candidates.push({x,y,z:targetZ,score:d+(dx*game.facing>0?0:dx*game.facing<0?1:.4)+(z-targetZ)*.2});
      }
      candidates.sort((x,y)=>x.score-y.score);const q=candidates[0];
      if(!q){combatMessage(game,id==='boat'?'请靠近有空间的水边放船':z>=MAX_HEIGHT?'建筑高度上限为 100':'附近需要空位和下方支撑（相差最多一格）');return;}
      // A placed block owns exactly one item, never the source stack.
      const placedItem=typeof held==='string'?{id:held}:{...copyItem(held),count:1};
      const inventory=game.state.inventory.map(copyItem),count=held.count||1;
      inventory[game.state.selected]=count>1?{...held,count:count-1}:null;
      const placed=A.place(a,id,q.x,q.y,next=>adventureBudget(game,next,inventory),placedItem,q.z);
      if(placed===null){combatMessage(game,'探索记录已满，本次未放置，物品保留');return;}
      game.state.inventory.splice(0,game.state.inventory.length,...inventory);C.restore(game.state,inventoryCapacity(game.state));
      if(id==='boat'){a.aboard=placed;game.state.player={x:q.x,y:q.y,z:0};game.state.beast={...game.state.player};game.state.mounted=false;}
      refreshHotbar(game);return;
    }
    const nearby=a.entities.filter(e=>objectReach(p,e)).sort((x,y)=>Math.hypot(x.x-p.x,x.y-p.y)-Math.hypot(y.x-p.x,y.y-p.y));
    if(nearby.length){const e=nearby.find(e=>e.kind==='workbench'||e.kind==='boat');if(e?.kind==='workbench'){game.craftStation='workbench';showModal(game,'backpack');return;}if(e?.kind==='boat'&&elevation(p)===0){a.aboard=e.id;game.state.player={x:e.x,y:e.y,z:0};game.state.beast={...game.state.player};game.state.mounted=false;return;}}

    if(window.BeastCrafting.isAxe(held)){const target=nearbyAttackObjects(game).find(e=>e.kind==='tree');if(target)chopTree(game,target);}
  }
  function chopTree(game,t){
    const a=game.state.adventure,p=game.state.player,C=window.BeastCrafting,A=window.BeastAdventure,held=game.state.inventory[game.state.selected];
    if(elevation(p)>1.05||!A.isTree(game.world.sample(t.x,t.y))||!C.isAxe(held)||C.durability(held)?.broken||game.time<(game.chopReady||0)||Math.hypot(t.x+.5-p.x,t.y+.8-p.y)>=2.25)return false;
    const h=hash(t.x,t.y,game.salt),hit=A.hitTree(a,t.x,t.y,h,next=>adventureBudget(game,next),game.world.sample(t.x,t.y).type);if(!hit){combatMessage(game,'探索记录已满，本次未砍伐，斧头未消耗');return false;}
    game.chopReady=game.time+.85;game.state.inventory[game.state.selected]=C.wear(held,1);game.swing={x:t.x+.5,y:t.y+.8,until:game.time+.32};game.facing=t.x+.5<p.x?-1:1;
    game.treeImpacts=game.treeImpacts||{};game.treeImpacts[A.key(t.x,t.y)]={start:game.time,until:game.time+.35};
    burst(game,t.x+.5,t.y+.8,false);
    if(hit.felled){game.falling=game.falling||[];game.falling.push({x:t.x+.5,y:t.y+.8,h,biome:game.world.tile(t.x,t.y),start:game.time,until:game.time+1.1,direction:game.facing});}
    sound('event','hit');refreshHotbar(game);return true;
  }
  function damageCracks(c,x,y,progress,width=12){
    if(progress<=0)return;
    const n=Math.ceil(progress*3);rect(c,x-2,y-8,1,4,'#30251f');rect(c,x-1,y-5,3,1,'#30251f');
    if(n>=2){rect(c,x+1,y-5,1,5,'#30251f');rect(c,x-4,y-3,5,1,'#30251f');rect(c,x-4,y-3,1,3,'#f5d09a');}
    if(n>=3){rect(c,x+2,y-1,width/2,1,'#30251f');rect(c,x+4,y-4,1,4,'#30251f');rect(c,x-2,y,2,3,'#30251f');}
  }
  function impactOffset(game,impact){if(!impact||impact.until<=game.time||game.reducedMotion)return 0;const q=clamp((game.time-impact.start)/(impact.until-impact.start),0,1);return Math.sin(q*Math.PI*2)*4*(1-q);}
  function woodPalette(item) {
    const id=typeof item==='string'?item:item?.id||'oak_wood';
    if(id.startsWith('pine_'))return {top:'#d2b77c',side:'#9a7548',edge:'#eed49c',dark:'#695536'};
    if(id.startsWith('cypress_'))return {top:'#8ca07d',side:'#5f765b',edge:'#c3cba2',dark:'#435642'};
    if(id.startsWith('bamboo_'))return {top:'#a8b96a',side:'#6b8b47',edge:'#dbe39c',dark:'#4d6736'};
    if(id.startsWith('mangrove_'))return {top:'#b77b65',side:'#7d4c40',edge:'#dfae88',dark:'#593d35'};
    return {top:'#bf8c50',side:'#8c603b',edge:'#dfb573',dark:'#65482f'};
  }
  function drawAdventureEntity(game,c,e,x,y) {
    const a=game.state.adventure,t=game.reducedMotion?0:game.time,palette=woodPalette(e.item);
    x+=impactOffset(game,game.objectImpacts?.[e.id]);
    if(e.kind==='boat'){
      const bob=Math.sin(t*3),pine=e.item?.id==='pine_boat',cypress=e.item?.id==='cypress_boat',bamboo=e.item?.id==='bamboo_boat',mangrove=e.item?.id==='mangrove_boat';
      poly(c,[[x-19,y-3+bob],[x+19,y-3+bob],[x+13,y+7+bob],[x-13,y+7+bob]],palette.side);rect(c,x-15,y-2+bob,30,4,palette.top);rect(c,x-11,y-1+bob,22,2,palette.dark);
      if(cypress){rect(c,x-19,y-6+bob,3,5,'#59745c');rect(c,x+16,y-6+bob,3,5,'#59745c');rect(c,x-8,y-4+bob,16,1,palette.edge);}
      if(pine){rect(c,x-14,y-5+bob,3,3,palette.edge);rect(c,x+11,y-5+bob,3,3,palette.edge);}
      if(bamboo)for(let n=-12;n<=12;n+=6){rect(c,x+n,y-4+bob,3,10,palette.top);rect(c,x+n,y-1+bob,3,1,palette.edge);rect(c,x+n,y+4+bob,3,1,palette.dark);}
      if(mangrove){rect(c,x-17,y-5+bob,4,6,palette.edge);rect(c,x+13,y-5+bob,4,6,palette.edge);rect(c,x-8,y+4+bob,16,2,palette.dark);}
      damageCracks(c,x,y+5+bob,(e.hits||0)/3,24);
      if(a.aboard===e.id){const row=Math.sin(t*7)*5;rect(c,x+14,y-10+row,2,19,'#dbbd83');rect(c,x+12,y+7+row,6,5,'#946c44');}
      return;
    }
    if(e.kind==='workbench'){
      rect(c,x-8,y-10,3,18,'#765238');rect(c,x+5,y-10,3,18,'#765238');rect(c,x-8,y-22,16,16,'#4b352b');rect(c,x-8,y-23,16,14,'#c49358');rect(c,x-7,y-22,14,2,'#e0b378');
      for(const n of [-3,3])rect(c,x+n,y-21,1,11,'#705039');rect(c,x-7,y-15,14,1,'#705039');
    }else{
      rect(c,x-8,y-8,16,16,palette.side);rect(c,x-8,y-24,16,16,palette.top);rect(c,x-8,y-24,16,2,palette.edge);rect(c,x+6,y-22,2,30,palette.dark);
      for(const n of [-18,-13])rect(c,x-7,y+n,13,1,palette.dark);
      rect(c,x-7,y-3,12,1,palette.dark);rect(c,x-7,y+3,12,1,palette.dark);
      if(e.item?.id==='bamboo_plank')for(const n of [-5,0,5]){rect(c,x+n,y-22,1,13,palette.edge);rect(c,x+n,y-5,1,11,palette.edge);}
    }
    const progress=game.objectHold?.id===e.id?clamp(game.time-game.objectHold.start,0,1):0;
    damageCracks(c,x,y-9,progress,14);
    if(progress){rect(c,x-10,y-29,20,3,'#30251f');rect(c,x-9,y-28,18*progress,1,'#f2d095');}
  }
  function drawAdventure(game,c,camera){
    const a=game.state.adventure,t=game.reducedMotion?0:game.time;
    for(const d of a.drops){const x=d.x*TILE-camera.x,y=d.y*TILE-camera.y-elevation(d)*HEIGHT_PX+Math.sin(t*3+d.id)*1.2;rect(c,x-4,y+3,10,2,'#384539');if(window.BeastCrafting.isWood(d.item)){const palette=woodPalette(d.item);rect(c,x-4,y-2,9,5,palette.side);rect(c,x-4,y-2,2,5,palette.edge);rect(c,x,y-1,4,1,palette.dark);}else{rect(c,x-3,y,8,2,'#b68b51');rect(c,x+1,y-3,2,4,'#997440');}}
    game.falling=(game.falling||[]).filter(f=>game.time<f.until);
    for(const f of game.falling){const q=clamp((game.time-f.start)/1.1,0,1);c.save();c.translate(f.x*TILE-camera.x,f.y*TILE-camera.y);c.rotate(f.direction*(q*q)*Math.PI*.46);tree(c,0,0,f.h,1-q*.4,f.biome);damageCracks(c,0,-2,1);c.restore();}
  }
  function rect(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h);}
  function poly(c,points,color){c.fillStyle=color;c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();}
  function leaveTrail(game) {
    if(elevation(game.state.player)>0||!game.walking||game.reducedMotion||game.time<(game.trailNext||0))return;
    const p=game.state.player,type=game.world.tile(p.x,p.y);
    game.trailNext=game.time+(game.state.mounted?.16:.25);
    // Small footprints/dust are ephemeral, never written into a map or save.
    game.trails=(game.trails||[]).filter(v=>v.until>game.time).slice(-(MAX_TRAILS-1));
    game.trails.push({x:p.x,y:p.y,type,mounted:game.state.mounted,side:Math.floor(game.walkPhase/Math.PI)%2?1:-1,until:game.time+(type===5?2.4:.65)});
  }
  function burst(game,x,y,playerHit) {
    game.sparks=(game.sparks||[]).filter(v=>v.until>game.time).slice(-(MAX_SPARKS-6));
    if(game.reducedMotion)return;
    for(let i=0;i<6;i++){
      const angle=i*Math.PI/3+.3;
      game.sparks.push({x,y,vx:Math.cos(angle)*(9+i%3*3),vy:Math.sin(angle)*10,player:playerHit,until:game.time+.32});
    }
  }
  function drawTrails(game) {
    if(game.reducedMotion)return;
    const c=game.ctx;
    for(const trail of game.trails||[]){
      if(trail.until<=game.time)continue;
      const life=trail.type===5?2.4:.65,fade=clamp((trail.until-game.time)/life,0,1);
      const x=trail.x*TILE-game.camera.x+trail.side*(trail.mounted?7:2),y=trail.y*TILE-game.camera.y+2;
      c.globalAlpha=fade*(trail.type===5?.25:.19);
      rect(c,x,y,trail.mounted?4:2,trail.type===5?2:1,trail.type===5?'#6d929b':trail.type===1?'#806f4e':trail.type===7?'#d6ad7b':'#e5d29e');
      if(trail.type!==5)rect(c,x-trail.side*3,y-(1-fade)*5,1,1,'#dfd6ad');
    }
    c.globalAlpha=1;
  }
  function ground(game,type,x,y,tx,ty,t,sample) {
    const c=game.ctx,h=hash(tx,ty,game.salt),v=h%4;
    rect(c,x,y,16,16,GROUND_COLORS[type]?.[v]||GROUND_COLORS[2][v]);
    // The generator supplies a narrow, continuous border band. Irregular
    // two-pixel patches mix its neighboring ground without changing collision.
    const edge=sample?.transition;
    if(edge&&edge.type!==type&&GROUND_COLORS[edge.type]&&edge.blend>0){
      const blend=clamp(edge.blend,0,.5);
      for(let row=0;row<8;row++)for(let col=0;col<8;col++){
        const patch=hash(tx*8+col,ty*8+row,game.salt^0x45a1);
        if(patch/4294967296<blend)rect(c,x+col*2,y+row*2,2,2,GROUND_COLORS[edge.type][(patch>>>8)%4]);
      }
    }
    if(type===0){
      const phase=(Math.floor(t*1.5)+(h>>>3)%4)%4;
      // Shaded depths and short glints, rather than a repeating bright grid.
      if(h%3===0){rect(c,x+2,y+2,10,2,'#4b7476');rect(c,x+4,y+4,9,1,'#4d7777');}
      if(phase<3){rect(c,x+2+(h%4),y+4,4+v,1,'#759990');rect(c,x+10-v,y+11,3,1,'#6c938d');}
      if(h%7===0){rect(c,x+7,y+7,1,1,'#8aafa0');rect(c,x+8,y+8,2,1,'#86a79a');}
      if(phase===1&&h%11===0){rect(c,x+5,y+5,4,1,'#abc4ac');rect(c,x+7,y+4,1,3,'#c1d4b7');}
    }else if(type===1){rect(c,x+3,y+4,2,1,'#c9bd87');rect(c,x+11-v,y+10,1,1,'#928b60');rect(c,x+6,y+14,2,1,'#a49b68');}
    else if(type===4){rect(c,x+2,y+3,6,1,'#939d83');rect(c,x+11,y+10,4,1,'#6e7c64');rect(c,x+8,y+13,1,2,'#747e69');}
    else if(type===5){
      rect(c,x+2,y+3,5,1,'#ecf2ed');rect(c,x+10-v,y+11,4,1,'#b7cfd3');
      if(h%4===0){rect(c,x+7,y+7,3,1,'#afcbd0');rect(c,x+9,y+8,3,1,'#c0d6d8');}
      if(h%9===0){rect(c,x+4,y+10,1,2,'#a2b9b9');rect(c,x+5,y+11,1,1,'#eff4ec');}
    }else if(type===6){
      if(h%3!==0){rect(c,x+3,y+6,8,4,'#405f59');rect(c,x+1,y+7,12,2,'#44655e');rect(c,x+4,y+6,5,1,'#6d8973');}
      rect(c,x+11,y+3,2,1,'#829074');rect(c,x+3+v,y+13,3,1,'#3d594d');
      if(h%7===0){rect(c,x+7,y+9,3,2,'#78926a');rect(c,x+8,y+8,1,1,'#8da174');}
    }else if(type===7){
      rect(c,x+1,y+5,5,1,'#473e42');rect(c,x+5,y+6,2,1,'#483f42');rect(c,x+7,y+7,4,1,'#403b3e');
      rect(c,x+11,y+12,3,1,'#84716a');rect(c,x+3,y+13,2,1,'#76635f');
      if(h%7===0){const glow=Math.sin(t*1.2+(h%11))>.2;rect(c,x+5,y+6,2,1,glow?'#c87b4a':'#a56444');rect(c,x+7,y+7,3,1,glow?'#dc9b56':'#bc7949');}
    }else if(type===8){
      rect(c,x+2,y+4,7,1,'#9caf69');rect(c,x+9,y+11,5,1,'#587b3c');
      rect(c,x+4,y+12,3,1,'#b1b67a');rect(c,x+11,y+3,1,3,'#5c823e');
    }else if(type===9){
      rect(c,x+1,y+5,12,5,'#315f5e');rect(c,x+3,y+6,7,1,'#63968a');
      rect(c,x+8,y+12,6,2,'#667a59');rect(c,x+2,y+2,4,1,'#849674');
    }else if(type===10){
      rect(c,x+3,y+4,4,1,'#c8d4bc');rect(c,x+10,y+10,3,2,'#7d9384');
      if(h%3===0){rect(c,x+1,y+11,7,2,'#dce5da');rect(c,x+3,y+10,3,1,'#eef1e6');}
      rect(c,x+8,y+6,1,3,'#738c6d');
    }else {
      const dark=type===3?'#567749':'#6a8953',light=type===3?'#78905b':'#90a86a';
      rect(c,x+2+v,y+4,2,1,dark);rect(c,x+11,y+11-v,2,1,light);
      if(h%3===0){rect(c,x+5,y+12,1,2,light);rect(c,x+4,y+11,1,2,dark);rect(c,x+6,y+10,1,2,dark);}
      if(type===2&&h%19===0){rect(c,x+9,y+7,1,3,'#567d49');rect(c,x+8,y+7,3,1,h%2?'#dec87e':'#b7c797');rect(c,x+9,y+6,1,3,h%2?'#e4cd87':'#c3d09d');}
    }
    if(type===2||type===3){
      // Fixed dappled light follows the world. No full-screen filter or blur.
      const patch=hash(Math.floor(tx/3),Math.floor(ty/3),game.salt^0x731f);
      if(patch%5===0){c.globalAlpha=.09;rect(c,x,y,16,16,BIOME_LIGHT[type]);if(h%3===0){c.globalAlpha=.14;rect(c,x+2,y+3,7,2,BIOME_LIGHT[type]);}c.globalAlpha=1;}
    }
    // Thin, stepped banks avoid a harsh grid where water meets land.
    if(type!==0){
      c.fillStyle=type===5?'#bdd7db':type===6?'#839577':type===7?'#8a7263':type===1?'#c6bd8a':'#a4ad76';
      if(game.world.tile(tx,ty-1)===0){c.fillRect(x,y,16,2);c.fillRect(x+3,y+2,4,1);}
      if(game.world.tile(tx-1,ty)===0){c.fillRect(x,y,2,16);c.fillRect(x+2,y+9,1,4);}
      if(game.world.tile(tx,ty+1)===0)c.fillRect(x,y+14,16,2);
      if(game.world.tile(tx+1,ty)===0)c.fillRect(x+14,y,2,16);
    }
  }
  function objectShadow(c,o) {
    // A shared upper-left light direction gives the existing sprites depth.
    const treeShape=o.kind==='tree',large=treeShape||o.kind==='beast';
    if(o.kind==='structure'||o.kind==='animal'&&o.animal.species?.aquatic)return;
    const width=treeShape?19:large?24:o.kind==='rock'?12:8;
    c.globalAlpha=treeShape?.13:.09;
    rect(c,o.x-width/2+4,o.y+2,width,3,'#243c35');
    rect(c,o.x-width/2+7,o.y+5,Math.max(3,width-6),2,'#243c35');
    if(treeShape){rect(c,o.x+2,o.y+7,12,3,'#243c35');rect(c,o.x+6,o.y+10,7,2,'#243c35');}
    c.globalAlpha=1;
  }
  function animalSurface(game,animal,x,y) {
    if(!animal.species?.aquatic)return;
    const c=game.ctx,phase=game.reducedMotion?0:Math.floor(game.time*1.3+(animal.phase||0))%3;
    c.globalAlpha=.3;
    rect(c,x-10-phase,y+2,7,1,'#a9cbb4');rect(c,x+6,y+1,6+phase,1,'#a9cbb4');
    rect(c,x-7,y+4,15,1,'#88b1a1');
    c.globalAlpha=1;
  }
  function tree(c,x,y,h,opacity=1,biome=3) {
    c.save();c.translate(x,y);c.scale(1,.8+window.BeastAdventure.height(h)*.075);x=0;y=0;
    if(biome===8){c.globalAlpha=opacity;vegetation(c,-8,-13,h%2?2:5,8);c.restore();return;}
    const pine=window.BeastAdventure.treeWood(h,biome)==='pine_wood';
    c.globalAlpha=.22*opacity;rect(c,x-8,y-1,19,5,'#233e2c');c.globalAlpha=opacity;
    rect(c,x-2,y-11,5,13,'#5c6542');rect(c,x-1,y-12,2,13,'#a09361');rect(c,x-4,y+1,9,2,'#536741');
    if(biome===9){
      // Mangroves are living broadleaf trees: a lush crown above tidal prop roots.
      rect(c,x-2,y-25,5,25,'#695e43');rect(c,x-1,y-24,2,23,'#b19a68');
      poly(c,[[x-1,y-16],[x-10,y-24],[x-8,y-26],[x+2,y-19],[x+9,y-26],[x+11,y-24],[x+3,y-15]],'#75694a');
      poly(c,[[x-8,y-36],[x+5,y-37],[x+13,y-33],[x+15,y-27],[x+19,y-23],[x+18,y-16],[x+12,y-12],[x+5,y-13],[x-1,y-11],[x-10,y-13],[x-16,y-17],[x-17,y-25],[x-13,y-30]],'#254e40');
      poly(c,[[x-8,y-34],[x+4,y-35],[x+11,y-31],[x+12,y-25],[x+16,y-22],[x+14,y-16],[x+5,y-15],[x-2,y-14],[x-10,y-16],[x-14,y-21],[x-12,y-29]],'#3c7554');
      poly(c,[[x-8,y-33],[x+3,y-34],[x+9,y-30],[x+7,y-26],[x+1,y-25],[x-2,y-20],[x-9,y-21],[x-12,y-26]],'#63934f');
      rect(c,x-7,y-32,8,2,'#82ad63');rect(c,x-10,y-27,5,2,'#759f58');
      rect(c,x+5,y-22,7,2,'#56894e');rect(c,x-6,y-17,7,2,'#4c8452');rect(c,x+3,y-30,6,2,'#76a25c');
      poly(c,[[x-2,y-10],[x-7,y-5],[x-11,y+3],[x-14,y+4],[x-12,y+5],[x-9,y+4],[x-5,y-2],[x,y-6]],'#76694a');
      poly(c,[[x+2,y-10],[x+7,y-5],[x+10,y+2],[x+14,y+4],[x+12,y+5],[x+8,y+3],[x+5,y-2],[x,y-5]],'#89734e');
      poly(c,[[x,y-8],[x-2,y-3],[x-4,y+5],[x-2,y+5],[x+1,y-1],[x+3,y+4],[x+5,y+5],[x+3,y-3]],'#a08b5e');
      rect(c,x-8,y,2,1,'#c0ac78');rect(c,x+7,y,2,1,'#c0ac78');
    }else if(biome===6){
      rect(c,x-2,y-27,4,26,'#58624a');rect(c,x-1,y-29,2,26,'#8b8b67');
      poly(c,[[x,y-19],[x-9,y-26],[x-10,y-30],[x-8,y-27],[x-2,y-23],[x+6,y-30],[x+9,y-30],[x+4,y-23],[x+2,y-15]],'#59684c');
      rect(c,x-9,y-24,1,9,'#778967');rect(c,x+6,y-26,1,11,'#859875');
      poly(c,[[x-11,y-24],[x-6,y-29],[x+6,y-30],[x+11,y-25],[x+8,y-22],[x-6,y-22]],'#4b725b');
      rect(c,x-6,y-27,9,2,'#6a8b66');rect(c,x-9,y-23,5,2,'#5c8061');
      poly(c,[[x-1,y-6],[x-8,y+2],[x-6,y+2],[x+1,y-2],[x+7,y+2],[x+9,y+1],[x+2,y-6]],'#6d7754');
    }else if(pine){
      poly(c,[[x,y-35],[x-7,y-23],[x-4,y-23],[x-11,y-13],[x-6,y-13],[x-14,y-3],[x+14,y-3],[x+6,y-13],[x+11,y-13],[x+4,y-23],[x+7,y-23]],'#315b46');
      poly(c,[[x,y-32],[x-5,y-23],[x+1,y-24],[x-8,y-14],[x+2,y-16],[x-10,y-6],[x+6,y-8],[x+3,y-15],[x+4,y-24]],'#53794e');rect(c,x-7,y-10,6,1,'#6d8c57');
      if(biome===5||biome===10){
        poly(c,[[x,y-35],[x-6,y-24],[x+5,y-24],[x+2,y-26]],'#eff3e9');
        poly(c,[[x-3,y-23],[x-10,y-14],[x-4,y-14],[x-2,y-12],[x+9,y-14],[x+3,y-20]],'#dbe7df');
        poly(c,[[x-6,y-13],[x-13,y-4],[x-5,y-4],[x-1,y-6],[x+7,y-5],[x+11,y-7],[x+4,y-12]],'#e7eee5');
        rect(c,x-8,y-5,5,1,'#bdd4d1');rect(c,x-2,y+1,7,2,'#d2e1dc');
      }
    }else{
      poly(c,[[x-8,y-28],[x+5,y-29],[x+12,y-23],[x+13,y-17],[x+17,y-13],[x+15,y-5],[x+8,y-2],[x-6,y-3],[x-13,y-7],[x-15,y-15],[x-11,y-19]],'#355d43');
      poly(c,[[x-7,y-27],[x+5,y-27],[x+10,y-22],[x+9,y-17],[x+14,y-13],[x+12,y-7],[x+2,y-5],[x-8,y-7],[x-12,y-13],[x-8,y-19]],h%2?'#557b4d':'#52764a');
      poly(c,[[x-6,y-27],[x+3,y-27],[x+7,y-23],[x+5,y-19],[x-1,y-18],[x-4,y-14],[x-9,y-15],[x-10,y-20]],'#709257');
      rect(c,x-6,y-25,6,2,'#829d60');rect(c,x+4,y-15,5,2,'#6e8c53');rect(c,x-8,y-10,4,2,'#68874d');rect(c,x-2,y-18,3,2,'#66864f');
      rect(c,x+9,y-10,3,2,'#426a46');rect(c,x-11,y-16,3,2,'#477149');
    }
    c.restore();
  }
  function rock(c,x,y,h,biome=4) {
    c.globalAlpha=.19;rect(c,x-7,y-1,15,4,'#2b4435');c.globalAlpha=1;
    poly(c,[[x-7,y],[x-6,y-7],[x-2,y-11],[x+4,y-10],[x+8,y-5],[x+7,y+1],[x-4,y+2]],'#65745e');
    poly(c,[[x-6,y-2],[x-5,y-7],[x-1,y-10],[x+3,y-9],[x+5,y-4],[x+1,y-1]],'#a4ac8c');
    rect(c,x-3,y-8,5,1,'#c3c6a0');rect(c,x+3,y-3,3,3,'#7e8b72');if(h%2)rect(c,x-6,y,4,2,'#7d955d');
    if(biome===5||biome===10){poly(c,[[x-6,y-7],[x-2,y-11],[x+4,y-10],[x+7,y-6],[x+2,y-5],[x-1,y-6],[x-4,y-4]],'#eaf1e9');rect(c,x-2,y-10,5,1,'#f4f6eb');}
    else if(biome===7){
      poly(c,[[x-7,y],[x-6,y-7],[x-2,y-11],[x+4,y-10],[x+8,y-5],[x+7,y+1],[x-4,y+2]],'#3c3940');
      poly(c,[[x-6,y-2],[x-5,y-7],[x-1,y-10],[x+3,y-9],[x+5,y-4],[x+1,y-1]],'#756b70');
      rect(c,x-3,y-8,4,1,'#998581');rect(c,x+2,y-3,4,2,'#52474d');rect(c,x-2,y-4,1,4,'#b8794d');
    }
  }
  function vegetation(c,x,y,decoration,biome) {
    // Existing bamboo shrub/reed IDs now share the harvestable 毛竹 appearance.
    // Mature culms reach the same canopy height as trees, with visible joints.
    if(biome===8&&(decoration===2||decoration===5)){
      rect(c,x+1,y+12,15,2,'#4c703d');
      const culms=decoration===2?[[2,34],[6,43],[11,39],[15,31]]:[[3,40],[8,35],[13,44]];
      for(const [dx,height] of culms){
        const top=y+13-height;
        rect(c,x+dx,top,3,height,'#3e6737');rect(c,x+dx+1,top+1,2,height-2,'#90ad58');
        rect(c,x+dx+1,top+2,1,height-4,'#becb78');
        for(let joint=top+5;joint<y+12;joint+=7){rect(c,x+dx-1,joint,4,1,'#d7d590');}
        const leafY=top+7;
        rect(c,x+dx-5,leafY-2,5,1,'#405f35');rect(c,x+dx-8,leafY-5,5,2,'#618c43');
        rect(c,x+dx-5,leafY-4,4,2,'#7ba14d');rect(c,x+dx-9,leafY-6,3,1,'#8eb45c');
        rect(c,x+dx+2,leafY+2,6,1,'#456d37');rect(c,x+dx+5,leafY-1,6,2,'#638f43');
        rect(c,x+dx+8,leafY-2,4,1,'#8eb25b');rect(c,x+dx+3,leafY+3,4,2,'#759c4d');
        rect(c,x+dx-4,leafY+12,5,1,'#527b3b');rect(c,x+dx-6,leafY+10,4,2,'#7da450');
      }
      return;
    }
    if(decoration===2){
      if(biome===9){
        rect(c,x+4,y+5,1,9,'#8b9b63');rect(c,x+8,y+2,1,11,'#afaf75');rect(c,x+11,y+6,1,7,'#91a770');
        rect(c,x+6,y+10,6,2,'#325c50');
      }else if(biome===5||biome===10){
        rect(c,x+7,y+7,2,6,'#7d9184');rect(c,x+4,y+8,8,3,'#7d9c8d');
        rect(c,x+4,y+7,6,2,'#eff3e9');rect(c,x+9,y+9,4,2,'#e0eae3');
      }else if(biome===7){
        rect(c,x+6,y+8,1,5,'#a2957c');rect(c,x+9,y+6,1,7,'#8f8073');
        rect(c,x+5,y+9,6,1,'#b1a18c');rect(c,x+10,y+7,2,1,'#c5b18d');
      }else{
        rect(c,x+4,y+8,9,5,biome===6?'#405f4d':'#527547');
        rect(c,x+6,y+6,5,3,biome===6?'#688563':'#799659');rect(c,x+5,y+8,3,1,'#91a36b');
      }
    }else if(decoration===4){
      rect(c,x+8,y+8,1,4,'#527547');rect(c,x+6,y+8,5,2,'#ddc987');rect(c,x+8,y+7,1,4,'#e9d697');
    }else if(decoration===5){
      rect(c,x+5,y+7,1,6,biome===6?'#9caa70':'#819154');rect(c,x+8,y+4,1,9,'#95a160');rect(c,x+11,y+6,1,6,'#7c9157');
      rect(c,x+8,y+3,2,3,biome===6?'#9c825b':'#b1a56a');
      if(biome===6){rect(c,x+4,y+5,2,3,'#b19b66');rect(c,x+10,y+9,3,1,'#a3b57e');}
    }
  }
  // Use the very same synchronous pixel art as the hotbar, without image fetches.
  const heldPathCache=new Map();
  function drawHeldItem(c,item) {
    const raw=typeof item==='string'?item:item?.id,id=window.BeastCrafting?.idOf?.(item)||raw;
    const art=Object.hasOwn(ITEM_ART,id)?ITEM_ART[id]:null;
    if(art){
      art.rows.forEach((row,y)=>{for(let x=0;x<row.length;x++)if(art.colors[row[x]])rect(c,x,y,1,1,art.colors[row[x]]);});
      return;
    }
    if(typeof Path2D==='function'){
      if(!heldPathCache.has(id)){
        const svg=window.BeastCrafting?.icon?.(item)||'',paths=[];
        for(const match of svg.matchAll(/<path fill="([^"<>]+)" d="([^"<>]+)"\/?>/g))paths.push({color:match[1],path:new Path2D(match[2])});
        // Unknown legacy objects use a neutral parcel, never disappear from the hand.
        if(paths.length)heldPathCache.set(id,paths);
      }
      const paths=heldPathCache.get(id);
      if(paths){for(const part of paths){c.fillStyle=part.color;c.fill(part.path);}return;}
    }
    rect(c,3,4,10,9,'#493525');rect(c,4,5,8,7,'#ad7b44');rect(c,7,5,2,7,'#d7ab67');
  }
  function player(c,x,y,facing,phase,walking,riding=false,action=null) {
    const gear=action?.equipment||startingEquipment();
    const step=walking?Math.round(Math.sin(phase)*2):0,bob=walking?Math.round(Math.abs(Math.sin(phase))):0;
    const swing=action?.swing,hit=action?.hurt>0,extension=swing?Math.round(Math.sin(swing.progress*Math.PI)*7):0;
    c.save();c.translate(Math.round(x+facing*(extension>3?1:0)),Math.round(y-bob-(hit&&!action.reducedMotion?1:0)));c.scale(facing,1);
    if(!riding){c.globalAlpha=.25;rect(c,-5,0,11,3,'#213b2b');c.globalAlpha=1;}
    // Base clothing stays on when equipment is removed.
    rect(c,-4,-12,8,9,gear.armor?'#987e4e':'#75816b');rect(c,-2,-10,4,6,gear.armor?'#b4965a':'#a0aa8b');
    rect(c,-3,-3,2,riding?2:4+step,gear.leggings?'#4b4837':'#aca17d');rect(c,1,-3,2,riding?2:4-step,gear.leggings?'#3b4436':'#b5aa85');
    if(!riding){rect(c,-4,1+step,3,2,gear.boots?'#353d31':'#d3b383');rect(c,1,1-step,4,2,gear.boots?'#353d31':'#d3b383');}
    if(gear.backpack){rect(c,-7,-11,3,7,'#293f35');rect(c,-7,-11,2,5,'#718065');rect(c,-7,-8,3,1,'#b39a62');rect(c,-4,-11,2,7,'#59735a');}
    rect(c,-3,-18,7,7,'#4c503b');rect(c,-2,-17,6,5,'#d3b383');
    if(gear.helmet){rect(c,-4,-19,8,3,'#81876c');rect(c,-5,-16,10,2,'#999b78');rect(c,-2,-20,5,2,'#a8aa85');rect(c,-2,-20,4,1,'#c9c6a0');}
    else {rect(c,-3,-19,6,3,'#4b4936');rect(c,-3,-17,2,3,'#4b4936');}
    rect(c,2,-14,1,1,'#3c4635');rect(c,0,-11,4,1,'#b69868');
    if(gear.armor){rect(c,-7,-12,5,2,'#b26d45');rect(c,-3,-4,7,1,'#705e3f');rect(c,0,-4,2,1,'#d5bd79');rect(c,-1,-9,1,4,'#cfb272');}
    if(action?.heldItem){
      const moving=walking&&!action.reducedMotion,arm=moving?Math.round(Math.sin(phase)*2):0;
      const reach=swing&&!action.reducedMotion?Math.round(Math.sin(clamp(swing.progress,0,1)*Math.PI)*1e6)/1e6:0;
      const handX=5+Math.round(reach*8),handY=-4+arm-Math.round(reach*5);
      // Shoulder, forearm and item share one grip; the strike returns to the idle pose.
      poly(c,[[3,-9],[5,-9],[handX+1,handY],[handX-1,handY+2]],'#bda26d');
      c.save();c.translate(handX,handY);if(reach)c.rotate(reach*1.3);
      const axe=window.BeastCrafting?.isAxe?.(action.heldItem),size=axe ? .95 : .8;
      c.scale(size,size);c.translate(axe?-4:-8,axe?-12:-9);drawHeldItem(c,action.heldItem);c.restore();
      rect(c,handX-1,handY,3,3,'#dfbb88');rect(c,handX,handY,2,1,'#f0d09b');
    }else if(swing){
      // Empty slots still attack with the bare fist.
      rect(c,3,-9,3+extension,3,'#bda26d');rect(c,5+extension,-10,4,4,hit?'#ffe3b5':'#dfbb88');rect(c,6+extension,-10,3,1,'#f0d09b');rect(c,5+extension,-7,2,2,'#b89262');
    }else{const arm=walking?Math.round(Math.sin(phase)*2):0;rect(c,3,-9,2,5+arm,'#bda26d');rect(c,4,-5+arm,2,2,'#dfbb88');}
    if(gear.shield){poly(c,[[-7,-10],[-2,-10],[-2,-4],[-4,0],[-7,-4]],'#79613f');rect(c,-6,-9,3,6,'#b19a65');}
    if(hit){rect(c,-3,-17,5,1,'#ffe8c1');rect(c,-2,-9,4,1,'#f5d6a1');}
    c.restore();
  }
  function beast(c,x,y,facing,phase,walking,mounted,time=0,action=null) {
    const bob=walking?Math.round(Math.sin(phase*2)):.2*Math.sin(time*2);
    c.save();c.translate(Math.round(x),Math.round(y));c.scale(facing,1);
    c.globalAlpha=.23;rect(c,-15,0,32,5,'#294533');c.globalAlpha=1;
    for(let i=0;i<4;i++){
      const xx=[-10,5,-7,8][i],step=walking?Math.round(Math.sin(phase+(i%2?0:Math.PI))*2):0;
      rect(c,xx,-5,5,8+(i<2?-1:1),'#485d3f');rect(c,xx+step,-1,5,5,'#7c8b5b');rect(c,xx-1+step,3,7,2,'#506c48');rect(c,xx+step,4,2,1,'#c8c18a');
    }
    c.translate(0,Math.round(bob));
    const tail=walking?Math.round(Math.sin(phase)*2):Math.round(Math.sin(time*1.8));
    poly(c,[[-14,-8],[-20,-5+tail],[-24,-7+tail],[-22,-3+tail],[-12,-3]],'#728556');
    rect(c,-23,-6+tail,3,1,'#bbc58a');
    poly(c,[[-15,-14],[-10,-20],[3,-22],[13,-17],[16,-8],[11,-2],[-9,-2],[-15,-6]],'#3b593f');
    poly(c,[[-13,-14],[-8,-19],[3,-20],[11,-16],[14,-8],[9,-4],[-8,-4],[-13,-7]],'#879861');
    poly(c,[[-11,-15],[-6,-18],[3,-18],[9,-15],[8,-11],[-8,-9],[-12,-10]],'#a0ac72');
    for(let j=0;j<3;j++)for(let i=0;i<4;i++){const xx=-10+i*5+(j%2)*2,yy=-16+j*4;rect(c,xx,yy,4,3,(i+j)%3?'#84975f':'#9eaa70');rect(c,xx,yy,3,1,'#b1b77e');}
    poly(c,[[9,-15],[16,-14],[18,-10],[23,-9],[25,-5],[23,-1],[16,-1],[10,-6]],'#4b6645');
    poly(c,[[11,-13],[15,-12],[17,-8],[22,-7],[23,-4],[21,-3],[16,-3],[12,-7]],'#9daa71');
    rect(c,18,-7,2,2,'#344a35');rect(c,19,-7,1,1,'#f0cf7e');rect(c,23,-5,1,1,'#65734c');rect(c,19,-2,4,1,'#556e44');
    poly(c,[[13,-12],[11,-18],[14,-17],[16,-11]],'#d1c698');rect(c,21,-2,1,3,'#d8c99a');
    rect(c,-5,-18,9,3,'#786646');rect(c,-3,-19,6,2,'#bd9b60');rect(c,-1,-16,2,10,'#8e794b');rect(c,-1,-12,2,2,'#d6ba70');
    rect(c,-8,-19,5,1,'#c2c38a');rect(c,-11,-16,2,1,'#d0cd93');rect(c,6,-18,3,1,'#bbc282');
    rect(c,-10,-5,6,1,'#647e51');rect(c,4,-5,5,1,'#63784d');rect(c,12,-12,3,1,'#c4cc8f');
    rect(c,13,-17,1,3,'#ede2b2');rect(c,21,-2,1,1,'#f0ddb0');rect(c,-2,-19,4,1,'#ddbd7b');
    rect(c,0,-12,1,1,'#f3d58a');
    rect(c,7,-14,2,9,'#5e5339');rect(c,7,-9,3,2,'#cab378');rect(c,10,-8,4,5,'#657151');rect(c,10,-8,4,1,'#b1aa72');
    rect(c,14,-8,8,1,'#755d3b');rect(c,14,-9,1,3,'#ddc38a');
    if(mounted)player(c,0,-18,action?.facing===1||action?.facing===-1?action.facing*facing:1,phase,walking,true,action);
    c.restore();
  }
  function viewBounds(game) {
    const p=game.state.player,w=game.width,h=game.height||game.width;
    const camera={x:Math.round(p.x*TILE-w/2),y:Math.round(p.y*TILE-elevation(p)*HEIGHT_PX-h*.46)};
    return {camera,bounds:{minX:Math.floor(camera.x/TILE)-2,minY:Math.floor(camera.y/TILE)-2,maxX:Math.ceil((camera.x+w)/TILE)+2,maxY:Math.ceil((camera.y+h)/TILE)+3}};
  }
  function drawAnimalHealth(game,animal,x,y) {
    if(!Number.isFinite(animal.health)||!Number.isFinite(animal.maxHealth))return;
    const c=game.ctx,size=animalSize(animal),by=y-size.height-6,width=20;
    const eligible=altitudeReach(game.state.player,animal)&&game.combat?.inRange(animal,game.state.player),selected=eligible&&(game.targeting||game.hoveredAnimal===animal.id);
    if(selected){
      c.globalAlpha=.16;rect(c,x-size.width,y+2,size.width*2,3,'#f9df91');c.globalAlpha=1;
      rect(c,x-size.width-2,y+3,5,2,'#f9df91');rect(c,x+size.width-3,y+3,5,2,'#f9df91');
      rect(c,x-size.width-2,y-3,2,7,'#f9df91');rect(c,x+size.width,y-3,2,7,'#f9df91');
      rect(c,x-2,by-5,4,1,'#f9df91');rect(c,x-1,by-4,2,1,'#f9df91');
    }
    if(!(game.animalHealthUntil?.get(animal.id)>game.time))return;
    rect(c,x-width/2-1,by-1,width+2,5,'#21392c');rect(c,x-width/2,by,width,3,'#5c4b3c');
    const filled=clamp(Math.round(width*animal.health/Math.max(1,animal.maxHealth)),0,width);
    rect(c,x-width/2,by,filled,3,animal.hurt>0?'#fff1bc':animal.hostile?'#cb785b':'#a8b76d');
    rect(c,x-width/2,by,filled,1,animal.hurt>0?'#fff1bc':animal.hostile?'#e8a57d':'#d1d59b');
    for(let i=5;i<width;i+=5)rect(c,x-width/2+i,by+1,1,2,'#263c30');
    if(animal.hostile){rect(c,x-1,by-7,2,3,'#f0a16b');rect(c,x-1,by-3,2,1,'#f0a16b');}
  }
  function drawCombatFeedback(game) {
    const c=game.ctx,camera=game.camera,swing=game.swing;
    if(swing&&swing.until>game.time){
      const p=game.state.player,dx=swing.x-p.x,dy=swing.y-p.y,d=Math.hypot(dx,dy)||1;
      const progress=game.reducedMotion?.5:clamp(1-(swing.until-game.time)/.32,0,1),angle=Math.atan2(dy,dx),reach=Math.min(27,d*TILE+5);
      const ox=p.x*TILE-camera.x,oy=p.y*TILE-camera.y-elevation(p)*HEIGHT_PX-(game.state.mounted?24:9);
      // Compact impact marks replace the weapon's sweeping slash.
      const xx=ox+Math.cos(angle)*reach,yy=oy+Math.sin(angle)*reach*.72;
      c.globalAlpha=1-progress;
      rect(c,xx-3,yy-1,2,2,'#ffe4ae');rect(c,xx+2,yy-3,2,2,'#eac28c');rect(c,xx+1,yy+3,2,2,'#ffe4ae');
      c.globalAlpha=1;
    }
    for(const spark of game.sparks||[]){
      if(spark.until<=game.time||game.reducedMotion)continue;
      const progress=clamp(1-(spark.until-game.time)/.32,0,1),x=spark.x*TILE-camera.x+spark.vx*progress,y=spark.y*TILE-camera.y-(spark.player?elevation(game.state.player)*HEIGHT_PX:0)-(spark.player&&game.state.mounted?30:9)+spark.vy*progress+progress*progress*5;
      c.globalAlpha=1-progress;rect(c,x,y,progress<.35?2:1,1,spark.player?'#efb58b':'#ffe0a0');
    }c.globalAlpha=1;
    for(const effect of game.damageEffects||[]){
      if(effect.until<=game.time)continue;
      const x=effect.x*TILE-camera.x,y=effect.y*TILE-camera.y-(effect.player?elevation(game.state.player)*HEIGHT_PX:0)-(effect.player&&game.state.mounted?48:30)-(game.reducedMotion?0:(1-(effect.until-game.time)/.7)*9);
      c.font='8px BeastPixel, monospace';c.textAlign='center';c.fillStyle='#24372c';c.fillText('−'+effect.value,Math.round(x)+1,Math.round(y)+1);c.fillStyle=effect.player?'#f7b08e':'#fff2bd';c.fillText('−'+effect.value,Math.round(x),Math.round(y));
    }
    c.textAlign='start';
    if(game.combat?.playerHurt>0){c.globalAlpha=.18;rect(c,0,0,game.width,3,'#cc6e55');rect(c,0,game.height-3,game.width,3,'#cc6e55');rect(c,0,0,3,game.height,'#cc6e55');rect(c,game.width-3,0,3,game.height,'#cc6e55');c.globalAlpha=1;}
  }
  function drawAtmosphere(game,biome) {
    if(game.reducedMotion)return;
    const c=game.ctx,{width:w,height:h,time:t,camera}=game;
    const snow=biome===5,ash=biome===7,swamp=biome===6;
    const count=snow?24:ash?16:swamp?12:biome===4?5:8;
    // One small, bounded foreground layer. Positions are deterministic and
    // advance only with active game time, including after a modal is closed.
    for(let i=0;i<count;i++){
      const seed=hash(i,biome,game.salt),depth=i%3===0?1:.55;
      const drift=snow?t*(3+i%3):ash?-t*(2+i%3):Math.sin(t*.32+i)*3;
      const xx=((seed%997+t*(snow?3:ash?2:.7)*depth-camera.x*.12*depth)%w+w)%w;
      const yy=(((seed>>>12)%997+drift-camera.y*.09*depth)%h+h)%h;
      const pulse=swamp?(.5+.5*Math.sin(t*1.2+i*2)):.6;
      c.globalAlpha=(snow?.62:ash?.32:swamp?.4:.23)*depth;
      if(swamp){
        c.globalAlpha=.045*pulse;rect(c,xx-2,yy-1,5,3,'#d0e6a2');
        c.globalAlpha=.55*pulse;rect(c,xx,yy,1,1,'#e3edac');
      }else{
        rect(c,xx,yy,snow&&i%5===0?2:1,1,snow?'#f4f8ee':ash?'#e4b082':'#efe2a6');
        if(ash&&i%7===0){c.globalAlpha=.12;rect(c,xx,yy+1,1,2,'#d2916b');}
      }
    }c.globalAlpha=1;
  }
  function render(game) {
    const c=game.ctx,w=game.width,h=game.height,p=game.state.player;
    const {camera,bounds}=viewBounds(game);game.camera=camera;
    const {minX,minY,maxX,maxY}=bounds;
    const objects=[];c.clearRect(0,0,w,h);
    for(let ty=minY;ty<=maxY;ty++)for(let tx=minX;tx<=maxX;tx++){
      const sample=game.world.sample(tx,ty),type=sample.type,x=tx*TILE-camera.x,y=ty*TILE-camera.y,hv=hash(tx,ty,game.salt);
      ground(game,type,x,y,tx,ty,game.reducedMotion?0:game.time,sample);
      const away=Math.hypot(tx+.5-p.x,ty+.5-p.y)>1.15;
      if(window.BeastAdventure.isTree(sample)&&!game.state.adventure.trees.includes(window.BeastAdventure.key(tx,ty)))objects.push({kind:'tree',x:x+8,y:y+13,depth:y+13,h:hv,away,biome:type,hits:game.state.adventure.treeHits?.[window.BeastAdventure.key(tx,ty)]||0,impact:game.treeImpacts?.[window.BeastAdventure.key(tx,ty)]});
      else if(sample.decoration===3)objects.push({kind:'rock',x:x+8,y:y+11,depth:y+11,h:hv,biome:type});
      else if(!window.BeastAdventure.isTree(sample))vegetation(c,x,y,sample.decoration,type);
    }
    if(game.wildlife){
      const animals=game.combat?game.combat.animals(bounds):game.wildlife.visible(bounds,game.time);game.animals=[];
      for(const animal of animals.slice(0,50)){
        if(!finitePosition(animal)||animal.x<minX||animal.x>maxX+1||animal.y<minY||animal.y>maxY+1)continue;
        game.animals.push(animal);const x=animal.x*TILE-camera.x,y=animal.y*TILE-camera.y;
        objects.push({kind:'animal',animal,x,y,depth:y});
      }
    }
    if(game.targeting&&!eligibleAnimals(game).length){cancelTargeting(game);combatMessage(game,'目标已离开攻击范围，已取消选择');}
    const b=game.state.beast,bx=b.x*TILE-camera.x,by=b.y*TILE-camera.y-elevation(b)*HEIGHT_PX,px=p.x*TILE-camera.x,py=p.y*TILE-camera.y-elevation(p)*HEIGHT_PX;
    const transition=game.mountTransition&&game.mountTransition.until>game.time&&!game.reducedMotion?game.mountTransition:null;
    const action={facing:game.facing,equipment:game.state.equipment,heldItem:game.state.inventory[game.state.selected],hurt:game.combat?.playerHurt||0,reducedMotion:game.reducedMotion,swing:game.swing?.until>game.time?{progress:game.reducedMotion?.5:clamp(1-(game.swing.until-game.time)/.32,0,1)}:null};
    objects.push({kind:'beast',x:bx,y:by,depth:b.y*TILE-camera.y+elevation(b)*.01+2});
    if(transition){
      const q=clamp((game.time-transition.start)/.42,0,1),ease=q*q*(3-2*q),fx=transition.from.x*TILE-camera.x,fy=transition.from.y*TILE-camera.y-elevation(transition.from)*HEIGHT_PX-(transition.wasMounted?18:0),targetY=py-(game.state.mounted?18:0);
      objects.push({kind:'player',x:fx+(px-fx)*ease,y:fy+(targetY-fy)*ease-Math.sin(q*Math.PI)*12,depth:Math.max(py,by)+3,riding:true});
    }else if(!game.state.mounted)objects.push({kind:'player',x:px,y:py,depth:p.y*TILE-camera.y+elevation(p)*.01+1});
    for(const e of game.state.adventure.entities){
      const x=e.x*TILE-camera.x,y=e.y*TILE-camera.y-elevation(e)*HEIGHT_PX;
      if(x>=-40&&x<=w+40&&y>=-20&&y<=h+45)objects.push({kind:'structure',entity:e,x,y,depth:e.y*TILE-camera.y+elevation(e)*.01});
    }
    drawTrails(game);drawAdventure(game,c,camera);
    for(const o of objects)objectShadow(c,o);
    objects.sort((a,b)=>a.depth-b.depth);
    for(const o of objects){
      if(o.kind==='tree'){const shake=impactOffset(game,o.impact);tree(c,o.x+shake,o.y,o.h,o.away?1:.52,o.biome);c.globalAlpha=1;damageCracks(c,o.x+shake,o.y-2,o.hits/3);}
      else if(o.kind==='structure')drawAdventureEntity(game,c,o.entity,o.x,o.y);
      else if(o.kind==='rock')rock(c,o.x,o.y,o.h,o.biome);
      else if(o.kind==='animal'){animalSurface(game,o.animal,o.x,o.y);game.wildlife.draw(c,o.animal,o.x,o.y,game.reducedMotion?0:game.time,{reducedMotion:game.reducedMotion});}
      else if(o.kind==='beast')beast(c,o.x,o.y,game.beastFacing,game.state.mounted?game.walkPhase:game.beastPhase,game.beastWalking,game.state.mounted&&!transition,game.reducedMotion?0:game.time,action);
      else player(c,o.x,o.y,game.facing,game.walkPhase,game.walking,!!o.riding,action);
    }
    for(const animal of game.animals||[])drawAnimalHealth(game,animal,animal.x*TILE-camera.x,animal.y*TILE-camera.y);
    drawCombatFeedback(game);
    drawAtmosphere(game,game.world.tile(p.x,p.y));
  }
  function frame(game,now) {
    if(game.destroyed)return;
    const dt=clamp((now-game.lastTime)/1000,0,.045);game.lastTime=now;
    if(game.mode==='play')game.time+=dt;
    step(game,dt);
    if(game.mode!=='map'){game.world.update(game.state.player.x,game.state.player.y,3);render(game);}
    syncAudio(game);
    if(now-game.hudTime>180){refreshHud(game);game.hudTime=now;}
    game.frame=requestAnimationFrame(t=>frame(game,t));
  }
  function cleanup(game) {
    if(!game||game.destroyed)return;
    game.destroyed=true;cancelAnimationFrame(game.frame);stopMapRender(game);clearMovement(game);
    game.disposers.forEach(fn=>fn());game.disposers=[];game.root.remove();
    if(typeof game.combat?.destroy==='function')game.combat.destroy();
    if(typeof game.wildlife?.destroy==='function')game.wildlife.destroy();
    if(typeof game.world.destroy==='function')game.world.destroy();
    if(active===game){active=null;document.body.classList.remove('beast-playing');sound('setScene','menu');sound('setPaused',false);}
  }
  async function start(options={}) {
    const token=++generation;cleanup(active);
    if(typeof window.BeastWorld!=='function')throw Error('地图程序尚未加载，请刷新页面后重试。');
    if(typeof window.BeastWildlife!=='function')throw Error('动物程序尚未加载，请刷新页面后重试。');
    if(typeof window.BeastCombat!=='function')throw Error('战斗程序尚未加载，请刷新页面后重试。');
    const seed=String(options.seed??'0').slice(0,128),world=new window.BeastWorld(seed,{version:worldVersionForState(seed,options.state)});
    let game;
    try {
      const state=restore(world,seed,options.state),root=createRoot(options.official===true),canvas=root.querySelector('.be-game-canvas');
      game={root,canvas,ctx:canvas.getContext('2d',{alpha:false}),world,state,seed,official:options.official===true,salt:Array.from(seed).reduce((n,s)=>Math.imul(n,31)+s.charCodeAt(0)|0,7),onSaveExit:options.onSaveExit,keys:new Set(),joystickInput:{pointerId:null,x:0,y:0},disposers:[],mode:'loading',ready:false,destroyed:false,saving:false,frame:0,mapFrame:0,mapRevision:0,fullscreenBusy:false,time:0,lastTime:performance.now(),hudTime:0,walkPhase:0,beastPhase:0,facing:1,beastFacing:1,walking:false,beastWalking:false};
      window.BeastCrafting?.restore(state,inventoryCapacity(state));game.falling=[];
      if(state.adventure.aboard){const boat=state.adventure.entities.find(e=>e.id===state.adventure.aboard&&e.kind==='boat');if(boat){state.player={x:boat.x,y:boat.y,z:0};state.beast={...state.player};state.mounted=false;}else state.adventure.aboard=null;}
      if(!game.ctx)throw Error('当前浏览器无法显示游戏画面。');
      game.wildlife=new window.BeastWildlife(seed,world);game.combat=new window.BeastCombat(world,game.wildlife,state.combat);delete state.combat;game.animals=[];game.damageEffects=[];
      active=game;game.controls=root.querySelector('.be-game-controls');game.modal=root.querySelector('.be-modal-layer');game.mount=root.querySelector('.be-mount-button');game.controls.inert=true;
      installPageLock(game);sound('setScene','game');syncAudio(game,true);installMotionPreference(game);
      root.querySelector('.be-world-name').textContent=String(options.name||'无名旅途');root.querySelector('.be-world-seed').textContent=`种子 ${seed}`;root.querySelector('.be-world-seed').title=`地图种子：${seed}`;
      resize(game);installInput(game);refreshHud(game);root.focus({preventScroll:true});
      const loadCanvas=root.querySelector('.be-loading-beast'),lc=loadCanvas.getContext('2d');
      const began=performance.now();let prepared=false;
      while(performance.now()-began<720||!prepared){
        if(token!==generation||game.destroyed)return false;
        world.update(state.player.x,state.player.y,8);
        const stats=world.stats?.()||{};
        prepared=typeof stats.nearbyReady==='boolean'?stats.nearbyReady:typeof world.isReady==='function'?world.isReady(state.player.x,state.player.y):true;
        const elapsed=performance.now()-began;
        root.querySelector('.be-load-track i').style.width=`${Math.min(prepared?100:90,15+elapsed/7)}%`;
        lc.clearRect(0,0,80,56);beast(lc,35,43,1,game.reducedMotion?0:elapsed/160,!game.reducedMotion,false,game.reducedMotion?0:elapsed/1000);
        render(game);
        if(elapsed>12000)throw Error('附近地图载入时间过长，请重新进入。');
        await new Promise(resolve=>setTimeout(resolve,24));
      }
      if(token!==generation||game.destroyed)return false;
      root.querySelector('.be-loading').remove();game.ready=true;game.mode='play';game.controls.inert=false;game.lastTime=performance.now();
      syncAudio(game,true);
      frame(game,performance.now());root.focus({preventScroll:true});
      if(document.hidden||game.blurredDuringLoad)showModal(game,'pause');
      return true;
    }catch(error){cleanup(game);if(!game&&typeof world.destroy==='function')world.destroy();throw error;}
  }
  window.BeastGame=Object.freeze({start,exit(){generation++;cleanup(active);},snapshot(){return active?snapshot(active):null;},get active(){return !!active&&!active.destroyed;}});
})();
