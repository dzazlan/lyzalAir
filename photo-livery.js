// Side-on photograph -> normalized fuselage and tail layers. The foreground
// mask is supplied by the paint shop's local background-removal routine.
export function analysePhoto(data,w,h){
 let minX=w,minY=h,maxX=-1,maxY=-1;const rows=new Uint32Array(h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(data[(y*w+x)*4+3]>140){
  minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);rows[y]++;
 }
 if(maxX-minX<10||maxY-minY<4)return null;
 const width=maxX-minX+1,height=maxY-minY+1;
 let bodyTop=-1,bodyBottom=-1,peak=0;for(let y=minY;y<=maxY;y++)peak=Math.max(peak,rows[y]);
 for(let y=minY;y<=maxY;y++)if(rows[y]>=Math.max(width*.34,peak*.60)){
  if(bodyTop<0)bodyTop=y;bodyBottom=y;
 }
 if(bodyTop<0||bodyBottom-bodyTop<3){bodyTop=minY+height*.30;bodyBottom=minY+height*.82;}
 let left=0,right=0;
 for(let y=minY;y<bodyTop;y++)for(let x=minX;x<=maxX;x++){
  if(data[(y*w+x)*4+3]<=140)continue;const u=(x-minX)/width;
  if(u<.35)left++;if(u>.65)right++;
 }
 const nose=left>right?'right':'left';
 return {minX,minY,maxX,maxY,width,height,bodyTop,bodyBottom:Math.min(h,bodyBottom+1),nose,
  confident:width>=height*2.1&&Math.max(left,right)>Math.min(left,right)*1.3&&!(minX===0&&maxX===w-1&&minY===0&&maxY===h-1)};
}

// Find continuous horizontal spans of the actual fin, not a fixed fraction of
// the entire photo. Tiny gaps from background removal / UV seams are tolerated.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const distance=(a,i,b,j)=>Math.abs(a[i]-b[j])+Math.abs(a[i+1]-b[j+1])+Math.abs(a[i+2]-b[j+2]);
const alpha=(data,w,x,y)=>data[(y*w+x)*4+3];
export function finProfile(data,w,h,top,bottom,left,right){
 top=clamp(Math.floor(top),0,h-1);bottom=clamp(Math.ceil(bottom),top+1,h);
 left=clamp(Math.floor(left),0,w-1);right=clamp(Math.ceil(right),left+1,w);
 const rows=[];
 for(let y=top;y<bottom;y++){
  let best=null,start=-1,last=-1;
  const finish=()=>{if(start>=0&&(!best||last+1-start>best.r-best.l))best={l:start,r:last+1,y};};
  for(let x=left;x<right;x++)if(alpha(data,w,x,y)>100){
   if(start<0||x-last>3){finish();start=x;}last=x;
  }
  finish();if(best&&best.r-best.l>=2)rows.push(best);
 }
 if(rows.length<3)return null;
 // Interpolate holes, but avoid anchoring to a single stray pixel above the tail.
 while(rows.length>3&&rows[1].y-rows[0].y>3)rows.shift();
 const first=rows[0].y,last=rows[rows.length-1].y,spans=[];
 let n=0;
 for(let y=first;y<=last;y++){
  while(n+1<rows.length&&rows[n+1].y<=y)n++;
  const a=rows[n],b=rows[Math.min(n+1,rows.length-1)],t=b.y===a.y?0:(y-a.y)/(b.y-a.y);
  spans.push({l:a.l+(b.l-a.l)*t,r:a.r+(b.r-a.r)*t});
 }
 return {top:first,bottom:last+1,spans};
}
const spanAt=(p,t)=>p.spans[clamp(Math.floor(t*p.spans.length),0,p.spans.length-1)];
const makeCanvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};

