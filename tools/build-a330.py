"""Airbus A330-200 for Lyzal Air.
Outside, wings, engines and wheels: the A330-243 of "airbus a330s (remake)" by piggyrockstarYT (Sketchfab, CC BY 4.0). Its nose and tail shapes are
drawn again as one smooth, level skin, the better wing is used on both sides, and real window and door openings are cut into it.
Inside: the walk-in cabin, cockpit, holds and doors the game already had.
Usage: python3 build-a330.py "a330 remakes.glb" old.glb out.glb"""
import bpy,sys,json,math,numpy as np
from mathutils import Matrix
from artkit import *
from artkit import write
from glbkit import scene
from gl import load
SRC,OLD,OUT=sys.argv[1:4]
JO,BO=load(OLD);NO={n['name']:(i,n) for i,n in enumerate(JO['nodes'])};O=scene(OLD);PAR={c:i for i,n in enumerate(JO['nodes']) for c in n.get('children',[])}
def acco(i):
    a=JO['accessors'][i];v=JO['bufferViews'][a['bufferView']];n={'SCALAR':1,'VEC3':3,'VEC4':4,'VEC2':2}[a['type']];return np.frombuffer(BO,'<f4',a['count']*n,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,n)
M={};PIV={};GR=[];ANIM={}
def add(node,mat,p,n,t,uv=None):
    if len(t):
        t=np.asarray(t);u,i=np.unique(t,return_inverse=True);p,n,t=p[u],n[u],i.reshape(-1,3);k=np.c_[(p*2e4).round(),(n*60).round()].astype(np.int64);_,f,j=np.unique(k,axis=0,return_index=True,return_inverse=True);j=j.ravel();t=j[t];ok=(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2]);M.setdefault(node,[]).append((mat,p[f],n[f],t[ok],None))
# ---------------------------------------------------------------- the source: one of six planes in the file, 58.82 m long, nose to +z
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=SRC);bpy.context.view_layer.update();RAW={}
for o in [o for o in bpy.context.scene.objects if o.type=='MESH']:
    x=(o.matrix_world@o.data.vertices[0].co).x
    if not -9.9<x<-7.2 or len(o.data.polygons)>9000:continue
    if o.name.startswith('Torus') or (o.name.startswith('Cylinder.1') and len(o.data.polygons)==124):d=o.modifiers.new('d','DECIMATE');d.ratio=.16 if o.name.startswith('Torus') else .6;d.use_collapse_triangulate=True
    m=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();m.calc_loop_triangles();W=o.matrix_world;NM=np.array(W.to_3x3().inverted().transposed());lv=np.array([l.vertex_index for l in m.loops]);v=np.array([W@q.co for q in m.vertices])[lv];n=np.array([c.vector for c in m.corner_normals])@NM.T;n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9
    col=[]
    for s in o.material_slots:
        p=[q for q in s.material.node_tree.nodes if q.type=='BSDF_PRINCIPLED'] if s.material and s.material.node_tree else [];col.append(tuple(p[0].inputs[0].default_value[:3]) if p else (.8,.8,.8))
    RAW[o.name]=dict(p=v,n=n,t=np.array([q.loops[:] for q in m.loop_triangles]),mi=np.array([q.material_index for q in m.loop_triangles]),col=col or [(.8,.8,.8)],lv=lv)
lo=min(q['p'][:,1].min() for q in RAW.values());hi=max(q['p'][:,1].max() for q in RAW.values());K=58.82/(hi-lo);cx=np.mean([min(q['p'][:,0].min() for q in RAW.values()),max(q['p'][:,0].max() for q in RAW.values())]);mid=(lo+hi)/2
for q in RAW.values():
    p=(q['p']-[cx,mid,0])*K;q['p']=np.c_[p[:,0],p[:,2],-p[:,1]];q['n']=np.c_[q['n'][:,0],q['n'][:,2],-q['n'][:,1]]
def isles(p,t):
    _,w=np.unique((p*1e3).round().astype(int),axis=0,return_inverse=True);w=w.ravel();par=np.arange(w.max()+1)
    def f(a):
        while par[a]!=a:par[a]=par[par[a]];a=par[a]
        return a
    for a,b,c in w[t]:par[f(b)]=f(a);par[f(c)]=f(a)
    return np.array([f(a) for a in w[t[:,0]]])
for q in RAW.values():
    p,t=q['p'],q['t'];w=isles(p,t);e=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]])
    for i in np.unique(w):
        k=w==i;c=p[t[k]].reshape(-1,3).mean(0);
        if ((p[t[k]].mean(1)-c)*e[k]).sum()<0:t[k]=t[k][:,::-1]
    e=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]])[:,None]
    for j in range(3):b=(q['n'][t[:,j]]*e[:,0]).sum(1)<0;q['n'][t[b,j]]*=-1
