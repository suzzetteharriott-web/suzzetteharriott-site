/* The Clarity Room: keeps only the app's look (page, fonts, icons, photos) on the phone so it opens fast.
   It never stores client information: anything from the secure database always comes fresh from the network. */
const V='clarity-live-17';
const SHELL=['./manifest.webmanifest','./app/icon-192.png','./app/icon-512.png','./app/apple-touch-icon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin)return; /* database and payments: never touched */
  if(e.request.mode==='navigate'){e.respondWith(fetch(e.request,{cache:'no-store'}).catch(()=>new Response('<!doctype html><html lang="en"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Clarity Room – Offline</title><body style="font:1.1rem system-ui;padding:2rem"><h1>The Clarity Room is offline</h1><p>Reconnect to the internet, then refresh this page to open the latest secure sign-in.</p></body></html>',{status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})));return}
  if(/\.(woff2|png|webp|svg|webmanifest)$/.test(u.pathname)){e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request).then(n=>{const c=n.clone();caches.open(V).then(x=>x.put(e.request,c));return n})))}
});
