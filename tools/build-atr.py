"""ATR 72-600 and ATR 42-600 for Lyzal Air.
Outside: the models "ATR 72-600" and "ATR 42-600" by AF267 (Sketchfab, CC BY 4.0), with real window and door openings cut into the skin.
Inside: the walk-in cabin, cockpit, doors and seats the game already had.
Usage: python3 build-atr.py 72|42 source.glb old.glb out.glb"""
import bpy,sys,json,struct,math,io,numpy as np,cv2

from mathutils.geometry import delaunay_2d_cdt
from mathutils import Vector
from glbkit import scene,cut
from gl import load
from artkit import *
from artkit import write
V,SRC,OLD,OUT=sys.argv[1:5]
CFG={'72':dict(dy=-.2,dz=.10,shift=0,at=99),'42':dict(dy=-.2,dz=-.18,shift=.29,at=3.64)}[V]
DY,DZ=CFG['dy'],CFG['dz']
fz=lambda z:np.asarray(z,float)+np.where(np.asarray(z)>CFG['at'],CFG['shift'],0)
# ---------------------------------------------------------------- read both models
A=scene(SRC);JS,BS=load(SRC)
G3=np.array([[0,0,-1.],[0,1,0],[1,0,0]])
for q in A:q['p']=q['p']@G3.T+[0,DY,DZ];q['n']=q['n']@G3.T;q['R']=G3@q['W'][:3,:3];q['o']=G3@q['W'][:3,3]+[0,DY,DZ]
def image(name):
    for i in JS['images']:
        if i['name'].startswith(name):v=JS['bufferViews'][i['bufferView']];return cv2.imdecode(np.frombuffer(BS,'u1',v['byteLength'],v.get('byteOffset',0)),1)
JO,BO=load(OLD);NO={n['name']:(i,n) for i,n in enumerate(JO['nodes'])};O=scene(OLD);PAR={c:i for i,n in enumerate(JO['nodes']) for c in n.get('children',[])}
def acco(i):
    a=JO['accessors'][i];v=JO['bufferViews'][a['bufferView']];n={'SCALAR':1,'VEC3':3,'VEC4':4,'VEC2':2}[a['type']];return np.frombuffer(BO,'<f4',a['count']*n,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,n)
# ---------------------------------------------------------------- mesh collecting (world space; pivots are taken off when writing)
M={};PIV={}
def add(node,mat,p,n,t,uv=None):
    if len(t):
        u,i=np.unique(t,return_inverse=True);M.setdefault(node,[]).append((mat,p[u],n[u],i.reshape(-1,3),None if uv is None else uv[u]))
MAT={'livery':'Livery_White','rubber':'Rubber','window':'Window_Glass','lightmet':'Metal','clear':'Lens_Clear','darkmet':'Gear_Dark','lightred':'Light_Red','lightgreen':'Light_Green','lightwhite':'Light_White','airfoil':'Wing_Paint','rough':'Rubber_Print'}
def take(names,node,mats={},sel=None):
    for q in A:
        if q['node'] in names and q['mat'] in MAT:
            t=q['t'];m=mats.get(q['mat'],MAT[q['mat']])
            if m is None:continue
            if sel is not None:t=t[sel(q['p'][t].mean(1),q)]
            add(node,m,q['p'],q['n'],t,q['uv'] if m in('Rubber_Print','Wheel_Hub') else None)
org=lambda n:next(q['o'] for q in A if q['node']==n)
rot=lambda n:next(q['R'] for q in A if q['node']==n)
# ---------------------------------------------------------------- the skin, closed again where the source has its own door panels
SK=[q for q in A if q['mat']=='livery' and q['node'] in('fuselage','airstair','cargoDoor')]
P=[];N=[];T=[];o=0
for q in SK:
    t=q['t']
    if q['node']!='fuselage':   # only the outer face of the panel
        c=q['p'][t].mean(1);fn=np.cross(q['p'][t[:,1]]-q['p'][t[:,0]],q['p'][t[:,2]]-q['p'][t[:,0]]);fn/=np.linalg.norm(fn,axis=1,keepdims=True)+1e-12;r=c-[0,DY,0];r[:,2]=0;r/=np.linalg.norm(r,axis=1,keepdims=True);t=t[(fn*r).sum(1)>.6]
    P.append(q['p']);N.append(q['n']);T.append(t+o);o+=len(q['p'])