// A clean, uniform-color fin often has a distinct logo. Extract the complete
// contrast artwork as one patch so letters and emblem proportions survive
// a change in tail sweep. Multicolor / edge-to-edge graphics use row fitting.
export function isolatedTailLogo(data,w,p){
 const colors=new Map();let total=0;
 for(let y=p.top+1;y<p.bottom-1;y++){
  const {l,r}=p.spans[y-p.top];
  for(let x=Math.ceil(l+2);x<r-2;x++){
   const i=(y*w+x)*4;if(data[i+3]<200)continue;
   const k=((data[i]>>5)<<6)|((data[i+1]>>5)<<3)|(data[i+2]>>5),v=colors.get(k)||[0,0,0,0];
   v[0]++;v[1]+=data[i];v[2]+=data[i+1];v[3]+=data[i+2];colors.set(k,v);total++;
  }
 }
 if(!total)return null;
 const dominant=[...colors.values()].sort((a,b)=>b[0]-a[0])[0];
 if(dominant[0]<total*.48)return null;
 const base=dominant.slice(1).map(v=>Math.round(v/dominant[0]));
 let l=w,r=0,t=p.bottom,b=p.top,count=0,edge=0;
 for(let y=p.top+1;y<p.bottom-1;y++){
  const s=p.spans[y-p.top];
  for(let x=Math.ceil(s.l+1);x<s.r-1;x++){
   const i=(y*w+x)*4;if(data[i+3]<180||distance(data,i,base,0)<75)continue;
   l=Math.min(l,x);r=Math.max(r,x+1);t=Math.min(t,y);b=Math.max(b,y+1);count++;
   if(x<s.l+3||x>=s.r-3)edge++;
  }
 }
 if(count<Math.max(7,total*.012)||count>total*.49||r-l<3||b-t<3||edge>count*.12)return null;
 l=Math.max(0,l-1);r=Math.min(w,r+1);t=Math.max(p.top,t-1);b=Math.min(p.bottom,b+1);
 // A coherent logo box must really fit inside the source fin.
 for(let y=t;y<b;y++){const s=p.spans[y-p.top];if(l<s.l||r>s.r)return null;}
 return {l,r,t,b,base};
}

// Local contrast strokes on the fuselage. Compare against the paint immediately
// above and below rather than assume an airline's title is always black.
// Group neighbouring glyphs into whole words / emblems before unflipping them.
export function letteringRegions(data,w,h,body){
 const l=Math.max(0,Math.floor(body.minX)),r=Math.min(w,Math.ceil(body.maxX+1)),
       t=Math.max(0,Math.floor(body.bodyTop)),b=Math.min(h,Math.ceil(body.bodyBottom)),
       bh=b-t,bw=r-l;
 if(bh<8||bw<12)return [];
 const mask=new Uint8Array(w*h),seen=new Uint8Array(w*h);
 const ds=[Math.max(2,Math.round(bh*.19)),Math.max(3,Math.round(bh*.36))];
 for(let y=t+2;y<b-2;y++)for(let x=l+2;x<r-2;x++){
  const i=(y*w+x)*4;if(data[i+3]<170)continue;
  for(const d of ds){
   const ya=y-d,yb=y+d;if(ya<t||yb>=b)continue;
   const a=(ya*w+x)*4,c=(yb*w+x)*4;
   if(data[a+3]<170||data[c+3]<170)continue;
   if(distance(data,a,data,c)<95&&distance(data,i,data,a)>85&&distance(data,i,data,c)>85){mask[y*w+x]=1;break;}
  }
 }
 const components=[];
 for(let y=t;y<b;y++)for(let x=l;x<r;x++){
  const start=y*w+x;if(!mask[start]||seen[start])continue;
  const stack=[start];seen[start]=1;let x0=x,x1=x+1,y0=y,y1=y+1,n=0;
  while(stack.length){
   const k=stack.pop(),px=k%w,py=Math.floor(k/w);n++;x0=Math.min(x0,px);x1=Math.max(x1,px+1);y0=Math.min(y0,py);y1=Math.max(y1,py+1);
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    const nx=px+dx,ny=py+dy;if(nx<l||nx>=r||ny<t||ny>=b)continue;
    const j=ny*w+nx;if(mask[j]&&!seen[j]){seen[j]=1;stack.push(j);}
   }
  }
  const cw=x1-x0,ch=y1-y0;
  // Skip full-length cheatlines and wide background features.
  if(n>=2&&ch>=2&&cw<=Math.max(bh*2,bw*.18)&&ch<=bh*.88)components.push({l:x0,r:x1,t:y0,b:y1,n});
 }
 const join=(a,c)=>({l:Math.min(a.l,c.l),r:Math.max(a.r,c.r),t:Math.min(a.t,c.t),b:Math.max(a.b,c.b),n:a.n+c.n});
 const groups=[];
 for(const c of components.sort((a,b)=>a.l-b.l)){
  let g=c;
  for(let i=groups.length-1;i>=0;i--){
   const a=groups[i],gap=Math.max(0,g.l-a.r,a.l-g.r),overlap=Math.min(a.b,g.b)-Math.max(a.t,g.t),
    hg=Math.min(a.b-a.t,g.b-g.t),vc=Math.abs((a.t+a.b-g.t-g.b)/2);
   const xover=Math.min(a.r,g.r)-Math.max(a.l,g.l),vgap=Math.max(0,a.t-g.b,g.t-a.b);
   if((gap<=Math.max(3,bh*.55)&&(overlap>=hg*.25||vc<bh*.12))||(xover>0&&vgap<=bh*.18)){g=join(a,g);groups.splice(i,1);}
  }
  groups.push(g);
 }
 const margin=Math.max(2,Math.round(bh*.09));
 return groups.filter(g=>g.r-g.l>=3&&g.b-g.t>=3&&g.n>=4)
  .map(g=>({l:Math.max(l,g.l-margin),r:Math.min(r,g.r+margin),t:Math.max(t,g.t-margin),b:Math.min(b,g.b+margin)}));
}

