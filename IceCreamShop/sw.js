// Only control this game. A complete file set must download before activation.
const base=self.registration.scope;
const prefix='ice-island:'+base+':';
const cacheName=prefix+'6949a30de990b2';
const paths=[
 "app.webmanifest",
 "apple-touch-icon.png",
 "art/astronaut.webp",
 "art/beach.webp",
 "art/bear.webp",
 "art/bee.webp",
 "art/bg.webp",
 "art/blossom.webp",
 "art/book.webp",
 "art/bunny.webp",
 "art/coin.webp",
 "art/cone0.webp",
 "art/cone1.webp",
 "art/cone2.webp",
 "art/crab.webp",
 "art/cream0.webp",
 "art/cream1.webp",
 "art/cream2.webp",
 "art/cream3.webp",
 "art/cut0.webp",
 "art/cut1.webp",
 "art/cut2.webp",
 "art/cut3.webp",
 "art/cut4.webp",
 "art/cut5.webp",
 "art/dino.webp",
 "art/farm_basket.webp",
 "art/farm_bee.webp",
 "art/farm_blossom.webp",
 "art/farm_can.webp",
 "art/farm_drop.webp",
 "art/farm_friend0.webp",
 "art/farm_friend1.webp",
 "art/farm_friend2.webp",
 "art/farm_fruit0.webp",
 "art/farm_fruit1.webp",
 "art/farm_fruit2.webp",
 "art/farm_fruit3.webp",
 "art/farm_fruit4.webp",
 "art/farm_fruit5.webp",
 "art/farm_happy0.webp",
 "art/farm_happy1.webp",
 "art/farm_happy2.webp",
 "art/farm_meadow.webp",
 "art/farm_soil.webp",
 "art/farm_tree0.webp",
 "art/farm_tree1.webp",
 "art/farm_tree2.webp",
 "art/fruit0.webp",
 "art/fruit1.webp",
 "art/fruit2.webp",
 "art/fruit3.webp",
 "art/islet.webp",
 "art/jar0.webp",
 "art/jar1.webp",
 "art/jar2.webp",
 "art/jar3.webp",
 "art/jar4.webp",
 "art/jar5.webp",
 "art/joy0.webp",
 "art/joy1.webp",
 "art/joy2.webp",
 "art/joy3.webp",
 "art/joy4.webp",
 "art/joy5.webp",
 "art/kid0.webp",
 "art/kid1.webp",
 "art/kid2.webp",
 "art/kid3.webp",
 "art/kid4.webp",
 "art/kid5.webp",
 "art/kitty.webp",
 "art/mascot.webp",
 "art/panda.webp",
 "art/pony.webp",
 "art/pop_bg.webp",
 "art/pop_chef0.webp",
 "art/pop_chef1.webp",
 "art/pop_chef2.webp",
 "art/pop_chef3.webp",
 "art/pop_chef4.webp",
 "art/pop_chef5.webp",
 "art/pop_fruit0.webp",
 "art/pop_fruit1.webp",
 "art/pop_fruit2.webp",
 "art/pop_fruit3.webp",
 "art/pop_fruit4.webp",
 "art/pop_fruit5.webp",
 "art/pop_jug0.webp",
 "art/pop_jug1.webp",
 "art/pop_jug2.webp",
 "art/pop_jug3.webp",
 "art/portrait.webp",
 "art/pup.webp",
 "art/rainbow.webp",
 "art/sauce0.webp",
 "art/sauce1.webp",
 "art/sauce2.webp",
 "art/scoop_bear.webp",
 "art/scoop_bear_happy.webp",
 "art/scoop_blue.webp",
 "art/scoop_brown.webp",
 "art/scoop_bunny.webp",
 "art/scoop_bunny_happy.webp",
 "art/scoop_cart.webp",
 "art/scoop_cherry.webp",
 "art/scoop_cloud.webp",
 "art/scoop_heart.webp",
 "art/scoop_kitten.webp",
 "art/scoop_kitten_happy.webp",
 "art/scoop_park.webp",
 "art/scoop_park_tall.webp",
 "art/scoop_pink.webp",
 "art/scoop_purple.webp",
 "art/scoop_rainbow.webp",
 "art/scoop_star.webp",
 "art/scoop_wheel.webp",
 "art/scoop_yellow.webp",
 "art/seal.webp",
 "art/stars.webp",
 "art/treasure.webp",
 "art/whale.webp",
 "art/wide.webp",
 "counter.css",
 "counter.js",
 "foley.mp3",
 "foundation.js",
 "icon-120.png",
 "icon-152.png",
 "icon-167.png",
 "icon-192.png",
 "icon-32.png",
 "icon-512.png",
 "index.html",
 "island.css",
 "island.js",
 "lines.js",
 "narrator.js",
 "orchard.css",
 "orchard.js",
 "popsicle.css",
 "popsicle.js",
 "scoops.css",
 "scoops.js",
 "sea-breeze.mp3",
 "shop.css",
 "shop.js",
 "studio.css",
 "studio.js",
 "voice-0.mp3",
 "voice-1.mp3",
 "voice-2.mp3"
];
const files=new Set(paths.map(path=>new URL(path,base).href));
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(cacheName);
  // Limit simultaneous requests on older tablets.
  for(let i=0;i<paths.length;i+=8){
   for(let attempt=0;attempt<3;attempt++){
    const group=paths.slice(i,i+8).map(path=>new Request(new URL(path,base),{cache:'reload'}));
    try{await cache.addAll(group);break}
    catch(error){
     if(attempt===2)throw error;
     await new Promise(resolve=>setTimeout(resolve,500*(attempt+1)));
    }
   }
  }
  await self.skipWaiting();
 })());
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==cacheName)await caches.delete(key);
  await self.clients.claim();
 })());
});
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET')return;
 const url=new URL(event.request.url);
 url.search='';
 url.hash='';
 const key=url.href===base?new URL('index.html',base).href:url.href;
 if(!files.has(key))return;
 event.respondWith((async()=>{
  const cache=await caches.open(cacheName);
  const hit=await cache.match(key);
  // Range requests (for example, an OS audio preview) need a real 206 response.
  if(!hit||event.request.headers.has('range'))return fetch(event.request);
  return hit;
 })());
});
