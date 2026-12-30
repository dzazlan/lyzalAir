"""Airbus A400M for Lyzal Air.
Outside: the model "Airbus A400M Atlas" (ZM403) by mgg8 (Sketchfab, CC0), made lighter, with real openings for the ramp, doors and windows.
Inside: the walk-in cargo hold and cockpit the game already had, drawn again to fit that body. Cockpit fittings come from the fleet's old C-130J.
Usage: python3 build-a400m.py source.glb   (needs C-130J.glb: git show 2f3da8e:classic/models/C-130J.glb)"""
import sys,os,pickle
from airkit import *
import airkit as K
from mathutils.bvhtree import BVHTree
from artkit import split
from a400m_source import source
SRC=source(sys.argv[1]);DY=-3.35
GROUND=3.35;FL=-1.72;CEIL=2.08;HF,HB,RE,CE=11.98,-5.0,-10.2,-15.2     # floor; hold front, ramp hinge, ramp end, upper door end
# ---------------------------------------------------------------- the artist's skin, and the smooth body that follows it (for everything inside)
P,N,T=SRC['body'];fit0=[]
from scipy.optimize import least_squares
def ring(z):
    s=P[T][:,:,2]-z-1e-4;q=[]
    for a,b in((0,1),(1,2),(2,0)):
        k=s[:,a]*s[:,b]<0;f=(s[k,a]/(s[k,a]-s[k,b]))[:,None];q.append(P[T][k,a]*(1-f)+P[T][k,b]*f)
    return np.concatenate(q)
for z in(19.5,19.2,18.8,18.3,17.8,17.2,16.5,15.8,15,14,13,11.5,9,6,2,-1.5,-3,-4,-5,-6,-7,-8.5,-10,-11.5,-13,-14.5,-16,-17.5,-18.6,-19.5):
    q=ring(z);w=np.abs(q[:,0]);t,b=q[:,1].max(),q[:,1].min();a=w.max();y=q[:,1]
    f=lambda v:(lambda r:r)((np.abs(w/v[0])**v[4]+np.abs((y-v[1])/np.where(y>v[1],v[2]-v[1],v[1]-v[3]))**v[4])**(1/v[4])-1)
    r=least_squares(f,[a,(t+b)/2,t,b,2.2],bounds=([a*.9,b+.05*(t-b),b+.5*(t-b),b-.1,1.6],[a*1.1,t-.05*(t-b),t+.1,b+.5*(t-b),5]));fit0.append((z,r.x[0],r.x[1],r.x[2],r.x[3],r.x[4]));print(z,r.x.round(2),'worst gap m',round(float(np.abs(r.fun).max()*a),3))
tip=P[P[:,2].argmax()];end=P[P[:,2].argmin()]
body([(tip[2]+.002,0,tip[1],tip[1],tip[1],2.0),*fit0,(end[2],.12,end[1],end[1]+.15,end[1]-.15,2.0)],ins=.15,r0=2.7)
NOSE,TAIL,INS=K.NOSE,K.TAIL,K.INS;d=Donor('C-130J.glb');TREE=BVHTree.FromPolygons(P.tolist(),T.tolist())
FN=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]);FN/=np.linalg.norm(FN,axis=1,keepdims=True)+1e-12
class View:   # an opening is drawn as seen from one direction
    def __init__(s,n,up=(0,1.,0)):s.n=np.array(n,float)/np.linalg.norm(n);s.a=np.cross(up,s.n);s.a/=np.linalg.norm(s.a);s.b=np.cross(s.n,s.a)
    def to(s,p):return np.stack([p@s.a,p@s.b],-1)
    def on(s,q,lift=0.):
        o=[]
        for u in q:
            h=TREE.ray_cast((s.a*u[0]+s.b*u[1]+s.n*30).tolist(),(-s.n).tolist());assert h[0] is not None,('off the skin',u);o.append(np.array(h[0]))
        return np.array(o)
def zv(p):   # the same places on the smooth body
    a,c,u,dn=sec(p[:,2]);e=sq(p[:,2])/2;y=p[:,1]-c;th=np.arctan2(sp(p[:,0]/a,e),sp(y/np.where(y>0,u,dn),e));return np.c_[p[:,2],(th%(2*math.pi))*K.R0]
def dense(o,st=.14):
    r=[]
    for a,b in zip(o,np.roll(o,-1,0)):n=max(1,int(np.linalg.norm(b-a)/st));r+=[a+(b-a)*i/n for i in range(n)]
    return np.array(r)
