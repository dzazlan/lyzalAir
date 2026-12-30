// Plants one by one. Close by each is a real shape of trunk, branches and twigs; farther off it is a picture of that same shape, taken when the page starts.
// Where each one stands and of which kind it is, comes from the map (cells.js, data/home/trees.png) and is not touched here. This file only says how a kind looks.
import * as THREE from '../lib/three.module.js';
import {TREE,FAR,SHOT,SHADE} from './shaders.js';
const {sin,cos,PI,sqrt,min,max,floor,hypot,abs}=Math,TAU=PI*2;
/**
 * THE PLANTS, one line for each kind on the map: 0 and 1 palms, 2 mixed forest trees, 3 magoo, 4 kuredhi, 5 pandanus, 6 mangrove.
 *   shapes  the bodies it can have (SHAPES, below); each plant keeps the one that chance gave it
 *   size    how large, 1 is as drawn (metres are in the shapes); vary: how much larger or smaller each may be, .2 is a fifth
 *   tint    its colour over the painted leaves: red, green, blue; mix: how much one plant differs from the next, 0 to 1
 *   far     how far off it is still drawn as a plant (m); beyond that the land itself carries the green
 * LOD: near: up to where the real shapes stand (m), on a tablet or phone and on a computer; shade: how far shadows lie on the ground (m); most: how many real shapes of one body at once
 */
export const PLANTS=[
  {name:'palm',         shapes:[0],    size:1,   vary:.12,tint:[ .98, .95,.90],mix:.7,far:1700},
  {name:'leaning palm', shapes:[1],    size:1,   vary:.10,tint:[ .98, .95,.90],mix:.7,far:1700},
  {name:'mixed trees',  shapes:[2,3,4],size:1,   vary:.20,tint:[ .70, .76,.74],mix:1.,far:1700},
  {name:'magoo',        shapes:[5,6],  size:.95, vary:.18,tint:[ .72, .78,.68],mix:.8,far:1200},
  {name:'kuredhi',      shapes:[7,8],  size:.97, vary:.22,tint:[ .74, .82,.80],mix:.9,far:1200},
  {name:'pandanus',     shapes:[9],    size:1,   vary:.12,tint:[1.00,1.00,.90],mix:.7,far:950},
  {name:'mangrove',     shapes:[10],   size:1,   vary:.12,tint:[1.00,1.00,.90],mix:.7,far:950}];
export const LOD={near:[50,80],shade:480,most:[260,120,200,200,200,280,280,300,300,200,200]};
const KINDS=LOD.most.length,CAP=LOD.most;
const rnd=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const V=(x,y,z)=>new THREE.Vector3(x,y,z),chance=(a,b)=>{const v=sin(a*91.7+b*13.37+3.1)*4375.5;return v-floor(v)};

