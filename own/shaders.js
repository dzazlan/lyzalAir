import {SITE} from './reef.js';
// The look of the world: sky, water, sea floor, land. All written for this project.
// Colours are reflectances and light in linear numbers; finish() turns them into what the screen shows.

export const COMMON=/*glsl*/`
precision highp float;precision highp sampler2D;precision highp sampler2DArray;
uniform sampler2DArray tShape,tLook,tKind;uniform sampler2D tWaves,tLight,tGround,tCrowns,tClouds,tShade,tWake,tCoral,tSand;uniform samplerCube tSky;uniform vec4 uRip[2];   // rings on the water: round the rider and under a low kite (x, z, strength)
uniform vec4 uWin[3];uniform vec2 uOff[3];   // the three rings of the map round the eye: middle, half width, 1 / size; and where the picture starts
uniform vec2 uSwellD,uDrift;uniform float uSwellH;
uniform sampler2D tUnder;uniform vec3 uUnder;   // animals and corals under the water (sealife.js): 1 / size of the picture, and whether there are any
uniform vec3 uWakeBox;uniform vec4 uNear;
uniform vec3 uCam,uSun,uSunC,uZen,uHor,uAmb;
uniform vec4 uReefAt;uniform vec2 uReefS;
float channelAt(vec2 p){if(uReefS.y>0.)return 0.;vec2 d=p-uReefAt.xy,n=uReefAt.zw;float e=-dot(d,n),s=-d.x*n.y+d.y*n.x;return smoothstep(${SITE.half}.,${SITE.half-150}.,abs(s+24.*sin(e*.043)+11.*sin(e*.117+2.)))*smoothstep(-230.,-170.,e)*smoothstep(235.,185.,e);}
uniform vec2 uWdir;uniform float uMist,uWet;uniform vec4 uGust;uniform float uTime,uWind,uBasin,uExpo,uTide,uNight,uDusk;uniform vec3 uWest;   // where the sun itself is on the flat (not the moon), and how strong its band along the horizon
uniform vec4 uCloud;   // clouds: where the field has drifted to, how many, how heavy
const float FIELD=16000.,BASE=1150.;
const float PI=3.14159265;
float sat(float x){return clamp(x,0.,1.);}
vec2 turn(vec2 p,float a){float s=sin(a),c=cos(a);return vec2(c*p.x-s*p.y,s*p.x+c*p.y);}
// beyond the last ring there is open sea: its outermost dots go on
vec2 hold(vec2 p,int l){return l<2?p:clamp(p,uWin[2].xy-max(uWin[2].z-120.,1.),uWin[2].xy+max(uWin[2].z-120.,1.));}
// which ring a place is in, and how far into the next one it already is
#ifdef FRAG
vec2 gX=vec2(0.),gY=vec2(0.);
#define GRAD(p) gX=dFdx(p);gY=dFdy(p);
vec4 pick(sampler2DArray t,vec2 p,int l){p=hold(p,l);float k=uWin[l].w;return textureGrad(t,vec3((p+uOff[l])*k,float(l)),gX*k,gY*k);}
#else
vec4 pick(sampler2DArray t,vec2 p,int l){p=hold(p,l);return textureLod(t,vec3((p+uOff[l])*uWin[l].w,float(l)),0.);}
#endif
vec4 pick0(sampler2DArray t,vec2 p,int l){p=hold(p,l);return textureLod(t,vec3((p+uOff[l])*uWin[l].w,float(l)),0.);}
float ring(vec2 p){for(int l=0;l<2;l++){vec2 d=abs(p-uWin[l].xy);float m=max(d.x,d.y)/max(uWin[l].z,1.);if(m<1.)return float(l)+smoothstep(.86,1.,m);}return 2.;}
#define RINGS(F,t) float g=ring(p);int l=int(g);float f=fract(g);vec4 v=F(t,p,l);if(f>.004&&l<2)v=mix(v,F(t,p,l+1),f);
// height of ground or floor (m), distance to the shore (+ on land), how open to the ocean, still water on land; below 0 there: the blue basin
vec4 rawShape(vec2 p){RINGS(pick0,tShape)return v;}
vec4 shape(vec2 p){vec4 s=rawShape(p);if(s.x<0.)s.x*=mix(1.,uBasin/7.,max(-s.w,0.));s.w=max(s.w,0.);return s;}
vec4 kindAt(vec2 p){RINGS(pick,tKind)return v;}
// metres in from the reef's outer edge, how hard waves break, height of plants, coral or grass
vec4 kind(vec2 p){vec4 k=kindAt(p);return vec4((k.b*255.-100.)*2.,k.g,k.r*8.5,k.a);}
// the shadow of the very clouds in the sky: their picture from above (clouds.js), followed along the sun's rays
float cloudShade(vec2 p){float n=textureLod(tShade,(p+uSun.xz/max(uSun.y,.3)*(BASE+90.)-uCloud.xy)/FIELD+.5,.8).r;return mix(1.,mix(mix(.55,.50,uCloud.w),mix(.80,.62,uCloud.w),smoothstep(40.,260.,uCam.y)),smoothstep(.14,.92,n)*smoothstep(.06,.35,uSun.y)*smoothstep(6600.,4400.,uCam.y));}
// the reef's own way out to sea
float edgeAt(vec2 p){float g=ring(p);return pick0(tKind,p,int(min(g+.5,2.))).b;}
vec2 reefOut(vec2 p){float d=max(34.,uWin[int(min(ring(p)+.5,2.))].w>0.?1./(uWin[int(min(ring(p)+.5,2.))].w*1024.)*1.5:34.);vec2 n=vec2(edgeAt(p-vec2(d,0.))-edgeAt(p+vec2(d,0.)),edgeAt(p-vec2(0.,d))-edgeAt(p+vec2(0.,d)));return n/max(length(n),.02);}
float oceanSide(vec2 p){return rawShape(p).z;}
float high01(){return clamp(uTide/.9+.5,0.,1.);}
vec3 lookAt(vec2 p){RINGS(pick,tLook)return v.rgb/1.6;}

// white water has no colour of its own: under a low sun it is peach towards the glow and lilac away from it. away: from the eye to it, on the flat
vec3 whiteWater(vec3 c,vec2 away){if(uDusk<=0.)return c;float near_=pow(dot(normalize(away+1e-4),uWest.xy)*.5+.5,2.);return mix(c,mix(vec3(.82,.58,.82),vec3(1.75,.98,.62),.2+.8*near_),uDusk*.9);}
vec3 glow(vec3 c,vec3 d){if(uDusk<=0.)return c;float side_=max(dot(normalize(d.xz+1e-4),uWest.xy),0.),near_=pow(side_,3.),low_=exp(-max(d.y,0.)*3.2);
  c=mix(c,mix(vec3(.72,.27,.36),vec3(1.30,.44,.05),near_),uDusk*low_*.82);
  // the sun just over or just under the sea: deep orange along the horizon on its side, red above that
  float y_=max(d.y,0.),w_=uWest.z*pow(side_,1.5);c=mix(c,vec3(.62,.13,.03),w_*exp(-y_*4.5)*.75);c=mix(c,vec3(1.35,.36,.008),w_*exp(-y_*11.)*.95);return mix(c,vec3(.30,.14,.42),uDusk*(1.-low_)*smoothstep(.05,.45,d.y)*.30);}
vec3 air(vec3 d){float y=max(d.y,0.),m=max(dot(d,uSun),0.);
  vec3 c=mix(uHor,uZen,1.-exp(-y*4.6));c=mix(c,uZen*.72,smoothstep(.30,.95,y)*.7);c=mix(c,vec3(dot(uHor,vec3(.3,.5,.2)))*vec3(.84,1.06,1.26),.26*exp(-y*15.));
  return glow(c,d)+uSunC*(pow(m,5.)*vec3(.013,.018,.015)+pow(m,48.)*vec3(.080,.085,.066));}
#ifdef FRAG
vec3 cloudTone(){return mix(uSunC*.27+(uAmb*.42+uHor*.22)*.85,vec3(.72,.27,.20),uDusk*.7);}
vec3 env(vec3 d,float soft){return textureLod(tSky,d,soft).rgb;}
// the high rippled ceiling of the islands' mornings and evenings: rows of small clouds four kilometres up, lit from below by a low sun
// what the sea mirrors: air, and the soft shape of the clouds that stand there
// thin ice clouds nine kilometres up, combed out by the high wind
vec4 cirrus(vec3 d){if(d.y<.02)return vec4(0.);vec2 q=turn(d.xz/(d.y+.13),.6)+uDrift*.000012;float w=texture(tClouds,q*.055).r,x=texture(tClouds,vec2(q.x*.07+w*.06,q.y*.34+w*.05)).g,y=texture(tClouds,vec2(q.x*.13+w*.10,q.y*.95+x*.03)).b;
  float a=smoothstep(.60,.90,w)*smoothstep(.30,.95,x*.75+y*.35)*smoothstep(.02,.22,d.y);return vec4(uSunC*.21+uHor*.42,a*.08*(1.-uCloud.w));}
vec3 mirror(vec3 p,vec3 r){float n=textureLod(tShade,(p.xz+r.xz*(BASE+300.)/max(r.y,.05)-uCloud.xy)/FIELD+.5,3.2).r;return mix(air(r),cloudTone(),n*.8*smoothstep(.02,.14,r.y)*(1.-.45*uCloud.w));}
#endif
vec3 haze(vec3 c,vec3 p){vec3 v=p-uCam;float l=length(v),f=1.-exp(-l*(1.+uMist*9.)/(26000.+26.*uCam.y));return mix(c,air(normalize(vec3(v.x,abs(v.y)*.0+.02*l,v.z))),f);}
// what the water mirrors: the brighter sky it was painted with
vec3 airSea(vec3 d){vec3 uZenS=uZen*vec3(2.2,2.3,1.87),uHorS=uHor*vec3(1.03,1.05,1.05);float y=max(d.y,0.),m=max(dot(d,uSun),0.);
  vec3 c=mix(uHorS,uZenS,1.-exp(-y*3.6));c=mix(c,uZenS*.82,smoothstep(.45,1.,y)*.5);
  return glow(c,d)+uSunC*(pow(m,6.)*.022+pow(m,64.)*.07);}
// the water keeps the softer curve it was painted with
vec3 finishSea(vec3 c){c*=uExpo;float l=dot(c,vec3(.25,.65,.10));c=max(mix(vec3(l),c,1.20),0.);
  c=1.-exp(-c*(.86+c*.42));c=mix(c,c*c*(3.-2.*c),.55);return mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));}
// the ACES filmic curve, as three's ACESFilmicToneMapping has it (Stephen Hill's fit): bright things keep their colour a little longer and then roll off softly to white
vec3 finish(vec3 c){float l=dot(c,vec3(.25,.65,.10));c=max(mix(vec3(l),c,1.16),0.)*uExpo*1.28;
  c=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);
  c=clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);return mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));}

// sand, rubble and coral at arm's length, laid over the broad colours of the satellite
vec3 floorAt(vec2 p,float dist,float dep){
  vec3 a=lookAt(p);vec4 K_=kind(p),S_=rawShape(p);vec2 mk_=vec2(max(S_.w,0.),K_.w);float coral=mk_.y;
  float g=texture(tGround,p/2.3).r,r1=texture(tGround,turn(p,.5)/9.).g,r2=texture(tGround,turn(p,.8)/17.+.4).g;
  float near=exp(-dist/45.),broad=texture(tGround,p/61.).b,mid=texture(tGround,turn(p,1.1)/19.).b,fine=texture(tGround,turn(p,2.)/6.).b;
  a*=1.+(g-.5)*.34*near;
  a*=1.+(mix(r1,r2,.4)-.35)*.20*near*(1.-coral)*smoothstep(.15,.6,dep);
  // coral on the reef flat: thick by the edge, then patches, then single heads on sand; each patch with light and shadow of its own
  float e=K_.x,lum=dot(a,vec3(.3,.5,.2)),share=smoothstep(-150.,-60.,e)*mix(.88,.44,smoothstep(45.,125.,e))*mix(smoothstep(48.,4.,e),smoothstep(185.,112.,e),smoothstep(.45,.6,K_.y));   // the reef's rim, wide on the ocean side, narrow on the sheltered one
  share*=mix(1.,.45+1.1*smoothstep(.25,.75,texture(tClouds,p/930.).r),smoothstep(10.,90.,e))*mix(.62+.38*smoothstep(.36,.14,lum),1.,smoothstep(20.,60.,e));float grass=coral*mix(smoothstep(70.,130.,e),smoothstep(150.,215.,e),smoothstep(.45,.6,K_.y))*(1.-max(-S_.w,0.));share=sat(share+coral*.6*smoothstep(40.,130.,e)-grass)*smoothstep(.02,.12,dep)*(1.-smoothstep(.1,.5,mk_.x));
  if(share>.004){vec2 c=turn(p,.35)/176.;vec3 k=texture(tCoral,c).rgb;float k2=texture(tCoral,turn(p,1.3)/61.+.4).r,f=mix(k.r,k2,.22),soft=mix(.018,.12,smoothstep(150.,1500.,dist)),in_=smoothstep(1.-share-soft,1.-share+soft,f);
    vec2 to=turn(normalize(uSun.xz+1e-4),.35)*.55/176.;float rel=(k.g-texture(tCoral,c+to).g)*exp(-dist/650.),foot=smoothstep(1.-share-.10,1.-share,f)*(1.-in_);
    vec3 sand=mix(a,vec3(lum)*vec3(1.05,1.02,.86)+.115,.72*sat(share*2.2)*smoothstep(-20.,60.,e)),cor=mix(vec3(.060,.056,.028),vec3(.200,.155,.082),k.g*.75+.35*(fine-.4))*(.78+.5*mid);cor=mix(cor,cor*vec3(.70,1.05,.98),smoothstep(.58,.75,k.b)*.75);cor=mix(cor,cor*vec3(1.35,1.12,.75),smoothstep(.35,.2,k.b)*.6);cor*=clamp(1.+rel*2.2,.35,1.8);cor=mix(cor,vec3(.050,.066,.040)*(.7+.7*fine),smoothstep(120.,230.,e)*.8);
    a=mix(sand*(1.-.35*foot),cor,in_*.94);coral*=1.-sat(share*2.)*.9;}
  // seagrass on the lagoon's sand: soft dark streaks where the satellite saw them
  if(grass>.01){float st_=texture(tClouds,turn(p,.12)*vec2(1.,5.)/210.).g,tuft=mix(.55,fine*.7+mid*.5,exp(-dist/420.));a=mix(a,vec3(.070,.088,.052)*(.65+.8*tuft),sat(grass*(.62+.75*st_))*mix(.80,smoothstep(.30,.52,tuft+grass*.25),.55*exp(-dist/300.)));coral*=1.-grass;}
  float lump=mix(mid,fine,.45*exp(-dist/160.));
  vec3 reef=a*(.42+1.45*lump);reef*=mix(vec3(1.),mix(vec3(1.08,1.0,.84),vec3(.86,.98,1.05),smoothstep(.3,.7,broad)),.6);
  return mix(a*(1.+(broad-.5)*.10),reef,smoothstep(.12,.75,coral)*exp(-dist/2600.));}
`;

