#!/usr/bin/env python3
"""The kitesurfer: a MakeHuman body (assets CC0) with fewer triangles, bent fingers, swimwear, harness, and with it the control bar and the board.
usage: build-kitesurfer.py <makehuman checkout>/makehuman/data <out folder>
One mesh, 19 bones (kitesurfers.js moves them). Metres, facing +z, up +y, left +x. Clothes are coloured in the shader by where a point lies on the standing body."""
import sys,json,os,numpy as np,bpy
D,OUT=sys.argv[1:3]
V=[];F={};g=None
for l in open(D+'/3dobjs/base.obj'):
    if l.startswith('v '):V.append([float(x) for x in l.split()[1:4]])
    elif l.startswith('g '):g=l[2:].strip()
    elif l.startswith('f '):F.setdefault(g,[]).append([int(x.split('/')[0])-1 for x in l.split()[1:]])
V=np.array(V)
def target(n,k):
    for l in open(f'{D}/targets/macrodetails/{n}.target'):
        if l[0]!='#' and l.strip():
            i,x,y,z=l.split();V[int(i)]+=k*np.array([float(x),float(y),float(z)])
for r,k in(('caucasian',.35),('asian',.3),('african',.35)):target(f'{r}-male-young',k)
target('universal-male-young-averagemuscle-averageweight',.35);target('universal-male-young-maxmuscle-averageweight',.45);target('universal-male-young-averagemuscle-minweight',.2)
S=json.load(open(D+'/rigs/default.mhskel'));J=lambda n:V[S['joints'][n]].mean(0)
head=lambda b:J(S['bones'][b]['head']);tail=lambda b:J(S['bones'][b]['tail'])
W0=json.load(open(D+'/rigs/default_weights.mhw'))['weights']
# ---------- fingers closed round the bar
unit=lambda v:v/np.linalg.norm(v)
def rot(ax,a):
    x,y,z=unit(ax);c,s=np.cos(a),np.sin(a);return np.array([[c+x*x*(1-c),x*y*(1-c)-z*s,x*z*(1-c)+y*s],[y*x*(1-c)+z*s,c+y*y*(1-c),y*z*(1-c)-x*s],[z*x*(1-c)-y*s,z*y*(1-c)+x*s,c+z*z*(1-c)]])
new=V.copy();acc=np.zeros(len(V));add=np.zeros_like(V)
grip={}
for sd in'LR':
    wr=head('wrist.'+sd);kn=[head(f'finger{i}-1.{sd}') for i in(2,3,4,5)];ax=unit(kn[3]-kn[0]);pal=unit(np.cross(kn[1]-wr,ax));tip=tail(f'finger3-3.{sd}')
    if pal[1]>0:pal=-pal      # palms look down in this pose
    grip[sd]=(wr,np.mean(kn,0),ax,pal)
    for f in(1,2,3,4,5):
        M=np.eye(4)
        for j,ang in((1,64),(2,84),(3,48)) if f>1 else((1,12),(2,30),(3,38)):
            b=f'finger{f}-{j}.{sd}';p=head(b);axis=ax if f>1 else unit(np.cross(tail(b)-p,pal)*-1)
            d=tail(b)-p;R=rot(axis,np.radians(ang));R=R if np.dot(R@d,pal)>np.dot(d,pal) else rot(axis,-np.radians(ang))
            L=np.eye(4);L[:3,:3]=R;L[:3,3]=p-R@p;M=M@L
            for i,w in W0.get(b,[]):add[i]+=w*(M[:3,:3]@V[i]+M[:3,3]);acc[i]+=w
k=acc>0;new[k]=add[k]+(1-acc[k])[:,None]*V[k];V=new
# ---------- bones: rig bone -> ours
B=['pelvis','spine','chest','neck','head','uaL','faL','haL','uaR','faR','haR','thL','shL','foL','thR','shR','foR','bar','board']
def mine(b):
    s={'L':'L','R':'R'}.get(b[-1],'') if b[-2:-1]=='.' else ''
    for p,m in(('upperarm','ua'),('shoulder','ua'),('lowerarm','fa'),('wrist','ha'),('metacarpal','ha'),('finger','ha'),('upperleg','th'),('lowerleg','sh'),('foot','fo'),('toe','fo')):
        if b.startswith(p):return (m+s) if p!='shoulder' else 'chest'
    if b in('root','spine05') or b.startswith('pelvis'):return'pelvis'
    if b in('spine04','spine03'):return'spine'
    if b in('spine02','spine01') or b.startswith(('breast','clavicle')):return'chest'
    return'neck' if b.startswith('neck') else'head'
