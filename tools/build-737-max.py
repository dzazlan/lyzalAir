"""Boeing 737 MAX 10 for Lyzal Air.
Outside: rebuilt in Blender (bpy / mathutils) from the shape of the free "Boeing 737 Max 10 Domestic Airlines" model, stretched to the
real MAX 10 length, with real window, door and hatch openings and moving parts. Inside: the cabin, cockpit, galleys and lavatories of the A320.
Usage: python3 build.py   (needs m.pkl from extract.py and a320.glb, the A320 without compression)"""
import bpy,json,struct,pickle,math,sys,numpy as np
from mathutils.geometry import delaunay_2d_cdt
from mathutils import Vector
from gl import load
YC=3.42;FWD=2.39;AFT=1.93;R0=1.9;INS=.09;FLOOR=-.6
M=pickle.load(open('m.pkl','rb'))
def stretch(z):return np.where(z>7,z+FWD,np.where(z>3,z+FWD*(z-3)/4,np.where(z<-9.06,z-AFT,np.where(z<-6.25,z-AFT*(-6.25-z)/2.81,z))))
# ---------------------------------------------------------------- body: rings measured from the model (z, half width, height of widest point, top, bottom)
RING=[(18.09,0,2.94,2.94,2.94),(18.02,.23,2.90,3.17,2.71),(17.92,.33,2.88,3.27,2.60),(17.745,.44,2.86,3.39,2.48),(16.79,.87,2.78,3.85,2.03),(16.53,.95,2.77,3.98,1.93),(16.11,1.10,2.86,4.35,1.80),
 (15.735,1.21,2.89,4.60,1.70),(15.23,1.37,2.92,4.83,1.64),(14.785,1.48,2.92,4.97,1.56),(14.01,1.65,2.97,5.15,1.45),(13.58,1.74,2.99,5.26,1.41),(12.375,1.88,3.05,5.43,1.37),(11.045,1.90,3.07,5.48,1.36),
 (3.06,1.90,3.08,5.48,1.39),(-6.25,1.90,3.11,5.49,1.44),(-9.065,1.88,3.14,5.51,1.48),(-11.595,1.82,3.38,5.54,1.85),(-14.125,1.59,3.70,5.55,2.40),(-17.025,1.12,4.09,5.47,3.12),(-19.16,.65,4.39,5.28,3.78),(-20.7,.30,4.63,5.05,4.34),(-21.1,.17,4.70,4.91,4.55),(-21.2,.12,4.72,4.85,4.60)]
R=np.array(RING);R[:,0]=stretch(R[:,0]);NOSE=R[0,0];TAIL=R[-1,0]
kt=np.sqrt(NOSE-R[:,0])
def pchip(x,y):
    h=np.diff(x);d=np.diff(y)/h;m=np.zeros(len(x))
    for i in range(1,len(x)-1):
        if d[i-1]*d[i]>0:w1,w2=2*h[i]+h[i-1],h[i]+2*h[i-1];m[i]=(w1+w2)/(w1/d[i-1]+w2/d[i])
    m[0],m[-1]=d[0],d[-1]
    def f(q):
        q=np.clip(q,x[0],x[-1]);i=np.clip(np.searchsorted(x,q)-1,0,len(h)-1);t=(q-x[i])/h[i]
        return (1+2*t)*(1-t)**2*y[i]+t*(1-t)**2*h[i]*m[i]+t*t*(3-2*t)*y[i+1]+t*t*(t-1)*h[i]*m[i+1]
    return f
fa,fc,ft,fb=[pchip(kt,R[:,k]) for k in (1,2,3,4)]
def sec(z):
    t=np.sqrt(np.maximum(0,NOSE-np.asarray(z,float)));c=fc(t);return fa(t),c-YC,ft(t)-c,c-fb(t)     # half width, centre height, up, down
def surf(z,th):
    a,c,u,d=sec(z);k=np.cos(th);return np.stack([a*np.sin(th),c+np.where(k>0,u,d)*k,np.asarray(z,float)*np.ones_like(th)],-1)
def norm(z,th):
    e=2e-3;z=np.asarray(z,float);A=surf(np.minimum(z+e,NOSE-1e-4),th)-surf(z-e,th);B=surf(z,th+e)-surf(z,th-e);n=np.cross(A,B);n/=np.linalg.norm(n,axis=-1,keepdims=True)+1e-12
    s=surf(z,th);c=np.stack([s[...,0],s[...,1]-sec(z)[1],0*s[...,0]],-1);n*=np.where((n*c).sum(-1)<0,-1,1)[...,None];return n
def skin(z,v,ins=0.):
    th=np.asarray(v)/R0;p=surf(z,th);n=norm(z,th);return p-n*ins,n
def v_at(z,y,s):   # place on the skin at height y, side s (+1 = left)
    a,c,u,d=sec(z);y=np.asarray(y,float);k=np.where(y>c,(y-c)/u,(y-c)/d);return s*np.arccos(np.clip(k,-1,1))*R0
def by_xy(x,y,z0,z1,s):   # the spot of the nose that is seen at (x,y) from the front
    lo,hi=z0,z1
    for _ in range(50):
        m=(lo+hi)/2;a,c,u,d=sec(m);f=(x/max(a,1e-6))**2+((y-c)/(u if y>c else d))**2
        if f<1:lo=m
        else:hi=m
    a,c,u,d=sec(lo);return lo,s*math.atan2(x/a,(y-c)/(u if y>c else d))*R0
def width(z,y,ins=INS):
    a,c,u,d=sec(z);u,d=u-ins,d-ins;q=(y-c)/np.where(np.asarray(y)>c,u,d);return np.maximum(0,a-ins)*np.sqrt(np.maximum(0,1-q*q))
# ---------------------------------------------------------------- mesh collecting
MESH={}   # node -> list of (material, positions, normals, triangles)
def add(node,mat,p,n,t):
    if len(t):MESH.setdefault(node,[]).append((mat,np.asarray(p,np.float32),np.asarray(n,np.float32),np.asarray(t,np.int64)))
