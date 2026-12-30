"""reads the Kandu airframe (assets/plane) into arrays: nose +Z, up +Y, left +X"""
import json,numpy as np
from PIL import Image
import os;R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','')
def packed(path):
    n,at,ln,_=json.load(open(R+'packs.json'))[path];a=np.array(Image.open(R+f'p/{n}.png'));return a.reshape(-1).tobytes()[at:at+ln]
D=json.load(open(R+'assets/plane/plane.json'))
def read(lod):
    B=packed('assets/plane/plane.bin');out=[]
    for m in D['mesh']:
        if m['lod']!=lod:continue
        r=np.frombuffer(B,np.uint8,m['nv']*24,m['v']).reshape(-1,24);p=r[:,:6].copy().view('<i2')*D['scale']/32767;n=r[:,8:11].copy().view('i1')/127.;uv=r[:,12:16].copy().view('<u2')/65535.;c=r[:,16:19].astype(int);b=r[:,19]
        t=np.frombuffer(B,'<u4' if m['wide'] else '<u2',m['ni'],m['i']).reshape(-1,3).astype(int)
        for i,bn in enumerate(D['bones']):
            k=t[b[t[:,0]]==i]
            if len(k):u,j=np.unique(k,return_inverse=True);out.append(dict(mat=m['mat'],bone=bn,p=p[u]*[-1,1,-1],n=n[u]*[-1,1,-1],uv=uv[u],c=c[u],t=j.reshape(-1,3)))
    return out

# ---------------------------------------------------------------- the shape of a real DHC-6 seaplane
# The original's fin was rounded, its floats ran out into points and stood on crossed struts. Measured against pictures of the real aircraft:
# a tall swept fin with straight edges, two small fins on the tailplane, deeper slab floats with a blunt stern and a rubber bow, pairs of upright struts.
TOP,BOT=3.85,.14
RUD=dict(top=-9.17,bot=-8.50);HINGE=-8.96
def rudder():
    """pivot (nose +Z) and lean of the rudder"""
    f=lambda y:RUD['bot']+(RUD['top']-RUD['bot'])*(y-BOT)/(TOP-BOT)
    import math;return np.array([0,1.0,f(1.0)]),math.atan((RUD['top']-RUD['bot'])/(TOP-BOT)),f
LE=[(1.0,-6.0),(1.05,-6.25),(1.2,-6.53),(1.6,-7.08),(2,-7.3),(2.4,-7.58),(3,-7.85),(3.4,-8.03),(3.58,-8.26)]      # front edge as it was
NEW=[(1.0,-6.0),(1.12,-6.28),(1.3,-6.52),(3.62,-8.12),(3.78,-8.27),(3.85,-8.42)]                                     # and as it is on the real one
def fin(p,every=False):
    p=p.copy();x,y,z=p.T;hn=rudder()[2]
    y2=np.where(y>1,1+(y-1)*(TOP-1)/(3.58-1),y);h=hn(y2)
    le=np.interp(y,*zip(*LE));l2=np.interp(y2,*zip(*NEW))
    aft=z<=HINGE+.02;tn=-9.22-.62*(y2-BOT)/(TOP-BOT)
    k=(tn-h)/(np.where(y<9,-9.845,0)-HINGE);za=h+(z-HINGE)*k
    zf=np.where(z<le,h+(z-HINGE)/(le-HINGE)*(l2-h),z+(l2-le)*np.clip(1-(z-le)/.9,0,1))
    m=(z<-5.1)&((np.abs(x)<.24)|(y<1.05));w=np.where(every,True,m);p[:,2]=np.where(w,np.where(aft,za,zf),z);p[:,1]=np.where(w,y2,y);return p
FX=1.95;WID=[(-4.7,.11),(-4.6,.11),(-4.21,.19),(-3.43,.31),(-2.65,.40),(-1.88,.46),(-.7,.51),(2.2,.51),(2.79,.50),(3.34,.48),(3.84,.45),(4.28,.39),(4.77,.28),(5.2,.10)]
NWD=[(-4.7,.36),(-4.21,.40),(-3.43,.44),(-2.65,.48),(-1.88,.52),(-.7,.55),(2.79,.55),(3.84,.51),(4.77,.40),(5.2,.30)]
def fz(z):return -5.45+(z+4.65)*(4.92+5.45)/(5.27+4.65)
def floats(p,flat=False):
    p=p.copy();s=np.where(p[:,0]>0,1,-1);z=p[:,2];r=np.interp(z,*zip(*NWD))/np.interp(z,*zip(*WID))
    if flat:r=r*0+1
    p[:,0]=s*(FX+(p[:,0]*s-FX)*r);p[:,1]=-3.07+(p[:,1]+3.07)*1.18;p[:,2]=fz(z);return p
def comps(q):
    from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components
    w=np.unique(q['p'].round(3),axis=0,return_inverse=True)[1].ravel();a=w[q['t']];n=w.max()+1
    l=connected_components(coo_matrix((np.ones(len(a)*2),(np.r_[a[:,0],a[:,1]],np.r_[a[:,1],a[:,2]])),shape=(n,n)),directed=False)[1][a[:,0]]
    return [q['t'][l==k] for k in np.unique(l)]
