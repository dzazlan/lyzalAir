import * as T from './lib/three.module.min.js';
import {mergeGeometries} from './lib/jsm/utils/BufferGeometryUtils.js';

// Cabin floor, ceiling, light rail offset, fabric, trim, display z/y/width/height/count, roof.
const layouts={
 'A330-200':[-.85,1.7,1.15,0x183554,0x52d9dc,27.83,.135,1.82,.30,6,2.82],
 A320:[-.6,1.55,.76,0x172d50,0x42bdcf,14.27,.23,1.58,.29,6,1.98],
 'ATR72-600':[-1.05,.97,.39,0x13485d,0x6bdfc8,9.84,-.038,1.24,.22,5,1.39],
 'ATR42-600':[-1.05,.97,.39,0x225267,0x80dbc1,7.05,-.038,1.24,.22,5,1.39],
 'Dash8-300':[-.66,1.2,.36,0x263759,0xe2a773,9.68,.04,1.46,.26,5,1.35],
 'Dash8-200':[-.66,1.2,.36,0x263759,0xe2a773,7.65,.04,1.46,.26,5,1.35],
 'Dash8-Amb':[-.66,1.2,.36,0x126772,0x8af4ee,7.65,.04,1.46,.26,5,1.35],
 KingAir350:[-.74,.68,.19,0x52372c,0xe2bf88,2.1,.37,.96,.16,4,.84],
 TwinOtter:[-.62,.8,.27,0x105578,0xffac35,3.37,.03,1.16,.23,4,1],
 'C-130J':[-1.69,1.54,.91,0x414f4e,0xffbd4a,12.57,.57,1.56,.28,4,2.1],
 'C-295':[-1,1.08,.66,0x394d52,0xf4b544,10.54,.34,1.31,.26,4,1.45],
 'Do228-MPA':[-.72,.72,.3,0x254669,0x52d5da,6.29,.19,1,.21,4,.88]
};
const metal=0x96a5b2,ink=0x182333,ivory=0xe7eaeb;
const finish=new T.MeshStandardMaterial({vertexColors:true,roughness:.52,metalness:.17});
const glow=new T.MeshBasicMaterial({vertexColors:true});
function batch(P,name,section,inside=false,lit=false){
 const parts=[];
 function add(g,c,x,y,z){
   g.translate(x,y,z);
   const color=new T.Color(c),rgb=new Float32Array(g.attributes.position.count*3);
   for(let i=0;i<rgb.length;i+=3)color.toArray(rgb,i);
   g.setAttribute('color',new T.BufferAttribute(rgb,3));parts.push(g);
 }
 return {
 box:(c,x,y,z,w,h,d,angle=0)=>add(new T.BoxGeometry(w,h,d).rotateX(angle),c,x,y,z),
 oval:(c,x,y,z,w,h,d)=>add(new T.SphereGeometry(1,16,10).scale(w,h,d),c,x,y,z),
 rod(c,a,b,r){
  const dir=b.clone().sub(a),mid=a.clone().lerp(b,.5);
  const g=new T.CylinderGeometry(r,r,dir.length(),6);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize()));
  add(g,c,mid.x,mid.y,mid.z);
 },
 finish(){
  if(!parts.length)return;
  const m=new T.Mesh(mergeGeometries(parts),lit?glow:finish);
  m.name=name;m.userData.section=section;m.userData.trim=true;
  m.receiveShadow=!lit;P.root.add(m);
  if(inside)P.interior.push(m);
  else P.meshes.push(m);
  return m;
 }};
}
function exterior(P,roof){
 const span=P.spec.span,jet=P.spec.jet,king=P.id==='KingAir350';
 const shell=batch(P,'Dorsal equipment','body');
 const ray=new T.Raycaster();
 const skin=P.meshes.filter(m=>{for(let n=m;n;n=n.parent)if(/^(Fuselage|Airframe)/.test(n.name))return true;return false});
 const sample=(meshes,x,z,top)=>{ray.set(new T.Vector3(x,top,z),new T.Vector3(0,-1,0));return ray.intersectObjects(meshes,false)[0]?.point};
 const scale=Math.min(1.55,span/27);
 for(const [i,z] of [king?.62:P.noseZ*.49,-span*.135].entries()){
   const p=sample(skin,0,z,roof+.55);
   if(!p||p.y<roof*.5)continue;
   if(i===0&&jet)shell.oval(ivory,0,p.y-.035,z,.4*scale,.195*scale,.91*scale);
   else{
    shell.oval(metal,0,p.y,z,.091*scale,.04,.25*scale);
    shell.box(ivory,0,p.y+.124*scale,z-.035,.035*scale,.27*scale,.16*scale,-.36);
   }
 }
 if(P.spec.sea)for(const s of [-1,1]){
   for(let i=0;i<5;i++){
    const z=-1.7+i*.77,p=sample(P.meshes.filter(m=>/^Float_[LR]/.test(m.name)||/^Float_[LR]/.test(m.parent.name)),1.95*s,z,0);
    if(p)shell.box(ink,p.x,p.y+.01,z,.36,.024,.68);
   }
   shell.box(metal,1.16*s,-1.06,.64,.68,.048,.32);
   for(let i=-2;i<=2;i++)shell.box(ink,1.16*s,-1.03,.64+i*.053,.64,.012,.019);
 }
 shell.finish();
 for(const side of ['L','R']){
  const sign=side==='L'?1:-1,section='wing'+side;
  const wings=P.meshes.filter(m=>m.userData.section===section||m.name.startsWith('Wing_'+side)||m.parent.name.startsWith('Wing_'+side));
  if(!wings.length)continue;
  tipPaint(P,wings,side);
  const trim=batch(P,'Wing surface '+side,section),light=batch(P,'Position lamp '+side,section,false,true);
  // Read the actual sweep, dihedral and chord at stations along the wing.
  const stations=Array.from({length:21},()=>[Infinity,-Infinity]);
  const v=new T.Vector3();
  for(const m of wings){
    const g=m.geometry;
    for(let i=0;i<(g.index?.count??g.attributes.position.count);i++){
      v.fromBufferAttribute(g.attributes.position,g.index?g.index.getX(i):i).applyMatrix4(m.matrixWorld);
      const k=Math.round(v.x*sign*40/span);
      if(k<0||k>20)continue;
      stations[k][0]=Math.min(stations[k][0],v.z);stations[k][1]=Math.max(stations[k][1],v.z);
    }
  }
  let last;
  for(let i=5;i<=19;i++){
   const [a,b]=stations[i];if(!(b>a))continue;
   const x=span*i*sign/40;
   const row=[.23,.55,.86].map(t=>sample(wings,x,a+(b-a)*t,roof+5));
   for(const p of row)if(p)p.y+=.005;
   if(last)for(let j=0;j<3;j++)if(row[j]&&last[j])trim.rod(j===2?metal:0x667683,last[j],row[j],.009*scale);
   if(i%2===0&&row[0]&&row[1])trim.rod(0x798693,row[0],row[1],.008*scale);
   if(row[1])last=row;
  }
  if(last?.[1]){
   const p=last[1];trim.oval(ink,p.x,p.y,p.z,.1*scale,.045*scale,.19*scale);
   light.oval(sign>0?0xff3034:0x19ff9a,p.x,p.y+.033*scale,p.z,.075*scale,.035*scale,.13*scale);
  }
  trim.finish();light.finish();
 }
}
function cabin(P,layout){
 const [floor,ceil,rail,fabric,accent]=layout,id=P.id;
 const cargo=id==='C-130J'||id==='C-295',king=id==='KingAir350';
 const seats=P.seats.slice(2).map(s=>s.p);
 if(!seats.length)return;
 const start=Math.min(...seats.map(p=>p.z))-.28,end=Math.max(...seats.map(p=>p.z))+.28;
 const body=batch(P,'Cabin_Fittings','body',true),lights=batch(P,'Cabin_Illumination','body',true,true);
 const palette=new Map();
 for(const m of P.meshes){
  const mat=m.material,n=mat.name||'';
  const c=/Seat_Fabric|Seat_Blue/.test(n)?fabric:/Seat_Accent/.test(n)?accent:/Seat_Headrest/.test(n)?0x25394a:/Cabin_Carpet/.test(n)?0x253346:/Cabin_Bin$|Cabin_Wall/.test(n)?0xe2e5e6:/Cockpit_Panel/.test(n)?0x304355:/Prop_Tip/.test(n)?0xffbf33:null;
  if(c!==null){
   if(!palette.has(mat)){const copy=mat.clone();copy.color.setHex(c);copy.roughness=.76;palette.set(mat,copy)}
   m.material=palette.get(mat);
  }
 }
 for(const s of [-1,1]){
  const x=s*rail;
  body.box(cargo?metal:ivory,x,ceil-.055,(start+end)/2,.086,.075,end-start);
  const count=Math.ceil((end-start)/1.45),pitch=(end-start)/count;
  for(let i=0;i<count;i++){
    const z=start+pitch*(i+.5);
    lights.box(king?0xffdfa1:cargo?0xfff4cf:0xc7f6ff,x,ceil-.096,z,.047,.014,pitch-.055);
    if(!cargo){
      body.box(0x627281,x,ceil-.103,z-.17,.054,.015,.11);
      lights.oval(accent,x,ceil-.114,z-.17,.014,.005,.014);
    }
  }
  if(cargo){
   for(const offset of [.27,.82]){
    const rx=s*rail*offset;
    body.box(ink,rx,floor+.012,(start+end)/2,.096,.024,end-start);
    for(let z=start+.1;z<end;z+=.26)body.box(metal,rx,floor+.032,z,.079,.02,.092);
   }
   for(let z=start+.25;z<end;z+=.85){
    body.box(0x9eabb0,s*rail*1.49,(ceil+floor)/2,z,.055,ceil-floor,.056);
    body.rod(metal,new T.Vector3(s*rail*1.49,ceil-.19,z),new T.Vector3(s*rail,ceil-.05,z),.029);
    body.box(accent,s*rail*1.49,.12,z,.06,.14,.065);
   }
  }
 }
 if(!cargo && id!=='Do228-MPA'){
  for(const p of seats){
   if(p.y>floor+.57)continue;
   const z=p.z-.22;
   if(!king){
    body.box(fabric,p.x,p.y+.42,z,.36,.51,.085,.095);
    body.box(0x283d50,p.x,p.y+.63,z-.035,.35,.135,.105);
    body.box(accent,p.x,p.y+.56,z-.09,.32,.018,.012);
    body.box(0x86939e,p.x,p.y+.286,z-.067,.29,.202,.022);
    body.box(ink,p.x,p.y+.398,z-.086,.056,.018,.013);
   }else{
    for(const sign of [-1,1])body.box(0x805334,p.x+sign*.212,p.y+.18,p.z,.05,.064,.39);
    body.oval(0xb69168,p.x,p.y+.51,z,.19,.11,.088);
   }
  }
 }
 if(king)for(const s of [-1,1]){
  body.box(0x69452f,s*.62,-.04,-.69,.12,.085,3.7);
  lights.box(0xffc57c,s*.556,-.063,-.69,.008,.009,3.65);
 }
 if(id==='Dash8-Amb'){
   for(let z=2.1;z<3.7;z+=.39)body.box(0x017e90,.69,.095,z,.55,.016,.045);
   for(let i=0;i<3;i++){
    body.box(0xf0f5f4,.67,-.49+i*.25,1.565,.42,.22,.044);
    body.box(0x147b83,.67,-.45+i*.25,1.535,.16,.025,.018);
   }
 }
 if(id==='Do228-MPA'){
   body.box(ink,-.55,-.29,-1.39,.45,.82,.67);
   body.box(metal,-.47,.13,-1.39,.56,.045,.72);
   body.box(ink,-.51,.34,-1.12,.44,.35,.06);
   lights.box(0x137986,-.51,.34,-1.16,.389,.29,.016);
   for(let i=0;i<4;i++)lights.box(0x76fff3,-.51,.25+i*.053,-1.17,.28-i*.041,.009,.005);
 }
 body.finish();lights.finish();
}
function instruments(P,layout){
 const [,,,,accent,z,y,w,h,count]=layout;
 const bezels=batch(P,'Cockpit_Bezels','body',true);
 const canvas=document.createElement('canvas');canvas.width=count*192;canvas.height=192;
 const ctx=canvas.getContext('2d'),map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
 map.minFilter=T.LinearFilter;map.generateMipmaps=false;
 const panel=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,toneMapped:false}));
 panel.rotation.y=Math.PI;panel.position.set(0,y,z-.025);
 panel.name='Cockpit_LiveDisplays';P.root.add(panel);P.interior.push(panel);
 bezels.box(0x151e29,0,y,z,w+.038,h+.045,.046);
 for(let i=0;i<count;i++){
  const x=w*(.5-(i+.5)/count);
  for(const s of [-1,1]){
   bezels.oval(0x88959c,x+s*w/count*.37,y-h*.5-.009,z-.027,.009,.009,.01);
  }
 }
 bezels.finish();
 let last=-Infinity;
 P.refreshPanel=function(st,heading,now){
  if(now-last<100)return;
  last=now;
  const speed=Math.round((st?.ias||0)*1.94384),height=Math.round((st?.agl||0)*3.28084);
  const euler=st?new T.Euler().setFromQuaternion(st.q,'YXZ'):new T.Euler();
  const text=(t,x,y,c='#b3ffee',size=15)=>{ctx.fillStyle=c;ctx.font='bold '+size+'px monospace';ctx.fillText(t,x,y)};
  for(let i=0;i<count;i++){
   ctx.save();ctx.translate(i*192,0);
   ctx.fillStyle='#111922';ctx.fillRect(0,0,192,192);
   ctx.beginPath();ctx.rect(6,6,180,180);ctx.clip();
   ctx.fillStyle='#030b13';ctx.fillRect(5,5,182,182);
   const edge=Math.min(i,count-i-1);
   if(edge===0){
    ctx.save();ctx.translate(96,96);ctx.rotate(-euler.z);ctx.translate(0,-euler.x*130);
    ctx.fillStyle='#1e88ce';ctx.fillRect(-180,-370,360,370);
    ctx.fillStyle='#986446';ctx.fillRect(-180,0,360,370);
    ctx.fillStyle='white';ctx.fillRect(-160,-1,320,2);
    for(let k=-4;k<=4;k++)if(k)ctx.fillRect(k%2?-9:-19,k*13,k%2?18:38,1.5);
    ctx.restore();
    ctx.fillStyle='#ffda42';ctx.fillRect(56,94,29,4);ctx.fillRect(107,94,29,4);
    ctx.fillStyle='#081623';ctx.fillRect(6,76,47,38);ctx.fillRect(139,76,47,38);
    text(speed,10,101,'white',17);text(height,141,100,'white',14);
    text('IAS',10,72,'white',12);text('AGL',147,72,'white',12);
    text(String(Math.round(heading)%360).padStart(3,'0'),79,178,'white',17);
   }else if(edge===1&&count>4 || count===4&&i===1){
    ctx.strokeStyle='#68c3c9';ctx.lineWidth=1.4;
    for(let r=26;r<140;r+=25){ctx.beginPath();ctx.arc(96,148,r,Math.PI,2*Math.PI);ctx.stroke()}
    ctx.save();ctx.translate(96,148);ctx.rotate(-heading*Math.PI/180);
    for(let a=0;a<36;a++){ctx.fillStyle='#ebffff';ctx.fillRect(-1,-114,2,6);ctx.rotate(Math.PI/18)}ctx.restore();
    text('HDG '+Math.round(heading)%360,17,23);text('TRK',129,23,'#c783ff');
    text('+',89,157,'#ffde63',25);text(P.id,14,180,'#cdfaff',13);
   }else{
    text(P.spec.jet?'N1   %':'POWER  %',14,26,'#e6f4ff');
    for(let k=0;k<2;k++){
     ctx.beginPath();ctx.arc(53+k*85,77,32,Math.PI*.75,Math.PI*2.25);ctx.lineWidth=3;ctx.strokeStyle="#456174";ctx.stroke();
     const power=Math.round(100*(st?.eng?.n||0)*(1-(P.damage?.[k?'engineR':'engineL']||0)));
     ctx.beginPath();ctx.arc(53+k*85,77,32,Math.PI*.75,Math.PI*(.75+1.5*power/100));
     ctx.lineWidth=5;ctx.strokeStyle='#72f79a';ctx.stroke();
     text(power,42+k*85,83,'white',17);
    }
    text('FLAPS  '+(st?.flaps||0),17,133);text('GEAR   '+(st?.gear===false?'UP':'DN'),17,153);
    text('V/S '+Math.round((st?.vs||0)*196.85),17,177,'#8cdcff');
   }
   ctx.restore();
  }
  map.needsUpdate=true;
 };
 P.refreshPanel(null,0,0);
}
export function refit(P){
 const layout=layouts[P.id];
 P.root.updateMatrixWorld(true);
 exterior(P,layout[10]);
 engineDetail(P);
 cabin(P,layout);
 instruments(P,layout);
}
function engineDetail(P){
 const ray=new T.Raycaster(),jet=P.spec.jet;
 for(const [name,pivot] of Object.entries(P.pivots)){
  const match=/^(?:Fan|Prop)_([LR])(\d?)_Pivot/.exec(name);
  if(!match)continue;
  const [,side,num]=match,section='engine'+side;
  const cowls=P.meshes.filter(m=>{
   for(let o=m;o;o=o.parent)if(o.name==='Nacelle_'+side+num || (P.id==='KingAir350'&&/^Airframe/.test(o.name)))return true;
   return false;
  });
  if(!cowls.length)continue;
  const origin=pivot.getWorldPosition(new T.Vector3());
  const trim=batch(P,'Cowling '+side+num,section);
  // Project access bands on the nacelle so they follow non-circular cowls.
  const radius=jet?(P.id==='A320'?1.06:1.49):Math.min(.78,P.spec.span*.021);
  for(const [depth,color,r] of [[jet?.26:-1.12,metal,.023],[-1.65,0x35465a,.011],[-1.79,0x8194a2,.009]]){
   let previous;
   for(let i=0;i<=48;i++){
    const angle=i*Math.PI/24,dir=new T.Vector3(Math.sin(angle),Math.cos(angle),0);
    const center=origin.clone();center.z+=depth*radius;
    ray.set(center.clone().addScaledVector(dir,1.62*radius),dir.negate());
    const hit=ray.intersectObjects(cowls,false)[0];
    const p=hit&&hit.distance<radius*1.38?hit.point:null;
    if(previous&&p&&previous.distanceTo(p)<radius*.28)trim.rod(color,previous,p,r*radius);
    previous=p;
   }
  }
  trim.finish();
 }
}
function tipPaint(P,meshes,side){
 // Clip to three narrow bands on the actual airfoil, including the underside.
 const sign=side==='L'?1:-1,span=P.spec.span;
 const colors={'Dash8-Amb':0xd21426,'C-130J':0x343f48,'C-295':0x344435,'Do228-MPA':0xf13525,KingAir350:0x263853,TwinOtter:0x064497};
 const main=colors[P.id]??0x064384;
 const stripe=P.id==='Dash8-Amb'?0xffce33:P.spec.livery?0xe9e8dd:0x35c7c8;
 const positions=[],rgb=[],p=new T.Vector3();
 function clip(poly,x,dir){
   const result=[];
   for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length];
    const inside=dir*(a.x*sign-x)>=0;
    if(inside)result.push(a);
    if(inside!==(dir*(b.x*sign-x)>=0))result.push(a.clone().lerp(b,(x*sign-a.x)/(b.x-a.x)));
   }
   return result;
 }
 for(const mesh of meshes){
   const g=mesh.geometry,pos=g.attributes.position,idx=g.index;
   const get=i=>p.fromBufferAttribute(pos,idx?idx.getX(i):i).applyMatrix4(mesh.matrixWorld).clone();
   for(let i=0;i<(idx?.count??pos.count);i+=3){
    const tri=[get(i),get(i+1),get(i+2)];
    if(tri.every(v=>v.x*sign<span*.441))continue;
    for(const [lo,hi,col] of [[.441,.449,stripe],[.454,.46,main],[.465,.515,main]]){
     const poly=clip(clip(tri,lo*span,1),hi*span,-1);
     const c=new T.Color(col);
     for(let j=2;j<poly.length;j++)for(const v of [poly[0],poly[j-1],poly[j]]){
       positions.push(v.x,v.y,v.z);rgb.push(c.r,c.g,c.b);
     }
    }
   }
 }
 if(!positions.length)return;
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.computeVertexNormals();
 const m=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.34,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
 m.name='Tip bands '+side;m.userData.section='wing'+side;m.userData.trim=true;
 P.root.add(m);P.meshes.push(m);
}
