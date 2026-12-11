/* Cache only a neutral offline notice, never the app, its requests or its data. */
const CACHE_NAME='fa-app-cache-pwa-v1';
const OFFLINE=new URL('pwa-offline.html',self.registration.scope).href;
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.add(new Request(OFFLINE,{cache:'reload',credentials:'omit'}))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('fa-app-cache-')&&k!==CACHE_NAME).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET'||req.mode!=='navigate'||new URL(req.url).origin!==self.location.origin) return;
  event.respondWith(fetch(req,{cache:'no-store'}).catch(async()=>{
    const notice=await (await caches.open(CACHE_NAME)).match(OFFLINE);
    return notice||new Response('اتصل بالإنترنت لفتح منصة التحليل المالي.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
  }));
});
