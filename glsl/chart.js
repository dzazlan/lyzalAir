// Reading the chart (satellite picture, shoreline distance, water depth, vegetation) on the graphics card. chart.js keeps the textures filled round the aircraft.
// Three levels in one texture array: 10, 40 and 160 m a pixel, each 2048 px wide and wrapped round (toroidal), so a place always lies on the same texels.
export const CHART=/*glsl*/`
uniform sampler2DArray uChC;    // colour, gamma 2.2, 1 = reflectance .6
uniform sampler2DArray uChG;    // r shoreline distance, g depth, b vegetation / surf, a filled
uniform vec4 uChW[3];           // window of each level: xy its middle in local metres, z half its width, w 1/(2048*metres per pixel)
uniform vec4 uChO[3];           // xy: what to add to P.xz before scaling (the origin modulo the texture's width)
struct Chart{float sd;float depth;float veg;float surf;float lvl;};   // sd: metres to the shoreline, + on land. veg only on land, surf only in water
// how much each level counts: the finest one that still covers the place, faded at its rim
float chIn(int i,vec2 p){vec2 d=abs(p-uChW[i].xy)/uChW[i].z;return 1.-smoothstep(.82,.94,max(d.x,d.y));}
vec4 chTap(sampler2DArray t,int i,vec2 p){return texture(t,vec3((p+uChO[i].xy)*uChW[i].w,float(i)));}
Chart chDec(vec4 g,int i){float k=i==0?.8:i==1?3.2:12.8;Chart c;c.sd=(g.r*255.-128.)*k;c.depth=g.g*g.g*40.;float w=smoothstep(-1.,1.,c.sd);c.veg=g.b*w;c.surf=g.b*(1.-w);c.lvl=float(i);return c;}
Chart chMix(Chart a,Chart b,float t){a.sd=mix(b.sd,a.sd,t);a.depth=mix(b.depth,a.depth,t);a.veg=mix(b.veg,a.veg,t);a.surf=mix(b.surf,a.surf,t);a.lvl=mix(b.lvl,a.lvl,t);return a;}
Chart chart(vec2 p){float a=chIn(0,p),b=chIn(1,p),c=chIn(2,p);Chart o;o.sd=-100.;o.depth=40.;o.veg=0.;o.surf=0.;o.lvl=3.;
  if(a>=1.)return chDec(chTap(uChG,0,p),0);
  if(b<1.&&c>0.)o=chMix(chDec(chTap(uChG,2,p),2),o,c);
  if(a<1.&&b>0.)o=chMix(chDec(chTap(uChG,1,p),1),o,b);
  if(a>0.)o=chMix(chDec(chTap(uChG,0,p),0),o,a);return o;}
const vec3 DEEP=vec3(.0035,.0095,.023);     // reflectance of the open sea (data/tiles.json: deep)
vec3 chLin(vec3 c){return pow(c,vec3(2.2))*.6;}
vec3 chartCol(vec2 p){float a=chIn(0,p),b=chIn(1,p),c=chIn(2,p);if(a>=1.)return chLin(chTap(uChC,0,p).rgb);vec3 o=DEEP;
  if(b<1.&&c>0.)o=mix(o,chLin(chTap(uChC,2,p).rgb),c);if(b>0.)o=mix(o,chLin(chTap(uChC,1,p).rgb),b);if(a>0.)o=mix(o,chLin(chTap(uChC,0,p).rgb),a);return o;}
// height of the ground. chart.js has the same in JavaScript: keep both alike. land: a beach that climbs to 1.7 m within some 25 m, then nearly flat. water: the bed, which meets the beach at the shoreline
float landY(float sd){return sd<=0.?0.:1.7*(1.-exp(-sd/11.));}
float bedY(float sd,float depth){float d=max(depth,0.);return -min(d,max(0.,-sd)*.14+max(0.,-sd-12.)*.6);}
float groundY(Chart c){return c.sd>0.?landY(c.sd):bedY(c.sd,c.depth);}
// what water does to light on its way: absorption and scattering of clear tropical water, per metre
const vec3 WABS=vec3(.34,.052,.026);const vec3 WSCA=vec3(.0022,.0042,.0085);
// radiance of something at P that lies under water (P.y<0), as it leaves the surface towards the camera
vec3 underwater(vec3 c,vec3 P){if(P.y>=0.)return c;vec3 V=normalize(uCam-P);float up=max(.25,sqrt(1.-(1.-V.y*V.y)/1.7956));float l=-P.y*(1./up+1./max(.35,sqrt(1.-(1.-uSun.y*uSun.y)/1.7956)));vec3 T=exp(-(WABS+WSCA)*l);vec3 J=DEEP*uSunE*max(uSun.y,0.)*.43;   // as bright as the open sea: sun, and a third more from the sky
  return c*T+J*(1.-T);}
`;
