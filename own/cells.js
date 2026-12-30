// The map: small pictures that hold only the shape of the islands, how deep the sea is, where plants and dark patches are, and where the reefs end (data/tiles.json: 65 squares of 5 km as WebP; data/atoll.webp: all of it, coarse).
// Everything one sees is worked out from them here, square by square, for the squares round the eye and no others: colours, heights, plants, rocks.
// Three rings: 5 m, 20 m and 80 m a dot. Funadhoo and Farukolhu have drawings of their own at 5 m (data/home), and those come first.
const {min,max,floor,round,abs,sqrt,exp,hypot}=Math,clamp=(x,a,b)=>min(b,max(a,x)),mix=(a,b,t)=>a+(b-a)*t,step=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
export const LEVELS=[5,20,80],CELL=128,N=1024,EDGE=N/CELL;
const curve=(x,X,Y)=>{if(x<=X[0])return Y[0];for(let i=1;i<X.length;i++)if(x<X[i])return mix(Y[i-1],Y[i],(x-X[i-1])/(X[i]-X[i-1]));return Y[Y.length-1]};
// from the guide's depth to ours, measured on the two finished islands; and how high plants stand
const DROP=x=>curve(-x,[8,25,73,138,190],[0,5.5,13,26,60]);
const DEEP=new Float32Array(256),TALL=new Uint8Array(256),SOIL=new Float32Array(256*3);
for(let i=0;i<256;i++){const d=(i/255)**2*40;DEEP[i]=curve(d,[0,.5,.95,1.6,2.5,4,6.5,10,16,25,31],[.25,.5,.82,1.4,2.6,3.6,5.6,13,25,50,60]);TALL[i]=curve(i,[30,80,140,200,240],[0,.7,2,4,7])/8.5*255;
  for(let c=0;c<3;c++)SOIL[i*3+c]=curve(i,[16,80,144,208,245],[[190,165,149,124,84],[183,161,149,131,107],[164,142,130,113,82]][c])}
// noise without seams, 0 to 1, from one small table
const NT=256,noiseT=new Float32Array(NT*NT);{let s=7;for(let i=0;i<NT*NT;i++){s=Math.imul(s^s>>>15,2246822519)+i|0;s=Math.imul(s^s>>>13,3266489917);noiseT[i]=((s^s>>>16)>>>0)/4294967296}}
export const noise=(x,z)=>{const i=floor(x),j=floor(z);let a=x-i,b=z-j;a=a*a*(3-2*a);b=b*b*(3-2*b);const p=(j&255)*NT,q=(j+1&255)*NT,m=i&255,n=i+1&255;return(noiseT[p+m]*(1-a)+noiseT[p+n]*a)*(1-b)+(noiseT[q+m]*(1-a)+noiseT[q+n]*a)*b};
const H16=new Uint16Array(1<<16);   // half floats by a table over the step of 1/256 from -128 to 128
{const f=new Float32Array(1),u=new Int32Array(f.buffer);for(let i=0;i<65536;i++){f[0]=(i-32768)/256;const x=u[0],s=x>>16&0x8000,e=(x>>23&255)-112,m=x&0x7fffff;H16[i]=e<=0?(e<-10?s:s|(m|0x800000)>>14-e):s|e<<10|m>>13}}
const half=v=>H16[clamp(round(v*256)+32768,0,65535)];

const grey=async(b,w,h)=>{const i=await createImageBitmap(b,{colorSpaceConversion:'none',premultiplyAlpha:'none'}),c=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(i.width,i.height):Object.assign(document.createElement('canvas'),{width:i.width,height:i.height}),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(i,0,0);const d=x.getImageData(0,0,i.width,i.height).data,o=new Uint8Array(i.width*i.height);for(let k=0;k<o.length;k++)o[k]=d[k*4+1];c.width=c.height=0;i.close?.();return o};
const rgb=async b=>{const i=await createImageBitmap(b,{colorSpaceConversion:'none',premultiplyAlpha:'none'}),c=Object.assign(document.createElement('canvas'),{width:i.width,height:i.height}),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(i,0,0);const n=i.width*i.height,o=new Uint8Array(n*3);for(let r=0,k=0;r<i.height;r+=64){const h=min(64,i.height-r),d=x.getImageData(0,r,i.width,h).data;for(let q=0;q<d.length;q+=4){o[k++]=d[q];o[k++]=d[q+1];o[k++]=d[q+2]}}c.width=c.height=0;i.close?.();return o};

