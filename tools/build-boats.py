# Real boat models for the harbours: reads the makers' files, makes them light and writes assets/isles/boats.bin + boats.webp
#   python3 tools/build-boats.py <folder with yacht, ferry, speed, lct> <out folder>
# Speedboat "Fast Boat 30" by gogiart, safari yacht "Yacht" by Sergei, ferry "2010 Vaporetto" by r_ka, landing craft "Korean LCT Type Car Ferry" by Sea Land Air: all CC BY 4.0 (sketchfab.com)
import sys,os,glob,json,struct,re,math
import numpy as np,bpy,bmesh
from PIL import Image,ImageFilter
SRC,OUT=sys.argv[1],sys.argv[2];ONLY=sys.argv[3:] ;TMP='/tmp/bb';os.makedirs(TMP,exist_ok=True)
FLAT,CONC,DECK,GLASS,TEX=0,8,2,12,14
srgb=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=24
    w=bpy.data.worlds.new('w');s.world=w;w.light_settings.distance=2.5
def meshes():return [o for o in bpy.context.scene.objects if o.type=='MESH']
def join(obs,name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:o.select_set(True)
    bpy.context.view_layer.objects.active=obs[0]
    if len(obs)>1:bpy.ops.object.join()
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True);o=bpy.context.view_layer.objects.active;o.name=name;return o
def active(o):
    bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
def weld(o,d=.002):
    b=bmesh.new();b.from_mesh(o.data);bmesh.ops.remove_doubles(b,verts=b.verts,dist=d);bmesh.ops.dissolve_degenerate(b,edges=b.edges,dist=d*.5);b.to_mesh(o.data);b.free()
def dec(o,n):
    o.data.calc_loop_triangles();t=len(o.data.loop_triangles)
    if t<=n:return
    active(o);m=o.modifiers.new('d','DECIMATE');m.ratio=n/t;bpy.ops.object.modifier_apply(modifier='d')
def copy(o):
    c=o.copy();c.data=o.data.copy();bpy.context.scene.collection.objects.link(c);return c
def smooth(o,deg):active(o);bpy.ops.object.shade_auto_smooth(angle=math.radians(deg)) if 0 else (o.data.shade_smooth(),o.data.set_sharp_from_angle(angle=math.radians(deg)))
def ao(o):   # light that does not get into corners, written into the corners of the faces
    a=o.data.color_attributes.new('ao','FLOAT_COLOR','CORNER');o.data.color_attributes.active_color=a;active(o)
    if not o.data.materials:o.data.materials.append(bpy.data.materials.new('x'))
    bpy.context.scene.render.bake.target='VERTEX_COLORS';bpy.ops.object.bake(type='AO')