W=np.zeros((len(V),len(B)))
for b,l in W0.items():
    j=B.index(mine(b))
    for i,w in l:W[i,j]+=w
sc=.1;lo=V[[i for f in F['body'] for i in f],1].min();P=(V-[0,lo,0])*sc;at=lambda p:(np.asarray(p)-[0,lo,0])*sc
H=P[[i for f in F['body'] for i in f],1].max();print('height',H);P*=1.79/H;q=1.79/H;pt=lambda p:(at(p)*q)
jt={'pelvis':(head('upperleg01.L')+head('upperleg01.R'))/2,'spine':head('spine04'),'chest':head('spine02'),'neck':head('neck01'),'head':head('head'),'top':tail('head')}
for s in'LR':jt.update({'ua'+s:head('upperarm01.'+s),'fa'+s:head('lowerarm01.'+s),'ha'+s:head('wrist.'+s),'th'+s:head('upperleg01.'+s),'sh'+s:head('lowerleg01.'+s),'fo'+s:head('foot.'+s),'toe'+s:tail('toe2-1.'+s),'kn'+s:grip[s][1]})
jt={k:pt(v) for k,v in jt.items()}
for s in'LR':jt['grip'+s]=jt['kn'+s]+grip[s][3]*.028-unit(jt['kn'+s]-jt['ha'+s])*.012;jt['ax'+s]=grip[s][2];jt['palm'+s]=grip[s][3]
print({k:np.round(v,3).tolist() for k,v in jt.items()})
# ---------- the mesh: body and eyes
faces=F['body']+F['helper-l-eye']+F['helper-r-eye'];eye=set(i for n in('helper-l-eye','helper-r-eye') for f in F[n] for i in f)
use=sorted(set(i for f in faces for i in f));ix={v:i for i,v in enumerate(use)};pts=P[use];wts=W[use];part=np.array([2 if v in eye else 0 for v in use])
wts[part==2]=0;wts[part==2,4]=1
fc=[[ix[i] for i in f] for f in faces]
n=np.zeros_like(pts)
for f in fc:
    m=np.cross(pts[f[1]]-pts[f[0]],pts[f[2]]-pts[f[0]])
    for i in f:n[i]+=m
n/=np.linalg.norm(n,axis=1)[:,None]+1e-9
x,y,z=pts.T;armw=wts[:,5:11].sum(1);sm=lambda a,b,t:np.clip((t-a)/(b-a),0,1)**2*(3-2*np.clip((t-a)/(b-a),0,1))
hipy=jt['pelvis'][1];kny=jt['shL'][1];Wy=hipy+.13;hem=kny+.075      # waist, hem of the shorts: the shader knows the same heights
leg=armw<.3
sh=leg&(y<Wy-.01)&(y>hem);pts[sh]+=n[sh]*(.010+.022*sm(hipy-.05,hem,y[sh]))[:,None]
ha=leg&(y>=Wy-.01)&(y<Wy+.15);pts[ha]+=n[ha]*(.016*np.sin(np.pi*np.clip((y[ha]-Wy+.03)/.21,0,1)))[:,None]     # harness
# hair: the scalp, above a line from the forehead to the neck
hd=wts[:,4]+wts[:,3];top=jt['top'][1];hy=y-(jt['head'][1]);hl=sm(-.0,.012,(y-(top-.066))+np.maximum(-(z-jt['head'][2])*.62+.012,-(z-jt['head'][2]-.012)*1.25))*(hd>.6)*(part==0)
hair=(hl>.5)&~((z>jt['head'][2]+.02)&(y<top-.075));pts[hair]+=n[hair]*(.011+.007*np.sin(x[hair]*90)*np.sin(z[hair]*70+y[hair]*40))[:,None];part[hair]=1
# ---------- fewer triangles
me=bpy.data.meshes.new('k');me.from_pydata(pts.tolist(),[],fc);ob=bpy.data.objects.new('k',me);bpy.context.collection.objects.link(ob);bpy.context.view_layer.objects.active=ob
vg=ob.vertex_groups.new(name='less')
fine=1-.80*np.clip(wts[:,4]*1.0,0,1)-.55*np.clip(wts[:,7]+wts[:,10],0,1)-.6*np.clip(wts[:,13]+wts[:,16],0,1)
for i,w in enumerate(1-fine):vg.add([i],float(w),'REPLACE')
tr=sum(len(f)-2 for f in fc);m=ob.modifiers.new('d','DECIMATE');m.ratio=4400/tr;m.use_symmetry=False;m.use_collapse_triangulate=True
e=ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();e.calc_loop_triangles()
p2=np.array([v.co[:] for v in e.vertices]);n2=np.array([v.normal[:] for v in e.vertices]);t2=np.array([t.vertices[:] for t in e.loop_triangles])
from scipy.spatial import cKDTree
d,i4=cKDTree(pts).query(p2,k=3);kk=1/(d+1e-4);kk/=kk.sum(1)[:,None];w2=(wts[i4]*kk[...,None]).sum(1);part2=part[i4[:,0]]
nn=(n[i4]*kk[...,None]).sum(1);n2=n2*.4+nn*.6;n2/=np.linalg.norm(n2,axis=1)[:,None]
# darker in the folds: how much of the sky a point sees among its own body
from mathutils.bvhtree import BVHTree
bv=BVHTree.FromPolygons(p2.tolist(),t2.tolist());rs=np.random.RandomState(3);dirs=rs.normal(size=(48,3));dirs/=np.linalg.norm(dirs,axis=1)[:,None]
ao=np.array([np.mean([1. if bv.ray_cast(tuple(a+b*.006),tuple(r if r@b>0 else -r),.35)[0] is None else .25 for r in dirs]) for a,b in zip(p2,n2)])
VP=[p2];VN=[n2];VT=[part2];VS=[ao];VW=[w2];TT=[t2];base=len(p2)
def put(p,nr,t,part,bone,shade=1.):
    global base
    w=np.zeros((len(p),len(B)));w[:,B.index(bone)]=1;VP.append(np.array(p,float));VN.append(np.array(nr,float));VT.append(np.full(len(p),part));VS.append(np.full(len(p),shade));VW.append(w);TT.append(np.array(t)+base);base+=len(p)