def join(q,parts):
    """adds (p,n,uv,c,t) to q"""
    for p,n,uv,c,t in parts:
        o=len(q['p']);q['t']=np.r_[q['t'],np.asarray(t)+o]
        q['p']=np.r_[q['p'],p];q['n']=np.r_[q['n'],n];q['uv']=np.r_[q['uv'],np.broadcast_to(uv,(len(p),2))];q['c']=np.r_[q['c'],np.broadcast_to(c,(len(p),3)).astype(int)]
def hard(p,t):
    p=np.asarray(p,float);v=p[np.asarray(t)].reshape(-1,3);f=v.reshape(-1,3,3);n=np.cross(f[:,1]-f[:,0],f[:,2]-f[:,0]);n/=np.linalg.norm(n,axis=1)[:,None]+1e-12;return v,np.repeat(n,3,0),np.arange(len(v)).reshape(-1,3)
def tube(a,b,r,s=8,flat=1.):
    """a strut from a to b, drop shaped: deeper along the flight when flat>1"""
    a,b=np.array(a,float),np.array(b,float);d=(b-a)/np.linalg.norm(b-a);u=np.array([0,0,1.])-d*d[2];u/=np.linalg.norm(u);v=np.cross(d,u)
    g=np.linspace(0,2*np.pi,s,endpoint=False);n=np.cos(g)[:,None]*u+np.sin(g)[:,None]*v;o=np.cos(g)[:,None]*u*r*flat+np.sin(g)[:,None]*v*r
    p=np.r_[a+o,b+o];t=[]
    for i in range(s):j=(i+1)%s;t+=[[i,j,s+j],[i,s+j,s+i]]
    f=p[t[0]];
    if np.dot(np.cross(f[1]-f[0],f[2]-f[0]),n[0]+n[1])<0:t=[x[::-1] for x in t]
    return p,np.r_[n,n],np.array(t)
def slab(a,th,axis=0,bev=.35):
    """a thin plate from an outline (points in the two other axes), with soft edges"""
    a=np.array(a,float);c=a.mean(0);inn=c+(a-c)*.86;n=len(a);w=[i for i in range(3) if i!=axis]
    P=np.zeros((n*3+2,3));P[:n][:,w]=a;
    for k,s in((1,1),(2,-1)):P[n*k:n*k+n,axis]=s*th;P[n*k:n*k+n][:,w]=inn
    P[-2,axis],P[-1,axis]=th,-th;P[-2:][:,w]=c
    P[n:2*n][:,w]=inn;q=[]
    for i in range(3):pass
    for i in range(n):
        j=(i+1)%n;q+=[[i,j,n+j],[i,n+j,n+i],[n+i,n+j,3*n],[j,i,2*n+i],[j,2*n+i,2*n+j],[2*n+j,2*n+i,3*n+1]]
    P2=P.copy()
    for k in(n,2*n):
        for m_,wi in enumerate(w):P2[k:k+n,wi]=inn[:,m_]
    for m_,wi in enumerate(w):P2[-2:,wi]=c[m_]
    for m_,wi in enumerate(w):P2[:n,wi]=a[:,m_]
    v,nn,t=hard(P2,q)
    if np.dot(nn[6],np.eye(3)[axis])<0:t=t[:,::-1];nn=-nn
    return v,nn,t
WHITE,PALE,INK=(233,235,234),(214,218,220),(27,28,29)
def finlets():
    """the two small fins of the tailplane"""
    out=[]
    for s in(1,-1):
        v,n,t=slab([(.92,-8.74),(1.0,-8.36),(1.98,-8.62),(2.02,-9.05),(1.4,-9.24),(.94,-9.16)],.028);v=v+[s*2.05,0,0];out.append((v,n,t))
    return out
def frame():
    """what carries the floats"""
    out=[];deck=-1.86
    for s in(1,-1):
        for z,k in((3.45,.70),(2.72,.80),(-2.10,.80),(-2.88,.72)):       # two uprights in front and two behind, from the belly out to the inner half of the deck
            y=-.86 if z>0 else -.93
            out.append(tube((s*k,y,z),(s*(FX-.16),deck,z+(.02 if z>0 else -.02)),.036,8,1.9))
        for a,b in((3.45,2.72),(-2.10,-2.88)):
            for f in(.45,.78):
                x=lambda z,k:(s*(k+(FX-.16-k)*f),(-.86 if z>0 else -.93)*(1-f)+deck*f,z)
                out.append(tube(x(a,.70 if a>0 else .80),x(b,.80 if b>0 else .72),.018,6))
        v,n,t=slab([(-1.00,-.36),(-1.00,.10),(deck,.62),(deck,-.86)],.07);sh=(FX-.22-.84)/(deck+1.0);v=v.copy();v[:,0]+=s*(.84+(v[:,1]+1.0)*sh);out.append((v,n,t))      # the broad leg under the wing strut
        out.append(tube((s*.35,-1.02,.9),(s*(FX-.25),deck,2.55),.024,6));out.append(tube((s*.35,-1.02,-.9),(s*(FX-.25),deck,-1.95),.024,6))
    for z in(2.6,-.42,):out.append(tube((-FX+.2,deck-.10,z),(FX-.2,deck-.10,z),.05,8,1.5))
    return out
