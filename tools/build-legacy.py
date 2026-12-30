"""Embraer Legacy 650 for Lyzal Air.
Outside, cockpit and airstair: the model "Embraer ERJ 145" by helijah (Emmanuel Baranger, Sketchfab, CC BY 4.0; also made for FlightGear), shortened to the
length of the ERJ-135 body the Legacy has (26.3 m), with new windows and its door closed (the game opens it).
Private cabin for 13, lavatory and galley: made here.
Usage: python3 build-legacy.py erj145.obj overhead.png texture.png out.glb seats.json"""
import bpy,bmesh,sys,json,math,numpy as np,cv2
from scipy.spatial import cKDTree
from artkit import *
from artkit import write
import objkit
from objkit import readobj,loops,close,Rot
SRC,OVH,TEX,OUT,SEATF=sys.argv[1:6];objkit.DY-=.09;R=readobj(SRC);I=cv2.imread(TEX)[:,:,::-1];S=len(I)
M={};PIV={}
def add(node,mat,p,n,t,uv=None):
    t=np.asarray(t)
    if len(t):u,i=np.unique(t,return_inverse=True);M.setdefault(node,[]).append((mat,p[u],n[u],i.reshape(-1,3),None if uv is None else uv[u]))
# ---------------------------------------------------------------- shorter body: 2.46 m less ahead of the wing, 1.08 m less behind it, where the body is one plain tube
ZS=np.array([-40,-4.4,-1.45,5.3,9.3,40.]);ZN=np.array([-38.92,-3.32,-1.45,5.3,6.84,37.54])
zm=lambda z:np.interp(z,ZS,ZN)
def short(p,n):
    k=np.interp(p[:,2],[-4.41,-4.39,-1.46,-1.44,5.29,5.31,9.29,9.31],[1,1.87/2.95,1.87/2.95,1,1,1.54/4,1.54/4,1]);p=p.copy();n=n.copy();p[:,2]=zm(p[:,2]);n[:,2]/=k;return p,n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-9)
WINGS=('ailes','volet','aileron','spoiler','slat','roueG','roueD','axeG','axeD','porteG','porteD')
def onwing(k):return any(k.startswith(w) for w in WINGS) and k!='ailes2'
DOOR=[x.copy() for x in loops(R['fuselage']) if abs(x[:,2].min()-10.62)<.05 and x[:,0].mean()>.5][0]
for k,l in R.items():
    for q in l:
        q['n']=q['n']/(np.linalg.norm(q['n'],axis=1,keepdims=True)+1e-9)
        if k=='trous':   # the dark gaps: those of the wing stay with it
            u,i=np.unique((q['p']*1e3).round().astype(int),axis=0,return_inverse=True);i=i.ravel();par=np.arange(len(u))
            def fd(a):
                while par[a]!=a:par[a]=par[par[a]];a=par[a]
                return a
            for a,b,c in i[q['t']]:par[fd(b)]=fd(a);par[fd(c)]=fd(a)
            g=np.array([fd(x) for x in i]);q['g']=g
            for x in np.unique(g):
                s=g==x
                if q['p'][s,2].min()<-4 or q['p'][s,2].max()>5:q['p'][s],q['n'][s]=short(q['p'][s],q['n'][s])
        elif not onwing(k):q['p'],q['n']=short(q['p'],q['n'])
DOOR[:,2]=zm(DOOR[:,2])
def pick(q):
    c=q['uv'][q['t']].mean(1)%1;return I[np.minimum(S-1,((1-c[:,1])*S).astype(int)),np.minimum(S-1,(c[:,0]*S).astype(int))].astype(int)
def soft(p,t,deg=42):
    """normals that are smooth over round parts and keep the edges"""
    e=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]]);l=np.linalg.norm(e,axis=1);t=t[l>1e-12];e=e[l>1e-12];f=e/np.linalg.norm(e,axis=1,keepdims=True);at={}
    for i,q in enumerate(t):
        for v in q:at.setdefault(int(v),[]).append(i)
    c=math.cos(math.radians(deg));P=[];N=[];T=[];key={}
    for i,q in enumerate(t):
        r=[]
        for v in q:
            j=np.array(at[int(v)]);j=j[(f[j]@f[i])>c];n=e[j].sum(0);n/=np.linalg.norm(n)+1e-12;k=(int(v),*np.round(n,2))
            if k not in key:key[k]=len(P);P.append(p[v]);N.append(n)
            r.append(key[k])
        T.append(r)
    return np.array(P),np.array(N),np.array(T)
