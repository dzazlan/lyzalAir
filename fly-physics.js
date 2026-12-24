// The aeroplane as a body in air and water. Knows nothing of browsers: numbers in, numbers out, in steps of 1/120 s.
// Body axes as in three.js: +x right wing, +y up, -z nose. Inside: p roll right = -wz, q nose up = +wx, r nose right = -wy.
// The coefficients are those published for the Twin Otter (icing research flights), with the drag and the inertia of two floats added.
export const KT=.514444,G=9.81,RHO0=1.225,DEG=Math.PI/180;
const RW=1025,clamp=(x,a,b)=>x<a?a:x>b?b:x,sat=x=>x<0?0:x>1?1:x,ss=(a,b,x)=>{x=sat((x-a)/(b-a));return x*x*(3-2*x)};
export const AC={m:5250,S:39,b:19.8,c:1.97,Ix:24500,Iy:37000,Iz:52000,cg:2.55,keel:3.05,fx:1.95,
  a:5.3,cl0:.36,as:.245,cd0:.071,k:.049,flap:[0,.27,.54,1]};
export const dClF=f=>1.0*(1.38*f-.38*f*f),dCdF=f=>.012*f+.062*f*f;   // what flaps add
export const rhoAt=Y=>1.176*Math.exp(-Math.max(0,Y)/9700);             // 28 degrees at the sea, as it is there
// lift and drag of a wing section from the angle of attack (rad) and flap setting. out: [cl,cd,stalled 0..1]
export function polar(al,f,ge,out){const as=AC.as-.012*f,s=1/(1+Math.exp(-(al-as)/.017)),t=1/(1+Math.exp((al+.27)/.03)),d=Math.max(s,t),l=(AC.cl0+dClF(f)+AC.a*al)*(1+.05*ge),sn=Math.sin(al),co=Math.cos(al);
  // above the bend the lift falls off gently, far beyond it is a flat plate
  const post=Math.max(.62*(AC.cl0+dClF(f)+AC.a*as)*Math.max(0,1-(al-as)*1.5),0)+.9*sn*co;out[0]=l*(1-d)+(s>t?post:1.3*sn*co)*d;out[1]=AC.cd0+dCdF(f)+AC.k*out[0]*out[0]*(1-.35*ge)+d*1.6*sn*sn;out[2]=s;return out}
// speeds (IAS, m/s) at which the wing gives up
export const vStall=(f,n=1)=>{const cl=clMax(f);return Math.sqrt(2*AC.m*G*n/(RHO0*AC.S*cl))};
const cm=new Map(),tp=[0,0,0];export const clMax=f=>{const k=Math.round(f*50);if(cm.has(k))return cm.get(k);let m=0;for(let a=0;a<.35;a+=.002)m=Math.max(m,polar(a,k/50,0,tp)[0]);cm.set(k,m);return m};
export const alphaFor=(cl,f)=>(cl-AC.cl0-dClF(f))/AC.a;

// ---------- the floats: strips along the keel. z, height of the keel, its slope, width, length of the strip, 1 behind the step
const STEP=.28,strips=[];{const zs=[];for(let i=0;i<8;i++)zs.push([-5.2+(5.48/8)*(i+.5),5.48/8,0]);for(let i=0;i<5;i++)zs.push([STEP+(4.32/5)*(i+.5),4.32/5,1]);
  const y=(z,a)=>a?-AC.keel+.06+(z-STEP)*.078:-AC.keel+.98*Math.pow(clamp((-1.9-z)/3.3,0,1),2.3);
  for(const[z,dx,a]of zs)strips.push({z,dx,a,y:y(z,a),s:(y(z+.05,a)-y(z-.05,a))/.1,b:1.06*(a?1-.35*Math.pow((z-STEP)/4.32,2):1-.72*Math.pow(clamp((-2.4-z)/2.8,0,1),1.7)),at:0,nl:1})}for(const s of strips){s.at=Math.atan(s.s);s.nl=1/Math.sqrt(1+s.s*s.s)}
export const STRIPS=strips;
const TB=.42,DECK=.98;                       // tan of the deadrise, depth of the hull
const area=(d,b)=>{d=Math.min(d,DECK);const h=b*.5*TB;return d<=0?0:d<h?d*d/TB:h*h/TB+b*(d-h)};
const SP=[-4.3,-.4,3.7];                     // where the surface is asked for its height, along each float

