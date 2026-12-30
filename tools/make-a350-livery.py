"""The paint of the A350 (classic/livery/A350-1000.png): the fleet's wave, turtle and name, set out in metres for the longer body.
Usage: python3 make-a350-livery.py A330-200.png A320.png out.png"""
import sys,numpy as np,glob
from PIL import Image,ImageDraw,ImageFont
from scipy.ndimage import binary_fill_holes,label
K=4;W,H=1024,256;ZM,L,YM,HH=37.059,73.832,11.601,15.143;X=lambda z:(ZM-z)/L*W*K;Y=lambda y:(YM-y)/HH*H*K;mx,my=W*K/L,H*K/HH
a=Image.open(sys.argv[1]).convert('RGBA').crop((0,0,W,H));b=np.asarray(a).copy();im=Image.new('RGBA',(W*K,H*K),(255,255,255,255))
# the wave: from the A330's tail, a quarter larger, meeting the body and the fin where this plane has them
t=b[:,745:].copy();t[:78,185:]=0   # its turtle, registration and panel lines stay behind
for y in range(150,H):t[y,:max(0,int(850-(y-161)*99/95-3)-745) if y>=161 else 95]=0
yy=np.arange(H);src=np.where(yy<144,yy*157/144,157+(yy-144)*99/112);t=np.asarray(Image.fromarray(t).resize((int(279*K*1.02),H*K),Image.LANCZOS));rows=np.clip((np.repeat(src,K)*K+np.tile(np.arange(K),H)).astype(int),0,H*K-1);w=Image.fromarray(t[rows]);im.alpha_composite(w,(W*K-w.width,0))
A=Image.open(sys.argv[2]).convert('RGBA');bg=Image.new('RGBA',A.size,(255,255,255,255));bg.alpha_composite(A);A=bg.convert('RGB');c=np.asarray(A.crop((926,20,998,88)).resize((72*8,68*8),Image.LANCZOS)).astype(float);m=c.min(2)<225;l,n=label(m);m=binary_fill_holes(l==1+np.argmax([(l==i).sum() for i in range(1,n+1)]));m[62*8:]=0;ys,xs=np.where(m);c=np.dstack([c,m*255.]).astype('u1')[ys.min():ys.max(),xs.min():xs.max()]
turtle=Image.fromarray(c,'RGBA').resize((int(4.3*mx),int(4.2*my)),Image.LANCZOS)
n=a.crop((148,180,312,242));n=np.asarray(n.resize((164*8,62*8),Image.LANCZOS)).astype(float);al=np.clip((n[:,:,0]-n[:,:,1]-40)*2.4,0,255)*(n[:,:,3]>40);ys,xs=np.where(al>60);name=np.dstack([np.tile(np.array((205,24,82.)),(*al.shape,1)),al]).astype('u1')[ys.min():ys.max(),xs.min():xs.max()];r=(xs.max()-xs.min())/17.6/((ys.max()-ys.min())/17.4);name=Image.fromarray(name,'RGBA').resize((int(12.6*mx),int(12.6/r*my)),Image.LANCZOS)
right=im.transpose(Image.FLIP_LEFT_RIGHT)
def paste(q,p,x,y):q.alpha_composite(p,(int(x-p.width/2),int(y-p.height/2)))
paste(im,turtle,X(-31.9),Y(8.55));paste(right,turtle.transpose(Image.FLIP_LEFT_RIGHT),W*K-X(-31.9),Y(8.55));paste(im,name,X(21.7),Y(.35));paste(right,name,W*K-X(21.7),Y(.35))
def flag():
    q=Image.new('RGBA',(int(1.25*mx),int(.84*my)),(210,16,52,255));d=ImageDraw.Draw(q);w,h=q.size;d.rectangle((w/6,h/4,w*5/6,h*3/4),fill=(0,126,58,255));u,v=.2*h,.2*h*mx/my*0+.17*h;d.ellipse((w/2-u*mx/my*1.1,h/2-u,w/2+u*mx/my*1.1,h/2+u),fill=(255,255,255,255));d.ellipse((w/2-u*mx/my*.55,h/2-u*.85,w/2+u*mx/my*1.35,h/2+u*.85),fill=(0,126,58,255));return q
f=ImageFont.truetype(glob.glob('/usr/share/fonts/**/DejaVuSans-Bold.ttf',recursive=True)[0],15*K);reg=Image.new('RGBA',(90*K,20*K),(28,82,175,0));ImageDraw.Draw(reg).text((45*K,10*K),'8Q-LZX',font=f,anchor='mm',fill=(28,82,175,255));reg=reg.resize((int(reg.width*mx/my),reg.height),Image.LANCZOS)
for q,s in((im,1),(right,-1)):
    x=lambda z:X(z) if s>0 else W*K-X(z);paste(q,reg,x(-15.6),Y(1.75));paste(q,flag(),x(31.9 if False else -11.6),Y(1.78))
o=Image.new('RGBA',(W,2*H));o.paste(im.resize((W,H),Image.LANCZOS),(0,0));o.paste(right.resize((W,H),Image.LANCZOS),(0,H));o.save(sys.argv[3],optimize=True)