def dec(names,ratio,mats=lambda q:np.zeros(len(q['t']),int)):
    """fewer triangles; returns welded points, triangles and the material of each"""
    P=[];T=[];K=[];o=0
    for k in names:
        for q in R[k]:P.append(q['p']);T.append(q['t']+o);K.append(mats(q));o+=len(q['p'])
    P=np.concatenate(P);T=np.concatenate(T);K=np.concatenate(K);_,f,i=np.unique((P*1e4).round().astype(int),axis=0,return_index=True,return_inverse=True);T=i.ravel()[T];P=P[f];ok=(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2]);T=T[ok];K=K[ok]
    if ratio>=1:return P,T,K
    m=bpy.data.meshes.new('x');m.from_pydata(P.tolist(),[],T.tolist());[m.materials.append(bpy.data.materials.new('m%d'%j)) for j in range(K.max()+1)];m.polygons.foreach_set('material_index',K.astype('i4')) if len(m.polygons)==len(K) else None;m.update()
    o=bpy.data.objects.new('x',m);bpy.context.scene.collection.objects.link(o);d=o.modifiers.new('d','DECIMATE');d.ratio=ratio;d.use_collapse_triangulate=True;e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    P=np.array([v.co[:] for v in e.vertices]);T=np.array([f.vertices[:] for f in e.polygons]);K=np.array([f.material_index for f in e.polygons]);bpy.data.objects.remove(o);return P,T,K
def put(node,names,mats,ratio=1,pickm=None,deg=42):
    P,T,K=dec(names,ratio,pickm or (lambda q:np.zeros(len(q['t']),int)));p,n,t=soft(P,T,deg)
    if len(t)!=len(K):K=np.zeros(len(t),int) if len(mats)==1 else K[:len(t)]
    for j,m in enumerate(mats):add(node,m,p,n,t[K==j])
pts=lambda *a:np.concatenate([q['p'] for k in a for q in R[k]])
# ---------------------------------------------------------------- the skin with its cabin windows closed again
q=R['fuselage'][0];P,N,T=q['p'],q['n'],q['t'];tr=cKDTree(P)
for l in loops(R['fuselage']):
    if len(l)==18 and .1<l[:,1].min()<.25 and abs(l[:,0].mean())>.8:
        c=l.mean(0);h=l[np.argsort(np.arctan2(l[:,1]-c[1],l[:,2]-c[2]))];e=h[np.argsort(np.abs(h[:,1]-c[1]))[:4]];s=np.sign(c[0]);c[0]=s*math.sqrt(1.19**2-c[1]**2)
        nn=[]
        for v in h:
            i=[j for j in tr.query_ball_point(v,2e-3) if abs(N[j][0])>.5];nn.append(N[i].mean(0) if i else [s,0,0])
        nn=np.array(nn);cn=nn.mean(0);o=len(P);P=np.r_[P,h,[c]];N=np.r_[N,nn,[cn/np.linalg.norm(cn)]];m=len(h);i=np.arange(m);t=np.c_[o+i,o+(i+1)%m,np.full(m,o+m)];e=np.cross(P[t[:,1]]-P[t[:,0]],P[t[:,2]]-P[t[:,0]]);b=e[:,0]*s<0;t[b]=t[b][:,::-1];T=np.r_[T,t]
N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
r=np.hypot(P[:,0],P[:,1]);w=np.interp(P[:,2],[-4.2,-3.5,8.1,9.2],[0,1,1,0])*((r>1.13)&(r<1.23))*(np.hypot(N[:,0],N[:,1])>.7);w=w[:,None];N=N*(1-w)+np.c_[P[:,0]/r,P[:,1]/r,r*0]*w;N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9   # the body is a plain round tube here: shaded as one
fn=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]);ok=np.linalg.norm(fn,axis=1)>1e-10;T=T[ok];fn=fn[ok];fn/=np.linalg.norm(fn,axis=1,keepdims=True);C=P[T].mean(1)
SIDE=np.where(fn[:,0]>.12,1,np.where(fn[:,0]<-.12,-1,0));SIDE[np.sign(C[:,0])!=SIDE]=0;V=P[T];ZL,ZH,YL,YH=V[:,:,2].min(1),V[:,:,2].max(1),V[:,:,1].min(1),V[:,:,1].max(1)
def on(z,y,s):
    best=None
    for i in np.where((SIDE==s)&(ZL<=z+1e-6)&(ZH>=z-1e-6)&(YL<=y+1e-6)&(YH>=y-1e-6))[0]:
        a,b,c=V[i];d=(b[2]-a[2])*(c[1]-a[1])-(c[2]-a[2])*(b[1]-a[1])
        if abs(d)<1e-12:continue
        u=((z-a[2])*(c[1]-a[1])-(c[2]-a[2])*(y-a[1]))/d;v=((b[2]-a[2])*(y-a[1])-(z-a[2])*(b[1]-a[1]))/d
        if u<-1e-3 or v<-1e-3 or u+v>1.001:continue
        w=np.array([1-u-v,u,v]);p=w@V[i];n=w@N[T[i]]
        if best is None or abs(p[0])>abs(best[0][0]):best=(p,n/np.linalg.norm(n))
    return best
def outline(cz,cy,w,h,r,k=5,st=.12):
    out=[(cz+sx*(w/2-r)+r*math.cos(math.radians(a0+90*i/(k-1))),cy+sy*(h/2-r)+r*math.sin(math.radians(a0+90*i/(k-1)))) for sx,sy,a0 in((1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)) for i in range(k)];o=np.array(out);r=[]
    for a,b in zip(o,np.roll(o,-1,0)):n=max(1,int(np.linalg.norm(b-a)/st));r+=[a+(b-a)*i/n for i in range(n)]
    return np.array(r)
