from look import *
import numpy as np,json
reset();bpy.ops.import_scene.gltf(filepath='in/New Project 126.gltf')
S=35.92/7.0331;cx=.02545
def W(o):return np.array([[ (o.matrix_world@v.co).x,(o.matrix_world@v.co).z,-(o.matrix_world@v.co).y] for v in o.data.vertices])
M={}
for o in bpy.context.scene.objects:
    if o.type=='MESH':
        p=W(o);p[:,0]-=cx;p*=S;M[o.name]=(p,[list(f.vertices) for f in o.data.polygons])
        lo,hi=p.min(0),p.max(0);print(o.name,lo.round(2),hi.round(2))
import pickle;pickle.dump(M,open('m.pkl','wb'))
