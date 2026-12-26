/* Beast Era bounded, active-time-only combat. No timers, terrain mutations,
 * loot or save deletion. Positions and ranges are in tiles, time in seconds.
 * new BeastCombat(world, wildlife, snapshot?)
 * update(dt, player, mounted, bounds) -> {died, damageTaken, healed}
 * animals(bounds) -> living wildlife at their true current positions
 * attack(id, player), inRange(animal, player), revive(), snapshot(), stats()
 * Do not call update or attack while paused. update(0) is completely inert.
 */
(function (root) {
  'use strict';
  const LIMIT=1000000000, CELL=6, MAX_HEALTH=20, PLAYER_DAMAGE=4;
  const PLAYER_REACH=1.8, PLAYER_COOLDOWN=.5, MAX_STATES=256, MAX_CHANGED=192, MAX_VISIBLE=50;
  const RESPAWN_TIME=120, LEASH=6, MAX_STEP=.1, MAX_FRAME=.25;
  const REGEN_DELAY=8, REGEN_INTERVAL=4, ANIMAL_REGEN_DELAY=12, ANIMAL_REGEN_INTERVAL=8;
  const PASSIVE='passive', RETALIATORY='retaliatory', AGGRESSIVE='aggressive';
  // Small values deliberately keep the health bars readable. Birds, fish and
  // insects do not hunt the player; large herbivores defend themselves.
  const rows=[
    ['rabbit',3,PASSIVE,0,1.6],['spotted_deer',10,PASSIVE,0,1.8],
    ['red_fox',7,RETALIATORY,2,1.45],['bison',20,RETALIATORY,4,1],
    ['wild_boar',14,RETALIATORY,3,1.4],['hedgehog',5,PASSIVE,0,.65],
    ['wild_horse',16,RETALIATORY,3,1.65],['butterfly',2,PASSIVE,0,1.1],
    ['gray_wolf',12,AGGRESSIVE,3,1.65],['brown_bear',22,RETALIATORY,4,1.05],
    ['squirrel',4,PASSIVE,0,1.5],['raccoon',8,RETALIATORY,2,1.1],
    ['badger',10,RETALIATORY,2,1.15],['owl',6,PASSIVE,0,1.5],
    ['woodpecker',4,PASSIVE,0,1.45],['red_panda',9,PASSIVE,0,1.1],
    ['camel',18,RETALIATORY,3,1.2],['fennec',5,PASSIVE,0,1.5],
    ['meerkat',5,PASSIVE,0,1.25],['tortoise',11,PASSIVE,0,.35],
    ['scorpion',4,RETALIATORY,1,.8],['gecko',3,PASSIVE,0,1.15],
    ['carp',5,PASSIVE,0,1.2],['salmon',7,PASSIVE,0,1.4],
    ['pufferfish',6,PASSIVE,0,.7],['ray',12,PASSIVE,0,1.1],
    ['sea_turtle',15,PASSIVE,0,.65],['mallard',6,PASSIVE,0,1.2],
    ['swan',10,RETALIATORY,2,1.15],['mountain_goat',11,RETALIATORY,2,1.3],
    ['ibex',13,RETALIATORY,3,1.3],['eagle',8,PASSIVE,0,1.7],
    ['marmot',6,PASSIVE,0,1.1],['snow_leopard',16,AGGRESSIVE,3,1.8],
    ['polar_bear',24,AGGRESSIVE,5,1.05],['arctic_fox',7,RETALIATORY,2,1.4],
    ['arctic_hare',4,PASSIVE,0,1.65],['reindeer',15,RETALIATORY,3,1.35],
    ['penguin',7,PASSIVE,0,.75],['seal',12,PASSIVE,0,.85],
    ['musk_ox',22,RETALIATORY,4,.95],['snowy_owl',7,PASSIVE,0,1.5],
    ['frog',3,PASSIVE,0,1],['crocodile',20,AGGRESSIVE,4,.95],
    ['heron',8,PASSIVE,0,1.2],['flamingo',8,PASSIVE,0,1.2],
    ['otter',9,RETALIATORY,2,1.3],['rock_agama',6,PASSIVE,0,1.1],
    ['lava_lizard',7,RETALIATORY,1,1.05],['darkling_beetle',2,PASSIVE,0,.6],
    ['giant_panda',22,RETALIATORY,3,0.8],
    ['golden_pheasant',6,PASSIVE,0,1.4],
    ['bamboo_rat',5,PASSIVE,0,0.9],
    ['golden_snub_nosed_monkey',9,RETALIATORY,2,1.5],
    ['pangolin',12,PASSIVE,0,0.65],
    ['bamboo_partridge',5,PASSIVE,0,1.25],
    ['masked_palm_civet',8,RETALIATORY,2,1.3],
    ['moon_moth',2,PASSIVE,0,0.9],
    ['bamboo_viper',5,RETALIATORY,1,0.85],
    ['red_billed_blue_magpie',5,PASSIVE,0,1.55],
    ['fiddler_crab',4,RETALIATORY,1,0.75],
    ['mudskipper',4,PASSIVE,0,0.85],
    ['proboscis_monkey',12,RETALIATORY,2,1.25],
    ['fishing_cat',13,AGGRESSIVE,2,1.45],
    ['scarlet_ibis',7,PASSIVE,0,1.25],
    ['spoonbill',8,PASSIVE,0,1.2],
    ['horseshoe_crab',9,PASSIVE,0,0.4],
    ['monitor_lizard',15,RETALIATORY,3,1.1],
    ['kingfisher',4,PASSIVE,0,1.65],
    ['mangrove_snake',7,RETALIATORY,2,0.95],
    ['yak',23,RETALIATORY,4,0.9],
    ['tibetan_antelope',11,PASSIVE,0,1.8],
    ['pika',3,PASSIVE,0,1.4],
    ['himalayan_monal',7,PASSIVE,0,1.3],
    ['bharal',13,RETALIATORY,2,1.35],
    ['tibetan_fox',8,RETALIATORY,2,1.4],
    ['lammergeier',10,PASSIVE,0,1.6],
    ['snow_finch',3,PASSIVE,0,1.5],
    ['kiang',17,RETALIATORY,3,1.7],
    ['apollo_butterfly',2,PASSIVE,0,1]
  ];
  const PROFILES=Object.freeze(Object.fromEntries(rows.map(([id,maxHealth,behavior,damage,speed])=>[
    id,Object.freeze({id,maxHealth,behavior,damage,speed,reach:.85,
      detection:behavior===AGGRESSIVE?4.2:0,attackInterval:damage>=4?1.8:1.35})
  ])));
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  const finite=(n,lo,hi,fallback)=>typeof n==='number'&&Number.isFinite(n)?clamp(n,lo,hi):fallback;
  const round=n=>Math.round(n*1000)/1000;
  function millitiles(value,anchor) {
    let n=Math.round((value-anchor)*1000);
    // Rounding beside a shoreline/tree must not move a valid saved position
    // into the adjacent blocked tile and make its injury fail validation.
    const restored=anchor+n/1000;
    if(Math.floor(restored)!==Math.floor(value))n+=restored>value?-1:1;
    return n;
  }
  const tick=(n,dt)=>Math.max(0,n-dt);
  const point=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Math.abs(p.x)<=LIMIT&&Math.abs(p.y)<=LIMIT;
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const verticalReach=(a,b)=>Math.abs((a.z??0)-(b.z??0))<=1.1;
  const inside=(p,b)=>p.x>=b.minX&&p.x<=b.maxX&&p.y>=b.minY&&p.y<=b.maxY;
  function boundsOf(bounds) {
    if(!bounds||!['minX','minY','maxX','maxY'].every(k=>Number.isFinite(bounds[k])))return null;
    if(bounds.minX>bounds.maxX||bounds.minY>bounds.maxY||bounds.maxX<-LIMIT||bounds.minX>LIMIT||bounds.maxY<-LIMIT||bounds.minY>LIMIT)return null;
    const b={minX:clamp(bounds.minX,-LIMIT,LIMIT),minY:clamp(bounds.minY,-LIMIT,LIMIT),maxX:clamp(bounds.maxX,-LIMIT,LIMIT),maxY:clamp(bounds.maxY,-LIMIT,LIMIT)};
    const x=(b.minX+b.maxX)/2,y=(b.minY+b.maxY)/2;
    b.minX=Math.max(b.minX,x-60);b.maxX=Math.min(b.maxX,x+60);
    b.minY=Math.max(b.minY,y-60);b.maxY=Math.min(b.maxY,y+60);return b;
  }
  function cellId(id) {
    if(typeof id!=='string'||id.length>24||! /^-?\d{1,9},-?\d{1,9}$/.test(id))return null;
    const [x,y]=id.split(',').map(Number);
    if(Math.abs(x)>166666667||Math.abs(y)>166666667||x+','+y!==id)return null;
    return {x,y};
  }
  function changed(s,p) {return s.health<p.maxHealth||s.respawn>0;}

  class BeastCombat {
    constructor(world,wildlife,saved) {
      if(!world||typeof world.sample!=='function'||!wildlife||typeof wildlife.visible!=='function')throw new TypeError('Combat requires a world and wildlife.');
      this.world=world;this.wildlife=wildlife;this.maxHealth=MAX_HEALTH;
      this.playerHealth=MAX_HEALTH;this.attackCooldown=0;this.playerHurt=0;
      this.regenDelay=0;this.regenProgress=0;this.invulnerable=0;this.time=0;
      this._states=new Map();this._view=new Map();this._lastBounds=null;this._cache=null;
      const catalogue=wildlife.constructor.SPECIES||root.BeastWildlife?.SPECIES||[];
      this._species=new Map(catalogue.map(s=>[s.id,s]));
      this._load(saved);
    }
    get dead(){return this.playerHealth<=0;}
    _invalidate(){this._cache=null;}
    _sample(x,y){return this.world.sample(clamp(Math.floor(x),-LIMIT,LIMIT),clamp(Math.floor(y),-LIMIT,LIMIT));}
    _habitat(species,x,y) {
      if(!species||Math.abs(x)>LIMIT||Math.abs(y)>LIMIT)return false;
      const sample=this._sample(x,y);
      return !!sample&&species.habitats.includes(sample.type)&&(species.aquatic?sample.type===0:
        sample.type!==0&&sample.passable!==false&&sample.decoration!==1&&sample.decoration!==3);
    }
    _line(a,b,allowWater=false) {
      // Bounded grid DDA visits EVERY crossed tile, even a tiny sliver at a
      // blocked corner. Exact corner ties check both orthogonal neighbors,
      // matching movement's no-diagonal-squeeze rule. Swimmers may be hit
      // from a bank, but water never becomes a terrestrial movement tile.
      if(!point(a)||!point(b)||distance(a,b)>8)return false;
      const clear=(x,y)=>{
        const s=this._sample(x,y);
        return !!s&&s.decoration!==1&&s.decoration!==3&&(allowWater||s.type!==0)&&
          (s.passable!==false||(allowWater&&s.type===0));
      };
      let x=Math.floor(a.x),y=Math.floor(a.y);
      const endX=Math.floor(b.x),endY=Math.floor(b.y),dx=b.x-a.x,dy=b.y-a.y;
      const stepX=Math.sign(dx),stepY=Math.sign(dy),deltaX=dx?1/Math.abs(dx):Infinity,deltaY=dy?1/Math.abs(dy):Infinity;
      let nextX=dx?((stepX>0?x+1:x)-a.x)/dx:Infinity;
      let nextY=dy?((stepY>0?y+1:y)-a.y)/dy:Infinity;
      if(!clear(x,y))return false;
      // An eight-tile segment crosses at most fourteen grid cells. The
      // hard cap also makes malformed/extreme inputs unable to overrun.
      for(let count=0;count<32;count++){
        if(x===endX&&y===endY)return true;
        if(Math.abs(nextX-nextY)<1e-12){
          if(!clear(x+stepX,y)||!clear(x,y+stepY))return false;
          x+=stepX;y+=stepY;nextX+=deltaX;nextY+=deltaY;
        } else if(nextX<nextY){x+=stepX;nextX+=deltaX;}
        else {y+=stepY;nextY+=deltaY;}
        if(!clear(x,y))return false;
      }
      return false;
    }
    inRange(animal,player) {
      return !this.dead&&point(player)&&point(animal)&&animal.health!==0&&verticalReach(animal,player)&&distance(animal,player)<=PLAYER_REACH+1e-9&&this._line(player,animal,!!animal.species?.aquatic);
    }
    _source(s) {
      if(s.source)return s.source;
      const species=this._species.get(s.speciesId);
      return {id:s.id,speciesId:s.speciesId,name:species?.name||s.speciesId,species,
        anchorX:s.anchorX,anchorY:s.anchorY,phase:0,roam:0,speed:.18,facing:1};
    }
    _decorate(source,state) {
      const p=PROFILES[source.speciesId];
      return {...source,x:state?state.x:source.x,y:state?state.y:source.y,
        facing:state?.facing||source.facing||1,health:state?state.health:p.maxHealth,
        maxHealth:p.maxHealth,behavior:p.behavior,hostile:!!state?.hostile,
        hurt:state?.hurt||0,dead:state?.health===0};
    }
    animals(bounds) {
      const b=boundsOf(bounds);if(!b)return [];
      const key=[b.minX,b.minY,b.maxX,b.maxY].join(',');
      if(this._cache?.key===key)return this._cache.animals.map(a=>({...a}));
      this._lastBounds=b;
      const result=new Map();
      for(const source of this.wildlife.visible(b,this.time)){
        if(!PROFILES[source.speciesId]||!point(source)||!cellId(source.id))continue;
        if(source.species)this._species.set(source.speciesId,source.species);
        const state=this._states.get(source.id);
        if(state){
          // A saved record must never change the actual seeded species.
          if(state.speciesId!==source.speciesId){this._states.delete(source.id);}
          else {state.source=source;if(state.health>0&&inside(state,b))result.set(source.id,this._decorate(source,state));continue;}
        }
        result.set(source.id,this._decorate(source,null));
      }
      // Chasers are selected by their CURRENT position, not by the ambient
      // spawn point. A camera edge cannot erase injuries or duplicate them.
      for(const s of this._states.values())if(s.health>0&&inside(s,b)&&!result.has(s.id))result.set(s.id,this._decorate(this._source(s),s));
      let animals=[...result.values()];
      if(animals.length>MAX_VISIBLE){
        const center={x:(b.minX+b.maxX)/2,y:(b.minY+b.maxY)/2};
        animals.sort((a,b)=>distance(a,center)-distance(b,center)||Number(!a.hostile)-Number(!b.hostile)||a.id.localeCompare(b.id));animals=animals.slice(0,MAX_VISIBLE);
      }
      animals.sort((a,b)=>a.y-b.y||a.id.localeCompare(b.id));
      this._view=new Map(animals.map(a=>[a.id,a]));this._cache={key,animals};
      return animals.map(a=>({...a}));
    }
    _ensure(animal) {
      let state=this._states.get(animal.id);if(state)return state;
      if(this._states.size>=MAX_STATES)return null;
      state={id:animal.id,speciesId:animal.speciesId,health:PROFILES[animal.speciesId].maxHealth,
        x:animal.x,y:animal.y,anchorX:animal.anchorX,anchorY:animal.anchorY,
        anger:0,attackCooldown:.5,regenDelay:0,regenProgress:0,respawn:0,hurt:0,flee:0,hostile:false,
        facing:animal.facing||1,source:animal};
      this._states.set(animal.id,state);return state;
    }
    _changedCount(){let count=0;for(const s of this._states.values())if(changed(s,PROFILES[s.speciesId]))count++;return count;}
    attack(id,player,bonusDamage=0) {
      if(this.dead)return {ok:false,reason:'dead'};
      if(this.attackCooldown>1e-9)return {ok:false,reason:'cooldown'};
      if(!this._cache&&this._lastBounds)this.animals(this._lastBounds);
      const animal=this._view.get(id);
      if(!animal||!point(player))return {ok:false,reason:'missing'};
      if(!verticalReach(animal,player)||distance(animal,player)>PLAYER_REACH+1e-9)return {ok:false,reason:'out_of_range'};
      if(!this._line(player,animal,!!animal.species?.aquatic))return {ok:false,reason:'blocked'};
      const existing=this._states.get(id),p=PROFILES[animal.speciesId];
      if((!existing||!changed(existing,p))&&this._changedCount()>=MAX_CHANGED)return {ok:false,reason:'capacity'};
      const s=this._ensure(animal);if(!s)return {ok:false,reason:'capacity'};
      if(s.health<=0)return {ok:false,reason:'missing'};
      const bonus=Number.isFinite(bonusDamage)?Math.max(0,Math.min(10,bonusDamage)):0;
      const damage=Math.min(s.health,PLAYER_DAMAGE+bonus);s.health-=damage;
      s.hurt=.22;s.regenDelay=ANIMAL_REGEN_DELAY;s.regenProgress=0;
      if(s.health<=0){s.respawn=RESPAWN_TIME;s.anger=0;s.flee=0;s.hostile=false;}
      else if(p.behavior!==PASSIVE){s.anger=14;s.hostile=true;}
      else s.flee=2.5;
      this.attackCooldown=PLAYER_COOLDOWN;this.regenDelay=REGEN_DELAY;this.regenProgress=0;
      this._invalidate();
      return {ok:true,damage,killed:s.health===0,target:this._decorate(this._source(s),s)};
    }
    _move(s,target,speed,dt,bounds) {
      const d=distance(s,target);if(d<.01)return;
      const step=Math.min(d,speed*dt),dx=(target.x-s.x)/d*step,dy=(target.y-s.y)/d*step;
      const species=this._source(s).species;
      const valid=(x,y)=>inside({x,y},bounds)&&Math.hypot(x-s.anchorX,y-s.anchorY)<=LEASH&&this._habitat(species,x,y);
      // Small substeps and separate axes prevent tunneling; a diagonal must
      // clear both orthogonal cells, preventing squeezing through corners.
      if(valid(s.x+dx,s.y+dy)&&valid(s.x+dx,s.y)&&valid(s.x,s.y+dy)){s.x+=dx;s.y+=dy;}
      else if(valid(s.x+dx,s.y))s.x+=dx;
      else if(valid(s.x,s.y+dy))s.y+=dy;
      if(Math.abs(dx)>.001)s.facing=dx<0?-1:1;
    }
    _hurt(damage) {
      if(this.dead||this.invulnerable>0||this.playerHurt>0)return 0;
      const actual=Math.min(this.playerHealth,damage);this.playerHealth-=actual;
      this.playerHurt=.65;this.regenDelay=REGEN_DELAY;this.regenProgress=0;return actual;
    }
    _step(dt,player,bounds) {
      const before=this.playerHealth;
      this.time=(this.time+dt)%86400;
      this.attackCooldown=tick(this.attackCooldown,dt);this.playerHurt=tick(this.playerHurt,dt);this.invulnerable=tick(this.invulnerable,dt);
      const playerRest=Math.max(0,dt-this.regenDelay);this.regenDelay=tick(this.regenDelay,dt);
      if(this.playerHealth<MAX_HEALTH&&this.playerHealth>0){
        this.regenProgress+=playerRest;
        while(this.regenProgress+1e-9>=REGEN_INTERVAL&&this.playerHealth<MAX_HEALTH){this.regenProgress-=REGEN_INTERVAL;this.playerHealth++;}
      }
      if(this.playerHealth>=MAX_HEALTH)this.regenProgress=0;
      const healed=this.playerHealth-before;
      for(const [id,s] of this._states){
        s.hurt=tick(s.hurt,dt);s.attackCooldown=tick(s.attackCooldown,dt);s.anger=tick(s.anger,dt);s.flee=tick(s.flee,dt);
        if(s.health<=0){s.respawn=tick(s.respawn,dt);if(s.respawn<=1e-9)this._states.delete(id);continue;}
        const rest=Math.max(0,dt-s.regenDelay);s.regenDelay=tick(s.regenDelay,dt);
        const p=PROFILES[s.speciesId];
        if(!s.hostile&&s.anger===0&&s.health<p.maxHealth){
          s.regenProgress+=rest;
          while(s.regenProgress+1e-9>=ANIMAL_REGEN_INTERVAL&&s.health<p.maxHealth){s.regenProgress-=ANIMAL_REGEN_INTERVAL;s.health++;}
        }
        if(s.health>=p.maxHealth)s.regenProgress=0;
        s.hostile=false;
        // Only unchanged, peaceful OFFSCREEN animals may return to their
        // deterministic ambient spawn without visibly teleporting. Injured
        // and dead records never get evicted to make space for an attack.
        if(!inside(s,bounds)&&!changed(s,p)&&s.anger===0&&s.flee===0&&s.hurt===0)this._states.delete(id);
      }
      this._invalidate();const animals=this.animals(bounds);let damageTaken=0;
      for(const animal of animals){
        const p=PROFILES[animal.speciesId];let s=this._states.get(animal.id);
        const near=distance(animal,player),homeDistance=Math.hypot(player.x-animal.anchorX,player.y-animal.anchorY);
        const willing=p.behavior===AGGRESSIVE?near<=p.detection||!!s?.anger:s?.anger>0;
        const hostile=p.behavior!==PASSIVE&&willing&&homeDistance<=LEASH&&this._line(animal,player,!!animal.species?.aquatic);
        if(hostile&&!s)s=this._ensure(animal);
        if(!s){
          // If all slots are occupied, a naturally aggressive animal can
          // still bite at its verified visible position. No fake chase or
          // discarded injury; the shared hurt grace caps contact damage.
          if(hostile&&near<=p.reach)damageTaken+=this._hurt(p.damage);
          continue;
        }
        s.hostile=hostile;
        if(hostile){
          s.anger=Math.max(s.anger,2);s.regenDelay=ANIMAL_REGEN_DELAY;s.regenProgress=0;
          if(near>p.reach*.85)this._move(s,player,p.speed,dt,bounds);
          if(verticalReach(s,player)&&distance(s,player)<=p.reach&&s.attackCooldown<=1e-9&&this._line(s,player,!!animal.species?.aquatic)){
            damageTaken+=this._hurt(p.damage);s.attackCooldown=p.attackInterval;
          }
        } else if(s.flee>0&&near<4){
          let dx=s.x-player.x,dy=s.y-player.y;if(Math.hypot(dx,dy)<.01){dx=1;dy=0;}
          this._move(s,{x:s.x+dx,y:s.y+dy},p.speed,dt,bounds);
        } else {
          this._move(s,{x:s.anchorX,y:s.anchorY},p.speed*.7,dt,bounds);
          if(!changed(s,p)&&s.anger===0&&s.flee===0&&s.hurt===0&&Math.hypot(s.x-s.anchorX,s.y-s.anchorY)<.15)this._states.delete(s.id);
        }
        if(this.dead)break;
      }
      this._invalidate();return {damageTaken,healed};
    }
    update(dt,player,mounted,bounds) {
      // Mounted and on foot intentionally use the same player health/sword.
      void mounted;
      const result={died:false,damageTaken:0,healed:0},b=boundsOf(bounds||this._lastBounds);
      if(!Number.isFinite(dt)||dt<=0||this.dead||!point(player)||!b)return result;
      let remaining=Math.min(dt,MAX_FRAME);
      while(remaining>1e-9&&!this.dead){
        const step=Math.min(remaining,MAX_STEP),part=this._step(step,player,b);
        result.damageTaken+=part.damageTaken;result.healed+=part.healed;remaining-=step;
      }
      result.died=this.dead;return result;
    }
    revive() {
      this.playerHealth=MAX_HEALTH;this.attackCooldown=0;this.playerHurt=0;
      this.invulnerable=3;this.regenDelay=REGEN_DELAY;this.regenProgress=0;
      for(const s of this._states.values()){s.anger=0;s.hostile=false;s.attackCooldown=Math.max(s.attackCooldown,3);}
      this._invalidate();return this.playerHealth;
    }
    snapshot() {
      // Relative millitiles + a one-number spawn-tile offset keep even
      // +/-1e9 coordinates compact. 256 worst-case records stay below32KiB.
      const states=[];
      for(const s of this._states.values()){
        const cell=cellId(s.id);if(!cell)continue;
        const ox=Math.floor(s.anchorX)-cell.x*CELL,oy=Math.floor(s.anchorY)-cell.y*CELL;
        if(ox<0||ox>=CELL||oy<0||oy>=CELL)continue;
        states.push([s.id,s.speciesId,s.health,millitiles(s.x,s.anchorX),millitiles(s.y,s.anchorY),ox+oy*CELL,
          Math.ceil(s.anger*1000),Math.ceil(s.attackCooldown*1000),Math.ceil(s.regenDelay*1000),Math.floor(s.regenProgress*1000),
          Math.ceil(s.respawn*1000),Math.ceil(s.hurt*1000),Math.ceil(s.flee*1000)]);
      }
      return {version:1,time:round(this.time),playerHealth:this.playerHealth,attackCooldown:round(this.attackCooldown),
        playerHurt:round(this.playerHurt),regenDelay:round(this.regenDelay),regenProgress:round(this.regenProgress),invulnerable:round(this.invulnerable),states};
    }
    _load(saved) {
      if(!saved||typeof saved!=='object')return;
      if(Number.isFinite(saved.version)&&saved.version>1)throw new RangeError('This combat save needs a newer game version.');
      if(saved.version!==1)return;
      this.time=finite(saved.time,0,86399.999,0);this.playerHealth=Math.round(finite(saved.playerHealth,0,MAX_HEALTH,MAX_HEALTH));
      this.attackCooldown=finite(saved.attackCooldown,0,PLAYER_COOLDOWN,0);this.playerHurt=finite(saved.playerHurt,0,.65,0);
      this.regenDelay=finite(saved.regenDelay,0,REGEN_DELAY,0);this.regenProgress=finite(saved.regenProgress,0,REGEN_INTERVAL-.001,0);
      this.invulnerable=finite(saved.invulnerable,0,3,0);
      if(!Array.isArray(saved.states))return;
      for(const row of saved.states.slice(0,MAX_STATES)){
        if(!Array.isArray(row)||row.length!==13)continue;
        const cell=cellId(row[0]),p=PROFILES[row[1]],species=this._species.get(row[1]);
        if(!cell||!p||!species||this._states.has(row[0])||!row.slice(2).every(Number.isFinite))continue;
        if(!Number.isInteger(row[2])||row[2]<0||row[2]>p.maxHealth||!Number.isInteger(row[5])||row[5]<0||row[5]>=36)continue;
        const anchorX=cell.x*CELL+row[5]%CELL+.5,anchorY=cell.y*CELL+Math.floor(row[5]/CELL)+.5;
        const x=anchorX+row[3]/1000,y=anchorY+row[4]/1000;
        const source=typeof this.wildlife.resolve==='function'?this.wildlife.resolve(row[0]):null;
        if(typeof this.wildlife.resolve==='function'&&(!source||source.speciesId!==row[1]||source.anchorX!==anchorX||source.anchorY!==anchorY))continue;
        if(Math.abs(anchorX)>LIMIT+.5||Math.abs(anchorY)>LIMIT+.5||!point({x,y})||Math.hypot(row[3],row[4])>LEASH*1000+1||!this._habitat(species,x,y))continue;
        const health=row[2],s={id:row[0],speciesId:row[1],health,x,y,anchorX,anchorY,
          anger:finite(row[6]/1000,0,14,0),attackCooldown:finite(row[7]/1000,0,3,0),regenDelay:finite(row[8]/1000,0,ANIMAL_REGEN_DELAY,0),
          regenProgress:finite(row[9]/1000,0,ANIMAL_REGEN_INTERVAL-.001,0),respawn:health===0?finite(row[10]/1000,.001,RESPAWN_TIME,RESPAWN_TIME):0,
          hurt:finite(row[11]/1000,0,.22,0),flee:finite(row[12]/1000,0,2.5,0),hostile:false,facing:1,source};
        if(p.behavior===PASSIVE)s.anger=0;
        this._states.set(s.id,s);
      }
    }
    stats(){return {trackedAnimals:this._states.size,changedAnimals:this._changedCount(),visibleAnimals:this._view.size,maxVisible:MAX_VISIBLE,maxTracked:MAX_STATES,maxChanged:MAX_CHANGED,speciesCount:Object.keys(PROFILES).length};}
    destroy(){this._states.clear();this._view.clear();this._cache=null;this._lastBounds=null;}
  }
  Object.assign(BeastCombat,{PROFILES,MAX_HEALTH,PLAYER_DAMAGE,PLAYER_REACH,PLAYER_COOLDOWN,MAX_STATES,MAX_CHANGED,MAX_VISIBLE,RESPAWN_TIME,LEASH,REGEN_DELAY,REGEN_INTERVAL});
  root.BeastCombat=BeastCombat;
  if(typeof module!=='undefined'&&module.exports)module.exports=BeastCombat;
})(typeof window!=='undefined'?window:globalThis);