def flat(node,mat,p,t,crease=35):   # corner normals, smooth below the crease angle
    p=np.asarray(p,float);t=np.asarray(t);key,inv=np.unique((p*2e4).round().astype(np.int64),axis=0,return_inverse=True);inv=inv.ravel();q=inv[t]
    ok=(q[:,0]!=q[:,1])&(q[:,1]!=q[:,2])&(q[:,0]!=q[:,2]);t=t[ok];q=q[ok]
    fn=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]]);A=np.linalg.norm(fn,axis=1);k=A>1e-10;t,q,fn,A=t[k],q[k],fn[k],A[k];un=fn/A[:,None]
    by={}
    for i,f in enumerate(q):
        for v in f:by.setdefault(v,[]).append(i)
    P=[];N=[];T=[];seen={};cc=math.cos(math.radians(crease))
    for i,f in enumerate(q):
        tri=[]
        for c in range(3):
            fs=[j for j in by[f[c]] if un[j]@un[i]>cc];n=fn[fs].sum(0);n/=np.linalg.norm(n)+1e-12;kk=(f[c],*(n*50).round().astype(int))
            if kk not in seen:seen[kk]=len(P);P.append(p[t[i,c]]);N.append(n)
            tri.append(seen[kk])
        T.append(tri)
    add(node,mat,P,N,T)
def orient(p,t,centre):   # make closed convex-ish shapes face outwards
    a=p[t[:,0]];n=np.cross(p[t[:,1]]-a,p[t[:,2]]-a);b=((n*(p[t].mean(1)-centre)).sum(1)<0);t=t.copy();t[b]=t[b][:,::-1];return t
def inside(pt,poly):
    x,y=pt[:,0:1],pt[:,1:2];a=poly;b=np.roll(poly,-1,0);c=(a[:,1]>y)!=(b[:,1]>y);X=(b[:,0]-a[:,0])*(y-a[:,1])/(np.where(b[:,1]==a[:,1],1e-9,b[:,1]-a[:,1]))+a[:,0];return ((x<X)&c).sum(1)%2==1
def edge_dist(pt,poly):
    a=poly;b=np.roll(poly,-1,0);d=b-a;t=np.clip(((pt[:,None]-a)*d).sum(-1)/((d*d).sum(-1)+1e-12),0,1);return np.linalg.norm(pt[:,None]-a-d*t[...,None],axis=-1).min(1)
def tri2d(pts,polys,keep=None):   # Blender's constrained Delaunay: grid points + outlines
    pts=np.asarray(pts,float)
    for q in polys:
        near=(pts[:,0]>q[:,0].min()-.06)&(pts[:,0]<q[:,0].max()+.06)&(pts[:,1]>q[:,1].min()-.06)&(pts[:,1]<q[:,1].max()+.06);bad=near.copy()
        if near.any():bad[near]=(edge_dist(pts[near],q)<.045)|(inside(pts[near],q) if keep is None else False)
        pts=pts[~bad]
    V=[Vector(x) for x in pts];E=[]
    for q in polys:
        o=len(V);V+= [Vector(x) for x in q];E+=[(o+i,o+(i+1)%len(q)) for i in range(len(q))]
    v,_,f,*_=delaunay_2d_cdt(V,E,[],0,1e-5);v=np.array([list(x) for x in v]);f=np.array([list(x) for x in f]);c=v[f].mean(1);ok=np.ones(len(f),bool)
    for q in polys if keep is None else [x for x in polys if x is not keep]:ok&=~inside(c,q)
    if keep is not None:ok&=inside(c,keep)
    return v,f[ok]
def face(p,n,t):   # winding follows the normal
    q=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]]);b=(q*n[t].mean(1)).sum(1)<0;t=t.copy();t[b]=t[b][:,::-1];return t
def rrect(cz,cy,w,h,r,s,k=4):   # rounded opening given in metres along the body and in height; returned as (z, v)
    out=[]
    for (sx,sy,a0) in((1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)):
        for i in range(k):
            a=math.radians(a0+90*i/(k-1));out.append((cz+sx*(w/2-r)+r*math.cos(a),cy+sy*(h/2-r)+r*math.sin(a)))
    o=np.array(out);pts=[]
    for a,b in zip(o,np.roll(o,-1,0)):   # long sides get extra points so they follow the curve of the body
        n=max(1,int(np.linalg.norm(b-a)/.16));pts+= [a+(b-a)*i/n for i in range(n)]
    o=np.array(pts);return np.stack([o[:,0],v_at(o[:,0],o[:,1],s)],1)
def grow(q,g):c=(q.min(0)+q.max(0))/2;e=(q.max(0)-q.min(0))/2;return c+(q-c)*(e+g)/e
def patch(node,mat,poly,ins,holes=(),flip=False,step=.17,lift=0.):
    lo,hi=poly.min(0),poly.max(0);g=np.stack(np.meshgrid(np.arange(lo[0]+step/2,hi[0],step),np.arange(lo[1]+step/2,hi[1],step)),-1).reshape(-1,2);g=g[inside(g,poly)] if len(g) else np.zeros((0,2))
    v,f=tri2d(g,[poly,*holes],keep=poly);p,n=skin(v[:,0],v[:,1],ins-lift);n=-n if flip else n;return add(node,mat,p,n,face(p,n,f))
def band(node,mat,q0,i0,q1,i1,out):   # strip between two outlines (reveals, seams); out = normals away from the middle
    a,na=skin(q0[:,0],q0[:,1],i0);b,_=skin(q1[:,0],q1[:,1],i1);m=len(a);p=np.r_[a,b];i=np.arange(m);j=(i+1)%m;t=np.r_[np.c_[i,j,i+m],np.c_[j,j+m,i+m]]
    if abs(i0-i1)<.02:n=np.r_[na,na]
    else:
        c=a.mean(0);n=a-c;n-=na*(n*na).sum(1,keepdims=True);n/=np.linalg.norm(n,axis=1,keepdims=True);n=np.r_[n,n]*(1 if out else -1)
    add(node,mat,p,n,face(p,n,t))
# ---------------------------------------------------------------- openings
WY=.50;PITCH=.508
D1,D2,DM=15.48,-14.70,-8.55;EX=(1.67,.66)
doors={}   # name: (outline, centre z, side)
for s,L in((1,'L'),(-1,'R')):
    doors['Door_1'+L]=(D1,FLOOR+.92,.86 if s>0 else .78,1.84 if s>0 else 1.68,.12,s)
    doors['Door_2'+L]=(D2,FLOOR+.84+.02,.76,1.66,.12,s)
    doors['Door_Mid'+L]=(DM,FLOOR+.80,.62,1.36,.11,s)
    for i,z in enumerate(EX):doors[f'Door_Exit{i+1}{L}']=(z,.36,.52,.98,.1,s)
