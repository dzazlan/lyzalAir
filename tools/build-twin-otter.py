"""Twin Otter on wheels for Lyzal Air.
Outside: the airframe of the Kandu seaplane by apo (used with apo's permission), without its floats; windows were open already, doors are cut here.
Wheels: made for this plane. Inside: the walk-in cabin, cockpit, doors and seats the game already had.
Usage: python3 build-twin-otter.py old-decoded.glb out.glb"""
import bpy,sys,json,math,numpy as np
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components as cc
from glbkit import scene,cut
from gl import load
from objkit import loops
from artkit import *
from artkit import write
import airkit
from kandu_airframe import read,real,rudder,head,swatches
OLD,OUT=sys.argv[1:3];JO,BO=load(OLD);O=scene(OLD);NO={n['name']:(i,n) for i,n in enumerate(JO['nodes'])};PAR={c:i for i,n in enumerate(JO['nodes']) for c in n.get('children',[])}
def acco(i):
    a=JO['accessors'][i];v=JO['bufferViews'][a['bufferView']];n={'SCALAR':1,'VEC3':3,'VEC4':4,'VEC2':2}[a['type']];d=np.dtype('<f4');st=v.get('byteStride') or 4*n;o=v.get('byteOffset',0)+a.get('byteOffset',0);return np.lib.stride_tricks.as_strided(np.frombuffer(BO,'u1',offset=o,count=st*(a['count']-1)+4*n),(a['count'],4*n),(st,1)).copy().view(d).reshape(-1,n)
M={};PIV={}
def add(node,mat,p,n,t,uv=None):
    if len(t):u,i=np.unique(t,return_inverse=True);M.setdefault(node,[]).append((mat,np.asarray(p)[u],np.asarray(n)[u],i.reshape(-1,3),None))
def comps(q):
    u,i=np.unique((q['p']*1e4).round().astype(int),axis=0,return_inverse=True);G=i.ravel()[q['t']];n,lab=cc(coo_matrix((np.ones(len(G)*2),(np.r_[G[:,0],G[:,1]],np.r_[G[:,1],G[:,2]])),shape=(len(u),len(u))),False);l=lab[G[:,0]];return [q['t'][l==k] for k in range(n)]
A1=real(1);A0=real(0);pick=lambda A,m,b:next(q for q in A if q['mat']==m and q['bone']==b)
# ---------------------------------------------------------------- body, fin and engines
q=pick(A0,'skA','body');P,N,T=q['p'],q['n']/np.linalg.norm(q['n'],axis=1,keepdims=True),q['t'];c=P[T].mean(1);eng=np.abs(c[:,0])>1.6
for s,L in((1,'L'),(-1,'R')):add('Nacelle_'+L,'Livery_White',P,N,T[eng&(c[:,0]*s>0)])
T=T[~eng];ink=(np.abs(q['uv'][T]-swatches()[1]).max(2).max(1)<1e-6);INKT=T[ink];C=P[T].mean(1);fn=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]);fn/=np.linalg.norm(fn,axis=1,keepdims=True)+1e-12
print('winding against normals',round(float(((fn*N[T].mean(1)).sum(1)<0).mean()),3));SIDE=np.where(fn[:,0]>.12,1,np.where(fn[:,0]<-.12,-1,0));SIDE[np.sign(C[:,0])!=SIDE]=0
def outline(z0,z1,y0,y1,r,st=.07,k=4):
    o=[];
    for sx,sy,a0 in((1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)):
        for i in range(k):a=math.radians(a0+90*i/(k-1));o.append(((z0+z1)/2+sx*((z1-z0)/2-r)+r*math.cos(a),(y0+y1)/2+sy*((y1-y0)/2-r)+r*math.sin(a)))
    o=np.array(o);pts=[]
    for a,b in zip(o,np.roll(o,-1,0)):n=max(1,int(np.linalg.norm(b-a)/st));pts+=[a+(b-a)*i/n for i in range(n)]
    return np.array(pts)
