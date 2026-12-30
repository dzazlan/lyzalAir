"""The paint of the Legacy 650 (classic/livery/Legacy650.png): white, a navy underside that sweeps up into the tail, teal and gold lines, the turtle and the name from the A320's paint.
Usage: python3 make-legacy-livery.py A320.png out.png"""
import sys,numpy as np,glob
from PIL import Image,ImageDraw,ImageFont
from scipy.ndimage import gaussian_filter1d,binary_fill_holes,label
a=Image.open(sys.argv[1]).convert('RGBA');A=Image.new('RGBA',a.size,(255,255,255,255));A.alpha_composite(a);A=A.convert('RGB')
K=4;W,H=1024,256;ZM,L,YM,HH=13.486,26.242,4.004,5.732;NAVY,GOLD,TEAL,WHITE=(10,36,92),(196,154,82),(38,168,172),(250,250,249)
X=lambda z:(ZM-z)/L*W*K;Y=lambda y:(YM-y)/HH*H*K
z=np.linspace(13.6,-12.9,500);line=gaussian_filter1d(np.interp(z,[-12.9,-10.4,-9,-7.6,-6.2,-4.4,-2.4,0,3,7,10,12,13.6],[5.2,4.5,3.2,1.75,.9,.3,-.1,-.4,-.62,-.76,-.76,-.70,-.62]),12,mode='nearest');g=np.interp(z,[-12.9,-6,0,10,13.6],[1.9,1.3,.9,.65,.5])
im=Image.new('RGB',(W*K,H*K),WHITE);d=ImageDraw.Draw(im)
for lo,hi,c in((-9,0,NAVY),(.045,.08,GOLD),(.12,.24,TEAL)):
    k=1 if lo<0 else g;d.polygon([(X(p),Y(q)) for p,q in zip(z,line+hi*k)]+[(X(p),Y(q)) for p,q in zip(z[::-1],(line+lo*k)[::-1])],fill=c)
right=im.transpose(Image.FLIP_LEFT_RIGHT)
big=lambda box:np.asarray(A.crop(box).resize(((box[2]-box[0])*K,(box[3]-box[1])*K),Image.LANCZOS)).astype(float)
def picture(c,m,w,h):return Image.fromarray(np.dstack([c,np.clip(m,0,255)]).astype('u1'),'RGBA').resize((int(w*K),int(h*K)),Image.LANCZOS)
c=big((926,20,998,88));m=c.min(2)<225;l,n=label(m);m=binary_fill_holes(l==1+np.argmax([(l==i).sum() for i in range(1,n+1)]));m[int(62*K):]=0;turtle=picture(c,m*255.,60,62)
c=big((148,172,326,240));name=picture(np.tile(np.array(NAVY,float),(*c.shape[:2],1)),(c[:,:,0]-c[:,:,1]-25)*2,96,33)
def paste(q,p,x,y):q.paste(p,(int(x-p.width/2),int(y-p.height/2)),p)
paste(im,turtle,X(-10.75),Y(2.75));paste(right,turtle.transpose(Image.FLIP_LEFT_RIGHT),W*K-X(-10.75),Y(2.75));paste(im,name,X(6.3),Y(-.235));paste(right,name,W*K-X(6.3),Y(-.235))
f=ImageFont.truetype(glob.glob('/usr/share/fonts/**/DejaVuSans-Bold.ttf',recursive=True)[0],11*K)
for q,x in((im,X(-10)),(right,W*K-X(-10))):ImageDraw.Draw(q).text((x,Y(1.62)),'8Q-LZV',font=f,anchor='mm',fill=WHITE)
o=Image.new('RGB',(W,2*H));o.paste(im.resize((W,H),Image.LANCZOS),(0,0));o.paste(right.resize((W,H),Image.LANCZOS),(0,H));o.convert('RGBA').save(sys.argv[2],optimize=True)
