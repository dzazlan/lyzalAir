// Wakes: whatever moves on the water leaves a track of points. The tracks are drawn from above into a small picture round the camera (slope of the waves, foam, calmed water) which the sea shader reads,
// and beyond that picture as ribbons of foam on the sea, so that boats are seen by their wakes from a thousand metres up.
import * as THREE from './lib/three.module.js';
const NT=48,NP=56,LIFE=26,NS=40;   // tracks, points in each, seconds they last, splashes at a time

const HEAD=`attribute vec4 iA,iB,iC,iD;uniform float uNow;varying vec4 vW;varying vec4 vT;varying vec2 vDir;
// a stretch of track: from A (older) to B. iA,iB: x,z,time it was made,width. iC: directions there. iD: speed at A and B, metres along the track, seed
float place(out vec2 p){float ta=uNow-iA.z,tb=uNow-iB.z,s=position.x,y=position.y*2.-1.;float age=mix(ta,tb,s),v=mix(iD.x,iD.y,s),w=mix(iA.w,iB.w,s);vec2 d=normalize(mix(iC.xy,iC.zw,s)+1e-5);
  float hw=HALFW;p=mix(iA.xy,iB.xy,s)+vec2(-d.y,d.x)*y*hw;vW=vec4(age,y*hw,v,w);vT=vec4(iD.z+(iD.w)*0.,v*age,0.,iD.w);vDir=d;return ta>${LIFE}.||iA.w<=0.?0.:1.;}
`;
// how much foam lies there: the churned middle, and the two edges where the bow wave breaks
const FOAMF=`float wakeFoam(float age,float y,float v,float w){float a=abs(y),f=smoothstep(.6,3.8,v),c=w*(.56+.10*sqrt(age))+.05*age;
  float m=exp(-pow(a/c,4.))*(exp(-age*.19)*1.15+.3*exp(-age*1.2)+.16*exp(-age*.07)),e=w*.55+min(v,9.)*.085*age+.12*age;m+=1.*exp(-pow((a-e)/(.20+.06*age),2.))*exp(-age*.32)*smoothstep(2.,8.,v);
  return m*f*smoothstep(${LIFE}.,${LIFE-7}.,age)*(.55+.45*smoothstep(4.,16.,v));}
`;
export function wakes(ctx){
  const cap=NT*NP,A=['iA','iB','iC','iD'],arr={},at={},quad=new THREE.InstancedBufferGeometry();
  quad.setAttribute('position',new THREE.BufferAttribute(new Float32Array([0,0,0,1,0,0,1,1,0,0,1,0]),3));quad.setIndex([0,1,2,0,2,3]);quad.instanceCount=0;quad.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e9);
  for(const k of A){arr[k]=new Float32Array(cap*4);at[k]=new THREE.InstancedBufferAttribute(arr[k],4).setUsage(THREE.DynamicDrawUsage);quad.setAttribute(k,at[k])}
  const tracks=Array.from({length:NT},(_,n)=>({n,on:false,seen:-99,next:0,X:0,Z:0,x:0,z:0,dx:0,dz:-1,t:0,v:0,w:1,id:null,s:0})),base={X:ctx.org.X,Z:ctx.org.Z};let used=0,ids=0;
  ctx.on('org',()=>{const ox=ctx.org.X-base.X,oz=ctx.org.Z-base.Z;base.X=ctx.org.X;base.Z=ctx.org.Z;for(let i=0;i<cap;i++){arr.iA[i*4]-=ox;arr.iA[i*4+1]-=oz;arr.iB[i*4]-=ox;arr.iB[i*4+1]-=oz}for(const t of tracks){t.x-=ox;t.z-=oz}dirty=true;
    for(let i=0;i<NS;i++){sa[i*4]-=ox;sa[i*4+1]-=oz}sA.needsUpdate=true});
  const put=(i,k,a,b,c,d)=>{const q=arr[k],o=i*4;q[o]=a;q[o+1]=b;q[o+2]=c;q[o+3]=d};let dirty=false;
  // called every frame by everything that moves on the water. id is optional: without it the nearest track that fits is carried on
  const wake=o=>{const now=ctx.time;let t=null;if(o.id!==undefined)t=tracks.find(q=>q.on&&q.id===o.id);else{let best=1e9;for(const q of tracks){if(!q.on||q.id!==null||q.seen===now)continue;const d=Math.hypot(q.X-o.X,q.Z-o.Z);if(d<6+o.spd*.25&&d<best){best=d;t=q}}}
    if(!t){for(const q of tracks)if(!t||q.seen<t.seen)t=q;if(now-t.seen<1&&t.on)return;t.on=true;t.id=o.id??null;t.v=0;t.w=0;t.x=o.X-base.X;t.z=o.Z-base.Z;t.t=now;t.dx=Math.sin(o.hdg);t.dz=-Math.cos(o.hdg);t.s=0;t.next=0;for(let k=0;k<NP;k++)arr.iA[(t.n*NP+k)*4+3]=0;used=Math.max(used,t.n+1);t.seed=(ids++*.618)%1}
    if(now-t.seen>1.2){t.x=o.X-base.X;t.z=o.Z-base.Z;t.t=now;t.w=0}
    t.seen=now;t.X=o.X;t.Z=o.Z;const x=o.X-base.X,z=o.Z-base.Z,l=Math.hypot(x-t.x,z-t.z);let dx=Math.sin(o.hdg),dz=-Math.cos(o.hdg);if(l>.4){dx=(x-t.x)/l;dz=(z-t.z)/l}
    const i=t.n*NP+t.next;put(i,'iA',t.x,t.z,t.t,Math.max(t.w,.01));put(i,'iB',x,z,now,o.width);put(i,'iC',t.dx,t.dz,dx,dz);put(i,'iD',t.v,o.spd,t.s,t.seed);dirty=true;
    // a new point every half second or so: ${LIFE} seconds have to fit into NP points
    if(now-t.t>LIFE/NP*1.04&&l>.3||Math.abs(dx*t.dx+dz*t.dz)<.985&&l>1.5&&now-t.t>.2){t.x=x;t.z=z;t.t=now;t.dx=dx;t.dz=dz;t.v=o.spd;t.w=o.width;t.s+=l;t.next=(t.next+1)%NP}};
  // ---------- splashes and rings: x,z,time,strength | kind 0 splash, 1 ruffled by the propellers
  const sg=new THREE.InstancedBufferGeometry();sg.setAttribute('position',quad.getAttribute('position'));sg.setIndex([0,1,2,0,2,3]);sg.boundingSphere=quad.boundingSphere;sg.instanceCount=NS;
  const sa=new Float32Array(NS*4),sb=new Float32Array(NS*4),sA=new THREE.InstancedBufferAttribute(sa,4),sB=new THREE.InstancedBufferAttribute(sb,4);sg.setAttribute('iA',sA);sg.setAttribute('iB',sB);let sn=0;
  const splash=(X,Z,k,kind=0,dir=0)=>{const i=kind?NS-1:sn=(sn+1)%(NS-1);sa.set([X-base.X,Z-base.Z,ctx.time,k],i*4);sb.set([kind,Math.random(),Math.sin(dir),-Math.cos(dir)],i*4);sA.needsUpdate=sB.needsUpdate=true;live=ctx.time+14};let live=-1;
  // ---------- the picture round the camera
  const win=new THREE.Vector4(),blend={transparent:true,side:THREE.DoubleSide,depthTest:false,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.OneFactor,blendDstAlpha:THREE.OneFactor};
  const U={uNow:{value:0},uW:{value:win}};
  const map=new THREE.ShaderMaterial({...blend,uniforms:U,vertexShader:HEAD.replace('HALFW','w*.8+1.+min(v*age*.37,46.)')+'uniform vec4 uW;void main(){vec2 p;float k=place(p);gl_Position=vec4((p-uW.xy)*uW.z*2.,0.,k>0.?1.:0.);}',
    fragmentShader:`varying vec4 vW,vT;varying vec2 vDir;uniform vec4 uW;${FOAMF}
void main(){float age=max(vW.x,0.),y=vW.y,v=vW.z,w=vW.w,x=v*age+w*.8,a=abs(y);vec2 sl=vec2(0.);float tx=1./(uW.z*uW.w),fade=smoothstep(${LIFE}.,${LIFE-9}.,age);
  // the ship's waves: Lord Kelvin's pattern, both families, with what is shorter than the hull (or the picture's dots) left out
  float g=9.81,k0=g/max(v*v,.6),q=x*x-8.*y*y;vec2 n=vec2(-vDir.y,vDir.x)*(y<0.?-1.:1.);
  if(v>.8&&q>0.){float r=sqrt(q);for(int i=0;i<2;i++){float t=i==0?(x+r)/(4.*max(a,.02)):(x-r)/(4.*max(a,.02)),s2=1.+t*t,k=k0*s2;float cut=exp(-k*k*(w*w*.045+tx*tx*.35));if(cut<.01)continue;
    float ph=k0*(x+a*t)*sqrt(s2),am=.26*w*min(1.,v*.22)*cut/sqrt(1.+x*.10)*(i==0?exp(-.38*(t-.7)*(t-.7))*(.55+.45*sin(x*.31+a*1.1+vT.w*40.)*sin(x*.117-a*.6+vT.w*70.)):.55)*smoothstep(0.,.25,q/(x*x));vec2 dir=(-vDir+n*t)/sqrt(s2);sl+=dir*(am*min(k,3.)*cos(ph));}}
  // the edge of the V stands out by itself behind fast hulls
  float e=w*.55+min(v,9.)*.10*age+.2*age,u=(a-e)/(.35+.07*age+tx);sl+=n*(-u*exp(-u*u)*.95*exp(-age*.13)*smoothstep(1.2,6.,v));
  float f=wakeFoam(age,y,v,w);gl_FragColor=vec4(sl*fade,f,exp(-pow(a/(w*.6+.10*age),4.))*exp(-age*.13)*fade*smoothstep(.5,3.,v)*.9);}`});
  const spl=new THREE.ShaderMaterial({...blend,uniforms:U,vertexShader:`attribute vec4 iA,iB;uniform vec4 uW;uniform float uNow;varying vec2 vP;varying vec4 vS;varying vec3 vD;void main(){float a=uNow-iA.z,k=iA.w,L=iB.x>.5?.35:12.;vP=(position.xy*2.-1.)*(iB.x>.5?13.:6.+a*4.5+k*3.);vS=vec4(a,k,iB.x,iB.y);vD=vec3(iB.zw,uNow);vec2 p=iA.xy+vP;gl_Position=vec4((p-uW.xy)*uW.z*2.,0.,a<L&&k>0.?1.:0.);}`,
    fragmentShader:`varying vec2 vP;varying vec4 vS;varying vec3 vD;float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){float a=vS.x,k=vS.y,r=length(vP)+1e-3;vec2 d=vP/r;if(vS.z>.5){   // the wind of the propellers: ripples that run outwards, streaks of spray where it blows hardest
    float e=smoothstep(13.,4.,r)*k*(1.-smoothstep(.1,.35,a)),g=r*3.4-vD.z*13.+7.*n(vP*.55+vD.z*.6),an=atan(d.y,d.x)*7.;vec2 q=vP*2.6-d*vD.z*9.;vec2 s=(vec2(n(q),n(q+31.))-.5)*1.1+d*cos(g)*.42*smoothstep(1.,4.,r)*n(vP*.8-d*vD.z*4.+7.);
    float m=smoothstep(.55,.95,n(vec2(an,r*.55-vD.z*3.)))*smoothstep(.35,1.,k)*smoothstep(1.5,4.,r)*smoothstep(11.,5.,r);gl_FragColor=vec4(s*e,m*e*.5,-1.5*e);return;}
  float c=a*3.1+.6,u=(r-c)*2.6/(1.+.12*a);vec2 s=d*cos(u*2.2)*exp(-u*u*.35)*.35*min(k,1.5)*exp(-a*.35);s+=d*cos((r-c*.6)*5.)*exp(-sq2)*0.;
  float R=(.8+1.5*k)*(1.-exp(-a*2.5))+.18*a,f=exp(-pow(r/R*(.8+.5*n(vP*1.7+vS.w*50.)),4.))*min(1.2,.5+k)*exp(-a*.36);gl_FragColor=vec4(s,f*smoothstep(12.,8.,a),f*.8);}`.replace("s+=d*cos((r-c*.6)*5.)*exp(-sq2)*0.;",'')});
  const sc=new THREE.Scene(),cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1),m1=new THREE.Mesh(quad,map),m2=new THREE.Mesh(sg,spl);m1.frustumCulled=m2.frustumCulled=false;sc.add(m1,m2);let rt=null;
  // ---------- ribbons of foam further out
  const far=ctx.mat({uniforms:{uNow:U.uNow,uWkW:{value:new THREE.Vector4()}},transparent:true,side:THREE.DoubleSide,depthWrite:false,vs:HEAD.replace('HALFW','w*.9+.6+min(v,9.)*.11*age+.3*age')+'varying vec3 vP;void main(){vec2 p;float k=place(p);vP=vec3(p.x,.05,p.y);vec2 q=p-uCam.xz;float r=length(q);vec3 P=vP;P.y-=r*r/12742000.;P+=(uCam-P)*min(.02,1.5/max(r,1.));gl_Position=k>0.?projectionMatrix*viewMatrix*vec4(P,1.):vec4(0.,0.,0.,-1.);}',
    fs:`varying vec4 vW,vT;varying vec2 vDir;varying vec3 vP;uniform vec4 uWkW;${FOAMF}
void main(){float f=wakeFoam(max(vW.x,0.),vW.y,vW.z,vW.w);vec2 u=abs(vP.xz-uWkW.xy)*uWkW.z;f*=smoothstep(.44,.5,max(u.x,u.y));if(f<.01)discard;vec4 n=texture(uNoise,(vP.xz+uOrg)*(1100./8192.));f=sat(f*1.15-.35*n.g*(1.-f));
  vec3 c=vec3(.72,.78,.80)*(uSunE*max(uSun.y,0.)/PI*cloudShadow(vP)+ambient(vec3(0.,1.,0.)));gl_FragColor=vec4(haze(c,vP),f*.9);}`,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor});
  const ribbon=new THREE.Mesh(quad,far);ribbon.frustumCulled=false;ribbon.renderOrder=-6;ribbon.visible=false;ctx.scene.add(ribbon);
  const black=new THREE.Color(0,0,0),tmpC=new THREE.Color();
  return{wake,splash,win:far.uniforms.uWkW.value,get tex(){return rt?.texture||null},tracks,
    // draws the picture; true when there is anything in it
    draw(){const R=ctx.renderer,n=ctx.q.tier>0?1024:512;U.uNow.value=ctx.time;if(!rt||rt.width!==n){rt?.dispose();rt=ctx.rt(n,n,{wrapS:THREE.ClampToEdgeWrapping,wrapT:THREE.ClampToEdgeWrapping,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter})}
      if(dirty){for(const k of A){at[k].clearUpdateRanges();at[k].addUpdateRange(0,used*NP*4);at[k].needsUpdate=true}dirty=false}let any=ctx.time<live;for(const t of tracks)if(t.on){if(ctx.time-t.seen>LIFE+1){t.on=false}else any=true}quad.instanceCount=used*NP;ribbon.visible=any&&used>0;
      const v=ctx.view,W=far.uniforms.uWkW.value;if(!any||v.Y>1400){W.set(0,0,0,0);if(any)W.set(1e7,0,1,0);return false}
      // how wide: in steps, or the foam would crawl. looks ahead of the camera, and keeps the aircraft in the picture
      const half=160*2**(Math.ceil(Math.log2(Math.max(1,v.Y/100))*2)/2),t=2*half/n,ac=ctx.ac;let cx=v.X,cz=v.Z;const d=Math.hypot(ac.X-v.X,ac.Z-v.Z);if(d<half*1.2){cx=(v.X+ac.X*2)/3;cz=(v.Z+ac.Z*2)/3}
      cx=Math.round(cx/t)*t-ctx.org.X;cz=Math.round(cz/t)*t-ctx.org.Z;win.set(cx,cz,1/(2*half),n);W.set(cx,cz,1/(2*half),1);
      const ch=R.getClearColor(tmpC).getHex(),ca=R.getClearAlpha();R.setRenderTarget(rt);R.setClearColor(black,0);R.clear(true,false,false);const ac0=R.autoClear;R.autoClear=false;R.render(sc,cam);R.autoClear=ac0;R.setClearColor(ch,ca);return true}}}
