import json,struct,sys,numpy as np
def load(p):
    d=open(p,'rb').read();n=struct.unpack('<I',d[12:16])[0];return json.loads(d[20:20+n]),d[20+n+8:]
if __name__=='__main__':
    j,b=load(sys.argv[1]);A=j['accessors']
    print(j.get('extensionsUsed'),'mats',[(m.get('name'),sorted(m.keys())) for m in j.get('materials',[])],'img',[(i.get('name'),i.get('mimeType')) for i in j.get('images',[])],'anim',len(j.get('animations',[])))
    def rec(i,dep):
        n=j['nodes'][i];s=''
        if 'mesh' in n:
            for p in j['meshes'][n['mesh']]['primitives']:
                a=A[p['attributes']['POSITION']];s+=f" [{j['materials'][p['material']]['name'] if 'material' in p else '-'} v{a['count']} t{A[p['indices']]['count']//3 if 'indices' in p else 0} {[round(x,2) for x in a['min']]}..{[round(x,2) for x in a['max']]} {'uv' if 'TEXCOORD_0' in p['attributes'] else ''}]"
        print('  '*dep+n.get('name','?'),{k:([round(v,3) for v in n[k]] if isinstance(n[k],list) else n[k]) for k in ('translation','rotation','scale','matrix','extras') if k in n},s)
        for c in n.get('children',[]):rec(c,dep+1)
    for r in j['scenes'][0]['nodes']:rec(r,0)