export const SKY={vert:`varying vec3 d;varying vec2 vU;uniform mat4 uInv;void main(){vec4 p=uInv*vec4(position.xy,1.,1.);d=p.xyz/p.w;vU=position.xy*.5+.5;gl_Position=vec4(position.xy,1.,1.);}`,
  frag:'#define FRAG\n'+COMMON+/*glsl*/`varying vec3 d;varying vec2 vU;uniform sampler2D tBack;uniform float uBack,uRaw;void main(){vec3 v=normalize(d);vec3 c=v.y>0.?air(v):air(vec3(v.x,0.,v.z));vec4 h=cirrus(v);c=mix(c,h.rgb,h.a);float m=dot(v,uSun);if(uNight>0.&&uRaw<.5&&v.y>0.){vec3 q=floor(v*230.);float s=fract(sin(dot(q,vec3(12.9898,78.233,37.719)))*43758.5453);c+=vec3(.55,.65,.85)*smoothstep(.9965,1.,s)*uNight*smoothstep(.03,.25,v.y)*(1.-h.a)*.7;}c+=uSunC*(uRaw>.5?0.:smoothstep(mix(.99994,.99985,uNight),mix(.99997,.99990,uNight),m)*30.+pow(max(m,0.),2200.)*1.2+pow(max(m,0.),300.)*.35);
  if(uBack>.5&&v.y>-.02){vec4 k=texture(tBack,vU);k*=mix(.70+.12*k.a,1.,uCloud.w);c=c*(1.-k.a)+k.rgb;}
  gl_FragColor=vec4(uRaw>.5?c:finish(c),1.);}`};
// the glare when one looks towards the sun, warm and soft, over everything. Behind a cloud there is none
export const GLARE={vert:COMMON+/*glsl*/`varying vec2 vU;varying float vA;void main(){vU=position.xy;vec4 s=projectionMatrix*vec4(mat3(viewMatrix)*uSun*1000.,1.);vec2 n=s.xy/max(s.w,.001);float asp=projectionMatrix[1][1]/projectionMatrix[0][0];
  vA=s.w>0.&&uNight<.5?smoothstep(1.9,.35,length(n))*smoothstep(.55,.95,cloudShade(uCam.xz))*smoothstep(0.,.5,uSunC.r):0.;gl_Position=vA<.01?vec4(2.,2.,2.,1.):vec4(n+position.xy*vec2(1./asp,1.)*1.5,0.,1.);}`,
 frag:/*glsl*/`precision highp float;varying vec2 vU;varying float vA;void main(){float r=length(vU);if(r>1.)discard;float e=1.-r;gl_FragColor=vec4((vec3(.78,.95,.74)*.24*e*e*e+vec3(1.,.94,.80)*.60*exp(-r*r*60.)+vec3(.62,.85,.62)*.07*e*e)*vA,1.);}`};

// ---------- cumulus: clusters of puffs that face the eye. Every puff has its light from five sides computed beforehand (tools/puffs.c), so that any sun can shine on it
const PUFFPOS=/*glsl*/`uniform highp sampler2D tList;attribute float iN;uniform float uCount;
float grown(float rank){return smoothstep(rank-.05,rank+.10,uCloud.z*1.12);}
void puff(out vec4 a,out vec4 b,out vec4 c,out vec2 copy,out float wide,out float tall){int n=int(mod(iN,uCount)+.5);float k=floor(iN/uCount+.0001);copy=vec2(mod(k,3.)-1.,floor(k/3.+.01)-1.);ivec2 at=ivec2((n%256)*3,n/256);a=texelFetch(tList,at,0);b=texelFetch(tList,at+ivec2(1,0),0);c=texelFetch(tList,at+ivec2(2,0),0);
  float g=grown(c.x);wide=g<.02?0.:(.5+.5*g)*(1.+.35*uCloud.w);tall=1.+.8*uCloud.w;}`;
export const CLOUD={vert:COMMON+PUFFPOS+/*glsl*/`varying vec4 vU;varying vec3 vP,vL,vAir;varying vec4 vS;varying float vA;varying vec2 vQ,vW;
void main(){vQ=position.xy;vec4 a,b,c;vec2 copy;float wide,tall;puff(a,b,c,copy,wide,tall);vec2 w=b.xy+uCloud.xy;w=uCam.xz+mod(w-uCam.xz+FIELD*.5,FIELD)-FIELD*.5+copy*FIELD;
  vec3 m=vec3(w.x+a.x*wide,BASE+a.y*wide*tall,w.y+a.z*wide),d=normalize(m-uCam);float r=a.w*wide*mix(1.,1.38,uCloud.w)*(1.+.03*sin(uTime*.05+c.w*40.)),up=uCam.y>BASE+850.?-1.:1.,q=1./max(1.+d.y*up,.05);
  vec3 s=vec3(0.,up,0.)+d,X=normalize(vec3(1.,0.,0.)-s*d.x*q),Y=normalize(vec3(0.,0.,-1.)+s*d.z*q);float ca=cos(c.z),sa=sin(c.z);vec3 A=X*ca+Y*sa,B=Y*ca-X*sa;
  vec3 off=(A*position.x+B*position.y)*r;off.xz*=1.12+.34*c.w;off.y*=.96;vP=m+off;vW=position.xy*r+vec2(c.w*5000.,c.z*900.);float hi=b.w*wide*tall;vec3 rel=(vP-vec3(w.x,BASE+hi*.42,w.y))/vec3(b.z*wide,hi*.62,b.z*wide);
  vec2 cell=vec2(mod(c.y,4.),floor(c.y/4.+.01));vU.xy=(cell+vec2(position.x*.5+.5,.5-position.y*.5)*.984+.008)*.25;vU.zw=vU.xy+vec2(0.,.5);
  vL=vec3(dot(uSun,A),dot(uSun,B),-dot(uSun,d));float dist=length(vP-uCam),far=length(m.xz-uCam.xz);
  vec4 g=rawShape(m.xz);
  vS=vec4(dot(rel,uSun),(vP.y-BASE)/hi,smoothstep(-14.,-2.,g.x),1.-exp(-dist/21000.));vAir=air(normalize(vec3(d.x,max(d.y,.01),d.z)));
  vA=wide>0.?smoothstep(23500.,17000.,far)*smoothstep(6600.,4400.,uCam.y)*smoothstep(.30,1.15,distance(m,uCam)/r):0.;
  gl_Position=vA<.004?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(vP,1.);}`,
 frag:'#define FRAG\n'+COMMON+/*glsl*/`uniform sampler2D tPuff;uniform float uBack;varying vec4 vU;varying vec3 vP,vL,vAir;varying vec4 vS;varying float vA;varying vec2 vQ,vW;
void main(){float r=length(vQ);if(r>1.||vA<.004)discard;float h=sat(vS.y);
  // no hard rim: a soft ball that two sizes of noise eat into, so that neighbours melt together and the edge ends in wisps
  vec2 w=vW;float n1=texture(tClouds,w/1450.).g,n2=texture(tClouds,w.yx/470.+.3).b;vec3 k2=texture(tPuff,vU.zw).rgb;
  float a=smoothstep(.0,1.,(1.-r)*1.60+(k2.b-.6)*.24-(n1*.66+n2*.34)*mix(1.32-.30*h,.95-.25*h,uCloud.w)+mix(.17,.12,uCloud.w));
  a*=smoothstep(-24.,46.,vP.y-BASE+(n2-.5)*50.)*vA;if(a<.004)discard;vec3 k1=texture(tPuff,vU.xy).rgb;
  vec3 L=normalize(vL),q=L*L;float front=min((k1.r+k1.g+k1.b+k2.r)*.48,1.),lit=(L.x>0.?k1.r:k1.g)*q.x+(L.y>0.?k1.b:k2.r)*q.y+(L.z>0.?front:k2.g*.8)*q.z;
  float deep=smoothstep(-.95,.75,vS.x),m=dot(normalize(vP-uCam),uSun);lit=mix(.34+.46*deep,lit*mix(.45,1.,deep),.30)*mix(.62,1.,smoothstep(0.,.5,h))*(.86+.28*n2);
  float top=smoothstep(.10,.85,h+.35*(lit-.4));vec3 c=uSunC*(.03+.66*lit)*mix(.42,1.,top);
  c+=mix(vec3(.80,.94,1.14),vec3(1.),top)*(uAmb*.46+uZen*.10+uHor*.20)*(.50+.50*h);
  c+=vec3(.004,.020,.025)*uSunC*uSun.y*vS.z*(1.-smoothstep(0.,.55,h));
  c*=mix(1.,.42+.58*smoothstep(0.,.8,h),uCloud.w);
  c+=uSunC*(.39/pow(1.61-1.56*m,1.5))*.045*(1.-a*.8)*(1.-.7*uCloud.w);   // Henyey-Greenstein, g .78: thin edges glow towards the sun
  c=mix(c,mix(vec3(.17,.085,.19),vec3(1.20,.45,.17),smoothstep(.15,.85,lit*top)),uDusk*.72);c=mix(c,vAir,vS.w);a*=mix(.74,.94,uCloud.w);gl_FragColor=vec4((uBack>.5?c:finish(c))*a,a);}`};
export const CLOUDTOP={vert:COMMON+PUFFPOS+/*glsl*/`varying vec2 vU;void main(){vec4 a,b,c;vec2 copy;float wide,tall;puff(a,b,c,copy,wide,tall);vec2 w=b.xy+a.xz*wide+position.xy*a.w*wide*1.06;vec2 cell=vec2(mod(c.y,4.),floor(c.y/4.+.01));vU=(cell+position.xy*.492+.5)*.25+vec2(0.,.5);gl_Position=wide>0.?vec4((w/FIELD+copy)*2.,0.,1.):vec4(2.,2.,2.,1.);}`,
 frag:/*glsl*/`precision highp float;uniform sampler2D tPuff;varying vec2 vU;void main(){float a=textureLod(tPuff,vU,2.).b;gl_FragColor=vec4(vec3(a*.62),1.);}`};