doors['Door_1R']=(D1,FLOOR+.85,.78,1.68,.12,-1)
doors['Door_Cargo_Fwd']=(11.1,-1.16,1.22,.9,.08,-1);doors['Door_Cargo_Aft']=(-10.3,-1.10,1.22,.84,.08,-1)
DO={k:rrect(cz,cy,w,h,r,s) for k,(cz,cy,w,h,r,s) in doors.items()}
wins=[]
for s,L in((1,'L'),(-1,'R')):
    z=14.62
    while z>D2+.75:
        if all(abs(z-d[0])>d[2]/2+.17 for k,d in doors.items() if d[5]==s and 'Cargo' not in k):wins.append(rrect(z,WY,.25,.36,.10,s,3))
        z-=PITCH
exw={f'Door_Exit{i+1}{L}':rrect(z,WY,.25,.36,.10,s,3) for s,L in((1,'L'),(-1,'R')) for i,z in enumerate(EX)}
pane=[]
def nose_pt(x,y,s):return by_xy(x,y-YC,NOSE-7,NOSE-.4,s)
for s in(1,-1):
    def P(l):
        o=[]
        for a,b in zip(l,l[1:]+l[:1]):
            for i in range(3):o.append((a[0]+(b[0]-a[0])*i/3,a[1]+(b[1]-a[1])*i/3))
        return np.array(o)
    f=lambda l:P([nose_pt(x,y,s) for x,y in l]);g=lambda l:P([(z+FWD,float(v_at(z+FWD,y-YC,s))) for z,y in l])
    pane+=[f([(.05,3.92),(.60,3.92),(.58,4.50),(.05,4.52)]),P([nose_pt(.67,3.91,s),(15.43+FWD,float(v_at(15.43+FWD,3.775-YC,s))),(15.18+FWD,float(v_at(15.18+FWD,4.50-YC,s))),nose_pt(.65,4.50,s)]),g([(15.33,3.79),(14.80,3.99),(14.80,4.43),(15.08,4.50)])]
HOLES=list(DO.values())+wins+pane
# ---------------------------------------------------------------- skin and cabin lining
def lines(z0,z1,dz):return np.linspace(z0,z1,max(2,int(round(abs(z1-z0)/dz))+1))
tn=np.arange(.12,2.7,.12);ZG=np.r_[NOSE-tn**2,lines(NOSE-2.7**2,-6,.8),lines(-6,TAIL,.55)[1:]];nth=52
def shell(node,ins,zs,holes,parts,th0=-math.pi,th1=math.pi,flip=False,nt=nth):
    V=np.linspace(th0,th1,nt+1)*R0;g=np.stack(np.meshgrid(zs,V,indexing='ij'),-1).reshape(-1,2);v,f=tri2d(g,holes);p,n=skin(v[:,0],v[:,1],ins);n=-n if flip else n;f=face(p,n,f);c=p[f].mean(1)
    for mat,test in parts:k=test(c);u,i=np.unique(f[k],return_inverse=True);add(node,mat,p[u],n[u],i.reshape(-1,3))
shell('Fuselage',0,ZG,HOLES,[('Livery_White',lambda c:c[:,2]>-1e9)])
rg=np.linspace(-math.pi,math.pi,25)[:-1]   # nose cap and tail cone end
for z,mat,e in((ZG[0],'Livery_White',NOSE),(TAIL,'Metal',TAIL-.05)):
    p=surf(np.full(24,z),rg);c=np.array([[0,sec(z)[1],e]]);p=np.r_[p,c];n=np.r_[norm(np.full(24,z),rg),[[0,0,1. if e==NOSE else -1.]]];i=np.arange(24);add('Fuselage',mat,p,n,face(p,n,np.c_[i,(i+1)%24,np.full(24,24)]))
CW,CA,CF=16.33,-17.0,19.35   # cockpit wall, aft wall, front of the cockpit
cab=lambda c:(c[:,1]>=FLOOR-.05)&(c[:,2]<CW)&(c[:,2]>CA);cock=lambda c:c[:,2]>=CW
wide=[grow(q,.05) for q in wins]+[grow(q,.05) for q in exw.values() if 0]
zl=np.r_[lines(CF,CW,.45),lines(CW,CA,.8)[1:]]
hold=lambda c:(c[:,1]<FLOOR-.05)&(c[:,2]<CW)
shell('Cabin_Liner',INS,zl,wide+pane+list(DO.values()),[('Cabin_Wall',cab),('Cockpit_Liner',cock),('Hold_Lining',hold)],flip=True,nt=44)
for q in wins:
    band('Cabin_Window_Bezels','Cabin_Window_Bezel',q,0.004,grow(q,.05),INS,False);patch('Window_Glass','Window_Glass',q,.028,step=9);band('Cabin_Window_Bezels','Cabin_Window_Bezel',grow(q,.075),INS+.008,grow(q,.045),INS+.008,False)
for q in pane:
    patch('Window_Glass','Window_Glass',q,.02,step=.2);band('Cockpit_Window_Frames','Window_Frame_Black',q,0,q,INS,False);band('Cockpit_Window_Frames','Window_Frame_Black',grow(q,.045),-.010,q,-.010,False)
# ---------------------------------------------------------------- doors
piv={}
for k,(cz,cy,w,h,r,s) in doors.items():
    q=DO[k];ex=exw.get(k);cargo='Cargo' in k;inner='Hold_Lining' if cargo else 'Cabin_Wall';fr='Frame_'+k[5:]
    band(fr,'Seam_Gray',grow(q,.02),-.003,q,-.003,False);band(fr,'Seam_Gray',q,0,q,INS,False)
    d=grow(q,-.012);hs=[ex] if ex is not None else []
    patch(k,'Livery_White',d,0,hs);band(k,'Livery_White',d,0,d,.02,True);band(k,inner,d,.02,d,INS+.015,True);patch(k,inner,d,INS+.015,[grow(ex,.05)] if ex is not None else [],flip=True)
    if ex is not None:band(k,'Cabin_Window_Bezel',ex,.004,grow(ex,.05),INS+.015,False);patch(k,'Window_Glass',ex,.028,step=9)
    elif not cargo and 'Mid' not in k:patch(k,'Window_Glass',rrect(cz,cy+h*.27,.19,.25,.08,s,3),0,step=9,lift=.004)
    if not cargo and ex is None:patch(k,'Seam_Gray',rrect(cz+(.0),cy+.02,.34,.07,.03,s,3),0,step=9,lift=.005)
    a=np.concatenate([m[1] for m in MESH[k]]);lo,hi=a.min(0),a.max(0)
    top=skin(np.array([cz]),np.array([v_at(cz,cy+h/2,s)]),0)[0][0]
    piv[k]=[float(top[0]),float(top[1]),cz] if (cargo or ex is not None) else [float(s*np.abs(a[:,0]).max()-s*.18),cy,cz]