// ---------- building blocks. k: shade inside the crown, sway, flutter, how much light shines through
class Shape{constructor(){this.p=[];this.n=[];this.u=[];this.k=[];this.i=[]}
  v(p,n,u,v,k){this.p.push(p.x,p.y,p.z);this.n.push(n.x,n.y,n.z);this.u.push(u/2048,v/1024);this.k.push(...k);return this.p.length/3-1}
  quad(a,b,c,d){this.i.push(a,b,c,b,d,c)}
  // a round stem along points; the bark runs along u
  stem(pts,rad,uv,sides=6,sway=t=>t*t){const N=pts.length,len=pts.reduce((s,p,i)=>i?s+p.distanceTo(pts[i-1]):0,0);let run=0,old=null;
    for(let i=0;i<N;i++){if(i)run+=pts[i].distanceTo(pts[i-1]);const d=pts[min(N-1,i+1)].clone().sub(pts[max(0,i-1)]).normalize(),x=V(0,0,1).cross(d).lengthSq()>.01?V(0,0,1).cross(d).normalize():V(1,0,0),y=d.clone().cross(x),row=[];
      for(let s=0;s<=sides;s++){const a=s/sides*TAU,n=x.clone().multiplyScalar(cos(a)).add(y.clone().multiplyScalar(sin(a)));row.push(this.v(pts[i].clone().add(n.clone().multiplyScalar(rad(i/(N-1)))),n,uv[0]+run/len*uv[2],uv[1]+2+s/sides*(uv[3]-4),[.55+.45*min(1,i/2),sway(i/(N-1)),0,0]))}
      if(old)for(let s=0;s<sides;s++)this.quad(old[s],old[s+1],row[s],row[s+1]);old=row}}
  // a card with a bunch of leaves, facing n, lit as part of a round crown
  card(c,n,size,cell,turn,k,lit){const x=V(0,1,0).cross(n).lengthSq()>.01?V(0,1,0).cross(n).normalize():V(1,0,0),y=n.clone().cross(x),a=x.clone().multiplyScalar(cos(turn)).add(y.clone().multiplyScalar(sin(turn))),b=n.clone().cross(a),h=size/2,q=[[-1,-1],[1,-1],[-1,1],[1,1]].map(([i,j])=>this.v(c.clone().addScaledVector(a,i*h).addScaledVector(b,j*h).addScaledVector(n,-h*.22),lit,cell*512+256+i*250,512+j*250,k));this.quad(...q)}
  // a long blade that bends down under its own weight: three points across, so that it is a shallow roof
  blade(o,az,el,len,wid,uv,{seg=6,droop=1.1,roof=.35,sway=1,ao=1,from=0}={}){let p=o.clone(),e=el,old=null;const side=V(-sin(az),0,cos(az));
    for(let i=0;i<=seg;i++){const t=i/seg,d=V(cos(az)*cos(e),sin(e),sin(az)*cos(e)),up=side.clone().cross(d).normalize();if(up.y<0&&e<1.4)up.negate();const w=wid/2,u=uv[0]+uv[2]*(from+(1-from)*t),k=[ao*(.60+.40*min(1,t*2.2)),sway,t*t,1],drop=up.clone().multiplyScalar(-roof*w),l=p.clone().addScaledVector(side,w).add(drop),r=p.clone().addScaledVector(side,-w).add(drop);
      const nl=up.clone().addScaledVector(side,roof).normalize(),nr=up.clone().addScaledVector(side,-roof).normalize(),row=[this.v(l,nl,u,uv[1]+2,k),this.v(p,up,u,uv[1]+uv[3]/2,k),this.v(r,nr,u,uv[1]+uv[3]-2,k)];
      if(old){this.quad(old[0],old[1],row[0],row[1]);this.quad(old[1],old[2],row[1],row[2])}old=row;p=p.clone().addScaledVector(d,len/seg);e-=droop/seg*(.55+.9*t)}}
  done(){const g=new THREE.BufferGeometry(),A=(n,a,s)=>g.setAttribute(n,new THREE.BufferAttribute(new Float32Array(a),s));A('position',this.p,3);A('normal',this.n,3);A('uv',this.u,2);A('aK',this.k,4);g.setIndex(this.i);return g}}

const FROND=[0,0,1020,256],PAND=[1026,0,1016,128],PBARK=[1024,128,1023,128],WOOD=[0,768,511,256],PALE=[513,768,510,256];
function palm(lean,seed){const s=new Shape(),r=rnd(seed),H=11.5,pts=[];for(let i=0;i<=9;i++){const t=i/9;pts.push(V(lean*(t**1.5)*(1.25-.25*t),H*t-(t?0:.3),.25*sin(t*5+seed)*t))}
  s.stem(pts,t=>.155+.13*max(0,1-t*9)+.03*max(0,t-.92)*6-.045*t,PBARK,7,t=>t*t);const top=pts[9];
  for(let i=0;i<19;i++){const t=i/18,az=i*2.39996+r()*.3,el=1.28-1.95*t**.95+(r()-.5)*.24;s.blade(top.clone().add(V(cos(az)*.12,.1-.25*t,sin(az)*.12)),az,el,(4.7+.9*sin(PI*min(1,t+.25)))*(.95+.2*r()),1.95,FROND,{seg:7,droop:1.45+.55*r()-.75*t,roof:.55,ao:.98-.42*t,from:.02})}
  for(let i=0;i<7;i++){const a=i*.9+r()*.4,c=top.clone().add(V(cos(a)*.27,-.30-.12*(i%2),sin(a)*.27)),q=[];for(const d of[V(1,0,0),V(0,0,1),V(-1,0,0),V(0,0,-1),V(0,1,0),V(0,-1,0)])q.push(s.v(c.clone().addScaledVector(d,d.y?.17:.135),d,1300,30,[.55,1,0,.2]));for(let j=0;j<4;j++)s.i.push(q[j],q[4],q[(j+1)%4],q[(j+1)%4],q[5],q[j])}return s.done()}
