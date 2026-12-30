import re,shlex,numpy as np
def load(f):
    L=open(f,errors='replace').read().split('\n');i=0;mats=[];out=[]
    while L[i].startswith(('AC3D','MATERIAL')):
        if L[i].startswith('MATERIAL'):
            t=L[i];mats.append({'name':re.search(r'"([^"]*)"',t).group(1),'rgb':[float(x) for x in re.search(r'rgb ([\d.eE+-]+) ([\d.eE+-]+) ([\d.eE+-]+)',t).groups()],'tr':float(re.search(r'trans ([\d.eE+-]+)',t).group(1))})
        i+=1
    def obj(M,o):
        nonlocal i
        kind=L[i].split()[1];i+=1;n={'name':'','v':None,'f':[],'tex':None,'crease':45.};loc=np.zeros(3);rot=np.eye(3)
        while True:
            t=L[i].split(' ',1);k=t[0]
            if k=='name':n['name']=t[1].strip().strip('"')
            elif k=='texture':n['tex']=t[1].strip().strip('"')
            elif k=='crease':n['crease']=float(t[1])
            elif k=='loc':loc=np.array([float(x) for x in t[1].split()])
            elif k=='rot':rot=np.array([float(x) for x in t[1].split()]).reshape(3,3)
            elif k=='data':i+=1
            elif k=='numvert':
                c=int(t[1]);n['v']=np.array([[float(x) for x in L[i+1+q].split()[:3]] for q in range(c)]).reshape(-1,3);i+=c
            elif k=='numsurf':
                for _ in range(int(t[1])):
                    i+=1
                    while not L[i].startswith('SURF'):i+=1
                    fl=int(L[i].split()[1],16);m=0;i+=1
                    if L[i].startswith('mat'):m=int(L[i].split()[1]);i+=1
                    c=int(L[i].split()[1]);R=[]
                    for q in range(c):
                        i+=1;p=L[i].split();R.append((int(p[0]),float(p[1]),float(p[2])))
                    n['f'].append((fl,m,R))
            elif k=='kids':
                c=int(t[1]);i+=1;M2=M@rot;o2=M@loc+o
                if n['v'] is not None:n['v']=n['v']@M2.T+o2;out.append(n)
                for _ in range(c):obj(M2,o2)
                return
            i+=1
    while i<len(L):
        if L[i].startswith('OBJECT'):obj(np.eye(3),np.zeros(3))
        else:i+=1
    return mats,out
if __name__=='__main__':
    import sys
    for f in sys.argv[1:]:
        m,o=load(f);print(f,len(m),[q['name'] for q in m][:20])
        for q in o:
            if not q['f']:continue
            tris=sum(len(r[2])-2 for r in q['f'] if (r[0]&15)==0);a,b=q['v'].min(0),q['v'].max(0);print(' ',q['name'],tris,q['tex'],np.round(a,2),np.round(b,2))
