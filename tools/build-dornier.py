"""Dornier 228 for Lyzal Air.
Outside, cabin lining and doors: the model "Dornier Do 228" by helijah (Emmanuel Baranger, Sketchfab, CC BY 4.0; also made for FlightGear).
Seats, radar, camera ball and searchlight: the game's own patrol plane.
Usage: python3 build-dornier.py do-228.obj texture.png old.glb out.glb atr72-old.glb seats.json"""
import bpy,sys,json,math,numpy as np,cv2
from artkit import *
from artkit import write
from objkit import readobj,loops,close
from glbkit import scene
from gl import load
SRC,TEX,OLD,OUT=sys.argv[1:5];R=readobj(SRC);I=cv2.imread(TEX)[:,:,::-1];S=len(I)
JO,BO=load(OLD);O=scene(OLD);M={};PIV={}
def add(node,mat,p,n,t,uv=None):
    if len(t):u,i=np.unique(t,return_inverse=True);M.setdefault(node,[]).append((mat,p[u],n[u],i.reshape(-1,3),None if uv is None else uv[u]))
def colour(q):c=q['uv'][q['t']].mean(1)%1;return I[np.minimum(S-1,((1-c[:,1])*S).astype(int)),np.minimum(S-1,(c[:,0]*S).astype(int))].astype(int)
def take(name,node,mat=None,sel=None,X=None,dark='Rubber'):
    """mat None: painted, with the black parts of the artist's picture kept black"""
    for q in R[name]:
        p,n,t=q['p'],q['n'],q['t']
        if X is not None:p=X[0]+(p-X[0])@X[1].T;n=n@X[1].T
        k=np.ones(len(t),bool) if sel is None else sel(p[t].mean(1))
        if mat:add(node,mat,p,n,t[k],q['uv'] if mat=='Wheel_Print' else None)
        else:
            u=q['uv'];t=t[k]
            for _ in range(4 if name=='moteurs' else 0):   # small triangles where the artist's picture changes from black to white, so the edge is clean
                sm=lambda w:I[np.minimum(S-1,((1-w[:,1]%1)*S).astype(int)),np.minimum(S-1,(w[:,0]%1*S).astype(int))].max(1)<46
                b=np.stack([sm(u[t].mean(1)),*[sm(u[t]@np.zeros(3) if 0 else (u[t]*np.array(w)[None,:,None]).sum(1)) for w in((.9,.05,.05),(.05,.9,.05),(.05,.05,.9),(.48,.48,.04),(.04,.48,.48),(.48,.04,.48))]],1);mix=b.any(1)&~b.all(1)
                if not mix.any():break
                f=t[mix];m=[(f[:,i]+0,f[:,(i+1)%3]+0) for i in range(3)];o=len(p);c=len(f);p=np.r_[p,*[(p[a]+p[b_])/2 for a,b_ in m]];n=np.r_[n,*[(n[a]+n[b_])/2 for a,b_ in m]];u=np.r_[u,*[(u[a]+u[b_])/2 for a,b_ in m]]
                x,y,z=o+np.arange(c),o+c+np.arange(c),o+2*c+np.arange(c);t=np.r_[t[~mix],np.c_[f[:,0],x,z],np.c_[x,f[:,1],y],np.c_[z,y,f[:,2]],np.c_[x,y,z]]
            sm=lambda w:I[np.minimum(S-1,((1-w[:,1]%1)*S).astype(int)),np.minimum(S-1,(w[:,0]%1*S).astype(int))].max(1)<46;d=sm(u[t].mean(1));k=np.ones(len(t),bool);add(node,dark,p,n,t[k&d]);add(node,'Livery_White',p,n,t[k&~d])