# ---------------------------------------------------------------- floors, ceiling, walls
def sheet(node,mat,y,z0,z1,up,lim=9.,dz=.6):
    zs=lines(z0,z1,dz);w=np.minimum(width(zs,y),lim);n=len(zs);p=np.r_[np.c_[w,np.full(n,y),zs],np.c_[-w,np.full(n,y),zs]];i=np.arange(n-1);t=np.r_[np.c_[i,i+1,i+n],np.c_[i+1,i+1+n,i+n]];nn=np.tile([0,up,0],(2*n,1)).astype(float);add(node,mat,p,nn,face(p,nn,t))
sheet('Cabin_Floor','Cabin_Carpet',FLOOR,CW,CA,1);sheet('Cabin_Floor','Cockpit_Floor',FLOOR,CF,CW,1);sheet('Cabin_Floor','Floor_Underside',FLOOR-.03,CF,CA,-1);sheet('Cabin_Ceiling','Cabin_Ceiling',1.55,CW,CA,-1,1.03)
H1=(13.6,5.6);H2=(-4.4,-12.4)
for a,b in(H1,H2):sheet('Cabin_Floor','Hold_Lining',-1.62 if a>0 else -1.55,a,b,1)
def wall(node,mat,z,nz,y0=-9.,y1=9.,hole=None):
    a,c,u,d=[float(x) for x in sec(z)];th=np.linspace(-math.pi,math.pi,61)[:-1];o=np.c_[(a-INS)*np.sin(th),c+np.where(np.cos(th)>0,u-INS,d-INS)*np.cos(th)]
    if y0>-9:w=float(width(z,y0));o=o[o[:,1]>y0+.01];o=o[np.argsort(np.arctan2(o[:,0],o[:,1]-y0))];o=np.r_[[[-w,y0]],o,[[w,y0]]]
    if y1<9:w=float(width(z,y1));o=o[o[:,1]<y1-.01];o=o[np.argsort(np.arctan2(o[:,0],y1-o[:,1]))];o=np.r_[[[-w,y1]],o,[[w,y1]]]
    v,f=tri2d(np.zeros((0,2)),[o]+([hole] if hole is not None else []),keep=o);p=np.c_[v,np.full(len(v),z)];n=np.tile([0,0,nz],(len(p),1)).astype(float);add(node,mat,p,n,face(p,n,f))
dh=np.array([[-.40,FLOOR+.003],[-.40,1.26],[.40,1.26],[.40,FLOOR+.003]])
for z,m,nz in((CW-.02,'Cabin_Wall',-1),(CW+.02,'Cockpit_Liner',1)):wall('Cabin_Bulkheads',m,z,nz,FLOOR,hole=dh)
i=[(-.4,FLOOR),(-.4,1.26),(.4,1.26),(.4,FLOOR)]
for (a,b),n in zip(zip(i,i[1:]),([1,0,0],[0,-1,0],[-1,0,0])):p=np.array([(*a,CW-.02),(*b,CW-.02),(*a,CW+.02),(*b,CW+.02)]);nn=np.tile(n,(4,1)).astype(float);add('Cabin_Bulkheads','Cabin_Wall',p,nn,face(p,nn,np.array([[0,1,2],[1,3,2]])))
wall('Cabin_Bulkheads','Cabin_Wall',CA,1,FLOOR);wall('Cabin_Bulkheads','Cockpit_Liner',CF,-1)
for a,b in(H1,H2):wall('Cabin_Bulkheads','Hold_Lining',a,-1,y1=FLOOR-.03);wall('Cabin_Bulkheads','Hold_Lining',b,1,y1=FLOOR-.03)
# ---------------------------------------------------------------- lifting surfaces
def foil(t,c0,c1,n=11,camber=.012):   # closed outline between two chord fractions, from upper back round the nose to lower back
    x=c0+(c1-c0)*(1-np.cos(np.linspace(0,math.pi/2 if c1>.9 or c0==0 else math.pi,n))) if c0==0 else np.linspace(c0,c1,6)
    x=c0+(c1-c0)*(1-np.cos(np.linspace(0,math.pi/2,n))) if c0==0 else x
    h=5*t*(.2969*np.sqrt(x)-.126*x-.3516*x*x+.2843*x**3-.1036*x**4);m=camber*4*x*(1-x)
    if c0==0:return np.r_[np.c_[x[::-1],(m+h)[::-1]],np.c_[x[1:],(m-h)[1:]]]
    r=h[0];a=np.linspace(math.pi/2,1.5*math.pi,7);return np.r_[np.c_[x[::-1],(m+h)[::-1]],np.c_[c0+r*.8*np.cos(a),m[0]+r*np.sin(a)][1:-1],np.c_[x,m-h]]
def loft(node,mat,secs,frame=None,crease=40):
    n=len(secs[0]);p=np.concatenate(secs);T=[]
    for k in range(len(secs)-1):
        i=np.arange(n);j=(i+1)%n;T+=[np.c_[i+k*n,j+k*n,i+(k+1)*n],np.c_[j+k*n,j+(k+1)*n,i+(k+1)*n]]
    for k in(0,len(secs)-1):
        q=secs[k];h=n//2;c=[]
        for i in range(h-1):c+=[(k*n+i,k*n+i+1,k*n+n-1-i),(k*n+i+1,k*n+n-2-i,k*n+n-1-i)]
        T.append(np.array(c))
    t=np.concatenate(T);t=orientloft(p,t,secs)
    flat(node,mat,p,t,crease)