def box(c,s,part,bone,R=np.eye(3)):
    p=[];nr=[];t=[]
    for a in range(3):
        for sg in(-1,1):
            u,v=(a+1)%3,(a+2)%3;b=len(p)
            for i,j in((-1,-1),(1,-1),(1,1),(-1,1)):
                q_=np.zeros(3);q_[a]=sg*s[a]/2;q_[u]=i*s[u]/2;q_[v]=j*s[v]/2;m_=np.zeros(3);m_[a]=sg;p.append(np.array(c)+R@q_);nr.append(R@m_)
            t+=[[b,b+1,b+2],[b,b+2,b+3]] if sg>0 else[[b,b+2,b+1],[b,b+3,b+2]]
    put(p,nr,t,part,bone)
def tube(a,b,r,part,bone,k=7,cap=True):
    a,b=np.array(a,float),np.array(b,float);d=unit(b-a);u=unit(np.cross(d,[.3,.9,.2]));v=np.cross(d,u);p=[];nr=[];t=[]
    for c in(a,b):
        for i in range(k):
            o=np.cos(i/k*2*np.pi)*u+np.sin(i/k*2*np.pi)*v;p.append(c+o*r);nr.append(o)
    for i in range(k):j=(i+1)%k;t+=[[i,j,k+j],[i,k+j,k+i]]
    if cap:
        for e_,c,s_ in((0,a,-1),(1,b,1)):
            q0=len(p);p+= [p[e_*k+i] for i in range(k)];nr+=[d*s_]*k;t+=[[q0,q0+i+1,q0+i] if s_<0 else[q0,q0+i,q0+i+1] for i in range(1,k-1)]
    put(p,nr,t,part,bone)
