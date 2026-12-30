import sys,json,struct,numpy as np
from gl import load
C={5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}
def scene(f):
    J,B=load(f)
    def acc(i):
        a=J['accessors'][i];v=J['bufferViews'][a['bufferView']];n={'SCALAR':1,'VEC3':3,'VEC4':4,'VEC2':2}[a['type']];d=np.dtype(C[a['componentType']]);st=v.get('byteStride') or d.itemsize*n;o=v.get('byteOffset',0)+a.get('byteOffset',0)
        return np.lib.stride_tricks.as_strided(np.frombuffer(B,'u1',offset=o,count=st*(a['count']-1)+d.itemsize*n),(a['count'],d.itemsize*n),(st,1)).copy().view(d).reshape(-1,n)
    out=[]
    def Rq(q):
        x,y,z,w=q;return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
    def rec(i,M):
        n=J['nodes'][i];L=np.eye(4)
        if 'matrix' in n:L=np.array(n['matrix']).reshape(4,4).T
        else:L[:3,:3]=Rq(n.get('rotation',[0,0,0,1]))*np.array(n.get('scale',[1,1,1]));L[:3,3]=n.get('translation',[0,0,0])
        W=M@L
        if 'mesh' in n:
            for p in J['meshes'][n['mesh']]['primitives']:
                A=p['attributes'];P=acc(A['POSITION']).astype(float)@W[:3,:3].T+W[:3,3];N=acc(A['NORMAL']).astype(float)@W[:3,:3].T;out.append(dict(node=n['name'],mat=J['materials'][p['material']]['name'],p=P,n=N,uv=acc(A['TEXCOORD_0']) if 'TEXCOORD_0' in A else None,t=acc(p['indices']).reshape(-1,3).astype(int),W=W))
        for c in n.get('children',[]):rec(c,W)
    for r in J['scenes'][0]['nodes']:rec(r,np.eye(4))
    return out
def cut(ps,z0):
    s=[]
    for P in ps:
        for tr in P['p'][P['t']]:
            d=tr[:,2]-z0
            q=[tr[a]+(tr[b]-tr[a])*d[a]/(d[a]-d[b]) for a,b in((0,1),(1,2),(2,0)) if d[a]*d[b]<0]
            if len(q)==2:s+=q
    return np.array(s) if s else np.zeros((0,3))
