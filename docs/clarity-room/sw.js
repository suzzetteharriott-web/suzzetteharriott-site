/* The Clarity Room: keeps only the app's look (page, fonts, icons, photos) on the phone so it opens fast.
   It never stores client information: anything from the secure database always comes fresh from the network. */
const V='clarity-live-13';
const SHELL=['./','./index.html','./manifest.webmanifest','./app/icon-192.png','./app/icon-512.png','./app/apple-touch-icon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin)return; /* database and payments: never touched */
  if(e.request.mode==='navigate'){e.respondWith(fetch(e.request,{cache:'no-store'}).then(r=>{if(r.ok){const c=r.clone();caches.open(V).then(x=>x.put('./index.html',c))}return r}).catch(()=>caches.match('./index.html')));return}
  if(/\.(woff2|png|webp|svg|webmanifest)$/.test(u.pathname)){e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request).then(n=>{const c=n.clone();caches.open(V).then(x=>x.put(e.request,c));return n})))}
});
