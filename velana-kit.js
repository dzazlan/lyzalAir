// Velana's workshop: builds merged meshes out of boxes, tubes and lofts, and the one material all of them share.
// Every vertex carries its surface: a layer of the kit textures (or none, or "room behind glass"), a tint, roughness, metal, glow. So a whole terminal is one draw call.
import {LEAN,slimShape} from './lean.js';
import * as THREE from './lib/three.module.js';
export const L={deck:0,conc:1,asph:2,pave:3,seam:4,rock:5,plas:6,brick:7,none:8,room:9};
const {sin,cos,hypot,PI,min,max,round,floor,abs,sqrt,atan2}=Math;
export const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};

// ---------- the builder. coordinates are world metres minus (ox,oz); an extra place and turn can be set with at()
export class Kit{
  constructor(ox=0,oz=0){this.ox=ox;this.oz=oz;this.nv=0;this.ni=0;this.cv=4096;this.ci=8192;this.p=new Float32Array(this.cv*3);this.n=new Int8Array(this.cv*4);this.u=new Float32Array(this.cv*2);this.c=new Uint8Array(this.cv*4);this.m=new Uint8Array(this.cv*4);this.i=new Uint32Array(this.ci);this.C=[255,255,255];this.M=[L.none,180,0,0];this.home()}
  home(){this.X=0;this.Y=0;this.Z=0;this.cs=1;this.sn=0;this.S=1;return this}
  // place: turn h as a compass heading (0 = the model's -z looks north), scale s
  at(X,Y,Z,h=0,s=1){this.X=X;this.Y=Y;this.Z=Z;this.cs=cos(h);this.sn=sin(h);this.S=s;return this}
  // surface: layer, colour (linear 0..1), roughness, metal, glow (0..1 shines at night, 1..2 always, coded)
  mat(l,c=[1,1,1],r=.7,me=0,g=0){this.C=[round(255*sqrt(min(1,max(0,c[0])))),round(255*sqrt(min(1,max(0,c[1])))),round(255*sqrt(min(1,max(0,c[2]))))];this.M=[l,round(r*255),round(me*255),g<=1?round(g*120):round(120+(g-1)*120)];return this}
  key(k){this.M=[this.M[0],this.M[1],this.M[2],249+k];return this}       // tint comes from the instance: 1 first colour, 2 second, 3 third
  need(v,i){if(this.nv+v>this.cv){this.cv=max(this.cv*2,this.nv+v);for(const[k,s]of[['p',3],['n',4],['u',2],['c',4],['m',4]]){const a=new this[k].constructor(this.cv*s);a.set(this[k]);this[k]=a}}if(this.ni+i>this.ci){this.ci=max(this.ci*2,this.ni+i);const a=new Uint32Array(this.ci);a.set(this.i);this.i=a}}
  v(x,y,z,nx,ny,nz,u,w){if(this.nv+1>this.cv)this.need(1,0);const k=this.nv,S=this.S,a=x*S,b=z*S;this.p[k*3]=a*this.cs-b*this.sn+this.X-this.ox;this.p[k*3+1]=y*S+this.Y;this.p[k*3+2]=a*this.sn+b*this.cs+this.Z-this.oz;
    this.n[k*4]=round((nx*this.cs-nz*this.sn)*127);this.n[k*4+1]=round(ny*127);this.n[k*4+2]=round((nx*this.sn+nz*this.cs)*127);this.u[k*2]=u;this.u[k*2+1]=w;this.c[k*4]=this.C[0];this.c[k*4+1]=this.C[1];this.c[k*4+2]=this.C[2];this.c[k*4+3]=255;this.m.set(this.M,k*4);return this.nv++}
  t(a,b,c){if(this.ni+3>this.ci)this.need(0,3);this.i[this.ni++]=a;this.i[this.ni++]=b;this.i[this.ni++]=c}
  // four corners, seen from outside anticlockwise; u along a-b, v along a-d, in metres
  quad(a,b,c,d,u0=0,v0=0,uv){const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=d[0]-a[0],vy=d[1]-a[1],vz=d[2]-a[2];let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;const U=hypot(ux,uy,uz),V=hypot(vx,vy,vz);
    uv??=[u0,v0,u0+U,v0,u0+U,v0+V,u0,v0+V];const k=this.v(a[0],a[1],a[2],nx,ny,nz,uv[0],uv[1]);this.v(b[0],b[1],b[2],nx,ny,nz,uv[2],uv[3]);this.v(c[0],c[1],c[2],nx,ny,nz,uv[4],uv[5]);this.v(d[0],d[1],d[2],nx,ny,nz,uv[6],uv[7]);this.t(k,k+1,k+2);this.t(k,k+2,k+3);return this}
  // skip: string of faces to leave out, of x X y Y z Z (small letter = the low side)
  box(x0,y0,z0,x1,y1,z1,skip=''){const s=c=>!skip.includes(c);
    if(s('Z'))this.quad([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],x0,y0);if(s('z'))this.quad([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],-x1,y0);
    if(s('X'))this.quad([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],-z1,y0);if(s('x'))this.quad([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],z0,y0);
    if(s('Y'))this.quad([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],x0,-z1);if(s('y'))this.quad([x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],x0,z0);return this}
  // box between two points of the plan: width across, y0..y1
  beam(ax,az,bx,bz,w,y0,y1,skip='y'){const dx=bx-ax,dz=bz-az,l=hypot(dx,dz)||1,nx=-dz/l*w/2,nz=dx/l*w/2,A=[ax-nx,az-nz],B=[bx-nx,bz-nz],C=[bx+nx,bz+nz],D=[ax+nx,az+nz],s=c=>!skip.includes(c);
    this.quad([A[0],y1,A[1]],[D[0],y1,D[1]],[C[0],y1,C[1]],[B[0],y1,B[1]]);if(s('y'))this.quad([A[0],y0,A[1]],[B[0],y0,B[1]],[C[0],y0,C[1]],[D[0],y0,D[1]]);
    this.quad([D[0],y0,D[1]],[C[0],y0,C[1]],[C[0],y1,C[1]],[D[0],y1,D[1]]);this.quad([B[0],y0,B[1]],[A[0],y0,A[1]],[A[0],y1,A[1]],[B[0],y1,B[1]]);
    if(s('a'))this.quad([A[0],y0,A[1]],[D[0],y0,D[1]],[D[0],y1,D[1]],[A[0],y1,A[1]]);if(s('b'))this.quad([C[0],y0,C[1]],[B[0],y0,B[1]],[B[0],y1,B[1]],[C[0],y1,C[1]]);return this}
  cyl(x,z,y0,y1,r0,r1=r0,n=12,cap=3){const k=this.nv,sl=(r0-r1)/max(1e-3,y1-y0),q=1/hypot(1,sl);for(let j=0;j<=n;j++){const a=j/n*2*PI,c=cos(a),s=sin(a),u=j/n*2*PI*max(r0,r1);this.v(x+c*r0,y0,z+s*r0,c*q,sl*q,s*q,u,0);this.v(x+c*r1,y1,z+s*r1,c*q,sl*q,s*q,u,y1-y0)}
    for(let j=0;j<n;j++){const a=k+j*2;this.t(a,a+1,a+3);this.t(a,a+3,a+2)}if(cap&1&&r1>.001)this.disc(x,y1,z,r1,n,1);if(cap&2&&r0>.001)this.disc(x,y0,z,r0,n,-1);return this}
  disc(x,y,z,r,n,up=1){const k=this.v(x,y,z,0,up,0,x,z);for(let j=0;j<=n;j++){const a=j/n*2*PI;this.v(x+cos(a)*r,y,z+sin(a)*r,0,up,0,x+cos(a)*r,z+sin(a)*r)}for(let j=1;j<=n;j++)up>0?this.t(k,k+j+1,k+j):this.t(k,k+j,k+j+1);return this}
  // a round bar along a line of points
  tube(P,r,n=6,close=false){const m=P.length;let k0=this.nv;for(let i=0;i<m;i++){const a=P[max(0,i-1)],b=P[min(m-1,i+1)];let dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];const l=hypot(dx,dy,dz)||1;dx/=l;dy/=l;dz/=l;let ux=-dz,uy=0,uz=dx;let q=hypot(ux,uz);if(q<.05){ux=1;uz=0;q=1}ux/=q;uz/=q;const wx=dy*uz-dz*uy,wy=dz*ux-dx*uz,wz=dx*uy-dy*ux,R=Array.isArray(r)?r[i]:r;
      for(let j=0;j<=n;j++){const t=j/n*2*PI,c=cos(t),s=sin(t),nx=ux*c+wx*s,ny=uy*c+wy*s,nz=uz*c+wz*s;this.v(P[i][0]+nx*R,P[i][1]+ny*R,P[i][2]+nz*R,nx,ny,nz,j/n*2*PI*R,i)}}
    for(let i=0;i<m-1;i++)for(let j=0;j<n;j++){const a=k0+i*(n+1)+j,b=a+n+1;this.t(a,a+1,b);this.t(a+1,b+1,b)}return this}
  // skin over rings: each ring is a list of [x,y,z], all the same length. closed: rings are loops. normals from the neighbours
  loft(G,{closed=true,flip=false,cap=0,us=1,vs=1}={}){const m=G.length,n=G[0].length,k0=this.nv,W=closed?n+1:n;const g=(i,j)=>G[min(m-1,max(0,i))][closed?((j%n)+n)%n:min(n-1,max(0,j))];
    for(let i=0;i<m;i++){let u=0;for(let j=0;j<W;j++){const a=g(i,j-1),b=g(i,j+1),c=g(i-1,j),d=g(i+1,j),p=g(i,j);const ax=b[0]-a[0],ay=b[1]-a[1],az=b[2]-a[2],bx=d[0]-c[0],by=d[1]-c[1],bz=d[2]-c[2];let nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;const l=(flip?-1:1)*(hypot(nx,ny,nz)||1);this.v(p[0],p[1],p[2],nx/l,ny/l,nz/l,j*us,i*vs)}}
    for(let i=0;i<m-1;i++)for(let j=0;j<W-1;j++){const a=k0+i*W+j,b=a+W;if(flip){this.t(a,b,a+1);this.t(a+1,b,b+1)}else{this.t(a,a+1,b);this.t(a+1,b+1,b)}}
    for(const e of cap?[0,m-1]:[]){if(!(cap&(e?2:1)))continue;const R=G[e];let x=0,y=0,z=0;for(const p of R){x+=p[0]/n;y+=p[1]/n;z+=p[2]/n}const s=(e?1:-1)*(flip?-1:1);const p=R[0],q=R[floor(n/3)];let nx=(p[1]-y)*(q[2]-z)-(p[2]-z)*(q[1]-y),ny=(p[2]-z)*(q[0]-x)-(p[0]-x)*(q[2]-z),nz=(p[0]-x)*(q[1]-y)-(p[1]-y)*(q[0]-x);const l=(hypot(nx,ny,nz)||1)*s;const c=this.v(x,y,z,nx/l,ny/l,nz/l,0,0);for(let j=0;j<=n;j++){const a=R[j%n];this.v(a[0],a[1],a[2],nx/l,ny/l,nz/l,a[0],a[1])}for(let j=1;j<=n;j++)s>0?this.t(c,c+j,c+j+1):this.t(c,c+j+1,c+j)}return this}
  // flat shape: outer ring and holes as [[x,z],...], at height y, looking up (or down). uv: metres of the world, turned by a quarter if turn
  flat(o,h=[],y=0,{up=1,turn=false,uk=1}={}){const V=r=>r.map(p=>new THREE.Vector2(p[0],p[1]));const O=V(o),H=h.map(V);if(THREE.ShapeUtils.isClockWise(O))O.reverse();for(const r of H)if(!THREE.ShapeUtils.isClockWise(r))r.reverse();const F=THREE.ShapeUtils.triangulateShape(O,H),A=[...O,...H.flat()],k=this.nv;
    for(const p of A)turn?this.v(p.x,y,p.y,0,up,0,p.y*uk,p.x*uk):this.v(p.x,y,p.y,0,up,0,p.x*uk,p.y*uk);for(const f of F)up>0?this.t(k+f[0],k+f[2],k+f[1]):this.t(k+f[0],k+f[1],k+f[2]);return this}
  // walls along a ring, looking out (away from the inside if the ring runs clockwise seen from above with z down)
  wall(r,y0,y1,out=1){let u=0;const A=area(r)*out>0?r:[...r].reverse();for(let k=0;k<A.length;k++){const a=A[k],b=A[(k+1)%A.length],l=hypot(b[0]-a[0],b[1]-a[1]);this.quad([b[0],y0,b[1]],[a[0],y0,a[1]],[a[0],y1,a[1]],[b[0],y1,b[1]],-u-l,y0);u+=l}return this}
  // a pane with a room behind it. a to b runs to the right as seen from outside. u in metres, v: height above that storey's floor
  room(ax,az,bx,bz,y0,y1,u0=0,v0=0){return this.quad([ax,y0,az],[bx,y0,bz],[bx,y1,bz],[ax,y1,az],u0,v0)}
  // the same mesh cut into n parts by where each triangle lies (f: x,y,z of its middle -> part), so that only what is in view is drawn
  split(n,f){const T=this.ni/3,own=new Uint8Array(T),cnt=new Uint32Array(n),P=this.p,I=this.i;for(let t=0;t<T;t++){const a=I[t*3]*3,b=I[t*3+1]*3,c=I[t*3+2]*3,k=f((P[a]+P[b]+P[c])/3+this.ox,(P[a+1]+P[b+1]+P[c+1])/3,(P[a+2]+P[b+2]+P[c+2])/3+this.oz);own[t]=k;cnt[k]++}
    return Array.from({length:n},(_,k)=>{const o=new Kit(this.ox,this.oz),m=new Map();o.need(min(this.nv,cnt[k]*3)+1,cnt[k]*3+3);for(let t=0;t<T;t++){if(own[t]!==k)continue;for(let q=0;q<3;q++){const v=I[t*3+q];let w=m.get(v);if(w===undefined){w=o.nv++;m.set(v,w);o.p.set(P.subarray(v*3,v*3+3),w*3);o.n.set(this.n.subarray(v*4,v*4+4),w*4);o.u.set(this.u.subarray(v*2,v*2+2),w*2);o.c.set(this.c.subarray(v*4,v*4+4),w*4);o.m.set(this.m.subarray(v*4,v*4+4),w*4)}o.i[o.ni++]=w}}return o})}
  mesh(mat,{bound=true}={}){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(this.p.slice(0,this.nv*3),3));g.setAttribute('normal',new THREE.BufferAttribute(this.n.slice(0,this.nv*4),4,true));g.setAttribute('uv',new THREE.BufferAttribute(this.u.slice(0,this.nv*2),2));g.setAttribute('aC',new THREE.BufferAttribute(this.c.slice(0,this.nv*4),4,true));g.setAttribute('aM',new THREE.BufferAttribute(this.m.slice(0,this.nv*4),4));g.setIndex(new THREE.BufferAttribute(this.nv<65536?Uint16Array.from(this.i.subarray(0,this.ni)):this.i.slice(0,this.ni),1));g.computeBoundingSphere();return mat?new THREE.Mesh(slimShape(g),mat):g}
}
export const area=r=>{let a=0;for(let k=0;k<r.length;k++){const p=r[k],q=r[(k+1)%r.length];a+=p[0]*q[1]-q[0]*p[1]}return a/2};
export const pairs=a=>{const o=[];for(let k=0;k<a.length;k+=2)o.push([a[k],a[k+1]]);return o};