B=RAW['Cylinder.194'];bi=isles(B['p'],B['t']);big=np.zeros(len(bi),bool)
for i in np.unique(bi):
    if (bi==i).sum()>500:big|=bi==i
def section(z):   # where a slice meets the skin
    s=[]
    for tr in B['p'][B['t'][big]]:
        d=tr[:,2]-z;q=[tr[a]+(tr[b]-tr[a])*d[a]/(d[a]-d[b]) for a,b in((0,1),(1,2),(2,0)) if d[a]*d[b]<0]
        if len(q)==2:s+=[q[0]+(q[1]-q[0])*k for k in np.linspace(0,1,9)]
    return np.array(s)
# level it: the crown of an A330 is a straight line; the model leans nose down
zz=np.arange(-12,19,1.);S={z:section(z+.013) for z in zz};top=np.array([S[z][:,1].max() for z in zz]);A=np.polyfit(zz,top,1)[0];cc=np.mean([(S[z][:,0].max()+S[z][:,0].min())/2 for z in zz])
ang=-math.atan(A);R=np.array([[1,0,0],[0,math.cos(ang),-math.sin(ang)],[0,math.sin(ang),math.cos(ang)]]).T;R=R if abs((np.array([0,A,1.])@R.T)[1])<abs((np.array([0,A,1.])@R)[1]) else R.T
RT=2.82;cy=(np.polyval(np.polyfit(zz,top,1),0))-RT;move=lambda p:(p-[cc,0,0])@R.T-[0,cy,0]
print('scale',round(K,3),'lean',round(math.degrees(ang),2),'middle',round(cc,3),'lift',round(-cy,3))
for k,q in RAW.items():q['p']=move(q['p']);q['n']=q['n']@R.T
q=np.array([0,0,0.]);zmax=B['p'][:,2].max();zmin=B['p'][B['t'][big]].reshape(-1,3)[:,2].min();shift=29.41-zmax
for q in RAW.values():q['p'][:,2]+=shift
zmin+=shift
# ---------------------------------------------------------------- one smooth skin: the artist's cross-sections, both sides made alike, a true tube in the middle
NT=72;TH=np.linspace(0,math.pi,NT//2+1)   # from the crown down to the keel
def half(z):
    s=section(z);c=(s[:,1].max()+s[:,1].min())/2;a=np.arctan2(np.abs(s[:,0]),s[:,1]-c);r=np.hypot(s[:,0],s[:,1]-c);b=np.array([np.median(r[np.abs(a-t)<.1]) if (np.abs(a-t)<.1).any() else np.nan for t in TH]);g=np.isfinite(b);b=np.interp(TH,TH[g],b[g]);e=np.r_[b[3:0:-1],b,b[-2:-5:-1]];return c,np.convolve(e,[.05,.12,.2,.26,.2,.12,.05],'valid')
from scipy.ndimage import gaussian_filter1d as gf
from scipy.interpolate import PchipInterpolator as PC
zs=np.r_[np.arange(zmin+.02,-9.9,.4),29.41-np.linspace(3.22,.22,46)**2];SC=[half(z) for z in zs];C0=np.array([a for a,_ in SC]);R0=np.array([b for _,b in SC])
nz=zs>0;tl=~nz
for w in(nz,tl):   # iron out the flat facets along the length
    i=np.where(w)[0]
    if w is nz:
        u=np.sqrt(29.41-zs[i]);tip=B['p'][np.argmax(B['p'][:,2])][1];lin=(R0[i[-1]]/u[-1]);X=R0[i]/u[:,None];C0[i]=gf(np.r_[C0[i],np.full(8,tip)],2.6,mode='nearest')[:len(i)];R0[i]=gf(X,2.6,axis=0,mode='nearest')*u[:,None]
    else:C0[i]=gf(C0[i],1.6,mode='nearest');R0[i]=gf(R0[i],1.6,axis=0,mode='nearest')
sm=lambda a,b,x:(lambda k:k*k*(3-2*k))(np.clip((x-a)/(b-a),0,1));wn=np.where(nz,sm(20.2,24.2,zs),sm(-10.5,-17,zs));C1=C0*wn;R1=R0*wn[:,None]+RT*(1-wn[:,None])
Zt=np.r_[zs,-9.5,18.8,29.41];o=np.argsort(Zt);tipy=B['p'][np.argmax(B['p'][:,2])][1];Cc=PC(Zt[o],np.r_[C1,0,0,tipy][o]);Rr=PC(Zt[o],np.r_[R1,np.full((2,len(TH)),RT),np.full((1,len(TH)),.001)][o])
def ring(z,t=TH):z=np.atleast_1d(z);c=Cc(z);r=Rr(z);return np.stack([r*np.sin(TH),c[:,None]+r*np.cos(TH),np.repeat(z[:,None],len(TH),1)],2)
Zr=np.r_[np.linspace(zmin+.02,-10,38),np.linspace(-10,20,26)[1:],29.41-np.linspace(math.sqrt(9.41),.03,48)[1:]**2];G=ring(Zr);m=len(TH)
G=np.concatenate([G,G[:,-2:0:-1]*[-1,1,1]],1);nt=G.shape[1];P=G.reshape(-1,3);dz=np.gradient(G,Zr,axis=0);dt=(np.roll(G,-1,1)-np.roll(G,1,1));N=np.cross(dt,dz).reshape(-1,3);N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-12
if (N[len(N)//2]*[1,1,0]*P[len(N)//2]).sum()<0:N=-N
i,j=np.meshgrid(np.arange(len(Zr)-1),np.arange(nt),indexing='ij');a=(i*nt+j).ravel();b=(i*nt+(j+1)%nt).ravel();T=np.r_[np.c_[a,b,a+nt],np.c_[b,b+nt,a+nt]];e=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]);f=(e*N[T].mean(1)).sum(1)<0;T[f]=T[f][:,::-1]
def XW(z,y):   # half width of the hull at a length and height
    g=ring(z)[0];return float(np.interp(-y,-g[:,1],g[:,0],left=0,right=0))
def on(z,y,s):
    x=XW(z,y);h=.02;n=np.array([1.,-(XW(z,y+h)-XW(z,y-h))/(2*h),-(XW(z+h,y)-XW(z-h,y))/(2*h)]);n/=np.linalg.norm(n);return np.array([x*s,y,z]),n*[s,1,1]
print('skin',len(T),'nose',G[-1].mean(0).round(2),'tail',G[0].mean(0).round(2),'widest at -16, -20, -24, 24, 26, 28',[round(max(XW(z,y) for y in np.arange(-1,3,.1)),2) for z in(-16,-20,-24,24,26,28)])
# ---------------------------------------------------------------- windscreen: the artist's six panes, seen from a point behind it
eye=np.array([0,.1,24.6]);look=lambda p:np.c_[np.arctan2(p[:,0],p[:,2]-eye[2]),np.arctan2(p[:,1]-eye[1],np.hypot(p[:,0],p[:,2]-eye[2]))]*2.5
g=B['mi']==1;gt=B['t'][g];gi=isles(B['p'],gt);panes=[]
from scipy.spatial import ConvexHull
for i in np.unique(gi):
    v=B['p'][gt[gi==i]].reshape(-1,3)
    if v[:,0].mean()<.1:continue
    u=np.unique(look(v).round(4),axis=0)
    if len(u)<4:continue
    h=u[ConvexHull(u).vertices];panes.append(h)
panes=[h for h in panes if np.ptp(h[:,0])>.15 and np.ptp(h[:,1])>.1];print('panes on one side',len(panes),[(h.min(0).round(2).tolist(),h.max(0).round(2).tolist()) for h in panes])
def soft(h,r=.03):   # rounded corners
    o=[]
    for a,b,c in zip(np.roll(h,1,0),h,np.roll(h,-1,0)):
        u,v=a-b,c-b;l=min(r,np.linalg.norm(u)/3,np.linalg.norm(v)/3);p,q=b+u/np.linalg.norm(u)*l,b+v/np.linalg.norm(v)*l;o+=[p,(p+q+2*b)/4,q]
    return np.array(o)
shrink=lambda h,d:(lambda c:c+(h-c)*(1-d/np.linalg.norm(h-c,axis=1,keepdims=True)))(h.mean(0))
six=[soft(h) for h in panes]+[soft(h*[-1,1]) for h in panes];HL=[(shrink(h,.028),9) for h in six]+[(h,9) for h in six]
fz=P[T][:,:,2].min(1)>25.4;P,N,T,gp=split(P,N,T,np.where(fz,9,0),HL,co=look(P))
for x in gp[:6]:add('Window_Glass','Window_Glass',P-N*.012,N,x)
for x in gp[6:]:add('Cockpit_Window_Frames','Window_Frame_Black',P,N,x)
gl=np.concatenate(gp[:6]);print('glass',P[gl].reshape(-1,3).min(0).round(2),P[gl].reshape(-1,3).max(0).round(2))
# ---------------------------------------------------------------- cabin windows, doors and holds where the game's cabin has them
fn=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]);fn/=np.linalg.norm(fn,axis=1,keepdims=True)+1e-12;C=P[T].mean(1);SIDE=np.where(fn[:,0]>.08,1,np.where(fn[:,0]<-.08,-1,0))
def outline(cz,cy,w,h,r,k=4,st=.12):
    o=[]
    for sx,sy,a0 in((1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)):
        for i in range(k):a=math.radians(a0+90*i/(k-1));o.append((cz+sx*(w/2-r)+r*math.cos(a),cy+sy*(h/2-r)+r*math.sin(a)))
    o=np.array(o);pts=[]
    for a,b in zip(o,np.roll(o,-1,0)):n=max(1,int(np.linalg.norm(b-a)/st));pts+=[a+(b-a)*i/n for i in range(n)]
    return np.array(pts)
