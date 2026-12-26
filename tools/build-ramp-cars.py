"""Catering truck and baggage tractor with carts for Lyzal Air, made light for a tablet and painted in the airline's colours.
Truck: "Airport Catering Truck" by rwy00 (Sketchfab, CC BY 4.0). Tractor and cart: "Airport Baggage Tractor & Cart - Free Sample" by PromptKettle (Sketchfab, CC BY 4.0).
Usage: python3 build-ramp-cars.py CateringTruck.fbx truck-diffuse.png AirportGSE_Free_Sample.glb cart-basecolor.png tractor-basecolor.png ground-paint.jpg  -> raw.glb
Metres; in the game front +z, left +x, up y (here front -y, left +x, up z)."""
import bpy,sys,os,math,numpy as np,cv2
from mathutils import Matrix,Vector
FBX,TD,GLB,CT,TT,GP=sys.argv[1:7];OUT=os.path.abspath('raw.glb')
bpy.ops.wm.read_factory_settings(use_empty=True)
def save(n,a,q=88):cv2.imwrite(n,a,[1,q]);i=bpy.data.images.load(os.path.abspath(n));return i
def mat(n,img=None,rough=.6,metal=0.,col=None,emit=None):
    m=bpy.data.materials.new(n);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
    if img:t=m.node_tree.nodes.new('ShaderNodeTexImage');t.image=img;m.node_tree.links.new(t.outputs[0],b.inputs['Base Color'])
    if col:b.inputs['Base Color'].default_value=(*col,1)
    if emit:b.inputs['Emission Color'].default_value=(*emit,1);b.inputs['Emission Strength'].default_value=1
    return m
# ---------------------------------------------------------------- paint
a=cv2.imread(TD)[...,:3];S=len(a)/966   # makers' names off the grille, doors and boxes
def wipe(x0,y0,x1,y1,at):x0,y0,x1,y1=[int(v*S) for v in(x0,y0,x1,y1)];a[y0:y1,x0:x1]=a[int(at[1]*S),int(at[0]*S)]
wipe(126,601,196,624,(115,612))
for x0,x1 in((394,420),(462,486)):wipe(x0,918,x1,928,(x0-6 if x0<440 else x1+6,905))
for q in((112,844,142,850),(360,922,388,928),(738,844,766,850),(492,922,516,928)):wipe(*q,(q[0]-6,q[1]+3))
wipe(312,700,418,732,(318,697))
TRUCK=mat('Catering_Truck',save('truck.jpg',cv2.resize(a,(768,768),interpolation=cv2.INTER_AREA)))
g=cv2.imread(GP);side0=np.vstack([cv2.resize(g[0:200],(1024,400),interpolation=cv2.INTER_CUBIC),cv2.resize(g[200:400],(1024,400),interpolation=cv2.INTER_CUBIC)])
from PIL import Image,ImageDraw,ImageFont
def lettering(a,flip):   # 'CATERING' where the fuel truck says what it carries
    h=len(a);a=a.copy();x0,x1=(150,460) if not flip else (1024-460,1024-150);y0=int(h*.78);a[y0:h-12,x0:x1]=np.array([163,74,10]);i=Image.fromarray(a[...,::-1]);d=ImageDraw.Draw(i);f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',46);w=d.textlength('CATERING',font=f);d.text(((x0+x1)/2-w/2,h*.80),'CATERING',font=f,fill=(255,255,255));return np.array(i)[...,::-1]
