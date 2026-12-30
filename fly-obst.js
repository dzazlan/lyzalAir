// What stands in the way: buildings and piers from data/build.* and data/lines.json (PLAN 2.3, 2.4), in small squares so that a question costs nothing.
const T=10240,C=128,clamp=(x,a,b)=>x<a?a:x>b?b:x;
const HIGH=[5,6,5.5,9,5,0,16,9,14,4,10];   // height by kind; 5: by storeys
export async function obstacles(io){
  const[idx,bin,lines,vel]=await Promise.all([io.json('data/build.json').catch(()=>({})),io.bin('data/build.bin').catch(()=>new ArrayBuffer(0)),io.json('data/lines.json').catch(()=>({})),io.json('data/velana.json').catch(()=>null)]),dv=new DataView(bin),tiles=new Map();
  // the docks at Velana come from its own file (outlines), parked aircraft are added when velana.js has placed them
  const extra=[],own=(t,i,j,q)=>{const e=(q.b?Math.hypot(q.w,q.l):q.w)+12,x0=Math.min(q.X,q.X+(q.dx||0))-i*T-e,x1=Math.max(q.X,q.X+(q.dx||0))-i*T+e,z0=Math.min(q.Z,q.Z+(q.dz||0))-j*T-e,z1=Math.max(q.Z,q.Z+(q.dz||0))-j*T+e;for(let b=Math.floor(z0/C);b<=Math.floor(z1/C);b++)for(let a=Math.floor(x0/C);a<=Math.floor(x1/C);a++){const k=a*4096+b;let l=t.get(k);if(!l)t.set(k,l=[]);l.push(q)}};
  const seg=(x0,z0,x1,z1,w,k)=>extra.push({b:0,X:x0,Z:z0,dx:x1-x0,dz:z1-z0,w,h:k==='pier'?2.2:1.2,k,low:0});
  if(vel?.home){for(const d of vel.docks||[])if(d.f)for(let n=0;n<d.o.length;n+=2){const m=(n+2)%d.o.length;seg(d.o[n],d.o[n+1],d.o[m],d.o[m+1],.6,'dock')}}
  const park=l=>{for(const p of l||[]){const q={b:1,X:p.X,Z:p.Z,w:8.5,l:7,s:Math.sin(p.hdg),c:-Math.cos(p.hdg),h:5.6,k:'aircraft'};extra.push(q);for(const[id,t]of tiles){const[i,j]=id.split('_').map(Number);own(t,i,j,q)}}};
  // a tile is unpacked the first time somebody asks about it
  const tile=(i,j)=>{const id=i+'_'+j;let t=tiles.get(id);if(t)return t;t=new Map();tiles.set(id,t);const put=(o,x0,z0,x1,z1)=>{for(let b=Math.floor(z0/C);b<=Math.floor(z1/C);b++)for(let a=Math.floor(x0/C);a<=Math.floor(x1/C);a++){const k=a*4096+b;let l=t.get(k);if(!l)t.set(k,l=[]);l.push(o)}};
    const r=idx[id];if(Array.isArray(r))for(let n=r[0];n<r[0]+r[1];n++){const p=n*12;if(p+12>dv.byteLength)break;const x=dv.getUint16(p,true)*.2,z=dv.getUint16(p+2,true)*.2,w=dv.getUint16(p+4,true)*.05,l=dv.getUint16(p+6,true)*.05,a=dv.getUint16(p+8,true)/65536*2*Math.PI,k=dv.getUint8(p+10),lv=dv.getUint8(p+11),e=Math.hypot(w,l)+12;
      put({b:1,X:i*T+x,Z:j*T+z,w,l,s:Math.sin(a),c:-Math.cos(a),h:Math.max(HIGH[k]||0,lv*3.2+(k===5?3:1)),k},x-e,z-e,x+e,z+e)}
    for(const q of lines[id]||[])for(let n=0;n+3<q.p.length;n+=2){const[x0,z0,x1,z1]=[q.p[n],q.p[n+1],q.p[n+2],q.p[n+3]],e=q.w/2+12;put({b:0,X:i*T+x0,Z:j*T+z0,dx:x1-x0,dz:z1-z0,w:q.w/2,h:q.k==='bridge'?22:q.k==='pier'?2:1.6,k:q.k,low:q.k==='bridge'?14:0},Math.min(x0,x1)-e,Math.min(z0,z1)-e,Math.max(x0,x1)+e,Math.max(z0,z1)+e)}
    for(const q of extra)if(q.X>i*T-60&&q.X<i*T+T+60&&q.Z>j*T-60&&q.Z<j*T+T+60)own(t,i,j,q);
    return t};
  const dist=(o,X,Z)=>{if(o.b){const x=X-o.X,z=Z-o.Z,a=Math.abs(x*o.s+z*o.c)-o.l,b=Math.abs(-x*o.c+z*o.s)-o.w;return a<0&&b<0?Math.max(a,b):Math.hypot(Math.max(a,0),Math.max(b,0))}const L=o.dx*o.dx+o.dz*o.dz||1,t=clamp(((X-o.X)*o.dx+(Z-o.Z)*o.dz)/L,0,1);return Math.hypot(X-o.X-o.dx*t,Z-o.Z-o.dz*t)-o.w};
  // the nearest thing within r (12 m at most) that reaches higher than y. skip: a place round which piers do not count (the own berth)
  const near=(X,Z,r=0,y=-1)=>{const i=Math.floor(X/T),j=Math.floor(Z/T),l=tile(i,j).get(Math.floor((X-i*T)/C)*4096+Math.floor((Z-j*T)/C));let best=null,bd=r;if(l)for(const o of l){if(o.h<y||o.low>y+4&&y>=0)continue;const d=dist(o,X,Z);if(d<=bd){bd=d;best=o}}if(best)near.d=bd;return best};
  return{near,dist,park,home:vel?.home||null}}
