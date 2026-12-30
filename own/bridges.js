// The bridges of Male, in our own drawing: the Sinamale Bridge, a long girder on V-shaped legs, and the low arched bridges over the canal between the two halves of Hulhumale.
import {M} from './places.js';
const {PLAIN,CONCRETE,PAVE}=M,{hypot,min,max,atan2,sin,cos,floor,round,ceil,PI}=Math,clamp=(x,a=0,b=1)=>min(b,max(a,x));
const PALE=[.56,.56,.54],GREY=[.36,.36,.35],TAR=[.075,.076,.08],LINE=[.5,.5,.5],WHITE=[.68,.68,.66];
/** a way in the plane with its lengths: at(s) gives x, z and the direction */
export function way(mid){const L=[0];for(let i=1;i<mid.length;i++)L.push(L[i-1]+hypot(mid[i][0]-mid[i-1][0],mid[i][1]-mid[i-1][1]));const T=L[L.length-1];
  return{mid,L,T,at(s){let i=1;while(i<mid.length-1&&L[i]<s)i++;const a=mid[i-1],b=mid[i],k=(s-L[i-1])/(L[i]-L[i-1]||1);return[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,atan2(b[1]-a[1],b[0]-a[0])]}}}
/** the frame along a way: P(s, across, height) as a point of the drawing; the direction is smoothed over the bends */
const frame=(w,ox,oz)=>{const d=w.T*.012;return(s,v,y)=>{const a=w.at(s),b=w.at(max(0,s-d)),c=w.at(min(w.T,s+d)),l=hypot(c[0]-b[0],c[1]-b[1])||1,ux=(c[0]-b[0])/l,uz=(c[1]-b[1])/l;return[a[0]-uz*v-ox,y,a[1]+ux*v-oz]}};
/** a band along the bridge between two lines (across, height), each a function of s */
const band=(B,P,s0,s1,n,a,b,col,mat=PLAIN)=>{for(let i=0;i<n;i++){const s=s0+(s1-s0)*i/n,t=s0+(s1-s0)*(i+1)/n,A=a(s),C=a(t),D=b(t),E=b(s);B.face(P(s,...A),P(t,...C),P(t,...D),P(s,...E),col,mat)}};

/** mid: the line from Hulhule to Male; hy(s): the height of the road */
export function sinamale(B,w,hy,G,ox,oz){const P=frame(w,ox,oz),T=w.T,W=10.3,SP=[100,180,180,140,100,60],S0=max(150,(T-760)/2),piers=[S0];for(const l of SP)piers.push(piers[piers.length-1]+l);
  // how deep the girder is: slender on the approaches, deeper over the legs of the long spans
  const deep=s=>{let d=1.9;for(let i=0;i<6;i++)if(s>=piers[i]&&s<=piers[i+1]){const L=SP[i],near=min(i?s-piers[i]:1e9,i<5?piers[i+1]-s:1e9);d=2.4+L*.012+(L*.018)*(1-clamp((near-L*.12)/(L*.24)))}return d};
  const n=round(T/7);
  band(B,P,0,T,n,s=>[-W,hy(s)],s=>[W,hy(s)],TAR);
  for(const g of[-1,1]){
    band(B,P,0,T,n,s=>[W*g,hy(s)-.55],s=>[W*g,hy(s)+.45],PALE);band(B,P,0,T,n,s=>[W*g,hy(s)+.45],s=>[(W-.35)*g,hy(s)+.45],PALE);band(B,P,0,T,n,s=>[(W-.35)*g,hy(s)+.45],s=>[(W-.35)*g,hy(s)],GREY);
    band(B,P,0,T,n,s=>[W*g,hy(s)-.55],s=>[6.2*g,hy(s)-1.1],GREY);                                           // the wing of the deck
    band(B,P,0,T,n,s=>[6.2*g,hy(s)-1.1],s=>[4.9*g,hy(s)-deep(s)],PALE);                                       // the side of the box girder
    band(B,P,0,T,n,s=>[(W-.15)*g,hy(s)+1.05],s=>[(W-.15)*g,hy(s)+1.18],WHITE);                                // the rail
    band(B,P,0,T,n,s=>[(W-2.75)*g,hy(s)+.03],s=>[(W-2.55)*g,hy(s)+.03],LINE);
    band(B,P,0,T,n,s=>[(W-2.5)*g,hy(s)],s=>[(W-2.5)*g,hy(s)+.55],WHITE)}
  band(B,P,0,T,n,s=>[-4.9,hy(s)-deep(s)],s=>[4.9,hy(s)-deep(s)],GREY);
  for(const g of[-.18,.18])band(B,P,0,T,n,s=>[g-.07,hy(s)+.03],s=>[g+.07,hy(s)+.03],[.55,.42,.06]);
  for(const g of[-1,1])for(let s=6;s<T-6;s+=12)band(B,P,s,s+4.5,1,()=>[3.85*g-.07,hy(s)+.035],()=>[3.85*g+.07,hy(s)+.035],LINE);
  // posts of the rail, lamps on both sides
  for(let s=20;s<T-15;s+=36)for(const g of[-1,1]){const a=P(s,(W-.15)*g,hy(s)+.4),b=P(s,(W-.15)*g,hy(s)+9),c=P(s,(W-2.6)*g,hy(s)+9.6);B.strut(a,b,.085,[.55,.56,.57]);B.strut(b,c,.06,[.55,.56,.57])}
  // a leaning leg: four sides between a foot and a head, each [s, height]
  const leg=(a,b,ta,tb,v0,v1)=>{const c=(q,t,u,v)=>P(q[0]+t*u,v,q[1]);for(const[x0,x1]of[[v0,v1]]){const F=[c(a,ta,-1,x0),c(a,ta,1,x0),c(a,ta,1,x1),c(a,ta,-1,x1)],H=[c(b,tb,-1,x0),c(b,tb,1,x0),c(b,tb,1,x1),c(b,tb,-1,x1)];for(let i=0;i<4;i++){const j=(i+1)%4;B.face(F[i],F[j],H[j],H[i],PALE,CONCRETE)}}};
  const cap=(s,l,v,y0,y1)=>{const q=w.at(s);B.box(q[0]-ox,q[1]-oz,q[2],l,v,y0,y1,GREY,CONCRETE)};
  piers.forEach((s,i)=>{const y=hy(s)-deep(s)+.3;if(i>0&&i<5){const L=min(SP[i-1],SP[i]),r=clamp(L*.17,15,27);cap(s,17,16,-7,2.3);for(const d of[-1,1])for(const g of[-1,1])leg([s+d*3.2,2],[s+d*r,hy(s+d*r)-deep(s+d*r)+.4],2.1,1.5,g>0?1.1:-4.9,g>0?4.9:-1.1)}
    else{cap(s,9,14,-7,1.6);leg([s,1.4],[s,y],1.5,1.5,-4.4,4.4)}});
  for(const[a,b]of[[34,piers[0]-28],[piers[6]+34,T-34]]){const n=max(1,round((b-a)/42));for(let i=0;i<=n;i++){const s=a+(b-a)*i/n,y=hy(s)-deep(s)+.3;for(const g of[-1,1])leg([s,-6],[s,y],1.0,1.0,g>0?1.7:-4.3,g>0?4.3:-1.7)}}
  // where the road is still low: a solid ramp
  for(const[a,b]of[[0,30],[T-30,T]]){for(const g of[-1,1])band(B,P,a,b,5,s=>[W*g,G-1.5],s=>[W*g,hy(s)-.4],PALE,CONCRETE)}}

