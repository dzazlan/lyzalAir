// The chart: streams the satellite tiles round the aircraft, keeps three wrapped textures filled with them (glsl/chart.js reads those), and answers questions about any place in JavaScript.
import * as THREE from './lib/three.module.js';
import {LEAN,single} from './lean.js';
const N=LEAN.chart,CELL=256,CN=N/CELL,TP=1024,LV=[{k:'t',mpp:10},{k:'m',mpp:40},{k:'o',mpp:160}].map(l=>({...l,S:l.mpp*TP,half:l.mpp*N/2,cell:l.mpp*CELL}));
// The numbers of a tile (distance to the shore in full, depth and plants at half the size), kept as squares of 32 x 32: open sea and the inside of an island are one and the same number, and such a square is kept as that number alone.
const SQ=32,SQN=SQ*SQ,squares=o=>{const L=[];let n=0;for(const[at,w]of[[0,TP],[TP*TP,TP/2],[TP*TP*1.25,TP/2]])for(let y=0;y<w;y+=SQ)for(let x=0;x<w;x+=SQ){const f=at+y*w+x,v=o[f];let same=true;for(let r=0;r<SQ&&same;r++)for(let k=f+r*w,e=k+SQ;k<e;k++)if(o[k]!==v){same=false;break}L.push(same?-v-1:f*4+(w===TP?1:0));if(!same)n++}
  const i=new Int16Array(L.length),d=new Uint8Array(n*SQN);n=0;L.forEach((v,b)=>{if(v<0){i[b]=v;return}const w=v&1?TP:TP/2,f=v>>2;for(let r=0;r<SQ;r++)d.set(o.subarray(f+r*w,f+r*w+SQ),n*SQN+r*SQ);i[b]=n++});return{i,d}},
  pick=(q,b0,s,x,y)=>{const k=q.i[b0+(y>>5<<s)+(x>>5)];return k<0?-k-1:q.d[k*SQN+((y&31)<<5)+(x&31)]};
const mod=(a,b)=>((a%b)+b)%b,clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export const landY=sd=>sd<=0?0:1.7*(1-Math.exp(-sd/11)),bedY=(sd,depth)=>-Math.min(Math.max(depth,0),Math.max(0,-sd)*.14+Math.max(0,-sd-12)*.6);