def rr(cz,cy,w,h,r,k=4):
    return dense(np.array([(cz+x*(w/2-r)+r*math.cos(a),cy+y*(h/2-r)+r*math.sin(a)) for x,y,a0 in((1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)) for a in np.radians(a0+90*np.arange(k)/(k-1))]))
SIDE={1:View((1,0,0)),-1:View((-1,0,0))};BELOW=View((0,-1,0),(0,0,1))
side2=lambda q,s:SIDE[s].to(np.c_[np.zeros(len(q)),q[:,1],q[:,0]])
def strip(node,mat,a,b,nn,flat_=True):   # between two closed lines in space
    m=len(a);p=np.r_[a,b];i=np.arange(m);j=(i+1)%m;t=np.r_[np.c_[i,j,i+m],np.c_[j,j+m,i+m]]
    if flat_:n=np.tile(nn,(2*m,1)).astype(float)
    else:c=a.mean(0);n=a-c;n-=np.outer(n@nn,nn);n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9;n=np.r_[n,n]*flat_ if flat_ else -np.r_[n,n]
    add(node,mat,p,n,face(p,n,t))
def opening(V,q,near,node,mat='Livery_White',lift=0.,frame=.03,sel=.15):
    """cut one outline out of the skin; the piece that comes out goes to `node`"""
    global P,N,T
    fn=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]);fn/=np.linalg.norm(fn,axis=1,keepdims=True)+1e-12;c=P[T].mean(1);k=(fn@V.n>sel)&near(c);co=V.to(P);keep=T[~k]
    P,N,t,got=split(P,N,T[k],np.ones(k.sum(),int),[(q,1)],co);T=np.concatenate([keep,t]);u,i=np.unique(got[0],return_inverse=True);add(node,mat,P[u]+N[u]*lift,N[u],i.reshape(-1,3));e=V.on(q)
    if frame:strip('Frame_'+node.replace('Door_',''),'Window_Frame_Black',V.on(grow(q,frame))+V.n*.006,e+V.n*.006,V.n)
    return zv(e)
under=lambda a:np.array(a,float)
xw=lambda z:float(np.interp(z,[CE,RE,HB],[1.3,1.98,1.98]));flatq=lambda q:BELOW.to(np.c_[q[:,0],np.zeros(len(q)),q[:,1]])
def tail_piece(z0,z1):return flatq(dense(np.array([(xw(z0),z0),(xw(z1),z1),(-xw(z1),z1),(-xw(z0),z0)]),.3))
belly=lambda z0,z1:lambda c:(c[:,2]<z0+1)&(c[:,2]>z1-1)&(c[:,1]<2.4)
flank=lambda cz:lambda c:(np.abs(c[:,2]-cz)<2.5)
MESH.clear();DO={};wins=[];pane=[]
ramp=opening(BELOW,tail_piece(HB,RE),belly(HB,RE),'Door_Ramp',frame=0);upper=opening(BELOW,tail_piece(RE-.02,CE),belly(RE,CE),'Door_Cargo_Upper',frame=0)
tail=zv(BELOW.on(tail_piece(HB,CE))*1.0) if 0 else None
g_=dense(np.array([(xw(z),z) for z in(HB,RE,CE)]+[(-xw(z),z) for z in(CE,RE,HB)]),.3)
E0=BVHTree.FromPolygons(SRC['body'][0].tolist(),SRC['body'][2].tolist());TREE=E0;ge=BELOW.on(flatq(g_));tail=zv(ge);strip('Frame_Ramp','Window_Frame_Black',BELOW.on(flatq(grow(g_,.03)))+[0,-.006,0],ge+[0,-.006,0],BELOW.n)
doors={'Door_Crew_L':(10.9,-.78,.86,1.82,.14,1),'Door_Para_L':(-4.35,-.72,1.0,1.9,.12,1),'Door_Para_R':(-4.35,-.72,1.0,1.9,.12,-1)}
for k,(cz,cy,w,h,r,s) in doors.items():DO[k]=opening(SIDE[s],side2(rr(cz,cy,w,h,r),s),flank(cz),k)
for s in(1,-1):
    for z in(9.95,5.7,-1.93):wins.append(opening(SIDE[s],side2(rr(z,.21,.34,.34,.17,4),s),flank(z),'Windshield','Window_Glass',-.02))
from scipy.spatial import ConvexHull
PN=[]
for s in(1,-1):   # the second window is in two pieces in the source
    l=sorted([p for p,q in SRC['panes'] if q==s],key=lambda p:-p[:,2].mean());PN+=[l[0],np.concatenate(l[1:3]),l[3]]