side=np.vstack([lettering(side0[:400],False),lettering(side0[400:],True)])
PAL=dict(teal=(24,158,160),white=(238,241,243),light=(176,182,188),mid=(92,96,100),dark=(38,41,45),black=(18,19,21),red=(196,22,28),orange=(245,120,10),blue=(10,74,163),pink=(214,20,86),tan=(168,120,72));pn=list(PAL);im=np.zeros((64,256,3),'u1')
for i,k in enumerate(pn):im[:,i*20:i*20+20]=PAL[k][::-1]
def spot(k):return ((pn.index(k)*20+10)/256,.5)
PAINT=mat('Ramp_Paint',save('ramp-paint.jpg',im,95),.5)
SIDE=None;GLASS=mat('Ramp_Glass',rough=.07,col=(.012,.022,.030));BEACON=mat('Ground_Beacon',rough=.3,col=(1,.42,.02),emit=(.6,.2,0))
# ---------------------------------------------------------------- helpers
TR=dict(n=0)
def light(objs,target,name,mats,M=Matrix(),origin=(0,0,0),crease=38):
    """joins objects, brings them to about `target` triangles and gives the result its own origin"""
    dg=bpy.context.evaluated_depsgraph_get();out=None;new=[]
    for o in objs:
        me=bpy.data.meshes.new_from_object(o.evaluated_get(dg));me.transform(M@o.matrix_world)
        if (M@o.matrix_world).determinant()<0:me.flip_normals()
        n=bpy.data.objects.new('t',me);bpy.context.scene.collection.objects.link(n);new.append(n);me.materials.clear();me.materials.append(mats[o.data.materials[0].name] if isinstance(mats,dict) else mats)
        while len(me.uv_layers)>1:me.uv_layers.remove(me.uv_layers[-1])
        if me.uv_layers:me.uv_layers[0].name='UVMap'
        for at in [x.name for x in me.color_attributes]:me.color_attributes.remove(me.color_attributes[at])
    bpy.ops.object.select_all(action='DESELECT')
    for n in new:n.select_set(True)
    o=new[0];bpy.context.view_layer.objects.active=o
    if len(new)>1:bpy.ops.object.join()
    o.data.validate();bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.remove_doubles(threshold=.0006);bpy.ops.object.mode_set(mode='OBJECT')
    o.data.calc_loop_triangles();k=len(o.data.loop_triangles)
    if k>target:d=o.modifiers.new('d','DECIMATE');d.ratio=target/k;bpy.ops.object.modifier_apply(modifier='d')
    o.data.validate()
    o.data.transform(Matrix.Translation(-Vector(origin)));bpy.ops.object.shade_smooth_by_angle(angle=math.radians(crease))
    o.location=origin;o.name=name;o.data.name=name;o.data.calc_loop_triangles();TR['n']+=len(o.data.loop_triangles);print(name,k,'->',len(o.data.loop_triangles));return o
def group(name,parent=None,at=(0,0,0),**ex):
    e=bpy.data.objects.new(name,None);bpy.context.scene.collection.objects.link(e);e.location=at
    if parent:e.parent=parent
    for k,v in ex.items():e[k]=v
    return e
def under(o,p,rel=(0,0,0)):o.parent=p;o.location=Vector(o.location)-Vector(rel);return o
keepers=[]
# ---------------------------------------------------------------- catering truck
bpy.ops.import_scene.fbx(filepath=FBX);src={o.name:o for o in bpy.data.objects}
for o in src.values():
    w=o.matrix_world.copy();o.animation_data_clear()
bpy.context.view_layer.update();R180=Matrix.Rotation(math.pi,4,'Z');mats={'M_Truck':TRUCK,'M_Glass':GLASS,'M_Mirror':GLASS};pick=lambda *n:[src[x] for x in n]
V=group('VEH_Catering_Truck',label='catering truck',length=8.4,width=2.4,wheelR=.395,lift=3.4,arm=5.5,base=.93,drop=1.35)
body=[o for n,o in src.items() if o.type=='MESH' and n.startswith(('Bumber','Cabin','Chassis','Metal_Trim','Side_Mirrors','Windows','SupportPiston','Wheelchock','air_cond','Hydraulics_Piston0','FrontLight','HighBeam','RearLight','BrakeLight','LeftInd','RightInd')) or n=='SteeringWheel' or n=='Dashboard']
small=lambda o:len(o.data.polygons)
def share(l,total):   # small shapes keep all they have
    return total
under(light(body,7200,'Truck_Body',mats,R180),V)
D=group('Deck',V)
box=[o for n,o in src.items() if o.type=='MESH' and (n.startswith(('Container','Lift_Gate')) )];c=light(box,1500,'Truck_Box',mats,R180);under(c,D)
G=group('Gangway',D);under(light([o for n,o in src.items() if o.type=='MESH' and n.startswith(('Gangway','Gate'))],1100,'Truck_Gangway',mats,R180),G)
C0=(0,1.06,.93)
for n,s in(('Arm_A','Liftingframe_1'),('Arm_B','Liftingframe_2')):under(light(pick(s),260,n,mats,R180,C0),V)
for i,(a_,b_) in enumerate((('FRWheel0_0','FRWheel0_1'),('FLWheel0_0','FLWheel0_1'),('RRWheel0_0','RRWheel0_1'),('RLWheel0_0','RLWheel0_1'))):
    t=src[b_];q=np.array([t.matrix_world@v.co for v in t.data.vertices]);m=R180@Vector((q.min(0)+q.max(0))/2);w=light(pick(a_,b_),420 if i<2 else 560,f'Wheel_VEH_Catering_{i}',mats,R180,m)
    if i<2:s=group(f'Steer_VEH_Catering_{i}',V,m);under(w,s,m)
    else:under(w,V)
