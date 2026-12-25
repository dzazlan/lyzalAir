"""Airbus A400M for Lyzal Air, drawn from the real aircraft's published dimensions (length 45.1 m, span 42.4 m, height 14.7 m, 5.33 m eight-blade
propellers that turn opposite ways on each wing, hold 17.7 x 4.0 x 3.85 m plus the ramp). Cockpit fittings come from the fleet's C-130J.
Usage: python3 build-a400m.py   (needs C-130J.glb: git show 2f3da8e:classic/models/C-130J.glb, without compression)"""
from airkit import *
import airkit as K
GROUND=3.25;FL=-1.72;CEIL=2.08;HF,HB,RE,CE=11.98,-7.6,-13.0,-18.3     # floor; hold front, ramp hinge, ramp end, upper door end
#      z     half   centre  top    bottom  squareness
body([(19.60,0,    -.55,  -.55,  -.55, 2.0),(19.45,.36, -.55, -.17, -.93,2.0),(19.05,.72,-.52,.22,-1.27,2.05),(18.4,1.10,-.45,.66,-1.58,2.1),(17.6,1.47,-.36,1.10,-1.86,2.15),(16.9,1.75,-.27,1.52,-2.06,2.2),
 (16.2,1.99,-.18,1.98,-2.22,2.2),(15.5,2.20,-.10,2.32,-2.34,2.2),(14.5,2.45,-.03,2.58,-2.47,2.22),(13.2,2.68,0,2.73,-2.57,2.28),(11.5,2.80,.02,2.78,-2.62,2.35),(9.0,2.82,.02,2.80,-2.64,2.4),
 (-6.4,2.82,.02,2.80,-2.64,2.5),(-8.6,2.80,.06,2.80,-2.48,3.4),(-11,2.70,.22,2.80,-2.02,4.2),(-13.0,2.52,.46,2.80,-1.50,4.6),(-15.5,2.22,.86,2.79,-.76,3.9),(-18.3,1.78,1.36,2.76,.10,3.0),(-20.6,1.25,1.78,2.70,.92,2.4),(-22.4,.75,2.04,2.60,1.50,2.2),(-23.6,.32,2.18,2.45,1.90,2.0)],ins=.13,r0=2.7)
NOSE,TAIL,INS=K.NOSE,K.TAIL,K.INS;d=Donor('C-130J.glb')
# ---------------------------------------------------------------- openings
def under(z0,z1,x0,x1,n=9):   # an opening in the underside, symmetrical
    z=np.linspace(z0,z1,n);x=np.linspace(x0,x1,n);zz=np.linspace(-1,1,13)[1:-1]
    return np.r_[np.c_[z,v_x(z,x)],np.c_[np.full(11,z1),v_x(np.full(11,z1),-zz*-x1*-1)],np.c_[z[::-1],v_x(z[::-1],-x[::-1])],np.c_[np.full(11,z0),v_x(np.full(11,z0),zz*x0)]]
def tail_gap():   # ramp and upper door close one opening
    m=len(ramp)//2;k=9;a,b=ramp,upper;return np.r_[a[:k],b[:k],b[k:-7 if k==8 else -11],a[k+(7 if k==8 else 11):]]
ramp=under(HB,RE,2.02,1.98);upper=under(RE-.02,CE,1.98,1.22)
DO={}
doors={'Door_Crew_L':(10.9,-.78,.86,1.86,.14,1),'Door_Para_L':(-5.7,-.74,1.0,1.95,.12,1),'Door_Para_R':(-5.7,-.74,1.0,1.95,.12,-1)}
for k,a in doors.items():DO[k]=rrect(*a)
wins=[rrect(z,.42,.30,.36,.11,s,3) for s in(1,-1) for z in(8.6,3.0,-2.6)]
def P(l,s):
    q=[by_xy(x,y,12.6,NOSE-1.2,s) if t==0 else (x,float(v_at(x,y,s))) for t,x,y in l];o=[]
    for a,b in zip(q,q[1:]+q[:1]):
        for i in range(4):o.append((a[0]+(b[0]-a[0])*i/4,a[1]+(b[1]-a[1])*i/4))
    return np.array(o)
