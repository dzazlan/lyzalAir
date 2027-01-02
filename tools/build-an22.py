"""Antonov An-22 "Antei" for Lyzal Air.
Outside: the An-22A of FlightGear by Emmanuel Baranger (helijah), Firefly and Herbert Wagner (GPL v2 or later, github.com/HerbyW/AN-22A), made lighter, all its doors kept.
Inside: a hold to drive into, side doors to walk in by and a cockpit by Lyzal Air.
Usage: python3 build-an22.py <AN-22A folder>   (needs C-130J.glb: git show 2f3da8e:classic/models/C-130J.glb, and A400M.glb beside it for the list of materials)"""
import sys,bpy
from airkit import *
import airkit as K
from mathutils.bvhtree import BVHTree
from acread import read
A=read(sys.argv[1]+'/Models/an22-11.ac');I=read(sys.argv[1]+'/Models/Interior/interior-08.ac')
DZ,DY=-3.9,1.9   # the centre of gravity becomes the origin
W=np.array([0,DY,DZ]);gm=lambda v:np.c_[v[:,2],v[:,1],-v[:,0]]+W
Y=lambda y:y+DY
Z=lambda z:z+DZ
GROUND=6.05-DY   # wheels touch here
LW='Livery_White'
# ---------------------------------------------------------------- triangles of the source
def tris(o):
    t=[];s=[]
    for _,_,_,c in o['poly']:
        i=[a for a,_,_ in c]
        for k in range(1,len(i)-1):t.append((i[0],i[k],i[k+1]))
    return gm(o['v']),np.array(t)
def lighter(p,t,keep):
    """fewer triangles (Blender's edge collapse)"""
    u,i=np.unique((p*5e3).round().astype(np.int64),axis=0,return_inverse=True);f,i=np.unique(i.ravel(),return_index=True)[0:2],i.ravel();q=p[f[1]];t=i[t];t=t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2])]
    m=bpy.data.meshes.new('m');m.from_pydata(q.tolist(),[],t.tolist());o=bpy.data.objects.new('m',m);bpy.context.scene.collection.objects.link(o);d=o.modifiers.new('d','DECIMATE');d.ratio=keep;d.use_collapse_triangulate=True
    e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();e.calc_loop_triangles();r=np.array([v.co[:] for v in e.vertices]),np.array([x.vertices[:] for x in e.loop_triangles]);bpy.data.objects.remove(o);return r
def comps(p,t):
    _,i=np.unique((p*2e3).round().astype(np.int64),axis=0,return_inverse=True);i=i.ravel();par=np.arange(i.max()+1)
    def f(a):
        while par[a]!=a:par[a]=par[par[a]];a=par[a]
        return a
    for a,b,c in i[t]:par[f(b)]=f(a);par[f(c)]=f(a)
    r=np.array([f(a) for a in i[t[:,0]]]);return [t[r==k] for k in np.unique(r)]
def put(node,mat,p,t,crease=38):
    if len(t):u,i=np.unique(t,return_inverse=True);flat(node,mat,p[u],i.reshape(-1,3),crease)
def whole(node,mat,name,keep=1.,crease=38,pick=None):
    p,t=tris(A[name]);p,t=lighter(p,t,keep) if keep<1 else (p,t)
    if pick is not None:t=t[pick(p[t].mean(1))]
    put(node,mat,p,t,crease);return p,t
bpy.ops.wm.read_factory_settings(use_empty=True);MESH.clear();piv={}
fp,ft=tris(A['fuselage']);put('Fuselage',LW,fp,ft)
T0=BVHTree.FromPolygons(fp.tolist(),ft.tolist())
def half(z,y,ins=.12):   # half width of the body
    h=T0.ray_cast((0,y,z),(1,0,0));return max(.02,h[3]-ins) if h[0] else .02
for s,L in((1,'L'),(-1,'R')):
    side=lambda c,s=s:c[:,0]*s>0
    whole('Wing_'+L,LW,'ailes',1,pick=side)
    whole('Stabilizer_V',LW,'derives',.55,pick=side)