for p in PN:
    h=TREE.find_nearest(p.mean(0).tolist());V=View(np.array(h[1])*(1 if np.array(h[1])@(p.mean(0)-[0,0,14])>0 else -1));q=V.to(p);q=dense(q[ConvexHull(q).vertices],.12);c0=p.mean(0)
    pane.append(opening(V,q,lambda c:np.linalg.norm(c-c0,axis=1)<2.2,'Windshield','Window_Glass',-.01,frame=.045,sel=.2))
del MESH['Frame_Windshield'][:0]
HOLES=[tail,*DO.values(),*wins,*pane]
add('Fuselage','Livery_White',P,N,T)
CF=18.2
hold=lambda c:(c[:,1]>=FL-.04)&(c[:,2]<HF);cock=lambda c:(c[:,2]>=HF)&(c[:,1]>.0)
shell('Cabin_Liner',INS,np.r_[lines(CF,HF,.7),lines(HF,CE-.3,1.1)[1:]],[tail,*DO.values(),*[grow(q,.05) for q in wins],*pane],[('Hold_Lining',hold),('Cockpit_Liner',cock)],flip=True,nt=40)
sheet('Cabin_Floor','Cargo_Floor',FL,HF,HB,1);sheet('Cabin_Ceiling','Hold_Lining',CEIL,HF,-8,-1)
wall('Cockpit_Wall','Hold_Lining',HF,-1,FL);wall('Cabin_Aft_Wall','Hold_Lining',CE-.28,1)
# roller tracks, tie-down rails, ribs and lights of the hold
for z in np.arange(-3.0,11.4,1.25):
    for s in(1,-1):
        if min(abs(z-a[0]) for a in doors.values() if a[5]==s)>.62:
            y=np.linspace(FL+.1,1.95,7);x=width(z,y,INS+.05)
            for a in range(6):p=np.array([[s*x[a],y[a],z-.05],[s*x[a+1],y[a+1],z-.05],[s*x[a+1],y[a+1],z+.05],[s*x[a],y[a],z+.05]]);n=np.tile([-s,0,0],(4,1)).astype(float);add('Cabin_Ribs','Seat_Frame',p,n,face(p,n,np.array([[0,1,2],[0,2,3]])))
for q in wins:
    band('Cabin_Window_Bezels','Window_Frame_Black',q,.004,grow(q,.05),INS,False);pass
for q in pane:
    band('Cockpit_Window_Frames','Window_Frame_Black',q,0,q,INS,False)
# fold-down troop seats along both walls
seats=[]
for s in(1,-1):
    for z in np.arange(9.6,-3.6,-.56):
        x=s*1.98;box('Cabin_Seats','Troop_Seat_Red',(x-.21,FL+.44,z-.23),(x+.21,FL+.49,z+.23));xx=s*2.20;box('Cabin_Seats','Troop_Seat_Red',(xx-.025,FL+.56,z-.22),(xx+.025,FL+1.10,z+.22));box('Cabin_Seats','Seat_Frame',(s*1.80-.02,FL,z-.02),(s*1.80+.02,FL+.44,z+.02));seats.append([round(x,3),round(FL+.49,3),round(float(z),3)])
# four pallets with nets
for i in range(4):
    z=7.3-3.2*i;h=1.35 if i%2 else 1.05;N=f'Cargo_Pallet_{i+1}';box(N,'Metal',(-1.1,FL,z-1.35),(1.1,FL+.10,z+1.35));box(N,'Pallet_Cargo',(-1.02,FL+.10,z-1.27),(1.02,FL+.1+h,z+1.27));box(N,'Cargo_Net',(-1.05,FL+.07+h,z-1.3),(1.05,FL+.13+h,z+1.3))
    for x in(-1.05,1.05):
        for q in(-.8,0,.8):box(N,'Cargo_Net',(x-.02,FL+.1,z+q-.03),(x+.02,FL+.1+h,z+q+.03))
