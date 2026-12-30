"""Airbus A350-1000 for Lyzal Air.
Outside, engines and gear: "A350 V5" by Newbie99999993 (Sketchfab, CC BY 4.0), 73.8 m long as in life. Put upright, one half used on both sides, made far lighter,
real window and door openings cut in, the fin closed on top, new tyres and fan.
Inside: a new lining cut to this body, seats three-three-three; galleys, lavatories, cockpit, holds and door movements come from the game's own A330.
Usage: python3 build-a350.py a350.glb a330.glb (unpacked: gltf-transform copy) out.glb seats.json"""
import bpy,sys,json,math,numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from artkit import *
from artkit import write
from glbkit import scene
from gl import load
import airkit
SRC,OLD,OUT,SEATS=sys.argv[1:5]
JO,BO=load(OLD);O=scene(OLD);NO={n['name']:n for n in JO['nodes']};PAR={c:n for n in JO['nodes'] for c in n.get('children',[])};ID={n['name']:i for i,n in enumerate(JO['nodes'])}
def acco(i):
    a=JO['accessors'][i];v=JO['bufferViews'][a['bufferView']];n={'SCALAR':1,'VEC3':3,'VEC4':4,'VEC2':2}[a['type']];return np.frombuffer(BO,'<f4',a['count']*n,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,n)
M={};PIV={};GR=[];ANIM={}
def add(node,mat,p,n,t):
    t=np.asarray(t)
    if len(t):
        p=np.asarray(p,float);n=np.asarray(n,float);n=n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-9);u,i=np.unique(t,return_inverse=True);p,n,t=p[u],n[u],i.reshape(-1,3);k=np.c_[(p*2e4).round(),(n*60).round()].astype(np.int64);_,f,j=np.unique(k,axis=0,return_index=True,return_inverse=True);t=j.ravel()[t];ok=(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2]);M.setdefault(node,[]).append((mat,p[f],n[f],t[ok],None))
def face(p,n,t):
    e=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]]);b=(e*n[t].mean(1)).sum(1)<0;t=t.copy();t[b]=t[b][:,::-1];return t
def isles(p,t):
    _,w=np.unique((p*1e4).round().astype(int),axis=0,return_inverse=True);w=w.ravel();q=w[t];N=w.max()+1;return connected_components(coo_matrix((np.ones(2*len(q)),(np.r_[q[:,0],q[:,1]],np.r_[q[:,1],q[:,2]])),shape=(N,N)),False)[1][q[:,0]]
# ---------------------------------------------------------------- the source: nose +x, up z there; nose +z, left +x, up y here
Y0=15.65;TILT=.0100   # middle of the body; the model leans a little to its left
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=SRC);bpy.context.view_layer.update();S={};im=None
for o in [o for o in bpy.context.scene.objects if o.type=='MESH']:
    m=o.data;m.calc_loop_triangles();W=np.array(o.matrix_world);v=np.array([q.co for q in m.vertices])@W[:3,:3].T+W[:3,3];T=np.array([q.vertices[:] for q in m.loop_triangles]);L=np.array([q.loops[:] for q in m.loop_triangles]);n=np.array([c.vector for c in m.corner_normals])@np.linalg.inv(W[:3,:3])
    g=lambda a:np.stack([a[:,1],a[:,2],a[:,0]],1);c,s=math.cos(TILT),math.sin(TILT);R=np.array([[c,-s,0],[s,c,0],[0,0,1]]);g0=g(v);p=(g0-[-.03,Y0,0])@R.T;n=g(n)@R.T;uv=np.array([q.uv for q in m.uv_layers[0].data]) if m.uv_layers else np.zeros((len(m.loops),2));k=isles(g0,T)
    P=p[T.ravel()];P0=g0[T.ravel()];N=n[L.ravel()];U=uv[L.ravel()];key={'Object_4':'fanR','Object_6':'fanL','Object_8':'whA','Object_10':'whB','Object_12':'nac','Object_14':'A','Object_16':'B','Object_16.001':'mask','Object_18':'D'}[o.name]
    S[key]=[]
    for i in np.unique(k):f=np.where(k==i)[0];x=(f[:,None]*3+np.arange(3)).ravel();S[key].append(dict(p=P[x],n=N[x],uv=U[x],t=np.arange(len(x)).reshape(-1,3),lo=P[x].min(0),hi=P[x].max(0),l0=P0[x].min(0),h0=P0[x].max(0)))
ALL=[(k,q) for k in('A','B','D') for q in S[k]]
def pick(lo,hi,grp='AB',tol=.12):   # the pieces whose box is this one, given in the source's own numbers
    r=[q for k,q in ALL if k in grp and (np.abs(q['l0']-np.array(lo))<tol).all() and (np.abs(q['h0']-np.array(hi))<tol).all()]
    if not r:raise SystemExit(f'no piece {lo} {hi}')
    return r
def lighter(q,n,crease=40):   # about n triangles, with fresh normals
    p,t=q['p'],q['t'];_,f,j=np.unique((p*1e4).round().astype(int),axis=0,return_index=True,return_inverse=True);j=j.ravel()[t];m=bpy.data.meshes.new('d');m.from_pydata(p[f].tolist(),[],j.tolist());m.validate();o=bpy.data.objects.new('d',m);bpy.context.scene.collection.objects.link(o);d=o.modifiers.new('d','DECIMATE');d.ratio=min(1,n/len(t));d.use_collapse_triangulate=True
    e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();e.calc_loop_triangles();v=np.array([x.co for x in e.vertices]);k=np.array([x.vertices[:] for x in e.loop_triangles]);bpy.data.objects.remove(o);airkit.MESH.clear();airkit.flat('x','x',v,k,crease);_,a,b,c=airkit.MESH.pop('x')[0];return dict(p=a.astype(float),n=b.astype(float),t=c,lo=a.min(0),hi=a.max(0))
def both(node,mat,q,sel=None,off=0.):   # on the left, and mirrored on the right
    p,n,t=q['p'],q['n'],q['t']
    if sel is not None:t=t[sel(p[t].mean(1))]
    for s,L in((1,'_L'),(-1,'_R')):add(node+L,mat,p*[s,1,1],n*[s,1,1],t if s>0 else t[:,::-1])
