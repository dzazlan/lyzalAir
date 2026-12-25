"""Tiltrotor in the style of the V-22, for Lyzal Air, drawn from published dimensions (body 17.5 m, rotors 11.6 m across on a 14 m wing).
The engines stand up in the resting model (helicopter position); the game leans them forward. Usage: python3 build-tiltrotor.py (needs C-130J.glb: git show 2f3da8e:classic/models/C-130J.glb, without compression)"""
from airkit import *
import airkit as K
GROUND=1.68;FL=-.98;CEIL=.92;HF,HB,RE,CE=3.05,-3.7,-5.75,-7.75
body([(7.75,0,-.42,-.42,-.42,2.0),(7.66,.22,-.42,-.20,-.64,2.0),(7.35,.50,-.40,.06,-.88,2.1),(6.85,.76,-.34,.34,-1.06,2.3),(6.25,.95,-.24,.74,-1.17,2.5),(5.6,1.05,-.13,1.08,-1.22,2.7),(4.8,1.10,-.07,1.20,-1.24,3.0),(3.6,1.12,-.05,1.22,-1.25,3.3),
 (-3.0,1.12,-.05,1.22,-1.25,3.4),(-4.2,1.11,.0,1.22,-1.14,3.6),(-5.0,1.08,.10,1.22,-.86,3.9),(-5.75,1.03,.22,1.21,-.58,4.0),(-6.8,.92,.42,1.20,-.14,3.6),(-7.75,.76,.60,1.17,.18,3.2),(-8.8,.52,.80,1.12,.50,2.8),(-9.5,.24,.90,1.04,.76,2.3)],ins=.07,r0=1.1)
NOSE,TAIL,INS=K.NOSE,K.TAIL,K.INS;d=Donor('C-130J.glb');e=1e-3
def under(z0,z1,x0,x1,n=8):
    z=np.linspace(z0,z1,n);x=np.linspace(x0,x1,n);zz=np.linspace(-1,1,9)[1:-1]
    return np.r_[np.c_[z,v_x(z,x)],np.c_[np.full(7,z1),v_x(np.full(7,z1),-zz*x1)],np.c_[z[::-1],v_x(z[::-1],-x[::-1])],np.c_[np.full(7,z0),v_x(np.full(7,z0),zz*x0)]]
def tail_gap():   # ramp and upper door close one opening
    m=len(ramp)//2;k=8;a,b=ramp,upper;return np.r_[a[:k],b[:k],b[k:-7 if k==8 else -11],a[k+(7 if k==8 else 11):]]
ramp=under(HB,RE,.86,.84);upper=under(RE-.02,CE,.84,.58)
doors={'Door_Crew_R':(2.35,-.10,.80,1.62,.12,-1)};DO={k:rrect(*a) for k,a in doors.items()}
wins=[rrect(z,.25,.34,.40,.10,s,3) for s,zs in((1,(1.7,.2,-2.2)),(-1,(.2,-2.2))) for z in zs]
def P(l,s):
    q=[by_xy(x,y,3.6,NOSE-.3,s) if t==0 else (x,float(v_at(x,y,s))) for t,x,y in l];o=[]
    for a,b in zip(q,q[1:]+q[:1]):
        for i in range(4):o.append((a[0]+(b[0]-a[0])*i/4,a[1]+(b[1]-a[1])*i/4))
    return np.array(o)
