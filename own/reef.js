// The surf reef on Funadhoo's outer east side: how deep it is, and what the swell does on it. No drawing in it, so a surfing mode can ask the same questions the picture answers.
// shaders.js writes these formulas out again in GLSL (REEF): change both together. Test: node --test tests/reef.test.mjs

// e: metres in from the reef's edge (below 0: out to sea). s: metres along the reef, to the south. X east, Z south, as everywhere.
export const SITE={X:-25865,Z:-218000,out:[.961,.278],half:260,speed:6};
/** depth: [e, metres of water at mean tide]. skew: how far the ledge runs out along the reef, which makes a crest break at one end first and peel. hollow: how far the lip is thrown */
export const PROFILES={
  steep:{name:'Steep reef (barrel)',skew:.35,hollow:1.5,depth:[[-160,34],[-60,20],[-20,9],[-4,3.6],[6,1.8],[50,1.0],[220,.6]]},
  gradual:{name:'Gradual reef (long peel)',skew:.85,hollow:.55,depth:[[-160,16],[-100,9],[-60,5.6],[-15,3.4],[35,2.2],[120,1.2],[220,.7]]},
  channel:{name:'Deep channel',skew:0,hollow:0,depth:[[-160,34],[-60,24],[-20,18],[0,15],[60,13],[140,10],[220,6]]},
};
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),sst=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)},mix=(a,b,t)=>a+(b-a)*t;

export function depthAt(prof,e){const d=prof.depth;if(e<=d[0][0])return d[0][1];for(let i=1;i<d.length;i++)if(e<d[i][0])return mix(d[i-1][1],d[i][1],(e-d[i-1][0])/(d[i][0]-d[i-1][0]));return d[d.length-1][1]}
/** how far the ledge stands out at s metres along: it slants, so that a crest peels, comes back to the line towards both ends, and is nowhere ruler straight */
export const ledge=(prof,s)=>prof.skew*s*sst(230,60,Math.abs(s))+(7*Math.sin(s*.052+.6)+3*Math.sin(s*.157))*sst(SITE.half,100,Math.abs(s));
/** the ends of the site fray into the reef beside it: where its side runs, seen from e metres in */
const fray=e=>24*Math.sin(e*.043)+11*Math.sin(e*.117+2);
/** where a place lies on the site: e, s, and w, how much the site counts there (0 away from it) */
export function onSite(X,Z){const x=X-SITE.X,z=Z-SITE.Z,[nx,nz]=SITE.out,e=-(x*nx+z*nz),s=-x*nz+z*nx;return{e,s,w:sst(SITE.half,SITE.half-150,Math.abs(s+fray(e)))*sst(-230,-170,e)*sst(235,185,e)}}
/** the swell that reaches this reef: m its height in the open sea, from radians (0 north, clockwise), T seconds */
export function arriving({m,from,T}){const meet=Math.sin(from)*SITE.out[0]-Math.cos(from)*SITE.out[1],H0=m*sst(-.45,.6,meet)*clamp(Math.sqrt(T/12),.7,1.35);return{H0,Hs:H0*1.35}}
/** how high the wave is and how far it has broken, in d metres of water. It breaks where the water is shallower than 1.3 times its height */
export function wave(d,{H0,Hs}){const grow=mix(H0,Hs,sst(14,1.3*Hs+.2,d));return{H:Math.min(grow,.8*d+.1),broken:Hs>.05?sst(1.45*Hs,1.05*Hs,d):0,steep:Hs>.05?sst(3.4*Hs+1,1.3*Hs,d):0}}
/** 0 at the crest, growing behind it, near 1 on the face in front */
export const wob=s=>5*Math.sin(s*.045)+2.5*Math.sin(s*.13+1.7)+.9*Math.sin(s*.41);
export const phase=(e,t,T,s=0)=>{const u=(t-(e+wob(s))/SITE.speed)/T;return u-Math.floor(u)};
const roll=u=>u<.5?Math.exp(-u*6.5):sst(.885,1,u);
/** what gets past the reef's edge, in metres. Over the flat it can be no higher than 0.4 of the water there, so the tide decides; the breakers pile some water up, wind from the sea (clean below 0) pushes more over. A channel lets most of it through */
export const through=({H0,tide=0,clean=0,gap=0})=>mix(Math.min(.45*H0,.4*Math.max(0,.65+tide+.1*H0)),.65*H0,gap)*(1-.35*clean);
/** that wave e metres in from the edge: it starts where the breaker ends and dies away across the flat, sooner at low tide */
export const onFlat=(e,c)=>through(c)*Math.exp(-Math.max(0,e-60)/mix(60+220*clamp((c.tide??0)+.5),350,c.gap??0))*sst(300,210,e)*sst(50,120,e);
/** all there is to know of the water at a place: y metres above still water, H, broken, steep, hollow, u, depth */
export function sample(prof,X,Z,t,{m,from,T,tide=0,clean=0}){const q=onSite(X,Z),d=Math.max(0,depthAt(prof,q.e-ledge(prof,q.s))+tide),a=arriving({m,from,T}),v=wave(d,a);v.steep*=1-.55*Math.max(0,-clean);const u=phase(q.e,t,T,q.s),f=mix(.5+.5*Math.cos(6.28318*u),roll(u),v.steep);
  const run=onFlat(q.e,{H0:a.H0,tide,clean,gap:prof.hollow?0:1});
  return{...q,...v,u,depth:d,hollow:prof.hollow*v.steep*(1+.35*clean)*(1-.6*tide),run,y:(v.H*(f-mix(.5,.22,v.steep))*sst(130,60,q.e)+run*1.3*(roll(u)-.2))*q.w}}
