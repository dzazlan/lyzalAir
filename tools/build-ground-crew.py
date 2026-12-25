"""Lyzal Air ground vehicles: fuel truck, cargo loader, pushback tug. All shapes and the paint are made here, with Blender.
Usage: python3 tools/build-ground-crew.py   -> GroundCrew.glb and ground-paint.jpg in the working folder. Metres; front +z, left +x, up y."""
import bpy,bmesh,math,random,os,sys
from mathutils import Vector,Matrix
from PIL import Image,ImageDraw,ImageFont
HERE=os.path.dirname(os.path.abspath(__file__));FONTS=[p for p in(HERE+'/../classic/fonts/Pacifico.ttf','/home/claude/dzazlan/lyzalair/classic/fonts/Pacifico.ttf') if os.path.exists(p)][0]
# ------------------------------------------------ one paint sheet for all three: four long side pictures, warning stripes, plain colours
S=1024;Q=2;im=Image.new('RGB',(S*Q,S*Q),(244,246,248));d=ImageDraw.Draw(im)
BL=(10,74,163);TE=(64,190,186);T2=(24,140,178);SK=(125,195,240);PK=(214,20,86);NV=(8,40,100)
script=lambda s:ImageFont.truetype(FONTS,int(s*Q));sans=lambda s:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',int(s*Q))
rnd=random.Random(7)
def strip(y0,h,flip,name,small,tx,size):   # front of the vehicle on the right (flip: on the left)
    X=lambda u:(S-u if flip else u)*Q;Y=lambda v:(y0+v)*Q
    lay=Image.new('RGB',(S*Q,h*Q),(244,246,248));l=ImageDraw.Draw(lay);Yl=lambda v:v*Q
    for k,(c,off) in enumerate(((SK,-.16),(TE,-.08),(T2,0),(BL,.07))):   # the sea, high at the back and running out low to the front
        pts=[(X(u),Yl(h*(.36+off+.52*(u/S)**.75+.035*math.sin(u/47+k*1.3)))) for u in range(0,S+1,8)];l.polygon(pts+[(X(S),Yl(h+2)),(X(0),Yl(h+2))],fill=c)
    for _ in range(150):
        u=rnd.random()**2.2*420;v=h*(.36-.16+.52*(u/S)**.75)-rnd.random()**2*h*.3;r=1+rnd.random()*4;l.ellipse((X(u)-r*Q,Yl(v)-r*Q,X(u)+r*Q,Yl(v)+r*Q),fill=rnd.choice((SK,TE,(205,232,240))))
    f=script(size);w=l.textlength(name,font=f)/Q;cx=X(tx);l.text((cx-w*Q/2,Yl(h*.40-size*.86)),name,font=f,fill=PK)
    if small:f=sans(size*.27);w=l.textlength(small,font=f);cx=X(S*.30);l.text((cx-w/2,Yl(h*.80)),small,font=f,fill=(255,255,255))
    im.paste(lay,(0,int(y0*Q)))