// ---------- a texture array filled from single pictures as they arrive
export function texArray(ctx,paths,size,srgb){const gl=ctx.renderer.getContext(),R=ctx.renderer,n=paths.length,t=new THREE.DataArrayTexture(null,size,size,n);t.format=THREE.RGBAFormat;t.type=THREE.UnsignedByteType;t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=min(ctx.q.tier>1?8:4,R.capabilities.getMaxAnisotropy());t.generateMipmaps=true;t.source.dataReady=false;t.needsUpdate=true;
  let left=n,T0=null;const bind=()=>{R.state.activeTexture(gl.TEXTURE0);R.state.bindTexture(gl.TEXTURE_2D_ARRAY,R.properties.get(t).__webglTexture)};
  ctx.wait(Promise.all(paths.map(async(p,k)=>{const b=await createImageBitmap(await ctx.blob(p),{colorSpaceConversion:'none',premultiplyAlpha:'none',resizeWidth:size,resizeHeight:size,resizeQuality:'high'});if(!T0){R.initTexture(t);T0=1}bind();
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);gl.pixelStorei(gl.UNPACK_ROW_LENGTH,0);gl.pixelStorei(gl.UNPACK_SKIP_PIXELS,0);gl.pixelStorei(gl.UNPACK_SKIP_ROWS,0);gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,k,size,size,1,gl.RGBA,gl.UNSIGNED_BYTE,b);b.close?.();if(--left===0)gl.generateMipmap(gl.TEXTURE_2D_ARRAY)})).catch(e=>console.error('velana textures',e)));return t}

