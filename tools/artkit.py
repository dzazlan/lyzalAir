"""Shared parts for fitting artist-made planes into Lyzal Air: cutting openings, turning, and writing the GLB."""
import bpy,json,struct,math,numpy as np
from mathutils.geometry import delaunay_2d_cdt
from mathutils import Vector
def inside(pt,poly):
    x,y=pt[:,0:1],pt[:,1:2];a=poly;b=np.roll(poly,-1,0);c=(a[:,1]>y)!=(b[:,1]>y);X=(b[:,0]-a[:,0])*(y-a[:,1])/np.where(b[:,1]==a[:,1],1e-9,b[:,1]-a[:,1])+a[:,0];return ((x<X)&c).sum(1)%2==1
def split(p,n,t,side,holes,co=None,ex=None):
    """cut the outlines (z,y) out of the triangles of one side; returns what is left and the piece inside each hole"""
    p=[*p];n=[*n];keep=[];got=[[] for _ in holes];key={}
    for f,s in zip(t,side):
        q=np.array([p[i] for i in f])[:,[2,1]] if co is None else co[np.array(f)];lo,hi=q.min(0),q.max(0);hit=[k for k,(h,hs) in enumerate(holes) if hs==s and (h.min(0)<hi).all() and (h.max(0)>lo).all()]
        if not hit:keep.append(f);continue
        vs=[Vector(x) for x in q];es=[(0,1),(1,2),(2,0)]
        for k in hit:o=len(vs);h=holes[k][0];vs+=[Vector(x) for x in h];es+=[(o+i,o+(i+1)%len(h)) for i in range(len(h))]
        v,_,fs,*_=delaunay_2d_cdt(vs,es,[],0,1e-6);v=np.array([list(x) for x in v]);a,b,c=q;d=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
        U=((v[:,0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(v[:,1]-a[1]))/d;W=((b[0]-a[0])*(v[:,1]-a[1])-(v[:,0]-a[0])*(b[1]-a[1]))/d;B=np.c_[1-U-W,U,W];ids={}
        def vid(i):
            if i not in ids:
                w=np.clip(B[i],0,1);w/=w.sum()
                if w.max()>.99999:ids[i]=f[int(w.argmax())]
                else:ids[i]=len(p);p.append(w@np.array([p[j] for j in f]));m=w@np.array([n[j] for j in f]);n.append(m/np.linalg.norm(m));ex is not None and ex.append(w@np.array([ex[j] for j in f]))
            return ids[i]
        for g in fs:
            g=list(g);m=B[g].mean(0)
            if m.min()<-1e-7:continue
            r=[vid(i) for i in g]
            if len(set(r))<3:continue
            x=v[g].mean(0)[None];e=np.cross(p[r[1]]-p[r[0]],p[r[2]]-p[r[0]]);e0=np.cross(p[f[1]]-p[f[0]],p[f[2]]-p[f[0]])
            if e@e0<0:r=[r[0],r[2],r[1]]
            for k in hit:
                if inside(x,holes[k][0])[0]:got[k].append(r);break
            else:keep.append(r)
    return np.array(p),np.array(n),np.array(keep),[np.array(g) for g in got]
def quat(m):
    w=math.sqrt(max(0,1+np.trace(m)))/2;return [(m[2,1]-m[1,2])/(4*w),(m[0,2]-m[2,0])/(4*w),(m[1,0]-m[0,1])/(4*w),w]
def about(ax,deg,k):
    a=np.radians(deg)*np.asarray(k)/2;return np.c_[np.sin(a)[:,None]*np.asarray(ax)[None],np.cos(a)]
ease=lambda k:k*k*(3-2*k)
def write(path,root,M,PIV,ANIM,mats,img={},UVF={},extras={},credit='',parent={},screens=None,rest={}):
    mi={m['name']:i for i,m in enumerate(mats)}
    G=dict(asset=dict(version='2.0',generator='Lyzal Air model fitter',copyright=credit),scene=0,scenes=[dict(nodes=[0])],extensionsUsed=['KHR_materials_emissive_strength'],materials=mats,meshes=[],accessors=[],bufferViews=[],animations=[],images=[],textures=[],samplers=[dict(magFilter=9729,minFilter=9987,wrapS=10497,wrapT=10497)],nodes=[dict(name=root,children=[],extras=extras)]);B=bytearray();idx={};top={}
    def buf(a,typ=None,ct=0,target=None,mm=False):
        while len(B)%4:B.append(0)
        b=a if isinstance(a,(bytes,bytearray)) else a.tobytes();v=dict(buffer=0,byteOffset=len(B),byteLength=len(b));B.extend(b)
        if target:v['target']=target
        G['bufferViews'].append(v);i=len(G['bufferViews'])-1
        if typ is None:return i
        d=dict(bufferView=i,componentType=ct,count=len(a),type=typ)
        if mm:d['min']=np.atleast_1d(a.min(0)).tolist();d['max']=np.atleast_1d(a.max(0)).tolist()
        G['accessors'].append(d);return len(G['accessors'])-1
    def tex(name,data):
        G['images'].append(dict(name=name,mimeType='image/jpeg',bufferView=buf(data)));G['textures'].append(dict(sampler=0,source=len(G['images'])-1));mats[mi[name]]['pbrMetallicRoughness']['baseColorTexture']=dict(index=len(G['textures'])-1);mats[mi[name]]['pbrMetallicRoughness'].pop('baseColorFactor',None)
    for k,d in img.items():tex(k,d)
    if screens:
        JO,BO=screens;i=JO['images'][0];v=JO['bufferViews'][i['bufferView']]
        for m in mats:
            for h in('emissiveTexture',):m.pop(h,None) if m['name']!='Cockpit_Screens' else None
        G['images'].append(dict(name='Cockpit_Screens',mimeType=i['mimeType'],bufferView=buf(BO[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']])));G['textures'].append(dict(sampler=0,source=len(G['images'])-1))
        cs=mats[mi['Cockpit_Screens']];ti=len(G['textures'])-1
        if 'emissiveTexture' in cs:cs['emissiveTexture']['index']=ti
        if 'baseColorTexture' in cs['pbrMetallicRoughness']:cs['pbrMetallicRoughness']['baseColorTexture']['index']=ti
    for name in sorted(M):
        o,F=PIV.get(name,(np.zeros(3),np.eye(3)));by={};pr=[]
        for m,p,n,t,uv in M[name]:by.setdefault(m,[]).append(((p-o)@F,n@F,t,uv))
        for m,l in by.items():
            k=0;Ts=[]
            for p,n,t,uv in l:Ts.append(t+k);k+=len(p)
            p=np.concatenate([x[0] for x in l]).astype('<f4');n=np.concatenate([x[1] for x in l]);n=(n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-9)).astype('<f4');at=dict(POSITION=buf(p,'VEC3',5126,34962,True),NORMAL=buf(n,'VEC3',5126,34962))
            if l[0][3] is not None:at['TEXCOORD_0']=buf(UVF.get(m,lambda u:u)(np.concatenate([x[3] for x in l])).astype('<f4'),'VEC2',5126,34962)
            pr.append(dict(attributes=at,indices=buf(np.concatenate(Ts).astype('<u4').ravel(),'SCALAR',5125,34963),material=mi[m]))
        G['meshes'].append(dict(name=name,primitives=pr));G['nodes'].append(dict(name=name,mesh=len(G['meshes'])-1,**rest.get(name,{})));idx[name]=top[name]=len(G['nodes'])-1
        if name in PIV:
            d=dict(name=name+'_Pivot',translation=[float(x) for x in o],children=[idx[name]])
            if not np.allclose(F,np.eye(3)):d['rotation']=[float(x) for x in quat(F)]
            G['nodes'].append(d);top[name]=len(G['nodes'])-1
    for name in sorted(M):G['nodes'][idx[parent[name]] if name in parent else 0].setdefault('children',[]).append(top[name])
    for name,ch in ANIM.items():
        a=dict(name=name,channels=[],samplers=[])
        for node,pth,t,v in ch:
            if node not in idx:print('no node',node);continue
            a['samplers'].append(dict(input=buf(np.asarray(t).astype('<f4'),'SCALAR',5126,None,True),output=buf(np.asarray(v).astype('<f4'),'VEC4' if pth=='rotation' else 'VEC3',5126),interpolation='LINEAR'));a['channels'].append(dict(sampler=len(a['samplers'])-1,target=dict(node=idx[node],path=pth)))
        G['animations'].append(a)
    while len(B)%4:B.append(0)
    G['buffers']=[dict(byteLength=len(B))];js=json.dumps(G,separators=(',',':')).encode();js+=b' '*(-len(js)%4)
    open(path,'wb').write(struct.pack('<III',0x46546C67,2,20+len(js)+8+len(B))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(B),0x4E4942)+B)
