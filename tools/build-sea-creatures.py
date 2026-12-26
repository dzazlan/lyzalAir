"""Eagle ray and blacktip shark for the lagoons: assets/life/creatures.bin/.json and two small pictures.
Ray: "Eagle stingray" by kenchoo after "Stingray" by all of life (Sketchfab, CC BY 4.0). Shark: "Model 9A - Blacktip Shark" by DigitalLife3D (CC BY-NC 4.0).
Usage: python3 build-sea-creatures.py ray.glb shark.blend shark-diffuse.png out-folder"""
import bpy,sys,json,numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
RAY,SH,SHT,OUT=sys.argv[1:5];B=bytearray();J={}
def take(o,tris,axes,length,sub=False):
    for m in list(o.modifiers):o.modifiers.remove(m)
    bpy.context.view_layer.objects.active=o
    t=o.modifiers.new('t','TRIANGULATE');n=sum(len(p.vertices)-2 for p in o.data.polygons);d=o.modifiers.new('d','DECIMATE');d.ratio=min(1,tris/n);d.use_symmetry=False
    m=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();m.calc_loop_triangles();W=np.array(o.matrix_world);A=np.array(axes,float)
    v=np.array([q.co[:] for q in m.vertices])@W[:3,:3].T@A.T;lv=np.array([l.vertex_index for l in m.loops]);N=np.array([c.vector[:] for c in m.corner_normals])@W[:3,:3].T@A.T;N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
    uv=np.array([u.uv[:] for u in (next((l for l in m.uv_layers if l.active_render),m.uv_layers[0])).data]);T=np.array([q.loops[:] for q in m.loop_triangles]);P=v[lv];lo,hi=P.min(0),P.max(0);P=(P-(lo+hi)/2)/(hi[2]-lo[2])*length
    vn=np.zeros_like(v);np.add.at(vn,lv,N);vn/=np.linalg.norm(vn,axis=1,keepdims=True)+1e-9;N=vn[lv]
    k=np.c_[lv,(uv*2048).round()].astype(int);_,f,j=np.unique(k,axis=0,return_index=True,return_inverse=True);T=j.ravel()[T];return P[f],N[f],uv[f],T
def put(name,P,N,U,T):
    s=np.abs(P).max();e=dict(n=len(P),i=T.size,s=float(s),box=[P.min(0).round(3).tolist(),P.max(0).round(3).tolist()])
    for k,a in(('p',(P/s*32767).round().astype('<i2')),('u',(np.c_[U[:,0]%1.00001,(1-U[:,1])%1.00001]*65535).round().clip(0,65535).astype('<u2')),('x',T.ravel().astype('<u2')),('m',(N*127).round().astype('i1'))):
        while len(B)%4:B.append(0)
        e[k]=len(B);B.extend(a.tobytes())
    J[name]=e;print(name,e,len(T))
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=RAY)
for o in bpy.data.objects:
    if o.type=='ARMATURE':o.data.pose_position='REST'
bpy.context.view_layer.update();o=next(o for o in bpy.data.objects if o.type=='MESH' and 'ray' in o.name)
# nose to -z, up +y, one metre from wing tip to wing tip
P,N,U,T=take(o,2200,[[0,1,0],[0,0,1],[-1,0,0]],1);w=np.ptp(P[:,0]);put('ray',P/w,N,U,T)
im=next(n.image for n in o.data.materials[0].node_tree.nodes if n.type=='TEX_IMAGE' and any(l.to_socket.name=='Base Color' for l in n.outputs[0].links));a=np.array(im.pixels[:],np.float32).reshape(im.size[1],im.size[0],-1)[::-1,:,:3]
Image.fromarray((a*255).round().clip(0,255).astype('uint8')).resize((512,512),Image.LANCZOS).save(OUT+'/ray.webp',quality=78,method=6)
bpy.ops.wm.open_mainfile(filepath=SH,load_ui=False,use_scripts=False)
for o in bpy.data.objects:
    if o.type=='ARMATURE':o.data.pose_position='REST'
bpy.context.view_layer.update();o=next(o for o in bpy.data.objects if o.type=='MESH' and 'Shark' in o.name);v=np.array([(o.matrix_world@q.co)[:] for q in o.data.vertices]);print('shark box',v.min(0),v.max(0))
P,N,U,T=take(o,2400,[[0,-1,0],[0,0,1],[1,0,0]],1);put('shark',P,N,U,T)
Image.open(SHT).convert('RGB').resize((512,512),Image.LANCZOS).save(OUT+'/shark.webp',quality=78,method=6)
open(OUT+'/creatures.bin','wb').write(B);json.dump(J,open(OUT+'/creatures.json','w'));print(len(B))