grow=lambda q,g:(lambda c,e:c+(q-c)*(e+g)/e)((q.min(0)+q.max(0))/2,(q.max(0)-q.min(0))/2)
def on(z,y,s,back=0):
    k=np.where((SIDE==s)&(P[T][:,:,2].min(1)<=z)&(P[T][:,:,2].max(1)>=z)&(P[T][:,:,1].min(1)<=y)&(P[T][:,:,1].max(1)>=y))[0];best=None
    for i in k:
        a,b,c=P[T[i]];d=(b[2]-a[2])*(c[1]-a[1])-(c[2]-a[2])*(b[1]-a[1])
        if abs(d)<1e-12:continue
        u=((z-a[2])*(c[1]-a[1])-(c[2]-a[2])*(y-a[1]))/d;v=((b[2]-a[2])*(y-a[1])-(z-a[2])*(b[1]-a[1]))/d
        if u<-1e-4 or v<-1e-4 or u+v>1.0001:continue
        w=np.array([1-u-v,u,v]);p=w@P[T[i]];n=w@N[T[i]]
        if best is None or abs(p[0])>abs(best[0][0]):best=(p,n/np.linalg.norm(n))
    return best
# doors: kept clear of the window rows, each with the window that is there already
DS={'Door_Pax_L':(-3.33,-2.57,-.66,.70,1),'Door_Crew_L':(2.58,3.235,-.68,.60,1),'Door_Crew_R':(2.58,3.235,-.68,.60,-1),'Door_Exit_R':(-3.22,-2.68,-.24,.62,-1)}
from kandu_airframe import _H,soft
CD=_H['door'];HO=[]
for k,(a,b,c_,d,s) in list(DS.items()):
    if 'Crew' in k:DS[k]=(CD[0][0],CD[3][0],CD[0][1],CD[1][1],s);HO.append((soft(CD,.07,4,.07),s))
    else:HO.append((outline(a,b,c_,d,.11),s))
KIND=list(DS)
P1,N1,T1,got=split(P,N,T,SIDE,HO);isk={tuple(sorted(x)) for x in INKT.tolist()};ink=np.array([tuple(sorted(x)) in isk for x in T1.tolist()]);add('Fuselage','Livery_White',P1,N1,T1[~ink]);add('Fuselage','Window_Frame_Black',P1,N1,T1[ink])
INS=.045
def ribbon(node,mat,a,b,n,flip=False):
    a,b,n=map(np.asarray,(a,b,n));m=len(a);p=np.r_[a,b];i=np.arange(m);j=(i+1)%m;t=np.r_[np.c_[i,j,i+m],np.c_[j,j+m,i+m]];n=np.r_[n,n];e=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]]);bad=(e*n[t].mean(1)).sum(1)<0;t[bad]=t[bad][:,::-1];add(node,mat,p,n,t)
def edge(o,s):   # places on the skin along an outline
    r=[on(z,y,s) for z,y in o];assert all(x is not None for x in r),('off the skin',s,[tuple(np.round(o[i],3)) for i,x in enumerate(r) if x is None]);return np.array([x[0] for x in r]),np.array([x[1] for x in r])
def across(p,n):c=p.mean(0);d=p-c;d-=n*(d*n).sum(1,keepdims=True);return d/(np.linalg.norm(d,axis=1,keepdims=True)+1e-9)
def ring(p,n,w):return p+across(p,n)*w
# window openings of the airframe, as ordered rings with the normal of the skin
tr=cKDTree(P);WIN=[]
for l in loops([dict(p=P,t=T)]):
    if len(l)<10 or l[:,2].min()<-3.3 or l[:,2].max()>4.2 or l[:,1].min()<-.2 or l[:,1].max()>.8:continue
    n=N[tr.query(l)[1]];c=l.mean(0);m=n.mean(0);m/=np.linalg.norm(m);u=np.cross(m,[0,1.,0]);u/=np.linalg.norm(u);v=np.cross(u,m);k=np.argsort(np.arctan2((l-c)@v,(l-c)@u));WIN.append((l[k],n[k]))
WIN=[w for w in WIN if w[0][:,2].min()<3.2]+head()[3]
print('windows',len(WIN),[tuple(w[0].mean(0).round(2)) for w in WIN])
def owner(c):
    for k,(a,b,lo,hi,s) in DS.items():
        if a<c[2]<b and lo<c[1]<hi and np.sign(c[0])==s and abs(c[0])>.62 and ('Crew' not in k or c[2]<b-max(0,c[1]-.2)*.52):return k