def orientloft(p,t,secs):   # signed volume decides the winding; end caps are matched one by one
    n=len(secs[0]);k=2*n*(len(secs)-1);c=np.array([s.mean(0) for s in secs]);side=t[:k];out=[]
    for a in range(len(secs)-1):
        q=side[2*n*a:2*n*(a+1)];mid=(c[a]+c[a+1])/2;ax=c[a+1]-c[a];ax/=np.linalg.norm(ax)+1e-9;f=p[q];fn=np.cross(f[:,1]-f[:,0],f[:,2]-f[:,0]);r=f.mean(1)-mid;r-=np.outer(r@ax,ax);out.append(q if (fn*r).sum()>0 else q[:,::-1])
    h=(len(t)-k)//2
    for q,d in((t[k:k+h],c[0]-c[1]),(t[k+h:],c[-1]-c[-2])):
        f=p[q];fn=np.cross(f[:,1]-f[:,0],f[:,2]-f[:,0]);b=(fn@d)<0;q=q.copy();q[b]=q[b][:,::-1];out.append(q)
    return np.concatenate(out)
lin=lambda x,k:float(np.interp(x,[a for a,_ in k],[b for _,b in k]))
WLE=[(0,4.55),(1.3,4.3),(2.0,3.35),(2.8,2.50),(5.6,.98),(16,-4.46)];WTE=[(0,-3.02),(1.3,-3.05),(5.0,-3.08),(5.65,-3.22),(16,-6.26)];WY0=[(0,2.22),(1.3,2.33),(3,2.61),(5.6,2.86),(16,3.83)];WT=[(0,.135),(3,.135),(5.6,.125),(16,.115)]
def wsec(x,s,c0,c1):
    le,te=lin(x,WLE),lin(x,WTE);c=le-te;f=foil(lin(x,WT),c0,c1);y=lin(x,WY0)-YC;tw=math.radians(1.5-2.5*x/16);dz=-f[:,0]*c;dy=f[:,1]*c
    return np.c_[np.full(len(f),s*x),y+dy+(dz+c*.35)*math.sin(tw),le+dz]
FL=dict(Flap_Inner=(2.02,4.95),Flap_Outer=(5.72,11.25),Aileron=(11.45,15.1));CF0=.735
def hinge_frame(a,b,s):   # pivot with its x axis along the hinge; the right side is the mirror image of the left
    o=(a+b)/2;x=(b-a)/np.linalg.norm(b-a);z=np.array([0,0,1.]);z-=x*(z@x);z/=np.linalg.norm(z);y=np.cross(z,x);return o,np.stack([x,y,z],1)
def quat(m):
    w=math.sqrt(max(0,1+m[0,0]+m[1,1]+m[2,2]))/2;return [(m[2,1]-m[1,2])/(4*w),(m[0,2]-m[2,0])/(4*w),(m[1,0]-m[0,1])/(4*w),w]
PIV={}
def part(name,secf,x0,x1,mat,hf,n=3):   # a moving surface, made on the left and mirrored
    a,b=hf(x0),hf(x1);o,F=hinge_frame(a,b,1);xs=np.linspace(x0,x1,n);loft('tmp',mat,[(secf(x)-o)@F for x in xs])
    m,p,nn,t=MESH.pop('tmp')[0];K=name.split('%');
    for L,s in(('L',1),('R',-1)):
        k=np.array([s,1,1]);add(K[0]+L,m,p*k,nn*k,t if s>0 else t[:,::-1]);q=quat(F);PIV[K[0]+L]=([float(s*o[0]),float(o[1]),float(o[2])],[q[0],q[1]*s,q[2]*s,q[3]])
eps=1e-3;xs=[]
stops=sorted({.9,2.0,2.8,5.0,5.65,8.5,13.3,15.98}|{v+e for a,b in FL.values() for v,e in((a,-eps),(a,eps),(b,-eps),(b,eps))})
cut=lambda x:CF0-.012 if any(a<x<b for a,b in FL.values()) else 1.
for s in(1,-1):loft('Wing','Wing_Gray',[wsec(x,s,0,cut(x)) for x in stops])
for k,(a,b) in FL.items():part(k+'_%',lambda x:wsec(x,1,CF0,1.),a+.02,b-.02,'Wing_Gray',lambda x:wsec(x,1,CF0,1.)[[8],:].mean(0))
def ssec(x,s,c0,c1):
    le,te=lin(x,[(0,-15.46),(.4,-15.74),(7.05,-20.30)])-AFT,lin(x,[(0,-19.22),(.4,-19.32),(7.05,-21.04)])-AFT;c=le-te;f=foil(.09,c0,c1,camber=0);return np.c_[np.full(len(f),s*x),lin(x,[(0,4.48),(7.1,5.355)])-YC+f[:,1]*c,le-f[:,0]*c]
for s in(1,-1):loft('Stabilizer_H','Wing_Gray',[ssec(x,s,0,.688 if .75<x<6.72 else 1.) for x in(.25,.75-eps,.75+eps,3.5,6.72-eps,6.72+eps,6.95,7.05)])
part('Elevator_%',lambda x:ssec(x,1,.70,1.),.77,6.70,'Wing_Gray',lambda x:ssec(x,1,.70,1.)[[8],:].mean(0))
def fsec(y,c0,c1):
    le,te=lin(y,[(4.9,-13.19),(12.45,-19.77),(12.6,-20.1)])-AFT,lin(y,[(4.9,-19.42),(12.6,-21.3)])-AFT;c=le-te;f=foil(.085,c0,c1,camber=0);return np.c_[f[:,1]*c,np.full(len(f),y-YC),le-f[:,0]*c]
R1,R2=5.62,12.3
loft('Stabilizer_V','Livery_White',[fsec(y,0,.688 if R1<y<R2 else 1.) for y in(4.9,R1-eps,R1+eps,9,R2-eps,R2+eps,12.5,12.6)])
dz=lambda y,le,te,w:np.c_[foil(1.,0,1.,camber=0)[:,1]*w,np.full(21,y-YC),le-foil(1.,0,1.)[:,0]*(le-te)]   # dorsal fin
loft('Stabilizer_V','Livery_White',[dz(y,-10.31-AFT-(y-5.3)*3.3,-15.6-AFT,w) for y,w in((5.05,.30),(5.7,.20),(6.2,.13),(6.72,.05))])
h=lambda y:fsec(y,.70,1.)[8]*np.array([0,1,1]);a,b=h(R1),h(R2);o=(a+b)/2;yy=(b-a)/np.linalg.norm(b-a);F=np.stack([[1,0,0],yy,np.cross([1,0,0],yy)],1)
loft('Rudder','Livery_White',[(fsec(y,.70,1.)-o)@F for y in(R1+.02,9,R2-.02)]);PIV['Rudder']=(o.tolist(),quat(F))
# ---------------------------------------------------------------- parts taken straight from the model
def piece(name,sel=None):
    p,f=M[name];p=p.copy();p[:,1]-=YC;t=np.array([g if len(g)==3 else g[:3] for g in f]);
    if sel is not None:t=t[sel(p[t].mean(1))]
    p[:,2]=stretch(p[:,2]);return p,t