// three.js itself turns the sign of the offset round when the depth is reversed: the plain (OpenGL) value belongs here
export const lift=(m,n)=>{if(n){m.polygonOffset=true;m.polygonOffsetFactor=m.polygonOffsetUnits=n}return m};
// ---------- the material
export function kitMats(ctx,U){
  const A='assets/velana/',seq=(p,n)=>Array.from({length:n},(_,k)=>A+p+k+'.webp');
  const sz=ctx.q.tier>1?1024:512;U.uKC={value:texArray(ctx,seq('kit_c_',8),sz,true)};U.uKN={value:texArray(ctx,seq('kit_n_',8),LEAN.coarse?256:sz,false)};   // the relief needs fewer dots than the colour
  const vhead=inst=>`attribute vec4 aC;attribute vec4 aM;varying vec4 vT;flat varying vec4 vM;${inst?'attribute vec4 iA;attribute vec4 iB;attribute vec4 iC;':''}`;
  const vtx=inst=>`vT=vec4(aC.rgb*aC.rgb,1.);vM=aM;${inst?'if(aM.w>249.5){vT.rgb=aM.w<250.5?iA.rgb:aM.w<251.5?iB.rgb:iC.rgb;vM.w=0.;}vT.a=iA.a;':''}`;
  const fhead=`varying vec4 vT;flat varying vec4 vM;uniform sampler2DArray uKC,uKN;uniform sampler2D uLamp;uniform vec4 uLampB;uniform float uOn;
const float KS[8]=float[8](2.,4.,5.,4.2,3.2,3.4,4.,2.6);const float KN[8]=float[8](1.,1.78,1.91,1.78,1.78,2.43,1.71,2.);
// what one sees through a pane: a lounge of 8.5 m width, 7 m deep, lit from the ceiling. p: metres along and up, d: view direction (right, up, inwards)
vec3 lounge(vec2 p,vec3 d,float seed){const float W=8.5,H=3.3,D=7.;float id=floor(p.x/W);vec3 h=hash32(vec2(id*3.7+seed,seed*1.3+2.));vec3 o=vec3(p.x-id*W,min(p.y,H-.01),0.);d.z=max(d.z,.02);d.xy=mix(vec2(1.),sign(d.xy),step(1e-6,abs(d.xy)))*max(abs(d.xy),1e-3);vec3 t=vec3(((d.x>0.?W:0.)-o.x)/d.x,((d.y>0.?H:0.)-o.y)/d.y,D/d.z);
  float m=min(t.x,min(t.y,t.z));vec3 q=o+d*m;vec3 wall=mix(vec3(.62,.56,.47),vec3(.38,.47,.46),step(.6,h.x))*mix(.8,1.05,h.y);vec3 c;float day=.10+.55*exp(-q.z*.55);
  if(m==t.y){if(d.y>0.){vec2 g=abs(fract(q.xz/vec2(2.12,2.33))-.5);float sp=1.-smoothstep(.055,.075,length(g*vec2(2.12,2.33)*.5));float cove=1.-smoothstep(.0,.35,abs(q.z-5.2));c=vec3(.72,.70,.66)*(.5+day)+vec3(9.,7.4,5.2)*sp+vec3(2.2,1.6,.9)*cove*.6;}
    else c=mix(vec3(.30,.19,.11),vec3(.42,.40,.37),step(.5,h.z))*(.75+day)*(.85+.15*step(.08,fract(q.x*2.5)));}
  else if(m==t.z){vec2 w=q.xy;c=wall*(.55+.5*sat(1.-abs(w.y-2.6)*.6));vec2 a=abs(w-vec2(W*.5,1.75))-vec2(1.3,.6);if(max(a.x,a.y)<0.)c=mix(vec3(.12,.34,.40),vec3(.60,.42,.22),h.y)*(.7+.6*vn(w*3.+h.x*20.));float ba=step(w.y,1.05)*step(abs(w.x-W*.78),1.1);c=mix(c,vec3(.20,.12,.07),ba);}
  else c=wall*(.5+.35*q.y/H+day*.5);
  // sofas, plants, people as dark shapes in a plane 2.4 m in
  float f=2.4/d.z;if(f<m){vec2 w=o.xy+d.xy*f;float k=floor(w.x/2.1);vec3 r=hash32(vec2(k+id*11.,seed*7.));float x=fract(w.x/2.1)*2.1-1.05;float so=step(abs(x),.82)*step(w.y,.46+.36*step(abs(x),.80)*step(.6,abs(x)))*step(.25,r.x);so=max(so,step(abs(x),.80)*step(w.y,.82)*step(.55,r.y)*step(.25,r.x));c=mix(c,mix(vec3(.46,.42,.36),vec3(.10,.24,.28),step(.6,r.z))*(.42+.4*w.y+day*.4),so);
    float pl=step(length((vec2(x,w.y)-vec2(.0,1.2))/vec2(.5,.7)),.7+.4*vn(w*9.))*step(r.x,.22);c=mix(c,vec3(.05,.12,.04)*(.8+day),pl);}
  return c;}`;
  const srf=`int L=int(vM.x+.5);s.alb=vT.rgb;s.rough=vM.y/255.;s.metal=vM.z/255.;float dist=length(uCam-vP);
if(L<8){vec2 q=vUv/KS[L];vec4 k=texture(uKC,vec3(q,float(L)));vec3 nn=texture(uKN,vec3(q,float(L))).xyz;s.alb*=k.rgb*KN[L];s.rough=sat(s.rough*nn.z*1.25);vec3 t=vec3((nn.xy*2.-1.)*1.1,1.);s.N=bump(s.N,vP,q,normalize(t));
  float w=texture(uNoise,absXZ(vP)/64.).r-.5;s.alb*=1.+w*.35;}
else if(L==9){vec3 T=normalize(cross(vec3(0.,1.,0.),s.N));vec3 d=vec3(-dot(s.V,T),-s.V.y,dot(s.V,s.N));d=normalize(vec3(d.x,d.y,max(d.z,.05)));vec2 p=vUv;float fr=1.-smoothstep(.03,.05,abs(fract(p.x/2.125+.5)-.5)*2.125);
  vec3 in_=lounge(p,d,vM.y);s.emi=in_*vT.rgb*(.16+.10*sat(uSun.y*3.)+uOn*vec3(.060,.045,.027));s.alb=vec3(.012);s.rough=.03;s.spec=.07;s.metal=0.;if(fr>.5){s.alb=vec3(.10);s.emi=vec3(0.);s.rough=.4;}}
else s.alb*=1.+(texture(uNoise,vUv*.13).r-.5)*.12;
s.emi+=L==9?vec3(0.):s.alb*uSunE*(max(uSun.y,0.)*(.026*sat(-s.N.y)+.013*(1.-abs(s.N.y))));      // light thrown up from the sunny ground, under roofs and on walls in the shade
float g=vM.w;if(g>.5&&L!=9)s.emi+=vT.rgb*(g<120.5?g/120.*uOn:(g-120.)/120.)*9.;
#ifdef POOL
{vec2 q=(vP.xz-uLampB.xy)*uLampB.zw;if(uOn>.01&&q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.){float l=texture(uLamp,q).r;l*=l;s.emi+=s.alb*vec3(1.,.76,.48)*l*1.5*uOn*(.36+.64*sat(s.N.y))*exp(-max(vP.y-1.9,0.)*.16);}}
#endif
`;
  const make=(o={})=>{const {inst=false,pool=false,uni={},vobj='',vtx:vx='',srf:sx='',...r}=o;return lift(ctx.std({vhead:vhead(inst)+(o.vh||''),vobj,vtx:vtx(inst)+vx,fhead,srf:srf+sx,uniforms:{uKC:U.uKC,uKN:U.uKN,uLamp:U.uLamp,uLampB:U.uLampB,uOn:U.uOn,...uni},defines:pool?{POOL:1}:{},...r}),r.offset)};
  return{solid:make({pool:true}),plain:make(),two:make({double:true,pool:true}),inst:make({inst:true,pool:true}),make}}

