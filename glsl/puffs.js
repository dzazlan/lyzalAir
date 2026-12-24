// The light sky: cumulus clouds as pictures that stand at the places of the cloud map. assets/sky/puffs.webp holds, for 12 clouds seen
// from the side and 4 from below, how much they cover and how much light reaches them from six sides, so that any sun lights them rightly.
export const PUFF={
lib:/*glsl*/`
uniform sampler2D uWm;uniform vec4 uWo,uCu,uSt,uCi;uniform vec3 uEa[3],uAt,uAs;uniform vec2 uSo;
// high ice cloud and closed low cloud: thin pictures on the inside of the dome
vec4 veil(vec3 v){vec4 o=vec4(0.);if(v.y<.004)return o;float cs=dot(v,uSun);
 if(uCi.x>.01){float t=(uCi.y-uCam.y)/(v.y+.03);if(t>0.){vec2 p=(uCam.xz+v.xz*t)/65536.+uCi.zw,q=mat2(.86,.51,-.51,.86)*p;vec4 n=textureLod(uNoise,p+.31,0.);float g=textureLod(uNoise,q*vec2(3.,11.)+vec2(n.r*.35,n.b*.6),0.).r*.62+textureLod(uNoise,q*vec2(8.,27.)+n.b*.3,0.).r*.38;
  float a=smoothstep(.70-.42*uCi.x,1.02-.25*uCi.x,(n.r*.6+n.b*.4)*.9+g*.42-.08)*smoothstep(.25,.75,g+.12);a=(1.-exp(-a*.9*uCi.x/max(v.y,.16)))*.85*smoothstep(.01,.10,v.y);o=vec4(uEa[2]*(.55*hgP(cs,.78)+.075)+uAt*.35,1.)*a;}}
 if(uSt.x>.02&&uCam.y<uSt.y){float t=(uSt.y-uCam.y)/(v.y+.02);vec2 p=(uCam.xz+v.xz*t);float f=textureLod(uNoise,p/32768.+uSo,0.).r*.45+textureLod(uNoise,p/8192.+uSo*4.,0.).r*.35+textureLod(uNoise,p/4096.+uSo*8.,0.).b*.2,c=(f-.5)*2.6+(uSt.x-.5)*2.2;
  float a=smoothstep(-.35,.25,c)*exp(-t/60000.),k=sat(c+.3);vec3 L=(uEa[0]*(.10+.35*hgP(cs,.5))+uAt*.9)*mix(1.,.45,k);o=o*(1.-a)+vec4(L,1.)*a;}
 return o;}
`,
dome:/*glsl*/`float stars(vec3 v){vec3 p=v*150.,i=floor(p),f=fract(p)-.5;float h=hash12(i.xy+i.z*37.),b=hash12(i.yz+i.x*11.);if(h<.985)return 0.;vec3 o=(vec3(hash11(h*913.),hash11(h*517.),hash11(h*311.))-.5)*.5;return exp(-dot(f-o,f-o)*90.)*(.1+b*b*b*2.);}
void main(){if(uPass!=0)discard;vec2 u=vUv*2.-1.;vec3 v=normalize(uRF+uRX*u.x+uRY*u.y),c=skyCol(v);
 float s=length(v-uSunS)/.0048;if(s<1.08&&uSunS.y>-.03){float m=sqrt(max(1.-s*s,0.));c+=uSunE*(.32+.9*m-.22*m*m)*1500.*(1.-smoothstep(.94,1.04,s));}
 float q=length(v-uMoon.xyz)/.0050;if(q<1.05&&v.y>0.){vec3 z=uMoon.xyz,x=normalize(cross(vec3(0.,1.,0.),z)),y=cross(z,x);vec3 d=(v-z)/.0050;vec2 e=vec2(dot(d,x),dot(d,y));vec3 n=normalize(x*e.x+y*e.y-z*sqrt(max(1.-dot(e,e),0.)));float l=sat(dot(n,uSunS));c+=vec3(.95,.93,.86)*l*(.75+.25*vn(e*3.))*(.45+.0*l)*(1.-smoothstep(.93,1.03,q))*exp(-.12/max(v.y,.03));}
 if(uNight.z>1e-4&&v.y>0.)c+=stars(v)*uNight.z*9.*exp(-.1/max(v.y,.03));
 c=rainVeil(c,v,1e6);{vec4 k=veil(v);c=c*(1.-k.a)+k.rgb;}gl_FragColor=vec4(c,1.);}`,
env:/*glsl*/`uniform vec4 uEnvN;void main(){vec2 u=(floor(gl_FragCoord.xy)*4.+uEnvN.xy+.5)/uEnvN.z*2.-1.;vec2 q=vec2(u.x+u.y,u.x-u.y)*.5;vec3 v=normalize(vec3(q.x,max(1.-abs(q.x)-abs(q.y),0.),q.y));vec4 k=veil(v);vec3 c=skyCol(v)*(1.-k.a)+k.rgb;
 // the small clouds, flat, as a mirror needs them
 float t=(uCu.y+uCu.z*.3-uCam.y)/max(v.y,.02);if(t>0.&&t<3e4){vec2 p=uCam.xz+v.xz*t;float d=textureLod(uWm,(p+uWo.xy)*uWo.z,0.).r*1000.+uCu.x+(textureLod(uNoise,p/2600.,1.).r-.5)*420.;float a=smoothstep(-40.,140.,d)*.95;vec3 T,L;airTo(uCam+v*t,T,L);c=mix(c,(uEa[0]*.155+uAt*.8)*T+L,a);}
 gl_FragColor=vec4(rainVeil(c,v,1e6),1.);}`,
shade:/*glsl*/`uniform vec4 uCas;void main(){vec2 c=vec2(fract(vUv.x*2.),vUv.y)*2.-1.;vec2 p=uCas.xy+c*uCas.z;vec3 S=uSun;S.y=max(S.y,.035);vec2 q=p+S.xz/S.y*(uCu.y+uCu.z*.25);
 float d=textureLod(uWm,(q+uWo.xy)*uWo.z,0.).r*1000.+uCu.x+(textureLod(uNoise,q/2600.,0.).r-.5)*420.;float s=1.-.74*smoothstep(-60.,190.,d);
 if(uSt.x>.02){float f=textureLod(uNoise,q/32768.+uSo,0.).r*.45+textureLod(uNoise,q/8192.+uSo*4.,0.).r*.35+.1;s*=1.-.8*smoothstep(-.35,.6,(f-.5)*2.6+(uSt.x-.5)*2.2);}gl_FragColor=vec4(s,0.,0.,1.);}`,
// iP: middle of the flat base in metres of the cloud map; iQ: half width, height, which picture, a random number
vs:/*glsl*/`attribute vec3 iP;attribute vec4 iQ;uniform vec2 uOff;uniform float uFlat,uFar;varying vec2 vT;varying vec3 vP,vL;varying float vA,vR;varying vec2 vTile;
void main(){vec3 P=vec3(iP.x+uOff.x,iP.y,iP.z+uOff.y),d=P+vec3(0.,iQ.y*.4,0.)-uCam;float l=length(d);vec3 v=d/max(l,1.);float se=abs(v.y),w=smoothstep(.42,.72,se);if(uFlat<.5)w=1.-w;
 float near=smoothstep(iQ.x*.25,iQ.x*1.1+60.,l);vA=w*near*(1.-smoothstep(uFar*.8,uFar,l))*smoothstep(70.,190.,iQ.x);
 vec2 t=position.xy;vec3 X;float id;
 if(uFlat<.5){vec3 r=normalize(vec3(-v.z,0.,v.x)),u=cross(r,v);t=vec2(t.x,mix(-.74,.62,t.y*.5+.5));float ky=iQ.y*1.12;X=P+r*t.x*iQ.x*1.42+u*(t.y+.62)*ky;vL=vec3(dot(uSun,r),dot(uSun,u),-dot(uSun,v));id=1.+floor(iQ.z*10.99);}
 else{X=P+vec3(t.x*iQ.x*1.42,iQ.y*(v.y>0.?.12:.55),t.y*iQ.x*1.42);vL=vec3(uSun.x,uSun.z,v.y>0.?-uSun.y:uSun.y);id=12.+floor(iQ.z*3.99);}
 float m=iQ.w>.5?-1.:1.;t.x*=m;vL.x*=m;vT=t;vR=iQ.w;vTile=vec2(mod(id,4.),floor(id/4.));vP=X;
 gl_Position=vA<.004?vec4(0.,0.,-9.,1.):projectionMatrix*viewMatrix*vec4(X,1.);}`,
fs:/*glsl*/`uniform sampler2D uPuff;varying vec2 vT;varying vec3 vP,vL;varying float vA,vR;varying vec2 vTile;
void main(){if(uPass!=0)discard;vec2 c=clamp(vec2(vT.x*.5+.5,.5-vT.y*.5),.004,.996),q=(vTile+c)*.25;
 vec2 g=vec2(1.,2./3.),dr=vec2(uTime*.0021,-uTime*.0013);float n=texture2D(uNoise,vT*.9+vR*7.+dr).r,f=texture2D(uNoise,vT*2.9+vR*3.-dr*1.7).r;
 // the picture is stirred a little, and thinned where it is thin already: edges like smoke that never stand quite still
 vec3 a=texture2D(uPuff,(vTile+clamp(c+(vec2(n,f)-.5)*.030,.01,.99))*.25*g).rgb;float e=1.-a.r;
 float A=pow(sat(a.r*1.04-e*(.10+.60*(n*.55+f*.45))),1.75);
 // thin smoke round it: the same picture, blurred and torn by the noise
 float s=texture2D(uPuff,(vTile+clamp(c+(vec2(f,n)-.5)*.11,.05,.95))*.25*g,3.2).r;A=max(A,s*s*smoothstep(.30,.78,n*.6+f*.4)*.50);A*=.96*vA;if(A<.004)discard;
 vec2 h=vec2(q.x*.5,2./3.+q.y/3.);vec3 b=texture2D(uPuff,h).rgb;float o=texture2D(uPuff,h+vec2(.5,0.)).r;a*=a;b*=b;o*=o;
 vec3 w=vL*vL;float lit=(vL.x>0.?b.r:b.g)*w.x+(vL.y>0.?a.g:o)*w.y+(vL.z>0.?a.b:b.b)*w.z;
 vec3 v=normalize(vP-uCam);float cs=dot(v,uSun);
 // the sun, its glow through thin edges, the blue sky above, the bright sea below
 vec3 L=uEa[0]*(lit*(.33+.14*(f-.5))+b.b*b.b*.55*hgP(cs,.62))+uAt*(.34+.62*a.g)+uAs*.55*o;
 vec3 T,I;airTo(vP,T,I);L=L*T+I;L*=1.-.6*smoothstep(0.,.003,uNight.z);L=rainVeil(L,v,distance(vP,uCam));gl_FragColor=vec4(L*A,A);}`
};