pts=lambda *a:np.concatenate([q['p'] for k in a for q in R[k]])
# ---------------------------------------------------------------- body
q=R['fuselage'][0];P,N,T=q['p'],q['n'],q['t'];N=N/(np.linalg.norm(N,axis=1,keepdims=True)+1e-9)
fn=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]);A=np.linalg.norm(fn,axis=1);fn/=A[:,None]+1e-12;C=P[T].mean(1)
flipped=((fn*N[T].mean(1)).sum(1)<0).mean();print('fuselage winding against normals',round(float(flipped),2))
# black surround of the cockpit windows, cut along a clean line instead of along the triangles
uv=q['uv'];ok=(np.abs(N[:,0])>.6)&(np.abs(P[:,1])<1);sd=lambda s:ok&(np.sign(P[:,0])==s)
SUR={}
for s in(1,-1):
    k=sd(s);f=lambda c:np.linalg.lstsq(np.c_[uv[k],np.ones(k.sum())],P[k][:,c],rcond=None)[0];az,ay=f(2),f(1)
    m=(I.max(2)<40).astype(np.uint8);n_,lab,st,_=cv2.connectedComponentsWithStats(m)
    best=None
    for i in range(1,n_):
        x,y,w,h,a=st[i]
        if a<900*(S/1000)**2 or y>.4*S:continue
        cs,_=cv2.findContours((lab==i).astype(np.uint8),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE);c=cv2.approxPolyDP(cs[0],2,True)[:,0].astype(float)/S;c=np.c_[c[:,0],1-c[:,1],np.ones(len(c))];poly=np.c_[c@az,c@ay]
        poly[:,1]=np.maximum(poly[:,1],.055)
        if poly[:,0].min()>4.5 and poly[:,0].max()<8:best=poly
    print('cockpit surround',s,None if best is None else best.round(2).tolist());SUR[s]=best
sg=np.where(fn[:,0]>.12,1,np.where(fn[:,0]<-.12,-1,0));sg=sg*(1 if flipped<.5 else -1);sg[np.sign(C[:,0])!=sg]=0
H=[]
for s,p in SUR.items():
    if p is not None:
        r=[]
        for a,b in zip(p,np.roll(p,-1,0)):n=max(1,int(np.linalg.norm(b-a)/.1));r+=[a+(b-a)*i/n for i in range(n)]
        H.append((np.array(r),s))
P1,N1,T1,got=split(P,N,T,sg,H)
c1=P1[T1].mean(1);z0,z1=(min(h[0][:,0].min() for h in H),max(h[0][:,0].max() for h in H)) if H else (0,0)
top=(np.abs(c1[:,0])<.4)&(c1[:,2]>6.0)&(c1[:,2]<6.95)&(c1[:,1]>.08)&(c1[:,1]<.76)   # posts between the front windows
add('Fuselage','Livery_White',P1,N1,T1[~top]);add('Fuselage','Window_Frame_Black',P1,N1,T1[top])
for g in got:add('Fuselage','Window_Frame_Black',P1,N1,g)
take('trous','Fuselage','Gear_Dark');take('ajouts','Fuselage');take('antenne','Fuselage')
for n in('vitres',):take(n,'Window_Glass','Window_Glass')
# ---------------------------------------------------------------- doors: found open in the source, closed here, opened again by the game
LP=loops(R['fuselage']);loop=lambda z0,z1,y0,y1,s:next(l for l in LP if abs(l[:,2].min()-z0)<.06 and abs(l[:,2].max()-z1)<.06 and abs(l[:,1].min()-y0)<.06 and np.sign(l[:,0].mean())==s)
def swing(names,hinge,to):
    """closing turn about an upright hinge: the far edge has to end up at 'to' along the body"""
    p=pts(names[0]);d=p[:,[0,2]]-[hinge[0],hinge[2]];r=np.linalg.norm(d,axis=1);f=d[r>r.max()-.02].mean(0);a0=math.atan2(f[0],f[1]);a1=math.atan2(0,to);d=(math.degrees(a1-a0)+180)%360-180;return d
Y=(0,1.,0);DO={}
for node,names,h,to in(('Door_Pax_L',['portecargoA','intportecargoA','vitrecargoA'],(.76,-.72,-.21),-1),('Door_Pax_Rear_L',['portecargoB','intportecargoB','vitrecargoB'],(.76,-.72,-1.48),1),('Door_Crew_L',['portecrew','intportecrew','vitrecrew'],(.76,-.26,6.37),-1),('Door_Crew_R',['portepassager','intportepassager','vitrepassager'],(-.76,-.26,6.37),-1)):
    h=np.array(h);d=swing(names,h,to);X=(h,Rot3(Y,d)) if 0 else (h,(lambda a:np.array([[math.cos(a),0,math.sin(a)],[0,1,0],[-math.sin(a),0,math.cos(a)]]))(math.radians(d)))
    e=pts(names[0]);e=h+(e-h)@X[1].T;print(node,'closes by',round(d,1),'box',e.min(0).round(2),e.max(0).round(2));DO[node]=-d
    
    if 'Crew' in node:   # black round the window, white below it, with a straight edge between them
        for q in R[names[0]]:
            p,n,t=h+(q['p']-h)@X[1].T,q['n']@X[1].T,q['t'];p2,n2,up,lo=split(p,n,t,np.full(len(t),1),[(np.array([[5.6,-.6],[6.6,-.6],[6.6,.055],[5.6,.055]]),1)]);add(node,'Window_Frame_Black',p2,n2,up);add(node,'Livery_White',p2,n2,lo[0])
    else:take(names[0],node,None,None,X,'Window_Frame_Black')
    take(names[1],node,'Cabin_Door',None,X);take(names[2],node,'Window_Glass',None,X);PIV[node]=(h,np.eye(3))
