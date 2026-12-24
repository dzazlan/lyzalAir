// GLSL of the sky's own passes (sky.js runs them). Every pass gets DECL + NOISE + SKY + ATMO.lib in front.
// ---------- the air. lengths in km here
export const ATMO={lib:/*glsl*/`
uniform sampler2D uTrT,uMsT;uniform vec4 uAtm;uniform vec3 uE0;    // uAtm: extinction of haze at sea level 1/km, 1/scale height, share it absorbs
const float RG=6371.,RT=6451.;const vec3 BR=vec3(.005802,.013558,.0331),BO=vec3(.00065,.001881,.000085);
void medium(float h,out vec3 ray,out float mie,out vec3 ext){h=max(h,0.);float t=exp(-h/8.);ray=BR*t;float m=uAtm.x*exp(-h*uAtm.y)+.004*t;mie=m*(1.-uAtm.z);ext=ray+m+BO*max(0.,1.-abs(h-25.)/15.);}
float outer(float r,float mu){return -r*mu+sqrt(max(r*r*(mu*mu-1.)+RT*RT,0.));}
vec2 trUV(float h,float mu){float H=sqrt(RT*RT-RG*RG),r=RG+max(h,.0),rho=sqrt(max(r*r-RG*RG,0.)),d=outer(r,mu),a=RT-r,b=rho+H;return vec2((d-a)/(b-a),rho/H);}
vec3 sunAtt(float h,float mu){float dip=-sqrt(max(2.*h/RG,0.));vec2 u=trUV(h,max(mu,dip));return textureLod(uTrT,u*vec2(255./256.,63./64.)+vec2(.5/256.,.5/64.),0.).rgb*smoothstep(dip-.006,dip+.006,mu);}
vec3 multi(float h,float mu){return textureLod(uMsT,vec2(mu*.5+.5,sqrt(clamp(h/60.,0.,1.)))*(31./32.)+.5/32.,0.).rgb;}
`,
trans:/*glsl*/`void main(){vec2 u=(vUv*vec2(256.,64.)-.5)/vec2(255.,63.);float H=sqrt(RT*RT-RG*RG),rho=H*u.y,r=sqrt(rho*rho+RG*RG),a=RT-r,b=rho+H,d=a+u.x*(b-a),mu=d<=0.?1.:clamp((H*H-rho*rho-d*d)/(2.*r*d),-1.,1.);
 vec3 s=vec3(0.);const int N=48;for(int i=0;i<N;i++){float x0=float(i)/float(N),x1=float(i+1)/float(N);x0*=x0;x1*=x1;float t=d*(x0+x1)*.5;vec3 R,E;float M;medium(sqrt(r*r+t*t+2.*r*t*mu)-RG,R,M,E);s+=E*d*(x1-x0);}gl_FragColor=vec4(exp(-s),1.);}`,
// light scattered twice and more, for a sun of strength 1 (Hillaire 2020, eq. 5 to 10)
multi:/*glsl*/`void main(){vec2 u=(vUv*32.-.5)/31.;float ms=u.x*2.-1.,h=u.y*u.y*60.+.001,r=RG+h;vec3 S=vec3(sqrt(max(1.-ms*ms,0.)),ms,0.),L=vec3(0.),F=vec3(0.);
 for(int a=0;a<8;a++)for(int b=0;b<8;b++){float c=1.-2.*(float(a)+.5)/8.,p=6.28318*(float(b)+.5)/8.,n=sqrt(1.-c*c);vec3 d=vec3(n*cos(p),c,n*sin(p));float D=outer(r,c),g=r*r*(c*c-1.)+RG*RG;bool hit=c<0.&&g>0.;if(hit)D=-r*c-sqrt(g);
  vec3 T=vec3(1.);for(int i=0;i<20;i++){float x0=float(i)/20.,x1=float(i+1)/20.;x0*=x0;x1*=x1;float t=D*(x0+x1)*.5,dt=D*(x1-x0),q=sqrt(r*r+t*t+2.*r*t*c),hh=q-RG;vec3 R,E;float M;medium(hh,R,M,E);float mu=(r*ms+t*dot(d,S))/q;vec3 sc=R+M,Ts=exp(-E*dt),A=(1.-Ts)/max(E,vec3(1e-7));L+=T*A*sc*sunAtt(hh,mu)/12.566371;F+=T*A*sc;T*=Ts;}
  if(hit){vec3 q=vec3(0.,r,0.)+d*D;float mu=dot(normalize(q),S);L+=T*sunAtt(0.,mu)*max(mu,0.)*vec3(.05,.08,.11)/3.14159;}}
 L/=64.;F/=64.;gl_FragColor=vec4(L/(1.-min(F,vec3(.98))),1.);}`,
// the clear sky from the camera's height. x: azimuth from the sun, y: height, fine near the horizon. rays below the horizon run on at sea level for ever: that is the colour the sea fades into
view:/*glsl*/`uniform float uCamH,uSunMu;void main(){vec2 g=vUv*vec2(128.,256.);bool up=g.y>128.;float gy=up?g.y-128.:g.y;vec2 u=vec2((g.x-.5)/127.,(gy-.25)/127.5);float ca=1.-2.*u.x*u.x,y=u.y*2.-1.;y=sign(y)*y*y;float ch=sqrt(max(1.-y*y,0.));vec3 d=vec3(ch*ca,y,ch*sqrt(max(1.-ca*ca,0.))),S=vec3(sqrt(max(1.-uSunMu*uSunMu,0.)),uSunMu,0.);
 float r=RG+uCamH,D=min(y<0.?900.:outer(r,y),1100.),c=dot(d,S),pr=.0596831*(1.+c*c);vec3 T=vec3(1.),A=vec3(0.),B=vec3(0.);const int N=44;
 for(int i=0;i<N;i++){float x0=float(i)/float(N),x1=float(i+1)/float(N);x0*=x0*sqrt(x0);x1*=x1*sqrt(x1);float t=D*(x0+x1)*.5,dt=D*(x1-x0),q=sqrt(r*r+t*t+2.*r*t*y),h=max(q-RG,0.);float mu=clamp((r*S.y+t*c)/q,-1.,1.);vec3 R,E;float M;medium(h,R,M,E);vec3 Ts=exp(-E*dt),I=T*(1.-Ts)/max(E,vec3(1e-7)),s=sunAtt(h,mu);A+=I*(R*pr*s+(R+M)*multi(h,mu));B+=I*M*s;T*=Ts;if(T.r<.0005)break;}
 gl_FragColor=vec4((up?A:B)*uE0,1.);}`};