pane=[]
for s in(1,-1):pane+=[P([(0,.06,1.40),(0,.74,1.36),(0,.70,2.06),(0,.06,2.10)],s),P([(0,.84,1.35),(0,1.46,1.22),(0,1.34,1.90),(0,.80,2.05)],s),P([(1,16.15,1.10),(1,15.42,1.06),(1,15.30,1.72),(1,15.78,1.74)],s),P([(1,15.28,1.05),(1,14.55,1.05),(1,14.62,1.66),(1,15.16,1.72)],s)]
tail=tail_gap()
HOLES=[tail,*DO.values(),*wins,*pane]
# ---------------------------------------------------------------- skin and lining
tn=np.arange(.16,2.6,.17);ZG=np.r_[NOSE-tn**2,lines(NOSE-2.6**2,-6.6,1.0),lines(-6.6,TAIL,.75)[1:]]
shell('Fuselage',0,ZG,HOLES,[('Livery_White',lambda c:c[:,2]>-1e9)],nt=56);cap('Fuselage','Livery_White',ZG[0],.03);cap('Fuselage','Metal_Dark',TAIL,-.03)
CF=17.6
hold=lambda c:(c[:,1]>=FL-.04)&(c[:,2]<HF);cock=lambda c:(c[:,2]>=HF)&(c[:,1]>.0)
shell('Cabin_Liner',INS,np.r_[lines(CF,HF,.7),lines(HF,CE-.3,1.1)[1:]],[tail,*DO.values(),*[grow(q,.05) for q in wins],*pane],[('Hold_Lining',hold),('Cockpit_Liner',cock)],flip=True,nt=40)
sheet('Cabin_Floor','Cargo_Floor',FL,HF,HB,1);sheet('Cabin_Ceiling','Hold_Lining',CEIL,HF,-10.5,-1)
wall('Cockpit_Wall','Hold_Lining',HF,-1,FL);wall('Cabin_Aft_Wall','Hold_Lining',CE-.28,1,-.2)
# roller tracks, tie-down rails, ribs and lights of the hold
for z in np.arange(-6.6,11.4,1.25):
    for s in(1,-1):
        if min(abs(z-a[0]) for a in doors.values() if a[5]==s)>.62:
            y=np.linspace(FL+.1,1.95,7);x=width(z,y,INS+.05)
            for a in range(6):p=np.array([[s*x[a],y[a],z-.05],[s*x[a+1],y[a+1],z-.05],[s*x[a+1],y[a+1],z+.05],[s*x[a],y[a],z+.05]]);n=np.tile([-s,0,0],(4,1)).astype(float);add('Cabin_Ribs','Seat_Frame',p,n,face(p,n,np.array([[0,1,2],[0,2,3]])))
for q in wins:
    band('Cabin_Window_Bezels','Window_Frame_Black',q,.004,grow(q,.05),INS,False);patch('Windshield','Window_Glass',q,.03,step=9)
for q in pane:
    patch('Windshield','Window_Glass',q,.015,step=.25);band('Cockpit_Window_Frames','Window_Frame_Black',q,0,q,INS,False);band('Cockpit_Window_Frames','Window_Frame_Black',grow(q,.05),-.010,q,-.010,False)
# fold-down troop seats along both walls
seats=[]
for s in(1,-1):
    for z in np.arange(9.6,-4.6,-.56):
        x=s*1.98;box('Cabin_Seats','Troop_Seat_Red',(x-.21,FL+.44,z-.23),(x+.21,FL+.49,z+.23));xx=s*2.20;box('Cabin_Seats','Troop_Seat_Red',(xx-.025,FL+.56,z-.22),(xx+.025,FL+1.10,z+.22));box('Cabin_Seats','Seat_Frame',(s*1.80-.02,FL,z-.02),(s*1.80+.02,FL+.44,z+.02));seats.append([round(x,3),round(FL+.49,3),round(float(z),3)])
# four pallets with nets
for i in range(4):
    z=6.6-3.2*i;h=1.35 if i%2 else 1.05;N=f'Cargo_Pallet_{i+1}';box(N,'Metal',(-1.1,FL,z-1.35),(1.1,FL+.10,z+1.35));box(N,'Pallet_Cargo',(-1.02,FL+.10,z-1.27),(1.02,FL+.1+h,z+1.27));box(N,'Cargo_Net',(-1.05,FL+.07+h,z-1.3),(1.05,FL+.13+h,z+1.3))
    for x in(-1.05,1.05):
        for q in(-.8,0,.8):box(N,'Cargo_Net',(x-.02,FL+.1,z+q-.03),(x+.02,FL+.1+h,z+q+.03))