def out(o,M,k,y0,fn,double=None):
    """fn(material name, face centre, normal, uv(3,2), points) -> dict(l layer, c linear colour, r rough, p paint, g glow, uv or None) in game space"""
    m=o.data;m.calc_loop_triangles();A=m.color_attributes.get('ao');U=m.uv_layers.active;V={};pos=[];N=[];uv=[];T=[];Mm=[];I=[]
    M=np.array(M,float)
    co=np.array([v.co[:] for v in m.vertices])@M.T*k;co[:,1]-=y0
    cn=np.array([n.vector[:] for n in m.corner_normals])@M.T
    for t in m.loop_triangles:
        ps=co[list(t.vertices)];nn=np.array(t.normal)@M.T;q=np.array([U.data[l].uv[:] for l in t.loops]) if U else np.zeros((3,2))
        s=fn(m.materials[t.material_index].name if m.materials else '',ps.mean(0),nn,q,ps)
        if not s:continue
        for side in ((1,-1) if s.get('two') else (1,)):
            idx=[]
            for j,l in enumerate(t.loops):
                n=cn[l]*side;a=(A.data[l].color[0] if A else 1);a=1 if s.get('two') and s.get('p')==1 else .35+.65*a;c=np.array(s['c'])*a;w=s['uv'][j] if s.get('uv') is not None else (0,0)
                key=(t.vertices[j],tuple(np.round(n*16).astype(int)),tuple(np.round(w,4)),tuple(np.round(np.sqrt(np.clip(c,0,1))*40).astype(int)),s['l'],s.get('p',0))
                if key not in V:
                    V[key]=len(pos);pos.append(ps[j]);N.append(n);uv.append(w);T.append([*np.sqrt(np.clip(c,0,1))*255,0]);Mm.append([s['l'],s.get('r',.8)*255,s.get('p',0),s.get('g',0)*255])
                idx.append(V[key])
            I+=idx if side>0 else idx[::-1]
    r=dict(p=np.array(pos,np.float32),n=np.array(N),u=np.array(uv,np.float32),t=np.clip(np.array(T),0,255).astype(np.uint8),m=np.clip(np.array(Mm),0,255).astype(np.uint8),i=np.array(I,np.uint32))
    print(o.name,'tris',len(I)//3,'verts',len(pos),'box',r['p'].min(0).round(2),r['p'].max(0).round(2));return r
R={};LAY={}
def tex(name,f):
    for g in glob.glob(f'{SRC}/{name}/textures/*'):
        if 'gloss' in g and 'gloss' not in f:continue
        if re.sub(r'\W','',os.path.basename(g)).lower().startswith(re.sub(r'\W','',f).lower()):return g
# ------------------------------------------------------------ safari yacht
def yacht():
    clear();bpy.ops.import_scene.fbx(filepath=f'{SRC}/yacht/source/Yacht.fbx');o=join(meshes(),'yacht');S=1024
    al=Image.open(tex('yacht','Yacht_a')).convert('RGB').resize((S,S),Image.LANCZOS);ao=np.asarray(Image.open(tex('yacht','Yacht_01')).convert('L').resize((S,S),Image.LANCZOS))/255.
    met=np.asarray(Image.open(tex('yacht','01_-_Default_Metallic')).resize((S,S),Image.LANCZOS))/255.;ro=np.asarray(Image.open(tex('yacht','01_-_Default_Rough')).resize((S,S),Image.LANCZOS))/255.
    a=np.asarray(al).astype(float);gr=a.mean(2);gl=(met>.5)&(gr<130)&(ro<.12);white=(a.min(2)>170);a[white]=a[white]*1.13;a=a*(.42+.58*ao[...,None]);a[gl]=[26,32,38]
    al=np.where(gl,128,255);LAY['yacht']=np.dstack([np.clip(a,0,255),al]).astype(np.uint8)
    smooth(o,38);M=[[-1,0,0],[0,0,1],[0,1,0]];k=33.1/40.33
    f=lambda n,c,N,q,p:dict(l=TEX,c=(1,1,1),r=.42,uv=[(u,1-v) for u,v in q])
    w=copy(o);b=.0
    R['safari']=[out(o,M,k,YW,f)];weld(w,.03);dec(w,1100);smooth(w,40);R['safari'].append(out(w,M,k,YW,f))
YW=.45
# ------------------------------------------------------------ ferry
def ferry():
    clear();bpy.ops.import_scene.fbx(filepath=f'{SRC}/ferry/source/m000.fbx');o=join(meshes(),'ferry');T={'Underwater ':'vaparetto_01','Roof':'vaparetto_03','Side':'vaparetto_02','Rilings':'vaparetto_05','Window':'vaparetto_04_dif.','Deck_stuff':'vaparetto_06'}
    b=bmesh.new();b.from_mesh(o.data);names=[m.name for m in o.data.materials];bad=[i for i,n in enumerate(names) if n.startswith('Standard')]   # company signs, route board, numbers
    bmesh.ops.delete(b,geom=[f for f in b.faces if f.material_index in bad],context='FACES');b.to_mesh(o.data);b.free()
    S=1024;old=o.data.uv_layers.active.name;nu=o.data.uv_layers.new(name='bake');o.data.uv_layers.active=nu;active(o)
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=math.radians(60),island_margin=.003);bpy.ops.object.mode_set(mode='OBJECT')
    img=bpy.data.images.new('b',S,S,float_buffer=False,alpha=True);res={}
    def bake(kind,mask=0):
        for m in o.data.materials:
            m.use_nodes=True;nt=m.node_tree;nt.nodes.clear();e=nt.nodes.new('ShaderNodeEmission');u=nt.nodes.new('ShaderNodeOutputMaterial');nt.links.new(e.outputs[0],u.inputs[0]);n=m.name
            if n in T or n+' ' in T:
                x=nt.nodes.new('ShaderNodeTexImage');x.image=bpy.data.images.load(tex('ferry',T.get(n,T.get(n+' '))),check_existing=True);uv=nt.nodes.new('ShaderNodeUVMap');uv.uv_map=old;nt.links.new(uv.outputs[0],x.inputs[0])
                if mask==0:nt.links.new(x.outputs['Color'],e.inputs[0])
                elif mask==1:
                    if n=='Rilings':x.image.colorspace_settings.name='sRGB';nt.links.new(x.outputs['Alpha'],e.inputs[0])
                    else:e.inputs[0].default_value=(1,1,1,1)
                elif mask==2:
                    if n=='Window':x.image=bpy.data.images.load(tex('ferry','vaparetto_04_dif_gloss'),check_existing=True);nt.links.new(x.outputs['Color'],e.inputs[0])
                    else:e.inputs[0].default_value=(0,0,0,1)
            if mask==3:
                for l in list(e.inputs[0].links):nt.links.remove(l)
                e.inputs[0].default_value=(1,1,1,1) if n=='Rilings' else (0,0,0,1)
            t=nt.nodes.new('ShaderNodeTexImage');t.image=img;nt.nodes.active=t
        img.colorspace_settings.name='sRGB';active(o);bk=bpy.context.scene.render.bake;bk.margin=6;bk.target='IMAGE_TEXTURES';bpy.context.scene.cycles.samples=32 if kind=='AO' else 4
        bpy.ops.object.bake(type=kind,margin=6);p=np.empty(S*S*4,np.float32);img.pixels.foreach_get(p);return p.reshape(S,S,4)[::-1,:,:3].copy()
    c=bake('EMIT');al=bake('EMIT',1)[...,0];gl=bake('EMIT',2)[...,0];sh=bake('AO')[...,0];rail=bake('EMIT',3)[...,0]
    a=c*255*1.12*(.45+.55*sh[...,None]);ga=gl>.5;print('glass',ga.mean(),'cut',(al<.4).mean());a[ga]=a[ga]*.75;alpha=np.where((al<.45)&(rail>.5),30,np.where(ga,128,255));a[c.sum(2)<.004]=[205,203,196]
    LAY['ferry']=np.dstack([np.clip(a,0,255),alpha]).astype(np.uint8)
    smooth(o,35);M=[[0,-1,0],[0,0,1],[-1,0,0]];k=20.7/27.12
    f=lambda n,c,N,q,p:dict(l=TEX+1,c=(1,1,1),r=.6,uv=[(u,1-v) for u,v in q],two=n in('Rilings','Side','Roof'))
    o.data.uv_layers.active=o.data.uv_layers['bake'];w=copy(o);R['ferry']=[out(o,M,k,YF,f)]
    b=bmesh.new();b.from_mesh(w.data);nm=[m.name for m in w.data.materials];bmesh.ops.delete(b,geom=[x for x in b.faces if nm[x.material_index] in('Rilings','Deck_stuff')],context='FACES');b.to_mesh(w.data);b.free()
    weld(w,.01);dec(w,800);smooth(w,35);R['ferry'].append(out(w,M,k,YF,f))
