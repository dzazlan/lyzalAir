"""Airbus A320 for Lyzal Air.
Outside, engines, wheels and their movements: the model "AIRBUS A320" by drcrazzie (Sketchfab, CC BY 4.0), with real window and door openings cut into the skin.
Inside: the walk-in cabin, cockpit, holds and doors the game already had.
Usage: python3 build-a320.py a320.pkl (from extract-a320.py) textures-folder old.glb out.glb"""
import bpy,sys,json,math,pickle,numpy as np,cv2
from artkit import *
from artkit import write
from glbkit import scene,cut
from gl import load
PK,TX,OLD,OUT=sys.argv[1:5];D=pickle.load(open(PK,'rb'));DY,DZ=-3.94,-1.2
G3=np.array([[-1.,0,0],[0,0,1],[0,1,0]]);OFF=np.array([0,DY,DZ]);game=lambda v:np.asarray(v,float)@G3.T+OFF
JO,BO=load(OLD);NO={n['name']:(i,n) for i,n in enumerate(JO['nodes'])};O=scene(OLD);PAR={c:i for i,n in enumerate(JO['nodes']) for c in n.get('children',[])}
def acco(i):
    a=JO['accessors'][i];v=JO['bufferViews'][a['bufferView']];n={'SCALAR':1,'VEC3':3,'VEC4':4,'VEC2':2}[a['type']];return np.frombuffer(BO,'<f4',a['count']*n,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,n)
S=2048;IM={k:cv2.resize(cv2.imread(f'{TX}/{k}_RI001_Base.png'),(S,S),interpolation=cv2.INTER_AREA)[:,:,::-1] for k in('1001','1002','1003','1004')}
M={};PIV={}
def add(node,mat,p,n,t,uv=None):
    if len(t):
        t=np.asarray(t);u,i=np.unique(t,return_inverse=True);p,n,t=p[u],n[u],i.reshape(-1,3);k=np.c_[(p*2e4).round(),(n*60).round()].astype(np.int64);_,f,j=np.unique(k,axis=0,return_index=True,return_inverse=True);j=j.ravel();t=j[t];ok=(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2]);M.setdefault(node,[]).append((mat,p[f],n[f],t[ok],None))
# ---------------------------------------------------------------- the source, triangle by triangle, with the colour of the artist's picture
Q=[]
for q in D['parts']:
    T=q['T'];P=game(q['v'][q['lv']]);N=q['ln']@G3.T;c=q['uv'][T].mean(1)%1;col=np.zeros((len(T),3),int)
    for m,k in enumerate(q['mats']):w=q['mi']==m;col[w]=IM[k][np.minimum(S-1,((1-c[w,1])*S).astype(int)),np.minimum(S-1,(c[w,0]*S).astype(int))]
    b=np.array([x for x in q['dom']])[q['lv'][T[:,0]]];C=np.zeros((len(T),6))
    for i in np.unique(q['isl']):w=q['isl']==i;v=P[T[w]].reshape(-1,3);C[w]=np.r_[v.min(0),v.max(0)]
    Q.append(dict(name=q['name'],P=P,N=N,T=T,uv=q['uv'],mi=q['mi'],mats=q['mats'],col=col,bone=b,box=C,isl=q['isl'],n=np.array([(q['isl']==i).sum() for i in q['isl']])))
q3=Q[0]
def kind(col,white,dark='Engine_Dark'):
    r,g,b=col.T;red=(r-np.maximum(g,b)>60);lum=col.max(1);blue=(b-r>12)&(lum>110);out=np.full(len(col),white,object);out[(lum>=120)&(lum<186)&~red]='Gear_Metal';out[blue]='Metal';out[(lum<75)&~red]=dark;out[red]='Livery_White';return out