// a crown of lobes, each a shell of cards (mangrove)
function crown(s,r,lobes,cards,size,cell,sway=.6){let low=1e9,high=-1e9,R=0;for(const[c,q]of lobes){low=min(low,c.y-q.y);high=max(high,c.y+q.y);R=max(R,hypot(c.x,c.z)+q.x)}
  for(const[c,q]of lobes)for(let i=0;i<cards;i++){const y=1-1.62*(i+.5)/cards,a=i*2.39996+r(),h=sqrt(max(0,1-y*y)),d=V(cos(a)*h,y,sin(a)*h),k=.86+.2*r(),p=V(c.x+d.x*q.x*k,c.y+d.y*q.y*k,c.z+d.z*q.x*k),n=d.clone().add(V(r()-.5,r()*.7,r()-.5).multiplyScalar(.8)).normalize(),lit=V(p.x/R,(p.y-(low+high)/2)/(high-low)*1.7+.35,p.z/R).add(d).normalize(),t=(p.y-low)/(high-low);
    s.card(p,n,size*(.8+.4*r()),cell,r()*TAU,[(.42+.58*t)*(.80+.2*r()),sway*t,.35,.75],lit)}}
// ---------- trees that grow: branches first, then twigs of leaves (leaves.webp, painted growing upwards) where the branches end. That gives crowns gaps, layers and a ragged edge.
// a twig: foot p, grows towards g. lit: the way it faces the sun
function twig(s,r,p,g,size,cell,k,lit){const f=V(r()-.5,r()-.5,r()-.5).normalize(),n=f.addScaledVector(g,-f.dot(g)),b=g.clone();if(n.y<0)n.negate();if(n.lengthSq()<.02)n.set(g.y,-g.x,0);n.normalize();const a=b.clone().cross(n),h=size/2;
  s.quad(...[[-1,1],[1,1],[-1,-1],[1,-1]].map(([i,j])=>{const up=(1-j)/2;return s.v(p.clone().addScaledVector(a,i*h).addScaledVector(b,(up*2-.12)*h).addScaledVector(n,up*up*size*.16),lit,cell*512+256+i*250,512+j*250,[k[0]*(.62+.38*up),k[1],k[2]*up,k[3]])}))}
// a pad of leaves round the end of a branch: flat below, uneven above. q: half its width and its height
function pad(s,r,c,q,n,size,cell,{sway=.5,shade=1,out=V(0,0,0),up=.55,thin=.7}={}){for(let i=0;i<n;i++){const y=1-1.25*(i+.5)/n,a=i*2.39996+r()*.9,h=sqrt(max(0,1-y*y)),d=V(cos(a)*h,y,sin(a)*h),k=.45+.55*sqrt(r()),p=V(c.x+d.x*q.x*k,c.y+d.y*q.y*k,c.z+d.z*q.x*k),g=d.clone().multiplyScalar(.95).addScaledVector(out,.45).add(V((r()-.5)*.6,up*(.6+.8*r()),(r()-.5)*.6)).normalize(),t=min(1,max(0,.5+.5*d.y*k));
    p.addScaledVector(g,-size*.30);const lit=d.clone().multiplyScalar(.8).addScaledVector(out,.30).add(V((r()-.5)*.35,.80+.2*r(),(r()-.5)*.35)).normalize();twig(s,r,p,g,size*(.72+.5*r()),cell,[shade*(.42+.58*t)*(.80+.20*r()),sway,.32,thin],lit)}}