pane=[]
for s in(1,-1):pane+=[P([(0,.05,.36),(0,.62,.30),(0,.60,.98),(0,.05,1.03)],s),P([(1,6.42,.24),(1,5.62,.12),(1,5.40,.86),(1,5.86,.84)],s),P([(1,5.50,.12),(1,4.62,.12),(1,4.68,.82),(1,5.30,.86)],s)]
tail=tail_gap()
HOLES=[tail,*DO.values(),*wins,*pane]
tn=np.arange(.10,1.75,.12);ZG=np.r_[NOSE-tn**2,lines(NOSE-1.75**2,-3.0,.62),lines(-3.0,TAIL,.42)[1:]]
shell('Fuselage',0,ZG,HOLES,[('Livery_White',lambda c:c[:,2]>-1e9)],nt=48);cap('Fuselage','Livery_White',ZG[0],.01);cap('Fuselage','Metal_Dark',TAIL,-.02)
CF=6.9;hold=lambda c:(c[:,1]>=FL-.03)&(c[:,2]<HF);cock=lambda c:(c[:,2]>=HF)&(c[:,1]>FL)
shell('Cabin_Liner',INS,np.r_[lines(CF,HF,.42),lines(HF,CE-.2,.62)[1:]],[tail,*DO.values(),*[grow(q,.03) for q in wins],*pane],[('Hold_Lining',hold),('Cockpit_Liner',cock)],flip=True,nt=36)
sheet('Cabin_Floor','Cargo_Floor',FL,HF,HB,1);sheet('Cabin_Floor','Cargo_Floor',FL+.18,CF-.3,HF,1);sheet('Cabin_Ceiling','Hold_Lining',CEIL,HF,-5.0,-1)
dh=np.array([[-.32,FL+.003],[-.32,.72],[.32,.72],[.32,FL+.003]])
wall('Cockpit_Wall','Hold_Lining',HF,-1,FL,hole=dh);wall('Cockpit_Wall','Cockpit_Liner',HF+.03,1,FL,hole=dh);wall('Cabin_Aft_Wall','Hold_Lining',CE-.18,1,.42);wall('Cockpit_Wall','Cockpit_Liner',CF-.04,-1,FL)
for x in(-.30,.30):box('Cabin_Rails','Metal',(x-.03,FL,HB+.05),(x+.03,FL+.012,HF-.1))
for z in np.arange(-3.2,3,.78):
    for s in(1,-1):
        if s<0 and abs(z-2.35)<.55:continue
        y=np.linspace(FL+.05,.86,6);x=width(z,y,INS+.03)
        for a in range(5):p=np.array([[s*x[a],y[a],z-.03],[s*x[a+1],y[a+1],z-.03],[s*x[a+1],y[a+1],z+.03],[s*x[a],y[a],z+.03]]);n=np.tile([-s,0,0],(4,1)).astype(float);add('Cabin_Ribs','Seat_Frame',p,n,face(p,n,np.array([[0,1,2],[0,2,3]])))
for q in wins:band('Cabin_Window_Bezels','Window_Frame_Black',q,.004,grow(q,.03),INS,False);patch('Windshield','Window_Glass',q,.02,step=9)
for q in pane:patch('Windshield','Window_Glass',q,.01,step=.25);band('Cockpit_Window_Frames','Window_Frame_Black',q,0,q,INS,False);band('Cockpit_Window_Frames','Window_Frame_Black',grow(q,.035),-.008,q,-.008,False)
seats=[]
for s in(1,-1):
    for z in np.arange(1.55 if s<0 else 2.55,-3.0,-.55):
        x=s*.74;box('Cabin_Seats','Troop_Seat_Red',(x-.19,FL+.40,z-.21),(x+.19,FL+.44,z+.21));xx=s*.95;box('Cabin_Seats','Troop_Seat_Red',(xx-.02,FL+.48,z-.20),(xx+.02,FL+.98,z+.20));box('Cabin_Seats','Seat_Frame',(s*.57-.015,FL,z-.015),(s*.57+.015,FL+.4,z+.015));seats.append([round(x,3),round(FL+.44,3),round(float(z),3)])
for i in range(2):
    z=1.3-2.2*i;N=f'Cargo_Pallet_{i+1}';box(N,'Metal',(-.48,FL,z-.75),(.48,FL+.06,z+.75));box(N,'Pallet_Cargo',(-.44,FL+.06,z-.7),(.44,FL+.78,z+.7));box(N,'Cargo_Net',(-.46,FL+.75,z-.72),(.46,FL+.80,z+.72))
# doors
piv={};SM='Window_Frame_Black'
for k,(cz,cy,w,h,r,s) in doors.items():
    q=DO[k];band('Frame_'+k[5:],SM,grow(q,.015),-.003,q,-.003,False);band('Frame_'+k[5:],'Metal',q,0,q,INS,False);D=grow(q,-.01);pw=rrect(cz,.28,.36,.40,.09,s,3)
    patch(k,'Livery_White',D,0,[pw]);band(k,'Livery_White',D,0,D,.02,True);band(k,'Hold_Lining',D,.02,D,INS,True);patch(k,'Hold_Lining',D,INS,[grow(pw,.03)],flip=True);band(k,SM,pw,.004,grow(pw,.03),INS,False);patch(k,'Window_Glass',pw,.02,step=9)
    piv[k]=[s*1.10,cy,cz]