# spreader bar with its hook, on the harness
fz=max(pts[ha&(np.abs(pts[:,0])<.04),2]);hk=np.array([0,Wy+.055,fz+.012]);box(hk,(.21,.045,.016),7,'pelvis');tube(hk+[0,0,.0],hk+[0,.012,.055],.008,7,'pelvis',5);tube(hk+[0,.012,.055],hk+[0,.05,.055],.008,7,'pelvis',5);jt['hook']=hk+[0,.03,.05]
# the bar: along x, the kite is at +y. red is left
tube([-.255,0,0],[-.03,0,0],.0145,3,'bar');tube([.03,0,0],[.255,0,0],.0145,3,'bar');tube([-.03,0,0],[.03,0,0],.019,7,'bar');
for s in(-1,1):tube([s*.250,-.012,0],[s*.285,.030,0],.017,3,'bar',6)
tube([0,-.47,0],[0,.62,0],.006,7,'bar',5);box([0,.60,0],(.05,.09,.022),7,'bar');box([0,.10,0],(.028,.075,.028),8,'bar')
# the board: twin tip, 1.38 x .42 m, long axis x, deck +y. rider's heels are at -z
NX,NZ=17,5;L=.69;o=lambda u:.21*(1-abs(u)**3.4*.36)*(1-max(0,abs(u)-.93)/.07*.42);rk=lambda u:.045*abs(u)**2.2
for up,pc in((1,4),(-1,5)):
    p=[];nr=[];t=[]
    for i in range(NX):
        u=np.sin((i/(NX-1)*2-1)*np.pi/2)
        for j in range(NZ):
            v=j/(NZ-1)*2-1;p.append([u*L,rk(u)+(.007 if up>0 else -.006)-(.004*abs(v)**3 if up>0 else 0),v*o(u)]);s=.045*2.2*abs(u)**1.2*np.sign(u)/L;m_=unit(np.array([-s,1,.05*v*up]));nr.append(m_*up)
    for i in range(NX-1):
        for j in range(NZ-1):
            a=i*NZ+j;f=[[a,a+1,a+NZ+1],[a,a+NZ+1,a+NZ]];t+=f if up>0 else[[q_[0],q_[2],q_[1]] for q_ in f]
    put(p,nr,t,pc,'board')
r=[];
p=[];nr=[];t=[]
ring=[(i,0) for i in range(NX)]+[(NX-1,j) for j in range(1,NZ)]+[(i,NZ-1) for i in range(NX-2,-1,-1)]+[(0,j) for j in range(NZ-2,0,-1)]
for i,j in ring:
    u=np.sin((i/(NX-1)*2-1)*np.pi/2);v=j/(NZ-1)*2-1;c=np.array([u*L,rk(u),v*o(u)]);m_=unit(np.array([u*.35 if abs(u)<1 else np.sign(u)*2,0,v]));p+=[c+[0,.004,0],c-[0,.006,0]];nr+=[m_,m_]
for i in range(len(ring)):a=i*2;b=(i+1)%len(ring)*2;t+=[[a,b,b+1],[a,b+1,a+1],[a,b+1,b],[a,a+1,b+1]]
put(p,nr,t,8,'board')
for s in(-1,1):
    box([s*.25,.018,.0],(.115,.018,.27),7,'board',rot([0,1,0],-s*.20))             # pads
    a=[np.array([s*.25+dx,.028+h_,.055]) for dx,h_ in((-.075,0),(-.062,.062),(0,.088),(.062,.062),(.075,0))]
    for i in range(4):
        c=(a[i]+a[i+1])/2;d_=a[i+1]-a[i];ang=np.arctan2(d_[1],d_[0]);box(c,(np.linalg.norm(d_)+.012,.012,.075),8,'board',rot([0,0,1],ang))
    for zz in(-1,1):box([s*.575,rk(.575/L)-.028,zz*.125],(.075,.048,.006),7,'board')
tube([-.05,.03,-.0],[.05,.03,0],.012,7,'board',5)
VP=np.concatenate(VP);VN=np.concatenate(VN);VT=np.concatenate(VT);VS=np.concatenate(VS);VW=np.concatenate(VW);TT=np.concatenate(TT)
bi=np.argsort(-VW,axis=1)[:,:4];bw=np.take_along_axis(VW,bi,1);bw/=bw.sum(1)[:,None];b8=np.round(bw*255).astype(int);b8[:,0]+=255-b8.sum(1)
sc_=max(abs(VP).max(),1e-6);out=b'';ofs={}
def w_(k,a):
    global out
    out+=b'\0'*(-len(out)%4);ofs[k]=len(out);out+=a.tobytes()
w_('p',np.round(VP/sc_*32767).astype('<i2'));w_('m',np.round(VN*127).astype('i1'));w_('b',bi.astype('u1'));w_('w',b8.astype('u1'));w_('t',np.stack([VT*16,np.round(VS*255)],1).astype('u1'));w_('x',TT.astype('<u2'))
os.makedirs(OUT,exist_ok=True);open(OUT+'/kitesurfer.bin','wb').write(out)
json.dump({'n':len(VP),'i':int(TT.size),'s':float(sc_),**ofs,'bones':B,'joints':{k:np.round(v,4).tolist() for k,v in jt.items()},'waist':round(float(Wy),4),'hem':round(float(hem),4)},open(OUT+'/kitesurfer.json','w'),separators=(',',':'))
print('verts',len(VP),'tris',len(TT),'body tris',len(t2),'bytes',len(out))
