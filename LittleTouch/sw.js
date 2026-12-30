const version='little-touch-v3'
const files=['./','index.html','touch.png','pond.png','manifest.webmanifest','gallery.webp','nature.webp','koi.webp','flora.webp','glade.webp','style.css','core.js','water.js','sky.js','motors.js','garden.js','fluid.js','app.js']
self.oninstall=e=>e.waitUntil(caches.open(version).then(c=>c.addAll(files)).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('little-touch-')&&k!==version).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))
self.onfetch=e=>{
 if(e.request.method==='GET'&&e.request.url.startsWith(self.registration.scope))
  e.respondWith(caches.open(version).then(async c=>(await c.match(e.request,{ignoreSearch:true}))||fetch(e.request)))
}