grow=lambda q,g:(lambda c,e:c+(q-c)*(e+g)/e)((q.min(0)+q.max(0))/2,(q.max(0)-q.min(0))/2)
WZ=[6.42-.79*i for i in range(12)];WY=.35;WO=[(outline(z,WY,.31,.385,.1),s) for z in WZ for s in(1,-1)]
P1,N1,T1,_=split(P,N,T,SIDE,WO)
c1=P1[T1].mean(1);fin=(c1[:,1]>1.3)&(c1[:,2]<-5);add('Fuselage','Livery_White',P1,N1,T1[~fin]);u,i=np.unique((P1*1e4).round().astype(int),axis=0,return_index=True,return_inverse=True)[1:];ft=i.ravel()[T1[fin]];ft=ft[(ft[:,0]!=ft[:,1])&(ft[:,1]!=ft[:,2])&(ft[:,0]!=ft[:,2])];add('Fuselage','Livery_White',*soft(P1[u],ft,35))
def strip(node,mat,q0,i0,q1,i1,s,out,flat=False):
    a=[];b=[];na=[]
    for (z0,y0),(z1,y1) in zip(q0,q1):
        A=on(z0,y0,s);B=on(z1,y1,s)
        if A is None or B is None:print('off skin',node,z0,y0);return
        a.append(A[0]-A[1]*i0);b.append(B[0]-B[1]*i1);na.append(A[1])
    a,b,na=map(np.array,(a,b,na));m=len(a);p=np.r_[a,b];i=np.arange(m);j=(i+1)%m;t=np.r_[np.c_[i,j,i+m],np.c_[j,j+m,i+m]]
    if flat:n=np.r_[na,na]*(1 if out else -1)
    else:c=a.mean(0);n=a-c;n-=na*(n*na).sum(1,keepdims=True);n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9;n=np.r_[n,n]*(1 if out else -1)
    e=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]]);bad=(e*n[t].mean(1)).sum(1)<0;t[bad]=t[bad][:,::-1];add(node,mat,p,n,t)
def pane(q,s,ins):
    a=[on(z,y,s) for z,y in q];p=np.array([x[0]-x[1]*ins for x in a]);n=np.array([x[1] for x in a]);m=len(p);p=np.r_[p,[p.mean(0)]];n=np.r_[n,[n.mean(0)]];i=np.arange(m);t=np.c_[i,(i+1)%m,np.full(m,m)];e=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]]);bad=(e*n[t].mean(1)).sum(1)<0;t[bad]=t[bad][:,::-1];add('Window_Glass','Window_Glass',p,n,t)
INS=.055
for q,s in WO:
    strip('Cabin_Window_Bezels','Cabin_Window_Bezel',q,.002,grow(q,.03),INS,s,False);strip('Cabin_Window_Bezels','VIP_Trim',grow(q,.055),INS+.007,grow(q,.028),INS+.007,s,False,True);strip('Fuselage_Window_Frames','Seam_Gray',grow(q,.014),-.0025,q,-.0025,s,True,True);pane(q,s,.02)
def seam(z0,z1,y0,y1,s,r=.09,w=.007):q=outline((z0+z1)/2,(y0+y1)/2,z1-z0,y1-y0,r,st=.1);strip('Door_Outlines','Seam_Gray',grow(q,w),-.003,grow(q,-w),-.003,s,True,True)
# the closed doors: service door on the right, baggage door on the left
put('Fuselage',['porte2'],['Livery_White']);put('Fuselage',['cargo'],['Livery_White'])
def rim(names,w=.012):   # a fine dark line round a closed door, on its own edge
    for l in loops([dict(p=q['p'],t=q['t']) for k in names for q in R[k]]):
        if len(l)<12:continue
        c=l.mean(0);h=l[np.argsort(np.arctan2(l[:,1]-c[1],l[:,2]-c[2]))];s=np.sign(c[0]);d=h-c;d[:,0]=0;d/=np.linalg.norm(d,axis=1,keepdims=True);r=np.array([s*.0045,0,0]);p=np.r_[h-d*w+r,h+d*w*.4+r];m=len(h);i=np.arange(m);j=(i+1)%m;t=np.r_[np.c_[i,j,i+m],np.c_[j,j+m,i+m]];e=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]]);b=e[:,0]*s<0;t[b]=t[b][:,::-1];add('Door_Outlines','Seam_Gray',p,np.tile([s,0,0.],(2*m,1)),t)
rim(['porte2']);rim(['cargo'])
put('Fuselage',['AOA'],['Metal'],.3);put('Fuselage',['antennes'],['Livery_White'],.3)
for q in R['vitres']:
    c=q['p'][q['t']].mean(1);k=c[:,2]>9;add('Window_Glass','Window_Glass',q['p'],q['n'],q['t'][k])