whole('Stabilizer_H',LW,'ailes2')
# ---------------------------------------------------------------- engines
def nac(c):return np.array([('L' if x>0 else 'R')+('1' if abs(x)<10 else '2') for x in c[:,0]])
for n,m,k in(('moteurs',LW,1),('prise-air',LW,.6),('echappes','Metal_Dark',.4)):
    p,t=tris(A[n]);p,t=lighter(p,t,k) if k<1 else (p,t);w=nac(p[t].mean(1))
    for b in('L1','L2','R1','R2'):put('Nacelle_'+b,m,p,t[w==b])
p,t=tris(A['trous']);dark=[]
for c in comps(p,t):
    q=p[c].reshape(-1,3);m=q.mean(0);zr=m[2]-DZ
    if abs(m[0])>6 and zr>0:
        a,b=lighter(p,c,.45) if len(c)>100 else (p,c);put('Nacelle_'+nac(m[None])[0],'Metal_Dark',a,b)
    elif zr<-18:put('Stabilizer_V' if abs(m[0])>6.5 else 'Stabilizer_H','Metal_Dark',p,c)
    elif abs(m[0])>6 or abs(m[0])<.2 and np.ptp(q[:,0])>9:put('Wing_L' if m[0]>0 else 'Wing_R','Metal_Dark',p,c)
    else:put('Fuselage_Wells','Metal_Dark',p,c)
SP='Spinner_Blue'
spins=[];par={}
for (a,b),n,boss in((('G','I'),'L1','bolGI'),(('G','E'),'L2','bolGE'),(('D','I'),'R1','bolDI'),(('D','E'),'R2',None)):
    for k,row in(('1',''),('2','B')):
        N='Prop_'+n+row;p,t=tris(A[f'helice{a}{b}{k}']);c=gm(A[f'helice{a}{b}{k}']['o'][None])[0];p,t=lighter(p,t,.36);r=np.linalg.norm((p-c)[:,:2],axis=1)[t].mean(1)
        for m,g in(('Metal_Dark',r<.5),('Prop_Black',(r>=.5)&(r<2.8)),('Prop_Tip_Yellow',r>=2.8)):put(N,m,p,t[g],30)
        q=boss+k if boss else ('Untitled' if k=='1' else 'Untitled.001');p,t=tris(A[q]);p,t=lighter(p,t,.5) if len(t)>200 else (p,t);put(N,SP,p,t);piv[N]=[float(x) for x in c];par[N]='Nacelle_'+n;spins.append((N,'rotation',*spin('z',1 if row else -1)))
# ---------------------------------------------------------------- moving surfaces: the hinge lines are those of the source (x back, y right, z up)
def hinged(N,src,l,keep=1.):
    a,b=[np.array([-q[1],q[2],-q[0]])+W for q in(l[:3],l[3:])]
    if a[0]>b[0]:a,b=b,a
    if a[0]<0 and b[0]<=0:pass
    o,F=hinge_frame(a,b,1);p,t=tris(A[src]);p,t=lighter(p,t,keep) if keep<1 else (p,t);put(N,LW,(p-o)@F,t);PIV[N]=([float(x) for x in o],quat(F))
hinged('Aileron_L','aileronG',[-2.05884,-31.84778,-.43201,-2.16878,-20.41098,.27515]);hinged('Aileron_R','aileronD',[-2.16878,20.41098,.27515,-2.05884,31.84778,-.43201])
hinged('Flap_L','voletG',[-1.42417,-20.41098,.13863,-1.42417,-2.80481,.15901]);hinged('Flap_R','voletD',[-1.42417,2.80481,.15901,-1.42417,20.41098,.13863])
hinged('Elevator_L','profondeurG',[24.60271,-9.3845,1.66719,24.7614,-1.97763,1.6436]);hinged('Elevator_R','profondeurD',[24.7614,1.97763,1.6436,24.60271,9.3845,1.66719])
for s,L,c in((1,'L','G'),(-1,'R','D')):   # four rudders, two to a fin: upper and lower turn together
    a,b=np.array([s*6.9422,-1.492,-23.0613])+W,np.array([s*6.9422,5.5757,-23.2129])+W;y=(b-a)/np.linalg.norm(b-a);x=np.array([1.,0,0]);F=np.stack([x,y,np.cross(x,y)],1);o=(a+b)/2
    for n in('direction'+c+'B','direction'+c+'H'):p,t=tris(A[n]);put('Rudder_'+L,LW,(p-o)@F,t)
    PIV['Rudder_'+L]=([float(q) for q in o],quat(F))