export async function openMap({file}){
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
  // are the pictures for this square here? asks for them if not
  const ready=(l,ci,cj)=>{const S=CELL*LEVELS[l],x0=ci*S,z0=cj*S;let ok=true;
    if(l<2)for(let j=floor((z0-30)/info.tile);j<=floor((z0+S+30)/info.tile);j++)for(let i=floor((x0-30)/info.tile);i<=floor((x0+S+30)/info.tile);i++){const t=tile(i,j);if(t&&!t.d)ok=false}
    const h=which(x0,z0,x0+S,z0+S);if(h&&home?.hb!==h){callHome(h);if(l<2)ok=false}
    for(let b=floor((z0-90)/RG);b<=floor((z0+S+90)/RG);b++)for(let a=floor((x0-90)/RG);a<=floor((x0+S+90)/RG);a++){const r=region(a,b);if(r&&!r.head)ok=false}
    if(l===0&&ok)for(let b=floor((z0-30)/10240);b<=floor((z0+S+30)/10240);b++)for(let a=floor((x0-30)/10240);a<=floor((x0+S+30)/10240);a++)if(vec(a,b)===undefined)ok=false;return ok};
  // ---------- a square: what the graphics card gets, and numbers for questions. rough: only from the picture of the whole atoll
  const M=CELL+1;
  // how green the ground round a runway is: what the satellite saw, in clumps and bare spots
  const gv_=(x,z,d)=>clamp((V[2]/255*1.35+(noise(x/23,z/23)-.5)*.42+(noise(x/7+3,z/7)-.5)*.30)*step(6,-14,d)+.34,0,1);
  function make(l,ci,cj,rough){const mpp=LEVELS[l],i0=ci*CELL,j0=cj*CELL,useT=l<2&&!rough,Hs=new Float32Array(M*M),SD=new Int8Array(M*M),shape=new Uint16Array(CELL*CELL*4),look=new Uint8Array(CELL*CELL*4),kind=new Uint8Array(CELL*CELL*4),wave=new Uint8Array(M*M),veg=new Uint8Array(M*M),edge=new Uint8Array(M*M),wet=new Uint8Array(M*M),open=new Uint8Array(M*M),turf=new Uint8Array(M*M),mine=new Uint8Array(M*M),dark=new Uint8Array(M*M);TI=TJ=RI=RJ=NaN;let any=false,top=-60;const HB=home?.hb,hx1=HB?.x1,hz1=HB?.z1,bk=l===0?kept(ci,cj):null,FL=flats.filter(f=>{const r=f.hl+f.hw+80,X=(i0+CELL/2)*mpp,Z=(j0+CELL/2)*mpp,h=CELL/2*mpp+r;return abs(f.X-X)<h&&abs(f.Z-Z)<h});
    for(let j=0;j<M;j++)for(let i=0;i<M;i++){const x=(i0+i+.5)*mpp,z=(j0+j+.5)*mpp,o=j*M+i,q=(j*CELL+i)*4,inn=i<CELL&&j<CELL;let y=-60,sd,stl=0,sea,L0,L1,L2,pl=0,wv,ee,dk=0,bs=0,own=false;
      if(home&&x>HB.X0&&z>HB.Z0&&x<hx1&&z<hz1){const h=floor((z-HB.Z0)/5)*HB.nx+floor((x-HB.X0)/5),k=h*3,hy=(home.s[k]*256+home.s[k+1])/65535*70-60;if(hy>-59.4){own=true;y=hy;sd=home.s[k+2]-128;const m=home.m,kk=home.k,ll=home.l;bs=m[k]/255;stl=m[k+1]/255;dk=m[k+2];pl=kk[k];wv=kk[k+1];ee=kk[k+2];L0=ll[k];L1=ll[k+1];L2=ll[k+2];if(HB.male){const s_=(overOne(4,x,z)-128)*40;sea=1-.92*mix(step(-2500,4200,s_),step(0,1500,s_),step(-190,-90,(ee-100)*2))}else sea=step(-500,900,x+26700+(z+218910)*.13)}}
      if(!own){useT?fromTiles(x,z):fromOver(x,z);ee=V[3];const e=(ee-100)*2,ins=(V[4]-128)*40;sd=(V[0]-128)*.8;
        // outside of the ring the ocean, inside it calm; waves break on the side of a reef that looks out
        sea=1-.92*mix(step(-2500,4200,ins),step(0,1500,ins),step(-190,-90,e));wv=255*step(900,300,ins);stl=V[5]/255;
        const deep=ee<4&&sd<=-60;if(stl<.1)stl=0;
        if(deep){L0=134;L1=130;L2=103}
        else{const n1=noise(x/19,z/19),n2=noise(x/67+9,z/67),n3=noise(x/310,z/310+5);if(l===0&&abs(sd)<40)sd+=(n1-.5)*4+(noise(x/8,z/8)-.5)*1.6;
          if(bk&&inn&&sd>0){const b=bk[j*CELL+i];if(b)V[2]=0}const v=V[2];if(sd>0){y=1.52*(1-exp(-sd/13))+(n2-.5)*.5*step(12,40,sd);const w=clamp(v*(1+(n1-.5)*.3),0,255)|0;pl=TALL[w]*(.78+.44*n2);if(sd<7)pl*=sd/7;const g=.95+.10*n3;const wh=1+.15*step(34,12,sd)*step(110,30,w);L0=min(236,SOIL[w*3]*g*wh);L1=min(233,SOIL[w*3+1]*g*wh*1.012);L2=min(222,SOIL[w*3+2]*g*wh*1.045)}
          else{const D=max(DEEP[V[1]|0]*(.93+.14*n2),DROP(e)),bank=-sd*.045+max(0,-sd-18)*.12+max(0,-sd-55)*3;y=-min(D,bank);if(stl>.4)y=max(y,-1.1);dk=v*step(-6,-26,sd)*step(3.4,2.2,D);
            const t=step(1.2,3.2,D),g=(.955+.11*n3)*(1-.06*(n1-.5)),r=step(70,10,e),d=dk/255;L0=mix(mix(186,150,max(t,r)),70,d*.55)*g;L1=mix(mix(182,146,max(t,r)),84,d*.55)*g;L2=mix(mix(160,122,max(t,r)),58,d*.55)*g;const s=step(-40,-6,sd);L0=mix(L0,206,s);L1=mix(L1,202,s);L2=mix(L2,186,s);if(D>14){L0=134;L1=130;L2=103}}}}
      for(const f of FL){const dx=x-f.X,dz=z-f.Z,d=max(abs(dx*f.ux+dz*f.uz)-f.hl,abs(dz*f.ux-dx*f.uz)-f.hw);if(d>46)continue;if(f.tint){/* only green: the island has its own drawing */if(d<6&&sd>12){const g=gv_(x,z,d)*step(12,26,sd)*(1-step(20,90,V[2]));if(g>.02){const lo=min(1,g/.45);L0=mix(L0,mix(134,92,max(0,(g-.45)/.55)),lo);L1=mix(L1,mix(132,108,max(0,(g-.45)/.55)),lo);L2=mix(L2,mix(86,56,max(0,(g-.45)/.55)),lo)}}continue}const t=step(4,46,d);if(sd>0||d<4&&!f.soft){y=mix(f.y,max(y,-3),sd>0?t:step(0,5,d));if(d<6){const gv=gv_(x,z,d),lo=min(1,gv/.45),hi=max(0,(gv-.45)/.55);sd=max(sd,20);pl=0;stl=0;dk=0;V[2]=0;L0=mix(mix(172,128,lo),88,hi);L1=mix(mix(163,128,lo),106,hi);L2=mix(mix(136,82,lo),54,hi)}}}
      turf[o]=y>.3&&sd>4&&pl<30?clamp((2*L1-L0-L2-18)*4.6,0,255):0;Hs[o]=y;SD[o]=clamp(sd,-128,127);wave[o]=wv;edge[o]=ee;wet[o]=stl*255;open[o]=sea*255;dark[o]=y<0?dk:0;veg[o]=own?0:V[2]*(sd>0?1:0);mine[o]=own?1:0;if(y>-59)any=true;if(y>top)top=y;
      if(inn){shape[q]=half(y);shape[q+1]=half(clamp(sd,-127,127));shape[q+2]=half(sea);shape[q+3]=half(stl>.004?stl:-bs);look[q]=L0;look[q+1]=L1;look[q+2]=L2;look[q+3]=255;kind[q]=pl;kind[q+1]=wv;kind[q+2]=clamp(ee,0,255);kind[q+3]=dk}}
    return{l,ci,cj,rough:!!rough,H:Hs,SD,shape,look,kind,wave,veg,edge,wet,open,turf,mine,dark,any,top}}
  // one square of 5 km close up, for the page's map: 10 m a dot, 512 dots a side. undefined: not here yet, null: only ocean
  const sheet=(i,j)=>{const t=tile(i,j);if(!t)return null;if(!t.d)return;const K=info.n,D=t.d,p=new Uint8ClampedArray(K*K*4);for(let k=0;k<K*K;k++){const sd=(D[k]-128)*.8,q=k*4;let c;if(sd>0)c=D[2*K*K+k]>70&&sd>6?[mix(104,58,clamp(D[2*K*K+k]/220,0,1)),mix(146,104,clamp(D[2*K*K+k]/220,0,1)),78]:[240,229,196];
      else{const d=DEEP[D[K*K+k]],t=clamp(d/5,0,1),u=clamp((d-5)/30,0,1);c=[mix(mix(150,46,t),12,u),mix(mix(226,164,t),62,u),mix(mix(214,184,t),92,u)]}p[q]=c[0];p[q+1]=c[1];p[q+2]=c[2];p[q+3]=255}return{data:p,n:K,size:info.tile}};
  return{info,flats,vec,which,get HB(){return home?.hb??HBS[0]},sheet,ready,make,tidy,leave,near,get home(){return home},stats:()=>({tiles:tiles.size,regions:regs.size,home:!!home})}}