# ---------------------------------------------------------------- the windscreen
# Two broad panes from post to post with a slim bar between them, a slanted quarter light right behind, and the black panel before the pilots as wide as the glass.
GAP=.075
def soft(o,r,k=4,st=.05):
    """an outline with rounded corners and close points"""
    o=np.array(o,float);out=[];rr=r if hasattr(r,'__len__') else [r]*len(o)
    for i in range(len(o)):
        a,b,c=o[i-1],o[i],o[(i+1)%len(o)];r_=min(rr[i],.45*np.linalg.norm(a-b),.45*np.linalg.norm(c-b));p,q=b+(a-b)/np.linalg.norm(a-b)*r_,b+(c-b)/np.linalg.norm(c-b)*r_
        for u in np.linspace(0,1,k) if r_>1e-4 else [0]:out.append((1-u)**2*p+2*u*(1-u)*b+u*u*q)
    f=[]
    for a,b in zip(out,out[1:]+out[:1]):
        n=max(1,int(np.linalg.norm(b-a)/st));f+=[a+(b-a)*i/n for i in range(n)]
    return np.array(f)
_H={};DEBUG=False
def texture(name):
    import io
    if name not in _H:_H[name]=np.array(Image.open(io.BytesIO(packed('assets/plane/'+name))).convert('RGBA'))
    return _H[name]
def swatches():
    """a clean white spot and a dark one of the picture, both without a band of colour over them"""
    a,l=texture('a_col1.webp')[:,:,:3].astype(int),texture('livery1.webp')[:,:,:3].astype(int);from scipy.ndimage import uniform_filter as uf
    bad=uf((l.max(2)>6).astype(float),15);lo=uf(a.min(2).astype(float),15);sd=uf((a.astype(float).std(2)+abs(a.mean(2)-uf(a.mean(2),15))),15);h=a.shape[0];w=[]
    for s in(np.where((bad<1e-6)&(lo>238),sd,1e9),np.where((bad<1e-6)&(uf(a.max(2).astype(float),15)<60),sd,1e9)):
        s[:9]=s[-9:]=1e9;s[:,:9]=s[:,-9:]=1e9;y,x=np.unravel_index(s.argmin(),s.shape);assert s[y,x]<1e8;w.append(((x+.5)/h,1-(y+.5)/h))
    return w
# The real body is 1.96 m wide, the original 1.74, and its nose runs higher: that is why the glass of the real one is low and broad.
def sm(a,b,x):x=np.clip((x-a)/(b-a),0,1);return x*x*(3-2*x)
def profile():
    """the line of the top along the middle, as it was"""
    if 'top' not in _H:
        q=[q for q in read(0) if q['mat'] in('skA','gls') and q['bone']=='body'];z=np.arange(2.3,5.951,.05);y=[]
        T=np.concatenate([a['p'][a['t']] for a in q]);T=T[(T[:,:,2].max(1)>2.2)&(np.abs(T[:,:,0]).max(1)<1.05)]
        for k in z:
            f=T[(T[:,:,2].min(1)<=k)&(T[:,:,2].max(1)>=k)];b=-9
            for i,j in((0,1),(1,2),(2,0)):
                a,c=f[:,i],f[:,j];d=c[:,2]-a[:,2];m=abs(d)>1e-9;u=(k-a[m,2])/d[m];g=(u>=0)&(u<=1);b=max([b]+(a[m,1]+(c[m,1]-a[m,1])*u)[g].tolist())
            y.append(b)
        _H['top']=(z,np.array(y))
    return _H['top']
NEWTOP=[(2.3,None),(2.62,None),(2.85,.905),(2.98,.835),(3.62,.435),(3.74,.395),(4.0,.345),(4.4,.245),(4.8,.115),(5.2,-.045),(5.5,-.19),(5.7,-.315),(5.85,None),(5.95,None)]
# half width of the real body along the nose, and how square its upper half is
HALF=[(2.0,.98),(2.9,.98),(3.2,.965),(3.5,.93),(3.65,.905),(4.0,.84),(4.4,.755),(4.8,.64),(5.2,.49),(5.5,.35)]
SQ=[(2.3,3.2),(2.8,4.0),(3.3,4.0),(3.7,3.0),(4.4,2.3),(6,2.1)]
def lift(p):
    p=p.copy();a=np.abs(p[:,0]);y,z=p[:,1],p[:,2];zs,o=profile();n=np.interp(zs,*zip(*[(u,np.interp(u,zs,o) if v is None else v) for u,v in NEWTOP]));old,new=np.interp(z,zs,o),np.interp(z,zs,n);b=-.55
    f=(new-b)/np.maximum(old-b,.02);m=(z>2.3)&(z<5.9)&(y>b)&(a<1.3);p[:,1]=np.where(m,b+(y-b)*(1+(f-1)*np.clip((5.9-z)/.2,0,1)),y);return p
