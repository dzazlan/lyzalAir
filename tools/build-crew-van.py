import json,struct,io,numpy as np,cv2,math,random
from PIL import Image,ImageDraw,ImageFont
b=open('source/Hiace.glb','rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);B=b[20+n+8:]
CT={5126:np.float32,5123:np.uint16,5125:np.uint32,5121:np.uint8};NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
def acc(i):
    a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];c=NC[a['type']];d=CT[a['componentType']];o=v.get('byteOffset',0)+a.get('byteOffset',0);assert 'byteStride' not in v or v['byteStride']==c*np.dtype(d).itemsize
    return np.frombuffer(B,d,a['count']*c,o).reshape(-1,c)
IMG={}
for im_ in j['images']:
    v=j['bufferViews'][im_['bufferView']];IMG[im_['name']]=B[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]
def pic(n):return Image.open(io.BytesIO(IMG[n]))
P=[]
for m in j['meshes']:
    for p in m['primitives']:
        A=p['attributes'];P.append((m['name'].split('.')[1].split('_',1)[-1] if '.' in m['name'] else '',p['material'],acc(A['POSITION']).astype(float),acc(A['NORMAL']).astype(float),acc(A['TEXCOORD_0']).astype(float),acc(p['indices']).reshape(-1,3).astype(int)))
paint=[P[4],P[6],P[10]]            # painted bumpers, painted grill, body
def join(L):
    o=0;a=[[],[],[],[]]
    for q in L:
        for k in range(3):a[k].append(q[2+k])
        a[3].append(q[5]+o);o+=len(q[2])
    return [np.vstack(x) for x in a]
V,N,U,F=join(paint);tri=V[F];cen=tri.mean(1);fn=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]);ar=np.linalg.norm(fn,axis=1);fn/=np.maximum(ar,1e-12)[:,None];vn=N[F].mean(1);fn*=np.sign((fn*vn).sum(1)+1e-9)[:,None]
x0,x1,y0,y1,z0,z1=V[:,0].min(),V[:,0].max(),V[:,1].min(),V[:,1].max(),V[:,2].min(),V[:,2].max();print(x0,x1,y0,y1,z0,z1)
# what is outside: nothing of the body in front of it as seen from that side
everything=np.vstack([q[2][q[5]] for q in P])
def outer(ax,s):
    o=[(ax+1)%3,(ax+2)%3];A=everything[:,:,o];D=everything[:,:,ax]*s;r=np.zeros(len(F),bool)
    a,b_,c=A[:,0],A[:,1],A[:,2];det=(b_[:,0]-a[:,0])*(c[:,1]-a[:,1])-(c[:,0]-a[:,0])*(b_[:,1]-a[:,1]);ok=np.abs(det)>1e-10
    for t in np.where(fn[:,ax]*s>.05)[0]:
        p=cen[t,o];w1=((p[0]-a[:,0])*(c[:,1]-a[:,1])-(c[:,0]-a[:,0])*(p[1]-a[:,1]))/np.where(ok,det,1);w2=((b_[:,0]-a[:,0])*(p[1]-a[:,1])-(p[0]-a[:,0])*(b_[:,1]-a[:,1]))/np.where(ok,det,1)
        h=ok&(w1>0)&(w2>0)&(w1+w2<1);d=D[:,0]*(1-w1-w2)+D[:,1]*w1+D[:,2]*w2;r[t]=not np.any(h&(d>cen[t,ax]*s+.02))
    return r
S=270;W=1024;side=int((y1-y0)*S)+4;topH=int((z1-z0)*S)+4;H=1536
reg=np.full(len(F),-1)
dirs=[(2,-1),(2,1),(1,1),(0,1),(0,-1)]   # left, right, top, front, back
best=np.zeros(len(F))
for k,(ax,s) in enumerate(dirs):
    o=outer(ax,s);v=fn[:,ax]*s*(1.25 if k<2 else 1);g=o&(v>best);reg[g]=k;best[g]=v[g]
