// Dry gear-up contact: energy dissipates into the skin rather than wheel brakes.
// Heights and propeller sweep are measured on the actual loaded airframe.
export function contactProfile(T,P){
  P.root.updateMatrixWorld(true);
  const inv=P.root.matrixWorld.clone().invert(), v=new T.Vector3(), mat=new T.Matrix4();
  let low=Infinity;const nacelles={engineL:Infinity,engineR:Infinity};
  for(const m of P.meshes){
    if(P.interior.includes(m))continue;
    let body=false, excluded=false,engine=null;
    for(let n=m;n&&n!==P.root;n=n.parent){
      const side=n.name.match(/^(?:Nacelle|Engine)_([LR])(?:_|$)/i)?.[1];if(side)engine='engine'+side.toUpperCase();
      if(/^(Gear|Wheel|Prop|Fan|Nacelle|Engine|Wing|Flap|Aileron|Door|Cabin|Cockpit)/i.test(n.name))excluded=true;
      if(n.userData.section==='body'||n.userData.section==='nose'||/^Fuselage|^Belly_Fairing|^Float/i.test(n.name))body=true;
    }
    if((!body||excluded)&&!(P.spec?.jet&&engine))continue;
    const g=m.geometry,p=g.attributes.position;
    mat.multiplyMatrices(inv,m.matrixWorld);
    for(let i=0;i<(g.index?.count??p.count);i++){
      v.fromBufferAttribute(p,g.index?g.index.getX(i):i).applyMatrix4(mat);
      if(P.spec?.jet&&engine)nacelles[engine]=Math.min(nacelles[engine],v.y);else low=Math.min(low,v.y);
    }
  }
  const bodyHeight=Math.min(P.gearH,Math.max(P.gearH*.32,Number.isFinite(low)?-low+.035:P.gearH*.58));
  const height=Math.min(P.gearH,Math.max(bodyHeight,...Object.values(nacelles).filter(Number.isFinite).map(y=>-y+.035)));
  const engineContacts=Object.entries(nacelles).filter(([,y])=>Number.isFinite(y)&&height+y<.08).map(([key])=>key);
  const props=[];
  for(const [name,node] of Object.entries(P.pivots)){
    if(!/^Prop_[LR]\d*_Pivot$/.test(name))continue;
    const center=new T.Vector3().setFromMatrixPosition(node.matrixWorld).applyMatrix4(inv);
    let radius=0;
    node.traverse(m=>{
      if(!m.isMesh)return;
      mat.multiplyMatrices(inv,m.matrixWorld);
      const p=m.geometry.attributes.position;
      for(let i=0;i<p.count;i++){
        v.fromBufferAttribute(p,i).applyMatrix4(mat);
        radius=Math.max(radius,Math.hypot(v.x-center.x,v.y-center.y));
      }
    });
    if(radius>.2)props.push({node,center,radius,key:'engine'+name[5]});
  }
  return {height,props,engineContacts};
}
export function skidStep(speed,normalG,dt){
  const v=Math.max(0,speed);
  const decel=Math.max(1.15,Math.max(0,normalG)*(.42+.16*Math.min(1,v/36)))+.012*v;
  const next=Math.max(0,v-decel*dt);
  // Wear depends on distance and speed, not frame rate; low-speed resting contact does not damage.
  const wear=(v+next)*.5*dt*(.00030+.00022*Math.min(1,v/40));
  return {speed:next,wear};
}
export function propStrikes(profile,upLocal,pitchHeight){
  const radial=Math.hypot(upLocal.x,upLocal.y);
  return profile.props.filter(p=>pitchHeight+p.center.dot(upLocal)-p.radius*radial<.035);
}