def outward(p,t):return t
def tidy(p,t):   # the model is double sided with mixed winding: turn every connected piece outwards
    import trimesh as T;m=T.Trimesh(p,t,process=True,validate=True);m.merge_vertices(digits_vertex=3);T.repair.fix_normals(m,multibody=True);return np.array(m.vertices),np.array(m.faces)
for s,L in((1,'L'),(-1,'R')):
    p,t=piece('Circle.033_Wings 737._0',lambda c:c[:,0]*s>15.98);flat('Winglet_'+L,'Livery_White',*tidy(p,t),50)
    p,t=piece('Cube.034_White_0',lambda c:c[:,0]*s>0);flat('Flap_Fairings','Wing_Gray',*tidy(p,t),50)
p,t=piece('Cube.032_White_0');flat('Belly_Fairing','Livery_White',*tidy(p,t),55)
for n in('Cube.037_White_0','Cube.038_White_0','Cube.039_White_0'):p,t=piece(n);flat('Antennas','Livery_White',*tidy(p,t),50)
# engines: CFM LEAP-1B with the saw-tooth fan nozzle
EX0,EY,FANZ=4.84,1.79-YC,4.40
def lathe(node,mat,prof,s,n=40,flip=False,crease=40,squash=True,teeth=0):
    prof=np.array(prof);a=np.linspace(0,2*math.pi,n+1)[:-1];P=[]
    for z,r in prof:
        sq=np.where(np.sin(a)<0,1-.055*np.sin(a)**2*np.clip((z-1.6)/2.6,0,1),1) if squash else 1.
        P.append(np.c_[s*EX0+r*np.cos(a)*1.,EY+r*np.sin(a)*sq,np.full(n,z)])
    if teeth:P[-1][:,2]+=np.where(np.arange(n)%2==0,-teeth,teeth*.35)
    p=np.concatenate(P);T=[]
    for k in range(len(prof)-1):i=np.arange(n);j=(i+1)%n;T+=[np.c_[i+k*n,j+k*n,i+(k+1)*n],np.c_[j+k*n,j+(k+1)*n,i+(k+1)*n]]
    t=np.concatenate(T);c=p[t].mean(1);fn=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]]);r=c-[s*EX0,EY,0];w=(fn[:,0]*r[:,0]+fn[:,1]*r[:,1])
    if (w.sum()<0)!=flip:t=t[:,::-1]
    flat(node,mat,p,t,crease)
for s,L in((1,'L'),(-1,'R')):
    k='Nacelle_'+L
    lathe(k,'Livery_White',[(5.02,1.105),(4.7,1.165),(4.2,1.20),(3.4,1.205),(2.6,1.175),(1.9,1.09),(1.42,1.0)],s,teeth=.13)
    lathe(k,'Metal',[(4.72,.925),(5.0,.955),(5.16,.985),(5.23,1.03),(5.18,1.07),(5.02,1.105)],s,crease=80)
    lathe(k,'Engine_Dark',[(4.72,.925),(4.45,.90),(4.1,.90),(4.0,.42)],s,flip=True);lathe(k,'Engine_Dark',[(3.0,.98),(1.44,.965)],s,flip=True,teeth=.13)
    lathe(k,'Metal',[(3.0,.72),(1.9,.70),(1.1,.60),(.55,.50)],s,squash=False,teeth=.05);lathe(k,'Engine_Dark',[(3.0,.98),(3.0,.72)],s,squash=False);lathe(k,'Engine_Dark',[(1.0,.50),(.55,.36),(.05,.20),(-.30,.03)],s,squash=False)
    p,t=piece('Circle.001_Engine.001_0',lambda c:c[:,0]*s>0);flat(k,'Livery_White',*tidy(p,t),50)
    # 18 wide, swept fan blades and the spinner with its white comma
    P=[];T=[]
    for b in range(18):
        a=2*math.pi*b/18
        for i,r in enumerate(np.linspace(.24,.885,6)):
            q=(r-.24)/.645;tw=math.radians(28+34*q);w=.155+.075*math.sin(math.pi*min(1,q*1.05)**.8);sw=.10*q*q-.05*math.sin(math.pi*q)
            for u in(-1,-.3,.4,1):e=u*w;P.append((r*math.cos(a+(e*math.sin(tw)+sw)/r),r*math.sin(a+(e*math.sin(tw)+sw)/r),-e*math.cos(tw)-.05*(1-u*u)))
        for i in range(5):
            for u in range(3):o=b*24+i*4+u;T+=[(o,o+1,o+4),(o+1,o+5,o+4)]
    flat('Fan_'+L,'Metal_Dark',P,T,60)
    sp=[(.46,.0),(.44,.045),(.36,.12),(.2,.20),(.0,.255),(-.12,.26)];n=20;P=np.concatenate([np.c_[r*np.cos(np.arange(n)*2*math.pi/n),r*np.sin(np.arange(n)*2*math.pi/n),np.full(n,z)] for z,r in sp]);T=[]
    for q in range(5):i=np.arange(n);j=(i+1)%n;T+=[np.c_[i+q*n,i+(q+1)*n,j+q*n],np.c_[j+q*n,i+(q+1)*n,j+(q+1)*n]]
    T=orient(P,np.concatenate(T),np.zeros(3));flat('Fan_'+L,'Metal',P,T,60)
    aa=np.linspace(0,2.6,10);rr=.05+.13*aa/2.6;zz=np.interp(rr,[x[1] for x in sp],[x[0] for x in sp])+.012;w=.030*np.sin(np.clip(aa/2.6,.04,.97)*math.pi)**.7;p=np.r_[np.c_[(rr-w)*np.cos(aa),(rr-w)*np.sin(aa),np.interp(rr-w,[x[1] for x in sp],[x[0] for x in sp])+.012],np.c_[(rr+w)*np.cos(aa),(rr+w)*np.sin(aa),np.interp(rr+w,[x[1] for x in sp],[x[0] for x in sp])+.012]];i=np.arange(9);t=np.r_[np.c_[i,i+10,i+1],np.c_[i+1,i+10,i+11]];n=np.tile([0,0,1.],(20,1));add('Fan_'+L,'Livery_White',p,n,face(p,n,t))
    PIV['Fan_'+L]=([s*EX0,EY,FANZ],None)