export async function chart(ctx){
  const R=ctx.renderer,gl=R.getContext(),U=ctx.U,index=await ctx.json('data/tiles.json').catch(()=>({t:[],m:[],o:[]})),have=LV.map(l=>new Set(index[l.k]||[]));
  const mk=()=>{const t=new THREE.WebGLArrayRenderTarget(N,N,3,{depthBuffer:false,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping,anisotropy:Math.min(8,R.capabilities.getMaxAnisotropy()),type:THREE.UnsignedByteType,format:THREE.RGBAFormat});t.texture.generateMipmaps=false;return t};
  const col=mk(),gre=mk();U.uChC.value=col.texture;U.uChG.value=gre.texture;
  // ---------- one square of a level is drawn at a time: from its tile, or as open sea, or, while the tile is still on its way, from the coarser level
  const cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1),tri=new THREE.BufferGeometry();tri.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));tri.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e9);
  const u={uT:{value:null},uR:{value:new THREE.Vector4()},uGrey:{value:0},uMode:{value:0},uSrc:{value:null},uL:{value:0},uK:{value:0},uDeep:{value:new THREE.Vector3(...(index.deep||[.0035,.0095,.023]))}};
  const mat=new THREE.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,vertexShader:'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`precision highp sampler2DArray;varying vec2 v;uniform sampler2D uT;uniform sampler2DArray uSrc;uniform vec4 uR;uniform int uGrey,uMode;uniform float uL,uK;uniform vec3 uDeep;
    float g(vec2 p,float k){return dot(texture(uT,vec2(p.x,(clamp(p.y,.0005,.9995)+k)*.25)).rgb,vec3(.299,.587,.114));}
    void main(){vec2 p=uR.xy+v*uR.zw;   // v runs down the rows as the tile does
      if(uMode==1){gl_FragColor=uGrey==1?vec4(0.,1.,0.,1.):vec4(pow(uDeep/.6,vec3(1./2.2)),1.);return;}
      if(uMode==2){vec4 c=textureLod(uSrc,vec3(p,uL),0.);if(uGrey==1)c.r=clamp((c.r-128./255.)*uK+128./255.,0.,1.);gl_FragColor=c;return;}
      gl_FragColor=uGrey==1?vec4(g(p,1.),g(p,2.),g(p,3.),1.):vec4(texture(uT,vec2(p.x,clamp(p.y,.0005,.9995)*.25)).rgb,1.);}`});
  const quad=new THREE.Mesh(tri,mat),sc=new THREE.Scene();sc.add(quad);quad.frustumCulled=false;
  // ---------- tiles. the files stay as they came (some 100 KB each); a decoded one is 16 MB, so only a few are open at a time, and only until all of their squares are drawn. what questions need is kept as numbers (up to 1.6 MB, mostly far less), for the few tiles near by
  const tiles=new Map(),OPEN=()=>ctx.q.tier>1?6:LEAN.coarse&&ctx.game?.phase==='flight'&&!full?2:LEAN.open;   // while flying, two at a time are quick enough and keep the peak low
  let tick=0,live=0,full=false;
  const get=(l,i,j)=>{const id=LV[l].k+i+'_'+j;let q=tiles.get(id);if(!q){q={id,l,i,j,used:0,blob:null,bmp:null,tex:null,num:null,bad:false,dec:null,cnt:null};tiles.set(id,q);q.got=ctx.blob(`data/${LV[l].k}/${i}_${j}.webp`).then(b=>{q.blob=b},e=>{console.warn('tile',id,e);q.bad=true})}q.used=++tick;return q};
  const RAW={colorSpaceConversion:'none',premultiplyAlpha:'none'},SH=512,SN=4*TP/SH;   // a tile goes to the graphics card in strips, one a picture: 16 MB at once is a hitch one can see
  const decode=q=>q.dec??=(async()=>{live++;try{const b=await createImageBitmap(q.blob,RAW),s=[];for(let k=0;k<SN;k++)s.push(await createImageBitmap(b,0,k*SH,TP,SH,RAW));b.close?.();q.up=0;q.bmp=s}catch(e){q.bad=true;live--}})();
  const drop=q=>{if(u.uT.value===q.tex)u.uT.value=null;q.tex?.dispose();q.tex=null;for(const b of q.bmp)b.close?.();q.bmp=q.dec=null;q.up=0;live--};
  const send=(q,all)=>{if(!q.tex){const t=q.tex=new THREE.DataTexture(null,TP,TP*4);t.flipY=false;t.generateMipmaps=false;t.minFilter=t.magFilter=THREE.LinearFilter;t.colorSpace=THREE.NoColorSpace;t.source.dataReady=false;t.needsUpdate=true;R.initTexture(t)}
    R.state.bindTexture(gl.TEXTURE_2D,R.properties.get(q.tex).__webglTexture);R.state.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);R.state.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);R.state.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);R.state.pixelStorei(gl.UNPACK_ALIGNMENT,4);
    do{const b=q.bmp[q.up];gl.texSubImage2D(gl.TEXTURE_2D,0,0,q.up*SH,gl.RGBA,gl.UNSIGNED_BYTE,b);b.close?.();q.up++}while(all&&q.up<SN)};
  const count=q=>q.cnt??=(async()=>{await q.got;if(q.bad)return;await single(async()=>{const b=await createImageBitmap(q.blob,0,TP,TP,TP*3,{colorSpaceConversion:'none',premultiplyAlpha:'none'}),c=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(TP,TP*3):Object.assign(document.createElement('canvas'),{width:TP,height:TP*3}),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(b,0,0);b.close?.();const o=new Uint8Array(TP*TP*1.5),H=TP/2;   // distance to the shore in full, depth and plants at half the size
    
    for(let r=0,k=0;r<TP*3;r+=128){const d=x.getImageData(0,r,TP,128).data;for(let i=0;i<d.length;i+=4,k++){const v=d[i]*.299+d[i+1]*.587+d[i+2]*.114+.5;if(k<TP*TP)o[k]=v;else{const x=k%TP,y=(k/TP|0)%TP;if(!(x&1||y&1))o[TP*TP+(k<TP*TP*2?0:H*H)+(y>>1)*H+(x>>1)]=v}}await new Promise(f=>setTimeout(f))}c.width=c.height=0;q.num=squares(o)})})().catch(e=>{console.warn('tile',q.id,e);q.cnt=null});
  const tidy=()=>{const n=[...tiles.values()].filter(q=>q.num).sort((a,b)=>b.used-a.used);n.slice(ctx.q.tier>1?20:12).forEach(q=>{q.num=q.cnt=null});if(tiles.size>90)[...tiles.values()].filter(q=>q.blob&&!q.bmp&&!q.dec&&!q.num&&!q.cnt).sort((a,b)=>a.used-b.used).slice(0,tiles.size-70).forEach(q=>tiles.delete(q.id))};
  // ---------- which square of the world lies in each square of the textures
  const cells=LV.map(()=>Array.from({length:CN*CN},()=>({i:NaN,j:NaN,full:false})));
  const drawCell=(l,ci,cj,mode,tex)=>{const L=LV[l],x=mod(ci,CN)*CELL,y=mod(cj,CN)*CELL;u.uMode.value=mode;
    if(mode===0){const ti=Math.floor(ci*L.cell/L.S),tj=Math.floor(cj*L.cell/L.S);u.uT.value=tex;u.uR.value.set((ci*L.cell-ti*L.S)/L.S,(cj*L.cell-tj*L.S)/L.S,L.cell/L.S,L.cell/L.S)}
    if(mode===2){const M=LV[l+1],w=M.mpp*N;u.uL.value=l+1;u.uK.value=4;u.uR.value.set(mod(ci*L.cell,w)/w,mod(cj*L.cell,w)/w,L.cell/w,L.cell/w)}
    for(const[g,rt]of[[0,col],[1,gre]]){
      if(mode===2){u.uSrc.value=(g?gre:col).texture;blit(l,g,x,y);continue}
      u.uSrc.value=null;u.uGrey.value=g;rt.viewport.set(x,y,CELL,CELL);rt.scissorTest=false;R.setRenderTarget(rt,l);R.render(sc,cam)}};
  // reading a texture while drawing into another layer of it is not allowed, so the coarse stand-in goes through a small extra picture
  const tmp=new THREE.WebGLRenderTarget(CELL,CELL,{depthBuffer:false}),cu={uT:{value:tmp.texture}},cm=new THREE.ShaderMaterial({uniforms:cu,depthTest:false,depthWrite:false,vertexShader:mat.vertexShader,fragmentShader:'varying vec2 v;uniform sampler2D uT;void main(){gl_FragColor=texture(uT,v);}'});
  const blit=(l,g,x,y)=>{u.uGrey.value=g;quad.material=mat;R.setRenderTarget(tmp);R.render(sc,cam);quad.material=cm;u.uSrc.value=null;const rt=g?gre:col;rt.viewport.set(x,y,CELL,CELL);R.setRenderTarget(rt,l);R.render(sc,cam);quad.material=mat};
  let dirty=false,centre=[0,0];
  const step=(X,Z,budget)=>{centre=[X,Z];const old=R.getRenderTarget(),ac=R.autoClear,need=new Set();R.autoClear=false;let done=0,wait=0,sent=false;
    for(let l=2;l>=0;l--){const L=LV[l];   // the window: 8 x 8 squares round the aircraft, the middle within half a square
      const off=[Math.round(X/L.cell)-CN/2,Math.round(Z/L.cell)-CN/2];L.win=[(off[0]+CN/2)*L.cell,(off[1]+CN/2)*L.cell];
      const todo=[];for(let b=0;b<CN;b++)for(let a=0;a<CN;a++){const ci=off[0]+a,cj=off[1]+b,q=cells[l][mod(cj,CN)*CN+mod(ci,CN)];if(q.i!==ci||q.j!==cj||!q.full)todo.push([Math.hypot(ci+.5-X/L.cell,cj+.5-Z/L.cell),ci,cj,q])}
      todo.sort((a,b)=>a[0]-b[0]);
      for(const[,ci,cj,q]of todo){const ti=Math.floor(ci*L.cell/L.S),tj=Math.floor(cj*L.cell/L.S),fresh=q.i!==ci||q.j!==cj;
        if(!have[l].has(ti+'_'+tj)){if(done>=budget&&!fresh)continue;drawCell(l,ci,cj,1);q.i=ci;q.j=cj;q.full=true;done++;dirty=true;continue}
        const t=get(l,ti,tj);if(t.bmp&&t.up<SN&&(budget>=64||!sent)){sent=true;send(t,budget>=64)}if(t.bmp&&t.up===SN&&done<budget){drawCell(l,ci,cj,0,t.tex);q.i=ci;q.j=cj;q.full=true;done++;dirty=true;continue}
        if(!t.bad){wait++;need.add(t.id);if(t.blob&&!t.dec&&live<OPEN())decode(t)}if(fresh){drawCell(l,ci,cj,l<2?2:1);q.i=ci;q.j=cj;q.full=false;dirty=true}}}
    for(const t of tiles.values())if(t.bmp&&!need.has(t.id))drop(t);
    if(dirty&&(done===0||done<budget)){dirty=false;for(const rt of[col,gre]){const p=R.properties.get(rt.texture);R.state.bindTexture(gl.TEXTURE_2D_ARRAY,p.__webglTexture);gl.generateMipmap(gl.TEXTURE_2D_ARRAY)}}
    R.setRenderTarget(old);R.autoClear=ac;tidy();place();return wait+(done>=budget?1:0)};
  // where the windows lie, seen from the floating origin
  const place=()=>LV.forEach((L,l)=>{const w=L.mpp*N;if(!L.win)return;U.uChW.value[l].set(L.win[0]-ctx.org.X,L.win[1]-ctx.org.Z,L.half,1/w);U.uChO.value[l].set(mod(ctx.org.X,w),mod(ctx.org.Z,w),0,0)});
  // ---------- questions. at() answers at once from what is there (finest level first), or says open sea. need() fetches the fine tiles round a place first
  const read=(l,X,Z,o)=>{const L=LV[l],fx=X/L.mpp-.5,fz=Z/L.mpp-.5,x0=Math.floor(fx),z0=Math.floor(fz),a=fx-x0,b=fz-z0;let sd=0,de=0,ve=0;
    for(let k=0;k<4;k++){const px=x0+(k&1),pz=z0+(k>>1),i=Math.floor(px/TP),j=Math.floor(pz/TP),w=(k&1?a:1-a)*(k>>1?b:1-b);if(!w)continue;if(!have[l].has(i+'_'+j)){sd+=0*w;de+=255*w;continue}const q=tiles.get(L.k+i+'_'+j);if(!q?.num){if(q)count(q);return false}q.used=++tick;const n=q.num,x=px-i*TP,y=pz-j*TP;sd+=pick(n,0,5,x,y)*w;de+=pick(n,1024,4,x>>1,y>>1)*w;ve+=pick(n,1280,4,x>>1,y>>1)*w}
    o.sd=(sd-128)*[.8,3.2,12.8][l];de/=255;o.depth=de*de*40;const land=o.sd>0;o.veg=land?ve/255:0;o.surf=land?0:ve/255;o.lvl=l;o.y=land?landY(o.sd):bedY(o.sd,o.depth);return true};
  const at=(X,Z,o={})=>{for(let l=0;l<3;l++)if(read(l,X,Z,o))return o;o.sd=-100;o.depth=40;o.veg=o.surf=0;o.y=-40;o.lvl=3;return o};
  const need=async(X,Z,r=600,l=0)=>{const S=LV[l].S,w=[];for(let j=Math.floor((Z-r)/S);j<=Math.floor((Z+r)/S);j++)for(let i=Math.floor((X-r)/S);i<=Math.floor((X+r)/S);i++)if(have[l].has(i+'_'+j))w.push(count(get(l,i,j)));await Promise.all(w)};
  // numbers for where the aircraft and the camera are, asked for before they are needed
  const near=()=>Promise.all([ctx.ac&&ctx.game?.phase!=='menu'?need(ctx.ac.X,ctx.ac.Z,2500):0,need(ctx.view.X,ctx.view.Z,1500),need(ctx.view.X,ctx.view.Z,4000,1),need(ctx.view.X,ctx.view.Z,4000,2)]);
  // everything near, all levels: before the first picture
  // only the last call counts: two of them, for two places, would take the textures from each other over and over
  // and always round the camera, wherever the aircraft stands: update() does the same every picture
  let filling=0;const fill=async on=>{const me=++filling,t0=performance.now();let left;full=true;while(me===filling&&(left=step(ctx.view.X,ctx.view.Z,64))&&performance.now()-t0<6e4){if(typeof on==='function')on(left);await new Promise(f=>setTimeout(f,16))}if(me===filling){full=false;await near()}};
  let turn=0;
  return{at,need,fill,place,update(){step(ctx.view.X,ctx.view.Z,ctx.q.tier>1?6:3);if(!(++turn%40))near()},get centre(){return centre},has:(X,Z)=>have[0].has(Math.floor(X/10240)+'_'+Math.floor(Z/10240)),tiles}}