# ladder and work station at the front of the hold
for i in range(8):box('Cabin_Ladder','Metal',(-1.35,FL+.24*(i+1)-.03,HF-.62+.05*i),(-.75,FL+.24*(i+1),HF-.32+.05*i))
# ---------------------------------------------------------------- doors
piv={};SM='Window_Frame_Black'
for k,(cz,cy,w,h,r,s) in doors.items():
    q=DO[k];band('Frame_'+k[5:],SM,grow(q,.02),-.004,q,-.004,False);band('Frame_'+k[5:],'Metal',q,0,q,INS,False);D=grow(q,-.012);pw=rrect(cz,cy+.45,.26,.30,.09,s,3) if 'Para' in k else None
    patch(k,'Livery_White',D,0,[pw] if pw is not None else []);band(k,'Livery_White',D,0,D,.03,True);band(k,'Hold_Lining',D,.03,D,INS,True);patch(k,'Hold_Lining',D,INS,[grow(pw,.05)] if pw is not None else [],flip=True)
    if pw is not None:band(k,SM,pw,.004,grow(pw,.05),INS,False);patch(k,'Window_Glass',pw,.03,step=9)
    a=np.concatenate([m[1] for m in MESH[k]])
    if 'Crew' in k:
        lo=float(a[:,1].min());xi=float(width(cz,lo+.1,0));piv[k]=[xi-.05,lo,cz]
        for i in range(5):y=lo+.28+.33*i;x=float(width(cz,y,INS));q=math.radians(140);rt=np.array([[math.cos(q),-math.sin(q),0],[math.sin(q),math.cos(q),0],[0,0,1]]);box(k,'Cargo_Floor',(x-.05,y-.02,cz-.36),(x+.24,y+.015,cz+.36),rt,np.array([x-.05,y,cz]))
    else:piv[k]=[float(s*np.abs(a[:,0]).max()-s*.12),cy,cz-w/2]
# ramp: outer skin, sides, and a flat floor that carries on from the hold floor
zr=np.linspace(HB,RE,10);yE=lambda z:float(surf(z,v_x(z,2.0)/K.R0)[1]);yend=yE(RE)+.05
pl=lambda z:FL+(yend-FL)*(HB-z)/(HB-RE)
for N,q,z0,z1 in(('Door_Ramp',ramp,HB,RE),('Door_Cargo_Upper',upper,RE-.02,CE)):
    D=grow(q,-.015);patch(N,'Livery_White',D,0,step=.55);band(N,'Livery_White',D,0,D,.10,True)
patch('Door_Cargo_Upper','Hold_Lining',grow(upper,-.015),.10,flip=True,step=.55);piv['Door_Cargo_Upper']=[0,float(surf(CE,math.pi)[1])+.12,CE+.02]
x=1.97;p=[];
for z in zr:p+=[(x,pl(z),z),(-x,pl(z),z)]
p=np.array(p);t=np.concatenate([[(2*i,2*i+1,2*i+2),(2*i+1,2*i+3,2*i+2)] for i in range(9)]);n=np.tile([0,1.,0],(len(p),1));add('Door_Ramp','Cargo_Floor',p,n,face(p,n,t))
for s in(1,-1):   # sides and back edge between the floor of the ramp and its skin
    p=np.concatenate([[(s*x,pl(z),z),(s*x,yE(z)+.02,z)] for z in zr]);n=np.tile([s,0.,0],(len(p),1));add('Door_Ramp','Hold_Lining',p,n,face(p,n,t))
xx=np.linspace(-x,x,9);p=np.concatenate([[(a,yend,RE+.015),(a,float(surf(RE,v_x(RE,a)/K.R0)[1]),RE+.015)] for a in xx]);n=np.tile([0,0,-1.],(len(p),1));add('Door_Ramp','Hold_Lining',p,n,face(p,n,np.concatenate([[(2*i,2*i+1,2*i+2),(2*i+1,2*i+3,2*i+2)] for i in range(8)])))
for a in(-1.12,-.37,.37,1.12):q=math.atan2(yend-FL,HB-RE);box('Door_Ramp','Metal',(a-.05,FL,RE+.3),(a+.05,FL+.02,HB-.05),np.array([[1,0,0],[0,math.cos(q),-math.sin(q)],[0,math.sin(q),math.cos(q)]]),np.array([0,FL,HB]))
band('Frame_Ramp',SM,grow(tail,.02),-.004,tail,-.004,False);band('Frame_Ramp','Metal',tail,0,tail,0.1,False)
piv['Door_Ramp']=[0,FL,HB];low=float(surf(RE,math.pi)[1])
def dip(a):return min((y-FL)*math.cos(a)-(z-HB)*math.sin(a)*-1*-1 for y,z in((low,RE),))
A=0
while True:   # open until the lowest edge meets the ground
    a=math.radians(A);y=FL+(low-FL)*math.cos(a)-(RE-HB)*math.sin(-a)
    if y<-GROUND+.03 or A>40:break
    A+=.1
