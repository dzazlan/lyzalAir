// Tools of the ISLES module: a builder for geometry made in code, instanced pools with level of detail in the vertex shader, and the two materials everything on the islands is made of.
import {LEAN,slim} from './lean.js';
import * as THREE from './lib/three.module.js';
export const TAU=Math.PI*2,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t,smooth=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
export const rng=s=>()=>(s=Math.imul(s^s>>>15,1|s),s^=s+Math.imul(s^s>>>7,61|s),((s^s>>>14)>>>0)/4294967296);
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
// layers of mats.webp (tools/isles/paint.py), with the size of one tile in metres
export const M={flat:0,thatch:1,deck:2,timber:3,plaster:4,corr:5,shingle:6,rock:7,concrete:8,bark:9,planks:10,canvas:11,glass:12,water:13};
const TILE=[2,2.2,1.9,1.15,3,2.4,2.6,2.6,3.2,1.2,1.7,.6,2,2];
// paint: where a face takes its colour from. 0 the face itself, 1 the wall colour of the instance, 2 its roof colour, 3 facade with windows (wall colour)
export class Geo{
  constructor(){this.p=[];this.n=[];this.u=[];this.t=[];this.m=[];this.i=[];this.T=new THREE.Matrix4();this.stack=[];this.set(M.flat,[.5,.5,.5])}
  set(layer,tint,{rough=.8,paint=0,glow=0,rot=0,k=1}={}){this.s={layer,tint,rough,paint,glow,rot,k:k/TILE[layer]};return this}
  at(x,y,z,ry,f,{rx=0,rz=0,sx=1,sy=1,sz=1}={}){this.stack.push(this.T.clone());this.T.multiply(new THREE.Matrix4().compose(V(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')),V(sx,sy,sz)));f(this);this.T=this.stack.pop();return this}
  vert(p,n,u,v,down=0,tint){const s=this.s,q=V(...p).applyMatrix4(this.T),m=V(...n).transformDirection(this.T),t=tint||s.tint;this.p.push(q.x,q.y,q.z);this.n.push(m.x,m.y,m.z);this.u.push(...(s.rot?[v*s.k,u*s.k]:[u*s.k,v*s.k]));for(const c of t)this.t.push(Math.sqrt(clamp(c))*255);this.t.push((down||this.top||0)*255);this.m.push(s.layer,s.rough*255,s.paint,s.glow*255);return this.p.length/3-1}
  tri(a,b,c){this.i.push(a,b,c)}
  // four corners counter-clockwise seen from outside; uv in metres along ab and bc unless given
  quad(a,b,c,d,o={}){const A=V(...a),B=V(...b),C=V(...c),D=V(...d);let n=o.n;if(!n){n=C.clone().sub(A).cross(D.clone().sub(B));if(n.lengthSq()<1e-12)return;n.normalize();n=[n.x,n.y,n.z]}const w=A.distanceTo(B),h=Math.max(B.distanceTo(C),A.distanceTo(D)),e=B.clone().sub(A).normalize(),k=o.uv||[0,0],du=D.clone().sub(A).dot(e),cu=C.clone().sub(A).dot(e);
    const i=[this.vert(a,o.na||n,k[0],k[1],o.da,o.ta),this.vert(b,o.nb||n,k[0]+w,k[1],o.db,o.tb),this.vert(c,o.nc||n,k[0]+cu,k[1]+h,o.dc,o.tc),this.vert(d,o.nd||n,k[0]+du,k[1]+h,o.dd,o.td)];this.i.push(i[0],i[1],i[2],i[0],i[2],i[3])}
  // box: centre of its foot x,y,z, size. faces: which of t b n s e w (north is -z)
  box(x,y,z,w,h,l,faces='tnsew',down=0){const a=x-w/2,b=x+w/2,c=z-l/2,d=z+l/2,e=y+h,f=faces,q=(...k)=>this.quad(...k);const D=down?{da:down,db:down}:{};
    if(f.includes('t'))q([a,e,d],[b,e,d],[b,e,c],[a,e,c],{uv:[a,-d]});if(f.includes('b'))q([a,y,c],[b,y,c],[b,y,d],[a,y,d],{uv:[a,c]});
    if(f.includes('s'))q([a,y,d],[b,y,d],[b,e,d],[a,e,d],{uv:[a,y],...D});if(f.includes('n'))q([b,y,c],[a,y,c],[a,e,c],[b,e,c],{uv:[-b,y],...D});if(f.includes('e'))q([b,y,d],[b,y,c],[b,e,c],[b,e,d],{uv:[-d,y],...D});if(f.includes('w'))q([a,y,c],[a,y,d],[a,e,d],[a,e,c],{uv:[c,y],...D});return this}
  // upright pipe or cone. down: its foot reaches to the bed
  cyl(x,y,z,r0,r1,h,seg=6,{down=0,cap=1,bot=0}={}){for(let i=0;i<seg;i++){const a=i/seg*TAU,b=(i+1)/seg*TAU,A=[Math.cos(a),Math.sin(a)],B=[Math.cos(b),Math.sin(b)],ny=(r0-r1)/Math.max(h,.01),n=c=>[c[0],ny,c[1]];
      this.quad([x+B[0]*r0,y,z+B[1]*r0],[x+A[0]*r0,y,z+A[1]*r0],[x+A[0]*r1,y+h,z+A[1]*r1],[x+B[0]*r1,y+h,z+B[1]*r1],{na:n(B),nb:n(A),nc:n(A),nd:n(B),uv:[i/seg*TAU*r0,0],da:down,db:down,n:n(A)});
      if(cap&&r1>.001){const o=this.vert([x,y+h,z],[0,1,0],0,0),p=this.vert([x+A[0]*r1,y+h,z+A[1]*r1],[0,1,0],A[0]*r1,A[1]*r1),q=this.vert([x+B[0]*r1,y+h,z+B[1]*r1],[0,1,0],B[0]*r1,B[1]*r1);this.tri(o,q,p)}
      if(bot){const o=this.vert([x,y,z],[0,-1,0],0,0),p=this.vert([x+A[0]*r0,y,z+A[1]*r0],[0,-1,0],A[0]*r0,A[1]*r0),q=this.vert([x+B[0]*r0,y,z+B[1]*r0],[0,-1,0],B[0]*r0,B[1]*r0);this.tri(o,p,q)}}return this}
  // a straight bar between two points
  bar(a,b,r=.04,seg=4){const A=V(...a),B=V(...b),d=B.clone().sub(A),l=d.length();if(l<1e-3)return this;d.divideScalar(l);const u=Math.abs(d.y)>.9?V(1,0,0):V(0,1,0),s=u.clone().cross(d).normalize(),t=d.clone().cross(s),P=(c,k)=>{const q=(k+.5)/seg*TAU;return [c.x+(s.x*Math.cos(q)+t.x*Math.sin(q))*r,c.y+(s.y*Math.cos(q)+t.y*Math.sin(q))*r,c.z+(s.z*Math.cos(q)+t.z*Math.sin(q))*r]};for(let k=0;k<seg;k++)this.quad(P(A,k),P(A,k+1),P(B,k+1),P(B,k));return this}
  // rows of points (all rows as long) as a smooth surface. closed: last point of a row meets the first. flip turns it over
  sheet(rows,{closed=false,flip=false,uv=null,tint=null,flat=false,out=null}={}){const R=rows.length,C=rows[0].length,P=(r,c)=>V(...rows[r][(c+C)%C]),id=[];let cum=[0];
    if(flat){for(let r=0;r<R-1;r++)for(let c=0;c<(closed?C:C-1);c++){const q=[rows[r][c],rows[r][(c+1)%C],rows[r+1][(c+1)%C],rows[r+1][c]];flip?this.quad(q[1],q[0],q[3],q[2]):this.quad(...q)}return this}
    for(let r=1;r<R;r++){let m=0;for(let c=0;c<C;c++)m=Math.max(m,P(r,c).distanceTo(P(r-1,c)));cum.push(cum[r-1]+m)}
    for(let r=0;r<R;r++){id.push([]);let u=0;const last=closed?C:C-1;for(let c=0;c<=last;c++){const c0=closed?c-1:Math.max(0,c-1),c1=closed?c+1:Math.min(C-1,c+1);let a=P(r,c1).sub(P(r,c0)),b=P(Math.min(R-1,r+1),c).sub(P(Math.max(0,r-1),c));if(a.lengthSq()<1e-9)a=P(r?r-1:r+1,c1).sub(P(r?r-1:r+1,c0));if(b.lengthSq()<1e-9)b=V(0,1,0);const n=a.cross(b).normalize();if(out){const q=P(r,c).sub(V(...out));q.y*=.5;if(n.dot(q)<0)n.negate()}else if(flip)n.negate();if(c)u+=P(r,c).distanceTo(P(r,c-1));const w=uv?uv(r,c):[u,cum[r]];id[r].push(this.vert([P(r,c).x,P(r,c).y,P(r,c).z],[n.x,n.y,n.z],w[0],w[1],0,tint?tint(r,c):undefined))}}
    for(let r=0;r<R-1;r++)for(let c=0;c<id[r].length-1;c++){const a=id[r][c],b=id[r][c+1],d=id[r+1][c],e=id[r+1][c+1];flip?this.i.push(a,e,b,a,d,e):this.i.push(a,b,e,a,e,d)}return this}
  get tris(){return this.i.length/3}
  // turns faces round that look away from their normals (backs are not drawn)
  wind(){const P=this.p,N=this.n,I=this.i;for(let t=0;t<I.length;t+=3){const a=I[t]*3,b=I[t+1]*3,c=I[t+2]*3,ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2];if((uy*vz-uz*vy)*(N[a]+N[b]+N[c])+(uz*vx-ux*vz)*(N[a+1]+N[b+1]+N[c+1])+(ux*vy-uy*vx)*(N[a+2]+N[b+2]+N[c+2])<0){const q=I[t+1];I[t+1]=I[t+2];I[t+2]=q}}}
  build(){this.wind();const g=new THREE.BufferGeometry(),A=(k,a,n,T,norm)=>g.setAttribute(k,new THREE.BufferAttribute(new T(a),n,norm));A('position',this.p,3,Float32Array);const n8=[];for(let i=0;i<this.n.length;i+=3)n8.push(this.n[i]*127,this.n[i+1]*127,this.n[i+2]*127,0);A('normal',n8,4,Int8Array,true);A('uv',this.u,2,Float32Array);A('aT',this.t,4,Uint8Array,true);A('aM',this.m,4,Uint8Array,false);g.setIndex(this.p.length/3>65535?new THREE.BufferAttribute(new Uint32Array(this.i),1):new THREE.BufferAttribute(new Uint16Array(this.i),1));return g}
}

// ---------- instances. every instance lies in a 10 km tile; the tile's corner relative to the floating origin comes from uTl, so buffers never have to be moved
export const SLOTS=40;
export const INST=/*glsl*/`uniform vec4 uTl[${SLOTS}];uniform vec4 uR;uniform float uIsNight;varying float vF;
// how much of this level of detail is there at distance d: comes in over uR.xy, goes out over uR.zw. mirror and shadow pictures take what they are given
float lod(vec3 b,float k){float d=length(vec3(b.xz-uCam.xz,abs(uCam.y)-min(8.,abs(uCam.y))))/k;if(uPass==1)return 1.;return min(uR.y>0.?smoothstep(uR.x,uR.y,d):1.,1.-smoothstep(uR.z,uR.w,d));}
float lod(vec3 b){return lod(b,1.);}
float sag(vec2 p){p-=uCam.xz;return dot(p,p)/12742000.;}   // the sea falls away with distance, what stands on it goes with it
`;
export const FADE=/*glsl*/`if(uPass==0&&vF<.999&&vF<=ign(gl_FragCoord.xy))discard;`;
export class Pool{   // one mesh, drawn as often as its list is long. stride in floats: names of the 4-float parts
  constructor(ctx,geo,mat,cap,{parts=['iP','iQ'],layers=[0],range=[0,0,1e6,1e6+1],order=0,parent=ctx.scene,split=false,sharp=false}={}){this.g0=geo;const g=this.g=new THREE.InstancedBufferGeometry();g.index=geo.index;for(const k in geo.attributes)g.setAttribute(k,geo.attributes[k]);
    this.S=parts.length*4;this.cap=0;this.parts=parts;this.n=0;this.tris=(geo.index?geo.index.count:geo.attributes.position.count)/3;this.grow(cap);g.instanceCount=0;
    this.m=new THREE.Mesh(g,mat);this.m.frustumCulled=false;this.m.matrixAutoUpdate=false;this.m.visible=false;this.m.renderOrder=order;this.m.layers.disableAll();for(const l of layers)this.m.layers.enable(l);
    this.range=new THREE.Vector4(...range);this.n0=0;this.m.onBeforeRender=(_r,_s,cam)=>{if(split)this.g.instanceCount=cam.isOrthographicCamera&&cam.right<100?this.n0:this.n;else if(sharp)this.g.instanceCount=cam.isOrthographicCamera&&cam.right>100?0:this.n;const u=this.m.material.uniforms;if(u.uR){u.uR.value=this.range;this.m.material.uniformsNeedUpdate=true}};parent.add(this.m)}
  grow(n){n=Math.max(n,Math.ceil(this.cap*1.5));const a=new Float32Array(n*this.S);if(this.a)a.set(this.a.subarray(0,this.n*this.S));this.a=a;this.cap=n;this.b?.dispose?.();const b=this.b=new THREE.InstancedInterleavedBuffer(a,this.S,1);b.setUsage(THREE.DynamicDrawUsage);this.parts.forEach((k,i)=>this.g.setAttribute(k,new THREE.InterleavedBufferAttribute(b,4,i*4)));if(this.m){this.g.dispose()}}
  // split: the first n0 are for the sharp shadow map; sharp: no shade in the wide one at all
  begin(){this.n=0;this.n0=0}
  // for split pools: swaps the last one in among the first n0
  front(){const S=this.S,a=this.a,p=this.n0*S,q=(this.n-1)*S;if(p!==q)for(let k=0;k<S;k++){const t=a[p+k];a[p+k]=a[q+k];a[q+k]=t}this.n0++}
  add(src,from,count){if(!count)return;if(this.n+count>this.cap)this.grow(this.n+count+64);this.a.set(src.subarray(from*this.S,(from+count)*this.S),this.n*this.S);this.n+=count}
  one(src,i){if(this.n>=this.cap)this.grow(this.n+64);const S=this.S,a=this.a;let o=this.n*S,q=i*S;for(let k=0;k<S;k++)a[o++]=src[q++];this.n++}
  put(...v){if(this.n>=this.cap)this.grow(this.n+64);this.a.set(v,this.n*this.S);this.n++}
  end(){this.g.instanceCount=this.n;this.m.visible=this.n>0;if(this.n){this.b.clearUpdateRanges();this.b.addUpdateRange(0,this.n*this.S);this.b.needsUpdate=true}return this.n*this.tris}
}

// ---------- pictures as layers of one texture: a strip of squares, one below the other
export async function layers(ctx,path,n,srgb){const b=await createImageBitmap(await ctx.blob(path),{colorSpaceConversion:'none',premultiplyAlpha:'none'}),w=!srgb&&LEAN.coarse?b.width/2:b.width,c=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(w,w*n):Object.assign(document.createElement('canvas'),{width:w,height:w*n}),x=c.getContext('2d',{willReadFrequently:true});if(w===b.width)x.drawImage(b,0,0);else for(let i=0;i<n;i++)x.drawImage(b,0,i*b.width,b.width,b.width,0,i*w,w,w);b.close?.();
  const t=new THREE.DataArrayTexture(new Uint8Array(x.getImageData(0,0,w,w*n).data.buffer),w,w,n);t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=Math.min(8,ctx.renderer.capabilities.getMaxAnisotropy());t.needsUpdate=true;c.width=c.height=0;return slim(t)}

// ---------- the solid material. inst: 'build' = parts iP (x,z,y,slot) iQ (yaw,sx,sy,sz) iC (wall colour, roof colour, seed, metres from the origin of the model down to the bed); 'none' = plain mesh with the same vertex attributes
export const unpack=/*glsl*/`vec3 unpk(float c){return vec3(floor(c/65536.),mod(floor(c/256.),256.),mod(c,256.))/255.;}`;
import {DECK,ID} from './isles-data.js';
// the wood of the deck: four times its number stands on top of the kind of roof in iC.z
export const DECKS=`vec3 decks(float z,vec3 own){int d=int(z*.25);${DECK.map((c,i)=>i?`if(d==${i})return vec3(${c.map(v=>v.toFixed(3)).join()});`:'').join('')}return own;}`;
export const PARTS=['iP','iQ','iC','iR'];
export const packRGB=(r,g,b)=>Math.round(Math.sqrt(clamp(r))*255)*65536+Math.round(Math.sqrt(clamp(g))*255)*256+Math.round(Math.sqrt(clamp(b))*255);
export function solid(ctx,S,{inst='build',vtx='',vhead='',srf='',double=false,offset=0}={}){
  return ctx.std({rough:.8,double,offset,uniforms:{uTl:S.uTl,uR:{value:new THREE.Vector4(0,0,1e6,1e6+1)},uIsNight:S.uIsNight,uMats:S.uMats,uMatN:S.uMatN,uBoat:S.uBoat},
    vhead:INST+unpack+DECKS+`attribute vec4 aT,aM;varying vec4 vT,vM;varying vec3 vL;flat varying float vS;\n`+(inst==='none'?'':'attribute vec4 iP,iQ,iC,iR;\n')+vhead,
    vobj:`vT=vec4(aT.rgb*aT.rgb,1.);vM=aM;vF=1.;vS=0.;vL=position;`,
    vtx:(inst==='none'?'':`{vec2 o=uTl[int(mod(iP.w+.5,64.))].xy;vec3 b=vec3(iP.x+o.x,iP.z,iP.y+o.y);vF=lod(b);vS=iC.z;
      vec3 q=p*iQ.yzw;if(aT.a>.5)q.y=-iC.w;else if(aT.a>.2)q.y=3.1*iQ.z+p.y-3.1;vL=q;   // feet of posts reach the bed, things on a roof ride on the top floor
      float id=floor((iP.w+.5)/64.);if(id>29.5&&id<33.5||id>${ID.kayak-.5}&&id<${ID['paddle board']+.5}||id>${ID.ferry-.5}&&id<${ID['safari plain']+.5}){float a=uTime*1.15+vS*60.+iP.x,s=(.03+.10*uSea.x)*sat(9./iR.y+.3)*min(1.,900./(iR.y*iR.y));q.y+=sin(a)*s*1.4+q.z*sin(a*.83+1.)*s*.10+q.x*sin(a*1.27)*s*.35;q.x+=q.y*sin(a*1.27)*s*-.3;}
      if(aM.z>.5&&aM.z<4.){vec3 k=unpk(aM.z>1.5&&aM.z<2.5?iC.y:iC.x);vT.rgb=k*k;if(aM.z<1.5&&aM.x>9.5&&aM.x<10.5){if(k.g>.69){vM.x=4.;vM.y=205.;}else{vM.x=3.;vUv*=2.4;}}}   // white walls are smooth, wooden ones are made of boards
      if(aM.z>5.5&&aM.z<6.5)vT.rgb=decks(iC.z,vT.rgb);
      if(aM.z>2.5&&aM.z<3.5)vUv=abs(normal.y)>.5?q.xz:abs(normal.x)>.5?vec2(q.z,q.y):vec2(q.x,q.y);
      float cy=cos(iQ.x),sy=sin(iQ.x);w=b+vec3(q.x*cy-q.z*sy,q.y,q.x*sy+q.z*cy);n/=iQ.yzw;n=normalize(vec3(n.x*cy-n.z*sy,n.y,n.x*sy+n.z*cy));w.y-=sag(b.xz);if(vF<=0.)w=vec3(0.);}`)+(inst==='none'?'w.y-=sag((modelMatrix*vec4(w,1.)).xz);':'')+vtx,
    fhead:`uniform sampler2DArray uMats,uMatN,uBoat;uniform float uIsNight;varying vec4 vT,vM;varying vec3 vL;varying float vF;flat varying float vS;`,
    srf:`${FADE}
     {float L=floor(vM.x+.5),R=vM.y/255.,pt=floor(vM.z+.5),gl=vM.w/255.;vec3 a=vT.rgb;vec3 warm=vec3(1.,.62,.28);
      if(L<11.5){vec3 g=dFdx(vP),h=dFdy(vP);vec3 m=texture(uMats,vec3(vUv,L)).rgb,k=texture(uMatN,vec3(vUv,L)).rgb;vec2 t=(k.xy*2.-1.);s.N=bump(s.N,vP,vUv,vec3(t*(L==3.?.6:1.15),sqrt(max(.05,1.-dot(t,t)))));a*=m*2.;R=sat(R*(.75+k.z*.5));
        if(pt==3.){   // a facade: rows of windows, 3.1 m from floor to floor
          vec2 q=vUv/vec2(3.4,3.1),f=fract(q),i=floor(q);float fw=max(fwidth(q.x),fwidth(q.y));float wi=smoothstep(.29-fw,.29+fw,f.x)*smoothstep(.71+fw,.71-fw,f.x)*smoothstep(.32-fw,.32+fw,f.y)*smoothstep(.76+fw,.76-fw,f.y)*step(abs(s.N.y),.5)*step(.12,hash12(i+vS*11.));wi=mix(wi,.15,smoothstep(.25,.7,fw));float r=hash12(i+vS*37.);
          a=mix(a,vec3(.035,.045,.05)*(1.+r),wi);R=mix(R,.12,wi);s.spec=mix(.04,.09,wi);s.emi+=warm*wi*uIsNight*step(.55,r)*(.5+r)*1.1;}
      }else if(L<12.5){R=.06;s.spec=.09;float r=hash11(vS*91.7+3.),dc=length(vP-uCam),near=uPass==0?smoothstep(150.,80.,dc)*step(.01,gl):0.;vec3 room=vec3(.6+.4*sat(1.-abs(vL.y-1.4)*.5));
        // from near one looks into the room: the ray goes on behind the glass until it meets floor, ceiling, a wall or the bed
        if(near>0.){vec3 d=(vP-uCam)/dc,T=normalize(vec3(vN.z,0.,-vN.x)+1e-5);float q=vL.x+vL.z,sg=dFdx(q)*dot(dFdx(vP),T)+dFdy(q)*dot(dFdy(vP),T)<0.?-1.:1.,W=7.4,D=4.6,H=2.6,x=mod(q*sg+W*.5,W)-W*.5,y=max(vL.y>3.?vL.y-3.15:vL.y,.02),dn=max(-dot(d,normalize(vN)),.04),dx=dot(d,T),dy=d.y+1e-5;y=min(y,H-.02);
          float tb=D/dn,ty=dy<0.?-y/dy:(H-y)/dy,tx=((dx<0.?-1.:1.)*W*.5-x)/(abs(dx)<1e-4?1e-4:dx),t=min(tb,min(ty,tx));vec3 h=vec3(x+dx*t,y+dy*t,dn*t),c;
          if(t==tb){c=vec3(.56,.50,.42);if(abs(h.x)<1.35&&h.y<1.3)c=vec3(.20,.125,.075)*(1.+.25*step(.5,fract(h.x*3.)));else if(abs(abs(h.x)-2.4)<.42&&abs(h.y-1.55)<.32)c=mix(vec3(.12,.32,.38),vec3(.60,.42,.24),hash11(vS*17.+sign(h.x)));}
          else if(t==ty)c=dy<0.?vec3(.27,.18,.115)*(.85+.3*hash11(floor(h.x*6.))):vec3(.36,.27,.19)*(.7+.3*step(.12,fract(h.x*1.4)));else c=vec3(.52,.47,.40);
          float b=2.35/dn;vec2 g=vec2(x+dx*b,y+dy*b);if(b<t&&abs(g.x)<1.05&&g.y<.62){c=g.y>.42?vec3(.70,.68,.64):vec3(.24,.16,.10);h=vec3(g,2.35);t=b;}
          b=(.62-y)/dy;vec3 e=vec3(x+dx*b,.62,dn*b);if(dy<0.&&b>0.&&b<t&&abs(e.x)<1.05&&e.z>2.35){c=e.z<3.1?mix(vec3(.10,.30,.34),vec3(.55,.25,.15),step(.5,r)):e.z>4.&&abs(abs(e.x)-.5)<.36?vec3(.80):vec3(.72,.70,.66);h=e;}
          float lamp=1./(.35+dot(h-vec3(1.6,1.1,4.1),h-vec3(1.6,1.1,4.1)))+1./(.35+dot(h-vec3(-1.6,1.1,4.1),h-vec3(-1.6,1.1,4.1)));
          a=mix(a,c*(.12+.50*exp(-h.z*.42)),near);s.spec=mix(.09,.045,near);room=mix(room,c*(.7+1.5*lamp),near);}
        s.emi+=warm*uIsNight*step(.01,gl)*(.35+.65*gl)*(r>.3?1.5:.06)*room;}
      else if(L>13.5){vec4 b=texture(uBoat,vec3(vUv,L-14.));if(b.a<.3&&uPass==0)discard;a*=b.rgb;   // the boats that bring a picture of their own (boats.webp). its fourth channel: holes, glass, all the rest
        if(b.a<.68){R=.07;s.spec=.09;s.emi+=warm*uIsNight*.35*step(.35,hash11(vS*91.7+3.));}}
      else{R=.04;s.spec=.03;vec2 k=(texture(uNoise,vP.xz*.21+uTime*.03).rb+texture(uNoise,vP.zx*.33-uTime*.04).br-1.)*.09;s.N=normalize(s.N+vec3(k.x,0.,k.y));s.emi+=vec3(.05,.55,.6)*uIsNight*.35;}
      if(gl>0.&&L<11.5)s.emi+=warm*uIsNight*gl*6.;
      // light that lamps throw: on walks one every 11.4 m (six turns of the plank picture), on terraces from the rooms behind
      if(pt==5.){float d=abs(fract(vUv.y/6.+.5)-.5)*11.4;s.emi+=a*warm*uIsNight*.8*pow(1.+.30*d*d,-1.7);}
      if(pt==6.)s.emi+=a*warm*uIsNight*step(.3,hash11(vS*91.7+3.))*.7*exp(-max(0.,-vL.z-1.6)*.55)*step(vL.z,-1.);
      s.alb=a;s.rough=R;s.ao*=1.-.82*sat(-s.N.y);s.trans=vec3(0.);if(L==11.)s.trans=a*.5;${srf}}`})}
