// Calling an airport vehicle at Velana: which one comes, and where it can stand without touching anything. Nothing new is made, so it costs no memory.
export const KINDS=[['fuel','Fuel truck',/fuel/],['tug','Pushback tug',/pushback/],['stairs','Stair truck',/stair/],['catering','Catering truck',/catering/],['baggage','Baggage tractor',/baggage/],['loader','Cargo loader',/loader/],['van','Crew van',/crew/]];
/** The vehicle of this kind that is free: one that only waits before one on its rounds, then the nearest. */
export function pick(cars,re,at,busy){
 const d=c=>Math.hypot(c.g.position.x-at.x,c.g.position.z-at.z);
 return cars.filter(c=>re.test(c.label)&&!busy(c)).sort((a,b)=>(a.ai?1:0)-(b.ai?1:0)||d(a)-d(b))[0]||null;
}
/** The first free place round a point. `clear(x,z,yaw)` says if it is free, `want(x,z,yaw)` if it is a useful one; without a useful one the first free one is taken. */
export function place(at,look,len,near,clear,want=null){
 let first=null;
 for(let r=near;r<near+34;r+=3)for(let i=0;i<16;i++){
  const a=look+(i%2?-1:1)*Math.ceil(i/2)*Math.PI/8,x=at.x+Math.sin(a)*(r+len*.2),z=at.z+Math.cos(a)*(r+len*.2);
  for(const yaw of [a+Math.PI/2,a]){if(want&&first&&!want(x,z,yaw))continue;if(!clear(x,z,yaw))continue;const s={x,z,yaw};if(!want||want(x,z,yaw))return s;first??=s;}}
 return first;
}
/** Points under a vehicle that must be free: along both sides and the middle. */
export function footprint(x,z,yaw,len,wid,back=0){
 const s=Math.sin(yaw),k=Math.cos(yaw),out=[],n=Math.max(2,Math.ceil((len+back)/2.2));
 for(let i=0;i<=n;i++){const l=len/2+.4-(len+back+.8)*i/n;for(const w of [-wid/2-.3,0,wid/2+.3])out.push([x+s*l+k*w,z+k*l-s*w]);}
 return out;
}
/** Is a point inside the outline of a plane that stands at (px,pz)? Body, wing and tail, with a little room. */
export function overPlane(x,z,px,pz,yaw,nose,span){
 const dx=x-px,dz=z-pz,a=Math.abs(dx*Math.cos(yaw)-dz*Math.sin(yaw)),b=dx*Math.sin(yaw)+dz*Math.cos(yaw);
 return a<3.4&&b<nose+1.2&&b>-nose*1.35||a<span/2+1&&b<nose*.42&&b>-nose*.42||a<span*.24&&b<-nose*.75&&b>-nose*1.4;
}
/** Do two outlines on the ground touch? Each one: x, z, yaw, length, width, extra length behind (carts). */
export function touch(a,b){
 const box=([x,z,yaw,len,wid,back=0])=>{const s=Math.sin(yaw),k=Math.cos(yaw),m=-back/2;return {c:[x+s*m,z+k*m],u:[[s,k],[k,-s]],h:[(len+back)/2+.35,wid/2+.35]};},A=box(a),B=box(b),d=[B.c[0]-A.c[0],B.c[1]-A.c[1]];
 for(const ax of [...A.u,...B.u]){const r=Q=>Q.h.reduce((n,h,i)=>n+h*Math.abs(Q.u[i][0]*ax[0]+Q.u[i][1]*ax[1]),0);if(Math.abs(d[0]*ax[0]+d[1]*ax[1])>r(A)+r(B))return false;}
 return true;
}
