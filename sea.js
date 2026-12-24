// The sea and the ground of the islands. One fan-shaped mesh in front of the camera carries both; what it looks like is in sea-glsl.js, wakes are in sea-wake.js.
// Public: height(X,Z), normal(X,Z,out) of the water as it is seen (without ripples), exposure(X,Z,out) {wind,swell} 0..1, wake({X,Z,hdg,spd,width,id?}) every frame, splash(X,Z,strength), stats().
import * as THREE from './lib/three.module.js';
import * as G from './sea-glsl.js';import {wakes} from './sea-wake.js';
const B=8192,TAU=Math.PI*2,K0=TAU/B,NW=G.NW,clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),mod=(a,b)=>((a%b)+b)%b,sst=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)},angd=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const rng=s=>()=>(s=Math.imul(s^s>>>15,1|s),s^=s+Math.imul(s^s>>>7,61|s),((s^s>>>14)>>>0)/4294967296);
//             columns rings  ripples: picture, waves   caustics: picture, net   bed drawn from,to (m)   tables
const TIERS=[{col:112,ring:300,rip:256,nr:26,cau:256,net:96,bed:[70,120],caps:2,every:2},{col:144,ring:400,rip:256,nr:34,cau:256,net:128,bed:[110,190],caps:3,every:1},{col:176,ring:500,rip:256,nr:40,cau:512,net:160,bed:[170,290],caps:3,every:1},{col:224,ring:700,rip:512,nr:48,cau:512,net:200,bed:[220,380],caps:3,every:1}];
// the three sheets of short waves: lattice (a,b: the sheet repeats every 8192/sqrt(a²+b²) m, turned), waves per sheet from,to, spread round the wind, share of the slopes' variance
const SHEETS=[{a:61,b:23,n0:8,n1:58,spread:.62,share:.24},{a:-155,b:397,n0:7,n1:56,spread:.85,share:.34},{a:2211,b:-1533,n0:7,n1:56,spread:1.15,share:.24}];

