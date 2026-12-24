// The shaders of the sea and of the ground. sea.js builds the mesh and the small pictures that these read.
// Conventions: p render-local x,z. A = p + uOrg, metres modulo 8192: patterns repeat a whole number of times in 8192 m, so nothing jumps when the origin moves.
// Everything that repeats is faded out by the size of a pixel on the water (fa), and what is lost of the waves' slopes comes back as roughness.
export const NW=8;   // displaced waves (sea.js: WAVES has the same number)

// ---------- long waves: the same sum in sea.js height(). uWv: k (rad/m) x,z, phase, height. uWa: |k|, crest sharpness, 0 wind sea 1 swell
export const WAVES=/*glsl*/`
uniform vec4 uWv[${NW}];uniform vec4 uWa[${NW}];uniform vec4 uGrp;   // uGrp: phases of the groups that waves travel in
const float K0=6.283185307/8192.;
float seaCalm(float sd){return smoothstep(0.,1.,sat((-sd-1.)/16.));}                 // waves die at the beach
float seaGrp(vec2 A){return 1.+.36*sin(dot(A,vec2(53.,29.)*K0)+uGrp.x+1.7*sin(dot(A,vec2(11.,-17.)*K0)))*sin(dot(A,vec2(-22.,61.)*K0)+uGrp.y+1.5*sin(dot(A,vec2(19.,7.)*K0)));}   // the inner sines bend the rows
// ex: how open the place is to wind sea (x) and swell (y). ddx, ddy: the pixel's sides on the water. sl: slope, lost: variance of slope smaller than the pixel
float seaWaves(vec2 A,float depth,float sd,vec2 ex,vec2 ddx,vec2 ddy,out vec2 sl,out float lost){
  float h=0.,g=mix(seaGrp(A),1.,smoothstep(12.,45.,sqrt(max(dot(ddx,ddx),dot(ddy,ddy))))),b=seaCalm(sd);sl=vec2(0.);lost=0.;
  for(int i=0;i<${NW};i++){vec4 w=uWv[i],q=uWa[i];float a=w.w*mix(ex.x*g,ex.y,q.z)*(1.-exp(-depth*q.x*1.3))*b;
    float ph=dot(w.xy,A)+w.z,c=cos(ph),s=sin(ph),x=dot(w.xy,ddx),y=dot(w.xy,ddy),f=exp(-.28*(x*x+y*y));
    h+=a*f*(c+q.y*(2.*c*c-1.));sl-=w.xy*(a*f*s*(1.+4.*q.y*c));lost+=.5*a*a*q.x*q.x*(1.-f*f);}
  return h;}
// Raalhugandu, the surf break of Male, and the rough south shore beside it. Seven satellite pictures and photographs from the air show where: the swell bends round the corner, stands up some 60 m off the sea wall and peels along it.
// d: metres off the shore. Each wave comes in along d, slower and closer to the next as it gets shallow, steepens in front, breaks (at another place along the shore each time) and runs on as white water.
uniform float uHb;       // 1 near Male: the places below are found by their position modulo 8192 m
float spotW(vec2 A){if(uHb<.5)return 0.;vec2 q=mod(A-vec2(-1165.,2125.)+4096.,8192.)-4096.,e=q/vec2(230.,185.),a=mod(A-vec2(-1960.,2575.)+4096.,8192.)-4096.,b=vec2(700.,-165.);a-=b*sat(dot(a,b)/dot(b,b));return max(smoothstep(1.,.72,length(e)),.8*smoothstep(105.,60.,length(a)));}
float spot(vec2 A,float sd,float w,out float fo,out float dh){fo=0.;dh=0.;float d=-sd;if(w<=0.||d<=0.||d>101.)return 0.;   // the chart counts metres up to 102 only
  
  vec2 q0=mod(A-vec2(-1165.,2125.)+4096.,8192.)-4096.;float al=(q0.y-q0.x)*.85;w*=smoothstep(101.,86.,d);d=max(d+8.*sin(al*.021+1.3)+4.*sin(al*.057+uTime*.021),.5);
  float ph=2.2*log(1.+d/26.)+uTime/9.5,n=floor(ph),lam=(26.+d)/2.2,x=(ph-n-.5)*lam,st=.62+.38*sin(n*2.4+sin(n*.7)*2.);
  float db=57.+20.*sin(al*.028+n*2.1),bk=smoothstep(db+6.,db-6.,d),H=(.75+1.25*sat(uSea.x*1.7))*st*w*(.22+.78*smoothstep(175.,db,d))*(.26+.74*exp(-max(db-d,0.)/15.))*smoothstep(0.,9.,-sd);
  float fw=mix(mix(6.5,2.1,smoothstep(db+45.,db,d)),3.,bk),bw=lam*.17,q=x<0.?fw:bw,e=exp(-x*x/(q*q));dh=-2.*x/(q*q)*H*e;
  fo=w*smoothstep(0.,6.,-sd)*(bk*(1.05*exp(-x*x/(x<0.?7.:20.))+.80*step(0.,x)*exp(-x/(.38*lam))+.16)+(1.-bk)*smoothstep(db+16.,db,d)*.8*exp(-(x+.3)*(x+.3)/1.6))*(.35+.65*st);
  return H*(e-.16);}
`;

