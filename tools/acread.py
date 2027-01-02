import numpy as np,math
def read(f):
    """AC3D -> {name: dict(loc, v(N,3), poly [(smooth,two,mat,[(i,u,v)])], tex)} ; world = loc added up through the groups"""
    L=open(f,errors='replace').read().split('\n');i=0;O=[]
    def obj(off):
        nonlocal i
        d=dict(name='',loc=np.zeros(3),v=np.zeros((0,3)),poly=[],tex=None,crease=45.);i+=1
        while True:
            l=L[i];k=l.split(' ',1)[0]
            if k=='name':d['name']=l[5:].strip('"')
            elif k=='loc':d['loc']=np.array(list(map(float,l.split()[1:])))
            elif k=='texture':d['tex']=l[8:].strip('"')
            elif k=='crease':d['crease']=float(l.split()[1])
            elif k=='data':i+=1
            elif k=='numvert':
                n=int(l.split()[1]);d['v']=np.array([list(map(float,x.split()[:3])) for x in L[i+1:i+1+n]]).reshape(-1,3);i+=n
            elif k=='numsurf':
                for _ in range(int(l.split()[1])):
                    i+=1;fl=int(L[i].split()[1],16);i+=1;m=0
                    if L[i].startswith('mat'):m=int(L[i].split()[1]);i+=1
                    n=int(L[i].split()[1]);r=[L[i+1+q].split() for q in range(n)];i+=n
                    if fl&15==0:d['poly'].append((bool(fl&16),bool(fl&32),m,[(int(a),float(b),float(c)) for a,b,c in r]))
            elif k=='kids':
                n=int(l.split()[1]);i+=1;W=off+d['loc'];d['v']=d['v']+W;d['o']=W;O.append(d)
                for _ in range(n):obj(W)
                return
            i+=1
    while not L[i].startswith('OBJECT'):i+=1
    obj(np.zeros(3));return {o['name']:o for o in O if len(o['v'])}