def give(node,q,sel,white='Livery_White',dark='Engine_Dark',X=None,one=None):
    k=kind(q['col'],white,dark);p,n=q['P'],q['N']
    if X is not None:p=p@X[:3,:3].T+X[:3,3];n=n@X[:3,:3].T
    for m in sorted(set(k[sel])):add(node,one or m,p,n,q['T'][sel&(k==m)])
def bone(b,which):   # a bone's movement as a matrix in game axes
    m=D[which][b].astype(float);A=np.eye(4);A[:3,:3]=G3;A[:3,3]=OFF;return A@m@np.linalg.inv(A)
def axis(m):
    R=m[:3,:3];a=math.acos(np.clip((np.trace(R)-1)/2,-1,1));u=np.array([R[2,1]-R[1,2],R[0,2]-R[2,0],R[1,0]-R[0,1]]);return math.degrees(a),u/(np.linalg.norm(u)+1e-12)
head=lambda b:game(D['bones'][b][0])
# ---------------------------------------------------------------- the skin
body=q3['isl']==q3['isl'][np.argmax(q3['n'])];P,N,T0=q3['P'],q3['N'],q3['T'][body];mi=q3['mi'][body];uv=q3['uv']
I2=cv2.imread(f'{TX}/1002_RI001_Base.png').astype(int);H,W=I2.shape[:2];x0,y0=int(.83*W),int(.62*H);R=I2[y0:int(.93*H),x0:int(.97*W)]
g=((abs(R-R.mean(2,keepdims=True)).max(2)<7)&(R.max(2)>95)&(R.max(2)<150)).astype(np.uint8);g=cv2.morphologyEx(g,cv2.MORPH_OPEN,np.ones((5,5),np.uint8));nc,lab,st,_=cv2.connectedComponentsWithStats(g);panes=[]
for i in range(1,nc):
    if st[i][4]<9000 or st[i][2]>400:continue
    c=cv2.approxPolyDP(cv2.findContours((lab==i).astype(np.uint8),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)[0][0],2.5,True)[:,0]+[x0,y0];panes.append(np.c_[c[:,0]/W,1-c[:,1]/H].astype(float))
print('panes',len(panes),[len(x) for x in panes])
w2=np.where(mi==q3['mats'].index('1002'),7,0);P,N,T,gp=split(P,N,T0,w2,[(x,7) for x in panes],co=uv-[1.,3.])
glass=np.concatenate([x for x in gp if len(x)]);print('glass',len(glass),P[glass].reshape(-1,3).min(0).round(2),P[glass].reshape(-1,3).max(0).round(2));add('Window_Glass','Window_Glass',P,N,glass)
fn=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]);fn/=np.linalg.norm(fn,axis=1,keepdims=True)+1e-12;C=P[T].mean(1);SIDE=np.where(fn[:,0]>.12,1,np.where(fn[:,0]<-.12,-1,0));SIDE[np.sign(C[:,0])!=SIDE]=0
rad=C.copy();rad[:,2]=0;dot=(fn*rad).sum(1)/(np.linalg.norm(rad,axis=1)+1e-6);well=((C[:,2]>-3.4)&(C[:,2]<.4)&(C[:,1]<-.45))|((C[:,2]>9.9)&(C[:,2]<13.9)&(C[:,1]<-.9)&(np.abs(C[:,0])<.8))   # wheel bays
out=~(well&((dot<.02)|(np.abs(fn[:,2])>.9)));print('inner faces',(~out).sum())
def on(z,y,s):
    v=P[T];k=np.where((SIDE==s)&out&(v[:,:,2].min(1)<=z)&(v[:,:,2].max(1)>=z)&(v[:,:,1].min(1)<=y)&(v[:,:,1].max(1)>=y))[0];best=None
    for i in k:
        a,b,c=P[T[i]];d=(b[2]-a[2])*(c[1]-a[1])-(c[2]-a[2])*(b[1]-a[1])
        if abs(d)<1e-12:continue
        u=((z-a[2])*(c[1]-a[1])-(c[2]-a[2])*(y-a[1]))/d;v_=((b[2]-a[2])*(y-a[1])-(z-a[2])*(b[1]-a[1]))/d
        if u<-1e-4 or v_<-1e-4 or u+v_>1.0001:continue
        w=np.array([1-u-v_,u,v_]);p=w@P[T[i]];n=w@N[T[i]]
        if best is None or abs(p[0])>abs(best[0][0]):best=(p,n/np.linalg.norm(n))
    return best