// ---------- 3D noise that tiles: round billows (Worley, upside down) with Perlin in them
export const NOISE3={lib:/*glsl*/`uniform float uZs;
vec3 h33(ivec3 p,int n){p=((p%n)+n)%n;uvec3 v=uvec3(p)+uint(n)*uvec3(7u,13u,29u);v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return vec3(v)*(1./4294967295.);}
float wor(vec3 u,int n){vec3 q=u*float(n);ivec3 c=ivec3(floor(q));vec3 f=fract(q);float m=9.;for(int k=-1;k<2;k++)for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){vec3 o=vec3(i,j,k);vec3 d=o+h33(c+ivec3(i,j,k),n)-f;m=min(m,dot(d,d));}return 1.-min(sqrt(m),1.);}
float gr(ivec3 c,vec3 f,int n){vec3 g=h33(c,n+97)*2.-1.;return dot(normalize(g+1e-4),f);}
float per(vec3 u,int n){vec3 q=u*float(n);ivec3 c=ivec3(floor(q));vec3 f=fract(q),w=f*f*f*(f*(f*6.-15.)+10.);float s=0.;for(int k=0;k<2;k++)for(int j=0;j<2;j++)for(int i=0;i<2;i++){vec3 o=vec3(i,j,k);ivec3 e=c+ivec3(i,j,k);e=((e%n)+n)%n;vec3 b=mix(1.-w,w,o);s+=b.x*b.y*b.z*gr(e,f-o,n);}return s;}
`,
big:/*glsl*/`void main(){vec3 p=vec3(vUv,uZs);float w=wor(p,5)*.58+wor(p,10)*.27+wor(p,20)*.15,q=per(p,4)*.6+per(p,8)*.3;float g=wor(p,20)*.6+wor(p,40)*.4;gl_FragColor=vec4(clamp((w-.54)*1.75+q*.55+.5,0.,1.),clamp((g-.53)*1.7+.5,0.,1.),0.,1.);}`,
fine:/*glsl*/`void main(){vec3 p=vec3(vUv,uZs);float w=wor(p,4)*.6+wor(p,8)*.4,q=per(p,3)*.65+per(p,6)*.35;gl_FragColor=vec4(clamp((w-.54)*1.8+.5,0.,1.),clamp(q*1.1+.5,0.,1.),0.,1.);}`};

// ---------- maps of the clouds, 131 km square, repeating. sky.js has the same rules in JavaScript
// small: r signed distance to the edge of small clouds (km, inside +), g radius of the cloud there. tall: r, g the same for towers, b minus the distance to the middle of the next anvil, which lies downwind of its tower
export const MAP={small:/*glsl*/`uniform sampler2D uSCu;
void main(){vec2 x=vUv*131072.;ivec2 c=ivec2(floor(x/1024.));float s=-1600.,w=0.,rs=0.;
 for(int j=-2;j<3;j++)for(int i=-2;i<3;i++){ivec2 k=c+ivec2(i,j);vec4 q=texelFetch(uSCu,k&127,0);vec2 d=(vec2(k)+q.xy)*1024.-x;d=vec2((d.x*.906-d.y*.423)*.86,(d.x*.423+d.y*.906)*1.12);float e=q.z*1000.-length(d);s=max(s,e);float g=exp(clamp(e/110.,-30.,12.));w+=g;rs+=g*q.z;}
 gl_FragColor=vec4(s*.001,w>0.?rs/w:0.,0.,1.);}`,
tall:/*glsl*/`uniform sampler2D uSTw;uniform vec2 uDown;
void main(){vec2 x=vUv*131072.;ivec2 c=ivec2(floor(x/16384.));float t=-20000.,v=-40000.,w=0.,rs=0.;
 for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){ivec2 k=c+ivec2(i,j);vec4 q=texelFetch(uSTw,k&7,0);vec2 d=(vec2(k)+q.xy)*16384.-x;float e=q.z*1000.-length(d);t=max(t,e);float g=exp(clamp(e/700.,-40.,12.));w+=g;rs+=g*q.z;
  if(q.z>4.){vec2 f=d+uDown*4200.;f=vec2(dot(f,uDown)*.62,dot(f,vec2(-uDown.y,uDown.x)));v=max(v,-length(f));}}
 gl_FragColor=vec4(t*.001,w>0.?rs/w:0.,v*.001,1.);}`};