# ladder and work station at the front of the hold
for i in range(8):box('Cabin_Ladder','Metal',(-1.35,FL+.24*(i+1)-.03,HF-.62+.05*i),(-.75,FL+.24*(i+1),HF-.32+.05*i))
# ---------------------------------------------------------------- doors
piv={};SM='Window_Frame_Black'
for k,(cz,cy,w,h,r,s) in doors.items():
    q=DO[k];band('Frame_'+k[5:],'Metal',q,0,q,INS,False);D=grow(q,-.012);pw=None
    band(k,'Livery_White',D,0,D,.03,True);band(k,'Hold_Lining',D,.03,D,INS,True);patch(k,'Hold_Lining',D,INS,[grow(pw,.05)] if pw is not None else [],flip=True)
    if pw is not None:band(k,SM,pw,.004,grow(pw,.05),INS,False);patch(k,'Window_Glass',pw,.03,step=9)
    a=np.concatenate([m[1] for m in MESH[k]])
    if 'Crew' in k:
        lo=float(a[:,1].min());xi=float(width(cz,lo+.1,0));piv[k]=[xi-.05,lo,cz]
        for i in range(5):y=lo+.28+.33*i;x=float(width(cz,y,INS));q=math.radians(140);rt=np.array([[math.cos(q),-math.sin(q),0],[math.sin(q),math.cos(q),0],[0,0,1]]);box(k,'Cargo_Floor',(x-.05,y-.02,cz-.36),(x+.24,y+.015,cz+.36),rt,np.array([x-.05,y,cz]))
    else:piv[k]=[float(s*np.abs(a[:,0]).max()-s*.12),cy,cz-w/2]
# ramp: outer skin, sides, and a flat floor that carries on from the hold floor
zr=np.linspace(HB,RE,10);xr=lambda z:1.97;yE=lambda z:float(surf(z,v_x(z,xr(z))/K.R0)[1]);yend=yE(RE)+.05
pl=lambda z:FL+(yend-FL)*(HB-z)/(HB-RE)
for N,q,z0,z1 in(('Door_Ramp',ramp,HB,RE),('Door_Cargo_Upper',upper,RE-.02,CE)):
    D=grow(q,-.015);band(N,'Livery_White',D,0,D,.10,True)
patch('Door_Cargo_Upper','Hold_Lining',grow(upper,-.015),.10,flip=True,step=.4);piv['Door_Cargo_Upper']=[0,float(surf(CE,math.pi)[1])+.12,CE+.02]
x=1.97;p=[];
for z in zr:xx_=min(x,float(width(z,pl(z),.03)));p+=[(xx_,pl(z),z),(-xx_,pl(z),z)]
p=np.array(p);t=np.concatenate([[(2*i,2*i+1,2*i+2),(2*i+1,2*i+3,2*i+2)] for i in range(9)]);n=np.tile([0,1.,0],(len(p),1));add('Door_Ramp','Cargo_Floor',p,n,face(p,n,t))
for s in(1,-1):   # sides and back edge between the floor of the ramp and its skin
    p=np.concatenate([[(s*min(x,float(width(z,pl(z),.03))),pl(z),z),(s*x,max(pl(z),yE(z)+.02),z)] for z in zr]);n=np.tile([s,0.,0],(len(p),1));add('Door_Ramp','Hold_Lining',p,n,face(p,n,t))
xx=np.linspace(-x,x,9);p=np.concatenate([[(a,yend,RE+.015),(a,float(surf(RE,v_x(RE,a)/K.R0)[1]),RE+.015)] for a in xx]);n=np.tile([0,0,-1.],(len(p),1));add('Door_Ramp','Hold_Lining',p,n,face(p,n,np.concatenate([[(2*i,2*i+1,2*i+2),(2*i+1,2*i+3,2*i+2)] for i in range(8)])))
for a in(-1.12,-.37,.37,1.12):q=math.atan2(yend-FL,HB-RE);box('Door_Ramp','Metal',(a-.05,FL,RE+.3),(a+.05,FL+.02,HB-.05),np.array([[1,0,0],[0,math.cos(q),-math.sin(q)],[0,math.sin(q),math.cos(q)]]),np.array([0,FL,HB]))
band('Frame_Ramp','Metal',tail,0,tail,0.1,False)
piv['Door_Ramp']=[0,FL,HB];low=float(surf(RE,math.pi)[1])
def dip(a):return min((y-FL)*math.cos(a)-(z-HB)*math.sin(a)*-1*-1 for y,z in((low,RE),))
A=0
while True:   # open until the lowest edge meets the ground
    a=math.radians(A);y=FL+(low-FL)*math.cos(a)-(RE-HB)*math.sin(-a)
    if y<-GROUND+.03 or A>40:break
    A+=.1