def outline(cz,cy,w,h,r,k=4,st=.12):
    o=[]
    for sx,sy,a0 in((1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)):
        for i in range(k):a=math.radians(a0+90*i/(k-1));o.append((cz+sx*(w/2-r)+r*math.cos(a),cy+sy*(h/2-r)+r*math.sin(a)))
    o=np.array(o);pts=[]
    for a,b in zip(o,np.roll(o,-1,0)):n=max(1,int(np.linalg.norm(b-a)/st));pts+=[a+(b-a)*i/n for i in range(n)]
    return np.array(pts)
grow=lambda q,g:(lambda c,e:c+(q-c)*(e+g)/e)((q.min(0)+q.max(0))/2,(q.max(0)-q.min(0))/2)
def islands(p,t):
    u,w=np.unique((p*1e3).round().astype(int),axis=0,return_inverse=True);w=w.ravel();par=np.arange(len(u))
    def fd(a):
        while par[a]!=a:par[a]=par[par[a]];a=par[a]
        return a
    for a,b,c in w[t]:par[fd(b)]=fd(a);par[fd(c)]=fd(a)
    r=np.array([fd(i) for i in w]);return [p[r==k] for k in np.unique(r[np.unique(t)])]
CW=12.65;wins=[]
for q in O:
    if q['node']=='Window_Glass':
        for e in islands(q['p'],q['t']):
            c=(e.min(0)+e.max(0))/2;s=e.max(0)-e.min(0)
            if c[2]<CW and s[2]<.5:wins.append((round(float(c[2]),2),round(float(c[1]),2),1 if c[0]>0 else -1,round(float(s[2]),2),round(float(s[1]),2)))
wins=sorted(set(wins));print('windows',len(wins),wins[:2])
DOORS={}
for q in O:
    if q['node'].startswith('Door_') and q['mat']=='Livery_White':e=q['p'];DOORS[q['node']]=(e.min(0),e.max(0),1 if e[:,0].mean()>0 else -1)
HO=[];KIND=[]
for k,(lo,hi,s) in DOORS.items():HO.append((outline((lo[2]+hi[2])/2,(lo[1]+hi[1])/2,hi[2]-lo[2],hi[1]-lo[1],.10,st=.07),s));KIND.append(k)
dw={}
for q in O:
    if q['node'] in DOORS and q['mat']=='Window_Glass':e=q['p'];c=(e.min(0)+e.max(0))/2;z=e.max(0)-e.min(0);dw[q['node']]=outline(c[2],c[1],z[2],z[1],.08)
