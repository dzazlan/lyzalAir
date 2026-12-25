// Keeps the big files (map, models, pictures, sounds, libraries) on the device, so that only the first visit has to download them.
// Pages and scripts always come from the network when there is one: an update is never held back.
// HEAVY names the contents of those files. Run "node tools/stamp-cache.mjs" after changing any of them.
const HEAVY='lz-heavy-359abb4a93',LIGHT='lz-light';
const big=/\/(p|lib|data|assets)\/|\/packs\.json$|\/classic\/(models|livery|textures|draco|lib|fonts|audio)\/|\/classic\/[^/]+\.(webp|png|jpg|mp3|ogg|m4a|wav|woff2)$/;
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('lz-')&&k!==HEAVY&&k!==LIGHT)await caches.delete(k);await self.clients.claim();})()));
// the first visit is over before this file is in charge: the page hands over the list of what it used
self.addEventListener('message',e=>{if(!Array.isArray(e.data?.keep))return;e.waitUntil((async()=>{const c=await caches.open(HEAVY);for(const s of e.data.keep){try{const u=new URL(s);if(u.origin!==location.origin||!big.test(u.pathname)||await c.match(s))continue;const a=await fetch(s);if(a.status===200)await c.put(s,a);}catch{}}})());});
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==location.origin||r.headers.has('range')||!u.pathname.startsWith(new URL(self.registration.scope).pathname))return;
 if(big.test(u.pathname)&&r.cache!=='reload')e.respondWith((async()=>{let c=null;try{c=await caches.open(HEAVY);const hit=await c.match(r.url);if(hit)return hit;}catch{}
  const a=await fetch(r);if(a.status===200&&c){const k=a.clone();e.waitUntil(c.put(r.url,k).catch(()=>{}));}return a;})());
 else if(u.pathname.endsWith('release.json'))return;
 else e.respondWith((async()=>{const key=u.origin+u.pathname;try{const a=await fetch(r);if(a.status===200){const k=a.clone();e.waitUntil(caches.open(LIGHT).then(c=>c.put(key,k)).catch(()=>{}));}return a;}catch(err){const hit=await caches.match(key);if(hit)return hit;throw err;}})());
});