// ---------- vertex shader. The mesh is a fan of rings in front of the camera: dense near it, reaching past the horizon
export const FAN_VS=/*glsl*/`
uniform vec4 uFan;uniform vec4 uFan2;   // heading, span, ring parameter at the rim, height scale ; ring parameter at the near edge, columns, rings, 0
uniform sampler2D uExp;uniform vec4 uExpW;varying vec3 vP;varying vec2 vE;
#ifdef BED
varying vec3 vB;
#endif
void main(){float an=uFan.x+(position.x-.5)*uFan.y,v=position.y,t=mix(uFan2.x,uFan.z,v*.74+.26*v*v*v*v),r=uFan.w*sinh(t);
  vec2 d=vec2(sin(an),-cos(an)),p=uCam.xz+d*r;float dr=uFan.w*cosh(t)*(uFan.z-uFan2.x)*(.74+1.04*v*v*v)/uFan2.z,da=r*uFan.y/uFan2.y;
  vE=texture(uExp,(p-uExpW.xy)*uExpW.z+.5).rg;
  float y=0.;
  if(r<9000.){Chart c=chart(p);vec2 A=p+uOrg,sl;float lost;
    if(c.sd>0.)y=landY(c.sd)+(textureLod(uNoise,A*(48./8192.),0.).b-.5)*.7*smoothstep(4.,18.,c.sd);
    else if(r<3000.){y=seaWaves(A,c.depth,c.sd,vE,d*dr,vec2(-d.y,d.x)*da,sl,lost);float sw=spotW(A),sf,sg;if(sw>0.)y+=spot(A,c.sd,sw,sf,sg)*smoothstep(2200.,900.,r);}
#ifdef BED
    float by=-min(-bedY(c.sd,c.depth),14.),h=min(y,uCam.y-.25);y=c.sd>0.?0.:h;vec3 S=vec3(p.x,y,p.y);
    // the same pixel, but as deep in the picture as the sea bed: so solid things in the water hide it, and it hides nothing of them
    vB=uCam+(S-uCam)*((uCam.y-by)/(uCam.y-y));
#endif
  }
#ifdef BED
  else vB=vec3(p.x,-14.,p.y);
#endif
  y-=r*r/12742000.;vP=vec3(p.x,y,p.y);
#ifdef BED
  gl_Position=projectionMatrix*viewMatrix*vec4(vB,1.);
#else
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
#endif
}`;

