// Headless geometry integration check: use the project's own Draco decoder,
// not a substitute aircraft. Textures are stubbed because Node has no browser image decoder.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import * as T from './lib/three.module.min.js';
import {GLTFLoader} from './lib/jsm/loaders/GLTFLoader.js';
import {computeBoundsTree,acceleratedRaycast} from './lib/bvh/index.module.js';
import {AIRFRAME_REFERENCES,addAirframeDetail} from './airframe-detail.js';
import {correctAirframe,AIRFRAME_SHAPES} from './airframe-shape.js';
import {prepareAirframe} from './damage.js';
globalThis.self=globalThis;
const require=createRequire(import.meta.url),D=await require('./draco/draco_decoder.js')({});
const decoder=new D.Decoder();
T.BufferGeometry.prototype.computeBoundsTree=computeBoundsTree;T.Mesh.prototype.raycast=acceleratedRaycast;
const draco={preload(){},decodeDracoFile(buffer,done,map,types,color,reject){
 const b=new D.DecoderBuffer(),m=new D.Mesh();try{
 b.Init(new Int8Array(buffer),buffer.byteLength);const status=decoder.DecodeBufferToMesh(b,m);assert.ok(status.ok());
 const geometry=new T.BufferGeometry();
 for(const [key,id] of Object.entries(map)){
  const attr=decoder.GetAttributeByUniqueId(m,id),arr=new D.DracoFloat32Array();
  decoder.GetAttributeFloatForAllPoints(m,attr,arr);
  const Ctor=globalThis[types[key]]||Float32Array,result=new Ctor(arr.size());
  for(let i=0;i<result.length;i++)result[i]=arr.GetValue(i);
  geometry.setAttribute(key,new T.BufferAttribute(result,attr.num_components()));D.destroy(arr);
 }
 const face=new D.DracoInt32Array(),indices=new Uint32Array(m.num_faces()*3);
 for(let i=0;i<m.num_faces();i++){decoder.GetFaceFromMesh(m,i,face);for(let j=0;j<3;j++)indices[i*3+j]=face.GetValue(j);}
 D.destroy(face);geometry.setIndex(new T.BufferAttribute(indices,1));done(geometry);
 }catch(e){reject(e);}finally{D.destroy(m);D.destroy(b);}
}};
const loader=new GLTFLoader().setDRACOLoader(draco).register(()=>({name:'NodeTextureStub',loadTexture(){return Promise.resolve(new T.Texture());}}));
for(const [id,ref] of Object.entries(AIRFRAME_REFERENCES)){
 const file=fs.readFileSync(new URL('./models/'+id+'.glb',import.meta.url));
 const gl=await loader.parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'');
 const root=gl.scene,size=new T.Box3().setFromObject(root).getSize(new T.Vector3());
 assert.ok(Math.abs(size.z/ref.length-1)<.08,id+' length differs by more than 8%');
 assert.ok(Math.abs(size.x/ref.span-1)<.05,id+' span differs by more than 5%');
 const count=gl.animations.length;const result=correctAirframe(root,id);assert.ok(result.changed>0,id+' no nose correction');if(id.startsWith('ATR'))assert.equal(result.panes,6,id+' missing windshield panes');prepareAirframe(root,ref.span);
 const meshes=[];root.traverse(o=>{if(o.isMesh){o.geometry.computeBoundsTree();meshes.push(o);}});
 const group=addAirframeDetail({root,id,meshes,spec:{span:ref.span}});
 assert.ok(group?.children.length>0,id+' missing detail');assert.ok(group.userData.detailTriangles<1800);assert.ok(group.children.every(o=>!o.name.includes('seam')&&!o.name.includes('engine')),id+' unexpected artificial rings');
 assert.ok(group.children.every(o=>o.geometry.attributes.position.array.every(Number.isFinite)));
 assert.equal(gl.animations.length,count);
 console.log(id,'nose vertices',result.changed,'fitted panes',result.panes,'length',size.z.toFixed(2),'span',size.x.toFixed(2),'added triangles',group.userData.detailTriangles,'animation clips',count);
}
D.destroy(decoder);console.log('All 12 actual Draco aircraft loaded, geometry measured and detailed.');
