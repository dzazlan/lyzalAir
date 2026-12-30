// The seaplane terminal (Noovilu) and its water side: quay, building, floating docks with all that lies on them. Layout from OpenStreetMap, looks from photographs.
import {Kit,L,rng,area,pairs} from './velana-kit.js';
export const Q=2.18,D=.62;                 // height of the quay and of the floating decks above the sea
const {sin,cos,hypot,PI,min,max,round,floor,abs}=Math;
export const C={white:[.83,.81,.77],off:[.66,.66,.64],grey:[.30,.31,.32],mid:[.45,.46,.46],dark:[.05,.053,.056],black:[.018,.018,.02],steel:[.46,.48,.50],conc:[.47,.46,.43],pave:[.52,.49,.44],terra:[.34,.115,.055],maroon:[.20,.024,.028],yellow:[.72,.46,.03],red:[.52,.025,.02],orange:[.80,.19,.03],blue:[.10,.30,.62],navy:[.015,.045,.13],wood:[1,1,1],glass:[1,1,1],lamp:[1,.80,.55]};
const F0=Q+5.1,FH=4.3,TOP=F0+FH*3,IN=3.2;

export function terminal(data,q){
  const k=new Kit(600,0),f=new Kit(600,0),g=new Kit(600,0),s=new Kit(600,0),r=rng(77),lamps=[],leaves=[],palms=[],people=[],berths=[],goods=[];   // k building and decks, f thin things (left out from afar), g panes one looks through, s letters
  // ---------- quay
  const ring=[[535,146],[535,27],[688,25],[688,45],[689,56],[691,103],[703,108],[690,128],[681,123],[676,178],[680,334]];
  for(let i=0;i<ring.length-1;i++){const a=ring[i],b=ring[i+1];if(i===5||i===6||i===7)continue;const l=hypot(b[0]-a[0],b[1]-a[1]);k.mat(L.conc,C.conc,.9);const dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l;   // inside lies to the right of the way
    k.quad([b[0],-3,b[1]],[a[0],-3,a[1]],[a[0],Q,a[1]],[b[0],Q,b[1]]);k.mat(L.conc,[.60,.58,.54],.85);k.beam(a[0]-dz*.3,a[1]+dx*.3,b[0]-dz*.3,b[1]+dx*.3,.6,Q-.02,Q+.16);
    k.mat(L.none,C.yellow,.6);k.beam(a[0]-dz*1.5,a[1]+dx*1.5,b[0]-dz*1.5,b[1]+dx*1.5,.14,Q+.005,Q+.012,'yab');
    k.mat(L.none,C.black,.85);for(let t=2;t<l-1;t+=3.4)k.at(a[0]+dx*t,0,a[1]+dz*t,Math.atan2(dz,dx)).box(-.14,.15,-.24,.14,Q-.15,.02);k.home();
    f.mat(L.none,C.dark,.5,.6);for(let t=9;t<l-4;t+=17){const x=a[0]+dx*t-dz*.32,z=a[1]+dz*t+dx*.32;f.cyl(x,z,Q+.16,Q+.5,.13,.11,8);f.cyl(x,z,Q+.5,Q+.62,.2,.2,8)}}
  // the slope at the east side, where boats and floats are hauled up
  k.mat(L.deck,C.wood,.75);k.quad([690,Q-.02,128],[703,-.7,108],[691,Q-.4,103],[681,Q,123],0,0,[0,0,24,0,24,11,0,11]);k.mat(L.conc,C.conc,.9);k.quad([703,-3,108],[691,-3,103],[691,Q-.4,103],[703,-.7,108]);k.quad([690,-3,128],[703,-3,108],[703,-.7,108],[690,Q,128]);k.quad([681,-3,123],[690,-3,128],[690,Q,128],[681,Q,123]);
  // blue and yellow no-parking fields before the arcades
  for(const[x0,z0,x1,z1]of[[540,30.5,556,36],[606,29.5,618,34]]){for(let x=x0;x<x1;x+=1.5){k.mat(L.none,x0<600?[.16,.38,.56]:C.yellow,.65);k.quad([x,Q+.012,z1],[x+.6,Q+.012,z1],[x+2.2,Q+.012,z0],[x+1.6,Q+.012,z0])}}
  // ---------- the building: three storeys of lounges behind balconies, white fins and bands, over an open ground floor
  const face=(a,b,e0,e1,side)=>{const l=hypot(b[0]-a[0],b[1]-a[1]),rx=(b[0]-a[0])/l,rz=(b[1]-a[1])/l,nx=-rz,nz=rx,P=(t,o)=>[a[0]+rx*t+nx*o,a[1]+rz*t+nz*o];
    const bar=(K,t0,t1,o0,o1,y0,y1,sk='')=>{const m=(o0+o1)/2,p=P(t0,m),w=P(t1,m);K.beam(p[0],p[1],w[0],w[1],abs(o1-o0),y0,y1,sk)};
    const n=max(1,round(l/4.25)),w=l/n,seed=side*17;
    for(let j=0;j<3;j++){const F=F0+j*FH,N=F+FH;
      k.mat(L.none,C.white,.42);bar(k,-.0,l,-.14,0,F-.66,F+.55);                                              // band
      k.mat(L.conc,[.42,.42,.41],.85);{const p=P(e0<0?e0:0,-IN),q0=P(l-(e1<0?e1:0),-IN),u=P(l,0),v=P(0,0);k.quad([v[0],F,v[1]],[u[0],F,u[1]],[q0[0],F,q0[1]],[p[0],F,p[1]]);k.mat(L.none,[.58,.58,.56],.8);k.quad([p[0],N-.5,p[1]],[q0[0],N-.5,q0[1]],[u[0],N-.5,u[1]],[v[0],N-.5,v[1]])}   // floor, ceiling
      {const p=P(0,-.07),u=P(l,-.07);g.mat(L.none,[.30,.36,.38],.05,0);g.quad([p[0],F+.55,p[1]],[u[0],F+.55,u[1]],[u[0],F+1.1,u[1]],[p[0],F+1.1,p[1]]);f.mat(L.none,C.steel,.35,.8);bar(f,0,l,-.1,-.04,F+1.1,F+1.15)}
      // inner wall: panes and grey boards by turns
      const t0=e0,t1=l-e1;let t=t0,m=0;while(t<t1-.2){const pane=(m+j+side)%2===0,q1=min(t1,t+(pane?5.4:3.1)+(r()-.5)*.8),p=P(t,-IN),u=P(q1,-IN);if(pane){k.mat(L.room,C.glass,(seed+j*5+7)/255);k.room(p[0],p[1],u[0],u[1],F,F+3.1,t+seed*8.5,0);k.mat(L.none,[.16,.165,.17],.4,.5);bar(k,t,q1,-IN,-IN+.05,F+3.1,N-.5)}else{k.mat(L.seam,r()<.3?[.42,.43,.43]:C.grey,.55,.2);k.quad([p[0],F,p[1]],[u[0],F,u[1]],[u[0],N-.5,u[1]],[p[0],N-.5,p[1]],t)}t=q1;m++}
      for(let i=0;i<n;i++){const c=(i+.5)*w;
        k.mat(L.none,C.white,.42);const fr=[.36,.64,.40][j]+(((i*7+j*3+side)%5)-2)*.055;bar(k,(i+fr)*w-.075,(i+fr)*w+.075,0,.40,F+.5,N-.6,'');                             // thin fin
        k.mat(L.none,C.lamp,.5,0,.9);if(q>0){const p=P(c,-1.7);k.box(p[0]-.09,N-.52,p[1]-.09,p[0]+.09,N-.49,p[1]+.09,'Y')}
        if((i+side+j)%2===0&&c>e0&&c<l-e1){k.mat(L.none,[.52,.52,.50],.7);bar(k,(i+1)*w-.06,(i+1)*w+.06,-IN,-.4,F,N-.5,'')}
        const h=r();if(h<.52){k.mat(L.none,C.terra,.8);const o=(r()-.5)*1.6;bar(k,c+o-.85,c+o+.85,-.82,-.24,F,F+1.02,'');for(let z=0;z<4;z++){const p=P(c+o-.6+z*.4,-.53);leaves.push([p[0],F+1.0,p[1],r()*6,.55+r()*.55,r()<.25?1:0])}}
        else if(h<.8){const o=(r()-.5)*1.4;k.mat(L.none,r()<.5?[.09,.10,.10]:[.34,.27,.19],.8);bar(k,c+o-.9,c+o+.9,-2.6,-1.9,F,F+.42,'');bar(k,c+o-.9,c+o+.9,-2.75,-2.55,F,F+.85,'');bar(k,c+o-.35,c+o+.35,-1.4,-.9,F,F+.4,'')}
        if(r()<.16){const p=P(c+(r()-.5)*2,-.8-r()*1.4);people.push({x:p[0],y:F,z:p[1],h:Math.atan2(nx,-nz)+(r()-.5)*1.6,k:'guest'})}}}
    // main fins from under the first band to the top, and the crown
    k.mat(L.none,C.white,.42);for(let i=0;i<=n;i++)bar(k,i*w-.16,i*w+.16,-.12,.62,F0-1.0,TOP+1.12,'');
    bar(k,0,l,-.16,.02,TOP-.62,TOP+1.1);bar(k,-.05,l+.05,-.5,.1,TOP+1.1,TOP+1.18,'');
    k.mat(L.none,[.60,.60,.58],.8);{const p=P(0,-7),u=P(l,-7),v=P(l,0),o=P(0,0);k.quad([p[0],F0-.66,p[1]],[u[0],F0-.66,u[1]],[v[0],F0-.66,v[1]],[o[0],F0-.66,o[1]])}
    // ground floor columns
    k.mat(L.plas,[.70,.70,.68],.7);for(let t=2.1;t<l;t+=8.5){const p=P(t,-1.35);k.cyl(p[0],p[1],Q,F0-.66,.36,.36,14,0);k.mat(L.none,[.10,.10,.11],.6);k.cyl(p[0],p[1],Q,Q+.18,.42,.42,14,1);k.mat(L.plas,[.70,.70,.68],.7);lamps.push([P(t+4.2,-3)[0],P(t+4.2,-3)[1],7,.5]);const e=P(t+4.2,-3);k.mat(L.none,C.lamp,.5,0,1);k.box(e[0]-.6,F0-.69,e[1]-.08,e[0]+.6,F0-.66,e[1]+.08,'Y');k.mat(L.plas,[.70,.70,.68],.7)}
    return{P,bar,l,n,w}};
  const x0=558,x1=643,z0=38,z1=122,m0=579,m1=629,zm=113;
  const N=face([x1,z0],[x0,z0],IN,IN,0),E=face([x1,z1],[x1,z0],IN,IN,1),W=face([x0,z0],[x0,z1],IN,IN,2);face([x0,z1],[m0,z1],IN,IN,3);face([m0,z1],[m0,zm],IN,-IN,4);const S=face([m0,zm],[m1,zm],-IN,-IN,5);face([m1,zm],[m1,z1],-IN,IN,6);face([m1,z1],[x1,z1],IN,IN,7);
  k.mat(L.none,[.6,.6,.58],.8);k.box(m0,TOP-.5,zm,m1,TOP-.4,z1,'xXzZ');k.mat(L.none,C.white,.42);k.beam(m0,z1,m1,z1,.18,TOP-.62,TOP+1.1);for(let i=1;i<12;i++)k.beam(m0+i*4.17-.16,z1+.25,m0+i*4.17+.16,z1+.25,.72,TOP-1.4,TOP+1.12,'');
  // north side, street level: dark red frames with the arrival and boarding hall behind glass, arcade for the luggage at the west end
  const shop=(fc,t0,t1,o,name)=>{const {P,bar}=fc,Y=Q+4.35;k.mat(L.none,C.maroon,.35);bar(k,t0-.3,t1+.3,o,o+.35,Y-.35,F0-.66,'');const c=max(1,round((t1-t0)/7));for(let i=0;i<=c;i++){const t=t0+(t1-t0)*i/c;bar(k,t-.28,t+.28,o,o+.32,Q,Y,'')}
    for(let i=0;i<c;i++){const a=t0+(t1-t0)*i/c+.28,b=t0+(t1-t0)*(i+1)/c-.28,p=P(a,o),u=P(b,o);k.mat(L.room,C.glass,(50+i*7)/255);k.room(p[0],p[1],u[0],u[1],Q,Y-.35,a+i*2.1,0);k.mat(L.none,[.10,.10,.10],.35,.6);bar(k,a,b,o,o+.07,Q+2.55,Q+2.65);for(let q0=1;q0<4;q0++){const t=a+(b-a)*q0/4;bar(k,t-.035,t+.035,o,o+.08,Q,Y-.35)}k.mat(L.none,[.34,.35,.36],.4,.6);bar(k,a,b,o-.02,o+.10,Q,Q+.14)}};
  shop(N,13,61,-5.4);shop(S,-2,52,-5);shop(E,40,74,-5);
  const back=(fc,t0,t1,o,c=[.33,.33,.33])=>{const p=fc.P(t0,o),u=fc.P(t1,o);k.mat(L.plas,c,.85);k.quad([p[0],Q,p[1]],[u[0],Q,u[1]],[u[0],F0-.6,u[1]],[p[0],F0-.6,p[1]],t0)};
  back(N,61,85,-13,[.22,.22,.22]);back(N,5,13,-6,[.4,.4,.4]);back(E,8,40,-5,[.52,.52,.50]);back(W,3,14,-9,[.2,.2,.2]);back(W,14,80,-4,[.52,.52,.50]);
  for(let t=18;t<78;t+=9){const p=W.P(t,-3.95),u=W.P(t+5,-3.95);k.mat(L.room,C.glass,(90+t)/255);k.room(p[0],p[1],u[0],u[1],Q+.9,Q+3.6,t,.9)}
  for(let t=12;t<38;t+=8){k.mat(L.seam,[.36,.38,.40],.6,.3);E.bar(k,t,t+3.2,-5,-4.94,Q,Q+3.2)}
  k.mat(L.pave,[.56,.53,.47],.9);k.flat([[559.4,39.4],[641.6,39.4],[641.6,111.6],[559.4,111.6]],[],Q);k.mat(L.plas,[.24,.24,.24],.9);k.beam(x1-24-.1,z0+5.4,x1-24-.1,z0+13,.3,Q,F0-.6,'');
  k.beam(x1-61-.2,z0+5.4,x1-61-.2,z0+13,.3,Q,F0-.6,'');
  // sign over the hall
  {const p=N.P(33.2,-5.0),u=N.P(39.8,-5.0);s.quad([p[0],Q+3.98,p[1]],[u[0],Q+3.98,u[1]],[u[0],Q+4.47,u[1]],[p[0],Q+4.47,p[1]],0,0,[.005,.566,.745,.566,.745,.684,.005,.684])}
  // ---------- roof: a low hipped sheet roof, a lantern in the middle
  const hip=(a,b,ya,yb)=>{const e=[[a[0],a[2]],[a[1],a[2]],[a[1],a[3]],[a[0],a[3]]],t=[[b[0],b[2]],[b[1],b[2]],[b[1],b[3]],[b[0],b[3]]];for(let i=0;i<4;i++){const j=(i+1)%4,p=e[j],u=e[i],v=t[i],w=t[j],l=hypot(p[0]-u[0],p[1]-u[1]),d=[(u[0]-p[0])/l,(u[1]-p[1])/l],U=z=>(z[0]-p[0])*d[0]+(z[1]-p[1])*d[1],h=abs((v[0]-u[0])*-d[1]+(v[1]-u[1])*d[0]);k.quad([p[0],ya,p[1]],[u[0],ya,u[1]],[v[0],yb,v[1]],[w[0],yb,w[1]],0,0,[0,0,l,0,U(v),h,U(w),h])}};
  const RY=TOP+.72,LY=TOP+4.3;k.mat(L.seam,[.60,.62,.63],.62,.35);hip([x0+.3,x1-.3,z0+.3,z1-.3],[585,616,67,93],RY,LY);k.mat(L.none,[.12,.14,.15],.25,.2);k.box(586,LY-.2,68,615,LY+1.2,92,'yY');k.mat(L.none,C.white,.5);for(let x=586;x<=615.1;x+=2.9)for(const z of[68,92])k.box(x-.08,LY-.2,z-.08,x+.08,LY+1.2,z+.08,'yY');for(let z=68;z<=92.1;z+=3)for(const x of[586,615])k.box(x-.08,LY-.2,z-.08,x+.08,LY+1.2,z+.08,'yY');
  k.box(584.2,LY+1.15,66.2,616.8,LY+1.45,93.8);k.mat(L.seam,[.60,.62,.63],.62,.35);hip([584.2,616.8,66.2,93.8],[597,604,79.6,80.4],LY+1.45,LY+4.3);
  // ridges, gutters, masts, plant
  f.mat(L.none,[.52,.54,.55],.5,.4);for(const[a,b]of[[[x0+.3,z0+.3],[585,67]],[[x1-.3,z0+.3],[616,67]],[[x1-.3,z1-.3],[616,93]],[[x0+.3,z1-.3],[585,93]]])f.tube([[a[0],RY+.03,a[1]],[b[0],LY+.03,b[1]]],.14,4);
  for(const[x,z,h]of[[598,46,7.5],[566,112,5],[569,112,6.5],[636,113,4]]){for(let i=0;i<h/1.25;i++){f.mat(L.none,i%2?C.white:C.red,.5);f.cyl(x,z,RY+i*1.25,RY+(i+1)*1.25,.09,.08,6,0)}f.mat(L.none,C.steel,.4,.7);for(let a=0;a<3;a++)f.tube([[x,RY+h-1,z],[x+cos(a*2.1)*.6,RY+h-.8,z+sin(a*2.1)*.6],[x+cos(a*2.1)*.6,RY+h+.2,z+sin(a*2.1)*.6]],.03,4);f.mat(L.none,C.red,.5,0,1);f.cyl(x,z,RY+h,RY+h+.18,.08,.05,6)}
  for(let i=0;i<7;i++){k.mat(L.none,[.56,.57,.57],.6,.2);const x=584+i*5.2;k.box(x,RY+.4,107,x+2.4,RY+2.5,109.2);k.mat(L.none,C.dark,.7);k.cyl(x+1.2,108.1,RY+2.5,RY+2.6,.8,.8,12,1)}
  // ---------- porch to the south where the buses stop
  k.mat(L.none,C.white,.42);k.box(585,Q+4.9,119,623,Q+5.35,131);k.mat(L.none,[.6,.6,.58],.8);for(const x of[588,600,612,620])for(const z of[120.6,129.4])k.cyl(x,z,Q,Q+4.9,.22,.22,10,0);k.mat(L.none,C.lamp,.5,0,1);for(let x=588;x<622;x+=4)k.box(x,Q+4.87,124.9,x+1.3,Q+4.9,125.1,'Y');lamps.push([604,125,14,1]);
  // glass pavilion on the east quay
  k.mat(L.none,C.white,.45);k.box(677.5,Q+3.5,71.5,687,Q+3.95,95.5);k.mat(L.room,C.glass,.71);k.room(678.6,72.6,678.6,94.4,Q+.1,Q+3.5,0,0);k.room(686,94.4,686,72.6,Q+.1,Q+3.5,4,0);k.room(686,72.6,678.6,72.6,Q+.1,Q+3.5,1,0);k.room(678.6,94.4,686,94.4,Q+.1,Q+3.5,2,0);k.mat(L.none,C.grey,.5);for(let z=73;z<95;z+=2.7)for(const x of[678.55,686.05])k.box(x-.05,Q,z-.05,x+.05,Q+3.5,z+.05,'yY');lamps.push([681,84,12,.9]);

  // ---------- control tower and what stands round it
  {const X=579,Z=173,H=26;k.mat(L.plas,[.76,.75,.71],.75);const oct=(a,c)=>[[-a+c,-a],[a-c,-a],[a,-a+c],[a,a-c],[a-c,a],[-a+c,a],[-a,a-c],[-a,-a+c]].map(p=>[X+p[0],Z+p[1]]);const ringAt=(y,a,c)=>oct(a,c).map(p=>[p[0],y,p[1]]);
    k.loft([[1.7,2.9,.7],[H-6,2.7,.7],[H-2.5,3.0,.8],[H,4.7,1.3]].map(v=>ringAt(v[0],v[1],v[2])),{flip:true});k.mat(L.none,C.white,.5);k.wall(oct(5.1,1.45),H,H+1.0);k.flat(oct(5.1,1.45),[],H+1);f.mat(L.none,C.steel,.4,.7);for(const y of[1.55,2.05])for(let i=0,o=oct(4.95,1.4);i<8;i++)f.beam(...o[i],...o[(i+1)%8],.04,H+y-.02,H+y+.02);
    k.mat(L.none,[.010,.016,.018],.04,0);k.loft([ringAt(H+1,3.3,.95),ringAt(H+4.1,4.1,1.15)],{flip:true});k.mat(L.none,[.10,.10,.10],.5);for(let i=0;i<8;i++){const a=oct(3.33,.96)[i],b=oct(4.13,1.16)[i];k.tube([[a[0],H+1,a[1]],[b[0],H+4.1,b[1]]],.07,4)}
    k.mat(L.none,[.62,.10,.03],.55);k.wall(oct(4.7,1.35),H+4.1,H+5.4);k.flat(oct(4.7,1.35),[],H+5.4);k.flat(oct(4.7,1.35),[],H+4.1,{up:-1});k.mat(L.none,C.white,.5);k.wall(oct(3,.9),H+5.4,H+6);k.flat(oct(3,.9),[],H+6);
    for(const[a,b,h]of[[-1.5,-1,4.5],[1.4,.8,3.2],[.2,1.6,5.4]]){f.mat(L.none,C.white,.5);f.cyl(X+a,Z+b,H+6,H+6+h,.05,.03,5,0)}f.mat(L.none,C.red,.5,0,1);f.cyl(X+.2,Z+1.6,H+11.4,H+11.6,.1,.1,6);k.mat(L.none,[.8,.86,.8],.6,0,.35);k.cyl(X,Z,H+3.95,H+4.05,2.6,2.6,12)}

  // ---------- floating docks
  const inset=(R,d)=>{const A=area(R)>0?1:-1;return R.map((p,i)=>{const a=R[(i+R.length-1)%R.length],b=R[(i+1)%R.length];const n=(u,v)=>{const l=hypot(v[0]-u[0],v[1]-u[1])||1;return[-(v[1]-u[1])/l*A,(v[0]-u[0])/l*A]},m=n(a,p),o=n(p,b);return[p[0]+(m[0]+o[0])*d/max(.5,1+m[0]*o[0]+m[1]*o[1]),p[1]+(m[1]+o[1])*d/max(.5,1+m[0]*o[0]+m[1]*o[1])]})};
  const trim=(R,d)=>{const I=inset(R,d);for(let i=0;i<R.length;i++){const j=(i+1)%R.length,a=R[i],b=R[j],c=I[j],e=I[i],o=area(R)>0===d>0;const V=[a,b,c,e].map(p=>[p[0],D+.012,p[1]]);o?k.quad(V[0],V[3],V[2],V[1]):k.quad(V[0],V[1],V[2],V[3])}};
  const post=(x,z,h=1.08)=>f.box(x-.025,D,z-.025,x+.025,D+h,z+.025,'yY');
  const rail=(ax,az,bx,bz,y=D)=>{const l=hypot(bx-ax,bz-az);if(l<.7)return;const n=max(1,round(l/1.85));f.mat(L.none,[.40,.42,.43],.42,.75);for(let i=0;i<=n;i++)f.at(0,y-D,0),post(ax+(bx-ax)*i/n,az+(bz-az)*i/n);f.home();for(const[h,w]of[[1.08,.055],[.80,.028],[.53,.028],[.26,.028]])f.beam(ax,az,bx,bz,w,y+h-w/2,y+h+w/2,'ab'+(h>1?'':'y'))};
  const pile=(x,z,h=1.65)=>{k.mat(L.none,[.02,.021,.023],.55);k.cyl(x,z,-2.5,D+h,.5,.5,14,0);k.mat(L.none,[.78,.79,.78],.5);k.cyl(x,z,D+h,D+h+.18,.53,.53,14,0);k.cyl(x,z,D+h+.18,D+h+.62,.53,.06,14,1);k.mat(L.none,C.steel,.4,.6);k.cyl(x,z,D-.1,D+.05,.72,.72,14,1)};
  const id2=new Map(data.docks.map(d=>[d.i,d])),FLO=[13135195,13135196,14632375,14632376,14632377,15768242,15768243,15768244,13135194,1098458975,535166273,602711866];
  for(const i of FLO){const d=id2.get(i);if(!d)continue;const o=pairs(d.o),h=d.h.map(pairs),xs=o.map(p=>p[0]),zs=o.map(p=>p[1]),wide=max(...xs)-min(...xs)>max(...zs)-min(...zs);
    k.mat(L.deck,C.wood,.8);k.flat(o,h,D,{turn:wide});k.mat(L.none,[.42,.43,.43],.55,.3);k.wall(o,D-.32,D+.012);for(const q0 of h)k.wall(q0,D-.32,D+.012,-1);trim(o,.2);for(const q0 of h)trim(q0,-.16);
    k.mat(L.none,[.035,.036,.04],.8);k.wall(inset(o,.10),-.6,D-.32);for(const q0 of h)k.wall(inset(q0,-.1),-.6,D-.32,-1)}
  // berths along an edge: the aircraft lies with its left side, where the door is, to the dock
  const fing=[['W1',467,537,57,85,[504,482],[486,508]],['W2',471,560,-88.5,-61.5,[532,509,487],[491,514,536]],['W3',458,561,-211.5,-184.5,[533,511,488],[469,492,515,537]],['E1',689,777,28,55.5,[764,740,719,698],[697,718,739,764]],['E2',686,773,-87.5,-60.5,[755,732,709],[712,736,759]],['E3',686,777,-215,-187,[760,737,715,692],[700,722,746,767]]];
  const add=(X,Z,h,id)=>{const lx=-cos(h),lz=-sin(h);berths.push({X,Z,hdg:(h+2*PI)%(2*PI),id,free:true,ex:X+lx*2.75,ez:Z+lz*2.75,lx,lz,tx:sin(h),tz:-cos(h)})};
  for(const[n,xa,xb,za,zb,A,B]of fing){A.forEach((x,i)=>add(x,za-2.75,-PI/2,n[0]+n[1]+(i+1)));B.forEach((x,i)=>add(x,zb+2.75,PI/2,n[0]+n[1]+(i+1+A.length)))}
  const zs=[11,-11,-33.5,-55.5,-78,-100,-121.5,-143,-165,-187.5];zs.forEach((z,i)=>{add(580.75,z,0,'A'+(i+1));add(664.25,z-1,PI,'B'+(i+1))});
  add(614,.2,-PI/2,'C1');add(637,.2,-PI/2,'C2');
  for(const z of[295,272,249,226,204])add(691.7-(z-204)*.02,z,0,'D'+(6-round((z-181)/23)));for(const[z,x]of[[212,758.4],[236,759.7],[262,761],[288,762.4]])add(x,z,PI,'E'+round((z-189)/24)+'4');for(const[z,x]of[[214,787],[240,788.4],[265,789.8],[290,791]])add(x,z,0,'E'+round((z-190)/24)+'5');
  // every berth: fender, cleats, numbers, reel, bin, ring, lamp, steps
  const num=(txt,x,y,z,dx,dz,h)=>{const W=h*.72;[...txt].forEach((c,i)=>{const n='0123456789'.indexOf(c),a='ABCDEW'.indexOf(c),u=(n>=0?n:a)*.0625,v=n>=0?.41:.244,o=(i-(txt.length-1)/2)*W;const p=[x+dx*(o-W/2),z+dz*(o-W/2)],q1=[x+dx*(o+W/2),z+dz*(o+W/2)];s.quad([p[0],y-h/2,p[1]],[q1[0],y-h/2,q1[1]],[q1[0],y+h/2,q1[1]],[p[0],y+h/2,p[1]],0,0,[u,v,u+.0625,v,u+.0625,v+.145,u,v+.145])})};
  berths.forEach((b,n)=>{const e=(t,i,y=0)=>[b.ex+b.tx*t+b.lx*i,y,b.ez+b.tz*t+b.lz*i],hh=b.hdg,near=n%2;
    f.mat(L.none,C.black,.9);{const a=e(-7.5,-.1),c=e(7.5,-.1);f.beam(a[0],a[2],c[0],c[2],.2,.22,D-.04,'')}
    f.mat(L.none,[.35,.36,.37],.4,.8);for(const t of[4.6,1.2,-3.6]){const p=e(t,.32);f.at(p[0],D,p[2],hh);f.box(-.05,0,-.05,.05,.10,.05,'y');f.tube([[0,.12,-.2],[0,.13,0],[0,.12,.2]],.028,5)}f.home();
    const rs=e(-8.6,.3),re=e(-5.4,.3);rail(rs[0],rs[2],re[0],re[2]);
    {const p=e(-7.6,.72);f.at(p[0],D,p[2],hh);f.mat(L.none,[.05,.05,.052],.6);f.box(-.28,0,-.3,.28,1.0,.3,'y');f.mat(L.none,C.red,.35);f.box(-.29,.62,-.2,-.28,.86,.2,'yY')}
    {const p=e(-6.4,.62);f.at(p[0],D+.75,p[2],hh);f.mat(L.none,C.red,.32);const G=[];for(const[x,a]of[[-.17,.0],[-.17,.5],[.17,.5],[.17,0]])G.push(Array.from({length:14},(_,j)=>[x,cos(j/14*2*PI)*a,sin(j/14*2*PI)*a]));f.loft(G);f.mat(L.none,[.25,.25,.26],.4,.7);f.box(-.04,-.75,-.04,.04,-.45,.04,'y')}
    {const p=e(8.7,1.0);f.at(p[0],D,p[2],hh);f.mat(L.none,C.steel,.4,.7);f.box(-.035,0,-.035,.035,2.35,.035,'y');f.mat(L.none,C.navy,.5);f.box(-.05,1.75,-.36,.05,2.4,.36);f.home();num(b.id,p[0]+cos(hh)*.056,D+2.08,p[2]+sin(hh)*.056,sin(hh),-cos(hh),.36);num(b.id,p[0]-cos(hh)*.056,D+2.08,p[2]-sin(hh)*.056,-sin(hh),cos(hh),.36);
      f.at(p[0],D+1.15,p[2],hh);for(let j=0;j<4;j++){f.mat(L.none,j%2?[.82,.80,.76]:C.orange,.6);const A=Array.from({length:5},(_,i)=>{const a=(j+i/4)*PI/2;return[-.09,cos(a)*.31,sin(a)*.31]});f.tube(A,.065,6)}}
    {const p=e(-1.7,.55);f.at(p[0],D,p[2],hh);f.mat(L.none,[.55,.56,.56],.5,.5);f.box(-.3,0,-.4,.3,.22,.4,'y');f.box(-.5,0,-.4,-.3,.44,.4,'y')}
    f.home()});
  // pools between the walkway and the service dock: rails round them, guide piles, platforms with ground power
  const pool=(d,wx,wz)=>{for(const q0 of d.h.map(pairs)){const xs=q0.map(p=>p[0]),zs2=q0.map(p=>p[1]),a=min(...xs),b=max(...xs),c=min(...zs2),e=max(...zs2);rail(a-.12,c-.12,b+.12,c-.12);rail(b+.12,c-.12,b+.12,e+.12);rail(b+.12,e+.12,a-.12,e+.12);rail(a-.12,e+.12,a-.12,c-.12);
      if(b-a>10||e-c>10){pile(wx?(wx>0?b-.75:a+.75):b-.8,wz?(wz>0?e-.7:c+.7):c+.75);
        {const lx=wx?(wx>0?b+.12:a-.12):(a+b)/2,lz=wz?(wz>0?e+.12:c-.12):(c+e)/2,T=D+3.0;f.mat(L.none,[.50,.51,.52],.4,.6);f.cyl(lx,lz,D,T,.032,.026,6,0);f.box(lx-.09,T-.02,lz-.09,lx+.09,T+.05,lz+.09);f.mat(L.none,C.lamp,.5,0,1);f.box(lx-.07,T-.035,lz-.07,lx+.07,T-.02,lz+.07,'Y');lamps.push([lx,lz,9,.95,T-.05])}   // slim poles on the inner rail by the walkway, out of the wings' reach; none on the side of the berths
        const px=wx?(wx>0?a+1.2:b-1.2):(a+b)/2+4,pz=wz?(wz>0?c+1.3:e-1.3):(c+e)/2+4;k.mat(L.none,[.40,.41,.42],.6,.3);k.box(px-1.1,D-.35,pz-1.1,px+1.1,D+.02,pz+1.1);k.mat(L.none,[.03,.03,.034],.8);k.box(px-1,-.6,pz-1,px+1,D-.35,pz+1,'yY');
        f.mat(L.none,[.50,.51,.50],.5,.2);f.box(px-.75,D,pz-.6,px-.1,D+1.25,pz+.5,'y');f.mat(L.none,[.10,.11,.12],.6);f.box(px-.76,D+.3,pz-.45,px-.74,D+1,pz+.35);f.mat(L.none,C.yellow,.55);f.cyl(px+.45,pz-.35,D,D+.88,.29,.29,10);f.cyl(px+.62,pz+.42,D,D+.88,.29,.29,10)}}};
  pool(id2.get(13135196),-1,0);
  {const d=id2.get(13135195),sp=d.h.filter(h=>h[0]<684),fi=d.h.filter(h=>h[0]>=684);pool({h:sp},1,0);pool({h:fi},0,1)}
  for(const i of[14632375,14632376,15768242,15768243,15768244])pool(id2.get(i),0,1);
  // outer edges of the walkways
  for(const[x,A]of[[562.7,[[15,-60],[-90,-183]]],[684.6,[[15,-59],[-88.5,-186]]]])for(const[a,b]of A)rail(x,a,x,b);rail(563.2,-211.6,576.8,-211.6);rail(667.5,-214.6,667.5,-203);
  for(const[n,xa,xb,za,zb]of fing){const x=n[0]==='W'?xa+(n==='W2'?6:n==='W1'?6:14):xb-.3;rail(x,za+.5,x,zb-.5)}
  // gangways from the quay down to the decks
  const ramp=(ax,az,bx,bz,w,y0=Q+.03,y1=D+.05)=>{const l=hypot(bx-ax,bz-az),nx=-(bz-az)/l*w/2,nz=(bx-ax)/l*w/2;k.mat(L.deck,C.wood,.8);k.quad([ax-nx,y0,az-nz],[ax+nx,y0,az+nz],[bx+nx,y1,bz+nz],[bx-nx,y1,bz-nz]);k.mat(L.none,C.white,.45);f.mat(L.none,C.white,.45,.2);
    for(const s0 of[-1,1]){const A=[ax+nx*s0,az+nz*s0],B=[bx+nx*s0,bz+nz*s0];k.quad([A[0],y0-.35,A[1]],[B[0],y1-.35,B[1]],[B[0],y1+.06,B[1]],[A[0],y0+.06,A[1]]);k.quad([B[0],y1-.35,B[1]],[A[0],y0-.35,A[1]],[A[0],y0+.06,A[1]],[B[0],y1+.06,B[1]]);
      for(const h of[.36,.72,1.1])f.tube([[A[0],y0+h,A[1]],[B[0],y1+h,B[1]]],h>1?.035:.02,4);for(let i=0;i<=6;i++){const t=i/6;f.tube([[A[0]+(B[0]-A[0])*t,y0+(y1-y0)*t,A[1]+(B[1]-A[1])*t],[A[0]+(B[0]-A[0])*t,y0+(y1-y0)*t+1.1,A[1]+(B[1]-A[1])*t]],.025,4)}for(let i=0;i<6;i++){const t=i/6,u=(i+1)/6;f.tube([[A[0]+(B[0]-A[0])*t,y0+(y1-y0)*t+(i%2?1.1:.05),A[1]+(B[1]-A[1])*t],[A[0]+(B[0]-A[0])*u,y0+(y1-y0)*u+(i%2?.05:1.1),A[1]+(B[1]-A[1])*u]],.018,4)}}};
  ramp(564.8,27.2,564.8,15.5,3.6);ramp(575.2,27.2,575.2,15.5,3.2);ramp(681.6,25.2,681.6,14,3.8);ramp(670.2,25.2,670.2,14,3.2);ramp(611.5,27,611.5,19,2.6);ramp(646,26.5,646,18.5,2.6);ramp(535,59.2,527,59.2,2.4);ramp(535,82.2,527,82.2,2.4);ramp(688.8,41.5,697,41.5,2.8);ramp(677,190,682.5,190,2.4);ramp(734,330,734,325,3);ramp(778,331,778,320,3);
  // open shelters at the heads of the walkways
  for(const[x,z,h]of[[564.6,-198,0],[682,-201,0],[564.6,-74,0],[682,-74,0],[600.6,-600,0]].slice(0,4)){f.mat(L.none,[.48,.49,.50],.4,.7);for(const a of[-1.5,1.5])for(const b of[-2.6,2.6])f.box(x+a-.05,D,z+b-.05,x+a+.05,D+2.55,z+b+.05,'yY');k.mat(L.none,C.white,.5);k.box(x-1.85,D+2.55,z-3.1,x+1.85,D+2.72,z+3.1);f.mat(L.none,[.36,.25,.15],.7);f.box(x-1.2,D+.42,z-2.2,x-.8,D+.48,z+2.2);f.box(x-1.1,D,z-1.8,x-.9,D+.42,z-1.6,'yY');f.box(x-1.1,D,z+1.6,x-.9,D+.42,z+1.8,'yY');lamps.push([x,z,6,.6])}

  // ---------- quay furniture: lamps, benches, hedges, palms, luggage cages, fence
  for(const[x,z]of[[541,33],[541,58],[541,88],[541,118],[560,32],[588,32],[612,32],[640,32],[662,32],[683,40],[684,64],[684,100],[670,120],[655,136],[628,138],[596,138],[566,138]]){f.mat(L.none,[.34,.35,.36],.4,.6);f.cyl(x,z,Q,Q+5.6,.075,.055,8,0);f.at(x,Q+5.6,z,r()<.5?0:PI/2);for(const a of[-1,1]){f.mat(L.none,[.34,.35,.36],.4,.6);f.tube([[0,-.5,0],[a*.5,.25,0]],.035,4);f.box(a*.5-.3,.24,-.14,a*.5+.3,.3,.14);f.mat(L.none,C.lamp,.5,0,1);f.box(a*.5-.26,.21,-.1,a*.5+.26,.24,.1,'Y')}f.home();lamps.push([x,z,13,1.1,Q+5.8])}
  for(let i=0;i<9;i++){const x=570+i*9.4;f.mat(L.none,[.40,.26,.15],.7);f.box(x,Q+.42,30.4,x+1.9,Q+.48,30.9);f.mat(L.none,C.steel,.4,.6);f.box(x+.2,Q,30.5,x+.26,Q+.42,30.8,'yY');f.box(x+1.64,Q,30.5,x+1.7,Q+.42,30.8,'yY')}
  const hedge=(ax,az,bx,bz,w,h)=>{const l=hypot(bx-ax,bz-az),n=round(l/.8);k.mat(L.none,[.05,.09,.028],.9);k.beam(ax,az,bx,bz,w*.7,Q,Q+h*.8,'');for(let i=0;i<=n;i++)for(let j=0;j<3;j++)leaves.push([ax+(bx-ax)*(i+r()*.6)/n+(r()-.5)*w*.6,Q+h*(.25+r()*.45),az+(bz-az)*(i+r()*.6)/n+(r()-.5)*w*.6,r()*6,h*(.75+r()*.35),2])};
  hedge(652,38,668,38,2.2,2.1);hedge(652,38,652,60,2,1.9);hedge(650,66,650,108,1.4,1.1);hedge(546,42,546,64,1.4,1.0);hedge(545,96,545,120,1.4,1.1);hedge(640,140,560,140,1.2,.9);
  for(const[x,z,h]of[[664,44,9],[667,51,10.5],[661,57,8],[670,62,9.5],[668,69,11],[673,99,9],[676,106,10],[671,112,8.5],[667,118,10],[661,126,9],[549,48,8.5],[547,55,10],[549,102,9.5],[546,110,8],[551,117,9],[651,150,9],[660,160,8],[665,172,10],[640,152,9.5],[588,155,8.5],[598,156,10],[610,154,9]])palms.push([x,z,h]);
  f.mat(L.none,[.10,.11,.11],.5,.4);const fence=(a,b)=>{const l=hypot(b[0]-a[0],b[1]-a[1]),n=round(l/2.5);for(let i=0;i<=n;i++)f.box(a[0]+(b[0]-a[0])*i/n-.03,Q,a[1]+(b[1]-a[1])*i/n-.03,a[0]+(b[0]-a[0])*i/n+.03,Q+2.2,a[1]+(b[1]-a[1])*i/n+.03,'y');for(const y of[.3,.9,1.5,2.15])f.beam(...a,...b,.03,Q+y,Q+y+.04,'ab')};fence([645,40],[687,40]);
  k.home();f.home();s.home();
  // luggage cages under the arcade (instanced by velana.js)
  for(let i=0;i<34;i++){const row=i%2;goods.push(['cart',N.P(62.5+floor(i/2)*1.32,-4.4-row*2.6)[0],Q,N.P(62.5,-4.4-row*2.6)[1],PI/2+(r()-.5)*.1])}
  for(let i=0;i<7;i++)goods.push(['bags',566+r()*66,Q,29.6+r()*2.6,r()*6]);
  return{k,f,g,s,lamps,leaves,palms,people,berths,goods}}
