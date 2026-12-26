'use strict';
const CACHE='plane-battle-shell-v34';
const SHELL=['/SkyStrike/style.css','/SkyStrike/announcements.js','/SkyStrike/update-v34-before.png','/SkyStrike/update-v34-after.png','/SkyStrike/visuals.js','/SkyStrike/solo-shared.js','/SkyStrike/solo.js','/SkyStrike/pvp-shared.js','/SkyStrike/multiplayer.js','/SkyStrike/catalog.js','/SkyStrike/appearance.js','/SkyStrike/game.js','/SkyStrike/account.js','/SkyStrike/chat.js','/SkyStrike/community.js','/SkyStrike/moderation.js','/SkyStrike/i18n.js','/SkyStrike/app.webmanifest','/SkyStrike/app-icon-180.png','/SkyStrike/app-icon-192.png','/SkyStrike/app-icon-512.png'];
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('plane-battle-shell-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 // Account, scores, chat, location and ranking responses are never cached.
 if(request.method!=='GET'||url.origin!==self.location.origin||url.pathname.startsWith('/api/'))return;
 if(request.mode==='navigate'){
  event.respondWith(fetch(request).then(async response=>{if(response.ok){const text=await response.clone().text();if(text.includes('id="game"')&&text.includes('id="accountDialog"'))event.waitUntil(caches.open(CACHE).then(cache=>cache.put('/',response.clone())))}return response}).catch(async()=>await caches.match('/')||new Response('游戏需要联网，请连接网络后重试。',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}})));return;
 }
 if(SHELL.includes(url.pathname))event.respondWith(fetch(request).then(response=>{if(response.ok)event.waitUntil(caches.open(CACHE).then(cache=>cache.put(request,response.clone())));return response}).catch(()=>caches.match(request)));
});