def girth():
    """half width of the lifted original and the wanted one, over length and height"""
    if 'girth' not in _H:
        from scipy.ndimage import gaussian_filter1d as gf
        T=np.concatenate([a['p'][a['t']] for a in read(0) if a['mat'] in('skA','gls') and a['bone']=='body']);T=T[(T[:,:,2].max(1)>1.8)&(np.abs(T[:,:,0]).max(1)<1.05)];T=lift(T.reshape(-1,3)).reshape(-1,3,3)
        Z=np.arange(1.9,5.9,.05);Y=np.linspace(0,1,41);O=np.zeros((len(Z),len(Y)*2));G=O.copy();zs,o=profile()
        for i,z in enumerate(Z):
            f=T[(T[:,:,2].min(1)<=z)&(T[:,:,2].max(1)>=z)];e=[]
            for u,v in((0,1),(1,2),(2,0)):
                a,c=f[:,u],f[:,v];d=c[:,2]-a[:,2];m=abs(d)>1e-9;k=(z-a[m,2])/d[m];g=(k>=0)&(k<=1);e.append((a[m]+(c[m]-a[m])*k[:,None])[g])
            e=np.concatenate(e);t,b=e[:,1].max(),e[:,1].min();c=min(0,b+(t-b)*.55)                          # section: top, bottom, widest line
            for q,(y0,y1) in enumerate(((c,b),(c,t))):
                h=y0+(y1-y0)*Y;w=[]
                for y in h:
                    m=np.abs(e[:,1]-y)<max(.02,(t-b)*.03);w.append(np.abs(e[m,0]).max() if m.any() else np.nan)
                w=np.array(w);w=np.interp(Y,Y[~np.isnan(w)],w[~np.isnan(w)]);w=np.minimum.accumulate(w);O[i,q*41:q*41+41]=w
                A=np.interp(z,*zip(*HALF)) if z<5.5 else w[0]*(1+(.35/max(O[int((5.5-1.9)/.05),q*41],.01)-1)*np.clip((5.9-z)/.4,0,1));n=np.interp(z,*zip(*SQ))
                G[i,q*41:q*41+41]=w/w[0]*A if q==0 else np.maximum(A*(1-Y**n)**(1/n),w/w[0]*A if z>4.4 else 0)
            O[i,-1]=max(O[i,-1],.0)
        k=sm(2.0,2.75,Z)[:,None];G=(O*1.126)*(1-k)+G*k;_H['girth']=(Z,Y,O,G,T)
        TB=np.zeros((len(Z),3))
        for i,z in enumerate(Z):
            f=T[(T[:,:,2].min(1)<=z)&(T[:,:,2].max(1)>=z)].reshape(-1,3);m=np.abs(f[:,2]-z)<.12;t=np.interp(z,zs,np.interp(zs,*zip(*[(u,np.interp(u,zs,o) if v is None else v) for u,v in NEWTOP])));b=f[m,1].min() if m.any() else f[:,1].min();TB[i]=t,b,min(0,b+(t-b)*.55)
        for c in(0,1,2):TB[:,c]=gf(TB[:,c],1.2)
        from scipy.interpolate import RegularGridInterpolator as RG
        R=np.where(O>.03,G/np.maximum(O,.03),1);R=gf(R,1,axis=0);_H['R']=(TB,[RG((Z,Y),R[:,q*41:q*41+41],bounds_error=False,fill_value=None) for q in(0,1)],[RG((Z,Y),O[:,q*41:q*41+41],bounds_error=False,fill_value=None) for q in(0,1)])
    return _H['girth']
def body(p):
    """widens the body, squares its shoulders and lifts its nose; wings, engines, floats and tail stay"""
    p=lift(p);x,y,z=p.T;a=np.abs(x);s=np.sign(x);Z=girth()[0];TB,R,O=_H['R']
    zz=np.clip(z,Z[0],Z[-1]);t,b,c=[np.interp(zz,Z,TB[:,i]) for i in(0,1,2)];u=y>c;h=np.clip(np.where(u,(y-c)/(t-c),(c-y)/(c-b)),0,1);q=np.c_[zz,h];f=np.where(u,R[1](q),R[0](q));w=np.where(u,O[1](q),O[0](q));f=np.clip(f,.8,2.4)
    f=1+(f-1)*np.clip((5.95-z)/.1,0,1)
    k=np.minimum(a,np.maximum(w,.03))*(f-1)*(1-sm(1.15,2.05,a))*sm(-1.5,-1.0,y)*sm(-7.2,-3.6,z)*(1-sm(1.0,1.3,y))
    p[:,0]=x+s*k;return p
def section(z):
    """the wanted section at z: top, bottom, height of the widest line, half width, squareness above and below"""
    if 'sec' not in _H:
        from scipy.ndimage import gaussian_filter1d as gf
        Q=[q for q in read(0) if q['mat']=='skA' and q['bone']=='body'][0];P=Q['p'];P=P[np.abs(P[:,0])<1];Z=np.r_[np.arange(1.6,5.8,.05),np.linspace(5.8,5.95,16)];zs,o=profile()
        nt=lambda z:np.interp(z,*zip(*[(u,np.interp(u,zs,o) if v is None else v) for u,v in NEWTOP]))
        t=nt(np.clip(Z,2.3,6));T=gf(t,1.0);T[-3:]=t[-3:];b=np.array([np.interp(z,*(lambda k:(k[:,0],k[:,1]))(BELLY)) for z in Z]);A=gf(np.interp(Z,*zip(*HALF)),1.2)
        nu=gf(np.interp(Z,*zip(*SQ)),2);TIP=-.34
        egg=lambda z0,p,e:(1-(1-np.clip((5.95-Z)/(5.95-z0),0,1))**p)**e                                     # the nose: a blunt egg
        A=np.where(Z>3.7,np.interp(3.7,Z,A)*egg(3.7,1.45,.56),A);T=np.where(Z>4.0,TIP+(np.interp(4.0,Z,T)-TIP)*egg(4.0,1.7,.5),T);b=np.where(Z>4.0,TIP+(np.interp(4.0,Z,b)-TIP)*egg(4.0,1.7,.5),b);k=Z<5.5
        A,T,b=[np.where(k,gf(v,1.6),v) for v in(A,T,b)];_H['sec']=(Z,T,b,A,nu)
    Z,T,b,A,nu=_H['sec'];g=lambda v:np.interp(z,Z,v);t,b_,a=g(T),g(b),g(A);return t,b_,np.minimum(0,b_+(t-b_)*.52),np.maximum(a,2e-3),g(nu)
