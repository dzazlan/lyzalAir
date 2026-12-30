"""Shared aircraft builder for Lyzal Air: a parametric body with real openings, wings, propellers and a GLB writer (Blender bpy / mathutils).
Used by build-a400m.py and build-tiltrotor.py. Model space: nose +Z, up +Y, left +X, metres."""
import bpy,json,struct,math,numpy as np
from mathutils.geometry import delaunay_2d_cdt
from mathutils import Vector
from gl import load
R0=1.9;INS=.09;NOSE=TAIL=0.
def pchip(x,y):
    h=np.diff(x);d=np.diff(y)/h;m=np.zeros(len(x))
    for i in range(1,len(x)-1):
        if d[i-1]*d[i]>0:w1,w2=2*h[i]+h[i-1],h[i]+2*h[i-1];m[i]=(w1+w2)/(w1/d[i-1]+w2/d[i])
    m[0],m[-1]=d[0],d[-1]
    def f(q):
        q=np.clip(q,x[0],x[-1]);i=np.clip(np.searchsorted(x,q)-1,0,len(h)-1);t=(q-x[i])/h[i]
        return (1+2*t)*(1-t)**2*y[i]+t*(1-t)**2*h[i]*m[i]+t*t*(3-2*t)*y[i+1]+t*t*(t-1)*h[i]*m[i+1]
    return f
def body(ring,ins=.09,r0=1.9):
    """rings: z, half width, centre height, top, bottom, squareness (2 = ellipse)"""
    global fa,fc,ft,fb,fe,NOSE,TAIL,INS,R0
    R=np.array(ring,float);NOSE,TAIL,INS,R0=R[0,0],R[-1,0],ins,r0;k=np.sqrt(NOSE-R[:,0]);fa,fc,ft,fb,fe=[pchip(k,R[:,i]) for i in(1,2,3,4,5)]
def sec(z):
    t=np.sqrt(np.maximum(0,NOSE-np.asarray(z,float)));c=fc(t);return fa(t),c,ft(t)-c,c-fb(t)
def sq(z):return fe(np.sqrt(np.maximum(0,NOSE-np.asarray(z,float))))
sp=lambda v,p:np.sign(v)*np.abs(v)**p
def surf(z,th):
    a,c,u,d=sec(z);e=2/sq(z);k=np.cos(th);return np.stack([a*sp(np.sin(th),e),c+np.where(k>0,u,d)*sp(k,e),np.asarray(z,float)*np.ones_like(th)],-1)
def norm(z,th):
    e=2e-3;z=np.asarray(z,float);A=surf(np.minimum(z+e,NOSE-1e-4),th)-surf(z-e,th);B=surf(z,th+e)-surf(z,th-e);n=np.cross(A,B);n/=np.linalg.norm(n,axis=-1,keepdims=True)+1e-12
    s=surf(z,th);c=np.stack([s[...,0],s[...,1]-sec(z)[1],0*s[...,0]],-1);n*=np.where((n*c).sum(-1)<0,-1,1)[...,None];return n
def skin(z,v,ins=0.):
    th=np.asarray(v)/R0;p=surf(z,th);n=norm(z,th);return p-n*ins,n
def v_at(z,y,s):   # place on the skin at height y; the seam runs along the top, so v goes from 0 (top) by the left side (+) to 2 pi R0
    a,c,u,d=sec(z);y=np.asarray(y,float);k=np.clip(np.where(y>c,(y-c)/u,(y-c)/d),-1,1);t=np.arccos(sp(k,sq(z)/2));return (t if s>0 else 2*math.pi-t)*R0
def v_x(z,x):   # place on the underside at x
    a=sec(z)[0];q=np.arcsin(np.clip(sp(np.asarray(x,float)/a,sq(z)/2),-1,1));return (math.pi-q)*R0
def by_xy(x,y,z0,z1,s):   # the spot of the nose that is seen at (x,y) from the front
    lo,hi=z0,z1
    for _ in range(50):
        m=(lo+hi)/2;a,c,u,d=sec(m);e=sq(m);f=(x/max(a,1e-6))**e+(abs(y-c)/(u if y>c else d))**e
        if f<1:lo=m
        else:hi=m
    return lo,float(v_at(lo,y,s))
