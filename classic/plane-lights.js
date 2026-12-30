// Where the lights sit on each model: taken from the model's own lamps and its own surface, never from a rule of thumb.
const kept=new WeakMap();
export function lightPoints(P,THREE){
 if(kept.has(P))return kept.get(P);
 const V=()=>new THREE.Vector3(),root=P.root,v=V(),props=new Set(),lamp={};root.updateMatrixWorld(true);
 const inv=root.matrixWorld.clone().invert(),m=new THREE.Matrix4(),pts=[];
 const spin=P.actions?.[P.spec.spin];if(spin)for(const t of spin.getClip().tracks){const o=root.getObjectByName(t.name.split('.')[0]);if(o)props.add(o);}
 const skip=o=>{if(o.userData.fx||o.userData.trim||P.interior?.includes(o))return true;for(let n=o;n&&n!==root;n=n.parent)if(props.has(n)||/^(DistantAirframe|Boarding_Stairs)$|Prop|Gear|Wheel|Strut|Rudder|Elevator|Contact|Shadow|Antenna|Wiper/i.test(n.name))return true;return false;};
 root.traverse(o=>{if(!o.isMesh||!o.geometry.attributes.position)return;const a=o.geometry.attributes.position,nav=/^Nav_(L|R|Tail)$/.exec(o.name);if(!nav&&skip(o))return;
  m.multiplyMatrices(inv,o.matrixWorld);if(nav){const b=new THREE.Box3();for(let i=0;i<a.count;i++)b.expandByPoint(v.fromBufferAttribute(a,i).applyMatrix4(m));lamp[nav[1]]=b.getCenter(V());return;}
  const step=Math.max(1,Math.floor(a.count/12000));for(let i=0;i<a.count;i+=step){v.fromBufferAttribute(a,i).applyMatrix4(m);pts.push(v.x,v.y,v.z);}});
 let maxX=0,z0=1e9,z1=-1e9;for(let i=0;i<pts.length;i+=3){maxX=Math.max(maxX,Math.abs(pts[i]));z0=Math.min(z0,pts[i+2]);z1=Math.max(z1,pts[i+2]);}
 const each=f=>{for(let i=0;i<pts.length;i+=3)f(pts[i],pts[i+1],pts[i+2]);};
 const snap=p=>{let d=1e9,b=p.clone();each((x,y,z)=>{const e=(x-p.x)**2+(y-p.y)**2+(z-p.z)**2;if(e<d){d=e;b.set(x,y,z);}});return b;};
 const best=(ok,score)=>{let s=-1e9,b=null;each((x,y,z)=>{if(!ok(x,y,z))return;const k=score(x,y,z);if(k>s){s=k;(b??=V()).set(x,y,z);}});return b;};
 const tip=s=>{const c=V();let n=0;each((x,y,z)=>{if(s*x>maxX-.2){c.x+=x;c.y+=y;c.z+=z;n++;}});return c.divideScalar(Math.max(1,n));};
 const len=z1-z0,mid=(z0+z1)/2,L=snap(lamp.L||tip(1)),R=snap(lamp.R||tip(-1));
 const tail=lamp.Tail?snap(lamp.Tail):best(x=>Math.abs(x)<.35,(x,y,z)=>-z)||V().set(0,0,z0);
 const middle=(x,y,z)=>Math.abs(x)<.3&&Math.abs(z-mid)<len*.16,top=best(middle,(x,y)=>y)||V(),bottom=best(middle,(x,y)=>-y)||V();
 const under=best((x,y,z)=>Math.abs(x)<.3&&Math.abs(z-(z1-len*.1))<len*.03,(x,y)=>-y)||V().set(0,0,z1);
 top.x=bottom.x=under.x=tail.x=0;L.x+=.03;R.x-=.03;top.y+=.04;bottom.y-=.04;tail.z-=.04;under.y-=.03;
 const out={left:L,right:R,tail,top,bottom,landing:under};kept.set(P,out);return out;
}