# ---------------------------------------------------------------- wheels: legs go straight up, the nose wheel folds forward
low=-GROUND
def wheel_(N,p,t,c,hub,dy):
    e=p[t].mean(1);r=np.hypot(e[:,1]-c[1],e[:,2]-c[2])
    for m,g,k,cr in(('Metal',r<hub,.22,30),('Rubber',r>=hub,.3,60)):
        if g.any():a,b=lighter(p,t[g],k);put(N,m,a+[0,dy,0],b,cr)
for s,L,c in((1,'L','G'),(-1,'R','D')):
    for k in '123':
        p,t=tris(A[f'roue{c}{k}']);dy=low-p[:,1].min();wheel_('Gear_Main_'+L,p,t,gm(A[f'roue{c}{k}']['o'][None])[0],.47,dy)
        p,t=tris(A[f'axe{c}{k}']);p,t=lighter(p,t,.5);p=p.copy();p[p[:,1]<p[:,1].mean()]+=[0,dy,0];put('Gear_Main_'+L,'Metal',p,t,30)
p,t=tris(A['roueA']);dy=low-p[:,1].min();x0=gm(A['roueA']['o'][None])[0];wheel_('Gear_Nose',p,t,x0,.4,dy);p,t=tris(A['axeA']);p,t=lighter(p,t,.5);put('Gear_Nose','Metal',p+[0,dy,0],t,30);piv['Gear_Nose']=[0,Y(-4.0),Z(20.4066)]
gear=[]
def flap_(N,names,o,ax,deg,out):   # a gear door: stands open at rest (wheels down); `out`: which way its middle goes
    o=np.array(o,float)+W;ax=np.array(ax,float);ax/=np.linalg.norm(ax);P=[tris(A[n]) for n in names];c=np.concatenate([p for p,_ in P]).mean(0)-o;M=lambda a:np.eye(3)+math.sin(a)*(X:=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]))+(1-math.cos(a))*X@X
    a=math.radians(deg);a=a if (M(a)@c)[0]*out>(M(-a)@c)[0]*out else -a
    z=ax if abs(ax[2])>.5 else ax;y=np.cross(z,[1.,0,0]);y/=np.linalg.norm(y);B=np.stack([np.cross(y,z),y,z],1)
    for p,t in P:p,t=lighter(p,t,.22);put(N,LW,((p-o)@B),t)
    PIV[N]=([float(q) for q in o],quat(M(a)@B));k=np.linspace(0,1,9);e=np.clip((k-.75)/.25,0,1);e=e*e*(3-2*e);v=np.zeros((9,4));v[:,2]=np.sin(-a*e/2);v[:,3]=np.cos(-a*e/2);gear.append((N,'rotation',k*4,v))
for s,L,c in((1,'L','G'),(-1,'R','D')):
    flap_('Gear_Door_Out_'+L,[f'porte{c}E{k}' for k in '123'],(s*3.7554,-4.37367,3.4),(0,0,1),80,s);flap_('Gear_Door_In_'+L,[f'porte{c}I{k}' for k in '123'],(s*3.0554,-4.03367,3.4),(0,0,1),30,-s)
    flap_('Gear_Door_Nose_'+L,['porteA'+c],(s*.93618,-4.1167,23.52935),(0,-.30742,-2.1927),90,s);flap_('Gear_Door_Nose2_'+L,['porteA'+c+'2'],(s*.31404,-4.53387,21.33664),(0,-.066,-.802),90,s)