def width(z,y,ins=None):
    ins=INS if ins is None else ins;a,c,u,d=sec(z);e=sq(z);u,d=u-ins,d-ins;q=np.abs(y-c)/np.where(np.asarray(y)>c,u,d);return np.maximum(0,a-ins)*np.maximum(0,1-q**e)**(1/e)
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
def lines(z0,z1,dz):return np.linspace(z0,z1,max(2,int(round(abs(z1-z0)/dz))+1))
def shell(node,ins,zs,holes,parts,flip=False,nt=52):
    V=np.linspace(0,2*math.pi,nt+1)*R0;g=np.stack(np.meshgrid(zs,V,indexing='ij'),-1).reshape(-1,2);v,f=tri2d(g,holes);p,n=skin(v[:,0],v[:,1],ins);n=-n if flip else n;f=face(p,n,f);c=p[f].mean(1)
    for mat,test in parts:k=test(c);u,i=np.unique(f[k],return_inverse=True);add(node,mat,p[u],n[u],i.reshape(-1,3))
def cap(node,mat,z,out):
    rg=np.linspace(-math.pi,math.pi,25)[:-1];p=surf(np.full(24,z),rg);p=np.r_[p,[[0,sec(z)[1],z+out]]];n=np.tile([0,0,np.sign(out)],(25,1)).astype(float);i=np.arange(24);add(node,mat,p,n,face(p,n,np.c_[i,(i+1)%24,np.full(24,24)]))
def sheet(node,mat,y,z0,z1,up,lim=9.,dz=.6):
    zs=lines(z0,z1,dz);w=np.minimum(width(zs,y),lim);n=len(zs);p=np.r_[np.c_[w,np.full(n,y),zs],np.c_[-w,np.full(n,y),zs]];i=np.arange(n-1);t=np.r_[np.c_[i,i+1,i+n],np.c_[i+1,i+1+n,i+n]];nn=np.tile([0,up,0],(2*n,1)).astype(float);add(node,mat,p,nn,face(p,nn,t))
def wall(node,mat,z,nz,y0=-9.,y1=9.,hole=None):
    a,c,u,d=[float(x) for x in sec(z)];th=np.linspace(-math.pi,math.pi,61)[:-1];o=np.c_[(a-INS)*np.sin(th),c+np.where(np.cos(th)>0,u-INS,d-INS)*np.cos(th)]
    if y0>-9:w=float(width(z,y0));o=o[o[:,1]>y0+.01];o=o[np.argsort(np.arctan2(o[:,0],o[:,1]-y0))];o=np.r_[[[-w,y0]],o,[[w,y0]]]
    if y1<9:w=float(width(z,y1));o=o[o[:,1]<y1-.01];o=o[np.argsort(np.arctan2(o[:,0],y1-o[:,1]))];o=np.r_[[[-w,y1]],o,[[w,y1]]]
    v,f=tri2d(np.zeros((0,2)),[o]+([hole] if hole is not None else []),keep=o);p=np.c_[v,np.full(len(v),z)];n=np.tile([0,0,nz],(len(p),1)).astype(float);add(node,mat,p,n,face(p,n,f))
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
def box(node,mat,lo,hi,rot=None,at=None):
    lo,hi=np.array(lo,float),np.array(hi,float);P=[];T=[]
    for ax in range(3):
        for s in(0,1):
            o=len(P);q=[(0,0),(1,0),(1,1),(0,1)];a,b=(ax+1)%3,(ax+2)%3
            for u,v in q:
                w=np.zeros(3);w[ax]=(lo,hi)[s][ax];w[a]=(lo,hi)[u][a];w[b]=(lo,hi)[v][b];P.append(w)
            T+=[(o,o+1,o+2),(o,o+2,o+3)] if s else [(o,o+2,o+1),(o,o+3,o+2)]
    P=np.array(P)
    if rot is not None:P=(P-at)@rot.T+at
    flat(node,mat,P,np.array(T),10)