RA=A;print('ramp opens',round(RA,1),'deg; end of the floor at',round(FL+(yend-FL)*math.cos(math.radians(A))-(RE-HB)*math.sin(-math.radians(A))+GROUND,2),'m')
# ---------------------------------------------------------------- wing (15 degrees of sweep, drooping towards the tips)
HS=21.2;WLE=[(0,4.75),(2.9,4.05),(HS-.9,-1.75),(HS-.25,-2.35),(HS,-3.1)];WTE=[(0,-2.95),(2.9,-3.05),(HS-.9,-5.0),(HS-.25,-5.1),(HS,-5.0)];WY0=[(0,2.92),(2.9,2.84),(HS,1.72)];WT=[(0,.155),(6,.145),(HS,.115)]
def wsec(x,s,c0,c1):
    le,te=lin(x,WLE),lin(x,WTE);c=le-te;f=foil(lin(x,WT),c0,c1,camber=.02);return np.c_[np.full(len(f),s*x),lin(x,WY0)+f[:,1]*c,le-f[:,0]*c]
FL_={'Flap':(2.95,14.6),'Aileron':(14.85,20.1)};CF0=.74;e=1e-3
cut=lambda x:CF0-.012 if any(a<x<b for a,b in FL_.values()) else 1.
xs=sorted({0.,2.9,6.2,10,18,20.3,20.95,21.2}|{v+q for a,b in FL_.values() for v,q in((a,-e),(a,e),(b,-e),(b,e))})
for s,L in((1,'L'),(-1,'R')):
    loft('Wing_'+L,'Livery_White',[wsec(x,s,0,cut(x)) for x in xs])
for k,(a,b) in FL_.items():part(k+'_%',lambda x:wsec(x,1,CF0,1.),a+.03,b-.03,'Livery_White',lambda x:wsec(x,1,CF0,1.)[[8],:].mean(0))
for s,L in((1,'L'),(-1,'R')):   # flap track fairings
    for x in(4.3,8.9,14.3):le,te=lin(x,WLE),lin(x,WTE);c=le-te;y=lin(x,WY0)-.045*c;tube('Wing_'+L,'Livery_White',[(te-.75,.03),(te-.1,.15),(te+c*.3,.19),(te+c*.5,.03)],(s*x,y-.16,0),n=12,sy=1.35)
# fairing over the wing root
def hump(z,w,h):
    th=np.linspace(0,math.pi,15);a,c,u,dn=sec(z);b=float(c+u)-.55;q=np.c_[w*sp(np.cos(th),.75),b+(h-b)*sp(np.sin(th),.75),np.full(15,z)];return np.r_[q,q[::-1]*[.98,0,1]+[0,b-.05,0]]
loft('Fuselage_Wing_Fairing','Livery_White',[hump(z,w,h) for z,w,h in((7.6,1.0,2.72),(6.7,1.6,2.98),(5.4,2.0,3.30),(4.0,2.2,3.50),(1.5,2.25,3.58),(-1.5,2.2,3.46),(-3.6,1.95,3.22),(-5.6,1.5,2.96),(-7.4,.9,2.72))],crease=60)
# ---------------------------------------------------------------- tail
def fsec(y,c0,c1):
    le,te=lin(y,[(2.3,-13.9),(3.4,-15.5),(11.0,-20.9)]),lin(y,[(2.3,-22.4),(11.0,-24.35)]);c=le-te;f=foil(.115,c0,c1,camber=0);return np.c_[f[:,1]*c,np.full(len(f),y),le-f[:,0]*c]