P=np.concatenate(P);N=np.concatenate(N);N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-12;T=np.concatenate(T)
fn=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]);fn/=np.linalg.norm(fn,axis=1,keepdims=True)+1e-12;C=P[T].mean(1)
SIDE=np.where(fn[:,0]>.12,1,np.where(fn[:,0]<-.12,-1,0));SIDE[np.sign(C[:,0])!=SIDE]=0
def on(z,y,s):   # place on the skin seen from the side
    k=np.where((SIDE==s)&(P[T][:,:,2].min(1)<=z)&(P[T][:,:,2].max(1)>=z)&(P[T][:,:,1].min(1)<=y)&(P[T][:,:,1].max(1)>=y))[0];best=None
    for i in k:
        a,b,c=P[T[i]];d=(b[2]-a[2])*(c[1]-a[1])-(c[2]-a[2])*(b[1]-a[1])
        if abs(d)<1e-12:continue
        u=((z-a[2])*(c[1]-a[1])-(c[2]-a[2])*(y-a[1]))/d;v=((b[2]-a[2])*(y-a[1])-(z-a[2])*(b[1]-a[1]))/d
        if u<-1e-4 or v<-1e-4 or u+v>1.0001:continue
        w=np.array([1-u-v,u,v]);p=w@P[T[i]];n=w@N[T[i]]
        if best is None or abs(p[0])>abs(best[0][0]):best=(p,n/np.linalg.norm(n))
    return best
def outline(cz,cy,w,h,r,k=4,st=.12):
    out=[]
    for sx,sy,a0 in((1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)):
        for i in range(k):a=math.radians(a0+90*i/(k-1));out.append((cz+sx*(w/2-r)+r*math.cos(a),cy+sy*(h/2-r)+r*math.sin(a)))
    o=np.array(out);pts=[]
    for a,b in zip(o,np.roll(o,-1,0)):n=max(1,int(np.linalg.norm(b-a)/st));pts+=[a+(b-a)*i/n for i in range(n)]
    return np.array(pts)
grow=lambda q,g:(lambda c,e:c+(q-c)*(e+g)/e)((q.min(0)+q.max(0))/2,(q.max(0)-q.min(0))/2)
# ---------------------------------------------------------------- openings: where the cabin has its windows and doors
g=[q for q in O if q['node']=='Window_Glass'][0];pp=g['p'];u,w=np.unique((pp*1e3).round().astype(int),axis=0,return_inverse=True);w=w.ravel();par=np.arange(len(u))
def fd(a):
    while par[a]!=a:par[a]=par[par[a]];a=par[a]
    return a
for a,b,c in w[g['t']]:par[fd(b)]=fd(a);par[fd(c)]=fd(a)
r=np.array([fd(i) for i in w]);wins=[]
for k in np.unique(r):e=pp[r==k];wins.append((float(fz(e[:,2].mean())),float((e[:,1].min()+e[:,1].max())/2),1 if e[:,0].mean()>0 else -1))
wins=sorted(set((round(z,2),round(y,2),s) for z,y,s in wins))
DOORS={}
for q in O:
    if q['node'].startswith('Door_') and q['mat']=='Livery_White':
        e=q['p'].copy();e[:,2]=fz(e[:,2]);DOORS[q['node']]=(e.min(0),e.max(0),1 if e[:,0].mean()>0 else -1)
print('windows',len(wins),wins[:3],'doors',{k:(a.round(2).tolist(),b.round(2).tolist()) for k,(a,b,_) in DOORS.items()})
HO=[];KIND=[];DW={}
for k,(lo,hi,s) in DOORS.items():
    h=outline((lo[2]+hi[2])/2,(lo[1]+hi[1])/2,hi[2]-lo[2]+.02,hi[1]-lo[1]+.02,.12,st=.07);HO.append((h,s));KIND.append(k)
    for z,y,ws in wins:
        if ws==s and lo[2]<z<hi[2] and lo[1]<y<hi[1]:DW[k]=(z,y)
