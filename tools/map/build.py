from land import *
import os
PNG=lambda a,f:Image.fromarray(np.clip(np.round(a),0,255).astype(np.uint8)).save(O+f,optimize=True)
Y0=1.98
# ---------- heights and shores at 5 m
T=np.load('trace.npz');gx=(X0+(np.arange(NX)+.5)*M+4*10240)/10-.5;gz=(Z0+(np.arange(NZ)+.5)*M+4*10240)/10-.5;GZ,GX=np.meshgrid(gz,gx,indexing='ij')
smp=lambda k:nd.map_coordinates(T[k].astype(np.float32),[GZ,GX],order=1);dep,e,oc,tsd=smp('dep'),smp('e'),smp('ocean'),smp('sd')
f2=lambda a:a.reshape(NZ,2,NX,2).mean((1,3));sd5=f2(sd)
xs=X0+(np.arange(NX)+.5)*M;zs=Z0+(np.arange(NZ)+.5)*M;XX,ZZ=np.meshgrid(xs,zs)
# sandy shores: the ocean side of Hulhumale, and the made beach in the east of Male
east=np.zeros_like(sd5);
for j in range(NZ):
    r=np.flatnonzero(sd5[j]>0)
    if len(r) and zs[j]<-1000:east[j]=np.clip(1-(xs[r[-1]]-xs)/90,0,1)*np.clip((-1000-zs[j])/250,0,1)*(xs[r[-1]]>900)
mb=np.exp(-((XX+1520)**2+(ZZ-1800)**2)/90**2)>.5
beach=np.maximum(east,mb*1.)
wall=Y0*np.clip((sd5+2.5)/2.5,0,1);sand=Y0*(1-np.exp(-np.maximum(sd5,0)/11))+.02
y=np.where(sd5>0,np.where(beach>.02,np.minimum(Y0,sand+ (1-np.clip(beach*3,0,1))*Y0),Y0),0)
D=np.interp(dep,[0,.5,.95,1.6,2.5,4,6.5,10,16,25,31],[.25,.5,.82,1.4,2.6,3.6,5.6,13,25,50,59]);hard=np.maximum(D,np.clip(-sd5*.5,0,3.4));soft=np.minimum(D,-sd5*.05+np.maximum(0,-sd5-30)*.1)
sea=np.where(beach>.02,np.maximum(.1,soft),hard);y=np.where(sd5>0,y,-np.maximum(sea,.25))
y=np.where((sd5<=0),np.maximum(y,-59),y)
mine=(sd5>-260)&((sd5>-190)|(tsd<-60))
feather=np.clip((sd5+260)/70,0,1)
n=np.clip(np.round((np.where(mine,y,-60)+60)/70*65535),0,65535).astype(int)
PNG(np.dstack([n>>8,n&255,np.clip(np.round(sd5),-127,127)+128]),'home/shape.png')
# ---------- streets, paving, green: three distances in one picture, 3.5 m a dot
s=3.5;w,h=int(NX*M/s),int(NZ*M/s);rs=lambda p,**k:ras(p,s,w,h,**k);ln=lambda L,wd:lines(L,wd,s,w,h)
def SD(m2):   # from 1.75 m, for straight edges
    return m2