// instanced copies: list of [X,Y,Z,heading,scale,colourA,colourB,colourC,(pitch),(roll)]
export function copies(ctx,geo,mat,list,ox,oz,{dyn=false}={}){const n=list.length,m=new THREE.InstancedMesh(geo,mat,max(1,n)),a=new Float32Array(max(1,n)*4),b=new Float32Array(max(1,n)*4),c=new Float32Array(max(1,n)*4),M=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(0,0,0,'YXZ'),v=new THREE.Vector3(),s=new THREE.Vector3();
  m.setOne=(k,o)=>{e.set(o[8]||0,-o[3],o[9]||0);q.setFromEuler(e);const S=o[4]??1;Array.isArray(S)?s.set(...S):s.setScalar(S);M.compose(v.set(o[0]-ox,o[1],o[2]-oz),q,s);m.setMatrixAt(k,M)};
  list.forEach((o,k)=>{m.setOne(k,o);const A=o[5]||[1,1,1],B=o[6]||A,C=o[7]||B;a.set([A[0],A[1],A[2],1],k*4);b.set([B[0],B[1],B[2],1],k*4);c.set([C[0],C[1],C[2],1],k*4)});
  const g=geo.clone();g.setAttribute('iA',new THREE.InstancedBufferAttribute(a,4));g.setAttribute('iB',new THREE.InstancedBufferAttribute(b,4));g.setAttribute('iC',new THREE.InstancedBufferAttribute(c,4));m.geometry=g;m.count=n;if(dyn)m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.computeBoundingSphere();return m}
