// Persistent session-scale terrain excavations. A bounded shader cut-out
// exposes a real concave patch; the same triangle-interpolated surface is
// used for vehicle/aircraft/walking contact instead of the original flat plane.
const sat=x=>Math.max(0,Math.min(1,x));
export function bowlOffset(r,depth,rim){
 if(r>=1)return 0;
 return -depth*Math.pow(1-r*r,2)+rim*Math.exp(-Math.pow((r-.82)/.09,2))*Math.sin(Math.PI*r);
}
export function createCraterField(T,scene,baseGround,groundCandidates,compact=false){
 const capacity=compact?5:10,records=[],uniform={value:Array.from({length:capacity},()=>new T.Vector4(0,0,0,0))},count={value:0};
 const materials=new WeakSet(),N=compact?24:40,R=compact?6:9;
 const earth=new T.MeshStandardMaterial({name:'Excavated terrain',vertexColors:true,roughness:.97,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
 function sync(){
  count.value=records.length;
  records.forEach((c,i)=>uniform.value[i].set(c.x,c.z,c.radius,c.y));
 }
 function cutMaterial(mat){
  if(!mat||materials.has(mat)||!mat.isMeshStandardMaterial&&!mat.isMeshBasicMaterial)return;
  materials.add(mat);
  const old=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  mat.onBeforeCompile=function(sh,renderer){
   old.call(this,sh,renderer);sh.uniforms.lzCraterData=uniform;sh.uniforms.lzCraterCount=count;
   sh.vertexShader='varying vec3 vLzCraterWorld;\n'+sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n vLzCraterWorld=(modelMatrix*vec4(transformed,1.)).xyz;');
   sh.fragmentShader=`varying vec3 vLzCraterWorld; uniform vec4 lzCraterData[${capacity}]; uniform int lzCraterCount;\n`+sh.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
   for(int i=0;i<${capacity};i++){
     if(i>=lzCraterCount)break;
     vec4 cap=lzCraterData[i];
     if(distance(vLzCraterWorld.xz,cap.xy)<cap.z*.987 && abs(vLzCraterWorld.y-cap.w)<cap.z*.75+1.5) discard;
   }`);
  };
  mat.customProgramCacheKey=()=>key+':lz-crater-'+capacity;mat.needsUpdate=true;
 }
 function surfaceAt(x,z,base){
  const c=records.find(c=>Math.hypot(x-c.x,z-c.z)<c.radius*.987);
  if(!c)return base;
  // Raycast the real crater floor, including its triangular rim.
  ray.set(new T.Vector3(x,c.y+c.radius+4,z),down);ray.far=c.radius*2+8;
  const h=ray.intersectObject(c.mesh,false)[0];if(!h)return base;
  return {...base,y:h.point.y,water:h.point.y<c.waterline+.01,surface:'Crater_Rough',crater:true};
 }
 function add(x,z,speed,span,waterline=-1.78){
  if(speed<17)return null;
  const center=baseGround(x,z);if(center.water)return null;
  const radius=Math.min(12,Math.max(2.4,span*.12+(speed-17)*.045)),depth=Math.min(2.2,radius*.27),rim=depth*.16;
  // Do not overlap prior excavations; the global cut-out and physical patch
  // remain in one-to-one correspondence.
  if(records.some(c=>Math.hypot(x-c.x,z-c.z)<(radius+c.radius)*.98))return null;
  const samples=[],verts=[],colors=[],indices=[],c0=new T.Color('#523d2b'),c1=new T.Color('#ab8c60'),c2=new T.Color('#7c7364');
  const append=(dx,dz,f)=>{const g=baseGround(x+dx,z+dz);if(g.water)return false;
   const y=g.y-center.y+bowlOffset(f,depth,rim);verts.push(dx,y+.015,dz);
   const c=c0.clone().lerp(c1,sat(f*1.35)).lerp(c2,sat((f-.65)*2));c.multiplyScalar(.86+.15*Math.sin(dx*2.4+dz*3.1));c.toArray(colors,colors.length);samples.push([x+dx,z+dz]);return true;};
  if(!append(0,0,0))return null;
  for(let i=1;i<=R;i++)for(let j=0;j<N;j++){
   const a=j/N*Math.PI*2,f=i/R;if(!append(Math.cos(a)*radius*f,Math.sin(a)*radius*f,f))return null;
  }
  for(let j=0;j<N;j++)indices.push(0,1+(j+1)%N,1+j);
  for(let i=1;i<R;i++)for(let j=0;j<N;j++){
   const a=1+(i-1)*N+j,b=1+(i-1)*N+(j+1)%N,c=a+N,d=b+N;indices.push(a,b,c,b,d,c);
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(indices);geo.computeVertexNormals();geo.computeBoundsTree?.();
  const mesh=new T.Mesh(geo,earth);mesh.position.set(x,center.y,z);mesh.receiveShadow=true;mesh.name='Impact excavation';scene.add(mesh);mesh.updateMatrixWorld(true);
  const candidates=new Set();for(const [sx,sz] of samples)for(const m of groundCandidates(sx,sz))candidates.add(m);
  for(const m of candidates)for(const mt of [].concat(m.material||[]))cutMaterial(mt);
  if(records.length>=capacity){const o=records.shift();scene.remove(o.mesh);o.mesh.geometry.disposeBoundsTree?.();o.mesh.geometry.dispose();}
  const crater={x,z,y:center.y,radius,depth,mesh,waterline};records.push(crater);sync();return crater;
 }
 function clear(){for(const c of records){scene.remove(c.mesh);c.mesh.geometry.disposeBoundsTree?.();c.mesh.geometry.dispose();}records.length=0;sync();}
 return {records,add,surfaceAt,clear,count,uniform};
}
