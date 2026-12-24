// The cockpit seen from the captain's seat: one mesh, one material. Hands, horizon, compass card and map are worked out in the shader for each pixel, so they are sharp at any size and cost no uploads.
// Faces carry a kind: 10 airspeed, 11 horizon, 12 altimeter, 13 turn, 14 heading, 15 climb, 20.. engine pairs, 32 flaps, 33 clock, 34 fuel, 35 suction, 40 map, 41-44 radios, 45 lamps, 46 magnetic compass.
import * as THREE from './lib/three.module.js';
import {BONES,BONE} from './plane.js';
const V4=THREE.Vector4,KT=1.94384,FT=3.28084;
export function cockpitMat(ctx,mesh,J){
  const nb=mesh.bones.length,uB={value:Array.from({length:nb*3},(_,i)=>new V4(i%3===0?1:0,i%3===1?1:0,i%3===2?1:0,0))},uG={value:Array.from({length:8},()=>new V4())},map=ctx.tex('assets/plane/c_col.webp',{aniso:8});
  const mat=ctx.std({map,vcol:1,still:1,rough:1,uniforms:{uB,uG},vhead:BONES(nb),vobj:BONE,uv:'cuv(vUv,int(vKind+.5))',
    fhead:`varying vec4 vAux;varying float vKind;uniform vec4 uG[8];
// 0 airspeed kt, altitude ft, climb ft/min, heading; 1 pitch, bank, turn (deg/s), slip; 2 torque, prop rpm (0..1 of the scale); 3 temperature, gas generator; 4 flaps deg, hour, minute, fuel; 5 bearing, distance of the destination, half width of the map (m), night; 6 aircraft and destination, local; 7 lamps, oil, flow, brightness of screens
vec2 cell(int c,vec2 u){return vec2((float(c%8)+.5+(u.x-.5)*.985)/8.,1.-(float(c/8)+.5-(u.y-.5)*.985)/8.);}
vec2 turned(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(p.x*c+p.y*s,-p.x*s+p.y*c);}
vec2 cuv(vec2 u,int k){if(k<10)return u;if(k>=20&&k<30)return cell(6+(k-20)/2,u);if(k==11)return cell(16,.5+turned(u-.5,0.));if(k==12)return cell(1,u);if(k==10)return cell(0,u);if(k==13)return cell(3,u);if(k==14)return cell(4,.5+.5*turned(u*2.-1.,uG[0].w));if(k==15)return cell(2,u);if(k==32)return cell(12,u);if(k==33)return cell(13,u);if(k==34)return cell(14,u);if(k==35)return cell(15,u);
 if(k>=41&&k<=44)return vec2((float(k-41)+u.x)*.25,1.-(768.+96.*(1.-u.y))/2048.);if(k==45)return vec2(u.x*.5,1.-(960.+48.*(1.-u.y))/2048.);if(k==46)return vec2(uG[0].w/6.2831853-(u.x-.5),1.-(1841.+62.*(1.-u.y))/2048.);return u;}
float hand(vec2 p,float a,float l,float w,float back,float e){vec2 d=vec2(sin(a),cos(a));float t=dot(p,d),x=abs(dot(p,vec2(d.y,-d.x)));w*=mix(1.,.30,sat(t/l));return sat(min(w-x,min(l-t,t+back))/e+.5);}
float disc(vec2 p,float r,float e){return sat((r-length(p))/e+.5);}
float bar(vec2 p,vec2 h,float e){vec2 d=h-abs(p);return sat(min(d.x,d.y)/e+.5);}
const vec3 IV=vec3(.82,.82,.77);
// a hand with its shadow on the face
vec3 put(vec3 c,vec2 p,float a,float l,float w,float back,float e,vec3 h){c*=1.-.45*hand(p+vec2(-.025,.045),a,l,w,back,e*3.);return mix(c,h,hand(p,a,l,w,back,e));}
vec3 hub(vec3 c,vec2 p,float r,float e){return mix(c,vec3(.028),disc(p,r,e));}
vec3 horizon(vec2 p,float e){float P=uG[1].x*57.296,k=.026;vec2 q=turned(p,-uG[1].y);float y=q.y-clamp(-P,-40.,40.)*k,g=sat(y/e+.5);   // nose up: the line sinks
 vec3 c=mix(vec3(.135,.060,.020),vec3(.030,.165,.36),g);c=mix(c,IV,sat((.010-abs(y))/e+.5));
 for(int i=1;i<4;i++){float d=float(i)*10.*k,w=i==1?.20:.28;for(int s=-1;s<2;s+=2){c=mix(c,IV,bar(vec2(q.x,y-float(s)*d),vec2(w,.007),e)*.9);if(i<3){c=mix(c,IV,bar(vec2(q.x,y-float(s)*(d-5.*k)),vec2(.09,.006),e)*.8);vec2 t=vec2(abs(q.x)-w-.10,y-float(s)*d)/.17+.5;if(t.x>0.&&t.x<1.&&t.y>0.&&t.y<1.){if(q.x<0.)t.x=1.-t.x;c=mix(c,IV,texture(uMap,cell(17,vec2((float(i-1)+t.x)*.5,.5+t.y*.5))).r*.85);}}}}
 vec3 m=texture(uMap,cell(16,.5+.5*q)).rgb;c=mix(c,IV,m.r*step(.80,length(p)));vec2 u=p-vec2(0.,.80);c=mix(c,vec3(.85,.25,.02),sat(min(u.y+.07,(.05-u.y)*.45-abs(u.x)+.02)/e*.6+.5)*step(u.y,.05));
 c=mix(c,vec3(.95,.36,.03),max(max(bar(vec2(abs(p.x)-.36,p.y),vec2(.17,.018),e),disc(p,.030,e)),bar(vec2(abs(p.x)-.19,p.y+.035),vec2(.014,.05),e)));return c;}
vec3 mapPic(vec2 u,float e){vec2 p=vec2((u.x-.5)*2.,(u.y-.42)*2.*.8125);float R=uG[5].z,h=uG[0].w;vec2 w=vec2(cos(h)*p.x+sin(h)*p.y,sin(h)*p.x-cos(h)*p.y)*R;vec2 at=uG[6].xy+w;Chart g=chart(at);vec3 c=chartCol(at);c=pow(c/.42,vec3(.72))*.62;c=mix(c,c*vec3(.55,.8,.62)+vec3(.05,.075,.03),step(0.,g.sd)*.7);
 c=mix(c,vec3(.95,.93,.8),exp(-pow(g.sd/max(R*.0030,8.),2.))*.6*step(g.lvl,1.6));
 float r=length(p);c=mix(c,vec3(.75,.85,.9),sat((e*1.2-abs(r-.5))/e)*.55);float a=atan(p.x,p.y)+h;float tk=abs(fract(a/6.2831853*12.)-.5);c=mix(c,vec3(.9),step(.485,.985-tk+0.)*0.);
 // the way to the destination
 vec2 D=uG[6].zw-uG[6].xy;vec2 d2=vec2(cos(h)*D.x+sin(h)*D.y,sin(h)*D.x-cos(h)*D.y)/R;if(dot(D,D)>1.){float t=clamp(dot(p,d2)/dot(d2,d2),0.,1.);c=mix(c,vec3(1.,.12,.62),sat((.011-length(p-d2*t))/e+.5)*.95);c=mix(c,vec3(1.,.12,.62),sat((.012-abs(length(p-d2)-.05))/e+.5));}
 // the aircraft in the middle
 vec2 q=vec2(abs(p.x),p.y);float s=max(max(bar(q,vec2(.013,.075),e),bar(q-vec2(0.,.018),vec2(.075,.012),e)),bar(q+vec2(0.,.062),vec2(.030,.009),e));c=mix(c,vec3(.02),max(max(bar(q,vec2(.024,.086),e),bar(q-vec2(0.,.018),vec2(.086,.023),e)),0.)*.6);return mix(c,vec3(1.),s);}`,
    srf:`s.rough=vAux.y;s.metal=vAux.z;s.ao=max(vAux.w,.05);int k=int(vKind+.5);if(k<10){vec3 o=vO*9.;float w=texture(uNoise,o.xy+o.z*.37).r-.5+.6*(texture(uNoise,o.zy*3.1).b-.5);s.alb*=1.+w*.34*(1.-s.metal);s.rough=sat(s.rough+w*.15);}if(k<10)s.emi=s.alb*uG[5].w*vec3(.055,.040,.022);
 if(k>=10){vec2 p=vUv*2.-1.;float e=max(length(vec2(dFdx(p.x),dFdy(p.x))),length(vec2(dFdx(p.y),dFdy(p.y))))*1.1+1e-4;vec3 c=tx.rgb;const float D=.0174533;
  if(k<40){
  if(k==10){float v=uG[0].x;c=hub(put(c,p,(v<40.?v*.75:30.+(v-40.)*1.9375)*D,.86,.050,.20,e,IV),p,.11,e);}
  else if(k==11)c=horizon(p,e);
  else if(k==12){float a=uG[0].y;c=put(c,p,a*.00036*2.*D*50.,.93,.020,.0,e,IV*.8);c=mix(c,IV,sat((.055-abs(length(p-.80*vec2(sin(a*.0001*2.*PI*.1),cos(a*.0001*2.*PI*.1)))))/e+.5));c=put(c,p,a*.0001*2.*PI,.52,.085,.14,e,IV);c=hub(put(c,p,a*.001*2.*PI,.86,.050,.20,e,IV),p,.09,e);}
  else if(k==13){vec2 q=turned(p-vec2(0.,.08),clamp(uG[1].z*6.67,-45.,45.)*D);vec2 r=vec2(abs(q.x),q.y);c=mix(c,IV,max(max(bar(r,vec2(.66-.0,.026),e),disc(q,.085,e)),max(bar(r-vec2(0.,.13),vec2(.016,.12),e),bar(r-vec2(0.,.15),vec2(.17,.014),e))));vec2 b=p-vec2(clamp(uG[1].w,-1.,1.)*.36,-.44);c=mix(c,vec3(.02),disc(b,.088,e));c+=.25*disc(b-vec2(-.025,.03),.02,e*2.);}
  else if(k==14){c=mix(c,vec3(.95,.36,.03),sat(min(.05-abs(p.x)-(.0),(1.-p.y)*.42-abs(p.x)*1.)/e*.8+.5)*step(.86,p.y)*0.);float a=uG[5].x-uG[0].w;if(uG[5].y>1.){vec2 q=turned(p,a);c=mix(c,vec3(.95,.10,.50),max(bar(q-vec2(0.,.33),vec2(.022,.15),e),sat(min(.60-q.y-abs(q.x)*1.1,q.y-.46)/e+.5)));c=mix(c,vec3(.95,.10,.50),bar(q+vec2(0.,.40),vec2(.022,.10),e));}
    vec2 q=vec2(abs(p.x),p.y);c=mix(c,vec3(.95,.36,.03),max(max(bar(q,vec2(.020,.17),e),bar(q-vec2(0.,.03),vec2(.16,.020),e)),max(bar(q+vec2(0.,.14),vec2(.065,.016),e),bar(q-vec2(0.,.90),vec2(.016,.08),e))));}
  else if(k==15)c=hub(put(c,p,(270.+clamp(uG[0].z,-2000.,2000.)*.08)*D,.84,.050,.20,e,IV),p,.11,e);
  else if(k<30){int i=(k-20)/2,j=k-20-i*2;float v=i==0?uG[2][j]:i==1?uG[2][2+j]:i==2?uG[3][j]:i==3?uG[3][2+j]:uG[7].y;c=hub(put(c,p,(-135.+270.*sat(v))*D,.86,.075,.18,e,IV),p,.15,e);}
  else if(k==32)c=hub(put(c,p,(-135.+270.*sat(uG[4].x/40.))*D,.84,.075,.18,e,IV),p,.15,e);
  else if(k==33){c=put(c,p,uG[4].y/12.*2.*PI,.48,.070,.10,e,IV);c=hub(put(c,p,uG[4].z/60.*2.*PI,.80,.050,.12,e,IV),p,.09,e);}
  else if(k==34)c=hub(put(c,p,(-135.+270.*uG[4].w)*D,.84,.075,.18,e,IV),p,.15,e);
  else c=hub(put(c,p,85.*D*.5,.84,.075,.18,e,IV),p,.15,e);
  float r=length(p);c*=1.-.55*smoothstep(.84,1.,r);
  s.alb=c*vCol.rgb;s.rough=.55;s.ao=max(s.ao,.42);s.emi=s.alb*(uG[5].w*vec3(.34,.25,.14)+.05*(1.-uG[5].w));   // faces keep a little light of their own, the eye sees more than a camera
  // the glass in front: a broad soft light from the side windows
  float f=pow(1.-max(dot(s.N,s.V),0.),4.);s.emi+=ambient(vec3(0.,1.,0.))*(.006+.10*f)*smoothstep(-.3,1.,p.y+p.x*.5);s.coat=0.;}
  else if(k==40){s.alb=vec3(.012);s.rough=.25;s.emi=mapPic(vUv,e*1.)*uG[7].w;s.coat=.25;s.ao=.3;}
  else if(k<=44){s.emi=c*uG[7].w*1.1;s.alb=c*.2+.01;s.rough=.25;s.ao=.3;}
  else if(k==45){int i=int(vUv.x*8.);int b=int(uG[7].x+.5);bool on=((b>>i)&1)==1;s.alb=c*.16+.012;s.emi=on?c*uG[7].w*2.4:vec3(0.);s.rough=.3;}
  else {s.alb=c;s.rough=.4;s.ao=max(s.ao,.5);s.emi=c*(uG[5].w*.12+.05);}}`});
  return{mat,uB,uG,bones:mesh.bones,piv:mesh.piv,M:{},s:{ias:0,alt:0,vs:0,turn:0,slip:0,tq:[0,0],it:[.3,.3],R:16000,hdg:0}}}
