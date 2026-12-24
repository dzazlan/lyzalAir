// Terminal coordinate conventions: layout Y is north, Three.js Z is south.
export const UPPER_FLOOR = 5.25;
export const isTerminalGate = id => /^T1-[1-6]$/.test(id);
export const gatePortal = s => ({id:s.id, x:-392, z:-s.y+8, wing:s.class, stand:s});
export const gateCenter = (s,nose) => {
 const h=s.heading_deg*Math.PI/180;
 return {x:s.x-Math.sin(h)*nose,z:-s.y+Math.cos(h)*nose};
};
export function gateFits(spec,stand) {
 return isTerminalGate(stand.id) && !!spec.jet && spec.span <= (stand.class==='E'?65:36);
}
export function freeGates(layout,spec,reserved,occupied) {
 return layout.stands.filter(s=>gateFits(spec,s)&&!reserved.has(s.id)&&!occupied.has(s.id));
}
export function dockTarget(THREE,P,stand) {
 if(!P?.root||P.wrecked||P.root.visible===false)return null;
 const d=P.doorInfo?.[P.spec.stairs||'Door_1L'];
 if(!d?.entry||d.c.x<=0)return null;
 const mark=gateCenter(stand,P.noseZ);
 if(Math.hypot(P.root.position.x-mark.x,P.root.position.z-mark.z)>1.8)return null;
 const f=new THREE.Vector3(0,0,1).applyQuaternion(P.root.quaternion);
 if(f.x>-.985||Math.abs(f.y)>.06)return null;
 P.root.updateMatrixWorld(true);
 const p=new THREE.Vector3(d.c.x+.035,d.sill-.015,d.c.z).applyMatrix4(P.root.matrixWorld);
 // The doorway must face the passenger bridge, with a usable sill height.
 if(p.x<-389||p.x>-353||Math.abs(p.z+stand.y)>8||p.y<1.4||p.y>7)return null;
 return p;
}
export function runwayKey(R){return R?.ap?.name||R?.L?.name||'';}
export function taxiExit(layout,L,X,Y){
 const h=L.hdg*Math.PI/180,fx=Math.sin(h),fy=Math.cos(h);
 const along=p=>p[0]*fx+p[1]*fy,here=along([X,Y]);
 const exits=Object.values(layout.taxi_nodes).map(p=>Math.abs(p[0][0])<30?p:p.slice().reverse())
 .filter(p=>along(p[0])>here+20&&(p[1][0]-p[0][0])*fx+(p[1][1]-p[0][1])*fy>=-10)
 .sort((a,b)=>along(a[0])-along(b[0]));
 return exits[0]||null;
}