for l in(loop(7.27,8.33,-.64,-.07,1),loop(-2.74,-2.22,-.45,.22,1)):   # the baggage hatches stay shut: the plain skin of the other side fills them
    c=l.mean(0);h=l[np.argsort(np.arctan2(l[:,1]-c[1],l[:,2]-c[2]))][:,[2,1]];p2,n2,_,g=split(P,N,T,sg,[(h,-1)]);f=np.array([-1,1,1]);add('Fuselage','Livery_White',p2*f,n2*f,g[0][:,::-1])
    m=len(h);w=l[np.argsort(np.arctan2(l[:,1]-c[1],l[:,2]-c[2]))];d=w-c;d/=np.linalg.norm(d,axis=1,keepdims=True);r=np.r_[w-d*.006,w+d*.006]+[.004,0,0];i=np.arange(m);j=(i+1)%m;t=np.r_[np.c_[i,j,i+m],np.c_[j,j+m,i+m]];e=np.cross(r[t[:,1]]-r[t[:,0]],r[t[:,2]]-r[t[:,0]]);t[e[:,0]<0]=t[e[:,0]<0][:,::-1];add('Fuselage','Seam_Gray',r,np.tile([1.,0,0],(2*m,1)),t)
take('gons','Fuselage','Gear_Dark')
# ---------------------------------------------------------------- inside
def lining(name,mats):
    for q in R[name]:
        c=q['p'][q['t']].mean(1);k=c[:,2]>5.46;v=q['p'][q['t']];bad=(c[:,2]>6.35)&(np.abs(c[:,0])<.62)&(c[:,1]>.05)&(c[:,1]<.34);bad&=False
        add('Cabin_Liner' if name!='planchet' else 'Cabin_Floor',mats[0],q['p'],q['n'],q['t'][~k&~bad]);add('Cabin_Liner' if name!='planchet' else 'Cabin_Floor',mats[1],q['p'],q['n'],q['t'][k&~bad])
lining('inttour',('Cabin_Window_Bezel','Cockpit_Liner'));lining('interieur',('Cabin_Wall','Cockpit_Liner'));lining('planchet',('Cabin_Carpet','Cockpit_Floor'));take('cloison','Cabin_Bulkheads','Cabin_Wall');take('panel','Cockpit_Panel','Cockpit_Dark')
for q in O:
    n=q['node'];p=q['p'].copy()
    if n=='Cabin_Seats' and q['mat'].startswith('Cockpit'):add('Cabin_Console',q['mat'],p,q['n'],q['t'])
    elif n=='Cockpit_Deck' and q['mat']=='Cockpit_Panel':add(n,q['mat'],p,q['n'],q['t'][(np.abs(p[q['t']][:,:,0]).max(1)<.3)&(p[q['t']].mean(1)[:,1]<0)])
    elif n=='Radar_Belly':add(n,q['mat'],p+[0,-.10,0],q['n'],q['t'])
    elif n in('Sensor_Turret','Sensor_Mount'):add(n,q['mat'],p+[0,-.17,-1.05],q['n'],q['t'])
    elif n in('Searchlight','Searchlight_Lens'):add(n,q['mat'],p+[0,-.06,0],q['n'],q['t'])
SEATS=json.load(open(sys.argv[6]))['Do228-MPA'];AT=scene(sys.argv[5])   # the ATR's chairs, one by one
for q in AT:
    if q['node']=='Cabin_Seats':
        v=q['p'][q['t']];k=((np.abs(v[:,:,0]-.46)<.26)&(np.abs(v[:,:,2]-(5.9-.12))<.44)).all(1)
        for x,y,z in SEATS:add('Cabin_Seats',q['mat'],(q['p']-[.46,-1.05,5.9])*[.86,.96,.96]+[x,-.72,z],q['n'],q['t'][k])
    if q['node']=='Cockpit_Interior' and q['mat']=='Cockpit_Seat':
        add('Cockpit_Seats',q['mat'],(q['p']-[0,-1.05,9.12])*[.72,.9,.9]+[0,-.72,6.0],q['n'],q['t'])