R1,R2=3.15,10.35;loft('Stabilizer_V','Livery_White',[fsec(y,0,.698 if R1<y<R2 else 1.) for y in(2.3,R1-e,R1+e,3.4,7,R2-e,R2+e,11.0)])
h=lambda y:fsec(y,.71,1.)[8]*np.array([0,1,1]);a,b=h(R1),h(R2);o=(a+b)/2;yy=(b-a)/np.linalg.norm(b-a);F=np.stack([[1,0,0],yy,np.cross([1,0,0],yy)],1)
loft('Rudder','Livery_White',[(fsec(y,.71,1.)-o)@F for y in(R1+.03,7,R2-.03)]);PIV['Rudder']=(o.tolist(),quat(F))
def ssec(x,s,c0,c1):
    le,te=lin(x,[(0,-20.35),(.4,-20.45),(9.1,-22.95),(9.5,-23.5)]),lin(x,[(0,-24.75),(9.5,-25.42)]);c=le-te;f=foil(.105,c0,c1,camber=0);return np.c_[np.full(len(f),s*x),np.full(len(f),11.12)+f[:,1]*c,le-f[:,0]*c]
for s in(1,-1):loft('Stabilizer_H','Livery_White',[ssec(x,s,0,.688 if .55<x<9.0 else 1.) for x in(0,.55-e,.55+e,5,9-e,9+e,9.3,9.5)])
part('Elevator_%',lambda x:ssec(x,1,.70,1.),.58,8.97,'Livery_White',lambda x:ssec(x,1,.70,1.)[[8],:].mean(0))
tube('Stabilizer_H','Livery_White',[(-25.3,.03),(-24.5,.24),(-22.5,.36),(-21,.30),(-20.2,.05)],(0,11.12,0),n=16)
# ---------------------------------------------------------------- engines and propellers
par={};spins=[]
for s,L in((1,'L'),(-1,'R')):
    for i,x in((1,6.25),(2,12.15)):
        N=f'Nacelle_{L}{i}';le=lin(x,WLE);y=lin(x,WY0)-.62;z=le+2.95;c=(s*x,y,0)
        tube(N,'Livery_White',[(le-3.9,.05),(le-2.9,.34),(le-1.2,.72),(le+.6,.90),(le+1.9,.84),(le+2.5,.68),(z-.12,.50),(z-.12,.40)],c,n=28,sy=1.12)
        tube(N,'Livery_White',[(le+.2,.12),(le+1.0,.42),(le+2.1,.46),(z-.35,.40),(z-.35,.33)],(s*x,y-.62,0),n=18,sy=.75);tube(N,'Metal_Dark',[(z-.36,.33),(z-.55,.30),(z-.6,.01)],(s*x,y-.62,0),n=18,sy=.75)
        tube(N,'Metal_Dark',[(le-1.7,.17),(le-1.0,.25),(le-.4,.2),(le+.3,.02)],(s*x+s*.62,y-.12,0),n=14)
        B=f'Prop_{L}{i}';hand=s*(1 if i==1 else -1)   # inner propellers go down on the outside, outer ones down on the inside
        blades(B,8,2.665,.36,lambda q:.20+.27*math.sin(min(1,q*1.02)*math.pi)**.8*(1.12-q*.35) if q<.985 else .12,lambda q:78-52*q,lambda q:.16*math.sin(math.pi*q)-.34*max(0,q-.45)**1.6*1.9,hand=hand,tipat=.95)
        tube(B,'Livery_White',[(-.12,.50),(.18,.49),(.45,.42),(.72,.27),(.88,.10),(.92,.01)],n=24);tube(B,'Metal_Dark',[(-.12,.50),(-.13,.02)],n=24)
        PIV[B]=([s*x,y,z],None);par[B]=N;spins.append((B,'rotation',*spin('z',hand)))
# ---------------------------------------------------------------- landing gear: three twin-wheel legs a side, in long fairings
for s,L in((1,'L'),(-1,'R')):
    N='Fuselage_Sponson_'+L;S=[]
    for z,w,t,b in((5.4,.10,-1.7,-2.0),(4.6,.55,-1.35,-2.45),(3.3,.86,-1.05,-2.72),(1.0,.95,-.95,-2.80),(-3.2,.95,-.95,-2.80),(-4.6,.72,-1.10,-2.62),(-6.4,.12,-1.75,-2.1)):
        th=np.linspace(-math.pi/2,math.pi/2,11);yy_=(t+b)/2+(t-b)/2*sp(np.sin(th),.7);q=np.c_[s*np.maximum(2.30+w*sp(np.cos(th),.7),width(np.full(11,z),yy_,.02)),yy_,np.full(11,z)];i=q[::-1].copy();i[:,0]=s*np.maximum(1.7,width(np.full(11,z),i[:,1],.05));S.append(np.r_[q,i])
    loft(N,'Livery_White',S,crease=50)
    G='Gear_Main_'+L
    for z in(1.25,-.45,-2.15):
        for x in(2.36,2.94):wheel(G,(s*x,-GROUND+.60,z),.60,.40)
        tube(G,'Metal',[(-.36,.07),(.36,.07)],(s*2.65,-GROUND+.60,z),'x',10);tube(G,'Metal',[(-GROUND+.6,.10),(-1.7,.12)],(s*2.65,0,z),'y',10);box(G,'Metal',(s*2.65-.07,-GROUND+.75,z-.55),(s*2.65+.07,-GROUND+.95,z+.02))