export async function make(ctx){
  const R=ctx.renderer,U=ctx.U,r=rng(11),q=()=>ctx.q.tier;
  // ---------- long waves. each has its wavelength relative to the peak of the wind sea, its share of the energy, its angle to the wind; the last two are swell
  const REL=[1.55,1.12,.86,.66,.50,.38],SH=[.12,.30,.24,.16,.11,.07],ANG=[.10,-.24,.33,-.42,.58,-.12],SW=[[92,.58,-.10],[61,.42,.19]];
  const waves=Array.from({length:NW},(_,i)=>({i,swell:i>=6,kx:0,kz:0,k:1,w:0,ph:r()*TAU,amp:0,f:0,lam:0,dir:0,set:false}));
  const uWv={value:waves.map(()=>new THREE.Vector4())},uWa={value:waves.map(()=>new THREE.Vector4())},uGrp={value:new THREE.Vector4()};
  const aim={hsw:0,hss:0};
  const wt=[0,0],want=w=>{const U0=U.uWind.value,sp=Math.max(U0.z,1.2),dir=Math.atan2(U0.x,-U0.y),pk=clamp(2.1*sp,6.5,42);if(w.swell){const s=SW[w.i-6];wt[0]=s[0];wt[1]=U.uSea.value.z+s[2]}else{wt[0]=Math.max(3.4,pk*REL[w.i]);wt[1]=dir+ANG[w.i]}return wt};
  const stepWaves=dt=>{const hs=Math.max(U.uSea.value.x,.02),sp=U.uWind.value.z;aim.hsw=Math.min(hs*.9,.0125*Math.max(sp,.5)**1.85);aim.hss=Math.sqrt(Math.max(hs*hs-aim.hsw**2,0));
    for(const w of waves){const[l,d]=want(w),off=!w.set||Math.abs(angd(d,w.dir))>.16||Math.abs(l/w.lam-1)>.22;
      // a wave cannot turn: it dies down and another one comes up in the new direction
      w.f=clamp(w.f+(off?-dt:dt)/(2.5+w.i*.35),0,1);if(!w.set||(off&&w.f<=0)){const n=Math.round(B/l*Math.sin(d)),m=Math.round(-B/l*Math.cos(d));w.kx=n*K0;w.kz=m*K0;w.k=Math.hypot(w.kx,w.kz)||K0;w.w=Math.sqrt(9.81*w.k);w.lam=l;w.dir=d;if(!w.set)w.f=1;w.set=true}
      const h=w.swell?aim.hss:aim.hsw,s=w.swell?SW[w.i-6][1]:SH[w.i];w.amp=Math.min(h/4*Math.sqrt(2*s),.32/w.k)*w.f*w.f*(3-2*w.f);w.sharp=Math.min(.24,.5*w.k*w.amp*1.7);
      uWv.value[w.i].set(w.kx,w.kz,mod(w.ph-w.w*ctx.time,TAU),w.amp);uWa.value[w.i].set(w.k,w.sharp,w.swell?1:0,0)}
    uGrp.value.set(mod(-ctx.time*.11,TAU),mod(1.3-ctx.time*.083,TAU),0,0)};
  // ---------- how open each place is to wind and swell: worked out on the card from the chart, read back so that height() knows the same numbers
  const EN=128,EC=160,EW=EN*EC,uExpW={value:new THREE.Vector4(0,0,1/EW,0)},exT=new THREE.DataTexture(new Uint8Array(EN*EN*4).fill(200),EN,EN);exT.minFilter=exT.magFilter=THREE.LinearFilter;exT.needsUpdate=true;
  const exNow=exT.image.data,ex={X:0,Z:0,on:false,busy:false,from:new Float32Array(EN*EN*2),to:null,k:1,next:0,nx:0,nz:0},exRT=new THREE.WebGLRenderTarget(EN,EN,{depthBuffer:false}),uEx={uW:{value:new THREE.Vector4()}};
  const exM=ctx.mat({vs:ctx.passVS,vlib:false,fs:G.EXP_FS,uniforms:uEx,depthTest:false,depthWrite:false});
  const exSample=(X,Z,o)=>{const fx=clamp((X-ex.X)/EC+EN/2-.5,0,EN-1.001),fz=clamp((Z-ex.Z)/EC+EN/2-.5,0,EN-1.001),i=Math.floor(fx),j=Math.floor(fz),a=fx-i,b=fz-j,n=(j*EN+i)*4,A=(1-a)*(1-b)/255,Bb=a*(1-b)/255,C=(1-a)*b/255,D=a*b/255;o.wind=exNow[n]*A+exNow[n+4]*Bb+exNow[n+EN*4]*C+exNow[n+EN*4+4]*D;o.swell=exNow[n+1]*A+exNow[n+5]*Bb+exNow[n+EN*4+1]*C+exNow[n+EN*4+5]*D;return o};
  const exTake=(buf,X,Z,at)=>{const o={wind:0,swell:0};   // the new window: start from what the old one said there, move to the new numbers
    const from=new Float32Array(EN*EN*2);for(let j=0,k=0;j<EN;j++)for(let i=0;i<EN;i++,k+=2){exSample(X+(i+.5-EN/2)*EC,Z+(j+.5-EN/2)*EC,o);from[k]=o.wind*255;from[k+1]=o.swell*255}ex.from=from;ex.to=buf;ex.X=X;ex.Z=Z;ex.k=at};
  const stepExp=dt=>{const v=ctx.view;if(ex.got){exTake(...ex.got,0);ex.got=null}   // taken over here and not when it arrives: place and numbers have to change together, for height() as for the card
    if(!ex.busy&&(ctx.time>ex.next||Math.hypot(v.X-ex.X,v.Z-ex.Z)>EW*.2)){const X=Math.round(v.X/EC/8)*EC*8,Z=Math.round(v.Z/EC/8)*EC*8;uEx.uW.value.set(X-ctx.org.X,Z-ctx.org.Z,EW,0);ctx.pass(exM,exRT);const buf=new Uint8Array(EN*EN*4);
      if(!ex.on){R.readRenderTargetPixels(exRT,0,0,EN,EN,buf);exTake(buf,X,Z,1);ex.on=true}else{ex.busy=true;R.readRenderTargetPixelsAsync(exRT,0,0,EN,EN,buf).then(()=>{ex.got=[buf,X,Z]}).catch(()=>{}).finally(()=>ex.busy=false)}ex.next=ctx.time+6}
    if(ex.to){ex.k=Math.min(1,ex.k+dt/2.5);const k=ex.k,f=ex.from,t=ex.to;for(let i=0,n=EN*EN;i<n;i++){exNow[i*4]=f[i*2]+(t[i*4]-f[i*2])*k+.5;exNow[i*4+1]=f[i*2+1]+(t[i*4+1]-f[i*2+1])*k+.5}exT.needsUpdate=true;if(k>=1)ex.to=null}
    uExpW.value.set(ex.X-ctx.org.X,ex.Z-ctx.org.Z,1/EW,0)};
  const uHb={value:0};   // 1 near Male
  // ---------- the water in numbers: the same sum as seaWaves() in the shader
  const cA={},eA={wind:1,swell:1},calm=sd=>sst(0,1,clamp((-sd-1)/16,0,1));
  // the break at Raalhugandu: the same as spotW() and spot() in the shader
  const mid=(a,b)=>mod(a-b+4096,B)-4096,SA=[0,0],spot=(X,Z,sd)=>{const qx=mid(X,-1165),qz=mid(Z,2125);let ax=mid(X,-1960),az=mid(Z,2575);const k=clamp((ax*700-az*165)/517225,0,1);ax-=700*k;az+=165*k;
    let w=Math.max(sst(1,.72,Math.hypot(qx/230,qz/185)),.8*sst(105,60,Math.hypot(ax,az)));let d=-sd;if(w<=0||d<=0||d>101)return 0;w*=sst(101,86,d);const t=ctx.time,al=(qz-qx)*.85;d=Math.max(d+8*Math.sin(al*.021+1.3)+4*Math.sin(al*.057+t*.021),.5);
    const ph=2.2*Math.log(1+d/26)+t/9.5,n=Math.floor(ph),lam=(26+d)/2.2,x=(ph-n-.5)*lam,st=.62+.38*Math.sin(n*2.4+Math.sin(n*.7)*2),db=57+20*Math.sin(al*.028+n*2.1),bk=sst(db+6,db-6,d);
    const H=(.75+1.25*clamp(U.uSea.value.x*1.7,0,1))*st*w*(.22+.78*sst(175,db,d))*(.26+.74*Math.exp(-Math.max(db-d,0)/15))*sst(0,9,-sd),f=6.5+(2.1-6.5)*sst(db+45,db,d),q=x<0?f+(3-f)*bk:lam*.17,e=Math.exp(-x*x/(q*q));SA[0]=-2*x/(q*q)*H*e;return H*(e-.16)};
  const sum=(X,Z,g)=>{const c=ctx.chart.at(X,Z,cA);if(c.sd>=0)return 0;exSample(X,Z,eA);const x=mod(X,B),z=mod(Z,B),t=ctx.time,b=calm(c.sd),gr=1+.36*Math.sin((x*53+z*29)*K0+uGrp.value.x+1.7*Math.sin((x*11-z*17)*K0))*Math.sin((-x*22+z*61)*K0+uGrp.value.y+1.5*Math.sin((x*19+z*7)*K0));let h=0,sx=0,sz=0;
    for(const w of waves){const a=w.amp*(w.swell?eA.swell:eA.wind*gr)*(1-Math.exp(-c.depth*w.k*1.3))*b;if(a<1e-4)continue;const ph=w.kx*x+w.kz*z+w.ph-w.w*t,co=Math.cos(ph);h+=a*(co+w.sharp*(2*co*co-1));if(g){const s=a*Math.sin(ph)*(1+4*w.sharp*co);sx-=w.kx*s;sz-=w.kz*s}}if(uHb.value>0){SA[0]=0;const sd=c.sd;h+=spot(X,Z,sd);if(g&&SA[0]){const s=SA[0],o=(x,z)=>ctx.chart.at(x,z,cA).sd;sx-=(o(X+3,Z)-o(X-3,Z))/6*s;sz-=(o(X,Z+3)-o(X,Z-3))/6*s}}if(g){g.x=sx;g.z=sz}return h};
  const height=(X,Z)=>sum(X,Z,null),gA={x:0,z:0},normal=(X,Z,out=new THREE.Vector3())=>{gA.x=gA.z=0;sum(X,Z,gA);return out.set(-gA.x,1,-gA.z).normalize()};
  // ---------- short waves: three sheets drawn anew for each picture
  const tmpC=new THREE.Color(),empty={rip:true,cau:true};let ripRT=null,cauRT=null,ripM=null,cauM=null,cauG=null,comps=[];const uRip={value:null},uCau={value:null},uRc={value:SHEETS.map(s=>{const n=Math.hypot(s.a,s.b);return new THREE.Vector4(s.a/B,s.b/B,s.a/n,s.b/n)})},uRv={value:new THREE.Vector4()};
  const tri=new THREE.BufferGeometry();tri.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));const qm=new THREE.Mesh(tri),qs=new THREE.Scene(),qc=new THREE.OrthographicCamera(-1,1,1,-1,0,1);qm.frustumCulled=false;qs.add(qm);
  const draw=(m,t,l=0,g=tri)=>{qm.material=m;qm.geometry=g;R.setRenderTarget(t,l);const a=R.autoClear;R.autoClear=false;R.render(qs,qc);R.autoClear=a},mips=(t,k)=>{const gl=R.getContext(),p=R.properties.get(t.texture);R.state.bindTexture(k,p.__webglTexture);gl.generateMipmap(k)};
  const rip=T=>{empty.rip=empty.cau=true;ripRT?.dispose();cauRT?.dispose();ripM?.dispose();cauM?.dispose();cauG?.dispose();const HF=THREE.HalfFloatType,rq=rng(5);
    const S={type:HF,depthBuffer:false,generateMipmaps:false,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping,anisotropy:q()>1?4:1};
    ripRT=new THREE.WebGLArrayRenderTarget(T.rip,T.rip,3,S);cauRT=new THREE.WebGLRenderTarget(T.cau,T.cau,S);uRip.value=ripRT.texture;uCau.value=cauRT.texture;
    ripM=new THREE.ShaderMaterial({uniforms:{uA:{value:Array.from({length:T.nr},()=>new THREE.Vector4())},uB:{value:Array.from({length:T.nr},()=>new THREE.Vector4())}},vertexShader:ctx.passVS,fragmentShader:G.RIP_FS(T.nr),depthTest:false,depthWrite:false});
    comps=SHEETS.map((s,l)=>{const L=B/Math.hypot(s.a,s.b);return Array.from({length:T.nr},(_,i)=>{const cyc=s.n0*(s.n1/s.n0)**((i+rq())/T.nr),g=Math.sqrt(-2*Math.log(rq()+1e-4))*Math.cos(TAU*rq());return{l,L,cyc,off:clamp(g,-2,2)*s.spread,ph:rq()*TAU,f:1,set:false,dir:0,kx:0,ky:0,w:0,k:1,late:rq()}})});
    const n=T.net,v=[],ix=[];for(let j=0;j<=n;j++)for(let i=0;i<=n;i++)v.push(-.07+1.14*i/n,-.07+1.14*j/n,0);for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i;ix.push(a,a+1,a+n+2,a,a+n+2,a+n+1)}
    cauG=new THREE.InstancedBufferGeometry();cauG.setAttribute('position',new THREE.BufferAttribute(new Float32Array(v),3));cauG.setIndex(ix);cauG.instanceCount=3;
    cauM=new THREE.ShaderMaterial({uniforms:{uRip,uD:{value:new THREE.Vector4()},uPx:{value:T.cau*T.cau}},vertexShader:'precision highp sampler2DArray;'+G.CAU_VS,fragmentShader:G.CAU_FS,depthTest:false,depthWrite:false,side:THREE.DoubleSide,transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor})};
  const stepRip=dt=>{const w=U.uWind.value,sp=Math.max(.6,w.z),wd=Math.atan2(w.x,-w.y),mss=.003+.00512*sp;   // Cox and Munk: how steep the sea is in a wind
    comps.forEach((C,l)=>{const s=SHEETS[l],rot=Math.atan2(s.b,s.a),va=mss*s.share*(1+uWx01()*.3),e=Math.sqrt(2*va/C.length),A=ripM.uniforms.uA.value,Bb=ripM.uniforms.uB.value;
      C.forEach((c,i)=>{const d=wd+c.off,off=!c.set||Math.abs(angd(d,c.dir))>.14+.1*c.late;c.f=clamp(c.f+(off?-dt:dt)/(1.2+2*c.late),0,1);
        if(!c.set||(off&&c.f<=0)){const a=Math.atan2(-Math.cos(d),Math.sin(d))-rot;c.kx=Math.round(c.cyc*Math.cos(a));c.ky=Math.round(c.cyc*Math.sin(a));if(!c.kx&&!c.ky)c.kx=1;const n=Math.hypot(c.kx,c.ky);c.k=TAU*n/c.L;c.w=Math.sqrt(9.81*c.k+7.3e-5*c.k**3);c.ux=c.kx/n;c.uy=c.ky/n;c.dir=d;if(!c.set)c.f=1;c.set=true}
        const h=e*c.f;A[i].set(c.kx,c.ky,mod(c.ph-c.w*ctx.time,TAU),0);Bb[i].set(c.ux*h,c.uy*h,h/c.k,0)});
      ripM.uniformsNeedUpdate=true;draw(ripM,ripRT,l)});
    const gl=R.getContext();mips(ripRT,gl.TEXTURE_2D_ARRAY);{const m=mss*1.27*(1+uWx01()*.3);uRv.value.set(m*SHEETS[0].share,m*SHEETS[1].share,m*SHEETS[2].share,mss*.10)}   // 1.27: the sheets' crests are sharper than a sine;
    empty.rip=false;if(!bed.visible)return;empty.cau=false;   // caustics: from high up nobody sees them
    // depths of .7, 2.2 and 6 m, as far as the light is bent in units of the sheet
    const L=B/Math.hypot(SHEETS[1].a,SHEETS[1].b),g=.254/L*Math.sqrt(.030/Math.max(mss,.012));cauM.uniforms.uD.value.set(.9*g,2.4*g,5.5*g,ctx.q.tier>1?.6:1.2);cauM.uniformsNeedUpdate=true;
    R.setRenderTarget(cauRT);const cc=R.getClearColor(tmpC),ca=R.getClearAlpha(),ch=cc.getHex();R.setClearColor(0,1);R.clear(true,false,false);R.setClearColor(ch,ca);draw(cauM,cauRT,0,cauG);mips(cauRT,gl.TEXTURE_2D)};
  const uWx01=()=>U.uWx.value.x;
  // ---------- tiling detail: four pictures as the layers of one texture
  const DN=q()?1024:512,detRT=new THREE.WebGLArrayRenderTarget(DN,DN,4,{depthBuffer:false,generateMipmaps:false,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping,anisotropy:q()>1?8:4});
  const copy=new THREE.ShaderMaterial({uniforms:{uT:{value:null}},vertexShader:ctx.passVS,fragmentShader:'varying vec2 vUv;uniform sampler2D uT;void main(){gl_FragColor=texture2D(uT,vUv);}',depthTest:false,depthWrite:false});
  const src=['foam','bed','crown','ground'].map(n=>ctx.tex(`assets/sea/${n}.webp`,{srgb:false,flipY:false}));
  ctx.wait(Promise.all(src.map(t=>t.ready)).then(()=>{const old=R.getRenderTarget();src.forEach((t,l)=>{copy.uniforms.uT.value=t;draw(copy,detRT,l)});mips(detRT,R.getContext().TEXTURE_2D_ARRAY);R.setRenderTarget(old);src.forEach(t=>t.dispose())}).catch(e=>console.warn('sea pictures',e)));
  // ---------- the mesh and its two materials
  const wk=wakes(ctx),uFan={value:new THREE.Vector4()},uFan2={value:new THREE.Vector4()},uBedR={value:new THREE.Vector4(100,180,1,1)},uGu={value:new THREE.Vector4()},uFo={value:new THREE.Vector4(0,0,0,10)},uLd={value:new THREE.Vector4(250,700,0,0)},uWak={value:null};
  const uni={uHb,uFan,uFan2,uExp:{value:exT},uExpW,uWv,uWa,uGrp,uRip,uRc,uRv,uDet:{value:detRT.texture},uCau,uBedR,uGu,uWak,uWkW:{value:wk.win},uFo,uLd};
  const MOWN=ctx.mown?.length?4:0;if(MOWN){uni.uMw={value:Array.from({length:MOWN},()=>new THREE.Vector4(1e9,1e9,1,0))};uni.uMs={value:Array.from({length:MOWN},()=>new THREE.Vector2())}}
  const mow=()=>{const v=ctx.view;ctx.mown.map(q=>[Math.hypot(q.X-v.X,q.Z-v.Z),q]).sort((a,b)=>a[0]-b[0]).slice(0,MOWN).forEach(([,q],i)=>{uni.uMw.value[i].set(q.X-ctx.org.X,q.Z-ctx.org.Z,q.ux,q.uz);uni.uMs.value[i].set(q.hl,q.hw)})};
  const surf=new THREE.Mesh(),bed=new THREE.Mesh();for(const[m,o]of[[bed,-8],[surf,-7]]){m.frustumCulled=false;m.renderOrder=o;ctx.scene.add(m)}let T=null,geo=null,bgeo=null;
  const build=()=>{T=TIERS[q()];geo?.dispose();bgeo?.dispose();surf.material.dispose?.();bed.material.dispose?.();const n=T.col,m=T.ring,p=new Float32Array((n+1)*(m+1)*3),ix=new Uint32Array(n*m*6);let k=0;
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){p[k++]=i/n;p[k++]=j/m;p[k++]=0}k=0;for(let j=0;j<m;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i,b=a+n+1;ix[k++]=a;ix[k++]=a+1;ix[k++]=b;ix[k++]=a+1;ix[k++]=b+1;ix[k++]=b}
    const A=new THREE.BufferAttribute(p,3),I=new THREE.BufferAttribute(ix,1),mk=()=>{const g=new THREE.BufferGeometry();g.setAttribute('position',A);g.setIndex(I);g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e9);return g};geo=surf.geometry=mk();bgeo=bed.geometry=mk();
    const D={TIER:q(),CAPS:T.caps,...(MOWN?{MOWN}:{})};
    surf.material=ctx.mat({vs:G.WAVES+G.FAN_VS,fs:G.WAVES+G.SEA+G.SURF_FS,uniforms:uni,defines:D,side:THREE.DoubleSide,transparent:true,depthWrite:true,depthTest:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor});
    bed.material=ctx.mat({vs:G.WAVES+G.FAN_VS,fs:G.WAVES+G.SEA+G.BED_FS,uniforms:uni,defines:{...D,BED:1},side:THREE.DoubleSide,transparent:true,depthWrite:false,depthTest:true,blending:THREE.NoBlending});
    rip(T)};
  ctx.on('quality',()=>build());build();
  // ---------- the fan: what of the sea the camera sees, as an angle and a range of rings
  const V3=THREE.Vector3,ray=new V3(),fw=new V3();
  const fan=()=>{const v=ctx.view,h=Math.max(v.Y,.4),hh=Math.max(h,1.6),tz=Math.tan(v.fov*Math.PI/360),tx=tz*ctx.cam.aspect;fw.set(0,0,-1).applyQuaternion(v.q);const hd=Math.atan2(fw.x,-fw.z),half=Math.atan(Math.hypot(tx,tz));let span=0,near=1e9;
    const full=Math.acos(clamp(-fw.y,-1,1))<half*1.03;if(!full)for(let i=0;i<32;i++){const e=i%8/4-1,s=i>>3,x=s===0?e:s===1?1:s===2?-e:-1,y=s===0?-1:s===1?e:s===2?1:-e;ray.set(x*tx,y*tz,-1).applyQuaternion(v.q);if(ray.y>.03)continue;span=Math.max(span,Math.abs(angd(Math.atan2(ray.x,-ray.z),hd)));if(ray.y<-1e-4)near=Math.min(near,h*Math.hypot(ray.x,ray.z)/-ray.y)}
    const wide=full||span>1.75,hz=Math.sqrt(12742000*h),rim=Math.min(hz*1.2+7000,ctx.cam.far*.96),t0=wide?0:Math.asinh(Math.max(0,near*.8-4)/hh);
    uFan.value.set(hd,wide?TAU:Math.max(.3,span*2.12+.06),Math.asinh(rim/hh),hh);uFan2.value.set(t0,T.col,T.ring,0);
    surf.visible=true;const on=v.Y<T.bed[1];bed.visible=on;if(on){let a=0,b=T.ring;const lim=T.bed[1]*1.06,t1=uFan.value.z;while(b-a>1){const c=a+b>>1,x=c/T.ring;hh*Math.sinh(t0+(t1-t0)*(x*.74+.26*x**4))<lim?a=c:b=c}bgeo.setDrawRange(0,b*T.col*6)}
    uBedR.value.set(T.bed[0],T.bed[1],0,1);uHb.value=Math.hypot(v.X+600,v.Z+1200)<8000?1:0};
  // ---------- the player's aircraft leaves its own marks
  const wash=dt=>{const ac=ctx.ac;if(!ac)return;if(ac.onWater){for(let i=0;i<2;i++){const f=ac.floats[i];if(f&&f.wet>.02&&f.spd>.6)wk.wake({X:f.X,Z:f.Z,hdg:ac.hdg,spd:f.spd,width:1.25*(.5+.5*f.wet),id:'ac'+i})}}
    const agl=ac.agl??99,p=((ac.np?.[0]||0)+(ac.np?.[1]||0))*.5*(.25+.75*(ac.thr||0));if(agl<14&&p>.12&&ctx.chart.at(ac.X,ac.Z,cA).sd<0){const b=5+Math.min(9,(ac.ias||0)*.15);wk.splash(ac.X-Math.sin(ac.hdg)*b,ac.Z+Math.cos(ac.hdg)*b,p*(1-agl/14)*1.1,1,ac.hdg)}};
  ctx.on('splash',(X,Z,s)=>wk.splash(X,Z,clamp(s||.5,.1,3)));
  let odd=0;
  ctx.on('before',dt=>{if(!ripRT)return;const old=R.getRenderTarget();if(odd++%T.every===0||empty.rip||(empty.cau&&bed.visible))stepRip(dt*T.every);   // an empty picture must never be shown: no caustics is a black sea bed
    uni.uWkW.value=wk.win;const any=wk.draw();uWak.value=wk.tex||uCau.value;if(!any&&wk.win.w)wk.win.w=wk.win.x>1e6?0:wk.win.w;R.setRenderTarget(old)});
  return{height,normal,exposure:(X,Z,o={})=>exSample(X,Z,o),wake:wk.wake,splash:(X,Z,s=.6)=>wk.splash(X,Z,s),land:uLd.value,waves,
    // debugging: how far height() is from what is drawn cannot be read from the card, but its parts can
    probe(X,Z,n=16,step=7){const rt=new THREE.WebGLRenderTarget(n,1,{type:THREE.FloatType,depthBuffer:false}),m=ctx.mat({vs:ctx.passVS,vlib:false,fs:G.WAVES+'uniform vec3 uQ;uniform sampler2D uExp;uniform vec4 uExpW;void main(){vec2 p=uQ.xy+vec2(floor(gl_FragCoord.x)*uQ.z,0.),sl;float l;Chart c=chart(p);vec2 e=texture(uExp,(p-uExpW.xy)*uExpW.z+.5).rg;float w=spotW(p+uOrg),a,b;gl_FragColor=vec4(seaWaves(p+uOrg,c.depth,c.sd,e,vec2(0.),vec2(0.),sl,l)+(w>0.?spot(p+uOrg,c.sd,w,a,b):0.),sl,c.sd);}',uniforms:{...uni,uQ:{value:new THREE.Vector3(X-ctx.org.X,Z-ctx.org.Z,step)}},depthTest:false,depthWrite:false});ctx.pass(m,rt);const b=new Float32Array(n*4);R.readRenderTargetPixels(rt,0,0,n,1,b);rt.dispose();m.dispose();return Array.from({length:n},(_,i)=>{const N=normal(X+i*step,Z);return[b[i*4],height(X+i*step,Z),b[i*4+1],-N.x/N.y,b[i*4+3]].map(v=>+v.toFixed(3))})},
    stats:()=>({hsw:aim.hsw,hss:aim.hss,amps:waves.map(w=>[+w.lam.toFixed(1),+w.amp.toFixed(3)]),ex:exSample(ctx.view.X,ctx.view.Z,{})}),
    update(dt){if(MOWN)mow();stepWaves(dt);stepExp(dt);fan();wash(dt);const w=U.uWind.value,sp=w.z,s=ctx.time*.55;
      const v=uGu.value,a=sp*.7*dt,b=sp*.9*dt;v.set(mod(v.x+w.x*a,B),mod(v.y+w.y*a,B),mod(v.z+w.x*b,B),mod(v.w+w.y*b,B));
      uFo.value.set(sp<3.5?0:Math.min(.10,3.84e-6*sp**3.41)*(1+U.uSea.value.w*.6),sst(10,19,sp),mod(s,TAU*400),clamp(7.5+U.uSea.value.x*1.6,7.5,12))}}}
