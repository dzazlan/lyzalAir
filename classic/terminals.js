// The two other terminals of Velana: the seaplane terminal, whose outside the map already draws, and Terminal 2, which stands here as a light shell.
// Their insides are built only while someone is near and are thrown away afterwards, like that of Terminal 1.
import * as T from './lib/three.module.min.js';
import {mergeGeometries} from './lib/jsm/utils/BufferGeometryUtils.js';
import {createInterior,inside as within} from './terminal-one.js?v=10.15.0';
import {carryOn} from './terminal.js?v=10.15.0';
import {planSea,SEA_OUT} from './terminal-sea.js?v=10.13.0';
import {planDom,ARRIVALS,DEPARTURES,DOM_DOORS} from './terminal-dom.js?v=10.15.0';
export function buildHalls({scene,airportWalk,blockMeshes=[],datum,rooms=()=>{}}){
 const root=new T.Group();root.name='Velana_Halls';root.position.set(-datum.X,0,-datum.Z);scene.add(root);root.updateMatrixWorld(true);
 const shell=new T.Group();shell.name='Terminal_2_Shell';root.add(shell);
 const M={wall:new T.MeshStandardMaterial({color:0xd6d4cb,roughness:.6,name:'T2_wall'}),dark:new T.MeshStandardMaterial({color:0x2a4754,roughness:.25,metalness:.4,name:'T2_window'}),glass:new T.MeshStandardMaterial({color:0x9dd7df,transparent:true,opacity:.4,metalness:.2,roughness:.14,depthWrite:false,name:'T2_glass'}),roof:new T.MeshStandardMaterial({color:0x7f93ab,roughness:.5,metalness:.25,name:'T2_roof'})};
 const parts={wall:[],dark:[],glass:[],roof:[]},GY=-.4;
 const slab=(m,ax,az,bx,bz,y0,y1,t)=>{const l=Math.hypot(bx-ax,bz-az);if(l<.05||y1-y0<.05)return;parts[m].push(new T.BoxGeometry(l,y1-y0,t).rotateY(-Math.atan2(bz-az,bx-ax)).translate((ax+bx)/2,(y0+y1)/2,(az+bz)/2));};
 /** one side of a building: gaps for the doors, glass or wall below, a strip of windows above */
 const side=(a,b,h,{gaps=[],w=3,glass=true}={})=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1]),P=t=>[a[0]+(b[0]-a[0])*t/l,a[1]+(b[1]-a[1])*t/l],put=(m,u,v,y0,y1,t)=>slab(m,...P(u),...P(v),y0,y1,t);let c=0;
  for(const g of [...gaps].sort((p,q)=>p-q).concat([null])){const e=g===null?l:g-w/2;if(e-c>.05){if(glass){put('wall',c,e,GY,.75,.34);put('glass',c,e,.75,4.2,.16);for(let q=c;q<e+.01;q+=Math.max(2,(e-c)/Math.max(1,Math.round((e-c)/4.2))))put('wall',Math.max(0,q-.09),Math.min(l,q+.09),.7,4.2,.3);}else put('wall',c,e,GY,4.2,.3);}if(g!==null){put('dark',g-w/2-.12,g-w/2,GY,3.2,.4);put('dark',g+w/2,g+w/2+.12,GY,3.2,.4);put('glass',g-w/2,g+w/2,3.2,4.2,.16);c=g+w/2;}}
  put('wall',0,l,4.2,h,.3);put('dark',.6,l-.6,h-3.4,h-1.7,.36);};
 const HA=10.6,HD=10.6,D=DEPARTURES,A=ARRIVALS;
 side(A[0],A[1],HA,{glass:false});side(A[1],A[2],HA,{gaps:[DOM_DOORS.apron-276],w:4,glass:false});side(A[2],A[3],HA,{glass:false});side(A[3],A[0],HA,{gaps:[392.4-DOM_DOORS.exit],w:6,glass:false});
 side(D[0],D[1],HD,{gaps:DOM_DOORS.entry.map(x=>x+302.4),w:2.6});side(D[1],D[2],HD,{glass:false});side(D[2],D[3],HD,{glass:false});side(D[3],D[4],HD,{glass:false});side(D[4],D[5],HD);side(D[5],D[6],HD,{gaps:DOM_DOORS.gates.map(z=>z-399.8),w:2.6});side(D[6],D[7],HD);side(D[7],D[8],HD,{glass:false});side(D[8],D[9],HD,{glass:false});side(D[9],D[0],HD);
 // the wings behind it, closed
 for(const w of [[[-302.4,441.6],[-302.4,459.4],[-278.3,459.4],[-278.3,441.6]],[[-254.4,441.6],[-254.1,490.2],[-240,490.2],[-241,441.6]]])for(let q=0;q<3;q++)side(w[q],w[q+1],HD-.8,{glass:false});
 // low ridged roofs, as from above
 const ridge=(x0,x1,z0,z1,h,up,alongX)=>{const p=[],ix=[],e=.5,mx=(x0+x1)/2,mz=(z0+z1)/2,q=(a,b,c,d)=>{const n=p.length/3;p.push(...a,...b,...c,...d);ix.push(n,n+1,n+2,n,n+2,n+3);};
  if(alongX){q([x0-e,h,z1+e],[x1+e,h,z1+e],[x1+e,h+up,mz],[x0-e,h+up,mz]);q([x1+e,h,z0-e],[x0-e,h,z0-e],[x0-e,h+up,mz],[x1+e,h+up,mz]);q([x0-e,h,z0-e],[x0-e,h,z1+e],[x0-e,h+up,mz],[x0-e,h+up,mz]);q([x1+e,h,z1+e],[x1+e,h,z0-e],[x1+e,h+up,mz],[x1+e,h+up,mz]);}
  else{q([x1+e,h,z1+e],[x1+e,h,z0-e],[mx,h+up,z0-e],[mx,h+up,z1+e]);q([x0-e,h,z0-e],[x0-e,h,z1+e],[mx,h+up,z1+e],[mx,h+up,z0-e]);q([x0-e,h,z1+e],[x1+e,h,z1+e],[mx,h+up,z1+e],[mx,h+up,z1+e]);q([x1+e,h,z0-e],[x0-e,h,z0-e],[mx,h+up,z0-e],[mx,h+up,z0-e]);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(p.length/3*2),2));parts.roof.push(g);};
 ridge(-207.4,-173.2,276,392.4,HA,2.6,false);ridge(-302.4,-229.8,401.6,441.6,HD,2.4,true);ridge(-229.8,-197.9,393.4,441.6,HD,2.2,true);ridge(-197.9,-170.2,399.8,455.6,HD,2,false);ridge(-302.4,-278.3,441.6,459.4,HD-.8,1,true);ridge(-254.4,-240,441.6,490.2,HD-.8,1,false);
 for(const m in parts){const g=mergeGeometries(parts[m]);parts[m].forEach(q=>q.dispose());const o=new T.Mesh(g,M[m]);o.name='T2_shell_'+m;o.castShadow=m==='wall'||m==='roof';o.receiveShadow=true;shell.add(o);if(m!=='roof'){g.computeBoundsTree?.();airportWalk.push(o);blockMeshes.push(o);}}
 root.updateMatrixWorld(true);
 const hall=(name,plan,polys,box,near)=>{const g=new T.Group();g.name=name;root.add(g);g.updateMatrixWorld(true);const it=createInterior({group:g,airportWalk,plan,offset:[-datum.X,-datum.Z]}),b=new T.Box3(new T.Vector3(box[0]-datum.X,-1,box[2]-datum.Z),new T.Vector3(box[1]-datum.X,24,box[3]-datum.Z)),out=(p,m,up)=>p.x<b.min.x-m||p.x>b.max.x+m||p.z<b.min.z-m||p.z>b.max.z+m||p.y>up;
  return {name,interior:it,box:b,contains:p=>(p.y===undefined||p.y<20)&&polys.some(q=>within(q,p.x+datum.X,p.z+datum.Z)),
   update(c){if(!out(c,near,45))it.tick();else if(out(c,300,220))it.drop();g.visible=!out(c,near+20,60);it.detail(!out(c,30,24));}};};
 const sea=hall('Seaplane_Terminal',planSea,[SEA_OUT],[556,645,36,124],60),dom=hall('Terminal_2',planDom,[ARRIVALS,DEPARTURES],[-311,-169,290.6,460],80);
 return {root,shell,sea,dom,list:[sea,dom],toWorld:(X,Z)=>[X-datum.X,Z-datum.Z],
  contains:p=>sea.contains(p)||dom.contains(p),
  clear:(x,z)=>[sea,dom].some(h=>x>h.box.min.x&&x<h.box.max.x&&z>h.box.min.z&&z<h.box.max.z),
  carry(p,dt){return carryOn(sea.interior.moves,p,dt);},
  update(cam){shell.visible=cam.distanceToSquared(sm)<6500**2;for(const h of [sea,dom])h.update(cam);rooms(sea.interior.ready&&sea.interior.stats().meshes>0&&sea.box.distanceToPoint(cam)<80);},
  actions(p){const h=sea.contains(p)?sea:dom.box.containsPoint(p)?dom:null;return h?h.interior.actions:[];}};
}
const sm=new T.Vector3(-440,0,970);
