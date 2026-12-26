// Terminal 1 of Velana from the inside: four floors laid out after the airport's own map (velana.macl.aero/map), in metres.
// x runs east (the apron side is x=-392), z runs south. Built only while someone is near and thrown away afterwards; plain colours, one small picture for all signs.
import * as T from './lib/three.module.min.js';
export const LEVEL={g:.34,l1:5.25,mz:8.30,l2:10.20};
export const OUTLINE=[[-458,1178],[-392,1178],[-392,1626],[-412,1626],[-412,1526],[-448,1490],[-451,1490],[-458,1466]];
export const PIERS=[1259.7,1331.8,1403.7,1475.5,1547.6,1619.6];
export const DOORS=[   // x, z, side the wall runs along, what it says
 {x:-458,z:1229,name:'DEPARTURES 1'},{x:-458,z:1352,name:'ENTRANCE 2'},{x:-458,z:1445.5,name:'ARRIVALS 3'},
 {x:-392,z:1288.8,name:'REMOTE ARRIVAL'},...[1517,1508,1486.5,1478,1469,1462].map((z,i)=>({x:-392,z,name:'GATE B0'+(i+1)}))];
export const C={floor:0xbdb8ae,light:0xc9c2b4,stone:0xa8a296,white:0xf3f1ea,wood:0xb88a5a,oak:0xd2ae80,teal:0x17848d,sea:0x2a6f97,navy:0x1d3a52,gray:0x9aa3a8,dark:0x3a444b,black:0x20262b,steel:0xb9c0c4,
 carpet:0x7d9aa3,sand:0xe4d3b4,green:0x4f8a4a,leaf:0x6fa251,soil:0x5b4938,yellow:0xf2c230,red:0xd4483f,orange:0xe8893a,pink:0xe58ca6,sky:0x8fc9e0,lamp:0xfffbef,screen:0x1b6f86,glow:0x39a7ff,rubber:0x4b5156};