for p,n in WIN:
    c=p.mean(0);k=owner(c);cab=c[2]<2.3;node=k or 'Cabin_Window_Bezels';mat='Cabin_Window_Bezel' if cab else 'Window_Frame_Black'
    out=-across(p,n);ribbon(node,mat,p-n*.002,ring(p,n,.012)-n*INS,out);ribbon(node,mat,ring(p,n,.010)-n*(INS+.004),ring(p,n,.045)-n*(INS+.004),-n);ribbon(k or 'Fuselage_Window_Frames','Seam_Gray' if cab else 'Window_Frame_Black',ring(p,n,.012)+n*.002,p+n*.002,n)
    q=ring(p,n,.003)-n*.018;m=len(q);q=np.r_[q,[q.mean(0)]];nn=np.r_[n,[n.mean(0)/np.linalg.norm(n.mean(0))]];i=np.arange(m);t=np.c_[i,(i+1)%m,np.full(m,m)];e=np.cross(q[t[:,1]]-q[t[:,0]],q[t[:,2]]-q[t[:,0]]);bad=(e*nn[t].mean(1)).sum(1)<0;t[bad]=t[bad][:,::-1];add(k or 'Window_Glass','Window_Glass',q,nn,t)
for (o,s),k,g in zip(HO,KIND,got):
    p,n=edge(o,s);d=grow(o,-.009);pd,nd=edge(d,s);f='Frame_'+k[5:];ribbon(f,'Seam_Gray',ring(p,n,.010)+n*.003,p+n*.003,n);ribbon(f,'Cabin_Door',p,p-n*INS,-across(p,n))
    c1=P1[g].mean(1);add(k,'Livery_White',P1,N1,g);ribbon(k,'Livery_White',pd,pd-nd*.02,across(pd,nd));ribbon(k,'Cabin_Door',pd-nd*.02,pd-nd*INS,across(pd,nd));add(k,'Cabin_Door',P1-N1*INS,-N1,g[:,::-1])
# ---------------------------------------------------------------- lining: the same smooth shape a little inside
CW,CA=2.42,-3.52;C1=P1[T1].mean(1);f1=np.cross(P1[T1[:,1]]-P1[T1[:,0]],P1[T1[:,2]]-P1[T1[:,0]]);sel=(C1[:,2]>CA)&(C1[:,2]<4.35)&(np.abs(C1[:,0])<.95)&(C1[:,1]<1.02)
for k,m in((C1[:,2]<CW,'Cabin_Wall'),(C1[:,2]>=CW,'Cockpit_Liner')):add('Cabin_Liner',m,P1-N1*INS,-N1,T1[sel&k][:,::-1])
# ---------------------------------------------------------------- the inside that was already there, kept within the lining
zg=np.arange(-5,4.7,.12);yg=np.arange(-1.1,1.0,.04);WT=np.zeros((len(zg),len(yg)));TOP=np.zeros(len(zg));BOT=np.zeros(len(zg));bod=[dict(p=P,t=T[(np.abs(C[:,0])<1)&(C[:,1]<1.05)])]
for i,z in enumerate(zg):
    e=cut(bod,z+1e-4);TOP[i],BOT[i]=e[:,1].max(),e[:,1].min();s=[np.abs(e[np.abs(e[:,1]-y)<.05][:,0]).max() if (np.abs(e[:,1]-y)<.05).any() else np.nan for y in yg];s=np.array(s);k=~np.isnan(s);WT[i]=np.interp(yg,yg[k],s[k])
from scipy.interpolate import RegularGridInterpolator as RG
FW=RG((zg,yg),WT,bounds_error=False,fill_value=None)
def fit(p,g=.06):
    p=p.copy();z=np.clip(p[:,2],zg[0],zg[-1]);p[:,1]=np.clip(p[:,1],np.interp(z,zg,BOT)+g,np.interp(z,zg,TOP)-g);l=np.maximum(.03,FW(np.c_[z,np.clip(p[:,1],yg[0],yg[-1])])-g);p[:,0]=np.clip(p[:,0],-l,l);return p
