// What people built, close and far: walls, thatch, planks, towers (BUILT, on top of the kite world's own TOWN), and all that lies flat on the ground: roads, aprons, pitches, runway paint (ROAD).
import {COMMON,TOWN} from './shaders.js';
const put=(s,a,b)=>{if(!s.includes(a))throw new Error('looks.js: the town shader has changed at '+a);return s.replace(a,b)};
let F=TOWN.frag;
F=put(F,'else if(id==2.){',`else if(id==6.){ // palm thatch: dark layered strands
    float str=texture(tGround,vec2(vU.x*1.9+sd*7.,vU.y*.22)).r,lay=fract(vU.y/.42+.35*texture(tClouds,vU/3.1).g),nr=1.-smoothstep(.05,.30,far);a*=.62+.55*str;a*=mix(1.,.72+.40*smoothstep(0.,.5,lay),nr);a*=.80+.34*n1;}
  else if(id==7.){ // planks
    float bd=fract(vU.x/.22),nr=1.-smoothstep(.03,.12,w.x);a*=mix(1.,.80+.28*smoothstep(.02,.14,bd)*smoothstep(1.,.88,bd),nr);a*=.80+.34*h_(floor(vU.x/.22)+sd*31.)*nr+.2*n1;}
  else if(id==8.||id==9.){ // tall houses: bands of glass (8), or a balcony on every bay (9); a shop front below
    float st=floor(vU.y/3.15),fy=vU.y-st*3.15,x=vU.x/3.2,c=floor(x),fx=(fract(x)-.5)*3.2,h=h_(c*3.7+st*11.3+sd*217.);a*=.90+.16*n1;
    if(id==8.){float g=box(vec2(fx,fy),vec2(-1.52,.75),vec2(1.52,2.75),w);a=mix(a,mix(vec3(.045,.075,.095),vec3(.09,.14,.17),h),g);gl=g;}
    else{float r=box(vec2(fx,fy),vec2(-1.36,.12),vec2(1.36,2.62),w),d=box(vec2(fx,fy),vec2(-.95,.15),vec2(.95,2.25),w),rail=box(vec2(fx,fy),vec2(-1.36,.12),vec2(1.36,1.05),w);a=mix(a,a*.42,r);a=mix(a,vec3(.04,.055,.065),d);gl=d*(1.-rail);a=mix(a,mix(vC.rgb*.92,vec3(.30,.36,.38),step(.5,h_(sd*53.))*.6),rail*.85);}
    if(st<.5){float s=box(vec2(fx,fy),vec2(-1.4,.10),vec2(1.4,2.55),w);a=mix(a,mix(vec3(.05,.06,.065),mix(vec3(.30,.10,.07),vec3(.07,.17,.25),step(.5,h)),step(.62,h)*.7),s);gl=max(gl*.0,s*step(h,.62));}
    float ln=smoothstep(.16,.0,3.15-fy);a=mix(a,a*1.18,ln*.5);}
  else if(id==11.){ // Hiyaa: small windows in pale walls, every fourth bay a tall stripe of coloured balconies
    float st=floor(vU.y/3.1),fy=vU.y-st*3.1,x=vU.x/3.1,c=floor(x),fx=(fract(x)-.5)*3.1,k=mod(c+floor(sd*5.),4.),h=h_(c*3.7+st*11.3+sd*217.),q=floor(sd*5.);a*=.92+.13*n1;vec3 t=q<1.?vec3(.36,.035,.045):q<2.?vec3(.05,.16,.42):q<3.?vec3(.03,.27,.27):q<4.?vec3(.10,.27,.08):vec3(.04,.06,.17);
    if(k==1.){float r=box(vec2(fx,fy),vec2(-1.40,.0),vec2(1.40,2.80),w),d=box(vec2(fx,fy),vec2(-1.0,.10),vec2(.6,2.25),w),rail=box(vec2(fx,fy),vec2(-1.40,.0),vec2(1.40,1.05),w);a=mix(a,t*.75,r);a=mix(a,vec3(.035,.05,.06),d);gl=d*(1.-rail);a=mix(a,t*1.25+.03,rail*.9);}
    else{float ww=k==3.?.85:.55,g=box(vec2(fx,fy),vec2(-ww,.95),vec2(ww,2.25),w),sl=box(vec2(fx,fy),vec2(-ww-.15,.78),vec2(ww+.15,.95),w);a=mix(a,mix(vec3(.05,.075,.09),vec3(.10,.14,.16),h),g);a=mix(a,a*.75,sl);gl=g;if(k==2.)a=mix(a,a*.80,1.-g);}
    a*=1.-.16*smoothstep(.14,.0,fy)*smoothstep(.6,.1,w.y);}
  else if(id==10.){ // sheet metal walls
    float rib=.5+.5*cos(vU.x*6.2832/.26);a*=mix(.95,.82+.26*rib,1.-smoothstep(.05,.16,w.x));a*=.84+.28*n1;float dr=box(vec2((fract(vU.x/14.)-.5)*14.,vU.y),vec2(-2.4,0.),vec2(2.4,4.2),w);a=mix(a,a*.45,dr);}
  else if(id==2.){`);
