// The air: sky colour, reflections of the sky, light from the sky, haze in front of far things, shade of clouds.
// sky.js fills the pictures and numbers used here (ctx.skyU). Five functions are for everybody: skyCol, envRefl, ambient, haze, cloudShadow.
// Also in vertex shaders: no derivatives, no gl_FragCoord, no discard. Three texture units.
export const SKY=/*glsl*/`
uniform sampler2D uSkyT;        // the clear sky seen from the camera. upper half: light scattered by air and light scattered many times; lower half: light scattered once by haze drops, before their phase
uniform sampler2D uEnvT;        // upper half of the surroundings with clouds, hemi-octahedral, mips get rougher
uniform sampler2D uShdT;        // sun that gets through the clouds to sea level: left half near the camera, right half far
uniform vec4 uSkS;              // xy horizontal direction of the sun (unit, x east y south), z height of the sun as a sine, w glow of the haze round the sun (forward share of its phase)
uniform vec4 uAir;              // x extinction of the haze at sea level 1/m, y 1/its scale height, z share of the light that is left in the air under closed cloud, w extinction of rain round the camera 1/m
uniform vec3 uSunS;             // direction of the true sun (uSun may be the moon at night)
uniform vec3 uFog;              // radiance of rain and of the inside of low cloud
uniform vec3 uNight;            // what is left of the sky at night
uniform vec4 uShdC[2];          // the two shade pictures: xy middle (local), z half width
uniform vec4 uShdP;             // x,y heights between which the shade of clouds ends, z mean shade far away, w 1 when there is shade
uniform vec3 uSH[9];            // light of sky, clouds and sea on a surface, as spherical harmonics
uniform vec3 uSeaL;             // mean radiance of the sea and lagoons from above
const vec3 AIR_R=vec3(5.802e-6,13.558e-6,33.1e-6);   // extinction of air by Rayleigh scattering at sea level, 1/m
float hgP(float c,float g){float g2=g*g;return (1.-g2)/(12.566371*pow(max(1.+g2-2.*g*c,1e-4),1.5));}
// marine haze: a sharp forward lobe, a broad one
float miePhase(float c){return uSkS.w*(.93*hgP(c,.80)+.07*hgP(c,.97))+(1.-uSkS.w)*(.84*hgP(c,.24)+.16*hgP(c,-.5));}
vec2 skyUV(vec3 d){float h=length(d.xz);float ca=h>1e-5?dot(d.xz,uSkS.xy)/h:1.;return vec2(sqrt(max(.5-.5*ca,0.)),.5+.5*sign(d.y)*sqrt(abs(d.y)));}
vec3 skyBase(vec3 d){vec2 u=skyUV(d);u=u*vec2(127./128.,63.5/128.)+vec2(.5/128.,.25/128.);
  vec3 c=textureLod(uSkyT,u+vec2(0.,.5),0.).rgb+textureLod(uSkyT,u,0.).rgb*miePhase(dot(d,uSunS));
  c*=mix(1.,uAir.z,exp(-max(d.y,0.)*9.));return c+uNight*(1.+1.5*exp(-abs(d.y)*6.));}
// radiance of the sky in a direction, without the sun's disc and without clouds. d.y<0: air without end in that direction (what the sea fades into)
vec3 skyCol(vec3 d){return skyBase(d);}
// mean density between two heights of air that thins out with height
float airMean(float a,float b,float k){float d=(b-a)*k;return abs(d)<.01?exp(-(a+b)*.5*k):(exp(-a*k)-exp(-b*k))/d;}
// how much light gets through the air: along a piece of the way, and all the way out
vec3 airSeg(float y0,float y1,float l){y0=max(y0,0.);y1=max(y1,0.);return exp(-l*(AIR_R*airMean(y0,y1,1./8000.)+vec3(.97,1.,1.03)*uAir.x*airMean(y0,y1,uAir.y)));}
vec3 airOut(float y0,float m){y0=max(y0,0.);float lo=m<0.?max(y0-3185e3*m*m,0.):y0;float n=m<0.?1.+min(-m*40.,8.):1.;float u=max(m,0.);
  return exp(-n*(AIR_R*8000.*exp(-lo/8000.)/(u+.025*exp(-11.*u))+vec3(uAir.x/uAir.y*exp(-lo*uAir.y)/(u+.011*exp(-26.*u)))));}
// the air before a point: what it lets through and the light it adds. meets skyCol at the horizon
void airTo(vec3 P,out vec3 T,out vec3 L){vec3 d=P-uCam;float l=max(length(d),1e-3);vec3 v=d/l;T=airSeg(uCam.y,P.y,l);L=skyBase(v)*min((1.-T)/max(1.-airOut(uCam.y,v.y),vec3(.02)),1.);}
// rain round the camera: a grey veil that ends some km away or at the cloud base
vec3 rainVeil(vec3 c,vec3 v,float l){if(uAir.w<=0.)return c;l=min(l,min(9000.,900./max(v.y,.001)));return mix(uFog,c,exp(-l*uAir.w));}
// the air between the camera and P: takes light away and adds its own
vec3 haze(vec3 c,vec3 P){vec3 T,L;airTo(P,T,L);c=c*T+L;if(uAir.w>0.){vec3 d=P-uCam;float l=length(d);c=rainVeil(c,d/max(l,1e-3),l);}return c;}
vec2 envUV(vec3 d){vec2 p=d.xz/(abs(d.x)+abs(d.y)+abs(d.z));return vec2(p.x+p.y,p.x-p.y)*.5+.5;}
// what a surface of this roughness mirrors from far away: sky, clouds, and below the horizon the sea
vec3 envRefl(vec3 R,float rough){float a=rough*rough;vec3 d=normalize(vec3(R.x,max(R.y,0.)+a*.12+.003,R.z));vec3 s=textureLod(uEnvT,envUV(d),clamp(log2(1.+a*85.),0.,7.)).rgb;
  float k=smoothstep(.02+a*.5,-.03-a*.5,R.y);return mix(s,mix(s*.35,uSeaL,sat(-R.y*3.+a)),k);}
// light that falls on a surface from the whole sky and, from below, from sea and sand: irradiance over pi
vec3 ambient(vec3 N){return max(uSH[0]+uSH[1]*N.y+uSH[2]*N.z+uSH[3]*N.x+uSH[4]*(N.x*N.y)+uSH[5]*(N.y*N.z)+uSH[6]*(3.*N.z*N.z-1.)+uSH[7]*(N.x*N.z)+uSH[8]*(N.x*N.x-N.y*N.y),vec3(1e-5));}
// 1 where the sun gets past the clouds
float shdTap(vec2 q,int i){vec2 c=(q-uShdC[i].xy)/uShdC[i].z*.5+.5;return textureLod(uShdT,vec2((clamp(c.x,.002,.998)+float(i))*.5,c.y),0.).r;}
float cloudShadow(vec3 P){if(uShdP.w<.5)return 1.;vec2 q=P.xz-uSun.xz*(max(P.y,0.)/max(uSun.y,.035));
  vec2 a=abs(q-uShdC[0].xy)/uShdC[0].z,b=abs(q-uShdC[1].xy)/uShdC[1].z;float m=max(a.x,a.y),n=max(b.x,b.y);float s;
  if(m<.88)s=shdTap(q,0);else{s=n<1.?mix(shdTap(q,1),uShdP.z,smoothstep(.85,.99,n)):uShdP.z;if(m<.99)s=mix(shdTap(q,0),s,smoothstep(.88,.99,m));}
  return mix(s,1.,smoothstep(uShdP.x,uShdP.y,P.y));}
`;