def fine(polys=(),L=()):
    k=4;q=s/k;im=Image.new('L',(w*k,h*k));d=ImageDraw.Draw(im)
    for p in polys:
        for i,r in enumerate(p):
            if len(r)>=3:d.polygon([((x-X0)/q,(z-Z0)/q) for x,z in r],fill=0 if i else 1)
    for r,wd in L:d.line([((x-X0)/q,(z-Z0)/q) for x,z in r],fill=1,width=max(1,round(wd/q)),joint='curve')
    a=np.array(im)>0;g=(nd.distance_transform_edt(a)-nd.distance_transform_edt(~a))*q;return g[k//2::k,k//2::k][:h,:w]
streets=[(pr(r),7.5) for r in v['streets']]
road=fine(P[1]+P[2]+N.get(('male',7),[])+N.get(('vili',7),[])+N.get(('hml',4),[])+[p for p in P[4] if len(p[0])!=603]+P[16]+N.get(('hml',10),[]),streets)
conc=fine(P[3]+P[6]+P[5]+N.get(('apron',16),[]))
pave=fine([p for p in P[4] if len(p[0])==603]+N.get(('male',4),[]))
green=fine(N.get(('hml',8),[])+N.get(('pitch',14),[])+N.get(('pitch',9),[])+N.get(('infield',12),[])+[p for p in N.get(('pitch',12),[])])
conc=np.maximum(conc,pave-1.0)
print('road',(road>0).sum()*s*s/1e4,'ha conc',(conc>0).sum()*s*s/1e4,'green',(green>0).sum()*s*s/1e4)
# ---------- houses, own heights
def area(p):return abs(sum(p[i][0]*p[i-1][1]-p[i-1][0]*p[i][1] for i in range(len(p))))/2
leave=[(-206.1,393),(-197.3,440),(-278.2,458.9)];lm=[l for l in v['lm'] if l['k'] not in('tank','conc','islamic','seaplane')]
G=[];cnt={}
def add(p,kind,fl):
    G.append((p,kind,fl))
for nm,p,_,_,st in B:
    if len(p)<3 or len(p)>60:continue
    if nm=='hulh' and any(abs(q[0]-p[0][0])<.2 and abs(q[1]-p[0][1])<.2 for q in leave):continue
    a=area(p);cx=sum(q[0] for q in p)/len(p);cz=sum(q[1] for q in p)/len(p)
    if a<9:continue
    if nm=='hulh' and -312<cx<-168 and 560<cz<1045:continue
    if nm=='hulh' and 540<cx<660 and 20<cz<130:continue
    r=R.random();xsz=max(q[0] for q in p)-min(q[0] for q in p);zsz=max(q[1] for q in p)-min(q[1] for q in p)
    if nm.startswith('male'):
        hi=[(60,1.5,3),(150,2.6,4.2),(400,3.5,5.5),(1200,4,7),(1e9,3,6)];lo,sp=next((l,k) for m,l,k in hi if a<m);fl=int(lo+sp*r**1.6);kind=0 if a>45 or r>.45 else 1
        if a<60 and r<.4:fl=1;kind=1
        if a>350 and R.random()<.22:fl=9+int(5*R.random());kind=2 if R.random()<.45 else 0
    elif nm.startswith('hml'):
        north=cz<-3950
        if a<70:fl,kind=(1 if r<.6 else 2),(1 if r<.7 else 0)
        elif north and 330<a<1100 and max(xsz,zsz)<60 and cz>-6200 and cx>1500:fl,kind=(24 if 400<a<760 and r<.5 else 12+int(4*r)),4
        elif a<260:fl,kind=2+int(4*r),0
        elif a<1300:fl,kind=5+int(7*r),(4 if r<.6 else 0)
        else:fl,kind=2+int(4*r),0
        if cz<-6200:fl,kind=1,1
    elif nm=='vili':fl,kind=(1 if r<.45 else 2+int(2*r)),(1 if r<.45 else 0)
    elif nm=='hulh':fl,kind=(1 if a<250 else 2 if a<1500 else 3),(3 if a>900 or r<.4 else 0)
    else:fl,kind=(1 if a<400 else 2),3      # the works on Thilafushi and Gulhifalhu
    add(p,kind,fl)
fix={'museum':(0,3),'qasim':(5,2),'seahouse':(2,3),'pres':(0,3),'sha':(2,8),'hukuru':(5,1),'salman':(5,4),'dharu':(2,25),'bml':(2,8)}
for l in lm:
    if l['k'] in fix:add(pr(l['p']),*fix[l['k']])
isl=next(l for l in v['lm'] if l['k']=='islamic');add(pr(isl['p']),5,3)
tanks=[]
for l in v['lm']:
    if l['k']=='tank':
        q=pr(l['p']);c=np.mean(q,0);tanks.append([round(float(c[0]),1),round(float(c[1]),1),round(float(np.mean(np.hypot(*(np.array(q)-c).T))),1)])
b=bytearray(struct.pack('<I',len(G)))
for i,(p,k,f) in enumerate(G):
    if area(p)>0 and sum(p[i][0]*p[i-1][1]-p[i-1][0]*p[i][1] for i in range(len(p)))<0:p=p[::-1]
    cx,cz=round(p[0][0]),round(p[0][1]);b+=struct.pack('<BBBBhh',len(p),k,f,(i*73)%251,cx,cz)
    for x,z in p:b+=struct.pack('<hh',round((x-cx)*20),round((z-cz)*20))
open(O+'city.bin','wb').write(b);print('houses',len(G),len(b),{k:sum(g[1]==k for g in G) for k in range(6)},'high',sum(g[2]>9 for g in G))
# ---------- colours of the ground, darker between houses; plants
bd=f2(ras([[g[0]] for g in G]));dens=nd.gaussian_filter(bd,3)
nz=nd.gaussian_filter(R.standard_normal((NZ,NX)),6);nz=nz/nz.std();nz2=nd.gaussian_filter(R.standard_normal((NZ,NX)),1.5);nz2/=nz2.std()
male=(XX<-1300);hm=(ZZ<-1050)&(XX>650);air=~male&~hm
col=np.zeros((NZ,NX,3),np.float32)
col[male]=(142,138,130);col[hm]=(166,156,134);col[air]=(126,125,88)
gr=nz[...,None]*7+nz2[...,None]*4;col+=gr;col[hm&(nz+.4*nz2>.9)]=(122,132,84)
col*=(1-.42*np.clip(dens*1.35,0,1))[...,None];col[(beach>.05)&(sd5<30)]=(214,205,184)
wt=sd5<=0;t=np.clip((-y-1.2)/2,0,1)[...,None];col=np.where(wt[...,None],np.array([186,182,160])*(1-t)+np.array([150,146,122])*t+gr*.5,col)
Image.fromarray(np.clip(col,0,255).astype(np.uint8)).save(O+'home/look.webp',quality=86,method=6)
wave=np.where(oc<900,np.clip((900-oc)/600,0,1),0)*255;K=np.dstack([np.zeros_like(y),wave,np.clip(e/2+100,0,255)]);PNG(K,'home/kind.png')
dk=smp('dark');PNG(np.dstack([np.zeros_like(y),np.zeros_like(y),np.where(sd5<-25,np.clip(dk*255,0,255),0)]),'home/mask.png')
json.dump({'X0':X0,'Z0':Z0,'nx':NX,'nz':NZ,'step':5,'basin':7,'male':True},open(O+'home/islands.json','w'))
def at(g,x,z,s_=M):return g[np.clip(((z-Z0)/s_).astype(int),0,g.shape[0]-1),np.clip(((x-X0)/s_).astype(int),0,g.shape[1]-1)]
def many(f,rows,unit):
    o=np.zeros((len(rows),8),np.uint8);q=np.array(rows,np.float64);px=np.round((q[:,0]-X0)/(NX*M)*65535).astype('<u2');pz=np.round((q[:,1]-Z0)/(NZ*M)*65535).astype('<u2')
    o[:,:2]=px.view(np.uint8).reshape(-1,2);o[:,2:4]=pz.view(np.uint8).reshape(-1,2);o[:,4]=q[:,2];o[:,5]=np.minimum(255,np.round(q[:,3]*unit));o[:,6]=R.integers(0,256,len(o));o[:,7]=np.round(q[:,4]*255)
    a=len(rows).to_bytes(4,'little')+o.tobytes();wd=512*3;a+=bytes(-len(a)%wd);PNG(np.frombuffer(a,np.uint8).reshape(-1,512,3),f);print(f,len(rows))
far=nd.distance_transform_edt(ras([[g[0]] for g in G])<.2)*S
def free(x,z,gap,rd=1.5):return (at(sd5,x,z)>6)&(at(far,x,z,S)>gap)&(at(road,x,z,s)<-rd)&(at(conc,x,z,s)<(-rd if True else 0))
trees=[]
def sow(n,x0,z0,x1,z1,pal,gap=2.2,ok=None,conc_ok=False):
    x=R.uniform(x0,x1,n*14);z=R.uniform(z0,z1,n*14);m=(at(sd5,x,z)>6)&(at(far,x,z,S)>gap)&(at(road,x,z,s)<-1.2)
    if not conc_ok:m&=at(conc,x,z,s)<-1.5
    if ok is not None:m&=ok(x,z)
    for a,c in list(zip(x[m],z[m]))[:n]:
        r=R.random();pk=r<pal;trees.append((a,c,(1 if R.random()<.2 else 0) if pk else 2,(.75+.4*R.random()) if pk else (.55+.5*R.random()),R.random()))
sow(1500,-3150,1150,-1250,2650,.45,1.6,None,True)                                  # Male: courtyards, squares, the shore
sow(3600,800,-4080,2190,-1050,.55)                                                # Hulhumale
sow(500,900,-3000,1700,-2300,.35,3,lambda x,z:at(green,x,z,s)>2)
side=lambda x,z:(at(green,x,z,s)<0)
sow(260,-430,880,-300,1400,.7);sow(420,330,360,1010,1000,.6,2.5);sow(260,560,400,800,900,.8,2)
many('home/trees.png',trees,150)
# ---------- the stone walls round the airport island and the south of Male
rk=[]
def bank(pts,step=1.5,out=3.2,big=1.25):
    for i in range(len(pts)-1):
        a,c=np.array(pts[i]),np.array(pts[i+1]);l=np.hypot(*(c-a))
        if l<.5 or l>900:continue
        t=(c-a)/l;nn=np.array([-t[1],t[0]]);m=(a+c)/2
        if at(sd5,*(np.array([q]) for q in m+nn*8))[0]>at(sd5,*(np.array([q]) for q in m-nn*8))[0]:nn=-nn
        for _ in range(int(l/step)):
            p=a+t*R.uniform(0,l)+nn*R.uniform(-.6,out);rk.append((p[0],p[1],0,big*(.6+.6*R.random()),R.random()))
hu=C['hulh'];bank([q for q in hu if q[1]>-3000 and not(300<q[0]<900 and -400<q[1]<560)and at(beach,np.array([q[0]]),np.array([q[1]]))[0]<.05],1.6)
bank([q for q in C['male'] if q[1]>2200 or q[0]<-3000],1.7)
for r in v['rock']:
    q=pr(r['p'])
    if X0+20<q[0][0]<X0+NX*M-20 and Z0+20<q[0][1]<Z0+NZ*M-20:bank(q,.55,r['w'],1.35)
rk=[r for r in rk if X0<r[0]<X0+NX*M and Z0<r[1]<Z0+NZ*M];many('home/rocks.png',rk,80)
boats=[]
for x0,z0,x1,z1,n,ks in [(-2160,1190,-1640,1330,46,(0,0,1,2)),(-3190,2180,-2880,2450,60,(0,2,2,3,1)),(-2880,1130,-2440,1290,16,(0,1)),(-420,60,-230,560,22,(1,0,1)),(820,-2550,1010,-1700,20,(0,1))]:
    t=0
    while n and t<9000:
        t+=1;a=R.uniform(x0,x1);c=R.uniform(z0,z1);k=int(ks[R.integers(len(ks))]);d=at(sd5,np.array([a]),np.array([c]))[0]
        if not(-22<d<-7-k) or any((a-b[0])**2+(c-b[1])**2<(9+4*k)**2 for b in boats):continue
        i,j=int((c-Z0)/M),int((a-X0)/M);g=sd5[i,min(j+1,NX-1)]-sd5[i,j-1],sd5[min(i+1,NZ-1),j]-sd5[i-1,j]
        boats.append([round(a,1),round(c,1),round(math.atan2(g[1],g[0])+(math.pi/2 if k==1 else 0)*0+R.normal(0,.08)+math.pi/2,3),k,round(.9+.2*R.random(),2),int(R.integers(100))]);n-=1
print('boats',len(boats))
# ---------- what the airport and the harbours need: lines, decks, walls of quays
r1=lambda L:[round(float(q),1) for q in L]
rg=lambda L:[[r1([a for q in r for a in q]) for r in p] for p in L]
G4=N.get(('male',4),[])+[p for p in P[4] if len(p[0])==603]
J={'poly':{'pave':rg(G4+N.get(('vili',4),[])),'conc':rg(P[3]+P[6]+P[5]+N.get(('apron',16),[])),'asph':rg(P[1]+P[2]+[p for p in P[4] if len(p[0])!=603]+P[16]+N.get(('male',7),[])+N.get(('vili',7),[])+N.get(('hml',4),[])+N.get(('hml',7),[])+N.get(('hml',10),[])),'run':rg(P[0]),
 'green':rg(N.get(('hml',8),[])+N.get(('pitch',14),[])+N.get(('pitch',9),[])+N.get(('pitch',12),[])),'track':rg(N.get(('track',11),[])),'court':rg(N.get(('pitch',15),[])+N.get(('pitch',13),[]))},'streets':[r1(t) for t in v['streets']],'box':[X0,Z0,NX*M,NZ*M],'taxi':[r1(t) for t in v['taxi']],'stand':[r1(t['p']) for t in v['stand']],'decks':[r1(d['o']) for d in v['docks']],'piers':[r1(p) for p in v['piers']],'coast':{k:r1([a for q in C[k] for a in q]) for k in C},'rock':[[q['w'],r1(q['p'])] for q in v['rock']],'bridge':{k:r1(v['bridge'][k]) for k in ('e','w')},'tanks':tanks,'islamic':r1(isl['p'][:58]),'boats':boats,'platform':[r1([a for q in p[0] for a in q]) for p in P[6]],
 'lm':{l['k']:r1(l['p']) for l in lm if l['k'] in fix},'pitch':[r1([a for q in p[0] for a in q]) for p in N.get(('pitch',9),[])+N.get(('pitch',14),[])]}
json.dump(J,open(O+'city.json','w'),separators=(',',':'))
for f in sorted(os.listdir(O+'home'))+['city.json','city.bin']:print(f,os.path.getsize(O+('home/' if os.path.exists(O+'home/'+f) else '')+f))
im=np.clip(col,0,255).astype(np.uint8);z2=lambda a:nd.zoom(a,(NZ/h,NX/w),order=0);r_=z2(road)>0;c_=z2(conc)>0;g_=z2(green)>0;im[c_&~wt]=(170,170,170);im[r_&~wt]=(70,70,75);im[g_]=(70,130,50);im[bd>.5]=(235,200,170)
for t_ in trees:im[int((t_[1]-Z0)/M),int((t_[0]-X0)/M)]=(20,90,20)
Image.fromarray(im).save('/tmp/map.png')
