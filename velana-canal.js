// Hulhumale's canals: four bridges over the first, one over the second, as mapped, with the shapes of the photographs. White ribbons over the footways on three of them; two tall lattice arches on the second from the harbour, which meet on one block at its south end.
import {Kit,L,pairs} from './velana-kit.js';
import {steps} from './velana-marks.js';
const {sin,cos,PI,hypot,max,min,abs,atan2,round,sign}=Math;const G=2.03,WH=[.74,.74,.72],CO=[.56,.55,.52];
const sm=(a,b,x)=>{x=min(1,max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
// lite: for far away, without rails, planters, lamps and lattice
export function canals(data,V,lite=false){const k=new Kit(1550,-3500);
  for(const b of data.hbr){const leaf=b.s==='leaf',arch=b.s==='arch',S=steps(pairs(b.p),lite?9:2.4),T=S.len,H=b.s==='plain'?2.9:3.7,hw=b.w/2,F=min(hw-3.9,6.6);
    const Y=s=>G+.03+H*sin(PI*min(1,max(0,s/T)))**1.35,W=s=>{const u=s/T;return hw+(leaf?1.9*sm(.38,.47,u)*sm(.62,.53,u)-.9*sm(.12,.3,u)*sm(.88,.7,u):0)+(arch?1.2*(sm(.2,0,u)+sm(.8,1,u)):0)};
    const at=(p,o,y)=>[p[0]-p[3]*o,y,p[1]+p[2]*o],P=s=>{let i=0;while(i<S.length-2&&S[i+1][4]<s)i++;const a=S[i],c=S[i+1],t=(s-a[4])/(c[4]-a[4]);return[a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t,a[2],a[3],s]};
    // underside: a flat arch from bank to bank, solid ramps on land
    const wet=[T*.225,T*.775],un=s=>{const u=(s-wet[0])/(wet[1]-wet[0]);return u<=0||u>=1?.2:min(Y(s)-.95,.9+(Y(T/2)-2.0)*(1-(2*u-1)**2)**.6)},face=arch?CO:leaf?WH:[.62,.61,.58];
    const band=(f,g,y0,y1,m)=>{k.mat(...m);for(let i=0;i<S.length-1;i++){const p=S[i],q=S[i+1],a=p[4],c=q[4];k.quad(at(p,f(a),Y(a)+y0),at(p,g(a),Y(a)+y1),at(q,g(c),Y(c)+y1),at(q,f(c),Y(c)+y0))}};
    // the road, its median, the kerbs, the blue cycle lane and the footways
    band(()=>-F,()=>F,0,0,[L.asph,[.13,.13,.135],.9]);for(const d of[-1,1]){const lo=(f,g,y0,y1,m)=>d>0?band(s=>f(s),s=>g(s),y0,y1,m):band(s=>-g(s),s=>-f(s),y1,y0,m);
      const cy=b.s==='plain'?F+.3:F+2.6;if(b.s!=='plain')lo(()=>F+.3,()=>cy,.14,.14,[L.pave,[.055,.21,.46],.8]);lo(()=>cy,s=>W(s)-.3,.14,.14,[L.pave,[.52,.51,.48],.85]);lo(()=>F,()=>F+.3,.16,.16,[L.conc,[.60,.59,.56],.85]);lo(s=>W(s)-.3,s=>W(s),.34,.34,[L.none,face,.6]);
      k.mat(L.none,[.60,.60,.58],.7);if(!lite)for(let i=0;i<S.length-1;i+=2){const a=P(S[i][4]),c=S[i+1];for(const o of[F*.52]){k.quad(at(a,d*o-.07,Y(a[4])+.02),at(a,d*o+.07,Y(a[4])+.02),at(c,d*o+.07,Y(c[4])+.02),at(c,d*o-.07,Y(c[4])+.02))}}
      // side wall down to the underside, and the wall the other way (seen from the road)
      for(let i=0;i<S.length-1;i++){const p=S[i],q=S[i+1],a=p[4],c=q[4],A=at(p,d*W(a),Y(a)+.34),B=at(q,d*W(c),Y(c)+.34),A0=at(p,d*(W(a)-.25),un(a)),B0=at(q,d*(W(c)-.25),un(c));k.mat(arch?L.conc:L.none,face,.65);d>0?k.quad(A0,B0,B,A):k.quad(B0,A0,A,B)
        if(lite)continue;k.mat(L.none,arch?[.66,.66,.64]:WH,.5);if(i%2===0)k.box(A[0]-.05,A[1],A[2]-.05,A[0]+.05,A[1]+.78,A[2]+.05,'yY');for(const[h,t]of[[.28,.05],[.52,.05],[.78,.09]])for(const e of[-1,1]){const n=[at(p,d*W(a)+e*.04,Y(a)+.34+h-t),at(q,d*W(c)+e*.04,Y(c)+.34+h-t),at(q,d*W(c)+e*.04,Y(c)+.34+h),at(p,d*W(a)+e*.04,Y(a)+.34+h)];e>0?k.quad(...n):k.quad(n[1],n[0],n[3],n[2])}}
      // planters along the kerb, green in the middle
      if(b.s!=='plain'&&!lite)for(let s=T*.12;s<T*.88;s+=3.3){const p=P(s),y=Y(s);k.at(at(p,d*(F+.42),0)[0],0,at(p,d*(F+.42),0)[2],atan2(p[2],-p[3]));k.mat(L.conc,[.66,.65,.62],.8);k.box(-.25,y,-1.1,.25,y+.62,1.1,'y');k.mat(L.none,[.05,.13,.035],1);k.box(-.17,y+.6,-1,.17,y+.86,1,'y');k.home()}
      // lamps
      if(!lite)for(const u of[.1,.37,.63,.9]){const p=P(T*u),y=Y(T*u),a=at(p,d*(F+.42),y),c=at(p,d*(F-1.1),y);k.mat(L.none,[.70,.70,.69],.45,.2);k.tube([[a[0],y,a[2]],[a[0]*.98+c[0]*.02,y+4.5,a[2]*.98+c[2]*.02],[a[0]*.85+c[0]*.15,y+7.4,a[2]*.85+c[2]*.15],[c[0],y+8.5,c[2]]],[.09,.08,.07,.05],5);k.mat(L.none,[1,.86,.64],.4,0,1);k.box(c[0]-.28,y+8.4,c[2]-.28,c[0]+.28,y+8.48,c[2]+.28);V.lamps.push([c[0],c[2],0,0,y+8.4])}
      // the white ribbons, two on each side, a sheet of cloth in the crown of each
      if(leaf)for(const[u0,u1]of[[.13,.475],[.525,.87]]){const n=lite?8:18,A=[],B=[];for(let i=0;i<=n;i++){const t=i/n,s=T*(u0+(u1-u0)*t),p=P(s),e=.12+1.05*sm(.2,.42,t)*sm(.8,.58,t),h=Y(s)+.15+4.7*sin(PI*t)**.85,o=F+2.75+.7*sin(PI*t);A.push(at(p,d*(o-e),h-.05*e));B.push(at(p,d*(o+e),h+.12*e))}
        k.mat(L.none,[.82,.82,.80],.42);const r=A.map((_,i)=>.24-.10*sin(PI*i/n));k.tube(A,r,lite?3:6);if(!lite)k.tube(B,r,6);k.mat(L.none,[.50,.49,.46],.8);for(let i=lite?2:5;i<n-(lite?2:5);i++){k.quad(A[i],B[i],B[i+1],A[i+1]);k.quad(A[i],A[i+1],B[i+1],B[i])}}}
    // median: low concrete wall
    k.mat(L.conc,[.66,.65,.62],.8);for(let i=(arch?0:2);i<S.length-3;i++){const p=S[i],q=S[i+1],a=Y(p[4]),c=Y(q[4]);if(b.s==='plain')break;for(const e of[-1,1]){const n=[at(p,e*.3,a),at(q,e*.3,c),at(q,e*.17,c+.85),at(p,e*.17,a+.85)];e>0?k.quad(...n):k.quad(n[1],n[0],n[3],n[2])}k.quad(at(p,-.17,a+.85),at(p,.17,a+.85),at(q,.17,c+.85),at(q,-.17,c+.85))}
    // underside and the two banks' walls
    k.mat(L.conc,[.50,.49,.46],.9);for(let i=0;i<S.length-1;i++){const p=S[i],q=S[i+1],a=p[4],c=q[4];if(c<wet[0]-3||a>wet[1]+3)continue;k.quad(at(p,W(a)-.25,un(a)),at(p,-W(a)+.25,un(a)),at(q,-W(c)+.25,un(c)),at(q,W(c)-.25,un(c)))}
    for(const s of wet){const p=P(s);k.at(p[0],0,p[1],atan2(p[2],-p[3]));k.mat(L.conc,CO,.9);k.box(-hw+.8,-3,-1.3,hw-.8,Y(s)-1,1.3,'yY');k.home()}
    if(arch){// data run from north to south: feet apart beside the deck in the north, together on the leaning block in the south
      const p1=P(T*.865),y1=Y(T*.865);k.mat(L.conc,CO,.9);const bx=(f,o,y)=>[p1[0]+p1[2]*f-p1[3]*o,y,p1[1]+p1[3]*f+p1[2]*o],lo=[bx(-1.6,-1.5,y1),bx(-1.6,1.5,y1),bx(6.8,1.5,y1-.6),bx(6.8,-1.5,y1-.6)],hi=[bx(-5.4,-1.7,y1+5.6),bx(-5.4,1.7,y1+5.6),bx(-.6,1.7,y1+6.6),bx(-.6,-1.7,y1+6.6)];for(let i=0;i<4;i++){const j=(i+1)%4;k.quad(lo[j],lo[i],hi[i],hi[j])}k.quad(hi[0],hi[3],hi[2],hi[1]);
      for(const d of[-1,1]){const n=lite?10:26,C=[],p0=P(T*.10);const f=at(p0,d*(W(T*.10)+1.9),1.4),e=bx(-3.6,d*.8,y1+5.4);for(let i=0;i<=n;i++){const t=i/n;C.push([f[0]+(e[0]-f[0])*t,f[1]+(e[1]-f[1])*t+15.2*(1-(2*t-1)**2)**.86,f[2]+(e[2]-f[2])*t])}
        if(lite){k.mat(L.none,[.72,.73,.73],.5);k.tube(C,.55,4);continue}
        const R=C.map((c,i)=>{const a=C[max(0,i-1)],q=C[min(n,i+1)];let x=q[0]-a[0],y=q[1]-a[1],z=q[2]-a[2];const l=hypot(x,y,z);x/=l;y/=l;z/=l;const hl=hypot(x,z)||1,sx=-z/hl,sz=x/hl,w=[-sz*y,sz*x-sx*z,sx*y],e=.85;return[[0,1],[-.87,-.5],[.87,-.5]].map(([v,u])=>[c[0]+(sx*v+w[0]*u)*e,c[1]+w[1]*u*e,c[2]+(sz*v+w[2]*u)*e])});
        k.mat(L.none,[.76,.77,.77],.4,.2);for(let j=0;j<3;j++)k.tube(R.map(r=>r[j]),.13,5);for(let i=0;i<n;i++)for(let j=0;j<3;j++){const j2=(j+1)%3;k.tube(i%2?[R[i][j],R[i+1][j2]]:[R[i][j2],R[i+1][j]],.055,3);if(i%2===0)k.tube([R[i][j],R[i][j2]],.05,3)}
        k.mat(L.none,[.55,.56,.57],.4,.4);for(let i=4;i<n-3;i+=2){const c=C[i],s=T*(.10+.765*i/n),p=P(s),q=at(p,d*(W(s)-.5),Y(s)+.3);k.tube([[c[0],c[1]-.6,c[2]],q],.045,3)}
        k.mat(L.conc,CO,.9);k.at(f[0],0,f[2],atan2(p0[2],-p0[3])).box(-1.4,-1,-2,1.4,1.95,2);k.home()}}}
  // pontoons of the northern harbour
  for(const w of data.pont??[]){const[a,b]=pairs(w);k.mat(L.deck,[.42,.38,.33],.85);k.beam(...a,...b,3,.45,.85,'');k.mat(L.conc,[.5,.49,.46],.9);k.beam(...a,...b,2.4,-.3,.45,'');const l=hypot(b[0]-a[0],b[1]-a[1]);if(!lite)for(let s=4;s<l;s+=18){const x=a[0]+(b[0]-a[0])*s/l,z=a[1]+(b[1]-a[1])*s/l,n=[-(b[1]-a[1])/l*1.75,(b[0]-a[0])/l*1.75];k.mat(L.none,[.24,.23,.22],.7);k.cyl(x+n[0],z+n[1],-4,2.6,.16,.16,7,1)}}
  return k}