zr=np.linspace(HB,RE,8);X=.83;yE=lambda z:float(surf(z,v_x(z,.85)/K.R0)[1]);yend=yE(RE)+.05;pl=lambda z:FL+(yend-FL)*(HB-z)/(HB-RE)
for N,q in(('Door_Ramp',ramp),('Door_Cargo_Upper',upper)):D=grow(q,-.012);patch(N,'Livery_White',D,0,step=.4);band(N,'Livery_White',D,0,D,.06,True)
patch('Door_Cargo_Upper','Hold_Lining',grow(upper,-.012),.06,flip=True,step=.4);piv['Door_Cargo_Upper']=[0,float(surf(CE,math.pi)[1])+.07,CE+.02]
tt=lambda m:np.concatenate([[(2*i,2*i+1,2*i+2),(2*i+1,2*i+3,2*i+2)] for i in range(m-1)])
p=np.concatenate([[(X,pl(z),z),(-X,pl(z),z)] for z in zr]);n=np.tile([0,1.,0],(len(p),1));add('Door_Ramp','Cargo_Floor',p,n,face(p,n,tt(8)))
for s in(1,-1):p=np.concatenate([[(s*X,pl(z),z),(s*X,yE(z)+.02,z)] for z in zr]);n=np.tile([s,0.,0],(len(p),1));add('Door_Ramp','Hold_Lining',p,n,face(p,n,tt(8)))
xx=np.linspace(-X,X,7);p=np.concatenate([[(a,yend,RE+.012),(a,float(surf(RE,v_x(RE,a)/K.R0)[1]),RE+.012)] for a in xx]);n=np.tile([0,0,-1.],(len(p),1));add('Door_Ramp','Hold_Lining',p,n,face(p,n,tt(7)))
band('Frame_Ramp',SM,grow(tail,.015),-.004,tail,-.004,False);band('Frame_Ramp','Metal',tail,0,tail,0.06,False)
piv['Door_Ramp']=[0,FL,HB];low=float(surf(RE,math.pi)[1]);A=0
while FL+(low-FL)*math.cos(math.radians(A))-(HB-RE)*math.sin(math.radians(A))>-GROUND+.02 and A<45:A+=.1
RA=A;print('ramp',round(A,1),'floor end',round(FL+(yend-FL)*math.cos(math.radians(A))-(HB-RE)*math.sin(math.radians(A))+GROUND,2))
# wing: high, nearly straight, swept a little forward
XN=7.02;WC=2.5;le=lambda x:1.02+x*.075;wy=lambda x:1.50+x*.052;CF0=.74
def wsec(x,s,c0,c1):f=foil(.21,c0,c1,camber=.02);return np.c_[np.full(len(f),s*x),wy(x)+f[:,1]*WC,le(x)-f[:,0]*WC]
FL_={'Flap':(1.15,3.75),'Aileron':(3.85,6.0)};cut=lambda x:CF0-.012 if any(a<x<b for a,b in FL_.values()) else 1.
xs=sorted({0.,1.1,XN-.45}|{v+q for a,b in FL_.values() for v,q in((a,-e),(a,e),(b,-e),(b,e))})
for s,L in((1,'L'),(-1,'R')):loft('Wing_'+L,'Livery_White',[wsec(x,s,0,cut(x)) for x in xs])
for k,(a,b) in FL_.items():part(k+'_%',lambda x:wsec(x,1,CF0,1.),a+.02,b-.02,'Livery_White',lambda x:wsec(x,1,CF0,1.)[[8],:].mean(0))
def hump(z,w,h):
    th=np.linspace(0,math.pi,13);a,c,u,dn=sec(z);b=float(c+u)-.28;q=np.c_[w*sp(np.cos(th),.7),b+(h-b)*sp(np.sin(th),.7),np.full(13,z)];return np.r_[q,q[::-1]*[.98,0,1]+[0,b-.04,0]]