// branches: from p along az and el, forking lvl times; returns where they end and which way they went
function grow(s,r,p,az,el,len,rad,lvl,bark,{fork=2,wide=.6,rise=.12,bend=.35,sides=5}={}){const pts=[p.clone()],n=4;let q=p.clone(),a=az,e=el;for(let i=0;i<n;i++){q=q.clone().add(V(cos(a)*cos(e),sin(e),sin(a)*cos(e)).multiplyScalar(len/n));pts.push(q);a+=(r()-.5)*bend;e+=(r()-.5)*bend+rise*.5;e=min(1.45,max(-.05,e))}
  const h0=p.y,h1=q.y;s.stem(pts,t=>rad*(1-.42*t),bark,lvl?sides:4,t=>.02*(h0+(h1-h0)*t));if(!lvl)return[[q,a,e]];
  const ends=[];for(let i=0;i<fork;i++)ends.push(...grow(s,r,q,a+(i-(fork-1)/2)*2*wide/max(1,fork-1)*(.75+.5*r()),e-.10+(r()-.4)*.35,len*(.62+.22*r()),rad*.60,lvl-1,bark,{fork:2,wide,rise,bend,sides}));return ends}
const away=(a,e)=>V(cos(a)*cos(e),sin(e)*.5,sin(a)*cos(e));
// mixed forest trees, three bodies: a round old one, a wide crooked one with several stems, a slim one in storeys
function mixedOld(){const s=new Shape(),r=rnd(31),T=V(.25,2.5,.1);s.stem([V(0,-.3,0),V(.06,1.2,.05),T],t=>.27-.07*t,WOOD,7,t=>.02*t);const E=[];for(let i=0;i<5;i++)E.push(...grow(s,r,T,i*1.2566+r()*.5,i?.62+.3*r():1.25,1.75+.5*r(),.15,1,WOOD,{wide:.55}));
  for(const[p,a,e]of E)pad(s,r,p.clone().add(V(0,.25,0)),V(1.45+.5*r(),1.05+.45*r(),0),15,1.75,0,{out:away(a,e),shade:.70+.30*min(1,p.y/6.5)});pad(s,r,V(.2,4.3,0),V(2.2,1.1,0),12,1.8,0,{shade:.5});return s.done()}
function mixedWide(){const s=new Shape(),r=rnd(47),E=[];for(let i=0;i<4;i++){const a=i*1.57+r()*.7;E.push(...grow(s,r,V(cos(a)*.18,-.25,sin(a)*.18),a,.85+.35*r(),2.5+.7*r(),.17,1,WOOD,{wide:.7,bend:.6}))}
  E.forEach(([p,a,e],i)=>pad(s,r,p,V(1.4+.7*r(),.75+.45*r(),0),16,1.65,0,{out:away(a,e),up:.7,shade:.72+.28*min(1,p.y/4.8)}));for(let i=0;i<4;i++){const a=i*1.6+.9;pad(s,r,V(cos(a)*1.7,1.5+.5*r(),sin(a)*1.7),V(1.0,.8,0),8,1.45,0,{out:V(cos(a),.1,sin(a)),shade:.52})}return s.done()}
function mixedSlim(){const s=new Shape(),r=rnd(58),pts=[V(0,-.3,0),V(.12,1.8,.05),V(-.05,3.8,.15),V(.18,5.8,.05),V(.1,7.6,0)];s.stem(pts,t=>.21-.16*t,PALE,6,t=>.16*t);
  for(let i=0;i<11;i++){const t=i/10,y=2.3+5.2*t,a=i*2.39996+r()*.5,L=(1.9-1.25*t)*(.75+.5*r()),o=V(.1,y,.08),e=V(o.x+cos(a)*L,y+.35+.5*r(),o.z+sin(a)*L);s.stem([o,o.clone().lerp(e,.5).add(V(0,.12,0)),e],q=>.065-.045*q,PALE,4,q=>.02*y);pad(s,r,e,V(1.15-.35*t,.62+.2*r(),0),11,1.5,0,{out:V(cos(a),.2,sin(a)),up:.5,shade:.62+.38*t})}
  pad(s,r,V(.1,7.9,0),V(.85,.8,0),10,1.4,0);return s.done()}
