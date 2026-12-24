// The paint of the hidden aircraft, drawn here line by line after liyelaa jehun, the turned and engraved lacquer of Thulhaadhoo: red, black and yellow, black leaves cut out to the yellow below.
// One picture holds all parts. AT: where each lies (pixels of 2048: x, y, w, h) and how many metres it covers. stunt-plane.js reads it with the same numbers.
export const AT={body:[0,0,2048,640,6.08,1.5],top:[0,648,2048,580,3.41,1.45],low:[0,1236,2048,380,3.41,1.45],fin:[0,1624,500,424,1.16,1.42],stab:[512,1624,588,424,1.32,.88],shoe:[1112,1624,440,424,1,1],nose:[1564,1624,476,424,1,1]};
export const NAME='Painted after the lacquer work of Thulhaadhoo';
const {PI,sin,cos,abs,floor,sqrt,min,max,hypot}=Math,TAU=2*PI,RED='#b51a0c',BLK='#0c0a09',YEL='#e8b325';
export function art(size=2048){
  const cv=document.createElement('canvas');cv.width=cv.height=size;const c=cv.getContext('2d'),K=size/2048;
  // f draws in metres: x along the part, y across it. everything outside is cut off
  const part=(n,f)=>{const[x,y,w,h,mx,my]=AT[n];c.save();c.scale(K,K);c.beginPath();c.rect(x-3,y-3,w+6,h+6);c.clip();c.translate(x,y);c.scale(w/mx,h/my);f(mx,my);c.restore()};
  const box=(col,x,y,w,h)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
  // thin rings, as the turner cuts them while the piece runs on the lathe: [place, width, colour]
  const rings=(l,H)=>{for(const[x,w,col]of l)box(col,x-w/2,-.02,w,H+.04)};
  // ---------- one leaf of the engraver: a comma that runs out into a curl, with lines cut along it down to the yellow
  const comma=(x,y,dir,len,wid,curl,lw)=>{const n=72,P=[];let a=dir,X=x,Y=y;for(let i=0;i<=n;i++){const t=i/n;P.push([X,Y,a]);a+=curl*(.25+2.25*t*t)/n;const s=len/n*(1.25-.95*t*t);X+=cos(a)*s;Y+=sin(a)*s}
    const W=t=>wid*Math.pow(sin(PI*Math.pow(t,.55)),.85)*(1-.35*t),at=(t,q)=>{const i=min(n-1e-6,max(0,t*n)),k=floor(i),f=i-k,A=P[k],Q=P[k+1],h=A[2]+(Q[2]-A[2])*f;return[A[0]+(Q[0]-A[0])*f-sin(h)*q,A[1]+(Q[1]-A[1])*f+cos(h)*q]},run=(q,t0,t1,m=28)=>{for(let i=0;i<=m;i++){const t=t0+(t1-t0)*i/m,z=at(t,W(t)*q);i?c.lineTo(...z):c.moveTo(...z)}};
    c.beginPath();run(1,0,1,40);for(let i=40;i>=0;i--)c.lineTo(...at(i/40,-W(i/40)));c.closePath();c.fillStyle=BLK;c.fill();c.strokeStyle=YEL;c.lineJoin=c.lineCap='round';c.lineWidth=lw;c.stroke();
    c.strokeStyle='#dcae3a';c.lineWidth=lw*.42;const m=max(2,Math.round(wid/lw/2.6));for(let k=-m;k<=m;k++){const q=k/(m+.8);c.beginPath();run(q,.10+.16*abs(q),.93-.34*abs(q));c.stroke()}
    return{at:(t,q)=>at(t,W(t)*q),dir:t=>P[Math.round(t*n)][2]}};
  // a scroll: one great comma with smaller ones breaking off its back like the crest of a wave
  const scroll=(x,y,dir,len,wid,curl,lw,N=4)=>{const g=curl>0?-1:1,M=comma(x,y,dir,len,wid,curl,lw);for(let k=N-1;k>=0;k--){const t=.10+.62*k/N,p=M.at(t,g*.55);comma(p[0],p[1],M.dir(t)+g*(.95-.25*t),len*(.36-.20*t),wid*(.80-.35*t),g*-(2.6+t),lw)}comma(x,y,dir,len,wid,curl,lw)};
  const flower=(x,y,r,n=8,A=BLK,B=YEL,C=RED)=>{for(let i=0;i<n;i++){const a=i/n*TAU;c.save();c.translate(x,y);c.rotate(a);c.beginPath();c.moveTo(0,0);c.bezierCurveTo(r*.45,-r*.42,r*.85,-r*.30,r,0);c.bezierCurveTo(r*.85,r*.30,r*.45,r*.42,0,0);c.fillStyle=A;c.fill();c.strokeStyle=B;c.lineWidth=r*.055;c.stroke();for(const q of[-.13,0,.13]){c.beginPath();c.moveTo(r*.25,0);c.quadraticCurveTo(r*.55,r*q*1.5,r*.84,r*q*.5);c.lineWidth=r*.03;c.stroke()}c.restore()}c.beginPath();c.arc(x,y,r*.24,0,TAU);c.fillStyle=C;c.fill();c.strokeStyle=B;c.lineWidth=r*.06;c.stroke()};
  // a band of foliage: a stem that swings from edge to edge, a curled leaf in each swing, smaller ones in the corners. L along, H across
  const foliage=(L,H,cells)=>{box(YEL,0,0,L,H);const p=L/cells,lw=H*.0115,g=H*.155;
    // small leaves everywhere, blown along between the scrolls
    for(let j=6;j>=0;j--)for(let i=-2;i<L/g+2;i++){const x=(i+(j&1)*.5)*g,y=j*g*1.04,k=sin(x/p*PI)*.9;comma(x,y,k+(j<3.2?-.35:.35),H*.36,H*.052,(j<3.2?2.6:-2.6),lw)}
    for(let i=-2;i<=cells+1;i++){const s=i%2?1:-1,x=i*p,y=v=>H*(s>0?v:1-v);scroll(x-p*.35,y(.13),s>0?.05:-.05,p*2.3+H*.25,H*.080,s*6.6,lw*1.15,6);flower(x+p*.80,y(.52),H*.095,8,BLK,YEL,RED)}
    c.strokeStyle=BLK;c.lineWidth=H*.035;c.strokeRect(-1,H*.0175,L+2,H*(1-.035))};
  const turned=(x,y,w,h,f)=>{c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.translate(x,y);f(w,h);c.restore()},upright=(x,w,H,cells)=>turned(x,0,w,H,()=>{c.transform(0,1,1,0,0,0);foliage(H,w,cells)});   // the band runs across the part, as round a vase
  const group=(x,d=1)=>[[x,.050,BLK],[x+d*.050,.016,YEL],[x+d*.082,.012,BLK],[x+d*.150,.014,BLK],[x+d*.172,.010,YEL]];
    part('body',(L,H)=>{box(RED,0,0,L,H);rings([[.03,.09,BLK],[.095,.014,YEL],[.135,.012,BLK],...group(.40,-1),[1.60,.05,BLK],...group(1.58,1),...group(2.55,1),...group(3.42,-1),[3.60,.02,YEL]],H);upright(.42,1.14,H,3);upright(3.66,.92,H,4);rings([[.415,.022,BLK],[3.655,.022,BLK],[4.585,.022,BLK],[4.63,.018,YEL],[4.68,.012,BLK]],H);box(BLK,5.02,0,1.2,H);rings([[5.02,.02,YEL],[5.10,.05,RED],[5.18,.012,YEL],[5.52,.02,YEL],[5.58,.05,RED]],H)});
    part('top',(L,H)=>{box(RED,0,0,L,H);rings([[.42,.03,BLK],[.455,.014,YEL],[.50,.014,BLK],[.60,.014,BLK],[.63,.012,YEL]],H);upright(.86,1.36,H,2.5);rings([[.85,.035,BLK],[2.225,.035,BLK],[2.27,.018,YEL],[2.32,.016,BLK],[2.44,.016,BLK],[2.47,.014,YEL],[2.66,.05,BLK],[2.71,.018,YEL]],H);box(BLK,2.98,-.1,1,H+.2);rings([[2.98,.022,YEL],[3.06,.05,RED],[3.13,.014,YEL]],H)});
    part('low',(L,H)=>{for(let i=0;i<6;i++){box([RED,BLK][i%2],.1+i*.55,-.1,.56,H+.2);rings([[.1+i*.55,.03,YEL]],H)}box(RED,-.1,-.1,.2,H+.2)});
    part('fin',(L,H)=>{box(RED,0,0,L,H);turned(0,.36,L,.62,(w,h)=>foliage(w,h,3));for(const y of[.34,1.0])box(BLK,-.1,y-.016,L+.2,.032);for(const y of[.29,1.05])box(YEL,-.1,y-.007,L+.2,.014);for(const y of[.25,1.09,1.16])box(BLK,-.1,y-.006,L+.2,.012);box(BLK,-.1,-.1,L+.2,.24);box(YEL,-.1,.15,L+.2,.014)});
    part('stab',(L,H)=>{box(RED,0,0,L,H);upright(.34,.56,H,3);rings([[.33,.03,BLK],[.91,.03,BLK],[.95,.014,YEL],[.99,.012,BLK],[.28,.014,YEL]],H);box(BLK,1.10,-.1,.5,H+.2);rings([[1.10,.016,YEL]],H)});
    part('shoe',()=>{box(RED,0,0,1,1);for(const[y,h,col]of[[.18,.10,BLK],[.30,.03,YEL],[.40,.24,BLK],[.38,.03,YEL],[.65,.03,YEL],[.74,.03,BLK]])box(col,-.1,y,1.2,h)});
    part('nose',()=>{box(RED,0,0,1,1);for(const[x,w,col]of[[0,.10,BLK],[.10,.03,YEL],[.26,.03,BLK],[.31,.03,YEL],[.44,.16,BLK],[.60,.03,YEL],[.72,.03,BLK],[.84,.3,BLK],[.82,.03,YEL]])box(col,x,0,w,1)})
  return cv}