grow=lambda q,g:(lambda c,e:c+(q-c)*(e+g)/e)((q.min(0)+q.max(0))/2,(q.max(0)-q.min(0))/2)
wins=[]
for q in O:
    if q['node']=='Window_Glass':
        r=isles(q['p'],q['t'])
        for i in np.unique(r):
            e=q['p'][q['t'][r==i]].reshape(-1,3);c=(e.min(0)+e.max(0))/2;s=np.ptp(e,axis=0)
            if c[2]<24.4 and s[2]<.5:wins.append((round(float(c[2]),2),round(float(c[1]),2),1 if c[0]>0 else -1,round(float(s[2]),2),round(float(s[1]),2)))
wins=sorted(set(wins));print('windows',len(wins),wins[:2])
DOORS={}
for q in O:
    if q['node'].startswith('Door_') and q['mat']=='Livery_White':e=q['p'];DOORS[q['node']]=(e.min(0),e.max(0),1 if e[:,0].mean()>0 else -1)
HO=[];KIND=[];dw={}
for k,(lo,hi,s) in DOORS.items():
    HO.append((outline((lo[2]+hi[2])/2,(lo[1]+hi[1])/2,hi[2]-lo[2],hi[1]-lo[1],.13,st=.07 if 'Cargo' not in k else .1),s));KIND.append(k)
    if 'Cargo' not in k:dw[k]=outline((lo[2]+hi[2])/2,.62,.16,.26,.075,k=3)
