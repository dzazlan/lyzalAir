import json,struct
from PIL import Image,ImageDraw
v=json.load(open('/home/claude/dzazlan/lyzalair/data/velana.json'));b=open('/home/claude/dzazlan/lyzalair/data/velana.bin','rb').read()
def blds():
    out=[]
    for c in v['chunks']:
        o=c['off']
        for _ in range(c['count']):
            n=b[o];st=b[o+1];H=struct.unpack_from('<H',b,o+4)[0]/10;lv=b[o+6];o+=16
            p=[(struct.unpack_from('<h',b,o+i*4)[0]/10+c['x'],struct.unpack_from('<h',b,o+i*4+2)[0]/10+c['z']) for i in range(n)];o+=4*n+((n+3)>>2)*4
            out.append((c['n'],p,H,lv,st))
    return out
if __name__=='__main__':
    B=blds();print(len(B))
    def draw(X0,Z0,X1,Z1,s,f):
        im=Image.new('RGB',(int((X1-X0)*s),int((Z1-Z0)*s)),(20,60,90));d=ImageDraw.Draw(im)
        col=[(90,90,95),(150,150,150),(200,190,120),(170,120,90),(60,130,60),(90,150,70),(170,170,200),(200,120,200),(120,200,200),(250,250,100),(250,120,60),(60,60,200),(120,20,60),(20,200,60),(200,20,20),(20,20,20),(140,110,80),(230,230,230)]
        T=lambda P:[((P[i]/10-X0)*s,(P[i+1]/10-Z0)*s) for i in range(0,len(P),2)]
        for S in ('surf','csurf'):
            for q in v[S]:
                if S=='surf' and False:continue
                for p in q['p']:
                    for k,r in enumerate(p):
                        P=T(r)
                        if len(P)>2:d.polygon(P,fill=col[q['k']] if k==0 else (20,60,90))
        for n,p,H,l,st in B:
            d.polygon([((x-X0)*s,(z-Z0)*s) for x,z in p],fill=(240,int(240-min(H,40)*5),160))
        L=lambda p,c,w=1:d.line([((p[i]-X0)*s,(p[i+1]-Z0)*s) for i in range(0,len(p),2)],fill=c,width=w)
        for r in v['taxi']:L(r,(255,220,0))
        for r in v['stand']:L(r['p'],(255,120,0))
        for r in v['rock']:L(r['p'],(255,255,255),2)
        for r in v['piers']:L(r,(0,255,255),2)
        for r in v['docks']:L(r['o'],(255,0,255),2)
        for r in v['streets']:L(r,(255,80,80))
        for r in v['quay']:L(r,(0,255,0),2)
        for k,r in v['coast'].items():L(r,(0,0,0),2)
        for k in('e','w'):
            if isinstance(v['bridge'].get(k),list):L(v['bridge'][k],(255,0,0),3)
        im.save(f)
    draw(-3400,900,1000,2900,.4,'/tmp/m1.png');draw(-600,-2200,1100,1900,.42,'/tmp/m2.png');draw(700,-8000,2700,-800,.25,'/tmp/m3.png')
    print({k:[len(p[0])//2 for p in q['p']][:12] for q in v['surf'] for k in [q['k']]});print(v['bridge'].keys() , {k:str(x)[:200] for k,x in v['bridge'].items()})