// magoo: several smooth stems that fork again and again and carry a broad, open roof of bright rosettes; one sees through below
function magoo(seed,tilt){const s=new Shape(),r=rnd(seed),E=[];for(let i=0;i<4;i++){const a=i*1.5708+r()*.6;E.push(...grow(s,r,V(cos(a)*.14,-.25,sin(a)*.14),a,.78+.34*r(),1.75+.4*r(),.105,2,PALE,{wide:.52,rise:.02,bend:.42}))}
  E.forEach(([p,a,e],i)=>{p.x+=tilt*(p.y*.18);const y=2.55+.95*(1-min(1,hypot(p.x,p.z)/3.4)**2)+(r()-.5)*.5;p.y=max(p.y,y)*.5+y*.5;pad(s,r,p,V(.82+.28*r(),.42+.16*r(),0),9,1.22,1,{out:away(a,e),up:.95,sway:.35,thin:.8,shade:.74+.26*min(1,p.y/3.6)})});return s.done()}
// kuredhi: a thicket, closed down to the sand, leaning off the sea wind; grey twigs show here and there. Never a ball: long uneven humps of fine upright shoots
function kuredhi(seed,long){const s=new Shape(),r=rnd(seed),H=[];for(let i=0;i<9;i++){const a=i*2.39996+r()*.4,R=i?(.65+1.25*sqrt(i/9))*(.8+.4*r()):0;H.push(V(cos(a)*R*long,.45+(1.15+.50*r())*(1-.42*(R/2)**2),sin(a)*R))}
  for(const h of H)for(let j=0;j<2;j++){const a=r()*TAU,f=V(h.x*.35+cos(a)*.15,-.2,h.z*.35+sin(a)*.15);s.stem([f,f.clone().lerp(h,.55).add(V((r()-.5)*.5,.1,(r()-.5)*.5)),h.clone().add(V((r()-.5)*.6,.15,(r()-.5)*.6))],t=>.052-.034*t,PALE,4,t=>.10*t)}
  for(const h of H){const o=V(h.x,0,h.z).multiplyScalar(.45);pad(s,r,h,V(.95+.3*r(),.62+.25*r(),0),17,.98,2,{out:o,up:1.15,sway:.25,thin:.55,shade:.78+.22*min(1,h.y/2)});if(o.length()>.25)pad(s,r,V(h.x*1.12,h.y*.36,h.z*1.12),V(.85,.42,0),10,1.05,2,{out:o,up:.55,sway:.10,thin:.45,shade:.74})}
  for(let i=0;i<9;i++){const h=H[i],g=V((r()-.5)*.6+.12,1,(r()-.5)*.6).normalize();twig(s,r,h.clone().add(V((r()-.5)*.8,.25+.2*r(),(r()-.5)*.8)),g,1.05+.35*r(),2,[.95,.4,.35,.65],V(g.x,.9,g.z).normalize())}return s.done()}
function pandanus(){const s=new Shape(),r=rnd(8);s.stem([V(0,.9,0),V(.1,1.7,0),V(0,2.5,.1)],()=>.12,WOOD,6,t=>.2*t);for(let i=0;i<8;i++){const a=i*.785;s.stem([V(cos(a)*.8,-.2,sin(a)*.8),V(cos(a)*.4,.6,sin(a)*.4),V(0,1.25,0)],()=>.04,WOOD,4,()=>0)}
  for(let b=0;b<5;b++){const a=b*1.2566+.4,e=b?V(cos(a)*1.25,3.0+.5*(b%2),sin(a)*1.25):V(.1,4.0,0);s.stem([V(0,2.3,.1),V(e.x*.6,2.7,e.z*.6),e],t=>.10-.02*t,WOOD,5,t=>.3*t+.2);for(let i=0;i<22;i++){const t=i/21;s.blade(e.clone(),i*2.39996+b,1.35-1.75*t,1.5+.25*r(),.17,PAND,{seg:4,droop:1.5,roof:.7,ao:.95-.4*t,sway:.6})}}return s.done()}