k=np.linspace(0,1,9);e=np.clip(k/.78,0,1);e=e*e*(3-2*e)
for L in 'LR':gear.append(('Gear_Main_'+L,'translation',k*4,np.c_[0*e,1.12*e,0*e]))
v=np.zeros((9,4));v[:,0]=np.sin(math.radians(-102)*e/2);v[:,3]=np.cos(math.radians(-102)*e/2);gear.append(('Gear_Nose','rotation',k*4,v))
# ---------------------------------------------------------------- glass
v=A['vitres'];v['v']=v['v']-[0,10,0] if v['v'][:,1].max()>-3+10-3.5+.0 and v['v'][:,1].mean()>5 else v['v'];put('Windshield','Window_Glass',*tris(v));print('glass',tris(v)[0].min(0)-W,tris(v)[0].max(0)-W)
# ---------------------------------------------------------------- the hold
FL=Y(-4.24);HW=2.25;HF,HB=Z(15.),Z(-5.82);DR=(Z(7.68),Z(8.64));DT=Y(-2.95);DL=Y(-4.69);SH=Y(-1.0);TP=Y(-.12)
def quad(node,mat,a,b,c,d,n):p=np.array([a,b,c,d],float);nn=np.tile(np.array(n,float),(4,1));add(node,mat,p,nn,face(p,nn,np.array([[0,1,2],[0,2,3]])))
def rect(node,mat,x,y0,y1,z0,z1,nx):quad(node,mat,(x,y0,z0),(x,y1,z0),(x,y1,z1),(x,y0,z1),(nx,0,0))
quad('Cabin_Floor','Cargo_Floor',(HW,FL,HF),(-HW,FL,HF),(-HW,FL,HB),(HW,FL,HB),(0,1,0))
for s in(1,-1):
    for z0,z1,y0 in((HF,DR[1],FL),(DR[1],DR[0],DT),(DR[0],HB,FL)):rect('Cabin_Liner','Hold_Lining',s*HW,y0,SH,z0,z1,-s)
    quad('Cabin_Liner','Hold_Lining',(s*HW,SH,HF),(s*1.75,TP-.12,HF),(s*1.75,TP-.12,HB),(s*HW,SH,HB),(-s*.85,-.5,0));quad('Cabin_Liner','Hold_Lining',(s*1.75,TP-.12,HF),(0,TP,HF),(0,TP,HB),(s*1.75,TP-.12,HB),(0,-1,0))
    # the passage to the side door, one step lower
    q=s*4.35;box('Cabin_Passage','Cargo_Floor',(min(s*HW,q),DL-.03,DR[0]),(max(s*HW,q),DL,DR[1]));box('Cabin_Passage','Metal',(min(s*HW,s*(HW+.34)),DL,DR[0]),(max(s*HW,s*(HW+.34)),(DL+FL)/2,DR[1]));rect('Cabin_Passage','Cargo_Floor',s*HW,DL,FL,DR[0],DR[1],s)
    for z,n in((DR[0],1),(DR[1],-1)):quad('Cabin_Passage','Hold_Lining',(s*HW,DL,z),(s*HW,DT,z),(s*4.4,DT,z),(s*4.4,DL,z),(0,0,n))
    quad('Cabin_Passage','Hold_Lining',(s*HW,DT,DR[0]),(s*HW,DT,DR[1]),(s*4.4,DT,DR[1]),(s*4.4,DT,DR[0]),(0,-1,0))
prof=np.array([(HW,FL),(HW,SH),(1.75,TP-.12),(0,TP),(-1.75,TP-.12),(-HW,SH),(-HW,FL)])
def ring(z,yc=-1.9):
    q=[]
    for a in np.linspace(-2.05,2.05,41):
        d=(math.sin(a),math.cos(a),0);h=T0.ray_cast((0,Y(yc),z),d)
        if h[0]:q.append(np.array(h[0])[:2]-np.array(d[:2])*.1)
    return np.array(q)