export function body(){
  const S={X:0,Y:AC.cg,Z:0,qx:0,qy:0,qz:0,qw:1,vx:0,vy:0,vz:0,wx:0,wy:0,wz:0,
    ng:[.52,.52],np:[.5,.5],pw:[.04,.04],T:[0,0],vi:[0,0],prop:[0,0],run:[1,1],beta:0,          // engines: gas generator, propeller, power, thrust, wash, blade angle, running, reverse
    flaps:0,ail:0,ele:0,rud:0,wrud:0,wrudDown:false,                                             // where things are now
    R:new Float64Array(9),ub:0,vb:0,wb:0,V:0,al:0,be:0,ias:0,gs:0,hdg:0,trk:0,pitch:0,bank:0,gam:0,nz:1,ax:0,rho:1.17,    // worked out
    onWater:false,wet:[0,0],spd:[0,0],plane:0,dyn:0,buoy:0,stall:0,stl:[0,0],ge:0,sea:0,ground:-40,sd:-100,depth:40,veg:0,land:0,tip:0,nose:0,skid:0,wingClear:9,
    Mx0:0,MxE:1,Mz0:0,MzA:1,My0:0,MyR:1,Fup:0,drag:0,thrust:0,fv:0,agl:0,fs:0,
    tie:null,t:0,W:[0,0,0],gust:[0,0,0,0],g1:[0,0,0,0],touch:null};
  const hs=new Float64Array(6),hv=new Float64Array(6),hset=[false],rnd=(s=>()=>(s=Math.imul(s^s>>>15,1|s),s^=s+Math.imul(s^s>>>7,61|s),((s^s>>>14)>>>0)/4294967296))(11),o3=[0,0,0],pl=[0,0,0],gr={sd:-100,depth:40,veg:0,y:-40};
  let grT=0,gX=1e9,gZ=1e9;

  const rot=()=>{const{qx:x,qy:y,qz:z,qw:w,R}=S;R[0]=1-2*(y*y+z*z);R[1]=2*(x*y-z*w);R[2]=2*(x*z+y*w);R[3]=2*(x*y+z*w);R[4]=1-2*(x*x+z*z);R[5]=2*(y*z-x*w);R[6]=2*(x*z-y*w);R[7]=2*(y*z+x*w);R[8]=1-2*(x*x+y*y)};
  // attitude from compass heading, pitch, bank (right +)
  S.set=(hdg,pitch=0,bank=0)=>{const a=-hdg/2,b=pitch/2,c=-bank/2,cy=Math.cos(a),sy=Math.sin(a),cx=Math.cos(b),sx=Math.sin(b),cz=Math.cos(c),sz=Math.sin(c);   // order Y X Z
    S.qx=cy*sx*cz+sy*cx*sz;S.qy=sy*cx*cz-cy*sx*sz;S.qz=cy*cx*sz-sy*sx*cz;S.qw=cy*cx*cz+sy*sx*sz;rot();angles()};
  S.fwd=()=>[-S.R[2],-S.R[5],-S.R[8]];
  const angles=()=>{const R=S.R;S.pitch=Math.asin(clamp(-R[5],-1,1));S.hdg=Math.atan2(-R[2],R[8]);if(S.hdg<0)S.hdg+=2*Math.PI;S.bank=Math.atan2(-R[3],R[4])};
  S.reset=(o={})=>{Object.assign(S,{X:0,Z:0,Y:AC.cg,vx:0,vy:0,vz:0,wx:0,wy:0,wz:0,flaps:0,ail:0,ele:0,rud:0,wrud:0,beta:0,stall:0,tie:null,plane:0,touch:null,tip:0,nose:0,fs:0,fv:0,nz:1,ax:0,land:0,agl:(o.Y??AC.cg)-AC.keel},o);S.set(o.hdg||0,o.pitch||0,o.bank||0);if(o.speed!==undefined){const g=o.gam||0;S.vx=Math.sin(o.hdg||0)*o.speed*Math.cos(g);S.vz=-Math.cos(o.hdg||0)*o.speed*Math.cos(g);S.vy=o.speed*Math.sin(g)}
    const p=o.power??0;for(let i=0;i<2;i++){S.ng[i]=.52+.48*p;S.np[i]=p>.1?.9:.5;S.pw[i]=.03+.97*p;S.vi[i]=0;S.T[i]=0}hset[0]=false;gX=1e9;S.gust.fill(0);S.g1.fill(0);S.onWater=S.Y<AC.keel-.1;S.ias=S.V=Math.hypot(S.vx,S.vy,S.vz);S.gs=S.fs=Math.hypot(S.vx,S.vz);S.trk=S.hdg};

  // ctl: ail ele rud -1..1, thr 0..1, rev 0..1, flaps 0..1, wrud (down) bool, diff -1..1 more power on the left engine
  // env: wind(X,Y,Z,out) world m/s, sea(X,Z) height, ground(X,Z,out) {sd,depth,veg,y}, turb (rms of the gusts, m/s)
  S.step=(dt,ctl,env)=>{
    S.t+=dt;rot();const R=S.R,m=AC.m;
    // ---------- air
    S.rho=rhoAt(S.Y);env.wind?.(S.X,S.Y,S.Z,o3);const V0=Math.max(S.V,6),tb=(env.turb||0)*ss(-.5,25,S.Y-3)+(env.turb||0)*.25;
    for(let i=0;i<4;i++){const L=i===3?60:i===1?130:190,k=Math.min(.5,V0/L*dt),n=(rnd()+rnd()+rnd()-1.5)*2;S.g1[i]+=-k*S.g1[i]+Math.sqrt(2*k)*n*tb*(i===3?.8:1);S.gust[i]+=(S.g1[i]-S.gust[i])*Math.min(1,dt*7)}   // smoothed: a push, never a rattle
    const Wx=o3[0]+S.gust[0],Wy=o3[1]*ss(0,30,S.Y)+S.gust[1]*.8*ss(1,40,S.Y),Wz=o3[2]+S.gust[2];S.W[0]=Wx;S.W[1]=Wy;S.W[2]=Wz;
    const ax=S.vx-Wx,ay=S.vy-Wy,az=S.vz-Wz,vb=R[0]*ax+R[3]*ay+R[6]*az,wb=R[1]*ax+R[4]*ay+R[7]*az,ub=-(R[2]*ax+R[5]*ay+R[8]*az);
    const V=Math.sqrt(ax*ax+ay*ay+az*az);S.ub=ub;S.vb=vb;S.wb=wb;S.V=V;S.ias=(ub>0?V:-V)*Math.sqrt(S.rho/RHO0);S.al=V>3?Math.atan2(-wb,Math.max(ub,1)):0;S.be=V>3?Math.asin(clamp(vb/V,-1,1)):0;
    const p=-S.wz,q=S.wx,r=-S.wy,Q=.5*S.rho*V*V,hw=Math.max(.5,S.Y+1.25-S.sea);S.ge=Math.exp(-hw/5.5);
    // ---------- controls move, engines spool
    const kc=Math.min(1,dt*18),lc=4*dt;S.ail+=clamp((clamp(ctl.ail,-1,1)-S.ail)*kc,-lc,lc);S.ele+=clamp((clamp(ctl.ele,-1,1)-S.ele)*kc,-lc,lc);S.rud+=clamp((clamp(ctl.rud,-1,1)-S.rud)*kc,-lc,lc);S.flaps+=clamp((ctl.flaps||0)-S.flaps,-dt/7,dt/7);
    S.beta+=clamp((ctl.rev||0)-S.beta,-dt/.5,dt/.5);S.wrudDown=!!ctl.wrud;S.wrud+=clamp((S.wrudDown?clamp(ctl.rud,-1,1):0)-S.wrud,-dt*2.2,dt*2.2);
    let Tsum=0,wash=0,Fx=0,Fy=0,Fz=0,Mx=0,My=0,Mz=0;const lapse=Math.min(1,Math.pow(S.rho/1.176,.75)*1.08);
    for(let i=0;i<2;i++){const held=S.onWater&&S.run[1-i]&&S.ng[1-i]<.48,lv=S.run[i]&&!held?clamp((ctl.rev>0?Math.max(0,ctl.rev-.35)*.85:ctl.thr)+(i?-1:1)*(ctl.diff||0)*.04,0,1):0,to=S.run[i]?.52+.48*Math.pow(lv,.8):0,d=to-S.ng[i];S.ng[i]+=clamp(d*dt*2.2,-dt*.22,dt*(.09+.32*ss(.52,.8,S.ng[i])));
      const g=sat((S.ng[i]-.52)/.48);S.pw[i]=S.run[i]*(.034+.966*Math.pow(g,1.45))*lapse;const P=S.pw[i]*462300,np=S.run[i]?Math.min(1,.44+.5*Math.pow(S.pw[i],.3)+.0022*Math.max(0,ub))*ss(.1,.5,S.ng[i]):S.V>15?.05:0;S.np[i]+=(np-S.np[i])*Math.min(1,dt*(S.run[i]?1.6:.62));S.prop[i]+=S.np[i]*230.4*dt;
      // what a disc of 2.6 m can push: power = thrust * (speed + wash)
      const A2=2*S.rho*5.3,u=Math.max(0,ub),Tp=S.T[i]>0?S.T[i]:0;S.vi[i]=Math.sqrt(u*u*.25+Math.max(Tp,40)/A2)-u*.5;let T=.83*P/Math.max(2.5,u+S.vi[i]);
      T-=.5*S.rho*u*u*5.3*.055*(1-ss(.02,.25,S.pw[i]));if(S.beta>0)T=T*(1-Math.min(1.5,S.beta*3.2))-(S.beta>.3?380*S.beta*(u/12):0);   // blades flat at a third of the way, then backwards, with power added
      if(S.onWater&&ctl.diff)T+=(i?-1:1)*ctl.diff*2900*S.run[i];   // one propeller pulls, the other holds back: turns on the spot
      S.T[i]+=(T-S.T[i])*Math.min(1,dt*9);const x=i?2.85:-2.85,Ti=S.T[i];Fz-=Ti;Mx-=.85*Ti;My+=x*Ti;Tsum+=Ti;wash+=S.vi[i]*.5}
    S.thrust=Tsum;
    // ---------- wing, left and right half on their own: damps rolling, drops a wing in the stall
    let cs=0,Lsum=0,Dsum=0;const ey=4.6;
    for(let k=0;k<2;k++){const y=k?ey:-ey,u=Math.max(ub-r*y,.5),w=wb-p*y-(k?1:-1)*S.gust[3]*.5,v2=(u*u+w*w),al=Math.atan2(-w,u);polar(al,S.flaps,S.ge,pl);S.stl[k]=pl[2];cs+=pl[2]*.5;
      const qs=.5*S.rho*v2*AC.S*.5*(ub>0?1:.2),L=qs*pl[0]*(1+.05*wash/Math.max(V,12)*(1+S.flaps)),D=qs*(pl[1]+.18*S.be*S.be),c=Math.cos(al),s=Math.sin(al),fy=L*c+D*s,fz=-L*s+D*c;Fy+=fy;Fz+=fz;My-=y*fz;Mz+=y*fy;Lsum+=L;Dsum+=D}
    S.drag=Dsum;S.stall+=(ss(.10,.75,cs+ss(AC.as-.045,AC.as+.02,S.al)*.4)*(V>14&&!S.onWater?1:0)-S.stall)*Math.min(1,dt*6);
    // ---------- tail, fuselage, control surfaces. the wash of the propellers keeps rudder and elevator alive when slow
    const Vd=Math.max(V,9),qS=Q*AC.S,qt=.5*S.rho*(.55*V*V+.45*(V+1.5*Math.max(0,wash))**2)*AC.S,ph=p*AC.b/(2*Vd),qh=q*AC.c/(2*Vd),rh=r*AC.b/(2*Vd),be=S.be,al=clamp(S.al,-.6,.6);
    Fx-=qS*.95*be+qt*.06*S.rud;Fy+=qt*.12*-S.ele*.4;
    let mx=qS*AC.c*(.044-1.31*al-.28*cs-.045*S.flaps)-qt*AC.c*36*qh,my=-(qS*AC.b*(.095*be-.03*ph)-qt*AC.b*.21*rh),mz=qS*AC.b*(.105*be-.05*rh+.02*ph);
    S.MxE=Math.max(qt*AC.c*.73,900);S.MyR=Math.max(qt*AC.b*.062,900);S.MzA=Math.max(qS*AC.b*.070*(1-.6*cs),900);
    // ---------- water
    let wetL=0,wetR=0,dyn=0,buoy=0,vlat=0;S.skid=0;const low=S.Y-S.sea<7.5;
    if(low){
      const vbx=R[0]*S.vx+R[3]*S.vy+R[6]*S.vz,vby=R[1]*S.vx+R[4]*S.vy+R[7]*S.vz,vbz=R[2]*S.vx+R[5]*S.vy+R[8]*S.vz,uG=Math.max(0,-vbz);
      const hump=ss(3.5,10,uG)*(1-ss(15,24,uG)),bow=.36*hump,ven=ss(3,8,uG),hol=ss(2.5,7,uG),sdl=.45*ss(12,28,uG);   // the wave it pushes up under its own bow until it climbs over it: the hump
      let sm=0;for(let f=0;f<2;f++){const x=f?AC.fx:-AC.fx;for(let k=0;k<3;k++){const n=f*3+k,z=SP[k],h=env.sea?env.sea(S.X+R[0]*x+R[2]*z-R[1]*3,S.Z+R[6]*x+R[8]*z-R[7]*3):0;if(!hset[0]){hs[n]=h;hv[n]=0}else{const d=(h-hs[n]);hv[n]=clamp(d/.05,-1.8,1.8);hs[n]+=d*Math.min(1,dt/.05)}sm+=hs[n]/6}}hset[0]=true;S.sea=sm;
      for(let f=0;f<2;f++){const x=f?AC.fx:-AC.fx,o=f*3;let run=0,vol=0,yStep=0,hStep=0,Fd=0,Fb=0;
        for(let i=0;i<strips.length;i++){const st=strips[i],z=st.z,y=st.y,t=z<SP[1]?(z-SP[0])/(SP[1]-SP[0]):1+(z-SP[1])/(SP[2]-SP[1]),h=t<1?hs[o]+(hs[o+1]-hs[o])*Math.max(-.3,t):hs[o+1]+(hs[o+2]-hs[o+1])*(t-1),dh=t<1?hv[o]+(hv[o+1]-hv[o])*Math.max(-.3,t):hv[o+1]+(hv[o+2]-hv[o+1])*(t-1);
          const Yk=S.Y+R[3]*x+R[4]*y+R[5]*z;let hh=h;
          if(!st.a){yStep=Yk;hStep=h;hh=h-bow*(z+.6)*.25}else if(hStep>yStep){const L=uG*.42;hh=h-(hStep-yStep+.03)*Math.exp(-(z-STEP)/Math.max(L,.01))*hol}   // the hollow behind the step
          const d=hh-Yk;if(d<=0)continue;
          const vx=vbx+S.wy*z-S.wz*y,vy=vby+S.wz*x-S.wx*z,vz=vbz+S.wx*y-S.wy*x,bw=Math.min(st.b,2*d/TB),A=area(d,st.b),imm=bw/st.b,ny=st.nl,nz=-st.s*ny,wn=-(vy*ny+vz*nz)+dh*ny,u=Math.max(0,-vz),dz=st.dx;
          run+=dz*imm/st.b*(st.a?0:1);const kk=(st.a?.09:.148/Math.sqrt(Math.max(run,.35)));
          let fn=0;if(wn>0)fn=RW*bw*dz*(kk*u*wn+.9*wn*wn*(st.a?.5:1)+1.1*wn*imm);else fn=RW*bw*dz*1.1*wn*imm;const B=RW*G*A*dz;if(fn<0)fn=Math.max(fn,-.5*B);
          const slope=S.pitch-st.at,dl=Math.min(d,DECK);
          const drag=hump*.055*(B+fn)+.5*RW*u*(.0043*(bw*1.086+1.6*Math.max(0,dl-st.b*.5*TB))*dz*u+.30*A*dz/7.5*u)+B*ven*clamp(slope,0,.5)*.8+RW*.35*A*dz/7.5*u;
          const side=-RW*dl*dz*((st.a?1.0:.42)*u+.9*Math.abs(vx)+.12)*vx*(1-(st.a?0:sdl));
          const fy=fn*ny,fz=fn*nz+drag*(vz<0?1:-1)-(vz>0?1.1*RW*A*dz/7.5*vz*vz:0);
          // the push of still water goes straight up in the world
          const bx=B*R[3],by=B*R[4],bz=B*R[5],gx=side+bx,gy=fy+by,gz=fz+bz,yy=y;Fx+=gx;Fy+=gy;Fz+=gz;Mx+=yy*gz-z*gy;My+=z*gx-x*gz;Mz+=x*gy-yy*gx;vol+=A*dz;Fd+=Math.max(0,fn);Fb+=B;vlat=Math.max(vlat,Math.abs(vx)*imm)}
        dyn+=Fd;buoy+=Fb;const wet=sat(vol/2.56);if(f)wetR=wet;else wetL=wet;S.spd[f]=uG;
        // water rudder behind each float
        if(S.wrudDown&&wet>.1){const z=4.95,v=vbx+S.wy*z,u=uG,a=Math.atan2(v,Math.max(u,.4)),F=-.5*RW*.27*Math.min(u*u+.3+v*v,60)*2.6*clamp(a+S.wrud*.52,-.5,.5)*sat(wet*3);Fx+=F;My+=z*F}}
      // wing tips and nose: they may dip, but it drags
      S.wingClear=9;for(let k=0;k<2;k++){const x=k?9.8:-9.8,y=1.45,Yt=S.Y+R[3]*x+R[4]*y,d=S.sea-Yt;S.wingClear=Math.min(S.wingClear,-d);if(d>0){const c=Math.min(d,.6),F=RW*c*(9.81*.5+2*Math.max(0,-(vby+S.wz*x))),D=.5*RW*c*.25*uG*uG*.5;Fy+=F;Mz+=x*F;Fz+=D;My-=x*D;S.tip=Math.max(S.tip,uG)}}
      {const Yn=S.Y+R[4]*-.75+R[5]*-6.4,d=S.sea-Yn;if(d>0){const c=Math.min(d,1);const F=RW*c*(9.81*1.2+2*uG*c);Fy+=F;Mx+=6.4*F;Fz+=.5*RW*c*.6*uG*uG*.5;S.nose=Math.max(S.nose,uG)}}
      // upside down or driven under: the hull itself floats, slowly
      {const d=S.sea+.7-S.Y;if(d>0){const c=Math.min(d,2.5),F=c*3.4e4-S.vy*2.2e4;Fx+=R[3]*F-vbx*6e3*c;Fy+=R[4]*F-vby*4e3*c;Fz+=R[5]*F-vbz*5e3*c;Mx-=S.wx*5e4*c;My-=S.wy*5e4*c;Mz-=S.wz*4e4*c}}
    }else{hset[0]=false;S.wingClear=9;S.sea*=.98}
    S.wet[0]=wetL;S.wet[1]=wetR;S.dyn=dyn;S.buoy=buoy;S.skid=vlat;const was=S.onWater;S.onWater=wetL+wetR>.004;
    S.plane+=((S.onWater?ss(.35,.8,dyn/(dyn+buoy+1))*ss(8,14,S.gs):0)-S.plane)*Math.min(1,dt*5);
    if(S.onWater&&!was)S.touch={vs:S.vy,t:S.t};
    // ---------- ground and reef
    grT-=dt;if(S.Y<60&&(grT<0||Math.abs(S.X-gX)+Math.abs(S.Z-gZ)>4)){grT=.1;gX=S.X;gZ=S.Z;if(env.ground){env.ground(S.X,S.Z,gr);S.ground=gr.y;S.sd=gr.sd;S.depth=gr.depth;S.veg=gr.veg}}else if(S.Y>=60){S.ground=-40;S.sd=-100;S.depth=40;S.veg=0}
    S.land=0;if(S.Y-3.6<S.ground){for(let k=0;k<4;k++){const x=k&1?AC.fx:-AC.fx,z=k&2?-2.4:3.2,y=k&2?-3.05:-2.8,Yk=S.Y+R[3]*x+R[4]*y+R[5]*z,d=S.ground-Yk;if(d<=0)continue;S.land=1;
        const vx=R[0]*S.vx+R[3]*S.vy+R[6]*S.vz+S.wy*z-S.wz*y,vy=R[1]*S.vx+R[4]*S.vy+R[7]*S.vz+S.wz*x-S.wx*z,vz=R[2]*S.vx+R[5]*S.vy+R[8]*S.vz+S.wx*y-S.wy*x,N=Math.max(0,Math.min(d,.5)*9e4-vy*1.4e4),g=.55*N/Math.max(.35,Math.hypot(vx,vz)),fx=-g*vx,fz=-g*vz;Fx+=fx;Fy+=N;Fz+=fz;Mx+=y*fz-z*N;My+=z*fx-x*fz;Mz+=x*N-y*fx}}
    // ---------- what the moments are without the controls: fly-law.js works backwards from these
    S.Mx0=Mx+mx;S.My0=My+my;S.Mz0=Mz+mz;
    Mx=S.Mx0+S.MxE*(S.ele>0?S.ele:S.ele*.62);My=S.My0-S.MyR*S.rud+qS*AC.b*.007*S.ail*clamp((AC.cl0+AC.a*al),0,2);Mz=S.Mz0-S.MzA*S.ail;
    // ---------- sum, step
    let wx=R[0]*Fx+R[1]*Fy+R[2]*Fz,wy=R[3]*Fx+R[4]*Fy+R[5]*Fz,wz=R[6]*Fx+R[7]*Fy+R[8]*Fz;S.nz=Fy/(m*G);S.ax=-Fz/m;S.fv=(wx*S.vx+wy*S.vy+wz*S.vz)/(m*G*Math.max(8,Math.hypot(S.vx,S.vy,S.vz)));   // fv: push along the flight path, in g: the climb angle that keeps the speed
    // ropes at the berth, or the hand that helps there: a soft spring to a place and a heading
    if(S.tie){const e=S.tie,k=e.k,w0=.35+.95*k;let dh=e.hdg-S.hdg;dh=Math.atan2(Math.sin(dh),Math.cos(dh));const fx=(w0*w0*clamp(e.X-S.X,-6,6)-2*w0*S.vx),fz=(w0*w0*clamp(e.Z-S.Z,-6,6)-2*w0*S.vz);wx+=m*fx;wz+=m*fz;My-=AC.Iz*(w0*w0*dh-2*w0*-S.wy);if(k>=1){wx-=(R[0]*Fx+R[2]*Fz)*.9;wz-=(R[6]*Fx+R[8]*Fz)*.9}}
    S.vx+=wx/m*dt;S.vy+=(wy/m-G)*dt;S.vz+=wz/m*dt;S.X+=S.vx*dt;S.Y+=S.vy*dt;S.Z+=S.vz*dt;
    const{Ix,Iy,Iz}=AC,ox=S.wx,oy=S.wy,oz=S.wz;S.wx+=((Mx-(Ix-Iz)*oy*oz)/Iy)*dt;S.wy+=((My-(Iy-Ix)*ox*oz)/Iz)*dt;S.wz+=((Mz-(Iz-Iy)*ox*oy)/Ix)*dt;
    // nothing may ever run away, whatever is asked of it
    S.wx=clamp(S.wx,-2.2,2.2);S.wy=clamp(S.wy,-2,2);S.wz=clamp(S.wz,-2.6,2.6);const vv=Math.hypot(S.vx,S.vy,S.vz);if(vv>130){const k=130/vv;S.vx*=k;S.vy*=k;S.vz*=k}
    const hx=S.wx*dt*.5,hy=S.wy*dt*.5,hz=S.wz*dt*.5,{qx,qy,qz,qw}=S;let a=qx+qw*hx+qy*hz-qz*hy,b=qy+qw*hy+qz*hx-qx*hz,c=qz+qw*hz+qx*hy-qy*hx,d=qw-qx*hx-qy*hy-qz*hz;const n=1/Math.sqrt(a*a+b*b+c*c+d*d);S.qx=a*n;S.qy=b*n;S.qz=c*n;S.qw=d*n;
    rot();angles();S.gs=Math.hypot(S.vx,S.vz);S.fs=-(R[2]*S.vx+R[8]*S.vz);S.trk=S.gs>1?Math.atan2(S.vx,-S.vz):S.hdg;S.gam=Math.atan2(S.vy,Math.max(S.gs,3));
    S.agl=S.Y-AC.keel-Math.max(S.sea,S.ground>0?S.ground:0);S.tip*=1-dt*3;S.nose*=1-dt*3;
    if(!Number.isFinite(S.X+S.Y+S.Z+S.qw+S.wx)){S.why={Fx,Fy,Fz,Mx,My,Mz,ail:S.ail,ele:S.ele,rud:S.rud,T:S.T.join(),Wx,g:S.gust.join(),dyn,buoy};S.reset({X:Number.isFinite(S.X)?S.X:0,Z:Number.isFinite(S.Z)?S.Z:0,Y:AC.cg});S.V=S.gs=S.ias=0;S.g1.fill(0);S.broke=(S.broke||0)+1}};
  rot();angles();return S}
