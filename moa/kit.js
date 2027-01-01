// Mesh builder and the materials shared by everything in the scene. Units are metres: x east, z south, y up.
import * as THREE from 'three';
export const U={night:{value:0},time:{value:0},noise:{value:null},pools:{value:[]},wet:{value:0}};
const POOLN=22;
for(let i=0;i<POOLN;i++)U.pools.value.push(new THREE.Vector3(0,0,-1));
// adds: world position, floodlight pools at night, and the given snippets
export function patch(m,o={}){
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,U,o.uniforms||{});
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;'+(o.vd||'')).replace('#include <begin_vertex>',`#include <begin_vertex>
      vec4 wp4=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      wp4=instanceMatrix*wp4;
      #endif
      vW=(modelMatrix*wp4).xyz;`+(o.vb||''));
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
      varying vec3 vW;uniform float night,time;uniform sampler2D noise;uniform vec3 pools[${POOLN}];
      float flood(vec3 p){float a=0.;for(int i=0;i<${POOLN};i++){vec3 q=pools[i];if(q.z>0.){vec2 d=(p.xz-q.xy)/q.z;a+=exp(-dot(d,d)*1.6);}}return min(a,1.25);}
      float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      `+(o.fd||'')).replace('#include <color_fragment>','#include <color_fragment>\nvec3 glow=vec3(0.);float rgh=-1.;\n'+(o.fb||''))
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nif(rgh>=0.)roughnessFactor=rgh;')
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+(o.fn||''))
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=glow+diffuseColor.rgb*vec3(1.,.9,.74)*flood(vW)*night*1.15;')};
  m.customProgramCacheKey=()=>o.key||'x';return m}

