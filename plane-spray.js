// Water in the air round the aircraft: sheets from the chines, the crown of a touch-down, the tail behind the step, drops that fall off after lift-off, mist blown by the propellers.
// A ring of particles that fly by themselves on the graphics card: the processor only writes the new ones. One draw call.
import * as THREE from './lib/three.module.js';
const clamp=(x,a,b)=>x<a?a:x>b?b:x,ss=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
export const MIST=0,SHEET=1,DROPS=2;
export function spray(ctx){
  const N=[420,1500,3200,5200][ctx.q.tier],W=12,buf=new Float32Array(N*W),g=new THREE.InstancedBufferGeometry(),ib=new THREE.InstancedInterleavedBuffer(buf,W,1);ib.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));g.setIndex([0,1,2,0,2,3]);g.setAttribute('a0',new THREE.InterleavedBufferAttribute(ib,4,0));g.setAttribute('a1',new THREE.InterleavedBufferAttribute(ib,4,4));g.setAttribute('a2',new THREE.InterleavedBufferAttribute(ib,4,8));g.instanceCount=N;for(let i=0;i<N;i++){buf[i*W+3]=-1e3;buf[i*W+8]=.01}
  // a0 place (from the base) and time of birth; a1 velocity and size; a2 life, kind, seed, growth
  const u={uPuffT:{value:0},uPuffO:{value:new THREE.Vector3()},uPuffV:{value:new THREE.Vector3()}};
  const m=ctx.mat({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,uniforms:u,
    vs:`attribute vec4 a0,a1,a2;uniform float uPuffT;uniform vec3 uPuffO,uPuffV;varying vec2 vQ;varying vec4 vK;varying vec3 vP;varying vec3 vL;
void main(){float t=uPuffT-a0.w,L=a2.x,x=t/L;if(x<0.||x>1.){gl_Position=vec4(2.,2.,2.,1.);return;}
 int k=int(a2.y+.5);float dr=k==0?2.6:k==1?1.5:.55,gr=k==0?.9:k==1?6.5:9.8;float e=exp(-dr*t),f=(1.-e)/dr;vec3 air=uPuffV*(k==0?1.:.35);vec3 v0=a1.xyz-air;vec3 P=a0.xyz+air*t+v0*f;P.y-=gr*(t-f)/dr;vec3 v=air+v0*e;v.y-=gr*(1.-e)/dr;
 float s=a1.w*(1.+a2.w*x);vec3 C=P+uPuffO;vec3 V=uCam-C;float d=length(V);V/=d;
 // drops and sheets are drawn out along their way across the picture
 vec3 w=v-V*dot(v,V);float sp=length(w);vec3 X=sp>.4?w/sp:normalize(cross(V,vec3(0.,1.,0.))+1e-4),Y=cross(V,X);float st=k==0?1.:1.+min(sp*(k==1?.05:.05),1.1);if(k==0){float a=a2.z*6.28+t*.4;vec3 X1=X*cos(a)+Y*sin(a);Y=Y*cos(a)-X*sin(a);X=X1;}
 vQ=position.xy;vP=C+X*position.x*s*st+Y*position.y*s;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
 float in_=smoothstep(0.,k==2?.03:.10,x),out_=1.-smoothstep(k==0?.25:.45,1.,x);vK=vec4(float(k),a2.z,in_*out_*smoothstep(.8+s,2.2+s*3.5,d),x);
 float c=dot(-V,uSun);float ph=.80+1.9*pow(max(c,0.),6.)+.30*max(c,0.);vL=uSunE*cloudShadow(C)*ph*.40+ambient(vec3(0.,1.,0.))*vec3(.92,1.,.95)*.80;
 // drops with the sun behind the camera: a piece of rainbow, 42 degrees from the point opposite the sun
 float b=(acos(clamp(-c,-1.,1.))*57.296-40.4)/2.4;vec3 bow=vec3(exp(-pow((b-.95)*2.6,2.)),exp(-pow((b-.55)*2.8,2.)),exp(-pow((b-.12)*2.6,2.)));vL+=uSunE*cloudShadow(C)*bow*(k==1?.05:.11);}`,
    fs:`varying vec2 vQ;varying vec4 vK;varying vec3 vP;varying vec3 vL;void main(){if(uPass!=0)discard;float r=length(vQ);if(r>1.)discard;vec2 q=vQ*.5;float n;float a;float age=vK.w;
 if(vK.x<.5){n=texture(uNoise,q*.22+vK.y*vec2(7.3,3.1)).r;a=(1.-smoothstep(.1,1.,r))*smoothstep(.22+age*.2,.75,n)*.16;}
 else if(vK.x<1.5){n=texture(uNoise,q*vec2(.10,.30)+vK.y*vec2(5.1,9.7)).r*.65+texture(uNoise,q*vec2(.5,.9)+vK.y*3.3).b*.5;a=(1.-smoothstep(.35,1.,r))*smoothstep(.40+age*.30,.80+age*.12,n)*.62;}
 else{n=texture(uNoise,q*vec2(.55,1.0)+vK.y*vec2(2.7,6.1)).g;float n2=texture(uNoise,q*vec2(1.2,2.0)+vK.y*4.7).g;a=(1.-smoothstep(.5,1.,r))*max(smoothstep(.26,.10,n),.7*smoothstep(.20,.08,n2))*.85;}
 a*=vK.z*smoothstep(-.02,.22,vP.y);if(a<.004)discard;gl_FragColor=vec4(haze(vL,vP)*a,a);}`});
  const mesh=new THREE.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=5;ctx.scene.add(mesh);
  let fr=-1,full=true,head=0,from=0,count=0,T=0,wasWet=false,air=0,acc=new Float32Array(6);const base={X:0,Z:0},o=new THREE.Vector3(),fw=new THREE.Vector3(),rt=new THREE.Vector3(),up=new THREE.Vector3(),A=ctx.ac,R=Math.random;
  const emit=(X,Y,Z,vx,vy,vz,size,life,kind,grow)=>{const i=head*W;buf[i]=X-base.X;buf[i+1]=Y;buf[i+2]=Z-base.Z;buf[i+3]=T-R()*.016;buf[i+4]=vx;buf[i+5]=vy;buf[i+6]=vz;buf[i+7]=size;buf[i+8]=life;buf[i+9]=kind;buf[i+10]=R();buf[i+11]=grow;head=(head+1)%N;count++};
  const place=(x,y,z)=>{o.set(x,y,z).applyQuaternion(A.q);o.x+=A.X;o.y+=A.Y;o.z+=A.Z;return o},level=(X,Z)=>ctx.m.sea?.height?ctx.m.sea.height(X,Z):0;
  const PER=[420,1500,3200,5200],k=()=>Math.min(N,PER[ctx.q.tier])/3200;
  // how many of something that comes at a rate: whole ones now, the rest kept
  const due=(i,rate,dt)=>{acc[i]+=rate*dt;const n=Math.floor(acc[i]);acc[i]-=n;return Math.min(n,60)};
  const crown=(X,Z,s)=>{const n=Math.round((50+90*s)*k()),y=level(X,Z),v=A.v;for(let i=0;i<n;i++){const a=R()*6.283,q=(1.2+3.6*R())*(.55+.75*s),kd=R()<.42?SHEET:R()<.75?DROPS:MIST;emit(X+Math.cos(a)*.35,y+.05,Z+Math.sin(a)*.5,Math.cos(a)*q+v.x*(.25+.25*R()),(1.2+3.4*R())*(.5+.65*s),Math.sin(a)*q+v.z*(.25+.25*R()),(kd===DROPS?.45:.38)+.35*R()*s,.6+.9*R(),kd,kd===MIST?2.6:1.5)}};
  ctx.on('splash',(X,Z,s)=>crown(X,Z,clamp(s||.5,.1,2)));
  const api={mesh,emit,crown,get count(){return N},update(dt){
    T+=dt;from=head;count=0;if(Math.abs(A.X-base.X)+Math.abs(A.Z-base.Z)>3000){const dx=A.X-base.X,dz=A.Z-base.Z;base.X=A.X;base.Z=A.Z;for(let i=0;i<N;i++){buf[i*W]-=dx;buf[i*W+2]-=dz}ib.clearUpdateRanges();ib.needsUpdate=true;full=true;fr=ctx.frame}
    u.uPuffT.value=T;u.uPuffO.value.set(base.X-ctx.org.X,0,base.Z-ctx.org.Z);const wf=ctx.wx.windFrom,ws=ctx.wx.windSpd*.5;u.uPuffV.value.set(-Math.sin(wf)*ws,0,Math.cos(wf)*ws);
    if(!ctx.game.paused&&dt>0){const v=A.v,q=k();fw.set(0,0,-1).applyQuaternion(A.q);rt.set(1,0,0).applyQuaternion(A.q);let wet=0;
      for(let s=0;s<2;s++){const F=A.floats[s],V=F.spd||0,w=F.wet||0;wet+=w;if(!(w>.02)||V<2.2)continue;const pl=clamp(A.plane||0,0,1),hump=ss(3,9,V)*(1-.55*pl)*(1-.4*ss(16,30,V)),run=ss(9,20,V)*pl,sx=s?1.95:-1.95;
        // the chines throw it outwards. where the bow enters the water moves back as the hull rises
        let n=due(s,(hump*400+run*260+ss(2.2,5,V)*22)*q*Math.min(1,w*1.6),dt);for(let i=0;i<n;i++){const e=R()<.56?(s?1:-1):(s?-1:1),z=pl>.5?(.25-1.5*R()*R()*2):(-3.3+2.6*R()+pl*2.),p=place(sx+e*(.46+.05*R()),-2.70,z),y=level(p.x,p.z);const out=(V*(.16+.17*R())+1.)*(1-.15*pl),u_=(V*(.12+.23*R())*(1-.55*pl)+.7)*(e===(s?1:-1)?1:.8),dr=.30+.35*R(),kd=R()<.50?SHEET:R()<.72?DROPS:MIST;
          emit(p.x,Math.max(y+.03,p.y-.0),p.z,v.x*dr+rt.x*e*out,u_,v.z*dr+rt.z*e*out,(kd===SHEET?.30:kd===DROPS?.42:.40)*(.7+.6*R())*(1+.5*hump),(kd===MIST?1.1:.55)+.55*R(),kd,kd===MIST?3.2:1.9)}
        // the tail that rises behind the step
        n=due(2+s,ss(5,15,V)*230*q*Math.min(1,w*1.6),dt);for(let i=0;i<n;i++){const p=place(sx+(R()-.5)*.55,-2.7,1.2+3.2*R()),y=level(p.x,p.z),dr=.18+.3*R(),kd=R()<.45?SHEET:R()<.6?DROPS:MIST;emit(p.x,y+.05,p.z,v.x*dr+(R()-.5)*1.6,V*(.07+.13*R())+.6,v.z*dr+(R()-.5)*1.6,.32+.3*R(),.6+.8*R(),kd,2.4)}}
      // drops off the keels for some seconds after leaving the water
      if(wet>.03){air=0;wasWet=true}else if(wasWet){air+=dt;if(air>9)wasWet=false;else{const n=due(4,210*q*Math.exp(-air*.55),dt);for(let i=0;i<n;i++){const s=R()<.5?-1:1,z=R()<.45?.3:R()<.5?4.4:-3+7*R(),p=place(s*1.95+(R()-.5)*.25,z>.32?-2.80+.09*z:-3.02,z);emit(p.x,p.y,p.z,v.x*(.72+.2*R()),v.y-.4*R(),v.z*(.72+.2*R()),.13+.18*R(),.8+.7*R(),R()<.45*Math.exp(-air)?SHEET:DROPS,1.6)}}}
      // propellers near the water blow mist backwards, or forwards in reverse
      const agl=A.agl??99,pw=((A.np[0]||0)+(A.np[1]||0))*.5*clamp(A.thr||0,0,1);if(agl<2.2&&pw>.16&&ctx.q.tier>0){const n=due(5,95*q*(pw-.12)*(1-agl/2.4)*(1-.75*ss(10,24,A.ias||0)),dt);for(let i=0;i<n;i++){const s=R()<.5?-1:1,b=(A.reverse||0)>.3?-1:1,z=b>0?1.5+7*R():-3.5-3*R(),p=place(s*(2.8+(R()-.5)*2.2),-2.5,z),y=level(p.x,p.z),j=(5+9*R())*pw*b;emit(p.x,y+.06,p.z,v.x*.4-fw.x*j+rt.x*s*2*R(),.4+1.3*R()*pw,v.z*.4-fw.z*j+rt.z*s*2*R(),.45+.5*R(),.9+.9*R(),R()<.8?MIST:DROPS,2.6)}}}
    if(count){if(ctx.frame!==fr){fr=ctx.frame;ib.clearUpdateRanges();full=false}   // not drawn since: keep what still has to go up
      if(count>=N||full||ib.updateRanges.length>400){full=true;ib.clearUpdateRanges();ib.needsUpdate=true}else{const e=from+count;ib.addUpdateRange(from*W,(Math.min(e,N)-from)*W);if(e>N)ib.addUpdateRange(0,(e-N)*W);ib.needsUpdate=true}}}};
  return api}