RA=A;print('yend',yend);print('ramp opens',round(RA,1),'deg; end of the floor at',round(FL+(yend-FL)*math.cos(math.radians(A))-(RE-HB)*math.sin(-math.radians(A))+GROUND,2),'m')
UP=31
# ---------------------------------------------------------------- wings, tail, engines and wheels of the source
def outside(p,t,probe):   # what lies hidden inside the body is left out
    q=p[t];z=np.clip(q[...,2],K.TAIL+.01,K.NOSE-.01);a,c,u,dn=sec(z);e=sq(z);y=q[...,1]-c;e=np.asarray(e);f=(np.abs(q[...,0])/a)**e+(np.abs(y)/np.where(y>0,u,dn))**e;return ((f>.93)|(q[...,2]<K.TAIL)|(q[...,2]>K.NOSE)).any(1)&((f.min(1)>.72)|(not probe))
for n,(p,nn,t,m) in ((k,v) for k,l in SRC['parts'].items() for v in l):add(n,m,p,nn,t[outside(p,t,n=='Fuselage_Probe')] if n.startswith(('Fuselage','Wing','Stab')) else t)
for n,(o,F) in SRC['pivots'].items():
    MESH[n]=[(m,(p-o)@F,q@F,t) for m,p,q,t in MESH[n]];PIV[n]=([float(x) for x in o],quat(F))
par={};spins=[]
for s,L in((1,'L'),(-1,'R')):
    for i in(1,2):B=f'Prop_{L}{i}';par[B]=f'Nacelle_{L}{i}';spins.append((B,'rotation',*spin('z',SRC['hand'][B])))
nz=float(SRC['nose_wheel']);piv['Gear_Nose']=[0,-2.2,nz]
# lights
for s,L,m in((1,'L','Light_Red'),(-1,'R','Light_Green')):ball('Nav_'+L,m,np.array([s*21.12,1.66,-.6]),(.07,.06,.14))
ball('Nav_Tail','Light_White',np.array([0,SRC['tail'][1],SRC['tail'][2]-.03]),(.06,.06,.06));ball('Beacon_Top','Light_Red',np.array([0,SRC['dome'][1]+.04,SRC['dome'][2]]),(.09,.08,.09))
# ---------------------------------------------------------------- cockpit
DYc,DZ=.34,4.22
for m,p,n,t in d.prims('Cockpit_Deck'):
    p=p*[1.08,1,1]+[0,DYc,DZ]
    if m=='Cargo_Floor':continue
    add('Cockpit_Deck',m,p,n,t)
sheet('Cockpit_Deck','Cargo_Floor',.20,HF,17.0,1);sheet('Cockpit_Deck','Cargo_Floor',.14,17.0,HF,-1)
for m,p,n,t in MESH['Cockpit_Deck']:
    lim=np.maximum(.05,width(np.clip(p[:,2],TAIL,NOSE-.1),np.clip(p[:,1],-1,2.4),INS+.01));p[:,0]=np.clip(p[:,0],-lim,lim)
wall('Cockpit_Wall','Cockpit_Liner',HF+.02,1,.2);wall('Cockpit_Wall','Cockpit_Liner',18.2,-1,-.6)
# ---------------------------------------------------------------- write
for k,o in piv.items():PIV[k]=(o,None);MESH[k]=[(m,p-np.array(o,np.float32),n,t) for m,p,n,t in MESH[k]]
an={}
def door(k,ax,deg,t):an[k+'_Open']=[(k,'rotation',*turn(ax,deg,t))];an[k+'_Close']=[(k,'rotation',*turn(ax,deg,t,True))]
door('Door_Ramp','x',-RA,3.);door('Door_Cargo_Upper','x',-UP,2.5);door('Door_Crew_L','z',-140,2.5);door('Door_Para_L','y',94,1.6);door('Door_Para_R','y',-94,1.6)
an['GearRetract']=[(g,p,*d.curve('GearRetract',g,p)) for g in('Gear_Main_L','Gear_Main_R') for p in('translation','scale')]+[('Gear_Nose',p,*d.curve('GearRetract','Gear_Nose',p)) for p in('rotation','scale')];an['PropSpin']=spins
mats=d.J['materials']
write('A400M.glb','A400M',dict(ground_offset_m=GROUND,length_m=45.1,span_m=42.4,note='Outside: Airbus A400M Atlas by mgg8 (CC0), changed. Nose +Z, origin on the body axis near the centre of gravity.'),mats,an,par)
json.dump([[float(a) for a in s] for s in seats],open('A400M-seats.json','w'))
a=np.concatenate([m[1] for k in('Fuselage','Stabilizer_V') for m in MESH[k]]);print('liv',a[:,2].min(),a[:,2].max(),a[:,1].min(),a[:,1].max(),'seats',len(seats))