put('Cockpit_Window_Frames',['contourvitres'],['Window_Frame_Black']);put('Cockpit_Liner',['intcontourvitres'],['Cockpit_Liner'])
q=R['trous'][0];cc=q['p'][q['t']].mean(1);g=q['g'][q['t'][:,0]]
for x in np.unique(g):
    s=g==x;v=q['p'][q['t'][s]].reshape(-1,3);b0,b1=v.min(0),v.max(0);z=b1[2]
    L='L' if v[:,0].mean()>0 else 'R'
    if b0[2]>-5.2 and b1[2]<-3 and b1[0]-b0[0]<1.4 and abs(v[:,0].mean())>1.4:node,m='Nacelle_'+L,'Engine_Dark'
    elif b1[2]<-5.5 and abs(v[:,0].mean())>1.4 and b1[1]<1.5:node,m='Nacelle_'+L,'Metal_Dark'
    elif b0[2]>-2.7 and b1[2]<3:node,m='Wing_'+L,'Gear_Dark'
    else:node,m='Fuselage','Gear_Dark'
    add(node,m,q['p'],q['n'],q['t'][s])
# ---------------------------------------------------------------- the airstair door: found open, closed here
o,ang,e=close(R['porte'],DOOR,(0,0,1.));DEG=math.degrees(ang);print('door hinge',o.round(3),'closes by',round(DEG,1),'gap',round(e,4));X=Rot((0,0,1.),ang)
for k,m in(('porte','Livery_White'),('intporte','Cabin_Door')):
    for q in R[k]:add('Door_Main_L',m,o+(q['p']-o)@X.T,q['n']@X.T,q['t'])
PIV['Door_Main_L']=(o,np.eye(3))
# ---------------------------------------------------------------- little shapes for the cabin
def box(node,mat,c,s,r=.0,rot=None,seg=2,at=None):
    """a box with rounded edges: centre, size, radius; rot (axis,degrees) about 'at'"""
    b=bmesh.new();bmesh.ops.create_cube(b,size=1)
    for v in b.verts:v.co=[v.co[i]*s[i] for i in range(3)]
    if r:bmesh.ops.bevel(b,geom=b.edges[:],offset=min(r,min(s)*.49),segments=seg,profile=.5,affect='EDGES')
    bmesh.ops.triangulate(b,faces=b.faces[:]);b.verts.ensure_lookup_table();p=np.array([v.co[:] for v in b.verts])+c;t=np.array([[v.index for v in f.verts] for f in b.faces]);b.free()
    if rot:a=np.array(at if at is not None else c,float);p=a+(p-a)@Rot(rot[0],math.radians(rot[1])).T
    if not node.startswith(('Cockpit','Airstair')):y=np.clip(p[:,1],-1.1,1.1);l=np.sqrt(1.118**2-y**2);p[:,0]=np.clip(p[:,0],-l,l);p[:,1]=y   # nothing reaches through the wall
    e=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]]);d=((e)*(p[t].mean(1)-p.mean(0))).sum(1)<0;t[d]=t[d][:,::-1];p,n,t=soft(p,t,50 if r else 20);add(node,mat,p,n,t)
# the lowest steps fold out when the door is down, so that they reach the ground
dz=float(zm(10.985));so=np.array([2.18,-1.87,dz]);AS='Airstair_Steps'
for i in range(3):box(AS,'Cabin_Door',(2.36+.24*i,-2.045-.222*i,dz),(.285,.03,.56),.008,seg=1);box(AS,'Rubber',(2.485+.24*i,-2.028-.222*i,dz),(.03,.004,.54))
for s in(1,-1):a,b=np.array([2.17,-1.90,dz+s*.27]),np.array([2.90,-2.60,dz+s*.27]);box(AS,'Metal',(a+b)/2,(np.linalg.norm(b-a),.07,.025),.006,((0,0,1.),math.degrees(math.atan2(b[1]-a[1],b[0]-a[0]))),seg=1)
turn=lambda p:o+(p-o)@X.T
M[AS]=[(m,turn(p)-o,n@X.T,t,uv) for m,p,n,t,uv in M[AS]];PIV[AS]=(turn(so)-o,np.eye(3))
FL=-.76;CB,CA=9.08,-3.42;AF=-2.62
RI=lambda y:math.sqrt(max(0,1.128**2-(y)**2))   # half width of the lining at a height
# lining: the skin again, a hand's width inside
sel=(C[:,2]>CA-.2)&(C[:,2]<CB+.35)&(np.hypot(C[:,0],C[:,1])<1.22)&((fn[:,:2]*C[:,:2]).sum(1)>.5)
Pl,Nl,Tl,_=split(P,N,T[sel],SIDE[sel],[(grow(q,.03),s) for q,s in WO]);cl=Pl[Tl].mean(1);pl=Pl-Nl*INS;pl[:,2]=Pl[:,2]
k=(cl[:,1]<-.02);add('Cabin_Liner','VIP_Panel',pl,-Nl,Tl[k][:,::-1]);add('Cabin_Liner','VIP_Wall',pl,-Nl,Tl[~k][:,::-1])
put('Cabin_Door_Service',['intporte2'],['Cabin_Door'])
for q in R['inttour']+R['interieur']:
    c=q['p'][q['t']].mean(1);k=c[:,2]>CB-.02;add('Cockpit_Liner','Cockpit_Liner',q['p'],q['n'],q['t'][k])
