/* Service worker: guarda en caché las librerías pesadas de vendor/ (OpenCascade 50 MB y Three.js).
   Solo intercepta /vendor/. El resto de la app siempre viene de la red, así las actualizaciones llegan al instante.
   Si cambias algún archivo de vendor/, sube el número de CACHE. */
const CACHE='cad-vendor-v1';
const VENDOR=['vendor/opencascade.full.js','vendor/opencascade.full.wasm','vendor/three.module.js'];

self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith('cad-vendor-')&&k!==CACHE)await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||u.origin!==location.origin||!u.pathname.includes('/vendor/'))return;
  const key=u.origin+u.pathname;
  e.respondWith((async()=>{
    const c=await caches.open(CACHE),hit=await c.match(key);
    if(hit)return hit;
    const res=await fetch(r);
    if(res.ok&&res.status===200)e.waitUntil(c.put(key,res.clone()).catch(()=>{}));
    return res;
  })());
});

self.addEventListener('message',e=>{
  if(e.data!=='precache')return;
  e.waitUntil((async()=>{
    const c=await caches.open(CACHE);
    for(const p of VENDOR){
      const u=new URL(p,self.registration.scope).href;
      if(!(await c.match(u)))try{await c.add(u)}catch(err){}
    }
  })());
});
