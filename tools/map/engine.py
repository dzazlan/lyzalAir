# After sync-kite.sh: turns the kite game's Shaviyani world into one for the whole country. Every change is checked, so a newer kite world that no longer fits says so.
import re
P='/home/claude/trial/lyzalAir/own/'
def edit(f,L):
    s=open(P+f).read()
    for a,b,*n in L:
        n=n[0] if n else 1;assert s.count(a)==n,(f,a[:90],s.count(a));s=s.replace(a,b)
    open(P+f,'w').write(s)
def cut(f,a,b,new):
    s=open(P+f).read();assert s.count(a)==1,(f,a[:80],s.count(a));i=s.index(a);j=s.index(b,i);open(P+f,'w').write(s[:i]+new+s[j:])
# ---------------------------------------------------------------- the map: in regions of 41 km, several finished drawings, flat ground for runways, nothing grows in houses
cut('cells.js','export async function openMap({file}){',"  // are the pictures for this square here?","""export async function openMap({file}){
  const info=JSON.parse(await(await file('mv/index.json')).text()),RG=info.region,RN=RG/80,K=info.n,HK=K/2,known=new Set(info.regions),regs=new Map();let tick=0;
  // a region: one file with its overview, its guide tiles and what people built there
  const region=(a,b)=>{const k=a+'_'+b;if(!known.has(k))return null;let r=regs.get(k);if(!r){r={over:null,head:null,blob:null,base:0,used:0};regs.set(k,r);
      (async()=>{const f=await file('mv/'+k+'.bin'),n=new DataView(await f.slice(0,4).arrayBuffer()).getUint32(0,true),h=JSON.parse(await f.slice(4,4+n).text());r.blob=f;r.base=4+n;const o=h.over;r.over=await grey(f.slice(r.base+o[0],r.base+o[0]+o[1],'image/webp'));r.head=h})().catch(()=>setTimeout(()=>regs.delete(k),4000))}r.used=++tick;return r};
  const part=(r,q,type)=>r.blob.slice(r.base+q[0],r.base+q[0]+q[1],type);
  const tiles=new Map(),WAIT={d:null};
  const tile=(i,j)=>{const r=region(floor(i/8),floor(j/8));if(!r)return null;if(!r.head)return WAIT;const k=i+'_'+j,q=r.head.t[k];if(!q)return null;let t=tiles.get(k);if(!t){t={d:null,used:0};tiles.set(k,t);grey(part(r,q,'image/webp')).then(d=>{t.d=d},()=>{tiles.delete(k)})}t.used=++tick;return t};
  // houses and ways of a square of 10 km: H: x, z, width, length, heading, kind, storeys; W: {t: kind, w: width, p: [x, z, ...]}, all in the world's metres. null: nobody built there; undefined: not here yet
  const vecs=new Map(),vec=(i,j)=>{const r=region(floor(i/4),floor(j/4));if(!r)return null;if(!r.head)return;const k=i+'_'+j,q=r.head.v[k];if(!q)return null;let t=vecs.get(k);if(!t){t={d:undefined,used:0};vecs.set(k,t);part(r,q,'').arrayBuffer().then(b=>{const v=new DataView(b),n=v.getUint16(0,true),m=v.getUint16(2,true),H=[],W=[];let o=4;const X=i*10240,Z=j*10240;
        for(let a=0;a<n;a++,o+=10)H.push([X+v.getUint16(o,true)*.2,Z+v.getUint16(o+2,true)*.2,v.getUint8(o+4)*.5,v.getUint8(o+5)*.5,v.getUint16(o+6,true)/65536*6.2831853,v.getUint8(o+8),v.getUint8(o+9)]);
        for(let a=0;a<m;a++){const c=v.getUint16(o+2,true),p=new Float64Array(c*2);for(let e=0;e<c;e++){p[e*2]=X+v.getUint16(o+4+e*4,true)*.2;p[e*2+1]=Z+v.getUint16(o+6+e*4,true)*.2}W.push({t:v.getUint8(o),w:v.getUint8(o+1)*.1,p});o+=4+c*4}t.d={H,W}},()=>vecs.delete(k))}t.used=++tick;return t.d};
  const tidy=(n=22)=>{for(const[m,c]of[[tiles,n],[vecs,14]])if(m.size>c)[...m].filter(q=>q[1].d).sort((a,b)=>a[1].used-b[1].used).slice(0,m.size-c).forEach(q=>m.delete(q[0]));if(regs.size>9)[...regs].filter(q=>q[1].head).sort((a,b)=>a[1].used-b[1].used).slice(0,regs.size-9).forEach(q=>regs.delete(q[0]))};
  // ---------- the finished drawings: Funadhoo with Farukolhu, and the Male area. One of them is open at a time
  const HBS=await Promise.all(['home/','male/home/'].map(async d=>Object.assign(JSON.parse(await(await file(d+'islands.json')).text()),{dir:d})));let home=null,asked=null;for(const h of HBS){h.x1=h.X0+h.nx*5;h.z1=h.Z0+h.nz*5}
  const which=(x0,z0,x1,z1,m=0)=>HBS.find(h=>x1>h.X0-m&&x0<h.x1+m&&z1>h.Z0-m&&z0<h.z1+m),near=(x0,z0,x1,z1,m=0)=>!!which(x0,z0,x1,z1,m);
  const callHome=async h=>{if(asked===h)return;asked=h;home=null;try{const[s,m,k,l]=await Promise.all(['shape.png','mask.png','kind.png','look.webp'].map(async n=>rgb(await file(h.dir+n))));if(asked===h)home={s,m,k,l,hb:h}}catch(e){setTimeout(()=>{if(asked===h)asked=null},4000)}};
  const leave=()=>{home=null;asked=null};
  // ---------- level ground: runways and what belongs to them. {X, Z, ux, uz, hl, hw, y}
  const flats=[];
  // ---------- one dot of the guide. V: shore, depth, plants, reef edge, ring of the atoll, still water
  const V=new Float32Array(6),VOID=[0,255,0,0,0,0];let R0=null,RI=NaN,RJ=NaN;
  const ov=(c,i,j)=>{const a=floor(i/RN),b=floor(j/RN);if(a!==RI||b!==RJ){RI=a;RJ=b;R0=regs.get(a+'_'+b)?.over??null}return R0?R0[(c*RN+j-b*RN)*RN+i-a*RN]:VOID[c]};
  const overOne=(c,x,z)=>{const fx=x/80-.5,fz=z/80-.5,i=floor(fx),j=floor(fz),a=fx-i,b=fz-j;return(ov(c,i,j)*(1-a)+ov(c,i+1,j)*a)*(1-b)+(ov(c,i,j+1)*(1-a)+ov(c,i+1,j+1)*a)*b},fromOver=(x,z)=>{for(let c=0;c<6;c++)V[c]=overOne(c,x,z)};
  const mapped=[0,1,2];let T0=null,TI=NaN,TJ=NaN;
  const one=(i,j,c)=>{const ti=floor(i/K),tj=floor(j/K);if(ti!==TI||tj!==TJ){TI=ti;TJ=tj;T0=tiles.get(ti+'_'+tj)?.d??null}return T0?T0[c*K*K+(j-tj*K)*K+i-ti*K]:c===1?255:c===0?0:0};
  const soft=(i,j,c)=>{const ti=floor(i/HK),tj=floor(j/HK);if(ti!==TI||tj!==TJ){TI=ti;TJ=tj;T0=tiles.get(ti+'_'+tj)?.d??null}if(!T0)return 0;const x=i-ti*HK,y=j-tj*HK;return T0[(3*K+y)*K+(c===5?HK:0)+x]};
  const bil=(f,fx,fz,c)=>{const i=floor(fx),j=floor(fz),a=fx-i,b=fz-j;return(f(i,j,c)*(1-a)+f(i+1,j,c)*a)*(1-b)+(f(i,j+1,c)*(1-a)+f(i+1,j+1,c)*a)*b};
  const fromTiles=(x,z)=>{const fx=x/10-.5,fz=z/10-.5;for(const c of mapped)V[c]=bil(one,fx,fz,c);const gx=x/20-.5,gz=z/20-.5;V[3]=bil(soft,gx,gz,3);V[5]=bil(soft,gx,gz,5);V[4]=overOne(4,x,z)};
  // where houses (1) and roads (2) keep plants away, dot by dot of a fine square
  const kept=(ci,cj)=>{const X=ci*640,Z=cj*640,o=new Uint8Array(CELL*CELL);let any=false;const mark=(x,z,v)=>{const i=floor((x-X)/5),j=floor((z-Z)/5);if(i>=0&&j>=0&&i<CELL&&j<CELL){o[j*CELL+i]=v;any=true}};
    for(let j=floor((Z-30)/10240);j<=floor((Z+670)/10240);j++)for(let i=floor((X-30)/10240);i<=floor((X+670)/10240);i++){const v=vec(i,j);if(!v)continue;
      for(const q of v.W){if(q.t>5)continue;if(q.t>1)continue;const p=q.p;for(let e=0;e+3<p.length;e+=2){const x=p[e],z=p[e+1],dx=p[e+2]-x,dz=p[e+3]-z;if(max(x,x+dx)<X-9||min(x,x+dx)>X+649||max(z,z+dz)<Z-9||min(z,z+dz)>Z+649)continue;const n=Math.ceil(hypot(dx,dz)/2.5);for(let k=0;k<=n;k++)mark(x+dx*k/n,z+dz*k/n,2)}}
      for(const[x,z,w,l,a,t]of v.H){if(t===6||x<X-40||z<Z-40||x>X+680||z>Z+680)continue;const s=Math.sin(a),c=Math.cos(a),W=w/2+1.2,L=l/2+1.2;for(let u=-W;u<=W;u+=2.4)for(let g=-L;g<=L;g+=2.4)mark(x+c*u+s*g,z+s*u-c*g,1)}}
    return any?o:null};
""")
edit('cells.js',[
 ("if(near(x0,z0,x0+S,z0+S)&&!home){callHome();if(l<2)ok=false}return ok};","""const h=which(x0,z0,x0+S,z0+S);if(h&&home?.hb!==h){callHome(h);if(l<2)ok=false}
    for(let b=floor((z0-90)/RG);b<=floor((z0+S+90)/RG);b++)for(let a=floor((x0-90)/RG);a<=floor((x0+S+90)/RG);a++){const r=region(a,b);if(r&&!r.head)ok=false}
    if(l===0&&ok)for(let b=floor((z0-30)/10240);b<=floor((z0+S+30)/10240);b++)for(let a=floor((x0-30)/10240);a<=floor((x0+S+30)/10240);a++)if(vec(a,b)===undefined)ok=false;return ok};"""),
 ("TI=TJ=NaN;let any=false,top=-60;","TI=TJ=RI=RJ=NaN;let any=false,top=-60;const HB=home?.hb,hx1=HB?.x1,hz1=HB?.z1,bk=l===0?kept(ci,cj):null,FL=flats.filter(f=>{const r=f.hl+f.hw+80,X=(i0+CELL/2)*mpp,Z=(j0+CELL/2)*mpp,h=CELL/2*mpp+r;return abs(f.X-X)<h&&abs(f.Z-Z)<h});"),
 ("sea=step(-500,900,x+26700+(z+218910)*.13)}}","if(HB.male){const s_=(overOne(4,x,z)-128)*40;sea=1-.92*mix(step(-2500,4200,s_),step(0,1500,s_),step(-190,-90,(ee-100)*2))}else sea=step(-500,900,x+26700+(z+218910)*.13)}}"),
 ("const v=V[2];if(sd>0){y=","if(bk&&inn&&sd>0){const b=bk[j*CELL+i];if(b)V[2]=0}const v=V[2];if(sd>0){y="),
 ("      Hs[o]=y;SD[o]=","""      for(const f of FL){const dx=x-f.X,dz=z-f.Z,d=max(abs(dx*f.ux+dz*f.uz)-f.hl,abs(dz*f.ux-dx*f.uz)-f.hw);if(d>46)continue;const t=step(4,46,d);if(sd>0||d<4&&!f.soft){y=mix(f.y,max(y,-3),sd>0?t:step(0,5,d));if(d<6){sd=max(sd,20);pl=0;stl=0;dk=0;V[2]=0;const n=noise(x/23,z/23);L0=mix(132,98,n);L1=mix(130,110,n);L2=mix(94,66,n)}}}
      Hs[o]=y;SD[o]="""),
 ("  return{info,HB,chart,sheet,ready,make,tidy,leave,near,get home(){return home},","  return{info,flats,vec,which,get HB(){return home?.hb??HBS[0]},sheet,ready,make,tidy,leave,near,get home(){return home},"),
 ("stats:()=>({tiles:tiles.size,","stats:()=>({tiles:tiles.size,regions:regs.size,"),
])
cut('cells.js',"  // the atoll from above, for the page","  // one square of 5 km close up","")
# ---------------------------------------------------------------- the world: an origin that comes along, all three rings round the eye
edit('world.js',[
 ("const map=await openMap({file:n=>file(n,on)}),HB=map.HB,info=HB,CX=HB.X0+HB.nx*5/2,CZ=HB.Z0+HB.nz*5/2,O=map.info.over;",
  "const map=await openMap({file:n=>file(n,on)}),info=map.HB;let CX=start?.X??info.X0+info.nx*5/2,CZ=start?.Z??info.Z0+info.nz*5/2;CX=Math.round(CX/1280)*1280;CZ=Math.round(CZ/1280)*1280;const origin={X:CX,Z:CZ};"),
 ("{on=()=>{},lite=","{on=()=>{},start=null,furnishing={},lite="),
 ("a=l===2?Math.round(O.X0/S):Math.round(ahead.x()/S)-EDGE/2,b=l===2?Math.round(O.Z0/S):Math.round(ahead.z()/S)-EDGE/2;","a=Math.round(ahead.x()/S)-EDGE/2,b=Math.round(ahead.z()/S)-EDGE/2;"),
 ("d:l===2?-1:Math.hypot(","d:(l===2?-9e3:0)+Math.hypot("),("/(l?3:1)})}}","/(l===2?20:l?3:1)})}}"),
 ("if(l===2){w.x=(Math.round(O.X0/S)+EDGE/2)*S-CX;w.y=(Math.round(O.Z0/S)+EDGE/2)*S-CZ;w.z=EDGE/2*S;continue}",""),
 ("m.renderOrder=1;scene.add(m);tris+=","m.renderOrder=1;m.userData.at=1;scene.add(m);tris+="),
 ("m.renderOrder=3;scene.add(m);c.spray=m;","m.renderOrder=3;m.userData.at=1;scene.add(m);c.spray=m;"),
 ("ground:(X,Z)=>Z<-217500?Math.max(.8,at(X,Z).y):1.5}","ground:(X,Z)=>Math.max(.8,at(X,Z).y)}"),
 ("const furnish=async()=>{if(busy||extra)return;busy=true;try{const [t,k,b,j]=await Promise.all([file('home/trees.png').then(bytes),file('home/rocks.png').then(bytes),file('home/town.png'),file('home/town.json').then(b=>b.text()).then(JSON.parse)]);if(!map.home)return;",
  "const furnish=async()=>{if(busy||extra)return;busy=true;try{const HB=map.HB,isMale=!!HB.male,[t,k,b,j]=await Promise.all([file(HB.dir+'trees.png').then(bytes),file(HB.dir+'rocks.png').then(bytes),isMale?null:file('home/town.png'),isMale?null:file('home/town.json').then(b=>b.text()).then(JSON.parse)]);if(map.home?.hb!==HB)return;"),
 ("sl=slopeOf(j),list=","sl=isMale?()=>null:slopeOf(j),X_=HB.X0+w/2-CX,Z_=HB.Z0+h/2-CZ,list="),
 ("X[i*4]=x-w/2;X[i*4+1]=y;X[i*4+2]=z-h/2;","X[i*4]=x-w/2+X_;X[i*4+1]=y;X[i*4+2]=z-h/2+Z_;"),
 ("if(!town)town=createTown({R,U,scene,world:{at:(X,Z)=>at(X,Z)},data:j,tex:await tex(b),origin:{X:CX,Z:CZ}});boats=j.boats;built=j;solids.fresh();extra=()=>{o1();o2()}}",
  "const pic=isMale?null:await tex(b),fixed={add:(...o)=>{for(const q of o)q.userData.at=1;scene.add(...o)},remove:(...o)=>scene.remove(...o)};if(!isMale){town=createTown({R,U,scene:fixed,world:{at:(X,Z)=>at(X,Z)},data:j,tex:pic,origin:{X:CX,Z:CZ}});town.X=CX;town.Z=CZ;boats=j.boats;built=j}solids.fresh();const more=isMale?await furnishing.male?.({scene:fixed,origin:{X:CX,Z:CZ}}):null;extra=()=>{o1();o2();more?.();if(town){town.free();town=null;boats=[];built=null;pic.dispose();U.uTown.value.set(1e9,1e9,1,1)}}}"),
 ("trees.update(cam.position);rocks.update(cam.position);town?.update(cam.position);","trees.update(cam.position);rocks.update(cam.position);if(town)town.update(eye_.set(cam.position.x+CX-town.X,cam.position.y,cam.position.z+CZ-town.Z));"),
 ("  const follow=()=>{","""  // far from the middle numbers get coarse: the middle comes along, and everything that stands is told so
  const eye_=new THREE.Vector3(),shift=(nx,nz)=>{const dx=nx-CX,dz=nz-CZ;CX=origin.X=nx;CZ=origin.Z=nz;for(const o of scene.children)if(o.userData.at){o.position.x-=dx;o.position.z-=dz;o.updateMatrixWorld(true)}trees.shift(dx,dz);rocks.shift(dx,dz);
    for(const u of[U.uCloud,U.uReefAt]){u.value.x-=dx;u.value.y-=dz}U.uCloud.value.x%=16000;U.uCloud.value.y%=16000;const r=U.uRun.value;r.x-=dx;r.z-=dx;r.y-=dz;r.w-=dz;U.uTown.value.x-=dx;U.uTown.value.y-=dz;wx=NaN;fresh=true;for(const f of moved)f(dx,dz)},moved=[];
  const follow=()=>{if(Math.hypot(view.X-CX,view.Z-CZ)>24000)shift(Math.round(view.X/1280)*1280,Math.round(view.Z/1280)*1280);"""),
 ("  function at(X,Z){const h=map.home;if(h&&","  function at(X,Z){const h=map.home,HB=h?.hb;if(h&&"),
 ("open:sst(-500,900,X+26700+(Z+218910)*.13)}}}","open:HB.male?.3:sst(-500,900,X+26700+(Z+218910)*.13)}}}"),
 ("y*=mix(1,U.uBasin.value/HB.basin,","y*=mix(1,U.uBasin.value/7,"),
 ("  const chart=()=>map.chart(),sheet=","  const sheet="),
])
edit('world.js',[
 ("middle:{X:CX,Z:CZ},","get middle(){return origin},map,moved,rocks,"),("origin:{X:CX,Z:CZ},setWind","origin,setWind"),
 (",chart,sheet,bounds:{X0:O.X0,Z0:O.Z0,X1:O.X0+O.nx*O.mpp,Z1:O.Z0+O.nz*O.mpp},",",sheet,"),
])
edit('trees.js',[("const C=128,cols=8","const C=lite?96:128,cols=8"),("  return{update,add,plants,","""  const shift=(dx,dz)=>{for(const s of squares){for(let i=s.a;i<s.b;i++){s.X[i*4]-=dx;s.X[i*4+2]-=dz}s.mid.x-=dx;s.mid.z-=dz;s.g.boundingSphere.center.x-=dx;s.g.boundingSphere.center.z-=dz;s.g.attributes.iP.needsUpdate=true}last.x=1e9};
  return{shift,update,add,plants,""")])
