// The rolling waves on the reefs round the other islands, in numbers: the same sums as breaker() and SEA in shaders.js, so that whatever floats is lifted by the wave one sees.
// No drawing in it. Test: node --test tests/breaker.test.mjs
const {floor,exp,cos,min,max,sqrt}=Math,clamp=(x,a=0,b=1)=>min(b,max(a,x)),sst=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)},mix=(a,b,t)=>a+(b-a)*t;

/** reads a repeating picture as the graphics card does: rgba bytes, size dots square, at a mip level (between two: mixed). sample(u,v,level,channel) gives 0 to 1 */
export function createSampler(rgba,size){const mips=[{n:size,d:[0,1,2].map(c=>Float32Array.from({length:size*size},(_,i)=>rgba[i*4+c]/255))}];
  while(mips[mips.length-1].n>1){const{n,d}=mips[mips.length-1],h=n/2;mips.push({n:h,d:d.map(a=>{const o=new Float32Array(h*h);for(let j=0;j<h;j++)for(let i=0;i<h;i++){const k=j*2*n+i*2;o[j*h+i]=(a[k]+a[k+1]+a[k+n]+a[k+n+1])/4}return o})})}
  const one=(l,u,v,c)=>{const{n,d}=mips[l],x=(u-floor(u))*n-.5,y=(v-floor(v))*n-.5,i=floor(x),j=floor(y),a=x-i,b=y-j,i0=(i+n)%n,i1=(i+1)%n,j0=(j+n)%n*n,j1=(j+1)%n*n,q=d[c];return mix(mix(q[j0+i0],q[j0+i1],a),mix(q[j1+i0],q[j1+i1],a),b)};
  return(u,v,level,c)=>{const l=clamp(level,0,mips.length-1),i=floor(l),f=l-i;return f?mix(one(i,u,v,c),one(i+1,u,v,c),f):one(i,u,v,c)}}

const travel=e=>{const x=clamp(e+80,0,80),y=clamp(e,0,80);return min(e+80,0)*.095+.135*x+.00038125*x*x+.196*y+.0010875*y*y+max(e-80,0)*.37};
/** the wave at (x,z), metres from the middle of the map. e, open: as at() gives them; meet: how squarely this side faces the swell.
    u: where in the wave (0 at the crest), y: metres it lifts the water, push: metres it carries the water inwards */
export function breaker(noise,x,z,{e,open,meet,t,tide,swell,T=12},out={}){
  const high=clamp(tide/.9+.5),es=e-(high-.5)*36,ex=sst(-.45,.60,meet)*mix(.16,1,open);
  const along=noise(x/1700,z/1700,3.5,0)*2.6+noise(x/420,z/420,4.2,1)*.35,part=sst(.22,.70,noise(x/760+t*.0016,z/760+t*.0016,3,0)),big=swell/1.6,
    sets=.64+.36*Math.sin(t*.05235988+noise(x/2600,z/2600,4,0)*9+z*.0011),hard=ex*sets*(.50+.75*part)*mix(.45,1,min(big,1))*sqrt(max(big,.2))*mix(1.20,.80,high);
  let u=(t-travel(e))/T+along*2;u-=floor(u);
  const sh=sst(-55,8,es),pass=mix(.05,.24,high)*exp(-max(es-80,0)/mix(60,190,high)),shelf=mix(.15,.28,high);
  const H=min(hard,1.5)*1.55*(es<80?mix(sst(-190,8,es)*.98,shelf,sst(14,80,es)):pass/mix(.05,.24,high)*shelf)*sst(130,60,es);
  out.u=u;out.y=0;out.push=0;
  if(es>-195&&H>.01){const h=mix(.5+.5*cos(6.28318*u),u<.5?exp(-u*6.5):sst(.885,1,u),sh);out.y=H*(h-mix(.5,.22,sh));out.push=H*h*h*1.15*sh}
  return out}