nz=14.3
for x in(-.33,.33):wheel('Gear_Nose',(x,-GROUND+.48,nz),.48,.30)
tube('Gear_Nose','Metal',[(-.4,.06),(.4,.06)],(0,-GROUND+.48,nz),'x',10);tube('Gear_Nose','Metal',[(-GROUND+.48,.08),(-2.1,.10)],(0,0,nz),'y',10);box('Gear_Nose','Livery_White',(-.56,-2.72,nz-.6),(-.53,-2.32,nz+.6));box('Gear_Nose','Livery_White',(.53,-2.72,nz-.6),(.56,-2.32,nz+.6))
piv['Gear_Nose']=[0,-2.2,nz]
# lights
for s,L,m in((1,'L','Light_Red'),(-1,'R','Light_Green')):ball('Nav_'+L,m,np.array([s*(HS-.02),1.74,-3.5]),(.07,.06,.14))
ball('Nav_Tail','Light_White',np.array([0,11.12,-25.32]),(.06,.06,.06));ball('Beacon_Top','Light_Red',np.array([0,3.62,1.0]),(.09,.08,.09))
# ---------------------------------------------------------------- cockpit
DY,DZ=.34,3.62
for m,p,n,t in d.prims('Cockpit_Deck'):
    p=p*[1.08,1,1]+[0,DY,DZ]
    if m=='Cargo_Floor':continue
    add('Cockpit_Deck',m,p,n,t)
sheet('Cockpit_Deck','Cargo_Floor',.20,HF,16.4,1);sheet('Cockpit_Deck','Cargo_Floor',.14,16.4,HF,-1)
for m,p,n,t in MESH['Cockpit_Deck']:
    lim=np.maximum(.05,width(np.clip(p[:,2],TAIL,NOSE-.1),np.clip(p[:,1],-1,2.4),INS+.01));p[:,0]=np.clip(p[:,0],-lim,lim)
wall('Cockpit_Wall','Cockpit_Liner',HF+.02,1,.2);wall('Cockpit_Wall','Cockpit_Liner',17.55,-1,-.6)
# ---------------------------------------------------------------- write
for k,o in piv.items():PIV[k]=(o,None);MESH[k]=[(m,p-np.array(o,np.float32),n,t) for m,p,n,t in MESH[k]]
an={}
def door(k,ax,deg,t):an[k+'_Open']=[(k,'rotation',*turn(ax,deg,t))];an[k+'_Close']=[(k,'rotation',*turn(ax,deg,t,True))]
door('Door_Ramp','x',-RA,3.);door('Door_Cargo_Upper','x',-31,2.5);door('Door_Crew_L','z',-140,2.5);door('Door_Para_L','y',94,1.6);door('Door_Para_R','y',-94,1.6)
an['GearRetract']=[(g,p,*d.curve('GearRetract',g,p)) for g in('Gear_Main_L','Gear_Main_R') for p in('translation','scale')]+[('Gear_Nose',p,*d.curve('GearRetract','Gear_Nose',p)) for p in('rotation','scale')];an['PropSpin']=spins
mats=d.J['materials']
write('A400M.glb','A400M',dict(ground_offset_m=GROUND,length_m=45.1,span_m=42.4,note='Airbus A400M. Nose +Z, origin on the body axis near the centre of gravity.'),mats,an,par)
json.dump([[float(a) for a in s] for s in seats],open('A400M-seats.json','w'))
a=np.concatenate([m[1] for k in('Fuselage','Stabilizer_V') for m in MESH[k]]);print('liv',a[:,2].min(),a[:,2].max(),a[:,1].min(),a[:,1].max(),'seats',len(seats))
