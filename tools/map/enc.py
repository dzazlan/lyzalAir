# all of the Maldives as one file per 41 km square: the overview (80 m a dot), the guide tiles (10 m a dot), and what people built there
import numpy as np, io, json, os, struct, math, sys, shutil, collections
from multiprocessing import Pool
from PIL import Image
from scipy import ndimage as nd
sys.path.insert(0,'/home/claude/trial/male')
R='/home/claude/dzazlan/lyzalair/';OUT='/home/claude/trial/lyzalAir/own/data/mv/'
I0,I1,J0,J1=-12,4,-36,56;K=128                      # 10.24 km tiles; 128 dots of 80 m each
H=sorted(f[:-4] for f in os.listdir('fine'));u=lambda a:np.clip(np.round(a),0,255).astype(np.uint8);half=lambda a:a.reshape(a.shape[0]//2,2,a.shape[1]//2,2).mean((1,3))
def load(k):z=np.load(f'fine/{k}.npz');return z['sd'].astype(np.float32),z['dep'].astype(np.float32),z['pl'].astype(np.float32),z['e'].astype(np.float32),z['st'].astype(np.float32)
def coarse(k):
    m=lambda a:a.reshape(128,8,128,8).mean((1,3));return k,[m(a) for a in load(k)]
def sheets(k):
    i,j=map(int,k.split('_'));sd,dep,pl,e,st=load(k);out={}
    for b in(0,1):
        for a in(0,1):
            S=np.s_[b*512:(b+1)*512,a*512:(a+1)*512]
            if not((e[S]>-195).any() or (dep[S]<30).any()):continue
            g=np.vstack([u(sd[S]/.8+128),u(np.sqrt(np.clip(dep[S],0,40)/40)*255),u(pl[S]),np.hstack([u(half(e[S])/2+100),u(half(st[S]))])]);r=io.BytesIO();Image.fromarray(g).convert('RGB').save(r,'webp',quality=76,method=6);out[f'{i*2+a}_{j*2+b}']=r.getvalue()
    return out
if __name__=='__main__':
    shutil.rmtree(OUT,ignore_errors=True);os.makedirs(OUT);W,HH=(I1-I0)*K,(J1-J0)*K
    C=[np.full((HH,W),v,np.float32) for v in(-102.,40.,0.,-400.,0.)]
    with Pool(2) as p:
        for k,a in p.imap_unordered(coarse,H,8):
            i,j=map(int,k.split('_'))
            for q,s in zip(C,a):q[(j-J0)*K:(j-J0+1)*K,(i-I0)*K:(i-I0+1)*K]=s
        sd,dep,pl,e,st=C
        low=nd.maximum_filter(e,3)>-60;P=110;pad=np.pad(low,P);r=56;d1=nd.distance_transform_edt(~pad)<=r;hull=nd.binary_fill_holes(nd.distance_transform_edt(d1)>r)[P:-P,P:-P];n=(-12-J0)*K;d2=nd.distance_transform_edt(~pad[:n+2*P])<=88;h2=nd.binary_fill_holes(nd.distance_transform_edt(d2)>88)[P:P+n,P:-P];hull[:n]|=h2
        # an island on its own in the ocean has no lagoon round it: ground that is only reef is no ring
        ins=(nd.distance_transform_edt(hull)-nd.distance_transform_edt(~hull))*80;ins=nd.gaussian_filter(ins.astype(np.float32),2);print('ring km2',hull.sum()*.0064)
        T={}
        for o in p.imap_unordered(sheets,H,4):T.update(o)
    planes=[u(sd/.8+128),u(np.sqrt(np.clip(dep,0,40)/40)*255),u(pl),u(e/2+100),u(ins/40+128),u(st)]
    np.savez('coarse.npz',sd=sd,dep=dep,pl=pl,e=e,ins=ins);import vec;V=vec.make(sd=None)
    regs=set();[regs.add((int(k.split('_')[0])//8,int(k.split('_')[1])//8)) for k in T]
    for k in V:i,j=map(int,k.split('_'));regs.add((i//4,j//4))
    names=[];tot=0
    for a,b in sorted(regs):
        z0,x0=(b*4-J0)*K,(a*4-I0)*K;pic=[]
        for q,v in zip(planes,(0,255,0,0,0,0)):
            t=np.full((512,512),v,np.uint8);ys=slice(max(0,z0),min(HH,z0+512));xs=slice(max(0,x0),min(W,x0+512));t[ys.start-z0:ys.stop-z0,xs.start-x0:xs.stop-x0]=q[ys,xs];pic.append(t)
        r=io.BytesIO();Image.fromarray(np.vstack(pic)).convert('RGB').save(r,'webp',quality=86,method=6);blobs=[r.getvalue()];head={'over':[0,len(blobs[0])],'t':{},'v':{}};at=len(blobs[0])
        for q,d,w in(('t',T,8),('v',V,4)):
            for k in sorted(d):
                i,j=map(int,k.split('_'))
                if (i//w,j//w)==(a,b):head[q][k]=[at,len(d[k])];blobs.append(d[k]);at+=len(d[k])
        h=json.dumps(head,separators=(',',':')).encode();open(f'{OUT}{a}_{b}.bin','wb').write(struct.pack('<I',len(h))+h+b''.join(blobs));tot+=at+len(h);names.append(f'{a}_{b}')
    json.dump({'tile':5120,'mpp':10,'n':512,'region':40960,'regions':names},open(OUT+'index.json','w'),separators=(',',':'))
    # the whole country as one small picture, for the map screen: 320 m a dot
    m=lambda a:a.reshape(HH//4,4,W//4,4).mean((1,3));mx=lambda a:nd.maximum_filter(a,3)[1::4,1::4];S,D,PL,E=nd.maximum_filter(sd,2)[::4,::4],m(dep),mx(pl),mx(e);t=np.clip((np.sqrt(np.clip(D,0,40)/40)*255)/110,0,1)[...,None]
    c=np.where((E>-20)[...,None],np.array([150,226,214])*(1-t)+np.array([40,150,170])*t,np.array([12,62,92]));c=np.where((S>4)[...,None],np.where((PL>90)[...,None],np.array([74,122,66]),np.array([238,226,190])),c)
    Image.fromarray(u(c)).save(OUT+'whole.webp',quality=82,method=6);json.dump
    print(len(names),'regions',len(T),'tiles',tot,'bytes',c.shape,os.path.getsize(OUT+'whole.webp'))