OA={m['name']:m for m in load(sys.argv[5])[0]['materials']}
print({(q['node'],q['mat']):len(q['t']) for q in O if q['node'] in('Cockpit_Deck','Cabin_Seats')})
# ---------------------------------------------------------------- wings and tail
take('ailes','Wing');take('supports','Wing');take('ailes2','Stabilizer_H')
def hinged(src,node,s):   # the hinge runs along the front edge
    p=pts(src);x=np.abs(p[:,0]);lo,hi=x.min(),x.max();e=[]
    for a in(lo,hi):k=np.abs(x-a)<.12*(hi-lo)+.02;f=p[k];m=f[:,2]>f[:,2].max()-.03;e.append(f[m].mean(0))
    a,b=e if e[0][0]<e[1][0] else e[::-1];X=(b-a)/np.linalg.norm(b-a);Z=np.array([0,0,1.])-X*X[2];Z/=np.linalg.norm(Z);PIV[node]=((a+b)/2,np.stack([X,np.cross(Z,X),Z],1));take(src,node)
for a,L in(('G','L'),('D','R')):hinged('volet'+a,'Flap_'+L,1);hinged('aileron'+a,'Aileron_'+L,1)
e=pts('profondeur');PIV['Elevator']=(np.array([0,(e[:,1].min()+e[:,1].max())/2,e[:,2].max()-.05]),np.eye(3));take('profondeur','Elevator')
r=pts('direction');lo,hi=[r[np.abs(r[:,1]-y)<.25] for y in(r[:,1].min()+.3,r[:,1].max()-.1)];a,b=[np.array([0,f[:,1].mean(),f[:,2].max()-.06]) for f in(lo,hi)];y=(b-a)/np.linalg.norm(b-a);x=np.array([1.,0,0]);PIV['Rudder']=(a,np.stack([x,y,np.cross(x,y)],1));take('direction','Rudder')
# ---------------------------------------------------------------- engines and wheels
for s,L,a in((1,'L','G'),(-1,'R','D')):
    side=lambda c:c[:,0]*s>0
    take('moteurs','Nacelle_'+L,None,side,dark='Engine_Dark');take('echappes','Nacelle_'+L,'Metal_Dark',side)
    b=pts('bol'+a);h=pts('helice'+a);o=np.array([(b[:,0].min()+b[:,0].max())/2,(b[:,1].min()+b[:,1].max())/2,(h[:,2].min()+h[:,2].max())/2]);PIV['Prop_'+L]=(o,np.eye(3));take('bol'+a,'Prop_'+L,'Metal');take('helice'+a,'Prop_'+L,'Prop_Black')
    g='Gear_Main_'+L;take('roue'+a,g,'Wheel_Print');take('axe'+a+'H',g,'Metal');take('axe'+a+'B',g,'Metal');PIV[g]=(np.array([s*1.28,-.86,1.6]),np.eye(3))
    d='Gear_Door_'+L;l=[l for l in LP if len(l)==41 and np.sign(l[:,0].mean())==s][0];o,ang,e=close(R['porte'+a],l,(0,0,1.));print('main gear door',L,'closes by',round(math.degrees(ang)),'gap',round(e,3));take('porte'+a,d);PIV[d]=(o,np.eye(3));DO[d]=math.degrees(ang)
take('roueA','Gear_Nose','Wheel_Print');take('axeAH','Gear_Nose','Metal');take('axeAB','Gear_Nose','Metal');PIV['Gear_Nose']=(np.array([0,-.78,7.93]),np.eye(3))
w=min(LP,key=lambda l:abs(l[:,1]+.88).max()+abs(l[:,2].min()-7.86));c=w.mean(0);w=w[np.argsort(np.arctan2(w[:,0]-c[0],w[:,2]-c[2]))];m=len(w);p=np.r_[w,[c]]+[0,-.004,0];i=np.arange(m);t=np.c_[i,(i+1)%m,np.full(m,m)];e=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]]);t[e[:,1]>0]=t[e[:,1]>0][:,::-1];add('Gear_Door_N','Livery_White',p,np.tile([0,-1.,0],(m+1,1)),t);PIV['Gear_Door_N']=(c,np.eye(3))
# ---------------------------------------------------------------- movements
k=np.linspace(0,1,9);e=ease(k);ANIM={}
for name,nodes in(('Door_Pax_L',['Door_Pax_L','Door_Pax_Rear_L']),('Door_Crew_L',['Door_Crew_L']),('Door_Crew_R',['Door_Crew_R'])):
    ANIM[name+'_Open']=[(n,'rotation',k*1.8,about(Y,DO[n],e)) for n in nodes];ANIM[name+'_Close']=[(n,'rotation',k*1.8,about(Y,DO[n],e[::-1])) for n in nodes]