WO=[(outline(z,y,w,h,min(w,h)*.38),s) for z,y,s,w,h in wins if not any(k in dw and DOORS[k][2]==s and DOORS[k][0][2]<z<DOORS[k][1][2] and DOORS[k][0][1]<y<DOORS[k][1][1] for k in DOORS)]
P1,N1,T1,got=split(P,N,T[out],SIDE[out],HO+WO);cc=P1[T1].mean(1);f1=np.cross(P1[T1[:,1]]-P1[T1[:,0]],P1[T1[:,2]]-P1[T1[:,0]]);bad=np.zeros(len(T1),bool)
add('Fuselage','Livery_White',P1,N1,T1);add('Fuselage','Gear_Dark',P,N,T[~out])
def strip(node,mat,q0,i0,q1,i1,s,outw,flatn=False):
    a=[];b=[];na=[]
    for (z0,y0),(z1,y1) in zip(q0,q1):
        A0=on(z0,y0,s);B0=on(z1,y1,s)
        if A0 is None or B0 is None:print('off skin',node,z0,y0);return
        a.append(A0[0]-A0[1]*i0);b.append(B0[0]-B0[1]*i1);na.append(A0[1])
    a,b,na=map(np.array,(a,b,na));m=len(a);p=np.r_[a,b];i=np.arange(m);j=(i+1)%m;t=np.r_[np.c_[i,j,i+m],np.c_[j,j+m,i+m]]
    if flatn:n=np.r_[na,na]
    else:c=a.mean(0);n=a-c;n-=na*(n*na).sum(1,keepdims=True);n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9;n=np.r_[n,n]*(1 if outw else -1)
    e=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]]);b_=(e*n[t].mean(1)).sum(1)<0;t[b_]=t[b_][:,::-1];add(node,mat,p,n,t)
def pane(node,q,s,ins):
    p=[];n=[]
    for z,y in q:a=on(z,y,s);p.append(a[0]-a[1]*ins);n.append(a[1])
    p=np.array(p);n=np.array(n);m=len(p);p=np.r_[p,[p.mean(0)]];n=np.r_[n,[n.mean(0)]];i=np.arange(m);t=np.c_[i,(i+1)%m,np.full(m,m)];e=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]]);b=(e*n[t].mean(1)).sum(1)<0;t[b]=t[b][:,::-1];add(node,'Window_Glass',p,n,t)
for q,s in WO:strip('Fuselage_Window_Frames','Seam_Gray',grow(q,.016),-.003,q,-.003,s,False,True);strip('Fuselage_Window_Frames','Cabin_Window_Bezel',q,0,q,.05,s,False);pane('Window_Glass',q,s,.022)
for (q,s),k in zip(HO,KIND):
    d=grow(q,-.008);strip('Frame_'+k[5:],'Seam_Gray',grow(q,.012),-.004,q,-.004,s,False,True);strip('Frame_'+k[5:],'Seam_Gray',q,0,q,.085,s,False)
    pd,nd,_,gd=split(P,N,T[out],SIDE[out],[(d,s)]);tt=gd[0]
    if k in dw:p2,n2,t2,_=split(pd,nd,tt,np.full(len(tt),s),[(dw[k],s)]);add(k,'Livery_White',p2,n2,t2);strip(k,'Cabin_Window_Bezel',dw[k],0,dw[k],.06,s,False);pane(k,dw[k],s,.022)
    else:add(k,'Livery_White',pd,nd,tt)
    strip(k,'Livery_White',d,0,d,.07,s,True)
# ---------------------------------------------------------------- the inside the game already had, kept within the skin; new lining round the pilots
hull=[dict(p=P,t=T[out&(dot>.25)&(np.hypot(C[:,0],C[:,1])<2.03)])];zg=np.arange(-18,16.2,.2);yg=np.arange(-1.9,2.,.05);WT=np.zeros((len(zg),len(yg)));TOP=np.zeros(len(zg));BOT=np.zeros(len(zg))
for i,z in enumerate(zg):
    c=cut(hull,z+1e-4)
    if len(c):TOP[i],BOT[i]=c[:,1].max(),c[:,1].min();e=c[np.argsort(c[:,1])];WT[i]=np.interp(yg,e[:,1],np.abs(e[:,0]))
for i,z in enumerate(zg):   # under the floor the wing's fairing hides the hull: it goes on as a round tube there
    if -9<z<10.6:BOT[i]=-1.93;l=yg<-.45;WT[i][l]=np.sqrt(np.maximum(0,1.95**2-yg[l]**2))