FW0=.0;moved=0;KEEP=('Cabin_Bulkheads','Cabin_Ceiling','Cabin_Floor','Cabin_Seats','Cockpit_Headsets','Cockpit_Interior','Cockpit_Screens')
for q in O:
    n=q['node'];p=q['p'].copy();t=q['t']
    if n not in KEEP or q['mat'] in('Hold_Lining','Floor_Underside'):continue
    if n.startswith('Cockpit'):p[:,2]+=FW0;p[:,1]=-.68+(p[:,1]+.68)*(1.02 if 'Headset' in n else 1.16)
    if n=='Cabin_Floor' and q['mat']=='Cockpit_Floor':p[p[:,2]>3.9,2]+=.25
    if n=='Cabin_Floor' and q['mat']=='Cabin_Carpet':p[p[:,2]<-3.3,2]=-3.5
    if n=='Cabin_Bulkheads':
        c=p[t].mean(1);k=c[:,2]<3.2;t=t[k];p[p[:,2]<-3.3,2]-=.08
        if not len(t):continue
    a=fit(p);moved+=(np.abs(a-p).max(1)>.03).sum();add(n,q['mat'],a,q['n'],t)
print('inside vertices moved more than 3 cm:',moved)
# ---------------------------------------------------------------- wings and tail
def take(A,m,b,node,mat,sel=None):
    q=pick(A,m,b);t=q['t'];t=t if sel is None else t[sel(q['p'][t].mean(1))];add(node,mat,q['p'],q['n'],t)
take(A0,'skB','body','Wing','Livery_White',lambda c:(c[:,1]>.3)&(c[:,2]>-5));take(A0,'skB','body','Stabilizer_H','Livery_White',lambda c:c[:,2]<-7)
SHADE={'white':'Livery_White','grey':'Metal_Gray','dark':'Gear_Dark','rubber':'Rubber','prop':'Prop_Black','tip':'Prop_Tip_Yellow','exh':'Metal_Dark','red':'Light_Red','green':'Light_Green'}
def shade(c):
    r,g,b=c
    if r>200 and g<90:return 'red'
    if g>150 and r<90:return 'green'
    if r>190 and g>140 and b<90:return 'tip'
    if r>b+25 and r<160:return 'exh'
    l=(r+g+b)/3;return 'white' if l>192 else 'grey' if l>95 else 'dark' if l>40 else 'rubber'
def det(b,node,ts=None,A=A1,over={}):
    q=pick(A,'det',b)
    for t in ([q['t']] if ts is None else ts):
        s=np.array([shade(x) for x in q['c'][t[:,0]]])
        for k in np.unique(s):add(node,over.get(k,SHADE[k]),q['p'],q['n'],t[s==k])
Bq=pick(A1,'det','body');Bq['t']=Bq['t'][~((Bq['c'][Bq['t'][:,0]]==(27,28,29)).all(1)&(np.abs(Bq['p'][Bq['t']].mean(1)-(0,.35,3.7))<(9,.75,.62)).all(1)&(np.arange(len(Bq['t']))>8000))];kept=[]
for t in comps(Bq):
    if not len(t):continue
    p=Bq['p'][t.ravel()];lo,hi=p.min(0),p.max(0)
    if hi[1]<-1.02 and np.abs(lo[0])>.2 or lo[1]<-1.12:continue        # floats, their struts and ropes, the ladder
    if lo[2]>2.0 and hi[1]<-.85:continue                               # front fittings of the floats
    if np.abs(p[:,0]).max()<.8 and lo[1]>-.86 and hi[1]<.4 and 2.3<lo[2] and hi[2]<4.2 and np.abs(p[:,0]).min()<.68 and len(t)>30:continue   # its own seats and pedals
    if np.abs(p[:,0]).max()<.80 and 1.7<p[:,2].mean()<3.7 and hi[1]<.9 and np.abs(p[:,0]).max()>.02 and lo[1]>-.95 and p[:,1].mean()>-.92:continue     # and what the pilots of the original use
    if len(t)>2000 or (hi[2]-lo[2]<.02 and hi[1]-lo[1]>1.2):      # window surrounds and walls inside: only the posts of the windscreen stay
        continue
    kept.append(t)