YF=.2
# ------------------------------------------------------------ speedboat
def speed():
    clear();bpy.ops.import_scene.fbx if 0 else bpy.ops.wm.obj_import(filepath=glob.glob(f'{SRC}/speed/source/x/*/*.obj')[0])
    G={};col={}
    for o in list(meshes()):
        d=o.dimensions
        if max(d)<.2:bpy.data.objects.remove(o);continue
        G.setdefault(o.data.materials[0].name,[]).append(o)
    for m in bpy.data.materials:
        c=np.array([.6,.6,.6])
        for n in (m.node_tree.nodes if m.node_tree else []):
            if n.type=='TEX_IMAGE' and n.image and n.image.size[0]:
                p=np.empty(n.image.size[0]*n.image.size[1]*4,np.float32);n.image.pixels.foreach_get(p);c=srgb(p.reshape(-1,4)[:,:3]).mean(0)
        col[m.name]=c
    print({k:np.round(v,3).tolist() for k,v in col.items() if k in G})
    P,F=[],[]   # each part by itself: the plain ones stay as they are, the fine ones give up what no one sees
    def thin(o,deg,n):
        m=o.modifiers.new('p','DECIMATE');m.decimate_type='DISSOLVE';m.angle_limit=math.radians(deg);active(o);bpy.ops.object.modifier_apply(modifier='p');m=o.modifiers.new('t','TRIANGULATE');bpy.ops.object.modifier_apply(modifier='t');dec(o,n)
    for k,obs in G.items():
        for o in obs:
            active(o);bpy.ops.object.transform_apply(location=True,rotation=True,scale=True);weld(o,.0008);ar=sum(f.area for f in o.data.polygons);shell=o.name.startswith('line') and ar>5
            if shell:   # the skin of the hull is seen from both sides
                t=bpy.data.materials.get(k+'#') or bpy.data.materials.new(k+'#');o.data.materials[0]=t;col[k+'#']=col[k]
            if ar>.6 and max(o.dimensions)>.6 or shell:c=copy(o);thin(c,6 if shell else 20,int(10+(16 if shell else 24)*ar**.5));F.append(c)
            if len(o.data.polygons)>300 or ar<.6 and len(o.data.polygons)>120:thin(o,2 if shell else 4,int((250 if shell else 20)+210*ar**.5))
            o.data.calc_loop_triangles();P.append(o);print(' ',o.name,k,round(ar,2),len(o.data.loop_triangles),np.round(o.bound_box[0],1),np.round(o.bound_box[6],1))
    lo=join(F,'low');o=join(P,'speed');smooth(o,35);ao(o)
    M=[[0,1,0],[0,0,1],[1,0,0]];s=12.7/11.27
    def f(n,c,N,q,p):
        x=col.get(n,(.5,)*3);r=.45;P=0;l=FLAT
        if n=='acmat_18':return dict(l=GLASS,c=(.03,.04,.045),r=.06,two=1)
        if n=='acmat_20#':P=1
        return dict(l=l,c=x,r=r,p=P,two=n[-1]=='#')
    R['speedboat']=[out(o,M,s,YS,f)];smooth(lo,30);ao(lo);R['speedboat'].append(out(lo,M,s,YS,f))