def tube(node,mat,prof,c=(0,0,0),axis='z',n=24,crease=40,sx=1.,sy=1.):   # turned shape: list of (along, radius)
    a=np.arange(n)*2*math.pi/n;P=[];T=[]
    for z,r in prof:
        q=np.c_[r*np.cos(a)*sx,r*np.sin(a)*sy,np.full(n,z)];P.append(q if axis=='z' else q[:,[2,0,1]] if axis=='x' else q[:,[1,2,0]])
    P=np.concatenate(P)
    for k in range(len(prof)-1):i=np.arange(n);j=(i+1)%n;T+=[np.c_[i+k*n,j+k*n,i+(k+1)*n],np.c_[j+k*n,j+(k+1)*n,i+(k+1)*n]]
    T=np.concatenate(T);f=P[T];vol=np.einsum('ij,ij->i',f[:,0],np.cross(f[:,1],f[:,2])).sum()
    if vol<0:T=T[:,::-1]
    flat(node,mat,P+np.array(c,float),T,crease)
def wheel(node,c,r,w):
    tube(node,'Rubber',[(-w/2,r*.62),(-w/2,r*.9),(-w*.3,r),(w*.3,r),(w/2,r*.9),(w/2,r*.62)],c,'x',20);tube(node,'Metal',[(-w*.42,.02),(-w*.42,r*.62),(w*.42,r*.62),(w*.42,.02)],c,'x',14)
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
def ball(node,mat,c,r):
    a=[];n=10
    for i in range(7):
        for j in range(n):t,q=math.pi*i/6,2*math.pi*j/n;a.append((math.sin(t)*math.cos(q),math.cos(t),math.sin(t)*math.sin(q)))
    a=np.array(a);T=[]
    for i in range(6):
        for j in range(n):o=i*n+j;k=i*n+(j+1)%n;T+=[(o,k,o+n),(k,k+n,o+n)]
    p=a*np.array(r)+c;add(node,mat,p,a,face(p,a,np.array(T)))
def blades(node,n,R,hub,chord,twist,sweep,mat='Prop_Black',tip='Prop_Tip_Yellow',tipat=.93,hand=1,plane='z',thick=.09,cone=0.):
    """propeller or rotor blades round the local z axis (y for a rotor head). chord, twist (deg) and sweep are functions of r/R; hand mirrors them"""
    for b in range(n):
        th=2*math.pi*b/n
        for m,r0,r1,k in((mat,hub,tipat*R,7),(tip,tipat*R,R,2)):
            secs=[]
            for r in np.linspace(r0,r1,k):
                q=r/R;c=chord(q);tw=math.radians(twist(q));x=np.array([-.5,-.2,.15,.5,.15,-.2])*c;y=np.array([0,.6,.5,0,-.5,-.6])*c*thick
                along=(x*math.cos(tw)-y*math.sin(tw)+sweep(q))*hand;ax=x*math.sin(tw)+y*math.cos(tw)+cone*r
                p=np.c_[along,np.full(6,r),ax];co,si=math.cos(th),math.sin(th);secs.append(np.c_[p[:,0]*co-p[:,1]*si,p[:,0]*si+p[:,1]*co,p[:,2]])
            loft(node,m,secs,crease=50)
