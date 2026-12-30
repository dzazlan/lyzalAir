# The Twin Otter of FlightGear (GPL 2; Syd Adams, Christian Thiriot, Bo Lan, Jonathan Schellhase) sorted into the parts the game moves. x forward turned to z, metres.
import numpy as np,json,sys,collections
sys.path.insert(0,'/home/claude/dh');from ac import load
D="/home/claude/dh/FGMEMBERS_dhc6/Models/";OFF=np.array([0,0,-.72]);T=lambda v:np.stack([v[:,2],v[:,1],-v[:,0]],1)+OFF
P=collections.defaultdict(lambda:{'p':[],'n':[]})
def tris(o,keep=None):
    v=T(o['v']);F=[]
    for fl,m,r in o['f']:
        if fl&15:continue
        ix=[a[0] for a in r]
        for k in range(1,len(ix)-1):F.append((ix[0],ix[k],ix[k+1],m,bool(fl&32)))
    if not F:return
    A=np.array([f[:3] for f in F]);tri=v[A];n=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]);l=np.linalg.norm(n,axis=1);ok=l>1e-9
    if keep is not None:ok&=keep(tri.mean(1))
    A,tri,n,l=A[ok],tri[ok],n[ok],l[ok];m=np.array([f[3] for f in F])[ok];two=np.array([f[4] for f in F])[ok];fn=n/l[:,None]
    # smooth normals within the crease angle, by place (welded)
    key=np.round(tri*2000).astype(np.int64).reshape(-1,3);_,inv=np.unique(key,axis=0,return_inverse=True);inv=inv.reshape(-1);by=collections.defaultdict(list)
    for c,k in enumerate(inv):by[k].append(c//3)
    cr=np.cos(np.radians(min(o['crease'],50)));N=np.zeros((len(tri),3,3))
    for c,k in enumerate(inv):
        t=c//3;g=[q for q in by[k] if fn[q]@fn[t]>cr];s=(n[g]).sum(0);N[t,c%3]=s/(np.linalg.norm(s)+1e-12)
    return tri,N,m,two,fn
def add(node,mat,tri,N,two=None):
    a=P[node,mat];a['p'].append(tri.reshape(-1,3));a['n'].append(N.reshape(-1,3))
    if two is not None and two.any() and mat=='Window_Glass':pass
def put(node,o,mats,default='Livery_White',keep=None,mat=None):
    r=tris(o,keep)
    if r is None:return
    tri,N,m,two,fn=r
    for i in np.unique(m):
        q=m==i;nm=mats[i]['name'];x=mat or ('Window_Glass' if 'glass' in nm else 'Rubber' if 'rubber' in nm else default)
        add(node,x,tri[q],N[q])
def build(floats):
    P.clear();M,O=load(D+'dhc-6.ac');left=lambda c:c[:,0]>0;right=lambda c:c[:,0]<0;side={'L':left,'R':right}
    skip=('hotspot','tiedown','disk','LNDlight','strobe','sphere','cylinder','glass_interior','SpinnerInterior','SpinnerLRot','SpinnerRRot','fasteningpoint')
    for o in O:
        n=o['name'];
        if not o['f'] or any(s in n for s in skip):continue
        if n==('longnose' if floats else 'bluntnose') or n==('wheel.fairing' if floats else 'float.fairing'):continue
        if n in('fuselage','longnose','bluntnose','wingbrace','aerial','float.fairing','wheel.fairing','Baggage.door','RFdoor_0','fuel.caps','left-pitot-tube','right-pitot-tube','landing_light_cover'):
            put('Fuselage' if n in('fuselage','longnose','bluntnose') else 'Airframe_Details',o,M,mat='Window_Glass' if n=='landing_light_cover' else 'Metal' if 'pitot' in n else 'Metal_Gray' if n=='fuel.caps' else None)
        elif n=='beacon':put('Airframe_Details',o,M,mat='Light_Red')
        elif n=='navlights':put('Airframe_Details',o,M,keep=left,mat='Light_Red');put('Airframe_Details',o,M,keep=right,mat='Light_Green')
        elif n=='wings':put('Wing',o,M)
        elif n=='Hstab':put('Stabilizer_H',o,M)
        elif n=='Elevator':put('Elevator',o,M)
        elif n=='rudder':put('Rudder',o,M)
        elif n[2:]=='aileron':put('Aileron_'+n[0],o,M)
        elif n[2:]=='flap':put('Flap_'+n[0],o,M)
        elif n[2:]=='slat':put('FlapVane_'+n[0],o,M)
        elif n in('LHEngine','RHEngine'):put('Nacelle_'+n[0],o,M)
        elif n.startswith('Engine.cowl'):[put('Nacelle_'+s,o,M,keep=side[s],mat='Metal_Dark') for s in 'LR']
        elif n.startswith('Exhaust'):[put('Nacelle_'+s,o,M,keep=side[s],mat='Metal_Dark') for s in 'LR']
        elif n[1:].startswith('prop.'):
            s=n[0];c=np.array([2.86 if s=='L' else -2.86,1.012])
            tip=lambda q:np.hypot(q[:,0]-c[0],q[:,1]-c[1])>1.18
            put('Prop_'+s,o,M,keep=tip,mat='Prop_Tip_Yellow');put('Prop_'+s,o,M,keep=lambda q:~tip(q),mat='Prop_Black')
        elif n in('SpinnerL','SpinnerR'):
            s=n[-1];put('Prop_'+s,o,M,keep=lambda q:np.abs(np.abs(q[:,0])-2.86)<.4,mat='Metal') if True else 0
        elif n.startswith('LFdoor'):put('Door_Crew_L',o,M)
        elif n.startswith('RFdoor'):put('Door_Crew_R',o,M)
        elif n.startswith('Lrdoor-frt'):put('Fuselage',o,M)
        elif n.startswith('Lrdoor') and 'glass' not in n:put('Door_Pax_L',o,M)
        elif n.startswith('RRdoor') and 'glass' not in n:put('Door_Exit_R',o,M)
        elif n=='LHdoor.glass':put('Door_Crew_L',o,M)
        elif n=='RHdoor.glass':put('Door_Crew_R',o,M)
        elif n=='Lrdoor.glass':put('Door_Pax_L',o,M)
        elif n=='RRdoor.glass':put('Door_Exit_R',o,M)
        elif n in('glass','cabin-glass'):put('Window_Glass',o,M)
        else:print('left out',n)
    if floats:
        M2,O2=load(D+'floats.ac')
        for o in O2:
            n=o['name']
            if n=='Floats':put('Float_L',o,M2,keep=left);put('Float_R',o,M2,keep=right)
            elif n=='LHfloat.strut':put('Float_L',o,M2)
            elif n=='RHfloat.strut':put('Float_R',o,M2)
    else:
        M2,O2=load(D+'wheels.ac')
        for o in O2:
            n=o['name'];g={'FrtWheel':'Gear_Nose','FrtStrut':'Gear_Nose','frt.d1':'Gear_Nose','frt.d2':'Gear_Nose','LHstrut':'Gear_Main_L','Lwheel':'Gear_Main_L','RHstrut':'Gear_Main_R','Rwheel':'Gear_Main_R'}.get(n)
            if n in('FrtWheel','Lwheel','Rwheel'):
                w=T(o['v']);c0=(w.min(0)+w.max(0))/2;cy=w[:,1].min()+(.35 if n=='FrtWheel' else .43);cz=np.median(w[:,2]);h=.19
                near=lambda q:np.hypot(q[:,1]-cy,q[:,2]-cz)<h
                put(g,o,M2,keep=near,mat='Metal_Gray');put(g,o,M2,keep=lambda q:~near(q),mat='Rubber');continue
            if g:put(g,o,M2,mat='Metal' if n.startswith('frt') else None)
    # the inside of the skin, from the skin itself: so every window is where it is outside
    for o in O:
        if o['name'] not in('fuselage',):continue
        r=tris(o,keep=lambda c:(c[:,2]<3.62)&(c[:,2]>-3.62)&(c[:,1]<.93)&(c[:,1]>-1.0))
        if r is None:continue
        tri,N,m,two,fn=r
        if tri.shape[0]<100:continue
        q=(tri-N*.014)[:,::-1];nn=-N[:,::-1];ck=tri.mean(1)[:,2]>2.32;add('Cabin_Liner','Cabin_Wall',q[~ck],nn[~ck]);add('Cabin_Liner','Cockpit_Liner',q[ck],nn[ck])
    for o in O:
        d={'LFdoor':'Door_Crew_L','RFdoor':'Door_Crew_R','RRdoor':'Door_Exit_R','Lrdoor-rear':'Door_Pax_L','Lrdoor-frt':'Cabin_Liner'}.get(o['name'])
        if not d or not o['f']:continue
        r=tris(o)
        if r is None or np.ptp(o['v'][:,1])<.3:continue
        tri,N,m,two,fn=r;s=np.sign(tri[...,0].mean());ok=(N[...,0].mean(1)*s)>.2
        add(d,'Cabin_Door' if d!='Cabin_Liner' else 'Cabin_Wall',(tri-N*.03)[ok][:,::-1],-N[ok][:,::-1])
    out={}
    for (node,mat),a in P.items():
        p=np.concatenate(a['p']).astype(np.float32);n=np.concatenate(a['n']).astype(np.float32);out.setdefault(node,{})[mat]={'p':np.round(p,4).reshape(-1).tolist(),'n':np.round(n,3).reshape(-1).tolist()}
    f='float' if floats else 'wheel';json.dump(out,open(f'/home/claude/dh/{f}.json','w'));print(f,{k:sum(len(x['p'])//9 for x in v.values()) for k,v in out.items()})
    for k,v in out.items():
        q=np.concatenate([np.array(x['p']).reshape(-1,3) for x in v.values()]);print('  ',k,np.round(q.min(0),2),np.round(q.max(0),2))
build(0);build(1)