STR={'tankL':(0,200),'tankR':(200,200),'lowL':(400,130),'lowR':(530,130)}
strip(0,200,False,'Lyzal Air','JET A-1  FUEL',690,104);strip(200,200,True,'Lyzal Air','JET A-1  FUEL',690,104);strip(400,130,False,'Lyzal Air','',512,64);strip(530,130,True,'Lyzal Air','',512,64)
d.rectangle((0,664*Q,512*Q,728*Q),fill=(250,190,20))
for i in range(-2,18):d.polygon([((i*36)*Q,728*Q),((i*36+18)*Q,728*Q),((i*36+18+64)*Q,664*Q),((i*36+64)*Q,664*Q)],fill=(22,22,24))
PAL=dict(white=(244,246,248),blue=BL,teal=TE,pink=PK,black=(20,21,23),dark=(44,47,52),grey=(120,126,132),steel=(170,176,182),yellow=(250,190,20),glass=(16,26,34),lamp=(255,250,235),red=(190,18,24),rubber=(26,26,28),rim=(205,210,214),orange=(245,120,10),alu=(196,201,206),sky=SK,navy=NV)
UV={}
for i,(k,c) in enumerate(PAL.items()):
    x,y=(i%8)*64,760+(i//8)*64;d.rectangle((x*Q,y*Q,(x+64)*Q-1,(y+64)*Q-1),fill=c);UV[k]=((x+32)/S,(y+32)/S)
# signs
d.rectangle((560*Q,664*Q,760*Q,724*Q),fill=(250,190,20));f=sans(30);d.text((572*Q,674*Q),'FLAMMABLE',font=sans(26),fill=(20,20,22))
d.rectangle((780*Q,664*Q,1000*Q,724*Q),fill=BL);d.text((796*Q,676*Q),'PUSHBACK',font=sans(28),fill=(255,255,255))
d.rectangle((560*Q,740*Q,760*Q,800*Q),fill=BL);d.text((588*Q,752*Q),'CARGO',font=sans(32),fill=(255,255,255))
SIGN=dict(flam=(560,664,200,60),push=(780,664,220,60),cargo=(560,740,200,60))
im=im.resize((S,S),Image.LANCZOS);im.save('ground-paint.jpg',quality=90)
# ------------------------------------------------ shapes
bpy.ops.wm.read_factory_settings(use_empty=True);V=lambda x,y,z:Vector((x,-z,y))
img=bpy.data.images.load(os.path.abspath('ground-paint.jpg'))
def material(n,rough,tex=True,col=None,emit=None,metal=0.):
    m=bpy.data.materials.new(n);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
    if tex:t=m.node_tree.nodes.new('ShaderNodeTexImage');t.image=img;m.node_tree.nodes.active=t;m.node_tree.links.new(t.outputs[0],b.inputs['Base Color'])
    if col:b.inputs['Base Color'].default_value=(*col,1);m.diffuse_color=(*col,1)
    if emit:b.inputs['Emission Color'].default_value=(*emit,1);b.inputs['Emission Strength'].default_value=1
    return m
PAINT=material('Ground_Paint',.42);GLASS=material('Ground_Glass',.07,False,(.012,.022,.030));BEACON=material('Ground_Beacon',.3,False,(1,.42,.02),(.6,.2,0));LAMP=material('Ground_Lamps',.25,True)
MATS=[PAINT,GLASS,BEACON,LAMP]
class Part:   # collects shapes for one moving part
    def __init__(s,name,at=(0,0,0)):s.name,s.at,s.bm=name,at,bmesh.new();s.bm.loops.layers.uv.new('UVMap')
    def _take(s,bm,col,mat,uvf=None,smooth=35):
        uv=(bm.loops.layers.uv.get('UVMap') or bm.loops.layers.uv.new('UVMap'));bm.normal_update()
        for f in bm.faces:
            f.material_index=mat;mid=-f.calc_center_median().y
            for l in f.loops:
                p=l.vert.co;g=(p.x,p.z,-p.y,mid);n=f.normal;q=uvf(g,(n.x,n.z,-n.y)) if uvf else None;q=q or UV[col];l[uv].uv=(q[0],1-q[1])
        me=bpy.data.meshes.new('t');bm.to_mesh(me);bm.free();s.bm.from_mesh(me);bpy.data.meshes.remove(me)
    def box(s,col,x,y,z,bev=.02,mat=0,uvf=None,seg=1):
        bm=bmesh.new();bmesh.ops.create_cube(bm,size=1);
        for v in bm.verts:v.co=V(x[0]+(x[1]-x[0])*(v.co.x+.5),y[0]+(y[1]-y[0])*(v.co.z+.5),z[0]+(z[1]-z[0])*(.5-v.co.y))
        if bev:bmesh.ops.bevel(bm,geom=bm.edges[:],offset=min(bev,*(abs(a[1]-a[0])*.45 for a in(x,y,z))),segments=seg,affect='EDGES',profile=.6)
        s._take(bm,col,mat,uvf);return s
    def prism(s,col,poly,x,bev=.03,mat=0,uvf=None,taper=None):   # side outline (z,y) pushed out along x
        bm=bmesh.new();t=taper or(lambda z,y:1.);A=[bm.verts.new(V(x[0]*t(z,y),y,z)) for z,y in poly];B=[bm.verts.new(V(x[1]*t(z,y),y,z)) for z,y in poly];bm.faces.new(A);bm.faces.new(B[::-1]);n=len(poly)
        for i in range(n):bm.faces.new((A[i],B[i],B[(i+1)%n],A[(i+1)%n]))
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
        if bev:bmesh.ops.bevel(bm,geom=bm.edges[:],offset=bev,segments=2,affect='EDGES',profile=.6)
        s._take(bm,col,mat,uvf);return s
    def quad(s,col,pts,mat=0,uvs=None,lift=0.):
        bm=bmesh.new();vs=[bm.verts.new(V(*p)) for p in pts];f=bm.faces.new(vs);uv=(bm.loops.layers.uv.get('UVMap') or bm.loops.layers.uv.new('UVMap'));bm.normal_update()
        for v in vs:v.co+=f.normal*lift
        for l,q in zip(f.loops,uvs or [UV[col]]*len(pts)):l[uv].uv=(q[0],1-q[1])
        f.material_index=mat;me=bpy.data.meshes.new('t');bm.to_mesh(me);bm.free();s.bm.from_mesh(me);bpy.data.meshes.remove(me);return s
    def rod(s,col,a,b,r,n=8,mat=0,r2=None,uvf=None,caps=True):
        a,b=V(*a),V(*b);dv=b-a;bm=bmesh.new();bmesh.ops.create_cone(bm,cap_ends=caps,segments=n,radius1=r,radius2=r if r2 is None else r2,depth=dv.length);bm.transform(Matrix.Translation((a+b)/2)@dv.to_track_quat('Z','Y').to_matrix().to_4x4());s._take(bm,col,mat,uvf);return s
    def sign(s,k,pts,lift=.006):x,y,w,h=SIGN[k];return s.quad('white',pts,0,[(x/S,(y+h)/S),((x+w)/S,(y+h)/S),((x+w)/S,y/S),(x/S,y/S)],lift)
    def make(s,parent,extras=None):
        me=bpy.data.meshes.new(s.name);bmesh.ops.remove_doubles(s.bm,verts=s.bm.verts[:],dist=1e-5);s.bm.to_mesh(me);s.bm.free();
        for m in MATS:me.materials.append(m)
        o=bpy.data.objects.new(s.name,me);bpy.context.scene.collection.objects.link(o);o.parent=parent;o.location=V(*s.at)
        for p in me.polygons:p.use_smooth=True
        bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.shade_smooth_by_angle(angle=math.radians(34));o.select_set(False)
        used=sorted({p.material_index for p in me.polygons});remap={u:i for i,u in enumerate(used)};ix=[remap[p.material_index] for p in me.polygons];keep=[me.materials[u] for u in used];me.materials.clear()
        for m in keep:me.materials.append(m)
        for p,i in zip(me.polygons,ix):p.material_index=i
        return o
def empty(name,parent=None,at=(0,0,0),extras=None):
    o=bpy.data.objects.new(name,None);bpy.context.scene.collection.objects.link(o);o.parent=parent;o.location=V(*at)
    for k,v in(extras or {}).items():o[k]=v
    return o
def side(strip,z0,z1,y0,y1):   # the long picture on both sides; ends, top and bottom stay plain
    def f(g,n):
        if abs(n[0])<.55:return None
        k=strip+('R' if n[0]>0 else 'L');y,h=STR[k];u=(g[2]-z0)/(z1-z0);u=u if n[0]<0 else 1-u;v=(y1-g[1])/(y1-y0);return (min(.998,max(.002,u)),(y+1.5+min(1,max(0,v))*(h-3))/S)
    return f
hazard=lambda x0,x1,y0,y1:lambda g,n:((min(1,max(0,(g[0]-x0)/(x1-x0)))*.49+.004,(666+min(1,max(0,(y1-g[1])/(y1-y0)))*60)/S) if abs(n[2])>.6 else None)
def wheel(root,i,x,y,z,r,w,steer=False,dual=False):
    par=root;at=(x,y,z);sx=1 if x>0 else -1
    if steer:par=empty(f'Steer_{root.name}_{i}',root,at);at=(0,0,0)
    p=Part(f'Wheel_{root.name}_{i}',at);a=w/2
    for c in([-w*.55,w*.55] if dual else [0]):
        n=22;p.rod('rubber',(c-a,0,0),(c+a,0,0),r*.94,n);p.rod('rubber',(c-a*.72,0,0),(c+a*.72,0,0),r,n)
    e=sx*(a+(w*.55 if dual else 0));p.rod('rim',(e-sx*.03,0,0),(e+sx*.012,0,0),r*.60,18);p.rod('dark',(e,0,0),(e+sx*.02,0,0),r*.44,14);p.rod('rim',(e,0,0),(e+sx*.05,0,0),r*.20,10)
    for k in range(6):t=k*math.pi/3;p.rod('steel',(e,math.cos(t)*r*.32,math.sin(t)*r*.32),(e+sx*.035,math.cos(t)*r*.32,math.sin(t)*r*.32),.022,6)
    p.make(par)
def beacon(p,x,y,z):p.rod('black',(x,y,z),(x,y+.05,z),.09,10);p.rod('orange',(x,y+.05,z),(x,y+.18,z),.07,10,2,.055)
def lights(p,x,y,zf,zb):
    for s in(1,-1):
        p.box('lamp',(s*x-.15,s*x+.15),(y-.08,y+.08),(zf-.02,zf+.03),.02,3);p.box('orange',(s*(x+.21)-.05,s*(x+.21)+.05),(y-.07,y+.07),(zf-.03,zf+.02),.01,3);p.box('red',(s*x-.16,s*x+.16),(y-.07,y+.07),(zb-.03,zb+.02),.02,3)
# ================================================ fuel truck, 9.0 x 2.5 x 3.2
R=empty('VEH_Fuel_Truck',extras=dict(label='fuel truck',length=9.1,width=2.5,wheelR=.5));p=Part('Fuel_Body')
cab=[(4.42,.62),(4.48,1.5),(4.22,2.62),(4.02,2.92),(2.5,2.92),(2.42,.62)]
p.prism('white',cab,(-1.2,1.2),.07);p.box('dark',(-1.22,1.22),(.42,.80),(3.95,4.56),.06);p.box('blue',(-1.215,1.215),(.80,1.06),(2.44,4.49),.03);p.box('teal',(-1.218,1.218),(1.06,1.12),(2.44,4.495),.01)
for s in(1,-1):   # doors, side glass, mirrors, steps, arches
    a=[(s*1.206,1.62,2.86),(s*1.206,1.62,4.12),(s*1.206,2.50,3.98),(s*1.206,2.50,2.86)];p.quad('glass',a if s<0 else a[::-1],1,None,.006)
    p.box('black',(s*1.20-.012,s*1.20+.012),(.86,2.62),(2.76,2.785),0);p.box('black',(s*1.205-.02,s*1.205+.03),(1.42,1.47),(2.92,3.12),.01)
    p.rod('black',(s*1.2,2.5,4.12),(s*1.5,2.5,4.3),.02,6);p.box('black',(s*1.5-.10,s*1.5+.06),(1.95,2.55),(4.26,4.38),.03);p.box('dark',(s*1.0,s*1.22) if s>0 else(-1.22,-1.0),(.34,.44),(2.5,2.86),.02)
    p.prism('dark',[(3.35+.66*math.cos(t),.5+.66*math.sin(t)) for t in [i*math.pi/8 for i in range(9)]],(s*1.0,s*1.212) if s>0 else(-1.212,-1.0),0)
p.quad('glass',[(-1.08,1.60,4.464),(1.08,1.60,4.464),(1.02,2.54,4.244),(-1.02,2.54,4.244)],1,None,.012)
p.box('black',(-.82,.82),(.92,1.42),(4.46,4.50),.02)
for i in range(4):p.box('steel',(-.78,.78),(.98+i*.11,1.02+i*.11),(4.49,4.515),0)
for s in(1,-1):p.rod('black',(s*.5,1.56,4.49),(s*.05,1.60,4.485),.012,5)
lights(p,.95,.68,4.55,-4.42);p.box('white',(-1.1,1.1),(2.88,3.0),(2.6,3.9),.05);beacon(p,.7,3.0,3.3);beacon(p,-.7,3.0,3.3)
p.box('dark',(-.48,.48),(.72,1.02),(-4.35,2.6),.02)
# the tank: an oval barrel with domed ends
bm=bmesh.new();N=32;rings=[]
for z,k in((-4.18,.0),(-4.17,.45),(-4.10,.78),(-3.98,.93),(-3.82,1),(1.95,1),(2.10,.93),(2.21,.78),(2.28,.45),(2.29,.0)):
    if k==0:rings.append([bm.verts.new(V(0,1.98,z))]);continue
    rings.append([bm.verts.new(V(1.22*k*math.copysign(abs(math.sin(t))**.82,math.sin(t)),1.98+.94*k*math.copysign(abs(math.cos(t))**.82,math.cos(t)),z)) for t in [i*2*math.pi/N for i in range(N)]])
for a,b in zip(rings,rings[1:]):
    for i in range(N):
        j=(i+1)%N;v=[a[0],b[i],b[j]] if len(a)==1 else [a[i],b[0],a[j]] if len(b)==1 else [a[i],b[i],b[j],a[j]];bm.faces.new(v)
bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
def tank(g,n):
    x,y,z,mid=g
    if not -3.82<mid<1.95:return UV['white'] if mid>0 else UV['blue']
    k='tankR' if n[0]>0 else 'tankL';y0,h=STR[k];u=(z+3.82)/5.77;u=u if n[0]<0 else 1-u;return (min(.998,max(.002,u)),(y0+1.5+min(1,max(0,(2.92-y)/1.88))*(h-3))/S)
p._take(bm,'white',0,tank)
for z in(-3.82,-1.0,1.95):   # straps
    q=[(1.235*math.copysign(abs(math.sin(t))**.82,math.sin(t)),1.98+.955*math.copysign(abs(math.cos(t))**.82,math.cos(t))) for t in [i*2*math.pi/24 for i in range(24)]]
    for (x0,y0),(x1,y1) in zip(q,q[1:]+q[:1]):p.quad('steel',[(x0,y0,z-.035),(x1,y1,z-.035),(x1,y1,z+.035),(x0,y0,z+.035)])
p.box('grey',(-.42,.42),(2.90,2.95),(-3.7,1.85),.01)
for z in(-2.8,-.9,1.0):p.rod('steel',(0,2.94,z),(0,3.06,z),.27,14);p.rod('dark',(0,3.06,z),(0,3.09,z),.10,8)
for s in(1,-1):
    for z in(-3.6,-1.8,0,1.75):p.rod('yellow',(s*.46,2.9,z),(s*.46,3.30,z),.018,6)
    p.rod('yellow',(s*.46,3.30,-3.6),(s*.46,3.30,1.75),.02,6)
    p.box('white',(s*.62,s*1.2) if s>0 else(-1.2,-.62),(.62,1.18),(-.55,1.75),.04);p.box('blue',(s*1.2-.01,s*1.2+.012),(.70,1.10),(-.48,.56),.0);p.box('steel',(s*1.2-.01,s*1.2+.012),(.70,1.10),(.62,1.68),.0)
    for i in range(5):p.box('grey',(s*1.21-.01,s*1.21+.01),(.76+i*.07,.78+i*.07),(.68,1.62),0)
    a=[(s*1.215,.76,.40),(s*1.215,.76,-.38),(s*1.215,1.02,-.38),(s*1.215,1.02,.40)];p.sign('flam',a if s>0 else [a[1],a[0],a[3],a[2]],.004)
    for z0,z1 in((-3.95,-1.35),):p.box('dark',(s*.72,s*1.22) if s>0 else(-1.22,-.72),(1.06,1.12),(z0,z1),.02)
    p.box('dark',(s*.72,s*1.22) if s>0 else(-1.22,-.72),(.62,1.08),(-4.06,-3.98),.01)
# hose reel and ladder at the back
p.rod('dark',(-.55,1.28,-4.36),(.55,1.28,-4.36),.10,12);p.rod('black',(-.42,1.28,-4.36),(.42,1.28,-4.36),.27,18)
for s in(1,-1):p.rod('yellow',(s*.44,1.28,-4.36),(s*.48,1.28,-4.36),.34,18)
p.box('dark',(-1.2,1.2),(.52,.74),(-4.46,-4.32),.03,0);p.box('yellow',(-1.0,1.0),(.54,.72),(-4.475,-4.45),0,0,hazard(-1,1,.54,.72))
for x in(.78,1.1):p.rod('steel',(x,.8,-4.33),(x,2.9,-3.98),.022,6)
for i in range(7):p.rod('steel',(.78,1.0+i*.28,-4.297+i*.047),(1.1,1.0+i*.28,-4.297+i*.047),.018,6)
p.make(R)
for i,(z,st) in enumerate(((3.35,True),(-2.0,False),(-3.32,False))):
    for j,x in enumerate((1.09,-1.09)):wheel(R,i*2+j,x if st else x*.83,.5,z,.5,.28,st,not st)
# ================================================ pushback tug, 5.6 x 2.4 x 1.85
R=empty('VEH_Pushback_Tug',extras=dict(label='pushback tug',length=5.7,width=2.4,wheelR=.5,hook=2.9));p=Part('Tug_Body')
body=[(2.70,.34),(2.76,.62),(2.60,.92),(1.75,1.02),(-2.55,1.06),(-2.74,.92),(-2.70,.34)]
p.prism('white',body,(-1.18,1.18),.06,0,side('low',-2.7,2.7,.34,1.06))
for s in(1,-1):
    for z in(1.62,-1.62):
        arc=[(z+.62*math.cos(t),.44+.60*math.sin(t)) for t in [i*math.pi/10 for i in range(11)]];p.prism('black',arc,(s*1.10,s*1.186) if s>0 else(-1.186,-1.10),0)
    p.box('dark',(s*1.185-.02,s*1.185+.03),(.36,.46),(-.85,.85),.01)
cabp=[(1.25,1.0),(1.02,1.78),(.86,1.86),(-.62,1.86),(-.80,1.78),(-.98,1.0)];p.prism('white',cabp,(-.98,.98),.05,taper=lambda z,y:1-.10*max(0,y-1.0)/.86)
def cx(y):return .98*(1-.10*(y-1)/.86)
p.quad('glass',[(-.86,1.14,1.212),(.86,1.14,1.212),(.80,1.70,1.046),(-.80,1.70,1.046)],1,None,.012);p.quad('glass',[(.86,1.14,-.943),(-.86,1.14,-.943),(-.80,1.70,-.820),(.80,1.70,-.820)],1,None,.012)
for s in(1,-1):
    for z0,z1 in((-.80,.06),(.14,1.02)):
        a=[(s*cx(1.14),1.14,z1),(s*cx(1.14),1.14,z0),(s*cx(1.70),1.70,z0+.06),(s*cx(1.70),1.70,z1-.10)];p.quad('glass',a if s>0 else a[::-1],1,None,.010)
    p.box('black',(s*.985-.015,s*.985+.02),(1.05,1.09),(-.02,.18),.005);p.rod('black',(s*.95,1.5,1.05),(s*1.16,1.52,1.18),.015,6);p.box('black',(s*1.16-.07,s*1.16+.07),(1.38,1.66),(1.15,1.20),.02)
    a=[(s*.62-.30,1.03,2.10),(s*.62+.30,1.03,2.10)]
p.box('teal',(-.90,.90),(1.86,1.89),(-.60,.84),.01);beacon(p,.0,1.89,-.30);p.rod('black',(-.6,1.88,-.4),(-.6,2.35,-.45),.008,5)
for zf,zb,s in((2.74,2.80,1),(-2.74,-2.80,-1)):
    p.box('yellow',(-1.12,1.12),(.40,.62),(min(zf,zb),max(zf,zb)),0,0,hazard(-1.12,1.12,.40,.62));p.box('dark',(-.20,.20),(.40,.64),(min(zf,zb+s*.10),max(zf,zb+s*.10)),.02);p.rod('steel',(0,.36,s*2.86),(0,.72,s*2.86),.045,10)
lights(p,.84,.76,2.70,-2.76);p.box('grey',(-.7,.7),(1.03,1.09),(1.45,2.30),.02)
for i in range(5):p.box('black',(-.6,.6),(1.09,1.10),(1.52+i*.15,1.58+i*.15),0)
p.box('dark',(-.75,.75),(1.06,1.16),(-2.35,-1.25),.03);p.rod('grey',(.62,1.1,-1.15),(.62,1.62,-1.15),.05,10)
p.sign('push',[(.60,1.165,-2.0),(-.60,1.165,-2.0),(-.60,1.165,-1.67),(.60,1.165,-1.67)],.004)
p.make(R);
for i,z in enumerate((1.62,-1.62)):
    for j,x in enumerate((1.05,-1.05)):wheel(R,i*2+j,x,.5,z,.5,.34,i==0)
t=Part('Towbar',(0,0,0));t.rod('yellow',(0,.50,0),(0,.42,2.35),.05,10);t.rod('yellow',(0,.42,2.2),(.26,.40,2.75),.035,8);t.rod('yellow',(0,.42,2.2),(-.26,.40,2.75),.035,8);t.rod('red',(-.30,.40,2.75),(.30,.40,2.75),.045,10);t.rod('dark',(0,.36,0),(0,.62,0),.07,10)
for s in(1,-1):t.rod('rubber',(s*.18,.16,1.2),(s*.26,.16,1.2),.16,14);t.rod('steel',(s*.22,.16,1.2),(0,.44,1.2),.02,6)
t.make(R)
# ================================================ cargo loader, 8.6 x 3.0; the deck goes up 3 m
R=empty('VEH_Cargo_Loader',extras=dict(label='cargo loader',length=8.7,width=3.0,wheelR=.38,lift=3.0,arm=5.6,base=.86));p=Part('Loader_Body')
p.prism('white',[(4.2,.30),(4.28,.50),(4.18,.80),(-4.1,.80),(-4.2,.62),(-4.15,.30)],(-1.42,1.42),.04,0,side('low',-4.2,4.2,.30,.80))
for s in(1,-1):
    for z in(3.05,-2.75):
        arc=[(z+.53*math.cos(t),.36+.50*math.sin(t)) for t in [i*math.pi/10 for i in range(11)]];p.prism('black',[(a,min(b,.72)) for a,b in arc],(s*1.36,s*1.436) if s>0 else(-1.436,-1.36),0)
    p.box('yellow',(s*1.41,s*1.50) if s>0 else(-1.50,-1.41),(.26,.36),(-2.0,2.3),.01);p.box('dark',(s*.86-.05,s*.86+.05),(.78,.87),(-3.1,3.1),.01)
p.box('yellow',(-1.36,1.36),(.36,.60),(4.26,4.31),0,0,hazard(-1.36,1.36,.36,.60));p.box('yellow',(-1.36,1.36),(.36,.60),(-4.24,-4.19),0,0,hazard(-1.36,1.36,.36,.60));lights(p,1.0,.70,4.22,-4.18)
p.make(R)
for n,s in(('A',1),('B',-1)):   # scissor arms, turned by the game
    a=Part('Arm_'+n,(0,.86,0))
    for x in(.74,-.74):a.box('blue' if s>0 else 'teal',(x*1.0-(.05 if s>0 else -.03),x+(.0 if s>0 else .08)),(-.07,.07),(-2.8,2.8),.015)
    a.rod('steel',(-.80,0,-2.74),(.80,0,-2.74),.045,8);a.rod('steel',(-.80,0,2.74),(.80,0,2.74),.045,8);a.rod('steel',(-.82,0,0),(.82,0,0),.05,10);a.make(R)
D=empty('Deck',R);q=Part('Deck_Body')
q.box('grey',(-1.40,1.40),(.95,1.10),(-4.05,4.25),.02);q.box('dark',(-1.18,1.18),(1.10,1.115),(-3.95,4.15),0)
for i in range(27):z=-3.8+i*.3;q.rod('steel',(-1.12,1.12,z),(1.12,1.12,z),.05,7,caps=False)
for s in(1,-1):
    q.box('blue',(s*1.24,s*1.42) if s>0 else(-1.42,-1.24),(1.08,1.22),(-4.05,2.35 if s>0 else 4.25),.02)
    zz=[-3.95,-2.4,-.85,.7,2.25]+([] if s>0 else [4.15])
    for z in zz:q.rod('yellow',(s*1.36,1.2,z),(s*1.36,2.10,z),.022,6)
    for y in(1.65,2.10):q.rod('yellow',(s*1.36,y,zz[0]),(s*1.36,y,zz[-1]),.022,6)
    a=[(s*1.425,1.10,1.1),(s*1.425,1.10,.5),(s*1.425,1.20,.5),(s*1.425,1.20,1.1)]
# the operator's cabin stands beside the front of the deck
q.prism('white',[(4.20,1.10),(4.24,1.95),(4.02,2.98),(2.66,2.98),(2.55,1.10)],(.62,1.46),.05);q.box('blue',(.61,1.47),(1.10,1.55),(2.52,4.24),.03);q.box('teal',(.605,1.475),(1.55,1.62),(2.53,4.25),.01)
q.quad('glass',[(.70,2.0,4.230),(1.38,2.0,4.230),(1.38,2.82,4.054),(.70,2.82,4.054)],1,None,.014)
for x,o in((1.46,1),(.62,-1)):
    a=[(x,1.72,4.05),(x,1.72,2.74),(x,2.82,2.80),(x,2.82,3.92)];q.quad('glass',a if o>0 else a[::-1],1,None,.008)
q.quad('glass',[(1.38,1.78,2.588),(.70,1.78,2.588),(.70,2.82,2.650),(1.38,2.82,2.650)],1,None,.012);beacon(q,1.04,2.98,3.35)
# one air cargo container, tied down
q.prism('alu',[(-3.4,1.18),(-1.25,1.18),(-1.25,2.78),(-3.4,2.78)],(-1.10,1.10),.04)
for z in(-3.36,-2.85,-2.33,-1.80,-1.29):
    for s in(1,-1):q.box('steel',(s*1.10-.02,s*1.10+.03),(1.2,2.76),(z-.03,z+.03),.005)
for s in(1,-1):a=[(s*1.105,1.75,-1.95),(s*1.105,1.75,-2.75),(s*1.105,2.05,-2.75),(s*1.105,2.05,-1.95)];q.box('blue',(s*1.10-.01,s*1.10+.012),(1.62,2.20),(-3.30,-1.35),0);q.sign('cargo',a if s>0 else [a[1],a[0],a[3],a[2]],.036)
q.box('blue',(-1.06,1.06),(1.3,2.66),(-1.255,-1.225),.01);q.rod('steel',(0,1.3,-1.21),(0,2.66,-1.21),.02,6)
q.make(D)
for i,z in enumerate((3.05,-2.75)):
    for j,x in enumerate((1.31,-1.31)):wheel(R,i*2+j,x,.38,z,.38,.30,i==0)
print('tris',{o.name:sum(len(p.vertices)-2 for p in o.data.polygons) for o in bpy.data.objects if o.type=='MESH'})
bpy.ops.export_scene.gltf(filepath=os.path.abspath('raw.glb'),export_format='GLB',export_extras=True,export_yup=True,export_apply=False,export_animations=False,export_image_format='AUTO')
