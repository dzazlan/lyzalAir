# where a seaplane lands and ties up: worked out from our own depths, shores and jetties. From elsewhere come only the names of the islands and where they lie
import json,numpy as np,math,struct,sys
from scipy import ndimage as nd
from multiprocessing import Pool
sys.path.insert(0,'/home/claude/trial/male')
W='/home/claude/trial/mv/';R='/home/claude/dzazlan/lyzalair/';HALF=300
def win(cx,cz):
    x0=math.floor(cx/10)-HALF;z0=math.floor(cz/10)-HALF;n=2*HALF;sd=np.full((n,n),-100.,np.float32);dep=np.full((n,n),40.,np.float32)
    for j in range(z0//1024,(z0+n)//1024+1):
        for i in range(x0//1024,(x0+n)//1024+1):
            try:z=np.load(W+f'fine/{i}_{j}.npz')
            except FileNotFoundError:continue
            a,b=max(x0,i*1024),min(x0+n,i*1024+1024);c,d=max(z0,j*1024),min(z0+n,j*1024+1024)
            if a>=b or c>=d:continue
            for q,s in((sd,z['sd']),(dep,z['dep'])):q[c-z0:d-z0,a-x0:b-x0]=s[c-j*1024:d-j*1024,a-i*1024:b-i*1024]
    return x0,z0,sd,dep
def built():
    import vec;V=vec.make(plain=True);P=[];E=[]
    for k,b in V.items():
        i,j=map(int,k.split('_'));nh,nw=struct.unpack_from('<HH',b);o=4
        for _ in range(nh):
            x,z=struct.unpack_from('<HH',b,o);t=b[o+8];o+=10
            if t==6:P.append((i*10240+x*.2,j*10240+z*.2))
        for _ in range(nw):
            t,w,m=struct.unpack_from('<BBH',b,o);p=np.array(struct.unpack_from(f'<{m*2}H',b,o+4)).reshape(-1,2)*.2+[i*10240,j*10240];o+=4+m*4
            if t>=10:
                for a,c in zip(p[:-1],p[1:]):
                    for s in np.linspace(0,1,max(2,int(np.hypot(*(c-a))/8)+1)):P.append(tuple(a+(c-a)*s))
                if t==10:E+=[tuple(p[0]),tuple(p[-1])]
    return np.array(P),np.array(E)
def one(a):
    s,P,E=a;cx,cz=s['X'],s['Z'];x0,z0,sd,dep=win(cx,cz);n=2*HALF;ok=(sd<-20)&(dep>1.0)
    for x,z in P:ok[min(n-1,max(0,int(z/10)-z0)),min(n-1,max(0,int(x/10)-x0))]=False
    D=nd.distance_transform_edt(ok)*10;yy,xx=np.mgrid[0:n:4,0:n:4];wx=(xx+x0)*10+5;wz=(yy+z0)*10+5;d0=np.hypot(wx-cx,wz-cz);best=None
    for L in(1200,1000,800,650):
        for hd in range(0,180,15):
            h=math.radians(hd);m=np.full(xx.shape,1e9)
            for t in np.arange(-L/2,L/2+1,25):
                m=np.minimum(m,D[np.clip((yy-math.cos(h)*t/10).astype(int),0,n-1),np.clip((xx+math.sin(h)*t/10).astype(int),0,n-1)])
            c=d0+500*abs(math.sin(h-math.radians(75)))-np.minimum(m,120)*3+np.where((m<45)|(d0+L/2>HALF*10-60),1e6,0);k=np.unravel_index(np.argmin(c),c.shape)
            if c[k]<1e5 and(best is None or c[k]<best[0]):best=(c[k],float(wx[k]),float(wz[k]),h,L)
        if best and best[0]<2300:break
    if not best:return None
    _,lx,lz,h,L=best
    lab,_n=nd.label(D>18);iz,ix=int(lz/10)-z0,int(lx/10)-x0;sea=lab==lab[iz,ix];zz,xq=np.mgrid[0:n,0:n];gx=(xq+x0)*10+5;gz=(zz+z0)*10+5
    e=[q for q in E if math.hypot(q[0]-cx,q[1]-cz)<1300]
    dj=np.min([np.hypot(gx-q[0],gz-q[1]) for q in e],0) if e else np.maximum(0,-sd*1.)*3
    c=np.abs(dj-70)+.12*np.hypot(gx-lx,gz-lz)+.05*np.hypot(gx-cx,gz-cz)+np.where(~sea|(D<34),1e6,0)
    # the lane stays free
    al=(gx-lx)*math.sin(h)-(gz-lz)*math.cos(h);ac=(gx-lx)*math.cos(h)+(gz-lz)*math.sin(h);c+=np.where((np.abs(ac)<75)&(np.abs(al)<L/2+120),1e5,0)
    k=np.unravel_index(np.argmin(c),c.shape);o=dict(lanes=[dict(X=round(lx),Z=round(lz),hdg=round(h,3),len=L,wid=70)])
    if c[k]<1e5:
        X,Z=float(gx[k]),float(gz[k]);hd=math.atan2(lx-X,-(lz-Z));o['dock']=dict(X=round(X),Z=round(Z),hdg=round(hd,3),berth=dict(X=round(X+math.sin(hd)*5+math.cos(hd)*5.4,1),Z=round(Z-math.cos(hd)*5+math.sin(hd)*5.4,1),hdg=round(hd,3)))
    return o
if __name__=='__main__':
    P,E=built();S=[];src=json.load(open(R+'data/sites.json'));job=[]
    for s in src:
        if s['kind'] in('hub','airport'):continue
        q=dict(id=s['id'],name=s['name'],atoll=s['atoll'],island=s['island'],kind=s['kind'],X=round(s['X']),Z=round(s['Z']));near=lambda A:A[(np.abs(A[:,0]-q['X'])<2990)&(np.abs(A[:,1]-q['Z'])<2990)];S.append(q);job.append((q,near(P),near(E)))
    with Pool(2) as p:r=p.map(one,job,4)
    out=[]
    for q,o in zip(S,r):
        if o:out.append({**q,**o})
        else:print('no water',q['name'])
    d=[math.hypot(o['lanes'][0]['X']-o['X'],o['lanes'][0]['Z']-o['Z']) for o in out];print(len(out),'with dock',sum('dock' in o for o in out),'lane away',np.percentile(d,[0,50,90,100]),{L:sum(o['lanes'][0]['len']==L for o in out) for L in(1200,1000,800,650)})
    json.dump(out,open(W+'sea.json','w'),ensure_ascii=False,separators=(',',':'))
