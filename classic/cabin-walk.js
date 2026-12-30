// Walking inside aircraft. cabin-paths.json holds, for every cabin, the floor a person can really stand on (worked out from the
// model itself: seats, galleys, walls and low ceilings are left out, and so are gaps too tight to stand in). Inside a cabin the
// walker keeps to that floor and is led along the aisle, so nobody climbs a seat or gets wedged between two.
const D2R=Math.PI/180,TURN=[0,12,25,38,52,68];
export function createCabinWalk({THREE,data}){
 const R=data.R,maps={},L=new THREE.Vector3(),W=new THREE.Vector3(),Q=new THREE.Quaternion(),UPV=new THREE.Vector3();
 const map=id=>{if(id in maps)return maps[id];const d=data.planes[id];if(!d)return maps[id]=null;const a=new Uint8Array(d.w*d.h);let o=0;for(let n=0;n<d.m.length;n+=2){a.fill(d.m[n],o,o+d.m[n+1]);o+=d.m[n+1];}return maps[id]={...d,a};};
 // height of the floor at a spot of the cabin, or null where nobody can stand
 const floor=(m,x,z)=>{const i=Math.round(x/R)-m.i,k=Math.round(z/R)-m.k;if(i<0||k<0||i>=m.w||k>=m.h)return null;const v=m.a[k*m.w+i];return v?m.y+(v-100)*.02:null;};
 const nearest=(m,x,z,far)=>{let b=null,bd=far*far;const ci=Math.round(x/R),ck=Math.round(z/R),n=Math.ceil(far/R);for(let k=ck-n;k<=ck+n;k++)for(let i=ci-n;i<=ci+n;i++){const X=i*R,Z=k*R,d=(X-x)**2+(Z-z)**2;if(d<bd&&floor(m,X,Z)!==null){bd=d;b=[X,Z];}}return b;};
 // how far every spot is from the nose end (or the tail end), measured along the floor
 const way=(m,up)=>{const key=up?'nose':'tail';if(m[key])return m[key];const f=new Float32Array(m.w*m.h).fill(1e9);let b=-1,bs=-1e9;for(let n=0;n<f.length;n++)if(m.a[n]){const x=Math.abs((n%m.w+m.i)*R),z=((n/m.w|0)+m.k)*R,v=(up?z:-z)-x;if(v>bs){bs=v;b=n;}}
  f[b]=0;let q=[b];while(q.length){const nx=[];for(const n of q){const i=n%m.w,k=n/m.w|0;for(let e=-1;e<2;e++)for(let c=-1;c<2;c++){const I=i+c,K=k+e;if((!c&&!e)||I<0||K<0||I>=m.w||K>=m.h)continue;const o=K*m.w+I,d=f[n]+(c&&e?1.414:1)*R;if(m.a[o]&&d<f[o]-1e-4){f[o]=d;nx.push(o);}}}q=nx;}
  return m[key]=f;};
 const at=(m,f,x,z)=>{const i=Math.round(x/R)-m.i,k=Math.round(z/R)-m.k;return i<0||k<0||i>=m.w||k>=m.h?1e9:f[k*m.w+i];};
 // the way through an open outside door, from the cabin floor to just outside the sill
 const gate=(P,x,z)=>{for(const n in P.doorInfo){const d=P.doorInfo[n];if(!d.entry||!P.doors[n]||/Exit/.test(n))continue;const s=Math.sign(d.c.x)||1,a=x*s,w=Math.abs(d.c.x);if(Math.abs(z-d.c.z)<.34&&a>w-.8&&a<w+.45)return d;}return null;};
 const level=P=>UPV.set(0,1,0).applyQuaternion(P.root.quaternion).y>.985;
 const local=(P,p)=>P.root.worldToLocal(L.copy(p));
 const ramp=P=>P.doors.Door_Ramp;
 const api={
  /** The plane whose cabin floor this point stands on, or null. */
  inside(planes,p){for(const P of planes){const m=map(P.modelId);if(!m||!level(P)||P.wrecked)continue;const l=local(P,p);if(Math.abs(l.y-m.y)>.55)continue;if(floor(m,l.x,l.z)!==null||gate(P,l.x,l.z))return P;}return null;},
  /** Puts the walker on the nearest free floor of a cabin. */
  settle(P,w,far=1.6){const m=map(P.modelId);if(!m||!level(P))return false;const l=local(P,w.pos).clone();if(Math.abs(l.y-m.y)>1)return false;const n=nearest(m,l.x,l.z,far);if(!n)return false;w.pos.copy(P.root.localToWorld(W.set(n[0],floor(m,n[0],n[1]),n[1])));w.vy=0;w.onGround=true;w.cabin=P;return true;},
  /** One step. Returns false when the walker is not in a cabin, and ordinary walking should be used. */
  step(planes,w,dir,dist,dt,{ground,closed,open}={}){
   if(!dir)w.route=null;
   let P=api.inside(planes,w.pos);
   if(!P&&w.cabin&&planes.includes(w.cabin)){   // was inside a moment ago and slipped off the floor: back onto it
    const m=map(w.cabin.modelId),l=m&&level(w.cabin)?local(w.cabin,w.pos):null,out=l&&(ramp(w.cabin)&&l.z<(m.k+4)*R||Object.values(w.cabin.doorInfo).some(d=>d.entry&&Math.abs(l.z-d.c.z)<.8&&Math.abs(l.x)>Math.abs(d.c.x)));
    if(l&&!out&&Math.abs(l.y-m.y)<.7&&api.settle(w.cabin,w,.6))P=w.cabin;
   }
   w.cabin=P;if(!P)return false;
   const m=map(P.modelId),l=local(P,w.pos).clone();let moved=0;
   if(dir&&dist>0){
    const v=W.copy(dir).applyQuaternion(Q.copy(P.root.quaternion).invert());let a0=Math.atan2(v.x,v.z);
    if(ramp(P)&&l.z<(m.k+4)*R&&v.z<-.2){w.cabin=null;return false;}   // down the cargo ramp
    const vx=Math.sin(a0),vz=Math.cos(a0),side=Math.abs(vx)>.6,long=Math.abs(vz)>.5?Math.sign(vz):0;
    if(side&&floor(m,l.x,l.z)===null){const d=gate(P,l.x,l.z),q=d&&(Math.sign(d.c.x)||1);if(d&&vx*q>.6&&l.x*q>Math.abs(d.c.x)+.12){w.cabin=null;return false;}}   // over the sill and on the way out: the stairs, the truck or the bridge carry him from here
    const ok=(x,z)=>floor(m,x,z)!==null||(side&&!!gate(P,x,z));
    let shut=false;   // a closed door ahead: cabin and cockpit doors open by themselves, the others stop you
    const door=closed?.(P,w.pos,dir);if(door){if(/Cockpit|Cabin|Inner/.test(door))open?.(P,door);else if(side)dist=0;else shut=true;}
    let left=Math.min(dist,.5);
    while(left>1e-4){
     const s=Math.min(.05,left);left-=s;let best=null;
     const here=floor(m,l.x,l.z)!==null;
     if(!here&&!side){const n=nearest(m,l.x,l.z,1);if(n){const q=Math.hypot(n[0]-l.x,n[1]-l.z)||1;best=[(n[0]-l.x)/q,(n[1]-l.z)/q,1];}}   // in a doorway, but not going out: back to the cabin
     else{
      const fld=long&&here?way(m,long>0):null,far=fld?at(m,fld,l.x,l.z):0;
      if(w.route&&(!fld||w.route.up!==long||far<=w.route.to))w.route=null;
      if(shut&&fld&&!w.route&&far>.2)w.route={up:long,to:far-.8};
      if(!w.route)for(const t of fld?[0,12,25]:TURN){let pick=null,score=-1;
       for(const g of t?[w.side||1,-(w.side||1)]:[1]){const a=a0+g*t*D2R,sx=Math.sin(a),cz=Math.cos(a);if(!ok(l.x+sx*s,l.z+cz*s)||!ok(l.x+sx*.13,l.z+cz*.13))continue;
        let n=0;for(let q=.2;q<=.8&&ok(l.x+sx*q,l.z+cz*q);q+=.1)n++;if(n>score){score=n;pick=[sx,cz,Math.max(.4,Math.cos(t*D2R)),g];}}
       if(pick){best=pick;if(t)w.side=pick[3];break;}}
      if(!best&&fld&&far>.2){   // something is in the way: follow the cabin's own route to that end, for a stretch
       if(!w.route)w.route={up:long,to:far-.8};
       let low=far;for(let q=0;q<16;q++){const a=q*Math.PI/8,sx=Math.sin(a),cz=Math.cos(a);if(!ok(l.x+sx*s,l.z+cz*s)||floor(m,l.x+sx*s,l.z+cz*s)===null)continue;const v=at(m,fld,l.x+sx*.16,l.z+cz*.16);if(v<low-1e-3){low=v;best=[sx,cz,.9];}}
       if(!best){const n=nearest(m,Math.round(l.x/R)*R,Math.round(l.z/R)*R,.2);let b=null,bv=far;for(let k=-1;k<2;k++)for(let e=-1;e<2;e++){const X=(Math.round(l.x/R)+e)*R,Z=(Math.round(l.z/R)+k)*R,v=at(m,fld,X,Z);if(v<bv){bv=v;b=[X,Z];}}b??=n;if(b){const q=Math.hypot(b[0]-l.x,b[1]-l.z);if(q>1e-3)best=[(b[0]-l.x)/q,(b[1]-l.z)/q,Math.min(1,q/s)];}}
      }
     }
     if(!best)break;
     l.x+=best[0]*s*best[2];l.z+=best[1]*s*best[2];moved+=s*best[2];
    }
   }
   const f=floor(m,l.x,l.z);let y=f;
   if(f===null){const g=gate(P,l.x,l.z);const under=ground?.(P.root.localToWorld(W.set(l.x,l.y,l.z)));y=under??null;const wy=P.root.localToWorld(W.set(l.x,g?g.sill:l.y,l.z)).y;y=y!==null&&Math.abs(y-wy)<.13?y:wy;}
   else y=P.root.localToWorld(W.set(l.x,f,l.z)).y;
   P.root.localToWorld(W.set(l.x,l.y,l.z));w.pos.x=W.x;w.pos.z=W.z;
   if(w.vy>0||w.pos.y>y+.3){w.vy-=9.81*dt;w.pos.y=Math.min(w.pos.y+w.vy*dt,y+.28);if(w.pos.y<=y){w.pos.y=y;w.vy=0;}w.onGround=w.vy===0;}
   else{w.pos.y+=Math.max(-2.2*dt,Math.min(2.2*dt,y-w.pos.y));w.vy=0;w.onGround=true;}
   w.moved=moved;return true;
  },
  map,floor,
 };
 return api;
}