WO=[(outline(z,y,w,h,min(w,h)*.42,k=3,st=.2),s) for z,y,s,w,h in wins]
P1,N1,T1,got=split(P,N,T,SIDE,HO+WO);add('Fuselage','Livery_White',P1,N1,T1)
def strip(node,mat,q0,i0,q1,i1,s,outw,flatn=False):
    a=[];b=[];na=[]
    for (z0,y0),(z1,y1) in zip(q0,q1):A0=on(z0,y0,s);B0=on(z1,y1,s);a.append(A0[0]-A0[1]*i0);b.append(B0[0]-B0[1]*i1);na.append(A0[1])
    a,b,na=map(np.array,(a,b,na));m=len(a);p=np.r_[a,b];i=np.arange(m);j=(i+1)%m;t=np.r_[np.c_[i,j,i+m],np.c_[j,j+m,i+m]]
    if flatn:n=np.r_[na,na]
    else:c=a.mean(0);n=a-c;n-=na*(n*na).sum(1,keepdims=True);n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9;n=np.r_[n,n]*(1 if outw else -1)
    e=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]]);b_=(e*n[t].mean(1)).sum(1)<0;t[b_]=t[b_][:,::-1];add(node,mat,p,n,t)
def pane(node,q,s,ins):
    p=[];n=[]
    for z,y in q:a=on(z,y,s);p.append(a[0]-a[1]*ins);n.append(a[1])
    p=np.array(p);n=np.array(n);m=len(p);p=np.r_[p,[p.mean(0)]];n=np.r_[n,[n.mean(0)]];i=np.arange(m);t=np.c_[i,(i+1)%m,np.full(m,m)];e=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]]);b=(e*n[t].mean(1)).sum(1)<0;t[b]=t[b][:,::-1];add(node,'Window_Glass',p,n,t)
for q,s in WO:strip('Fuselage_Window_Frames','Seam_Gray',grow(q,.016),-.003,q,-.003,s,False,True);strip('Fuselage_Window_Frames','Cabin_Window_Bezel',q,0,q,.06,s,False);pane('Window_Glass',q,s,.022)
for (q,s),k in zip(HO,KIND):
    d=grow(q,-.008);strip('Frame_'+k[5:],'Seam_Gray',grow(q,.014),-.004,q,-.004,s,False,True);strip('Frame_'+k[5:],'Seam_Gray',q,0,q,.1,s,False)
    pd,nd,_,gd=split(P,N,T,SIDE,[(d,s)]);tt=gd[0]
    if k in dw:p2,n2,t2,_=split(pd,nd,tt,np.full(len(tt),s),[(dw[k],s)]);add(k,'Livery_White',p2,n2,t2);strip(k,'Cabin_Window_Bezel',dw[k],0,dw[k],.06,s,False);pane(k,dw[k],s,.022)
    else:add(k,'Livery_White',pd,nd,tt)
    strip(k,'Livery_White',d,0,d,.08,s,True)