# ---------------------------------------------------------------- the skin as the artist made it, and its cross-section anywhere
B=max(S['A'],key=lambda q:q['hi'][2]-q['lo'][2]);BP,BN,BT=B['p'],B['n'],B['t']
NT=72;TH=np.linspace(0,math.pi,NT//2+1)
def section(z):
    d=BP[BT][:,:,2]-z;s=[]
    for a,c in((0,1),(1,2),(2,0)):h=d[:,a]*d[:,c]<0;u=(d[h,a]/(d[h,a]-d[h,c]))[:,None];s.append(BP[BT[h,a]]+(BP[BT[h,c]]-BP[BT[h,a]])*u)
    return np.concatenate(s)
def half(z,c):
    s=section(z);a=np.arctan2(np.abs(s[:,0]),s[:,1]-c);r=np.hypot(s[:,0],s[:,1]-c);o=np.argsort(a);a,r=a[o],r[o];b=np.array([np.median(r[np.abs(a-t)<.07]) if (np.abs(a-t)<.07).any() else np.nan for t in TH]);g=np.isfinite(b);return np.interp(TH,TH[g],b[g])
ZG=np.r_[np.arange(-34.8,33.2,.4),np.arange(33.2,36.9,.15)]+.0137;CY=np.interp(ZG,[-36,-26,-10,26,34,37],[1.35,.75,0,0,-.75,-1.4]);RG=np.array([half(z,c) for z,c in zip(ZG,CY)])
def ring(z,ins=0.):
    z=np.atleast_1d(np.asarray(z,float));i=np.clip(np.searchsorted(ZG,z)-1,0,len(ZG)-2);w=np.clip((z-ZG[i])/(ZG[i+1]-ZG[i]),0,1)[:,None];r=RG[i]*(1-w)+RG[i+1]*w-ins;c=np.interp(z,ZG,CY);return np.stack([r*np.sin(TH),c[:,None]+r*np.cos(TH),np.repeat(z[:,None],len(TH),1)],2)
def XW(z,y,ins=0.):g=ring(z,ins)[0];return float(np.interp(-y,-g[:,1],g[:,0],left=0,right=0))
def on(z,y,s):
    x=XW(z,y);h=.03;n=np.array([1.,-(XW(z,y+h)-XW(z,y-h))/(2*h),-(XW(z+h,y)-XW(z-h,y))/(2*h)]);n/=np.linalg.norm(n);return np.array([x*s,y,z]),n*[s,1,1]
print('skin',len(BT),'box',B['lo'].round(2),B['hi'].round(2),'half width at 30, 20, 0, -15, -22, -25',[round(max(XW(z,y) for y in np.arange(-1,2,.1)),2) for z in(30,20,0,-15,-22,-25)])
# ---------------------------------------------------------------- doors and windows
UP=.25   # the cabin sits this much higher in the body than the A330's: the row of windows then runs where an A350 has it
DZ={'Door_1':30.29,'Door_2':13.84,'Door_3':-5.2,'Door_4':-22.35};dold={n:np.array(PAR[ID[n]]['translation'],float) for n in NO if n.startswith('Door_') and ID[n] in PAR and 'translation' in PAR[ID[n]]};OB={}
for q in O:
    if q['node'].startswith('Door_') and q['mat']=='Livery_White':OB[q['node']]=(q['p'].min(0),q['p'].max(0),1 if q['p'][:,0].mean()>0 else -1)
CZ={'Door_Cargo_Fwd':23.9,'Door_Cargo_Aft':-14.6,'Door_Cargo_Bulk':-18.0}
def outline(cz,cy,w,h,r,k=4,st=.12):
    o=[]
    for sx,sy,a0 in((1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)):
        for i in range(k):a=math.radians(a0+90*i/(k-1));o.append((cz+sx*(w/2-r)+r*math.cos(a),cy+sy*(h/2-r)+r*math.sin(a)))
    o=np.array(o);pts=[]
    for a,b in zip(o,np.roll(o,-1,0)):n=max(1,int(np.linalg.norm(b-a)/st));pts+=[a+(b-a)*i/n for i in range(n)]
    return np.array(pts)
grow=lambda q,g:(lambda c,e:c+(q-c)*(e+g)/e)((q.min(0)+q.max(0))/2,(q.max(0)-q.min(0))/2)
HO=[];KIND=[];dw={};SH={}
for k,(lo,hi,s) in OB.items():
    c=(lo+hi)/2;z=DZ.get(k[:6]) if k[:6] in DZ else CZ[k];up=UP if k[:6] in DZ else 0;SH[k]=(z-c[2],up);HO.append((outline(z,c[1]+up,hi[2]-lo[2],hi[1]-lo[1],.13,st=.1),s));KIND.append(k)
    if k[:6] in DZ:dw[k]=outline(z,.62+UP,.16,.26,.075,k=3)
WY=.30+UP;WZ=[*np.linspace(28.80,15.36,22),*np.linspace(12.33,-3.6,26),*np.linspace(-6.72,-20.6,23)];WO=[(outline(z,WY,.27,.41,.125,k=3,st=.21),s) for z in WZ for s in(1,-1)]
fn=np.cross(BP[BT[:,1]]-BP[BT[:,0]],BP[BT[:,2]]-BP[BT[:,0]]);fn/=np.linalg.norm(fn,axis=1,keepdims=True)+1e-12;SIDE=np.where(fn[:,0]>.08,1,np.where(fn[:,0]<-.08,-1,0))
P1,N1,T1,_=split(BP,BN,BT,SIDE,HO+WO);add('Fuselage','Livery_White',P1,N1,T1)
def strip(node,mat,q0,i0,q1,i1,s,outw,flatn=False):
    a=[];b=[];na=[]
    for (z0,y0),(z1,y1) in zip(q0,q1):A0=on(z0,y0,s);B0=on(z1,y1,s);a.append(A0[0]-A0[1]*i0);b.append(B0[0]-B0[1]*i1);na.append(A0[1])
    a,b,na=map(np.array,(a,b,na));m=len(a);p=np.r_[a,b];i=np.arange(m);j=(i+1)%m;t=np.r_[np.c_[i,j,i+m],np.c_[j,j+m,i+m]]
    if flatn:n=np.r_[na,na]
    else:c=a.mean(0);n=a-c;n-=na*(n*na).sum(1,keepdims=True);n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9;n=np.r_[n,n]*(1 if outw else -1)
    add(node,mat,p,n,face(p,n,t))
def pane(node,q,s,ins):
    p=[];n=[]
    for z,y in q:a=on(z,y,s);p.append(a[0]-a[1]*ins);n.append(a[1])
    p=np.array(p);n=np.array(n);m=len(p);p=np.r_[p,[p.mean(0)]];n=np.r_[n,[n.mean(0)]];i=np.arange(m);add(node,'Window_Glass',p,n,face(p,n,np.c_[i,(i+1)%m,np.full(m,m)]))
def rim(q0,q1,s):
    a=[];n=[]
    for q,i in((q0,LI+.022),(q1,LI+.008)):
        for z,y in q:A=on(z,y,s);a.append(A[0]-A[1]*i);n.append(-A[1])
    a=np.array(a);n=np.array(n);m=len(q0);i=np.arange(m);j=(i+1)%m;add('Cabin_Window_Bezels','Cabin_Window_Bezel',a,n,face(a,n,np.r_[np.c_[i,j,i+m],np.c_[j,j+m,i+m]]))
LI=.11   # the lining stands this far inside the skin
for q,s in WO:strip('Fuselage_Window_Frames','Seam_Gray',grow(q,.016),-.003,q,-.003,s,False,True);strip('Cabin_Window_Bezels','Cabin_Window_Bezel',q,0,grow(q,.03),LI+.022,s,False);rim(grow(q,.03),grow(q,.07),s);pane('Window_Glass',q,s,.022)
for (q,s),k in zip(HO,KIND):
    d=grow(q,-.008);strip('Frame_'+k[5:],'Seam_Gray',grow(q,.014),-.004,q,-.004,s,False,True);strip('Frame_'+k[5:],'Seam_Gray',q,0,q,LI,s,False)
    pd,nd,_,gd=split(BP,BN,BT,SIDE,[(d,s)]);tt=gd[0];holes=[(dw[k],s)] if k in dw else [];p2,n2,t2,_=split(pd,nd,tt,np.full(len(tt),s),holes);add(k,'Livery_White',p2,n2,t2);add(k,'Cabin_Wall' if k in dw else 'Hold_Lining',p2-n2*.085,-n2,t2[:,::-1]);strip(k,'Livery_White',d,0,d,.085,s,True)
    if holes:strip(k,'Cabin_Window_Bezel',dw[k],0,dw[k],.085,s,False);pane(k,dw[k],s,.022)
    o=dold[k];PIV[k]=(np.array([XW(o[2]+SH[k][0],o[1]+SH[k][1],.02)*s,o[1]+SH[k][1],o[2]+SH[k][0]]),np.eye(3))
# ---------------------------------------------------------------- the windscreen: the artist's black mask with its panes
q=S['mask'][0];c=q['uv'][q['t']].mean(1);u=c[:,0]*4096;glass=((u>787+3)&(u<1080))|((u>1092)&(u<1356));pp=q['p']+q['n']*.004;add('Cockpit_Window_Frames','Window_Frame_Black',pp,q['n'],q['t'][~glass]);add('Window_Glass','Window_Glass',q['p'],q['n'],q['t'][glass]);gl=q['p'][q['t'][glass]].reshape(-1,3);print('mask',len(glass),'glass',glass.sum(),gl.min(0).round(2),gl.max(0).round(2))
for p,n,t in[(q['p']-q['n']*.02,-q['n'],q['t'][~glass][:,::-1])]:add('Cabin_Liner','Cockpit_Liner',p,n,t)
# ---------------------------------------------------------------- the lining, floors and ceiling, made for this body
FL=-.85+UP;CE=1.7+UP;ZA,ZB,ZC=-25.85,31.5,35.1
def sheet(node,mat,zs,y0,y1,ins,holes,sides=(1,-1),ny=7):
    for s in sides:
        ys=np.linspace(y0,y1,ny);p=[];n=[]
        for z in zs:
            for y in ys:a=on(z,min(y,CTOP(z)),s);p.append(a[0]-a[1]*ins);n.append(-a[1])
        p=np.array(p);n=np.array(n);p[:,0]=np.where(p[:,0]*s<.02,.02*s,p[:,0]);i,j=np.meshgrid(np.arange(len(zs)-1),np.arange(ny-1),indexing='ij');b=(i*ny+j).ravel();t=np.r_[np.c_[b,b+1,b+ny],np.c_[b+1,b+ny+1,b+ny]];h=[(a,1) for a,q in holes if q==s];p,n,t,_=split(p,n,t,np.ones(len(t),int),h);add(node,mat,p,n,face(p,n,t))
TOPL=ring(ZG)[:,0,1];CTOP=lambda z:float(np.interp(z,ZG,TOPL))-.06
wh=[(grow(q,.03),s) for q,s in WO];dh=[(q,s) for (q,s),k in zip(HO,KIND)];zs=np.linspace(ZA,ZB,58)
sheet('Cabin_Liner','Cabin_Wall',zs,FL-.05,CE+.05,LI,wh+dh,ny=12);sheet('Cabin_Liner','Hold_Lining',np.linspace(-20,29,40),-2.45,FL-.05,LI,dh,ny=6)
def flat_(node,mat,y,z0,z1,up,lim=9.,ins=LI-.01,dz=1.6):
    zs=np.linspace(z0,z1,max(2,int((z1-z0)/dz)+1));w=np.array([min(lim,XW(z,y,ins)) for z in zs]);n=len(zs);p=np.r_[np.c_[w,np.full(n,y),zs],np.c_[-w,np.full(n,y),zs]];i=np.arange(n-1);nn=np.tile([0.,up,0],(2*n,1));add(node,mat,p,nn,face(p,nn,np.r_[np.c_[i,i+1,i+n],np.c_[i+1,i+1+n,i+n]]))
flat_('Cabin_Floor','Cabin_Carpet',FL,ZA,ZB,1);flat_('Cabin_Floor','Cockpit_Floor',FL,ZB,ZC,1);flat_('Cabin_Floor','Floor_Underside',FL-.03,-20,29.2,-1);flat_('Cabin_Ceiling','Cabin_Ceiling',CE,ZA,ZB,-1);flat_('Cabin_Floor','Hold_Lining',-2.45,-20,-10.2,1,1.17);flat_('Cabin_Floor','Hold_Lining',-2.45,8.9,29.2,1,1.17)
def disc(node,mat,z,y0,y1,nz,ins=LI-.01):
    g=ring(z,ins)[0];g=g[(g[:,1]>y0)&(g[:,1]<y1)];a=[(XW(z,y1,ins),y1)] if g[:,1].max()<CTOP(z)-.2 else [];b=[(XW(z,y0,ins),y0)];o=np.r_[np.array(a).reshape(-1,2),g[:,:2],b];o=np.r_[o,o[::-1]*[-1,1]];p=np.c_[o,np.full(len(o),z)];p=np.r_[p,[p.mean(0)]];m=len(o);i=np.arange(m);n=np.tile([0.,0,nz],(m+1,1));add(node,mat,p,n,face(p,n,np.c_[i,(i+1)%m,np.full(m,m)]))
disc('Cabin_Bulkheads','Cabin_Wall',ZA,FL,CE+.06,1);disc('Cabin_Bulkheads','Cabin_Wall',ZA-.05,FL,CE+.06,-1)
for z,s in((-20.,1),(-10.2,-1),(8.9,1),(29.2,-1)):disc('Cabin_Bulkheads','Hold_Lining',z,-2.62,FL-.03,s);disc('Cabin_Bulkheads','Hold_Lining',z-.05*s,-2.62,FL-.03,-s)
# cockpit walls: the skin seen from inside, round the mask
ck=lambda c:(c[:,2]>ZB)&(c[:,2]<ZC+.1)&(c[:,1]>FL-.1);k=ck(BP[BT].mean(1));add('Cabin_Liner','Cockpit_Liner',BP-BN*.05,-BN,BT[k][:,::-1])
# ---------------------------------------------------------------- what the A330's cabin gives: moved to its new place, zone by zone
KZ=np.array([-21.09,-15.40,-5.75,-4.20,11.70,14.15,21.30,24.41,28.49]);KN=np.array([-25.85,-20.16,-5.96,-4.41,12.13,14.58,28.38,31.50,34.75]);zmap=lambda z:np.interp(z,KZ,KN)
def ymap(p,z):y=p[:,1];a=np.where(y>-.9,y+UP,y);k=z>24.5;return np.where(k,np.interp(y,[-.86,-.85,.0,.86,.93,1.3],[-.86+UP,-.85+UP,.02,.72,1.38,1.66]),a)
def fit(p,g=.12):
    p=p.copy()
    for i in range(len(p)):l=max(.03,XW(p[i,2],p[i,1],g));p[i,0]=np.clip(p[i,0],-l,l)
    return p
def rigid(p):c=(p[:,2].min()+p[:,2].max())/2;return p[:,2]+zmap(c)-c
SX=1.065
for q in O:
    n=q['node'];p=q['p'].copy();m=q['mat']
    if n=='Cabin_Bulkheads':
        I=isles(p,q['t'])
        for i in np.unique(I):
            t=q['t'][I==i];z=p[t[0,0],2]
            if z<24:continue
            r=p.copy();r[:,1]=ymap(p,np.full(len(p),24.0 if z<25 else z));r[:,2]=zmap(p[:,2])
            if z<25:r[:,0]=np.where(np.abs(p[:,0])>1.1,np.sign(p[:,0])*(1.1+(np.abs(p[:,0])-1.1)*1.9),p[:,0]);r[:,1]=np.where(p[:,1]>1.2,r[:,1]+(p[:,1]-1.2)*.6,r[:,1])
            u=np.unique(t);r[u]=fit(r[u],.09);r[u,1]=np.minimum(r[u,1],np.array([CTOP(z_)-.04 for z_ in r[u,2]]));add(n,m,r,q['n'],t)
    elif n=='Cabin_Bins':
        r=p.copy();c=np.abs(p[:,0]);r[:,0]=np.sign(p[:,0])*np.where(c<1.2,c*.80,c+.22);r[:,1]=ymap(p,p[:,2]*0);r[:,2]=zmap(p[:,2])
        if m=='Seam_Gray':r[:,2]=rigid(p[:0+len(p)]) if False else zmap(p[:,2])
        add(n,m,fit(r,.13),q['n'],q['t'])
    elif n in('Galleys',) or n.startswith('Lav_'):r=p.copy();r[:,0]*=SX;r[:,1]=ymap(p,p[:,2]*0);r[:,2]=zmap(p[:,2]);add(n,m,fit(r,.13),q['n'],q['t'])
    elif n in('Cockpit_Interior','Cockpit_Screens','Cockpit_Headsets'):r=p.copy();r[:,1]=ymap(p,p[:,2]);r[:,2]=zmap(p[:,2]);add(n,m,fit(r,.08),q['n'],q['t'])
    elif n in('Door_Cockpit',) or n.startswith('Door_Lav'):
        o=dold[n];r=(p-o);r[:,0]*=SX if 'Lav' in n else 1;c=np.array([o[0]*(SX if 'Lav' in n else 1),o[1]+UP,zmap(o[2])]);add(n,m,r+c,q['n'],q['t']);PIV[n]=(c,np.eye(3))
# freight boxes along both holds
cn=[q for q in O if q['node']=='Cargo_Containers']
for z in [*(9.9+1.62*i for i in range(12) if abs(9.9+1.62*i-CZ['Door_Cargo_Fwd'])>1.9),-11.2,-17.0]:
    for q in cn:k=(q['p'][q['t']].mean(1)[:,2]>12.3)&(q['p'][q['t']].mean(1)[:,2]<14.0);add('Cargo_Containers',q['mat'],fit(q['p']+[0,.0,z-13.21],.13),q['n'],q['t'][k])
# ---------------------------------------------------------------- seats: business two-two-two, then three-three-three, two-three-two where the tail narrows
SQ=[(q,isles(q['p'],q['t'])) for q in O if q['node']=='Cabin_Seats'];PC=[]
for q,I in SQ:
    for i in np.unique(I):t=q['t'][I==i];u,j=np.unique(t,return_inverse=True);p=q['p'][u];PC.append((q['mat'],p,q['n'][u],j.reshape(-1,3),(p.min(0)+p.max(0))/2,np.ptp(p,axis=0)))
row=[x for x in PC if 10.05<x[4][2]<11.6 and x[4][2]>10.86];SR=11.32;one=[x for x in row if 1.50<x[4][0]<1.99 and x[5][0]<.6];arm=[x for x in row if 1.99<=x[4][0]<2.06 and x[5][0]<.12];bar=[x for x in row if x[4][0]>1.9 and x[4][0]<2.1 and x[5][0]>.6];print('one seat',len(one),[(x[0][5:],x[4].round(2).tolist()) for x in one][:14],'arm',len(arm),'bar',len(bar))
def put(x,d,sx=1.):m,p,n,t,c,s=x;r=p.copy();r[:,0]=(p[:,0]-c[0])*sx+c[0];add('Cabin_Seats',m,r+d,n,t)
LIST=[];PITCH=.48
def block(xs,z):
    for x in xs:
        for a in one:put(a,[x-1.78,UP,z-SR])
        LIST.append([round(x,3),-.45+UP,round(z,3)])
    for a in arm:put(a,[max(xs)+.245-a[4][0],UP,z-SR])
    for a in bar:put(a,[sum(xs)/len(xs)-a[4][0],UP,z-SR],len(xs)*PITCH/1.0)
biz=[x for x in PC if 14.2<x[4][2]<15.75];BR=14.82
for z in np.linspace(27.25,15.75,9):
    so=min(.26,XW(z+.2,-.2+UP,LI)-2.66)
    for x in biz:s=np.sign(x[4][0]);put(x,[s*(so if abs(x[4][0])>1.2 else .02),UP,z-BR])
    for x,y,zz in json.load(open(SEATS))['A330-200']:
        if zz==BR:LIST.append([round(x+math.copysign(so if abs(x)>1.2 else .02,x),3),y+UP,round(z,3)])
for z in [*np.linspace(11.30,-3.35,19),*np.linspace(-7.0,-19.55,16)]:
    w=min(XW(z,-.2+UP,LI),XW(z-.5,-.2+UP,LI))-.09;out=[w-.29-PITCH*i for i in range(3)];out=out if out[2]>1.44 else out[:2]
    for s in(1,-1):block([s*x for x in out],z)
    block([PITCH,0,-PITCH],z)
json.dump(sorted(LIST,key=lambda s:(-s[2],-s[0])),open('seats-a350.json','w'),separators=(',',':'));print('seats',len(LIST))
# ---------------------------------------------------------------- wings, tail, engines
q=lighter(pick([2.91,13.48,-13.64],[32.46,18.82,11.23])[0],2300,50) if False else pick([2.91,13.48,-13.64],[32.46,18.82,11.23])[0];both('Wing','Wing_Gray',q,lambda c:c[:,0]<30.6);both('Winglet','Livery_White',q,lambda c:c[:,0]>=30.6)
for lo,hi in(([11.01,15.08,-8.47],[29.26,16.78,4.53]),([4.41,14.0,4.86],[9.90,15.71,9.51])):both('Wing','Metal',lighter(pick(lo,hi)[0],200))
for lo,hi,n in(([12.24,14.43,-4.53],[13.01,15.26,.23],130),([16.56,14.77,-6.36],[17.33,15.57,-3.6],110),([7.36,13.81,-3.77],[8.17,14.65,-1.01],110),([16.56,14.81,-3.75],[17.31,15.60,-1.61],70),([7.36,13.85,-1.15],[8.15,14.66,.99],70)):both('Wing','Wing_Gray',lighter(pick(lo,hi)[0],n,60))
for lo,hi in(([2.96,13.69,-6.11],[20.07,16.08,-1.15]),):both('Wing','Wing_Gray',pick(lo,hi)[0])
both('Wing','Gear_Dark',pick([.01,12.11,-1.40],[5.59,14.61,2.72],'D')[0],lambda c:c[:,0]>2.2)
for q in S['D']:
    if q['lo'][0]>2 and not(q['lo'][2]<0 and q['hi'][2]<3 and q['hi'][0]<6):both('Wing','Gear_Dark',q)
both('Wing','Window_Glass',pick([3.56,14.18,9.13],[4.25,14.52,9.91])[0])
q=pick([-3.54,12.79,-8.19],[3.43,15.55,9.58])[0];v=q['p'][q['t']];mid=np.stack([v.mean(1),(v[:,0]+v[:,1])/2,(v[:,1]+v[:,2])/2,(v[:,2]+v[:,0])/2],1)   # some of its triangles ran through the cabin
ok=np.array([all(abs(m[0])>XW(m[2],m[1])-.12 for m in k) for k in mid]);print('fairing kept',ok.sum(),'of',len(ok));add('Belly_Fairing','Livery_White',q['p'],q['n'],q['t'][ok])
for lo,hi in(([.01,12.11,-1.40],[2.97,13.59,2.72]),([-3.08,12.11,-1.40],[-.15,13.65,2.72])):q=lighter(pick(lo,hi)[0],260,60);add('Belly_Fairing','Livery_White',q['p'],q['n'],q['t'])
def hinge(node,p,drop=0.):   # along the front edge
    x=np.abs(p[:,0]);lo,hi=x.min(),x.max();e=[]
    for a in(lo,hi):f=p[np.abs(x-a)<.05*(hi-lo)+.03];e.append(f[f[:,2]>f[:,2].max()-.06].mean(0))
    a,b=e if e[0][0]<e[1][0] else e[::-1];X=(b-a)/np.linalg.norm(b-a);Z=np.array([0,0,1.])-X*X[2];Z/=np.linalg.norm(Z);PIV[node]=((a+b)/2-[0,drop,0],np.stack([X,np.cross(Z,X),Z],1))
for n,lo,hi,d in(('Flap_Inner',[2.96,13.49,-3.16],[10.48,15.17,-1.15],.5),('Flap_Outer',[10.48,14.89,-6.78],[20.07,15.86,-1.15],.5),('Aileron',[20.5,15.72,-10.52],[29.16,16.63,-5.87],0),('Elevator',[.94,16.75,-36.51],[8.61,17.84,-31.85],0)):
    q=pick(lo,hi)[0];both(n,'Wing_Gray',q)
    for s,L in((1,'_L'),(-1,'_R')):hinge(n+L,q['p']*[s,1,1],d)
q=pick([.52,16.57,-36.77],[9.36,17.93,-26.59])[0];both('Stabilizer','Wing_Gray',q)
for L in 'LR':M.setdefault('Stabilizer_H',[]).extend(M.pop('Stabilizer_'+L))
def cen(q):q=dict(q,p=q['p'].copy());return q
q=pick([-.39,17.61,-35.84],[.38,27.25,-23.90])[0];add('Stabilizer_V','Livery_White',q['p'],q['n'],q['t']);rd=pick([-.26,17.82,-36.77],[.25,27.25,-30.26])[0];add('Rudder','Livery_White',rd['p'],rd['n'],rd['t'])
def lid(node,q):   # the fin was open on top
    p=q['p'];top=p[p[:,1]>p[:,1].max()-.10];_,f=np.unique((top*1e3).round().astype(int),axis=0,return_index=True);top=top[f];y=top[:,1].max()
    if len(top)<4:return
    from scipy.spatial import ConvexHull
    h=top[ConvexHull(top[:,[0,2]]).vertices];h=np.c_[h[:,0],h[:,1],h[:,2]];c=h.mean(0);v=np.r_[h,[c]];m=len(h);i=np.arange(m);n=np.tile([0.,1,0],(m+1,1));add(node,'Livery_White',v,n,face(v,n,np.c_[i,(i+1)%m,np.full(m,m)]));print('lid',node,m,h[:,2].min().round(2),h[:,2].max().round(2))
lid('Stabilizer_V',q);lid('Rudder',rd)
r=rd['p'];e=[]
for y in(r[:,1].min()+.5,r[:,1].max()-.5):f=r[np.abs(r[:,1]-y)<.5];e.append(np.array([0,f[:,1].mean(),f[:,2].max()-.08]))
y=(e[1]-e[0])/np.linalg.norm(e[1]-e[0]);x=np.array([1.,0,0]);PIV['Rudder']=(e[0],np.stack([x,y,np.cross(x,y)],1))
for lo,hi,n in(([-.48,17.88,21.04],[.47,18.84,21.99],90),([-.47,17.01,-17.94],[.45,19.01,-15.07],180)):q=lighter(pick(lo,hi)[0],n,50);add('Dorsal_Fin','Livery_White',q['p'],q['n'],q['t'])
# engines
# turned from the artist's own outline (radius along the axis), so that they are perfectly round
AX=np.array([10.424+.03-2.71*TILT,12.939-Y0+10.454*TILT,0.])
OUTL=[(10.72,1.875),(10.4,1.93),(10.0,1.97),(9.6,2.005),(9.1,2.03),(8.6,2.02),(8.0,2.00),(7.6,1.98),(7.0,1.90),(6.4,1.825),(5.8,1.72),(5.4,1.635),(5.2,1.59)];LIP=[(10.72,1.875),(10.95,1.83),(11.1,1.77),(11.17,1.70),(11.18,1.65),(11.13,1.57),(11.0,1.49),(10.8,1.42),(10.6,1.375)];INN=[(10.6,1.375),(10.3,1.365),(10.0,1.40),(9.7,1.45),(9.4,1.50),(9.3,1.52)]
BACK=[(5.2,1.59),(5.22,1.53),(5.6,1.50),(6.4,1.52),(7.4,1.60),(7.6,1.64)];CORE=[(7.5,1.2),(6.7,1.2),(6.2,1.11),(5.7,1.10),(5.2,1.00),(4.9,.93),(4.55,.84),(4.55,.76)];PLUG=[(5.0,.66),(4.6,.62),(4.3,.55),(3.7,.33),(3.1,.09),(3.04,.01)]
def turned(node,mat,prof,want,m=44):
    pr=np.array([[z,r] for z,r in prof]);a=np.arange(m+1)*2*math.pi/m;V=np.stack([AX[0]+pr[:,1:]*np.cos(a),AX[1]+pr[:,1:]*np.sin(a),np.repeat(pr[:,:1],m+1,1)],2);d=np.gradient(pr,axis=0);d/=np.linalg.norm(d,axis=1,keepdims=True)+1e-9;nr,nz=d[:,0],-d[:,1]
    if want=='in':sg=-1 if nr.mean()>0 else 1
    else:sg=1 if nr.mean()>0 else -1
    if want=='lip':sg=1 if nz[4]>0 else -1
    N=np.stack([sg*nr[:,None]*np.cos(a),sg*nr[:,None]*np.sin(a),np.repeat(sg*nz[:,None],m+1,1)],2).reshape(-1,3);V=V.reshape(-1,3);i,j=np.meshgrid(np.arange(len(pr)-1),np.arange(m),indexing='ij');b=(i*(m+1)+j).ravel();t=face(V,N,np.r_[np.c_[b,b+1,b+m+1],np.c_[b+1,b+m+2,b+m+1]])
    for s,L in((1,'_L'),(-1,'_R')):add(node+L,mat,V*[s,1,1],N*[s,1,1],t if s>0 else t[:,::-1])
turned('Nacelle','Livery_White',OUTL,'out');turned('Nacelle','Metal',LIP,'lip');turned('Nacelle','Engine_Liner',INN,'in');turned('Nacelle','Engine_Dark',BACK,'in');turned('Nacelle','Metal_Dark',CORE,'out');turned('Nacelle','Metal_Dark',PLUG,'out')
for z,r0,r1,u in((7.45,1.15,1.64,-1),(4.95,.6,.92,-1)):   # the dark ends of the two ducts
    a=np.arange(33)*2*math.pi/32;V=np.r_[np.c_[AX[0]+r0*np.cos(a),AX[1]+r0*np.sin(a),a*0+z],np.c_[AX[0]+r1*np.cos(a),AX[1]+r1*np.sin(a),a*0+z]];n=np.tile([0.,0,u],(66,1));i=np.arange(32);both('Nacelle','Engine_Dark',dict(p=V,n=n,t=face(V,n,np.r_[np.c_[i,i+1,i+33],np.c_[i+1,i+34,i+33]])))
both('Nacelle','Livery_White',lighter(pick([9.98,14.20,-.84],[10.89,15.26,10.11])[0],420,60));both('Nacelle','Metal_Dark',pick([10.08,13.53,-.16],[10.79,15.06,5.83])[0])
F=[a for a in S['fanL'] if len(a['t'])==4640];bl=lighter(F[0],46,30);b0=F[0];mid=np.array([AX[0],AX[1],(b0['lo'][2]+b0['hi'][2])/2]);sp=[a for a in S['fanL'] if len(a['t'])<4600];print('fan',len(S['fanL']),'spinner',[(len(a['t']),a['lo'].round(2),a['hi'].round(2)) for a in sp])
for s,L in((1,'_L'),(-1,'_R')):
    for i in range(22):a=2*math.pi*i/22;Rz=np.array([[math.cos(a),-math.sin(a),0],[math.sin(a),math.cos(a),0],[0,0,1]]);add('Fan'+L,'Fan_Gray',((bl['p']-mid)@Rz.T+mid)*[s,1,1],(bl['n']@Rz.T)*[s,1,1],bl['t'] if s>0 else bl['t'][:,::-1])
    airkit.MESH.clear();airkit.tube('x','x',[(-.12,.50),(0,.48),(.18,.41),(.38,.28),(.52,.12),(.57,.01)],mid,'z',20,60);_,a,b,t=airkit.MESH.pop('x')[0];add('Fan'+L,'Engine_Dark',a*[s,1,1],b*[s,1,1],t if s>0 else t[:,::-1])
    a=np.linspace(0,2*math.pi,33);d=np.c_[1.56*np.cos(a),1.56*np.sin(a),a*0]+mid-[0,0,.22];d=np.r_[d,[mid-[0,0,.22]]];nd=np.tile([0.,0,1],(34,1));i=np.arange(32);add('Nacelle'+L,'Engine_Dark',d*[s,1,1],nd,face(d*[s,1,1],nd,np.c_[i,i+1,np.full(32,33)]));PIV['Fan'+L]=(mid*[s,1,1],np.eye(3))
# tail end and lights
for q in O:
    if q['node'] in('Nav_L','Nav_R','Nav_Tail'):
        s={'Nav_L':1,'Nav_R':-1,'Nav_Tail':0}[q['node']];w=np.concatenate([x[1] for x in M['Wing_L']]);w=w[(w[:,0]>29.2)&(w[:,0]<29.9)];le=w[np.argmax(w[:,2])];tl=np.array([0,XT:=1.35,B['lo'][2]]);add(q['node'],q['mat'],q['p']-(q['p'].min(0)+q['p'].max(0))/2+(le*[s,1,1]+[0,0,.02] if s else tl+[0,.35,.12]),q['n'],q['t'])
q=lighter(pick([-.27,16.76,-34.97],[.23,17.27,-34.70],'D')[0],90);add('APU','Metal_Dark',q['p'],q['n'],q['t'])
# ---------------------------------------------------------------- landing gear
WH=[a for k in('whA','whB','nac') for a in S[k] if a['hi'][1]<-4 and a['hi'][1]-a['lo'][1]>.9];gl=[a for a in WH if a['lo'][0]>0 and a['lo'][2]<10];gn=[a for a in WH if a['lo'][2]>20];GO=-min(a['lo'][1] for a in gl);print('wheels',len(gl),len(gn),'ground',round(GO,3),'nose',min(a['lo'][1] for a in gn).round(3))
def wheel(node,lo,hi,sides,m=22):
    c=(lo+hi)/2;r_=(hi[1]-lo[1])/2;w=(hi[0]-lo[0])/2
    for mat,pr in(('Rubber',[(-.62,.55),(-.96,.72),(-1,.86),(-.78,.97),(-.35,1),(.35,1),(.78,.97),(1,.86),(.96,.72),(.62,.55)]),('Metal',[(-.35,0),(-.35,.3),(-.55,.42),(-.62,.55)]),('Metal',[(.62,.55),(.55,.42),(.35,.3),(.35,0)])):
        a=np.arange(m+1)*2*math.pi/m;x=np.array([q[0] for q in pr])*w;r=np.array([q[1] for q in pr])*r_;V=np.stack([np.repeat(x[:,None],m+1,1),r[:,None]*np.cos(a),r[:,None]*np.sin(a)],2);d=np.gradient(V,axis=0);tg=np.stack([0*a,-np.sin(a),np.cos(a)],1);N_=np.cross(d,tg[None]);N_/=np.linalg.norm(N_,axis=2,keepdims=True)+1e-9
        i,j=np.meshgrid(np.arange(len(pr)-1),np.arange(m),indexing='ij');b=(i*(m+1)+j).ravel();t=np.r_[np.c_[b,b+1,b+m+1],np.c_[b+1,b+m+2,b+m+1]];V=V.reshape(-1,3);N_=N_.reshape(-1,3)
        if (V*N_).sum()<0:N_=-N_
        t=face(V,N_,t);V=V+c
        for s,L in sides:add(node+L,mat,V*[s,1,1],N_*[s,1,1],t if s>0 else t[:,::-1])
LR=((1,'_L'),(-1,'_R'));ny=min(a['lo'][1] for a in gn);dn=np.array([0,-GO-ny,0])
for a in gl:wheel('Gear_Main',a['lo'],a['hi'],LR)
for a in gn:wheel('Gear_Nose',a['lo']+dn,a['hi']+dn,((1,''),))
small=0
for q in [*S['A'],*S['B']]:
    c=(q['lo']+q['hi'])/2;z=np.ptp([q['lo'],q['hi']],axis=0);n=len(q['t'])
    if -.9<q['lo'][2] and q['hi'][2]<2.4 and 2.9<c[0]<6 and q['hi'][1]<-1.4:
        if z.max()<.3:small+=1;continue
        if 5.3<q['lo'][0] and z[2]>2.5:DR=q;continue
        both('Gear_Main','Gear_Metal',lighter(q,min(n,max(24,int(60*z.max()))),45))
    elif q['lo'][2]>31.7 and q['hi'][2]<33.4 and abs(c[0])<.75 and q['hi'][1]<-2.5:
        if z.max()<.2:small+=1;continue
        q=lighter(q,min(n,max(24,int(70*z.max()))),45);k=.44<abs(c[0]) and z[0]<.2;add('Gear_Nose','Livery_White' if k else 'Gear_Metal',q['p']+dn,q['n'],q['t'])
    elif q['lo'][2]>33 and q['hi'][2]<36 and q['hi'][1]<-2.2 and abs(c[0])<.2:q=lighter(q,200,50);add('Fuselage','Livery_White',q['p'],q['n'],q['t'])
q=lighter(DR,120);both('Gear_Main_Door','Livery_White',q);print('left out',small,'small gear parts; leg door',DR['lo'].round(2),DR['hi'].round(2))
q=pick([-.79,12.63,31.91],[.68,13.67,35.74],'D')[0];add('Fuselage','Gear_Dark',q['p'],q['n'],q['t'])
k=np.linspace(0,1,9);e=ease(k);full=np.array([0,1.8,2.]),np.array([[1,1,1],[1,1,1],[.02]*3],float)
def swing(node,at,ax,deg,shrink=True,when=k*2,ke=e):
    PIV[node]=(np.array(at,float),np.eye(3));GR.append((node,'rotation',when,about(np.array(ax,float),deg,ke)))
    if shrink:GR.append((node,'scale',*full))
for s,L in LR:swing('Gear_Main'+L,[5.0*s,-1.75,.77],[0,0,1],-84*s);swing('Gear_Main_Door'+L,[5.43*s,DR['hi'][1]+.02,.7],[0,0,1],-79*s,False)
swing('Gear_Nose',[0,-2.95,32.2],[1,0,0],-96)
late=(np.array([0,1.,1.25,1.5,1.75,2.]),ease(np.array([0,0,.25,.5,.75,1.])));zb=(31.88,33.24);yb=[np.interp(z,ZG,ring(ZG)[:,-1,1]) for z in(31.6,33.6)]
for s,L in LR:
    n='Gear_Nose_Door'+L;x=np.linspace(0,.62,4);z=np.linspace(*zb,5);X,Zz=np.meshgrid(x,z);V=np.stack([X*s,np.interp(Zz,[31.6,33.6],yb)+.10*X**2,Zz],2).reshape(-1,3);tq=np.array([(i*4+j,i*4+j+1,i*4+j+4) for i in range(4) for j in range(3)]+[(i*4+j+1,i*4+j+5,i*4+j+4) for i in range(4) for j in range(3)]);up=np.tile([0.,-1,0],(len(V),1));tq=face(V,up,tq)
    h=np.array([.62*s,V[:,1].max(),np.mean(zb)]);a0=math.radians(96)*s;Rz=np.array([[math.cos(a0),-math.sin(a0),0],[math.sin(a0),math.cos(a0),0],[0,0,1]]);op=lambda v:(v-h)@Rz.T+h;add(n,'Livery_White',op(V),up@Rz.T,tq);add(n,'Gear_Dark',op(V+[0,.012,0]),-up@Rz.T,tq[:,::-1]);PIV[n]=(h,np.eye(3));GR.append((n,'rotation',late[0],about(np.array([0,0,1.]),-96*s,late[1])))
for a in JO['animations']:
    if a['name'].startswith('Door_'):c=a['channels'][0];s=a['samplers'][c['sampler']];ANIM[a['name']]=[(JO['nodes'][c['target']['node']]['name'],c['target']['path'],acco(s['input']).ravel(),acco(s['output']))]
print('door moves',{(c[1],) for l in ANIM.values() for c in l})
ANIM['GearRetract']=GR;a=np.linspace(0,2*math.pi,9);ANIM['FanSpin']=[(n,'rotation',a/(2*math.pi),np.c_[a*0,a*0,-np.sin(a/2),np.cos(a/2)]) for n in('Fan_L','Fan_R')]
# ---------------------------------------------------------------- materials and file
fl=lambda n,c,r,m:dict(name=n,pbrMetallicRoughness=dict(baseColorFactor=[*c,1],roughnessFactor=r,metallicFactor=m));OM={m['name']:m for m in JO['materials']};NEW={x['name']:x for x in(fl('Gear_Dark',(.05,.05,.055),.85,.1),fl('Gear_Metal',(.55,.56,.58),.5,.3),fl('Fan_Gray',(.20,.21,.23),.42,.6))}
used={x[0] for l in M.values() for x in l};mats=[json.loads(json.dumps(OM.get(n) or NEW[n])) for n in sorted(used)]
for m in mats:
    if m['name']=='Livery_White':m['doubleSided']=True
for k in list(M):   # one lot of triangles a material
    by={}
    for m,a,n,t,_ in M[k]:by.setdefault(m,[]).append((a,n,t))
    M[k]=[(m,np.concatenate([x[0] for x in l]),np.concatenate([x[1] for x in l]),np.concatenate([x[2]+o for x,o in zip(l,np.cumsum([0]+[len(x[0]) for x in l]))]),None) for m,l in by.items()]
allp=np.concatenate([x[1] for l in M.values() for x in l]);write(OUT,'A350_1000',M,PIV,ANIM,mats,{},{},dict(ground_offset_m=round(GO,3),length_m=73.8,span_m=64.9),'Outside: A350 V5 by Newbie99999993 (CC BY 4.0), changed',{'Fan_L':'Nacelle_L','Fan_R':'Nacelle_R'})
liv=np.concatenate([x[1] for n in('Fuselage','Stabilizer_V','Rudder') for x in M[n] if x[0]=='Livery_White']);print('tris',sum(len(x[3]) for l in M.values() for x in l),{n:sum(len(x[3]) for x in l) for n,l in M.items() if sum(len(x[3]) for x in l)>1500});print('ground',round(GO,3),'box',allp.min(0).round(2),allp.max(0).round(2),'livery',dict(zmin=liv[:,2].min().round(3),zmax=liv[:,2].max().round(3),ymin=liv[:,1].min().round(3),ymax=liv[:,1].max().round(3)))