WO=[(outline(z,y,.235,.355,.095),s) for z,y,s in wins if not any(DW.get(k)==(z,y) and DOORS[k][2]==s for k in DW)]
dw={k:outline(z,y,.235,.355,.095) for k,(z,y) in DW.items()}
P1,N1,T1,got=split(P,N,T,SIDE,HO+WO)
cc=P1[T1].mean(1);ff=np.cross(P1[T1[:,1]]-P1[T1[:,0]],P1[T1[:,2]]-P1[T1[:,0]]);ff/=np.linalg.norm(ff,axis=1,keepdims=True)+1e-12;bad=np.zeros(len(T1),bool)   # edges of the source's own door panel
for h,s in HO:bad|=inside(cc[:,[2,1]],h)&(cc[:,0]*s>.5)
T1=T1[~bad];add('Fuselage','Livery_White',P1,N1,T1)
cl0,ch0=DOORS['Door_Cargo_L'][:2]
take(['fuselage'],'Fuselage',{'livery':None,'window':None},lambda c,q:~((c[:,2]>cl0[2]-.1)&(c[:,2]<ch0[2]+.1)&(c[:,0]>.5)&(c[:,1]>-1.1)))
take(['access'],'Fuselage');take(['wiperL','wiperR'],'Fuselage');take(['landingLights'],'Fuselage')
for q in A:
    if q['node']=='fuselage' and q['mat']=='window':add('Window_Glass','Window_Glass',q['p'],q['n'],q['t'])
INS=.055
def strip(node,mat,q0,i0,q1,i1,s,out,flatn=False):
    a=[];b=[];na=[]
    for (z0,y0),(z1,y1) in zip(q0,q1):
        A0=on(z0,y0,s);B0=on(z1,y1,s)
        if A0 is None or B0 is None:print('off skin',node,z0,y0);return
        a.append(A0[0]-A0[1]*i0);b.append(B0[0]-B0[1]*i1);na.append(A0[1])
    a,b,na=map(np.array,(a,b,na));m=len(a);p=np.r_[a,b];i=np.arange(m);j=(i+1)%m;t=np.r_[np.c_[i,j,i+m],np.c_[j,j+m,i+m]]
    if flatn:n=np.r_[na,na]
    else:c=a.mean(0);n=a-c;n-=na*(n*na).sum(1,keepdims=True);n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9;n=np.r_[n,n]*(1 if out else -1)
    e=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]]);bad=(e*n[t].mean(1)).sum(1)<0;t[bad]=t[bad][:,::-1];add(node,mat,p,n,t)
def pane(node,q,s,ins):
    p=[];n=[]
    for z,y in q:a=on(z,y,s);p.append(a[0]-a[1]*ins);n.append(a[1])
    p=np.array(p);n=np.array(n);m=len(p);p=np.r_[p,[p.mean(0)]];n=np.r_[n,[n.mean(0)]];i=np.arange(m);t=np.c_[i,(i+1)%m,np.full(m,m)];e=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]]);bad=(e*n[t].mean(1)).sum(1)<0;t[bad]=t[bad][:,::-1];add(node,'Window_Glass',p,n,t)
for q,s in WO:
    strip('Cabin_Window_Bezels','Cabin_Window_Bezel',q,.002,grow(q,.045),INS,s,False);strip('Cabin_Window_Bezels','Cabin_Window_Bezel',grow(q,.075),INS+.008,grow(q,.04),INS+.008,s,False,True);strip('Fuselage_Window_Frames','Seam_Gray',grow(q,.018),-.002,q,-.002,s,False,True);pane('Window_Glass',q,s,.022)
for (q,s),k,g0 in zip(HO,KIND,got):
    d=grow(q,-.010);strip('Frame_'+k[5:],'Seam_Gray',grow(q,.012),-.004,q,-.004,s,False,True);strip('Frame_'+k[5:],'Cabin_Door',q,0,q,INS,s,False)
    hs=[(d,s)]+([(dw[k],s)] if k in dw else []);pd,nd,_,gd=split(P,N,T,SIDE,[hs[0]]);tt=gd[0]
    ti=tt
    if k in dw:pd2,nd2,ti,_=split(pd,nd,tt,np.full(len(tt),s),[hs[1]]);add(k,'Livery_White',pd2,nd2,ti);pi,ni,ti,_=split(pd,nd,tt,np.full(len(tt),s),[(grow(dw[k],.045),s)])
    else:add(k,'Livery_White',pd,nd,tt);pi,ni=pd,nd
    strip(k,'Livery_White',d,0,d,.02,s,True)
    add(k,'Cabin_Door',pi-ni*INS,-ni,np.asarray(ti)[:,::-1]);strip(k,'Cabin_Door',d,.02,d,INS,s,True)
    if k in dw:w=dw[k];strip(k,'Cabin_Window_Bezel',w,.002,grow(w,.045),INS,s,False);pane(k,w,s,.022)
