// How surfaces answer light: one physically based model for everything solid, with shadow maps, cloud shade, sky light, wetness, water above it and haze.
export const LIGHT=/*glsl*/`
struct Surf{vec3 P;vec3 N;vec3 V;vec3 alb;float rough;float metal;float ao;float spec;vec3 emi;vec3 trans;float coat;float vis;};
// trans: light that comes through a leaf or cloth from behind (its colour). coat: clear lacquer 0..1. spec: reflectance at normal incidence for non-metals (.04)
Surf surf(vec3 P,vec3 N,vec3 alb,float rough){Surf s;s.P=P;s.N=N;s.V=normalize(uCam-P);s.alb=alb;s.rough=rough;s.metal=0.;s.ao=1.;s.spec=.04;s.emi=vec3(0.);s.trans=vec3(0.);s.coat=0.;s.vis=1.;return s;}
float shTap(vec3 q){
#ifdef REVZ
  return texture(uShadow,vec3(q.xy,q.z));
#else
  return texture(uShadow,q);
#endif
}
float shPcf(vec4 h,int c,float r,float j){vec3 q=h.xyz;q.x=(q.x+float(c))*.5;float a=j*6.2832;vec2 e=vec2(cos(a),sin(a))*r;vec2 t=uShP.xy;
  return (shTap(q+vec3(e*t,0.))+shTap(q+vec3(-e*t,0.))+shTap(q+vec3(vec2(-e.y,e.x)*t*.6,0.))+shTap(q+vec3(vec2(e.y,-e.x)*t*.6,0.)))*.25;}
// shadow of things near the camera: a sharp map round the aircraft, a wide one round it
float shadowMap(vec3 P,vec3 N){if(uShP.z<.5||uPass==1)return 1.;float j=ign(gl_FragCoord.xy);float nl=sat(dot(N,uSun));
  vec4 h=uShM[0]*vec4(P+N*(.03+.05*(1.-nl)),1.);vec2 m=abs(h.xy-.5);if(max(m.x,m.y)<.49&&h.z>0.&&h.z<1.)return shPcf(h,0,1.6,j);
  if(uShP.z<1.5)return 1.;h=uShM[1]*vec4(P+N*(.25+.5*(1.-nl)),1.);m=abs(h.xy-.5);float e=max(m.x,m.y);if(e<.49&&h.z>0.&&h.z<1.)return mix(shPcf(h,1,1.3,j),1.,smoothstep(.42,.49,e));return 1.;}
float sunVis(vec3 P,vec3 N){return shadowMap(P,N)*cloudShadow(P);}
float dGGX(float nh,float a){float a2=a*a;float d=nh*nh*(a2-1.)+1.;return a2/(PI*d*d);}
float vSm(float nv,float nl,float a){float k=a*.5;return .25/((nv*(1.-k)+k)*(nl*(1.-k)+k));}
vec3 fSch(vec3 f0,float c){return f0+(1.-f0)*pow(1.-c,5.);}
vec3 envBrdf(vec3 f0,float rough,float nv){vec4 r=rough*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float a=min(r.x*r.x,exp2(-9.28*nv))*r.x+r.y;vec2 ab=vec2(-1.04,1.04)*a+r.zw;return f0*ab.x+ab.y;}
vec3 shade(Surf s){
  float wet=uWx.y*sat(s.N.y*1.5)*step(0.,s.P.y);s.alb*=1.-.35*wet*(1.-s.metal);s.rough=mix(s.rough,min(s.rough,.22),wet*.8);
  vec3 f0=mix(vec3(s.spec),s.alb,s.metal),dif=s.alb*(1.-s.metal);float a=max(s.rough*s.rough,.002);
  vec3 L=uSun,H=normalize(L+s.V);float nl=dot(s.N,L),nv=max(abs(dot(s.N,s.V)),1e-3),nh=sat(dot(s.N,H)),vh=sat(dot(s.V,H));
  float v=(nl>-.2||dot(s.trans,vec3(1.))>0.)?sunVis(s.P,s.N)*s.vis:0.;vec3 E=uSunE*v;vec3 c=vec3(0.);
  if(nl>0.){vec3 F=fSch(f0,vh);c+=E*nl*(dif/PI*(1.-F)+F*dGGX(nh,a)*vSm(nv,nl,a));if(s.coat>0.)c+=E*nl*s.coat*(.04+.96*pow(1.-vh,5.))*dGGX(nh,.0016)*vSm(nv,nl,.04);}
  c+=s.trans/PI*E*(sat(-nl)*.75+.25*pow(sat(dot(-s.V,L)),4.));
  vec3 R=reflect(-s.V,s.N);float so=sat(pow(nv+s.ao,exp2(-16.*s.rough-1.))-1.+s.ao);
  c+=ambient(s.N)*(dif+s.trans*.35)*s.ao;c+=envRefl(R,s.rough)*envBrdf(f0,s.rough,nv)*so;
  if(s.coat>0.){float f=s.coat*(.04+.96*pow(1.-nv,5.));c=c*(1.-f)+envRefl(R,.03)*f*so;}
  return c+s.emi;}
// last steps for anything solid: water over it, then the air before it
vec3 finish(vec3 c,vec3 P){return haze(underwater(c,P),P);}
// normal from a tangent-space map without tangents
vec3 bump(vec3 N,vec3 P,vec2 uv,vec3 tn){vec3 a=dFdx(P),b=dFdy(P);vec2 u=dFdx(uv),v=dFdy(uv);vec3 ap=cross(b,N),bp=cross(N,a);vec3 T=ap*u.x+bp*v.x,B=ap*u.y+bp*v.y;float k=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));return normalize(T*k*tn.x+B*k*tn.y+N*tn.z);}
`;