# two dark boxes behind the pilots of the original would stand in the way of the doors
kept=[t for t in kept if not(2.4<(c:=Bq['p'][t.ravel()].mean(0))[2]<2.95 and .15<abs(c[0])<.6 and c[1]<-.3)]
for k in {owner(Bq['p'][t.ravel()].mean(0)) for t in kept}:det('body',k or 'Airframe_Details',[t for t in kept if owner(Bq['p'][t.ravel()].mean(0))==k])
for L in 'LR':
    for b,node in(('flap'+L,'Flap_'+L),('vane'+L,'FlapVane_'+L),('ail'+L,'Aileron_'+L)):take(A0,'skB',b,node,'Livery_White');det(b,node);PIV[node]=(None,b)
    det('prop'+L,'Prop_'+L);PIV['Prop_'+L]=(None,'prop'+L)
    for i in range(3):det('b%s%d'%(L,i),'Prop_'+L,over=dict(dark='Prop_Black',rubber='Prop_Black'))
take(A0,'skB','elev','Elevator','Livery_White');det('elev','Elevator');take(A0,'skB','etab','Elevator','Livery_White');PIV['Elevator']=(None,'elev')
take(A0,'skA','rud','Rudder','Livery_White');take(A0,'skA','rtab','Rudder','Livery_White');det('rud','Rudder');PIV['Rudder']=(None,'rud')
from kandu_airframe import D as KD
for n,(o,b) in list(PIV.items()):
    x=np.array(KD['piv'][b][0],float)*[-1,1,-1];PIV[n]=(x,np.eye(3))
x,lean,_=rudder();PIV['Rudder']=(x,np.array([[1,0,0],[0,math.cos(lean),-math.sin(lean)],[0,math.sin(lean),math.cos(lean)]]))
# ---------------------------------------------------------------- wheels: two legs out of the fairings, a fork at the nose; fixed, as on the real one
GY=-2.12;K=airkit;MW=np.array([1.80,GY+.40,-.36]);NW=np.array([0,GY+.33,4.02])
def section(c,ch,th,ax):   # smooth strut section round c, chord along z
    f=np.array([[.5,0],[.42,.42],[.22,.88],[-.06,1.],[-.32,.62],[-.5,.06],[-.5,-.06],[-.32,-.62],[-.06,-1.],[.22,-.88],[.42,-.42]]);u=np.cross(ax,[0,0,1.]);u/=np.linalg.norm(u);return c+np.outer(f[:,0]*ch,[0,0,1.])+np.outer(f[:,1]*th/2,u)
for s,L in((1,'L'),(-1,'R')):
    g='Gear_Main_'+L;a=np.array([s*.74,-.93,-.17]);b=np.array([s*1.58,GY+.47,-.36]);d=(b-a)/np.linalg.norm(b-a)
    K.loft(g,'Livery_White',[section(a+(b-a)*k,ch,th,d) for k,ch,th in((0,.62,.17),(.12,.50,.145),(.5,.40,.12),(1,.30,.10))],crease=50)
    w=MW*[s,1,1];K.tube(g,'Metal',[(-.02,.055),(.17,.055)],(w[0]-s*(.24 if s>0 else -.24) if 0 else (b[0]-.02 if s>0 else w[0]),w[1],w[2]),'x',14);K.ball(g,'Livery_White',np.array([b[0],GY+.42,-.36]),(.085,.11,.13))
    K.tube(g,'Metal',[(-.05,.15),(.05,.15)],(w[0]-s*.08,w[1],w[2]),'x',18);K.wheel(g,tuple(w),.40,.27);K.tube(g,'Metal_Gray',[(-.142,.03),(-.142,.13),(-.10,.19),(.10,.19),(.142,.13),(.142,.03)],tuple(w),'x',18)
    K.tube(g,'Rubber',[(0,.012),(1,.012)],(0,0,0),'z',6) if 0 else None
