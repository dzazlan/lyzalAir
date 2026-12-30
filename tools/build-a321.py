"""Airbus A321 for Lyzal Air: the game's A320 made longer the way Airbus does it, with whole window sections let into the body.
8 sections (4.27 m) ahead of the wing and 5 (2.67 m) behind it: 44.5 m instead of 37.6 m. Rows of seats and freight fill the new room.
Usage: python3 build-a321.py a320.glb (unpacked: gltf-transform copy) seats.json A320.png out-folder"""
import sys,json,re,numpy as np,cv2
from artkit import write
from glbkit import scene
from gl import load
SRC,SEATS,LIV,OUT=sys.argv[1:5];J,B=load(SRC);O=scene(SRC);p_=.53333;NF,NA=8,5;FW=(6.42,6.42+p_);AF=(-8.505,-8.505+p_);DF,DA=NF*p_,-NA*p_
shift=lambda z:DF if z>=(FW[0]+FW[1])/2 else DA if z<=(AF[0]+AF[1])/2 else 0.
def halve(p,n,t,z0):
    """triangles cut along the plane z=z0, so that every one lies on one side"""
    d=p[:,2]-z0;d[np.abs(d)<1e-5]=0;s=np.sign(d)[t];x=(s.min(1)<0)&(s.max(1)>0);P=[*p];N=[*n];keep=[*t[~x]];new={}
    def mid(a,b):
        k=(min(a,b),max(a,b))
        if k not in new:u=d[k[0]]/(d[k[0]]-d[k[1]]);q=P[k[0]]+(P[k[1]]-P[k[0]])*u;q[2]=z0;m=N[k[0]]+(N[k[1]]-N[k[0]])*u;new[k]=len(P);P.append(q);N.append(m/(np.linalg.norm(m)+1e-9))
        return new[k]
    for f in t[x]:
        a,b,c=f;D=d[f]
        if (D==0).any():i=int(np.where(D==0)[0][0]);a,b,c=np.roll(f,-i);m=mid(b,c);keep+=[[a,b,m],[a,m,c]];continue
        i=[k for k in range(3) if np.sign(D[k])!=np.sign(D[(k+1)%3]) and np.sign(D[k])!=np.sign(D[(k+2)%3])][0];a,b,c=np.roll(f,-i);m,q=mid(a,b),mid(a,c);keep+=[[a,m,q],[m,b,c],[m,c,q]]
    return np.array(P),np.array(N),np.array(keep)
def longer(p,n,t):
    p,n=p.copy(),n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-9)
    for z in(*FW,*AF):p,n,t=halve(p,n,t,z)
    c=p[t].mean(1)[:,2];o=[]
    for w,ds in((c<AF[0],[DA]),((c>AF[0])&(c<AF[1]),[-k*p_ for k in range(NA+1)]),((c>AF[1])&(c<FW[0]),[0]),((c>FW[0])&(c<FW[1]),[k*p_ for k in range(NF+1)]),(c>FW[1],[DF])):
        for d in ds:
            if w.any():u,i=np.unique(t[w],return_inverse=True);o.append((p[u]+[0,0,d],n[u],i.reshape(-1,3)))
    k=0;P=[];N=[];T=[]
    for a,b,q in o:P.append(a);N.append(b);T.append(q+k);k+=len(a)
    P,N,T=map(np.concatenate,(P,N,T));_,f,i=np.unique(np.c_[(P*1e4).round(),(N*60).round()].astype(np.int64),axis=0,return_index=True,return_inverse=True);i=i.ravel();T=i[T];ok=(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2]);return P[f],N[f],T[ok]
def pieces(p,t):
    _,w=np.unique((p*1e3).round().astype(int),axis=0,return_inverse=True);w=w.ravel();par=np.arange(w.max()+1)
    def fd(a):
        while par[a]!=a:par[a]=par[par[a]];a=par[a]
        return a
    for a,b,c in w[t]:par[fd(b)]=fd(a);par[fd(c)]=fd(a)
    r=np.array([fd(i) for i in w]);return r[t[:,0]]