from scipy.interpolate import RegularGridInterpolator as RG
FW=RG((zg,yg),WT,bounds_error=False,fill_value=None)
def fit(p,g=.07):
    p=p.copy();z=np.clip(p[:,2],zg[0],zg[-1]);p[:,1]=np.clip(p[:,1],np.interp(z,zg,BOT)+g,np.interp(z,zg,TOP)-g);l=np.maximum(.03,FW(np.c_[z,np.clip(p[:,1],yg[0],yg[-1])])-g);p[:,0]=np.clip(p[:,0],-l,l);return p
KEEP=('Cabin_','Cargo_Containers','Cockpit_Interior','Cockpit_Screens','Lav_','Galleys');mv={}
for q in O:
    n=q['node'];p=q['p']*[.965 if n not in DOORS else 1,1,1]   # this hull is a little slimmer than the old one
    if n.startswith(KEEP) and not(n=='Cabin_Liner' and q['mat']=='Cockpit_Liner'):
        a=fit(p,.012 if n=='Cabin_Window_Bezels' else .045 if n=='Cabin_Liner' else .07);k=np.abs(a-p).max(1)
        if (k>.03).any():mv[n]=(int((k>.03).sum()),round(float(k.max()),2))
        add(n,q['mat'],a,q['n'],q['t'])
    elif n.startswith('Door_') and q['mat'] not in('Livery_White','Window_Glass'):add(n,q['mat'],fit(p,.045) if n in DOORS else p,q['n'],q['t'])
print('inside moved',mv)
ck=out&(C[:,2]>CW-.02)&(C[:,2]<15.75)&(C[:,1]>-1.75);pl=P-N*.05;pl[:,2]=P[:,2];add('Cabin_Liner','Cockpit_Liner',pl,-N,T[ck][:,::-1])
for n in list(M):
    if n.startswith('Door_'):t=np.array(JO['nodes'][PAR[NO[n][0]]]['translation'],float);PIV[n]=(t,np.eye(3))
# ---------------------------------------------------------------- the other fixed parts, by where they are
bx=q3['box'];mx=np.abs((bx[:,0]+bx[:,3])/2);rest=~body&(q3['bone']=='Fuselage');z=bx-np.array([0,0,0,0,0,0])
rud=rest&(mx<.02)&(bx[:,1]>1.2)&(bx[:,5]<-17.3);fin=rest&(mx<.02)&(bx[:,1]>1.2)&~rud&(bx[:,4]>4);hs=rest&(bx[:,5]<-15)&(mx>1);eng=rest&(mx>5.3)&(mx<6.3)&(bx[:,1]<-.7)&(bx[:,4]-DY<3.45)&(np.abs(bx[:,3]-bx[:,0])<2.4);wg=rest&(mx>1.8)&~eng&~hs;small=rest&~(rud|fin|hs|eng|wg)
give('Stabilizer_V',q3,fin);give('Rudder',q3,rud);give('Stabilizer_H',q3,hs);give('Fuselage',q3,small)
for s,L in((1,'L'),(-1,'R')):
    sd=(bx[:,0]+bx[:,3])*s>0;give('Wing_'+L,q3,wg&sd,'Wing_Gray');q3['col'][eng&sd&(q3['col'].max(1)>=75)&((q3['col'][:,2]-q3['col'][:,0])<=12)]=230;cc=q3['P'][q3['T']].mean(1);q3['col'][eng&sd&(np.hypot(cc[:,0]-s*5.9,cc[:,1]+2.17)>.93)&(cc[:,2]>.75)&((q3['col'][:,2]-q3['col'][:,0])<=12)]=230;give('Nacelle_'+L,q3,eng&sd)
q8=Q[[q['name'] for q in Q].index('008')];h8=(q8['bone']=='Fuselage');give('Stabilizer_H',q8,h8)
for s,L in((1,'L'),(-1,'R')):
    slat=np.char.startswith(q8['bone'].astype(str),'FrontFlaps')&np.char.endswith(q8['bone'].astype(str),'.'+L);give('Wing_'+L,q8,slat,'Wing_Gray')