# ---------------------------------------------------------------- the inside the game already had, kept within the skin
zg=np.arange(zmin+.3,29.2,.2);RG_=ring(zg);TOP=RG_[:,:,1].max(1);BOT=RG_[:,:,1].min(1)
def fit(p,g=.07):
    p=p.copy();z=np.clip(p[:,2],zg[0],zg[-1]);p[:,1]=np.clip(p[:,1],np.interp(z,zg,BOT)+g,np.interp(z,zg,TOP)-g);k=np.clip((z-zg[0])/.2,0,len(zg)-1.001);i=k.astype(int);w=k-i;l=np.empty(len(p))
    for r in np.unique(i):
        s=i==r;a=np.interp(-p[s,1],-RG_[r,:,1],RG_[r,:,0]);b=np.interp(-p[s,1],-RG_[r+1,:,1],RG_[r+1,:,0]);l[s]=a+(b-a)*w[s]
    l=np.maximum(.03,l-g);p[:,0]=np.clip(p[:,0],-l,l);return p
KEEP=('Cabin_','Cargo_Containers','Cockpit_Interior','Cockpit_Screens','Cockpit_Headsets','Lav_','Galleys');mv={}
for q in O:
    n=q['node'];p=q['p']
    if n.startswith(KEEP) and not(n=='Cabin_Liner' and q['mat']=='Cockpit_Liner'):
        a=fit(p,.012 if n=='Cabin_Window_Bezels' else .05 if n=='Cabin_Liner' else .08);k=np.abs(a-p).max(1)
        if (k>.03).any():mv[n]=(int((k>.03).sum()),round(float(k.max()),2))
        add(n,q['mat'],a,q['n'],q['t'])
    elif n.startswith('Door_') and q['mat'] not in('Livery_White','Window_Glass'):add(n,q['mat'],fit(p,.05) if n in DOORS else p,q['n'],q['t'])
print('inside moved',mv)
zc=min(q['p'][:,2].min() for q in O if q['node']=='Cabin_Liner' and q['mat']=='Cockpit_Liner');ck=(C[:,2]>zc)&(C[:,2]<28.75)&(C[:,1]>-2.4);pl=P-N*.06;pl[:,2]=P[:,2];add('Cabin_Liner','Cockpit_Liner',pl,-N,T[ck][:,::-1])
for n in list(M):
    if n.startswith('Door_'):PIV[n]=(np.array(JO['nodes'][PAR[NO[n][0]]]['translation'],float),np.eye(3))
# ---------------------------------------------------------------- fixed parts; the left side is also used, mirrored, on the right
def tone(c,white):
    r,g,b=c;l=max(c)
    if l<.07:return 'Engine_Dark'
    if g>r*1.08 and g>b*1.3:return 'Engine_Liner'
    if l<.3:return 'Metal_Dark'
    if l<.62:return 'Gear_Metal'
    return white
def put(node,name,white='Livery_White',one=None,sel=None,off=None,both=True,cen=False):
    q=RAW[name];p,n,t=q['p'].copy(),q['n'],q['t'];s=np.ones(len(t),bool) if sel is None else sel(p[t].mean(1))
    if off is not None:p=p+off
    if cen:p[:,0]-=(p[:,0].min()+p[:,0].max())/2
    for L,x in((('L',1),('R',-1)) if both else (('',1),)):
        for m in np.unique(q['mi']):
            mt=one or tone(q['col'][min(m,len(q['col'])-1)],white);k=s&(q['mi']==m);add(node+('_'+L if both else ''),mt,p*[x,1,1],n*[x,1,1],t[k] if x>0 else t[k][:,::-1])