const SWELL=/*glsl*/`
// REEF: the surf reef, the same formulas as world/reef.js. change both together
uniform float uReefE[7],uReefD[7],uPeriod;
// e: metres in from the reef's edge, s: along it, z: how much the site counts here
vec3 onReef(vec2 p){vec2 d=p-uReefAt.xy,n=uReefAt.zw;float e=-dot(d,n),s=-d.x*n.y+d.y*n.x;return vec3(e,s,smoothstep(${SITE.half}.,${SITE.half-150}.,abs(s+24.*sin(e*.043)+11.*sin(e*.117+2.)))*smoothstep(-230.,-170.,e)*smoothstep(235.,185.,e));}
float ledge(float s){return uReefS.x*s*smoothstep(230.,60.,abs(s))+(7.*sin(s*.052+.6)+3.*sin(s*.157))*smoothstep(${SITE.half}.,100.,abs(s));}
float reefDepth(float e){float d=uReefD[0];for(int i=1;i<7;i++)d=mix(d,mix(uReefD[i-1],uReefD[i],clamp((e-uReefE[i-1])/(uReefE[i]-uReefE[i-1]),0.,1.)),step(uReefE[i-1],e));return d;}
float seabed(vec2 p,float h){vec3 q=onReef(p);return q.z>0.?mix(h,-reefDepth(q.x-ledge(q.y)),q.z):h;}
float wob(float s){return 5.*sin(s*.045)+2.5*sin(s*.13+1.7)+.9*sin(s*.41);}
float reefU(float e,float s){return fract((uTime-(e+wob(s))/${SITE.speed}.)/uPeriod);}
float clean(){return dot(uWdir,uReefAt.zw)*sat(uWind/8.);}
// H, broken, steep for d metres of water
vec3 reefSea(float d){float meet=dot(-uSwellD,uReefAt.zw),H0=uSwellH*smoothstep(-.45,.6,meet)*clamp(sqrt(uPeriod/12.),.7,1.35),Hs=H0*1.35,on=step(.05,Hs);
  return vec3(min(mix(H0,Hs,smoothstep(14.,1.3*Hs+.2,d)),.8*d+.1),on*smoothstep(1.45*Hs+.001,1.05*Hs,d),on*smoothstep(3.4*Hs+1.,1.3*Hs,d)*(1.-.55*sat(-clean())));}
// wind from the land holds the wave up and hollows it (+1), wind from the sea crumbles it (-1)
// what gets past the edge and runs on over the flat (reef.js: through, onFlat). meet: how squarely this side faces the swell
float through_(float H0,float gap,float cl){return mix(min(.45*H0,.4*max(0.,.65+uTide+.1*H0)),.65*H0,gap)*(1.-.35*cl);}
float onFlat(float e,float meet,float gap,float cl){return through_(uSwellH*smoothstep(-.45,.6,meet),gap,cl)*exp(-max(0.,e-60.)/mix(60.+220.*sat(uTide+.5),350.,gap))*smoothstep(300.,210.,e)*smoothstep(50.,120.,e);}
float bore(float u){return (u<.5?exp(-u*6.5):smoothstep(.885,1.,u))-.2;}
float reefTall(float u,float H,float steep){float f=mix(.5+.5*cos(6.28318*u),u<.5?exp(-u*6.5):smoothstep(.885,1.,u),steep);return H*(f-mix(.5,.22,steep));}
// All waves in seconds and metres. In deep water a wave of period T is 1.56 T^2 long and runs 1.56 T metres a second; over the reef it runs sqrt(9.81 depth).
//   groundswell      12.6 s 248 m | 11.6 s 210 m | 11.0 s 189 m     from the open ocean in the east
//   wind sea          7.1 s  78 m |  5.8 s  52 m |  4.8 s  36 m     with the wind, 15 to 45 degrees apart
//   chop at sea       3.0 s  14 m |  2.4 s   9 m
//   breakers         12.0 s between crests, 80 m apart outside, 55 at the edge, some 32 on the flat
//   lagoon            1.2 to 2.5 s, 2 to 10 m | ripples 0.7 s, 0.8 m | beach 7.2 s
float openSea(vec2 p,float e){return smoothstep(45.,-90.,e)*mix(.45,1.,oceanSide(p));}
// sets: some two minutes from lull to lull, five or so bigger waves in each, and not everywhere at once
float sets(vec2 p){return .64+.36*sin(uTime*.05235988+textureLod(tClouds,p/2600.,4.).r*9.+p.y*.0011);}
// height, slope x, slope z; move: how far the water is carried sideways
vec3 swell(vec2 p,float cell,out vec2 move){
  vec3 s=vec3(0.);move=vec2(0.);float k,w,c,n;vec2 d;float near_=smoothstep(-60.,-190.,kind(p).x);float A=.021*uWind+.01,G=sets(p)*mix(.08,1.,oceanSide(p))*uSwellH/1.6*near_;
  #define W(dir,ang,L,a) d=turn(dir,ang);k=6.2831853/(L);w=sqrt(9.81*k);{float f=smoothstep((L)*.5,(L)*.16,cell),ph=dot(d,p)*k-w*uTime+(L);c=cos(ph);n=sin(ph);s+=f*(a)*vec3(n,d*k*c);move+=d*c*f*(a)*.85;}
  float Lk=uPeriod*uPeriod/144.;W(uSwellD,.0,248.*Lk,.50*G)W(uSwellD,.16,210.*Lk,.34*G)W(uSwellD,-.21,189.*Lk,.26*G)
  W(uWdir,.27,78.,1.*A)W(uWdir,-.45,52.,.68*A)W(uWdir,.75,36.,.46*A)W(uWdir,-.7,14.,.20*A)W(uWdir,.2,8.9,.12*A)
  return s;}
// breakers on the reef. they slow down as it gets shallow and so crowd together: slow() is seconds a metre, travel() the time from the drop-off to e
const float TB=12.;
float slow(float e){return mix(mix(.135,.196,clamp((e+80.)/80.,0.,1.)),.37,clamp(e/80.,0.,1.));}
float travel(float e){float x=clamp(e+80.,0.,80.),y=clamp(e,0.,80.);return min(e+80.,0.)*.095+.135*x+.00038125*x*x+.196*y+.0010875*y*y+max(e-80.,0.)*.37;}
// Outside, the swell turns until its crests lie along the reef, slows down, grows steep and breaks. ex: how squarely this side meets the swell.
// Low tide: breaks further out, steeper, thicker foam, nothing gets through. High tide: softer, further in, and a little of it runs on over the flat.
// u: 0 at the crest, growing behind it, near 1 on the face ahead. H: how high. sh: 0 a round swell, 1 a breaking wave
// an island stands between: the sea's waves end on its outer shore. Looked for on the way out to the reef's edge; 1 where the way is open water
float gLee=1.;
float wayOut(vec2 p,vec2 n,float e){if(e<30.)return 1.;float o=1.,L=min(e+20.,320.);for(int i=0;i<10;i++){o*=1.-smoothstep(-4.,5.,rawShape(p+n*(L*(float(i)+.5)/10.)).y);if(o<.02)return 0.;}return o;}
void breaker(vec2 p,float e0,vec2 n,out float along,out float hard,out float u,out float H,out float sh){
  float t=high01(),e=e0-(t-.5)*36.,meet=dot(-uSwellD,n),ex=smoothstep(-.45,.60,meet)*mix(.16,1.,oceanSide(p));
  along=textureLod(tClouds,p/1700.,3.5).r*2.6+textureLod(tClouds,p/420.,4.2).g*.35;
  float part=smoothstep(.22,.70,textureLod(tClouds,p/760.+uTime*.0016,3.).r),big=uSwellH/1.6;
  hard=ex*sets(p)*(.50+.75*part)*mix(.45,1.,min(big,1.))*sqrt(max(big,.2))*mix(1.20,.80,t);u=fract((uTime-travel(e0))/uPeriod+along*2.);
  sh=smoothstep(-55.,8.,e);float pass=mix(.05,.24,t)*exp(-max(e-80.,0.)/mix(60.,190.,t));
  H=min(hard,1.5)*1.55*(e<80.?mix(smoothstep(-190.,8.,e)*.98,mix(.15,.28,t),smoothstep(14.,80.,e)):pass/mix(.05,.24,t)*mix(.15,.28,t));
  gLee=H>.001?wayOut(p,n,e0):1.;H*=gLee;hard*=gLee;}
float roll(float u){return u<.5?exp(-u*6.5):smoothstep(.885,1.,u);}
float face(float u,float sh){return mix(.5+.5*cos(6.28318*u),roll(u),sh);}
float rollSlope(float u){float t=clamp((u-.885)/.115,0.,1.);return (u<.5?6.5*exp(-u*6.5):-6.*t*(1.-t)/.115);}   // against e
// wind waves inside the reef: short Gerstner trains that run with the wind, bent and grouped so that no crest runs on for ever
// slope adds to s, the height to h, crest is near 1 on the sharp tops; px: metres a dot of the picture covers
void lagoon(vec2 p,float px,inout vec2 s,inout float h,inout float crest){
  // how big: from the wind and the open water it has crossed (its fetch). Just downwind of an island the water lies flat, further out the waves have grown
  float F=900.;
  #define LEE(d) F=mix(F,min(F,d),smoothstep(-12.,3.,rawShape(p-uWdir*(d)).y));
  LEE(450.)LEE(200.)LEE(90.)LEE(35.)
  // wave height H = 0.0016 U sqrt(F / g), the usual fetch-limited estimate; 0.22 m is what the shapes below make at 1
  float blow=min(.0016*uWind*sqrt(F/9.81)/.155*smoothstep(1.,3.,uWind),1.5),st=clamp(pow(uWind,.333)/2.3,.6,1.2);if(blow<=0.)return;float bend=textureLod(tClouds,p/61.,3.).r*7.+textureLod(tClouds,p/23.,2.).g*3.,grp=smoothstep(.34,.68,textureLod(tClouds,(p-uWdir*uTime*2.2)/88.,3.).b);
  #define GW(ang,L,q,wt) {vec2 d=turn(uWdir,ang);float k=6.2831853/((L)*st),ph=dot(d,p)*k-sqrt(9.81*k)*uTime+bend*(wt>.3?1.:-.8)+(L)*2.;float f=1./(1.+pow(px/((L)*st*.26),2.)),a=(q)*(.35+.65*grp)*blow/k,sn=sin(ph),cs=cos(ph);s+=d*(a*k*cs/(1.-.55*sn))*f;h+=a*sn*f;crest+=smoothstep(.55,1.,sn)*(wt)*f*(.3+.7*grp)*min(blow,1.);}
  GW(.0,5.2,.20,.45)GW(.42,3.1,.17,.35)GW(-.5,1.9,.13,.20)}
// small waves that run up the beach. level: where the water's edge stands just now
float beach(vec2 p,float sd,float still,out float q,out float rise){
  float a=textureLod(tClouds,p/160.,3.).r*3.+textureLod(tClouds,p/47.,3.5).g*.8,t=uTime/7.2+a;q=fract(t);
  float big=(.42+.055*uWind+.25*high01())*(1.-still)*smoothstep(-34.,-8.,sd)*step(sd,60.);
  rise=big*.13;return big*(.045+.085*sin(6.28318*(q-.10)));}
`;