function logoPlacement(logo,source,dest,opposite){
 const sh=source.bottom-source.top,dh=dest.bottom-dest.top;
 const sy=(logo.t+logo.b)/2,cy=dest.top+(sy-source.top)/sh*dh;
 const ss=spanAt(source,(sy-source.top)/sh),ds=spanAt(dest,(cy-dest.top)/dh);
 const f=clamp(((logo.l+logo.r)/2-ss.l)/(ss.r-ss.l),0,1);
 const x=ds.l+(opposite?1-f:f)*(ds.r-ds.l);
 const width=(logo.r-logo.l)*(ds.r-ds.l)/(ss.r-ss.l),height=(logo.b-logo.t)*dh/sh;
 for(let k=1;k>=.35;k-=.05){
  const w=width*k,h=height*k,t=cy-h/2,b=cy+h/2;
  if(t<dest.top||b>dest.bottom)continue;
  let left=0,right=Infinity;
  for(let y=Math.floor(t);y<Math.ceil(b);y++){
   const s=spanAt(dest,(y-dest.top)/dh);left=Math.max(left,s.l);right=Math.min(right,s.r);
  }
  if(right-left>=w+1)return {x:clamp(x-w/2,left+.5,right-w-.5),y:t,w,h};
 }
 return null;
}
function targetFin(info,side,template,W,H){
 const left=side?0:W*info.finU,right=side?W*(1-info.finU):W;
 const top=info.finTop*H,bottom=info.ftop*H;
 if(template){
  const {width:w,height:h}=template;
  const p=finProfile(template.getContext('2d').getImageData(0,0,w,h).data,w,h,top-2,bottom,left-2,right+2);
  if(p)return p;
 }
 // For unusually sparse model UVs, retain a conservative fin area.
 const t=clamp(Math.floor(top),0,H-1),b=clamp(Math.ceil(bottom),t+1,H);
 return {top:t,bottom:b,spans:Array.from({length:b-t},()=>({l:left,r:right}))};
}
function drawTail(ctx,canvas,source,dest,logo,opposite){
 let paint=canvas,place=logo&&logoPlacement(logo,source,dest,opposite);
 if(place){
  paint=makeCanvas(canvas.width,canvas.height);const x=paint.getContext('2d');x.drawImage(canvas,0,0);
  x.fillStyle='rgb('+logo.base.join(',')+')';x.fillRect(logo.l,logo.t,logo.r-logo.l,logo.b-logo.t);
 }
 const dh=dest.bottom-dest.top,sh=source.bottom-source.top;
 // Use the actual fin sweep on each side; read the artwork left-to-right on
 // both sides. Unlike a flip, this never reverses the sequence of glyphs.
 for(let y=dest.top;y<dest.bottom;y++){
  const t=(y-dest.top+.5)/dh,sy=clamp(source.top+t*sh-.5,source.top,source.bottom-1),s=spanAt(source,t),d=spanAt(dest,t);
  ctx.drawImage(paint,s.l,sy,Math.max(1,s.r-s.l),1,d.l,y,Math.max(1,d.r-d.l),1);
 }
 if(place)ctx.drawImage(canvas,logo.l,logo.t,logo.r-logo.l,logo.b-logo.t,place.x,place.y,place.w,place.h);
 return !!place;
}