# ---- the rows of seats, before and after
S=json.load(open(SEATS))['A320'];ROWS=sorted({s[2] for s in S},reverse=True);r=np.array(ROWS);first=r[r<FW[0]].max();biz=r[r>FW[0]].min()+DF;a1=r[r>AF[0]+p_/2];a1=a1.min();a2=r[r<a1].max()+DA
extra=[first+(biz-1.06-first)*k/5 for k in range(1,6)]+[a1+(a2-a1)*k/4 for k in range(1,4)];base=first-(r[r<first].max()-first)*0
print('rows',ROWS,'new',np.round(extra,2),'business from',round(biz,2),'aft',a1,round(a2,2))
S2=[[x,y,round(z+shift(z),3)] for x,y,z in S]+[[x,y,round(e,3)] for e in extra for x,y,z in S if z==first];S2.sort(key=lambda s:-s[2]);json.dump(S2,open(f'{OUT}/seats-a321.json','w'),separators=(',',':'));print('seats',len(S),'->',len(S2))
M={};BODY=('Belly_Doors','Cabin_Bins','Cabin_Bulkheads','Cabin_Ceiling','Cabin_Floor','Cabin_Liner','Cabin_Window_Bezels','Fuselage','Fuselage_Window_Frames','Window_Glass');NODE={n['name']:n for n in J['nodes']};par={c:n['name'] for n in J['nodes'] for c in n.get('children',[])};PIV={};FAN={'Fan_L':'Nacelle_L','Fan_R':'Nacelle_R'}
Rq=lambda q:(lambda x,y,z,w:np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]]))(*q)
SH={}
for n in NODE:
    if n.endswith('_Pivot'):o=np.array(NODE[n]['translation'],float);d=shift(o[2]) if not re.match('Gear_Main|Gear_Leg|Flap|Spoiler|Aileron|Fan|Door_Exit',n) else 0.;SH[n[:-6]]=d;PIV[n[:-6]]=(o+[0,0,d],Rq(NODE[n].get('rotation',[0,0,0,1])))
def put(node,m,p,n,t):M.setdefault(node,[]).append((m,p,n,t,None))
for q in O:
    k,m,p,n,t=q['node'],q['mat'],q['p'],q['n'],q['t']
    if k in SH:put(k,m,p+[0,0,SH[k]],n,t)
    elif k in BODY:put(k,m,*longer(p,n,t))
    elif k in('Cabin_Seats','Cargo_Containers'):
        I=pieces(p,t);
        for i in np.unique(I):
            u,j=np.unique(t[I==i],return_inverse=True);a=p[u];z=(a[:,2].min()+a[:,2].max())/2;j=j.reshape(-1,3)
            if k=='Cabin_Seats':
                w=r[np.abs(r-z-.0).argmin()] if m!='x' else 0;put(k,m,a+[0,0,shift(w)],n[u],j)
                if w==first:[put(k,m,a+[0,0,e-first],n[u],j) for e in extra]
            else:
                put(k,m,a+[0,0,shift(z) if z>7 or z<-7.6 else 0],n[u],j)
                if 5.4<z<7.1:[put(k,m,a+[0,0,d],n[u],j) for d in(1.7,3.4)]
                if -7.6<z<-5.95:put(k,m,a+[0,0,-1.75],n[u],j)
    elif k.startswith(('Wing_','Nacelle')):put(k,m,p,n,t)
    else:put(k,m,p+[0,0,shift((p[:,2].min()+p[:,2].max())/2)],n,t)
for k in list(M):
    by={}
    for m,a,n,t,_ in M[k]:by.setdefault(m,[]).append((a,n,t))
    M[k]=[]
    for m,l in by.items():c=np.cumsum([0]+[len(x[0]) for x in l]);M[k].append((m,np.concatenate([x[0] for x in l]),np.concatenate([x[1] for x in l]),np.concatenate([x[2]+o for x,o in zip(l,c)]),None))
def acc(i):a=J['accessors'][i];v=J['bufferViews'][a['bufferView']];n={'SCALAR':1,'VEC3':3,'VEC4':4}[a['type']];return np.frombuffer(B,'<f4',a['count']*n,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,n)
ANIM={}
for a in J['animations']:ANIM[a['name']]=[(J['nodes'][c['target']['node']]['name'],c['target']['path'],acc(a['samplers'][c['sampler']]['input']).ravel(),acc(a['samplers'][c['sampler']]['output'])) for c in a['channels']]
print('paths',{c[1] for l in ANIM.values() for c in l},{c[0] for l in ANIM.values() for c in l if c[1]=='translation'})
# doors that slide carry their place in the movement
for l in ANIM.values():
    for i,(n,pth,t,v) in enumerate(l):
        if pth=='translation' and np.abs(v[:,2]).max()>3:l[i]=(n,pth,t,v+[0,0,SH.get(n,0) or SH.get(n.replace('_Pivot',''),0)])
