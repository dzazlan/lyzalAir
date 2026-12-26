// The map: the whole country as a satellite picture that can be dragged and pinched, from all 870 km of it down to single reefs. Drawn on a 2D canvas, only when something changed.
// Far out it shows data/strip.webp, closer the same chart tiles the world is made of (40 m, then 10 m a pixel).
import {TONE} from './ui-tone.js';import {LEAN} from './lean.js';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),SANS='"Instrument Sans",system-ui,sans-serif';
const LV=[{k:'t',mpp:10},{k:'m',mpp:40}];

// what every map shares: the strip, the list of tiles, tiles made ready for the screen
export async function atlas(ctx){
  const A={img:null,info:{X0:-65000,Z0:-333000,mpp:160,w:812,h:5437},sea:'#0a2a44',have:{t:new Set,m:new Set},tiles:new Map,on:new Set};
  const list=ctx.json('data/tiles.json').then(j=>{for(const k of['t','m'])A.have[k]=new Set(j[k]||[])}).catch(()=>{});
  const pic=(async()=>{A.info=await ctx.json('data/strip.json');const b=await ctx.blob('data/strip.webp');A.img=await createImageBitmap(b);if(LEAN.coarse){const c=A.img;A.img=await createImageBitmap(c,{resizeWidth:c.width>>1,resizeHeight:c.height>>1,resizeQuality:'high'});c.close?.()}
    // the colour of the open sea at the edge of the picture, for everything beyond it
    const c=document.createElement('canvas');c.width=c.height=8;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(A.img,0,0,A.img.width*.02,A.img.height,0,0,4,8);x.drawImage(A.img,A.img.width*.98,0,A.img.width*.02,A.img.height,4,0,4,8);
    const d=x.getImageData(0,0,8,8).data,m=[0,1,2].map(k=>{const v=[];for(let i=k;i<d.length;i+=4)v.push(d[i]);return v.sort((a,b)=>a-b)[v.length>>1]});A.sea=`rgb(${m})`})().catch(e=>console.warn('strip',e));
  await Promise.all([list,pic]);
  // a tile holds light, not a picture: TONE turns each channel into what the strip looks like. It is made as large as it is shown (z dots), two at a time.
  // Everything in view fits the budget by itself: earlier, more tiles could be in view than were kept, and the map made the same ones over and over until the tablet gave up.
  const wait=[];let busy=0;const room=()=>(LEAN.coarse?A.wide?26e6:5e6:60e6);
  const next=()=>{while(busy<2&&wait.length){const t=wait.pop();if(!A.tiles.has(t.id)||t.seen<A.turn-1&&!t.cv){A.tiles.delete(t.id);continue}busy++;make(t).catch(()=>{t.bad=true;t.making=false}).finally(()=>{busy--;next()})}};
  const make=async t=>{const z=t.want,q={colorSpaceConversion:'none'};if(z<1024)Object.assign(q,{resizeWidth:z,resizeHeight:z,resizeQuality:'medium'});
    const b=await createImageBitmap(await ctx.blob(`data/${t.k}/${t.i}_${t.j}.webp`),0,0,1024,z<1024?1021:1024,q),c=document.createElement('canvas');c.width=c.height=z;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(b,0,0);b.close?.();const d=x.getImageData(0,0,z,z),p=d.data,[r,g,u]=TONE;for(let k=0;k<p.length;k+=4){p[k]=r[p[k]];p[k+1]=g[p[k+1]];p[k+2]=u[p[k+2]]}x.putImageData(d,0,0);if(z===1024)x.drawImage(c,0,1021,1024,1,0,1022,1024,2);   // the lowest rows carry a tint of the picture packed below
    t.making=false;if(!A.tiles.has(t.id)){c.width=0;return}if(t.cv)t.cv.width=0;else t.born=performance.now();t.cv=c;t.z=z;tidy();for(const f of A.on)f()};
  // the ones not in view go first, the longest unused before the others
  const tidy=()=>{let sum=0;for(const t of A.tiles.values())if(t.cv)sum+=t.z*t.z*4;if(sum<=room())return;for(const t of [...A.tiles.values()].filter(t=>t.cv&&t.seen<A.turn).sort((a,b)=>a.used-b.used)){sum-=t.z*t.z*4;t.cv.width=0;A.tiles.delete(t.id);if(sum<=room())return}};
  A.turn=0;
  A.tile=(l,i,j,z=1024)=>{const k=LV[l].k,id=k+i+'_'+j;let t=A.tiles.get(id);if(!t){if(!A.have[k].has(i+'_'+j))return null;t={id,k,i,j,cv:null,z:0,want:z,used:0,born:0,seen:0,making:false,bad:false};A.tiles.set(id,t)}
    t.used=performance.now();t.seen=A.turn;if(!t.bad&&!t.making&&t.z<z){t.making=true;t.want=z;wait.push(t);next()}return t};
  // gives the memory back (up to 50 MB) when the map is put away
  A.release=()=>{A.wide=false;wait.length=0;for(const t of A.tiles.values())if(t.cv)t.cv.width=0;A.tiles.clear()};
  // draws the country: X0,Z0 is the world at the upper left corner, s css px per metre, k device px per css px
  A.draw=(x,W,H,X0,Z0,s,k)=>{x.setTransform(k,0,0,k,0,0);x.fillStyle=A.sea;x.fillRect(0,0,W,H);const I=A.info;let more=false;
    if(A.img){const dx=(I.X0-X0)*s,dz=(I.Z0-Z0)*s,w=I.w*I.mpp*s,h=I.h*I.mpp*s;x.imageSmoothingQuality='high';x.imageSmoothingEnabled=true;
      // only the part in view: phones do not like very large scaled pictures
      const a=Math.max(0,-dx/w),b=Math.min(1,(W-dx)/w),c=Math.max(0,-dz/h),d=Math.min(1,(H-dz)/h),iw=A.img.width,ih=A.img.height;if(b>a&&d>c)x.drawImage(A.img,a*iw,c*ih,(b-a)*iw,(d-c)*ih,dx+a*w,dz+c*h,(b-a)*w,(d-c)*h);
      // its left and right edges melt into the open sea
      for(const[e,q]of[[dx,1],[dx+w,-1]]){const f=Math.min(26,w*.07);if(e+f<0||e-f>W)continue;const g=x.createLinearGradient(e,0,e+q*f,0);g.addColorStop(0,A.sea);g.addColorStop(1,A.sea.replace('rgb','rgba').replace(')',',0)'));x.fillStyle=g;x.fillRect(Math.min(e,e+q*f),dz,f,h)}}
    A.turn++;
    for(let l=1;l>=0;l--){const L=LV[l],S=L.mpp*1024;if(s*k<(l?1/100:1/30))continue;
      let n=0;for(let j=Math.floor(Z0/S);j<=Math.floor((Z0+H/s)/S);j++)for(let i=Math.floor(X0/S);i<=Math.floor((X0+W/s)/S);i++)if(A.have[L.k].has(i+'_'+j))n++;
      const dots=S*s*k;let z=dots<=380?256:dots<=760?512:1024;while(z>128&&n*z*z*4>room()*(l?.4:.6))z>>=1;
      for(let j=Math.floor(Z0/S);j<=Math.floor((Z0+H/s)/S);j++)for(let i=Math.floor(X0/S);i<=Math.floor((X0+W/s)/S);i++){const t=A.tile(l,i,j,z);if(!t?.cv)continue;const a=clamp((performance.now()-t.born)/260,0,1);if(a<1)more=true;x.globalAlpha=a;const p=Math.floor((i*S-X0)*s*k)/k,q=Math.floor((j*S-Z0)*s*k)/k,r=Math.floor(((i+1)*S-X0)*s*k)/k,u=Math.floor(((j+1)*S-Z0)*s*k)/k;x.drawImage(t.cv,p,q,r-p,u-q)}
      x.globalAlpha=1}
    return more};
  return A}

