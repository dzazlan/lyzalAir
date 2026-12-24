// GLSL that every material gets, in this order: DECL (uniforms), NOISE, CHART (glsl/chart.js), SKY (glsl/sky.js), LIGHT (glsl/light.js).
// Conventions: P is a render-local position (metres, floating origin). absXZ(P) gives a stable position for patterns. radiance is linear, sun irradiance at noon is about 10.
export const DECL=/*glsl*/`
precision highp float;precision highp int;precision highp sampler2DArray;precision highp sampler2DShadow;precision highp sampler3D;
#define PI 3.14159265
#define sat(x) clamp(x,0.,1.)
uniform float uTime;            // seconds, wraps at 3600
uniform vec2 uRes;              // drawing size in pixels
uniform vec3 uCam;              // camera, local
uniform vec2 uOrg;              // floating origin modulo 8192 m (add to P.xz for patterns that tile in a power of two)
uniform int uPass;              // 0 picture, 1 shadow map, 2 mirror picture
uniform vec3 uSun;              // direction to the sun
uniform vec3 uSunE;             // sun irradiance at the ground (after the air, before clouds), 0 at night
uniform vec4 uWind;             // xy: unit direction the wind blows TO (x east, y south), z speed m/s, w gust 0..1
uniform vec4 uSea;              // x significant wave height m, y chop 0..1, z swell heading (radians), w foam 0..1
uniform vec4 uWx;               // x rain 0..1 at the camera, y wetness of surfaces 0..1, z visibility km, w lightning flash 0..1
uniform sampler2D uNoise;       // 256 px tiling: r perlin fbm, g worley (0 at points), b smooth value noise, a white
uniform sampler2DShadow uShadow;uniform mat4 uShM[2];uniform vec4 uShP; // xy texel size, z cascades on (0,1,2), w bias scale
uniform sampler2D uMirror;uniform mat4 uMirM;uniform float uMirrorOn;  // things above the water seen upside down: rgb, a 1 where something stands. mirrorAt(P) gives it for a point of the water
uniform mat4 uInvVP;uniform mat4 uVP;uniform vec2 uZ;   // for reading the depth picture: worldAt(uv, depth)
uniform float uFlashLight;
vec2 absXZ(vec3 P){return P.xz+uOrg;}
vec4 mirrorAt(vec3 P,vec2 push){if(uMirrorOn<.5)return vec4(0.);vec4 h=uMirM*vec4(P,1.);return texture(uMirror,h.xy/h.w*.5+.5+push);}
#ifdef REVZ
#define FAR_D 0.
vec3 worldAt(vec2 uv,float d){vec4 h=uInvVP*vec4(uv*2.-1.,max(d,1e-9),1.);return h.xyz/h.w;}
#else
#define FAR_D 1.
vec3 worldAt(vec2 uv,float d){vec4 h=uInvVP*vec4(uv*2.-1.,min(d,.9999999)*2.-1.,1.);return h.xyz/h.w;}
#endif
`;
export const NOISE=/*glsl*/`
float hash11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float hash12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 hash22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
vec3 hash32(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x),mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,r=0.;for(int i=0;i<4;i++){r+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.1;a*=.5;}return r/.9375;}
float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
`;