print('faces',[int((reg==k).sum()) for k in range(-1,5)],'side px',side,'top',topH)
def proj(k,p):
    x,y,z=p[...,0],p[...,1],p[...,2]
    if k==0:u,v=(x1-x)*S+6,(y1-y)*S+2
    if k==1:u,v=(x-x0)*S+6,side+(y1-y)*S+2
    if k==2:u,v=(x1-x)*S+6,2*side+(z-z0)*S+2
    if k==3:u,v=(z1-z)*S+6,2*side+topH+(y1-y)*S+2          # seen from the front: its left is on our right
    if k==4:u,v=(z-z0)*S+520,2*side+topH+(y1-y)*S+2
    return np.stack([u,v],-1)
# ---------- the livery, twice as fine
Q=2;im=Image.new('RGB',(W*Q,H*Q),(246,247,248));d=ImageDraw.Draw(im);BL=(10,74,163);NV=(8,40,100);TE=(64,190,186);T2=(24,140,178);SK=(125,195,240);PK=(214,20,86);LB=(38,130,214)
fnt=lambda s:ImageFont.truetype('/home/claude/dzazlan/lyzalair/classic/fonts/Pacifico.ttf',int(s*Q))
try:sans=lambda s:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',int(s*Q));sans(10)
except OSError:sans=lambda s:ImageFont.load_default(int(s*Q))
rnd=random.Random(4)
def wave(ox,oy,w,h,flip):   # blue sea at the back, its slanted front in teal, foam on top
    X=lambda u:(ox+(w-u if flip else u))*Q;Y=lambda v:(oy+v)*Q
    fx=lambda a:w*.555+a;sl=.38*h*.75;st=fx(20)+sl;cr=lambda t:h*(.62-.40*math.sin(min(1,t*1.12)*1.57));L_=w-st
    for a,c in((-34,(170,200,222)),(-24,TE),(-8,T2),(6,LB)):d.polygon([(X(fx(a)),Y(h)),(X(fx(a)+sl),Y(h*.62)),(X(w+4),Y(h*.62)),(X(w+4),Y(h))],fill=c)
    d.polygon([(X(fx(20)),Y(h))]+[(X(st+t*L_),Y(cr(t))) for t in np.linspace(0,1,40)]+[(X(w+4),Y(cr(1))),(X(w+4),Y(h))],fill=BL)
    for i in range(330):
        t=rnd.random();u=st-22+t*(L_+22);v=cr(max(0,(u-st)/L_))+rnd.gauss(0,5);r=rnd.uniform(1.5,8*(.5+t*.5));c=rnd.choice([(255,255,255)]*3+[SK,(200,228,248)]);d.ellipse([X(u)-r*Q,Y(v)-r*Q,X(u)+r*Q,Y(v)+r*Q],fill=c)
    for i in range(60):
        t=rnd.random();u=st+t*(L_-20);v=cr(t)-rnd.uniform(8,40);r=rnd.uniform(1,3.2);d.ellipse([X(u)-r*Q,Y(v)-r*Q,X(u)+r*Q,Y(v)+r*Q],fill=LB)
for k,flip in((0,False),(1,True)):
    oy=k*side;wave(6,oy,W-12,side,flip)
    t='Lyzal Air';f=fnt(64);tw=d.textlength(t,font=f)/Q;cx=(W*.41 if not flip else W*.59);d.text(((cx-tw/2)*Q,(oy+side*.50)*Q),t,font=f,fill=PK)
    t='GROUND CREW';f=sans(17);tw=d.textlength(t,font=f)/Q;d.text(((cx-tw/2)*Q,(oy+side*.80)*Q),t,font=f,fill=BL)