# ---------------------------------------------------------------- lining: the same smooth shape, a hand's width inside
CW=float(fz(8.68 if V=='72' else 5.89));CA=-9.45 if V=='72' else -7.74
sel=(C[:,2]>CA)&(C[:,2]<CW+2.6)&(C[:,1]>-1.32)&(np.abs(C[:,0])<1.47)&(((C[:,0]/1.46)**2+((C[:,1]-DY)/1.33)**2)<1.03)&(((fn[:,:2]*(C[:,:2]-[0,DY])).sum(1))>0)
Pl,Nl,Tl,_=split(P,N,T[sel],SIDE[sel],[(grow(q,.0),s) for q,s in HO]+[(grow(q,.045),s) for q,s in WO]);cl=Pl[Tl].mean(1);pl=Pl-Nl*INS;pl[:,2]=Pl[:,2]
for k,m in((cl[:,2]<CW,'Cabin_Wall'),(cl[:,2]>=CW,'Cockpit_Liner')):add('Cabin_Liner',m,pl,-Nl,Tl[k][:,::-1])
# ---------------------------------------------------------------- the inside that was already there, kept within the lining
zg=np.arange(CA-.6,CW+2.8,.15);yg=np.arange(-1.5,1.2,.05);WT=np.zeros((len(zg),len(yg)));TOP=np.zeros(len(zg));BOT=np.zeros(len(zg));bod=[dict(p=P,t=T[(((C[:,0]/1.46)**2+((C[:,1]-DY)/1.33)**2)<1.03)])]
for i,z in enumerate(zg):
    c=cut(bod,z+1e-4)
    if not len(c):continue
    TOP[i],BOT[i]=c[:,1].max(),c[:,1].min()
    e=c[np.argsort(c[:,1])];WT[i]=np.interp(yg,e[:,1],np.abs(e[:,0]))
from scipy.interpolate import RegularGridInterpolator as RG
FW=RG((zg,yg),WT,bounds_error=False,fill_value=None)
def fit(p,g=.07):
    p=p.copy();z=np.clip(p[:,2],zg[0],zg[-1]);p[:,1]=np.clip(p[:,1],np.interp(z,zg,BOT)+g,np.interp(z,zg,TOP)-g);l=np.maximum(.03,FW(np.c_[z,np.clip(p[:,1],yg[0],yg[-1])])-g);p[:,0]=np.clip(p[:,0],-l,l);return p
moved=0
for q in O:
    n=q['node'];p=q['p'].copy();p[:,2]=fz(p[:,2])
    if re_keep:=(n.startswith(('Cabin_','Cockpit_','Lavatory')) and n not in('Cabin_Liner','Cabin_Window_Bezels')):
        if n=='Cabin_Floor':p[:,0]*=1.08
        if n=='Cabin_Bulkheads' or n=='Lavatory':k=np.abs(p[:,0])>.8 if n=='Cabin_Bulkheads' else np.zeros(len(p),bool);p[k,0]*=1.12
        a=fit(p);moved+=(np.abs(a-p).max(1)>.03).sum();add(n,q['mat'],a,q['n'],q['t'],q['uv'] if q['mat']=='Cockpit_Screens' else None)
    elif n.startswith('Door_') and q['mat']!='Livery_White' and q['mat']!='Window_Glass' and not(q['mat'] in('Cabin_Window_Bezel','Window_Black')):
        add(n,q['mat'],fit(p,.075) if n in DOORS else p,q['n'],q['t'])