# landing gear, from the model
def gear(node,pv,items,s=0):
    for nm,mat in items:
        p,t=piece(nm,(lambda c:c[:,0]*s>0) if s else None);p,t=tidy(p,t);flat(node,mat,p-np.array(pv),t,40)
    PIV[node]=(list(pv),None)
for s,L in((1,'L'),(-1,'R')):gear('Gear_Main_'+L,(s*2.86,-.80,-1.30),[('Cylinder.032_Landing Gear_0','Metal'),('Cylinder.031_Plane Egnine_0','Metal'),('Cylinder.031_Roda_0','Rubber'),('Cube.033_White_0','Livery_White')],s)
gear('Gear_Nose',(0,-1.62,14.05+FWD),[('Cylinder.030_Landing Gear_0','Metal'),('Cylinder.029_Landing Gear_0','Metal'),('Cylinder.029_Roda_0','Rubber'),('Circle.040_White_0','Livery_White')])
def ball(node,mat,c,r):
    a=[];n=10
    for i in range(7):
        for j in range(n):t,q=math.pi*i/6,2*math.pi*j/n;a.append((math.sin(t)*math.cos(q),math.cos(t),math.sin(t)*math.sin(q)))
    a=np.array(a);T=[]
    for i in range(6):
        for j in range(n):o=i*n+j;k=i*n+(j+1)%n;T+=[(o,k,o+n),(k,k+n,o+n)]
    p=a*np.array(r)+c;add(node,mat,p,a,face(p,a,np.array(T)))