YS=3.22
# ------------------------------------------------------------ landing craft
def lct():
    clear();import assimp_py as A
    d=open(f'{SRC}/lct/source/x/temp_export.dae').read();open(TMP+'/m.dae','w').write(re.sub(r'<lines .*?</lines>','',d,flags=re.S));s=A.import_file(TMP+'/m.dae',A.Process_Triangulate|A.Process_PreTransformVertices);obs=[]
    for m in s.meshes:
        v=np.array(m.vertices).reshape(-1,3);f=np.array(m.indices).reshape(-1,3);n=s.materials[m.material_index].get('NAME','x');me=bpy.data.meshes.new(n);me.from_pydata(v.tolist(),[],f.tolist());mt=bpy.data.materials.get(n) or bpy.data.materials.new(n);me.materials.append(mt);o=bpy.data.objects.new(n,me);bpy.context.scene.collection.objects.link(o);obs.append(o)
    o=join(obs,'lct')
    # the real one is 66 m: a stretch of plain car deck comes out of the middle
    b=bmesh.new();b.from_mesh(o.data);bmesh.ops.remove_doubles(b,verts=b.verts,dist=.0005)
    seen=set();dup=[]
    for f in b.faces:
        k=tuple(sorted(v.index for v in f.verts))
        if k in seen:dup.append(f)
        seen.add(k)
    print('double faces',len(dup));bmesh.ops.delete(b,geom=dup,context='FACES_ONLY')
    for z in(Z1,Z2):bmesh.ops.bisect_plane(b,geom=b.verts[:]+b.edges[:]+b.faces[:],plane_co=(0,0,z),plane_no=(0,0,1),dist=1e-5)
    bmesh.ops.delete(b,geom=[f for f in b.faces if Z2<f.calc_center_median().z<Z1],context='FACES')
    for v in b.verts:
        if v.co.z<Z2+1e-4 and not(v.co.z>Z2+1e-3):v.co.z+=Z1-Z2
    b.to_mesh(o.data);b.free();lo=copy(o);smooth(o,30);ao(o)
    L=65.6-(Z1-Z2);k=32.4/L;M=[[-1,0,0],[0,1,0],[0,0,-1]];mid=5.7
    C={'Color_M06':(.34,.34,.34),'Color_I08':(.02,.03,.25),'Color_C08':(.20,.045,.03),'material_1':(.75,.6,.05),'material':(.70,.70,.68),'Metal_Seamed':(.36,.37,.37),'Metal_Rough':(.08,.09,.10),'_0131_Silver':(.55,.56,.56),'__':(.075,.22,.10),'Color_B05':(.78,.20,.03),'Metal_Silver':(.74,.74,.72)}
    print('lct scale',k)
    def f(n,c,N,q,p):
        if n=='Color_H05':return dict(l=GLASS,c=(.03,.04,.045),r=.06,g=.5,two=1)
        P=1 if n=='Color_I08' or (n in('material','Metal_Silver') and abs(N[0])>.8 and abs(c[0])>.47*11.4*k and c[1]<2.3) else 2 if 0 else 0
        l=CONC if n in('__','Metal_Rough','Metal_Seamed') else FLAT;return dict(l=l,c=C.get(n,(.6,.6,.6)),r=.6,p=P,two=1,uv=p[:,[0,2]]/3.2 if l==CONC else None)
    R['landing']=[out(o,M,k,YL,f)];weld(lo,.12);dec(lo,700);smooth(lo,30);ao(lo);R['landing'].append(out(lo,M,k,YL,f))