BELLY=np.array([(1.6,-1.06),(2.4,-1.05),(3.0,-1.03),(3.6,-.99),(4.2,-.93),(4.8,-.84),(5.2,-.75),(5.5,-.655),(5.95,-.5)])
def onto(p):
    """points of the skin in front, moved along rays from the middle of their section onto the wanted one"""
    w=body(p);l=lift(p);z=p[:,2];k=sm(2.15,2.75,z)*(np.abs(p[:,0])<1.05);t,b,c,a,n=section(z);x,y=l[:,0],l[:,1]
    if 'mid' not in _H:                                                    # middle height of the original nose
        q=[q for q in read(0) if q['mat']=='skA' and q['bone']=='body'][0];T=q['p'][q['t']];T=T[T[:,:,2].max(1)>4];M=[]
        for u in np.r_[np.arange(4.2,5.9,.05),5.92,5.94]:
            f=T[(T[:,:,2].min(1)<=u)&(T[:,:,2].max(1)>=u)];e=[]
            for i,j in((0,1),(1,2),(2,0)):
                A,B=f[:,i],f[:,j];d=B[:,2]-A[:,2];m=abs(d)>1e-9;w_=(u-A[m,2])/d[m];g=(w_>=0)&(w_<=1);e.append((A[m,1]+(B[m,1]-A[m,1])*w_)[g])
            e=np.concatenate(e)
            if len(e):M.append((u,(e.max()+e.min())/2))
        _H['mid']=np.array(M+[(5.95,M[-1][1])])
    k2=sm(4.4,5.1,z);y=y*(1-k2)+k2*(p[:,1]-np.interp(z,*_H['mid'].T)+c)
    up=y>=c;H=np.maximum(np.where(up,t-c,c-b),2e-3);e=np.where(up,n,np.interp(z,[2.9,4.2],[4.0,2.4]));dx,dy=np.abs(x)/a,np.abs(y-c)/H;q=(dx**e+dy**e)**(1/e);q=np.maximum(q,1e-6);X=np.c_[x/q,c+(y-c)/q,z];return w+(X-w)*k[:,None]
def bendskin(p,n):
    """skin through onto(), with the normals of the new shape"""
    P=onto(p);h=2e-3;u=np.cross(n,[0,0,1.]);bad=np.linalg.norm(u,axis=1)<.05;u[bad]=[1,0,0];u/=np.linalg.norm(u,axis=1)[:,None];v=np.cross(n,u);a=onto(p+u*h)-onto(p-u*h);b=onto(p+v*h)-onto(p-v*h);m=np.cross(a,b);m/=np.linalg.norm(m,axis=1)[:,None]+1e-15;m*=np.sign((m*n).sum(1))[:,None];return P,m
def bend(p,n):
    """points and normals through body()"""
    h=1e-3;J=np.stack([(body(p+np.eye(3)[i]*h)-body(p-np.eye(3)[i]*h))/(2*h) for i in range(3)],2);m=np.einsum('nij,nj->ni',np.linalg.inv(J).transpose(0,2,1),n);return body(p),m/(np.linalg.norm(m,axis=1)[:,None]+1e-12)