tipx=RAW['Cylinder.186']['p'][:,0].max();WO_=np.array([30.15-tipx,0,-2.1])   # the real wing and main wheels stand 28.9 m behind the nose
put('Wing','Cylinder.186','Wing_Gray','Wing_Gray',lambda c:c[:,0]<28.35,WO_);put('Winglet','Cylinder.186','Livery_White','Livery_White',lambda c:c[:,0]>=28.35,WO_)
for n in('Cylinder.149','Cylinder.150'):put('Wing',n,'Wing_Gray','Wing_Gray',None,WO_)
put('Nacelle','engine.007',off=WO_);put('Nacelle','Cone.014','Metal','Metal_Dark',off=WO_);put('Nacelle','Cube.046','Livery_White','Livery_White',off=WO_)
for n in('Cube.034','Cube.030'):q=RAW[n]['p'];q[:,1]=2.6+(q[:,1]-2.6)*1.11
put('Stabilizer_V','Cube.034','Livery_White','Livery_White',both=False,cen=True);put('Rudder','Cube.030','Livery_White','Livery_White',both=False,cen=True)
put('Belly_Fairing','Cube.047','Livery_White','Livery_White',off=np.array([0,0,-2.1]),both=False,cen=True)
def left(name):q=RAW[name];return q['p'][:,0].mean()>0
sl=[n for n in('Cube.035','Cube.036') if left(n)][0];el=[n for n in('Cube.028','Cube.029') if left(n)][0]
put('Stabilizer','Cube.035' if sl=='Cube.035' else 'Cube.036','Wing_Gray','Wing_Gray')
for L in 'LR':M.setdefault('Stabilizer_H',[]).extend(M.pop('Stabilizer_'+L))
def hinge(node,p,drop=0.):   # along the front edge
    x=np.abs(p[:,0]);lo,hi=x.min(),x.max();e=[]
    for a in(lo,hi):f=p[np.abs(x-a)<.05*(hi-lo)+.03];e.append(f[f[:,2]>f[:,2].max()-.04].mean(0))
    a,b=e if e[0][0]<e[1][0] else e[::-1];X=(b-a)/np.linalg.norm(b-a);Z=np.array([0,0,1.])-X*X[2];Z/=np.linalg.norm(Z);PIV[node]=((a+b)/2-[0,drop,0],np.stack([X,np.cross(Z,X),Z],1))
for n,src,w,d,of in(('Flap_Inner','Cylinder.187','Wing_Gray',.55,WO_),('Flap_Outer','Cylinder.188','Wing_Gray',.55,WO_),('Aileron','Cylinder.189','Wing_Gray',0,WO_),('Elevator',el,'Wing_Gray',0,None)):
    put(n,src,w,w,None,of)
    for L in 'LR':hinge(n+'_'+L,np.concatenate([x[1] for x in M[n+'_'+L]]),d)
r=M['Rudder'][0][1];e=[]
for y in(r[:,1].min()+.4,r[:,1].max()-.4):f=r[np.abs(r[:,1]-y)<.45];e.append(np.array([0,f[:,1].mean(),f[:,2].max()-.08]))
y=(e[1]-e[0])/np.linalg.norm(e[1]-e[0]);x=np.array([1.,0,0]);PIV['Rudder']=(e[0],np.stack([x,y,np.cross(x,y)],1))
q=RAW['Cone.015'];put('Fan','Cone.015','Metal',None,None,WO_)
for L in 'LR':v=np.concatenate([x[1] for x in M['Fan_'+L]]);PIV['Fan_'+L]=((v.min(0)+v.max(0))/2,np.eye(3))
print('fan',PIV['Fan_L'][0].round(2),q['col'])
tail=G[0].mean(0)
for q in O:
    if q['node']=='APU':add('APU','Metal_Dark',q['p']-(q['p'].min(0)+q['p'].max(0))/2+tail+[0,0,.12],q['n'],q['t'])
w=np.concatenate([x[1] for x in M['Wing_L']]);w=w[w[:,0]>w[:,0].max()-3];le=w[np.argmax(w[:,2])]
for q in O:
    if q['node'] in('Nav_L','Nav_R','Nav_Tail'):s={'Nav_L':1,'Nav_R':-1,'Nav_Tail':0}[q['node']];add(q['node'],q['mat'],q['p']-(q['p'].min(0)+q['p'].max(0))/2+(le*[s,1,1]+[0,0,.02] if s else tail+[0,.12,-.1]),q['n'],q['t'])
# ---------------------------------------------------------------- wheels: upright, all on one level ground
main=[n for n in RAW if (n.startswith('Torus') or n in[f'Cylinder.{k}' for k in range(168,186)])];nose=[n for n in RAW if n.startswith('Torus.02') and False];MN=[];NS=[]
for n in RAW:
    if n.startswith('Torus') or n in[f'Cylinder.{k}' for k in(*range(159,162),*range(163,166),*range(168,186))]:
        c=RAW[n]['p'].mean(0);(NS if c[2]>15 else MN if c[0]>0 else []).append(n)