const T=new THREE.Matrix4(),O=new THREE.Vector3(),fmod=(a,b)=>((a%b)+b)%b;
export function cockpitUpdate(ctx,c,dt,h,fl){
  const{turn,row,mix,clamp,ss}=h,ac=ctx.ac,S=c.s,B=c.uB.value,G=c.uG.value,idx=n=>c.bones.indexOf(n),put=(n,a,parent,axis)=>{const p=c.piv[n],m=c.M[n]??=new THREE.Matrix4();turn(m,p[0],axis||p[1],a,parent);row(B,idx(n),m)};
  const lag=(k,v,r)=>S[k]+=(v-S[k])*Math.min(1,dt*r),run=ac.np[0]+ac.np[1]>.25;
  // hands and feet of the machine
  put('col',(ac.ele>0?.17:.13)*clamp(ac.ele,-1,1)-.02);put('whL',-clamp(ac.ail,-1,1)*1.15,c.M.col);put('whR',-clamp(ac.ail,-1,1)*1.15,c.M.col);const lv=run?(ac.reverse>.05?mix(-.30,-.62,ac.reverse):mix(-.25,.52,clamp(ac.thr,0,1))):-.30;put('pwL',lv+.012);put('pwR',lv-.010);put('pr',run?.46:-.45);put('fu',run?.42:-.45);put('pdL',-clamp(ac.rud,-1,1)*.24);put('pdR',clamp(ac.rud,-1,1)*.24);
  lag('ias',ac.ias*KT,9);lag('alt',Math.max(0,ac.alt)*FT,9);lag('vs',ac.vs*FT*60,1.6);const cb=Math.cos(ac.bank||0);lag('turn',-(ac.w.y*cb+ac.w.x*Math.sin(ac.bank||0))*57.3,3);lag('slip',clamp((ac.beta??0)*-5,-1,1),3);
  const night=clamp(ctx.wx.night,0,1);G[0].set(S.ias,S.alt,S.vs,ac.hdg||0);G[1].set(ac.pitch||0,ac.bank||0,S.turn,S.slip);
  for(let i=0;i<2;i++){const p=run?ac.engine?.[i]??ac.thr:0,np=ac.np[i]||0;S.tq[i]+=((np>.1?clamp(p/np*47,0,58):0)/60-S.tq[i])*Math.min(1,dt*3);S.it[i]+=((run?(480+235*Math.pow(clamp(p,0,1),.8)-200)/800:0)-S.it[i])*Math.min(1,dt*1.2);G[2].setComponent(i,S.tq[i]+(i?.004:-.003));G[2].setComponent(2+i,np*97/110);G[3].setComponent(i,S.it[i]+(i?.012:0));G[3].setComponent(2+i,(run?clamp(ac.rpm||.5,.3,1)*101:0)/110)}
  const hr=ctx.wx.hour||0;G[4].set(fl*37.5,hr,(hr%1)*60,.66-fmod(ctx.time/9000,.4));
  // the map: its scale follows the height, north turns
  const to=ctx.game.to,dX=to?(to.lanes?.[0]?.X??to.X)-ac.X:0,dZ=to?(to.lanes?.[0]?.Z??to.Z)-ac.Z:0,D=Math.hypot(dX,dZ),want=ac.onWater?1800:clamp(2600+(ac.alt||0)*26,2600,34000);S.R*=Math.exp(clamp(Math.log(want/S.R),-dt*.5,dt*.5));
  G[5].set(Math.atan2(dX,-dZ),to?D:0,S.R,night);const x=ac.X-ctx.org.X,z=ac.Z-ctx.org.Z;G[6].set(x,z,to?x+dX:x,to?z+dZ:z);
  const b=ac.reverse>.05?3:0,lamps=b|(ac.stall>.3?4:0)|(ac.wrudDown?8:0)|(fl>.02?16:0);G[7].set(lamps,run?.70:.05,0,mix(1.5,.16,night)*clamp(.35+ctx.U.uSunE.value.y/9,.35,1.1)/(1+night*.0))}