loft('Fuselage_Wing_Fairing','Livery_White',[hump(*a) for a in((3.2,.35,1.14),(2.6,.70,1.36),(1.6,.95,1.70),(.6,1.0,1.84),(-1.0,1.0,1.74),(-2.0,.85,1.56),(-3.4,.4,1.16))],crease=60)
# tail: a flat plane with a fin at each end
def ssec(x,s,c0,c1):
    a,b=lin(x,[(0,-7.62),(2.8,-7.9)]),-9.62;c=a-b;f=foil(.11,c0,c1,camber=0);return np.c_[np.full(len(f),s*x),np.full(len(f),1.14)+f[:,1]*c,a-f[:,0]*c]
for s in(1,-1):loft('Stabilizer_H','Livery_White',[ssec(x,s,0,.688 if .32<x<2.62 else 1.) for x in(0,.32-e,.32+e,1.5,2.62-e,2.62+e,2.8)])
part('Elevator_%',lambda x:ssec(x,1,.70,1.),.34,2.60,'Livery_White',lambda x:ssec(x,1,.70,1.)[[8],:].mean(0))
def fsec(y,s):
    a,b=lin(y,[(.15,-8.15),(1.1,-7.55),(3.62,-8.65)]),lin(y,[(.15,-9.5),(1.1,-9.95),(3.62,-10.2)]);c=a-b;f=foil(.10,0,1.,camber=0);return np.c_[s*2.82+f[:,1]*c,np.full(len(f),y),a-f[:,0]*c]
for s in(1,-1):loft('Stabilizer_V','Livery_White',[fsec(y,s) for y in(.15,.5,1.1,2.2,3.3,3.62)])
# engines on the wing tips, standing up: local y is the shaft
par={};spins=[]
for s,L in((1,'L'),(-1,'R')):
    N='Nacelle_'+L;px,py,pz=s*XN,wy(XN),le(XN)-WC*.40
    tube(N,'Livery_White',[(-1.75,.30),(-1.70,.40),(-1.1,.52),(-.3,.60),(.6,.60),(1.35,.52),(2.0,.40),(2.35,.34)],(0,0,0),'y',22,sx=1.18,sy=1.)
    tube(N,'Metal_Dark',[(-1.75,.30),(-1.62,.27),(-1.60,.02)],(0,0,0),'y',22,sx=1.18);tube(N,'Metal_Dark',[(2.35,.34),(2.36,.02)],(0,0,0),'y',22,sx=1.18)
    tube(N,'Livery_White',[(.35,.05),(.6,.22),(1.25,.28),(1.62,.25),(1.62,.20)],(0,0,.52),'y',14,sx=.9,sy=1.25);tube(N,'Metal_Dark',[(1.61,.20),(1.45,.18),(1.44,.01)],(0,0,.52),'y',14,sx=.9,sy=1.25)
    PIV[N]=([px,py,pz],None)
    B=f'Prop_{L}1';blades('tmpb',3,5.8,.55,lambda q:.86-.34*q,lambda q:34-36*q,lambda q:0.,hand=s,tipat=.955,thick=.10)
    for m,p,n,t in MESH.pop('tmpb'):add(B,m,np.c_[p[:,0],p[:,2],-p[:,1]],np.c_[n[:,0],n[:,2],-n[:,1]],t)   # z axis to y axis
    tube(B,'Livery_White',[(-.18,.33),(.10,.33),(.32,.26),(.50,.13),(.55,.01)],(0,0,0),'y',20);tube(B,'Metal',[(-.24,.20),(-.18,.33)],(0,0,0),'y',20)
    for b in range(3):a=2*math.pi*b/3;c,q=math.cos(a),math.sin(a);R=np.array([[c,0,q],[0,1,0],[-q,0,c]]);box(B,'Metal_Dark',(-.12,-.09,-.72),(.12,.09,-.2),R,np.zeros(3))
    PIV[B]=([0,2.62,0],None);par[B]=N;spins.append((B,'rotation',*spin('y',s)))