# frame between the end of the hold and the wider tail; front wall with a door frame; back of the cockpit
r=ring(HB-.02);r=r[r[:,1]>FL+.02] if 0 else r;out=np.r_[[[-half(HB-.02,FL+.1)-.0,FL]],r[(r[:,1]>FL+.05)],[[half(HB-.02,FL+.1),FL]]]
v_,f_=tri2d(np.zeros((0,2)),[out],keep=out);g=inside(v_[f_].mean(1),prof) if 0 else None
def plate(node,mat,z,nz,o,hole=None):
    if hole is not None:o=np.r_[o,hole]   # one outline: round the outside and back along the opening
    v,f=tri2d(np.zeros((0,2)),[o],keep=o);p=np.c_[v,np.full(len(v),z)];n=np.tile([0,0,nz],(len(p),1)).astype(float);add(node,mat,p,n,face(p,n,f))
plate('Cabin_Aft_Frame','Hold_Lining',HB-.02,-1,out[:-1]+0,np.r_[[[HW+.3,FL]],prof*[1.0001,1]])
plate('Cabin_Front_Wall','Hold_Lining',HF,-1,prof)
# tail: the source's own lining behind the hold, and round the cockpit
p,t=tris(I['interior']);c=p[t].mean(1);put('Cabin_Tail_Liner','Hold_Lining',p,t[(c[:,2]<HB-.02)]);put('Cockpit_Liner','Cockpit_Liner',p,t[(c[:,2]>Z(21.2))])
b=ring(Z(-20.2),.9);plate('Cabin_Aft_Wall','Hold_Lining',Z(-20.2),1,b)
# ribs, tie-down points and pipes along the walls
for s in(1,-1):
    for z in np.arange(HF-.5,HB+.2,-1.04):
        if DR[0]-.15<z<DR[1]+.15:continue
        x=s*(HW-.03);box('Cabin_Ribs','Seat_Frame',(min(x,x-s*.05),FL,z-.06),(max(x,x-s*.05),SH,z+.06));
        for q in(.55,1.35):box('Cabin_Ribs','Metal',(s*q-.07,FL,z-.07),(s*q+.07,FL+.012,z+.07))
    for y,w in((Y(-1.25),.05),(Y(-1.45),.03)):box('Cabin_Pipes','Metal_Dark' if w>.04 else 'Troop_Seat_Red',(s*(HW-.12)-w,y-w,HB+.3),(s*(HW-.12)+w,y+w,HF-.2))
# fold-down seats
seats=[]
for s in(1,-1):
    for z in np.arange(HF-1.1,HB+1.2,-.58):
        if DR[0]-.45<z<DR[1]+.45:continue
        x=s*1.98;box('Cabin_Seats','Troop_Seat_Red',(x-.21,FL+.44,z-.23),(x+.21,FL+.49,z+.23));xx=s*2.16;box('Cabin_Seats','Troop_Seat_Red',(xx-.025,FL+.56,z-.22),(xx+.025,FL+1.10,z+.22));box('Cabin_Seats','Seat_Frame',(s*1.80-.02,FL,z-.02),(s*1.80+.02,FL+.44,z+.02));seats.append([round(x,3),round(FL+.49,3),round(float(z),3)])
for i in range(5):
    z=Z(12.4)-3.3*i;h=1.55 if i%2 else 1.2;N=f'Cargo_Pallet_{i+1}';box(N,'Metal',(-1.3,FL,z-1.45),(1.3,FL+.10,z+1.45));box(N,'Pallet_Cargo',(-1.22,FL+.10,z-1.37),(1.22,FL+.1+h,z+1.37));box(N,'Cargo_Net',(-1.25,FL+.07+h,z-1.4),(1.25,FL+.13+h,z+1.4))
    for x in(-1.25,1.25):
        for q in(-.8,0,.8):box(N,'Cargo_Net',(x-.02,FL+.1,z+q-.03),(x+.02,FL+.1+h,z+q+.03))