def quad(node,mat,a,b,c,d,n):p=np.array([a,b,c,d],float);t=np.array([[0,1,2],[0,2,3]]);e=np.cross(p[1]-p[0],p[2]-p[0]);t=t if e@np.array(n)>0 else t[:,::-1];add(node,mat,p,np.tile(np.array(n,float),(4,1)),t)
w=.838;quad('Cabin_Floor','Cabin_Carpet',(-w,FL,CA),(w,FL,CA),(w,FL,CB+.02),(-w,FL,CB+.02),(0,1,0));quad('Cabin_Floor','VIP_Wall',(-w,FL-.03,CA),(w,FL-.03,CA),(w,FL-.03,CB),(-w,FL-.03,CB),(0,-1,0))
for q in R['planchet']:c=q['p'][q['t']].mean(1);add('Cockpit_Floor','Cockpit_Floor',q['p'],q['n'],q['t'][c[:,2]>CB-.05])
quad('Cockpit_Floor','Cockpit_Floor',(-w,FL,CB),(w,FL,CB),(w,FL,CB+1.6),(-w,FL,CB+1.6),(0,1,0))
def bulkhead(z,half,top,mat,x0=-9,x1=9,node='Cabin_Bulkheads',th=.05):
    """a wall across the round cabin with a doorway from -half to half, up to 'top'"""
    ys=np.r_[np.linspace(FL,1.122,17)]
    for s in(1,-1):
        for f,nz in((th/2,1),(-th/2,-1)):
            a=[];b=[]
            for y in ys:x=RI(y);a.append((s*max(half if y<=top else 0,min(0 if y>top else half,x)),y,z+f));b.append((s*x,y,z+f))
            i=np.searchsorted(ys,top);a=np.array(a);b=np.array(b)
            for j in range(len(ys)-1):
                y0,y1=ys[j],ys[j+1];h=half if (y0+y1)/2<top else 0
                if (s>0 and x1<=0) or (s<0 and x0>=0):continue
                p=[(s*min(h,RI(y0)),y0,z+f),(s*RI(y0),y0,z+f),(s*RI(y1),y1,z+f),(s*min(h,RI(y1)),y1,z+f)];quad(node,mat,*p,(0,0,nz))
        yt=ys[np.searchsorted((ys[1:]+ys[:-1])/2,top)]
        if half:quad(node,'VIP_Trim',(s*half,FL,z-th/2),(s*half,FL,z+th/2),(s*half,yt,z+th/2),(s*half,yt,z-th/2),(-s,0,0))
    if half:quad(node,'VIP_Trim',(-half,yt,z-th/2),(half,yt,z-th/2),(half,yt,z+th/2),(-half,yt,z+th/2),(0,-1,0))
bulkhead(CB,.33,1.0,'VIP_Wood');bulkhead(6.80,.36,1.02,'VIP_Wood');bulkhead(3.72,.44,1.02,'VIP_Wood');bulkhead(.88,.44,1.02,'VIP_Wood');bulkhead(AF,.31,1.0,'VIP_Wood');bulkhead(CA,0,-5,'VIP_Wood')
SE=[]
def chair(x,z,d,w=.60):
    """an armchair; d=1 looks to the nose"""
    n='Cabin_Seats';L='VIP_Leather';box(n,'VIP_Trim',(x,FL+.10,z),(w*.62,.20,.40),.03,seg=1);box(n,L,(x,FL+.33,z+.02*d),(w-.14,.17,.56),.055);box(n,L,(x,FL+.255,z),(w-.06,.12,.52),.04,seg=1)
    a=(x,FL+.36,z-.24*d);box(n,L,(x,FL+.70,z-.27*d),(w-.13,.66,.15),.06,((1.,0,0),-10*d),at=a);box(n,L,(x,FL+1.03,z-.285*d),(w-.26,.19,.13),.055,((1.,0,0),-10*d),at=a)
    for s in(1,-1):box(n,L,(x+s*(w/2-.045),FL+.42,z-.02*d),(.09,.26,.52),.035);box(n,'VIP_Wood',(x+s*(w/2-.045),FL+.558,z+.03*d),(.065,.018,.34),.008,seg=1)
    SE.append([round(x,3),round(FL+.38,3),round(z-.02*d,3)])
def ledge(s,z0,z1):box('Cabin_Ledges','VIP_Wood',(s*1.045,FL+.60,(z0+z1)/2),(.12,.035,z1-z0),.012,seg=1);box('Cabin_Ledges','VIP_Trim',(s*.988,FL+.60,(z0+z1)/2),(.006,.012,z1-z0-.02))
# front lounge: four armchairs in two pairs
for s in(1,-1):chair(s*.67,6.17,-1);chair(s*.67,4.36,1);box('Cabin_Tables','VIP_Wood',(s*.76,FL+.68,5.265),(.52,.03,.62),.013,seg=1);box('Cabin_Tables','VIP_Trim',(s*.95,FL+.34,5.265),(.10,.66,.12),.02,seg=1);ledge(s,3.76,6.76)
# dining: four at one table, a sideboard opposite
for z,d in((3.18,-1),(1.42,1)):
    for x in(-.80,-.265):chair(x,z,d,.52)