// ---------- what sea and bed share in the fragment shader
export const SEA=/*glsl*/`
varying vec3 vP;varying vec2 vE;
uniform sampler2DArray uRip;uniform vec4 uRc[3];uniform vec4 uRv;  // short waves: three tiling sheets, each slope x,z, slope squared, height. uRc: turn and scale, uRv: total variance of slope of each sheet, w what is shorter still
uniform sampler2DArray uDet;                                       // 0 foam, 1 bed, 2 canopy, 3 ground (tools/sea/bake.py)
uniform sampler2D uCau;                                            // caustics for three depths, mean 1
uniform vec4 uBedR;                                                // distances where the drawn bed gives way to the one in the surface shader ; z texel of uCau in metres, w its strength
uniform vec4 uGu;                                                  // how far gusts have drifted
#define WK (WABS+WSCA)
vec4 det(vec2 uv,int l){return texture(uDet,vec3(uv,float(l)));}
float sq(float x){return x*x;}
// edges in the 10 m picture get their ragged small shape back: where to read the chart
vec2 seaWarp(vec2 A,float fa){vec2 w=vec2(0.);if(fa<14.){w=(texture(uNoise,A*(136./8192.)).rb-.5)*9.;
#if TIER>0
  w+=(texture(uNoise,A.yx*(590./8192.)).rb-.5)*3.2;
#endif
  w*=1.-smoothstep(5.,14.,fa);}return w;}
// gusts: how rough the small waves are, .3 to 1.5. slicks where the wind is light
float gGate;   // how much more or less the sea breaks here than on the whole (seaGust leaves it here), mean 1
float seaGust(vec2 A,float fp){vec2 p=A-uGu.xy,q=A-uGu.zw;   // sheets of 2590 and 518 m, both turned against the world and each other
  float a=(texture(uNoise,vec2(3.*p.x+p.y,3.*p.y-p.x)/8192.).r-.5)*(1.-.80*smoothstep(8.,70.,fp)),b=(texture(uNoise,vec2(13.*q.x-9.*q.y,13.*q.y+9.*q.x)/8192.).r-.5)*(1.-smoothstep(12.,60.,fp));
  gGate=clamp(1.+3.4*a+2.2*b,.12,2.6);float g=.91+1.15*a+.75*b;a+=.5;b+=.5;float k=smoothstep(7.,2.5,uWind.z);return max(.28,g*mix(1.,smoothstep(.20,.64,a*.6+b*.4)*.46+.62,k));}
vec2 ripTap(int l,vec2 A,out float v,out float h){vec4 m=uRc[l];vec4 t=texture(uRip,vec3(vec2(m.x*A.x+m.y*A.y,-m.y*A.x+m.x*A.y),float(l)));
  v=max(0.,t.z-dot(t.xy,t.xy));h=t.w;return vec2(m.z*t.x-m.w*t.y,m.w*t.x+m.z*t.y);}
// the bed at one place. C: reflectance in the picture, d depth, path: length of the light's way over the way straight down and up. Gives what the water itself sends back (S) and what comes up from the bed (B), as reflectances:
// S+B seen from above has the picture's colour as its mean, however much detail is laid over it
const vec3 SANDW=vec3(.64,.60,.50),CORAL=vec3(.105,.100,.058);
// dredged harbours and the canal of Hulhumale: an even bed of sand and silt, no coral, whatever the 10 m picture hints at. from, to (metres modulo 8192) and half width
float harb(vec2 A){if(uHb<.5)return 0.;float m=0.;const vec4 H[8]=vec4[8](vec4(1070.,-3551.,2010.,-3265.),vec4(960.,-3520.,690.,-2300.),vec4(1430.,-5300.,1590.,-5165.),vec4(-2370.,1240.,-2190.,1270.),vec4(-2090.,1300.,-1350.,1520.),vec4(-2800.,1395.,-2770.,1405.),vec4(-3070.,2285.,-2950.,2400.),vec4(-2580.,2512.,-1650.,2502.));const float R[8]=float[8](27.,190.,88.,75.,55.,75.,90.,32.);
  for(int i=0;i<8;i++){vec2 q=mod(A-H[i].xy+4096.,8192.)-4096.,d=H[i].zw-H[i].xy;q-=d*sat(dot(q,d)/dot(d,d));m=max(m,sat((R[i]-length(q))/14.+.5));}return m;}
vec3 gBl=vec3(.03);   // the picture's colour averaged over some hundred metres (seaCol leaves it here)
void seaBed(vec2 A,vec3 C,float d,float path,float fa,out vec3 S,out vec3 B,out float cor){
  vec3 T=exp(-WK*2.1*d),Rw=DEEP*(1.-T),T2=exp(-WK*path*d);cor=0.;
  // how much of it is dark: against what sand looks like through that much water, and, further down where that is guesswork, against the water around
  float m=(C.g-Rw.g)/max(T.g,.06),s0=.31*exp(-.10*d),mb=max((gBl.g-Rw.g)/max(T.g,.06),.01),f0=sat((.80*s0-m)/(.52*s0)),fl=sat((.93*mb-m)/(.62*mb)),f=mix(f0,fl,smoothstep(2.5,7.,d));f=max(f,.03*smoothstep(.8,2.5,d));float hb=harb(A);f*=1.-.96*hb;fl*=1.-hb;
  vec3 co=mix(CORAL,vec3(.31,.275,.185),sat((f0-fl)*1.7)*.85);co=mix(co,SANDW*.5,.75*smoothstep(4.,12.,d));   // wide flats of middling brightness are rubble and weed, not coral heads in white sand
  vec3 cA=mix(SANDW,co,f),mA=cA;
  if(fa<9.&&T.g>.07){
    float l1=smoothstep(.35,4.,fa),l2=smoothstep(3.,9.,fa);
    vec2 u=A*(101./8192.)*mat2(.8,.6,-.6,.8);vec4 r=det(u,1);float c2=det(A.yx*(17./8192.),1).r;
    float f2=mix(sat(.5+(f-c2)/.62),f,l2);f2=mix(f2,f,.3)*(1.-hb);float n=1.-smoothstep(.12,.5,fa);vec4 q=vec4(.5);if(n>0.){q=det(A*(731./8192.),1);r.r=mix(r.r,sat(r.r+(q.g-.5)*.24),n);}cor=sat(.5+(f2-r.r)/mix(.13+.025*d,1.,l1))*sat(f2*30.);
    vec3 s=SANDW,c=co*mix(vec3(1.),vec3(1.28,1.06,1.05),smoothstep(.45,.75,c2))*mix(1.,.65+.7*r.g,1.-l1);
#if TIER>0
    // heads stand up: their sunny side is lighter, the other side darker with a little shade on the sand
    float rs=det(u+(uSun.xz/max(uSun.y,.35))*mat2(.8,.6,-.6,.8)*(.85*101./8192.),1).r;c*=clamp(1.+(1.-l1)*mix(2.,1.,n)*(rs-r.r),.5,1.7);s*=1.-.32*(1.-l1)*smoothstep(-.10,.14,f2-rs)*(1.-cor);
#endif
    if(n>0.){c*=mix(1.,.25+1.5*q.g*q.g*2.,n);
      float w=texture(uNoise,A*(61./8192.)).b;s*=1.+n*(.34*(q.b-.5)*smoothstep(.25,.6,w)+.10*(det(A.yx*(2731./8192.),3).b-.5));}
    s*=1.+.16*(texture(uNoise,A*(301./8192.)).r-.5)*(1.-smoothstep(1.5,9.,fa));
    cA=mix(mix(s,c,cor),mA,.7*sat((f0-fl)*1.4)*smoothstep(1.5,3.5,d));}   // even, dim water stays even
  vec3 q=clamp(C/(Rw+mA*T),vec3(.2),vec3(4.));S=DEEP*(1.-T2)*q;B=cA*T2*q;}
// the picture's own colour, a little sharper than the camera in space saw it
vec3 seaCol(vec2 p,float fa){vec3 C=chartCol(p);gBl=C;
#if TIER>0
  if(fa<10.&&chIn(0,p)>=1.){vec3 b=chLin(texture(uChC,vec3((p+uChO[0].xy)*uChW[0].w,0.),3.).rgb);gBl=b;C*=clamp(pow((C+.002)/(b+.002),vec3(.45*(1.-smoothstep(4.,10.,fa)))),.5,1.8);}
#endif
  return C;}
float refrY(float y){return sqrt(1.-(1.-y*y)/1.7956);}   // cosine of a ray's angle once it is in the water
`;

