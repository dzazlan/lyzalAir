// How the small aerobatic aircraft flies. No pictures in here, so that tools can fly it too (tools/fly/stunt.mjs). SI units; body axes: x right, y up, z back.
const clamp=(x,a,b)=>x<a?a:x>b?b:x,ss=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)},mix=(a,b,t)=>a+(b-a)*t,g=9.81;
export const RUN={x:212,z:-2120,h:Math.PI,y:2.02},GEAR=1.48;   // where it waits: the north end of the long runway of Velana, looking south
const M=720,S=9.1,CLA=4.9,CD0=.036,K=.058,P=212e3,T0=7400,RHO=1.16;   // like the two hundred knot racers: 330 hp, 7.4 m of span, ten g
// gates: x, z, heading, 1 if to be flown on edge
export const G=[[-760,1330,355],[-735,900,3],[-820,470,345],[-735,30,8],[-860,-430,338],[-1090,-900,332,1],[-1560,-1290,275],[-2000,-1010,200],[-2090,-520,184],[-2010,-30,160,1],[-1690,330,118],[-1130,420,82]].map(([X,Z,h,k])=>({X,Z,h:h*Math.PI/180,k:!!k,s:Math.sin(h*Math.PI/180),c:-Math.cos(h*Math.PI/180)})),HALF=10,TOP=25;
export function stunt(world){
  const s={X:0,Y:0,Z:0,q:[0,0,0,1],v:[0,0,0],p:0,qr:0,r:0,thr:0,rpm:0,prop:0,ground:true,th:.235,nz:1,al:0,be:0,V:0,hdg:0,pitch:0,bank:0,ail:0,ele:0,rud:0,dead:'',level:'easy',A:[1,0,0,0,1,0,0,0,1]};
  // the three body axes in the world: right, up, back
  const axes=()=>{const[x,y,z,w]=s.q,A=s.A;A[0]=1-2*(y*y+z*z);A[1]=2*(x*y+z*w);A[2]=2*(x*z-y*w);A[3]=2*(x*y-z*w);A[4]=1-2*(x*x+z*z);A[5]=2*(y*z+x*w);A[6]=2*(x*z+y*w);A[7]=2*(y*z-x*w);A[8]=1-2*(x*x+y*y);
    s.hdg=Math.atan2(-A[6],A[8]);s.pitch=Math.asin(clamp(-A[7],-1,1));s.bank=Math.atan2(-A[1],A[4])};
  const turn=(a,b,c)=>{const l=Math.hypot(a,b,c);if(l<1e-9)return;const k=Math.sin(l/2)/l,x=a*k,y=b*k,z=c*k,w=Math.cos(l/2),[X,Y,Z,W]=s.q,q=[W*x+X*w+Y*z-Z*y,W*y-X*z+Y*w+Z*x,W*z+X*y-Y*x+Z*w,W*w-X*x-Y*y-Z*z],n=1/Math.hypot(...q);for(let i=0;i<4;i++)s.q[i]=q[i]*n};
  const face=(h,p)=>{const a=Math.sin(-h/2),b=Math.cos(-h/2),c=Math.sin(p/2),d=Math.cos(p/2);s.q=[b*c,a*d,-a*c,b*d]};   // heading, nose up
  const stand=()=>s.Y=world.ground(s.X,s.Z)+GEAR*Math.cos(s.th)-.8*Math.sin(s.th);
  s.reset=(o=RUN)=>{s.X=o.x;s.Z=o.z;s.v=[0,0,0];s.p=s.qr=s.r=s.thr=s.rpm=0;s.th=.235;s.ground=true;s.dead='';s.nz=1;s.V=0;s.al=s.be=0;face(o.h,s.th);stand();axes()};
  s.step=(h,u)=>{   // u: x roll to the right, y pull, r yaw to the right, thr 0..1
    const A=s.A,ex=v=>v*(.45+.55*Math.abs(v)),ux=ex(clamp(u.x,-1,1)),uy=ex(clamp(u.y,-1,1)),ur=clamp(u.r,-1,1),hard=s.level==='real';
    s.thr+=clamp(u.thr-s.thr,-h*1.6,h*1.3);const idle=s.lit?.30:0;s.lit=s.lit&&!s.dead||u.thr>.03;const want=s.lit?idle+(1-idle)*Math.max(s.thr,ss(15,90,s.V)*.55):0;s.rpm+=(want-s.rpm)*Math.min(1,h*(s.rpm<.25?.9:4));s.prop+=s.rpm*283*h;
    for(const[k,v]of[['ail',ux],['ele',uy],['rud',ur]])s[k]+=(v-s[k])*Math.min(1,h*18);
    const W=world.wind,pw=s.thr*ss(.2,.32,s.rpm);
    if(s.ground){   // on its wheels: one speed, along the nose
      let V=s.V;const T=pw*Math.min(T0,P/Math.max(V,1)),qd=.5*RHO*V*V,tail=mix(.235,.022,ss(13,26,V)),lift=ss(19,29,V);s.th+=(clamp(tail+uy*.26*lift,0,.235)-s.th)*Math.min(1,h*4.5);const CL=CLA*s.th*.92,L=qd*S*CL;
      V+=(T/M-qd*S*(CD0+K*CL*CL)/M-(V>.05?.022*g*(1-Math.min(1,L/M/g)):0)-(u.thr<.02?3.4*ss(0,.6,V):0))*h;V=Math.max(0,V);s.V=V;
      const yr=clamp(ur+ux*.8,-1,1)*.85*ss(0,5,V)*(1-.72*ss(18,45,V));s.hdg+=yr*h;face(s.hdg,s.th);axes();const dx=Math.sin(s.hdg),dz=-Math.cos(s.hdg);s.v=[dx*V,0,dz*V];s.X+=dx*V*h;s.Z+=dz*V*h;stand();s.nz=1;s.al=s.th;s.be=0;s.p=s.qr=0;s.r=yr;
      if(L>M*g*1.02){s.ground=false;s.v[1]=.25}else if(!world.flat(s.X,s.Z))s.dead='off';const w=world.hit(s.X,s.Y,s.Z);if(w)s.dead='wall';return}
    const vx=s.v[0]-W[0],vy=s.v[1],vz=s.v[2]-W[1],V=Math.max(Math.hypot(vx,vy,vz),.5),f=-(vx*A[6]+vy*A[7]+vz*A[8]),up=vx*A[3]+vy*A[4]+vz*A[5],si=vx*A[0]+vy*A[1]+vz*A[2],al=Math.atan2(-up,f),be=Math.atan2(si,Math.abs(f)+1e-3),qd=.5*RHO*V*V;s.V=V;s.al=al;s.be=be;
    const st=ss(.27,.44,Math.abs(al)),CL=mix(CLA*al,1.05*Math.sin(2*al),st),CD=CD0+K*Math.min(CL*CL,2.6)+st*1.5*Math.sin(al)**2+.35*be*be,L=qd*S*CL/M,D=qd*S*CD/M,Y=-qd*S*1.15*Math.sin(be)/M,T=pw*Math.min(T0*(1-V/420),P/V)/M;s.stall=st*ss(8,20,V);
    // lift stands on the air stream, in the plane of symmetry
    const a=[vx/V,vy/V,vz/V],k=A[3]*a[0]+A[4]*a[1]+A[5]*a[2];let l=[A[3]-a[0]*k,A[4]-a[1]*k,A[5]-a[2]*k];const n=Math.hypot(...l)||1;for(let i=0;i<3;i++)l[i]/=n;
    const F=[0,0,0];for(let i=0;i<3;i++)F[i]=l[i]*L-a[i]*D+A[i]*Y-A[6+i]*T;s.nz=F[0]*A[3]+F[1]*A[4]+F[2]*A[5];s.nz/=g;
    // ---------- the stick asks for turning speeds; the air decides how much of it comes
    const au=clamp(V/42,0,1)**1.5,wash=Math.min(1,au+.42*pw),path=V>14?(s.nz-A[4])*g/V:0,aM=Math.min(.262,10.5*M*g/(qd*S*CLA)),am=-Math.min(.215,7*M*g/(qd*S*CLA));
    let q=uy*2.1*wash;if(uy>.02)q=Math.min(q,Math.max(-.6,path+(aM-al)*9));else if(uy<-.02)q=Math.max(q,Math.min(.6,path+(am-al)*9));else if(!hard&&au>.8)q+=0;q=q*wash-(1-au)*clamp(al,-1,1)*1.6-s.stall*Math.sign(al)*.5;
    let p=ux*(hard?7.2:5.6)*clamp(V/68,.04,1.08)*(1-.6*s.stall);if(!hard&&Math.abs(ux)<.02&&Math.abs(s.bank)<.16&&Math.abs(s.pitch)<.5)p-=s.bank*1.6;   // wings nearly level: they settle there
    const r=ur*.8*wash+be*2.6*au;
    s.p+=(p-s.p)*Math.min(1,h*(12+6*au));s.qr+=(q-s.qr)*Math.min(1,h*10);s.r+=(r-s.r)*Math.min(1,h*6);turn(s.qr*h,-s.r*h,-s.p*h);axes();
    s.v[0]+=F[0]*h;s.v[1]+=(F[1]-g)*h;s.v[2]+=F[2]*h;s.X+=s.v[0]*h;s.Y+=s.v[1]*h;s.Z+=s.v[2]*h;
    // ---------- what lies below
    const w=world.hit(s.X,s.Y,s.Z);if(w){s.dead='wall';return}
    const G=world.ground(s.X,s.Z),low=G+(world.flat(s.X,s.Z)?GEAR*Math.cos(s.pitch)*Math.max(.3,A[4])-.8*Math.sin(s.pitch):.7);
    if(s.Y<low){if(world.flat(s.X,s.Z)&&s.v[1]>-5.2&&Math.abs(s.bank)<.38&&s.pitch>-.14&&A[4]>0){s.touch=-s.v[1];s.ground=true;s.th=clamp(s.pitch,0,.235);s.V=Math.hypot(s.v[0],s.v[2]);s.hdg=Math.atan2(-A[6],A[8]);face(s.hdg,s.th);stand();axes()}else s.dead=G>.5?'land':'sea'}};
  s.reset();return s}