# gear in the side fairings, twin wheels
for s,L in((1,'L'),(-1,'R')):
    S=[]
    for z,w,t,b in((2.3,.04,-.62,-.8),(1.7,.42,-.34,-1.12),(.8,.62,-.16,-1.24),(-1.6,.64,-.16,-1.24),(-2.7,.46,-.34,-1.12),(-3.5,.05,-.66,-.84)):
        th=np.linspace(-math.pi/2,math.pi/2,11);y=(t+b)/2+(t-b)/2*sp(np.sin(th),.7);Z=np.full(11,z);w0=width(Z,y,.01);q=np.c_[s*np.maximum(1.05+w*sp(np.cos(th),.7),w0),y,Z];i=q[::-1].copy();i[:,0]=s*np.maximum(.7,width(Z,i[:,1],.03));S.append(np.r_[q,i])
    loft('Fuselage_Sponson_'+L,'Livery_White',S,crease=50);G='Gear_Main_'+L
    for x in(1.22,1.62):wheel(G,(s*x,-GROUND+.36,-1.1),.36,.24)
    tube(G,'Metal',[(-.24,.05),(.24,.05)],(s*1.42,-GROUND+.36,-1.1),'x',10);tube(G,'Metal',[(-GROUND+.36,.06),(-.8,.07)],(s*1.42,0,-1.1),'y',10)
nz=5.35
for x in(-.17,.17):wheel('Gear_Nose',(x,-GROUND+.27,nz),.27,.17)
tube('Gear_Nose','Metal',[(-.2,.04),(.2,.04)],(0,-GROUND+.27,nz),'x',10);tube('Gear_Nose','Metal',[(-GROUND+.27,.05),(-1.0,.06)],(0,0,nz),'y',10);piv['Gear_Nose']=[0,-1.1,nz]
for s,L,m in((1,'L','Light_Red'),(-1,'R','Light_Green')):ball('Nav_'+L,m,np.array([s*(XN+.69),wy(XN)-.0,le(XN)-1.0]),(.05,.06,.08))
ball('Nav_Tail','Light_White',np.array([0,1.02,TAIL-.03]),(.05,.05,.04));ball('Beacon_Top','Light_Red',np.array([0,1.88,.3]),(.07,.07,.07))
# cockpit
for m,p,n,t in d.prims('Cockpit_Deck'):
    if m=='Cargo_Floor':continue
    add('Cockpit_Deck',m,np.c_[p[:,0]*.80,(p[:,1]-1.03)*.88+.52,(p[:,2]-12.37)*.85+4.95],n,t)
for m,p,n,t in MESH['Cockpit_Deck']:lim=np.maximum(.05,width(np.clip(p[:,2],TAIL,NOSE-.1),np.clip(p[:,1],-1.1,1.0),INS+.01));p[:,0]=np.clip(p[:,0],-lim,lim)
for k,o in piv.items():PIV[k]=(o,None);MESH[k]=[(m,p-np.array(o,np.float32),n,t) for m,p,n,t in MESH[k]]
an={}
def door(k,ax,deg,t):an[k+'_Open']=[(k,'rotation',*turn(ax,deg,t))];an[k+'_Close']=[(k,'rotation',*turn(ax,deg,t,True))]
door('Door_Ramp','x',-RA,2.5);door('Door_Cargo_Upper','x',-38,2.)
t=np.linspace(0,1.8,9);k=t/1.8;k=k*k*(3-2*k);v=np.c_[-.16*np.minimum(1,k*4),0*k,-.98*np.maximum(0,(k-.2)/.8)];an['Door_Crew_R_Open']=[('Door_Crew_R','translation',t,v)];an['Door_Crew_R_Close']=[('Door_Crew_R','translation',t,v[::-1])]
an['GearRetract']=[(g,p,*(lambda T,V:(T,V*.45 if p=='translation' else V))(*d.curve('GearRetract',g,p))) for g in('Gear_Main_L','Gear_Main_R') for p in('translation','scale')]+[('Gear_Nose',p,*d.curve('GearRetract','Gear_Nose',p)) for p in('rotation','scale')];an['PropSpin']=spins
write('Tiltrotor.glb','Tiltrotor',dict(ground_offset_m=GROUND,length_m=17.5,span_m=14.6,note='Tiltrotor. Nose +Z. Nacelle pivots: rotation x 0 = rotors up, +90 degrees = rotors forward.'),d.J['materials'],an,par)
json.dump([[float(a) for a in s] for s in seats],open('Tiltrotor-seats.json','w'));a=np.concatenate([m[1] for k in('Fuselage','Stabilizer_V') for m in MESH[k]]);print('liv',a[:,2].min(),a[:,2].max(),a[:,1].min(),a[:,1].max(),'seats',len(seats))
