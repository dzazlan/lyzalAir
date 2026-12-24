// The logbook stamps. Each place has its own: the true outline of its island and reef, taken from the chart once the aircraft is there, and kept as a few numbers with the entry.
const hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0)/4294967296};
const G=96,UNIT=400;   // cells across the circle, whole numbers across it in what is kept

// lines where a field crosses a level: marching squares, joined end to end
function contour(f,n,level){
  const seg=new Map,key=(a,b)=>a+'_'+b,add=(p,q)=>{(seg.get(p.k)||seg.set(p.k,[]).get(p.k)).push(q);(seg.get(q.k)||seg.set(q.k,[]).get(q.k)).push(p)};
  const v=(i,j)=>f[j*n+i]-level,X=(i,j)=>{const a=v(i,j),b=v(i+1,j);return{k:key('h'+i,j),x:i+a/(a-b),y:j}},Y=(i,j)=>{const a=v(i,j),b=v(i,j+1);return{k:key('v'+i,j),x:i,y:j+a/(a-b)}};
  for(let j=0;j<n-1;j++)for(let i=0;i<n-1;i++){const c=(v(i,j)>0?1:0)|(v(i+1,j)>0?2:0)|(v(i+1,j+1)>0?4:0)|(v(i,j+1)>0?8:0);if(c===0||c===15)continue;const T=()=>X(i,j),B=()=>X(i,j+1),L=()=>Y(i,j),R=()=>Y(i+1,j);
    switch(c){case 1:case 14:add(L(),T());break;case 2:case 13:add(T(),R());break;case 3:case 12:add(L(),R());break;case 4:case 11:add(R(),B());break;case 6:case 9:add(T(),B());break;case 7:case 8:add(L(),B());break;case 5:add(L(),T());add(R(),B());break;case 10:add(T(),R());add(L(),B())}}
  const out=[],used=new Set;for(const k0 of seg.keys()){if(used.has(k0))continue;const line=[];let k=k0,go=true;while(go){used.add(k);const nx=seg.get(k).find(q=>!used.has(q.k));if(!nx)go=false;else{line.push([nx.x,nx.y]);k=nx.k}}if(line.length>5)out.push(line)}
  return out}
// fewer points, same shape (Ramer, Douglas, Peucker)
function thin(p,e){if(p.length<4)return p;const keep=new Uint8Array(p.length);keep[0]=keep[p.length-1]=1;const st=[[0,p.length-1]];while(st.length){const[a,b]=st.pop();let m=0,k=-1;const[x0,y0]=p[a],dx=p[b][0]-x0,dy=p[b][1]-y0,l=Math.hypot(dx,dy)||1e-6;for(let i=a+1;i<b;i++){const d=l<1e-3?Math.hypot(p[i][0]-x0,p[i][1]-y0):Math.abs((p[i][0]-x0)*dy-(p[i][1]-y0)*dx)/l;if(d>m){m=d;k=i}}if(m>e){keep[k]=1;st.push([a,k],[k,b])}}return p.filter((_,i)=>keep[i])}

// -> {r: metres from the middle to the rim, l: land outlines, w: reef edges}, each outline [x,y,x,y,...] in 0..400
export async function trace(ctx,site){
  const ch=ctx.chart;let R=600,cx=site.X,cz=site.Z;await ch.need(cx,cz,2600);const o={};
  // how large is the island that is meant: widen until its shore fits
  for(let t=0;t<6;t++){const n=48;let edge=0,land=0,sx=0,sz=0;for(let j=0;j<n;j++)for(let i=0;i<n;i++){const X=cx+(i/(n-1)*2-1)*R,Z=cz+(j/(n-1)*2-1)*R;if(ch.at(X,Z,o).sd>0){land++;sx+=X;sz+=Z;if(!i||!j||i===n-1||j===n-1)edge++}}if(land&&edge>2){R*=1.45;if(R>2600)await ch.need(cx,cz,R)}else break}
  R=Math.max(520,R*1.12);const n=G,sd=new Float32Array(n*n),de=new Float32Array(n*n);for(let j=0;j<n;j++)for(let i=0;i<n;i++){const q=ch.at(cx+((i+.5)/n*2-1)*R,cz+((j+.5)/n*2-1)*R,o);sd[j*n+i]=q.sd;de[j*n+i]=q.sd>0?0:q.depth}
  // the reef top a little smoothed, or every coral head becomes a dot
  const sm=new Float32Array(n*n);for(let j=0;j<n;j++)for(let i=0;i<n;i++){let s=0,c=0;for(let b=-1;b<2;b++)for(let a=-1;a<2;a++){const p=i+a,q=j+b;if(p<0||q<0||p>=n||q>=n)continue;s+=Math.min(12,de[q*n+p]);c++}sm[j*n+i]=s/c}
  // the rim counts as deep water, so that every outline closes and can be filled
  for(let i=0;i<n;i++)for(const q of[i,i+n*(n-1),i*n,i*n+n-1]){sd[q]=-99;sm[q]=99}
  const pack=(L,m)=>L.sort((a,b)=>b.length-a.length).slice(0,m).map(p=>thin(p,.28).flatMap(([x,y])=>[Math.round((x+.5)/n*UNIT),Math.round((y+.5)/n*UNIT)])).filter(p=>p.length>=8);
  return{r:Math.round(R),l:pack(contour(sd,n,0),9),w:pack(contour(sm,n,5),7)}}

