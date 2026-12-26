"""The seaplane of the game: the Kandu seaplane by apo (used with permission), its fin, floats and struts brought to the shape of the real DHC-6 (kandu_airframe.refine).
Writes classic/models/seaplane.bin and seaplane.json in the layout of assets/plane/plane.bin: 1 near, 2 and 3 for the docks and far away, 9 the cockpit.
Usage: python3 build-seaplane.py"""
import json,os,numpy as np
from kandu_airframe import D,real,packed,rudder
HERE=os.path.dirname(os.path.abspath(__file__));OUT=os.path.join(HERE,'..','classic','models','seaplane')
B=packed('assets/plane/plane.bin');blob=bytearray();mesh=[];S=D['scale']
def put(b):
    while len(blob)%4:blob.append(0)
    o=len(blob);blob.extend(b);return o
SAME={'rtab':'rud','etab':'elev'}                                   # the trim tabs move with their surface
def part(lod,mat,Q):
    nv=0;V=[];T=[]
    for q in Q:
        p=q['p']*[-1,1,-1];n=q['n']*[-1,1,-1];n=n/(np.linalg.norm(n,axis=1)[:,None]+1e-9);r=np.zeros((len(p),24),np.uint8)
        r[:,:6]=np.round(p/S*32767).astype('<i2').view(np.uint8).reshape(-1,6);r[:,8:11]=np.round(n*127).astype('i1').view(np.uint8)
        r[:,12:16]=np.round(np.clip(q['uv'],0,1)*65535).astype('<u2').view(np.uint8).reshape(-1,4);r[:,16:19]=np.clip(q['c'],0,255);r[:,19]=D['bones'].index(SAME.get(q['bone'],q['bone']))
        V.append(r);T.append(q['t']+nv);nv+=len(p)
    V=np.concatenate(V);T=np.concatenate(T);wide=nv>65535
    mesh.append(dict(lod=lod,mat=mat,v=put(V.tobytes()),nv=nv,i=put(T.astype('<u4' if wide else '<u2').tobytes()),ni=T.size,wide=wide));print(lod,mat,nv,len(T))
near,det=real(0),real(1)
for m in('skA','skB'):part(1,m,[q for q in near if q['mat']==m])
for m in('det','gls'):part(1,m,[q for q in det if q['mat']==m])
for l in(2,3):
    Q=real(l)
    for m in('skA','skB'):part(l,m,[q for q in Q if q['mat']==m])
c=dict(next(m for m in D['mesh'] if m['lod']==9));w=4 if c['wide'] else 2
# the instrument cover reached through the skin at the corners of the windscreen: everything in front is kept 4 cm inside
from kandu_airframe import head,cabin,section
H,G,_,_=head();tri=np.concatenate([H['p'][H['t']]]+[g[0].reshape(-1,3,3) for g in G]);tri=tri[(tri[:,:,2].max(1)>1.5)&(tri[:,:,2].min(1)<4.8)&(np.abs(tri[:,:,0]).max(1)<1.1)]
r=np.frombuffer(bytearray(B[c['v']:c['v']+c['nv']*24]),np.uint8).reshape(-1,24);p=r[:,:6].copy().view('<i2').astype(float)*S/32767*[-1,1,-1];p=cabin(p)
c['piv']={k:[(cabin(np.array(v[0])*[-1,1,-1])*[-1,1,-1]).round(4).tolist(),v[1]] for k,v in c['piv'].items()};AX=np.array([0,-.1]);q=p.copy();n=0
for i in np.nonzero((p[:,2]>1.6)&(p[:,2]<4.6))[0]:
    x,y,z=p[i];d=np.array([x,y+.1]);l=np.linalg.norm(d)
    if l<.2:continue
    d/=l;best=0;f=tri[(tri[:,:,2].min(1)<=z)&(tri[:,:,2].max(1)>=z)]
    for t in f:
        e=[t[a]+(t[b]-t[a])*(z-t[a,2])/(t[b,2]-t[a,2]) for a,b in((0,1),(1,2),(2,0)) if (t[a,2]-z)*(t[b,2]-z)<0]
        if len(e)<2:continue
        u=e[0][:2]-AX;v=e[1][:2]-e[0][:2];k=d[0]*-v[1]+v[0]*d[1]
        if abs(k)<1e-9:continue
        R=(u[0]*-v[1]+v[0]*u[1])/k;W=(d[0]*u[1]-d[1]*u[0])/k
        if -1e-3<=W<=1.001 and R>best:best=R
    if best and l>best-.045:q[i,:2]=AX+d*(best-.045);n+=1
r=r.copy();r[:,:6]=np.round(q*[-1,1,-1]/S*32767).astype('<i2').view(np.uint8).reshape(-1,6);print('cockpit points moved inside',n)
c['v'],c['i']=put(r.tobytes()),put(B[c['i']:c['i']+c['ni']*w]);mesh.append(c)
piv=dict(D['piv']);at,lean,_=rudder();piv['rud']=[[0,at[1],-at[2]],[0,1,0]]
for k,s in(('wrL',-1),('wrR',1)):piv[k]=[[s*1.95,-2.234,5.47],[1,0,0]]
json.dump(dict(scale=S,bones=D['bones'],piv=piv,lean=dict(rud=round(lean,5)),mesh=mesh),open(OUT+'.json','w'),separators=(',',':'));open(OUT+'.bin','wb').write(blob);print(len(blob)/1e6,'MB lean',lean)