class Donor:   # parts and door movements of a plane that is already in the fleet
    def __init__(s,path):
        s.J,s.B=load(path);s.N={n['name']:n for n in s.J['nodes']};s.A={a['name']:a for a in s.J['animations']}
    def acc(s,i):
        a=s.J['accessors'][i];v=s.J['bufferViews'][a['bufferView']];n={'SCALAR':1,'VEC3':3,'VEC4':4,'VEC2':2}[a['type']];o=v.get('byteOffset',0)+a.get('byteOffset',0);d=np.dtype({5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}[a['componentType']]);st=v.get('byteStride',0) or d.itemsize*n
        return np.lib.stride_tricks.as_strided(np.frombuffer(s.B,d,(st*(a['count']-1)+d.itemsize*n)//d.itemsize,o),(a['count'],n),(st,d.itemsize)).copy()
    def prims(s,name):
        for p in s.J['meshes'][s.N[name]['mesh']]['primitives']:yield s.J['materials'][p['material']]['name'],s.acc(p['attributes']['POSITION']).astype(float),s.acc(p['attributes']['NORMAL']).astype(float),s.acc(p['indices']).reshape(-1,3).astype(int)
    def curve(s,an,node,path):
        a=s.A[an]
        for c in a['channels']:
            if s.J['nodes'][c['target']['node']]['name']==node and c['target']['path']==path:q=a['samplers'][c['sampler']];return s.acc(q['input']).ravel(),s.acc(q['output'])
def turn(axis,deg,t,close=False,n=9):   # an eased turn about one axis
    k=np.linspace(0,1,n);e=k*k*(3-2*k);e=e[::-1] if close else e;a=np.radians(deg)*e/2;v=np.zeros((n,4));v[:,'xyz'.index(axis)]=np.sin(a);v[:,3]=np.cos(a);return k*t,v
def spin(axis,sign=1,t=1.):
    a=np.linspace(0,2*math.pi,9)/2*sign;v=np.zeros((9,4));v[:,'xyz'.index(axis)]=np.sin(a);v[:,3]=np.cos(a);return np.linspace(0,t,9),v
def write(path,root,extras,mats,anims,parent={}):
    """anims: {name: [(node, path, times, values)]}; nodes in PIV get a <name>_Pivot parent; parent: {node: parent node}"""
    mi={m['name']:i for i,m in enumerate(mats)};used=set(m for l in MESH.values() for m,*_ in l);mats=[m for m in mats if m['name'] in used];mi={m['name']:i for i,m in enumerate(mats)}
    G=dict(asset=dict(version='2.0',generator='Lyzal Air aircraft builder (Blender)'),scene=0,scenes=[dict(nodes=[0])],extensionsUsed=['KHR_materials_emissive_strength'],materials=mats,meshes=[],nodes=[dict(name=root,children=[],extras=extras)],accessors=[],bufferViews=[],animations=[]);BIN=bytearray();idx={};top={}
    def buf(a,typ,ct,target=None,mm=False):
        while len(BIN)%4:BIN.append(0)
        v=dict(buffer=0,byteOffset=len(BIN),byteLength=a.nbytes)
        if target:v['target']=target
        BIN.extend(a.tobytes());G['bufferViews'].append(v);d=dict(bufferView=len(G['bufferViews'])-1,componentType=ct,count=len(a),type=typ)
        if mm:d['min']=np.atleast_1d(a.min(0)).tolist();d['max']=np.atleast_1d(a.max(0)).tolist()
        G['accessors'].append(d);return len(G['accessors'])-1
    for name in sorted(MESH):
        by={}
        for m,p,n,t in MESH[name]:by.setdefault(m,[]).append((p,n,t))
        pr=[]
        for m,l in by.items():
            o=0;T=[]
            for p,n,t in l:T.append(t+o);o+=len(p)
            p=np.concatenate([x[0] for x in l]).astype('<f4');n=np.concatenate([x[1] for x in l]);n=(n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-9)).astype('<f4');pr.append(dict(attributes=dict(POSITION=buf(p,'VEC3',5126,34962,True),NORMAL=buf(n,'VEC3',5126,34962)),indices=buf(np.concatenate(T).astype('<u4').ravel(),'SCALAR',5125,34963),material=mi[m]))
        G['meshes'].append(dict(name=name,primitives=pr));G['nodes'].append(dict(name=name,mesh=len(G['meshes'])-1));idx[name]=top[name]=len(G['nodes'])-1
        if name in PIV:
            o,q=PIV[name];d=dict(name=name+'_Pivot',translation=[float(x) for x in o],children=[idx[name]])
            if q:d['rotation']=[float(x) for x in q]
            G['nodes'].append(d);top[name]=len(G['nodes'])-1
    for name in sorted(MESH):G['nodes'][idx[parent[name]] if name in parent else 0].setdefault('children',[]).append(top[name])
    for name,ch in anims.items():
        a=dict(name=name,channels=[],samplers=[])
        for node,pth,t,v in ch:
            a['samplers'].append(dict(input=buf(t.astype('<f4'),'SCALAR',5126,None,True),output=buf(v.astype('<f4'),'VEC4' if pth=='rotation' else 'VEC3',5126),interpolation='LINEAR'));a['channels'].append(dict(sampler=len(a['samplers'])-1,target=dict(node=idx[node],path=pth)))
        G['animations'].append(a)
    while len(BIN)%4:BIN.append(0)
    G['buffers']=[dict(byteLength=len(BIN))];js=json.dumps(G,separators=(',',':')).encode();js+=b' '*(-len(js)%4)
    open(path,'wb').write(struct.pack('<III',0x46546C67,2,12+8+len(js)+8+len(BIN))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(BIN),0x4E4942)+BIN)
    print('tris',sum(len(m[3]) for l in MESH.values() for m in l),{k:sum(len(m[3]) for m in l) for k,l in MESH.items() if sum(len(m[3]) for m in l)>1500})