print('inside vertices moved more than 3 cm:',moved)
for n in list(M):
    if n.startswith('Door_'):
        t=np.array(JO['nodes'][PAR[NO[n][0]]]['translation'],float);t[2]=fz(t[2]);PIV[n]=(t,np.eye(3))
# ---------------------------------------------------------------- wings, tail, engines, wheels
GR={'airfoil':'Livery_White'}
take(['vertStab'],'Stabilizer_V');take(['horiStab'],'Stabilizer_H',GR);take(['elevator','trimEL','trimER'],'Elevator',GR);PIV['Elevator']=(org('elevator'),np.eye(3))
take(['rudder','trimR'],'Rudder',GR);R=rot('rudder');y=R[:,2]*np.sign(R[1,2]);x=np.array([1.,0,0]);PIV['Rudder']=(org('rudder'),np.stack([x,y,np.cross(x,y)],1))
for s,L in(('left','L'),('right','R')):
    take([s+'Wingflex'],'Wing_'+L,GR);take([s+'Aileron','trimA'+L],'Aileron_'+L,GR);PIV['Aileron_'+L]=(org(s+'Aileron'),np.eye(3))
    take([s+'Flap'],'Flap_'+L,GR);PIV['Flap_'+L]=(org(s+'Flap'),np.eye(3));take([s+'Spoiler'],'Spoiler_'+L,GR);PIV['Spoiler_'+L]=(org(s+'Spoiler'),np.eye(3))
    take([s+'Engine'],'Nacelle_'+L);take([s+'Cone',s+'Prop'],'Prop_'+L);PIV['Prop_'+L]=(org(s+'Prop'),np.eye(3))
    take([s+'Gear',s+'Strut',s+'Suspension',s+'Wheel'],'Gear_Main_'+L,{'livery':'Wheel_Hub'});PIV['Gear_Main_'+L]=(org(s+'Gear'),np.eye(3))
take(['noseGear','noseStrut','noseYaw','noseSpringTop','noseSuspension','noseSpringBottom','noseWheel'],'Gear_Nose',{'livery':'Wheel_Hub'});PIV['Gear_Nose']=(org('noseGear'),np.eye(3))
# gear doors: turned about their own hinge until they lie flush with the skin
def flush(name):
    q=[x for x in A if x['node']==name and x['mat']=='livery'][0];o=q['o'];ax=np.array([0,0,1.]);R=q['R'];ax=R[:,2]*np.sign(R[2,2]);p=q['p'][np.unique(q['t'])];best=(9,0)
    from scipy.spatial import cKDTree
    e={}
    for a,b,c in np.unique((P*1e3).round().astype(int),axis=0,return_inverse=True)[1].ravel()[T]:
        for i,j in((a,b),(b,c),(c,a)):e[(min(i,j),max(i,j))]=e.get((min(i,j),max(i,j)),0)+1
    U=np.unique((P*1e3).round().astype(int),axis=0)/1e3;rim=U[np.unique([k for k,v in e.items() if v==1])];tr=cKDTree(rim)
    far=p[np.linalg.norm(np.cross(p-o,ax),axis=1)>.7*np.linalg.norm(np.cross(p-o,ax),axis=1).max()]
    for d in range(-175,180,2):
        a=math.radians(d);K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]);Q=np.eye(3)+math.sin(a)*K+(1-math.cos(a))*K@K;m=tr.query((far-o)@Q.T+o)[0].mean()
        if m<best[0]:best=(m,d)
    print('gear door',name,'closes at',best[1],'deg, gap',round(best[0],3));return best[1],ax
GD={}
for n,node in(('leftDoor1','Gear_Door_L1'),('rightDoor1','Gear_Door_R1'),('leftDoor2','Gear_Door_L2'),('rightDoor2','Gear_Door_R2'),('noseDoorL1','Gear_Door_NL1'),('noseDoorR1','Gear_Door_NR1'),('noseDoorL2','Gear_Door_NL2'),('noseDoorR2','Gear_Door_NR2')):
    take([n],node);d,ax=flush(n);PIV[node]=(org(n),np.eye(3));GD[node]=(d,ax)
# ---------------------------------------------------------------- movements
ANIM={}
for a in JO['animations']:
    if a['name'].startswith('Door_'):
        c=a['channels'][0];s=a['samplers'][c['sampler']];ANIM[a['name']]=[(JO['nodes'][c['target']['node']]['name'],'rotation',acco(s['input']).ravel(),acco(s['output']))]