for s,L,m in((1,'L','Light_Red'),(-1,'R','Light_Green')):ball('Nav_'+L,m,np.array([s*16.15,3.85-YC,-4.62]),(.10,.05,.12))
ball('Nav_Tail','Light_White',np.array([0,4.72-YC,TAIL-.05]),(.07,.07,.05));ball('APU','Metal_Dark',np.array([0,4.72-YC,TAIL-.03]),(.10,.11,.03))
# ---------------------------------------------------------------- inside: the A320's furniture
J,B=load('a320.glb');AC=J['accessors'];C={5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}
def acc(i):
    a=AC[i];v=J['bufferViews'][a['bufferView']];n={'SCALAR':1,'VEC3':3,'VEC4':4,'VEC2':2}[a['type']];o=v.get('byteOffset',0)+a.get('byteOffset',0);d=np.dtype(C[a['componentType']]);st=v.get('byteStride',0) or d.itemsize*n
    return np.lib.stride_tricks.as_strided(np.frombuffer(B,d,(st*(a['count']-1)+d.itemsize*n)//d.itemsize,o),(a['count'],n),(st,d.itemsize)).copy()
NODE={n['name']:n for n in J['nodes']}
def prims(name):
    for p in J['meshes'][NODE[name]['mesh']]['primitives']:yield J['materials'][p['material']]['name'],acc(p['attributes']['POSITION']).astype(float),acc(p['attributes']['NORMAL']).astype(float),acc(p['indices']).reshape(-1,3).astype(int)
def islands(p,t):
    _,w=np.unique((p*1e4).round().astype(int),axis=0,return_inverse=True);w=w.ravel();par=np.arange(w.max()+1)
    def f(a):
        while par[a]!=a:par[a]=par[par[a]];a=par[a]
        return a
    for a,b,c in w[t]:
        x,y,z=f(a),f(b),f(c);par[y]=x;par[f(z)]=f(x)
    r=np.array([f(a) for a in w[t[:,0]]])
    for u in np.unique(r):yield t[r==u]
XS=.95;SF,SA=3.68,.36
def fit(p):   # nothing may stick out through the cabin wall
    lim=np.maximum(.05,width(np.clip(p[:,2],TAIL,NOSE-.01),p[:,1],INS+.012));p[:,0]=np.clip(p[:,0],-lim,lim);return p
def put(node,mat,p,n,t,f):
    u,i=np.unique(t,return_inverse=True);q=p[u].copy();q[:,0]*=XS;q[:,2]=f(q[:,2]);add(node,mat,fit(q),n[u],i.reshape(-1,3))
fwd_aft=lambda q:q+(SF if q.mean()>0 else SA)
for name in('Galleys','Lav_Fwd','Lav_Aft_L','Lav_Aft_R','Cockpit_Interior','Cockpit_Screens'):
    for m,p,n,t in prims(name):
        for g in islands(p,t):put(name,m,p,n,g,fwd_aft)
for m,p,n,t in prims('Cabin_Bins'):put('Cabin_Bins',m,p,n,t,lambda q:-12.3+(q+12)*(13.95+12.3)/22.3)
for m,p,n,t in prims('Cargo_Containers'):
    for g in islands(p,t):
        z=p[g].mean()if 0 else p[np.unique(g)][:,2].mean();w=p[np.unique(g)]
        if z>3.2:put('Cargo_Containers',m,p,n,g,lambda q:q+2.6)
        elif z<-2:put('Cargo_Containers',m,p,n,g,lambda q:q-3.4)
S0=np.array(json.load(open('/home/claude/dzazlan/lyzalair/classic/seats.json'))['A320']);rows=np.linspace(9.86,-11.90,28);seats=[[x*XS,y,z+SF] for x,y,z in S0 if z>6.5]
E=S0[S0[:,2]==-2.84];seats+= [[x*XS,y,float(z)] for z in rows for x,y,_ in E]
for m,p,n,t in prims('Cabin_Seats'):
    biz=[];eco=[]
    for g in islands(p,t):
        z=p[np.unique(g)][:,2].mean()
        if z>6.42:biz.append(g)
        elif -2.84-.52<z<=-2.84+.26:eco.append(g)
    if biz:put('Cabin_Seats',m,p,n,np.concatenate(biz),lambda q:q+SF)
    if eco:
        for z in rows:put('Cabin_Seats',m,p,n,np.concatenate(eco),lambda q:q+2.84+z)
inner={}
for k in('Door_Cockpit','Door_Lav_Fwd','Door_Lav_Aft_L','Door_Lav_Aft_R'):
    o=NODE[k+'_Pivot']['translation'];q=[o[0]*XS,o[1],o[2]+(SF if o[2]>0 else SA)];PIV[k]=(q,None);inner[k]=1
    for m,p,n,t in prims(k):p[:,0]*=XS;add(k,m,p,n,t)
# ---------------------------------------------------------------- write the GLB
for k,o in piv.items():
    PIV[k]=(o,None);MESH[k]=[(m,p-np.array(o,np.float32),n,t) for m,p,n,t in MESH[k]]
mats=J['materials'];mi={m['name']:i for i,m in enumerate(mats)};G=dict(asset=dict(version='2.0',generator='Lyzal Air 737 MAX 10 builder (Blender)'),scene=0,scenes=[dict(nodes=[0])],extensionsUsed=['KHR_materials_emissive_strength'],materials=mats,meshes=[],nodes=[],accessors=[],bufferViews=[],animations=[]);BIN=bytearray()
def buf(a,typ,ct,target=None,mm=False):
    while len(BIN)%4:BIN.append(0)
    v=dict(buffer=0,byteOffset=len(BIN),byteLength=a.nbytes);
    if target:v['target']=target
    BIN.extend(a.tobytes());G['bufferViews'].append(v);d=dict(bufferView=len(G['bufferViews'])-1,componentType=ct,count=len(a),type=typ)
    if mm:d['min']=np.atleast_1d(a.min(0)).tolist();d['max']=np.atleast_1d(a.max(0)).tolist()
    G['accessors'].append(d);return len(G['accessors'])-1
idx={};rootkids=[]
G['nodes'].append(dict(name='B737-10',children=rootkids,extras=dict(ground_offset_m=YC,length_m=round(float(NOSE-TAIL),2),span_m=35.92,note='Boeing 737 MAX 10. Nose +Z, origin on the body axis near the centre of gravity.')))
def mesh(name):
    by={}
    for m,p,n,t in MESH[name]:by.setdefault(m,[]).append((p,n,t))
    pr=[]
    for m,l in by.items():
        o=0;T=[]
        for p,n,t in l:T.append(t+o);o+=len(p)
        p=np.concatenate([x[0] for x in l]).astype('<f4');n=np.concatenate([x[1] for x in l]);n=(n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-9)).astype('<f4');pr.append(dict(attributes=dict(POSITION=buf(p,'VEC3',5126,34962,True),NORMAL=buf(n,'VEC3',5126,34962)),indices=buf(np.concatenate(T).astype('<u4').ravel(),'SCALAR',5125,34963),material=mi[m]))
    G['meshes'].append(dict(name=name,primitives=pr));return len(G['meshes'])-1
for name in sorted(MESH):
    G['nodes'].append(dict(name=name,mesh=mesh(name)));idx[name]=len(G['nodes'])-1
    if name in PIV:
        o,q=PIV[name];d=dict(name=name+'_Pivot',translation=[float(x) for x in o],children=[idx[name]])
        if q:d['rotation']=[float(x) for x in q]
        G['nodes'].append(d);k=len(G['nodes'])-1
    else:k=idx[name]
    if name.startswith('Fan_'):G['nodes'][idx['Nacelle_'+name[-1]] if 'Nacelle_'+name[-1] in idx else 0].setdefault('children',[]).append(k) if 'Nacelle_'+name[-1] in idx else late.append((k,'Nacelle_'+name[-1])) if 'late' in globals() else globals().update(late=[(k,'Nacelle_'+name[-1])])
    else:rootkids.append(k)
for k,n in globals().get('late',[]):G['nodes'][idx[n]].setdefault('children',[]).append(k)
src={a['name']:a for a in J['animations']}
def anim(name,chans):
    a=dict(name=name,channels=[],samplers=[])
    for node,path,t,v in chans:
        a['samplers'].append(dict(input=buf(t.astype('<f4'),'SCALAR',5126,None,True),output=buf(v.astype('<f4'),'VEC4' if path=='rotation' else 'VEC3',5126),interpolation='LINEAR'));a['channels'].append(dict(sampler=len(a['samplers'])-1,target=dict(node=idx[node],path=path)))
    G['animations'].append(a)
def curve(an,node,path):
    a=src[an]
    for c in a['channels']:
        if J['nodes'][c['target']['node']]['name']==node and c['target']['path']==path:s=a['samplers'][c['sampler']];return acc(s['input']).ravel(),acc(s['output'])
for k in list(doors)+list(inner):
    like=k.replace('Mid','2');pass
    path='translation' if k[5] in '12' or 'Mid' in k else 'rotation'
    for e in('_Open','_Close'):
        t,v=curve(like+e,like,path);v=v.copy()
        if 'Mid' in k:v*=np.array([1,1,.75])
        anim(k+e,[(k,path,t,v)])
ch=[]
for g in('Gear_Main_L','Gear_Main_R','Gear_Nose'):
    for path in('rotation','scale'):t,v=curve('GearRetract',g,path);ch.append((g,path,t,v))
anim('GearRetract',ch);anim('FanSpin',[(f,'rotation',*curve('FanSpin',f,'rotation')) for f in('Fan_L','Fan_R')])
while len(BIN)%4:BIN.append(0)
G['buffers']=[dict(byteLength=len(BIN))];js=json.dumps(G,separators=(',',':')).encode();js+=b' '*(-len(js)%4)
open('b737.glb','wb').write(struct.pack('<III',0x46546C67,2,12+8+len(js)+8+len(BIN))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(BIN),0x4E4942)+BIN)
json.dump([[round(float(a),3) for a in s] for s in seats],open('seats.json','w'))
a=np.concatenate([m[1] for k in('Fuselage','Belly_Fairing','Stabilizer_V') for m in MESH[k]]);print('length',NOSE-TAIL,'seats',len(seats),'windows',len(wins),'tris',sum(len(m[3]) for l in MESH.values() for m in l),{k:sum(len(m[3]) for m in l) for k,l in MESH.items() if sum(len(m[3]) for m in l)>1500},'ybox',a[:,1].min(),a[:,1].max(),a[:,2].min(),a[:,2].max())