// ---------- ground above the water, as triangles. part: which part of the square, in dots; lowest line of dots that counts
export function ground(c,a0,b0,n,CX,CZ){const mpp=LEVELS[c.l],id=new Int32Array((n+1)*(n+1)).fill(-1),P=[],I=[],H=c.H,x0=c.ci*CELL+a0,z0=c.cj*CELL+b0;
  const put=(i,j)=>{const k=j*(n+1)+i;if(id[k]<0){id[k]=P.length/3;P.push((x0+i+.5)*mpp-CX,max(H[(b0+j)*M_+a0+i],-1.6),(z0+j+.5)*mpp-CZ)}return id[k]};
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const o=(b0+j)*M_+a0+i;if(max(H[o],H[o+1],H[o+M_],H[o+M_+1])<-1)continue;const p=put(i,j),q=put(i+1,j),r=put(i,j+1),s=put(i+1,j+1);I.push(p,r,q,q,r,s)}
  return I.length?{P:new Float32Array(P),I:new Uint32Array(I)}:null}
const M_=CELL+1;
const dice=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
// who grows where, counted on Farukolhu: by the distance to the shore, on the reef side and on the lagoon side. palm, leaning palm, broadleaf, magoo, kuredhi, pandanus
const MIX=[[9,[.01,0,.05,.30,.44,.20],[.02,.08,.04,.56,.22,.08]],[20,[.02,0,.12,.70,.09,.07],[.10,.05,.08,.52,.18,.07]],[40,[.06,.01,.42,.29,.12,.10],[.25,.03,.22,.33,.10,.07]],[999,[.14,.015,.50,.27,.003,.075],[.27,.03,.36,.27,.003,.067]]];
// plants of a square at 5 m: x, y, z, size | turn, tint, kind, 0
export function plants(c,CX,CZ){const r=dice(c.ci*7919+c.cj*104729),X=[],Q=[],x0=c.ci*CELL,z0=c.cj*CELL;
  for(let j=0;j<CELL;j++)for(let i=0;i<CELL;i++){const o=j*M_+i;if(c.mine[o])continue;const sd=c.SD[o],v=c.veg[o]/255;if(sd<3)continue;let lam=v<.3?0:1.55*v**1.6*min(1,(sd-1)/7);const loose=v<.5&&sd>8&&sd<34&&c.wave[o]<140&&noise((x0+i)/9,(z0+j)/9)>.52;if(loose)lam=max(lam,.075);if(!lam)continue;let n=floor(lam)+(r()<lam%1?1:0);
    while(n-->0){const x=(x0+i+r())*5,z=(z0+j+r())*5,w=c.wave[o]/255,row=MIX.find(m=>sd<m[0]),grove=noise(x/85+3,z/85);let k=3,u=r(),t=0;const W=[0,1,2,3,4,5].map(q=>mix(row[2][q],row[1][q],w)*(q<2?max(.1,(grove-.35)*4.2):1)),all=W.reduce((a,b)=>a+b);u*=all;for(k=0;k<5;k++){t+=W[k];if(u<t)break}
      if(loose&&v<.3)k=r()<.62?(r()<.3?1:0):3;if(c.wet[o]>25&&sd<14)k=6;const y=c.H[o];X.push(x-CX,(k===6?max(y,-.3):y)-.05,z-CZ,.70+.5*r());Q.push(r()*6.2832,clamp(.25+.5*noise(x/40,z/40)+.35*(r()-.5),0,1),k,0)}}
  return X.length?{X:new Float32Array(X),Q:new Float32Array(Q)}:null}
