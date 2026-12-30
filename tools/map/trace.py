# Traces the whole Maldives from the reference map, tile by tile: shapes, depth, plants, dark patches, reef edges. Same steps as the kite game's tools/trace.py. Colours are not taken over.
import numpy as np, os, sys, io
from multiprocessing import Pool
from PIL import Image
from scipy import ndimage as nd
from functools import lru_cache
M=192;H=sorted(f[:-5] for f in os.listdir('t'))
@lru_cache(10)
def raw(i,j):
    f=f't/{i}_{j}.webp'
    if not os.path.exists(f):return None
    a=Image.open(f);g=np.array(a.convert('L'));c=np.array(a.convert('RGB'))[:1024].astype(np.float32)
    return (g[1024:2048].astype(np.float32)-128)*.8,(g[2048:3072]/255.).astype(np.float32)**2*40,g[3072:],c[...,1]*.6+c[...,2]*.4
def full(i,j):
    n=1024+2*M;o=[np.full((n,n),v,np.float32) for v in(-102.,40.,0.,0.)]
    for dj in(-1,0,1):
        for di in(-1,0,1):
            r=raw(i+di,j+dj)
            if r is None:continue
            def rng(d):return (slice(0,M),slice(1024-M,1024)) if d<0 else (slice(M,M+1024),slice(0,1024)) if d==0 else (slice(M+1024,n),slice(0,M))
            (dy,sy),(dx,sx)=rng(dj),rng(di)
            for q,s in zip(o,r):q[dy,dx]=s[sy,sx]
    return o
def one(k):
    i,j=map(int,k.split('_'));sd,dep,veg,lum=full(i,j);land=sd>0;wl,wn=nd.label(~land);c=np.bincount(wl.ravel());c[0]=0
    edge=set(np.concatenate([wl[0],wl[-1],wl[:,0],wl[:,-1]]));still=~land&~np.isin(wl,list(edge))
    # a closed water of over 1 km2 is a lagoon of the reef, not a pond
    still&=(c<10000)[wl]
    sh=land|(dep<5.0);sh=nd.binary_closing(np.pad(sh,20),iterations=4)[20:-20,20:-20];rl,rn=nd.label(sh);ra=np.bincount(rl.ravel());ra[0]=0;sh=(ra>150)[rl];hl,hn=nd.label(~sh);ha=np.bincount(hl.ravel());ha[0]=1<<30;sh|=(ha<10000)[hl]
    e=(nd.distance_transform_edt(sh)-nd.distance_transform_edt(~sh))*10 if sh.any() and not sh.all() else np.full_like(sd,900 if sh.all() else -900)
    e=nd.gaussian_filter(e.astype(np.float32),2.5)
    q=(dep<6)&~land&(e>60);dark=np.zeros_like(sd)
    if q.any():
        b=np.clip((dep*8).astype(int),0,50);med=np.array([np.median(lum[q&(b==x)]) if (q&(b==x)).sum()>50 else 150 for x in range(51)]);rel=lum/med[b]
        loc=nd.gaussian_filter(np.where(q,rel,0),25)/np.maximum(nd.gaussian_filter(q.astype(np.float32),25),.05);dark=np.clip((np.minimum(1,loc)-rel-.10)/.28,0,1)*q*(sd<-15);dl,dn=nd.label(dark>.15);da=np.bincount(dl.ravel());da[0]=0;dark=nd.gaussian_filter((dark*(da>12)[dl]).astype(np.float32),.6)*np.clip((e-90)/60,0,1)
    st=nd.gaussian_filter(nd.binary_dilation(still,iterations=3).astype(np.float32),1);S=np.s_[M:-M,M:-M];pl=np.where(land,veg,np.clip(dark*255,0,255))[S]
    np.savez_compressed(f'fine/{k}.npz',sd=sd[S].astype(np.float16),dep=dep[S].astype(np.float16),pl=pl.astype(np.uint8),e=np.clip(e[S],-400,900).astype(np.int16),st=np.round(st[S]*255).astype(np.uint8));return k
if __name__=='__main__':
    todo=[k for k in H if not os.path.exists(f'fine/{k}.npz')]
    with Pool(2) as p:
        for n,k in enumerate(p.imap_unordered(one,todo,4)):
            if n%60==0:print(n,k,flush=True)