box('Cabin_Tables','VIP_Wood',(-.56,FL+.70,2.3),(.98,.035,.74),.015,seg=1);box('Cabin_Tables','VIP_Trim',(-.56,FL+.35,2.3),(.14,.68,.30),.03,seg=1);ledge(-1,.92,3.68)
box('Cabin_Sideboard','VIP_Wood',(.865,FL+.36,2.3),(.36,.72,2.30),.015,seg=1);box('Cabin_Sideboard','VIP_Stone',(.865,FL+.735,2.3),(.39,.03,2.34),.012,seg=1)
for z in(1.55,2.05,2.55,3.05):box('Cabin_Sideboard','VIP_Trim',(.682,FL+.56,z),(.012,.012,.22))
# rear lounge: a sofa for three, two armchairs opposite
n='Cabin_Sofa';z0,z1=-1.62,.62;zc=(z0+z1)/2;ln=z1-z0;box(n,'VIP_Trim',(.76,FL+.09,zc),(.44,.18,ln-.16),.02,seg=1);box(n,'VIP_Leather',(.745,FL+.24,zc),(.60,.13,ln),.04,seg=1)
for i in range(3):
    z=z0+.10+(ln-.20)*(i+.5)/3;box(n,'VIP_Leather',(.725,FL+.36,z),(.58,.15,(ln-.20)/3-.01),.05);box(n,'VIP_Leather',(.955,FL+.62,z),(.15,.46,(ln-.20)/3-.01),.055,((0,0,1.),-9));SE.append([.70,round(FL+.38,3),round(z,3)])
for z in(z0+.05,z1-.05):box(n,'VIP_Leather',(.74,FL+.42,z),(.60,.36,.12),.045)
for z,c in((z0+.24,'VIP_Navy'),(z1-.24,'VIP_Teal')):box(n,c,(.80,FL+.58,z),(.13,.32,.32),.06,((0,0,1.),-22))
chair(-.67,.33,-1);chair(-.67,-1.48,1);box('Cabin_Tables','VIP_Wood',(-.76,FL+.68,-.575),(.52,.03,.62),.013,seg=1);box('Cabin_Tables','VIP_Trim',(-.95,FL+.34,-.575),(.10,.66,.12),.02,seg=1);ledge(-1,AF+.03,.85)
# galley beside the door, lavatory at the back
box('Galley','VIP_Wood',(.70,FL+.44,7.36),(.62,.88,.98),.015,seg=1);box('Galley','VIP_Stone',(.69,FL+.90,7.36),(.66,.035,1.0),.012,seg=1);box('Galley','VIP_Wood',(.72,FL+1.52,7.36),(.38,.42,.98),.015,seg=1);box('Galley','Galley_Metal',(.45,FL+1.02,7.62),(.22,.22,.26),.02,seg=1);box('Galley','Galley_Metal',(.385,FL+.50,7.36),(.012,.55,.34),.004,seg=1);box('Galley','VIP_Trim',(.525,FL+1.36,7.36),(.012,.014,.5))
box('Lavatory','VIP_Leather',(-.60,FL+.22,-3.03),(.52,.44,.66),.05);box('Lavatory','VIP_Wood',(-.60,FL+.46,-3.03),(.50,.035,.60),.012,seg=1);box('Lavatory','VIP_Wood',(.68,FL+.40,-3.03),(.52,.80,.68),.015,seg=1);box('Lavatory','VIP_Stone',(.67,FL+.82,-3.03),(.56,.035,.72),.012,seg=1);box('Lavatory','Galley_Metal',(.66,FL+.845,-3.03),(.30,.02,.36),.008,seg=1);box('Lavatory','Lav_Mirror',(.0,FL+1.25,CA+.032),(.5,.62,.008))
# lights and air along the ceiling
for s in(1,-1):box('Cabin_Ceiling','VIP_Wall',(s*.62,.915,(6.8+AF)/2),(.30,.05,6.8-AF-.06),.02,((0,0,1.),-s*24),seg=1)
# ---------------------------------------------------------------- cockpit
put('Cockpit_Interior',['panel'],['Cockpit_Panel']);put('Cockpit_Interior',['pedestal'],['Cockpit_BlueGray'])
q=R['overhead'][0];add('Cockpit_Overhead','Cockpit_Overhead',q['p'],q['n'],q['t'],q['uv'])
put('Cockpit_Seats',['bigseat','bigseat.001'],['Cockpit_Seat'],.16,deg=60)
put('Cockpit_Yokes',['yoke.roll','yoke.roll.001'],['Cockpit_Dark'],.10,deg=60);put('Cockpit_Yokes',['yokes.pitch','yokes.pitch.001'],['Metal'])
box('Cockpit_Interior','Cockpit_Dark',(0,.03-.09,zm(12.56)),(.31,.05,.74),.01,((1.,0,0),0),seg=1)
for s in(1,-1):box('Cockpit_Interior','Metal',(s*.035,.03,zm(12.47)),(.03,.13,.03),.008,seg=1);box('Cockpit_Interior','Cockpit_Dark',(s*.035,.095,zm(12.47)),(.05,.03,.045),.008,seg=1);box('Cockpit_Interior','Screen_Black',(s*.085,.032,zm(12.80)),(.12,.012,.16),.0,((1.,0,0),-20))
# ---------------------------------------------------------------- wings and tail
P_,T_,_=dec(['ailes'],1);p,n,t=soft(P_,T_,42);c=p[t].mean(1)
for s,L in((1,'L'),(-1,'R')):k=c[:,0]*s>0;f=np.abs(c[:,0])<1.32;add('Belly_Fairing','Livery_White',p,n,t[k&f]);add('Wing_'+L,'Wing_Gray',p,n,t[k&~f])
for a,L in(('G','L'),('D','R')):put('Wing_'+L,['slat'+a+'1','slat'+a+'2'],['Metal'])
put('Stabilizer_H',['ailes2'],['Livery_White'])
def hinged(src,node,mat='Wing_Gray'):   # the hinge runs along the front edge
    p=pts(src);x=np.abs(p[:,0]);lo,hi=x.min(),x.max();e=[]
    for a in(lo,hi):k=np.abs(x-a)<.12*(hi-lo)+.02;f=p[k];m=f[:,2]>f[:,2].max()-.03;e.append(f[m].mean(0))
    a,b=e if e[0][0]<e[1][0] else e[::-1];X=(b-a)/np.linalg.norm(b-a);Z=np.array([0,0,1.])-X*X[2];Z/=np.linalg.norm(Z);PIV[node]=((a+b)/2,np.stack([X,np.cross(Z,X),Z],1));put(node,[src],[mat])