// building material. aF: kind, u metres, v metres, seed
export const bldMat=patch(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8}),{key:'bld',vd:'attribute vec4 aF;varying vec4 vF;',vb:'vF=aF;',fd:'varying vec4 vF;',fb:`
  int K=int(vF.x+.5);float u=vF.y,v=vF.z,sd=vF.w;float fw=max(fwidth(u),fwidth(v));
  if(K==1||K==5){ // rows of windows; 5: small city windows
    float bw=K==1?4.2:3.2,bh=K==1?3.9:3.15;vec2 c=vec2(u/bw,v/bh),id=floor(c),f=fract(c);vec2 a=K==1?vec2(.07,.30):vec2(.24,.32),b=K==1?vec2(.93,.80):vec2(.76,.80);
    vec2 e=vec2(fw/bw,fw/bh)*.7+.004;vec2 w=smoothstep(a-e,a+e,f)*(1.-smoothstep(b-e,b+e,f));float g=w.x*w.y*step(0.,v);
    float far=smoothstep(.35,1.1,fw/bw);g=mix(g,.38,far);float n=h21(id+sd*17.);
    vec3 gl=mix(vec3(.05,.10,.13),vec3(.13,.22,.27),n);diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.06*step(.94,f.y)),gl,g);rgh=mix(.85,.18,g*(1.-far));
    float on=step(K==1?.25:.56,h21(id+sd*7.3+3.));glow+=g*mix(on,.45,far)*night*mix(vec3(1.,.72,.38),vec3(.95,.93,.82),h21(vec2(sd,id.x)))*(K==1?.75:.55);
  }else if(K==2){ // curtain wall
    vec2 c=vec2(u/2.9,v/3.6),f=fract(c);vec2 e=vec2(fw/2.9,fw/3.6)*.7+.004;float l=max(1.-smoothstep(.035-e.x,.035+e.x,min(f.x,1.-f.x)),1.-smoothstep(.03-e.y,.03+e.y,min(f.y,1.-f.y)));l*=1.-smoothstep(.2,.9,fw);
    float n=h21(floor(c)+sd);diffuseColor.rgb=mix(mix(vec3(.05,.13,.16),vec3(.09,.20,.24),n),vec3(.78,.80,.80),l);rgh=mix(.10,.5,l);glow+=(1.-l)*night*vec3(1.,.80,.52)*(.45+.45*n);
  }else if(K==3){ // ribbed sheet
    float r=.5+.5*sin(u*6.2832/1.1);diffuseColor.rgb*=1.-.13*r*(1.-smoothstep(.25,.7,fw));diffuseColor.rgb*=.94+.10*texture2D(noise,vec2(u,v)*.011+sd).r;rgh=.5;
  }else if(K==4){glow+=vColor.rgb*mix(.25,2.2,night);}
  else if(K==6){glow+=vColor.rgb*.5*(.3+night);rgh=.3;}
  else if(K==7){rgh=.22;}
  else{diffuseColor.rgb*=.90+.16*texture2D(noise,vW.xz*.013+vW.y*.02).g;}
`});
const _a=new THREE.Vector3,_b=new THREE.Vector3,_n=new THREE.Vector3;
export const area=r=>{let a=0;for(let i=0,j=r.length-1;i<r.length;j=i++)a+=r[j][0]*r[i][1]-r[i][0]*r[j][1];return a/2};
export const pairs=a=>{const o=[];for(let i=0;i<a.length;i+=2)o.push([a[i],a[i+1]]);return o};
const col=new THREE.Color();export const hex=h=>{col.set(h);return[col.r,col.g,col.b]};
export class Kit{
  constructor(){this.p=[];this.n=[];this.c=[];this.f=[];this.i=[];this.home()}
  home(){this.T=null;return this}
  at(x,y,z,r=0){this.T=[x,y,z,Math.cos(r),Math.sin(r)];return this}  // r as rotation.y: model +z turns to (sin r, cos r)
  v(p,n,c,k,u,w,s){let[x,y,z]=p,[a,b,d]=n;const T=this.T;if(T){const X=x*T[3]+z*T[4],Z=-x*T[4]+z*T[3];x=X+T[0];y+=T[1];z=Z+T[2];const A=a*T[3]+d*T[4];d=-a*T[4]+d*T[3];a=A}
    this.p.push(x,y,z);this.n.push(a,b,d);this.c.push(c[0],c[1],c[2]);this.f.push(k,u,w,s);return this.p.length/3-1}
  quad(a,b,c,d,C,k=0,s=0,u0=0,v0=0){_a.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);_b.set(d[0]-a[0],d[1]-a[1],d[2]-a[2]);const U1=_a.length(),V1=_b.length();_n.crossVectors(_a,_b).normalize();const n=[_n.x,_n.y,_n.z];
    const i=this.v(a,n,C,k,u0,v0,s);this.v(b,n,C,k,u0+U1,v0,s);this.v(c,n,C,k,u0+U1,v0+V1,s);this.v(d,n,C,k,u0,v0+V1,s);this.i.push(i,i+1,i+2,i,i+2,i+3);return this}
  tri(a,b,c,C,k=0){_a.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);_b.set(c[0]-a[0],c[1]-a[1],c[2]-a[2]);_n.crossVectors(_a,_b).normalize();const n=[_n.x,_n.y,_n.z],i=this.v(a,n,C,k,0,0,0);this.v(b,n,C,k,0,0,0);this.v(c,n,C,k,0,0,0);this.i.push(i,i+1,i+2);return this}
  box(x0,y0,z0,x1,y1,z1,C,k=0,top=C,s=0){const q=(a,b,c,d,K=k,L=C)=>this.quad(a,b,c,d,L,K,s);
    q([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]);q([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0]);q([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1]);q([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]);
    q([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],k===4||k===7?k:0,top);if(y0>.3)q([x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],0);return this}
  // box from one point to another (plan), width w
  beam(ax,az,bx,bz,w,y0,y1,C,k=0,top=C){const T=this.T,l=Math.hypot(bx-ax,bz-az);this.at(ax,0,az,Math.atan2(bx-ax,bz-az));this.box(-w/2,y0,0,w/2,y1,l,C,k,top);this.T=T;return this}
  flat(ring,y,C,k=0,holes=[]){const V=r=>r.map(p=>new THREE.Vector2(p[0],p[1]));const O=V(ring),H=holes.map(V);if(THREE.ShapeUtils.isClockWise(O))O.reverse();for(const h of H)if(!THREE.ShapeUtils.isClockWise(h))h.reverse();
    const F=THREE.ShapeUtils.triangulateShape(O,H),A=[...O,...H.flat()],i=this.p.length/3;for(const p of A)this.v([p.x,y,p.y],[0,1,0],C,k,p.x,p.y,0);for(const f of F)this.i.push(i+f[0],i+f[2],i+f[1]);return this}
  wall(ring,y0,y1,C,k=0,s=0){const A=area(ring)>0?[...ring].reverse():ring;let u=0;for(let i=0;i<A.length;i++){const a=A[i],b=A[(i+1)%A.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.05)continue;this.quad([a[0],y0,a[1]],[b[0],y0,b[1]],[b[0],y1,b[1]],[a[0],y1,a[1]],C,k,s,u,0);u+=l}return this}
  prism(ring,y0,y1,C,k,R,s=0){this.wall(ring,y0,y1,C,k,s);return this.flat(ring,y1,R)}
  cyl(x,z,y0,y1,r0,r1,C,n=14,k=0,cap=true){const i=this.p.length/3,sl=(r0-r1)/(y1-y0||1);for(let j=0;j<=n;j++){const a=j/n*Math.PI*2,c=Math.cos(a),s=Math.sin(a);this.v([x+c*r0,y0,z+s*r0],[c,sl,s],C,k,j/n*6.28*r0,0,0);this.v([x+c*r1,y1,z+s*r1],[c,sl,s],C,k,j/n*6.28*r0,y1-y0,0)}
    for(let j=0;j<n;j++){const a=i+j*2;this.i.push(a,a+1,a+3,a,a+3,a+2)}if(cap&&r1>.01){const q=this.v([x,y1,z],[0,1,0],C,0,0,0,0);for(let j=0;j<=n;j++){const a=j/n*Math.PI*2;this.v([x+Math.cos(a)*r1,y1,z+Math.sin(a)*r1],[0,1,0],C,0,0,0,0)}for(let j=1;j<=n;j++)this.i.push(q,q+j+1,q+j)}return this}
  // wheel lying along x
  wheel(x,y,z,r,w,C=[.03,.03,.035]){const i=this.p.length/3,n=12;for(let j=0;j<=n;j++){const a=j/n*6.2832,c=Math.cos(a),s=Math.sin(a);this.v([x-w/2,y+s*r,z+c*r],[0,s,c],C,0,0,0,0);this.v([x+w/2,y+s*r,z+c*r],[0,s,c],C,0,0,0,0)}for(let j=0;j<n;j++){const a=i+j*2;this.i.push(a,a+1,a+3,a,a+3,a+2)}
    for(const e of[-1,1]){const q=this.v([x+e*w/2,y,z],[e,0,0],[.5,.5,.52],0,0,0,0);for(let j=0;j<=n;j++){const a=j/n*6.2832;this.v([x+e*w/2,y+Math.sin(a)*r,z+Math.cos(a)*r],[e,0,0],C,0,0,0,0)}for(let j=1;j<=n;j++)e>0?this.i.push(q,q+j+1,q+j):this.i.push(q,q+j,q+j+1)}return this}
  // skin over a grid of points G[i][j]
  skin(G,C,k=0,flip=false){const m=G.length,n=G[0].length,i0=this.p.length/3;for(let i=0;i<m;i++)for(let j=0;j<n;j++){const a=G[i][Math.max(0,j-1)],b=G[i][Math.min(n-1,j+1)],c=G[Math.max(0,i-1)][j],d=G[Math.min(m-1,i+1)][j];_a.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);_b.set(d[0]-c[0],d[1]-c[1],d[2]-c[2]);_n.crossVectors(_a,_b).normalize().multiplyScalar(flip?-1:1);this.v(G[i][j],[_n.x,_n.y,_n.z],C,k,G[i][j][2],G[i][j][0],0)}
    for(let i=0;i<m-1;i++)for(let j=0;j<n-1;j++){const a=i0+i*n+j,b=a+n;flip?this.i.push(a,b,a+1,a+1,b,b+1):this.i.push(a,a+1,b,a+1,b+1,b)}return this}
  geo(){const g=new THREE.BufferGeometry(),A=(n,a,s)=>g.setAttribute(n,new THREE.Float32BufferAttribute(a,s));A('position',this.p,3);A('normal',this.n,3);A('color',this.c,3);A('aF',this.f,4);g.setIndex(this.i);g.computeBoundingSphere();return g}
  mesh(cast=true){const m=new THREE.Mesh(this.geo(),bldMat);m.castShadow=cast;m.receiveShadow=true;m.renderOrder=20;return m}
}
// tileable cloud noise in three octaves
export function noiseTex(){const S=256,d=new Uint8Array(S*S*4);let sd=7;const R=()=>{sd=(sd*16807)%2147483647;return sd/2147483647};
  const layer=(f,o)=>{const L=[];let amp=1,tot=0;const out=new Float32Array(S*S);for(let k=0;k<o;k++){const n=f<<k,g=new Float32Array(n*n).map(R);for(let y=0;y<S;y++)for(let x=0;x<S;x++){const X=x/S*n,Y=y/S*n,x0=X|0,y0=Y|0,a=X-x0,b=Y-y0,s=a*a*(3-2*a),t=b*b*(3-2*b),v=(i,j)=>g[(j%n)*n+i%n];out[y*S+x]+=amp*((v(x0,y0)*(1-s)+v(x0+1,y0)*s)*(1-t)+(v(x0,y0+1)*(1-s)+v(x0+1,y0+1)*s)*t)}tot+=amp;amp*=.55}return out.map(v=>v/tot)};
  const a=layer(4,5),b=layer(8,5),c=layer(32,3);for(let i=0;i<S*S;i++){d[i*4]=a[i]*255;d[i*4+1]=b[i]*255;d[i*4+2]=c[i]*255;d[i*4+3]=255}
  const t=new THREE.DataTexture(d,S,S);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t}
