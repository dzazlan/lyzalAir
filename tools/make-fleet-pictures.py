"""Puts the pictures of the aircraft viewer (/tmp/th_<model>.png, 900 x 600) together as classic/menu-fleet.webp, four in a row in the order of THUMBS in classic/index.html."""
import cv2,numpy as np
ids=['A330-200','A320','B737-10','ATR72-600','ATR42-600','Dash8-300','Dash8-200','Dash8-Amb','KingAir350','TwinOtter','A400M','Tiltrotor','Do228-MPA','Floatplane','A321','Legacy650','A350-1000']
W,H=330,220;out=np.zeros((H*5,W*4,3),np.uint8);out[:]=(63,38,8)
for k,i in enumerate(ids):
 a=cv2.imread(f'/tmp/th_{i}.png').astype(np.float32)
 m=(a.max(2)>150).astype(np.uint8);m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((3,3)));m[:70]=0;m[540:]=0
 ys,xs=np.where(m);x0,x1,y0,y1=np.percentile(xs,.2),np.percentile(xs,99.8),np.percentile(ys,.2),np.percentile(ys,99.8)
 cx,cy=(x0+x1)/2,(y0+y1)/2+8;w=max(x1-x0+95,(y1-y0+90)*1.5)*(1.22 if i in('A400M','Tiltrotor') else 1);cx-=22 if i=='Legacy650' else 0;w*=1.13 if i=='Legacy650' else 1;cy-=(34 if i=='A400M' else 30 if i=='Tiltrotor' else 0);h=w/1.5;cx=max(cx,w/2+1)   # never past the edge of the picture
 M=cv2.getRotationMatrix2D((0,0),0,W/w);M=np.array([[W/w,0,W/2-cx*W/w],[0,H/h,H/2-cy*H/h]],np.float32)
 t=cv2.warpAffine(a.astype(np.uint8),M,(W,H),flags=cv2.INTER_AREA,borderMode=cv2.BORDER_REPLICATE)
 t=cv2.convertScaleAbs(t,alpha=1.12)
 out[(k//4)*H:(k//4+1)*H,(k%4)*W:(k%4+1)*W]=t
cv2.imwrite('/tmp/fleet.png',out);cv2.imwrite('classic/menu-fleet.webp',out,[cv2.IMWRITE_WEBP_QUALITY,82])