for a,L in(('G','L'),('D','R')):hinged('volet'+a+'2','Flap_Inner_'+L);hinged('volet'+a+'1','Flap_Outer_'+L);hinged('aileron'+a,'Aileron_'+L);hinged('spoiler'+a,'Spoiler_'+L);hinged('profondeur'+a,'Elevator_'+L,'Livery_White')
r=pts('direction');lo,hi=[r[np.abs(r[:,1]-y)<.3] for y in(r[:,1].min()+.1,r[:,1].max()-.1)];a,b=[np.array([0,f[:,1].mean(),f[:,2].max()-.05]) for f in(lo,hi)];y=(b-a)/np.linalg.norm(b-a);x=np.array([1.,0,0]);PIV['Rudder']=(a,np.stack([x,y,np.cross(x,y)],1));put('Rudder',['direction'],['Livery_White'])
# ---------------------------------------------------------------- engines and wheels
P_,T_,_=dec(['moteurs'],1);p,n,t=soft(P_,T_,42);c=p[t].mean(1);lip=c[:,2]>zm(-4.60);
def tyre(q):   # rubber outside of the rim: whole rings of triangles, measured from the axle
    p=q['p'];c=(p.min(0)+p.max(0))/2;r=np.hypot(p[:,1]-c[1],p[:,2]-c[2]);return (r[q['t']].max(1)>.60*r.max()).astype(int)
for s,L,a in((1,'L','G'),(-1,'R','D')):
    k=c[:,0]*s>0;add('Nacelle_'+L,'Livery_White',p,n,t[k&~lip]);add('Nacelle_'+L,'Metal',p,n,t[k&lip]);put('Nacelle_'+L,['reverse'+a+'H','reverse'+a+'B'],['Livery_White'])
    h=pts('helice'+a);o=(h.min(0)+h.max(0))/2;PIV['Fan_'+L]=(o,np.eye(3));put('Fan_'+L,['helice'+a],['Fan_Metal'],1,deg=30)
    g='Gear_Main_'+L;put(g,['roue'+a],['Metal','Rubber'],1,tyre,50);put(g,['axe'+a+'H','axe'+a+'B'],['Metal']);put(g,['porte'+a],['Livery_White']);PIV[g]=(np.array([s*2.10,-.93,-.65]),np.eye(3))