// a soft line through the points
const path=(p,closed)=>{const n=p.length/2,P=i=>[p[2*(i%n)],p[2*(i%n)+1]],mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2],f=v=>v.map(q=>Math.round(q*10)/10).join(' ');if(n<3)return'';let d='M'+f(closed?mid(P(n-1),P(0)):P(0));for(let i=0;i<(closed?n:n-1);i++)d+='Q'+f(P(i))+' '+f(mid(P(i),P(i+1)));return d+(closed?'Z':'')};
export const INK={hub:'#d8432b',airport:'#d8432b',resort:'#15486b',island:'#0f6f70',picnic:'#8a5a1f'};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));let uid=0;

// the stamp as SVG text. e: the entry {t: day it was earned, o: outline}. blank places show only where a stamp will go
export function stamp(site,e,{size=120,date}={}){
  const id='s'+uid++,ink=INK[site.kind]||INK.resort,name=site.short;
  if(!e)return`<svg class="stamp none" viewBox="0 0 200 200" width="${size}" height="${size}" aria-hidden="true"><circle cx="100" cy="100" r="78" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="1 7" stroke-linecap="round"/><text x="100" y="108" text-anchor="middle" font-size="24" fill="currentColor">${esc(site.tag||site.code)}</text></svg>`;
  const turn=(hash(site.code)*2-1)*9,o=e.o,fs=name.length>20?13:name.length>15?16:20.5,k=140/UNIT;
  // the name runs over the top, the atoll below, the shape of the place in the middle
  const land=o?o.l.map(p=>path(p,true)).join(''):'',reef=o?o.w.map(p=>path(p,true)).join(''):'';
  return`<svg class="stamp" viewBox="0 0 200 200" width="${size}" height="${size}" role="img" aria-label="${esc(name)}" style="color:${ink};transform:rotate(${turn.toFixed(1)}deg)"><defs><path id="${id}a" d="M23.5 100A76.5 76.5 0 0 1 176.5 100"/><path id="${id}b" d="M11.5 100A88.5 88.5 0 0 0 188.5 100"/><clipPath id="${id}c"><circle cx="100" cy="100" r="67"/></clipPath></defs>
<g fill="none" stroke="currentColor"><circle cx="100" cy="100" r="97" stroke-width="3"/><circle cx="100" cy="100" r="70" stroke-width="1.5"/><g clip-path="url(#${id}c)"><g transform="translate(30 30) scale(${k})"><path d="${reef}" fill="currentColor" fill-opacity=".13" fill-rule="evenodd" stroke-width="3.6" stroke-linejoin="round" stroke-opacity=".75"/><path d="${land}" fill="currentColor" stroke="none" fill-rule="evenodd"/></g></g></g>
<g fill="currentColor" font-weight="650"><text font-size="${fs}"><textPath href="#${id}a" startOffset="50%" text-anchor="middle">${esc(name)}</textPath></text><text font-size="13.5" font-weight="600" letter-spacing=".2"><textPath href="#${id}b" startOffset="50%" text-anchor="middle">${esc(site.atoll)}${e.t?', '+esc(date?date(e.t):e.t):''}</textPath></text></g></svg>`}
