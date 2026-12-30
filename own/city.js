// The Male area: the city, Vilimale, Hulhumale, the works on Thilafushi and Gulhifalhu, the bridge, and Velana with its seaplane terminal. Outlines from OpenStreetMap (data/male), everything that stands on them is made here.
import * as THREE from '../lib/three.module.js';
import {way,sinamale,canalBridge} from './bridges.js';
import {Build,boat} from './town.js';
import {pack,berth,Flat,roadMat,builtMat,shadeMat,pitched,PAINTS,ROOFS,M} from './places.js';
import {MOORED,TOWN} from './shaders.js';
import {lampMat,lamps} from './lamps.js';
const {sin,cos,PI,max,min,hypot,atan2,floor,ceil,abs,round,sqrt}=Math,{PLAIN,WALL,TIN,CONCRETE,PAVE,PLANK,BAND,BALCONY,METAL,HIYAA}=M;
export const G=1.98,DECK=1.0;
const WH=[.66,.66,.64],GR=[.27,.27,.265],DK=[.03,.055,.065],GOLD=[.62,.40,.07],clamp=(x,a=0,b=1)=>min(b,max(a,x));
const inside=(p,x,z)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c}return c};
const pairs=a=>{const o=[];for(let i=0;i<a.length;i+=2)o.push([a[i],a[i+1]]);const e=o[o.length-1];if(o.length>1&&hypot(o[0][0]-e[0],o[0][1]-e[1])<.05)o.pop();return o},area=p=>{let s=0;for(let i=0,j=p.length-1;i<p.length;j=i++)s+=p[j][0]*p[i][1]-p[i][0]*p[j][1];return s/2};
// a ring made wider (d > 0) or narrower
const grow=(p,d)=>{const n=p.length,s=area(p)>0?1:-1;return p.map((b,i)=>{const a=p[(i+n-1)%n],c=p[(i+1)%n],u=[b[0]-a[0],b[1]-a[1]],v=[c[0]-b[0],c[1]-b[1]],lu=hypot(...u)||1,lv=hypot(...v)||1,m=[u[1]/lu+v[1]/lv,-u[0]/lu-v[0]/lv],l=m[0]*m[0]+m[1]*m[1];const k=l>.2?2/l:1;return[b[0]+m[0]*k*d*s,b[1]+m[1]*k*d*s]})};
const lid=(B,rings,y,col,mat,scale=1)=>{const V=rings.map(r=>r.map(q=>new THREE.Vector2(q[0],q[1]))),t=THREE.ShapeUtils.triangulateShape(V[0],V.slice(1)),all=rings.flat(),k=B.p.length/3;for(const q of all){B.p.push(q[0],typeof y==='function'?y(q):y,q[1]);B.n.push(0,1,0);B.c.push(...col,mat);B.u.push(q[0]*scale,q[1]*scale)}for(const q of t)B.i.push(k+q[0],k+q[1],k+q[2])};
const walls=(B,p,y0,y1,col,mat,{bay=0,storey=1,seed=0,base=y0,min:mn=1.6}={})=>{for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],l=hypot(b[0]-a[0],b[1]-a[1]);if(l<.05)continue;const m=l<mn&&bay?PLAIN:mat,u=bay?max(1,round(l/bay))*bay:l;B.face([a[0],y0,a[1]],[b[0],y0,b[1]],[b[0],y1,b[1]],[a[0],y1,a[1]],col,m,[[0,(y0-base)*storey],[u,(y0-base)*storey],[u,(y1-base)*storey],[0,(y1-base)*storey]],seed)}};
const block=(B,p,y0,y1,col,mat=PLAIN,top=mat,tc=col)=>{walls(B,p,y0,y1,col,mat);lid(B,[p],y1,tc,top)};