oy=2*side;d.polygon([((W*.66)*Q,oy*Q),((W*.60)*Q,(oy+topH)*Q),(W*Q,(oy+topH)*Q),(W*Q,oy*Q)],fill=BL)
for a,c in((0,(170,200,222)),(10,TE),(24,T2),(38,LB)):d.polygon([((W*.66-44+a)*Q,oy*Q),((W*.60-44+a)*Q,(oy+topH)*Q),((W*.60-22+a)*Q,(oy+topH)*Q),((W*.66-22+a)*Q,oy*Q)],fill=c)
for i in range(2):   # yellow marks on the roof, as vehicles on an apron have
    d.rectangle([(90+i*430)*Q,(oy+topH*.40)*Q,(104+i*430)*Q,(oy+topH*.60)*Q],fill=(250,190,20))
oy=2*side+topH;f=fnt(30);tw=d.textlength('Lyzal Air',font=f)/Q
d.rectangle([512*Q,oy*Q,W*Q,(oy+side)*Q],fill=BL);d.text(((520+topH/2-tw/2)*Q,(oy+side*.60)*Q),'Lyzal Air',font=f,fill=(255,255,255))
liv=np.asarray(im.resize((W,H),Image.LANCZOS)).astype(np.float32)/255
# ---------- shading, gaps and handles of the original skin, moved to the new layout; its badges are painted over
src=np.asarray(pic('body').convert('RGB')).astype(np.float32)/255;sh=src.shape[0]
src[int(.555*sh):int(.65*sh),int(.69*sh):int(.80*sh)]=src[int(.60*sh),int(.66*sh)]
base=np.ones((H,W,3),np.float32)*.8;have=np.zeros((H,W),np.uint8);nuv=np.zeros((len(F),3,2))
depth=np.array([cen[t,dirs[reg[t]][0]]*dirs[reg[t]][1] if reg[t]>=0 else -9 for t in range(len(F))])
for t in np.argsort(depth):
    k=reg[t]
    if k<0:continue
    dst=proj(k,tri[t]).astype(np.float32);nuv[t]=dst;s=((U[F[t]]-np.floor(U[F[t]].min(0)))*[sh,sh]).astype(np.float32);a,c=np.floor(dst.min(0)).astype(int)-2,np.ceil(dst.max(0)).astype(int)+3;a=np.maximum(a,0);c=np.minimum(c,[W,H]);w,h=c-a
    if w<1 or h<1:continue
    M=cv2.getAffineTransform(s,dst-a.astype(np.float32));pat=cv2.warpAffine(src,M,(int(w),int(h)),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE);mk=np.zeros((h,w),np.uint8);cv2.fillConvexPoly(mk,np.round((dst-a)*16).astype(np.int32),255,cv2.LINE_AA,4);mk=cv2.dilate(mk,np.ones((3,3),np.uint8));g=mk>0
    base[a[1]:c[1],a[0]:c[0]][g]=pat[g];have[a[1]:c[1],a[0]:c[0]][g]=1
