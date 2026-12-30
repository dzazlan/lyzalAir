/* Offline play: the whole game is kept on this device as one complete version. offline.json (written by tools/stamp-cache.mjs) lists every
   file with its fingerprint; only files that changed are fetched for an update, and sw.js changes over to it when the game is next opened. */
(function(){
 const BOX='lz-offline',base=new URL('../',document.baseURI).href,at=k=>base+'__offline/'+k,$=id=>document.getElementById(id);
 const btn=$('offlineBtn'),line=$('offlineStatus'),drop=$('offlineRemove');if(!btn)return;
 const can='serviceWorker' in navigator&&'caches' in window&&window.isSecureContext&&!!window.crypto?.subtle;
 const version=$('buildVersion').textContent.trim().replace(/^v/,''),app=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches,ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
 let busy=false,stop=false,asked=false,ready=null;const MB=n=>Math.max(1,Math.round(n/1e6))+' MB',say=t=>{line.textContent=t;};
 const read=async k=>{const c=await caches.open(BOX),r=await c.match(at(k));return r?r.json():null;};
 const write=async(k,v)=>(await caches.open(BOX)).put(at(k),new Response(JSON.stringify(v),{headers:{'content-type':'application/json'}}));
 const print=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].slice(0,8).map(x=>x.toString(16).padStart(2,'0')).join('');
 const latest=async()=>{const r=await fetch(base+'offline.json?t='+Date.now(),{cache:'no-store'});if(!r.ok)throw Error('list');return r.json();};
 async function get(path,hash){   // one file: what the game already kept is used if it is exactly right, otherwise it is fetched
  for(const name of await caches.keys())if(/^lz-(heavy|light)/.test(name)){const r=await (await caches.open(name)).match(base+path,{ignoreSearch:true});if(r){const b=await r.arrayBuffer();if(await print(b)===hash)return [b,r.headers.get('content-type')];}}
  for(let n=0;;n++){try{const r=await fetch(base+path+'?o='+hash+(n?'.'+n:''),{cache:'no-store'});if(!r.ok)throw Error(r.status+' '+path);const b=await r.arrayBuffer();if(await print(b)!==hash)throw Error('changed '+path);return [b,r.headers.get('content-type')];}
   catch(e){if(n>2||stop)throw e;await new Promise(f=>setTimeout(f,800*(n+1)));}}
 }
 async function load(list,lanes,show){
  const box=await caches.open(BOX),have=new Set((await box.keys()).map(r=>r.url)),jobs=Object.entries(list.files).filter(([p,[h]])=>!have.has(at(h+ext(p)))),all=jobs.reduce((n,[,f])=>n+f[1],0);let done=0,i=0,bad=null;
  show?.(0,all);
  await Promise.all(Array.from({length:lanes},async()=>{while(i<jobs.length&&!bad&&!stop){const [p,[h,size]]=jobs[i++];try{const [b,type]=await get(p,h);await box.put(at(h+ext(p)),new Response(b,{headers:{'content-type':type||'application/octet-stream','content-length':String(b.byteLength)}}));done+=size;show?.(done,all);}catch(e){bad??=e;}}}));
  if(bad)throw bad;if(stop)throw Error('paused');
  if(!await read('current'))await write('current',list);else await write('next',list);
  navigator.serviceWorker.controller?.postMessage({offline:1});for(const k of await caches.keys())if(/^lz-(heavy|light)/.test(k))await caches.delete(k);   // no second copy of the same files
 }
 const ext=p=>(p.match(/\.[a-z0-9]+$/i)||[''])[0];
 async function look(){
  if(!can){btn.hidden=true;return;}
  const cur=await read('current'),size=cur&&Object.values(cur.files).reduce((n,f)=>n+f[1],0);drop.hidden=!cur;btn.classList.toggle('ok',!!cur);
  if(ready){btn.textContent='Restart for v'+ready;say('Version '+ready+' is downloaded. It starts the next time the game opens, or tap Restart.');}
  else if(cur){btn.textContent='✓ Plays offline';if(!busy)say('The whole game is on this device ('+MB(size)+'). It opens without internet.');}
  else btn.textContent='Download for offline';
  return cur;
 }
 async function download(){
  busy=true;stop=false;btn.textContent='Starting…';
  try{
   const keep=navigator.storage?.persist?.().catch(()=>false),list=await latest();
   await navigator.serviceWorker.ready;
   await load(list,4,(d,a)=>{const k=a?Math.floor(d/a*100):100;btn.textContent='Downloading '+k+'%  · tap to pause';say(MB(d)+' of '+MB(a)+'. Keep the game open. You can play while it downloads.');});
   await keep;busy=false;if(list.version!==version)ready=list.version;await look();
  }catch(e){busy=false;await look();const full=e?.name==='QuotaExceededError';btn.textContent=stop?'Continue download':'Try download again';say(stop?'Paused. What is already here is kept.':full?'There is not enough free space on this device. Offline play needs about 70 MB.':'The download stopped. Check the internet and tap again: it goes on from where it was.');console.warn('Offline',e);}
 }
 btn.onclick=async()=>{
  if(busy){stop=true;return;}
  if(ready){location.replace(base);return;}
  if(await read('current')){say('Looking for a newer version…');return renew(true);}
  if(ios&&!app&&!asked){asked=true;btn.textContent='Download here anyway';say('Best on iPad: tap Share, then “Add to Home Screen”. Open Lyzal Air from that icon and download there. Safari can delete the download if the game is not used for a week.');return;}
  download();
 };
 drop.onclick=async()=>{if(busy||!confirm('Remove the offline copy? The game will need internet again.'))return;await caches.delete(BOX);ready=null;navigator.serviceWorker.controller?.postMessage({offline:1});await look();say('The offline copy is removed.');};
 // with an offline copy the game starts from it at once; a newer version is fetched quietly for the next start
 async function renew(told){
  try{const cur=await read('current'),list=await latest();if(!cur||list.version===cur.version&&JSON.stringify(list.files)===JSON.stringify(cur.files)){if(told)say('You’re up to date. The game is on this device and opens without internet.');return;}
   busy=true;if(told)say('Downloading version '+list.version+'…');await load(list,told?4:1);busy=false;ready=list.version;await look();
  }catch(e){busy=false;if(told)say(navigator.onLine===false?'No internet now. The game on this device still works.':'Could not check now. The game on this device still works.');}
 }
 window.__OFFLINE={look,download,renew,get ready(){return ready;},has:()=>read('current')};
 look().then(cur=>{if(!cur||navigator.onLine===false)return;const go=()=>setTimeout(renew,6000),card=$('loadCard');if(card?.dataset.ready==='true')go();else{const o=new MutationObserver(()=>{if(card.dataset.ready==='true'){o.disconnect();go();}});o.observe(card,{attributes:true});}}).catch(()=>{});
})();