edit('rocks.js',[("  return{get count(){return total},add,","""  const shift=(dx,dz)=>{for(const l of list){const a=l.o.geometry.attributes.iP,P=a.array;for(let i=0;i<P.length;i+=4){P[i]-=dx;P[i+2]-=dz}a.needsUpdate=true;l.mid.x-=dx;l.mid.z-=dz;for(const g of new Set([l.o.geometry.boundingSphere,l.o2.geometry.boundingSphere])){g.center.x=l.mid.x;g.center.z=l.mid.z}}};
  return{shift,get count(){return total},add,""")])
edit('town.js',[("return{tris,update(cam){for(const o of rows)","return{tris,free(){const gs=new Set();for(const o of rows)for(const m of[o.m,o.s])if(m){scene.remove(m);gs.add(m.geometry)}for(const m of fleet){scene.remove(m);gs.add(m.geometry)}for(const g of gs)g.dispose();for(const m of[big,shade,mm])m.dispose()},update(cam){for(const o of rows)"),
 ("\nclass Build{","\nexport class Build{"),("\nfunction house(","\nexport function house("),("\nfunction boat(","\nexport function boat(")])
AT='modelMatrix[3].xyz'
edit('shaders.js',[("vec2(1024.,${ROWS}*128.)","vec2(textureSize(tShotA,0))",2),
 ("void main(){vec3 p=position;float pl=kind(p.xz).z;","void main(){vec3 p=position+"+AT+";float pl=kind(p.xz).z;"),
 ("void main(){vec2 p=iP.xy;vec4 K=kind(p);","void main(){vec2 p=iP.xy+modelMatrix[3].xz;vec4 K=kind(p);"),
 ("void main(){P=position;vN=normal;vC=aC;vU=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,\n frag:'#define FRAG\\n'+COMMON+TOWNLOOK","void main(){P=position+"+AT+";vN=normal;vC=aC;vU=uv;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,\n frag:'#define FRAG\\n'+COMMON+TOWNLOOK"),
 ("float g=1.5;vec3 p=position;float up=","float g=1.5;vec3 p=position+"+AT+";float up="),
 ("P=vec3(iB.x+c*p.x-s*p.z,p.y,iB.y+s*p.x+c*p.z);vN","P=vec3(iB.x+c*p.x-s*p.z,p.y,iB.y+s*p.x+c*p.z)+"+AT+";vN"),
 ("clamp(p,uWin[2].xy-uWin[2].z+120.,uWin[2].xy+uWin[2].z-120.)","clamp(p,uWin[2].xy-max(uWin[2].z-120.,1.),uWin[2].xy+max(uWin[2].z-120.,1.))"),
])
edit('stage.js',[("DATA=name=>new URL('world/data/'+name.split('/').pop(),document.baseURI)","DATA=name=>new URL('data/'+name.split('/').pop(),import.meta.url)")])
edit('sealife.js',[("'./lib/GLTFLoader.js'","'../classic/lib/jsm/loaders/GLTFLoader.js'"),("'../sealife.js'","'./animals.js'")])
edit('world.js',[("get middle(){return origin},map,","get middle(){return origin},bounds:{X0:-90000,X1:30000,Z0:-330000,Z1:545000},map,")])
cut('sky.js','export const ENV={','\n\n' if 0 else 'uniform sampler2D tEnv;',"export const ENV={defines:{},glsl:`")
edit('sky.js',[("glsl:`uniform sampler2D tEnv;vec3 shine(vec3 d,float rough){return textureCubeUV(tEnv,d,rough).rgb;}`","glsl:`uniform samplerCube tEnv;vec3 shine(vec3 d,float rough){return textureLod(tEnv,d,rough*5.).rgb;}`")])
# riders of the flight game speak of the light by other names
edit('stage.js',[("const mat=({uniforms={},vs,fs,...o})=>new","const words=/uSunE|cloudShadow|ambient\\(/,more='\\n#define uSunE (uSunC*PI)\\n#define uNoise tClouds\\nfloat cloudShadow(vec3 p){return cloudShade(p.xz);}vec3 ambient(vec3 n){return uAmb*(.6+.4*n.y);}\\n',mat=({uniforms={},vs,fs,...o})=>words.test(fs)?new THREE.ShaderMaterial({uniforms:{...U,...uniforms},vertexShader:COMMON+vs.replace(/uWind\\.x/g,'(uWdir.x*uWind)').replace(/uWind\\.y/g,'(uWdir.y*uWind)'),fragmentShader:'#define FRAG\\n'+COMMON+more+fs.replace(/void main\\(\\)\\{/,'void main_(){')+'void main(){main_();gl_FragColor.rgb=finish(gl_FragColor.rgb);}',...o}):new")])
edit('shaders.js',[("uniform vec2 uWdir;uniform vec4 uGust;","uniform vec2 uWdir;uniform float uMist,uWet;uniform vec4 uGust;"),("f=1.-exp(-l/(26000.+26.*uCam.y));return mix(c,air(","f=1.-exp(-l*(1.+uMist*9.)/(26000.+26.*uCam.y));return mix(c,air(")])
edit('world.js',[("uWdir:v(new THREE.Vector2(-1,0)),","uWdir:v(new THREE.Vector2(-1,0)),uMist:v(0),uWet:v(0),")])
# straight from one drawn island to the other: the old one's houses go first; and nothing moves while an island is being furnished
edit('world.js',[
 ("extra=()=>{o1();o2();more?.();if(town)","extra=()=>{o1();o2();more?.();extra=null;if(town)") if 0 else ("if(town){town.free();town=null;boats=[];built=null;pic.dispose();U.uTown.value.set(1e9,1e9,1,1)}}}finally{busy=false}","if(town){town.free();town=null;boats=[];built=null;pic.dispose();U.uTown.value.set(1e9,1e9,1,1)}};extra.hb=HB}finally{busy=false}"),
 ("  const follow=()=>{if(Math.hypot(view.X-CX,view.Z-CZ)>24000)shift(","  const follow=()=>{if(!busy&&Math.hypot(view.X-CX,view.Z-CZ)>24000)shift("),
 ("if(map.near(view.X,view.Z,view.X,view.Z,5200)){","const by=map.which(view.X,view.Z,view.X,view.Z,5200);if(by&&extra&&extra.hb!==by){extra();extra=null}if(by){"),
])
print('engine done')