export const inside=(poly,x,z)=>{let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [a,b]=poly[i],[d,e]=poly[j];if((b>z)!==(e>z)&&x<(d-a)*(z-b)/(e-b)+a)c=!c;}return c;};
export const rect=(x0,x1,z0,z1)=>[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
// ------------------------------------------------------------------ shapes gathered into a few meshes
const CELL=76,lin=new T.Color(),SH=[.78,.80,1,.58,.90,.86];   // brightness of a side: +x -x +y -y +z -z
export class Kit{
 constructor(){this.parts=new Map();this.signs=[];this.actions=[];this.moves=[];this.people=[];this.lamps=0;}
 part(kind,z){const k=kind+Math.floor((z-1178)/CELL);let p=this.parts.get(k);if(!p)this.parts.set(k,p={kind,pos:[],col:[],idx:[]});return p;}
 rgb(c,s){lin.setHex(c);const f=v=>Math.min(255,Math.round(255*Math.min(1,v*s)));return [f(lin.r),f(lin.g),f(lin.b)];}
 quad(p,a,b,c,d,col){const n=p.pos.length/3,lo=Math.min(a[1],b[1],c[1],d[1]),tall=Math.max(a[1],b[1],c[1],d[1])-lo>.7;p.pos.push(...a,...b,...c,...d);for(const v of [a,b,c,d]){const m=tall&&v[1]<lo+.05?.70:1;p.col.push(col[0]*m,col[1]*m,col[2]*m,255);}p.idx.push(n,n+1,n+2,n,n+2,n+3);}
 /** box between two corners; solid: one cannot walk through it */
 box(c,x0,x1,y0,y1,z0,z1,solid=true,glass=false){
  const p=this.part(glass?(solid?'G':'g'):solid?'S':'s',(z0+z1)/2),k=SH.map(s=>this.rgb(c,s));
  this.quad(p,[x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],k[0]);this.quad(p,[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],k[1]);
  this.quad(p,[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],k[2]);this.quad(p,[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],k[3]);
  this.quad(p,[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],k[4]);this.quad(p,[x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],k[5]);}
 /** a bar from a to b in space, w wide and h high */
 bar(c,a,b,w,h,solid=true,glass=false){
  const p=this.part(glass?(solid?'G':'g'):solid?'S':'s',(a[2]+b[2])/2),d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(d[0],d[2])||1,n=[-d[2]/l*w/2,d[0]/l*w/2],P=(q,s,y)=>[q[0]+n[0]*s,q[1]+y,q[2]+n[1]*s],k=SH.map(s=>this.rgb(c,s));
  const A=P(a,1,0),B=P(b,1,0),Bh=P(b,1,h),Ah=P(a,1,h),D=P(a,-1,0),E=P(b,-1,0),Eh=P(b,-1,h),Dh=P(a,-1,h);
  this.quad(p,B,A,Ah,Bh,k[4]);this.quad(p,D,E,Eh,Dh,k[0]);this.quad(p,Dh,Eh,Bh,Ah,k[2]);this.quad(p,E,D,A,B,k[3]);this.quad(p,A,D,Dh,Ah,k[1]);this.quad(p,E,B,Bh,Eh,k[1]);}
 wall(x0,z0,x1,z1,y,h=4.4,c=C.white,t=.18){this.long([x0,z0],[x1,z1],(a,b)=>{this.bar(c,[a[0],y,a[1]],[b[0],y,b[1]],t,h);});}
 glass(x0,z0,x1,z1,y,h=2.4){this.long([x0,z0],[x1,z1],(a,b)=>{this.bar(C.sky,[a[0],y+.08,a[1]],[b[0],y+.08,b[1]],.06,h-.08,true,true);this.bar(C.steel,[a[0],y+h,a[1]],[b[0],y+h,b[1]],.09,.06,false);this.bar(C.steel,[a[0],y,a[1]],[b[0],y,b[1]],.09,.08,false);});}
 long(a,b,f,step=38){const l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(l/step));for(let i=0;i<n;i++)f([a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n],[a[0]+(b[0]-a[0])*(i+1)/n,a[1]+(b[1]-a[1])*(i+1)/n]);}
 /** a floor of any outline, with holes for the stairs */
 floor(poly,y,c=C.floor,t=.3,holes=[],under=C.white){
  const V=p=>new T.Vector2(p[0],p[1]),area=T.ShapeUtils.area(poly.map(V)),o=area<0?[...poly].reverse():poly,hs=holes.map(h=>T.ShapeUtils.area(h.map(V))>0?[...h].reverse():h),all=[...o,...hs.flat()],tr=T.ShapeUtils.triangulateShape(o.map(V),hs.map(h=>h.map(V)));
  for(const f of tr){const q=f.map(i=>all[i]),p=this.part('S',(q[0][1]+q[1][1]+q[2][1])/3),n=p.pos.length/3;
   for(const [yy,col,rev] of [[y,this.rgb(c,1),1],[y-t,this.rgb(under,.66),0]]){const m=p.pos.length/3;for(const v of q){p.pos.push(v[0],yy,v[1]);p.col.push(...col,255);}p.idx.push(...(rev?[m,m+2,m+1]:[m,m+1,m+2]));}}
  for(const r of [o,...hs])for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],p=this.part('S',(a[1]+b[1])/2);this.quad(p,[a[0],y-t,a[1]],[a[0],y,a[1]],[b[0],y,b[1]],[b[0],y-t,b[1]],this.rgb(under,.85));this.quad(p,[b[0],y-t,b[1]],[b[0],y,b[1]],[a[0],y,a[1]],[a[0],y-t,a[1]],this.rgb(under,.85));}}
 patch(c,x0,x1,z0,z1,y){const p=this.part('s',(z0+z1)/2);this.quad(p,[x0,y+.02,z1],[x1,y+.02,z1],[x1,y+.02,z0],[x0,y+.02,z0],this.rgb(c,1));}
 /** glass rails round floors that touch each other; `gap` leaves the way free */
 tiles(poly,y,c,holes=[],s=3.6){const zs=poly.map(p=>p[1]),xs=poly.map(p=>p[0]),z0=Math.min(...zs),z1=Math.max(...zs),x0=Math.min(...xs),x1=Math.max(...xs),ok=(x,z)=>inside(poly,x,z)&&!holes.some(h=>inside(h,x,z));
  const run=(a,b,at,put)=>{let q=null;for(let t=a;t<=b+.6;t+=.6){const o=t<=b&&at(t);if(o&&q===null)q=t;if(!o&&q!==null){if(t-q>1)put(q,t-.6);q=null;}}};
  for(let z=Math.ceil(z0/s)*s;z<z1;z+=s)run(x0+.1,x1-.1,x=>ok(x,z),(a,b)=>this.patch(c,a,b,z-.02,z+.02,y-.004));for(let x=Math.ceil(x0/s)*s;x<x1;x+=s)run(z0+.1,z1-.1,z=>ok(x,z),(a,b)=>{for(let q=a;q<b;q+=CELL/2)this.patch(c,x-.02,x+.02,q,Math.min(b,q+CELL/2),y-.004);});}
 rails(polys,y,h,gap){
  for(const q of polys)for(let i=0;i<q.length;i++){const a=q[i],b=q[(i+1)%q.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(l/.4)),dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l;let s=-1;
   for(let k=0;k<=n;k++){const t=(k+.5)*l/n,x=a[0]+dx*t,z=a[1]+dz*t,open=k<n&&!(polys.some(o=>o!==q&&(inside(o,x+dz*.2,z-dx*.2)||inside(o,x-dz*.2,z+dx*.2)))||gap(x,z));
    if(open&&s<0)s=k;if(!open&&s>=0){const u=s*l/n,v=k*l/n;this.glass(a[0]+dx*u,a[1]+dz*u,a[0]+dx*v,a[1]+dz*v,y,h);s=-1;}}}}
 /** stairs along z; with `speed` they are an escalator that carries you */
 stairs(x0,x1,z0,z1,y0,y1,speed=0){
  const n=Math.ceil(Math.abs(y1-y0)/.178),dz=(z1-z0)/n,dy=(y1-y0)/n,c=speed?C.rubber:C.stone;
  for(let i=0;i<n;i++){const za=z0+dz*i,zb=za+dz,y=y0+dy*(i+1);this.box(c,x0,x1,y-.2,y,Math.min(za,zb),Math.max(za,zb)+.01);this.box(speed?C.yellow:C.wood,x0,x1,y,y+.006,dz>0?za:za-.05,dz>0?za+.05:za,false);}
  for(const x of [x0-.05,x1+.05]){this.bar(C.sky,[x,y0+.1,z0],[x,y1+.1,z1],.05,.95,true,true);this.bar(speed?C.black:C.steel,[x,y0+1.04,z0],[x,y1+1.04,z1],.1,.09,false);this.bar(C.white,[x,y0-.32,z0],[x,y1-.32,z1],.12,.45,false);}
  if(speed)this.moves.push({x0,x1,z0:Math.min(z0,z1),z1:Math.max(z0,z1),a:z0,b:z1,ya:y0,yb:y1,v:Math.sign(z1-z0)*speed});}
 /** the same along x */
 stairsX(xa,xb,z0,z1,y0,y1,speed=0){
  const n=Math.ceil(Math.abs(y1-y0)/.178),dx=(xb-xa)/n,dy=(y1-y0)/n,c=speed?C.rubber:C.stone;
  for(let i=0;i<n;i++){const a=xa+dx*i,b=a+dx,y=y0+dy*(i+1);this.box(c,Math.min(a,b),Math.max(a,b)+.01,y-.2,y,z0,z1);this.box(speed?C.yellow:C.wood,dx>0?a:a-.05,dx>0?a+.05:a,y,y+.006,z0,z1,false);}
  for(const z of [z0-.05,z1+.05]){this.bar(C.sky,[xa,y0+.1,z],[xb,y1+.1,z],.05,.95,true,true);this.bar(speed?C.black:C.steel,[xa,y0+1.04,z],[xb,y1+1.04,z],.1,.09,false);this.bar(C.white,[xa,y0-.32,z],[xb,y1-.32,z],.12,.45,false);}
  if(speed)this.moves.push({x0:Math.min(xa,xb),x1:Math.max(xa,xb),z0,z1,a:xa,b:xb,ya:y0,yb:y1,v:Math.sign(xb-xa)*speed,alongX:true});}
 /** a stairwell with two flights a storey: one way in at z0, the landing at z1 */
 well(x0,x1,z0,z1,ys){const m=(x0+x1)/2,l=z1-1.25;for(let i=0;i+1<ys.length;i++){const a=ys[i],b=ys[i+1],h=(a+b)/2;this.stairs(x0+.08,m-.08,z0,l,a,h);this.stairs(m+.08,x1-.08,l,z0,h,b);this.box(C.stone,x0,x1,h-.2,h,l,z1);}}
 walkway(x0,x1,z0,z1,y,v){this.box(C.rubber,x0,x1,y,y+.05,z0,z1);for(let z=z0+1;z<z1;z+=2)this.patch(C.gray,x0,x1,z,z+.08,y+.045);for(const x of [x0-.08,x1+.08]){this.box(C.sky,x-.03,x+.03,y,y+.9,z0+.6,z1-.6,true,true);this.box(C.black,x-.06,x+.06,y+.9,y+.98,z0+.5,z1-.5,false);}
  for(const z of [z0,z1])this.patch(C.yellow,x0,x1,z-.12,z+.12,y+.045);this.moves.push({x0,x1,z0,z1,a:z0,b:z1,ya:y,yb:y,v});}
 sign(text,x,y,z,w,dir,style=0){this.signs.push({text,x,y,z,w,dir,style});}   // dir: where it looks, 'n' 's' 'e' 'w' or an angle
 hang(text,x,y,z,w,dirs,style=0){const h=w*.1875,along=dirs[0]==='n'||dirs[0]==='s';this.box([0x0e4f5e,0xf3c52f,0xf4f2ec,0x15191d,0x1f8a4c,0xc4342c][style],x-(along?w/2:.05),x+(along?w/2:.05),y-h/2-.04,y+h/2+.04,z-(along?.05:w/2),z+(along?.05:w/2),false);for(const d of dirs)this.sign(text,x+(d==='e'?.07:d==='w'?-.07:0),y,z+(d==='s'?.07:d==='n'?-.07:0),w,d,style);}
 act(id,t,x,y,z,r,say,more={}){this.actions.push({id,t,x,y,z,r,say,...more});}
 /** a round white column with a patterned band and a steel foot, as in the halls */
 column(x,z,y0,y1,r=.5){const p=this.part('S',z),n=10,ring=(R,a,b,c)=>{for(let i=0;i<n;i++){const u=i/n*Math.PI*2,v=(i+1)/n*Math.PI*2,l=this.rgb(c,.86+.12*Math.cos((u+v)/2-1));this.quad(p,[x+Math.cos(v)*R,a,z+Math.sin(v)*R],[x+Math.cos(u)*R,a,z+Math.sin(u)*R],[x+Math.cos(u)*R,b,z+Math.sin(u)*R],[x+Math.cos(v)*R,b,z+Math.sin(v)*R],l);}};
  ring(r,y0,y1,C.white);ring(r+.03,y0+.02,y0+.42,C.steel);
  const q=this.part('s',z),c=this.rgb(0x9fb7b4,1);for(let i=0;i<n;i++)for(let j=0;j<4;j++){if((i+j)%2)continue;const u=(i+.5)/n*Math.PI*2,w=r*.2,h=.16,R=r*.965+.012,yy=y0+.75+j*.42,X=Math.cos(u),Z=Math.sin(u);this.quad(q,[x+X*R+Z*0,yy-h,z+Z*R],[x+X*R+Z*w,yy,z+Z*R-X*w],[x+X*R,yy+h,z+Z*R],[x+X*R-Z*w,yy,z+Z*R+X*w],c);}}
 /** a floor with a winding edge along z */
 wave(c,x0,x1,z0,z1,y,amp=1.6,len=34,ph=0){for(let z=z0;z<z1-.01;z+=2){const b=Math.min(z1,z+2),e=q=>x1+amp*Math.sin((q-z0)/len*6.283+ph),p=this.part('s',(z+b)/2);this.quad(p,[x0,y+.02,b],[e(b),y+.02,b],[e(z),y+.02,z],[x0,y+.02,z],this.rgb(c,1));}}
 // ---------------------------------------------------------------- furniture
 seats(x,z,n,y,face=1,c=C.sea){const l=n*.62;this.box(C.steel,x-.05,x+.05,y,y+.36,z,z+l,false);this.box(c,x-.27,x+.27,y+.36,y+.46,z,z+l);this.box(c,x-face*.30-.04,x-face*.30+.04,y+.5,y+.98,z,z+l,false);for(let i=0;i<=n;i+=2)this.box(C.steel,x-.27,x+.27,y+.46,y+.62,z+i*.62-.025,z+i*.62+.025,false);}
 seatsX(x,z,n,y,face=1,c=C.sea){const l=n*.62;this.box(C.steel,x,x+l,y,y+.36,z-.05,z+.05,false);this.box(c,x,x+l,y+.36,y+.46,z-.27,z+.27);this.box(c,x,x+l,y+.5,y+.98,z-face*.30-.04,z-face*.30+.04,false);}
 table(x,z,y,c=C.oak){this.box(C.steel,x-.05,x+.05,y,y+.72,z-.05,z+.05);this.box(c,x-.42,x+.42,y+.72,y+.77,z-.42,z+.42);for(const [a,b] of [[-.8,0],[.8,0],[0,-.8],[0,.8]])this.box(C.teal,x+a-.2,x+a+.2,y+.08,y+.46,z+b-.2,z+b+.2,false);}
 plant(x,z,y,s=1){this.box(C.sand,x-.4*s,x+.4*s,y,y+.6*s,z-.4*s,z+.4*s);this.box(C.soil,x-.35*s,x+.35*s,y+.6*s,y+.62*s,z-.35*s,z+.35*s,false);for(let i=0;i<7;i++){const a=i*2.4,r=.34*s,h=(.85+.25*(i%3))*s;this.bar(i%2?C.leaf:C.green,[x,y+.6*s,z],[x+Math.cos(a)*r*1.7,y+.6*s+h,z+Math.sin(a)*r*1.7],.16*s,.05*s,false);}}
 shelf(x0,x1,z0,z1,y,k=0){const long=x1-x0>z1-z0,L=long?x1-x0:z1-z0,n=Math.max(1,Math.round(L/.55)),cs=[C.red,C.sky,C.yellow,C.teal,C.pink,C.orange,C.sea,C.leaf];this.box(C.oak,x0,x1,y,y+.45,z0,z1);this.box(C.white,x0,x1,y+.45,y+.5,z0,z1);
  for(let i=0;i<n;i++){const c=cs[(i*3+k)%8],h=.18+.05*((i*7+k)%4),t=(i+.5)*L/n,m=.16;if(long)this.box(c,x0+t-m,x0+t+m,y+.5,y+.5+h,(z0+z1)/2-.14,(z0+z1)/2+.14,false);else this.box(c,(x0+x1)/2-.14,(x0+x1)/2+.14,y+.5,y+.5+h,z0+t-m,z0+t+m,false);}}
 lamp(x0,x1,z0,z1,y){this.box(C.lamp,x0,x1,y,y+.05,z0,z1,false);}
 /** a room with walls all round except the open sides; its name stands over the opening */
 room(x0,x1,z0,z1,y,open,name,{h=3.2,floor=null,door='',shop=0,back=C.white}={}){
  if(floor!==null)this.patch(floor,x0,x1,z0,z1,y);
  if(shop){x0+=.11;x1-=.11;z0+=.11;z1-=.11;}
  const S={n:[x0,z0,x1,z0],s:[x0,z1,x1,z1],w:[x0,z0,x0,z1],e:[x1,z0,x1,z1]};
  for(const k in S)if(!open.includes(k))this.wall(...S[k],y,h,back);else{const [a,b,c,d]=S[k];this.bar(shop?C.teal:C.wood,[a,y+2.75,b],[c,y+2.75,d],.3,.62,false);this.lamp((a+c)/2-(a===c?.1:Math.abs(c-a)/2-.3),(a+c)/2+(a===c?.1:Math.abs(c-a)/2-.3),(b+d)/2-(b===d?.1:Math.abs(d-b)/2-.3),(b+d)/2+(b===d?.1:Math.abs(d-b)/2-.3),y+2.68);
   if(name)this.sign(name,(a+c)/2+(k==='e'?.17:k==='w'?-.17:0),y+3.06,(b+d)/2+(k==='s'?.17:k==='n'?-.17:0),Math.min(3.0,Math.hypot(c-a,d-b)*.8),k,shop?0:2);}
  for(const k of door){const [a,b,c,d]=S[k],x=(a+c)/2+(k==='e'?.13:k==='w'?-.13:0),z=(b+d)/2+(k==='s'?.13:k==='n'?-.13:0),v=a===c;this.box(C.teal,x-(v?.03:.5),x+(v?.03:.5),y,y+2.15,z-(v?.5:.03),z+(v?.5:.03),false);if(name)this.sign(name,x+(k==='e'?.05:k==='w'?-.05:0),y+2.5,z+(k==='s'?.05:k==='n'?-.05:0),2.0,k,2);}
  if(shop){let k=Math.round(x0+z0);const w=x1-x0,d=z1-z0;for(let x=x0+1.7;x<x1-1.4;x+=2.7)for(let z=z0+1.7;z<z1-1.2;z+=3.1)this.shelf(x-.3,x+.3,z-.9,z+Math.min(.9,z1-1-z),y,k++);
   if(!open.includes('w'))for(let z=z0+.5;z<z1-1;z+=2.4)this.goods(x0+.12,x0+.5,z,Math.min(z+2.2,z1-.3),y,k++);if(!open.includes('e'))for(let z=z0+.5;z<z1-1;z+=2.4)this.goods(x1-.5,x1-.12,z,Math.min(z+2.2,z1-.3),y,k++);}}
 goods(x0,x1,z0,z1,y,k){this.box(C.white,x0,x1,y,y+2.1,z0,z1);const cs=[C.pink,C.sky,C.yellow,C.leaf,C.orange,C.teal],w=x1-x0;for(let r=0;r<4;r++)this.box(cs[(r+k)%6],x0-.03,x1+.03,y+.35+r*.45,y+.6+r*.45,z0+.1,z1-.1,false);}
}
// ------------------------------------------------------------------ the four floors
const {g:G,l1:L1,mz:MZ,l2:L2}=LEVEL;
export const DEP=[1267.6,1280],ARR=[1273,1284.2],IMM=[1277.4,1289],BUS=[1503.4,1490.8];
export function*plan(k){
 // ================================================================ ground: check-in, arrivals, baggage, seaplane check-in, gates B
 k.floor(OUTLINE.map(([x,z])=>[x===-458?-457.9:x===-392?-392.1:x,z]),G,C.floor,.28);k.patch(C.stone,-458,-453.5,1178,1470,G);k.tiles(OUTLINE,G,0xa39d92);
 k.wall(-428,1178,-428,1250,G,15.4,C.oak,.3);k.wall(-428,1250,-428,1281,G,4.7,C.oak,.3);k.wall(-433.2,1250,-428,1250,L1-.3,10.4,C.white);
 for(let z=1196;z<1250;z+=18){k.box(C.navy,-428.3,-428.16,7,10,z,z+9,false);k.sign('DEPARTURES',-428.32,9.2,z+4.5,6,'w',0);k.sign('CHECK-IN DESKS 1 - 47',-428.32,7.8,z+4.5,6,'w',2);}
 k.room(-447.5,-434,1182,1189.5,G,'','RESTROOMS',{h:3.4,door:'s'});
 for(const [a,b] of [[1178,1187],[1194,1221],[1237,1257],[1264,1281]])k.glass(-453.5,a,-453.5,b,G,3);
 k.room(-453.4,-450.6,1195,1198.6,G,'e','BAG WRAPPING',{h:3});k.box(C.sky,-452.4,-451.4,G,G+1.4,1196,1197.6);
 k.room(-453.4,-449,1199.2,1204.8,G,'e','CASH DESK',{h:3});k.box(C.wood,-450,-449.4,G,G+1.05,1199.8,1204.2);
 k.room(-453.4,-449.4,1205.4,1221,G,'e','COFFEE',{h:3,floor:C.oak});k.box(C.wood,-451.6,-450.9,G,G+1.1,1207,1219);k.box(C.white,-453,-452.4,G,G+2,1207,1219);for(const z of [1208,1212,1216])k.table(-447.6,z,G);k.act('coffee','BUY A HOT CHOCOLATE',-450.2,G,1213,3.4,'Mmm! A hot chocolate');
 k.box(C.white,-451.6,-448.2,G,G+1.08,1227,1232.4);k.box(C.teal,-451.7,-448.1,G+1.08,G+1.14,1226.9,1232.5);k.hang('INFORMATION',-449.9,G+3.1,1229.7,3,['e','w'],1);
 k.room(-453.4,-448.8,1236.6,1257,G,'','',{h:3});
 for(let i=0;i<47;i++){const z=i<22?1191.4+i*1.55:1236.4+(i-22)*1.52,x=-431.4;   // the desks, 1 to 47
  k.box(C.white,x-.35,x+.35,G,G+1.05,z-.62,z+.36);k.box(C.teal,x-.4,x+.4,G+1.05,G+1.1,z-.66,z+.4,false);k.box(C.black,x+.05,x+.1,G+1.12,G+1.5,z-.4,z+.1,false);k.box(C.rubber,x-.5,x+1.6,G,G+.32,z+.42,z+.86);
  k.box(C.black,x-.03,x+.03,G+2.95,G+3.5,z-.18,z+.18,false);k.sign(String(i+1).padStart(2,'0'),x-.05,G+3.22,z,.62,'w',3);}
 k.bar(C.steel,[-431.4,G+3.5,1190],[-431.4,G+3.5,1225],.08,.08,false);k.bar(C.steel,[-431.4,G+3.5,1235.6],[-431.4,G+3.5,1274],.08,.08,false);
 for(let z=1193;z<1272;z+=5.2){if(z>1221&&z<1238)continue;for(const x of [-434.2,-436.8,-439.4]){k.box(C.black,x-.04,x+.04,G,G+.95,z-.04,z+.04);}k.box(C.sea,-439.4,-434.2,G+.88,G+.94,z-.02,z+.02);}
 k.act('checkin','CHECK IN',-433.4,G,1231.5,1e3,'',{box:[-441,-431.8,1190,1274]});
 for(let i=0;i<6;i++){const x=-441.2+i*1.25;k.box(C.white,x-.3,x+.3,G,G+1.35,1229.2,1229.8);k.box(C.screen,x-.24,x+.24,G+.85,G+1.28,1229.8,1229.83,false);k.box(C.screen,x-.24,x+.24,G+.85,G+1.28,1229.17,1229.2,false);}k.hang('SELF CHECK-IN',-438,G+3,1229.5,3.6,['n','s'],1);
 k.box(C.oak,-434.3,-428.2,G,G+4.6,1226,1234);
 for(let z=1186;z<1262;z+=15.4){for(const x of [-444.6,-455.8]){k.column(x,z,G,15,.55);}}
 k.hang('DEPARTURES  ↑  LEVEL 1',-446.4,G+4.1,1265.6,7,['n'],1);k.stairs(-449.8,-446.6,DEP[0],DEP[1],G,L1);k.stairs(-445.6,-443.8,DEP[0],DEP[1],G,L1,.75);
 k.wall(-453.5,1281,-428,1281,G,4.65);k.wall(-453.5,1281,-453.5,1425.5,G,4.65);
 yield;
 for(const [a,b,t] of [[1282,1292,'RESTROOMS'],[1292,1301.5,'RESTROOMS'],[1303,1313,'BABY CARE'],[1313,1324,'TOURIST POLICE'],[1347,1359,'CLINIC'],[1360,1365.4,'PRAYER ROOM'],[1371,1376.8,'SIM CARDS'],[1378.5,1383,'SIM CARDS'],[1385.3,1391,'BANK'],[1392,1400,'RESTROOMS'],[1401,1407,'BANK'],[1411,1420,'BAG STORAGE']]){const z=(a+b)/2;
  k.box(t==='SIM CARDS'||t==='BANK'?C.sea:C.teal,-453.68,-453.58,G,G+2.2,z-.6,z+.6,false);k.sign(t,-453.7,G+2.62,z,2.4,'w',2);if(t==='BANK'){k.box(C.navy,-454.1,-453.6,G,G+1.7,b-1.2,b-.4);k.box(C.screen,-454.12,-454.1,G+1,G+1.45,b-1.1,b-.5,false);}}
 for(let z=1284;z<1424;z+=15.6)k.box(C.white,-456.9,-456.2,G,5,z-.35,z+.35);for(const z of [1296,1330,1343,1366,1408])k.seats(-455.2,z,6,G,-1,C.teal);for(const z of [1290,1338,1372,1416])k.plant(-457,z,G,1.1);
 for(let z=1182;z<1462;z+=9)k.lamp(-456.3,-455.1,z,z+5,z<1280?4.6:4.88);
 k.hang('ARRIVALS 3 →   ← DEPARTURES 1',-455.7,G+3.3,1352,4.3,['w','e'],1);
 // arrivals: down the stairs, passport control, customs, baggage
 k.wall(-427.2,1277,-427.2,1289,G,4.65);k.wall(-420.6,1277,-420.6,1287,G,4.65);k.wall(-427.2,1276.6,-420.6,1276.6,G,4.65);k.stairs(-426.2,-424,IMM[0],IMM[1],L1,G);k.stairs(-423.4,-421.4,IMM[0],IMM[1],L1,G,.75);
 k.wall(-445.3,1287,-427.2,1287,G,4.65);k.wall(-420.6,1287,-392.2,1287,G,4.65);k.wall(-405,1290.8,-392.2,1290.8,G,4.65);k.wall(-405,1290.8,-405,1329,G,4.65);k.wall(-445.3,1287,-445.3,1324,G,4.65);k.wall(-445.3,1324,-436.8,1324,G,4.65);
 k.room(-417.8,-406,1280.4,1286.9,G,'','',{h:4.6});k.sign('RESTROOMS',-412,G+2.6,1287.2,2.4,'s',2);k.box(C.teal,-412.6,-411.5,G,G+2.1,1287.05,1287.15,false);
 k.patch(C.carpet,-445.2,-405.1,1303.3,1328.9,G);k.hang('PASSPORT CONTROL',-425,G+3.7,1301,8,['n','s'],0);
 for(let i=0;i<8;i++){const x=-442.4+i*4.9;k.box(C.white,x-1,x+1,G,G+1.15,1315,1317.4);k.box(C.sky,x-1,x+1,G+1.15,G+2.1,1315,1315.06,true,true);k.box(C.wood,x-1.05,x+1.05,G+1.15,G+1.2,1314.9,1315.5,false);k.box(C.navy,x-.75,x+.75,G+2.5,G+2.9,1315.95,1316.05,false);k.sign(i<5?'ALL PASSPORTS':i<7?'MALDIVIANS':'E-GATES',x,G+2.7,1315.93,1.45,'n',2);
  for(const z of [1305,1308,1311])k.box(C.black,x+2.42,x+2.48,G,G+.95,z-.03,z+.03);k.box(C.sea,x+2.43,x+2.47,G+.88,G+.94,1305,1311);k.people.push([x+.2,G,1318.2,Math.PI]);if(i%2)k.people.push([x+.4,G,1313.4,0],[x+.2,G,1311.6,0]);}
 k.act('passport-in','SHOW YOUR PASSPORT',-425,G,1312,1e3,'Stamp! Welcome to the Maldives\nYour suitcase is straight ahead',{box:[-445,-405,1309,1315]});
 k.wall(-436.8,1324,-436.8,1445.6,G,4.65);k.wall(-421.8,1329,-421.8,1341.5,G,4.65);k.wall(-421.8,1329,-405,1329,G,4.65);k.wall(-421.8,1341.5,-403,1341.5,G,4.65);k.wall(-403,1341.5,-403,1357,G,4.65);k.wall(-406,1357,-403,1357,G,4.65);k.wall(-406,1357,-406,1457.6,G,4.65);
 k.hang('CUSTOMS',-429.3,G+3.6,1331,4,['n','s'],0);for(const x of [-434,-425]){k.box(C.steel,x-.8,x+.8,G,G+.8,1333,1338);k.box(C.gray,x-.9,x+.9,G,G+1.7,1334.4,1336.4);}
 k.patch(0xd2cdc3,-436.6,-406.2,1341.7,1457,G);k.wave(0x1f9c97,-436.6,-432.6,1329,1457,G+.012);for(let z=1351;z<1450;z+=20.6)k.column(-430.6,z,G,G+4.65,.5);
 k.box(C.dark,-436.6,-429.2,4.9,4.94,1342,1456,false);for(let x=-436;x<-429.4;x+=1.1)k.long([x,1342],[x,1456],(a,b)=>k.box(0xdfeeea,x-.05,x+.05,4.62+.1*Math.sin(x*3),4.9,a[1],b[1],false));
 [1356.4,1377.2,1397.2,1418,1439.5].forEach((z,i)=>{const w=i===4?-418:-428,s=z+3.4;   // the five belts
  k.box(C.steel,w,-406.4,G,G+.42,z,z+1.0);k.box(C.rubber,w,-406.4,G+.42,G+.46,z,z+1.0,false);k.box(C.steel,w,-406.4,G,G+.42,s-1,s);k.box(C.rubber,w,-406.4,G+.42,G+.46,s-1,s,false);k.box(C.steel,w,w+1,G,G+.42,z+1,s-1);k.box(C.rubber,w,w+1,G+.42,G+.46,z+1,s-1,false);k.box(C.steel,-407.6,-406.4,G,G+.42,s,z+13.6);k.box(C.rubber,-407.6,-406.4,G+.42,G+.46,s,z+13.6,false);
  k.box(C.black,w-1.1,w-.7,G,G+4.3,z+.9,z+2.5);for(const [d,o] of [['w',-1.13],['e',-.67]])k.sign('0'+(i+1),w+o,G+3.5,z+1.7,1.1,d,3);
  k.box(C.white,w+3,-408,G,G+.9,z+1.25,s-1.25);const cs=[C.red,C.sea,C.black,C.teal,C.orange,C.pink,C.navy,C.yellow];for(let j=0;j<9;j++){const x=w+1.6+j*2.2,zz=j%2?z+.5:s-.5;if(x>-408)break;k.box(cs[(j+i*3)%8],x-.36,x+.36,G+.46,G+.72+.1*(j%3),zz-.24,zz+.24,false);}
  k.box(C.navy,-424.6,-419.4,G+2.9,G+3.9,z+1.6,z+1.8,false);if(i<4){k.sign('BAGGAGE '+(i+1),-422,G+3.4,z+1.55,4.6,'n');k.sign('BAGGAGE '+(i+1),-422,G+3.4,z+1.85,4.6,'s');}else{k.sign('BAGGAGE 5',-416,G+3.2,z-.05,3.4,'n');}
  k.people.push([-430.4,G,z+4.6,2.6],[-425+i,G,z-1.1,.2]);k.act('bag'+i,'TAKE YOUR SUITCASE',(w-406)/2,G,z+1.7,1e3,'You have your suitcase!\nThe exit is at the end of the hall',{box:[w-2.4,-406,z-2.4,s+2.4]});});
 k.room(-443.4,-436.9,1386.4,1399.6,G,'','',{h:4.6});k.sign('TRAVEL SHOP',-436.66,G+2.9,1393,2.6,'e');k.sign('SIM CARDS',-436.66,G+2.9,1403.5,2.4,'e',2);k.sign('BAG SERVICE',-436.66,G+2.9,1415.8,2.4,'e',2);for(const z of [1393,1403.5,1415.8]){k.box(C.wood,-436.7,-435.9,G,G+1.05,z-2.4,z+2.4);k.box(C.navy,-436.72,-436.66,G+1.05,G+2.5,z-2.4,z+2.4,false);}
 for(let z=1346;z<1456;z+=12)for(const x of [-432.6,-414])k.lamp(x-.2,x+.2,z,z+7,x<-430?4.84:4.9);for(let z=1292;z<1328;z+=6)k.lamp(-442,-408,z,z+.3,4.9);
 yield;
 // the way out to the arrivals hall
 k.wall(-421.5,1457.6,-406,1457.6,G,4.65);k.wall(-421.5,1449,-421.5,1465.7,G,4.65);k.wall(-421.5,1449,-414,1449,G,4.65);k.wall(-414,1449,-414,1457.6,G,4.65);k.sign('RESTROOMS',-417.8,G+2.6,1448.85,2.4,'n',2);k.box(C.teal,-418.4,-417.2,G,G+2.1,1448.83,1448.9,false);k.wall(-436.8,1465.7,-421.5,1465.7,G,4.65);
 k.patch(0xbfe0c4,-436.7,-429.6,1443.6,1465.6,G);k.patch(0xf0c4bf,-429.4,-421.6,1443.6,1465.6,G);k.box(C.white,-429.65,-429.35,G,G+1.2,1447,1465);k.hang('NOTHING TO DECLARE',-433.2,G+3.4,1444.2,4.6,['n'],4);k.hang('GOODS TO DECLARE',-425.5,G+3.4,1444.2,4.6,['n'],5);for(const x of [-425.5]){k.box(C.steel,x-.8,x+.8,G,G+.85,1452,1458);}
 k.wall(-436.8,1458.4,-436.8,1476,G,4.65);k.bar(C.white,[-436.8,G+3,1445.6],[-436.8,G+3,1458.4],.18,1.65,false);k.sign('EXIT',-436.65,G+3.6,1452,3,'e',1);k.wall(-446,1441,-436.8,1441,G,4.65);k.wall(-446,1471,-436.8,1471,G,4.65);k.wall(-446,1436.7,-446,1447.4,G,4.65);k.wall(-446,1454,-446,1471,G,4.65);k.bar(C.white,[-446,G+3,1447.4],[-446,G+3,1454],.18,1.65,false);k.sign('ARRIVALS',-446.15,G+3.6,1450.7,3.6,'w',1);k.sign('WELCOME TO THE MALDIVES',-436.95,G+2.1,1465,5.6,'w');
 k.room(-453.4,-446,1425.5,1436.7,G,'w','CAFE',{h:4.6,floor:C.oak});k.box(C.wood,-448.8,-448.1,G,G+1.1,1427,1435);k.box(C.white,-446.8,-446.2,G,G+2,1427,1435);for(const z of [1427.5,1431,1434.5])k.table(-451.6,z,G);k.act('cafe','BUY ICE CREAM',-450,G,1431,3.4,'Ice cream! Eat it before it melts');
 k.box(C.white,-452.4,-447.8,G,G+1.08,1454,1457.6);k.box(C.teal,-452.5,-447.7,G+1.08,G+1.14,1453.9,1457.7);k.hang('INFORMATION',-450,G+3.1,1455.8,3,['n','s'],1);
 k.room(-454.6,-446.1,1460.6,1470.9,G,'n','GIFT SHOP',{h:4.6,shop:1,floor:C.oak});k.act('gift','BUY A TOY DOLPHIN',-450,G,1462.6,3,'A toy dolphin for you!');for(let i=0;i<7;i++)k.people.push([-448.4-(i%2)*1.3,G,1443+i*2.0>1452?1441.6:1443+i*2,1.4]);
 // seaplane check-in, along the slanting wall
 k.wall(-436.8,1476,-421,1476,G,4.65);k.wall(-421,1468,-421,1476,G,4.65);k.wall(-421,1468,-409.5,1468,G,4.65);k.wall(-409.5,1459.7,-409.5,1514,G,4.65);k.wall(-409.5,1514,-416.6,1520.8,G,4.65);k.hang('SEAPLANE CHECK-IN',-455.4,G+3.4,1472.5,4.6,['n'],1);k.sign('SEAPLANES',-429,G+3.4,1476.2,6,'s');
 ['SEAPLANES 1','SEAPLANES 2','SEAPLANES 3','SEAPLANES 4'].forEach((t,i)=>{const s=Math.SQRT1_2,x=-442.6+i*7.6,z=1491.8+i*7.6,P=(a,b)=>[x+s*a+s*b,z+s*a-s*b];const a=P(-3.6,1.2),b=P(3.6,1.2);k.bar(C.white,[a[0],G,a[1]],[b[0],G,b[1]],.8,1.05);k.bar(C.teal,[a[0],G+1.05,a[1]],[b[0],G+1.05,b[1]],.9,.06,false);const c=P(-3,.2),d=P(3,.2);k.bar(C.navy,[c[0],G+2.6,c[1]],[d[0],G+2.6,d[1]],.1,.8,false);const m=P(0,.3);k.sign(t,m[0],G+3,m[1],4,Math.PI*.75);k.people.push([...((q)=>[q[0],G,q[1]])(P(-1.5,.55)),Math.PI*.75],[...((q)=>[q[0],G,q[1]])(P(1,2.9)),-Math.PI*.25]);});
 for(const [x,z] of [[-430,1481],[-430,1484],[-423,1481],[-423,1484],[-416,1474]])k.seatsX(x,z,8,G,z%2?1:-1,C.teal);k.plant(-438,1479,G,1.3);k.plant(-411.5,1472,G,1.3);
 k.act('seaplane','GO TO THE SEAPLANES',-430,G,1500,1e3,'',{poly:[[-456,1477],[-411,1477],[-411,1512],[-418,1519],[-447,1489]]});
 for(let z=1476;z<1512;z+=7)k.lamp(-440+Math.max(0,z-1486),-412,z,z+.35,4.9);for(let z=1440;z<1460;z+=5)k.lamp(-453,-448,z,z+.35,4.9);
 // gates B: the bus gates, under the departures hall
 k.wall(-409.5,1459.7,-392.2,1459.7,G,4.65);k.wall(-409.5,1514,-404,1521,G,4.65);k.wall(-404,1521,-392.2,1521,G,4.65);k.room(-405.2,-400,1462.6,1470,G,'','RESTROOMS',{h:4.6,door:'w'});k.room(-409.4,-403.4,1489.8,1503.2,G,'','RESTROOMS',{h:4.6,door:'n'});
 for(const z of [1473,1482])k.seats(-405.6,z,8,G,-1);for(const z of [1473,1482])k.seats(-404.4,z,8,G,1);k.seats(-398,1509,9,G,1);k.stairs(-401,-398.4,BUS[0],BUS[1],G,L1);for(const d of DOORS)if(/GATE B/.test(d.name))k.hang(d.name,-393.6,G+3.1,d.z,2.6,['w'],1);k.hang('GATES A  ↑',-399.7,G+3.5,1505,3,['s'],1);for(let z=1463;z<1520;z+=8)k.lamp(-398,-394,z,z+.35,4.9);
 yield;
 // ================================================================ level 1: departures
 const holes=[rect(-426.4,-421.2,IMM[0]-.05,IMM[1]),rect(-401.1,-398.3,BUS[1],BUS[0]+.05)];
 k.floor([[-404.6,1178.2],[-392.1,1178.2],[-392.1,1625.9],[-411.9,1625.9],[-411.9,1526],[-448,1489.9],[-451,1489.9],[-457.9,1466],[-457.9,1280],[-433.2,1280],[-433.2,1250],[-404.6,1250]],L1,C.light,.32,holes);
 k.glass(-428,1250.15,-411.4,1250.15,L1,1.25);k.glass(-409.3,1250.15,-404.6,1250.15,L1,1.25);k.tiles([[-404.6,1178.2],[-392.1,1178.2],[-392.1,1625.9],[-411.9,1625.9],[-411.9,1526],[-448,1489.9],[-451,1489.9],[-457.9,1466],[-457.9,1280],[-433.2,1280],[-433.2,1250],[-404.6,1250]],L1,0xb0a99b,holes);k.glass(-457.9,1280.1,-449.9,1280.1,L1,1.25);k.glass(-446.5,1280.1,-445.7,1280.1,L1,1.25);k.glass(-443.7,1280.1,-433.2,1280.1,L1,1.25);k.wall(-433.2,1250,-433.2,1295.7,L1,4.6);k.wall(-453.6,1280.2,-453.6,1295.7,L1);k.wall(-453.6,1295.7,-450,1295.7,L1);k.wall(-433.2,1295.7,-411.8,1295.7,L1);
 k.patch(C.carpet,-449.9,-411.9,1295.8,1327,L1);k.wall(-450,1295.7,-450,1327,L1);k.wall(-450,1327,-442.2,1327,L1);k.wall(-411.8,1295.7,-411.8,1328,L1);k.wall(-411.8,1328,-407,1328,L1);k.hang('PASSPORT CONTROL',-442,L1+3.7,1293,7,['n','s'],0);k.plant(-452.4,1294.4,L1,1.2);k.plant(-434.6,1282,L1,1.2);
 for(let i=0;i<8;i++){const x=-447.2+i*4.75;k.box(C.white,x-1,x+1,L1,L1+1.15,1311,1313.4);k.box(C.sky,x-1,x+1,L1+1.15,L1+2.1,1311,1311.06,true,true);k.box(C.wood,x-1.05,x+1.05,L1+1.15,L1+1.2,1310.9,1311.5,false);k.box(C.navy,x-.75,x+.75,L1+2.5,L1+2.9,1311.95,1312.05,false);k.sign(i<5?'ALL PASSPORTS':i<7?'MALDIVIANS':'E-GATES',x,L1+2.7,1311.93,1.45,'n',2);
  for(const z of [1300,1303.5,1307])k.box(C.black,x+2.35,x+2.41,L1,L1+.95,z-.03,z+.03);k.box(C.sea,x+2.36,x+2.4,L1+.88,L1+.94,1300,1307);k.people.push([x+.2,L1,1314.2,Math.PI]);if(i%3===1)k.people.push([x+.3,L1,1309.6,0],[x+.1,L1,1307.8,0],[x+.4,L1,1306,0]);}
 k.act('passport-out','SHOW YOUR PASSPORT',-431,L1,1309,1e3,'Stamp! Have a nice trip\nNext: the security check',{box:[-450,-412,1305,1311]});
 k.wall(-442.2,1327,-442.2,1357,L1);k.glass(-407,1328,-407,1356.4,L1,3.4);k.hang('SECURITY',-424.6,L1+3.6,1334,6,['n','s'],0);k.patch(C.gray,-442,-407.2,1335.6,1351.9,L1);
 for(let i=0;i<6;i++){const x=-439+i*5.7;k.box(C.steel,x-.5,x+.5,L1,L1+.75,1337.5,1350.5);k.box(C.rubber,x-.42,x+.42,L1+.75,L1+.78,1337.5,1350.5,false);k.box(C.white,x-.75,x+.75,L1,L1+1.75,1342.5,1345.3);k.box(C.sea,x-.76,x+.76,L1+1.3,L1+1.5,1342.4,1345.4,false);for(const q of [1339,1340.4,1347.4,1349])k.box(C.gray,x-.3,x+.3,L1+.78,L1+.9,q-.4,q+.4,false);
  for(const s of [1.5,2.75])k.box(C.white,x+s-.12,x+s+.12,L1,L1+2.25,1343.4,1344.2);k.box(C.white,x+1.4,x+2.85,L1+2.25,L1+2.5,1343.4,1344.2,false);k.people.push([x+3.4,L1,1345.4,Math.PI]);if(i%2)k.people.push([x+1.3,L1,1339,0],[x+1.4,L1,1336.9,0]);}
 k.act('security','PUT YOUR BAG ON THE BELT',-424,L1,1340,1e3,'Beep... all clear!\nThe shops and gates are ahead',{box:[-442,-407,1336,1342.5]});
 k.wall(-442.2,1357,-420,1357,L1);k.wall(-420,1357,-420,1370.4,L1);k.wall(-412.2,1356.4,-412.2,1381,L1);k.room(-412.2,-407,1356.4,1380.5,L1,'','',{h:4.4});k.sign('RESTROOMS',-406.8,L1+2.6,1362,2.4,'e',2);k.sign('RESTROOMS',-406.8,L1+2.6,1375,2.4,'e',2);for(const z of [1362,1375])k.box(C.teal,-406.9,-406.8,L1,L1+2.1,z-.55,z+.55,false);
 for(let z=1358.4;z<1371;z+=1.5){const c=k.lamps++%2?C.glow:0x1f63d8;for(const x of [-419.8,-412.4])k.box(c,x-.12,x+.12,L1,L1+3.4,z-.35,z+.35);k.box(c,-419.9,-412.3,L1+3.4,L1+3.6,z-.35,z+.35,false);}k.patch(0x274a86,-419.6,-412.6,1358,1370.6,L1);   // the blue tunnel
 yield;
 // duty free: a winding path between the shops
 k.patch(C.sand,-453,-406.8,1370.6,1407.5,L1-.012);k.patch(C.sand,-446,-418.8,1407.5,1466,L1-.012);
 const tint=[0xe9c9c4,0xc7dbe6,0xd5e2c6,0xeedcb0,0xd9cbe4,0xbfe0da];let ti=0;const shop=(a,b,c,d,o,n)=>k.room(a,b,c,d,L1,o,n,{shop:1,floor:C.oak,h:3.7,back:tint[ti++%6]});
 shop(-447,-433.5,1370.4,1376.6,'s','FASHION');shop(-433.5,-420.2,1370.4,1375.8,'s','SKINCARE');shop(-448.8,-441.6,1382,1392,'e','BOUTIQUE');shop(-448.8,-441.6,1392,1403,'e','TRAVEL BAGS');shop(-448.8,-441.6,1403,1418,'e','SURF & SWIM');shop(-453.3,-441.4,1418,1429,'e','WATCHES');k.wall(-447,1376.6,-448.8,1382,L1);
 shop(-446,-439.6,1429,1440,'e','SUNGLASSES');shop(-446,-438.2,1440,1457,'e','ELECTRONICS');shop(-446,-438.4,1457,1466,'e','TOYS');shop(-446,-439.8,1466,1486,'e','MALDIVES GIFTS');
 for(const [p,t] of [[[[-439.6,1384],[-421,1378.6],[-436.8,1396.4],[-439.6,1396.6]],'PERFUME'],[[[-417.2,1383.8],[-414.9,1390],[-416.2,1398.6],[-421.4,1405.6],[-433.6,1406],[-435.6,1402]],'BEAUTY']]){k.floor(p,L1+.95,C.white,.95,[],C.oak);const m=p.reduce((s,q)=>[s[0]+q[0]/p.length,s[1]+q[1]/p.length],[0,0]);
  for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let q=.6;q<l-.4;q+=.8){const x=a[0]+(b[0]-a[0])*q/l,z=a[1]+(b[1]-a[1])*q/l,u=x+(m[0]-x)*.08,v=z+(m[1]-z)*.08,c=[C.pink,C.sky,C.yellow,C.teal,C.orange][k.lamps++%5];k.box(c,u-.09,u+.09,L1+.95,L1+1.25,v-.09,v+.09,false);}}
  k.box(C.white,m[0]-.7,m[0]+.7,L1+.95,L1+3,m[1]-.7,m[1]+.7);k.hang(t,m[0],L1+3.4,m[1],3.4,['n','s'],0);k.sign(t,m[0]-.72,L1+2.3,m[1],1.3,'w');k.sign(t,m[0]+.72,L1+2.3,m[1],1.3,'e');}
 shop(-412.6,-407,1381,1394,'w','BOUTIQUE');shop(-412.6,-407,1394,1407.4,'w','PERFUME');k.wall(-418.7,1407.7,-407,1407.7,L1);k.glass(-406.9,1380.5,-406.9,1407.7,L1,3.4);k.wall(-418.7,1407.7,-418.7,1475,L1);
 shop(-436,-430.4,1408,1414.6,'w','MAKE-UP');shop(-428.6,-418.9,1408,1415.6,'n','JEWELLERY');shop(-434.4,-422.6,1417,1428,'w','CHOCOLATE');shop(-434,-422.6,1428,1440,'w','BOOKS');shop(-433.2,-427.8,1440,1453,'w','SWEETS');shop(-433.4,-427.8,1453,1466,'w','SNACKS');k.wall(-422.6,1415.6,-422.6,1417,L1);k.wall(-433.8,1466,-433.8,1476.4,L1);k.wall(-433.8,1476.4,-418.7,1475,L1);
 k.act('shop','BUY A SMALL PRESENT',-430,L1,1420,1e3,'A small present for the family!',{box:[-447,-419,1376,1472]});k.act('toys','BUY A TOY PLANE',-439,L1,1461,3.2,'A toy plane in Lyzal Air colours!');
 for(let z=1378;z<1470;z+=6)k.lamp(-440.4+(z>1430?2:0),-438.6+(z>1430?2:0),z,z+3,L1+4.4);
 // food court, information and the kitchens along the slanting wall
 k.wall(-446,1486,-446,1491.6,L1);{const s=Math.SQRT1_2;k.wall(-438.6,1486.6,-405.1,1520.1,L1,4.4);[['MALDIVES CRAFTS',0],['INFORMATION',9.6],['RICE & CURRY',21.4],['BURGERS',32],['CHICKEN & CHIPS',41.4]].forEach(([t,a],i)=>{const x=-436.4+s*a,z=1488.8+s*a,P=(u,v)=>[x+s*u+s*v,z+s*u-s*v],p=P(-3.6,1.5),q=P(3.6,1.5),n=P(0,.18),c=P(-3.8,.3),d=P(3.8,.3);k.bar(i>1?C.red:C.teal,[c[0],L1+2.7,c[1]],[d[0],L1+2.7,d[1]],.5,.8,false);k.sign(t,...(w=>[w[0],L1+3.1,w[1]])(P(0,.58)),3.6,Math.PI*.75);k.bar(C.white,[p[0],L1,p[1]],[q[0],L1,q[1]],.7,1.05);k.bar(C.wood,[p[0],L1+1.05,p[1]],[q[0],L1+1.05,q[1]],.8,.06,false);if(i>1){const f=P(0,3.4);k.act('food'+i,['','','ORDER RICE & CURRY','ORDER A BURGER','ORDER CHICKEN & CHIPS'][i],f[0],L1,f[1],3.3,['','','Rice and curry. Yum!','A burger and juice. Yum!','Chicken and chips. Yum!'][i]);const e=P(.8,.75);k.people.push([e[0],L1,e[1],Math.PI*.75]);}});}
 k.patch(C.oak,-424,-407.4,1479,1496,L1);for(const [x,z] of [[-426,1480.5],[-422,1480.5],[-418,1480.5],[-414,1480.5],[-410,1480.5],[-422,1484.5],[-418,1484.5],[-414,1484.5],[-410,1484.5],[-417,1488.5],[-413,1488.5],[-409.6,1488.5],[-413,1492.5],[-409.6,1492.5],[-409.6,1496.5]]){k.table(x,z,L1);if((x+z)%4<1.5)k.people.push([x+.8,L1-.38,z,-Math.PI/2]);}k.plant(-428.6,1480,L1,1.3);k.hang('FOOD COURT',-407.2,L1+3.6,1486,5,['e','w'],0);
 yield;
 // the concourse and its gates
 k.wall(-404.6,1178.4,-404.6,1231.5,L1);k.wall(-409.3,1231.5,-404.6,1231.5,L1);k.wall(-409.3,1231.5,-409.3,1250,L1);k.wall(-411.4,1250,-409.3,1250,L1);k.wall(-411.4,1250,-411.4,1276,L1);k.wall(-411.4,1276,-407,1276,L1);k.wall(-407,1276,-407,1328,L1);k.sign('RESTROOMS',-411.25,L1+2.6,1260,2.4,'e',2);k.box(C.teal,-411.3,-411.2,L1,L1+2.1,1259.4,1260.6,false);
 k.wall(-405,1520,-405,1625.9,L1);for(const [z,t] of [[1534,'RESTROOMS'],[1564,'RESTROOMS'],[1586,'PRAYER ROOM'],[1608,'PRAYER ROOM']]){k.box(C.teal,-404.9,-404.82,L1,L1+2.1,z-.55,z+.55,false);k.sign(t,-404.8,L1+2.6,z,2.4,'e',2);}
 k.walkway(-404.6,-403,1276.4,1316.4,L1,1.1);k.walkway(-404.4,-402.8,1430,1470.8,L1,1.1);
 k.room(-399,-392.6,1288.2,1294,L1,'w','KIDS PLAY',{h:3,floor:C.green});k.room(-399.2,-392.4,1296,1306.6,L1,'w','COFFEE',{h:3,floor:C.oak});k.box(C.wood,-395.6,-394.9,L1,L1+1.1,1297.4,1305.4);for(const z of [1298.6,1302,1305.2])k.table(-397.6,z,L1);k.act('coffee1','BUY A JUICE',-397,L1,1301,3.6,'Fresh mango juice!');
 k.room(-399.4,-392.4,1371.6,1378.4,L1,'w','LAST SHOP',{shop:1,h:3,floor:C.oak});k.room(-399.4,-392.4,1425.3,1429,L1,'w','COFFEE',{h:3,floor:C.oak});k.box(C.wood,-397.6,-396.9,L1,L1+1.1,1425.8,1428.6);k.room(-399.4,-392.4,1429.4,1433.8,L1,'','BABY CARE',{h:3,door:'w'});k.room(-397.9,-392.4,1501.8,1506.5,L1,'w','CRAFTS',{shop:1,h:3,floor:C.oak});k.room(-400.8,-396.4,1509,1520,L1,'w','LAST SHOP',{shop:1,h:3,floor:C.oak});
 for(const z of [1289.8,1292.4])for(const [x,c] of [[-397.6,C.red],[-396,C.yellow],[-394.4,C.sky]])k.box(c,x-.4,x+.4,L1,L1+.35+.2*((x|0)%3+2)/2,z-.4,z+.4);
 k.wall(-398.4,1552.8,-392.2,1552.8,L1);k.wall(-398.4,1573.6,-392.2,1573.6,L1);k.wall(-398.4,1552.8,-398.4,1573.6,L1);k.glass(-400.9,1580,-400.9,1625.9,L1,2.6);k.hang('GATES A11 - A12',-402,L1+3.4,1576.6,4,['n'],1);
 for(const [a,b] of [[1188,1229],[1268,1282],[1312,1329],[1340,1352],[1382,1387],[1411,1419.6],[1457,1459],[1484,1489.6],[1527,1531],[1586,1602]]){k.patch(C.carpet,-399,-392.3,a,b,L1);for(let z=a+.6;z+5<b;z+=5.6)for(const [x,f] of [[-397.8,-1],[-396.7,1],[-394.3,-1]]){k.seats(x,z,8,L1,f);if((z*7+x|0)%5===0)k.people.push([x-f*.05,L1-.4,z+1.6+(z%2),f>0?-Math.PI/2:Math.PI/2]);}}
 for(let z=1184;z<1622;z+=14.4){k.box(C.white,-400.3,-399.7,L1,z>1254&&z<1262?9.6:13.6,z-.3,z+.3);k.lamp(-402.2,-401.6,z+2,z+10,L1+4.35);k.bar(C.steel,[-401.9,L1+4.4,z+2],[-401.9,L1+4.4,z+10],.06,.06,false);}
 PIERS.forEach((p,i)=>{const n='GATE A'+String(i*2+1).padStart(2,'0')+' - A'+String(i*2+2).padStart(2,'0');k.hang(n,-400.4,L1+3.5,p+1.8,4.6,['n','s'],1);k.box(C.teal,-396,-395,L1,L1+1.1,p+4.6,p+7);k.box(C.white,-396.1,-394.9,L1+1.1,L1+1.16,p+4.5,p+7.1,false);k.people.push([-394.4,L1,p+5.8,-Math.PI/2]);k.hang('ARRIVALS  ↑  LEVEL 2',-393.6,L1+2.7,p-2.1,2.3,['s'],2);
  k.stairs(-394.8,-392.5,p-2.4,p-13.2,L1,L2);});
 k.hang('← SHOPS & FOOD',-403,L1+3.5,1474,4,['n','s'],1);
 for(const z of [1410.5,1413.5,1421.5,1424.5,1427.5,1441,1444,1447])k.seatsX(-415.4,z,12,L1,z%2?-1:1,C.teal);k.patch(C.green,-416.6,-407.2,1450.8,1460.6,L1);for(const [x,z,c] of [[-414,1453,C.red],[-411.6,1455,C.yellow],[-409.4,1452.6,C.sky],[-413.4,1458,C.orange],[-410,1458.4,C.pink]])k.box(c,x-.6,x+.6,L1,L1+.7,z-.6,z+.6);k.hang('KIDS PLAY',-407.2,L1+2.9,1455.6,2.6,['e'],2);for(const z of [1462.6,1465.6,1468.6])k.seatsX(-415.4,z,12,L1,z%2?-1:1);
 yield;
 // ================================================================ mezzanine: two small terraces over the seats
 const mz=[rect(-418.6,-413.4,1419.5,1439),rect(-413.4,-406.8,1411,1419.5),rect(-416.2,-413.4,1411,1419.5),rect(-413.4,-406.8,1430.6,1439)];for(const p of mz)k.floor(p,MZ,C.oak,.22);
 k.stairs(-418.4,-416.4,1410,1419.4,L1,MZ);k.stairs(-418.4,-416.4,1448.5,1439.1,L1,MZ);k.rails(mz,MZ,1.15,(x,z)=>x<-416.3&&(Math.abs(z-1419.5)<.3||Math.abs(z-1439)<.3));for(const [x,z] of [[-411,1414],[-409,1417],[-414.6,1423],[-414.6,1428],[-414.6,1433],[-410.6,1433],[-409,1436.8]])k.table(x,z,MZ);k.plant(-407.8,1412,MZ);
 // ================================================================ level 2: arrivals and the lounge
 const l2=[rect(-432.6,-411,1254,1273),rect(-429.6,-422.5,1273,1284.6),rect(-432.6,-428,1284.6,1502),rect(-411,-392.1,1258.4,1264.2),...[1331.4,1403.6,1475.4].map(z=>rect(-428,-392.1,z,z+4.6)),[[-432.6,1502],[-428,1502],[-407.9,1522.1],[-407.9,1526],[-411.8,1526],[-432.6,1505.2]],rect(-411.8,-407.9,1526,1625.8),rect(-407.9,-392.1,1547.4,1552.6),rect(-407.9,-392.1,1619.6,1624.8)];
 const st=[1258.4,1331.4,1403.6,1475.4,1547.4,1619.6];PIERS.forEach((p,i)=>l2.push(rect(-397.2,-395,p-15.2,st[i]),rect(-395,-392.1,p-15.2,p-13.2)));
 l2.forEach((p,i)=>k.floor(p,L2,i<11?C.carpet:C.light,.28));k.rails(l2,L2,1.3,(x,z)=>x>-392.4||PIERS.some(p=>x>-394.95&&Math.abs(z-(p-13.2))<.3)||x<-429.7&&Math.abs(z-1273)<.3);
 k.stairs(-432.4,-431,ARR[0],ARR[1],L2,L1);k.stairs(-430.7,-429.7,ARR[0],ARR[1],L2,L1,.75);k.wall(-420,1273,-420,1295.7,L1);k.wall(-433.2,1272.8,-420,1272.8,L1);k.glass(-420.9,1277.2,-420.9,1289,L1,1.2);k.glass(-426.6,1277.2,-426.6,1289,L1,1.2);k.glass(-426.6,1289.2,-420.9,1289.2,L1,1.2);k.hang('PASSPORT CONTROL ↓',-423.8,L1+3,1276.4,3.6,['n','s'],1);
 k.hang('PASSPORT CONTROL ↓',-431,L2+3,1272,3.2,['n'],1);k.hang('← PASSPORT CONTROL',-430.3,L2+3,1329,3.2,['s'],1);k.hang('← PASSPORT CONTROL',-430.3,L2+3,1401.5,3.2,['s'],1);k.hang('← PASSPORT CONTROL',-430.3,L2+3,1473.4,3.2,['s'],1);k.hang('← PASSPORT CONTROL',-409.8,L2+3,1545.5,3.2,['s'],1);
 for(const [a,b,d] of [[1290.4,1303,-428],[1311,1323,-428],[1481,1494,-428]]){k.floor(rect(-427.9,-420.2,a,b),L2,C.light,.28);k.room(-427.9,-420.2,a,b,L2,'','RESTROOMS',{h:3,door:'w'});}
 k.floor([[-418.2,1337],[-403,1337],[-403,1365],[-398.6,1365],[-398.6,1371],[-403,1371],[-403,1402.8],[-418.2,1402.8]],L2,C.oak,.28);k.rails([[[-418.2,1337],[-403,1337],[-403,1365],[-398.6,1365],[-398.6,1371],[-403,1371],[-403,1402.8],[-418.2,1402.8]]],L2,1.3,()=>false);
 for(const y of [L1,L2]){k.box(C.steel,-399.2,-398.8,y,y+2.6,1365.4,1370.6);k.box(C.steel,-402,-399.2,y,y+2.6,1365.2,1365.4);k.box(C.steel,-402,-399.2,y,y+2.6,1370.6,1370.8);k.hang('LIFT',-401.8,y+2.8,1368,1.6,['w','e'],1);}
 k.act('lift-up','LIFT UP TO THE LOUNGE',-401.4,L1,1368,2.8,'',{to:[-402.8,L2+.05,1368]});k.act('lift-down','LIFT DOWN TO THE GATES',-401.4,L2,1368,2.8,'',{to:[-402.8,L1+.05,1368]});k.sign('LOUNGE',-403.2,L2+2.6,1368,0.01,'w');k.hang('LYZAL LOUNGE',-410.5,L2+2.9,1368,4.4,['n','s'],0);
 for(let z=1341;z<1401;z+=7.4){if(Math.abs(z-1368)<4)continue;for(const x of [-415.4,-407.4]){k.box(C.navy,x-1,x+1,L2,L2+.42,z-.45,z+.45);k.box(C.navy,x-1,x+1,L2+.42,L2+.85,z+.3,z+.45,false);k.box(C.sea,x-1,x+1,L2,L2+.42,z+2.0,z+2.9);k.box(C.sea,x-1,x+1,L2+.42,L2+.85,z+2.75,z+2.9,false);k.box(C.oak,x-.5,x+.5,L2,L2+.4,z+.9,z+1.6);}k.plant(-411.4,z+1,L2,.9);}
 k.box(C.wood,-417.8,-416.9,L2,L2+1.1,1364,1372);k.act('lounge','TAKE A SNACK',-416,L2,1368,3,'Fruit and biscuits. Help yourself!');
 k.act('welcome','',0,0,0,0,'');
}
// ------------------------------------------------------------------ one picture for all signs
const STYLES=[['#0e4f5e','#f4fbfb'],['#f3c52f','#16202a'],['#f4f2ec','#12404b'],['#15191d','#f7d23a'],['#1f8a4c','#ffffff'],['#c4342c','#ffffff']];
function atlas(list){
 const key=s=>s.style+s.text,cells=new Map(),W=1024,cw=256,ch=48,num=list.filter(s=>s.style===3),rest=list.filter(s=>s.style!==3);
 for(const s of rest)if(!cells.has(key(s)))cells.set(key(s),{s,i:cells.size});const rows=Math.ceil(cells.size/4),nr=Math.ceil(new Set(num.map(key)).size/16),H=Math.min(2048,Math.ceil((rows*ch+nr*ch)/64)*64);
 const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');g.textAlign='center';g.textBaseline='middle';
 const draw=(s,x,y,w)=>{const [b,f]=STYLES[s.style];g.fillStyle=b;g.fillRect(x,y,w,ch);g.fillStyle=f;let z=w<100?34:32;g.font='bold '+z+'px "Barlow Condensed",sans-serif';while(g.measureText(s.text).width>w-14&&z>12)g.font='bold '+(--z)+'px "Barlow Condensed",sans-serif';g.fillText(s.text,x+w/2,y+ch/2+2);};
 for(const q of cells.values()){const x=q.i%4*cw,y=Math.floor(q.i/4)*ch;q.uv=[x/W,1-(y+ch)/H,(x+cw)/W,1-y/H];draw(q.s,x,y,cw);}
 let n=0;for(const s of num)if(!cells.has(key(s))){const x=n%16*64,y=rows*ch+Math.floor(n/16)*ch;n++;cells.set(key(s),{uv:[x/W,1-(y+ch)/H,(x+64)/W,1-y/H]});draw(s,x,y,64);}
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.generateMipmaps=false;t.minFilter=T.LinearFilter;t.anisotropy=2;t.onUpdate=()=>{c.width=c.height=1;t.onUpdate=null;};return {t,uv:s=>cells.get(key(s)).uv};
}
function signMesh(list){
 if(typeof document==='undefined'||!list.length)return null;const A=atlas(list),pos=[],uv=[],idx=[];
 for(const s of list){const a=typeof s.dir==='number'?s.dir:{s:0,e:Math.PI/2,n:Math.PI,w:-Math.PI/2}[s.dir],h=s.style===3?s.w*.75:s.w*.1875,cx=Math.cos(a),cz=-Math.sin(a),n=pos.length/3,u=A.uv(s);for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]]){pos.push(s.x+cx*i*s.w/2,s.y+j*h/2,s.z+cz*i*s.w/2);uv.push(i<0?u[0]:u[2],j<0?u[1]:u[3]);}idx.push(n,n+1,n+2,n,n+2,n+3);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);const m=new T.Mesh(g,new T.MeshBasicMaterial({map:A.t}));m.name='T1_signs';return m;
}
function person(){   // plain figures, no faces
 const make=f=>{const k=new Kit();f((c,...a)=>k.box(c,...a,false));return geo([...k.parts.values()][0]);};
 const all=[],b=(...a)=>all.push(a);b(0x35404a,-.17,-.02,0,.78,-.09,.09);b(0x35404a,.02,.17,0,.78,-.09,.09);b(0xffffff,-.23,.23,.78,1.38,-.13,.13);b(0xffffff,-.32,-.24,.80,1.34,-.07,.07);b(0xffffff,.24,.32,.80,1.34,-.07,.07);b(0xb98363,-.11,.11,1.42,1.68,-.11,.11);b(0x2b2018,-.12,.12,1.62,1.74,-.13,.12);
 return [make(p=>all.filter(a=>a[0]===0xffffff).forEach(a=>p(...a))),make(p=>all.filter(a=>a[0]!==0xffffff).forEach(a=>p(...a)))];
}
function geo(p){const g=new T.BufferGeometry(),n=p.pos.length/3;g.setAttribute('position',new T.BufferAttribute(new Float32Array(p.pos),3));g.setAttribute('color',new T.BufferAttribute(new Uint8Array(p.col),4,true));g.setIndex(new T.BufferAttribute(n>65535?new Uint32Array(p.idx):new Uint16Array(p.idx),1));return g;}
/** The inside of the terminal. load() builds it at once, tick() a little per picture, drop() gives everything back. */
export function createInterior({group,airportWalk,plan:layout=plan,offset=null}){
 let kit=null,gen=null,ready=false,meshes=[],walls=[],mats=[],queue=null;
 const paint=()=>{const v={vertexColors:true,fog:true},a=new T.MeshBasicMaterial({...v,name:'T1_inside'}),b=new T.MeshBasicMaterial({...v,name:'T1_glass',transparent:true,opacity:.26,depthWrite:false});mats=[a,b];};
 function begin(){kit=new Kit();gen=layout(kit);paint();}
 function mesh([,p]){const glass=p.kind==='g'||p.kind==='G',g=geo(p);p.pos=p.col=p.idx=null;const m=new T.Mesh(g,mats[glass?1:0]);m.name='T1_'+p.kind;m.matrixAutoUpdate=false;group.add(m);m.updateMatrixWorld(true);meshes.push(m);if(p.kind==='S'||p.kind==='G'){g.computeBoundsTree?.();airportWalk.push(m);walls.push(m);}}
 function finish(){
  const s=signMesh(kit.signs.filter(q=>q.w>.1));if(s){group.add(s);meshes.push(s);mats.push(s.material);}
  const o=new T.Object3D(),cs=[0x2b8f97,0xe9e6df,0xd4a03c,0xc2574b,0x4c7fb0,0x7a9c5b,0xcf8fa3,0x55606b].map(c=>new T.Color(c));
  person().forEach((g,part)=>{const im=new T.InstancedMesh(g,mats[0],kit.people.length);kit.people.forEach(([x,y,z,a],i)=>{o.position.set(x,y,z);o.rotation.y=a;const q=.94+.1*((i*7)%5)/5;o.scale.set(q,q,q);o.updateMatrix();im.setMatrixAt(i,o.matrix);if(!part)im.setColorAt(i,cs[(i*5+(i>>2))%8]);});im.name='T1_people';im.frustumCulled=false;group.add(im);meshes.push(im);});
  if(offset){const [a,b]=offset;for(const q of kit.actions){q.x+=a;q.z+=b;if(q.box)q.box=[q.box[0]+a,q.box[1]+a,q.box[2]+b,q.box[3]+b];if(q.to)q.to=[q.to[0]+a,q.to[1],q.to[2]+b];}for(const m of kit.moves){m.x0+=a;m.x1+=a;m.z0+=b;m.z1+=b;const d=m.alongX?a:b;m.a+=d;m.b+=d;}}
  kit.signs=null;kit.parts=null;ready=true;}
 function step(){if(gen){if(gen.next().done){gen=null;queue=[...kit.parts];}return true;}if(queue?.length){mesh(queue.shift());return true;}if(queue){queue=null;finish();}return false;}
 return {
  get ready(){return ready;},get actions(){return ready?kit.actions:[];},get moves(){return ready?kit.moves:[];},
  detail(on){if(ready)for(const m of meshes)if(/^T1_(s|g|people|signs)$/.test(m.name))m.visible=on;},
  load(){if(ready)return;if(!kit)begin();while(!ready)step();},
  tick(){if(ready)return;if(!kit)begin();const t=performance.now();do step();while(!ready&&performance.now()-t<4);},
  drop(){if(!kit)return;for(const m of walls){const i=airportWalk.indexOf(m);if(i>=0)airportWalk.splice(i,1);}for(const m of meshes){m.removeFromParent();m.geometry.disposeBoundsTree?.();m.geometry.dispose();m.dispose?.();}for(const m of mats){m.map?.dispose();m.dispose();}kit=gen=queue=null;meshes=[];walls=[];mats=[];ready=false;},
  stats(){let t=0,b=0;for(const m of meshes){t+=(m.geometry.index?.count||0)/3*(m.count||1);for(const a of [...Object.values(m.geometry.attributes),m.geometry.index])b+=a?.array.byteLength||0;}return {meshes:meshes.length,triangles:t,bytes:b,people:kit?.people.length||0,actions:kit?.actions.length||0};}};
}
