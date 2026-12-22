// Opens the app from the copy saved on the phone, then looks for a newer one in the background.
// An update shows the next time the app is opened. Parking service requests are never cached.
const CACHE='parking-v2', FILES=['./','manifest.webmanifest','fonts/figtree.woff2','icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('parking-')&&x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin) return;
  const key=e.request.mode==='navigate'?'./':e.request;
  const fresh=fetch(key,{cache:'no-cache'}).then(async r=>{if(r.ok&&!r.redirected) await (await caches.open(CACHE)).put(key,r.clone());return r});
  e.waitUntil(fresh.catch(()=>{}));
  e.respondWith(caches.match(key).then(r=>r||fresh));
});