// broken reef rock along the shore that takes the waves
export function stones(c,CX,CZ){const r=dice(c.ci*15485863+c.cj*32452843),X=[],Q=[],x0=c.ci*CELL,z0=c.cj*CELL;
  for(let j=0;j<CELL;j++)for(let i=0;i<CELL;i++){const o=j*M_+i;if(c.mine[o])continue;const sd=c.SD[o],e=(c.edge[o]-100)*2;if(sd<-9||sd>5||c.wave[o]<150||c.wet[o]>10||e>210)continue;const x=(x0+i)*5,z=(z0+j)*5,p=step(.42,.68,noise(x/120+7,z/120)*.7+noise(x/31,z/31)*.3)*step(210,120,e);if(p<=.02)continue;
    for(let n=0;n<3;n++)if(r()<p*.55){const k=n===1?2:1,s=k===1?.45+.9*r()*r():.15+.3*r();X.push(x+r()*5-CX,c.H[o]-s*.11,z+r()*5-CZ,s);Q.push(r()*6.2832,r(),k,0)}}
  return X.length?{X:new Float32Array(X),Q:new Float32Array(Q)}:null}
// where drops fly over the breakers
export function drops(c,CX,CZ){const r=dice(c.ci*49979687+c.cj*67867967),P=[],x0=c.ci*CELL,z0=c.cj*CELL;for(let j=0;j<CELL;j++)for(let i=0;i<CELL;i++){const o=j*M_+i,e=(c.edge[o]-100)*2;if(e<-6||e>26||c.wave[o]<120||r()>.42)continue;P.push((x0+i+r())*5-CX,(z0+j+r())*5-CZ,r(),r())}return P.length?new Float32Array(P):null}