gz=lambda L:min(RAW[n]['p'][:,1].min() for n in L);GO=-gz(MN);dn=np.array([0,-GO-gz(NS),0]);print('main',len(MN),'nose',len(NS),'ground',round(GO,3),'nose wheels moved',dn[1].round(3))
def wheel(node,p,both,m=24):
    lo,hi=p.min(0),p.max(0);c=(lo+hi)/2;r_=(hi[1]-lo[1])/2;w=(hi[0]-lo[0])/2
    for mat,pr in(('Rubber',[(-.62,.55),(-.96,.72),(-1,.86),(-.78,.97),(-.35,1),(.35,1),(.78,.97),(1,.86),(.96,.72),(.62,.55)]),('Metal',[(-.35,0),(-.35,.3),(-.55,.42),(-.62,.55)]),('Metal',[(.62,.55),(.55,.42),(.35,.3),(.35,0)])):
        a=np.arange(m+1)*2*math.pi/m;x=np.array([q[0] for q in pr])*w;r=np.array([q[1] for q in pr])*r_;V=np.stack([np.repeat(x[:,None],m+1,1),r[:,None]*np.cos(a),r[:,None]*np.sin(a)],2);d=np.gradient(V,axis=0);tg=np.stack([0*a,-np.sin(a),np.cos(a)],1);N_=np.cross(d,tg[None]);N_/=np.linalg.norm(N_,axis=2,keepdims=True)+1e-9
        i,j=np.meshgrid(np.arange(len(pr)-1),np.arange(m),indexing='ij');b=(i*(m+1)+j).ravel();t=np.r_[np.c_[b,b+1,b+m+1],np.c_[b+1,b+m+2,b+m+1]];V=V.reshape(-1,3);N_=N_.reshape(-1,3);ref=np.array([0.,0,0]);out=((V-ref)*N_).sum()
        if out<0:N_=-N_
        e=np.cross(V[t[:,1]]-V[t[:,0]],V[t[:,2]]-V[t[:,0]]);f=(e*N_[t].mean(1)).sum(1)<0;t[f]=t[f][:,::-1];V=V+c
        for s,L in((1,'_L'),(-1,'_R')) if both else ((1,''),):add(node+L,mat,V*[s,1,1],N_*[s,1,1],t if s>0 else t[:,::-1])
def gear(node,names,off,both,cen=False):
    cx_=np.mean([RAW[n]['p'][:,0].mean() for n in names]) if cen else 0
    for n in names:
        q=RAW[n];p=q['p']+off-[cx_,0,0];ty=n.startswith('Torus');mt='Gear_Metal'
        if ty:wheel(node,p,both);continue
        if np.ptp(p[:,0])<.05 or (np.ptp(p[:,1])>.55 and np.ptp(p[:,2])>.55 and abs(np.ptp(p[:,1])-np.ptp(p[:,2]))<.05):continue   # its flat rims
        for s,L in((1,'_L'),(-1,'_R')) if both else ((1,''),):add(node+L,mt,p*[s,1,1],q['n']*[s,1,1],q['t'] if s>0 else q['t'][:,::-1])
gear('Gear_Main',MN,np.array([.19,0,-2.1]),True);gear('Gear_Nose',NS,dn,False,True)
k=np.linspace(0,1,9);e=ease(k);full=np.array([0,1.8,2.]),np.array([[1,1,1],[1,1,1],[.02]*3],float)
def swing(node,at,ax,deg,shrink=True,when=k*2,ke=e):
    PIV[node]=(np.array(at,float),np.eye(3));GR.append((node,'rotation',when,about(np.array(ax,float),deg,ke)))
    if shrink:GR.append((node,'scale',*full))