K.tube('Gear_Nose','Livery_White',[(NW[1]+.50,.075),(-.86,.085)],(0,0,NW[2]+.02),'y',16);K.tube('Gear_Nose','Metal',[(NW[1]+.40,.05),(NW[1]+.52,.05)],(0,0,NW[2]+.02),'y',14)
K.box('Gear_Nose','Livery_White',(-.15,NW[1]+.36,NW[2]-.06),(.15,NW[1]+.43,NW[2]+.10))
for s in(1,-1):K.box('Gear_Nose','Livery_White',(s*.135-.02,NW[1]-.05,NW[2]-.05),(s*.135+.02,NW[1]+.40,NW[2]+.06))
K.wheel('Gear_Nose',tuple(NW),.33,.21);K.tube('Gear_Nose','Metal_Gray',[(-.115,.02),(-.115,.11),(-.07,.15),(.07,.15),(.115,.11),(.115,.02)],tuple(NW),'x',16);K.tube('Gear_Nose','Metal',[(-.16,.03),(.16,.03)],tuple(NW),'x',10)
K.tube('Gear_Nose','Livery_White',[(-1.05,.17),(-.97,.19),(-.86,.12)],(0,0,NW[2]+.02),'y',18)
for n,l in K.MESH.items():
    for m,p,nn,t in l:add(n,m,p,nn,t)
# ---------------------------------------------------------------- doors open about their front or rear edge, as before
ANIM={}
for k,(a,b,lo,hi,s) in DS.items():
    for w in('_Open','_Close'):
        an=next(x for x in JO['animations'] if x['name']==k+w);ch=an['channels'][0];sm=an['samplers'][ch['sampler']];ANIM[k+w]=[(k,'rotation',acco(sm['input']).ravel(),acco(sm['output']))]
    n=JO['nodes'][PAR[NO[k][0]]];o=np.array(n['translation'],float);old=np.concatenate([q['p'] for q in O if q['node']==k]);near=0 if abs(o[2]-old[:,2].min())<abs(o[2]-old[:,2].max()) else 1
    if k=='Door_Exit_R':o=np.array([on((a+b)/2,hi-.02,s)[0][0],hi,(a+b)/2])
    else:z=(a,b)[near];o=np.array([on(z,.05,s)[0][0]+s*.015,.05,z])
    R=n.get('rotation');F=np.eye(3)
    if R:x,y,z_,w=R;F=np.array([[1-2*(y*y+z_*z_),2*(x*y-z_*w),2*(x*z_+y*w)],[2*(x*y+z_*w),1-2*(x*x+z_*z_),2*(y*z_-x*w)],[2*(x*z_-y*w),2*(y*z_+x*w),1-2*(x*x+y*y)]])
    PIV[k]=(o,F);print(k,'hinge',o.round(2),'rotated frame',bool(R))
a=np.linspace(0,2*math.pi,9);ANIM['PropSpin']=[(n,'rotation',a/(2*math.pi),np.c_[a*0,a*0,-np.sin(a/2),np.cos(a/2)]) for n in('Prop_L','Prop_R')]
# ---------------------------------------------------------------- materials and writing
fl=lambda n,c,r,m,**k:dict(name=n,pbrMetallicRoughness=dict(baseColorFactor=[*c,1],roughnessFactor=r,metallicFactor=m),**k);OM={m['name']:m for m in JO['materials']}
for x in(fl('Gear_Dark',(.07,.075,.08),.7,.2),fl('Metal_Gray',(.42,.44,.46),.45,.5),fl('Cabin_Door',(.62,.63,.63),.7,0),fl('Metal_Dark',(.16,.12,.10),.5,.6),fl('Seam_Gray',(.25,.26,.28),.7,0)):OM.setdefault(x['name'],x)
used=sorted({x[0] for l in M.values() for x in l});assert not set(used)-set(OM),set(used)-set(OM);mats=[json.loads(json.dumps(OM[n])) for n in used]
allp=np.concatenate([x[1] for l in M.values() for x in l]);GO=float(-allp[:,1].min())
write(OUT,'TwinOtter',M,PIV,ANIM,mats,{},{},dict(ground_offset_m=round(GO,3),length_m=15.77),'Outside: Kandu seaplane by apo, used with permission, on wheels',{'Prop_L':'Nacelle_L','Prop_R':'Nacelle_R'})
liv=np.concatenate([x[1] for n in('Fuselage','Rudder') for x in M[n] if x[0]=='Livery_White']);print('tris',sum(len(x[3]) for l in M.values() for x in l),{k:sum(len(x[3]) for x in l) for k,l in M.items() if sum(len(x[3]) for x in l)>1200},'ground',round(GO,3),'nose',allp[:,2].max().round(3),'livery',dict(zmin=liv[:,2].min().round(3),zmax=liv[:,2].max().round(3),ymin=liv[:,1].min().round(3),ymax=liv[:,1].max().round(3)))