for i in range(9):box('Cabin_Ladder','Metal',(-1.6,FL+.28*(i+1)-.03,HF-.62+.05*i),(-1.0,FL+.28*(i+1),HF-.32+.05*i))
for x in(-1.63,-.97):quad('Cabin_Ladder','Metal',(x,FL,HF-.66),(x,FL,HF-.56),(x,FL+2.8,HF-.06),(x,FL+2.8,HF-.16),(1,0,0))
# ---------------------------------------------------------------- doors
for s,L,c in((1,'L','G'),(-1,'R','D')):
    N='Door_Crew_'+L;p,t=tris(A['porte'+c]);put(N,LW,p,t);q=p-[s*.07,0,0];put(N,'Hold_Lining',q,t[:,::-1]);piv[N]=[float(s*4.7),float(p[:,1].mean()),float(p[:,2].max())]
    y=float(p[:,1].mean());box(N,'Metal',(s*4.55-.05 if s>0 else s*4.55-.05,y-.1,Z(7.95)),(s*4.55+.05,y-.05,Z(8.25)))
p,t=tris(A['baieH']);put('Door_Cargo_Upper',LW,p,t);put('Door_Cargo_Upper','Hold_Lining',p+[0,.1,0],t[:,::-1]);piv['Door_Cargo_Upper']=[0,Y(-.09422),Z(-20.60851)];UP=20
# ramp: the source's skin, and on it a flat floor that carries on from the floor of the hold
p,t=tris(A['baieB']);put('Door_Ramp',LW,p,t);RE=p[:,2].min()+.02;B0=BVHTree.FromPolygons(p.tolist(),t.tolist())
def top(x,z):h=B0.ray_cast((x,9,z),(0,-1,0));return h[0][1] if h[0] else -9
zs=np.linspace(HB-.05,RE,14);RW=2.38;need=max((top(x,z)+.03-FL)/(HB-z) for z in zs[3:] for x in np.linspace(-2.2,2.2,9));slope=need;yend=FL+slope*(HB-RE);print('ramp floor rises',round(math.degrees(math.atan(slope)),1),'deg to',round(yend-DY,2),'raw')
pl=lambda z:FL+slope*(HB-z)
quad('Door_Ramp','Cargo_Floor',(RW,pl(HB),HB),(-RW,pl(HB),HB),(-RW,pl(RE),RE),(RW,pl(RE),RE),(0,1,0))
for s in(1,-1):
    q=np.array([[(s*RW,pl(z),z),(s*RW,max(pl(z)-.2,min(pl(z)-.02,top(s*min(RW,2.3),z))),z)] for z in zs]).reshape(-1,3);n=np.tile([s,0.,0],(len(q),1));add('Door_Ramp','Hold_Lining',q,n,face(q,n,np.concatenate([[(2*i,2*i+1,2*i+2),(2*i+1,2*i+3,2*i+2)] for i in range(len(zs)-1)])))
xx=np.linspace(-RW,RW,9);q=np.array([[(a,pl(RE),RE),(a,max(pl(RE)-.2,min(pl(RE)-.02,top(np.clip(a,-2.2,2.2),RE+.05))),RE)] for a in xx]).reshape(-1,3);n=np.tile([0,0,-1.],(len(q),1));add('Door_Ramp','Hold_Lining',q,n,face(q,n,np.concatenate([[(2*i,2*i+1,2*i+2),(2*i+1,2*i+3,2*i+2)] for i in range(8)])))
L_=math.hypot(HB-RE,yend-FL);a0=math.atan(slope)
for a in np.arange(.5,L_-.2,.42):   # cross bars for grip
    z=HB-a*math.cos(a0);y=FL+a*math.sin(a0);box('Door_Ramp','Metal',(-RW+.15,y,z-.025),(RW-.15,y+.018,z+.025),np.array([[1,0,0],[0,math.cos(a0),math.sin(a0)],[0,-math.sin(a0),math.cos(a0)]]),np.array([0,y,z]))
piv['Door_Ramp']=[0,FL,HB];RA=math.degrees(a0+math.asin((FL+GROUND-.10)/L_));print('ramp opens',round(RA,1),'deg, lies at',round(RA-math.degrees(a0),1),'deg, length',round(L_,2))
# ---------------------------------------------------------------- cockpit, from the fleet's old C-130J
d=Donor('C-130J.glb');EYE=(.55,Y(-.78),Z(24.0));CF=EYE[1]-1.32;EZ=11.55;MK=[]
for m,p,n,t in d.prims('Cockpit_Deck'):
    if m=='Cargo_Floor':continue
    add('Cockpit_Deck',m,p+[0,EYE[1]-1.18,EYE[2]-EZ],n,t)
