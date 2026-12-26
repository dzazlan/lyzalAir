"""Reads the A400M of mgg8 (Sketchfab, CC0) and makes its parts light enough for a tablet."""
import bpy,os,pickle,hashlib,numpy as np
from glbkit import scene
from mathutils.bvhtree import BVHTree
OFF=np.array([0,-3.35,-2.77])
def weld(l):
    P=[];N=[];T=[];o=0
    for q in l:P.append(q['p']+OFF);N.append(q['n']);T.append(q['t']+o);o+=len(q['p'])
    P=np.concatenate(P);N=np.concatenate(N);T=np.concatenate(T);return P,N,T
def islands(P,T):
    u,w=np.unique((P*2e3).round().astype(int),axis=0,return_inverse=True);w=w.ravel();par=np.arange(len(u))
    def f(a):
        while par[a]!=a:par[a]=par[par[a]];a=par[a]
        return a
    for a,b,c in w[T]:par[f(b)]=f(a);par[f(c)]=f(a)
    r=np.array([f(i) for i in range(len(u))])[w];return r[T[:,0]]
def dec(P,N,T,target,name=''):
    used,i=np.unique(T,return_inverse=True);P=P[used];N=N[used];T=i.reshape(-1,3)
    import bmesh   # some parts of the source are inside out, or partly so
    u,f0,w=np.unique((P*2e3).round().astype(int),axis=0,return_index=True,return_inverse=True);w=w.ravel();b=bmesh.new();V=[b.verts.new(P[i]) for i in f0];F={}
    for k,t in enumerate(T):
        a=[int(w[i]) for i in t]
        if len(set(a))==3:
            try:g=b.faces.new([V[i] for i in a]);F[k]=(g,a)
            except ValueError:pass
    b.normal_update();old={k:g.normal.copy() for k,(g,a) in F.items()};bmesh.ops.recalc_face_normals(b,faces=b.faces[:]);T=np.array([T[k] if g.normal@old[k]>0 else T[k][::-1] for k,(g,a) in F.items()]);b.free()
    q=P[T]-P[T].mean((0,1));fa=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0])
    if (q[:,0]*fa).sum()<0:T=T[:,::-1];fa=-fa
    v=np.zeros_like(P)
    for k in range(3):np.add.at(v,T[:,k],fa)
    N=np.where(((v*N).sum(1)<0)[:,None],-N,N)
    u,f,w=np.unique((P*2e3).round().astype(int),axis=0,return_index=True,return_inverse=True);w=w.ravel();t=w[T];t=t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2])]
    m=bpy.data.meshes.new('x');m.from_pydata(P[f].tolist(),[],t.tolist());m.update();o=bpy.data.objects.new('x',m);bpy.context.scene.collection.objects.link(o)
    d=o.modifiers.new('d','DECIMATE');d.ratio=min(1,target/len(t));d.use_collapse_triangulate=True
    e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();e.calc_loop_triangles();q=np.array([v.co for v in e.vertices]);tt=np.array([x.vertices for x in e.loop_triangles])
    b=BVHTree.FromPolygons(P.tolist(),T.tolist());fn=np.cross(q[tt[:,1]]-q[tt[:,0]],q[tt[:,2]]-q[tt[:,0]]);fn/=np.linalg.norm(fn,axis=1,keepdims=True)+1e-12
    # a normal per corner: the source's own one close to that corner, on the side this face looks to
    pp=[];nn=[];tr=[];seen={}
    for k,g in enumerate(tt):
        r=[];c=q[g].mean(0)
        for v in g:
            x=q[v]*.97+c*.03;h=b.find_nearest(x.tolist());a=T[h[2]];p3=P[a];M=np.linalg.lstsq(np.c_[p3,np.ones(3)].T,np.r_[np.array(h[0]),1],rcond=None)[0];M=np.clip(M,0,1);n=M@N[a];n=n/(np.linalg.norm(n)+1e-9)
            if n@fn[k]<.35:n=fn[k]
            key=(int(v),*(n*12).round().astype(int))
            if key not in seen:seen[key]=len(pp);pp.append(q[v]);nn.append(n)
            r.append(seen[key])
        tr.append(r)
    print(name,len(T),'->',len(tt),'verts',len(pp));bpy.data.objects.remove(o);return np.array(pp),np.array(nn),np.array(tr)