mg=np.concatenate([x[1] for x in M['Gear_Main_L']]);ng=np.concatenate([x[1] for x in M['Gear_Nose']]);print('main gear',mg.min(0).round(2),mg.max(0).round(2),'nose gear',ng.min(0).round(2),ng.max(0).round(2))
hx=mg[mg[:,1]>mg[:,1].max()-.3].mean(0);swing('Gear_Main_L',[max(hx[0],4.4),-1.55,hx[2]],[0,0,1],-86);swing('Gear_Main_R',[-max(hx[0],4.4),-1.55,hx[2]],[0,0,1],86);hn=ng[ng[:,1]>ng[:,1].max()-.3].mean(0);swing('Gear_Nose',[0,ng[:,1].max()-.15,ng[ng[:,1]<-GO+.3][:,2].mean()+.1],[1,0,0],-96)
# the nose wheel's bay and its doors, which close when the wheels are up
late=(np.array([0,1.,1.25,1.5,1.75,2.]),ease(np.array([0,0,.25,.5,.75,1.])));zb=(22.0,24.6)
g=[];nn=[]
for z in np.linspace(*zb,9):
    for x in np.linspace(-.42,.42,5):r=ring(z)[0];y=np.interp(abs(x),r[::-1][:len(r)//2,0],r[::-1][:len(r)//2,1]);g.append((x,y-.006,z));nn.append((0,-1,0))
g=np.array(g);nn=np.array(nn,float);tq=[(i*5+j,i*5+j+1,i*5+j+5) for i in range(8) for j in range(4)]+[(i*5+j+1,i*5+j+6,i*5+j+5) for i in range(8) for j in range(4)];tq=np.array(tq);ee=np.cross(g[tq[:,1]]-g[tq[:,0]],g[tq[:,2]]-g[tq[:,0]]);b=ee[:,1]>0;tq[b]=tq[b][:,::-1];add('Fuselage','Gear_Dark',g,nn,tq)
for s,L in((1,'L'),(-1,'R')):   # two thin leaves, shut in the file's drawing pose, hanging open while the wheels are down
    n='Gear_Nose_Door_'+L;x=np.linspace(0,.43,4);z=np.linspace(*zb,9);X,Zz=np.meshgrid(x,z);yy=np.array([[np.interp(a,ring(c)[0][::-1][:20,0],ring(c)[0][::-1][:20,1])-.014 for a in x] for c in z]);V=np.stack([X*s,yy,Zz],2).reshape(-1,3);tq=np.array([(i*4+j,i*4+j+1,i*4+j+4) for i in range(8) for j in range(3)]+[(i*4+j+1,i*4+j+5,i*4+j+4) for i in range(8) for j in range(3)])
    ee=np.cross(V[tq[:,1]]-V[tq[:,0]],V[tq[:,2]]-V[tq[:,0]]);b=ee[:,1]>0;tq[b]=tq[b][:,::-1];up=np.zeros_like(V);up[:,1]=-1
    h=np.array([.43*s,V[:,1].max(),np.mean(zb)]);a0=math.radians(96)*s;Rz=np.array([[math.cos(a0),-math.sin(a0),0],[math.sin(a0),math.cos(a0),0],[0,0,1]])
    op=lambda v:(v-h)@Rz.T+h;add(n,'Livery_White',op(V),up@Rz.T,tq);add(n,'Gear_Dark',op(V+[0,.012,0]),-up@Rz.T,tq[:,::-1]);PIV[n]=(h,np.eye(3));GR.append((n,'rotation',late[0],about(np.array([0,0,1.]),-96*s,late[1])))
for a in JO['animations']:
    if a['name'].startswith('Door_'):c=a['channels'][0];s=a['samplers'][c['sampler']];ANIM[a['name']]=[(JO['nodes'][c['target']['node']]['name'],c['target']['path'],acco(s['input']).ravel(),acco(s['output']))]
ANIM['GearRetract']=GR;a=np.linspace(0,2*math.pi,9);ANIM['FanSpin']=[(n,'rotation',a/(2*math.pi),np.c_[a*0,a*0,-np.sin(a/2),np.cos(a/2)]) for n in('Fan_L','Fan_R')]
# ---------------------------------------------------------------- materials and file
fl=lambda n,c,r,m:dict(name=n,pbrMetallicRoughness=dict(baseColorFactor=[*c,1],roughnessFactor=r,metallicFactor=m));OM={m['name']:m for m in JO['materials']};NEW={x['name']:x for x in(fl('Gear_Dark',(.05,.05,.055),.85,.1),fl('Gear_Metal',(.55,.56,.58),.5,.3),fl('Engine_Dark',(.03,.03,.035),.7,.2),fl('Engine_Liner',(.27,.28,.29),.75,.1),fl('Metal_Dark',(.12,.12,.13),.45,.6),fl('Wing_Gray',(.62,.64,.67),.45,.15),fl('Metal',(.72,.73,.75),.3,.8),fl('Rubber',(.015,.015,.015),.85,0),fl('Seam_Gray',(.25,.26,.28),.7,0))}
used={x[0] for l in M.values() for x in l};mats=[json.loads(json.dumps(NEW.get(n) or OM[n])) for n in sorted(used)];allp=np.concatenate([x[1] for l in M.values() for x in l])
write(OUT,'A330_200',M,PIV,ANIM,mats,{},{},dict(ground_offset_m=round(GO,3),length_m=58.82,span_m=60.3),'Outside: airbus a330s (remake) by piggyrockstarYT (CC BY 4.0), changed',{'Fan_L':'Nacelle_L','Fan_R':'Nacelle_R'})
liv=np.concatenate([x[1] for n in('Fuselage','Stabilizer_V','Rudder') for x in M[n] if x[0]=='Livery_White']);print('tris',sum(len(x[3]) for l in M.values() for x in l),{n:sum(len(x[3]) for x in l) for n,l in M.items() if sum(len(x[3]) for x in l)>1500});print('ground',round(GO,3),'box',allp.min(0).round(2),allp.max(0).round(2),'livery',dict(zmin=liv[:,2].min().round(3),zmax=liv[:,2].max().round(3),ymin=liv[:,1].min().round(3),ymax=liv[:,1].max().round(3)))