export const CLOUD={
// ---------- shape, light and the walk along a ray
lib:/*glsl*/`
uniform sampler2D uWm,uWt,uBlue;uniform sampler3D uN3,uN3d;uniform vec4 uWo,uCu,uTw,uSt,uSq,uCi,uShell,uFl,uFrame;uniform vec3 uNo,uNdo,uEa[3],uAt,uAs;uniform vec2 uSo,uLean;uniform float uMinK;
const float RE=6371e3;
struct Shp{float d;float b;float amp;float y;float up;float sig;float big;float soft;float open;float lim;};   // metres inside the cloud's side (before noise), metres above its flat base, reach of the noise, height above the base, cloud still above, extinction 1/m, 1 for towers: noise of a larger size, soft: metres from the edge to full density, open: 1 where light comes in from the side (squall wall), lim: more than this no shape here can be, whatever the noise does
Shp shape(vec2 p,float h){vec2 q=p-uLean*max(h-2600.,0.);vec4 w=textureLod(uWm,(q+uWo.xy)*uWo.z,0.);Shp s;float y=h-uCu.y;s.y=y;s.b=y*1.3;s.sig=.06;s.big=0.;s.soft=38.;s.open=0.;
 // small clouds: half ellipsoids on a flat base
 {float a=w.r*1000.+uCu.x,R=max(w.g*1000.+uCu.x,50.),H=uCu.z*(1.-exp(-R*1.75/uCu.z)),n=clamp(y/H,0.,1.);s.d=a-R*(.42*n+.58*(1.-sqrt(1.-n*n)))-max(y-H,0.);s.amp=min(40.+.22*R+.30*max(y,0.),.66*R+25.);s.lim=min(s.d+s.amp*1.1,s.b+22.);float q=clamp(1.-a/R,0.,1.);s.up=max(H*sqrt(1.-q*q)-y,0.);}
 // towers: as high as they are wide, leaning with the wind above; the great ones with an anvil that streams away to one side and frays out
 if(uTw.x>-5000.){vec4 g=textureLod(uWt,(q+uWo.xy)*uWo.z,0.);float t=g.r*1000.+uTw.x,R=max(g.g*1000.+uTw.x,60.),H=min(R*2.15,uTw.y),n=clamp(y/H,0.,1.);float bt=y*1.3,d=t-R*(.30*n+.52*(1.-sqrt(1.-n*n)))-max(y-H,0.),amp=min(140.+.12*R+.24*max(y,0.),clamp(R*.42,150.,1000.));
  s.lim=max(s.lim,min(d+amp*1.1,bt+22.));if(d+amp*.3>s.d+s.amp*.3){s.d=d;s.b=bt;s.big=1.;s.amp=amp;s.sig=.055;s.soft=60.;s.up=max(H-y,0.)*sat(t/R+.35);}
  if(uTw.z>1.&&y>uTw.y*.7){float m=g.b*1000.+uTw.z*(.45+1.1*textureLod(uNoise,q/32768.+uSo,0.).r),k=clamp(1.-m/uTw.z,0.,1.),e=min(m*.45,min((uTw.y*.97-y)*.85,(y-uTw.y*(.80+.09*k))*.85));s.lim=max(s.lim,e+209.);if(e>s.d){s.d=e;s.b=1e4;s.big=1.;s.amp=190.;s.sig=.0065;s.soft=650.;s.up=max(uTw.y-y,0.)*.25;}}}
 // layers: broken low cloud to closed rain cloud
 if(uSt.x>.01){float f=textureLod(uNoise,p/32768.+uSo,0.).r*.45+textureLod(uNoise,p/8192.+uSo*4.,0.).r*.35+textureLod(uNoise,p/4096.+uSo*8.,0.).b*.2;float c=(f-.5)*2.6+(uSt.x-.5)*2.2,th=uSt.z*.5*clamp(.35+c,0.,1.),d=min(c*650.,th-abs(h-uSt.y-uSt.z*.5+(1.-sat(.35+c))*uSt.z*.35)),amp=min(uSt.z*.22,230.);s.lim=max(s.lim,d+amp*1.1);if(d>min(s.d,s.b)){s.d=d;s.b=1e4;s.big=0.;s.amp=amp;s.sig=.045;s.soft=70.;s.up=max(uSt.y+uSt.z-h,0.)*sat(.3+c);s.y=h-uSt.y;}}
 // squall line: a wall with a low shelf in front and an anvil over it
 if(uSq.w>.01){float b=uSq.z-dot(p,uSq.xy);b+=(textureLod(uNoise,p/16384.+uSo*2.,0.).r-.5)*3400.;float H=uTw.y,g=y+240.,k=clamp(-b/6500.,0.,1.);s.d-=1500.*smoothstep(-8000.,-3500.,b);s.open=1.;float d=min(min(b-mix(-2100.,900.+.24*max(y,0.),smoothstep(-60.,900.,y)),H-y),15000.-b),e=min(min(b+6500.,15000.-b),min(H-y,y-H*(.70+.18*k))),amp=min(130.+.28*max(g,0.),950.),sg=.055,bt=g*1.3,so=60.;if(e>d){d=e;bt=1e4;amp=200.;sg=.0075;so=700.;}
  s.lim=max(s.lim,min(d+amp*1.1,bt+22.));if(min(d+amp*.3,bt)>min(s.d+s.amp*.3,s.b)){s.d=d;s.b=bt;s.big=1.;s.amp=amp;s.sig=sg;s.soft=so;s.up=H-y;s.y=g;}}
 return s;}
vec3 nq(vec2 p,float h,float w){return vec3(p.x*.8-p.y*.6,h,p.x*.6+p.y*.8)/w;}
// the surface with noise on it
float push(Shp s,vec2 p,float h,float lod,out float k){vec3 q=nq(p,h,3200.)+uNo;vec2 n=textureLod(uN3,q,lod).rg*2.-1.;if(s.big>.5){vec2 m=textureLod(uN3,q*.25,max(lod-1.,0.)).rg*2.-1.;n=vec2(m.r*.85+n.r*.30,n.g*.35+m.g*.35);}k=n.r+.45*n.g;n.r=min(n.r,.55);return min(s.d+s.amp*(n.r+.5*n.g),s.b+22.*n.g);}
float clear(Shp s){return -s.lim;}   // metres to the next place where there could be cloud
// rain under the clouds: extinction 1/m
float rainD(vec2 p,float h,out float far){float r=uSt.w*.55;far=1e4;if(uTw.w>0.&&uTw.x>-5000.){float t=textureLod(uWt,(p+uWo.xy)*uWo.z,0.).r*1000.+uTw.x-300.;r+=uTw.w*smoothstep(0.,1300.,t)*(.55+.9*textureLod(uNoise,p/2048.+uSo*16.,0.).b);far=max(-t,0.);}
 if(uSq.w>.01){float b=uSq.z-dot(p,uSq.xy)-300.;r+=uSq.w*1.5*smoothstep(0.,1500.,b)*(1.-smoothstep(9000.,14000.,b))*(.5+.9*textureLod(uNoise,p/4096.+uSo*8.,0.).b);far=min(far,max(max(-b,b-14000.),0.));}if(r>0.&&uSt.w>.0)far=0.;return r*.0017;}
vec3 sunE(float h){return h<3000.?mix(uEa[0],uEa[1],sat((h-uCu.y)/(3000.-uCu.y))):mix(uEa[1],uEa[2],sat((h-3000.)/7000.));}
// light that a piece of cloud sends to the eye, per unit of extinction
vec3 glow(vec2 p,float h,Shp s,float d,float n,float c,float t,float j){
 float tau=0.,a=0.;for(int i=0;i<LT;i++){float b=i==0?35.:i==1?110.:i==2?290.:i==3?700.:i==4?1600.:3600.;if(i==LT-1)b*=1.+1.6*s.big;float m=mix(a,b,.42+.14*j);vec2 q=p+uSun.xz*m;float y=h+uSun.y*m;Shp z=shape(q,y);float k,e=i<3?push(z,q,y,min(float(i),3.),k):min(z.d,z.b);tau+=z.sig*smoothstep(-.4*z.soft,2.*z.soft,e)*(b-a);a=b;}
 // the anvil of a squall line shades what lies before it, from higher up than the taps reach
 if(uSq.w>.01&&h<uTw.y*.7){vec2 q=p+uSun.xz/max(uSun.y,.06)*(uTw.y*.8-h);float b=uSq.z-dot(q,uSq.xy);tau+=uSq.w*26.*smoothstep(-6800.,-2500.,b)*(1.-smoothstep(11000.,15000.,b));}
 vec3 E=sunE(h);float up=.5+.5*uSun.y;
 // the first scattering keeps its sharp forward lobe (silver lining), what follows is ever more even
 float ph=.62*hgP(c,.82)+.38*hgP(c,-.12);float m1=exp(-tau),m2=exp(-.26*tau),m3=exp(-.055*tau);float edge=sat(d/70.),ao=mix(.42,1.,smoothstep(-.8,.55,n));
 vec3 L=E*(ph*m1*1.2+(hgP(c,.35)*m2*2.6+.16*m3*ao)*mix(.5,1.,edge));
 // sky from above, sea from below; both lose their way in thick cloud
 float hi=exp(-s.up/520.)+.16,lo=exp(-max(s.y,0.)/260.);
 hi+=s.open*.42*exp(-max(d,0.)/160.)*smoothstep(200.,2600.,s.y);L+=(mix(vec3(luma(uAt)),uAt,.6)*hi*.9+E*.022*hi*up+uAs*lo*.75)*ao;
 if(uFl.w>.001){vec3 f=vec3(p.x,h,p.y)-uFl.xyz;L+=vec3(.75,.82,1.)*uFl.w/(1.+dot(f,f)/2.2e6);}
 return L;}
// walks along a ray from the camera. returns light (times what it covers) and cover; dist: how far the cloud is
vec4 march(vec3 v,float j,out float dist){float y0=uCam.y,a=(1.-v.y*v.y)/(2.*RE),b=v.y,bot=uShell.x,top=uShell.y,tA=0.,tB=uShell.z;dist=3e4;vec3 C=vec3(0.);float T=1.;bool none=false;
 if(y0<bot)tA=2.*(bot-y0)/(b+sqrt(b*b+4.*a*(bot-y0)));
 else if(y0>top){float q=b*b-4.*a*(y0-top);if(b>=0.||q<0.)none=true;else tA=2.*(y0-top)/(-b+sqrt(q));}
 if(y0<top)tB=min(tB,2.*(top-y0)/(b+sqrt(b*b+4.*a*(top-y0))));
 if(b<0.){tB=min(tB,y0/-b);float q=b*b-4.*a*(y0-bot);if(y0>bot&&q>0.)tB=min(tB,2.*(y0-bot)/(-b+sqrt(q)));}
 float cs=dot(v,uSun),W=0.,D=0.,Hs=0.;
 if(!none&&tB>tA){bool wetAir=bot<1.;float ls=0.;int rep=0;   // ls: the last step, rep: how often it was halved to find the surface
  float t=tA+j*max(tA*uMinK,14.);
  
  // the least step outside clouds grows with the number of steps taken: a ray that skims along a cloud layer still gets to the horizon
#define GROW max((4.8/(1.4*uMinK)-float(STEPS))*2./float(STEPS*STEPS),0.)
  for(int i=0;i<STEPS;i++){if(t>=tB||T<.008)break;vec2 p=uCam.xz+v.xz*t;float h=y0+b*t+a*t*t,sm=clamp(t*uMinK,7.,900.),so=max(sm*1.4,t*(uMinK+3.5e-7*t))*min(1.+GROW*float(i),2.2),e=.6+.8*fract(j+float(i)*.618034);
   float rr=0.,rf=1e4;if(wetAir&&h<uCu.y+100.)rr=rainD(p,h,rf);
   Shp s=shape(p,h);float free=clear(s),k;
   // below the clouds: straight up to where they begin
   if(h<uShell.w&&rr<=0.){float u=b+2.*a*t,st=u>1e-4?(uShell.w-h)/u*.98+4.:2e4;if(wetAir)st=min(st,max(rf*.8,max(sm,300.)));ls=max(st,sm);t+=ls;continue;}
   if(free>0.&&rr<=0.){if(rep>0&&rep<6&&ls>sm*.3){ls*=.5;t+=ls;rep++;continue;}rep=0;float st=max(free*(s.big>.5?.62:.88)*(.7+.3*e/1.4),so*e);if(wetAir&&h<uCu.y)st=min(st,max(max(rf*.8,250.),sm));ls=st;t+=st;continue;}
   float d=-1.;if(free<=0.){d=push(s,p,h,clamp(log2(sm/28.),0.,5.),k);
#ifndef ENV
    if(t<9000.&&abs(d)<75.){vec2 n=textureLod(uN3d,nq(p,h,430.)+uNdo,clamp(log2(sm/12.),0.,4.)).rg;float q=(mix(n.g,n.r,sat(s.y/200.))-.5)*(1.-t/9000.);d+=q*110.;k+=q*1.1;
#if LT>3
     if(t<2200.){float g=(textureLod(uN3d,nq(p,h,107.5)+uNdo*4.,clamp(log2(sm/3.),0.,4.)).r-.5)*(1.-t/2200.);d+=g*46.;k+=g*1.1;}
#endif
     }
#endif
   }
   float sg=d>0.?s.sig*smoothstep(0.,s.soft*clamp(.3+t/2500.,.3,1.),d):0.;
   // first touch after a long step: go back by halves until the surface is found, or neighbouring rays start at different depths and far clouds look like sand
   if(rr<=0.&&T>.99&&rep<6&&ls>sm*.3&&(sg>0.||rep>0)){ls*=.5;t+=sg>0.?-ls:ls;rep++;continue;}
   if(sg<=0.&&rr<=0.){rep=0;ls=max(min(-d*(s.big>.5?.55:.75),s.amp),so*.8*e);t+=ls;continue;}
   float dt=sg>0.?sm*e:clamp(t*.035,120.,900.);dt=min(dt,max(tB-t,1.));vec3 L=vec3(0.);
   if(sg>0.)L+=glow(p,h,s,d,k,cs,t,j)*sg;
   if(rr>0.){vec3 r=(uAt*.42+uAs*.5+uEa[0]*(.02+.12*hgP(cs,.7))*cloudShadow(vec3(p.x,h,p.y)))*.9;L+=r*rr;sg+=rr;}
   float Ts=exp(-sg*dt);C+=T*L*(1.-Ts)/sg;float w=T*(1.-Ts);W+=w;D+=w*t;Hs+=w*h;T*=Ts;t+=dt;}
  if(W>0.){dist=D/W;vec3 A,B;airTo(uCam+vec3(v.x*dist,Hs/W-y0,v.z*dist),A,B);C=C*A+B*W;}else dist=min(tB,3e4);}
 // high ice cloud: thin threads in a sheet
 if(uCi.x>.01&&v.y>-.01&&y0<uCi.y&&T>.02){float t=2.*(uCi.y-y0)/(b+sqrt(b*b+4.*a*(uCi.y-y0)));if(t<4e5){vec2 p=(uCam.xz+v.xz*t)/65536.+uCi.zw;vec2 q=mat2(.86,.51,-.51,.86)*p;vec4 n=textureLod(uNoise,p*1.+.31,0.);vec2 e=q*vec2(3.,11.)+vec2(n.r*.35,n.b*.6);
   float f=textureLod(uNoise,p*2.+.17,0.).r*.6+n.b*.4,g=textureLod(uNoise,e,0.).r*.5+textureLod(uNoise,e*vec2(2.,3.1)+f*.3,0.).r*.32+textureLod(uNoise,e*vec2(5.,9.)+f,0.).r*.18;
   float o=smoothstep(.70-.42*uCi.x,1.02-.25*uCi.x,f*.9+g*.42-.08)*smoothstep(.25,.75,g+.12);o=(1.-exp(-o*.9*uCi.x/max(v.y,.16)))*.85;vec3 A,B;airTo(uCam+v*t,A,B);
   vec3 L=(uEa[2]*(.55*hgP(cs,.78)+.075)+uAt*.35)*A+B;C+=T*o*L;T*=1.-o;}}
 // shade of the clouds in the haze: darker shafts
#ifdef SHAFTS
 if(uShdP.w>.5&&uSun.y>.0){float l=min(v.y>0.?uCu.y/max(v.y,.012):y0/max(-v.y,.012),42000.),s=0.,k=0.;float x=j;for(int i=0;i<7;i++){float t=l*pow((float(i)+x)/7.,1.5);float w=exp(-t*uAir.x)*sqrt((float(i)+x)/7.);s+=w*cloudShadow(uCam+v*t);k+=w;}
  float dim=(1.-s/max(k,1e-4))*(1.-exp(-l*uAir.x*.8))*.34;T*=1.-dim;}
#endif
 if(uAir.w>0.)C=mix(uFog*(1.-T),C,exp(-min(dist,min(9000.,900./max(v.y,.001)))*uAir.w));
 return vec4(max(C,vec3(0.)),1.-T);}
`,
trace:/*glsl*/`layout(location=0)out vec4 oC;layout(location=1)out vec4 oD;uniform vec3 uRX,uRY,uRF;uniform vec2 uJit,uTs,uHs;
void main(){ivec2 px=ivec2(gl_FragCoord.xy)*2+ivec2(uJit);vec2 u=(vec2(px)+.5)/uHs*2.-1.;vec3 v=normalize(uRF+uRX*u.x+uRY*u.y);float j=fract(texelFetch(uBlue,px&63,0).r+uFrame.x);float d;oC=march(v,j,d);if(!(oC.a>=0.))oC=vec4(0.);oD=vec4(d*.001,0.,0.,1.);}`,
// the new quarter of the points into the old picture, moved to where it is now
resolve:/*glsl*/`uniform sampler2D uTr,uTd,uHi;uniform vec2 uJit,uTs,uHs;uniform vec3 uRX,uRY,uRF,uPX,uPY,uPF,uPD;uniform vec4 uMixK;
vec4 cr(sampler2D t,vec2 uv,vec2 s){vec2 p=uv*s,c=floor(p-.5)+.5,f=p-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,a=(c-1.)/s,b=(c+w2/w)/s,d=(c+2.)/s;
 vec4 r=texture2D(t,vec2(b.x,a.y))*w.x*w0.y+texture2D(t,vec2(a.x,b.y))*w0.x*w.y+texture2D(t,b)*w.x*w.y+texture2D(t,vec2(d.x,b.y))*w3.x*w.y+texture2D(t,vec2(b.x,d.y))*w.x*w3.y;return r/(w.x*w0.y+w0.x*w.y+w.x*w.y+w3.x*w.y+w.x*w3.y);}
void main(){ivec2 px=ivec2(gl_FragCoord.xy),tp=px/2,sb=px-tp*2;ivec2 J=ivec2(uJit),m=ivec2(uTs)-1;bool fresh=all(equal(sb,J));vec2 tu=((gl_FragCoord.xy-uJit-.5)*.5+.5)/uTs;vec4 up=texture2D(uTr,tu),now=fresh?texelFetch(uTr,tp,0):up;
 if(uMixK.z<.5){gl_FragColor=up;return;}
 if(uMixK.w<.5){gl_FragColor=fresh?now:texelFetch(uHi,px,0);return;}
 vec4 a=vec4(0.),b=vec4(0.);float d=1e9;for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){ivec2 q=clamp(tp+ivec2(i,j),ivec2(0),m);vec4 c=texelFetch(uTr,q,0);a+=c;b+=c*c;if(c.a>.02)d=min(d,texelFetch(uTd,q,0).r);}a/=9.;b=sqrt(max(b/9.-a*a,0.));if(d>1e8)d=60.;
 vec2 u=gl_FragCoord.xy/uHs*2.-1.;vec3 r=normalize(uRF+uRX*u.x+uRY*u.y)*d*1000.+uPD;float z=dot(r,uPF);vec2 o=vec2(dot(r,uPX),dot(r,uPY))/max(z,1e-3)*.5+.5;
 if(z<=0.||any(lessThan(o,vec2(0.)))||any(greaterThan(o,vec2(1.)))){gl_FragColor=up;return;}
 vec4 h=cr(uHi,o,uHs);vec4 e=b*1.6+vec4(a.rgb*.02+1e-6,.004);h=clamp(h,a-e,a+e);gl_FragColor=max(mix(h,now,fresh?uMixK.x:uMixK.y),vec4(0.));}`,
env:/*glsl*/`uniform vec4 uEnvN;void main(){vec2 u=(floor(gl_FragCoord.xy)*4.+uEnvN.xy+.5)/uEnvN.z*2.-1.;vec2 q=vec2(u.x+u.y,u.x-u.y)*.5;vec3 v=normalize(vec3(q.x,max(1.-abs(q.x)-abs(q.y),0.),q.y));float d;vec4 c=march(v,fract(texelFetch(uBlue,ivec2(gl_FragCoord.xy)&63,0).r+uEnvN.x*.27+uEnvN.y*.41),d);gl_FragColor=vec4(rainVeil(skyCol(v),v,1e6)*(1.-c.a)+c.rgb,1.);}`,
// shade on the sea: how much sun gets through, both pictures side by side
shade:/*glsl*/`uniform vec4 uCas;void main(){vec2 c=vec2(fract(vUv.x*2.),vUv.y)*2.-1.;vec2 p=uCas.xy+c*uCas.z;vec3 S=uSun;S.y=max(S.y,.035);float tau=0.,far=uCas.z>20000.?1.5:0.;
 float a=min(uCu.y,uSt.x>.01?uSt.y:uCu.y)-60.,b=min(uShell.y,uCu.y+uCu.z+100.);for(int i=0;i<STEPS;i++){float h=mix(a,b,(float(i)+.5)/float(STEPS));vec2 q=p+S.xz/S.y*h;Shp s=shape(q,h);float k;tau+=s.sig*smoothstep(0.,s.soft*1.5,push(s,q,h,1.+far,k))*(b-a)/float(STEPS)/max(S.y,.25);}
 if(uShell.y>b+500.)for(int i=0;i<5;i++){float h=mix(b,uShell.y,(float(i)+.5)/5.);vec2 q=p+S.xz/S.y*h;Shp s=shape(q,h);float k;tau+=s.sig*smoothstep(0.,s.soft*1.5,push(s,q,h,3.,k))*(uShell.y-b)/5.;}
 gl_FragColor=vec4(.02+.98*exp(-.16*tau),0.,0.,1.);}`,
// nine numbers for the light from everywhere, 24 bits each, to be read back
sh:/*glsl*/`void main(){int k=int(gl_FragCoord.x),i=k/3,c=k-i*3;float s=0.;for(int a=0;a<12;a++)for(int b=0;b<20;b++){float y=(float(a)+.5)/12.,f=6.2831853*(float(b)+.5*float(a&1))/20.,r=sqrt(1.-y*y);vec3 d=vec3(r*cos(f),y,r*sin(f));for(int e=0;e<2;e++){vec3 L=e==0?textureLod(uEnvT,envUV(d),3.6).rgb:uSeaL;if(e==1)d.y=-d.y;
  float q=i==0?.282095:i==1?.488603*d.y:i==2?.488603*d.z:i==3?.488603*d.x:i==4?1.092548*d.x*d.y:i==5?1.092548*d.y*d.z:i==6?.315392*(3.*d.z*d.z-1.):i==7?1.092548*d.x*d.z:.546274*(d.x*d.x-d.y*d.y);s+=min(L[c],30.)*q;}}
 s*=6.2831853/240.;float x=clamp(s/64.+.5,0.,.999999);vec3 e=fract(x*vec3(1.,255.,65025.));e-=e.yzz*vec3(1./255.,1./255.,0.);gl_FragColor=vec4(e,1.);}`,
// ---------- what is seen in the main picture
seen:/*glsl*/`uniform sampler2D uHist;uniform vec2 uHs;uniform vec3 uRX,uRY,uRF;uniform vec4 uMoon;
vec4 cloudAt(vec2 uv){vec2 s=uHs,p=uv*s,c=floor(p-.5)+.5,f=p-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,a=(c-1.)/s,b=(c+w2/w)/s,d=(c+2.)/s;
 vec4 r=texture2D(uHist,vec2(b.x,a.y))*w.x*w0.y+texture2D(uHist,vec2(a.x,b.y))*w0.x*w.y+texture2D(uHist,b)*w.x*w.y+texture2D(uHist,vec2(d.x,b.y))*w3.x*w.y+texture2D(uHist,vec2(b.x,d.y))*w.x*w3.y;r/=w.x*w0.y+w0.x*w.y+w.x*w.y+w3.x*w.y+w.x*w3.y;return vec4(max(r.rgb,vec3(0.)),sat(r.a));}
`,
dome:/*glsl*/`float stars(vec3 v){vec3 p=v*150.,i=floor(p),f=fract(p)-.5;float h=hash12(i.xy+i.z*37.),b=hash12(i.yz+i.x*11.);if(h<.985)return 0.;vec3 o=(vec3(hash11(h*913.),hash11(h*517.),hash11(h*311.))-.5)*.5;return exp(-dot(f-o,f-o)*90.)*(.1+b*b*b*2.);}
void main(){if(uPass!=0)discard;vec2 u=vUv*2.-1.;vec3 v=normalize(uRF+uRX*u.x+uRY*u.y),c=skyCol(v);
 float s=length(v-uSunS)/.0048;if(s<1.08&&uSunS.y>-.03){float m=sqrt(max(1.-s*s,0.));c+=uSunE*(.32+.9*m-.22*m*m)*1500.*(1.-smoothstep(.94,1.04,s));}
 float q=length(v-uMoon.xyz)/.0050;if(q<1.05&&v.y>0.){vec3 z=uMoon.xyz,x=normalize(cross(vec3(0.,1.,0.),z)),y=cross(z,x);vec3 d=(v-z)/.0050;vec2 e=vec2(dot(d,x),dot(d,y));vec3 n=normalize(x*e.x+y*e.y-z*sqrt(max(1.-dot(e,e),0.)));float l=sat(dot(n,uSunS));c+=vec3(.95,.93,.86)*l*(.75+.25*vn(e*3.))*(.45+.0*l)*(1.-smoothstep(.93,1.03,q))*exp(-.12/max(v.y,.03));}
 if(uNight.z>1e-4&&v.y>0.)c+=stars(v)*uNight.z*9.*exp(-.1/max(v.y,.03));
 c=rainVeil(c,v,1e6);if(v.y>=0.){vec4 k=cloudAt(vUv);c=c*(1.-k.a)+k.rgb;}gl_FragColor=vec4(c,1.);}`,
sheet:/*glsl*/`void main(){if(uPass!=0)discard;vec2 u=vUv*2.-1.;vec3 v=uRF+uRX*u.x+uRY*u.y;if(v.y>=0.)discard;gl_FragColor=cloudAt(vUv);}`,
// ---------- after the main picture: rain falling near the camera, and the aircraft inside a cloud
near:/*glsl*/`uniform sampler2D uSrc,uDep;uniform vec3 uVel;
float streaks(vec3 v,vec3 w,float s,float R,float N,float L,float l){vec3 a=normalize(abs(w.y)<.95?cross(w,vec3(0.,1.,0.)):cross(w,vec3(1.,0.,0.))),b=cross(w,a);float c=dot(v,w),n=sqrt(max(1.-c*c,1e-5));if(l<R/n)return 0.;
 float f=atan(dot(v,b),dot(v,a))/6.2831853*N,z=R*c/n-s*uTime,i=floor(f);float h=hash11(i+R*31.);z=z/L+h*17.;float k=floor(z);float r=hash12(vec2(i,k)+R);float x=fract(f)-.5-(r-.5)*.6,e=fract(z);return step(1.-.55*uWx.x,hash12(vec2(k,i)+R*3.))*smoothstep(.09,.0,abs(x))*smoothstep(0.,.1,e)*smoothstep(.55,.25,e)*smoothstep(.12,.4,n);}
void main(){vec4 c=texture2D(uSrc,vUv);float dp=texture2D(uDep,vUv).r;vec3 P=worldAt(vUv,dp);float l=dp==FAR_D?1e6:distance(P,uCam);vec2 u=vUv*2.-1.;vec3 v=normalize(uRF+uRX*u.x+uRY*u.y);
 if(l<1500.){Shp s=shape(uCam.xz,uCam.y);float e,d=push(s,uCam.xz,uCam.y,0.,e);float sg=s.sig*smoothstep(0.,s.soft,d);if(sg>.0005){vec4 k=cloudAt(vUv);float a=(1.-exp(-sg*l))*k.a;c.rgb=mix(c.rgb,k.a>.05?k.rgb/k.a:uFog,a);}}
 if(uWx.x>.01){vec3 r=vec3(uWind.x*uWind.z*.8,-8.5,uWind.y*uWind.z*.8)-uVel;float s=length(r);r/=s;float g=streaks(v,-r,s,1.4,110.,.5+s*.018,l)*.5+streaks(v,-r,s,3.5,240.,.7+s*.022,l)*.6+streaks(v,-r,s,8.,460.,1.+s*.03,l)*.6;c.rgb=mix(c.rgb,uFog*1.35+.01,sat(g*(.05+.10*uWx.x)));}
 gl_FragColor=c;}`,
// a stroke of lightning: a jagged ribbon at least two points wide
boltV:/*glsl*/`attribute vec3 aNext;attribute vec2 aK;varying vec3 vP;varying float vK;void main(){vec4 m=modelMatrix*vec4(position,1.);vP=m.xyz;vK=aK.y;vec4 a=projectionMatrix*viewMatrix*m,b=projectionMatrix*viewMatrix*modelMatrix*vec4(aNext,1.);vec2 d=(b.xy/max(b.w,.1)-a.xy/max(a.w,.1))*uRes;d=length(d)>1e-4?normalize(d):vec2(0.,1.);float px=max(1.1,6.*uRes.y*projectionMatrix[1][1]*.5/max(a.w,1.))*aK.y;a.xy+=vec2(-d.y,d.x)*aK.x*px*2./uRes*a.w;gl_Position=a;}`,
boltF:/*glsl*/`uniform float uGlow;varying vec3 vP;varying float vK;void main(){if(uPass!=0)discard;vec3 T,L;airTo(vP,T,L);float l=distance(vP,uCam);gl_FragColor=vec4(vec3(.72,.80,1.)*uGlow*vK*T*exp(-l*uAir.w*.6),1.);}`};
