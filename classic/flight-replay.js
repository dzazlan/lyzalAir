// Compact ring buffer of flight poses, damage and detached-part poses.
// Three minutes at 10 Hz; never retains a growing per-frame scene history.
export class FlightRecorder{
 constructor(seconds=180,hz=10){this.hz=hz;this.capacity=seconds*hz;this.frames=new Array(this.capacity);this.clear();}
 clear(){this.index=0;this.count=0;this.elapsed=0;this.clock=0;this.plane=null;}
 add(P,debris,dt){
   if(!P)return;if(this.plane!==P){this.clear();this.plane=P;}
   this.clock+=dt;this.elapsed+=dt;if(this.count&&this.elapsed<1/this.hz)return;
   this.elapsed%=1/this.hz;
   const detached=[...new Set(P.meshes.filter(m=>m.userData.damageOriginal).map(m=>m.userData.replayKey).filter(Boolean))];
   this.frames[this.index]={time:this.clock,p:P.root.position.toArray(),q:P.root.quaternion.toArray(),damage:{...P.damage},gear:P.actions?.GearRetract?.time,detached,
     parts:debris.filter(d=>d.P===P).map(d=>({id:d.id,p:d.mesh.position.toArray(),q:d.mesh.quaternion.toArray(),v:d.mesh.visible}))};
   this.index=(this.index+1)%this.capacity;this.count=Math.min(this.count+1,this.capacity);
 }
 snapshot(){return Array.from({length:this.count},(_,i)=>this.frames[(this.index-this.count+i+this.capacity)%this.capacity]);}
}
export function sampleFlight(frames,t){
 if(!frames.length)return null;
 let lo=0,hi=frames.length-1;const target=frames[0].time+t;
 while(lo<hi){const mid=Math.floor((lo+hi+1)/2);if(frames[mid].time<=target)lo=mid;else hi=mid-1;}
 const a=frames[lo],b=frames[Math.min(lo+1,frames.length-1)];return {a,b,mix:a===b?0:Math.max(0,Math.min(1,(target-a.time)/(b.time-a.time)))};
}