// ---------- the bed near the camera: drawn after solid things and before the surface, looked at through the moving surface
export const BED_FS=/*glsl*/`
varying vec3 vB;
void main(){vec3 D=normalize(vB-uCam);if(D.y>-.002)discard;vec2 p=uCam.xz-D.xz*(uCam.y/D.y),A=p+uOrg,sl;float lost,dist=uCam.y/-D.y;if(dist>uBedR.y)discard;
  vec2 dx=dFdx(p),dy=dFdy(p);float fp=max(length(dx),length(dy)),fa=sqrt(fp*sqrt(abs(dx.x*dy.y-dx.y*dy.x)+1e-9));
  vec2 wv=seaWarp(A,fa);Chart c=chart(p+wv);if(c.sd>.4)discard;float d=-bedY(c.sd,c.depth);if(d>13.)discard;
  float h=seaWaves(A,c.depth,c.sd,vE,dx,dy,sl,lost);{float sw=spotW(A),sf,sg;if(sw>0.)h+=spot(A,c.sd,sw,sf,sg);}p=uCam.xz+D.xz*((h-uCam.y)/D.y);A=p+uOrg;float g=seaGust(A,fp)*(.35+.65*vE.x),v,rh;
  sl+=ripTap(0,A,v,rh)*g;sl+=ripTap(1,A,v,rh)*g;
#if TIER>1
  if(fa<.05)sl+=ripTap(2,A,v,rh)*g*.8;
#endif
  vec3 N=normalize(vec3(-sl.x,1.,-sl.y)),r=refract(D,N,.746);if(r.y>-.2)r.y=-.2;
  vec2 b=p+r.xz/-r.y*d;Chart c2=chart(b+wv);d=max(.02,mix(d,-bedY(c2.sd,c2.depth),.6));b=p+r.xz/-r.y*d;
  float mu=refrY(max(uSun.y,.05)),path=1./-r.y+1./mu;vec2 bA=b+uOrg;vec3 S,B;float cor;seaBed(bA,seaCol(b+wv,fa),d,path,fa,S,B,cor);
  // light on the bed: what the waves above have gathered into bright lines
  vec2 ls=uSun.xz*.746/mu*d;vec3 q=texture(uCau,(mat2(uRc[1].x,-uRc[1].y,uRc[1].y,uRc[1].x)*(bA+ls))).rgb;float ca=d<1.8?mix(q.r,q.g,sat((d-.5)/1.3)):mix(q.g,q.b,sat((d-1.8)/4.));
  ca=mix(1.,ca,uBedR.w*smoothstep(.05,.5,d)*smoothstep(13.,5.,d));
  vec3 bp=vec3(b.x,-d,b.y);float cs=mix(cloudShadow(bp),1.,.28*smoothstep(.066,.132,uSun.y)),sh=shadowMap(bp,vec3(0.,1.,0.));vec3 E=uSunE*max(uSun.y,0.)/PI,a=ambient(vec3(0.,1.,0.));
  gl_FragColor=vec4(S*(E*cs*(.35+.65*sh)+a)+B*(E*cs*sh*ca+a),1.);}`;