F=put(F,'if(id==1.&&gl>.0)','if((id==1.||id==8.||id==9.||id==11.)&&gl>.0)');
export const BUILT={vert:TOWN.vert,frag:F};
// flat things. aR: kind, half width, length; uv: metres along and across
export const ROAD={vert:COMMON+`attribute vec3 aR;varying vec3 P,vR;varying vec2 vU;void main(){vec3 p=position+modelMatrix[3].xyz;float d=distance(p,uCam);p.y+=.03+(aR.y>90.?0.:d*.0011);/* wide areas have corners far away: a lift by distance would tilt them */P=p;vR=aR;vU=uv;gl_Position=projectionMatrix*viewMatrix*vec4(mix(p,uCam,.0025),1.);}`,
 frag:'#define FRAG\n'+COMMON+`varying vec3 P,vR;varying vec2 vU;
float ln(float x,float w,float a){return 1.-smoothstep(w-a,w+a,abs(x));}
float dgt(vec2 q,int k){vec2 a=abs(q);float s=.12,t=ln(q.y-5.5,.5,s)*step(a.x,2.5),m=ln(q.y,.5,s)*step(a.x,2.5),b=ln(q.y+5.5,.5,s)*step(a.x,2.5),l=ln(q.x+2.,.5,s)*step(a.y,6.),r=ln(q.x-2.,.5,s)*step(a.y,6.),U=step(0.,q.y),D=1.-U;
  if(k==0)return max(max(t,b),max(l,r));if(k==1)return ln(q.x,.5,s)*step(a.y,6.);if(k==2)return max(max(t,max(m,b)),max(r*U,l*D));if(k==3)return max(max(t,max(m,b)),r);if(k==4)return max(max(m,r),l*U);if(k==5)return max(max(t,max(m,b)),max(l*U,r*D));if(k==6)return max(max(t,max(m,b)),max(l,r*D));if(k==7)return max(t,r);if(k==8)return max(max(t,max(m,b)),max(l,r));return max(max(t,max(m,b)),max(r,l*U));}
void main(){int k=int(vR.x+.5);vec2 p=P.xz;float dist=distance(P,uCam),px=max(max(length(dFdx(p)),length(dFdy(p))),.02),n1=texture(tClouds,p/19.).g,n2=texture(tGround,p/5.).b,n3=texture(tClouds,p/137.).g;vec3 a;float al=1.,hw=vR.y,ac=vU.y;
  if(k==0){a=vec3(.300,.272,.215)*(.80+.24*n1+.26*(n2-.5));float t=abs(abs(ac)-.8);a*=1.-.13*smoothstep(.5,.0,t)*smoothstep(3.,.4,px);al=smoothstep(0.,.55+px,hw-abs(ac)+(n2-.5)*.7);}
  else if(k==1){a=vec3(.33,.305,.25)*(.82+.3*n2);al=smoothstep(0.,.4+px,hw-abs(ac)+(n2-.5)*.4);}
  else if(k==2){a=vec3(.060,.061,.065)*(.78+.3*n2)*(.84+.32*n3);if(hw>2.9&&hw<9.){float m=ln(ac,.07,px)*step(fract(vU.x/6.),.5);a=mix(a,vec3(.42),m*min(1.,.14/px));}}
  else if(k==3){a=vec3(.250,.244,.228)*(.80+.2*n1+.18*(n2-.5))*(.86+.26*n3);vec2 g=abs(fract(turn(p,.02)/6.)-.5)*6.;a*=1.-.22*smoothstep(.06+px,.0,3.-max(g.x,g.y))*(1.-smoothstep(.1,.5,px));}
  else if(k==4){a=mix(vec3(.060,.112,.030),vec3(.105,.155,.050),n1)*(.8+.4*n2);}
  else if(k==5){a=vec3(.10,.20,.17)*(.85+.3*n2);}
  else if(k==6){a=vec3(.27,.075,.045)*(.85+.3*n2);}
  else if(k==8){a=vec3(.62,.44,.05);al=min(1.,.32/px);}
  else if(k==9){a=vec3(.60);al=min(1.,.32/px);}
  else if(k==10){a=vec3(.205,.200,.190)*(.80+.22*n1+.2*(n2-.5));}
  else{ // a runway: vU.x from one end, vR.z its length, vR.x-20 packs the two numbers
    float L=vR.z,w=max(px,.2),end=min(vU.x,L-vU.x),side=vU.x<L*.5?1.:-1.,q=ac*side;a=vec3(.050,.051,.054)*(.80+.34*n2)*(.84+.32*n3);float sh=min(hw,22.5)-.9;
    // rubber where the wheels come down
    a*=1.-.30*smoothstep(5.,2.,abs(abs(ac)-3.6))*smoothstep(60.,220.,end)*smoothstep(900.,420.,end)*(.5+.5*n1);
    float m=ln(ac,.45,w)*step(fract(vU.x/50.),.6)*step(75.,end);m=max(m,ln(abs(ac)-sh,.45,w));m=max(m,step(6.,end)*step(end,36.)*ln((fract(ac/3.6)-.5)*3.6,.9,w)*step(abs(ac),sh-1.5)*step(1.8,abs(ac)));
    m=max(m,ln(end-(L>1500.?330.:240.),L>1500.?26.:16.,w)*ln(abs(ac)-min(7.,hw*.45),min(3.,hw*.16),w));if(L>1500.)m=max(m,ln(end-180.,11.,w)*step(abs(abs(ac)-8.),3.6)*step(.4,fract(abs(ac)/2.4)));
    if(abs(end-52.)<8.){int v=int(vR.x)-20,no=side>0.?v/100:v-(v/100)*100;m=max(m,max(dgt(vec2(q+3.6,end-52.),no/10),dgt(vec2(q-3.6,end-52.),no-(no/10)*10)));}
    a=mix(a,vec3(.58),m*(.74+.3*n2)*min(1.,.9/w));al=smoothstep(0.,.3+px,hw-abs(ac));}
  float s=cloudShade(p),wet=uWet*(k==4?.3:1.);a*=1.-.42*wet;vec3 c=a*(uSunC*uSun.y*s+uAmb);c+=a*uDusk*vec3(.98,.47,.15)*.6;
  if(wet>.02&&k!=4){vec3 V=(uCam-P)/dist;float pud=smoothstep(.45,.75,n3*.6+n1*.5),fr=.03+.97*pow(1.-max(V.y,0.),5.);c+=air(vec3(-V.x,V.y,-V.z))*fr*wet*mix(.35,.95,pud);}
  gl_FragColor=vec4(finish(haze(c,P)),al);}`};