// a map one can move. o: {sites, atolls:[{name,X,Z,n}], pad(){t,r,b,l} what is covered by panels, pick(site), state(){from,to,plane,has(code)}}
export function mapView(A,cv,o){
  const x=cv.getContext('2d'),M={cx:0,cz:0,s:.001,dirty:true},ptr=new Map;let W=1,H=1,k=1,vel=[0,0],fly=null,raf=0,open=false,tap=null,last=0;
  const S=()=>o.pad?.()||{t:0,r:0,b:0,l:0},mid=()=>{const p=S();return[p.l+(W-p.l-p.r)/2,p.t+(H-p.t-p.b)/2]},smin=()=>{const p=S();return Math.min((H-p.t-p.b)/9.0e5,(W-p.l-p.r)/1.6e5)};
  const toScr=(X,Z)=>{const[a,b]=mid();return[(X-M.cx)*M.s+a,(Z-M.cz)*M.s+b]},toWld=(u,v)=>{const[a,b]=mid();return[(u-a)/M.s+M.cx,(v-b)/M.s+M.cz]};
  const hold=()=>{const I=A.info;M.s=clamp(M.s,smin(),.11);M.cx=clamp(M.cx,I.X0,I.X0+I.w*I.mpp);M.cz=clamp(M.cz,I.Z0,I.Z0+I.h*I.mpp)};
  const kick=M.kick=()=>{M.dirty=true;if(open&&!raf)raf=requestAnimationFrame(frame)};A.on.add(kick);
  const size=()=>{const r=cv.getBoundingClientRect();if(!r.width)return;W=r.width;H=r.height;k=Math.min(devicePixelRatio||1,2.5);const w=Math.round(W*k),h=Math.round(H*k);if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}};
  const zoom=(u,v,f)=>{const[X,Z]=toWld(u,v);M.s=clamp(M.s*f,smin(),.11);const[a,b]=mid();M.cx=X-(u-a)/M.s;M.cz=Z-(v-b)/M.s;hold();kick()};
  // glides to a view. a long way goes out, across and in again
  M.go=(cx,cz,s,ms=700)=>{s=clamp(s,smin(),.11);if(matchMedia('(prefers-reduced-motion:reduce)').matches||!open||ms<=0){Object.assign(M,{cx,cz,s});fly=null;hold();kick();return}
    const d=Math.hypot(cx-M.cx,cz-M.cz),out=Math.min(1,Math.min(W,H)*.7/Math.max(1,d*Math.max(M.s,s)));fly={a:[M.cx,M.cz,Math.log(M.s)],b:[cx,cz,Math.log(s)],dip:Math.log(Math.max(out,smin()/Math.min(M.s,s)*.9)),t:performance.now(),ms:ms*(1+.35*Math.min(3,-Math.log(out)))};kick()};
  M.all=ms=>{const I=A.info;M.go(-36000,I.Z0+I.h*I.mpp/2,smin(),ms)};
  M.fit=(pts,ms,max=.004)=>{const p=S(),a=pts.map(q=>q.X),b=pts.map(q=>q.Z),x0=Math.min(...a),x1=Math.max(...a),z0=Math.min(...b),z1=Math.max(...b),w=W-p.l-p.r-90,h=H-p.t-p.b-90;M.go((x0+x1)/2,(z0+z1)/2,Math.min(w/Math.max(1,x1-x0),h/Math.max(1,z1-z0),max),ms)};
  M.open=()=>{open=true;size();hold();kick()};M.close=()=>{open=false;fly=null;ptr.clear();vel=[0,0];A.release()};M.size=()=>{size();hold();kick()};
  const ease=t=>t<.5?4*t*t*t:1-(-2*t+2)**3/2;
  // ---------- names that do not touch each other
  const wid=new Map,tw=(f,t)=>{const id=f+t;let w=wid.get(id);if(w===undefined){x.font=f;w=x.measureText(t).width;wid.set(id,w)}return w};
  const halo=(t,u,v,c)=>{x.lineJoin='round';x.lineWidth=3.5;x.strokeStyle='rgba(4,26,40,.72)';x.strokeText(t,u,v);x.fillStyle=c;x.fillText(t,u,v)};
  function frame(now){raf=0;if(!open)return;const dt=Math.min(.05,(now-last)/1000);last=now;let more=false;
    if(fly){const t=clamp((now-fly.t)/fly.ms,0,1),e=ease(t),{a,b}=fly;M.cx=a[0]+(b[0]-a[0])*e;M.cz=a[1]+(b[1]-a[1])*e;M.s=Math.exp(a[2]+(b[2]-a[2])*e+Math.min(0,fly.dip)*Math.sin(Math.PI*t));if(t>=1)fly=null;else more=true}
    else if(!ptr.size&&Math.hypot(...vel)>4){M.cx-=vel[0]*dt/M.s;M.cz-=vel[1]*dt/M.s;const f=Math.exp(-dt*4.2);vel=[vel[0]*f,vel[1]*f];hold();more=true}
    const[X0,Z0]=toWld(0,0);if(A.draw(x,W,H,X0,Z0,M.s,k))more=true;const st=o.state(),km=M.s*1000,box=[],hit=(a,b,c,d)=>{for(const q of box)if(a<q[2]&&c>q[0]&&b<q[3]&&d>q[1])return true;box.push([a,b,c,d]);return false};
    // the way from here to there
    if(st.from&&st.to&&st.from!==st.to){const p=toScr(st.from.X,st.from.Z),q=toScr(st.to.X,st.to.Z);x.lineCap='round';x.beginPath();x.moveTo(...p);x.lineTo(...q);x.lineWidth=5;x.strokeStyle='rgba(4,26,40,.45)';x.stroke();x.lineWidth=2.5;x.strokeStyle='#ff6b52';x.stroke()}
    x.textBaseline='middle';const r=clamp(1.7+km*.55,2,6),F=(w,z)=>`${w} ${z}px ${SANS}`,seen=[];
    for(const s of o.sites){const p=toScr(s.X,s.Z);if(p[0]<-20||p[1]<-20||p[0]>W+20||p[1]>H+20)continue;const on=st.to===s,fr=st.from===s,dim=!on&&!fr&&o.dim?.(s);seen.push([s,p,on?5:fr?4:s.kind==='hub'?3:s.kind==='airport'?1:0]);
      x.globalAlpha=dim?.28:1;x.beginPath();x.arc(p[0],p[1],on||fr?r+2.5:r,0,7);x.fillStyle=on?'#ff6b52':st.has(s.code)?'#9fe5df':fr?'#fff':'rgba(255,255,255,.92)';x.lineWidth=on||fr?2:1.2;x.strokeStyle=on?'#fff':'rgba(4,26,40,.7)';x.fill();x.stroke();if(fr&&!on){x.beginPath();x.arc(p[0],p[1],r-.5,0,7);x.fillStyle='#0b3a55';x.fill()}x.globalAlpha=1}
    if(!o.noScale)hit(W-S().r-112,H-S().b-44,W,H-S().b-8);   // no name on the scale
    // names: the chosen two always, then the others as there is room; atolls while the country is small, out in the open sea beside them
    seen.sort((a,b)=>b[2]-a[2]);for(const[s,p,w]of seen){if(w<4&&(km<1.5||o.dim?.(s)))continue;const f=F(w>3?650:550,w>3?16:14),t=w>3?s.short:s.short,l=tw(f,t),R=p[0]+l+16<W-S().r;const a=R?p[0]+r+7:p[0]-r-7-l;if(w<4&&(a<4||p[1]<S().t))continue;if(hit(a-3,p[1]-9,a+l+3,p[1]+9)&&w<4)continue;x.font=f;x.textAlign='left';halo(t,a,p[1],'#fff')}
    if(km<2.6)for(const a of o.atolls){const f=F(500,14),l=tw(f,a.name),p=toScr(a.X,a.Z),I=A.info;a.box=null;for(const west of a.X<-20000?[true,false]:[false,true]){const e=km<1.15?toScr(west?I.X0:I.X0+I.w*I.mpp,a.Z)[0]:p[0]+(west?-1:1)*(18+(a.w||a.r)*M.s),u=west?e-8-l:e+8;if(u<S().l+4||u+l>W-S().r-4||p[1]<S().t+8||p[1]>H-S().b-8)continue;if(hit(u-4,p[1]-9,u+l+4,p[1]+9))continue;x.font=f;x.textAlign='left';x.globalAlpha=.86;halo(a.name,u,p[1],'#dff3f1');x.globalAlpha=1;a.box=[u-6,p[1]-16,u+l+6,p[1]+16];break}}else for(const a of o.atolls)a.box=null;
    // a scale: how long a round number of kilometres is
    {const want=90/M.s/(o.unit?.()||1000),b=10**Math.floor(Math.log10(want)),n=[5,2,1].map(q=>q*b).find(q=>q<=want)||b,l=n*(o.unit?.()||1000)*M.s,u=W-S().r-16,v=H-S().b-20;if(!o.noScale){x.strokeStyle='#fff';x.lineWidth=1.5;x.beginPath();x.moveTo(u-l,v-4);x.lineTo(u-l,v);x.lineTo(u,v);x.lineTo(u,v-4);x.stroke();x.font=F(500,13);x.textAlign='right';halo(`${n} ${o.unitName?.()||'km'}`,u,v-13,'#fff')}}
    if(st.plane){const p=toScr(st.plane.X,st.plane.Z);x.save();x.translate(...p);x.rotate(st.plane.hdg);x.beginPath();x.moveTo(0,-13);x.lineTo(8,10);x.lineTo(0,5.5);x.lineTo(-8,10);x.closePath();x.fillStyle='#fff';x.strokeStyle='rgba(4,26,40,.8)';x.lineWidth=2;x.stroke();x.fill();x.restore()}
    M.dirty=false;if(more||st.live)kick()}
  // ---------- fingers, mouse, wheel, keys
  cv.addEventListener('pointerdown',e=>{cv.setPointerCapture?.(e.pointerId);ptr.set(e.pointerId,[e.offsetX,e.offsetY]);fly=null;vel=[0,0];tap=ptr.size===1?{u:e.offsetX,v:e.offsetY,t:e.timeStamp}:null});
  cv.addEventListener('pointermove',e=>{const p=ptr.get(e.pointerId);if(!p){const s=at(e.offsetX,e.offsetY,14);cv.style.cursor=s?'pointer':'grab';return}const q=[e.offsetX,e.offsetY];
    if(tap&&Math.hypot(q[0]-tap.u,q[1]-tap.v)>9)tap=null;
    if(ptr.size===1){const d=[q[0]-p[0],q[1]-p[1]];if(!tap){M.cx-=d[0]/M.s;M.cz-=d[1]/M.s;hold()}const dt=Math.max(4,e.timeStamp-(p[2]||e.timeStamp-16))/1000;vel=[vel[0]*.6+d[0]/dt*.4,vel[1]*.6+d[1]/dt*.4]}
    else{const other=[...ptr.entries()].find(a=>a[0]!==e.pointerId)[1],d0=Math.hypot(p[0]-other[0],p[1]-other[1]),d1=Math.hypot(q[0]-other[0],q[1]-other[1]),m0=[(p[0]+other[0])/2,(p[1]+other[1])/2],m1=[(q[0]+other[0])/2,(q[1]+other[1])/2];M.cx-=(m1[0]-m0[0])/M.s;M.cz-=(m1[1]-m0[1])/M.s;vel=[0,0];zoom(m1[0],m1[1],d1/Math.max(20,d0))}
    q.push(e.timeStamp);ptr.set(e.pointerId,q);kick()});
  const at=(u,v,far)=>{let b=null,d=far;for(const s of o.sites){if(o.dim?.(s))continue;const p=toScr(s.X,s.Z),q=Math.hypot(p[0]-u,p[1]-v);if(q<d){d=q;b=s}}return b};let dbl=0;
  const up=e=>{if(!ptr.delete(e.pointerId))return;if(tap&&e.type==='pointerup'&&e.timeStamp-tap.t<500){const s=at(tap.u,tap.v,e.pointerType==='mouse'?16:26),a=o.atolls.find(a=>a.box&&tap.u>a.box[0]&&tap.u<a.box[2]&&tap.v>a.box[1]&&tap.v<a.box[3]);
      if(a&&!(s&&M.s>.0008))M.go(a.X,a.Z,Math.min(W,H)*.42/Math.max(9000,a.r),900);else if(s&&(M.s>.0008||e.pointerType==='mouse'))o.pick(s);else if(e.timeStamp-dbl<350||M.s<=.0008){const[X,Z]=toWld(tap.u,tap.v);M.go(X,Z,M.s*(M.s<=.0008?4:2.4),500);dbl=0}else dbl=e.timeStamp}
    if(e.timeStamp-(tap?.t??0)>9e9)vel=[0,0];tap=null;kick()};
  cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  cv.addEventListener('wheel',e=>{e.preventDefault();fly=null;zoom(e.offsetX,e.offsetY,Math.exp(-e.deltaY*(e.ctrlKey?.012:e.deltaMode?.05:.0022)))},{passive:false});
  cv.addEventListener('keydown',e=>{const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(d){M.go(M.cx+d[0]*W*.25/M.s,M.cz+d[1]*H*.25/M.s,M.s,250);e.preventDefault()}else if(e.key==='+'||e.key==='=')M.go(M.cx,M.cz,M.s*1.7,250);else if(e.key==='-')M.go(M.cx,M.cz,M.s/1.7,250);else return;e.stopPropagation()});
  M.zoomBy=f=>M.go(M.cx,M.cz,M.s*f,300);
  return M}