for m,p,n,t in MESH['Cockpit_Deck']:
    for i in range(len(p)):
        w=half(float(np.clip(p[i,2],Z(-20),Z(28))),float(p[i,1]),.14);p[i,0]=np.clip(p[i,0],-w,w)
zs=np.linspace(Z(21.9),Z(25.9),9);p=np.array([[(half(z,CF),CF,z),(-half(z,CF),CF,z)] for z in zs]).reshape(-1,3);n=np.tile([0,1.,0],(len(p),1));add('Cockpit_Deck','Cargo_Floor',p,n,face(p,n,np.concatenate([[(2*i,2*i+1,2*i+2),(2*i+1,2*i+3,2*i+2)] for i in range(8)])))
plate('Cockpit_Wall','Cockpit_Liner',Z(26.05),-1,ring(Z(26.05),-1.6));plate('Cockpit_Wall','Cockpit_Liner',Z(21.9),1,ring(Z(21.9),-1.7));w=half(Z(25.9),CF);print('cockpit floor',round(CF,2),'eye',np.round(EYE,2),'width at the panel',round(half(EYE[2]+1.05,EYE[1]-.6),2))
# ---------------------------------------------------------------- lights
for s,L,m in((1,'L','Light_Red'),(-1,'R','Light_Green')):
    p=MESH['Wing_'+L][0][1];q=p[np.abs(p[:,0]).argmax()];ball('Nav_'+L,m,np.array(q),(.09,.07,.16))
q=fp[fp[:,2].argmin()];ball('Nav_Tail','Light_White',np.array([0,q[1],q[2]-.03]),(.07,.07,.07));h=T0.ray_cast((0,20,Z(4.)),(0,-1,0));ball('Beacon_Top','Light_Red',np.array([0,h[0][1]+.08,Z(4.)]),(.11,.1,.11))
# ---------------------------------------------------------------- write
for k,o in piv.items():PIV[k]=(o,None);MESH[k]=[(m,p-np.array(o,np.float32),n,t) for m,p,n,t in MESH[k]]
an={}
def door(k,ax,deg,t):an[k+'_Open']=[(k,'rotation',*turn(ax,deg,t))];an[k+'_Close']=[(k,'rotation',*turn(ax,deg,t,True))]
door('Door_Ramp','x',-RA,3.5);door('Door_Cargo_Upper','x',-UP,2.8);door('Door_Crew_L','y',-88,1.8);door('Door_Crew_R','y',88,1.8);an['GearRetract']=gear;an['PropSpin']=spins
mats=Donor('A400M.glb').J['materials'];mats.append(dict(name=SP,doubleSided=True,pbrMetallicRoughness=dict(baseColorFactor=[.03,.14,.36,1],roughnessFactor=.35,metallicFactor=.1)))
hold=dict(floor=FL,width=HW-.02,front=HF-.75,hinge=HB,length=L_,open=RA-math.degrees(a0),height=TP-.12-FL)
write('An22.glb','An22',dict(ground_offset_m=GROUND,length_m=57.8,span_m=64.4,hold={k:round(float(v),3) for k,v in hold.items()},note='Outside: An-22A of FlightGear by Emmanuel Baranger, Firefly and Herbert Wagner (GPL v2 or later), changed. Nose +Z, origin near the centre of gravity.'),mats,an,par)
json.dump([[float(a) for a in s] for s in seats],open('An22-seats.json','w'))
a=np.concatenate([m[1]+np.array(PIV[k][0] if k in PIV and PIV[k][1] is None else 0) for k in('Fuselage','Stabilizer_V') for m in MESH[k]]);print('liv',a[:,2].min().round(3),a[:,2].max().round(3),a[:,1].min().round(3),a[:,1].max().round(3),'seats',len(seats),'eye',[EYE[0],round(EYE[1],3),round(float(fp[:,2].max()-EYE[2]),3)],hold)
