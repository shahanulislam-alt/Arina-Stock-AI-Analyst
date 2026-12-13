// Only the offline notice is stored. Market prices and private requests always use the network.
const cacheName="arina-offline-1";
self.addEventListener("install",e=>e.waitUntil(caches.open(cacheName).then(c=>c.add("/offline.html"))));
self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));
self.addEventListener("fetch",e=>{
 const u=new URL(e.request.url);
 if(e.request.mode!=="navigate"||u.origin!==location.origin||u.pathname.startsWith("/api/"))return;
 e.respondWith(fetch(e.request).catch(()=>caches.match("/offline.html")));
});