def head():
    """skin with the new openings, the panes, the black panel: once, from the finest shape"""
    if 'head' in _H:return _H['head']
    import sys;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
    from artkit import split;from objkit import loops;from scipy.spatial import cKDTree
    Q=read(0);q=next(q for q in Q if q['mat']=='skA' and q['bone']=='body');g=next(q for q in Q if q['mat']=='gls');W,K_=swatches()
    p,n,uv,t=q['p'],q['n']/np.linalg.norm(q['n'],axis=1)[:,None],q['uv'],q['t'];rims=[l for l in loops([dict(p=p,t=t)]) if 2.6<l[:,2].min() and l[:,2].max()<4.2 and l[:,1].min()>-.2 and len(l)>9]
    from objkit import rims as edges;U,E=edges([dict(p=p,t=t)]);key={tuple(x):i for i,x in enumerate((U*1e3).round().astype(int).tolist())};NB={}
    for x,y in E:NB.setdefault(x,[]).append(y);NB.setdefault(y,[]).append(x)
    def walk(l):
        i=o=key[tuple((l[0]*1e3).round().astype(int).tolist())];r=[o];k=NB[o][0]
        while k!=o:r.append(k);i,k=k,[x for x in NB[k] if x!=i][0]
        assert len(r)==len(l),(len(r),len(l));return p0[kt.query(U[r])[1]]
    p0=p
    from mathutils import Vector;from mathutils.geometry import delaunay_2d_cdt as cdt;kt=cKDTree(p)
    for l in rims:                                                         # close the old openings, with the bow of the glass that was in them
        c=l.mean(0);i=np.unique(min(comps(g),key=lambda k:np.linalg.norm(g['p'][np.unique(k)].mean(0)-c)));m=g['n'][i]/np.linalg.norm(g['n'][i],axis=1)[:,None];v=g['p'][i]+m*.008;M=m.mean(0);M/=np.linalg.norm(M);a=np.cross(M,[0,1.,0]);a/=np.linalg.norm(a);b=np.cross(a,M)
        l=walk(l);far=cKDTree(l).query(v)[0]>.02;far&=np.isin(np.arange(len(v)),np.unique(v.round(3),axis=0,return_index=True)[1]);P=np.r_[l,v[far]];N=np.r_[n[kt.query(l)[1]],m[far]];nl=len(l)
        _,_,F,ov,*_=cdt([Vector((x@a,x@b)) for x in P-c],[],[list(range(nl))],1,1e-7);assert all(len(o) for o in ov) and set(range(nl))<={x for o in ov for x in o},(len(ov),len(P),nl);F=np.array([[ov[k][0] for k in f] for f in F]);e=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]);bad=e@M<0;F[bad]=F[bad][:,::-1]
        t=np.r_[t,F+len(p)];p=np.r_[p,P];n=np.r_[n,N];uv=np.r_[uv,np.tile(W,(len(P),1))]
    a=texture('a_col1.webp')[:,:,:3].mean(2);h=a.shape[0];B=np.array([[i,j,8-i-j] for i in range(9) for j in range(9-i)])/8.                 # old frames and the old black panel are painted over
    c=p[t].mean(1);z=(c[:,2]>2.5)&(c[:,1]>np.where(c[:,2]>4.1,-.45,-.16))&(abs(c[:,0])<.9);s=np.einsum('bk,tkc->tbc',B,uv[t[z]]);dark=(a[np.clip(((1-s[...,1])*h).astype(int),0,h-1),np.clip((s[...,0]*h).astype(int),0,h-1)]<175).any(1)
    d=t[z][dark];k=np.arange(d.size).reshape(-1,3)+len(p);t=np.r_[t[~z],t[z][~dark],k];p=np.r_[p,p[d.ravel()]];n=np.r_[n,n[d.ravel()]];uv=np.r_[uv,np.tile(W,(d.size,1))]
    p,n=bendskin(p,n)
    if DEBUG:print('open edges',[(len(l),l.mean(0).round(2).tolist()) for l in loops([dict(p=p,t=t)]) if l[:,2].min()>2.5])
    def cutout(p,n,uv,t,ax,holes,ok):
        f=p[t];e=np.cross(f[:,1]-f[:,0],f[:,2]-f[:,0]);e/=np.linalg.norm(e,axis=1)[:,None]+1e-12;e*=np.sign((e*n[t].mean(1)).sum(1))[:,None];ex=[*uv]
        P,N,T,got=split(p,n,t,ok(f.mean(1),e),holes,co=p[:,ax],ex=ex);return P,N,np.array(ex),T,got
    LO,HI,UP=.285,.715,.145
    # the windscreen, seen from the front: its outer edge runs along the quarter light
    x0,x1=.878,.775;ys=np.linspace(LO,HI,9);w=[(x0+(x1-x0)*((y-LO)/(HI-LO))**1.6,y) for y in ys]
    low=[(x,LO+UP*(1-(x/x0)**2)) for x in np.linspace(.017,x0,8)];top=[(x,HI+.075*(1-(x/x1)**2)) for x in np.linspace(x1,.017,7)]
    F=p[t];F=F[(F[:,:,2].min(1)>2.6)&(F[:,:,2].max(1)<4.4)]
    def depth(x,y):
        a,b,c=F[:,0],F[:,1],F[:,2];d=(b[:,0]-a[:,0])*(c[:,1]-a[:,1])-(c[:,0]-a[:,0])*(b[:,1]-a[:,1]);d=np.where(abs(d)<1e-12,1e-12,d);u=((x-a[:,0])*(c[:,1]-a[:,1])-(c[:,0]-a[:,0])*(y-a[:,1]))/d;v=((b[:,0]-a[:,0])*(y-a[:,1])-(x-a[:,0])*(b[:,1]-a[:,1]))/d;m=(u>-1e-4)&(v>-1e-4)&(u+v<1.0001);return (a[:,2]+u*(b[:,2]-a[:,2])+v*(c[:,2]-a[:,2]))[m].max()
    _H['depth']=depth;e0,e1=depth(x0-.004,LO+.03),depth(x1-.004,HI-.03);y0,y1=.20,.70;sl=(e1-e0)/(HI-LO-.06);at=lambda y:e0+sl*(y-LO-.03)-GAP-.02;print('edge of the glass at',round(e0,2),round(e1,2))
    QUARTER=[(at(y0)-.23,y0),(at(y1)-.045,y1),(at(y1),y1),(at(y0),y0)];g_=.075;DW=[(at(y0)-.23-g_-.46,y0),(at(y0)-.23-g_-.46,y1),(at(y1)-.045-g_,y1),(at(y0)-.23-g_,y0)]
    _H['door']=[(DW[0][0]-.075,-.66),(DW[0][0]-.075,.785),(DW[2][0]+.035-.085*(DW[3][0]-DW[2][0])/(y1-y0),.785),(DW[3][0]+.035,.20),(DW[3][0]+.035,-.66)];print('door',_H['door'],QUARTER)
    ws=soft(low+w[1:-1]+top,[.012]+[0]*6+[.05]+[0]*7+[.05]+[0]*5+[.012],3,.06);wl=ws*[-1,1]
    # the quarter lights, seen from the side
    ql=soft(QUARTER,(.03,.02,.02,.03));dw=soft(DW,(.07,.07,.06,.05));p,n,uv,t,g1=cutout(p,n,uv,t,[2,1],[(ql,1),(ql,-1),(dw,1),(dw,-1)],lambda c,e:np.where((c[:,2]>2.4)&(abs(e[:,0])>.2),np.sign(c[:,0]),0));G=[(p[x],n[x]) for x in g1]
    p,n,uv,t,g2=cutout(p,n,uv,t,[0,1],[(ws,1),(wl[::-1],1)],lambda c,e:np.where((c[:,2]>2.8)&(e[:,2]>.02),1,0));G+=[(p[x],n[x]) for x in g2]
    # rubber round the panes, inside and out, and the dark inside of the posts
    R=[];RINGS=[]
    for l in loops([dict(p=p,t=t)]):
        if l[:,2].min()<2.55 or l[:,2].max()>4.3 or l[:,1].min()<0:continue
        l=l[[k for k in range(len(l)) if not (np.linalg.norm(l[:k]-l[k],axis=1)<.002).any()]]
        m=n[cKDTree(p).query(l)[1]];c=l.mean(0);M=m.mean(0);M/=np.linalg.norm(M);u=np.cross(M,[0,1.,0]);u/=np.linalg.norm(u);v=np.cross(u,M);k=np.argsort(np.arctan2((l-c)@v,(l-c)@u));l,m=l[k],m[k];RINGS.append((l,m))
        o=np.cross(np.roll(l,-1,0)-np.roll(l,1,0),m);o*=np.sign((o*(l-c)).sum(1))[:,None];o/=np.linalg.norm(o,axis=1)[:,None]
        for a,b,nn in((l-o*.014+m*.003,l+o*.008+m*.003,m),(l+m*.002,l-m*.035,-o),(l+o*.03-m*.033,l-o*.004-m*.033,-m)):
            z=len(l);i=np.arange(z);j=(i+1)%z;P=np.r_[a,b];N=np.r_[nn,nn];T=np.r_[np.c_[i,j,i+z],np.c_[j,j+z,i+z]];e=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]);bad=(e*N[T].mean(1)).sum(1)<0;T[bad]=T[bad][:,::-1];R.append((P,N,T))
    # the black panel, seen from above
    r=np.concatenate([l for l in loops([dict(p=p,t=t)]) if l[:,2].min()>2.5 and l[:,2].max()<4.3 and l[:,1].min()>0 and abs(l[:,0].mean())<.6]);r=r[(r[:,0]>0)&(abs(r[:,1]-LO-UP*(1-(r[:,0]/x0)**2))<.006)];r=r[r[:,0].argsort()]
    pan=np.array([(0,r[0,2]),*r[1:-1,[0,2]],(x0-.004,r[-1,2]),(x0-.05,3.86),(.44,4.42),(.24,4.49),(0,4.51)]);pan=np.r_[pan,pan[1:-1][::-1]*[-1,1]]
    p,n,uv,t,g3=cutout(p,n,uv,t,[0,2],[(pan,1)],lambda c,e:np.where((c[:,2]>3.3)&(e[:,1]>.03)&(c[:,1]<.47),1,0))
    d=g3[0];k=np.arange(d.size).reshape(-1,3)+len(p);t=np.r_[t,k];p=np.r_[p,p[d.ravel()]];n=np.r_[n,n[d.ravel()]];uv=np.r_[uv,np.tile(K_,(d.size,1))]
    q=dict(q,p=p,n=n,uv=uv,c=np.full((len(p),3),255),t=t)
    for sx in(1,-1):                                                       # wipers, from the middle of the lower edge up to the bar
        on=lambda x,y,h:np.array([sx*x,y,depth(x,y)+h]);a0,a1,a2=on(.40,LO+UP*(1-(.40/x0)**2)-.012,.02),on(.215,.565,.028),on(.10,.70,.022);b0=on(.30,.47,.022)
        R.append(tube(a0,a1,.007,5));R.append(tube(b0,a2,.006,5));R.append(tube(a0-[0,.022,.02],a0+[0,.008,.012],.02,6))
    c=p[t].mean(1);k=t[(c[:,2]>2.45)&(c[:,2]<4.0)&(c[:,1]>-.1)&(c[:,1]<1)&(abs(c[:,0])<1.1)];R.append(((p-n*.034)[k.ravel()],-n[k.ravel()],np.arange(k.size).reshape(-1,3)[:,::-1]))
    _H['head']=(q,[((a-b*.008).reshape(-1,3),b.reshape(-1,3)) for a,b in G],R,RINGS);return _H['head']