// ---------- the surface, and the ground of the islands
export const SURF_FS=/*glsl*/`
uniform sampler2D uWak;uniform vec4 uWkW;      // wakes round the camera: slope x,z, foam, calm. window: xy middle, z 1/width, w 1 when there are any
uniform vec4 uFo;                              // whitecap share, streaks, swash time, swell period
#ifdef MOWN
uniform vec4 uMw[MOWN];uniform vec2 uMs[MOWN];   // mown strips: middle, direction | half length, half width
#endif
uniform vec4 uLd;                              // from where to where the ground under trees turns into the look of a closed canopy seen from afar
const vec3 FOAM=vec3(.86,.89,.90);
// lace: covers the share c of the area with the foam picture's pattern, at any distance
float lace(float c,float r,float w,float surf){if(surf<.015)w=max(min(w,2.*min(c,1.-c)),.05);return c<=0.?0.:sat(.5+(c-r)/w)*sat(c*25.);}   // on the open sea the soft edge never covers more than c; surf may, it is full of thin foam
// whitecaps: in each layer of cells one now and then: a crest that breaks for a second, then its foam is drawn out along the wind and dissolves.
// the layers are turned and sized so that they never fall into step (whole numbers, so that they close after 8192 m); few cells of each are in use, or the cells would show
float caps(vec2 A,float W,float fa){float s=0.;vec2 wd=uWind.xy,cr=vec2(-wd.y,wd.x);float P=min(W*42.,.5);
  for(int k=0;k<CAPS;k++){vec2 t=k==0?vec2(331.,127.):k==1?vec2(-97.,239.):vec2(149.,-101.);float c=8192./length(t);vec2 q=vec2(t.x*A.x+t.y*A.y,t.x*A.y-t.y*A.x)/8192.,id=floor(q),e0=fract(q)-.5;
    vec2 m=(id+.5)*c;t/=length(t);id=floor(mod(vec2(t.x*m.x-t.y*m.y,t.x*m.y+t.y*m.x),8192.));   // named by its place in the world
    vec3 r=hash32(id+float(k)*17.);float T=4.+5.*r.x,n=uTime/T+r.y*7.,a=fract(n)*T;r=hash32(id+mod(floor(n),97.)*7.13+float(k)*31.);if(r.x>P||a>7.5)continue;
    float qz=fract(r.x*331.),sz=.34+1.5*qz*qz*qz+min(W*9.,.5);sz*=c*.048;vec2 f=vec2(t.x*e0.x-t.y*e0.y,t.x*e0.y+t.y*e0.x)*c-(r.yz-.5)*max(c-6.*sz,c*.3);
    float go=min(a,1.3)*2.4-1.6,age=max(0.,a-1.1);vec2 u=vec2(dot(f,cr),dot(f,wd)-go);u.y+=.10*u.x*u.x/sz*(r.y+.1);u.x+=(r.z-.5)*u.y*.9;
    float L=(2.3-1.2*sat(age*.4))*sz+.10*age,B=u.y>0.?.30*sz:(.7+.9*min(a,1.3)+1.1*age)*sz,e=fa*fa*.16,L2=L*L+e,B2=B*B+e;vec2 w=smoothstep(.5,.42,abs(e0));
    s+=exp(-u.x*u.x/L2-u.y*u.y/B2)*sqrt(L*L*B*B/(L2*B2))*w.x*w.y*smoothstep(0.,.25,a)*exp(-age*.5)*1.15;}
  return s;}
vec3 rings(vec2 A,float r,float fa){vec2 s=vec2(0.);float v=0.;for(int k=0;k<2;k++){vec2 q=A*(k==0?2.:3.3)+float(k)*.37,id=mod(floor(q),4096.),f=fract(q)-.5;float T=.7+.3*hash12(id),n=uTime/T+hash12(id+9.1),a=fract(n);vec3 h=hash32(id+mod(floor(n),61.)*3.3);if(h.z>r*.9+.05)continue;
    f-=(h.xy-.5)*.4;float l=length(f)+1e-4,w=(l-a*.42)*42.;s+=f/l*cos(w)*exp(-w*w*.05)*(1.-a)*.5;}return vec3(s*(1.-smoothstep(.02,.09,fa)),v);}
// sand, soil and undergrowth; far away the tops of the trees. wet: how far up the last wave came
vec3 ground(Chart c,vec2 p,vec2 A,float fa,float dist,vec3 V,float wet,float edge){
  vec3 C=seaCol(p,fa);float n1=texture(uNoise,A*(80./8192.)).b,ts=det(A*(1024./8192.),3).b;vec4 rk=det(A*(97./8192.)*mat2(.8,.6,-.6,.8),1);
  // sand: nearly white, finer and darker where wet
  vec3 sand=vec3(.71,.665,.58)*(.90+.2*n1);float inl=smoothstep(14.,34.,c.sd);
#if TIER>0
  if(fa<.12){float w=1.-smoothstep(.03,.12,fa);vec4 g=det(A*(3300./8192.),3);sand*=1.+w*(.55*(ts-.5)+.8*(g.b-.5));}
#endif
  if(fa<.7){float rp=det(A*(1450./8192.)*mat2(.6,-.8,.8,.6),1).b;sand*=1.+.10*(rp-.5)*(1.-smoothstep(.1,.7,fa))*smoothstep(2.,5.,c.sd);}
  float wl=c.sd-wet-1.6-2.*(n1-.5);   // what the last high water left: weed, bits of coral
  if(abs(wl)<1.8&&fa<1.5){float b=det(A*(2300./8192.),3).g;sand*=mix(vec3(1.),vec3(.45,.38,.30),.8*exp(-wl*wl*3.)*smoothstep(.56,.40,b)*smoothstep(.3,.6,rk.g)*(1.-smoothstep(.3,1.5,fa)));}
  vec3 bare=mix(sand,mix(sand*.8,C*1.05,.8),inl);
  // how much is green: the picture says how much, the pattern says where
  float v=sat((c.veg-.10)/.62)*smoothstep(2.5,7.,c.sd),l1=smoothstep(.5,5.,fa),k=mix(sat(.5+(v-rk.r)/mix(.10,1.,l1))*sat(v*20.),v,l1*.6);
#ifdef MOWN
  // short grass round the runways of the islands
  {float m=0.;for(int i=0;i<MOWN;i++){vec2 q=p-uMw[i].xy;m=max(m,smoothstep(16.,0.,abs(dot(q,uMw[i].zw))-uMs[i].x)*smoothstep(16.,0.,abs(dot(q,vec2(-uMw[i].w,uMw[i].z)))-uMs[i].y));}
   if(m>0.){float t=det(A*(1900./8192.),3).r;vec3 gr=mix(vec3(.052,.072,.024),vec3(.120,.112,.056),sat(n1*.8+rk.g*.6-.22))*(.72+.56*mix(.5,t,1.-smoothstep(.1,.8,fa)));k*=1.-m;bare=mix(bare,gr,m*smoothstep(5.,13.,c.sd+3.*(n1-.5)));}}
#endif
  float far=smoothstep(uLd.x,uLd.y,dist);vec4 cr=det(A*(57./8192.),2);
  vec3 leaf=mix(vec3(.034,.058,.020),clamp(C,vec3(.015,.025,.008),vec3(.09,.10,.06)),.55);float hh=cr.r;
  vec3 crown=leaf*(.35+1.35*hh)*(.8+.4*n1);vec3 soil=mix(vec3(.115,.088,.055),leaf*1.25,.45+.4*rk.g)*(.40+.8*det(A*(2400./8192.),3).r);
  vec3 L=uSun;vec3 nn=vec3(0.,1.,0.);vec2 ns=(cr.gb-.5)*3.2;vec3 nc=normalize(vec3(ns.x,1.,ns.y));
  vec3 gn=mix(nn,nc,far*k);gn=normalize(gn);float dry=1.-smoothstep(-.6,1.2,wet+.5-c.sd);
  vec3 alb=mix(bare,mix(soil,crown,far),k);alb*=mix(vec3(.50,.47,.44),vec3(1.),dry);alb*=1.-.3*uWx.y;
  vec3 P=vec3(p.x,vP.y,p.y);float vis=dist<420.?sunVis(P,vec3(0.,1.,0.)):cloudShadow(P);float nl=sat(dot(gn,L));
  // a closed canopy shades itself: more so the lower the sun
  float ao=mix(1.,mix(1.,.30+.9*hh,.8),far*k);nl*=mix(1.,smoothstep(.05,.55,hh+.35*L.y),far*k*.8);
  vec3 o=alb*(uSunE*nl/PI*vis+ambient(gn)*ao);
  float shine=(1.-dry)*(1.-k);if(shine>.01){vec3 N=normalize(vec3((n1-.5)*.02,1.,(ts-.5)*.03));vec3 R=reflect(-V,N);float F=.02+.98*pow(1.-sat(dot(N,V)),5.);o=mix(o,envRefl(R,.12),F*shine*.6);
    vec3 H=normalize(V+L);o+=uSunE*vis*shine*F*.25*exp(-(1.-H.y*H.y)/(H.y*H.y)/.012)/(.012*4.);}
  return o;}

void main(){vec2 p=vP.xz,A=p+uOrg;vec3 D=vP-uCam;float dist=length(D);vec3 V=-D/dist;
  vec2 dx=dFdx(p),dy=dFdy(p);float fp=max(length(dx),length(dy)),fm=sqrt(abs(dx.x*dy.y-dx.y*dy.x)+1e-9),fa=sqrt(fp*fm);
  vec2 wv=seaWarp(A,fa);Chart c=chart(p+wv);vec2 ex=vE;
  // ---------- how far the last wavelet has run up the beach
  float hs=min(.9,uSea.x*(.25*ex.x+.75*ex.y)+.05),run=.5+2.6*hs;float an=0.,ru=0.,su=0.;
  if(abs(c.sd)<30.&&fp<30.){an=texture(uNoise,A*(70./8192.)).b*4.5+dot(A,vec2(37.,61.)*K0);float s=.5+.5*sin(uFo.z*.9+an);su=cos(uFo.z*.9+an);ru=run*(s*sqrt(s)-.15);}
  float aa=max(.05,fp*.75),land=smoothstep(-aa,aa,c.sd-ru);vec3 g=vec3(0.),col=vec3(0.);float alpha=1.;
  float up=smoothstep(-.5,.3,c.sd);   // above the shoreline a wave runs over sand, which the bed pass does not draw
  if(land>.002||up>0.)g=ground(c,p+wv,A,fa,dist,V,run,aa);
  if(land<.998){
    // ---------- waves, from the longest to the shortest; var: slopes too small to be seen one by one
    float d=max(.01,min(-bedY(min(c.sd,0.),c.depth),40.)),gu=seaGust(A,fp),v0,v1,v2=0.,h0,h1,h2,var;vec2 sl;
    float h=seaWaves(A,c.depth,c.sd,ex,dx,dy,sl,var),calm=(.30+.70*ex.x)*mix(.45,1.,seaCalm(c.sd));float sw=spotW(A),sf=0.;
    if(sw>0.){float dh,bh=spot(A,c.sd,sw,sf,dh);h+=bh;if(dh!=0.){vec2 q=p+wv,g=vec2(chart(q+vec2(3.,0.)).sd-chart(q-vec2(3.,0.)).sd,chart(q+vec2(0.,3.)).sd-chart(q-vec2(0.,3.)).sd)/6.;sl-=g*dh*smoothstep(8.,2.,fp);}}
    vec4 wk=vec4(0.);if(uWkW.w>.5){vec2 u=(p-uWkW.xy)*uWkW.z;float e=max(abs(u.x),abs(u.y));if(e<.5)wk=texture(uWak,u+.5)*smoothstep(.5,.44,e);}
    float gk=gu*calm*(1.-.75*clamp(wk.a,-1.6,1.));
    float g0=mix(1.,gu,.7)*calm,w0=smoothstep(9.,3.,fp),w1=smoothstep(2.4,.8,fp);v0=v1=0.;
    if(w0>0.)sl+=ripTap(0,A,v0,h0)*g0*w0;if(w1>0.)sl+=ripTap(1,A,v1,h1)*gk*w1;var+=mix(uRv.x,v0,w0)*g0*g0+mix(uRv.y,v1,w1)*gk*gk;
    if(fa<.2){sl+=ripTap(2,A,v2,h2)*gk;var+=v2*gk*gk;}else var+=uRv.z*gk*gk;var+=uRv.w*gk*gk+6e-6;
    sl+=wk.xy;if(uWx.x>.01){vec3 rr=rings(A,uWx.x,fa);sl+=rr.xy;var+=uWx.x*(.006+.012*smoothstep(.02,.09,fa));}
    // ---------- foam
    // the pattern of the foam: 20 m of it repeat near by, 83 m further out; where single patches can no longer be told apart on the open sea there is only brightness
    float fo=0.,lw=mix(.14,1.,smoothstep(.08,1.5,fa)),fl=smoothstep(.12,.5,fa),fs=c.surf>.015?4.:1.,ff=smoothstep(1.5*fs,4.*fs,fa);vec2 fu=A*(410./8192.)+sl*.06;vec4 lc=vec4(.5);
    float W=uFo.x*sq(ex.x)*gGate-1.2e-4;if(W>0.){float ft=smoothstep(2.,11.,fa);if(ft<1.)fo+=caps(A,W,fa)*(1.-ft);fo+=min(W*42.,.5)*(.0069+.0190*min(W*9.,.5))*float(CAPS)*.85*ft;}   // far away the same share of white as caps() gives on the mean
    if(uFo.y>.01){vec2 wd=uWind.xy;float sf=smoothstep(1.2,5.,fa),st=.156;if(sf<1.){vec4 ns=texture(uNoise,A*(23./8192.));st=mix(sat(1.-det(vec2(dot(A,wd)*.55,dot(A,vec2(-wd.y,wd.x))+(ns.r-.5)*26.)*(1./610.)-vec2(uTime*.004,0.),0).b*3.2+(ns.b-.5)*.6),st,sf);}fo+=uFo.y*ex.x*gGate*st*.22;}
    if(sw>0.){fo+=sf*(.75+.5*texture(uNoise,A*(61./8192.)-vec2(0.,uTime*.003)).g);}
    if(c.surf>.015&&sw<.99){ // surf on the outer reefs: bores that run from deep to shallow, in sets
      float gd=1.-texture(uChG,vec3((p+wv*2.+uChO[0].xy)*uChW[0].w,0.),3.2).g;vec4 n=texture(uNoise,A*(6./8192.)+vec2(0.,uTime*.0002)),m=texture(uNoise,A*(37./8192.)-vec2(uTime*.002,0.));
      float x=gd*3.4+.7*n.b+.10*m.r+dot(A,vec2(sin(uSea.z),-cos(uSea.z)))/310.,ph=uTime/uFo.w-x,fr=fract(ph),set=.5+.8*texture(uNoise,vec2(floor(ph)*.137,.3)+A*(4./8192.)).b;
      float s=sat(c.surf*1.6)*ex.y*(.5+1.1*sat(uSea.x)),br=smoothstep(0.,.035,fr)*(1.1*exp(-fr*9.)+.62*exp(-fr*2.3))*set;fo+=(1.-sw)*s*(br*1.15+.26*smoothstep(.42,.75,m.r)*gd);}
    float shd=c.sd-ru;if(shd>-26.&&fp<12.){ // the edge of the sea on a beach
      float th=.22+.5*hs;fo+=exp(-sq((shd+th*.6)/th))*(.62+.4*max(0.,-su)+hs*.4);                                         // the line in front
      fo+=sat(1.+shd/(1.2+3.*hs))*step(shd,0.)*(.16+.5*hs)*(su<0.?1.:.6);                                                // what it leaves behind
      float w=fract(shd/(3.6+4.*hs)-uFo.z*.115+an*.35);fo+=sat(hs*2.2-.08)*exp(-w*7.)*sat((shd+17.*sat(hs*1.6))/6.)*sat(-shd*.7)*.95*smoothstep(.25,.6,texture(uNoise,A*(150./8192.)+uFo.z*.01).b);} // small rollers
    fo=min(fo,.95)+wk.b;fo=min(fo,1.35);if(fo+wk.a>.002){lc=fl<1.?det(fu,0):vec4(.5);if(fl>0.&&ff<1.)lc=mix(lc,det(vec2(5.*A.x+3.*A.y,5.*A.y-3.*A.x)*(17./8192.),0),fl);
#if TIER>0
    if(fa<.12){float r2=det(A.yx*(1390./8192.),0).r;lc.r=mix(lc.r,lc.r*.62+r2*.38,1.-smoothstep(.04,.12,fa));}
#endif
    }
    if(sw>0.)var+=sw*.012;float fc=mix(lace(fo,lc.r,lw,c.surf),fo,ff),th=mix(sat((fo-lc.r)*1.2),.45,max(ff,sat(lw*1.6-.9)));fc*=.55+.45*smoothstep(0.,.35,th);   // thin foam is a veil, thick foam hides the water
    // ---------- the mean visible slope leans towards the eye when looking along the water
    float sg=sqrt(var),ct=length(V.xz)/max(V.y,.01),lean=var*ct/(1.+1.15*sg*ct);vec2 vh=V.xz/max(length(V.xz),1e-4);vec2 se=sl+(-vh)*lean;
    vec3 N=normalize(vec3(-se.x,1.,-se.y));float nv=max(dot(N,V),.004);
    float F=.02+.98*pow(1.-nv,5.*exp(-2.69*sg))/(1.+22.7*sg*sqrt(sg));vec3 R=reflect(-V,N);R.y=abs(R.y);
    // a rough sea mirrors a wide piece of sky, and more of its high blue part than a flat one would: clouds melt into it. day: 0 while the sun is lower than 3.8 degrees (the evening is left as it is), 1 above 7.6
    float day=smoothstep(.066,.132,uSun.y),ro=sqrt(min(1.,sg*1.41));vec3 Rd=normalize(R+vec3(0.,.28*day,0.));
    vec3 sky=envRefl(Rd,mix(ro,max(ro,.58),day));
    if(day>0.){vec2 su=skyUV(normalize(Rd+vec3(0.,.12,0.)))*vec2(127./128.,63.5/128.)+vec2(.5/128.,.5+.25/128.);vec3 clear=textureLod(uSkyT,su,0.).rgb;sky=mix(sky,clear,.80*day);}
#if TIER>0
    vec4 mi=mirrorAt(vec3(p.x,min(vP.y,.2),p.y),clamp(sl*vec2(.10,.10)+vec2(0.,length(sl)*.05),-.08,.08));sky=mix(sky,mi.rgb,mi.a*(1.-.7*sw));
#endif
    // ---------- the sun: share of facets that throw it into the eye
    vec3 P=vec3(p.x,max(vP.y,0.)+.02,p.y);float cs=cloudShadow(P),sh=dist<420.?shadowMap(P,vec3(0.,1.,0.)):1.;vec3 L=uSun,H=normalize(V+L);float spec=0.;
    if(L.y>.0){float su2=var*1.25+7e-6,sc2=var*.80+7e-6;vec2 q=-H.xz/H.y-sl;float a=dot(q,uWind.xy),b=dot(q,vec2(-uWind.y,uWind.x));float pd=exp(-.5*(a*a/su2+b*b/sc2))/(6.2832*sqrt(su2*sc2));
      float Fs=.02+.98*pow(1.-sat(dot(V,H)),5.);spec=Fs*pd/(4.*max(nv,.6*sg+.02)*sq(sq(H.y)));
#if TIER>0
      // near enough, a few facets are all there is in a pixel: some flash, most do not
      float cell=exp2(ceil(log2(max(fa,.02)*1.5))),N0=fa*fa*900.;float gl=1.-smoothstep(40.,4000.,N0);if(gl>0.&&spec>.0002){vec2 ci=mod(floor(A/cell),8192.);float r=hash12(ci+floor(uTime*9.+hash12(ci)*9.)*.731);spec*=mix(1.,-log(max(r,1e-3))*mix(1.,-log(max(fract(r*177.),1e-2)),.5),gl*.8);}
#endif
    }
    // ---------- light from under the surface
    float mu=refrY(max(L.y,.05)),mv=refrY(max(V.y,.02)),path=1./mv+1./mu,k=smoothstep(uBedR.x,uBedR.y,dist);if(d>12.)k=1.;else k=max(k,smoothstep(9.,12.,d));
    vec3 E=uSunE*max(L.y,0.)/PI,am=ambient(vec3(0.,1.,0.)),low=vec3(0.);
    if(k>0.){vec2 off=-V.xz*.746/mv*min(d,12.)*(1.-smoothstep(4.,14.,fa));vec2 q=p+wv+off;vec3 C=seaCol(q,fa),S,B;float cor;if(fa<12.&&d<24.){seaBed(A+off-sl*d*.25,C,d,path,fa,S,B,cor);C=mix(S+B,C,max(smoothstep(14.,23.,d),smoothstep(7.,12.,fa)));}/* deeper down and further off only the picture counts, without an edge */low=C*(E*mix(cs,.28+.72*cs,day)*mix(.45,1.,sh)+am)*(1.+.5*day*smoothstep(9.,18.,d));   // light also comes sideways, from the sunny water around a cloud's shade
      // light through the crests when the sun stands behind them
      low+=vec3(.010,.050,.045)*uSunE*cs*sat(h*1.2+.2)*pow(sat(-dot(V.xz,normalize(L.xz+1e-4))),3.)*ex.x*.12*(1.-V.y);
      if(sw>0.)low+=vec3(.012,.085,.075)*(uSunE*max(L.y,0.)*cs*sh*.16+am*.35)*sw*smoothstep(.15,1.5,h);}   // a wave that stands up is thin: it shines green
    // white water glows blue-green from the air beaten into it
    vec3 Ef=E*cs*sh+am;float ao=sat(wk.a*(.16+.42*(1.-lc.r))+max(0.,fo-.3)*.3)*(1.-fc),ua=1.-(1.-ao)*(1.-k)*(1.-up);vec3 und=mix(mix(low*k,g,up),vec3(.075,.215,.235)*Ef,ao);
    float rl=0.;
#if TIER>1
    if(fc>.02&&fa<.4)rl=(det(fu+normalize(L.xz+1e-4)*.006,0).r-lc.r)*(1.-smoothstep(.15,.4,fa));   // higher or lower towards the sun
#endif
    vec3 fn=normalize(vec3(-sl.x*1.5,1.,-sl.y*1.5));vec3 fcol=FOAM*(.40+.42*th)*(1.+.9*(lc.g-.5))*(E*cs*sh*clamp(dot(fn,L)/max(L.y,.12)*(1.+2.2*rl),.25,1.8)+ambient(fn)*(.62+.38*th)*(1.+rl));F*=mix(.55,1.,smoothstep(0.,.10,d));   // a skin of water on sand mirrors less
    col=mix(und*(1.-F)+sky*F+uSunE*spec*cs*sh,fcol,fc);alpha=1.-(1.-F)*(1.-ua)*(1.-fc);
  }
  col=mix(col,g,land);alpha=mix(alpha,1.,land);
  gl_FragColor=vec4(haze(col,vP),alpha);}`;