k=np.linspace(0,1,9);e=ease(k);GRT=[]
for n,ax,d in(('Gear_Main_L',(0,0,1.),-86),('Gear_Main_R',(0,0,1.),86),('Gear_Nose',(1.,0,0),-100)):GRT.append((n,'rotation',k*2,about(ax,d,e)));GRT.append((n,'scale',np.array([0,1.7,2.]),np.array([[1,1,1],[1,1,1],[.02,.02,.02]],float)))
for n,(d,ax) in GD.items():GRT.append((n,'rotation',np.array([0,1.,1.25,1.5,1.75,2.]),about(ax,d,ease(np.array([0,0,.25,.5,.75,1.])))))
ANIM['GearRetract']=GRT
a=np.linspace(0,2*math.pi,9)
ANIM['PropSpin']=[(n,'rotation',a/(2*math.pi),np.c_[a*0,a*0,-np.sin(a/2),np.cos(a/2)]) for n in('Prop_L','Prop_R')]
# ---------------------------------------------------------------- materials
OM={m['name']:m for m in JO['materials']};flatm=lambda n,c,r,m,**k:dict(name=n,pbrMetallicRoughness=dict(baseColorFactor=[*c,1],roughnessFactor=r,metallicFactor=m),**k)
hub=image('C6' if V=='72' else 'JA');h0=int(.785*len(hub));hub=hub[h0:,:int(.63*len(hub))] if True else hub
img={}
def jpg(a,size,q=88):return cv2.imencode('.jpg',cv2.resize(a,size,interpolation=cv2.INTER_AREA),[1,q])[1].tobytes()
img['Rubber_Print']=jpg(image('rough'),(512,512));img['Wheel_Hub']=jpg(hub,(512,176))
UVF={'Wheel_Hub':lambda u:np.c_[u[:,0]/.63,(u[:,1]-h0/len(image('rough' ) if 0 else [0]*2048))/(1-h0/2048)]}
NEW=[flatm('Gear_Dark',(.126,.113,.11),.6,.3),flatm('Light_Red',(.8,.02,.02),.3,0,emissiveFactor=[.35,0,0]),flatm('Light_Green',(.02,.7,.05),.3,0,emissiveFactor=[0,.3,.02]),flatm('Light_White',(1,.96,.87),.2,0,emissiveFactor=[.25,.24,.2]),dict(name='Lens_Clear',alphaMode='BLEND',pbrMetallicRoughness=dict(baseColorFactor=[.75,.8,.85,.35],roughnessFactor=.1,metallicFactor=0)),flatm('Rubber_Print',(1,1,1),.8,0),flatm('Wheel_Hub',(1,1,1),.5,.3)]
mats=[]
for m in [*OM.values(),*NEW]:
    if any(m['name']==x[0] for l in M.values() for x in l):mats.append(json.loads(json.dumps(m)))
mi={m['name']:i for i,m in enumerate(mats)};assert not {x[0] for l in M.values() for x in l}-set(mi),{x[0] for l in M.values() for x in l}-set(mi)
# ---------------------------------------------------------------- write
allp=np.concatenate([x[1] for n,l in M.items() for x in l]);GO=float(-allp[:,1].min());root='ATR%s_600'%V
write(OUT,root,M,PIV,ANIM,mats,img,UVF,dict(ground_offset_m=round(GO,3),length_m=27.17 if V=='72' else 22.67),'Outside: ATR %s-600 by AF267 (CC BY 4.0), changed'%V,{'Prop_L':'Nacelle_L','Prop_R':'Nacelle_R'},(JO,BO))
liv=np.concatenate([x[1] for n in('Fuselage','Stabilizer_V','Rudder') for x in M[n] if x[0]=='Livery_White'])
print('tris',sum(len(x[3]) for l in M.values() for x in l),'ground',round(GO,3),'nose',allp[:,2].max().round(3),'livery box',dict(zmin=liv[:,2].min().round(3),zmax=liv[:,2].max().round(3),ymin=liv[:,1].min().round(3),ymax=liv[:,1].max().round(3)))
