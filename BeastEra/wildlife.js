/* Beast Era ambient wildlife. Terrain is read, never changed.
 * Browser: window.BeastWildlife. Node: globalThis.BeastWildlife.
 * new BeastWildlife(seed, world).visible({minX,minY,maxX,maxY}, timeSeconds)
 * returns tile-space foot positions. draw(ctx, animal, pixelX, pixelY, time)
 * draws a crisp native-resolution sprite, ready for the game's depth sort.
 * Exactly 80 species; viewport-only deterministic spawning, no simulation
 * of the 800-tile terrain-loading circle, combat, drops, or saved entities.
 * resolve(cellId) verifies saved combat records against their seeded spawn.
 */
(function (root) {
  'use strict';
  const CELL = 6, LIMIT = 1000000000, MAX_VISIBLE = 50;
  const MAX_CELLS = 512, MAX_CACHE = 768, MAX_SPAN = 120;
  const UNIT = 1 / 4294967296;
  const INK = '#303d38';
  const definition = (id, name, habitats, shape, body, light, shade, mark) => Object.freeze({
    id, name, habitats: Object.freeze(habitats), shape,
    colors: Object.freeze({ body, light, shade, mark, ink: INK }),
    aquatic: habitats.length === 1 && habitats[0] === 0
  });
  // Terrain: water 0, sand 1, grass 2, forest 3, stone 4,
  // snow 5, swamp 6, volcanic rock 7, bamboo 8, mangrove 9, alpine 10. Lava/blocked decorations are excluded.
  const SPECIES = Object.freeze([
    definition('rabbit', '野兔', [2,3], 'rabbit', '#bcb494','#e4d7ad','#817b68','#e4a39a'),
    definition('spotted_deer', '梅花鹿', [2,3], 'deer', '#b58c55','#d5b67c','#775f42','#efe3bb'),
    definition('red_fox', '赤狐', [2,3], 'fox', '#bf743e','#d99855','#754c36','#f0ddba'),
    definition('bison', '野牛', [2], 'bison', '#78664a','#a18a5e','#514634','#c6bc91'),
    definition('wild_boar', '野猪', [2,3], 'boar', '#85745d','#a08b6c','#584d3f','#eee0ad'),
    definition('hedgehog', '刺猬', [2,3], 'hedgehog', '#8f8060','#c4ae7c','#5b5342','#dfc59a'),
    definition('wild_horse', '野马', [2], 'horse', '#ac8254','#cba570','#69503c','#423e34'),
    definition('butterfly', '蝴蝶', [2,3], 'butterfly', '#d6ab62','#f6da8a','#9c6951','#766b96'),
    definition('gray_wolf', '灰狼', [3,4], 'wolf', '#92978b','#bdc0a7','#606c63','#ded7b5'),
    definition('brown_bear', '棕熊', [3], 'bear', '#87684b','#a8875a','#5c4938','#c9af82'),
    definition('squirrel', '松鼠', [3], 'squirrel', '#b9844d','#d9ac71','#815734','#f0cf91'),
    definition('raccoon', '浣熊', [3,6], 'raccoon', '#939487','#c3c0a5','#60685e','#373f3b'),
    definition('badger', '獾', [3], 'badger', '#7d837a','#b3b8a3','#50594f','#e4dfc3'),
    definition('owl', '雕鸮', [3], 'owl', '#a0875c','#d7c294','#685a42','#e2bd65'),
    definition('woodpecker', '啄木鸟', [3], 'woodpecker', '#536252','#9da78a','#33473f','#c66b51'),
    definition('red_panda', '小熊猫', [3], 'raccoon', '#b87343','#d59b60','#754a36','#edcf98'),
    definition('camel', '骆驼', [1], 'camel', '#b49b67','#d5bd83','#807249','#e4cf97'),
    definition('fennec', '耳廓狐', [1], 'fox', '#c9b780','#eddaa1','#978761','#e8c1a0'),
    definition('meerkat', '狐獴', [1], 'meerkat', '#ad9769','#d4bc85','#7e7151','#4b4d40'),
    definition('tortoise', '陆龟', [1,2], 'tortoise', '#839269','#acb77e','#55684c','#d0be7d'),
    definition('scorpion', '蝎子', [1,7], 'scorpion', '#a58c58','#d0b477','#6f6043','#d5c38c'),
    definition('gecko', '壁虎', [1,4], 'lizard', '#b7a06b','#debf83','#82734f','#cc8156'),
    definition('carp', '锦鲤', [0], 'fish', '#d8a45c','#f2d68b','#a7764d','#d8754e'),
    definition('salmon', '鲑鱼', [0], 'fish', '#b8b6a1','#dfd8bc','#718d83','#ce9180'),
    definition('pufferfish', '河豚', [0], 'pufferfish', '#bdbb75','#e5d99a','#7e9367','#d9cc88'),
    definition('ray', '鳐鱼', [0], 'ray', '#7e9c9a','#b0c2ad','#537a7c','#c9cbb2'),
    definition('sea_turtle', '海龟', [0], 'turtle', '#7b9774','#b4bd87','#506e63','#c9bd7d'),
    definition('mallard', '绿头鸭', [0], 'duck', '#aaa487','#d1c9a5','#626f60','#497f65'),
    definition('swan', '天鹅', [0], 'swan', '#e6e3ca','#fff0cf','#b2baa6','#d4a45a'),
    definition('mountain_goat', '山羊', [4], 'goat', '#c4c4a6','#e7dfbd','#8c9786','#665c43'),
    definition('ibex', '北山羊', [4], 'goat', '#a9946d','#ccb78b','#75684f','#c8bb92'),
    definition('eagle', '金雕', [4,7], 'eagle', '#8a7351','#baa26c','#524b3a','#e4cb87'),
    definition('marmot', '旱獭', [4,2], 'marmot', '#a2916d','#cbb78a','#776c53','#eee0b7'),
    definition('snow_leopard', '雪豹', [4,5], 'cat', '#b5b9ae','#e0deca','#798c85','#4f6767'),
    definition('polar_bear', '北极熊', [5], 'bear', '#dedfcd','#fbf3d9','#b0c0ba','#718984'),
    definition('arctic_fox', '北极狐', [5], 'fox', '#d9e2d8','#f7f4e1','#a3b9bc','#758c91'),
    definition('arctic_hare', '雪兔', [5], 'rabbit', '#e0e7da','#fff8e0','#b5c4c1','#697e83'),
    definition('reindeer', '驯鹿', [5], 'deer', '#978776','#c2b49a','#685f54','#e3d8b7'),
    definition('penguin', '企鹅', [5], 'penguin', '#465b61','#73878a','#2e424a','#efc777'),
    definition('seal', '海豹', [5], 'seal', '#aebbb4','#dae0c9','#7f999a','#5a797f'),
    definition('musk_ox', '麝牛', [5], 'bison', '#776b56','#a19473','#514b40','#e1d2a8'),
    definition('snowy_owl', '雪鸮', [5], 'owl', '#dbe1ce','#fff3d3','#9eafa4','#d4b45c'),
    definition('frog', '青蛙', [6], 'frog', '#86a05d','#bed081','#536e49','#e7d8a3'),
    definition('crocodile', '鳄鱼', [6], 'crocodile', '#7e9062','#acb57a','#536d52','#dcd4a2'),
    definition('heron', '苍鹭', [6], 'wader', '#98ada6','#d0d7bc','#647f7b','#ceb67a'),
    definition('flamingo', '火烈鸟', [6], 'wader', '#cf9e8c','#edc3a6','#a4716b','#f0d7ba'),
    definition('otter', '水獭', [6], 'otter', '#937b57','#baa079','#655d46','#ded0a1'),
    definition('rock_agama', '岩鬣蜥', [4,7], 'lizard', '#849e9a','#adc1aa','#5a7777','#c18e62'),
    definition('lava_lizard', '熔岩蜥蜴', [1,7], 'lizard', '#9c9280','#bcb59b','#675f56','#c27c58'),
    definition('darkling_beetle', '拟步甲', [1,7], 'beetle', '#515c55','#839083','#313e39','#b7a778'),
    definition('giant_panda', '大熊猫', [8], 'panda', '#d8d7bf','#f3edda','#444b42','#343d38'),
    definition('golden_pheasant', '红腹锦鸡', [8], 'pheasant', '#c05e40','#e4c25f','#724933','#998755'),
    definition('bamboo_rat', '竹鼠', [8], 'marmot', '#9b8d76','#c9b99b','#6f6455','#e8d7bb'),
    definition('golden_snub_nosed_monkey', '川金丝猴', [8], 'monkey', '#b88d4e','#e2bc76','#796143','#92aca0'),
    definition('pangolin', '中华穿山甲', [8], 'pangolin', '#a38e64','#c9b684','#72644a','#d7c99c'),
    definition('bamboo_partridge', '竹鸡', [8], 'pheasant', '#a99a73','#d1c69c','#6d7256','#9b5542'),
    definition('masked_palm_civet', '花面狸', [8], 'raccoon', '#96927b','#c2baa0','#5e6456','#e5d8b5'),
    definition('moon_moth', '月亮蛾', [8], 'moth', '#a4c58b','#d9e4ab','#668963','#dbc47d'),
    definition('bamboo_viper', '竹叶青', [8], 'snake', '#72974f','#a8c575','#476a40','#ddc876'),
    definition('red_billed_blue_magpie', '红嘴蓝鹊', [8], 'magpie', '#698c9d','#a5bdc4','#3c5764','#c87955'),
    definition('fiddler_crab', '招潮蟹', [9], 'crab', '#ba8655','#dfb77c','#765d43','#e7c894'),
    definition('mudskipper', '弹涂鱼', [9], 'mudskipper', '#91a192','#c0c9a9','#5e756b','#d6c999'),
    definition('proboscis_monkey', '长鼻猴', [9], 'monkey', '#aa7953','#d5a676','#70513e','#dfae8a'),
    definition('fishing_cat', '渔猫', [9], 'cat', '#aaa78b','#d3cfb0','#72796b','#4a6056'),
    definition('scarlet_ibis', '美洲红鹮', [9], 'wader', '#c57458','#e5a07a','#934e42','#ddbd85'),
    definition('spoonbill', '琵鹭', [9], 'wader', '#d3d7c0','#f4ebce','#9daea0','#586e65'),
    definition('horseshoe_crab', '鲎', [9], 'horseshoe', '#8b9277','#b6b995','#5c6854','#cabc8c'),
    definition('monitor_lizard', '水巨蜥', [9], 'lizard', '#697e60','#a3ac79','#455b47','#d2be79'),
    definition('kingfisher', '翠鸟', [9], 'magpie', '#4f9696','#91c0b3','#355e66','#c99255'),
    definition('mangrove_snake', '红树林蛇', [9], 'snake', '#526454','#8a9d75','#334a3d','#d9bb61'),
    definition('yak', '牦牛', [10], 'bison', '#685b48','#9c8866','#453e34','#d9c79b'),
    definition('tibetan_antelope', '藏羚羊', [10], 'antelope', '#bfa77e','#e4d1a7','#83755a','#514e41'),
    definition('pika', '鼠兔', [10], 'pika', '#b3a38a','#d9c8a7','#7e7360','#ebdabb'),
    definition('himalayan_monal', '棕尾虹雉', [10], 'pheasant', '#598b7c','#9db79a','#3f625d','#c49b59'),
    definition('bharal', '岩羊', [10], 'goat', '#929e99','#c2c8b4','#657671','#555a4f'),
    definition('tibetan_fox', '藏狐', [10], 'fox', '#ba9d70','#dec8a0','#7e735c','#d2ccaa'),
    definition('lammergeier', '胡兀鹫', [10], 'eagle', '#b19b74','#d9c49a','#655d4b','#473f35'),
    definition('snow_finch', '雪雀', [10], 'magpie', '#b7c0b3','#e2e4cd','#73867c','#bbaa74'),
    definition('kiang', '藏野驴', [10], 'horse', '#b88c63','#e2caa3','#795e47','#4b483c'),
    definition('apollo_butterfly', '阿波罗绢蝶', [10], 'butterfly', '#e1dfc3','#f8edcd','#999d85','#c37e62')
  ]);
  const POOLS = Object.freeze(Array.from({length:11}, (_, type) => Object.freeze(SPECIES.filter(s => s.habitats.includes(type)))));
  const BY_ID = new Map(SPECIES.map(s => [s.id, s]));
  function mix(n) { n ^= n >>> 16; n = Math.imul(n, 0x7feb352d); n ^= n >>> 15; n = Math.imul(n, 0x846ca68b); return (n ^ n >>> 16) >>> 0; }
  function seedHash(seed) { let h = 2166136261; for (let i=0;i<seed.length;i++) h=Math.imul(h^seed.charCodeAt(i),16777619); return mix(h); }
  function hash(x,y,salt) { return mix(Math.imul(x,0x1f123bb5)^Math.imul(y,0x5f356495)^salt); }
  function safeTime(time) { return Number.isFinite(time) ? time % 86400 : 0; }
  function compatible(sample,species) {
    return sample && species.habitats.includes(sample.type)
      && (sample.type === 0 ? species.aquatic : sample.passable !== false && sample.decoration !== 1 && sample.decoration !== 3);
  }

  // Hand-built pixel silhouettes, compressed into horizontal runs once at load.
  // Distinct anatomy (antlers, masks, fins, shells, wings, ears, tails) keeps
  // the catalogue recognizable rather than recoloring one generic sprite.
  function makeSprite(s, frame) {
    const pixels = new Map(), c=s.colors, shape=s.shape;
    const r=(x,y,w,h,color)=>{for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++)pixels.set(xx+','+yy,{x:xx,y:yy,color});};
    const eye=(x,y)=>{r(x,y,1,1,c.ink);};
    const body=(x,y,w,h)=>{r(x,y+1,w,h-2,c.shade);r(x+1,y,w-2,h,c.body);r(x+2,y+1,w-4,2,c.light);};
    const leg=(x,y,h)=>{r(x,y,2,h,c.shade);r(x,y+h-1,3,1,c.ink);};
    const stride=[0,1,0,-1][frame%4];
    if (shape==='panda') {
      leg(-8-stride,-6,6);leg(5+stride,-6,6);body(-11,-16,23,12);r(-6,-15,6,11,c.shade);
      body(5,-19,13,12);r(5,-21,4,4,c.shade);r(14,-21,4,4,c.shade);r(7,-16,3,4,c.mark);r(13,-16,3,4,c.mark);r(10,-11,5,3,c.light);r(12,-11,2,1,c.ink);eye(8,-15);eye(14,-15);
    } else if (shape==='monkey') {
      body(-6,-13,12,10);leg(-4-stride,-5,5);leg(4+stride,-7,7);body(2,-21,10,9);r(4,-19,7,6,c.mark);r(0,-18,3,3,c.shade);r(6,-12,3,9,c.shade);eye(9,-18);
      r(-11,-10,6,2,c.body);r(-14,-15,3,7,c.body);r(-14,-17,7,2,c.light);r(-9,-16,2,3,c.body);
      if(s.id==='proboscis_monkey'){r(9,-17,5,6,c.mark);r(12,-14,3,3,c.mark);}else{r(2,-23,3,3,c.light);r(5,-22,2,2,c.light);}
    } else if (shape==='pangolin') {
      body(-8,-10,15,9);r(5,-7,6,5,c.body);r(10,-5,4,2,c.light);eye(9,-6);leg(-5-stride,-2,2);leg(4+stride,-2,2);
      r(-14,-6,7,4,c.shade);r(-19,-4,6,2,c.body);r(-22,-3,4,1,c.light);
      for(let y=-10;y<-2;y+=3)for(let x=-7+(y%2);x<6;x+=4){r(x,y,3,1,c.light);r(x+2,y+1,1,2,c.shade);}
    } else if (shape==='pheasant'||shape==='magpie') {
      const long=s.id==='golden_pheasant'||s.id==='red_billed_blue_magpie';
      leg(-2-stride,-4,4);leg(3+stride,-4,4);body(-7,-12,14,8);body(3,-19,8,9);r(10,-15,5,2,c.mark);eye(8,-17);r(-5,-11,8,4,c.shade);r(-4,-11,5,1,c.light);
      r(-14,-10,8,3,c.body);r(long?-23:-17,-9,long?12:7,2,c.shade);r(long?-22:-15,-7,long?10:5,2,c.light);
      if(s.id==='golden_pheasant'){r(2,-22,10,3,c.light);r(2,-19,2,8,c.mark);r(-3,-8,7,3,c.body);}
      if(s.id==='bamboo_partridge'){r(3,-17,7,2,c.mark);r(-5,-8,2,1,c.mark);r(0,-7,2,1,c.mark);}
      if(s.id==='himalayan_monal'){r(5,-24,1,6,c.shade);r(4,-25,3,2,c.light);r(-7,-7,7,2,c.mark);}
      if(s.id==='kingfisher'){r(10,-15,8,1,c.shade);r(4,-13,4,5,c.mark);r(3,-20,6,2,c.light);}
      if(s.id==='snow_finch'){r(4,-19,7,2,c.shade);r(-5,-10,7,2,c.light);r(5,-11,4,2,c.light);}
    } else if (shape==='snake') {
      r(-13,-3,17,3,c.body);r(-14,-6,4,4,c.shade);r(-11,-8,15,3,c.body);r(2,-10,4,7,c.body);body(2,-14,10,6);eye(9,-12);r(11,-10,4,1,c.mark);
      for(let x=-10;x<3;x+=4){r(x,-7,2,2,c.mark);r(x+2,-3,2,2,c.light);}r(-17,-2+stride,5,1,c.light);
    } else if (shape==='crab') {
      for(let i=0;i<3;i++){r(-9-i,-5+i*3+stride,5,1,c.shade);r(5,-5+i*3-stride,5+i,1,c.shade);}
      body(-6,-8,13,7);r(-5,-11,2,4,c.light);r(3,-11,2,4,c.light);eye(-4,-11);eye(4,-11);
      r(-10,-12,4,7,c.body);r(-15,-18,8,6,c.mark);r(-16,-18,3,3,c.light);r(-10,-20,3,3,c.light);r(7,-11,3,5,c.body);r(8,-13,4,2,c.mark);
    } else if (shape==='horseshoe') {
      body(-8,-12,17,11);r(-6,-15,13,5,c.body);r(-4,-14,9,2,c.light);r(-9,-10,2,10,c.shade);r(8,-10,2,10,c.shade);r(-6,-2,4,2,c.body);r(3,-2,4,2,c.body);r(0,-1,1,12,c.shade);r(1,9,1,3,c.light);eye(-5,-10);eye(5,-10);
    } else if (shape==='mudskipper') {
      body(-8,-7,17,7);r(-14,-5,7,3,c.shade);r(-17,-4,4,1,c.light);r(-3,-10,4,5,c.light);r(4,-10,4,5,c.light);eye(-1,-9);eye(6,-9);r(-6,-1+stride,5,2,c.mark);r(5,-1-stride,5,2,c.mark);r(-6,-6,9,1,c.mark);r(8,-3,3,1,c.ink);
    } else if (shape==='pika') {
      body(-5,-9,11,9);body(2,-12,8,7);r(2,-15,3,4,c.body);r(7,-14,3,3,c.light);r(5,-6,5,2,c.mark);r(-4-stride,-1,4,2,c.shade);r(4+stride,-1,4,2,c.shade);eye(7,-10);
    } else if (shape==='antelope') {
      leg(-7-stride,-8,8);leg(3+stride,-8,8);body(-9,-15,17,8);r(4,-20,4,10,c.body);body(5,-23,8,6);r(11,-20,4,2,c.body);eye(10,-21);r(5,-33,1,12,c.shade);r(8,-35,1,13,c.mark);r(4,-35,1,4,c.shade);r(7,-37,1,4,c.mark);r(-7,-10,10,2,c.light);r(-12,-13,4,2,c.shade);
    } else if (shape==='moth') {
      const wing=[0,1,2,1][frame%4];body(-11+wing,-12,10-wing,9);body(3,-12,10-wing,9);r(-8,-4,5,5,c.body);r(4,-4,5,5,c.body);r(-6,0,2,7,c.light);r(6,0,2,7,c.light);r(-7,-10,3,3,c.mark);r(6,-10,3,3,c.mark);eye(-6,-9);eye(7,-9);r(0,-11,2,12,c.shade);r(-2,-14,3,2,c.light);r(2,-14,3,2,c.light);
    } else if (shape==='rabbit') {
      body(-5,-7,9,7);r(2,-9,5,5,c.body);r(3,-8,3,2,c.light);
      r(2,-15,2,7,c.body);r(5,-14,2,6,c.light);r(3,-14,1,4,c.mark);
      r(-7,-4,3,3,c.light);r(-4,-1,4,2,c.shade);r(3+stride,-1,3,1,c.shade);eye(5,-7);
      if(s.id==='arctic_hare'){r(2,-16,2,2,c.mark);r(5,-15,2,2,c.mark);r(-5,-8,6,2,c.light);}
    } else if (shape==='deer'||shape==='horse'||shape==='goat'||shape==='camel') {
      const long=shape==='horse'||shape==='camel', h=shape==='goat'?5:7;
      leg(-7-stride,-h,h);leg(2+stride,-h,h);r(-7,-h,2,1,c.body);
      body(-9,-h-7,long?18:16,8);r(4,-h-12,4,9,c.body);r(5,-h-13,6,5,c.body);r(9,-h-11,4,3,c.body);r(6,-h-12,3,1,c.light);eye(9,-h-11);
      r(4,-h-15,2,3,c.light);r(-12,-h-5,4,2,c.shade);
      if(shape==='horse'){r(-12,-h-5,2,6,c.mark);r(3,-h-13,2,9,c.mark);r(9,-h-9,4,2,c.shade);r(5,-h-16,2,3,c.body);}
      if(shape==='camel'){r(-6,-h-10,5,4,c.body);r(-5,-h-12,3,3,c.light);r(0,-h-11,4,4,c.body);r(1,-h-13,2,3,c.light);r(5,-h-16,3,6,c.body);r(6,-h-17,5,4,c.body);r(10,-h-15,3,2,c.body);eye(9,-h-15);}
      if(shape==='deer'){
        r(5,-h-18,1,5,c.shade);r(4,-h-19,1,3,c.shade);r(3,-h-17,3,1,c.shade);r(8,-h-17,1,4,c.shade);r(8,-h-18,3,1,c.shade);r(10,-h-20,1,3,c.shade);
        if(s.id==='spotted_deer'){for(const [x,y] of [[-6,-h-5],[-2,-h-5],[-4,-h-2],[0,-h-3]])r(x,y,1,1,c.mark);}
        else {r(-2,-h-5,5,4,c.mark);r(0,-h-22,1,4,c.mark);r(0,-h-19,5,1,c.mark);r(2,-h-21,1,3,c.mark);r(9,-h-21,4,1,c.mark);r(12,-h-23,1,3,c.mark);}
      }
      if(shape==='goat'){
        r(9,-h-7,2,4,c.light);r(5,-h-17,2,3,c.mark);r(4,-h-18,2,2,c.mark);
        if(s.id==='ibex'){r(2,-h-20,4,2,c.mark);r(0,-h-19,2,4,c.mark);r(-1,-h-17,2,3,c.mark);r(6,-h-19,2,4,c.mark);}
        else {r(7,-h-17,1,4,c.shade);r(-5,-h-6,8,2,c.light);}
      }
    } else if (shape==='fox'||shape==='wolf'||shape==='cat') {
      const fluffy=s.id==='arctic_fox', big=shape!=='fox';
      leg(-5-stride,-4,4);leg(3+stride,-4,4);body(-7,fluffy?-11:-10,big?16:14,fluffy?8:7);
      body(4,-13,big?8:7,7);r(9,-9,4,3,c.body);r(10,-9,3,1,c.light);eye(8,-11);r(12,-8,1,1,c.ink);
      r(4,-16,2,4,c.shade);r(5,-15,1,3,c.light);r(8,-16,2,4,c.body);
      r(-12,-8,6,4,c.body);r(-15,-10,4,4,c.light);r(-16,-11,2,3,c.mark);
      if(shape==='fox'){r(6,-7,5,2,fluffy?c.light:c.mark);r(-15,-9,3,3,fluffy?c.light:c.mark);}
      if(s.id==='fennec'){r(3,-20,3,7,c.body);r(4,-19,1,5,c.mark);r(8,-19,3,6,c.light);r(9,-18,1,4,c.mark);}
      if(shape==='wolf'){r(-9,-11,5,2,c.shade);r(2,-12,3,3,c.light);r(6,-8,5,2,c.mark);}
      if(shape==='cat'){r(-16,-8,3,6,c.body);r(-15,-4,5,2,c.body);for(const [x,y] of [[-5,-8],[-1,-9],[2,-7],[7,-12],[-12,-7],[-15,-5]]){r(x,y,2,1,c.mark);r(x+1,y+1,1,1,c.mark);}}
    } else if (shape==='bison'||shape==='bear'||shape==='boar') {
      const ox=shape==='bison';
      leg(-7-stride,-5,5);leg(4+stride,-5,5);body(-11,ox?-15:-14,22,11);body(6,-14,9,9);r(12,-10,4,4,c.body);r(12,-9,3,2,c.light);eye(11,-12);r(15,-9,1,2,c.ink);
      r(-13,-9,3,2,c.shade);
      if(ox){r(-2,-18,9,5,c.body);r(0,-17,6,2,c.light);r(8,-17,3,3,c.mark);r(11,-18,2,3,c.mark);r(6,-7,6,4,c.shade);}
      if(shape==='bear'){r(7,-16,3,3,c.shade);r(12,-16,2,3,c.body);r(6,-8,8,3,c.body);if(s.id==='polar_bear'){r(3,-14,7,2,c.light);r(-8,-11,10,3,c.light);}}
      if(shape==='boar'){for(let x=-8;x<6;x+=3)r(x,-16,2,3,c.shade);r(11,-6,2,3,c.mark);r(13,-7,3,2,c.mark);r(7,-16,3,3,c.shade);r(15,-10,2,4,c.shade);}
      if(s.id==='musk_ox'){for(let x=-9;x<7;x+=3)r(x,-5,2,4,c.body);r(7,-17,6,2,c.mark);r(5,-16,2,3,c.mark);r(13,-16,2,3,c.mark);}
    } else if (shape==='raccoon'||shape==='badger'||shape==='otter') {
      body(-7,-9,15,7);body(5,-11,7,6);r(10,-7,4,3,c.body);leg(-5-stride,-3,3);leg(4+stride,-3,3);
      r(-14,-8,8,4,c.body);r(-16,-7,3,2,c.shade);r(6,-13,2,3,c.shade);r(10,-12,2,2,c.light);
      if(shape==='raccoon'){r(7,-9,5,2,c.mark);for(let x=-14;x<-7;x+=3)r(x,-8,1,4,c.mark);r(6,-7,3,2,c.light);r(11,-6,3,1,c.light);}
      if(shape==='badger'){r(6,-11,2,6,c.mark);r(10,-10,2,4,c.mark);r(-6,-9,9,2,c.light);}
      if(shape==='otter'){r(8,-6,4,2,c.mark);r(-15,-6,7,2,c.shade);r(12,-6,4,1,c.shade);}
      eye(10,-9);r(13,-6,1,1,c.ink);
    } else if (shape==='squirrel'||shape==='marmot'||shape==='meerkat') {
      const upright=shape==='meerkat';
      body(-4,upright?-16:-10,9,upright?16:10);body(0,upright?-19:-12,7,6);r(5,upright?-16:-9,3,3,c.body);r(1,upright?-21:-14,2,3,c.shade);r(-2,upright?-12:-7,4,upright?10:6,c.light);
      r(-5,0,5,1,c.shade);r(2+stride,0,5,1,c.shade);eye(5,upright?-17:-10);
      if(shape==='squirrel'){body(-12,-15,6,11);r(-11,-17,7,4,c.body);r(-6,-15,3,5,c.light);r(-9,-7,5,5,c.body);r(3,-4,3,2,c.mark);}
      if(shape==='marmot'){r(-7,-5,4,4,c.body);r(-10,-2,6,2,c.shade);r(4,-7,3,2,c.mark);}
      if(upright){r(-8,-1,6,2,c.shade);r(-3,-9,2,3,c.shade);r(3,-10,2,3,c.shade);r(3,-17,4,1,c.mark);r(5,-14,2,1,c.mark);}
    } else if (shape==='hedgehog') {
      for(let x=-7;x<4;x+=2){r(x,-9+(x%3),1,4,c.shade);}
      body(-8,-7,12,7);r(2,-4,6,3,c.mark);r(6,-3,3,2,c.body);eye(5,-4);r(8,-2,1,1,c.ink);
      for(const [x,y] of [[-5,-6],[-2,-5],[-6,-3],[1,-6]])r(x,y,1,2,c.light);
      r(-5-stride,0,2,1,c.shade);r(3+stride,0,2,1,c.shade);
    } else if (shape==='owl'||shape==='penguin'||shape==='woodpecker') {
      const owl=shape==='owl';body(-5,-15,11,15);body(-5,-18,11,7);r(-3,-8,7,7,owl?c.light:'#e8e4c9');
      r(-7,-10+stride,3,8,c.shade);r(5,-10-stride,3,8,c.shade);r(-4,0,3,2,c.mark);r(2,0,3,2,c.mark);
      if(owl){r(-4,-16,4,4,c.light);r(1,-16,4,4,c.light);r(-3,-15,2,2,c.mark);r(2,-15,2,2,c.mark);eye(-2,-14);eye(2,-14);r(0,-12,2,2,c.shade);r(-5,-20,2,4,c.body);r(4,-20,2,4,c.body);for(let y=-8;y<-1;y+=3){r(-2,y,1,1,c.shade);r(2,y+1,1,1,c.shade);}if(s.id==='snowy_owl'){r(-5,-20,2,2,c.light);r(4,-20,2,2,c.light);}}
      else if(shape==='penguin'){r(1,-16,5,4,'#eee8cc');r(4,-14,5,2,c.mark);eye(3,-15);r(-2,-10,6,2,'#f1e9c8');}
      else {r(-3,-20,7,3,c.mark);r(4,-16,6,1,c.light);r(-4,-7,4,3,c.light);r(-3,-1,3,5,c.shade);eye(3,-17);}
    } else if (shape==='duck'||shape==='swan'||shape==='wader') {
      const wader=shape==='wader', swan=shape==='swan', neck=wader?14:swan?10:4, base=wader?-10:-3;
      if(wader){r(-3,base+5,1,7,c.mark);r(2,base+5,1,6,c.mark);r(2,1,4,1,c.mark);}
      body(-9,base-6,16,7);r(-12,base-6,5,3,c.light);r(-6,base-4,8,3,c.shade);r(4,base-6-neck,3,neck+5,c.body);body(4,base-8-neck,6,5);
      r(9,base-6-neck,wader?6:4,2,c.mark);eye(8,base-7-neck);
      if(shape==='duck'){r(4,base-12,5,6,c.mark);r(5,base-7,4,1,c.light);r(9,base-9,4,2,'#d6bc65');eye(7,base-10);}
      if(s.id==='flamingo'){r(3,base-12,2,4,c.body);r(9,base-6-neck,2,4,c.mark);r(10,base-3-neck,3,2,c.ink);r(2,base+5,1,4,c.mark);r(3,base+8,3,1,c.mark);}
      if(s.id==='heron'){r(2,base-8-neck,4,1,c.shade);r(0,base-7-neck,4,1,c.shade);r(4,base-10,1,6,c.light);}
    } else if (shape==='eagle') {
      body(-4,-10,10,9);r(3,-12,6,6,c.light);r(8,-9,4,2,c.mark);r(10,-8,2,2,c.mark);eye(7,-10);
      r(-11,-12+stride,7,8,c.shade);r(-14,-13+stride,5,4,c.body);r(-15,-10+stride,2,4,c.shade);r(-12,-7+stride,2,4,c.body);
      r(2,-6,6,3,c.body);r(-3,-2,2,4,c.mark);r(2,-2,2,4,c.mark);r(-6,-1,5,3,c.shade);
    } else if (shape==='fish'||shape==='pufferfish'||shape==='ray') {
      if(shape==='ray'){for(let y=-7;y<=2;y++){const span=10-Math.abs(y+3)*2;r(-span,y,span*2+1,1,y<-3?c.light:c.body);}r(-2,-10,5,4,c.body);r(0,2,1,9,c.shade);r(1,9,2,1,c.shade);eye(-2,-7);eye(2,-7);}
      else if(shape==='pufferfish'){body(-5,-10,11,10);for(const [x,y] of [[-4,-12],[1,-12],[-7,-8],[6,-8],[-6,-2],[4,0]])r(x,y,1,2,c.mark);r(5,-6,4,2,c.light);r(-8,-6+stride,4,3,c.shade);eye(3,-8);r(-2,-7,1,1,c.shade);r(0,-3,1,1,c.shade);r(-3,-4,1,1,c.shade);}
      else {const wide=s.id==='salmon'?18:14;body(-wide/2,-8,wide,7);r(-wide/2-4,-10+stride,3,9,c.shade);r(-wide/2-2,-7,3,3,c.body);r(-2,-11,5,3,c.mark);r(-1,-2,4,2,c.mark);eye(wide/2-3,-6);r(wide/2-1,-5,2,1,c.light);if(s.id==='carp'){r(-4,-7,3,3,c.mark);r(2,-5,3,2,c.mark);r(6,-2,2,1,c.mark);}else{r(-6,-5,12,1,c.mark);r(-3,-7,1,1,c.shade);r(1,-7,1,1,c.shade);}}
    } else if (shape==='tortoise'||shape==='turtle') {
      const water=shape==='turtle';
      r(-8,-7-stride,4,3,c.light);r(-7,-1+stride,4,3,c.light);r(3,-7+stride,4,3,c.light);r(4,-1-stride,4,3,c.light);
      body(-7,-10,14,10);r(-4,-9,8,7,c.shade);r(-3,-8,6,5,c.body);r(-2,-8,1,5,c.light);r(-3,-6,6,1,c.light);r(-6,-4,2,2,c.light);r(4,-7,2,2,c.light);
      r(6,-7,5,4,c.mark);eye(9,-6);r(-10,-4,3,1,c.shade);if(water){r(-9,-8-stride,3,2,c.light);r(-8,1+stride,3,2,c.light);}
    } else if (shape==='frog') {
      r(-6,-2,4,4,c.shade);r(3,-2,4,4,c.shade);r(-8,1,4,1,c.light);r(5,1,4,1,c.light);body(-5,-7,11,8);r(-5,-9,4,4,c.light);r(2,-9,4,4,c.light);eye(-3,-8);eye(3,-8);r(-2,-3,5,2,c.mark);r(-6,-3+stride,2,3,c.light);r(5,-3-stride,2,3,c.light);
    } else if (shape==='lizard'||shape==='crocodile') {
      const croc=shape==='crocodile';body(-6,-7,croc?17:12,croc?7:5);r(croc?8:4,-7,croc?11:6,4,c.body);r(croc?10:7,-5,croc?10:4,2,c.light);eye(croc?11:7,-7);
      r(-11,-5,6,3,c.body);r(-15,-4,5,2,c.shade);r(-18,-3+stride,4,1,c.light);
      for(const x of [-4,3]){r(x,-9-stride,2,3,c.body);r(x-1,-10-stride,4,1,c.light);r(x+1,-2+stride,2,3,c.body);r(x,1+stride,4,1,c.light);}
      if(croc){for(let x=-8;x<10;x+=3)r(x,-9,2,3,c.shade);for(let x=13;x<19;x+=2)r(x,-3,1,1,c.mark);}
      else if(s.id==='rock_agama'){r(5,-9,6,3,c.mark);for(let x=-6;x<4;x+=2)r(x,-8,1,2,c.light);}
      else if(s.id==='lava_lizard'){r(7,-7,3,3,c.mark);r(-5,-6,7,1,c.light);r(-8,-5,2,1,c.mark);}
      else {for(let x=-5;x<4;x+=3)r(x,-6,1,2,c.mark);r(9,-6,2,2,c.mark);}
    } else if (shape==='seal') {
      body(-10,-8,19,8);body(4,-11,8,7);r(10,-7,4,3,c.light);r(-14,-4,5,3,c.shade);r(-16,-3,3,3,c.body);r(-4,-1,6,3,c.shade);r(0,1,3,2,c.light);eye(9,-9);r(12,-6,1,1,c.ink);r(13,-7,4,1,c.shade);r(13,-4,4,1,c.shade);r(-5,-6,1,1,c.mark);r(0,-4,2,1,c.mark);
    } else if (shape==='scorpion') {
      body(-4,-6,9,6);r(-9,-6,6,2,c.shade);r(-11,-9,3,4,c.body);r(-11,-12,5,3,c.body);r(-7,-13,2,3,c.light);r(-6,-11,3,1,c.ink);
      for(let i=0;i<3;i++){r(-3+i*3,-8-stride,1,3,c.shade);r(-3+i*3,0+stride,1,3,c.shade);}
      r(4,-7,3,2,c.body);r(6,-10,4,3,c.light);r(8,-11,3,2,c.shade);r(4,-1,3,2,c.body);r(6,0,4,3,c.light);r(8,2,3,2,c.shade);eye(3,-5);
    } else if (shape==='butterfly') {
      const wing=[0,2,3,1][frame%4];
      body(-8+wing,-10,6-wing,7);body(3,-10,6-wing,7);r(-6,-3,4,4,c.mark);r(3,-3,4,4,c.mark);r(-6+wing,-8,3,3,c.light);r(4,-8,3-wing,3,c.light);r(-4,-4,2,2,c.shade);r(4,-4,2,2,c.shade);r(0,-8,2,9,c.ink);r(-1,-11,1,3,c.shade);r(2,-11,1,3,c.shade);
    } else if (shape==='beetle') {
      for(let i=0;i<3;i++){r(-6,-8+i*3,3,1,c.shade);r(4,-8+i*3,3,1,c.shade);}body(-4,-10,9,10);r(0,-9,1,8,c.shade);r(-3,-11,6,3,c.body);r(-4,-13,2,3,c.shade);r(3,-13,2,3,c.shade);r(-2,-8,1,3,c.light);r(2,-7,1,2,c.light);eye(-1,-11);eye(2,-11);
    }
    if(s.id==='bamboo_rat'){r(1,-15,3,3,c.light);r(7,-7,1,2,c.mark);r(-10,-1,5,1,c.mark);}
    if(s.id==='masked_palm_civet'){r(8,-13,2,7,c.mark);r(-18,-7,5,2,c.shade);}
    if(s.id==='fishing_cat'){r(-4,-12,1,6,c.mark);r(0,-12,1,5,c.mark);r(4,-15,2,2,c.light);}
    if(s.id==='scarlet_ibis'){r(14,-30,2,4,c.mark);r(15,-27,2,3,c.shade);}
    if(s.id==='spoonbill'){r(14,-32,4,4,c.mark);r(12,-30,5,2,c.mark);}
    if(s.id==='monitor_lizard'){r(7,-9,5,4,c.body);r(10,-6,6,3,c.light);r(-10,-5,2,1,c.mark);r(-5,-6,2,1,c.mark);}
    if(s.id==='yak'){for(let x=-10;x<7;x+=3)r(x,-6,2,5,c.body);r(5,-19,2,5,c.mark);r(13,-20,2,5,c.mark);r(-14,-9,2,6,c.shade);}
    if(s.id==='bharal'){r(1,-25,5,2,c.mark);r(-1,-24,3,5,c.mark);r(6,-24,5,2,c.mark);r(10,-23,2,4,c.mark);r(-7,-10,13,2,c.shade);}
    if(s.id==='tibetan_fox'){r(3,-14,10,6,c.body);r(5,-9,8,3,c.mark);r(4,-13,3,1,c.shade);eye(9,-12);}
    if(s.id==='lammergeier'){r(5,-8,2,5,c.mark);r(-16,-12+stride,2,7,c.shade);r(-6,0,3,5,c.shade);}
    if(s.id==='kiang'){r(-7,-8,11,3,c.light);r(5,-26,2,5,c.body);r(9,-25,2,4,c.light);}
    if(s.id==='apollo_butterfly'){r(-6,-7,2,2,c.mark);r(5,-7,2,2,c.mark);r(-5,-2,2,2,c.mark);r(4,-2,2,2,c.mark);}
    // One-pixel selective dark contour separates fur and fins from terrain.
    const outline=new Map();
    for(const pixel of pixels.values())for(const [dx,dy] of [[-1,0],[1,0],[0,1]]){const x=pixel.x+dx,y=pixel.y+dy,key=x+','+y;if(!pixels.has(key))outline.set(key,{x,y,color:c.ink});}
    for(const [key,pixel] of outline)pixels.set(key,pixel);
    const ordered=[...pixels.values()].sort((a,b)=>a.y-b.y||a.x-b.x);
    const runs=[];
    for(const pixel of ordered){const prev=runs[runs.length-1];if(prev&&prev.y===pixel.y&&prev.x+prev.w===pixel.x&&prev.color===pixel.color)prev.w++;else runs.push({x:pixel.x,y:pixel.y,w:1,color:pixel.color});}
    return Object.freeze(runs.map(Object.freeze));
  }
  const FRAMES = new Map(SPECIES.map(s=>[s.id,Object.freeze([0,1,2,3].map(frame=>makeSprite(s,frame)))]));

  class BeastWildlife {
    constructor(seed,world) {
      if(!world||typeof world.sample!=='function')throw new TypeError('Wildlife requires a world.sample(x, y) function.');
      this.seed=String(seed==null?'beast-era':seed);this.world=world;this._salt=seedHash(this.seed)^0x77696c64;
      this._cache=new Map();this._lastScanned=0;this._lastVisible=0;
    }
    _cell(cx,cy) {
      const key=cx+','+cy;
      if(this._cache.has(key))return this._cache.get(key);
      const h=hash(cx,cy,this._salt);let animal=null;
      if(h*UNIT<0.64){
        const roll=hash(cx,cy,this._salt^0x928a4d31),tx=cx*CELL+roll%CELL,ty=cy*CELL+(roll>>>8)%CELL;
        if(tx>=-LIMIT&&tx<=LIMIT&&ty>=-LIMIT&&ty<=LIMIT&&tx*tx+ty*ty>9){
          const sample=this.world.sample(tx,ty),pool=POOLS[sample.type];
          if(pool&&pool.length){
            const species=pool[hash(cx,cy,this._salt^0x53a731df)%pool.length];
            if(compatible(sample,species)){
              // The entire roam square is safe, not just this frame's target.
              // At a bank or obstruction, stay within the spawn tile instead.
              let roam=0.7;
              for(let dy=-1;dy<=1&&roam>0.24;dy++)for(let dx=-1;dx<=1;dx++){
                if(!dx&&!dy)continue;
                if(tx+dx<-LIMIT||tx+dx>LIMIT||ty+dy<-LIMIT||ty+dy>LIMIT||!compatible(this.world.sample(tx+dx,ty+dy),species)){roam=0.24;break;}
              }
              animal=Object.freeze({id:key,speciesId:species.id,name:species.name,species,
                anchorX:tx+0.5,anchorY:ty+0.5,roam,phase:(h>>>8)*UNIT*256*Math.PI*2,
                speed:0.13+((roll>>>16)&255)/255*0.1});
            }
          }
        }
      }
      this._cache.set(key,animal);
      if(this._cache.size>MAX_CACHE)this._cache.delete(this._cache.keys().next().value);
      return animal;
    }
    _retained(animal) {
      const [cx,cy]=animal.id.split(',').map(Number);
      return hash(cx,cy,this._salt^0x64656e73)*UNIT<0.5;
    }
    resolve(id) {
      if(typeof id!=='string'||id.length>24||! /^-?\d{1,9},-?\d{1,9}$/.test(id))return null;
      const [x,y]=id.split(',').map(Number);
      if(Math.abs(x)>166666667||Math.abs(y)>166666667||x+','+y!==id)return null;
      return this._cell(x,y);
    }
    visible(bounds,time=0) {
      if(!bounds||!['minX','minY','maxX','maxY'].every(k=>typeof bounds[k]==='number'&&Number.isFinite(bounds[k])))throw new RangeError('Wildlife bounds must contain finite minX, minY, maxX and maxY tile coordinates.');
      this._lastScanned=0;this._lastVisible=0;
      if(bounds.minX>bounds.maxX||bounds.minY>bounds.maxY||bounds.maxX<-LIMIT||bounds.minX>LIMIT||bounds.maxY<-LIMIT||bounds.minY>LIMIT)return [];
      let minX=Math.max(-LIMIT,bounds.minX),maxX=Math.min(LIMIT,bounds.maxX),minY=Math.max(-LIMIT,bounds.minY),maxY=Math.min(LIMIT,bounds.maxY);
      // Defend against a mistakenly supplied whole-world viewport.
      const centerX=minX+(maxX-minX)/2,centerY=minY+(maxY-minY)/2;
      minX=Math.max(minX,centerX-MAX_SPAN/2);maxX=Math.min(maxX,centerX+MAX_SPAN/2);
      minY=Math.max(minY,centerY-MAX_SPAN/2);maxY=Math.min(maxY,centerY+MAX_SPAN/2);
      const x0=Math.floor((minX-1)/CELL),x1=Math.floor((maxX+1)/CELL),y0=Math.floor((minY-1)/CELL),y1=Math.floor((maxY+1)/CELL);
      const animals=[],t=safeTime(time);
      for(let cy=y0;cy<=y1&&this._lastScanned<MAX_CELLS;cy++)for(let cx=x0;cx<=x1&&this._lastScanned<MAX_CELLS;cx++){
        this._lastScanned++;const animal=this._cell(cx,cy);if(!animal)continue;
        const phase=t*animal.speed+animal.phase;
        const x=Math.max(-LIMIT,Math.min(LIMIT,animal.anchorX+Math.sin(phase)*animal.roam));
        const y=Math.max(-LIMIT,Math.min(LIMIT,animal.anchorY+Math.sin(phase*0.71+1.7)*animal.roam));
        if(x<minX||x>maxX||y<minY||y>maxY)continue;
        animals.push({...animal,x,y,facing:Math.cos(phase)<0?-1:1});
      }
      if(animals.length>MAX_VISIBLE){animals.sort((a,b)=>((a.anchorX-centerX)**2+(a.anchorY-centerY)**2)-((b.anchorX-centerX)**2+(b.anchorY-centerY)**2)||a.id.localeCompare(b.id));animals.length=MAX_VISIBLE;}
      // Thin the original visible set, not the species pool or spawn resolver.
      // Apply after the nearest-animal cap so crowded views also halve, without
      // filling removed slots with replacements. Saved combat IDs still resolve.
      const retained=animals.filter(animal=>this._retained(animal));
      retained.sort((a,b)=>a.y-b.y||a.id.localeCompare(b.id));this._lastVisible=retained.length;return retained;
    }
    draw(ctx,animal,screenX,screenY,time=0,options={}) {
      if(!animal||!Number.isFinite(screenX)||!Number.isFinite(screenY))return;
      const species=BY_ID.get(animal.speciesId);if(!species)return;
      const t=safeTime(time),phase=Number.isFinite(animal.phase)?animal.phase:0;
      const frame=((Math.floor(t*5+phase)%4)+4)%4;
      const gait=Math.sin(t*5+phase),hopping=['rabbit','frog','squirrel'].includes(species.shape);
      const bob=options.reducedMotion?0:species.shape==='butterfly'?Math.round(Math.sin(t*4+phase)*3)-3:hopping?-Math.round(Math.max(0,gait)*2):species.aquatic?Math.round(gait):-Math.round(Math.abs(gait));
      const hurt=animal.hurt>0,recoil=hurt&&!options.reducedMotion?Math.round(Math.sin((.22-animal.hurt)*Math.PI/.22)*3):0;
      ctx.save();ctx.translate(Math.round(screenX-(animal.facing===-1?-1:1)*recoil),Math.round(screenY));ctx.scale(animal.facing===-1?-1:1,1);
      ctx.globalAlpha=species.aquatic?0.14:0.18;ctx.fillStyle=species.aquatic?'#cfdfc0':'#263b32';ctx.fillRect(-6,0,13,2);ctx.globalAlpha=1;
      for(const run of FRAMES.get(species.id)[frame]){ctx.fillStyle=hurt&&run.color!==species.colors.ink?'#f3d6a3':run.color;ctx.fillRect(run.x,run.y+bob,run.w,1);}
      ctx.restore();
    }
    stats(){return {speciesCount:SPECIES.length,cachedCells:this._cache.size,scannedCells:this._lastScanned,visibleAnimals:this._lastVisible,maxVisible:MAX_VISIBLE};}
    destroy(){this._cache.clear();this._lastScanned=0;this._lastVisible=0;}
  }
  BeastWildlife.SPECIES=SPECIES;BeastWildlife.MAX_VISIBLE=MAX_VISIBLE;BeastWildlife.MAX_CELLS=MAX_CELLS;BeastWildlife.MAX_CACHE=MAX_CACHE;BeastWildlife.CELL_SIZE=CELL;
  root.BeastWildlife=BeastWildlife;
  if(typeof module!=='undefined'&&module.exports)module.exports=BeastWildlife;
})(typeof window!=='undefined'?window:globalThis);
