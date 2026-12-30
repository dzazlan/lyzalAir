import json,struct,zlib,os,numpy as np
R='/home/claude/dzazlan/lyzalair/';P=json.load(open(R+'packs.json'));C={}
def pack(n):
    if n not in C:
        f=open(R+f'p/{n}.png','rb').read();p=8;d=b''
        while p<len(f):
            l,t=struct.unpack('>I4s',f[p:p+8])
            if t==b'IHDR':w,h=struct.unpack('>II',f[p+8:p+16])
            if t==b'IDAT':d+=f[p+8:p+8+l]
            p+=l+12
        C[n]=np.frombuffer(zlib.decompress(d),np.uint8).reshape(h,w+1)[:,1:].tobytes()
    return C[n]
n=0
for k,e in sorted(P.items(),key=lambda q:q[1][0]):
    if k.startswith('data/t/'):open('t/'+k[7:],'wb').write(pack(e[0])[e[1]:e[1]+e[2]]);n+=1
    if k.endswith('ways.bin'):open('ways.bin','wb').write(pack(e[0])[e[1]:e[1]+e[2]])
    if k=='data/build.bin':open('build.bin','wb').write(pack(e[0])[e[1]:e[1]+e[2]])
print(n)