/** a low bridge of w metres with arches underneath, planted strips and curved white canopies over the footways */
export function canalBridge(B,w,hy,G,ox,oz,wide){const P=frame(w,ox,oz),T=w.T,W=wide/2,n=max(12,round(T/4)),big=wide>20,R=big?6.6:5.2,arch=3,under=s=>{const u=(s/T*arch)%1,c=2*u-1;return max(-.6,hy(s)-.75-(hy(s)+1.6)*Math.abs(c)**3.2)};
  band(B,P,0,T,n,s=>[-R,hy(s)],s=>[R,hy(s)],TAR);band(B,P,0,T,n,s=>[-.09,hy(s)+.03],s=>[.09,hy(s)+.03],[.55,.42,.06]);
  const m=max(18,round(T/2));
  for(const g of[-1,1]){
    band(B,P,0,T,n,s=>[(R-.45)*g-.07,hy(s)+.03],s=>[(R-.45)*g+.07,hy(s)+.03],LINE);
    band(B,P,0,T,n,s=>[R*g,hy(s)],s=>[R*g,hy(s)+.22],WHITE);band(B,P,0,T,n,s=>[R*g,hy(s)+.22],s=>[W*g,hy(s)+.22],[.34,.32,.29],PAVE);
    band(B,P,0,T,m,s=>[W*g,under(s)],s=>[W*g,hy(s)+1.15],WHITE);band(B,P,0,T,n,s=>[W*g,hy(s)+1.15],s=>[(W-.3)*g,hy(s)+1.15],WHITE);band(B,P,0,T,n,s=>[(W-.3)*g,hy(s)+1.15],s=>[(W-.3)*g,hy(s)+.2],WHITE);
    if(big){
      // the green strip between road and footway
      for(const[a,b,c,d]of[[R+.25,.22,R+.25,.75],[R+1.75,.22,R+1.75,.75]])band(B,P,T*.06,T*.94,n,s=>[a*g,hy(s)+b],s=>[c*g,hy(s)+d],WHITE);
      band(B,P,T*.06,T*.94,n,s=>[(R+.25)*g,hy(s)+.72],s=>[(R+1.75)*g,hy(s)+.72],[.055,.105,.030]);
      for(let s=T*.07,i=0;s<T*.93;s+=1.7,i++){const q=P(s,(R+1)*g,hy(s)+.7),r=.55+.22*((i*37%11)/11);B.dome(q[0],q[2],q[1]-.1,r,i%5===2?[.30,.045,.12]:[.050+.02*(i%3),.115+.02*(i%2),.028],.95)}
      // the canopy: a thin white shell on slim ribs
      const C=[[R+2.1,2.9],[R+3.0,3.5],[R+4.3,3.75],[R+5.6,3.45],[W-.25,2.7]];for(let i=0;i<4;i++)band(B,P,T*.1,T*.9,n,s=>[C[i][0]*g,hy(s)+C[i][1]],s=>[C[i+1][0]*g,hy(s)+C[i+1][1]],WHITE);
      for(let i=0,k=round(T*.8/7);i<=k;i++){const s=T*(.1+.8*i/k);B.strut(P(s,(W-.25)*g,hy(s)+.9),P(s,(W-.25)*g,hy(s)+2.75),.09,WHITE);B.strut(P(s,(R+2.1)*g,hy(s)+.2),P(s,(R+2.1)*g,hy(s)+2.92),.07,WHITE)}}}
  band(B,P,0,T,m,s=>[-W,under(s)],s=>[W,under(s)],GREY)}