export const SEA={vert:COMMON+SWELL+/*glsl*/`varying vec3 P;varying vec3 vQ;varying vec4 vB;uniform vec2 uFan;uniform float uYaw;
void main(){float r=position.x,an=uYaw+position.y*uFan.x;vec2 p=vec2(sin(an),-cos(an))*r+uCam.xz;float cell=max(r*.034,r*uFan.x*.0070)+.05;
  vec4 K=kind(p);float e=K.x;vec4 S=rawShape(p);S.w=max(S.w,0.);vec3 q=onReef(p);S.x=seabed(p,S.x);float o=openSea(p,e)*(1.-S.w)*(1.-q.z*smoothstep(-150.,-60.,q.x));S.x-=uTide;vec2 mv;vec3 s=swell(p,cell,mv);float y=s.x*o;vec2 at=p+mv*o;
  float along,hard,u,H,sh;vec2 g=-reefOut(p);breaker(p,e,-g,along,hard,u,H,sh);H*=smoothstep(16.,5.,cell)*(1.-q.z)*smoothstep(130.,60.,e);
  float uOld=u;if(e>-195.&&H>.01){float h=face(u,sh);y+=H*(h-mix(.5,.22,sh));at+=g*H*h*h*1.15*sh;}
  if(q.z>0.){vec3 r=reefSea(max(0.,reefDepth(q.x-ledge(q.y))+uTide));float ru=reefU(q.x,q.y),k=q.z*smoothstep(16.,5.,cell)*smoothstep(130.,60.,q.x),h=mix(.5+.5*cos(6.28318*ru),ru<.5?exp(-ru*6.5):smoothstep(.885,1.,ru),r.z);y+=reefTall(ru,r.x,r.z)*k;at-=uReefAt.zw*r.x*h*h*h*r.z*(.5+.9*uReefS.y)*k;}
  if(e>50.&&e<300.&&S.y<-4.){float gap=uReefS.y>0.?0.:q.z,mt=mix(dot(-uSwellD,-g),dot(-uSwellD,uReefAt.zw),q.z),F_=onFlat(mix(e,q.x,q.z),mt,gap,mix(dot(uWdir,-g),dot(uWdir,uReefAt.zw),q.z)*sat(uWind/8.));
    y+=F_*gLee*1.3*bore(q.z>.5?reefU(q.x,q.y):uOld)*smoothstep(16.,5.,cell)*smoothstep(-4.,-30.,S.y);}
  vec2 w=(p-uWakeBox.xy)*uWakeBox.z;vec4 wk=uWakeBox.z>0.&&w.x>.01&&w.y>.01&&w.x<.99&&w.y<.99?texture(tWake,w):vec4(0.);
  // the lagoon's own short waves, near by. A board that planes presses them flat
  float n=(1.-sat(wk.a))*smoothstep(1.7,.5,cell)*(1.-S.w)*smoothstep(.10,.9,-S.x);if(n>0.){float a=atan(uWdir.y,uWdir.x);vec2 q=turn(p,-a);y+=n*(.001+.0072*uWind)*((textureLod(tWaves,(q-vec2(uTime*1.75,0.))/13.7,2.).b-.5)*1.5+(textureLod(tWaves,(turn(p,-a+.5)-vec2(uTime*2.6,0.))/41.,2.).b-.5)*2.4);}
  float bq,rise;y+=beach(p,S.y,S.w,bq,rise)*smoothstep(-26.,-3.,S.y);
  y+=wk.r*smoothstep(3.,1.,cell);
  if(cell<.9&&n>0.){vec2 sl=vec2(0.);float lh=0.,cr=0.;lagoon(p,cell*2.,sl,lh,cr);y+=lh*n*.18;}
  P=vec3(at.x,y+uTide-r*r/12742000.,at.y);vQ=vec3(p.x,cell,p.y);vB=vec4(y,0.,0.,0.);gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
 frag:'#define FRAG\n'+COMMON+SWELL+/*glsl*/`varying vec3 P;varying vec3 vQ;varying vec4 vB;
// a layer of ripples that travels with the wind. what the picture is too coarse to show goes into v, the roughness
void sheet(vec2 p,float ang,float tile,float amp,float px,inout vec2 s,inout float v){
  float L=tile/7.,c=sqrt(9.81*L/6.28318),seen=1./(1.+pow(px/(L*.32),2.));if(seen>.03){vec2 q=turn(p,-ang);q.x-=c*uTime;vec2 t=(texture(tWaves,q/tile).rg*2.-1.)*amp;
#ifndef LITE
    vec2 r=turn(p,-ang-1.05);r.x-=c*1.12*uTime;vec2 t2=(texture(tWaves,r/(tile*1.27)+.37).rg*2.-1.)*amp*.62;t*=.80;s+=turn(t2,ang+1.05)*sqrt(seen);
#endif
    s+=turn(t,ang)*sqrt(seen);}
  v+=amp*amp*.38*(1.-seen);}
void main(){
  vec2 p=vQ.xz;GRAD(p)vec4 S=shape(p);vec3 rq=onReef(p);S.x=seabed(p,S.x);S.x-=uTide;vec4 K=kind(p);vec3 V=uCam-P;float dist=length(V);V/=dist;float e=K.x,still=S.w,o=openSea(p,e)*(1.-still);
  float bq,run,lvl=beach(p,S.y,still,bq,run)*smoothstep(-26.,-3.,S.y);if(S.x>lvl+.012)discard;
  vec2 fw=max(abs(dFdx(p)),abs(dFdy(p)));float px=max(fw.x,fw.y)*.6;
  // ---- the surface
  float wa=atan(uWdir.y,uWdir.x),cat=texture(tClouds,p/900.-uDrift*.0009).g,gust=texture(tClouds,turn(p,-wa)*vec2(1.,2.1)/330.-vec2(uTime*.017,0.)).g;
  {float hi=smoothstep(60.,420.,uCam.y),fd=smoothstep(500.,2600.,length(p-uCam.xz))*.75;float c2=textureLod(tClouds,turn(p,.83)/3130.+.37,0.).r,c3=textureLod(tClouds,turn(p,2.1)/7710.+.11,0.).b,q2=texture(tClouds,turn(p,-wa+.55)*vec2(1.,1.6)/1370.+.2).b;
   cat=mix(cat,c2*.55+c3*.45,max(hi*.75,fd));gust=mix(gust,mix(q2,.5,.45),max(hi*.80,fd));}
  float w=uWind*mix(.50,1.,o)*(1.-.93*still)*(.50+.42*cat+.52*gust)*mix(1.,.55,smoothstep(1.2,.2,-S.x)*(1.-o));
  // gusts, when they are to be seen (Settings): the same three waves that pull at the kite (stage.js, windAt), frayed at their edges. There the water is rougher and darker
  float puffs=0.;if(uGust.w>0.){float ga=dot(p,uWdir)/90.,gb=dot(p,vec2(uWdir.y,-uWdir.x))/140.;puffs=.50*sin(uGust.x-ga+gb*.7)+.32*sin(uGust.y-ga*1.7-gb)+.18*sin(uGust.z-ga*2.9+gb*1.9);puffs=uGust.w*(1.-smoothstep(25.,140.,uCam.y))*(1.-still)*smoothstep(.20,.78,puffs+(cat-.5)*.8+(gust-.5)*.9);w*=1.+.6*puffs;}
  if(o>.05&&e<150.&&e>-450.){float on_=dot(uWdir,-reefOut(p));w*=mix(1.,mix(.55,1.55,smoothstep(-.7,.7,on_)),o*smoothstep(-450.,-150.,e));}
  float amp=.011+.021*w;vec2 s=vec2(0.);float var=.0012+.0004*w;
#ifdef LITE
  sheet(p,wa+.42,5.9,amp*1.08,px,s,var);sheet(p,wa-.55,17.,amp*1.02,px,s,var);if(px>.35)sheet(p,wa+.2,71.,amp*.75*smoothstep(.35,1.,px),px,s,var);
#else
  sheet(p,wa+.12,5.3,amp*.85,px,s,var);sheet(p,wa-.38,13.7,amp*.80,px,s,var);sheet(p,wa+.45,41.,amp*.62,px,s,var);sheet(p,wa-.1,127.,amp*.40*mix(.3,1.,o),px,s,var);
#endif
  vec2 mv;vec3 sw=vec3(0.);if(o>.02){sw=swell(p,vQ.y,mv);s+=sw.yz*o;}
  // ---- behind the reef: what is left of the sea there. low, long-crested swells of 5 to 10 m that bend round the sandbanks and cross behind them
  float lag=(1.-o)*(1.-still)*smoothstep(.10,.55,-S.x)*smoothstep(10.,4.,-S.x)*smoothstep(15.,120.,e)*smoothstep(3.2,.9,px),crest=0.;
  if(lag>.02){vec2 d=normalize(uSwellD*.55+uWdir*.75+vec2(.001)),b=vec2(rawShape(p+vec2(7.,0.)).y-rawShape(p-vec2(7.,0.)).y,rawShape(p+vec2(0.,7.)).y-rawShape(p-vec2(0.,7.)).y);b/=max(length(b),.6);
    // broken up on purpose: each train wanders, comes in groups, and no crest is longer than some 30 m
    float m=textureLod(tClouds,p/520.,3.5).r*15.+textureLod(tClouds,p/150.,3.).g*5.5+textureLod(tClouds,p/37.,2.).b*2.6,by=smoothstep(-75.,-18.,S.y),pw=.35+.35*sat(uWind/8.)+sat(through_(uSwellH,0.,dot(uWdir,vec2(.96,.28))*sat(uWind/8.))/.55)*.8*(.45+.85*sets(p))*clamp(uPeriod/11.,.7,1.3);
    #define SOFT(dir,ph,L,a) {float q=ph,x=exp(2.2*(sin(q)-1.)),f=(a)/(1.+pow(px/((L)*.30),2.));s+=(dir)*cos(q)*x*2.2*f*lag*pw;crest+=(x-.29)*f*lag*pw;}
    vec2 al=turn(p,-atan(d.y,d.x)),al2=turn(p,-atan(d.y,d.x)-.62);float e1=smoothstep(.40,.72,texture(tClouds,al*vec2(1.9,.62)/88.-vec2(uTime*.012,0.)).g),e2=smoothstep(.40,.72,texture(tClouds,al2*vec2(1.8,.7)/57.-vec2(uTime*.015,0.)).b),e3=smoothstep(.36,.70,texture(tClouds,p/33.+uTime*.004).g);vec2 d3=turn(d,.62);
    SOFT(d,dot(d,p)*.760+m-uTime*2.05,8.3,.066*(1.-.75*by)*(.10+1.25*e1))SOFT(d3,dot(d3,p)*1.31-m*.8-uTime*2.95,4.8,.052*(.10+1.2*e2)*(1.-.6*by))
    // close to a beach they are short, lie along it and run in one after the other
    SOFT(b,S.y*1.75+m*.9-uTime*3.1,3.6,.072*by*(.12+1.2*e3))SOFT(b,S.y*1.02-m*.6-uTime*2.3,6.2,.045*by*(.1+1.1*e1))}
  float face_=0.,lw=(1.-o)*(1.-still)*smoothstep(.12,.55,-S.x)*smoothstep(2.4,.6,px),lcap=0.;if(lw>.02){vec2 sl=vec2(0.);float lh=0.;lagoon(p,px,sl,lh,lcap);s+=sl*lw;lcap*=lw;face_=clamp(dot(sl,uWdir)*3.,-.6,.8)*lw;}
  // rings round a rider who sits in the water, and under a kite that comes down to it
  float rf=0.;for(int i=0;i<2;i++){float st=uRip[i].z;if(st<.02)continue;vec2 d=p-uRip[i].xy;float r=length(d),R=i==0?5.5:9.;if(r>R||r<.01)continue;float fade=(1.-r/R)*(1.-r/R)*st,ph=r*(i==0?5.2:3.6)-uTime*(i==0?7.5:9.);
    s+=d/r*cos(ph)*fade*(i==0?.20:.30)/(1.+px);rf=max(rf,st*smoothstep(i==0?1.5:4.5,i==0?.35:.6,r)*(i==0?.55:.95));}
  float along=0.,hard=0.,u=.6,H=0.,sh=0.,far=smoothstep(3.,14.,px),crumb=0.;bool reefy=e>-195.&&e<520.;
  if(reefy){vec2 n=reefOut(p);breaker(p,e,n,along,hard,u,H,sh);H*=smoothstep(130.,60.,e);crumb=smoothstep(.15,.9,dot(uWdir,-n))*sat(uWind/9.);if(H>.01)s+=-n*H*mix(3.14159*sin(6.28318*u),rollSlope(u),sh)*slow(e)/TB*(1.-far)*.85*(1.-rq.z);
    if(crumb>.01){vec2 q=texture(tWaves,p/9.+uDrift*.02).rg*2.-1.;s+=q*crumb*H*.16*smoothstep(-60.,0.,e);}}
  float surf=0.,lip_=0.,col_run=0.;
  if(e>50.&&e<300.&&S.y<-4.){vec2 n=mix(reefOut(p),uReefAt.zw,rq.z);float gap=uReefS.y>0.?0.:rq.z,cl=dot(uWdir,n)*sat(uWind/8.),F_=onFlat(mix(e,rq.x,rq.z),dot(-uSwellD,n),gap,cl)*smoothstep(-4.,-30.,S.y)*gLee;
    if(F_>.02){float uo=fract((uTime-travel(e))/uPeriod+along*2.),ub=rq.z>.5?reefU(rq.x,rq.y):uo,du=.5/(${SITE.speed}.*uPeriod);
      s+=-n*clamp(F_*1.3*(bore(fract(ub-du))-bore(fract(ub+du))),-.5,.5)*(1.-far);
      float lc_=texture(tClouds,p/11.+uDrift*.001).b*.6+texture(tClouds,p/3.7).g*.55;
      surf=smoothstep(.07,.4,F_)*(1.-gap)*max(exp(-ub*5.),smoothstep(.95,1.,ub))*(.35+.9*smoothstep(.35,.85,lc_));
      col_run=F_;}}
  if(rq.z>0.&&rq.x<130.){vec3 r=reefSea(max(0.,reefDepth(rq.x-ledge(rq.y))+uTide));float ru=reefU(rq.x,rq.y),dh=(reefTall(reefU(rq.x+.5,rq.y),r.x,r.z)-reefTall(reefU(rq.x-.5,rq.y),r.x,r.z));
    s+=-uReefAt.zw*clamp(dh,-1.2,1.2)*(1.-far)*rq.z*smoothstep(130.,60.,rq.x);H=mix(H,r.x,rq.z);u=mix(u,ru,step(.5,rq.z));sh=mix(sh,r.z,rq.z);
    float messy=sat(-clean()),thrown=mix(7.,4.,sat(uReefS.y)),lacy=texture(tClouds,p/13.+uDrift*.001).b*.7+texture(tClouds,p/4.3-uTime*.012).g*.6;
    // white water: it bursts where the crest is, trails behind, and a skin of it lingers on the flat
    surf+=rq.z*r.y*smoothstep(130.,40.,rq.x)*(max(exp(-ru*thrown),smoothstep(.965-.05*messy,.995,ru))*(1.1+.3*messy)*(.55+.75*lacy)+.42*smoothstep(130.,10.,rq.x)*smoothstep(.45,.9,lacy));
    surf*=mix(1.,.22+.85*smoothstep(.35,.85,lacy),messy*(1.-smoothstep(.9,.99,ru)));
    surf*=smoothstep(0.,.45,rq.z+(texture(tClouds,p/57.).b-.5)*.9*(1.-rq.z));
    lip_=rq.z*r.z*smoothstep(.978,.997,ru)*(1.-r.y)*.55;}
  // the small waves of the beach
  float front=mix(-26.,1.5,bq),bd=S.y-front,bw=0.;if(S.y>-32.&&run>.001&&px<3.){
  vec2 gs=vec2(shape(p+vec2(6.,0.)).y-shape(p-vec2(6.,0.)).y,shape(p+vec2(0.,6.)).y-shape(p-vec2(0.,6.)).y);gs/=max(length(gs),.01);
  bw=run*smoothstep(0.,.18,bq)*smoothstep(1.,.86,bq);s+=gs*bw*(bd<0.?exp(bd*.55)*.55:-exp(-bd*1.5)*1.5)*(1.-smoothstep(.5,2.5,px));}
  // wakes
  float wf=0.;{vec2 q=(p-uWakeBox.xy)*uWakeBox.z;if(uWakeBox.z>0.&&q.x>.005&&q.y>.005&&q.x<.995&&q.y<.995){float t=1./512.;vec4 a=texture(tWake,q);s+=vec2(texture(tWake,q+vec2(t,0.)).r-texture(tWake,q-vec2(t,0.)).r,texture(tWake,q+vec2(0.,t)).r-texture(tWake,q-vec2(0.,t)).r)*1.25/(1.+px*.6);wf=a.b;}}
  vec3 N=normalize(vec3(-s.x,1.,-s.y));if(dot(N,V)<.02)N=normalize(N+V*(.03-dot(N,V)));float nv=max(dot(N,V),.02);
  // ---- down to the floor and back
  float shadow=cloudShade(p);vec3 sunC=uSunC*shadow;
  float dep=max(-S.x+vB.x*.7,.0),sunDown=sqrt(1.-(1.-uSun.y*uSun.y)/1.777);
  vec3 light=sunC*uSun.y*.96+uAmb;vec3 bent=refract(-V,normalize(vec3(-s.x*.7,1.,-s.y*.7)),.75);float down=max(-bent.y,.3),d2=dep,way=dep/down;vec3 fl=vec3(.04),floorLight=light;
  if(dep<32.){   // deeper than this the floor is lost in the blue
    vec2 q=p+bent.xz/down*min(dep,12.);d2=max(-seabed(q,shape(q).x)+uTide+vB.x*.7,0.);d2=mix(dep,d2,.75);q=p+bent.xz/down*min(d2,14.);way=d2/down;fl=mix(floorAt(q,dist,d2)*.93,fl,smoothstep(18.,30.,d2));
    // the outer reef is cut into ridges of coral and narrow channels of sand, running out to sea
    if(rq.z>0.&&uReefS.y>0.){float wig=texture(tClouds,q/70.).g*9.+texture(tClouds,q/23.).r*3.,c=abs(sin(onReef(q).y*.27+wig)),band=rq.z*smoothstep(-110.,-55.,rq.x)*smoothstep(55.,0.,rq.x);
      fl*=mix(vec3(1.),mix(vec3(.34,.40,.30)*(.7+.8*texture(tClouds,q/9.).b),vec3(.75,1.5,1.55),smoothstep(.30,.08,c)),band);}
    float cs=smoothstep(.02,.5,d2)*exp(-d2*.17)*sat(uSun.y*1.6)*exp(-dist/260.)*(1.-still)*smoothstep(.5,.95,shadow);
    if(cs>.02){vec2 wob=s*min(d2,3.)*.45;float ca=4.3,c1=texture(tLight,turn(q+wob*1.5,.3)/ca+vec2(uTime*.031,uTime*.019),d2*.35+.3).r,c2=texture(tLight,turn(q-wob*.9,-.7)/(ca*1.23)-vec2(uTime*.027,-uTime*.024),d2*.35+.3).g;
      floorLight=uAmb+sunC*uSun.y*mix(1.,.56+min(c1,c2)*7.5*.70,cs*.62);}
    float bed=exp(-dist/55.)*smoothstep(2.6,1.4,d2)*(1.-still);if(bed>.02)fl*=1.+(texture(tSand,turn(q,.4)/5.).b-.5)*.85*bed*(1.-smoothstep(.1,.5,K.w*smoothstep(.35,.5,K.y)));}
  vec3 kw=mix(vec3(.52,.092,.040),vec3(.0),still),deep=mix(vec3(.0012,.0125,.036),vec3(.0010,.030,.066),(1.-o)*.8);
  // clear as glass by the beach, turquoise a little out, towards blue-green where the lagoon deepens
  float out_=smoothstep(3.,75.,-S.y),lag_=(1.-o)*(1.-still),low=smoothstep(.15,1.7,dep);deep=mix(deep,vec3(.0003,.0075,.036),o*smoothstep(7.,22.,dep));kw*=mix(1.,mix(.30,1.40,max(out_,low*.8)),lag_);deep=mix(deep,vec3(.0004,.034,.075),lag_*out_*.6);
  vec3 T=exp(-kw*(way+d2/sunDown));fl*=1.+crest*3.2;vec3 body=fl*floorLight*T+deep*light*(1.-exp(-(kw+.05)*vec3(.55,1.,1.)*(way+d2)))*(1.-still);
  // who swims there, or grows: seen through the same ripples
  if(uUnder.z>.5){vec2 q=gl_FragCoord.xy*uUnder.xy,r=vec2(-V.z,V.x)/max(length(V.xz),.05);q+=vec2(dot(s,r),dot(s,-V.xz)*.6)*min(dep,2.5)*vec2(uUnder.x/uUnder.y,1.)*.13/max(dist,2.);vec4 u=texture(tUnder,q);body=body*(1.-u.a)+u.rgb;}
  body=mix(body,body*vec3(.56,.88,.76),still*.85);
  // the satellite's patchiness, taken further: darker blue-green hollows between pale bars of sand
  float patch_=textureLod(tClouds,p/140.,2.).g*.65+textureLod(tClouds,p/46.,1.5).r*.35;body*=mix(vec3(1.),mix(vec3(.76,.90,.98),vec3(1.07,1.02,.98),smoothstep(.34,.66,patch_)),lag_*smoothstep(8.,45.,-S.y));
  // ---- light on top
  float F=max(.02+.98*pow(1.-nv,5.)/(1.+ (var+.02)*9.),.09*uDusk);vec3 R=reflect(-V,N);R.y=abs(R.y)+.015+sqrt(var)*.35;R=normalize(R);vec3 up=.88*mix(airSea(R),mirror(P,normalize(vec3(R.x,R.y*1.15+.03,R.z))),.36);
  vec3 HH=normalize(V+uSun);float nh=max(dot(N,HH),.001),t2=(1.-nh*nh)/(nh*nh),a2=var*1.7+.0012,D=exp(-t2/a2)/(PI*a2*nh*nh*nh*nh),fh=.02+.98*pow(1.-max(dot(V,HH),0.),5.);
  // inside the reef the mirror takes the water's own colour: the faces of the wind waves would otherwise show the dark blue overhead as spots
  float lg_=(1.-o)*(1.-still);if(lg_>.01){vec3 low_=airSea(normalize(vec3(R.x,.05,R.z)));up=mix(up,mix(body*1.18,low_,.30+.25*uDusk),lg_*.90);}
  vec3 col=body*(1.-F)+up*F+sunC*min(D*fh/(4.*max(nv,.12)),26.)*.9;
  col*=1.-puffs*vec3(.34,.25,.18);
  col*=1.+face_*vec3(.22,.17,.14);
  // light through the thin top of a wave: strongest against the sun
  if(rq.z>0.){float fc=rq.z*sh*smoothstep(.87,.985,u),ft=rq.z*sh*smoothstep(.74,.87,u)*smoothstep(.93,.87,u);col=mix(col,vec3(.008,.115,.105)*light,fc*.8);col*=1.-.45*ft;}
  float back=.35+.9*pow(max(dot(-V,normalize(vec3(uSun.x,.12,uSun.z))),0.),3.),thin=smoothstep(.90,.995,u)*H*(1.-far)*sh*smoothstep(-34.,2.,e)*step(e,150.);
  col+=vec3(.015,.19,.155)*light*thin*.50*back+vec3(.006,.050,.052)*light*smoothstep(.5,2.0,sw.x)*o*back*.8;
  // ---- white water, worked out only where there may be some
  float fa=0.,edge=max(lvl-S.x,0.),cap=0.;
  if(o>.05){float crest=texture(tWaves,(turn(p,-wa)-vec2(uTime*3.6,0.))/71.,1.5).b;cap=o*smoothstep(.70,.98,crest+sw.x*.07+.028*(uWind-8.)+(cat-.55)*.4)*sat((uWind-4.5)*.25);}
  float ti=high01(),es=e-(ti-.5)*36.,zone=reefy?hard*mix(1.15,.78,ti)*smoothstep(-14.,10.,es)*smoothstep(150.,55.,es)*(1.-rq.z):0.;bool shore=S.y>-16.&&still<.9&&run>.001;
  lcap=smoothstep(.62,.93,lcap)*smoothstep(5.5,12.,uWind);
  if(surf>.02||lip_>.02||zone>.02||cap>.02||shore||wf>.02||lcap>.02||rf>.02){
    float n1=texture(tLight,p/8.5+uDrift*.0042).b,n2=texture(tLight,turn(p,1.)/29.-uTime*.008).b,lace=n1*.55+n2*.60,n3=texture(tClouds,turn(p,.4)/47.+uTime*.006).b,lc=lace*.62+n3*.38;
    float lip=smoothstep(.945-.055*crumb,.995-.02*crumb,u),frontF=mix(max(exp(-u*1.75),lip*.95),.42,smoothstep(1.5,7.,px)),foam=zone*(frontF*1.22*mix(1.,.80,smoothstep(20.,110.,es))+(.10+.16*crumb)*smoothstep(125.,20.,es));foam=min(foam,1.12)*(.80+.34*n2);
    fa=mix(sat(foam*.62),smoothstep(.98-foam*.95,1.62-foam*.80,lc+.12),1./(1.+px*.5));
    fa=max(fa,mix(sat(surf*.75),smoothstep(1.0-surf*.95,1.6-surf*.75,lc+.12),1./(1.+px*.35)));fa=max(fa,lip_);
    fa=max(fa,cap*mix(.05,smoothstep(.55,1.05,lc+.25*cap),1./(1.+px*2.5))*.7);
    // the beach: a line of foam rides in on each small wave, stays at the edge and breaks up as the water runs back
    if(shore){float fresh=1.-smoothstep(.0,.55,abs(bq-.36)),bf=bw/max(run,.001)*exp(-abs(bd)*.8)*smoothstep(-11.,-2.,S.y)*.85*(.35+.9*n2)+smoothstep(.055,.0,edge)*(.45+.5*fresh)+smoothstep(.16,.02,edge)*.35*fresh;bf*=(1.-still)*sat(run*9.);float ro=K.w*smoothstep(.35,.5,K.y);bf*=mix(1.,.30+.55*n2,sat(ro*1.6));
      fa=max(fa,mix(sat(bf*.45),smoothstep(1.05-bf*.8,1.5-bf*.6,lc+.18),1./(1.+px)));}
    if(lcap>.02){vec2 q=turn(p,-atan(uWdir.y,uWdir.x));float torn=texture(tLight,q*vec2(1.7,.55)/3.1-vec2(uTime*.35,0.)).b*.6+texture(tLight,q*vec2(1.3,.8)/1.3).b*.55;fa=max(fa,lcap*smoothstep(.60,.90,torn)*.60/(1.+px*.8));}fa=max(fa,rf*mix(.35,smoothstep(.55,1.0,lc+.3*rf),1./(1.+px)));
    fa=max(fa,mix(sat(wf*.5),smoothstep(1.02-wf*.9,1.55-wf*.75,lc+.15),1./(1.+px*.7))*step(.02,wf));fa=sat(fa);
    float puffy=.70+.38*(n3-.4)+.22*n1;vec3 white=whiteWater(uAmb*.85+sunC*(uSun.y*.55+.30*max(dot(N,uSun),0.)),-V.xz)*puffy;col=mix(col,white,fa*.95);}
  float alpha=max(smoothstep(.0,.13,lvl-S.x),fa);
  gl_FragColor=vec4(finishSea(haze(col,P)),alpha);}`};

// what is thrown up where a wave breaks: soft drops that rise with the crest, hang and drift down the wind
export const SPRAY={vert:COMMON+SWELL+/*glsl*/`attribute vec4 iP;varying vec2 vU;varying float vA;varying vec3 P;
void main(){vec2 p=iP.xy+modelMatrix[3].xz;vec4 K=kind(p);float along,hard,u,H,sh;vec2 n=reefOut(p);breaker(p,K.x,n,along,hard,u,H,sh);vec3 rq=onReef(p);H*=1.-rq.z;if(rq.z>0.){vec3 r=reefSea(max(0.,reefDepth(rq.x-ledge(rq.y))+uTide));if(r.y>.3&&rq.x<60.){H=r.x*rq.z*.62;u=reefU(rq.x,rq.y);}}float off=smoothstep(-.2,.8,dot(uWdir,n))*sat(uWind/8.);float t=u*TB-iP.z*.5,life=1.1+1.3*iP.w;
  vU=position.xy;float k=t/life;vA=(t>0.&&k<1.&&H>.45)?(1.-k)*smoothstep(0.,.08,k)*sat(H-.35)*(.38+.55*off):0.;float y=H*.75+(1.2+3.6*iP.w)*H*t*.8-3.1*t*t,size=(.45+.9*iP.z)*(1.+k*3.2)*(1.-.5*onReef(p).z);
  P=vec3(p.x,max(y,.1)+uTide,p.y)+vec3(uWdir.x,0.,uWdir.y)*uWind*(.35+.25*off)*t;if(vA<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec4 v=viewMatrix*vec4(P,1.);v.xy+=position.xy*size;gl_Position=projectionMatrix*v;}`,
 frag:'#define FRAG\n'+COMMON+/*glsl*/`varying vec2 vU;varying float vA;varying vec3 P;void main(){float r=length(vU);if(r>1.)discard;float n=texture(tClouds,vU*.21+P.xz*.013).b;float a=vA*smoothstep(1.,.15,r)*(.35+1.1*n);gl_FragColor=vec4(finish(haze(whiteWater((uAmb*.8+uSunC*.42)*cloudShade(P.xz),P.xz-uCam.xz),P)),sat(a));}`};

export const LAND={vert:COMMON+/*glsl*/`varying vec3 P;varying float vPl;
void main(){vec3 p=position+modelMatrix[3].xyz;float pl=kind(p.xz).z;float far=smoothstep(1500.,2100.,distance(p,uCam));vPl=pl;pl*=far;float c=textureLod(tCrowns,p.xz/104.,3.).r;p.y+=pl*(.55+.6*c);p.y=mix(p.y,min(p.y,-8.),smoothstep(0.,.5,channelAt(p.xz)));vec2 away=p.xz-uCam.xz;p.y-=dot(away,away)/12742000.;P=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
 frag:'#define FRAG\n'+COMMON+SWELL+/*glsl*/`varying vec3 P;varying float vPl;uniform vec4 uRun,uTown;uniform sampler2D tStones,tTown;
float line(float x,float w,float a){return 1.-smoothstep(w-a,w+a,abs(x));}
float bx(vec2 q,vec2 c,vec2 h){vec2 d=abs(q-c)-h;return length(max(d,0.))+min(max(d.x,d.y),0.);}
float su(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
// a 0 or a 2 of straight strokes, 5 m by 12 m
float dg(vec2 q,int k){float a=.12,h=max(line(abs(q.y)-5.5,.5,a)*step(abs(q.x),2.5),0.),v=line(abs(q.x)-2.,.5,a)*step(abs(q.y),6.);if(k==2){h=max(h,line(q.y,.5,a)*step(abs(q.x),2.5));v*=step(0.,q.x*q.y);}return max(h,v);}
void main(){
  vec2 p=P.xz;GRAD(p)vec4 S=shape(p);vec4 K=kind(p);vec3 V=uCam-P;float dist=length(V);V/=dist;vec2 fw=max(abs(dFdx(p)),abs(dFdy(p)));float px=max(max(fw.x,fw.y),.02);
  float h=S.x;vec2 g=vec2(shape(p+vec2(3.,0.)).x-shape(p-vec2(3.,0.)).x,shape(p+vec2(0.,3.)).x-shape(p-vec2(0.,3.)).x)/6.;
  vec3 a=floorAt(p,dist,smoothstep(-4.,-14.,S.y)*.2)*.93;
  float near=exp(-dist/30.),gr=texture(tGround,p/2.3).r;g+=vec2(gr-texture(tGround,(p+vec2(.03,0.))/2.3).r,gr-texture(tGround,(p+vec2(0.,.03))/2.3).r)*.8*near;
  // sand that the sea has just left is darker
  float bq_,rise_,lvl_=beach(p,S.y,S.w,bq_,rise_)*smoothstep(-26.,-3.,S.y),up_=h-uTide+.05*(texture(tClouds,p/23.).g-.5)+.02*(texture(tGround,p/5.).b-.5);
  float wet=smoothstep(.42,.17,up_)*(1.-S.w*.45),gloss=smoothstep(.20,.04,up_-max(lvl_,0.))*(1.-S.w);
  float rk=K.w*max(smoothstep(.35,.5,K.y),smoothstep(-7.,-2.,S.y)),pn=texture(tClouds,p/53.).g*.55+texture(tGround,p/13.).b*.45,stone=smoothstep(.0,.22,rk*1.45-pn)*smoothstep(44.,24.,S.y)*smoothstep(-20.,-12.,S.y)*(1.-S.w),stAo=1.;
  if(stone>.01){vec2 c=p/5.6;float o=max(.0024,px/5.6);vec3 q=texture(tStones,c).rgb;float hx=texture(tStones,c+vec2(o,0.)).r-texture(tStones,c-vec2(o,0.)).r,hz=texture(tStones,c+vec2(0.,o)).r-texture(tStones,c-vec2(0.,o)).r,fd=exp(-dist/75.);
    g+=vec2(hx,hz)/(2.*o*5.6)*.13*stone*fd;stAo=mix(1.,smoothstep(.02,.62,q.r)*.80+.20,stone*exp(-dist/170.));vec3 st=mix(vec3(.23,.20,.14),vec3(.47,.425,.33),q.g)*(.72+.5*q.b);st=mix(st,st*vec3(.78,.80,.84),step(.72,q.g));float lg=smoothstep(9.,1.,S.y)*smoothstep(.28,.56,texture(tGround,p/17.).b);st=mix(st,mix(vec3(.17,.125,.08),vec3(.32,.255,.165),q.b)*(.55+.7*q.r),lg*.85);st=mix(st,vec3(.30,.31,.20),smoothstep(.66,.9,texture(tGround,p/5.).b)*.45);a=mix(a,st,stone*.94);}
  // broken ground and litter where grass and roads are
  float lit=texture(tGround,p/11.).b;a*=1.+(lit-.5)*.35*smoothstep(.8,1.5,h)*(1.-smoothstep(.0,.4,K.z));
  // ---- the runway
  vec2 A=uRun.xy,B=uRun.zw,ax=normalize(B-A),r=p-(A+B)*.5;float al=dot(r,ax),ac=dot(r,vec2(-ax.y,ax.x)),hl=length(B-A)*.5,w=max(px,.05);
  float on=line(ac,15.,w)*line(al,hl,w);if(on>0.){float n=texture(tGround,p/7.).r,b=texture(tClouds,p/160.).g;vec3 t=vec3(.040,.041,.044)*(.8+.4*n)*(.85+.3*b);float end=hl-abs(al);
    float m=line(ac,.45,w)*step(fract(al/50.),.6)*step(60.,end);m=max(m,line(abs(ac)-14.,.45,w));m=max(m,step(6.,end)*step(end,36.)*line(fract(ac/3.6+.5)-.5,.25,w/3.6)*step(abs(ac),12.5)*step(1.8,abs(ac)));
    m=max(m,line(end-300.,22.,w)*line(abs(ac)-7.,2.2,w));m*=.72+.28*n;a=mix(a,mix(t,vec3(.56),m*min(1.,.9/w)),on);}
  // ---- Funadhoo's streets of pressed coral sand, the paved harbour front, the football pitch
  vec2 tu=(p-uTown.xy)*uTown.zw;float paved=0.;if(tu.x>0.&&tu.y>0.&&tu.x<1.&&tu.y<1.){vec3 t=(texture(tTown,tu).rgb*255.-128.)/8.;float e=max(px,.10),w1=texture(tClouds,p/19.).g,w2=texture(tGround,p/5.).b;
    float s=smoothstep(-e,e,t.r+(w1-.5)*.5),q=smoothstep(-e,e,t.g),f=smoothstep(-e,e,t.b);
    a*=1.+(w2-.5)*.4*(1.-s)*smoothstep(-14.,-4.,t.r);vec3 road=vec3(.285,.262,.215)*(.84+.22*w1+.22*(w2-.5));road*=1.-.14*smoothstep(.5,.0,abs(abs(t.r-2.)-.75))*smoothstep(3.,.4,px);road=mix(road,road*.80,smoothstep(.7,.0,t.r)*.6);
    a=mix(a,road,s);a=mix(a,vec3(.215,.21,.198)*(.85+.25*w1+.2*(w2-.5))*(1.-.26*(1.-smoothstep(.03,.25,px))*smoothstep(.05+px,.02,min(1.5-abs(fract(turn(p,-.17).x/3.)-.5)*3.,1.5-abs(fract(turn(p,-.17).y/3.)-.5)*3.))),q);if(f>0.){vec3 gr=mix(vec3(.075,.15,.035),vec3(.13,.20,.055),w1)*(.8+.4*w2)*(1.+.10*sign(sin((p.y+p.x*.17)*.55)));float ln=smoothstep(.12+e,.12,abs(t.b-2.5));a=mix(a,mix(gr,vec3(.55),ln*min(1.,.2/e)),f);}paved=max(max(s,q),f);}
  // the airport: taxiways, apron, the way to the fire station; on the land side two roads with a turning loop, and the car park
  if(abs(al+178.)<150.&&ac>10.&&ac<232.){vec2 q=vec2(al,ac);
    float t1=bx(q,vec2(-182.,72.),vec2(8.5,58.)),t2=bx(q,vec2(-108.,72.),vec2(8.5,58.)),t3=bx(q,vec2(-232.,82.),vec2(4.6,68.)),ap=bx(q,vec2(-124.,133.),vec2(72.,20.)),co=bx(q,vec2(-218.,142.),vec2(30.,8.)),d=su(su(su(su(ap,t1,9.),t2,9.),co,6.),t3,6.);
    float lp=al>-66.?abs(length(q-vec2(-66.,208.))-9.):1e3,r1=min(min(bx(q,vec2(-183.,199.),vec2(117.,3.7)),bx(q,vec2(-183.,217.),vec2(117.,3.7))),lp-3.7),pk=bx(q,vec2(-268.,208.),vec2(32.,13.)),d2=su(r1,pk,5.);
    float n=texture(tGround,p/7.).r,b=texture(tClouds,p/160.).g,b2=texture(tClouds,p/37.).g,s1=smoothstep(w,-w,d)*step(15.,ac),s2=smoothstep(w,-w,d2),fc=smoothstep(w,-w,bx(q,vec2(-144.,184.),vec2(9.,12.)));
    a=mix(a,vec3(.33,.325,.31)*(.8+.4*n),fc);
    vec3 t=vec3(.062,.063,.066)*(.8+.4*n)*(.80+.25*b+.22*b2);float m=max(line(al+182.,.3,w),line(al+108.,.3,w))*step(ac,126.);m=max(m,line(ac-126.,.3,w)*step(abs(al+145.),37.));a=mix(a,mix(t,vec3(.50,.36,.06),m*min(1.,.6/w)*.8),s1);
    t=vec3(.085,.085,.086)*(.8+.4*n)*(.85+.3*b2);m=max(line(ac-199.,.12,w),line(ac-217.,.12,w))*step(fract(al/9.),.4)*step(-232.,al);m=max(m,line(fract(al/2.7)-.5,.05,w/2.7)*step(abs(al+266.),24.)*step(abs(abs(ac-208.)-8.),2.6));a=mix(a,mix(t,vec3(.50),m*min(1.,.2/w)),s2*(1.-s1));paved=max(paved,max(s1,max(s2,fc)));}
  // 02 and 20 at the runway's ends, to be read by whoever lands there
  if(abs(ac)<7.&&abs(hl-abs(al)-52.)<9.){float side=sign(al);vec2 q=vec2(-ac*side,hl-abs(al)-52.);float n=max(dg(q-vec2(-3.6,0.),al<0.?0:2),dg(q-vec2(3.6,0.),al<0.?2:0));a=mix(a,vec3(.56),n*min(1.,.8/w));}
  // short grass: blades, tufts, greener and drier patches
  float tf=smoothstep(.05,.22,dot(lookAt(p)*1.6,vec3(-1.,2.,-1.)))*(1.-paved)*(1.-S.w)*(1.-stone)*(1.-on)*smoothstep(4.,12.,S.y)*(1.-smoothstep(.25,1.3,vPl));
  if(tf>.01){float b1=texture(tClouds,p/.9).g*.6+texture(tClouds,turn(p,1.1)/.37).b*.4,b2=texture(tClouds,turn(p,.9)/3.3).g,b3=texture(tClouds,p/9.).g,b4=texture(tClouds,turn(p,.6)/41.).g,b5=texture(tClouds,turn(p,1.3)/210.).b,f1=exp(-dist/38.),f2=exp(-dist/300.);
    vec3 q=a*mix(1.,.40+1.2*b1,.8*f1)*mix(1.,.55+.9*b2,.75*f2)*(.74+.52*b3)*(.74+.52*b4)*(.86+.28*b5);q=mix(q,q*vec3(1.28,1.08,.66),smoothstep(.45,.75,b3*.5+b4*.5)*.55);a=mix(a,q*vec3(.92,.96,.80),tf);
    g*=1.-tf;}
  // the sand itself: one seamless square, laid twice at two sizes so that it does not repeat to the eye
  float sandy=(1.-paved)*(1.-tf)*(1.-stone)*(1.-smoothstep(.25,1.3,vPl))*smoothstep(34.,14.,S.y)*(1.-S.w),rough=.9;
  if(sandy>.01){vec4 m1=texture(tSand,p/4.),m2=texture(tSand,turn(p,1.9)/13.7+.31);float fd=exp(-dist/90.);
    a*=1.+((m1.b-.5)*1.1*exp(-dist/55.)+(m2.b-.5)*.55*fd)*sandy;g+=((m1.rg*2.-1.)*.55+turn(m2.rg*2.-1.,-1.9)*.30)*sandy*fd*(1.-.6*gloss);rough=mix(.9,m1.a,sandy*fd);}
  a*=mix(vec3(1.),vec3(.66,.64,.60),wet*sandy);a*=mix(vec3(1.),vec3(.88,.87,.85),gloss*sandy);rough=mix(rough,.34,wet*sandy);rough=mix(rough,.12,gloss*sandy);
  vec3 N=normalize(vec3(-g.x*(1.-paved),1.,-g.y*(1.-paved)));float ao=stAo,sss=0.;
  // ---- plants, for now as one roof of crowns
  float pl=smoothstep(.25,1.3,vPl)*(1.-paved);
  if(pl>0.){vec2 c=p/104.;float o=max(.004,px/104.);vec3 k=texture(tCrowns,c).rgb;float hx=texture(tCrowns,c+vec2(o,0.)).r-texture(tCrowns,c-vec2(o,0.)).r,hz=texture(tCrowns,c+vec2(0.,o)).r-texture(tCrowns,c-vec2(0.,o)).r;
    float f1=texture(tCrowns,p/23.).b,f2=texture(tCrowns,turn(p,1.)/7.).b,fd=exp(-dist/220.);vec2 q=vec2(hx,hz)/(2.*o*104.)*min(vPl,6.)*.75;
    N=mix(N,normalize(vec3(-q.x+(f1-.5)*.9*fd,1.,-q.y+(f2-.5)*.9*fd)),pl);
    vec3 v=lookAt(p)*vec3(1.35,1.42,1.15);v=mix(v,vec3(.050,.092,.026),.45);v*=mix(vec3(.72,.80,.78),vec3(1.45,1.28,.82),k.g);v*=.62+.55*f1*fd+.28*(1.-fd)+.35*f2*fd;v*=vec3(.66,.62,.68);   // the same deep olive as the plants standing on it
    ao=mix(1.,smoothstep(-.05,.62,k.r)*.88+.12,pl);a=mix(a,v,pl);sss=pl;}
  pl*=1.-stone*.85*(1.-smoothstep(1500.,2100.,dist));float roof=smoothstep(1500.,2100.,dist);if(pl>0.){vec3 v2=mix(mix(vec3(.20,.175,.12),vec3(.36,.33,.26),smoothstep(.35,.8,texture(tGround,p/23.).b)),vec3(.10,.13,.05),smoothstep(.60,.85,texture(tClouds,p/31.).g)*.8)*(.55+.9*texture(tCrowns,p/9.).b)*(.8+.4*gr);v2=mix(v2,a,smoothstep(26.,10.,S.y)*.75);a=mix(a,v2,pl*(1.-roof));N=normalize(mix(N,vec3(0.,1.,0.),pl*(1.-roof)));ao=mix(ao,.92,pl*(1.-roof));sss*=roof;}
  float nl=max(dot(N,uSun),0.)*cloudShade(p);nl=mix(nl,nl*.8+.12*uSun.y,sss);
  vec3 col=a*(uSunC*nl*mix(1.,ao,.75)+uAmb*(.55+.45*N.y)*ao+uSunC*uSun.y*.05);
  col+=a*sss*uSunC*pow(max(dot(-V,uSun),0.),4.)*.5*ao;
  // a low sun and the glowing sky round it colour whatever is pale: white sand turns to peach and orange
  col+=a*uDusk*vec3(.98,.47,.15)*(1.-pl)*ao;
  // wet sand mirrors the sun and a little of the sky
  if(sandy>.01){float shine_=1.-rough,nh=max(dot(N,normalize(V+uSun)),0.),fr=.02+.98*pow(1.-max(dot(N,V),0.),5.);vec3 R=reflect(-V,N);R.y=abs(R.y);
    col+=sandy*(uSunC*cloudShade(p)*pow(nh,mix(6.,140.,shine_*shine_))*shine_*shine_*.35+airSea(R)*fr*smoothstep(.4,.95,shine_)*.8);}
  gl_FragColor=vec4(finish(haze(col,P)),1.);}`};

// ---------- plants
const LEAF=/*glsl*/`
vec3 leafLight(vec3 a,vec3 N,vec3 V,float ao,float thin,float shade){
  float d=dot(N,uSun),front=max(d,0.),wrap=sat(d*.6+.4);vec3 s=uSunC*shade;
  vec3 c=a*(s*mix(front,wrap*.8,thin*.55)*mix(1.,ao,.75)+uAmb*(.55+.45*N.y)*ao*1.05);
  c+=a*vec3(1.15,1.25,.45)*s*thin*(.16*max(-d,0.)+.42*pow(max(dot(-V,uSun),0.),5.))*ao;
  c+=a*uDusk*vec3(1.05,.50,.08)*sat(d*.7+.45)*ao*ao;return c;}
vec2 windAt(vec2 p){float t=uTime;return uWdir*uWind*(.010+.012*sin(t*1.3+p.x*.05+p.y*.03)+.007*sin(t*2.9+p.x*.21-p.y*.13))+vec2(-uWdir.y,uWdir.x)*uWind*.005*sin(t*1.9+p.y*.11);}
float hash(float a){return fract(sin(a*91.7+3.1)*4375.5);}
// each plant its own green: darker or lighter by the satellite, and a little to the yellow or the blue by chance
uniform vec4 uTint[7];
vec3 tintOf(float t,float k,float turnBy){vec4 q=uTint[int(k+.5)];float h=(hash(turnBy+k)-.5)*q.a,d=hash(turnBy*1.7+k*3.),l=1.+.55*(hash(turnBy*3.1+t)-.5)*q.a;vec3 c=mix(vec3(.56,.60,.60),vec3(.96,.89,.76),t)*(1.+vec3(.34,.05,-.30)*h)*l*q.rgb*vec3(.64,.58,.64);return mix(c,c*vec3(1.25,1.02,.66),step(.96,d)*.7);}
// each its own lean; palms the most
vec2 leanOf(float turnBy,float k,float t){float a=hash(turnBy*2.3+t)*6.283,m=hash(turnBy+t*7.)*(k<1.5?.15:k<2.5?.07:.10);return vec2(cos(a),sin(a))*m;}
`;
const SPUN='vec3 spin(vec3 v,float a){float s=sin(a),c=cos(a);return vec3(c*v.x-s*v.z,v.y,s*v.x+c*v.z);}';
export const TREE={vert:COMMON+LEAF+SPUN+/*glsl*/`attribute vec4 aK,iP,iQ;varying vec3 P,vN,vT;varying vec2 vU;varying vec2 vS;
void main(){vec3 q=spin(position*iP.w,iQ.x),n=spin(normal,iQ.x);vec3 b=iP.xyz;vec2 w=windAt(b.xz);float h=max(q.y,0.);q.xz+=leanOf(iQ.x,iQ.z,iQ.y)*h;q.xz+=w*aK.y*(h*.55+h*h*.02);
  q+=n*aK.z*.05*sin(uTime*(5.+3.*iQ.y)+position.x*3.+position.z*4.+position.y)*min(uWind*.13,1.5);q.y-=aK.z*length(w)*.8;
  P=b+q;vN=n;vU=uv;vT=tintOf(iQ.y,iQ.z,iQ.x);vS=vec2(aK.x,aK.w);gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
 frag:'#define FRAG\n'+COMMON+LEAF+/*glsl*/`uniform sampler2D tLeaf;varying vec3 P,vN,vT;varying vec2 vU;varying vec2 vS;
void main(){vec4 t=texture(tLeaf,vU,-.9);float a=sat((t.a-.50)/max(fwidth(t.a),.0001)+.5);if(a<.02)discard;vec3 V=normalize(uCam-P),N=normalize(vN);if(vS.y>.9&&dot(N,V)<0.)N=mix(N,-N,.65);N=normalize(N);
  vec3 c=leafLight(t.rgb*(vS.y>.05?vT:vec3(1.)),N,V,vS.x,vS.y,cloudShade(P.xz));float g=pow(max(dot(N,normalize(V+uSun)),0.),22.)*step(.05,vS.y);c+=uSunC*g*.05*vS.x;gl_FragColor=vec4(finish(haze(c,P)),a);}`};
export const SHOT={vert:/*glsl*/`attribute vec4 aK;varying vec3 vN;varying vec2 vU;varying vec2 vS;void main(){vN=normal;vU=uv;vS=aK.xw;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 frag:/*glsl*/`uniform sampler2D tLeaf;uniform float uMode;varying vec3 vN;varying vec2 vU;varying vec2 vS;void main(){bool f=vU.x<.5&&vU.y<.25;vec4 t=textureLod(tLeaf,vU,f?3.0:2.4);if(t.a<(f?.34:.42))discard;gl_FragColor=uMode<.5?vec4(sqrt(t.rgb),1.):vec4(normalize(vN)*.5*.98+.5,.25+.75*vS.x);}`};
const BODIES=11,ROWS=BODIES*3+'.';   // as many as there are shapes in trees.js
const PLACE=/*glsl*/`uniform vec2 uBall[${BODIES}];attribute vec4 iP,iQ;`;
export const FAR={vert:COMMON+LEAF+PLACE+/*glsl*/`uniform float uEnd[7];varying vec2 vU,vLo;varying vec3 P,vT;varying vec2 vR;varying float vFade;
void main(){int k=int(iQ.w+.5);vec2 b=uBall[k]*iP.w;vec3 c=iP.xyz+vec3(0.,b.x,0.),v=uCam-c;float D=length(v),dn=distance(iP.xyz,uNear.xyz),end=uEnd[int(iQ.z+.5)]*(1.+.3*iQ.y);
  if(dn<uNear.w||D>end){gl_Position=vec4(2.,2.,2.,1.);return;}
  v/=D;float el=asin(clamp(v.y,-1.,1.)),row=el>1.04?2.:el>.42?1.:0.,az=atan(v.z,v.x)-iQ.x,col=mod(floor(az/.785398+.5),8.);
  float ce=row>1.5?1.36:row>.5?.72:.12,ca=col*.785398+iQ.x;vec3 f=row>1.5?vec3(cos(ca)*cos(ce),sin(ce),sin(ca)*cos(ce)):v,rt=normalize(cross(vec3(0.,1.,0.),f)),up=cross(f,rt);
  float grow=1.;vec3 q=c+(rt*position.x+up*position.y)*b.y*grow;q.xz+=(windAt(iP.xz)*.55+leanOf(iQ.x,iQ.z,iQ.y))*max(q.y-iP.y,0.);P=q;
  vec2 cell=vec2(col,float(k)*3.+row);vU=(cell+(position.xy*.985*.5+.5))/vec2(8.,${ROWS});vT=tintOf(iQ.y,iQ.z,iQ.x);vR=vec2(sin(iQ.x),cos(iQ.x));vFade=smoothstep(end,end-160.,D);gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
 frag:'#define FRAG\n'+COMMON+LEAF+/*glsl*/`uniform sampler2D tShotA,tShotB;varying vec2 vU;varying vec3 P,vT;varying vec2 vR;varying float vFade;
void main(){vec4 t=texture(tShotA,vU);float lod=max(0.,log2(max(length(dFdx(vU)*vec2(textureSize(tShotA,0))),length(dFdy(vU)*vec2(textureSize(tShotA,0))))));float a=t.a*(1.+.24*lod);a=sat((a-.45)/max(fwidth(a),.12)+.5)*vFade;if(a<.03)discard;
  vec3 c=t.rgb/max(t.a,.01);c*=c;vec4 n=texture(tShotB,vU);n/=max(t.a,.01);vec3 N=normalize(n.rgb-.5);N=vec3(vR.y*N.x-vR.x*N.z,N.y,vR.x*N.x+vR.y*N.z);vec3 V=normalize(uCam-P);
  c=leafLight(c*vT,N,V,sat((n.a-.25)/.75),.75,cloudShade(P.xz));gl_FragColor=vec4(finish(haze(c,P)),a);}`};
// the shadow on the ground: the plant's own picture laid down away from the sun
export const SHADE={vert:COMMON+PLACE+/*glsl*/`uniform float uShade;varying vec2 vU;varying float vA;
void main(){int k=int(iQ.w+.5);vec2 b=uBall[k]*iP.w;float D=distance(iP.xyz,uCam);if(D>uShade){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec2 s=-normalize(uSun.xz);float len=min(length(uSun.xz)/max(uSun.y,.12),3.2),az=atan(-s.y,-s.x)-iQ.x,col=mod(floor(az/.785398+.5),8.);float y=b.x+position.y*b.y;
  float thick=b.y*.42*uSun.y;vec2 q=iP.xz+vec2(-s.y,s.x)*position.x*b.y+s*(y*len+position.y*thick);vec3 P=vec3(q.x,max(iP.y+.09,shape(q).x+.07),q.y);
  vU=(vec2(col,float(k)*3.)+(vec2(position.x,position.y)*.985*.5+.5))/vec2(8.,${ROWS});vA=smoothstep(uShade,uShade*.69,D);gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
 frag:/*glsl*/`precision highp float;uniform sampler2D tShotA;uniform vec3 uAmb,uSunC,uSun;uniform float uDusk;varying vec2 vU;varying float vA;void main(){float a=texture(tShotA,vU,-.5).a;if(a<.42)discard;
  // a shadow takes away only the sun's own light, and a low sun gives flat ground very little: the rest, the sky's, stays
  vec3 c=vec3(.53,.59,.68),low=uAmb/(uAmb+uSunC*max(uSun.y,0.)*.8+vec3(.42,.19,.05)*uDusk);c=mix(c,max(c,low),uDusk);gl_FragColor=vec4(mix(vec3(1.),c,vA),1.);}`};
// ---------- the water that remembers
export const WAKE={vert:'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
 frag:/*glsl*/`precision highp float;varying vec2 v;uniform sampler2D uOld;uniform vec2 uShift,uMid;float sat(float x){return clamp(x,0.,1.);}uniform vec4 uM[6],uD[6];
void main(){vec2 q=v+uShift;const float t=1./512.;vec4 a=q.x<0.||q.y<0.||q.x>1.||q.y>1.?vec4(0.):texture(uOld,q);
  float l=texture(uOld,q-vec2(t,0.)).r,r=texture(uOld,q+vec2(t,0.)).r,b=texture(uOld,q-vec2(0.,t)).r,c=texture(uOld,q+vec2(0.,t)).r,lap=l+r+b+c-4.*a.r;
  float h=a.r+(a.r-a.g)*.9955+.0128*lap;h*=.9994;vec2 p=uMid+(v-.5)*256.;float foam=a.b*.9968+ (texture(uOld,q+vec2(t,t)).b+texture(uOld,q-vec2(t,t)).b-2.*a.b)*.035;
  float flat_=0.;
  for(int i=0;i<6;i++){if(uD[i].x<=0.)continue;vec2 d=p-uM[i].xy,f=uM[i].zw;float al=dot(d,f),ac=dot(d,vec2(-f.y,f.x)),L=uD[i].x*.5,W=uD[i].y,k=uD[i].z,fk=min(uD[i].w/6.,2.2);
    // a board planes: it presses a trough into the water and throws a ridge up on each side. The water never stands above the board itself
    if(uD[i].x<3.){float on=sat(fk*1.4),tr=exp(-pow(al/1.0,4.)-pow(ac/.42,2.)),rg=exp(-pow((al+.75)/.8,2.)-pow((abs(ac)-.85)/.36,2.)),over=on*exp(-pow((al-.45)/1.15,4.)-pow(ac/.62,4.));h+=(rg*.0125-tr*.0100)*k;h=mix(h,min(h,-.035),over);flat_=max(flat_,on*exp(-pow((al-.45)/1.6,4.)-pow(ac/1.1,4.)));
      foam=max(foam,min(fk*(.52+.30*k),1.15)*exp(-pow((al+1.15)/.55,2.)-pow(ac/.60,2.)));continue;}
    float bow=exp(-pow((al-L*.62)/(W*.7),2.)-pow(ac/(W*.62),2.)),mid=exp(-pow(al/(L*.62),4.)-pow(ac/(W*.55),2.)),st=exp(-pow((al+L*.80)/(W*.8),2.)-pow(ac/(W*.7),2.));
    h+=(bow*.0170-mid*.0062-st*.0105)*k;foam=max(foam,min(fk*(.62+.30*k),1.25)*st);foam=max(foam,fk*.55*exp(-pow((al-L*.50+abs(ac)*1.1)/(.55),2.))*smoothstep(W*1.0,W*.5,abs(ac))*step(W*.32,abs(ac)));}
  float rim=smoothstep(0.,.06,min(min(v.x,v.y),min(1.-v.x,1.-v.y)));gl_FragColor=vec4(clamp(h,-1.,1.)*mix(.9,1.,rim),a.r*mix(.9,1.,rim),clamp(foam,0.,1.3)*mix(.97,1.,rim),flat_);}`};
export const BOAT={vert:COMMON+/*glsl*/`attribute vec3 aC;varying vec3 P,vN,vC;void main(){vC=aC;vN=mat3(modelMatrix)*normal;vec4 w=modelMatrix*vec4(position,1.);P=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
 frag:'#define FRAG\n'+COMMON+/*glsl*/`varying vec3 P,vN,vC;void main(){vec3 N=normalize(vN),V=normalize(uCam-P);if(dot(N,V)<0.)N=-N;float s=cloudShade(P.xz);vec3 c=vC*(uSunC*s*max(dot(N,uSun),0.)+uAmb*(.6+.4*N.y)+vec3(.02,.10,.11)*uSunC*max(-N.y*.5+.35,0.));c+=uSunC*s*pow(max(dot(N,normalize(V+uSun)),0.),60.)*.25+air(reflect(-V,N))*.05;gl_FragColor=vec4(finish(haze(c,P)),1.);}`};

// ---------- the town. aC.a: what the face is made of, and a number of its own behind the point
const TOWNLOOK=/*glsl*/`varying vec3 P,vN;varying vec4 vC;varying vec2 vU;`;
export const TOWN={vert:COMMON+TOWNLOOK+/*glsl*/`attribute vec4 aC;void main(){P=position+modelMatrix[3].xyz;vN=normal;vC=aC;vU=uv;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
 frag:'#define FRAG\n'+COMMON+TOWNLOOK+/*glsl*/`
float box(vec2 p,vec2 a,vec2 b,vec2 w){vec2 q=smoothstep(a-w,a+w,p)*smoothstep(b+w,b-w,p);return q.x*q.y;}
void main(){vec3 N=normalize(vN),V=uCam-P;float D=length(V);V/=D;if(dot(N,V)<0.)N=-N;float id=floor(vC.a+.001),sd=fract(vC.a);vec3 a=vC.rgb;vec2 w=max(fwidth(vU),vec2(.004));float gl=0.,far=max(w.x,w.y);
  float n1=texture(tClouds,(vU+sd*37.)/9.).g,n2=texture(tGround,(vU+sd*91.)/2.6).b;
  if(id==1.){ // walls: windows and a door, all in metres, the panes dark with the sky in them
    float st=floor(vU.y/3.05),x=vU.x/2.9,c=floor(x),fx=(fract(x)-.5)*2.9,fy=vU.y-st*3.05,h=fract(sin(c*12.7+st*5.3+sd*311.)*437.5);bool door=st<.5&&h>.78;vec2 q=vec2(fx,fy),wa=door?vec2(-.48,.0):vec2(-.62,.95),wb=door?vec2(.48,2.1):vec2(.62,2.15);
    float on=step(.16,h),fr=box(q,wa-.09,wb+.09,w)*on,pa=box(q,wa+.03,wb-.03,w)*on;a*=.90+.16*n1;a*=1.-.22*smoothstep(.55,.0,vU.y)*(.5+n2);a=mix(a,vec3(.46,.46,.45),fr);if(door)a=mix(a,mix(vec3(.20,.11,.06),vec3(.10,.20,.24),step(.9,h)),pa);else{pa*=1.-box(vec2(abs(q.x),q.y),vec2(-.03,0.),vec2(.03,3.),w);a=mix(a,vec3(.035,.05,.06),pa);gl=pa;}
    a*=1.-.35*smoothstep(.55,.0,3.05*ceil(vU.y/3.05+.001)-vU.y)*step(.6,1.);}
  else if(id==2.){ // tin roof: ribs down the slope, sheets, a paler ridge, streaks of rust and dust
    float rib=.5+.5*cos(vU.x*6.2832/.32),k=1.-smoothstep(.06,.20,w.x);a*=mix(.94,.78+.30*rib,k);float sh=h_(floor(vU.x/1.9)+sd*50.);a*=.90+.18*sh;float str=texture(tClouds,vec2(vU.x/2.3+sd*7.,vU.y/17.)).b;a=mix(a,a*vec3(.80,.66,.52),smoothstep(.55,.85,str)*.55*step(.35,sd));a*=.86+.26*n1;a=mix(a,vec3(.34,.34,.33),smoothstep(.17+w.y,.17,vU.y)*.6);gl=.10*(1.-smoothstep(.4,.9,n1));}
  else if(id==3.||id==5.){a*=.78+.34*n2+.16*(n1-.5);if(id==5.){vec2 g=abs(fract(vU/vec2(6.,4.8))-.5)*vec2(6.,4.8);float j=min(vU.x<0.?9.:3.-g.x,2.4-g.y);a*=1.-.30*smoothstep(.05+far,.0,j)*(1.-smoothstep(.05,.3,far));a*=.92+.16*texture(tClouds,P.xz/43.).g;}
    else a*=mix(1.,.55,smoothstep(1.0,.1,P.y-uTide)*step(P.y,1.6)*step(abs(N.y),.5));}
  float s=cloudShade(P.xz),nl=max(dot(N,uSun),0.);vec3 R=reflect(-V,N);
  // under eaves and near the ground it is darker; bright sand throws light up
  vec3 c=a*(uSunC*s*nl+uAmb*(.62+.38*N.y)+vec3(.30,.27,.21)*uSunC*uSun.y*max(.5-N.y*.5,0.)*.36*s);
  c+=(air(vec3(R.x,abs(R.y),R.z))*.55+uSunC*s*pow(max(dot(R,uSun),0.),90.)*2.)*gl*(.12+.88*pow(1.-max(dot(N,V),0.),4.));if(id==2.)c+=uSunC*s*pow(max(dot(N,normalize(V+uSun)),0.),34.)*.10;
  // lamps behind some panes when the sun is down
  if(id==1.&&gl>.0)c+=vec3(1.,.55,.20)*.55*gl*step(.45,h_(floor(vU.x/2.9)+floor(vU.y/3.05)*7.+sd*91.))*max(uNight,smoothstep(.10,.0,uSun.y));
  gl_FragColor=vec4(finish(haze(c,P)),1.);}`.replace('void main(){','float h_(float x){return fract(sin(x*91.7+3.1)*437.5);}\nvoid main(){')};
export const TOWNSHADE={vert:COMMON+/*glsl*/`attribute vec4 aC;varying float vA;void main(){float g=1.5;vec3 p=position+modelMatrix[3].xyz;float up=max(p.y-g,0.);p.xz-=uSun.xz/max(uSun.y,.16)*min(up,22.);p.y=g+.05;vA=smoothstep(900.,600.,distance(p,uCam));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
 frag:/*glsl*/`precision highp float;varying float vA;void main(){gl_FragColor=vec4(mix(vec3(1.),vec3(.47,.53,.63),vA),1.);}`};
export const MOORED={vert:COMMON+TOWNLOOK+/*glsl*/`attribute vec4 aC,iB;attribute float iT;void main(){float t=uTime,f=iT*6.28,ro=.028*sin(t*1.25+f)+.012*sin(t*2.3+f*3.),pi_=.012*sin(t*.95+f*2.),c=cos(iB.z),s=sin(iB.z);vec3 p=position*iB.w,n=normal;p.y+=p.x*ro+p.z*pi_+.05*sin(t*.8+f)+uTide;p.x-=p.y*ro;
  P=vec3(iB.x+c*p.x-s*p.z,p.y,iB.y+s*p.x+c*p.z)+modelMatrix[3].xyz;vN=vec3(c*n.x-s*n.z,n.y,s*n.x+c*n.z);vC=aC;float w=step(.6,min(aC.r,min(aC.g,aC.b)));vC.rgb*=mix(vec3(1.),iT<.62?vec3(1.):iT<.76?vec3(.72,.92,1.02):iT<.88?vec3(1.,.93,.70):vec3(.55,.80,.78),w);vU=uv;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`};

export const ROCK={vert:COMMON+SPUN+/*glsl*/`attribute vec4 iP,iQ;varying vec3 P,vN,vL;varying vec3 vI;
void main(){float t=iQ.y;vec3 sc=iP.w*vec3(1.,.75+.5*fract(t*7.3),.8+.45*fract(t*13.7));vec3 q=position*sc,n=normalize(normal/sc);float a=(fract(t*31.)-.5)*.35;q.xy=vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a));n.xy=vec2(n.x*cos(a)-n.y*sin(a),n.x*sin(a)+n.y*cos(a));
  vL=position*(2.+t);vN=spin(n,iQ.x);P=iP.xyz+spin(q,iQ.x);vI=vec3(iQ.z,t,q.y/iP.w);P.y-=30.*step(.3,channelAt(iP.xz));gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
 frag:'#define FRAG\n'+COMMON+/*glsl*/`varying vec3 P,vN,vL;varying vec3 vI;
void main(){vec3 N=normalize(vN),V=uCam-P;float D=length(V);V/=D;vec2 c=abs(N.y)>.6?P.xz:abs(N.x)>abs(N.z)?P.zy:P.xy;float sc=vI.x<.5?1.1:1.7,f=exp(-D/38.),o=.006;
  float a0=texture(tGround,c/sc).b,g=texture(tGround,c/sc*2.3).r,p1=texture(tClouds,c/2.9).b,big=texture(tClouds,P.xz/7.+vI.y).g;vec2 b=vec2(texture(tGround,c/sc+vec2(o,0.)).b-a0,texture(tGround,c/sc+vec2(0.,o)).b-a0);vec3 T=abs(N.y)>.6?vec3(1.,0.,0.):normalize(cross(vec3(0.,1.,0.),N)),B=cross(N,T);N=normalize(N-(T*b.x+B*b.y)*(vI.x<.5?1.6:4.5)*f);
  vec3 col;if(vI.x<.5||vI.x>2.5)col=mix(vec3(.17,.17,.165),vec3(.40,.395,.37),vI.y)*(.52+.62*g+.34*p1);
  if(vI.x>3.5)col=mix(vec3(.020,.020,.021),vec3(.062,.060,.057),vI.y*vI.y)*(.55+.55*g+.35*p1);
  else if(vI.x>.5&&vI.x<1.5){col=mix(mix(vec3(.165,.125,.080),vec3(.33,.275,.185),a0),vec3(.42,.39,.32),smoothstep(.45,.85,big)*smoothstep(.15,.6,P.y)*.75);float pit=smoothstep(.30,.62,texture(tClouds,c/1.15).b);col*=(.40+.72*pit)*(.72+.45*p1);col=mix(col,col*vec3(1.0,.90,.82),step(.72,vI.y)*.8);}
  else if(vI.x>.5&&vI.x<2.5)col=mix(vec3(.30,.255,.17),vec3(.60,.55,.44),vI.y)*(.70+.5*g);
  float wet=smoothstep(.34,.06,P.y-uTide+.10*(a0-.5)),weed=smoothstep(.20,-.25,P.y+.12*(a0-.5))*step(.5,vI.x);col=mix(col,vec3(.085,.095,.045)*(.6+.8*a0),weed*.7);col*=mix(vec3(1.),vec3(.50,.50,.47),wet);
  if(vI.x>.5&&vI.x<2.5)col*=vec3(.74,.72,.70);
  float ao=mix(.30,1.,smoothstep(-.12,.38,vI.z))*(.62+.5*a0),s=cloudShade(P.xz),nl=max(dot(N,uSun),0.);
  vec3 c2=col*(uSunC*s*nl+uAmb*(.6+.4*N.y)*ao+uSunC*uSun.y*vec3(.07,.065,.05)*ao);c2+=(uSunC*s*pow(max(dot(N,normalize(V+uSun)),0.),40.)*.35+air(reflect(-V,N))*.06)*wet;
  gl_FragColor=vec4(finish(haze(c2,P)),1.);}`};

// the lip that a hollow wave throws: a sheet from the crest over and down in front, only where the crest is just breaking
export const LIP={vert:COMMON+SWELL+/*glsl*/`varying vec2 vU;varying vec3 P,vN;varying float vA;
void main(){float sa=position.x*${SITE.half}.,v=position.y,k=position.z,L=${SITE.speed}.*uPeriod;
  float e=${SITE.speed}.*fract(uTime/uPeriod)*uPeriod+(k-2.)*L-wob(sa),d=max(0.,reefDepth(e-ledge(sa))+uTide),Hs=uSwellH*smoothstep(-.45,.6,dot(-uSwellD,uReefAt.zw))*clamp(sqrt(uPeriod/12.),.7,1.35)*1.35;
  vec3 r=reefSea(d);float hol=uReefS.y*(1.+.35*clean())*(1.-.6*uTide),lip=smoothstep(1.75*Hs+.01,1.3*Hs,d)*smoothstep(.55*Hs,1.0*Hs,d)*sat(hol-.25)*smoothstep(${SITE.half-90}.,${SITE.half-160}.,abs(sa))*smoothstep(130.,60.,abs(e));
  float H=r.x,R=H*.46*min(hol,1.9)*lip,phi=v*(1.2+1.9*lip),ev=e+H*r.z*(.5+.9*uReefS.y)-.5+R*sin(phi)*1.25,y=H*(1.-mix(.5,.22,r.z))-R*(1.-cos(phi))+.04;
  vec2 n=uReefAt.zw,t=vec2(-n.y,n.x),xz=uReefAt.xy-n*ev+t*sa;P=vec3(xz.x,y+uTide,xz.y);
  vN=normalize(vec3(n.x*sin(phi),cos(phi),n.y*sin(phi)));vU=vec2(sa,v);vA=sat(lip*1.6)*step(.45,H);
  gl_Position=vA<.02?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(P,1.);}`,
 frag:'#define FRAG\n'+COMMON+/*glsl*/`varying vec2 vU;varying vec3 P,vN;varying float vA;
void main(){vec3 V=normalize(uCam-P),N=normalize(vN);if(dot(N,V)<0.)N=-N;float nv=max(dot(N,V),.04),F=.02+.98*pow(1.-nv,5.),n=texture(tClouds,vec2(vU.x/11.,vU.y*.8-uTime*.9)).b,m=texture(tClouds,vec2(vU.x/3.1,vU.y*2.2-uTime*1.7)).g;
  vec3 light=uSunC*uSun.y*.96+uAmb,col=mix(vec3(.004,.055,.075),vec3(.03,.27,.24),smoothstep(.1,.8,vU.y))*light*(.8+.45*m)+air(reflect(-V,N))*min(F,.22);
  float white=smoothstep(.55,.85,vU.y+(n-.5)*.7+(m-.5)*.4);col=mix(col,whiteWater(uAmb*.85+uSunC*.5,-V.xz)*(.8+.3*m),white);
  gl_FragColor=vec4(finishSea(haze(col,P)),vA*mix(.93,.7,white*smoothstep(.85,1.,vU.y)));}`};