lum=base.mean(2,keepdims=True)/.80;sat=(base.max(2)-base.min(2))[...,None];col=np.clip(liv*np.clip(lum,0,1.12),0,1);dark=(lum<.45);col=np.where(dark,base,col)
Image.fromarray((np.clip(col,0,1)*255).astype(np.uint8)).save('/tmp/van.png')
sh8=np.where(dark,np.clip(base.mean(2,keepdims=True),0,1)*.9,np.clip(lum,0,1.12)/1.12)[...,0]
Image.fromarray((np.clip(sh8,0,1)*255).astype(np.uint8)).resize((768,1152),Image.LANCZOS).save('van-shade.webp',quality=82)
both=np.vstack([liv[0:side],liv[side:2*side]]);Image.fromarray((np.clip(both[:,6:int((x1-x0)*S)+6],0,1)*255).astype(np.uint8)).resize((1024,512),Image.LANCZOS).save('van-side.webp',quality=88)
b2=io.BytesIO();Image.fromarray((np.clip(col,0,1)*255).astype(np.uint8)).save(b2,'JPEG',quality=86,subsampling=0);print('livery kB',len(b2.getvalue())//1024)
# ---------- write: nose +z, one metre is one metre, wheels as separate parts
K=4.695/(x1-x0);R=lambda p:np.stack([-p[:,2]*K if False else p[:,2]*-K,p[:,1]*K,p[:,0]*K],-1);RN=lambda p:np.stack([-p[:,2],p[:,1],p[:,0]],-1)
out={'asset':{'version':'2.0','generator':'Lyzal Air vehicle build'},'scene':0,'scenes':[{'nodes':[0]}],'nodes':[],'meshes':[],'accessors':[],'bufferViews':[],'buffers':[{}],'materials':[],'textures':[],'images':[],'samplers':[{'magFilter':9729,'minFilter':9987,'wrapS':10497,'wrapT':10497}]};blob=bytearray()
def view(by,target=None):
    while len(blob)%4:blob.append(0)
    out['bufferViews'].append({'buffer':0,'byteOffset':len(blob),'byteLength':len(by),**({'target':target} if target else {})});blob.extend(by);return len(out['bufferViews'])-1
def ac(a,t,target,mm=False):
    ct={'float32':5126,'uint16':5123,'uint32':5125}[a.dtype.name];e={'bufferView':view(a.tobytes(),target),'componentType':ct,'count':len(a),'type':t}
    if mm:e['min'],e['max']=a.min(0).tolist(),a.max(0).tolist()
    out['accessors'].append(e);return len(out['accessors'])-1
def tex(by,mime):out['images'].append({'bufferView':view(by),'mimeType':mime});out['textures'].append({'sampler':0,'source':len(out['images'])-1});return len(out['textures'])-1
def png(f,size=None):
    i=pic(f.split('_')[0]);i=i.convert('RGBA' if 'A' in i.mode else 'RGB')
    if size:i=i.resize((size,size),Image.LANCZOS)
    o=io.BytesIO()
    if i.mode=='RGB' or f in('wheel_1.png','lights_7.png','body_2.png'):i.convert('RGB').save(o,'JPEG',quality=85);return tex(o.getvalue(),'image/jpeg')
    i.save(o,'PNG',optimize=True);return tex(o.getvalue(),'image/png')
def mat(name,**k):
    pb={'metallicFactor':k.get('metal',0),'roughnessFactor':k.get('rough',.6)}
    if 't' in k:pb['baseColorTexture']={'index':k['t']}
    if 'c' in k:pb['baseColorFactor']=k['c']
    m={'name':name,'pbrMetallicRoughness':pb,'doubleSided':True}
    if k.get('blend'):m['alphaMode']='BLEND'
    out['materials'].append(m);return len(out['materials'])-1
def prim(v,nn,uv,f,m):
    key=np.round(np.hstack([v,nn,uv]),5);_,i,inv=np.unique(key,axis=0,return_index=True,return_inverse=True);inv=inv.ravel();f=inv[f];v,nn,uv=v[i],nn[i],uv[i];nn=nn/np.maximum(np.linalg.norm(nn,axis=1),1e-6)[:,None]
    return {'attributes':{'POSITION':ac(v.astype(np.float32),'VEC3',34962,True),'NORMAL':ac(nn.astype(np.float32),'VEC3',34962),'TEXCOORD_0':ac(uv.astype(np.float32),'VEC2',34962)},'indices':ac(f.astype(np.uint16).ravel(),'SCALAR',34963),'material':m}
Mliv=mat('Van_Livery',t=tex(b2.getvalue(),'image/jpeg'),rough=.32);Mold=mat('Van_Inside',t=png('body_2.png'),rough=.7);Mbl=mat('Van_Black',c=[.018,.018,.02,1],rough=.7);Mli=mat('Van_Lights',t=png('lights_7.png'),rough=.25);Mgl=mat('windows',c=[.03,.05,.06,.72],rough=.06,blend=1);Mch=mat('Van_Mirror',c=[.6,.62,.64,1],rough=.15,metal=.8);Mwh=mat('Van_Wheel',t=png('wheel_1.png'),rough=.7)
g=reg>=0;vo=tri[g].reshape(-1,3);no=N[F[g]].reshape(-1,3);uo=(nuv[g].reshape(-1,2))/[W,H];body=[prim(R(vo),RN(no),uo,np.arange(len(vo)).reshape(-1,3),Mliv)]
inn=F[~g];body.append(prim(R(V[inn].reshape(-1,3)),RN(N[inn].reshape(-1,3)),U[inn].reshape(-1,2),np.arange(inn.size).reshape(-1,3),Mold))
def add(ids,m):q=join([P[i] for i in ids]);body.append(prim(R(q[0]),RN(q[1]),q[2],q[3],m))
add([11],Mbl);add([12,13] if P[13][1]==6 else [13],Mli) if False else None
for i,q in enumerate(P):
    if i in(4,6,10,5,7,8) or q[1]==0:continue
    m={2:Mbl,5:Mold,6:Mli,7:Mgl,8:Mch,10:Mgl}.get(q[1])
    if m is None or i==11:continue          # number plates and maker's badges stay away
    if q[1]==5:   # 'parts' uses the skin picture? it is index 9 of the textures
        pass
    body.append(prim(R(q[2]),RN(q[3]),q[4],q[5],m))
# a beacon on the roof
def box(cx,cy,cz,a,h,l,m):
    v=[];nn=[];f=[]
    for ax in range(3):
        for s in(-1,1):
            e=[(ax+1)%3,(ax+2)%3];o=len(v)
            for p,q in((-1,-1),(1,-1),(1,1),(-1,1)):
                w=[0,0,0];w[ax]=s;w[e[0]]=p;w[e[1]]=q;v.append([cx+w[0]*a/2,cy+w[1]*h/2,cz+w[2]*l/2]);z=[0,0,0];z[ax]=s;nn.append(z)
            f+=[[o,o+1,o+2],[o,o+2,o+3]] if s>0 else [[o,o+2,o+1],[o,o+3,o+2]]
    return prim(np.array(v,float),np.array(nn,float),np.zeros((len(v),2)),np.array(f),m)
yt=y1*K;Mbe=mat('Van_Beacon',c=[1,.42,.02,1],rough=.3);out['materials'][Mbe]['emissiveFactor']=[.6,.2,0]
body+= [box(0,yt+.02,.95,.62,.05,.22,Mbl),box(0,yt+.10,.95,.54,.11,.17,Mbe)]
out['meshes'].append({'name':'Van_Body','primitives':body})
root={'name':'VEH_Crew_Van','children':[],'extras':{'label':'crew van','length':4.7,'width':1.78,'wheelR':.33}};out['nodes'].append(root);out['nodes'].append({'name':'Van_Body','mesh':0});root['children'].append(1)
for i in range(4):
    v=R(P[i][2]);c=(v.min(0)+v.max(0))/2;out['meshes'].append({'name':'Wheel','primitives':[prim(v-c,RN(P[i][3]),P[i][4],P[i][5],Mwh)]});mi=len(out['meshes'])-1;print('wheel',c.round(2),'r',((v.max(0)-v.min(0))/2).round(2))
    if c[2]>0:out['nodes'].append({'name':f'Steer_{i}','translation':c.tolist(),'children':[len(out['nodes'])+1]});root['children'].append(len(out['nodes'])-1);out['nodes'].append({'name':f'Wheel_{i}','mesh':mi})
    else:out['nodes'].append({'name':f'Wheel_{i}','mesh':mi,'translation':c.tolist()});root['children'].append(len(out['nodes'])-1)
while len(blob)%4:blob.append(0)
out['buffers'][0]['byteLength']=len(blob);J=json.dumps(out,separators=(',',':')).encode();J+=b' '*(-len(J)%4)
open('CrewVan.glb','wb').write(struct.pack('<4sII',b'glTF',2,28+len(J)+len(blob))+struct.pack('<I4s',len(J),b'JSON')+J+struct.pack('<I4s',len(blob),b'BIN\0')+blob);print('glb kB',(28+len(J)+len(blob))//1024,'scale',K,'height',yt)
print([(i,q[1],len(q[5])) for i,q in enumerate(P)])