Z1,Z2,YL=-13.0,-34.0,1.25
FN=dict(yacht=yacht,ferry=ferry,speed=speed,lct=lct)
for n in (ONLY or FN):FN[n]()
# middle the boats, then write: one JSON line of offsets, then the numbers
H={};B=b''
def put(a):
    global B
    B+=b'\0'*(-len(B)%4);o=len(B);B+=a.tobytes();return o
for n,L in R.items():
    lo,hi=L[0]['p'].min(0),L[0]['p'].max(0);cx,cz=(lo[0]+hi[0])/2,(lo[2]+hi[2])/2;H[n]=[];print(n,'size',(hi-lo).round(2),'top',hi[1].round(2),'draft',lo[1].round(2))
    for g in L:
        p=g['p']-[cx,0,cz];a,s=p.min(0),(p.max(0)-p.min(0))/65535;H[n].append(dict(v=len(p),i=len(g['i']),lo=a.tolist(),s=s.tolist(),p=put(np.round((p-a)/s).astype(np.uint16)),n=put(np.clip(np.round(g['n']*127),-127,127).astype(np.int8)),u=put(np.clip(np.round(g['u']*8192),-32768,32767).astype(np.int16)),t=put(g['t']),m=put(g['m']),x=put(g['i'].astype(np.uint16))))
        assert len(p)<65536
h=json.dumps(H,separators=(',',':')).encode();h+=b' '*(-len(h)%4);os.makedirs(OUT,exist_ok=True);open(OUT+'/boats.bin','wb').write(struct.pack('<I',len(h))+h+B)
if len(LAY)==2:Image.fromarray(np.vstack([LAY['yacht'],LAY['ferry']])).save(OUT+'/boats.webp',quality=86,method=6,exact=True)
np.save(TMP+'/r.npy',R,allow_pickle=True);print('bin',os.path.getsize(OUT+'/boats.bin'))