def moving(node,q,sel,white,drop=0.,pick=None):   # the hinge runs along the front edge; drop = how far below it the real pivot is
    give(node,q,sel,white);p=q['P'][q['T'][sel&(pick if pick is not None else True)]].reshape(-1,3);x=np.abs(p[:,0]);lo,hi=x.min(),x.max();e=[]
    for a in(lo,hi):f=p[np.abs(x-a)<.03*(hi-lo)+.02];e.append(f[f[:,2]>f[:,2].max()-.03].mean(0))
    a,b=e if e[0][0]<e[1][0] else e[::-1];X=(b-a)/np.linalg.norm(b-a);Z=np.array([0,0,1.])-X*X[2];Z/=np.linalg.norm(Z);PIV[node]=((a+b)/2-[0,drop,0],np.stack([X,np.cross(Z,X),Z],1))
B8=q8['bone'].astype(str)
for L in 'LR':
    moving('Flap_Inner_'+L,q8,np.isin(B8,[f'BackFlapsA.{L}',f'BackFlapsA2.{L}']),'Wing_Gray',.55,q8['n']<100);moving('Flap_Outer_'+L,q8,np.isin(B8,[f'BackFlapsB.{L}',f'BackFlapsB2.{L}']),'Wing_Gray',.55,q8['n']<100)
    moving('Aileron_'+L,q8,B8==f'FrontAileron.{L}','Wing_Gray');moving('Elevator_'+L,q8,B8==f'BackAileron.{L}','Livery_White')
    B3=q3['bone'].astype(str);moving('Spoiler_Outer_'+L,q3,B3==f'AirBrake.{L}','Wing_Gray');moving('Spoiler_Inner_'+L,q3,B3==f'AirBrake2.{L}','Wing_Gray')
r=q3['P'][q3['T'][rud]].reshape(-1,3);e=[]
for y in(r[:,1].min()+.25,r[:,1].max()-.25):f=r[np.abs(r[:,1]-y)<.3];e.append(np.array([0,f[:,1].mean(),f[:,2].max()-.1]))
y=(e[1]-e[0])/np.linalg.norm(e[1]-e[0]);x=np.array([1.,0,0]);PIV['Rudder']=(e[0],np.stack([x,y,np.cross(x,y)],1))
q10=Q[[q['name'] for q in Q].index('010')]
for L in 'LR':k=q10['bone']==f'Engine.{L}';give('Fan_'+L,q10,k,'Metal','Metal_Dark');v=q10['P'][q10['T'][k]].reshape(-1,3);PIV['Fan_'+L]=((v.min(0)+v.max(0))/2,np.eye(3));print('fan',L,PIV['Fan_'+L][0].round(2))
# ---------------------------------------------------------------- wheels and their doors, moved the way the artist moved them
k=np.linspace(0,1,9);e=ease(k);GR=[]
def rigid(node,parts,main,white='Metal',when=k*2,ke=e,shrink=True,dark='Rubber'):
    for q in Q:
        b=q['bone'].astype(str);s=np.isin(b,parts)
        if s.any():give(node,q,s,white,dark)
    a,u=axis(bone(main,'up')@np.linalg.inv(np.eye(4)));m=bone(main,'up');h=head(main);PIV[node]=(h,np.eye(3));print(node,'turns',round(a,1),u.round(2),'off',np.linalg.norm(m[:3,:3]@h+m[:3,3]-h).round(3));GR.append((node,'rotation',when,about(u,a,ke)))
    if shrink:GR.append((node,'scale',np.array([0,1.8,2.]),np.array([[1,1,1],[1,1,1],[.02]*3],float)))
