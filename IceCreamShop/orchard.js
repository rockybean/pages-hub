(function () {
  'use strict';

  const fruitNames = ['苹果', '橘子', '桃子', '樱桃', '柠檬', '梨'];
  const colors = ['红色', '橙色', '粉色', '红色', '黄色', '绿色'];
  const tastes = ['脆脆的', '甜甜的', '香香的', '酸酸甜甜的', '酸酸的', '水分真多'];
  const friendNames = ['兔兔', '小花猫', '熊猫'];
  const quantities = ['零', '一', '两', '三'];
  const fruitPositions = [[24, 47], [53, 22], [77, 50]];
  const flowerPositions = [[13, 37, 1], [34, 19, .65], [42, 57, 1], [68, 36, .64], [80, 25, .9]];
  const seasons = [
    { crops: [0, 1, 2], counts: [1, 1, 1] },
    { crops: [4, 3, 5], counts: [1, 2, 1] },
    { crops: [1, 5, 0], counts: [2, 1, 2] },
    { crops: [2, 3, 4], counts: [1, 3, 1] },
    { crops: [5, 2, 1], counts: [2, 0, 2] },
    { crops: [3, 4, 0], counts: [0, 2, 3] }
  ];
  // Fruit centres within a 390 x 277 wicker basket, back row first.
  const basketPositions = [
    [[195, 66]],
    [[133, 65], [255, 65]],
    [[198, 40], [97, 73], [290, 73]],
    [[150, 31], [249, 31], [89, 81], [286, 81]],
    [[135, 35], [248, 35], [82, 77], [289, 77], [185, 79]]
  ];
  const gallerySize = 300;
  let turn = 0;
  try{turn=Math.max(0,parseInt(localStorage.getItem('sweet-orchard-round'),10)||0)%seasons.length}catch{}

  function mount(root, api) {
    let alive = true;
    let round;
    let drag;
    let hintTimer;
    const timers = new Set();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pictures = {};
    const world = document.createElement('div');
    world.className = 'farm-world';
    root.append(world);

    const assets = [
      'meadow', 'can', 'basket', 'drop', 'blossom', 'bee', 'soil',
      ...fruitNames.map((_, i) => 'fruit' + i),
      ...friendNames.flatMap((_, i) => ['tree' + i, 'friend' + i, 'happy' + i])
    ];
    for (const key of assets) {
      const image = new Image();
      image.src = api.asset('farm_' + key);
      image.alt = '';
      image.draggable = false;
      pictures[key] = image;
    }
    world.style.backgroundImage = 'url("' + pictures.meadow.src + '")';

    const el = (tag, cls, parent, label) => {
      const node = document.createElement(tag);
      if (cls) node.className = 'farm-' + cls;
      if (tag === 'button') node.type = 'button';
      if (label) node.setAttribute('aria-label', label);
      if (parent) parent.append(node);
      return node;
    };
    const image = (key, parent, cls) => {
      const node = pictures[key].cloneNode();
      if (cls) node.className = 'farm-' + cls;
      parent.append(node);
      return node;
    };
    const play = (from, to, duration = .14, level = .04, wave = 'sine', delay = 0) =>
      api.sound(from, to, duration, level, wave, delay);

    function later(delay, run) {
      const timer = setTimeout(() => {
        timers.delete(timer);
        if (alive) run();
      }, delay);
      timers.add(timer);
      return timer;
    }

    function cancelTimer(timer) {
      clearTimeout(timer);
      timers.delete(timer);
    }

    function clearMotion() {
      for (const timer of timers) clearTimeout(timer);
      timers.clear();
      world.getAnimations({subtree: true}).forEach(animation => animation.cancel());
    }

    function animate(node, frames, duration, options = {}) {
      if (reduced) return;
      node.animate(frames, {duration, easing: 'ease-out', ...options});
    }

    function bounce(node, amount = 1.15) {
      animate(node, [
        {scale: '1'}, {scale: String(amount)}, {scale: '.97'}, {scale: '1'}
      ], 400);
    }

    function point(node, fractionX = .5, fractionY = .5) {
      const area = world.getBoundingClientRect();
      const rect = node.getBoundingClientRect();
      return {
        x: rect.left - area.left + rect.width * fractionX,
        y: rect.top - area.top + rect.height * fractionY
      };
    }

    function fx(cls, pos, size) {
      const node = el('i', cls, round.effects);
      Object.assign(node.style, {
        left: pos.x - size / 2 + 'px', top: pos.y - size / 2 + 'px',
        width: size + 'px', height: size + 'px'
      });
      return node;
    }

    function celebrate(pos, width, total = 10) {
      if (reduced) return;
      const colors = ['#fffce2', '#ffcb33', '#fff', '#ffa1c4'];
      for (let i = 0; i < total; i++) {
        const angle = Math.PI * 2 * i / total;
        const reach = width * (.58 + Math.random() * .42);
        const px = Math.cos(angle) * reach, py = Math.sin(angle) * reach;
        const spark = fx('glint', pos, width * (.07 + Math.random() * .08));
        spark.style.background = colors[i % colors.length];
        animate(spark, [
          {transform: 'scale(.1)', opacity: 0},
          {transform: 'translate(' + px * .7 + 'px,' + py * .7 + 'px) scale(1.3)', opacity: 1, offset: .46},
          {transform: 'translate(' + px + 'px,' + (py + width * .25) + 'px) scale(.2) rotate(70deg)', opacity: 0}
        ], 630, {fill: 'both', delay: i * 9});
        later(650 + total * 10, () => spark.remove());
      }
    }

    function makeTree(fruit, index) {
      const cell = el('div', 'tree', world);
      cell.dataset.tree = String(index);
      image('soil', cell, 'soil');
      const canopy = el('div', 'canopy', cell);
      image('tree' + index, canopy, 'foliage');
      for (const [x, y, size] of flowerPositions) {
        const flower = image('blossom', canopy, 'petals');
        Object.assign(flower.style, {
          width: (11 * size) + '%', left: x + '%', top: y + '%', rotate: (x * 7) + 'deg'
        });
      }
      const water = el('button', 'thirst', cell, '给第' + (index + 1) + '棵树浇水');
      const dew = el('span', 'dew', water);
      image('drop', dew);
      dew.style.animationDelay = (-.43 * index) + 's';
      const tree = {cell, canopy, water, fruit, index, status: 'dry', items: []};
      // A browser can suppress the next synthetic click after a drag.
      // queueWater accepts a dry tree only once, so both events are safe.
      water.addEventListener('pointerup', event => {
        if (event.isPrimary && event.button === 0) queueWater(tree);
      });
      water.addEventListener('click', () => queueWater(tree));
      canopy.addEventListener('click', () => {
        if (tree.status === 'ripe' && round.phase === 'water' && helpTarget()) {
          api.speak('先给其他小树浇水吧！','other');
          guide();
        }
      });
      for (const [x, y] of fruitPositions) {
        const key = 'fruit' + fruit;
        const node = el('button', 'fruit', canopy, '摘' + colors[fruit] + '的' + fruitNames[fruit]);
        node.disabled = true;
        node.style.left = x + '%';
        node.style.top = y + '%';
        const icon = image(key, node);
        icon.style.rotate = (x % 2 ? -6 : 5) + 'deg';
        const item = {tree, node, key, taken: false};
        tree.items.push(item);
        enableGesture(node, {item});
      }
      return tree;
    }

    function drawTitle() {
      const title = el('div', 'title', world);
      for (const ch of '彩虹果园') {
        const span = el('span', '', title);
        span.textContent = ch;
        span.dataset.ch = ch;
      }
      const bee = el('button', 'bee', title, '请小蜜蜂帮忙');
      image('bee', bee);
      bee.addEventListener('click', requestHelp);
      return bee;
    }

    function newRound() {
      clearMotion();
      drag = null;
      world.replaceChildren();
      const season = seasons[turn % seasons.length];
      const friend = turn % friendNames.length;
      const wants = season.crops.flatMap((fruit, i) =>
        Array.from({length: season.counts[i]}, () => ({fruit, filled: false}))
      );
      round = {
        friend, wants, phase: 'water', picked: [], queue: [], watering: false,
        inFlight: 0, closing: false
      };
      world.dataset.phase = round.phase;
      const bee = drawTitle();
      const trees = season.crops.map(makeTree);
      const animal = el('button', 'animal', world, friendNames[friend] + '的提示');
      const face = image('friend' + friend, animal);
      const speech = el('button', 'speech', world);
      const copy = el('span', 'copy', speech);
      copy.setAttribute('aria-live', 'polite');
      const slots = el('span', 'slots', speech);
      animal.addEventListener('click', requestHelp);
      speech.addEventListener('click', requestHelp);
      const tool = el('div', 'tool', world);
      const can = el('button', 'can', tool, '用水壶浇水');
      image('can', can);
      enableGesture(can, {watering: true});
      const basket = el('button', 'basket', tool, '看看还要摘什么');
      basket.hidden = true;
      basket.addEventListener('click', requestHelp);
      const canvas = el('canvas', 'harvest', basket);
      canvas.width = 390;
      canvas.height = 388;
      const effects = el('div', 'effects', world);
      Object.assign(round, {bee, trees, animal, face, speech, copy, slots, tool, can, basket, canvas, effects});
      copy.textContent = '给小树浇浇水吧！';
      for (const tree of trees) {
        tree.slot = el('span', 'slot', slots);
        image('drop', tree.slot);
      }
      round.prompt = '点一下小水滴，或者把水壶拖到小树上，给三棵树浇水吧！';
      api.hint(round.prompt,'water');
      scheduleHelp();
    }

    function helpTarget() {
      if (round.phase === 'water') return round.trees.find(tree => tree.status === 'dry')?.water;
      const next = round.wants.find(want => !want.filled);
      return round.trees.find(tree => tree.fruit === next?.fruit)?.items.find(item => !item.taken)?.node;
    }

    function guide() {
      const target = helpTarget();
      if (!target || round.guiding) return;
      round.guiding = true;
      round.bee.style.pointerEvents = 'none';
      const node = target.querySelector('.farm-dew') || target;
      const from = point(round.bee), to = point(node);
      const dx = to.x - from.x;
      const dy = to.y - from.y - node.clientHeight * .48;
      animate(round.bee, [
        {transform: 'none'},
        {transform: 'translate(' + dx * .6 + 'px,' + dy * .35 + 'px) rotate(-16deg)', offset: .21},
        {transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(14deg)', offset: .4},
        {transform: 'translate(' + dx + 'px,' + dy * .87 + 'px) rotate(-10deg)', offset: .64},
        {transform: 'none'}
      ], 1480, {easing: 'ease-in-out'});
      node.classList.add('farm-show');
      later(1480, () => {
        node.classList.remove('farm-show');
        round.bee.style.removeProperty('pointer-events');
        round.guiding = false;
      });
    }

    function scheduleHelp() {
      cancelTimer(hintTimer);
      if (round.closing) return;
      hintTimer = later(5200, () => {
        if (!drag) guide();
        scheduleHelp();
      });
    }

    function requestHelp() {
      if (round.phase === 'done') {
        cheer();
        return;
      }
      if (round.closing) return;
      bounce(round.face);
      play(460, 810);
      api.repeat();
      guide();
      scheduleHelp();
    }

    function mark(slot) {
      slot.classList.add('farm-checked');
      bounce(slot, 1.26);
    }

    function queueWater(tree) {
      if (!tree || tree.status !== 'dry' || round.phase !== 'water') return;
      tree.status = 'queued';
      tree.cell.classList.add('farm-queued');
      round.queue.push(tree);
      play(460, 710);
      scheduleHelp();
      if (!round.watering) pour();
    }

    function spray(start, width) {
      if (reduced) return;
      for (let i = 0; i < 27; i++) {
        const radius = width * (.017 + Math.random() * .021);
        const vx = (Math.random() - .5) * width * .72;
        const vy = width * (.60 + Math.random() * .24);
        const drop = fx('rain', start, radius);
        const trajectory = [0,.25,.5,.75,1].map(t => ({
          transform: 'translate(' + (vx * t) + 'px,' + vy * (.25 * t + .75 * t * t) + 'px) rotate(' + (-vx * .42) + 'deg)',
          opacity: t === 1 ? 0 : 1,
          offset: t
        }));
        animate(drop, trajectory, 470, {fill:'both', easing:'linear', delay:i * 14});
        later(910, () => drop.remove());
      }
    }

    function positionCan(x, y, tilt, scale, flip, duration) {
      const origin = point(round.tool, .12, .165);
      const can = round.can;
      can.style.transitionDuration = reduced ? '0ms' : duration + 'ms';
      can.style.transform = 'translate(' + (x - origin.x) + 'px,' + (y - origin.y) + 'px) ' +
        'scale(' + (flip ? -scale : scale) + ',' + scale + ') rotate(' + tilt + 'deg)';
    }

    function restCan() {
      round.can.style.transitionDuration = reduced ? '0ms' : '330ms';
      round.can.style.transform = 'none';
      round.can.classList.remove('farm-pouring');
    }

    function pour() {
      const tree = round.queue.shift();
      if (!tree) {
        round.watering = false;
        restCan();
        return;
      }
      round.watering = true;
      const width = tree.cell.clientWidth;
      const scale = Math.min(.92, width * .46 / round.tool.clientWidth);
      const head = point(tree.cell, .5, .29);
      round.can.classList.add('farm-pouring');
      positionCan(head.x, head.y, -66, scale, head.x > world.clientWidth * .66, 295);
      later(270, () => {
        tree.water.disabled = true;
        tree.cell.classList.add('farm-growing');
        spray(head, width);
        api.effect?.('water',.27,0,1.08);
        for (let i = 0; i < 6; i++) play(430 + i * 66, 830 + i * 90, .1, .034, 'sine', i * .071);
      });
      later(625, () => {
        tree.status = 'ripe';
        tree.cell.classList.add('farm-ripe');
        tree.cell.classList.remove('farm-queued');
        mark(tree.slot);
        celebrate(point(tree.cell, .5, .42), width * .54);
        play(580, 1190, .29, .054);
        const left = round.trees.filter(t => t.status !== 'ripe').length;
        round.copy.textContent = left ? '还有 ' + left + ' 棵小树！' : '哇，果子成熟啦！';
        if (!left) later(490, startPicking);
      });
      later(800, pour);
    }

    function startPicking() {
      round.phase = 'pick';
      world.dataset.phase = 'pick';
      round.can.hidden = true;
      round.basket.hidden = false;
      round.slots.replaceChildren();
      for (const want of round.wants) {
        want.slot = el('span', 'slot', round.slots);
        image('fruit' + want.fruit, want.slot);
      }
      for (const tree of round.trees) {
        tree.water.hidden = true;
        for (const item of tree.items) item.node.disabled = false;
      }
      drawBasket(round.canvas.getContext('2d'), []);
      bounce(round.basket);
      bounce(round.face);
      const names = round.trees.filter(t => round.wants.some(w => w.fruit === t.fruit))
        .map(t => fruitNames[t.fruit]);
      round.copy.textContent = '摘' + names.slice(0, -1).join('、') + '和' + names.at(-1) + '吧！';
      round.prompt = '帮' + friendNames[round.friend] + '摘' + remaining() + '。点果子，或者拖到篮子里吧！';
      api.hint(round.prompt,['ask',...fruitCues()]);
      scheduleHelp();
    }

    // Count only the fruit still on the list, including after a partial pick.
    function fruitCues() {
      return round.trees.flatMap(({fruit}) => {
        const n = round.wants.filter(slot => slot.fruit === fruit && !slot.filled).length;
        return n ? ['a' + fruit + n] : [];
      });
    }
    function remaining() {
      const list = [];
      for (const tree of round.trees) {
        const count = round.wants.filter(slot => slot.fruit === tree.fruit && !slot.filled).length;
        if (count) list.push(quantities[count] + (tree.fruit === 3 ? '串' : '个') + fruitNames[tree.fruit]);
      }
      return list.join('、');
    }

    function drawBasket(ctx, fruits) {
      ctx.save();
      ctx.clearRect(0, 0, 390, 388);
      ctx.translate(0, 111);
      ctx.drawImage(pictures.basket, 0, 0, 390, 277);
      if (fruits.length) {
        const positions = basketPositions[fruits.length-1];
        for (const [i, fruit] of fruits.entries()) {
          const [x, y] = positions[i];
          const icon = pictures['fruit' + fruit];
          const height = fruits.length < 3 ? 137 : 122;
          const width = height * icon.naturalWidth / icon.naturalHeight;
          ctx.save();
          ctx.translate(x,y);
          ctx.rotate((i % 2 ? 1 : -1) * .12);
          ctx.shadowColor = '#702e1455';
          ctx.shadowBlur = 6;
          ctx.shadowOffsetY = 7;
          ctx.drawImage(icon, -width / 2, -height / 2, width, height);
          ctx.restore();
        }
        ctx.beginPath();
        ctx.moveTo(0,35);
        ctx.bezierCurveTo(50,173,342,166,390,35);
        ctx.lineTo(390,277);
        ctx.lineTo(0,277);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(pictures.basket, 0, 0, 390, 277);
      }
      ctx.restore();
    }

    function pick(item, start) {
      // Leftover fruit can be shared after the basket has been delivered.
      const sharing = round.phase === 'done';
      if (!item || item.taken || (!sharing && (round.closing || round.phase !== 'pick'))) return;
      const {tree, node} = item;
      const want = round.wants.find(slot => slot.fruit === tree.fruit && !slot.filled);
      scheduleHelp();
      if (!sharing && !want) {
        play(460,270,.14,.027);
        bounce(node);
        const next = round.wants.find(slot => !slot.filled);
        round.copy.textContent = '找找' + colors[next.fruit] + '的' + fruitNames[next.fruit] + '吧！';
        api.speak(round.copy.textContent,['find','fruit'+next.fruit]);
        guide();
        return;
      }
      item.taken = true;
      const from = start || point(node);
      const to = sharing ? mouth() : point(round.basket, .5, .36);
      const width = node.clientWidth;
      const fruit = fx('flying', from, width);
      image(item.key, fruit);
      node.disabled = true;
      node.classList.add('farm-picked');
      animate(tree.canopy, [
        {rotate:'0deg'}, {rotate:'-1deg'}, {rotate:'1deg'}, {rotate:'0deg'}
      ], 350);
      const dx = to.x - from.x, dy = to.y - from.y;
      if (!reduced) {
        animate(fruit, [
          {transform:'none'},
          {transform:'translate(' + dx * .46 + 'px,' + (dy*.38 - width*.85) + 'px) rotate(-15deg) scale(1.1)', offset:.45},
          {transform:'translate(' + dx + 'px,' + dy + 'px) rotate(10deg) scale(' + (sharing ? .18 : .62) + ')'}
        ], 410, {easing:'ease-in', fill:'forwards'});
      }
      play(650, 950, .11);
      if (sharing) {
        round.inFlight++;
        later(reduced ? 0 : 405, () => {
          fruit.remove();
          round.inFlight--;
          taste(tree.fruit);
        });
        return;
      }
      mark(want.slot);
      want.filled = true;
      round.inFlight++;
      const left = remaining();
      if (!left) {
        round.closing = true;
        cancelTimer(hintTimer);
        round.copy.textContent = '一共 ' + round.wants.length + ' 个，摘齐啦！';
      } else {
        round.copy.textContent = '摘到 ' + round.wants.filter(slot => slot.filled).length + ' 个啦！';
        round.prompt = '还要' + left + '，放进篮子里。';
        const remainingCues=fruitCues();
        api.hint(round.prompt,remainingCues.length===1?['left',...remainingCues]:remainingCues);
      }
      later(reduced ? 0 : 405, () => {
        fruit.remove();
        round.picked.push(tree.fruit);
        round.inFlight--;
        drawBasket(round.canvas.getContext('2d'), round.picked);
        bounce(round.canvas, 1.08);
        celebrate(to, width * .73, 7);
        play(430, 185, .165, .077, 'triangle');
        if (round.closing && !round.inFlight) finish();
      });
    }

    function keepsake() {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = gallerySize;
      const ctx = canvas.getContext('2d');
      const happy = pictures['happy' + round.friend];
      const height = 218, width = height * happy.naturalWidth / happy.naturalHeight;
      ctx.drawImage(happy, (gallerySize - width) / 2, 2, width, height);
      ctx.drawImage(round.canvas, 59, 118, 182, 181);
      return canvas.toDataURL('image/webp', .91);
    }

    function cheer() {
      if (round.cheering) return;
      round.cheering = true;
      later(530, () => { round.cheering = false; });
      animate(round.face, [
        {transform:'none'}, {transform:'scale(1.04,.94)'}, {transform:'translateY(-13%) rotate(5deg) scale(1.06)'},
        {transform:'translateY(0) scale(1.05,.95)'}, {transform:'none'}
      ], 580);
      play(540, 920, .15);
      play(740, 1250, .22, .054, 'sine', .14);
      celebrate(point(round.animal, .5, .3), Math.min(round.animal.clientWidth, round.animal.clientHeight) * .84, 16);
      bounce(round.canvas, 1.09);
    }

    function mouth() {
      const bottom = point(round.animal, .5, 1);
      const face = pictures['happy' + round.friend];
      const height = Math.min(round.animal.clientHeight, round.animal.clientWidth * face.naturalHeight / face.naturalWidth);
      return {x:bottom.x, y:bottom.y - height * .38};
    }

    function taste(fruit) {
      api.effect?.('bite',.27,0,.99+fruit*.04);
      const more = round.trees.some(t => t.items.some(item => !item.taken));
      const line = fruitNames[fruit] + tastes[fruit] + '！';
      round.copy.textContent = more ? line : '真好吃，谢谢你！';
      if (!round.inFlight) {
        if (more) api.speak(colors[fruit] + '的' + line,['fruit'+fruit,'thanks']);
        else api.hint(line + '谢谢你和我分享水果，咱们再摘一篮吧！','thanks');
      }
      animate(round.face, [
        {transform:'none'}, {transform:'scale(1.04,.91)'}, {transform:'scale(.98,1.05)'},
        {transform:'scale(1.04,.95)'}, {transform:'none'}
      ], 430);
      play(300, 125, .13, .075, 'triangle');
      play(360, 190, .12, .054, 'triangle', .19);
      if (reduced) return;
      const size = Math.min(round.animal.clientWidth, round.animal.clientHeight);
      const start = mouth();
      for (let i = 0; i < 4; i++) {
        const heart = fx('heart', start, size * (i % 2 ? .17 : .135));
        const x = size * (i % 2 ? 1 : -1) * (.35 + Math.random() * .14);
        animate(heart, [
          {transform:'scale(0)',opacity:0},
          {transform:'translate(' + x + 'px,' + (-size * .38) + 'px) scale(1.15)',opacity:1,offset:.39},
          {transform:'translate(' + (x * 1.14) + 'px,' + (-size * .95) + 'px) rotate(-12deg) scale(.55)',opacity:0}
        ],770,{delay:i*104,fill:'both'});
        later(1120, () => heart.remove());
      }
    }

    function finish() {
      round.phase = 'done';
      world.dataset.phase = 'done';
      round.face.src = pictures['happy' + round.friend].src;
      cheer();
      const name = friendNames[round.friend];
      const award = {title:name + '的彩虹果篮', picture:keepsake(),fruits:round.picked.slice()};
      turn++;
      try{localStorage.setItem('sweet-orchard-round',String(turn))}catch{}
      api.complete(award);
      api.hint('谢谢你！我把果篮送到冰激凌小铺。点一下树上的果子，也让我尝尝吧！','feed');
      for (const tree of round.trees) {
        for (const item of tree.items) {
          if (item.taken) continue;
          item.node.setAttribute('aria-label', '喂' + name + '吃' + fruitNames[tree.fruit]);
        }
      }
      round.animal.setAttribute('aria-label', '和' + name + '一起庆祝');
      round.basket.setAttribute('aria-label', '庆祝丰收');
      const card = el('div', 'speech');
      card.append(round.copy);
      round.speech.replaceWith(card);
      round.speech = card;
      round.copy.textContent = '谢谢！点水果喂我吧！';
      later(650, () => {
        if (api.deliver) {
          const deliver = el('button','deliver',round.tool);
          deliver.textContent = '去小铺';
          deliver.onclick = api.deliver;
        }
        const actions = el('div', 'actions', card);
        const replay = el('button', 'again', actions);
        replay.textContent = '再摘一篮';
        replay.addEventListener('click', newRound);
        const home = el('button', 'home', actions);
        home.textContent = '回小岛';
        home.addEventListener('click', () => api.home());
        bounce(actions, 1.08);
      });
    }

    function enableGesture(node, options) {
      node.addEventListener('click', event => {
        if (event.detail !== 0) return;
        if (options.watering) queueWater(round.trees.find(t => t.status === 'dry'));
        else pick(options.item);
      });
      node.addEventListener('pointerdown', event => {
        if (drag || event.button !== 0 || !event.isPrimary) return;
        if (round.closing && round.phase !== 'done') return;
        if (options.watering && round.watering) return;
        if (options.item && round.phase === 'water') return;
        node.setPointerCapture(event.pointerId);
        drag = {
          ...options, node, id: event.pointerId, x:event.clientX, y:event.clientY,
          moving:false, target:null, ghost:null
        };
      });
      node.addEventListener('pointermove', move);
      node.addEventListener('pointerup', drop);
      node.addEventListener('pointercancel', abortDrag);
      node.addEventListener('lostpointercapture', abortDrag);
    }

    function underPointer(node, event, padding = 0) {
      const rect = node.getBoundingClientRect();
      return event.clientX >= rect.left-padding && event.clientX <= rect.right+padding &&
        event.clientY >= rect.top-padding && event.clientY <= rect.bottom+padding;
    }

    function treeAt(event) {
      return round.trees.find(tree => tree.status === 'dry' && underPointer(tree.cell, event, 18));
    }

    function move(event) {
      if (!drag || drag.id !== event.pointerId) return;
      const threshold = event.pointerType === 'touch' ? 15 : 7;
      if (!drag.moving && Math.hypot(event.clientX-drag.x,event.clientY-drag.y) < threshold) return;
      drag.moving = true;
      cancelTimer(hintTimer);
      const area = world.getBoundingClientRect();
      const x = event.clientX - area.left, y = event.clientY - area.top;
      if (drag.watering) {
        const target = treeAt(event);
        if (drag.target !== target) {
          drag.target?.cell.classList.remove('farm-over');
          target?.cell.classList.add('farm-over');
          drag.target = target;
        }
        drag.node.classList.add('farm-pouring');
        positionCan(x, y - 16, -28, .75, event.clientX > area.left + area.width*.66, 0);
      } else {
        if (!drag.ghost) {
          drag.node.classList.add('farm-dragging');
          drag.ghost = fx('flying', {x:0, y:0}, drag.node.clientWidth);
          image(drag.item.key, drag.ghost);
        }
        drag.ghost.style.transform = 'translate(' + x + 'px,' + (y-12) + 'px) scale(1.1)';
        const target = round.phase === 'done' ? round.animal : round.basket;
        target.classList.toggle('farm-over', underPointer(target, event, 30));
      }
    }

    function release() {
      drag.ghost?.remove();
      drag.node.classList.remove('farm-dragging');
      drag.target?.cell.classList.remove('farm-over');
      round.basket.classList.remove('farm-over');
      round.animal.classList.remove('farm-over');
      drag = null;
      scheduleHelp();
    }

    function abortDrag(event) {
      if (!drag || drag.id !== event.pointerId) return;
      if (drag.watering) restCan();
      release();
    }

    function drop(event) {
      if (!drag || drag.id !== event.pointerId) return;
      const {item, moving, watering} = drag;
      release();
      if (watering) {
        const target = moving ? treeAt(event) : round.trees.find(tree => tree.status === 'dry');
        if (target) queueWater(target);
        else restCan();
      } else if (!moving || underPointer(item.node, event, 8)) {
        pick(item);
      } else if ([round.basket,round.animal,round.speech].some(node => underPointer(node, event, 32))) {
        const area = world.getBoundingClientRect();
        pick(item, {x:event.clientX-area.left, y:event.clientY-area.top});
      } else {
        bounce(item.node);
        bounce(round.phase === 'done' ? round.animal : round.basket);
      }
    }

    async function loadOrchard() {
      const status = el('button', 'loading', world);
      status.disabled = true;
      status.hidden = true;
      status.textContent = '小树正在发芽…';
      const reveal = later(450, () => { status.hidden = false; });
      try {
        await Promise.all(Object.values(pictures).map(sprite => sprite.decode()));
      } catch {
        if (!alive) return;
        cancelTimer(reveal);
        status.hidden = false;
        status.disabled = false;
        status.textContent = '图片没到齐，点我重试';
        api.hint('有几张图片还没到，点一下再试试吧！','try');
        status.addEventListener('click', () => {
          status.remove();
          for (const [key, sprite] of Object.entries(pictures)) {
            if (sprite.naturalWidth) continue;
            const url = new URL(api.asset('farm_' + key), document.baseURI);
            // WebKit may keep a failed network image in its memory cache.
            if (/^https?:$/.test(url.protocol)) url.searchParams.set('retry', Date.now());
            sprite.src = url.href;
          }
          world.style.backgroundImage = 'url("' + pictures.meadow.src + '")';
          loadOrchard();
        }, {once:true});
        return;
      }
      if (alive) newRound();
    }
    loadOrchard();

    return () => {
      alive = false;
      clearMotion();
      drag = null;
      world.remove();
    };
  }

  window.OrchardGame = {mount};
})();