def source(f):
    c=os.path.abspath('a400m-source.pkl')
    if os.path.exists(c):return pickle.load(open(c,'rb'))
    S=scene(f);by=lambda *n:weld([q for q in S if q['node'] in n]);R=dict(parts={},pivots={},panes=[],hand={})
    bb=lambda P,t:(P[t].reshape(-1,3).min(0),P[t].reshape(-1,3).max(0))
    put=lambda n,r,m='Livery_White':R['parts'].setdefault(n,[]).append((*r,m))
    def each(P,N,T):
        r=islands(P,T)
        for i in np.unique(r):t=T[r==i];yield t,*bb(P,t)
    P,N,T=by('fuselage')
    for t,lo,hi in each(P,N,T):
        n=len(t);L='L' if lo[0]+hi[0]>0 else 'R'
        if n>50000:R['body']=dec(P,N,t,9000,'body')
        elif n==9968:put('Fuselage_Sponson_'+L,dec(P,N,t,900,'sponson'))
        elif n==6720:put('Fuselage_Wing_Fairing',dec(P,N,t,900,'dome'));R['dome']=np.array([0,hi[1],(lo[2]+hi[2])/2+1])
        elif n==2400:put('Fuselage_Probe',dec(P,N,t,520,'fairing'))
        elif n==108:put('Gear_Main_'+L,dec(P,N,t,60,'rail'),'Metal')
        else:put('Gear_Nose',dec(P,N,t,12),'Metal')
    P,N,T=by('elevator','ftf_1_4')
    def hinge(o,x):   # pivot at the front edge, its x axis along the hinge
        x=x/np.linalg.norm(x);z=np.array([0,0,1.]);z-=x*(z@x);z/=np.linalg.norm(z);return o,np.stack([x,np.cross(z,x),z],1)
    for t,lo,hi in each(P,N,T):
        n=len(t);L='L' if lo[0]+hi[0]>0 else 'R'
        if n==15496:
            r=dec(P,N,t,3000,'wing');h=r[0][r[2]].mean(1)[:,0]>0;put('Wing_L',(r[0],r[1],r[2][h]));put('Wing_R',(r[0],r[1],r[2][~h]));continue
        if n==6880:put('Stabilizer_H',dec(P,N,t,1300,'tailplane'));continue
        if n<=130:put('Wing_'+L,dec(P,N,t,n,''));continue
        k={3776:'Flap_',1652:'Aileron_',2040:'Elevator_'}[n]+L;put(k,dec(P,N,t,{'F':420,'A':260,'E':320}[k[0]],k));v=P[t].reshape(-1,3);w=hi[0]-lo[0];e=[]
        for a,b in((lo[0],lo[0]+.04*w),(hi[0]-.04*w,hi[0])):q=v[(v[:,0]>=a)&(v[:,0]<=b)];q=q[q[:,2]>q[:,2].max()-.08];e.append(q.mean(0))
        R['pivots'][k]=hinge((e[0]+e[1])/2,e[1]-e[0])
    P,N,T=by('fin','fin_tip_fairing');cap=[]
    for t,lo,hi in each(P,N,T):
        n=len(t)
        if n==2244:
            put('Rudder',dec(P,N,t,320,'rudder'));v=P[t].reshape(-1,3);h=hi[1]-lo[1];e=[]
            for a,b in((lo[1],lo[1]+.05*h),(hi[1]-.05*h,hi[1])):q=v[(v[:,1]>=a)&(v[:,1]<=b)];q=q[q[:,2]>q[:,2].max()-.08];e.append(q.mean(0)*[0,1,1])
            y=(e[1]-e[0])/np.linalg.norm(e[1]-e[0]);R['pivots']['Rudder']=((e[0]+e[1])/2,np.stack([np.array([1.,0,0]),y,np.cross([1.,0,0],y)],1))
        elif n==4824:put('Stabilizer_V',dec(P,N,t,900,'fin'))
        else:cap.append(t);put('Stabilizer_V',dec(P,N,t,300,'tip'))
    t=np.concatenate(cap);q=P[t].reshape(-1,3);R['tail']=q[q[:,2].argmin()]
    for i,nd in((1,'exhaust_1_0'),(2,'exhaust_1_1')):
        P,N,T=by(nd)
        for t,lo,hi in each(P,N,T):L='L' if lo[0]+hi[0]>0 else 'R';put(f'Nacelle_{L}{i}',dec(P,N,t,{6720:1100,128:60,80:60}[len(t)],'nacelle'),'Livery_White' if len(t)!=80 else 'Metal_Dark')
    q=[x for x in S if x['node']=='aerial_belly_1'][0];P,N,T=weld([q]);U=q['uv'][:,0];hub={}
    for t,lo,hi in each(P,N,T):
        n=len(t);u=float(U[t].mean());c=(lo+hi)/2;L='L' if c[0]>0 else 'R'
        if n in(2976,1824) or .34<u<.375 or .6<u<.69 or n in(310,202,108) or .04<u<.06:continue      # roundels, lettering and flags; the windows are cut
        if n in(600,448,288) and .44<u<.46:R['panes'].append((P[np.unique(t)],1 if c[0]>0 else -1));continue
        gear='Gear_Nose' if abs(c[0])<2 and c[2]>12.5 and hi[1]<-1.6 and c[2]<16 else 'Gear_Main_'+L if hi[1]<-1.85 and -3<c[2]<5 else None
        big=max(hi-lo);tgt=n
        i=1 if abs(c[0])<10 else 2
        if .5<u<.56 or .56<u<.6:   # blades and spinners
            nd=f'Prop_{L}{i}'
            if n==480:put(nd,dec(P,N,t,200,'spinner'),'Prop_Black');hub[nd]=np.array([c[0],c[1],lo[2]+.12]);continue
            yl=(U[t].mean(1)>.53)&(U[t].mean(1)<.565);dk=t[~yl];ye=t[yl]
            if len(dk):put(nd,dec(P,N,dk,84,'blade'),'Prop_Black')
            if len(ye):put(nd,dec(P,N,ye,14,'tip'),'Prop_Tip_Yellow')
            continue
        m='Rubber' if u>.255 and u<.28 else 'Metal' if .19<u<.25 or .37<u<.44 else 'Metal_Dark' if .15<u<.19 else 'Livery_White'
        if gear:
            m='Metal' if m=='Livery_White' else m
            tgt={2240:190,480:70}.get(n,min(n,60));put(gear,dec(P,N,t,tgt),m)
            if gear=='Gear_Nose' and n==2240:R['nose_wheel']=c[2]
        elif abs(c[0])>4:put(f'Nacelle_{L}{i}',dec(P,N,t,min(n,50)),m)
        else:put('Fuselage_Probe',dec(P,N,t,min(n,90 if big<2 else 120)),m);print('   small',n,lo.round(2),hi.round(2),round(u,3))
    for k,o in hub.items():R['pivots'][k]=(o,np.eye(3))
    # which way the blades turn: the leading edge is the one that lies further forward
    for k in hub:
        o=hub[k];s=0
        for p,nn,t,m in R['parts'][k]:
            if m!='Prop_Black' or len(t)>150:continue
            d=p.mean(0)-o;d[2]=0;d/=np.linalg.norm(d);x=np.cross([0,0,1.],d);a=(p-o)@x;z=p[:,2];s+=np.sum((a-a.mean())*(z-z.mean()))
        R['hand'][k]=1 if s>0 else -1
    print('turns',R['hand'],'panes',len(R['panes']),'nose wheel',R['nose_wheel']);pickle.dump(R,open(os.path.abspath('a400m-source.pkl'),'wb'));return R