// ---------- small pictures made anew for every frame
// one sheet of short waves: a sum of sines that fit into the tile, each running at the speed that water gives it
export const RIP_FS=n=>`varying vec2 vUv;uniform vec4 uA[${n}];uniform vec4 uB[${n}];
void main(){vec2 u=vUv*6.283185307,s=vec2(0.);float h=0.;for(int i=0;i<${n};i++){vec4 a=uA[i],b=uB[i];float p=dot(a.xy,u)+a.z,c=cos(p),q=sin(p);s-=b.xy*(q*(1.+1.1*c));h+=b.z*c;}gl_FragColor=vec4(s,dot(s,s),h);}`;
// caustics: a net of light rays, bent at the surface, drawn where it lands. brightness = how much the net has shrunk. three depths at once, one a colour
export const CAU_VS=`varying vec2 vO;varying vec3 vC;uniform sampler2DArray uRip;uniform vec4 uD;void main(){vec2 u=position.xy;int i=gl_InstanceID;vec2 s=textureLod(uRip,vec3(u,1.),uD.w).xy;float d=i==0?uD.x:i==1?uD.y:uD.z;vC=i==0?vec3(1.,0.,0.):i==1?vec3(0.,1.,0.):vec3(0.,0.,1.);vO=u;gl_Position=vec4((u+s*d)*2.-1.,0.,1.);}`;
export const CAU_FS=`varying vec2 vO;varying vec3 vC;uniform float uPx;void main(){vec2 a=dFdx(vO),b=dFdy(vO);gl_FragColor=vec4(vC*min(abs(a.x*b.y-a.y*b.x)*uPx,14.),1.);}`;
// how open each place is to the wind sea (r) and to the ocean's swell (g): looks upwind over the chart for land and reefs
export const EXP_FS=`varying vec2 vUv;uniform vec4 uW;uniform vec2 uSw;
float ob(vec2 p,float l){float a=chIn(1,p);int i=a>=1.?1:2;float g=textureLod(uChG,vec3((p+uChO[i].xy)*uChW[i].w,float(i)),i==1?l:max(0.,l-2.)).g;return chIn(2,p)>0.?1.-smoothstep(1.2,4.5,g*g*40.):0.;}
void main(){vec2 p=uW.xy+(vUv-.5)*uW.z;float o=1.,f=0.,s=70.,t=70.;for(int i=0;i<17;i++){float b=ob(p-uWind.xy*t,clamp(log2(s/60.),0.,5.));f+=s*o*(1.-b);o*=1.-b*.9;s*=1.27;t+=s;}
  float e=0.;for(int j=0;j<3;j++){float a=uSea.z+(float(j)-1.)*.42;vec2 d=vec2(sin(a),-cos(a));o=1.;s=160.;t=160.;for(int i=0;i<18;i++){float b=ob(p-d*t,clamp(log2(s/60.),0.,5.));o*=1.-b*.85;s*=1.24;t+=s;}e+=o/3.;}
  gl_FragColor=vec4(.17+.83*(1.-exp(-f/2600.)),.10+.90*e,0.,1.);}`;
