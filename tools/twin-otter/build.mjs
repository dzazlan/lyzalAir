import {io} from './ls.mjs';import {Accessor} from '@gltf-transform/core';import {prune,dedup,weld,draco,simplify} from '@gltf-transform/functions';import fs from 'fs';
const SRC='/home/claude/dzazlan/lyzalair/classic/models/TwinOtter.glb',OZ=-.72,F=(x,y,z)=>[-y,z,-x+OZ];   // FlightGear axis file order (x back, y right, z up) to ours
const KEEP=/^(Cabin_(Bulkheads|Ceiling|Floor|Seats)|Cockpit_)/;
const qx=(ax,a)=>{const s=Math.sin(a/2);return [ax[0]*s,ax[1]*s,ax[2]*s,Math.cos(a/2)]},norm=v=>{const l=Math.hypot(...v);return v.map(x=>x/l)};
function rot(q,v,inv){let [x,y,z,w]=q;if(inv){x=-x;y=-y;z=-z;}const [a,b,c]=v,tx=2*(y*c-z*b),ty=2*(z*a-x*c),tz=2*(x*b-y*a);return [a+w*tx+y*tz-z*ty,b+w*ty+z*tx-x*tz,c+w*tz+x*ty-y*tx];}
const mul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
for(const kind of ['wheel','float']){
 const parts=JSON.parse(fs.readFileSync(`../${kind}.json`)),d=await io.read(SRC),r=d.getRoot(),by=n=>r.listNodes().find(x=>x.getName()===n),mats=Object.fromEntries(r.listMaterials().map(m=>[m.getName(),m])),buf=r.listBuffers()[0],top=by('TwinOtter');
 mats.Window_Glass.setDoubleSided(false);
 const wing=.053,dl=qx([0,0,1],wing),dr=qx([0,0,1],-wing),rq=qx([1,0,0],-Math.atan2(.324,.946));
 const piv={FlapVane_L:[F(.489,-.92,.576),dl],FlapVane_R:[F(.489,.92,.576),dr],Flap_L:[F(.594,-.913,.913),dl,'FlapVane_L'],Flap_R:[F(.594,.913,.913),dr,'FlapVane_R'],Aileron_L:[F(.592,-6.04,1.181),dl,'FlapVane_L'],Aileron_R:[F(.592,6.04,1.181),dr,'FlapVane_R'],
  Elevator:[F(7.593,0,1.186)],Rudder:[F(8.087,0,1.995),rq],Prop_L:[F(-2.66,-2.857,1.012)],Prop_R:[F(-2.66,2.857,1.012)],Door_Crew_L:[F(-3.913,-.825,.0086)],Door_Crew_R:[F(-3.913,.822,.0086)],Door_Exit_R:[[-.64,.80,-2.95]],Door_Pax_L:[F(2.559,-.768,.039)]};
 for(const n of r.listNodes()){const k=n.getName(),m=n.getMesh();if(m&&!KEEP.test(k)){n.setMesh(null);}
  if(KEEP.test(k)){n.setScale([/Cockpit_(Interior|Screens)/.test(k)?.93:.915,1,1]);}}
 const W={};   // world pose of each hinge
 for(const [k,[t,q=[0,0,0,1],up]] of Object.entries(piv)){const n=by(k+'_Pivot');n.setExtras({});if(up){const U=W[up],par=by(up+'_Pivot');par.addChild(n);n.setTranslation(rot(U.q,t.map((x,i)=>x-U.t[i]),true));n.setRotation(mul([-U.q[0],-U.q[1],-U.q[2],U.q[3]],q));}else{top.addChild(n);n.setTranslation(t);n.setRotation(q);}W[k]={t,q};}
 for(const [k,ms] of Object.entries(parts)){
  let n=by(k);if(!n){n=d.createNode(k);top.addChild(n);}const mesh=d.createMesh(k),w=W[k];
  if(!w&&n.getParentNode()!==top)top.addChild(n);
  for(const [mn,a] of Object.entries(ms)){const c=a.p.length,P=new Float32Array(a.p),N=new Float32Array(a.n);if(w)for(let i=0;i<c;i+=3){P.set(rot(w.q,[P[i]-w.t[0],P[i+1]-w.t[1],P[i+2]-w.t[2]],true),i);N.set(rot(w.q,[N[i],N[i+1],N[i+2]],true),i);}
   if(!mats[mn])throw mn;mesh.addPrimitive(d.createPrimitive().setMaterial(mats[mn]).setAttribute('POSITION',d.createAccessor().setType('VEC3').setArray(P).setBuffer(buf)).setAttribute('NORMAL',d.createAccessor().setType('VEC3').setArray(N).setBuffer(buf)));}
  n.setMesh(mesh);}
 for(const n of r.listNodes())if(n!==top&&!n.getMesh()&&!n.listChildren().length&&!/_Pivot$/.test(n.getName()))n.dispose();
 const ys=k=>Math.min(...Object.values(parts[k]).flatMap(m=>m.p.filter((_,i)=>i%3==1)));
 r.getAsset().copyright='Outside: DHC-6 Twin Otter of FlightGear (GPL 2), changed for Lyzal Air. Cabin and cockpit: Lyzal Air.';
 top.setName(kind==='wheel'?'TwinOtter':'Floatplane');
 top.setExtras(kind==='wheel'?{ground_offset_m:+(-ys('Gear_Main_L')).toFixed(3),length_m:15.77}:{ground_offset_m:2.39,water_offset_m:1.86,length_m:15.09});
 await d.transform(weld(),dedup(),prune({keepLeaves:true}),draco({quantizePosition:14,quantizeNormal:9}));
 const f=kind==='wheel'?'TwinOtter':'Floatplane';await io.write(`${f}.glb`,d);console.log(f,fs.statSync(f+'.glb').size,JSON.stringify(top.getExtras()));}