ex=dict(NODE['A320'].get('extras',{}),length_m=44.51);write(f'{OUT}/a321.glb','A321',M,PIV,ANIM,J['materials'],{},{},ex,'Outside: AIRBUS A320 by drcrazzie (CC BY 4.0), changed and made longer',FAN)
liv=np.concatenate([x[1] for n in('Fuselage','Stabilizer_V','Rudder') for x in M[n] if x[0]=='Livery_White']);bx=[float(v) for v in(liv[:,2].min(),liv[:,2].max(),liv[:,1].min(),liv[:,1].max())];allp=np.concatenate([x[1] for l in M.values() for x in l]);print('length',np.ptp(allp[:,2]).round(2),'box',np.round(bx,3),'tris',sum(len(x[3]) for l in M.values() for x in l))
# ---- the livery: logo with the nose, wave with the tail, plain body between
I=cv2.imread(LIV,cv2.IMREAD_UNCHANGED);H,W=I.shape[:2];h=H//2;L0=37.759;L1=bx[1]-bx[0];k=L0/L1;R=np.zeros_like(I)
def half(a):   # nose on the left
    cut=int(.45*W);w0=int(round(cut*k));w1=int(round((W-cut)*k));o=np.zeros_like(a);f=cv2.resize(a[:,:cut],(w0,h),interpolation=cv2.INTER_AREA);b=cv2.resize(a[:,cut:],(w1,h),interpolation=cv2.INTER_AREA);o[:,:w0]=f;o[:,W-w1:]=b;g=27.25*k;x=w0+int(g*.5);o[:,w0:W-w1]=a[:,cut-3:cut-2]
    ln=118+int(np.argmin(a[160,118:130,:3].sum(1)));line=a[:,ln:ln+1];xs=[i for i in range(120,cut) if a[162,i,:3].min()<240];last=max(xs)*k if xs else w0;nxt=[(i+cut) for i in range(3,60) if a[162,i+cut,:3].min()<240];end=W-(W-(nxt[0] if nxt else cut))*k;n=max(1,round((end-last)/g))
    for i in range(1,n):q=int(round(last+(end-last)*i/n));o[:,q:q+1]=line
    return o
R[:h]=half(I[:h]);R[h:]=half(I[h:,::-1])[:,::-1]
for y0,flip in((0,0),(h,1)):   # its own registration
    a=R[y0:y0+h];b=(a[:,:,0].astype(int)-a[:,:,2]>70)&(np.arange(h)[:,None]>146)&(np.arange(h)[:,None]<166);x=np.arange(W)[None];z=(x>690)&(x<815) if not flip else (x>205)&(x<330);q=b&z
    ys,xs=np.where(q);cols=np.unique(xs);g=np.split(cols,np.where(np.diff(cols)>25)[0]+1);g=max(g,key=lambda c:len(c) if len(c)<62 else 0);print('reg at',g.min(),g.max());s=a[140:172,g.min()-2:g.max()+3];m=s[:,:,0].astype(int)-s[:,:,2]>18;s[m]=a[172,(g.min()+g.max())//2]
    from PIL import Image,ImageDraw,ImageFont
    import glob
    f=(glob.glob('/usr/share/fonts/**/DejaVuSans-Bold.ttf',recursive=True)+[None])[0];im=Image.fromarray(a.copy());d=ImageDraw.Draw(im);d.text(((g.min()+g.max())/2,157),'8Q-LZK',font=ImageFont.truetype(f,12),anchor='mm',fill=(175,82,28,255)[:a.shape[2]]);a[:]=np.array(im)
cv2.imwrite(f'{OUT}/A321.png',R);json.dump(dict(zip(('zmin','zmax','ymin','ymax'),[round(v,3) for v in bx])),open(f'{OUT}/livery.json','w'))