function mangrove(){const s=new Shape(),r=rnd(9);for(let i=0;i<11;i++){const a=i*2.4,R=.7+.7*r(),h=.9+.7*r();s.stem([V(cos(a)*R,-.9,sin(a)*R),V(cos(a)*R*.86,h*.55,sin(a)*R*.86),V(cos(a)*R*.35,h*.98,sin(a)*R*.35),V(0,h+.25,0)],()=>.038,WOOD,4,()=>0)}for(let i=0;i<4;i++){const a=i*1.6;s.stem([V(0,.8,0),V(cos(a)*.3,2,sin(a)*.3),V(cos(a)*1.1,3,sin(a)*1.1)],t=>.09-.05*t,WOOD,5,t=>.2*t)}
  crown(s,r,[[V(0,3.5,0),V(1.6,1.15,0)],[V(1.1,2.8,.4),V(1.25,.95,0)],[V(-.9,2.9,.7),V(1.25,.95,0)],[V(-.1,2.75,-1.1),V(1.25,.95,0)]],20,1.3,3,.4);return s.done()}

/** the bodies, in the order PLANTS.shapes counts them; BODIES in shaders.js is how many */
export const createShapes=()=>[palm(.35,1),palm(4.1,2),mixedOld(),mixedWide(),mixedSlim(),magoo(4,.25),magoo(21,-.35),kuredhi(16,1.25),kuredhi(27,.85),pandanus(),mangrove()];
export async function createTrees({lite,R,U,scene,tex}){
  const shapes=createShapes(),tLeaf=tex;tLeaf.anisotropy=4;U.tLeaf.value=tLeaf;const P=q=>PLANTS.map(q);
  U.uTint={value:P(p=>new THREE.Vector4(...p.tint,p.mix))};U.uEnd={value:P(p=>p.far)};U.uShade={value:LOD.shade};
  // ---------- their pictures: 8 sides, 3 heights; colour, and which way each leaf faces
  const C=lite?96:128,cols=8,rows=KINDS*3,opt={minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:true,depthBuffer:false},A=new THREE.WebGLRenderTarget(C*cols,C*rows,opt),B=new THREE.WebGLRenderTarget(C*cols,C*rows,opt),balls=[];
  // each body is taken on a small sheet with smooth edges, which is then laid into the large one: so the large ones need no depth buffer, and the small one is thrown away
  {const sheet=new THREE.WebGLRenderTarget(C*cols,C*3,{samples:4,depthBuffer:true,generateMipmaps:false}),cam=new THREE.OrthographicCamera(-1,1,1,-1,.1,60),sc=new THREE.Scene(),m=new THREE.ShaderMaterial({uniforms:{...U,uMode:{value:0}},vertexShader:SHOT.vert,fragmentShader:SHOT.frag,side:THREE.DoubleSide}),old=R.getClearColor(new THREE.Color()),oa=R.getClearAlpha(),auto=R.autoClear;R.setClearColor(0,0);R.autoClear=false;
    const lay=new THREE.ShaderMaterial({uniforms:{t:{value:sheet.texture}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'uniform sampler2D t;varying vec2 v;void main(){gl_FragColor=texture2D(t,v);}',depthTest:false,depthWrite:false,blending:THREE.NoBlending}),all=new THREE.Mesh(new THREE.PlaneGeometry(2,2),lay),flat=new THREE.Scene();all.frustumCulled=false;flat.add(all);
    for(let k=0;k<KINDS;k++){const g=shapes[k];g.computeBoundingBox();const b=g.boundingBox,cy=(b.min.y+b.max.y)/2,q=g.attributes.position;let rad=0;for(let i=0;i<q.count;i++)rad=max(rad,hypot(q.getX(i),q.getY(i)-cy,q.getZ(i)));rad*=1.03;balls.push([cy,rad]);
      const mesh=new THREE.Mesh(g,m);mesh.frustumCulled=false;sc.add(mesh);cam.left=cam.bottom=-rad;cam.right=cam.top=rad;cam.updateProjectionMatrix();
      for(let mode=0;mode<2;mode++){m.uniforms.uMode.value=mode;sheet.scissorTest=false;R.setRenderTarget(sheet);R.clear();sheet.scissorTest=true;
        for(let e=0;e<3;e++)for(let a=0;a<8;a++){const el=[.12,.72,1.36][e],az=a*PI/4;cam.position.set(cos(az)*cos(el)*30,cy+sin(el)*30,sin(az)*cos(el)*30);cam.up.set(0,1,0);cam.lookAt(0,cy,0);cam.updateMatrixWorld();sheet.viewport.set(a*C,e*C,C,C);sheet.scissor.set(a*C,e*C,C,C);R.setRenderTarget(sheet);R.render(sc,cam)}
        const t=mode?B:A;t.texture.generateMipmaps=k===KINDS-1;t.viewport.set(0,k*3*C,C*cols,C*3);R.setRenderTarget(t);R.render(flat,cam);t.viewport.set(0,0,C*cols,C*rows)}
      sc.remove(mesh)}
    R.setRenderTarget(null);R.setClearColor(old,oa);R.autoClear=auto;m.dispose();lay.dispose();all.geometry.dispose();sheet.dispose()}
  U.tShotA.value=A.texture;U.tShotB.value=B.texture;U.uBall.value=balls.map(b=>new THREE.Vector2(...b));
  const card=new THREE.PlaneGeometry(2,2),far=new THREE.ShaderMaterial({uniforms:U,vertexShader:FAR.vert,fragmentShader:FAR.frag,alphaToCoverage:true}),shade=new THREE.ShaderMaterial({uniforms:U,vertexShader:SHADE.vert,fragmentShader:SHADE.frag,transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.ZeroFactor,blendDst:THREE.SrcColorFactor,stencilWrite:true,stencilRef:1,stencilFunc:THREE.NotEqualStencilFunc,stencilZPass:THREE.ReplaceStencilOp,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4});
  let squares=[],total=0;const S=160;
  // a square of the map brings its plants (X: place and size, Q: turn, tint, kind), sorted here into squares of 160 m that are drawn or left out together
  const add=({X:X0,Q:Q0})=>{const n=X0.length/4,keys=new Int32Array(n),order=new Uint32Array(n),X=new Float32Array(n*4),Q=new Float32Array(n*4),cells=new Map();for(let i=0;i<n;i++){keys[i]=floor(X0[i*4+2]/S)*4096+floor(X0[i*4]/S);order[i]=i}order.sort((a,b)=>keys[a]-keys[b]);
    for(let i=0;i<n;i++){const o=order[i]*4;for(let k=0;k<4;k++){X[i*4+k]=X0[o+k];Q[i*4+k]=Q0[o+k]}{const p=PLANTS[Q[i*4+2]],h=chance(Q[i*4],X[i*4]),g=chance(X[i*4+2],Q[i*4+1]);Q[i*4+3]=p.shapes[floor(h*p.shapes.length)];X[i*4+3]*=p.size*(1+p.vary*(g*2-1))}const c=keys[order[i]];let q=cells.get(c);if(!q)cells.set(c,q={a:i,b:i});q.b=i+1}
    const own=[];for(const c of cells.values()){const g=new THREE.InstancedBufferGeometry();g.index=card.index;g.setAttribute('position',card.attributes.position);g.setAttribute('iP',new THREE.InstancedBufferAttribute(X.subarray(c.a*4,c.b*4),4));g.setAttribute('iQ',new THREE.InstancedBufferAttribute(Q.subarray(c.a*4,c.b*4),4));g.instanceCount=c.b-c.a;
      let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(let i=c.a;i<c.b;i++){x0=min(x0,X[i*4]);x1=max(x1,X[i*4]);z0=min(z0,X[i*4+2]);z1=max(z1,X[i*4+2])}const mid=V((x0+x1)/2,5,(z0+z1)/2);g.boundingSphere=new THREE.Sphere(mid,hypot(x1-x0,z1-z0)/2+16);
      const m=new THREE.Mesh(g,far),h=new THREE.Mesh(g,shade);m.renderOrder=1.4;h.renderOrder=1.2;scene.add(m,h);own.push({m,h,mid,g,a:c.a,b:c.b,X,Q})}
    squares.push(...own);total+=n;last.x=1e9;return()=>{const gone=new Set(own);squares=squares.filter(s=>!gone.has(s));for(const s of own){scene.remove(s.m,s.h);s.g.index=null;s.g.deleteAttribute('position');s.g.dispose()}total-=n;last.x=1e9}};
  // ---------- the near ones
  const near=new THREE.ShaderMaterial({uniforms:U,vertexShader:TREE.vert,fragmentShader:TREE.frag,side:THREE.DoubleSide,alphaToCoverage:true}),sets=shapes.map((s,k)=>{const g=new THREE.InstancedBufferGeometry();g.index=s.index;for(const a in s.attributes)g.setAttribute(a,s.attributes[a]);const p=new THREE.InstancedBufferAttribute(new Float32Array(CAP[k]*4),4),q=new THREE.InstancedBufferAttribute(new Float32Array(CAP[k]*4),4);p.setUsage(THREE.DynamicDrawUsage);q.setUsage(THREE.DynamicDrawUsage);g.setAttribute('iP',p);g.setAttribute('iQ',q);g.instanceCount=0;const m=new THREE.Mesh(g,near);m.frustumCulled=false;m.renderOrder=1.3;scene.add(m);return{g,p,q,m}});
  const last=V(1e9,0,0);const NEAR=LOD.near[lite?0:1];let reach=NEAR;
  const update=cam=>{
    const hi=cam.y>1500;for(const s of squares){const dx=max(0,hypot(s.mid.x-cam.x,s.mid.z-cam.z)-120),D=hypot(dx,cam.y);s.m.visible=D<2300;s.h.visible=D<LOD.shade+40&&U.uSun.value.y>.05}
    if(last.distanceToSquared(cam)<49&&!hi)return;last.copy(cam);const cnt=new Array(KINDS).fill(0),r2=reach*reach,found=[];
    if(cam.y<reach+8)for(const s of squares){if(hypot(s.mid.x-cam.x,s.mid.z-cam.z)>reach+150)continue;const X=s.X;for(let i=s.a;i<s.b;i++){const x=X[i*4]-cam.x,y=X[i*4+1]-cam.y,z=X[i*4+2]-cam.z,q=x*x+y*y+z*z;if(q<r2)found.push([s,i])}}
    // too many: a shorter reach, the same for all kinds, so that near and far always fit together
    const per=new Array(KINDS).fill(0);for(const[s,i]of found)per[s.Q[i*4+3]]++;const over=per.reduce((m,c,k)=>max(m,c/CAP[k]),0);if(over>1){reach*=max(.6,sqrt(.94/over));last.x=1e9;return update(cam)}
    for(const[w,i]of found){const k=w.Q[i*4+3],s=sets[k],o=cnt[k]++;s.p.array.set(w.X.subarray(i*4,i*4+4),o*4);s.q.array.set(w.Q.subarray(i*4,i*4+4),o*4)}
    sets.forEach((s,k)=>{s.g.instanceCount=cnt[k];s.m.visible=cnt[k]>0;s.p.needsUpdate=s.q.needsUpdate=true});U.uNear.value.set(cam.x,cam.y,cam.z,reach);reach=min(NEAR,reach*1.15)};
  /** the plants within r metres of a place: x, y, z, size, turn, body (for solids.js) */
  const plants=(x,z,r)=>{const out=[];for(const s of squares){if(abs(s.mid.x-x)>S+r||abs(s.mid.z-z)>S+r)continue;for(let i=s.a;i<s.b;i++){const dx=s.X[i*4]-x,dz=s.X[i*4+2]-z;if(dx*dx+dz*dz<r*r)out.push({x:s.X[i*4],y:s.X[i*4+1],z:s.X[i*4+2],size:s.X[i*4+3],turn:s.Q[i*4],body:s.Q[i*4+3]})}}return out};
  const shift=(dx,dz)=>{for(const s of squares){for(let i=s.a;i<s.b;i++){s.X[i*4]-=dx;s.X[i*4+2]-=dz}s.mid.x-=dx;s.mid.z-=dz;s.g.boundingSphere.center.x-=dx;s.g.boundingSphere.center.z-=dz;s.g.attributes.iP.needsUpdate=true}last.x=1e9};
  return{shift,update,add,plants,get count(){return total},stats:()=>({near:sets.map(s=>s.g.instanceCount),reach:Math.round(U.uNear.value.w)}),shots:A}}
