/* 甜筒接接乐 · passenger requests, rolling cart and a choose-your-own topper. */
(() => {
  'use strict';

  const names = {
    pink: '草莓', purple: '蓝莓', brown: '巧克力',
    yellow: '芒果', blue: '蓝天糖果', rainbow: '彩虹',
    cherry: '樱桃', heart: '爱心饼干', star: '星星饼干'
  };
  const flavors = ['pink', 'purple', 'brown', 'yellow', 'blue', 'rainbow'];
  const toppings = ['cherry', 'star', 'heart'];
  const guests = [
    {id: 'bunny', name: '小兔', target: 3, order: '想吃三个球！', hint: '帮小兔接三个球吧！点一下冰激凌球，或者拖动小车接住它。'},
    {id: 'kitten', name: '小猫', target: 3, order: '每种都要！', hint: '小猫想尝三种口味。每朵云上的球，咱们都接一个！'},
    {id: 'bear', name: '小熊', target: 4, order: '想吃四个球！', hint: '小熊想吃高高的四层甜筒。帮它接四个球，找找彩虹球在哪儿？'}
  ];
  const candy = ['#ff4977', '#ffd637', '#86e6f6', '#fffceb', '#ff9678', '#be9ff3'];
  const roundStorage = 'scoop-park-round-v1';
  const clamp = (value, min=0, max=1) => Math.max(min, Math.min(max,value));
  const mix = (a,b,t) => a + (b-a)*t;
  const random = array => array[Math.floor(Math.random()*array.length)];
  const smooth = t => t*t*(3-2*t);

  function shuffle(array) {
    const copy = [...array];
    for(let i=copy.length-1; i>0; i--){
      const j = Math.floor(Math.random()*(i+1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function loadImage(url) {
    return new Promise((resolve,reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = url;
    });
  }

  function mount(root, api) {
    const park = document.createElement('div');
    park.className = 'scoop-park';
    park.innerHTML = `
      <img class="scoop-scene" alt="">
      <canvas class="scoop-field" aria-hidden="true"></canvas>
      <div class="scoop-play" hidden>
        <button class="scoop-lane"></button>
        <button class="scoop-lane"></button>
        <button class="scoop-lane"></button>
      </div>
      <button class="scoop-order" hidden>
        <span class="scoop-portrait"><img alt=""></span>
        <span class="scoop-words">
          <span class="scoop-label"></span>
          <span class="scoop-dots" aria-hidden="true"></span>
        </span>
      </button>
      <div class="scoop-ending" hidden>
        <button class="scoop-share"></button>
        <div class="scoop-cheer"></div>
        <div class="scoop-actions">
          <button class="scoop-give"></button>
          <button class="scoop-back">回小岛</button>
          <button class="scoop-again"><img alt=""><span>再玩一次</span></button>
        </div>
      </div>
      <div class="scoop-announcement" aria-live="polite"></div>`;
    root.append(park);
    const find = name => park.querySelector('.scoop-'+name);
    const background = find('scene');
    const canvas = find('field');
    const ctx = canvas.getContext('2d');
    const play = find('play');
    const lanes = Array.from(park.querySelectorAll('.scoop-lane'));
    const order = find('order');
    const dots = find('dots');
    const label = find('label');
    const portrait = find('portrait').querySelector('img');
    const ending = find('ending');
    const share = find('share');
    const cheer = find('cheer');
    const give = find('give');
    const back = find('back');
    const again = find('again');
    const nextFriend = again.querySelector('img');
    const replay = again.querySelector('span');
    const speech = find('announcement');
    const textures = {};
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

    let round=0;
    try {
      const previous = Number(localStorage.getItem(roundStorage));
      if(Number.isSafeInteger(previous) && previous >= 0) round = previous;
    } catch { /* Private browsing can block storage. */ }

    let disposed=false, frame=0, lastFrame=0, time=0;
    let phase='loading', since=0, nextLaunch=0, lastCatch=-5;
    let guest, cone, stack, topper, choices, active, previousLane, pointer;
    let cart=0.5, target=0.5, angle=0, speed=0, celebrateAt=0;
    let interacted=false, mouthful=null, eaten=false, allDoneAt=0;
    let rainbowAt=-10, clapAt=-10, clapSide=1;
    let width=1, height=1, metrics, backdrop;
    const particles=[];
    const returning=[];
    const onHint = (text,cue) => {
      speech.textContent=text;
      api.hint(text,cue);
    };

    function resize() {
      width = Math.max(1, park.clientWidth);
      height = Math.max(1, park.clientHeight);
      const density = Math.min(2, window.devicePixelRatio || 1, 2450/Math.max(width,height));
      const pixelsX=Math.round(width*density);
      const pixelsY=Math.round(height*density);
      if(canvas.width!==pixelsX)canvas.width=pixelsX;
      if(canvas.height!==pixelsY)canvas.height=pixelsY;
      ctx.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
      const sceneKey = width < height*.95 ? 'park_tall' : 'park';
      if(backdrop !== sceneKey){
        backdrop = sceneKey;
        background.src = api.asset('scoop_'+sceneKey);
      }
      if(!guest) return;

      const wagon = Math.min(width*.385, height*.255);
      const wheel = wagon*.29;
      const deck = height*.961 - Math.max(0,(height-900)*.012);
      const cartTop = deck - wagon*.485 - wheel*.49;
      const ball = Math.min(width*.215, height*(guest.target===4 ? .106 : .121));
      const cloud = Math.min(width*.283,height*.197);
      const edge = Math.max(.189, wagon*.57/width);
      const xs = [edge,.5,1-edge];
      const pickSize = Math.min(width*.207,height*.113);
      const orderBottom = order.offsetTop + order.offsetHeight;
      const launchY = Math.max(height*.293,orderBottom + height*.022 + pickSize*1.28);
      metrics = {
        xs, wagon, wheel, deck, cartTop, ball, cloud, launchY, pickSize,
        coneTop:cartTop-ball*1.15,
        grab:Math.min(width*.138, Math.max(width*.09,ball*.96))
      };
      lanes.forEach((el,i) => {
        el.style.left = xs[i]*100+'%';
        el.style.top = (launchY-pickSize*.37)+'px';
        el.style.width = Math.min(width*.315, cloud*1.3)+'px';
        el.style.height = '24%';
      });
      cart=clamp(cart,edge,1-edge);
      target=clamp(target,edge,1-edge);
      // ResizeObserver runs after animation frames. Repaint immediately so WebKit
      // never presents a cleared canvas while rotating or mounting the game.
      draw();
    }

    function begin() {
      phase='collect';
      interacted=false;
      mouthful=null;
      eaten=false;
      rainbowAt=clapAt=-10;
      since=time;
      guest=guests[round%guests.length];
      cone=guest.id==='kitten' ? 'cone1' : 'cone0';
      stack=[];
      topper=null;
      choices=round===0 ? ['pink','purple','yellow'] : shuffle(flavors).slice(0,3);
      if(guest.id==='bear' && !choices.includes('rainbow')) choices[1]='rainbow';
      active=null;
      previousLane=1;
      nextLaunch=time+2.4;
      pointer=null;
      lastCatch=time-5;
      particles.length=0;
      returning.length=0;
      cart=target=.5;
      angle=speed=0;
      order.hidden=false;
      play.hidden=false;
      ending.hidden=true;
      share.hidden=false;
      cheer.classList.remove('scoop-thanks');
      replay.textContent='再玩一次';
      nextFriend.hidden=false;
      nextFriend.src=textures[guests[(round+1)%guests.length].id].src;
      portrait.src=textures[guest.id].src;
      label.textContent=guest.order;
      order.setAttribute('aria-label', guest.name+'：'+guest.order+'，再听一次');
      dots.replaceChildren();
      for(let i=0;i<guest.target;i++){
        const dot=document.createElement('span');
        dot.className='scoop-dot';
        dot.textContent=i+1;
        dots.append(dot);
      }
      resize();
      showChoices();
      onHint(guest.hint,guest.id==='kitten'?'cat':guest.id);
    }

    function showChoices(){
      const focused=lanes.indexOf(document.activeElement);
      lanes.forEach((el,i)=>{
        const item=choices[i];
        el.hidden=!item;
        if(item) el.setAttribute('aria-label',phase==='collect'?'接'+names[item]+'球':'放上'+names[item]);
      });
      if(focused>=0 && !choices[focused])lanes[nearestLane(target)].focus({preventScroll:true});
    }

    function listLanes(){
      return [0,1,2].filter(i=>choices[i]);
    }

    function nearestLane(x){
      const distance=i=>Math.abs(metrics.xs[i]-x);
      return listLanes().reduce((a,b)=>distance(a)<distance(b)?a:b);
    }

    function launch(i, aimed){
      if(!choices[i] || (phase!=='collect' && phase!=='decorate')) return;
      if(aimed){
        target=metrics.xs[i];
        interacted=true;
      }
      if(active?.lane===i){
        if(aimed && active.seconds>1 && time-active.at<active.seconds){
          const progress=(time-active.at)/active.seconds;
          active.seconds=.95;
          active.at=time-progress*active.seconds;
        }
        return;
      }
      if(active){
        const pos=fallingPosition();
        returning.push({...pos,item:active.item,lane:active.lane,at:time});
      }
      active={lane:i,item:choices[i],at:time,seconds:aimed ? .95 : 1.92};
      api.sound(305,615,.12,.035);
    }

    // All pointer coordinates are normalized, so an in-progress drag survives rotation.
    function pointerPosition(event){
      const rect=play.getBoundingClientRect();
      return {x:clamp((event.clientX-rect.left)/width),y:clamp((event.clientY-rect.top)/height)};
    }

    play.onpointerdown = event => {
      if(!event.isPrimary || event.button!==0 || pointer) return;
      interacted=true;
      const pos=pointerPosition(event);
      play.setPointerCapture(event.pointerId);
      const lower=pos.y>.48;
      const onCart=lower && Math.abs(pos.x-cart)*width<metrics.wagon*.57 && pos.y>.67;
      pointer={id:event.pointerId, x:pos.x, y:pos.y, lower, moved:false, offset:onCart ? cart-pos.x : 0};
      if(!onCart)launch(nearestLane(pos.x),true);
    };
    play.onpointermove = event => {
      if(!pointer || event.pointerId!==pointer.id || !pointer.lower) return;
      const pos=pointerPosition(event);
      if(!pointer.moved && Math.abs(pos.x-pointer.x)*width<6) return;
      pointer.moved=true;
      target=clamp(pos.x+pointer.offset,metrics.xs[0],metrics.xs[2]);
    };
    play.onpointerup = event => {
      if(!pointer || event.pointerId!==pointer.id) return;
      if(pointer.lower && !pointer.caught){
        launch(nearestLane(pointer.moved?target:pointer.x),true);
      }
      pointer=null;
    };
    play.onlostpointercapture = play.onpointercancel = event => {
      if(event.pointerId===pointer?.id)pointer=null;
    };
    lanes.forEach((button,i)=>{
      button.onclick=event=>{ if(event.detail===0) launch(i,true) };
    });
    order.onclick=()=>api.repeat();
    play.onkeydown=event=>{
      if(!['ArrowLeft','ArrowRight'].includes(event.key))return;
      event.preventDefault();
      if(event.repeat)return;
      const indexes=listLanes();
      const index=indexes.indexOf(nearestLane(target));
      const next=indexes[(index+(event.key==='ArrowLeft'?-1:1)+indexes.length)%indexes.length];
      lanes[next].focus();
      launch(next,true);
    };
    back.onclick=()=>api.home();
    again.onclick=event=>{
      if(phase==='failed'){
        ending.hidden=true;
        prepare();
        return;
      }
      if(phase!=='won')return;
      api.sound(440,870,.14);
      begin();
      if(event.detail===0)lanes[0].focus({preventScroll:true});
    };
    give.onclick=event=>{
      deliver();
      if(event.detail===0)share.focus({preventScroll:true});
    };
    share.onclick=event=>{
      if(phase==='ready')deliver();
      else if(phase==='won')feed(event.clientX-park.getBoundingClientRect().left);
    };

    function ballWidth(i) { return metrics.ball*(1-.035*i) }
    function nextItemY(index) {
      return metrics.coneTop+metrics.ball*stackCenter(index);
    }
    function cloudAt(i){
      const {xs,launchY,pickSize}=metrics;
      const bob=reduced?0:Math.sin(time*2.6+i*2)*height*.008;
      const y=launchY+bob+(i===1?-.012:0)*height;
      return { x:xs[i]*width, y, source:y-pickSize*.69 };
    }

    function fallingPosition(){
      const {lane,item,at,seconds} = active;
      const launch=cloudAt(lane);
      const radius=metrics.pickSize;
      const y0=launch.source;
      const y1=nextItemY(stack.length);
      const elapsed=(time-at)/seconds;
      // A missed ball bounces in place forever. At each landing the cart has a wide catch area.
      let t, y;
      if(elapsed<1){
        t=clamp(elapsed);
        const jump=reduced ? 0 : height*.075;
        y=mix(y0,y1,t*t)-jump*4*t*(1-t);
      }else{
        t=((time-at-seconds)%1.45)/1.45;
        y=y1-Math.max(height*.041,(y1-y0)*.76)*4*t*(1-t);
      }
      const near=Math.abs(launch.x-cart*width)<metrics.grab;
      const distance=Math.max(1,Math.abs(y1-y0));
      const approach=clamp(1-(y1-y)/(distance*.32));
      const landedSize=phase==='decorate' ? metrics.ball*.68 : ballWidth(stack.length);
      const x=near ? mix(launch.x,cart*width,smooth(approach)) : launch.x;
      return {x,y,size:mix(radius,landedSize,approach),rotation:reduced?0:Math.sin(t*Math.PI*2)*.11,
              item, contact:near && (elapsed>.93 && approach>.58)};
    }

    function advance() {
      const {item,lane}=active;
      active=null;
      if(pointer)pointer.caught=true;
      lastCatch=time;
      previousLane=lane;
      const hitY=nextItemY(stack.length);
      burst(cart*width,hitY,16);
      api.effect?.('plop',.22,0,1.1+stack.length*.08);
      api.sound(495,900,.14,.065);
      api.sound(980,1270,.19,.039,'sine',.09);
      if(phase==='decorate'){
        const fromLane=lanes.includes(document.activeElement);
        topper=item;
        since=time;
        phase='ready';
        play.hidden=true;
        pointer=null;
        target=.5;
        order.hidden=true;
        ending.hidden=false;
        cheer.textContent='哇！可以给我吗？';
        give.hidden=false;
        give.textContent='送给'+guest.name;
        share.setAttribute('aria-label',give.textContent);
        back.hidden=again.hidden=true;
        if(fromLane)give.focus({preventScroll:true});
        onHint('做好了！点一下甜筒，送给'+guest.name+'吧。','give');
        return;
      }

      stack.push(item);
      if(item==='rainbow')rainbowAt=time;
      const dot=dots.children[stack.length-1];
      dot.replaceChildren(textures[item].cloneNode());
      dot.classList.add('scoop-filled');
      speech.textContent='接到'+names[item]+'球，第'+stack.length+'个！';
      if(stack.length===guest.target){
        phase='decorate';
        since=time;
        choices=shuffle(toppings);
        label.textContent='选个装饰吧！';
        order.setAttribute('aria-label','选一个装饰，再听一次');
        onHint('接满啦！选一个喜欢的装饰，放在最上面。','deco');
      }else if(guest.id==='kitten'){
        choices[lane]=null;
      }else{
        const available=flavors.filter(flavor=>!choices.includes(flavor));
        choices[lane]=random(available);
        if(stack.length===guest.target-1 && !choices.includes('rainbow'))choices[lane]='rainbow';
      }
      nextLaunch=time+(phase==='decorate'?2.6:1.7);
      showChoices();
    }

    function deliver(){
      if(phase!=='ready')return;
      phase='won';
      since=time;
      celebrateAt=time;
      cheer.classList.add('scoop-thanks');
      cheer.textContent='点一下，喂我吃吧！';
      share.setAttribute('aria-label','喂'+guest.name+'吃一口');
      give.hidden=true;
      back.hidden=again.hidden=false;
      burst(width*.4,height*.35,28);
      burst(width*.7,height*.34,28);
      api.sound(390,1200,.32,.063);
      api.sound(1100,1450,.23,.05,'triangle',.23);
      onHint(guest.name+'好开心！点一下，喂它吃冰激凌吧！','taste');
      const title=guest.name+'的'+(stack.length===4?'四层':stack.includes('rainbow')?'彩虹':'三层')+'甜筒';
      ++round;
      try { localStorage.setItem(roundStorage,String(round)); } catch {}
      api.complete({title,picture:makePicture()});
    }

    // The photo was taken when we handed over the tower, so bites never alter the keepsake.
    function feed(touchX){
      if(time-since<.24 || mouthful)return;
      if(eaten){
        const {fx,fy,portion}=endingLayout();
        clapSide=touchX>fx ? 1 : -1;
        clapAt=time;
        celebrateAt=time;
        burst(fx+clapSide*portion*.24,fy,21);
        api.sound(175,78,.083,.046,'triangle');
        api.sound(550,980,.16,.05);
        return;
      }
      const item=topper || stack.pop() || cone;
      topper=null;
      eaten=item===cone;
      mouthful={item,at:time,index:stack.length};
      api.effect?.('bite',.23,.24,1.1);
      api.sound(780,235,.13,.047);
      api.sound(330,760,.12,.038,'triangle',.28);
    }

    function finishBite(){
      const {fx,fy}=endingLayout();
      mouthful=null;
      celebrateAt=time;
      burst(fx,fy,14);
      if(eaten){
        allDoneAt=time;
        share.setAttribute('aria-label','跟'+guest.name+'击掌');
        cheer.textContent='谢谢你，真好吃！';
        onHint('好好吃，谢谢你！我们击个掌吧！','slap');
      }
    }

    function burst(x,y,count){
      if(reduced)return;
      for(let i=0;i<count;i++){
        const heading=Math.PI*2*(i/count);
        const size=metrics.ball*(.055+Math.random()*.068);
        const velocity=(.11+Math.random()*.25)*height;
        particles.push({
          x,y,dx:Math.cos(heading)*velocity,dy:Math.sin(heading)*velocity-height*.16,
          at:time,life:.52+Math.random()*.37,size,color:random(candy),star:i%3===0
        });
      }
    }

    // Artwork and animation. All cone coordinates below are relative to the upper rim.
    function sprite(context,id,x,y,w,h,turn=0){
      const image=textures[id];
      const drawHeight=h ?? w*image.naturalHeight/image.naturalWidth;
      context.save();
      context.translate(x,y);
      if(turn)context.rotate(turn);
      context.drawImage(image,-w*.5,-drawHeight*.5,w,drawHeight);
      context.restore();
    }

    function shadow(context,x,y,w,h,opacity){
      context.save();
      context.translate(x,y);
      context.scale(w,h);
      const shade=context.createRadialGradient(0,0,0,0,0,.5);
      shade.addColorStop(0,'rgba(105,39,28,'+opacity+')');
      shade.addColorStop(1,'rgba(120,50,28,0)');
      context.fillStyle=shade;
      context.fillRect(-.5,-.5,1,1);
      context.restore();
    }

    function glow(x,y,r,bright){
      const light=ctx.createRadialGradient(x,y,0,x,y,r);
      light.addColorStop(0,bright);
      light.addColorStop(.42,'#fff9ae9f');
      light.addColorStop(1,'#fff6cf00');
      ctx.fillStyle=light;
      ctx.fillRect(x-r,y-r,2*r,2*r);
    }

    function star(x,y,r,color,angle=0){
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(0,-r);
      for(let i=0;i<4;i++){
        ctx.quadraticCurveTo(0,0,r,0);
        ctx.rotate(Math.PI/2);
      }
      ctx.fillStyle=color;
      ctx.fill();
      ctx.restore();
    }

    function stackCenter(index){
      let y=-.34;
      for(let i=0;i<index;i++) y-=.627*(1-.035*i);
      return y;
    }

    function drawTower(context,dy=0){
      const impact=reduced?1:clamp((time-lastCatch)/.42);
      const bounce=Math.sin(impact*Math.PI*2)*(1-impact);
      sprite(context,cone,0,.603,.905,1.39);
      stack.forEach((flavor,i)=>{
        const size=1-i*.035;
        const x=dy*(i+1)*.22;
        const y=stackCenter(i);
        const squash=i===stack.length-1 && !topper ? bounce : 0;
        shadow(context,x,y+.35*size,.97*size,.25,.48);
        sprite(context,flavor,x,y+squash*.035,size*(1+squash*.12),size*(.94-squash*.14));
      });
      if(topper){
        const x=dy*(stack.length+1)*.22;
        const y=stackCenter(stack.length);
        shadow(context,x,y+.25,.68,.16,.4);
        sprite(context,topper,x,y,.63,.62,-.1);
      }
    }

    function makePicture(){
      const mini=document.createElement('canvas');
      const top=-stackCenter(stack.length)+.41;
      mini.width=144;
      mini.height=Math.ceil((top+1.36)*120);
      const context=mini.getContext('2d');
      context.translate(72,top*120);
      context.scale(120,120);
      drawTower(context);
      return mini.toDataURL('image/webp',.9);
    }

    function bunting(){
      const size=Math.min(height*.047,width*.062);
      const n=Math.max(9,Math.round(width/(size*1.25)));
      const span=width/n;
      const ropeY=x=>height*(-.004+.087*Math.sin(x*Math.PI));
      ctx.lineWidth=Math.max(2,height*.0035);
      ctx.strokeStyle='#fff6cf';
      ctx.beginPath();
      for(let i=0;i<=n;i++)ctx.lineTo(i*span,ropeY(i/n));
      ctx.stroke();
      const shades=[['#ff9cae','#f84573'],['#fff8b1','#ffbd32'],['#fffdfa','#ffedd5'],['#acf7ed','#26cebb']];
      for(let i=0;i<n;i++){
        const x=(i+.5)*span;
        const y=ropeY((i+.5)/n);
        const angle=Math.atan2(ropeY((i+1)/n)-ropeY(i/n),span);
        ctx.save();
        ctx.translate(x,y);
        ctx.rotate(angle+(reduced?0:.045*Math.sin(2*time+i)));
        const paint=ctx.createLinearGradient(0,0,0,size);
        const [light,dark]=shades[i%shades.length];
        paint.addColorStop(0,light);
        paint.addColorStop(1,dark);
        ctx.fillStyle=paint;
        ctx.beginPath();
        ctx.moveTo(-size*.49,0);
        ctx.lineTo(size*.49,0);
        ctx.quadraticCurveTo(size*.08,size*1.13,0,size*1.13);
        ctx.quadraticCurveTo(-size*.08,size*1.13,-size*.49,0);
        ctx.fill();
        ctx.restore();
      }
    }

    function ocean(){
      if(!reduced){
        const horizon=height*(backdrop==='park_tall' ? .811 : .766);
        for(let i=0;i<12;i++){
          const alpha=Math.max(0,Math.sin(time*2.4+i*1.65));
          const x=width*(.24+.53*((i*37)%41)/41);
          const y=horizon+height*.045*((i*59)%73)/73;
          star(x,y,alpha*height*.009,'#ffffee');
        }
      }
      const age=time-rainbowAt;
      if(age<2.7 && (phase==='collect' || phase==='decorate')){
        const progress=reduced ? 1 : smooth(clamp(age/.76));
        const x=width*.5;
        const y=height*.735;
        const radius=Math.min(width*.388,height*.576);
        const band=radius*.033;
        const arc=Math.PI*(1+progress);
        const color=['#ff5171','#ffb344','#fff25e','#64e3a2','#5cbefe','#be8bf7'];
        ctx.save();
        ctx.globalAlpha=clamp((2.7-age)/.69)*.67;
        ctx.lineCap='round';
        ctx.lineWidth=band*1.065;
        color.forEach((shade,i)=>{
          ctx.strokeStyle=shade;
          ctx.beginPath();
          ctx.ellipse(x,y,radius-i*band,Math.min(height*.32,radius)-i*band,0,Math.PI,arc);
          ctx.stroke();
        });
        if(progress<1){
          star(x+Math.cos(arc)*(radius-band*2.5),y+Math.sin(arc)*(Math.min(height*.32,radius)-band*2.5),
            band*5,'#fff8c9',arc*.8);
        }
        ctx.restore();
      }
      bunting();
    }

    function drawChoices(){
      const {cloud,pickSize}=metrics;
      const lane=active?.lane;
      for(let i=0;i<choices.length;i++){
        const {x,y,source}=cloudAt(i);
        if(!choices[i]){
          ctx.save();
          ctx.globalAlpha=.53;
          sprite(ctx,'cloud',x,y,cloud*.82,cloud*.50);
          ctx.restore();
          ctx.beginPath();
          ctx.moveTo(x-cloud*.14,source);
          ctx.lineTo(x-cloud*.04,source+cloud*.09);
          ctx.lineTo(x+cloud*.15,source-cloud*.11);
          ctx.lineJoin='round';
          ctx.lineCap='round';
          ctx.strokeStyle='#fff';
          ctx.lineWidth=cloud*.128;
          ctx.stroke();
          ctx.strokeStyle='#23bc8e';
          ctx.lineWidth=cloud*.075;
          ctx.stroke();
          continue;
        }
        const pulse=reduced?0:Math.sin(time*3.5-i*3.3);
        const selected=lane===i;
        const top=phase==='decorate';
        const scale=selected ? 1.045+pulse*.035 : 1;
        const size=pickSize*(top ? .91 : 1);
        if(!selected && !returning.some(ball=>ball.lane===i)){
          glow(x,source,size*.86,'#ffffda');
          const rotation=reduced?0:Math.sin(time*2.5+i)*.075;
          const reveal=i===previousLane ? smooth(clamp((time-lastCatch)/.43)) : 1;
          const diameter=size*reveal;
          if(diameter>0)sprite(ctx,choices[i],x,source-(top?size*.05:0),diameter,diameter*.94,rotation);
        }
        sprite(ctx,'cloud',x,y,cloud*scale,cloud*.61/scale,pulse*.036);
        star(x-cloud*.49,y-cloud*.19,cloud*(.082+pulse*.019),'#ffffed');
        star(x+cloud*.405,y-cloud*.33,cloud*(.058-pulse*.016),'#ffea72');
      }
    }

    function drawBall(){
      if(!active)return;
      const {x,y,size,rotation,item}=fallingPosition();
      const {x:laneX,y:laneY}=cloudAt(active.lane);
      const {ball,cloud,deck}=metrics;
      const top=nextItemY(stack.length);
      const guide=clamp(Math.abs(laneX-cart*width)/ball);
      const source=laneY+cloud*.31;
      const landing=top+ball*.41;
      ctx.save();
      ctx.globalAlpha=guide*.76;
      const space=ball*.22;
      for(let point=source+((time*2.5)%1)*space;point<landing;point+=space){
        ctx.fillStyle='#fff9d1';
        ctx.beginPath();
        ctx.arc(laneX,point,ball*.04,0,Math.PI*2);
        ctx.fill();
      }
      const pulse=reduced?0:Math.sin(time*6);
      ctx.fillStyle='#fff3c990';
      ctx.strokeStyle='#ffad27';
      ctx.lineWidth=ball*.045;
      ctx.beginPath();
      ctx.ellipse(laneX,deck-ball*.012,ball*(.77+pulse*.06),ball*.135,0,0,2*Math.PI);
      ctx.fill();ctx.stroke();
      ctx.restore();
      glow(x,y,size,'#fffabe');
      sprite(ctx,item,x,y,size,size*.94,rotation);
      star(x-size*.50,y+size*.24,size*.13,'#fffde9');
      star(x+size*.43,y-size*.34,size*.096,'#fff66e');
    }

    function drawReturning(){
      for(let i=returning.length-1;i>=0;i--){
        const ball=returning[i];
        const progress=clamp((time-ball.at)/.26);
        if(progress>=1){returning.splice(i,1);continue}
        const destination=cloudAt(ball.lane);
        ctx.save();
        ctx.globalAlpha=1-progress;
        sprite(ctx,ball.item,mix(ball.x,destination.x,progress),mix(ball.y,destination.source,progress),ball.size);
        ctx.restore();
      }
    }

    function drawArrows(x,y){
      const {wagon}=metrics;
      const pulse=reduced?0:Math.sin(time*4.5);
      const size=wagon*.185;
      for(const side of [-1,1]){
        const arrowX=x+side*wagon*(.695+pulse*.023);
        if(arrowX<size || arrowX>width-size)continue;
        ctx.save();
        ctx.translate(arrowX,y);
        ctx.scale(side*size,size);
        ctx.lineJoin='round';
        ctx.lineCap='round';
        ctx.beginPath();
        ctx.moveTo(-.42,-.16);
        ctx.lineTo(-.03,-.16);
        ctx.lineTo(-.03,-.39);
        ctx.lineTo(.42,0);
        ctx.lineTo(-.03,.39);
        ctx.lineTo(-.03,.16);
        ctx.lineTo(-.42,.16);
        ctx.closePath();
        ctx.lineWidth=.245;
        ctx.strokeStyle='#d1773a';
        ctx.stroke();
        ctx.lineWidth=.17;
        ctx.strokeStyle='#fff8df';
        ctx.stroke();
        ctx.fillStyle='#ff9446';
        ctx.fill();
        ctx.restore();
      }
    }

    // One simple gesture is easier to imitate than a written instruction.
    function tapGuide(x,y,size,direction=1){
      const beat=reduced ? .8 : (time*1.24)%1;
      const distance=reduced ? 0 : .16*(1-Math.cos(beat*Math.PI*2));
      ctx.save();
      ctx.translate(x,y);
      ctx.scale(size*direction,size);
      ctx.lineCap='round';
      ctx.lineJoin='round';
      ctx.rotate(-.39);
      ctx.globalAlpha=1-beat;
      ctx.strokeStyle='#fff7db';
      ctx.lineWidth=.065;
      ctx.beginPath();
      ctx.arc(0,0,.18+.33*beat,0,Math.PI*2);
      ctx.stroke();
      ctx.globalAlpha=1;
      ctx.translate(0,distance);
      ctx.fillStyle='#ff7988';
      ctx.strokeStyle='#934727';
      ctx.lineWidth=.045;
      ctx.beginPath();
      ctx.moveTo(.05,.836);
      ctx.lineTo(.057,1.01);
      ctx.quadraticCurveTo(.28,1.08,.55,1.01);
      ctx.lineTo(.53,.836);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-.09,.54);
      ctx.lineTo(-.09,.09);
      ctx.bezierCurveTo(-.09,-.05,.108,-.05,.108,.09);
      ctx.lineTo(.108,.355);
      ctx.bezierCurveTo(.108,.246,.295,.274,.295,.388);
      ctx.bezierCurveTo(.295,.304,.467,.337,.467,.441);
      ctx.bezierCurveTo(.5,.371,.648,.435,.643,.538);
      ctx.quadraticCurveTo(.64,.734,.53,.88);
      ctx.quadraticCurveTo(.289,.952,.066,.88);
      ctx.lineTo(-.265,.612);
      ctx.bezierCurveTo(-.375,.512,-.256,.396,-.148,.484);
      ctx.closePath();
      const surface=ctx.createLinearGradient(0,.45,0,.93);
      surface.addColorStop(0,'#fff');
      surface.addColorStop(.78,'#fff7df');
      surface.addColorStop(1,'#ffd89b');
      ctx.fillStyle=surface;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    function introGuide(){
      if(interacted || phase!=='collect')return;
      const {pickSize}=metrics;
      const point=active ? fallingPosition() : cloudAt(0);
      const direction=point.x>width*.5 ? -1 : 1;
      tapGuide(point.x+direction*pickSize*.35,(point.source ?? point.y)+pickSize*.15,pickSize*.72,direction);
    }

    // A little metal stand wraps around the point of the cone.
    function stand(wagon,front){
      ctx.save();
      ctx.translate(0,wagon*.036);
      ctx.scale(wagon*.196,wagon*.196);
      if(!front){
        shadow(ctx,0,.014,1.48,.41,.69);
        ctx.beginPath();
        ctx.ellipse(0,-.47,.5,.126,0,0,2*Math.PI);
        ctx.lineWidth=.08;
        ctx.strokeStyle='#ffdf82';
        ctx.fillStyle='#914b21';
        ctx.fill();ctx.stroke();
      }else{
        const brass=ctx.createLinearGradient(-.5,0,.5,0);
        brass.addColorStop(0,'#9d4e18');
        brass.addColorStop(.20,'#ffb841');
        brass.addColorStop(.34,'#fff2b7');
        brass.addColorStop(.75,'#ffb337');
        brass.addColorStop(1,'#a25a1b');
        ctx.fillStyle=brass;
        ctx.beginPath();
        ctx.ellipse(0,-.47,.54,.13,0,0,Math.PI);
        ctx.lineTo(-.416,0);
        ctx.bezierCurveTo(-.374,.153,.374,.153,.416,0);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(0,-.47,.54,.13,0,0,Math.PI);
        ctx.strokeStyle='#ffef9c';
        ctx.lineWidth=.06;
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawCart(){
      const {wagon,wheel,deck,cartTop,ball,coneTop}=metrics;
      const x=cart*width;
      const impact=reduced?1:clamp((time-lastCatch)/.44);
      const bounce=Math.sin(impact*Math.PI*2)*(1-impact)*wagon*.038;
      const bend=clamp(speed,-1,1);
      shadow(ctx,x,deck,wagon*1.35,wagon*.18,.48);
      if(!pointer && Math.abs(speed)<.03)drawArrows(x,cartTop+wagon*.31);
      for(const side of [-1,1]){
        const center=x+wagon*.29*side;
        sprite(ctx,'wheel',center,deck-wheel*.48,wheel,wheel,angle);
      }
      ctx.save();
      ctx.translate(x,cartTop+bounce);
      ctx.rotate(-bend*.028);
      sprite(ctx,'cart',0,wagon*.243,wagon,wagon*.495);
      stand(wagon,false);
      ctx.save();
      ctx.translate(0,coneTop-cartTop);
      ctx.rotate(-bend*.048);
      ctx.scale(ball,ball);
      drawTower(ctx,-bend*.11);
      ctx.restore();
      stand(wagon,true);
      // The tip of the cone sits inside, just behind the raised gold lip.
      const body=textures.cart;
      ctx.drawImage(body,0,body.naturalHeight*.185,body.naturalWidth,body.naturalHeight*.5,
        -wagon*.5,wagon*(.243-.2475+.185*.495),wagon,wagon*.495*.5);
      ctx.restore();
      const age=clamp((time-lastCatch)/.90);
      if(age<1 && stack.length){
        const rise=reduced ? 1 : smooth(age);
        ctx.save();
        ctx.globalAlpha=clamp((1-age)*3.2);
        const flavor=names[stack[stack.length-1]];
        const shift=Math.min(ball*1.85,width*.22);
        const tx=clamp(x,shift,width-shift);
        ctx.translate(tx,Math.max(height*.37,nextItemY(stack.length)-ball*(.13+.74*rise)));
        ctx.textAlign='center';
        ctx.textBaseline='middle';
        ctx.font='900 '+(ball*(flavor.length>3 ? .37 : .43))+'px sans-serif';
        ctx.lineJoin='round';
        ctx.lineWidth=ball*.095;
        ctx.strokeStyle='#fff9e0';
        ctx.fillStyle='#ff447b';
        ctx.strokeText(flavor+' +1',0,0);
        ctx.fillText(flavor+' +1',0,0);
        ctx.restore();
      }
    }

    function drawParticles(){
      for(let i=particles.length-1;i>=0;i--){
        const part=particles[i];
        const t=time-part.at;
        if(t>=part.life){particles.splice(i,1);continue}
        const x=part.x+t*part.dx;
        const y=part.y+t*part.dy+.58*height*t*t;
        ctx.save();
        ctx.globalAlpha=clamp((part.life-t)*4);
        if(part.star)star(x,y,1.65*part.size,part.color,6*t);
        else{
          ctx.translate(x,y);ctx.rotate(t*15);
          ctx.fillStyle=part.color;
          ctx.fillRect(-part.size*.4,-part.size*.7,part.size*.8,part.size*1.4);
        }
        ctx.restore();
      }
    }

    function endingLayout(){
      const won=phase==='won';
      const enter=reduced?1:smooth(clamp((time-since)/.48));
      const delivery=won?enter:0;
      const finished=eaten && !mouthful ? (reduced?1:smooth(clamp((time-allDoneAt)/.52))) : 0;
      const center=height*(width<height ? .52 : .475);
      const wobble=reduced?0:Math.sin(time*3);
      const lift=reduced || !won ? 0 : Math.sin(clamp((time-celebrateAt)/.66)*Math.PI);
      const portion=Math.min(height*.648,width*.986);
      const x=width*.5-portion*(.246-delivery*.087);
      const unit=portion/(1.82-stackCenter(guest.target));
      const y=center+portion*.458-unit*1.30;
      const fx=width*.5+portion*.182*(1-finished);
      const fy=center-portion*(.028+lift*.09);
      const tilt=-.108+wobble*.021+.065*delivery;
      return {won,center,wobble,lift,portion,x,y,unit,fx,fy,tilt,rewardScale:won?1:enter};
    }

    function drawBite({fx,fy,x,y,portion,unit,tilt}){
      const {item,index,at}=mouthful;
      const t=clamp((time-at)/.44);
      const p=smooth(t);
      const base=item===cone;
      const heightOffset=(base ? .603 : stackCenter(index))*unit;
      const x0=x-Math.sin(tilt)*heightOffset;
      const y0=y+Math.cos(tilt)*heightOffset;
      const biteX=mix(x0,fx,p);
      const mouthY=fy+portion*(guest.id==='bunny' ? .066 : -.012);
      const biteY=mix(y0,mouthY,p)-4*p*(1-p)*portion*(base ? .16 : .069);
      const size=unit*(base ? .90 : toppings.includes(item) ? .63 : 1-.035*index);
      const zoom=1-p*p;
      sprite(ctx,item,biteX,biteY,size*zoom,size*zoom*(base ? 1.49 : .96),tilt+p*.53);
    }

    function drawEnding(){
      const layout=endingLayout();
      const {won,center,wobble,lift,portion,x,y,unit,fx,fy,tilt,rewardScale}=layout;
      ctx.save();
      ctx.globalAlpha=rewardScale;
      glow(width*.5,center,portion*.82,'#fffad9');
      for(let i=0;i<13;i++){
        const theta=i*2.4+(reduced?0:time*.28);
        star(width*.5+Math.cos(theta)*portion*.596,center+Math.sin(theta)*portion*.46,
          portion*(.02+.013*Math.sin(time*4+i)),i%2?'#ffffea':'#ffda51',theta);
      }
      const id=won && !mouthful ? guest.id+'_happy' : guest.id;
      const friendWidth=textures[id].naturalWidth/textures[id].naturalHeight;
      const friendHeight=portion*(.68+lift*.03);
      sprite(ctx,'cloud',fx,center+portion*(.352+.007*wobble),portion*.445,portion*.27,wobble*.026);
      shadow(ctx,fx,center+portion*.305,portion*.47,portion*.087,.29*(1-lift));
      sprite(ctx,id,fx,fy,friendHeight*friendWidth,friendHeight,wobble*.03);
      ctx.restore();

      if(!eaten){
        ctx.save();
        ctx.translate(mix(cart*width,x,rewardScale),mix(metrics.coneTop,y,rewardScale));
        const zoom=mix(metrics.ball,unit,rewardScale);
        ctx.scale(zoom,zoom);
        ctx.rotate(rewardScale*tilt);
        drawTower(ctx);
        ctx.restore();
      }
      if(mouthful)drawBite(layout);
      if(won){
        for(const side of [-1,1]){
          const drift=reduced ? .6 : ((time-celebrateAt)*.52+(side===1 ? .5 : 0))%1;
          ctx.save();
          ctx.globalAlpha=Math.sin(drift*Math.PI);
          sprite(ctx,'heart',fx+portion*.195*side,fy-portion*(.16+drift*.25),portion*.104,undefined,side*.2);
          ctx.restore();
        }
        if(!eaten && !mouthful && topper && time-since>2.4){
          tapGuide(x+unit*.30,y-unit*.44,unit*.61);
        }
        if(eaten && !mouthful && time-allDoneAt>.6){
          const pop=clamp((time-clapAt)/.39);
          for(const side of [-1,1]){
            const hand=fx+side*portion*.23;
            const blink=reduced ? 0 : Math.sin(time*4+side);
            ctx.save();
            const tapping=side===clapSide && pop<1;
            ctx.globalAlpha=tapping?1-pop:.55+blink*.24;
            ctx.strokeStyle='#fff8b6';
            ctx.lineWidth=portion*.009;
            ctx.beginPath();
            ctx.arc(hand,fy+portion*.017,portion*(tapping ? .069+pop*.12 : .074+blink*.008),0,Math.PI*2);
            ctx.stroke();
            ctx.restore();
          }
        }
      }
    }

    function draw(){
      ctx.clearRect(0,0,width,height);
      ocean();
      if(phase==='ready'||phase==='won'){
        drawEnding();
      }else{
        drawChoices();
        drawReturning();
        drawCart();
        drawBall();
        introGuide();
      }
      drawParticles();
    }

    function animate(stamp){
      if(disposed)return;
      const dt=Math.min(.05,Math.max(0,(stamp-lastFrame)/1000));
      time+=dt;
      lastFrame=stamp;
      if(phase==='won' && mouthful && time-mouthful.at>=.44)finishBite();
      if(phase==='collect' || phase==='decorate'){
        const difference=target-cart;
        speed=difference*(pointer?.moved?23:11);
        const delta=difference*(1-Math.exp(-dt*(pointer?.moved?23:11)));
        cart+=delta;
        angle+=delta*width/(metrics.wheel*.5);
        if(!active && pointer?.moved && !pointer.caught){
          const lane=nearestLane(cart);
          if(Math.abs(cart-metrics.xs[lane])*width < metrics.grab*.7)launch(lane,false);
        }
        if(!active && time>=nextLaunch && !pointer){
          const candidates=listLanes().filter(i=>i!==previousLane && Math.abs(cart-metrics.xs[i])*width>metrics.grab);
          if(candidates.length)launch(interacted ? random(candidates) : candidates[0],false);
        }
        if(active && fallingPosition().contact)advance();
      }
      draw();
      frame=requestAnimationFrame(animate);
    }

    function prepare(){
      phase='loading';
      const menu=['cart','wheel','cloud',...flavors,...toppings];
      for(const guest of guests)menu.push(guest.id,guest.id+'_happy');
      const keys=[...menu,'cone0','cone1'];
      Promise.all(keys.map(async key=>{
        textures[key]=await loadImage(api.asset(key.startsWith('cone')?key:'scoop_'+key));
      })).then(()=>{
        if(disposed)return;
        begin();
        frame=requestAnimationFrame(animate);
      },()=>{
        if(disposed)return;
        phase='failed';
        ending.hidden=false;
        share.hidden=true;
        back.hidden=false;
        give.hidden=true;
        again.hidden=false;
        nextFriend.hidden=true;
        replay.textContent='重新加载';
        cheer.textContent='小车还没准备好';
      });
    }

    const observer=new ResizeObserver(resize);
    observer.observe(park);
    resize();
    prepare();
    return ()=>{
      disposed=true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      park.remove();
    };
  }

  window.ScoopsGame={mount};
})();
