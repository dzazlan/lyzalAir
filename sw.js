// Keeps the big files (map, models, pictures, sounds, libraries) on the device, so that only the first visit has to download them.
// Pages and scripts always come from the network when there is one: an update is never held back.
// HEAVY names the contents of those files. Run "node tools/stamp-cache.mjs" after changing any of them.
const HEAVY='lz-heavy-d53e696c8e',LIGHT='lz-light';
// OFF holds one complete version of the game for playing without internet (see classic/offline.js). While it is there, everything comes from it.
const OFF='lz-offline',HERE=new URL(self.registration.scope),at=k=>HERE.href+'__offline/'+k,ext=p=>(p.match(/\.[a-z0-9]+$/i)||[''])[0];
let list=null;const current=()=>list??=(async()=>{if(!await caches.has(OFF))return null;const r=await (await caches.open(OFF)).match(at('current'));return r?r.json():null;})().catch(()=>null);
// a downloaded update takes over when the game is opened, never in the middle of a flight
async function change(){try{if(!await caches.has(OFF))return;const c=await caches.open(OFF),n=await c.match(at('next'));if(!n)return;const m=await n.json(),keep=new Set([at('current'),...Object.entries(m.files).map(([p,[h]])=>at(h+ext(p)))]);
 await c.put(at('current'),new Response(JSON.stringify(m),{headers:{'content-type':'application/json'}}));list=null;await c.delete(at('next'));for(const k of await c.keys())if(!keep.has(k.url))await c.delete(k);}catch{}}
async function kept(u,r){if(r.mode==='navigate')await change();const m=await current();if(!m)return null;const p=decodeURIComponent(u.pathname.slice(HERE.pathname.length))||'index.html',f=m.files[p];if(!f)return null;
 const a=await (await caches.open(OFF)).match(at(f[0]+ext(p)));if(!a)return null;const range=/^bytes=(\d+)-(\d*)$/.exec(r.headers.get('range')||'');if(!range)return a;
 const b=await a.arrayBuffer(),i=+range[1],j=range[2]?Math.min(+range[2],b.byteLength-1):b.byteLength-1;return new Response(b.slice(i,j+1),{status:206,headers:{'content-type':a.headers.get('content-type'),'content-range':`bytes ${i}-${j}/${b.byteLength}`,'content-length':String(j-i+1)}});}
const big=/\/(p|lib|data|assets)\/|\/packs\.json$|\/classic\/(models|livery|textures|draco|lib|fonts|audio)\/|\/classic\/[^/]+\.(webp|png|jpg|mp3|ogg|m4a|wav|woff2)$/;
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('lz-')&&k!==HEAVY&&k!==LIGHT&&k!==OFF)await caches.delete(k);await self.clients.claim();})()));
// the first visit is over before this file is in charge: the page hands over the list of what it used
self.addEventListener('message',e=>{if(e.data?.offline){list=null;return;}if(!Array.isArray(e.data?.keep))return;e.waitUntil((async()=>{if(await current())return;const c=await caches.open(HEAVY);for(const s of e.data.keep){try{const u=new URL(s);if(u.origin!==location.origin||!big.test(u.pathname)||await c.match(s))continue;const a=await fetch(s);if(a.status===200)await c.put(s,a);}catch{}}})());});
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==location.origin||!u.pathname.startsWith(HERE.pathname)||/\/(release|offline)\.json$/.test(u.pathname)||u.searchParams.has('o'))return;
 e.respondWith(kept(u,r).catch(()=>null).then(a=>a||usual(e,r,u)));});
async function usual(e,r,u){if(r.headers.has('range'))return fetch(r);
 if(big.test(u.pathname)&&r.cache!=='reload'){let c=null;try{c=await caches.open(HEAVY);const hit=await c.match(r.url);if(hit)return hit;}catch{}
  const a=await fetch(r);if(a.status===200&&c){const k=a.clone();later(e,c.put(r.url,k));}return a;}
 const key=u.origin+u.pathname;try{const a=await fetch(r);if(a.status===200){const k=a.clone();later(e,caches.open(LIGHT).then(c=>c.put(key,k)));}return a;}catch(err){const hit=await caches.match(key);if(hit)return hit;throw err;}
}
function later(e,p){p=p.catch(()=>{});try{e.waitUntil(p);}catch{}}