export function photoLayers(canvas,info,orientation='auto',both=true,options={}){
 const {width:w,height:h}=canvas,ctx=canvas.getContext('2d',{willReadFrequently:true});
 const data=ctx.getImageData(0,0,w,h).data,a=analysePhoto(data,w,h);
 if(!a)throw Error('No clear aircraft foreground. Try adjusting background removal.');
 const nose=orientation==='auto'?a.nose:orientation,correct=nose==='left'?0:1;
 const W=1024,H=256,result={analysis:a,layers:{},previews:{},lettering:[],tailAligned:false,logoAligned:false};
 const source=finProfile(data,w,h,a.minY,a.bodyTop,nose==='left'?a.minX+a.width*.55:a.minX,nose==='left'?a.maxX+1:a.minX+a.width*.45);
 const logo=source&&isolatedTailLogo(data,w,source);
 const regions=letteringRegions(data,w,h,a);
 // User-specified boxes supplement automatic detection; merge overlaps so a
 // word is never overwritten by a second, smaller correction.
 for(const z of options.regions||[]){
  const p={l:clamp(z.l,a.minX,a.maxX+1),r:clamp(z.r,a.minX,a.maxX+1),t:clamp(z.t,a.bodyTop,a.bodyBottom),b:clamp(z.b,a.bodyTop,a.bodyBottom)};
  if(p.r-p.l>2&&p.b-p.t>2)regions.push(p);
 }
 let merged=true;
 while(merged){merged=false;outer:for(let i=0;i<regions.length;i++)for(let j=i+1;j<regions.length;j++){
  const p=regions[i],q=regions[j];if(p.l<q.r&&q.l<p.r&&p.t<q.b&&q.t<p.b){regions[i]={l:Math.min(p.l,q.l),r:Math.max(p.r,q.r),t:Math.min(p.t,q.t),b:Math.max(p.b,q.b)};regions.splice(j,1);merged=true;break outer;}
 }}
 result.lettering=regions;result.tailAligned=!!source;result.logoAligned=!!logo;
 const top=info.ftop*H,bottom=info.fbot*H,bh=Math.max(1,a.bodyBottom-a.bodyTop);
 const sx=W/a.width,sy=Math.max(1,bottom-top)/bh;
 for(const side of both?[0,1]:[correct]){
  const out=makeCanvas(W,H),x=out.getContext('2d'),opposite=side!==correct;
  x.imageSmoothingQuality='high';
  x.save();if(opposite){x.translate(W,0);x.scale(-1,1);}
  x.drawImage(canvas,a.minX,a.bodyTop,a.width,bh,0,top,W,Math.max(1,bottom-top));x.restore();
  if(opposite)for(const p of regions){
   const dx=W-(p.r-a.minX)*sx,dy=top+(p.t-a.bodyTop)*sy,dw=(p.r-p.l)*sx,dh=(p.b-p.t)*sy;
   x.clearRect(dx,dy,dw,dh);
   x.drawImage(canvas,p.l,p.t,p.r-p.l,p.b-p.t,dx,dy,dw,dh);
  }
  // Tail is applied last, independently of body text and stripes.
  if(source){const fitted=drawTail(x,canvas,source,targetFin(info,side,options.templates?.[side],W,H),logo,opposite);result.logoAligned=result.logoAligned&&fitted;}
  result.previews[side]=out;
  if(!options.previewOnly)result.layers[side]=out.toDataURL('image/png');
 }
 return result;
}