put('Gear_Nose',['roueA'],['Metal','Rubber'],1,tyre,50);put('Gear_Nose',['axeAH','axeAB'],['Metal'],.6);PIV['Gear_Nose']=(np.array([0,-.90,zm(13.68)]),np.eye(3));put('Fuselage',['porteAG','porteAD'],['Livery_White'])
# ---------------------------------------------------------------- movements
k=np.linspace(0,1,9);e=ease(k);ANIM={'Door_Main_L_Open':[('Door_Main_L','rotation',k*2.4,about((0,0,1.),-DEG,e))],'Door_Main_L_Close':[('Door_Main_L','rotation',k*2.4,about((0,0,1.),-DEG,e[::-1]))]};G=[]
ANIM['Door_Main_L_Open'].append((AS,'scale',np.array([0,1.7,2.4]),np.array([[.004]*3,[.004]*3,[1]*3],float)));ANIM['Door_Main_L_Close'].append((AS,'scale',np.array([0,.5,2.4]),np.array([[1]*3,[.004]*3,[.004]*3],float)))
for n,ax,d in(('Gear_Main_L',(0,0,1.),-88),('Gear_Main_R',(0,0,1.),88),('Gear_Nose',(1.,0,0),-95)):G+=[(n,'rotation',k*2,about(ax,d,e)),(n,'scale',np.array([0,1.75,2.]),np.array([[1,1,1],[1,1,1],[.02]*3],float))]
ANIM['GearRetract']=G;a=np.linspace(0,2*math.pi,9);ANIM['FanSpin']=[(n,'rotation',a/(2*math.pi),np.c_[a*0,a*0,-np.sin(a/2),np.cos(a/2)]) for n in('Fan_L','Fan_R')]
# ---------------------------------------------------------------- materials
fl=lambda n,c,r,m,**k:dict(name=n,doubleSided=True,pbrMetallicRoughness=dict(baseColorFactor=[*c,1],roughnessFactor=r,metallicFactor=m),**k)
NEW=[fl('Livery_White',(.9,.9,.9),.3,.05),fl('Wing_Gray',(.56,.58,.6),.45,.2),fl('Metal',(.72,.73,.75),.3,.85),fl('Fan_Metal',(.32,.33,.35),.35,.8),fl('Metal_Dark',(.10,.095,.09),.5,.7),fl('Engine_Dark',(.03,.03,.035),.7,.2),fl('Gear_Dark',(.05,.05,.055),.8,.1),fl('Rubber',(.015,.015,.015),.85,0),fl('Seam_Gray',(.25,.26,.28),.7,0),fl('Window_Frame_Black',(.012,.012,.014),.45,0),
 dict(name='Window_Glass',alphaMode='BLEND',pbrMetallicRoughness=dict(baseColorFactor=[.02,.04,.06,.55],roughnessFactor=.1,metallicFactor=.1)),
 fl('VIP_Wall',(.86,.81,.72),.75,0,emissiveFactor=[.15,.105,.055]),fl('VIP_Panel',(.60,.51,.39),.7,0,emissiveFactor=[.07,.048,.024]),fl('Cabin_Door',(.62,.61,.58),.7,0),fl('Cabin_Carpet',(.10,.13,.19),.95,0),fl('Cabin_Window_Bezel',(.85,.83,.78),.6,0),fl('VIP_Trim',(.62,.52,.36),.3,.8),fl('VIP_Wood',(.27,.11,.045),.25,.0,emissiveFactor=[.035,.013,.005]),fl('VIP_Leather',(.76,.65,.50),.5,0,emissiveFactor=[.06,.045,.026]),fl('VIP_Navy',(.02,.05,.16),.8,0),fl('VIP_Teal',(.04,.40,.42),.8,0),fl('VIP_Stone',(.05,.05,.06),.15,.05),fl('Galley_Metal',(.6,.61,.62),.35,.8),fl('Lav_Mirror',(.75,.8,.83),.05,.95),
 fl('Cockpit_Liner',(.30,.33,.36),.85,0),fl('Cockpit_Floor',(.05,.055,.06),.95,0),fl('Cockpit_Panel',(.10,.13,.16),.8,0),fl('Cockpit_BlueGray',(.22,.29,.33),.8,0),fl('Cockpit_Dark',(.03,.032,.036),.7,0),fl('Cockpit_Seat',(.13,.12,.11),.75,0),fl('Screen_Black',(.01,.012,.015),.25,0),fl('Cockpit_Overhead',(1,1,1),.8,0)]
used={x[0] for l in M.values() for x in l};mats=[m for m in NEW if m['name'] in used];assert not used-{m['name'] for m in NEW},used-{m['name'] for m in NEW}
A=cv2.imread(OVH);u=R['overhead'][0]['uv'];u0,u1=u.min(0),u.max(0);print('overhead uv',u0,u1);h=len(A);img={'Cockpit_Overhead':cv2.imencode('.jpg',cv2.resize(A[int((1-u1[1])*h):int((1-u0[1])*h)+1,int(u0[0]*h):int(u1[0]*h)+1],(512,512),interpolation=cv2.INTER_AREA),[1,86])[1].tobytes()};UVF={'Cockpit_Overhead':lambda x:np.c_[(x[:,0]-u0[0])/(u1[0]-u0[0]),(u1[1]-x[:,1])/(u1[1]-u0[1])]}
allp=np.concatenate([x[1] for l in M.values() for x in l]);GO=float(-allp[:,1].min());L=float(np.ptp(allp[:,2]))
write(OUT,'Legacy650',M,PIV,ANIM,mats,img,UVF,dict(ground_offset_m=round(GO,3),length_m=round(L,2)),'Outside and cockpit: Embraer ERJ 145 by helijah (CC BY 4.0), changed',{'Fan_L':'Nacelle_L','Fan_R':'Nacelle_R',AS:'Door_Main_L'},rest={AS:dict(scale=[.004]*3)})
SE.sort(key=lambda s:-s[2]);json.dump(SE,open(SEATF,'w'));liv=np.concatenate([x[1] for n in('Fuselage','Rudder','Belly_Fairing') for x in M[n] if x[0]=='Livery_White'])
print('length',round(L,2),'span',np.ptp(allp[:,0]).round(2),'height',np.ptp(allp[:,1]).round(2),'tris',sum(len(x[3]) for l in M.values() for x in l),'ground',round(GO,3),'nose',allp[:,2].max().round(3),'seats',len(SE),'livery',json.dumps(dict(zip(('zmin','zmax','ymin','ymax'),[round(float(v),3) for v in(liv[:,2].min(),liv[:,2].max(),liv[:,1].min(),liv[:,1].max())]))))
for n in sorted(M,key=lambda n:-sum(len(x[3]) for x in M[n]))[:16]:print(' ',n,sum(len(x[3]) for x in M[n]))