export async function createCity({R,U,scene,at,origin}){
  const file=n=>fetch(new URL('data/male/'+n,import.meta.url)).then(r=>{if(!r.ok)throw new Error(n+' '+r.status);return r}),[J,bin]=await Promise.all([file('city.json').then(r=>r.json()),file('city.bin').then(r=>r.arrayBuffer())]),ox=origin.X,oz=origin.Z,loc=p=>p.map(q=>[q[0]-ox,q[1]-oz]);
  let glow=null;const mat=builtMat(U),road=roadMat(U),shade=shadeMat(U,G+.03),mm=new THREE.ShaderMaterial({uniforms:U,vertexShader:MOORED.vert,fragmentShader:TOWN.frag,side:THREE.DoubleSide}),all=[],C0={X:ox,Z:oz};
  const put=(m,order=.8)=>{m.renderOrder=order;scene.add(m);all.push(m);return m},rows=[],spans=[];
  const show=(B,far,sh=700)=>{if(!B.p.length)return null;const g=pack(B),m=put(new THREE.Mesh(g,mat)),c=g.boundingSphere;let s=null;if(sh){s=put(new THREE.Mesh(g,shade),1.25);s.visible=false}const o={m,s,far,sh,c:c.center.clone(),r:c.radius};rows.push(o);return o};
  // ---------- the houses
  const dv=new DataView(bin),n=dv.getUint32(0,true),cells=new Map(),grid=new Map(),S=320;let o=4;
  for(let i=0;i<n;i++){const c=dv.getUint8(o),k=dv.getUint8(o+1),f=dv.getUint8(o+2),s=dv.getUint8(o+3),x=dv.getInt16(o+4,true),z=dv.getInt16(o+6,true),p=[];o+=8;for(let e=0;e<c;e++,o+=4)p.push([x+dv.getInt16(o,true)/20,z+dv.getInt16(o+2,true)/20]);let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const q of p){x0=min(x0,q[0]);x1=max(x1,q[0]);z0=min(z0,q[1]);z1=max(z1,q[1])}
    const h={p,k,f,s,y:G+f*(k===4||k===2?3.15:k===6?3.1:k===3?4.6:3.05)+(k===0||k===4||k===2?1:k===6?4:1.6),x0,x1,z0,z1},key=floor((x0+x1)/2/S)+'_'+floor((z0+z1)/2/S);let q=cells.get(key);if(!q)cells.set(key,q=[]);q.push(h);for(let a=floor(x0/50);a<=floor(x1/50);a++)for(let b=floor(z0/50);b<=floor(z1/50);b++){const g=a*4096+b;let l=grid.get(g);if(!l)grid.set(g,l=[]);l.push(h)}}
  const base=h=>{if(h.x0>-3400&&h.x1<2200&&h.z0>-4100&&h.z1<2900)return G;const g=at((h.x0+h.x1)/2,(h.z0+h.z1)/2);return g.sd>-40&&g.y>.3?g.y:1.5};
  const dome=(B,x,z,y,r,col,min_=0)=>{B.pole(x,z,y-r*.35,y,r*.96,WH,PLAIN,14,r);B.dome(x,z,y,r,col,1.05);B.pole(x,z,y+r*1.05,y+r*1.05+1.6,.09,GOLD,PLAIN,5)},minaret=(B,x,z,y,h,cap=WH)=>{B.pole(x,z,y,y+h*.86,1.25,WH,PLAIN,10,.95);B.pole(x,z,y+h*.62,y+h*.65,2.0,WH,PLAIN,10);B.pole(x,z,y+h*.84,y+h*.865,1.8,WH,PLAIN,10);B.dome(x,z,y+h*.865,1.1,cap,2.0)};
  const build=(B,T,h)=>{const p=loc(h.p),y=base(h),r=h.s/251,r2=(h.s*37%251)/251,sd=.05+.9*r,nq=p.length,near=[];let cx=0,cz=0;for(const q of p){cx+=q[0]/nq;cz+=q[1]/nq}
    const paint=PAINTS[floor(r2*8)].map(c=>c*(.84+.24*r)),y0=y-.9;
    if(h.k===1||h.k===3){const H=h.k===3?h.f*4.6:h.f*3.0+.2,rc=h.k===3?(r<.55?ROOFS[0]:ROOFS[floor(r2*8)]):ROOFS[floor(r2*8)].map(c=>c*(.88+.24*r)),wc=h.k===3?(r2<.5?[.46,.47,.46]:paint):paint;
      if(nq===4){const e=[1,2].map(i=>hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1])),i=e[0]>=e[1]?0:1,a=atan2(p[i+1][1]-p[i][1],p[i+1][0]-p[i][0]),w=max(...e),d=min(...e);pitched(B,cx,cz,a,w,d,y0,y+H,min(3.4,d*(h.k===3?.12:.24)+.2),.45,wc,h.k===3?METAL:WALL,rc,TIN,false,sd)}
      else{walls(B,p,y0,y+H,wc,h.k===3?METAL:WALL,{bay:h.k===3?0:2.9,base:y,seed:sd});lid(B,[p],y+H-.1,rc,TIN)}return}
    if(h.k===5){const H=8.5;walls(B,p,y0,y+H,WH,WALL,{bay:2.9,base:y,storey:.55,seed:.5});lid(B,[p],y+H-.3,WH,CONCRETE);return}
    if(h.k===6){ // Hiyaa: pale towers with a stripe of coloured balconies on every side, a frame on the roof
      const top=y+h.f*3.1,c=[.60,.61,.61],A=abs(area(p)),a=atan2(p[1][1]-p[0][1],p[1][0]-p[0][0]),q=grow(p,-2.2);walls(B,p,y0,y+4.4,[.30,.31,.32],BAND,{bay:3.2,base:y,seed:.37});walls(B,p,y+4.4,top+.9,c,HIYAA,{bay:3.1,base:y+4.4,seed:.1+.2*((h.s*7+floor(h.x0/90))%5)});lid(B,[p],top+.1,GR,CONCRETE);if(A>200){walls(B,q,top,top+3.4,c.map(v=>v*.9),PLAIN);lid(B,[q],top+3.4,[.42,.42,.41],CONCRETE);T.pole(cx,cz,top+3.4,top+5.2,1.6,[.10,.22,.34],PLAIN,10)}return}
    const m=h.k===2?BAND:h.k===4?BALCONY:h.f>3?(r<.45?BALCONY:r<.55?BAND:WALL):WALL,fh=m===WALL?3.05:3.15,top=y+h.f*fh,col=h.k===2?[.42,.46,.47].map(c=>c*(.8+.4*r)):h.k===4&&h.f>20?[[.60,.60,.58],[.56,.50,.40],[.42,.50,.55]][floor(r2*3)]:paint;
    walls(B,p,y0,top+.95,col,m,{bay:m===WALL?2.9:3.2,base:y,seed:sd});lid(B,[p],top+.05,r2<.18?[.12,.24,.20]:r2<.3?[.30,.13,.09]:GR.map(c=>c*(.8+.4*r)),CONCRETE);
    // on the roofs: the head of the stairs, tanks
    const A=abs(area(p));if(A>55){const e=p[1],a=atan2(p[1][1]-p[0][1],p[1][0]-p[0][0]),q=[cx+(e[0]-cx)*.45,cz+(e[1]-cz)*.45];if(h.f>1)B.box(q[0],q[1],a,min(5,sqrt(A)*.3),min(4,sqrt(A)*.26),top,top+2.7,col,PLAIN,CONCRETE,GR);if(r<.75){const b=[cx+(p[0][0]-cx)*.5,cz+(p[0][1]-cz)*.5];for(let i=0;i<(A>220?2:1);i++)T.pole(b[0]+i*1.9*cos(a),b[1]+i*1.9*sin(a),top,top+1.8,.75,r2<.6?[.045,.05,.055]:[.08,.26,.42],PLAIN,9)}}};
  const jobs=[];for(const[key,L]of cells){const[a,b]=key.split('_');jobs.push({x:(+a+.5)*S,z:(+b+.5)*S,f:()=>{const B=new Build(),T=new Build();for(const h of L)build(B,T,h);show(B,16000);show(T,620,0)}})}
  // ---------- the ground: paving, streets, aprons, taxiways, the runway, lines
  {const F=new Flat(),flat=(x,z)=>x>-3380&&x<2180&&z>-4080&&z<2880?G:(q=>q.sd>-60&&q.y>.25?q.y:1.4)(at(x,z)),N=new Flat();
    for(const[k,id]of[['pave',10],['green',4],['court',5],['track',6],['conc',3],['asph',2]])for(const r of J.poly[k]){const q=r[0];let wet=0,m=0;for(let i=0;i<q.length;i+=6){m++;if(at(q[i],q[i+1]).sd<-14)wet++}if(wet<m*.3)F.area(r,id,flat)}for(const s of J.streets)F.strip(s,3.4,2,0,flat,200);
    F.strip([211.35,1098.1,211.35,-2302.1],30,20+3618,3400.2,flat,400);for(const t of[...J.taxi,...J.stand])N.strip(t,.28,8,0,flat,400);
    for(const f of[F,N])put(new THREE.Mesh(f.geometry(ox,oz),road),f===F?1.05:1.06)}
  // ---------- the edge of the land: a wall of concrete with a coping
  {const parts=new Map();for(const k of['male','hulh','vili']){const p=J.coast[k];for(let i=0;i+3<p.length;i+=2){const a=[p[i],p[i+1]],b=[p[i+2],p[i+3]],l=hypot(b[0]-a[0],b[1]-a[1]),mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2;if(l<.4||l>1500)continue;if(k==='hulh'&&mx>900&&mz<-1100&&at(mx+22,mz).sd<-2)continue;if(k==='male'&&hypot(mx+1520,mz-1800)<110)continue;
      const c=floor(mx/900)+'_'+floor(mz/900);let B=parts.get(c);if(!B)parts.set(c,B=new Build());B.box(mx-ox,mz-oz,atan2(b[1]-a[1],b[0]-a[0]),l+.8,1.5,-3.4,G+.14,[.30,.29,.27],CONCRETE,CONCRETE,[.36,.35,.33])}}
    for(const B of parts.values())show(B,9000,0)}
  // ---------- tanks of fuel and water
  {const B=new Build();for(const[x,z,r]of J.tanks){const y=G-.3,h=min(14,3+r*.95),X=x-ox,Z=z-oz,b=r<9&&(x*7|0)%3===0;B.pole(X,Z,y,y+h,r,b?[.40,.47,.50]:WH,PLAIN,22,r,false);B.pole(X,Z,y+h,y+h+r*.12,r,[.58,.58,.56],PLAIN,22,.1);B.pole(X,Z,y+h*.97,y+h,r+.12,[.45,.45,.44],PLAIN,22)}show(B,12000)}
  // ---------- places everyone knows, in our own simple drawing
  {const B=new Build(),q=n=>{const p=loc(pairs(J.lm[n]));let x=0,z=0;for(const a of p){x+=a[0]/p.length;z+=a[1]/p.length}return{p,x,z}};
    {const p=loc(pairs(J.islamic)),x=-2055.5-ox,z=1476.3-oz;walls(B,p,G-.6,G+12.4,WH,WALL,{bay:2.9,base:G,storey:.5,seed:.3});lid(B,[p],G+12,WH,CONCRETE);B.pole(x,z,G+12,G+17,13.5,WH,PLAIN,20);B.dome(x,z,G+17,13.8,GOLD,1.02);B.pole(x,z,G+31,G+34,.2,GOLD,PLAIN,5);minaret(B,-2063-ox,1517-oz,G,41,GOLD)}
    {const c=q('salman');block(B,grow(c.p,-9),G-.4,G+13,WH,WALL,CONCRETE,WH);B.pole(c.x,c.z,G+13,G+18,15.5,WH,PLAIN,24);B.dome(c.x,c.z,G+18,15.8,[.60,.60,.57],.92);for(let i=0;i<5;i++){const a=i*1.2566+.5;minaret(B,c.x+cos(a)*29,c.z+sin(a)*29,G,44)}block(B,c.p,G-.4,G+1.2,[.45,.44,.41],CONCRETE,PAVE)}
    {const c=q('qasim');block(B,grow(c.p,-2),G-.4,G+9,WH,WALL,CONCRETE,WH);B.pole(c.x,c.z,G+9,G+12,10,WH,PLAIN,20);B.dome(c.x,c.z,G+12,10.2,[.10,.34,.42],1.0);minaret(B,c.x+17,c.z-14,G,32)}
    {const c=q('hukuru');minaret(B,c.x+12,c.z-10,G,14);const p=q('pres');B.box(p.x,p.z,.28,16,10,G+9,G+14,WH,WALL,TIN,ROOFS[3]);const h=-1951-ox,v=1415-oz;B.pole(h,v,G,G+34,.32,[.6,.6,.6],PLAIN,8,.16);B.box(h+4.6,v,0,9,.1,G+27.5,G+33.5,[.42,.03,.03]);B.box(h+4.6,v,0,5.2,.13,G+28.9,G+32.1,[.02,.20,.07])}   // the flag, red round green
    // the control tower: a slim stem with a glass head, in a place of our own choosing
    {const x=392-ox,z=640-oz;B.box(x,z,0,15,12,G-.3,G+5,WH,WALL,CONCRETE,GR,.4);B.pole(x,z,G+5,G+31,2.9,WH,PLAIN,12,2.5);B.pole(x,z,G+31,G+33,2.6,WH,PLAIN,12,5.2);B.pole(x,z,G+33,G+36.6,4.5,DK,PLAIN,12,5.3,false);B.pole(x,z,G+36.6,G+37.4,5.8,WH,PLAIN,12,5.2);B.pole(x,z,G+37.4,G+43,.12,[.5,.08,.05],PLAIN,5)}
    show(B,16000,900)}
  // ---------- the bridge from Hulhule to Male, and the small ones over the canal of Hulhumale (bridges.js)
  {const e=pairs(J.bridge.e),w=pairs(J.bridge.w).reverse(),mid=[[-62,1803]];const we=way(e),ww=way(w);for(let i=1;i<40;i++){const a=we.at(we.T*i/40),b=ww.at(ww.T*i/40);mid.push([(a[0]+b[0])/2,(a[1]+b[1])/2])}mid.push([-1330,2370]);
    const add=(line,W,hy,draw,far)=>{const o=way(line),B=new Build();o.W=W;o.hy=s=>hy(clamp(s,0,o.T),o.T);o.x0=min(...line.map(q=>q[0]))-W;o.x1=max(...line.map(q=>q[0]))+W;o.z0=min(...line.map(q=>q[1]))-W;o.z1=max(...line.map(q=>q[1]))+W;draw(B,o,o.hy,G,ox,oz,W*2);show(B,far,0);spans.push(o);return o};
    city.bridge=add(mid,10.3,(s,T)=>G+.1+18.5*(1-(1-clamp(min(s,T-s)/520))**2)*clamp(min(s,T-s)/60,0,1),sinamale,18000);
    for(const b of J.span)add(pairs(b.p),b.w/2,(s,T)=>G+.12+2.1*4*(s/T)*(1-s/T),canalBridge,6000);
    const B=new Build();for(const p of J.canal)for(let i=0;i+3<p.length;i+=2){const l=hypot(p[i+2]-p[i],p[i+3]-p[i+1]);if(l>.4)B.box((p[i]+p[i+2])/2-ox,(p[i+1]+p[i+3])/2-oz,atan2(p[i+3]-p[i+1],p[i+2]-p[i]),l+.8,1.3,-3.4,G+.16,[.40,.38,.34],CONCRETE,CONCRETE,[.44,.42,.39])}show(B,8000,0)}
  // ---------- the seaplane terminal: four glazed floors with white edges round an open court, under one wide roof
  let skin=null;{const O=[[558.1,38.1],[642.9,38.1],[642.9,121.9],[629.1,121.9],[629.1,113.1],[578.9,113.1],[578.9,121.9],[558.1,121.9]],H=[[587.3,67.5],[613.6,67.5],[613.6,94],[587.3,94]],LV=[2.24,7.30,11.60,15.90],TOP=20.1,B=new Build(),K=new Build(),o1=loc(O),h1=loc(H),ring=(d,y0,y1,c,m=PLAIN)=>{const p=grow(o1,d),q=grow(h1,-min(d,.5));walls(B,p,y0,y1,c,m);walls(B,q,y0,y1,c,m);lid(B,[p,q],y1,c,CONCRETE);lid(B,[p,q],y0,c.map(v=>v*.8),PLAIN)};
    ring(3.5,G-.5,LV[0]-.12,[.40,.39,.36],PAVE);for(const y of LV.slice(1)){const p=grow(o1,1.5),q=grow(o1,-.05);walls(B,p,y-.55,y-.02,WH,PLAIN);lid(B,[p,q],y-.02,WH,CONCRETE);lid(B,[p,q],y-.55,WH.map(v=>v*.75),PLAIN);walls(B,grow(p,-.05),y-.02,y+1.0,[.30,.42,.45],PLAIN)}
    ring(3.4,TOP,TOP+.75,WH);
    // fins
    const p=grow(o1,2.4);for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],l=hypot(b[0]-a[0],b[1]-a[1]),m=max(1,round(l/7));for(let k=0;k<m;k++)B.box(a[0]+(b[0]-a[0])*k/m,a[1]+(b[1]-a[1])*k/m,atan2(b[1]-a[1],b[0]-a[0]),.35,.9,LV[0]-.1,TOP+.1,WH)}
    for(let f=0;f<4;f++){const y=LV[f],y1=f<3?LV[f+1]-.5:TOP;for(const r of[grow(o1,.06),grow(h1,-.06)])walls(K,r,y,y1,[.40,.45,.46],BAND,{bay:3.2,base:y-3.3,storey:3.15/(y1-y+.4),seed:.37})}
    show(B,14000,900);skin=show(K,14000,0);
    // docks: broad pontoons, planked, with piles and a rope of tyres along the edge
    const D=new Build();for(const d of J.decks){const q=pairs(d),c=[];for(let i=0;i<q.length;i++){const a=q[i],b=q[(i+1)%q.length],l=hypot(b[0]-a[0],b[1]-a[1]),n=max(1,ceil(l/5));for(let k=0;k<n;k++)c.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n])}
      const y=v=>deckY(v[0]+ox,v[1]+oz),p=loc(c),big=q[0][0]>400;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],ya=y(a),yb=y(b);D.face([a[0],-.5,a[1]],[b[0],-.5,b[1]],[b[0],yb,b[1]],[a[0],ya,a[1]],[.16,.15,.14],PLAIN);if(big&&i%6===0)D.pole(a[0],a[1],-6,y(a)+1.5,.22,[.42,.42,.40],PLAIN,7)}lid(D,[p],y,[.205,.170,.130],PLANK);}
    for(const l of J.piers)for(let i=0;i+3<l.length;i+=2)D.box((l[i]+l[i+2])/2-ox,(l[i+1]+l[i+3])/2-oz,atan2(l[i+3]-l[i+1],l[i+2]-l[i]),hypot(l[i+2]-l[i],l[i+3]-l[i+1]),2.2,1.2,1.4,[.205,.170,.130],PLANK);show(D,7000,0)}
  function deckY(X,Z){return DECK+(G-DECK)*clamp((at(X,Z).sd+9)/9)}
  const decks=J.decks.map(d=>{const p=pairs(d);return{p,x0:min(...p.map(q=>q[0])),x1:max(...p.map(q=>q[0])),z0:min(...p.map(q=>q[1])),z1:max(...p.map(q=>q[1]))}});
  // ---------- boats at their moorings
  const moor=[];
  for(let k=0;k<4;k++){const L=J.boats.filter(b=>b[3]===k);if(!L.length)continue;const s=boat(k),g=new THREE.InstancedBufferGeometry();g.index=s.index;for(const a in s.attributes)g.setAttribute(a,s.attributes[a]);g.setAttribute('iB',new THREE.InstancedBufferAttribute(new Float32Array(L.flatMap(b=>[b[0]-ox,b[1]-oz,b[2],b[4]])),4));g.setAttribute('iT',new THREE.InstancedBufferAttribute(new Float32Array(L.map(b=>b[5]/100)),1));g.instanceCount=L.length;const m=new THREE.Mesh(g,mm);m.frustumCulled=false;put(m,1.5);L.forEach((b,i)=>moor.push(berth(g.attributes.iB,i,b[0],b[1],b[2],k,b[4])))}
  // where seaplanes lie at the docks: along the outer sides of the pontoons, the bow to the north or the south
  const berths=[];for(const d of decks){if(d.x0<400)continue;const q=d.p,s=area(q)>0?1:-1;for(let i=0;i<q.length;i++){const a=q[i],b=q[(i+1)%q.length],l=hypot(b[0]-a[0],b[1]-a[1]);if(l<17)continue;const u=[(b[0]-a[0])/l,(b[1]-a[1])/l],nn=[u[1]*s,-u[0]*s],m=floor(l/23)||1;for(let k=0;k<m;k++){const t=l*(k+.5)/m,X=a[0]+u[0]*t+nn[0]*4.2,Z=a[1]+u[1]*t+nn[1]*4.2,c=[X+nn[0]*7,Z+nn[1]*7];
      if([[X,Z],c,[X+u[0]*8,Z+u[1]*8],[X-u[0]*8,Z-u[1]*8]].some(v=>at(...v).sd>-2.5||decks.some(e=>inside(e.p,...v)))||berths.some(e=>hypot(e.X-X,e.Z-Z)<21)||hypot(X-581,Z+187.5)<27)continue;berths.push({X,Z,Y:0,hdg:atan2(u[0],-u[1])+(berths.length%3===1?PI:0),livery:1+berths.length%3})}}}
  const hard=[];for(const k of['asph','conc','pave'])for(const r of J.poly[k]){const p=pairs(r[0]);hard.push({p,x0:min(...p.map(q=>q[0])),x1:max(...p.map(q=>q[0])),z0:min(...p.map(q=>q[1])),z1:max(...p.map(q=>q[1]))})}
  const it=city;Object.assign(it,{paved:(X,Z)=>X>181&&X<242&&Z>-2330&&Z<1200||hard.some(d=>X>d.x0&&X<d.x1&&Z>d.z0&&Z<d.z1&&inside(d.p,X,Z)),moored:(X,Z,r)=>moor.filter(m=>hypot(m.X-X,m.Z-Z)<r),berths:berths.filter((_,i)=>i%4!==3).slice(0,26),J,rooms:on=>{if(skin)skin.hide=on},
    update(cam){if(U.uNight.value>.02&&!glow){const g=lamps([...J.streets,...spans.map(b=>b.mid.flat())],30,{X:ox,Z:oz},(x,z)=>{for(const b of spans)if(x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1)return it.deck(x,z)??G;return G},6.4,1.1);glow=new THREE.Points(g,lampMat(U));glow.renderOrder=1.7;put(glow,1.7)}if(glow)glow.visible=U.uNight.value>.02;if(jobs.length){const t=performance.now();const X=cam.x+origin.X,Z=cam.z+origin.Z;/* the quarter nearest to the eye first */do{let k=0,d=1e18;for(let i=0;i<jobs.length;i++){const e=(jobs[i].x-X)**2+(jobs[i].z-Z)**2;if(e<d){d=e;k=i}}jobs.splice(k,1)[0].f()}while(jobs.length&&performance.now()-t<9)}
      const dx=origin.X-C0.X,dz=origin.Z-C0.Z,sun=U.uSun.value.y>.05;for(const r of rows){const d=hypot(r.c.x-cam.x-dx,r.c.y-cam.y,r.c.z-cam.z-dz)-r.r;r.m.visible=d<r.far&&!r.hide;if(r.s)r.s.visible=sun&&d<r.sh}},
    get busy(){return jobs.length},stats:()=>({tris:rows.reduce((a,r)=>a+r.m.geometry.index.count/3,0)|0,houses:n}),
    /** the height of something one can stand on that is not ground: a pontoon, the bridge. null: nothing */
    deck(X,Z,y=1e9){for(const d of decks)if(X>d.x0&&X<d.x1&&Z>d.z0&&Z<d.z1&&inside(d.p,X,Z))return deckY(X,Z);for(const b of spans)if(X>b.x0&&X<b.x1&&Z>b.z0&&Z<b.z1)for(let i=1;i<b.mid.length;i++){const a=b.mid[i-1],c=b.mid[i],vx=c[0]-a[0],vz=c[1]-a[1],l=hypot(vx,vz),t=((X-a[0])*vx+(Z-a[1])*vz)/l;if(t<-1||t>l+1||abs(((X-a[0])*-vz+(Z-a[1])*vx)/l)>b.W)continue;const h=b.hy(b.L[i-1]+t);if(y>h-2.2)return h}return null},
    hit(X,Y,Z){if(Y>90)return false;for(const h of grid.get(floor(X/50)*4096+floor(Z/50))||[])if(X>h.x0&&X<h.x1&&Z>h.z0&&Z<h.z1&&Y<h.y&&inside(h.p,X,Z))return true;return false},
    free(){for(const m of all){scene.remove(m);if(!m.userData.shaded){m.userData.shaded=1;m.geometry.dispose()}}for(const m of[mat,road,shade,mm])m.dispose();glow?.material.dispose()}});return it}
const city={};
