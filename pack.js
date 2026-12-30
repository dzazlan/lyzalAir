// Many small files travel together: tools/pack.py puts them into packs, whose bytes are the pixels of a grey PNG (a kind of file every host serves), and lists them in packs.json.
// file(path) gives such a file as a Blob, or null if it is not in a pack (while developing there are no packs). Used by the page and by the worker.
let man=null;const open=new Map(),KEEP=14;
const list=base=>man??=(async()=>(await early(base+'packs.json'))||fetch(base+'packs.json'))().then(r=>r.ok?r.json():{}).catch(()=>({}));
// the page asks for the first packs before any script is there (index.html, __early): those answers are used once
export const early=url=>{const m=globalThis.__early,k=m?.get(url);m?.go?.();m?.delete(url);return k};
const again=async(url,on)=>{for(let t=1;;t++)try{const r=(t===1&&await early(url))||await fetch(url,{cache:t>2?'reload':'default'});if(!r.ok)throw new Error(url+' answered '+r.status);const b=new Uint8Array(await r.arrayBuffer());on?.(b.length);return b}catch(e){if(t>3)throw e;await new Promise(f=>setTimeout(f,500*t))}};
// the picture is one plane of 8 bits, rows of w bytes after a filter byte that is always 0
const unpack=async(url,on)=>{const f=await again(url,on),V=new DataView(f.buffer),idat=[];let w=0,h=0;for(let p=8;p<f.length;){const l=V.getUint32(p),t=V.getUint32(p+4);if(t===0x49484452){w=V.getUint32(p+8);h=V.getUint32(p+12)}else if(t===0x49444154)idat.push(f.subarray(p+8,p+8+l));p+=l+12}
  const o=new Uint8Array(w*h),R=new Blob(idat).stream().pipeThrough(new DecompressionStream('deflate')).getReader(),row=w+1;let q=0;
  for(;;){const{done,value:v}=await R.read();if(done)break;for(let k=0;k<v.length;){const c=q%row;if(!c){k++;q++;continue}const m=Math.min(row-c,v.length-k);o.set(v.subarray(k,k+m),Math.floor(q/row)*w+c-1);k+=m;q+=m}}
  if(q!==h*row)throw new Error(url+' is not complete');return o};
const idle=new Map(),release=name=>{clearTimeout(idle.get(name));idle.set(name,setTimeout(()=>{idle.delete(name);open.delete(name)},3000))};   // an opened pack (some MB) is let go when nothing has been asked of it for a while
export async function file(path,base='',on){const e=(await list(base))[path];if(!e)return null;const[name,at,len,type]=e;let p=open.get(name);if(!p){p=unpack(base+'p/'+name+'.png',on);p.catch(()=>open.delete(name));if(open.size>=KEEP)open.delete(open.keys().next().value)}else open.delete(name);open.set(name,p);const b=await p;release(name);return new Blob([b.subarray(at,at+len)],{type})}
