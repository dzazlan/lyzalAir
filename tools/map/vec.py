# houses, roads, pitches, jetties and breakwaters of all islands, from the OpenStreetMap extract the game carries. Places and outlines are taken over, what a house looks like is decided here.
import json,struct,math,collections,numpy as np
from plot import blds
R='/home/claude/dzazlan/lyzalair/';W='/home/claude/trial/mv/'
def make(sd=None,plain=False):
    bj=json.load(open(R+'data/build.json'));b=open(W+'build.bin','rb').read();wj=json.load(open(R+'assets/isles/ways.json'));w=open(W+'ways.bin','rb').read();L=json.load(open(R+'data/lines.json'));sites=json.load(open(R+'data/sites.json'))
    # the wooden platforms of the seaplanes (docks.py)
    pads=collections.defaultdict(list)
    if not plain:
        for s in json.load(open(W+'sea.json')):
            if 'dock' in s:d=s['dock'];pads['%d_%d'%(d['X']//10240,d['Z']//10240)].append(d)
    res=[(s['X'],s['Z']) for s in sites if s['kind'] in('resort','picnic')];city=collections.defaultdict(list)
    for n,p,*_ in blds():
        x=sum(q[0] for q in p)/len(p);z=sum(q[1] for q in p)/len(p);city[int(x//40),int(z//40)].append((x,z))
    inmale=lambda x,z:any((i,j) in city for i in range(int(x//40)-1,int(x//40)+2) for j in range(int(z//40)-1,int(z//40)+2))
    fun=lambda x,z:-27250<x<-26250 and -218650<z<-215800
    fine={}
    def field(k):
        if k not in fine:
            if len(fine)>12:fine.clear()
            try:z=np.load(W+f'fine/{k}.npz');fine[k]=z['sd'].astype(np.float32),z['dep']
            except FileNotFoundError:fine[k]=None
        return fine[k]
    out={};cnt=collections.Counter();rng=np.random.default_rng(5)
    for k in sorted(set(bj)|set(wj)|set(L)|set(pads)):
        i,j=map(int,k.split('_'));T=10240;f=field(k);HS=[];sx=lambda x,z:float(f[0][min(1023,max(0,int(z/10))),min(1023,max(0,int(x/10)))]) if f else -99
        near=[(x-i*T,z-j*T) for x,z in res if -1500<x-i*T<T+1500 and -1500<z-j*T<T+1500]
        if isinstance(bj.get(k),list):
            o,n=bj[k];big=collections.Counter()
            rows=[struct.unpack_from('<HHHHHBB',b,(o+q)*12) for q in range(n)]
            for x,z,ww,ll,a,kd,lv in rows:
                x*=.2;z*=.2;ww*=.1;ll*=.1;X,Z=i*T+x,j*T+z
                if ww<2.2 or ll<2.2 or inmale(X,Z) or fun(X,Z):continue
                s=sx(x,z);ar=ww*ll
                if s<-15 and f and float(f[1][min(1023,int(z/10)),min(1023,int(x/10))])>4.5:cnt['in deep water']+=1;continue   # the computer that found the houses took a ship or a wave for one
                isres=any((x-p)**2+(z-q)**2<1100**2 for p,q in near);r=rng.random()
                if kd==6:t,fl=5,1
                elif s<-12 or s<-3 and ar<420:t,fl=6,1
                elif isres:t,fl=(7,1 if ar<420 or r<.7 else 2)
                elif ar>650:t,fl=(8,1) if r<.55 else (3,2)
                else:
                    fl=max(1,min(7,lv if kd==5 else (1 if r<.72 else 2)));t=3 if fl>1 else (3 if r<.22 else 2 if r<.45 else 1)
                    if ar<22:t,fl=1,1
                big[t]+=1;HS.append(struct.pack('<HHBBHBB',round(x*5),round(z*5),min(255,round(ww*2)),min(255,round(ll*2)),round(a*0+a)&65535,t,fl))
            cnt.update(big)
        WS=[]
        if k in wj:
            o,n=wj[k]
            for _ in range(n):
                t,wd,m=struct.unpack_from('<BBH',w,o);p=struct.unpack_from(f'<{m*2}H',w,o+4);o+=4+m*4;x,z=i*T+p[0]*.2,j*T+p[1]*.2;x2,z2=i*T+p[-2]*.2,j*T+p[-1]*.2
                if inmale(x,z) and inmale(x2,z2) or fun(x,z) and fun(x2,z2):continue
                if -3400<x<2200 and -4100<z<2900 and x*x2>0 and (abs(x)<900 or x<-1200):continue
                WS.append(struct.pack('<BBH',t,wd,m)+struct.pack(f'<{m*2}H',*p));cnt['w%d'%t]+=1
        for q in L.get(k,[]):
            t={'pier':10,'break':11,'groyne':11,'bridge':12}[q['k']];p=q['p'];x,z=i*T+p[0],j*T+p[1]
            if -3300<x<1000 and -3000<z<2800 or fun(x,z):continue
            m=len(p)//2;WS.append(struct.pack('<BBH',t,min(255,round(q['w']*10)),m)+struct.pack(f'<{m*2}H',*[min(65535,max(0,round(v*5))) for v in p]));cnt['l%d'%t]+=1
        for d in pads.pop(k,[]):
            sa,sb=math.sin(d['hdg'])*6,-math.cos(d['hdg'])*6;p=[d['X']-i*T-sa,d['Z']-j*T-sb,d['X']-i*T+sa,d['Z']-j*T+sb];WS.append(struct.pack('<BBH',10,52,2)+struct.pack('<4H',*[min(65535,max(0,round(v*5))) for v in p]));cnt['pad']+=1
        if HS or WS:out[k]=struct.pack('<HH',len(HS),len(WS))+b''.join(HS)+b''.join(WS)
    print(cnt,sum(map(len,out.values())),len(out));return out
if __name__=='__main__':make()