# the two long sides of the box get the airline's picture
SIDE=mat('Catering_Side',save('side.jpg',cv2.resize(side,(640,512),interpolation=cv2.INTER_AREA),90));me=c.data;me.materials.append(SIDE);uv=me.uv_layers[0].data;P=np.array([v.co for v in me.vertices]);lo,hi=P.min(0),P.max(0);n=0
for f in me.polygons:
    x,y,z=f.center
    if abs(f.normal.x)>.9 and abs(x)>1.10 and f.area>.05 and z>.8:
        f.material_index=1;n+=1
        for l in f.loop_indices:
            p=me.vertices[me.loops[l].vertex_index].co;u=(p.y-(-2.36))/(4.15+2.36);u=1-u;v=(p.z-.85)/(3.42-.85)   # front of the truck on the right of the picture
            uv[l].uv=(u,.5+.5*v) if x<0 else (1-u,.5*v)
print('side faces',n)
for m in(BEACON,):   # lamp on the cab roof
    bpy.ops.mesh.primitive_cylinder_add(vertices=10,radius=.07,depth=.13,location=(.75,-2.95,2.38));b=bpy.context.object;TR['n']+=36;b.name='Truck_Lamp';b.data.materials.append(m);b.parent=V
for o in src.values():bpy.data.objects.remove(o)
# ---------------------------------------------------------------- baggage tractor and two carts
before=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=GLB);src={o.name:o for o in bpy.data.objects if o not in before};bpy.context.view_layer.update()
def at(n):return src[n].matrix_world.translation.copy()
def meshes(*pre):return [o for n,o in src.items() if o.type=='MESH' and n.startswith(pre)]
B='Baggage_Tractor_Electric_';C='Baggage_Cart_Covered_'
def plain(objs,pic,target,name,M=Matrix()):
    """the source's picture is made of thousands of scraps; each part gets the plain colour it has there, so that it can be made lighter"""
    a=cv2.cvtColor(cv2.resize(cv2.imread(pic)[...,:3],(1024,1024),interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2HSV).astype(int);P=[];T=[];K=[];o_=0
    for o in objs:
        me=o.data;me.calc_loop_triangles();W=np.array(M@o.matrix_world);p=np.array([v.co for v in me.vertices]);p=np.c_[p,np.ones(len(p))]@W.T[:,:3];u=np.array([x.uv for x in me.uv_layers[0].data]);t=np.array([x.vertices for x in me.loop_triangles]);l=np.array([x.loops for x in me.loop_triangles]);c=u[l].mean(1)
        h,s_,v=a[np.clip((c[:,1]*1024).astype(int),0,1023),np.clip((c[:,0]*1024).astype(int),0,1023)].T
        k=np.where(s_>110,np.where((h>=19)&(h<=34)&(v>120),'teal',np.where((h>=95)&(h<=125),'blue',np.where((h<8)|(h>170),'red',np.where((h<19)&(v>150),'orange','dark')))),np.where(v>205,'white',np.where(v>140,'light',np.where(v>75,'mid',np.where(v>40,'dark','black')))));K.append(k.astype('<U8'));P.append(p);T.append(t+o_);o_+=len(p)
    P=np.concatenate(P);T=np.concatenate(T);K=np.concatenate(K);_,w=np.unique((P*2000).round().astype(int),axis=0,return_inverse=True);w=w.ravel();par=np.arange(w.max()+1)
    def fd(x):
        while par[x]!=x:par[x]=par[par[x]];x=par[x]
        return x
    for x,y,z in w[T]:par[fd(y)]=fd(x);par[fd(z)]=fd(x)
    r=np.array([fd(x) for x in w[T[:,0]]]);A=np.linalg.norm(np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]),axis=1)+1e-9
    for g_ in np.unique(r):
        q=r==g_;e={c:A[q][K[q]==c].sum() for c in np.unique(K[q])};m=max(e,key=e.get)
        if e[m]>.6*sum(e.values()):K[q]=m
    out=[];tot=len(T)
    for c in np.unique(K):
        t=T[K==c];u_,i=np.unique(w[t],return_index=True);f=np.zeros(w.max()+1,int);f[u_]=np.arange(len(u_));me=bpy.data.meshes.new('p');me.from_pydata(P[t.reshape(-1)[i]].tolist(),[],f[w[t]].tolist());me.validate();o=bpy.data.objects.new('p',me);bpy.context.scene.collection.objects.link(o)
        bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o;n=len(me.polygons);d=o.modifiers.new('d','DECIMATE');d.ratio=min(1,max(target*n/tot,40)/n);bpy.ops.object.modifier_apply(modifier='d');uv=o.data.uv_layers.new(name='UVMap').data
        for l in uv:l.uv=spot(c)
        o.data.materials.append(PAINT);out.append(o);print('  ',c,n,'->',len(o.data.polygons))
    bpy.ops.object.select_all(action='DESELECT')
    for o in out:o.select_set(True)
    bpy.context.view_layer.objects.active=out[0];bpy.ops.object.join();o=out[0];o.data.validate();bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38));o.name=o.data.name=name;TR['n']+=len(o.data.polygons);return o
