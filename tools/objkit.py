import numpy as np,math
from scipy.spatial import cKDTree
from scipy.optimize import minimize
DY,DZ=.78,1.02
def readobj(f):
    V=[];U=[];N=[];O={};c=m=None
    for l in open(f):
        if l[:2]=='v ':V.append([float(x) for x in l.split()[1:4]])
        elif l[:3]=='vt ':U.append([float(x) for x in l.split()[1:3]])
        elif l[:3]=='vn ':N.append([float(x) for x in l.split()[1:4]])
        elif l[:2]=='o ':c=l[2:].split('_')[0].strip()
        elif l[:6]=='usemtl':m=l[7:].strip()
        elif l[:2]=='f ':
            q=[tuple(int(y) if y else 0 for y in (x.split('/')+['',''])[:3]) for x in l.split()[1:]]
            for i in range(1,len(q)-1):O.setdefault(c,{}).setdefault(m,[]).append((q[0],q[i],q[i+1]))
    V=np.array(V);U=np.array(U);N=np.array(N);G=np.array([[0,0,1.],[0,1,0],[-1,0,0]]);R={}
    for k,ms in O.items():
        for m,f in ms.items():
            f=np.array(f).reshape(-1,3);u,i=np.unique(f,axis=0,return_inverse=True);R.setdefault(k,[]).append(dict(mat=m,p=V[u[:,0]-1]@G.T+[0,DY,DZ],n=N[u[:,2]-1]@G.T,uv=U[np.maximum(u[:,1]-1,0)] if (u[:,1]>0).all() else None,t=i.reshape(-1,3)))
    return R
def rims(l):
    P=[];T=[];o=0
    for q in l:P.append(q['p']);T.append(q['t']+o);o+=len(q['p'])
    P=np.concatenate(P);T=np.concatenate(T);u,i=np.unique((P*1e3).round().astype(int),axis=0,return_inverse=True);i=i.ravel();e={}
    for a,b,c in i[T]:
        for x,y in((a,b),(b,c),(c,a)):k=(min(x,y),max(x,y));e[k]=e.get(k,0)+1
    b=[k for k,v in e.items() if v==1 and k[0]!=k[1]];return u/1e3,b
def loops(l):
    u,b=rims(l);par={}
    def f(a):
        par.setdefault(a,a)
        while par[a]!=a:a=par[a]
        return a
    for x,y in b:par[f(x)]=f(y)
    g={}
    for x in list(par):g.setdefault(f(x),[]).append(x)
    return [u[v] for v in g.values()]
def Rot(ax,a):
    ax=np.array(ax,float);K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]);return np.eye(3)+math.sin(a)*K+(1-math.cos(a))*K@K
def close(door,rim,ax):
    """turn a door that was modelled open shut: returns the hinge point and the angle from open to closed"""
    u,b=rims(door);d=u[np.unique(np.array(b).ravel())] if b else np.concatenate([q['p'] for q in door]);best=None;tr=cKDTree(rim);ax=np.array(ax,float);ax/=np.linalg.norm(ax)
    e=[np.array([1.,0,0]),np.array([0,1.,0]),np.array([0,0,1.])];e=[x for x in e if abs(x@ax)<.7]
    c0=d[np.argmin(tr.query(d)[0])]
    def F(x,s=1):
        o=c0+e[0]*x[1]+e[1]*x[2];q=(d-o)@Rot(ax,x[0]).T+o;return np.sqrt((tr.query(q)[0]**2).mean()+(cKDTree(q).query(rim)[0]**2).mean())+.02*np.hypot(x[1],x[2])
    for a in np.radians(np.arange(-170,180,20)):
        r=minimize(F,[a,0,0],method='Nelder-Mead',options=dict(maxiter=300,initial_simplex=np.array([[a,0,0],[a+.2,0,0],[a,.05,0],[a,0,.05]])))
        if best is None or r.fun<best.fun:best=r
    x=best.x;return c0+e[0]*x[1]+e[1]*x[2],x[0],best.fun
