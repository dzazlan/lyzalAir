// ISLES: plants, buildings, piers, docks, boats and people of all islands, streamed round the camera (PLAN.md 4.5).
// A worker (isles-work.js) decides per 10 km tile what stands where. Here the lists for each model and level of detail are filled from its answers whenever the camera has moved a little; the shaders fade by true distance, so nothing pops.
import {slimShape} from './lean.js';
import * as THREE from './lib/three.module.js';
import {SLOTS,PARTS,Pool,solid,layers,clamp,mix,smooth,packRGB} from './isles-geo.js';import {plants,KINDS,LODR} from './isles-plants.js';import {builds} from './isles-build.js';import {TILE,OBJ,ID} from './isles-data.js';
import {docks} from './isles-dock.js';import {load as folk} from './folk.js';import {life} from './isles-life.js';import * as Boats from './isles-boats.js';
const BUDGET=[140e3,210e3,560e3,1.0e6],FAR=[8500,11500,14500,16000],BOX=['shed','tank'];
export async function make(ctx){
  const S={uTl:{value:Array.from({length:SLOTS},()=>new THREE.Vector4())},uIsNight:{value:0},uMats:{value:null},uMatN:{value:null},uBoat:{value:null},uChK:{value:new THREE.Vector4(23.8,16.1,26.3,.55)}},V=ctx.view;
  const mats=Promise.all([layers(ctx,'assets/isles/mats.webp',12,true),layers(ctx,'assets/isles/matsn.webp',12,false)]).then(([a,b])=>{S.uMats.value=a;S.uMatN.value=b});ctx.wait(mats);{const t=new THREE.DataArrayTexture(new Uint8Array([188,188,188,255]),1,1,1);t.needsUpdate=true;S.uMats.value=S.uMatN.value=S.uBoat.value=t}
  const mat=solid(ctx,S),matDeck=solid(ctx,S,{inst:'none'}),matRoad=solid(ctx,S,{inst:'none',offset:-3,srf:`float dd=distance(vP,uCam);if(uPass==0&&1.-smoothstep(1100.,1900.,dd)<=ign(gl_FragCoord.xy))discard;if(L<8.5&&L>7.5){float n=texture(uNoise,absXZ(vP)/37.).r;s.alb=mix(s.alb,vec3(.40,.36,.28)*(.7+.6*n),.45);}`});
  const matStrip=solid(ctx,S,{inst:'none',offset:-5,srf:`float dd=distance(vP,uCam);if(uPass==0&&1.-smoothstep(4500.,6500.,dd)<=ign(gl_FragCoord.xy))discard;if(L>7.5){float n=texture(uNoise,absXZ(vP)/61.).r;s.alb*=.72+.55*n;}`});
  ctx.wait(layers(ctx,'assets/isles/boats.webp',2,true).then(t=>{S.uBoat.value=t}));await Promise.all([folk(ctx),Boats.realBoats?.(ctx)]);const P=await plants(ctx,S),B=builds(ctx,S,mat);
  // ---------- the worker. where there is none, the same code runs here
  let ask;try{const w=new Worker(new URL('./isles-work.js',import.meta.url),{type:'module'}),open=new Map();let n=0,dead=null;w.onmessage=({data:m})=>{const p=open.get(m.id);open.delete(m.id);m.e?p.bad(new Error(m.e)):p.ok(m.r)};w.onerror=e=>{dead=e;for(const p of open.values())p.bad(new Error('worker '+e.message))};ask=(f,...a)=>new Promise((ok,bad)=>{open.set(++n,{ok,bad});w.postMessage({id:n,f,a})});if(typeof OffscreenCanvas==='undefined')throw new Error('no OffscreenCanvas')}
  catch(e){const W=await import('./isles-work.js');ask=(f,...a)=>W[f](...a)}
  let known=new Set();const begun=ask('init',new URL('./',import.meta.url).href).then(r=>{known=new Set(r.tiles)}).catch(e=>console.warn('isles',e));
  // ---------- tiles
  const tiles=new Map(),free=Array.from({length:SLOTS-1},(_,i)=>i),DYN=SLOTS-1;let asked=0,last=0,force=true;
  // what velana.js builds itself is left out: a 20 m picture of its ground goes to the worker with the tile
  const claims=async(i,j)=>{const far=Math.abs(i+.5)>2||Math.abs(j+.5)>2;if(!far&&ctx.velanaReady)await ctx.velanaReady;   // or a quick start plants woods on the airport before it has said what is its own
    const f=far?ctx.claims?.near(i*TILE,j*TILE,TILE):ctx.m.velana?.claims;if(!f)return null;   // ctx.claims: ground kept free elsewhere
    const n=512,b=new Uint8Array(n*n);let any=false,t=performance.now();for(let z=0;z<n;z++){for(let x=0;x<n;x++){const v=+f(i*TILE+x*20+10,j*TILE+z*20+10);if(v){b[z*n+x]=v;any=true}}if(performance.now()-t>3){await new Promise(r=>setTimeout(r,8));t=performance.now()}}return any?b:null};
  // one mesh for the whole tile (seen from far), and one for each of its squares (near), all from the same buffers
  const mesh=(d,mt,g,cast)=>{if(!d)return null;const at={},A=(k,a,n,norm)=>at[k]=new THREE.BufferAttribute(a,n,norm),ix=new THREE.BufferAttribute(d.i,1),mk=(from,count,x,z,r)=>{const G=new THREE.BufferGeometry();for(const k in at)G.setAttribute(k,at[k]);G.setIndex(ix);G.setDrawRange(from,count);G.boundingSphere=new THREE.Sphere(new THREE.Vector3(x,2,z),r);const m=new THREE.Mesh(G,mt);m.matrixAutoUpdate=false;m.visible=false;g.add(m);return m};
    A('position',d.p,3);A('normal',d.n,4,true);A('uv',d.u,2);A('aT',d.t,4,true);A('aM',d.m,4);slimShape({attributes:at});const all=mk(0,d.i.length,TILE/2,TILE/2,TILE*.8),part=[];for(let q=0;q<d.parts.length;q+=5){const m=mk(...d.parts.slice(q,q+5));ctx.flag(m,{cast,mirror:cast});part.push(m)}return{all,tris:d.i.length/3,show(on,near){all.visible=on&&!near;for(const m of part)m.visible=on&&near}}};
  const open=async(k,i,j)=>{const slot=free.shift(),t={k,i,j,slot,X:i*TILE,Z:j*TILE,data:null};tiles.set(k,t);asked++;try{const c=await claims(i,j),d=await ask('tile',i,j,slot,c);if(!tiles.has(k)){free.push(slot);return}
      t.group=ctx.anchor(t.X,t.Z);t.deck=mesh(d.deck,matDeck,t.group,true);t.road=mesh(d.road,matRoad,t.group,false);t.strip=mesh(d.strip,matStrip,t.group,false);d.deck=d.road=d.strip=null;t.data=d;force=true}catch(e){console.warn('isles tile',k,e);t.data=null;t.bad=true}finally{asked--}};
  const close=t=>{tiles.delete(t.k);if(t.group)ctx.free(t.group);if(t.data||t.bad)free.push(t.slot);force=true};
  const gap=(t,X,Z)=>Math.hypot(Math.max(0,t.X-X,X-t.X-TILE),Math.max(0,t.Z-Z,Z-t.Z-TILE));
  const stream=()=>{const R=FAR[ctx.q.tier];for(const t of tiles.values())if(gap(t,V.X,V.Z)>R+4500&&(t.data||t.bad))close(t);if(asked>1||!free.length)return;let best=null,bd=R;
    for(let j=Math.floor((V.Z-R)/TILE);j<=Math.floor((V.Z+R)/TILE);j++)for(let i=Math.floor((V.X-R)/TILE);i<=Math.floor((V.X+R)/TILE);i++){const k=i+'_'+j;if(!known.has(k)||tiles.has(k))continue;const d=gap({X:i*TILE,Z:j*TILE},V.X+V.fx*2500,V.Z+V.fz*2500);if(d<bd){bd=d;best=[k,i,j]}}if(best)open(...best)};
  // ---------- which of it is drawn how
  const f=new THREE.Vector3(),u=new THREE.Vector3(),r=new THREE.Vector3(),pl=new Float64Array(12);let K=1,tris=0;const at={X:1e9,Z:1e9,Y:0,f:new THREE.Vector3(),fov:0,K:0};
  const frustum=()=>{f.set(0,0,-1).applyQuaternion(V.q);u.set(0,1,0).applyQuaternion(V.q);r.set(1,0,0).applyQuaternion(V.q);V.fx=f.x;V.fz=f.z;const h=(V.fov*.5+5)*Math.PI/180,w=Math.atan(Math.tan(V.fov*.5*Math.PI/180)*(ctx.cam.aspect||1.8))+.09,p=(o,a,s,k)=>{const c=Math.cos(k),q=Math.sin(k);pl[o]=f.x*q+a.x*s*c;pl[o+1]=f.y*q+a.y*s*c;pl[o+2]=f.z*q+a.z*s*c};p(0,r,1,w);p(3,r,-1,w);p(6,u,1,h);p(9,u,-1,h)};
  // x,z relative to the camera, y in the world. low: the mirror picture sees below the frame too
  const sees=(x,y,z,R,low)=>{y-=V.Y;return pl[0]*x+pl[1]*y+pl[2]*z>-R&&pl[3]*x+pl[4]*y+pl[5]*z>-R&&(low||pl[6]*x+pl[7]*y+pl[8]*z>-R&&pl[9]*x+pl[10]*y+pl[11]*z>-R)};
  // does the shade of something 16 m high at x,z fall into the picture?
  const shades=(x,z,R)=>sees(x,3,z,R,false)||sees(x+shx*.5,1,z+shz*.5,R,false)||sees(x+shx,1,z+shz,R,false);let shx=0,shz=0;
  const lk=KINDS.map(k=>k.lk),allPools=[...P.near.flat(),...P.proxy,...P.mir,...B.pools.flat(),...B.cast.filter(Boolean),B.far];
  const fill=()=>{const Y=V.Y,Y2=Y*Y,low=ctx.q.mirror>0&&Y<90,near=P.near,F=[.5,.75,1,1.15][ctx.q.tier],E3=LODR[3][3]*F,E4=Math.min(LODR[4][3],FAR[ctx.q.tier]),one=P.one,clump=P.clump,Fx=ctx.focus.X-V.X,Fz=ctx.focus.Z-V.Z,Fr=(ctx.focus.r*1.5+34)**2;const lean=ctx.q.tier<2;tris=0;P.mirI?.begin();{const L=ctx.U.uSun.value,k=L.y>.02?Math.min(16/L.y,75):0,q=Math.hypot(L.x,L.y,L.z)||1;shx=-L.x*k/q;shz=-L.z*k/q}for(const p of allPools)p.begin();one?.begin();clump?.begin();
    near.forEach((a,i)=>a.forEach((p,l)=>{const q=LODR[l],k=lk[i]*K;p.range.set(q[0]*k,lean&&i>2&&l===1?0:q[1]*k,q[2]*k,q[3]*k)}));   // on slower machines only palms have the finest model
    if(one)one.range.set(LODR[3][0]*K,LODR[3][1]*K,LODR[3][2]*F,LODR[3][3]*F);clump?.range.set(LODR[4][0]*F,LODR[4][1]*F,E4*.86,E4);
    for(const t of tiles.values()){const d=t.data;if(!d)continue;const ox=t.X-V.X,oz=t.Z-V.Z,g=gap(t,V.X,V.Z);t.road?.show(g<1900,true);t.deck?.show(g<11500,g<3500);t.strip?.show(g<6600,false);
      // plants, one by one near, as whole cells further away
      if(g<E3){const c=d.trees.c,a=d.trees.a;for(let q=0;q<c.length;q+=5){const x=ox+c[q],z=oz+c[q+1],h2=x*x+z*z,D=Math.sqrt(h2+Y2);if(D>E3+60)continue;const vis=sees(x,8,z,72,low);if(!vis&&D>330)continue;const s=c[q+2],n=c[q+3];
          if(D<560*K+70||D<330)for(let i=s;i<s+n;i++){const o=i*8,tx=ox+a[o],tz=oz+a[o+1],sp=Math.floor(a[o+7]/64),l=lk[sp],k=l*K,e=Math.sqrt(tx*tx+tz*tz+Y2),v=vis&&sees(tx,6,tz,14*l+2,low),n3=near[sp];
              if(v){const sm=lean&&sp>2;if(!sm&&e<LODR[0][3]*k+3)n3[0].one(a,i);if((sm||e>LODR[1][0]*k-3)&&e<LODR[1][3]*k+3)n3[1].one(a,i);if(e>LODR[2][0]*k-3&&e<LODR[2][3]*k+3)n3[2].one(a,i);if(one&&e>LODR[3][0]*k-3&&e<E3*l)one.one(a,i)}
              if(e<(sp>5?(lean?0:90):lean?150:270)&&shades(tx,tz,12)){const q=P.proxy[sp];q.one(a,i);if((tx-Fx)**2+(tz-Fz)**2<Fr)q.front()}if(low&&v&&a[o+6]<4&&e>0)e<162&&(!lean||sp<5||sp===6)?P.mir[sp].one(a,i):0;if(low&&v&&P.mirI&&e>124&&a[o+6]<4.99)P.mirI.one(a,i)}
          else if(one&&vis){one.add(a,s,D<1500?n:c[q+4]);if(low&&D<1600)P.mirI.add(a,s,c[q+4])}}}
      if(clump&&g<E4){const c=d.clumps.c;for(let q=0;q<c.length;q+=5){const x=ox+c[q],z=oz+c[q+1],D=Math.sqrt(x*x+z*z+Y2);if(D<LODR[4][0]*F-460||D>E4+460||!sees(x,6,z,480,false))continue;clump.add(d.clumps.a,c[q+2],c[q+3])}}
      // buildings and things
      const c=d.objs.c,a=d.objs.a;for(let q=0;q<c.length;q+=5){const x=ox+c[q],z=oz+c[q+1],D=Math.sqrt(x*x+z*z+Y2),vis=sees(x,8,z,250,low);if(!vis&&D>520||D>14000)continue;for(let i=c[q+2],e=i+c[q+3];i<e;i++){const o=i*16,tx=ox+a[o],tz=oz+a[o+1],id=Math.floor(a[o+3]/64),w=OBJ[id],m=Math.sqrt(tx*tx+tz*tz+Y2),R=(a[o+13]+a[o+12])*.6+8,k=Math.min(1,K*1.1)*(lean?.7:1);
          if(m<(lean?150:300)&&B.cast[id]&&shades(tx,tz,R*.6)){const q=B.cast[id];q.one(a,i);if((tx-Fx)**2+(tz-Fz)**2<Fr+900)q.front()}if(!vis||!sees(tx,4,tz,R,low))continue;const r0=w.r0*k,r1=w.r1;if(m<r0*1.2+2)B.pools[id][0].one(a,i);if(m>r0*.78-2&&m<r1*1.18+2)B.pools[id][1].one(a,i);if(w.box&&m>r1*.88-2)B.far.one(a,i)}}}
    for(let i=0;i<OBJ.length;i++){const w=OBJ[i],k=Math.min(1,K*1.1)*(lean?.7:1);B.pools[i][0].range.set(0,0,w.r0*k,w.r0*k*1.2);B.pools[i][1].range.set(w.r0*k*.78,w.r0*k,w.r1,w.r1*1.18)}
    for(const p of allPools){const n=p.end();if(p.m.layers.isEnabled(0))tris+=n}P.mirI?.end();if(one)tris+=one.end();if(clump)tris+=clump.end();
    // too much to draw: nearer limits, slowly, and back again
    const b=BUDGET[ctx.q.tier];if(tris>b)K=Math.max(.42,K*Math.max(.8,(b/tris)**.6));else if(tris<b*.72&&K<1)K=Math.min(1,K*1.03)};
  const stale=()=>{const m=Math.hypot(V.X-at.X,V.Z-at.Z,V.Y-at.Y);return force||m>2.2+V.Y*.006||at.f.dot(f)<.9993||Math.abs(at.fov-V.fov)>.5||at.roll===undefined||Math.abs(at.roll-r.y)>.03||at.mir!==(V.Y<90)||(K<.995&&ctx.frame%20===0)};
  // ---------- trees asked for by others: a tile of their own that is always there
  const guests=[];
  const addTrees=(group,list)=>{const gp=group?.userData?.at,ox=0,oz=0;const by=new Map();for(const q of list){const i=Math.floor(q.X/TILE),j=Math.floor(q.Z/TILE),k=i+'_'+j;(by.get(k)||by.set(k,{i,j,l:[]}).get(k)).l.push(q)}for(const{i,j,l}of by.values())guests.push({i,j,l});merge();return list.length};
  // they join the tile they stand in, sorted into its cells
  const merge=()=>{for(const g of guests){const t=tiles.get(g.i+'_'+g.j);if(!t?.data||t.data.got?.has(g))continue;(t.data.got??=new Set()).add(g);const C=80,n=g.l.length,a=new Float32Array(n*8),name={palm:0,lean:1,young:2,almond:3,tree:3,hibiscus:4,banyan:5,shrub:6,pandanus:7,bush:8},h=(x,z,k)=>{const s=Math.sin(x*12.9898+z*78.233+k*37.7)*43758.5453;return s-Math.floor(s)};
      const L=g.l.map(q=>{const x=q.X-t.X,z=q.Z-t.Z,s=typeof q.kind==='number'?q.kind:name[q.kind]??(h(q.X,q.Z,1)<.6?0:1);return[x,z,q.Y??1.6,q.scale||1,q.yaw??h(q.X,q.Z,2)*6.283,h(q.X,q.Z,3),.5+(q.lean||0),t.slot+64*s,Math.floor(z/C)*128+Math.floor(x/C)]}).sort((p,q)=>p[8]-q[8]),cells=[];L.forEach((q,i)=>{a.set(q.slice(0,8),i*8)});
      const A=t.data.trees,m=A.a.length/8,na=new Float32Array(A.a.length+a.length);na.set(A.a);na.set(a,A.a.length);for(let i=0;i<n;){let e=i;while(e<n&&L[e][8]===L[i][8])e++;cells.push((L[i][8]%128+.5)*C,(Math.floor(L[i][8]/128)+.5)*C,m+i,e-i,e-i);i=e}const nc=new Float64Array(A.c.length+cells.length);nc.set(A.c);nc.set(cells,A.c.length);t.data.trees={a:na,c:nc};force=true}};
  // boats that others put at their quays: {id,X,Z,yaw,s,hull,trim}. they join the things of their tile
  const fleets=[],addBoats=list=>{const by=new Map();for(const q of list){const i=Math.floor(q.X/TILE),j=Math.floor(q.Z/TILE),k=i+'_'+j;(by.get(k)||by.set(k,{i,j,l:[]}).get(k)).l.push(q)}fleets.push(...by.values());moor()};
  const moor=()=>{for(const g of fleets){const t=tiles.get(g.i+'_'+g.j);if(!t?.data||t.data.got?.has(g))continue;(t.data.got??=new Set()).add(g);const C=320,A=t.data.objs,n0=A.a.length/16,cells=[],L=g.l.map(q=>{const o=OBJ[q.id],x=q.X-t.X,z=q.Z-t.Z,s=q.s,h=Math.sin(q.X*12.9898+q.Z*78.233)*43758.5453;return[Math.floor(z/C)*32+Math.floor(x/C),[x,z,0,t.slot+64*q.id,q.yaw,s,s,s,packRGB(...q.hull),packRGB(...q.trim),(h-Math.floor(h))*.999,1,o.w*s,o.l*s,o.hw*s,0]]}).sort((p,q)=>p[0]-q[0]);
      const a=new Float32Array(A.a.length+L.length*16);a.set(A.a);L.forEach((q,i)=>a.set(q[1],A.a.length+i*16));for(let i=0;i<L.length;){let e=i;while(e<L.length&&L[e][0]===L[i][0])e++;cells.push((L[i][0]%32+.5)*C,(Math.floor(L[i][0]/32)+.5)*C,n0+i,e-i,0);i=e}const c=new Float64Array(A.c.length+cells.length);c.set(A.c);c.set(cells,A.c.length);t.data.objs={a,c};force=true}};
  const api={S,P,B,mat,KINDS,tiles,addBoats,touch:()=>{force=true},ask,sees,palm:{addTrees},addTrees,get K(){return K},get tris(){return tris},get busy(){return asked},ready:begun};
  const D=api.docks=docks(ctx,S,mat,matDeck,api),L=api.life=life(ctx,S,mat,api,DYN);api.dock=D.dock;
  // triangles by picture: [main, shadow maps, mirror]. for tuning
  api.time=(n=10)=>{const t=performance.now();for(let i=0;i<n;i++)fill();return(performance.now()-t)/n};
  // for driving: piers and quays of the tile round a place, and the nearest trunk
  api.decks=(X,Z)=>{const o=[];for(const t of tiles.values())if(t.deck&&X>t.X-60&&X<t.X+TILE+60&&Z>t.Z-60&&Z<t.Z+TILE+60)o.push(t.deck.all);return o};
  const CW=80,CC=TILE/CW;api.trunk=(X,Z,r)=>{for(const t of tiles.values()){const x=X-t.X,z=Z-t.Z,T=t.data?.trees;if(!T||x<0||z<0||x>=TILE||z>=TILE)continue;if(!t.woods){t.woods=new Map();for(let q=0;q<T.c.length;q+=5)t.woods.set(Math.floor(T.c[q+1]/CW)*CC+Math.floor(T.c[q]/CW),q)}
    let b=null,bd=r;for(let j=Math.floor((z-r)/CW);j<=Math.floor((z+r)/CW);j++)for(let i=Math.floor((x-r)/CW);i<=Math.floor((x+r)/CW);i++){const q=t.woods.get(j*CC+i);if(q===undefined)continue;for(let n=T.c[q+2],e=n+T.c[q+3];n<e;n++){const o=n*8,k=Math.floor(T.a[o+7]/64);if(k>5)continue;const dx=T.a[o]-x,dz=T.a[o+1]-z,d=Math.hypot(dx,dz);if(d<bd){bd=d;b=[dx,dz,d]}}}return b}return null};
  api.stats=()=>{const o=[0,0,0];for(const p of[...allPools,P.one,P.clump,P.mirI])if(p?.n){const t=p.tris*p.n;if(p.m.layers.isEnabled(0))o[0]+=t;if(p.m.layers.isEnabled(1))o[1]+=t+p.n0*p.tris;if(p.m.layers.isEnabled(2))o[2]+=t}let d=0;for(const t of tiles.values())d+=t.deck?.tris||0;return{main:Math.round(o[0]),shade:Math.round(o[1]),mirror:Math.round(o[2]),decks:d,K:+K.toFixed(2),near:P.near.map(a=>a.map(p=>p.n).join()),one:P.one?.n,clump:P.clump?.n,mirI:P.mirI?.n,far:B.far.n}};
  // what is at this place? a building, a dock, a big boat, or nothing. for collisions
  api.hit=(X,Y,Z)=>{const h=D.hit(X,Y,Z);if(h)return h;const t=tiles.get(Math.floor(X/TILE)+'_'+Math.floor(Z/TILE));if(!t?.data||Y>45)return null;const x=X-t.X,z=Z-t.Z,c=t.data.objs.c,a=t.data.objs.a;for(let q=0;q<c.length;q+=5){if(Math.abs(c[q]-x)>200||Math.abs(c[q+1]-z)>200)continue;for(let i=c[q+2],e=i+c[q+3];i<e;i++){const o=i*16,id=Math.floor(a[o+3]/64);if(id>=ID.post&&id<ID.dhoni||id===ID.floodlight||id>=ID['set plain']&&id<=ID['guests b']||id===ID['slide low']||id>=ID.rope&&!/villa|hall|tower|obs|park|ferry|cargo|ship|landing/.test(OBJ[id].name))continue;const dx=x-a[o],dz=z-a[o+1],w=a[o+12]*.5,l=a[o+13]*.5;if(dx*dx+dz*dz>w*w+l*l||Y>a[o+2]+a[o+14]+a[o+15]*.7)continue;const k=Math.cos(a[o+4]),s=Math.sin(a[o+4]);if(Math.abs(dx*k+dz*s)<w&&Math.abs(-dx*s+dz*k)<l)return OBJ[id].name}}return null};
  // before the first picture: the tiles round the camera
  api.settle=async(ms=60000)=>{await begun;const t0=performance.now();frustum();for(;;){stream();if(!asked){let more=false;const n=tiles.size;stream();more=tiles.size>n;if(!more&&!asked)break}if(performance.now()-t0>ms)break;await new Promise(r=>setTimeout(r,20))}force=true};
  api.update=dt=>{frustum();const now=ctx.time;if(now-last>.12||force){last=now;stream();if(guests.length)merge();if(fleets.length)moor()}
    for(const t of tiles.values()){const q=S.uTl.value[t.slot];q.x=t.X-ctx.org.X;q.y=t.Z-ctx.org.Z}
    {const y=ctx.U.uSun.value.y;S.uIsNight.value=Math.max(clamp(ctx.wx?.night||0),1-smooth(.03,.17,y))}   // lamps go on while the sun is still up a little
    if(stale()){at.X=V.X;at.Z=V.Z;at.Y=V.Y;at.f.copy(f);at.fov=V.fov;at.roll=r.y;at.mir=V.Y<90;force=false;fill()}
    D.update(dt);L.update(dt)};
  ctx.on('quality',()=>force=true);
  // the first picture waits for the islands round the place where the camera starts (ctx.tick exists once every module is made). The worker makes them while the page builds the airport and the planes
  ctx.settled=(async()=>{await begun;for(let i=0;i<400&&!ctx.tick;i++)await new Promise(r=>setTimeout(r,50));if(!ctx.opt.dev)await api.settle(9000)})().catch(e=>console.warn('isles',e));return api}