def wheel(name,r,w):   # tyre and rim, axle along x
    import bmesh
    b=bmesh.new();uv=b.loops.layers.uv.new('UVMap');n=16
    for prof,c in(([(-w/2,r*.6),(-w/2,r*.9),(-w*.32,r),(w*.32,r),(w/2,r*.9),(w/2,r*.6)],'black'),([(-w*.40,.01),(-w*.40,r*.6),(-w/2,r*.62)],'light'),([(w/2,r*.62),(w*.40,r*.6),(w*.40,.01)],'light')):
        g_=[[b.verts.new((x,q*math.cos(2*math.pi*i/n),q*math.sin(2*math.pi*i/n))) for i in range(n)] for x,q in prof]
        for x,y in zip(g_,g_[1:]):
            for i in range(n):
                f=b.faces.new((x[i],x[(i+1)%n],y[(i+1)%n],y[i]))
                for l in f.loops:l[uv].uv=spot(c)
    b.normal_update();me=bpy.data.meshes.new(name);b.to_mesh(me);b.free();o=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(o);me.materials.append(PAINT);bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38));me.calc_loop_triangles();TR['n']+=len(me.loop_triangles);return o
V=group('VEH_Baggage_Tractor',label='baggage tractor',length=3.3,width=1.6,wheelR=.23,hitch=1.55)
under(plain(meshes('SM_Baggage_Tractor_Electric_Body',B+'SteeringWheel_Mesh',B+'Steer_FL_Mesh',B+'Steer_FR_Mesh'),TT,5200,'Tractor_Body'),V)
for i,k in enumerate(('FL','FR','RL','RR')):
    m=at(B+'Wheel_'+k);w=wheel(f'Wheel_VEH_Tractor_{i}',.23,.18)
    if i<2:w.parent=group(f'Steer_VEH_Tractor_{i}',V,m)
    else:w.parent=V;w.location=m
b_=at(B+'Socket_Beacon');bpy.ops.mesh.primitive_cylinder_add(vertices=10,radius=.06,depth=.13,location=b_+Vector((0,0,.0)));b=bpy.context.object;b.name='Tractor_Lamp';b.data.materials.append(BEACON);b.parent=V
O=src['SM_Baggage_Cart_Covered'].matrix_world.translation;MC=Matrix.Translation(-O)
cart=plain(meshes('SM_Baggage_Cart_Covered_Body',C+'Steer_Front_Mesh',C+'Towbar_Mesh'),CT,2400,'Cart_Body',MC)
wh=[]
for k in('FL','FR','RL','RR'):w=wheel('Cart_Roll_'+k,.21,.10);w.location=MC@at(C+'Wheel_'+k);wh.append(w)
# suitcases
cols=['blue','black','mid','pink','teal','tan','red','dark'];rnd=np.random.RandomState(4);bags=[]
for x in(-.42,.0,.42):
    for y in(-1.15,-.55,.05,.65,1.1):
        for lay in(0,1):
            if lay and rnd.rand()<.45:continue
            s=(.36+.05*rnd.rand(),.50+.08*rnd.rand(),.26+.12*rnd.rand());bpy.ops.mesh.primitive_cube_add(size=1,location=(x+.03*rnd.randn(),y+.02*rnd.randn(),.70+lay*.33+s[2]/2));q=bpy.context.object;q.scale=s;q.rotation_euler[2]=.08*rnd.randn();bpy.ops.object.transform_apply();u=cols[rnd.randint(len(cols))]
            for l in q.data.uv_layers[0].data:l.uv=spot(u)
            q.data.materials.append(PAINT);bags.append(q)
bpy.ops.object.select_all(action='DESELECT')
for q in bags:q.select_set(True)
bpy.context.view_layer.objects.active=bags[0];bpy.ops.object.join();bag=bpy.context.object;bag.name='Cart_Bags'
bpy.ops.object.select_all(action='DESELECT')   # one shape for a cart: quick to draw
for o in(bag,*wh,cart):o.select_set(True)
bpy.context.view_layer.objects.active=cart;bpy.ops.object.join()
for i in(1,2):q=cart.copy();bpy.context.scene.collection.objects.link(q);q.parent=V;q.location=(0,1.55+2.47+(i-1)*(1.63+2.47),0);q.name=f'Cart_{i}'
bpy.data.objects.remove(cart)
for o in src.values():bpy.data.objects.remove(o)
for o in list(bpy.data.objects):
    if o.name.startswith('t.'):bpy.data.objects.remove(o)
print('triangles',TR['n'],[o.name for o in bpy.data.objects if not o.parent])
bpy.ops.export_scene.gltf(filepath=OUT,export_format='GLB',export_extras=True,export_yup=True,export_apply=False,export_animations=False,export_image_format='AUTO')
