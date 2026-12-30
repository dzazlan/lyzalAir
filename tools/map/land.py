# Male, Vilimale's side, Hulhule with Velana and Hulhumale at 5 m: heights, colours, streets and paving, houses, trees, rocks.
# Outlines come from OpenStreetMap's Maldives extract, as the game already carries it (data/velana.json, .bin); heights of houses, colours, plants and rocks are our own.
import json,struct,numpy as np,math
from PIL import Image,ImageDraw
from scipy import ndimage as nd
from plot import blds,v
O='/home/claude/trial/lyzalAir/own/data/male/';X0,Z0,NX,NZ,M=-3400,-4100,1120,1400,5
R=np.random.default_rng(7);S=2.5;W,H=int(NX*M/S),int(NZ*M/S)      # working grid 2.5 m
def ras(polys,s=S,w=W,h=H,holes=True):
    k=2;im=Image.new('L',(w*k,h*k));d=ImageDraw.Draw(im)
    for p in polys:
        for i,r in enumerate(p):
            if len(r)>=3:d.polygon([((x-X0)/s*k,(z-Z0)/s*k) for x,z in r],fill=0 if (i and holes) else 1)
    a=np.array(im,np.float32);return a.reshape(h,k,w,k).mean((1,3))
def lines(L,wid,s=S,w=W,h=H):
    im=Image.new('L',(w*2,h*2));d=ImageDraw.Draw(im)
    for r in L:d.line([((x-X0)/s*2,(z-Z0)/s*2) for x,z in r],fill=1,width=max(1,round(wid/s*2)),joint='curve')
    return np.array(im,np.float32).reshape(h,2,w,2).mean((1,3))
pr=lambda a,q=1:[(a[i]/q,a[i+1]/q) for i in range(0,len(a),2)]
P={};N={}
for s in v['surf']:P.setdefault(s['k'],[]).extend([[pr(r,10) for r in p] for p in s['p']])
for s in v['csurf']:N.setdefault((s['n'],s['k']),[]).extend([[pr(r,10) for r in p] for p in s['p']])
C={k:pr(a) for k,a in v['coast'].items()}
sdf=lambda m,s=S:(nd.distance_transform_edt(m>.5)-nd.distance_transform_edt(m<=.5))*s+(m-.5)*s*.0
land=ras([[C['male']],[C['hulh']]]);pond=ras([[p] for q in v['lm'] if 0 for p in []]) if 0 else 0*land
big=[max(p,key=lambda r:abs(sum(r[i][0]*r[i-1][1]-r[i-1][0]*r[i][1] for i in range(len(r))))) for p in P[17]+P[5]+P[4]+P[3]]
land=np.maximum(land,ras([[r] for r in big]));land=np.maximum(land,ras([[r[0]] for r in N.get(('male',4),[])]))
B=[b for b in blds()]
bm=ras([[p] for n,p,h,l,s in B]);bl=(bm>.5);L=nd.binary_opening(land>.5,iterations=2);lb,n=nd.label(L);L=np.isin(lb,1+np.flatnonzero(np.bincount(lb.ravel())[1:]>400))
sd=sdf(L.astype(np.float32))
print('land km2',L.sum()*S*S/1e6)
if __name__=='__main__':
    im=np.zeros((H,W,3),np.uint8);im[L]=(180,170,140);im[bl]=(230,120,90);Image.fromarray(im).resize((W//2,H//2)).save('/tmp/land.png')