def cabin(p):
    """what the pilots sit in goes up and back with the glass"""
    p=np.array(p,float);p[...,1]=-.9+(p[...,1]+.9)*1.165;p[...,2]-=.25;p[...,0]*=1.08;return p
def refine(Q,lod):
    INW=[]
    fine=lod<2
    if fine:
        H,G,R,_=head()
        for q in Q:
            if q['mat']=='skA' and q['bone']=='body' and lod==0:q.update({k:H[k].copy() for k in('p','n','uv','c','t')})
            elif q['mat']=='gls':
                q['t']=np.concatenate([t for t in comps(q) if q['p'][t[0,0],2]<2.6]);q['p'],q['n']=bend(q['p'],q['n']);join(q,[(p,n,(0,0),(255,)*3,np.arange(len(p)).reshape(-1,3)) for p,n in G])
            elif q['mat']=='det' and q['bone']=='body':
                l=max(comps(q),key=len);c=q['p'][l].mean(1);gone={tuple(x) for x in l[(c[:,2]>2.45)&(c[:,1]>-.2)].tolist()};w=np.unique(l);w=w[q['p'][w,2]>1.9];INW.append(w);q['t']=np.array([x for x in q['t'].tolist() if tuple(x) not in gone])
    for q in Q:
        m,b=q['mat'],q['bone']
        if m=='cpt':continue
        if m=='skA' and b in('body','rud','rtab'):
            if not(b=='body' and lod<2):q['p'],q['n']=(bendskin if b=='body' else bend)(q['p'],q['n'])
            q['p']=fin(q['p'],b!='body')
            if b=='body' and lod==2:                                          # the coarse shape wears the new front as a thin shell
                H,G,_,_=head();c=H['p'][H['t']].mean(1);k=H['t'][(c[:,2]>2.5)&(c[:,2]<5.6)&(c[:,1]>-.3)&(abs(c[:,0])<1.1)];u,i=np.unique(k,return_inverse=True)
                join(q,[(H['p'][u]+H['n'][u]*.016,H['n'][u],H['uv'][u],(255,)*3,i.reshape(-1,3))]+[(p+n*.014,n,swatches()[1],(255,)*3,np.arange(len(p)).reshape(-1,3)) for p,n in G])
        elif b=='rud':q['p']=fin(q['p'],True)
        elif b in('wrL','wrR'):
            q['p']=floats(q['p'],True);
        elif b=='body' and m in('skB','det'):
            keep=[]
            for t in comps(q):
                i=np.unique(t);v=q['p'][i];lo,hi=v.min(0),v.max(0);ax=np.abs(v[:,0])
                if hi[1]<-1.95 and ax.min()>1.3:                          # the floats and what is fixed to them
                    q['p'][i]=floats(v,len(t)<150 and hi[2]-lo[2]<8 and not(m=='det' and len(t) in(10,60)));keep.append(t);continue
                if lo[1]<-1.9 and hi[1]>-1.2 or hi[1]<-1.95 and ax.min()<.2:                                     # crossed struts, spreader bars; the ladder stays
                    if lo[2]<-2.6 and hi[2]<-2.6:q['p'][i]=v*[1,1,1]+np.c_[v[:,0]*0,(v[:,1]<-1.9)*.18,v[:,0]*0-.42];keep.append(t)
                    continue
                if lo[2]<-2.6 and hi[2]<-2.6 and hi[1]<-1.05 and ax.min()>.9:q['p'][i]=v-[0,0,.42]                 # its rungs
                elif lo[2]>2 and hi[1]<-.85 and ax.min()>.6 or lo[2]>-.5 and hi[2]<0 and hi[1]<-.86 and ax.min()>.6:continue
                elif lo[2]<-5.1 and ax.max()<.24:q['p'][i]=fin(v,True)
                keep.append(t)
            q['t']=np.concatenate(keep)
            if m=='det' and fine:
                o=q['p'].copy();q['p'],q['n']=bend(q['p'],q['n'])
                w=INW[0];P=onto(o[w]);c=section(o[w][:,2])[2];P[:,0]*=.962;P[:,1]=c+(P[:,1]-c)*.962;q['p'][w]=P                       # the wall inside stays inside
                keep=[]
                for t in comps(dict(p=o,t=q['t'])):
                    i=np.unique(t);v=o[i];lo,hi=v.min(0),v.max(0)
                    if hi[2]>3.5 and lo[2]>3.5 and abs(v[:,0]).max()<.4 and lo[1]>.02 and hi[1]<.6:continue            # the old wipers
                    if abs(v[:,0]).max()<.70 and lo[2]>2.3 and hi[2]<3.5 and hi[1]<.45 and lo[1]>-.85:q['p'][i]=cabin(v)
                    keep.append(t)
                q['t']=np.concatenate(keep);join(q,[(*bend(p,n),(0,0),PALE,t) for p,n,t in frame()]+[(p,n,(0,0),WHITE,t) for p,n,t in finlets()]+[(p,n,(0,0),INK,t) for p,n,t in head()[2]])
            if m=='skB':q['p'],q['n']=bend(q['p'],q['n'])
            if m=='skB' and not fine:
                if lod==2:join(q,[(*bend(p,n),(.732,.575),(255,)*3,t) for p,n,t in frame()])
                join(q,[(p,n,(.45,.53),(255,)*3,t) for p,n,t in finlets()])
        if b=='body' and m=='skB':                                           # rubber on the bows
            t=q['t'];v=q['p'][t];s=(v[:,:,2].min(1)>4.36)&(v[:,:,1].max(1)<-1.7);Q.bow=[q['p'][t[s]].reshape(-1,3),q['n'][t[s]].reshape(-1,3)]
    d=next((q for q in Q if q['mat']=='det' and q['bone']=='body'),None)
    if d is not None and getattr(Q,'bow',None):
        p,n=Q.bow;p=p+n*.012;join(d,[(p,n,(0,0),INK,np.arange(len(p)).reshape(-1,3))])
    for q in Q:                                                              # only corners still in use
        u,j=np.unique(q['t'],return_inverse=True);q['t']=j.reshape(-1,3)
        for k in('p','n','uv','c'):q[k]=q[k][u]
    return Q
class Bag(list):pass
def real(lod):return refine(Bag(read(lod)),lod)
if __name__=='__main__':
    import sys
    for l in(0,1):
        for q in read(l):print(l,q['mat'],q['bone'],len(q['t']),q['p'].min(0).round(2),q['p'].max(0).round(2))