G=[]
for n,ax,d in(('Gear_Main_L',(0,0,1.),-100),('Gear_Main_R',(0,0,1.),100),('Gear_Nose',(1.,0,0),-88)):G+=[(n,'rotation',k*2,about(ax,d,e)),(n,'scale',np.array([0,1.75,2.]),np.array([[1,1,1],[1,1,1],[.02]*3],float))]
for L in 'LR':G.append(('Gear_Door_'+L,'rotation',np.array([0,1.,1.25,1.5,1.75,2.]),about((0,0,1.),DO['Gear_Door_'+L],ease(np.array([0,0,.25,.5,.75,1.])))))
G.append(('Gear_Door_N','scale',np.array([0,1.7,2.]),np.array([[.01]*3,[.01]*3,[1,1,1]],float)));ANIM['GearRetract']=G
a=np.linspace(0,2*math.pi,9);ANIM['PropSpin']=[(n,'rotation',a/(2*math.pi),np.c_[a*0,a*0,-np.sin(a/2),np.cos(a/2)]) for n in('Prop_L','Prop_R')]
# ---------------------------------------------------------------- materials
fl=lambda n,c,r,m,**k:dict(name=n,doubleSided=True,pbrMetallicRoughness=dict(baseColorFactor=[*c,1],roughnessFactor=r,metallicFactor=m),**k)
OM={**OA,**{m['name']:m for m in JO['materials']}};NEW={x['name']:x for x in(fl('Rubber',(.015,.015,.015),.8,0),fl('Gear_Dark',(.05,.05,.055),.8,.1),fl('Window_Frame_Black',(.012,.012,.014),.5,0),fl('Cabin_Wall',(.8,.8,.77),.8,0),fl('Cabin_Door',(.6,.61,.62),.7,0),fl('Cabin_Window_Bezel',(.86,.86,.84),.7,0),fl('Cabin_Carpet',(.035,.038,.045),.95,0),fl('Cockpit_Floor',(.06,.065,.07),.95,0),fl('Cockpit_Liner',(.16,.17,.19),.85,0),fl('Cockpit_Dark',(.035,.04,.05),.8,0),fl('Engine_Dark',(.03,.03,.035),.7,.2),fl('Metal_Dark',(.12,.11,.1),.5,.7),fl('Metal',(.72,.73,.75),.35,.8),fl('Seam_Gray',(.25,.26,.28),.7,0),fl('Prop_Black',(.02,.02,.02),.45,.3),fl('Wheel_Print',(1,1,1),.8,0))}
if 'Window_Glass' not in OM:NEW['Window_Glass']=dict(name='Window_Glass',alphaMode='BLEND',pbrMetallicRoughness=dict(baseColorFactor=[.02,.04,.06,.55],roughnessFactor=.1,metallicFactor=.1))
used={x[0] for l in M.values() for x in l};mats=[json.loads(json.dumps(NEW.get(n) or OM[n])) for n in sorted(used)]
u=np.concatenate([q['uv'] for n in('roueG','roueA') for q in R[n]]);u0,u1=u.min(0),u.max(0);print('wheel picture',u0.round(3),u1.round(3));crop=I[int((1-u1[1])*S):int((1-u0[1])*S)+1,int(u0[0]*S):int(u1[0]*S)+1]
img={'Wheel_Print':cv2.imencode('.jpg',cv2.resize(crop[:,:,::-1],(256,256),interpolation=cv2.INTER_AREA),[1,88])[1].tobytes()};UVF={'Wheel_Print':lambda x:np.c_[(x[:,0]-u0[0])/(u1[0]-u0[0]),(u1[1]-x[:,1])/(u1[1]-u0[1])]}
allp=np.concatenate([x[1] for l in M.values() for x in l]);gp=np.concatenate([x[1] for n in('Gear_Main_L','Gear_Nose') for x in M[n]]);GO=float(-gp[:,1].min())
write(OUT,'Do228_MPA',M,PIV,ANIM,mats,img,UVF,dict(ground_offset_m=round(GO,3),length_m=16.56),'Outside and lining: Dornier Do 228 by helijah (CC BY 4.0), changed',{'Prop_L':'Nacelle_L','Prop_R':'Nacelle_R'})
liv=np.concatenate([x[1] for n in('Fuselage','Rudder') for x in M[n] if x[0]=='Livery_White']);print('tris',sum(len(x[3]) for l in M.values() for x in l),'ground',GO,'nose',allp[:,2].max().round(3),'livery',dict(zmin=liv[:,2].min().round(3),zmax=liv[:,2].max().round(3),ymin=liv[:,1].min().round(3),ymax=liv[:,1].max().round(3)))