late=(np.array([0,1.,1.25,1.5,1.75,2.]),ease(np.array([0,0,.25,.5,.75,1.])))
for L in 'LR':
    rigid('Gear_Main_'+L,[f'{b}.{L}' for b in('Wheelmain','WheelHingeS1','WheelHingeS2','WheelHingelower','WheelmainTurn')],'Wheelmain.'+L)
    rigid('Gear_Leg_Door_'+L,[f'WheeldoorA.{L}'],'WheeldoorA.'+L,'Livery_White',*[k*2,e],False)
    rigid('Gear_Nose_Door_'+L,[f'NoseWheelDoorB.{L}'],'NoseWheelDoorB.'+L,'Livery_White',*late,False)
    for b,n in(('BTMWheeldoor','004'),('NoseWheelDoorA','007')):   # these are shut whenever the wheels are at rest, up or down
        q=Q[[q['name'] for q in Q].index(n)];give('Belly_Doors',q,q['bone']==f'{b}.{L}','Livery_White',X=bone(f'{b}.{L}','up'))
rigid('Gear_Nose',['NoseWheel','NoseWheelTurn'],'NoseWheel')
q11=Q[[q['name'] for q in Q].index('011')];give('Wing_L',q11,(q11['bone']=='Fuselage')&(q11['box'][:,3]>0),'Metal');give('Wing_R',q11,(q11['bone']=='Fuselage')&(q11['box'][:,0]<0)&(q11['box'][:,3]<=0),'Metal')
ANIM={}
for a in JO['animations']:
    if a['name'].startswith('Door_'):c=a['channels'][0];s=a['samplers'][c['sampler']];ANIM[a['name']]=[(JO['nodes'][c['target']['node']]['name'],c['target']['path'],acco(s['input']).ravel(),acco(s['output']))]
ANIM['GearRetract']=GR;a=np.linspace(0,2*math.pi,9);ANIM['FanSpin']=[(n,'rotation',a/(2*math.pi),np.c_[a*0,a*0,-np.sin(a/2),np.cos(a/2)]) for n in('Fan_L','Fan_R')]
# ---------------------------------------------------------------- materials and file
fl=lambda n,c,r,m:dict(name=n,pbrMetallicRoughness=dict(baseColorFactor=[*c,1],roughnessFactor=r,metallicFactor=m));OM={m['name']:m for m in JO['materials']};NEW={x['name']:x for x in(fl('Gear_Dark',(.10,.10,.105),.8,.1),fl('Gear_Metal',(.55,.56,.58),.5,.3),fl('Engine_Dark',(.03,.03,.035),.7,.2),fl('Metal_Dark',(.12,.12,.13),.45,.6),fl('Wing_Gray',(.62,.64,.67),.45,.15),fl('Metal',(.72,.73,.75),.3,.8),fl('Rubber',(.015,.015,.015),.85,0),fl('Seam_Gray',(.25,.26,.28),.7,0))}
used={x[0] for l in M.values() for x in l};mats=[json.loads(json.dumps(NEW.get(n) or OM[n])) for n in sorted(used)]
gp=np.concatenate([x[1] for n in('Gear_Main_L','Gear_Nose') for x in M[n]]);GO=float(-gp[:,1].min());allp=np.concatenate([x[1] for l in M.values() for x in l])
write(OUT,'A320',M,PIV,ANIM,mats,{},{},dict(ground_offset_m=round(GO,3),length_m=37.57),'Outside: AIRBUS A320 by drcrazzie (CC BY 4.0), changed',{'Fan_L':'Nacelle_L','Fan_R':'Nacelle_R'})
liv=np.concatenate([x[1] for n in('Fuselage','Stabilizer_V','Rudder') for x in M[n] if x[0]=='Livery_White']);print('tris',sum(len(x[3]) for l in M.values() for x in l),{n:sum(len(x[3]) for x in l) for n,l in M.items() if sum(len(x[3]) for x in l)>1500});print('ground',round(GO,3),'nose',allp[:,2].max().round(3),'livery',dict(zmin=liv[:,2].min().round(3),zmax=liv[:,2].max().round(3),ymin=liv[:,1].min().round(3),ymax=liv[:,1].max().round(3)))
