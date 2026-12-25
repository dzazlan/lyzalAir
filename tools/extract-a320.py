"""Reads the Airbus A320 model by drcrazzie (FBX with a skeleton) and writes its parts, bones and movements to a pickle. Usage: extract-a320.py model.fbx out.pkl"""
import bpy,sys,pickle,numpy as np,math
from mathutils import Matrix
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.fbx(filepath=sys.argv[1]);s=bpy.context.scene
A=next(o for o in bpy.data.objects if o.type=='ARMATURE');MW=A.matrix_world.copy()
def pose(f):   # where each bone goes, with the flight path taken off, as a world matrix that moves the resting mesh
    s.frame_set(f);F=A.pose.bones['Fuselage'];fi=(F.matrix@F.bone.matrix_local.inverted()).inverted();return {b.name:np.array(MW@(fi@b.matrix@b.bone.matrix_local.inverted())@MW.inverted()) for b in A.pose.bones}
up,down,flap=pose(0),pose(400),pose(400);out=dict(bones={b.name:(np.array(MW@b.head_local),np.array(MW@b.tail_local),b.parent.name if b.parent else None) for b in A.data.bones},up=up,down=down,parts=[])
A.data.pose_position='REST';bpy.context.view_layer.update()
RAT={'011':.16,'006':.16,'007':.3,'004':.5,'005':.6}
for o in [o for o in bpy.data.objects if o.type=='MESH']:
    k=o.name[-3:]
    for m in list(o.modifiers):o.modifiers.remove(m)
    if k in RAT:d=o.modifiers.new('d','DECIMATE');d.ratio=RAT[k];d.use_collapse_triangulate=True
    e=o.evaluated_get(bpy.context.evaluated_depsgraph_get());m=e.to_mesh();m.calc_loop_triangles();W=o.matrix_world
    v=np.array([W@x.co for x in m.vertices]);NM=np.array(W.to_3x3().inverted().transposed());g=[x.name for x in o.vertex_groups]
    dom=[g[max(x.groups,key=lambda q:q.weight).group] if x.groups else '' for x in m.vertices]
    T=np.array([t.loops[:] for t in m.loop_triangles]);lv=np.array([l.vertex_index for l in m.loops]);ln=np.array([n.vector for n in m.corner_normals])@NM.T;ln/=np.linalg.norm(ln,axis=1,keepdims=True)+1e-9;uv=np.array([u.uv for u in m.uv_layers[0].data]);mi=np.array([t.material_index for t in m.loop_triangles])
    par=np.arange(len(v))
    def f(a):
        while par[a]!=a:par[a]=par[par[a]];a=par[a]
        return a
    for a,b,c in lv[T]:par[f(b)]=f(a);par[f(c)]=f(a)
    isl=np.array([f(a) for a in lv[T[:,0]]]);out['parts'].append(dict(name=k,v=v,lv=lv,ln=ln,uv=uv,T=T,mi=mi,dom=np.array(dom),isl=isl,mats=[x.name[:4] for x in o.data.materials]))
pickle.dump(out,open(sys.argv[2],'wb'))
