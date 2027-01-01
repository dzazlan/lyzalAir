// The ground, the sea and every building, from layout.json (real map outlines) plus hand-made shapes for the landmarks.
import * as THREE from 'three';
import {Kit,patch,pairs,area,hex,U,bldMat} from './kit.js?v=4';
const {sin,cos,PI,hypot,max,min,floor,abs,round,atan2}=Math;
export const RX=212,THN=-1862,THS=734,ENDN=-2302,ENDS=1098,T1Z=[551,636,724,807,890,974];
export const W={white:hex('#eceae4'),off:hex('#d5d5d0'),grey:hex('#9aa0a2'),dark:hex('#3b4448'),steel:hex('#b4babd'),conc:hex('#bdb9ae'),yellow:hex('#f3b81f'),red:hex('#c8372d'),blue:hex('#2a6ea8'),teal:hex('#157f8a'),navy:hex('#16344a'),black:hex('#15191b'),wood:hex('#a47c52'),thatch:hex('#a98a5c'),lamp:hex('#fff0cf'),rock:hex('#8a857b'),glass:hex('#0c1a20')};
const rng=s=>()=>{s=s*16807%2147483647;return s/2147483647};
export function ground(kind,rings,y,order,rw=[212,-1862,734,29]){const gl=v=>{const q=(+v).toFixed(1);return v<0?'('+q+')':q};const k=new Kit();for(const r of rings){const R=r.map(pairs);k.flat(R[0],y,[1,1,1],0,R.slice(1))}
  const g=k.geo();g.deleteAttribute('color');g.deleteAttribute('aF');const m=patch(new THREE.MeshStandardMaterial({roughness:.95}),{key:'g'+kind+(kind===1?rw.join():''),fb:`
   vec2 q=vW.xz;float n1=texture2D(noise,q/420.).r,n2=texture2D(noise,q/61.).g,n3=texture2D(noise,q/9.).b,px=fwidth(q.x)+fwidth(q.y),fine=exp(-px*.9);vec3 a;
  #if ${kind}==0
   float n0=texture2D(noise,q/1370.+.2).g;float gr=smoothstep(.34,.66,n0*.4+n1*.35+n2*.25+(n3-.5)*.3*fine);vec3 sand=vec3(.43,.38,.25),grass=mix(vec3(.13,.21,.06),vec3(.22,.27,.09),n2);a=mix(sand,grass,.35+.65*gr)*(.82+.36*n3*fine+.18*(1.-fine));
  #elif ${kind}==1
   a=vec3(.085,.09,.097)*(.78+.5*n2);float cx=abs(q.x-${gl(rw[0])}),t1=q.y-${gl(rw[1])},t2=${gl(rw[2])}-q.y;float w=smoothstep(40.,260.,t1)*smoothstep(1100.,420.,t1)+smoothstep(40.,260.,t2)*smoothstep(1100.,420.,t2);
   float st=texture2D(noise,vec2(q.x*.13,q.y*.0023)).b;a*=1.-.62*w*(exp(-pow((cx-4.8)/3.2,2.))+.3*exp(-pow(cx/9.,2.)))*(.3+st);a*=1.+.5*smoothstep(${gl(rw[3]-3.5)},${gl(rw[3]-2)},cx);a*=.95+.1*step(.5,fract(q.y/60.));
  #elif ${kind}==2
   a=vec3(.175,.178,.178)*(.80+.42*n2);a*=.96+.08*step(.5,fract(q.y/45.));
  #elif ${kind}==3
   a=vec3(.47,.455,.42)*(.84+.3*n2);vec2 c=floor(q/7.5),g=abs(fract(q/7.5)-.5)*7.5;a*=.94+.11*h21(c);float j=min(3.75-g.x,3.75-g.y);a*=1.-.42*(1.-smoothstep(.04,.07+px*.7,j))*exp(-px*2.2);a*=1.-.20*smoothstep(.55,.85,texture2D(noise,q/83.+.3).g)*texture2D(noise,q/7.).b*1.6;
  #elif ${kind}==4
   a=vec3(.13,.135,.14)*(.85+.3*n2);
  #elif ${kind}==5
   a=vec3(.50,.48,.43)*(.85+.3*n2);
  #else
   a=mix(vec3(.50,.46,.38),vec3(.20,.29,.11),smoothstep(.45,.62,n1*.5+n2*.5));
  #endif
   diffuseColor.rgb=a;`});
  m.polygonOffset=order>0;m.polygonOffsetFactor=-order;m.polygonOffsetUnits=-order*6;m.userData.flat=1;const o=new THREE.Mesh(g,m);o.receiveShadow=true;o.renderOrder=order;return o}

// painted text on the ground. rot: 0 reads from the south
export function paint(txt,x,z,w,h,rot,color='#dedcd6'){const c=document.createElement('canvas');c.height=128;c.width=round(128*w/h);const g=c.getContext('2d');g.fillStyle=color;g.textAlign='center';g.textBaseline='middle';g.font='800 128px Overpass,Arial';const s=min(1,c.width*.96/g.measureText(txt).width);g.translate(c.width/2,72);g.scale(s,1.22);g.fillText(txt,0,0);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;const m=patch(new THREE.MeshStandardMaterial({map:t,transparent:true,roughness:.8,polygonOffset:true,polygonOffsetFactor:-9,polygonOffsetUnits:-70}),{key:'pt'});
  const o=new THREE.Mesh(new THREE.PlaneGeometry(w,h).rotateX(-PI/2),m);o.position.set(x,.02,z);o.rotation.y=rot;o.receiveShadow=true;o.renderOrder=9;return o}

export function sign(txt,w,h,fg,bg,glow=.6){const c=document.createElement('canvas');c.width=1024;c.height=round(1024*h/w);const g=c.getContext('2d');if(bg){g.fillStyle=bg;g.fillRect(0,0,1024,c.height)}g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';let s=c.height*.8;g.font=`800 ${s}px Overpass,Arial`;const q=g.measureText(txt).width;if(q>980){s*=980/q;g.font=`800 ${s}px Overpass,Arial`}g.fillText(txt,512,c.height*.55);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;const m=new THREE.MeshStandardMaterial({map:t,emissiveMap:t,emissive:0xffffff,emissiveIntensity:.15,transparent:true,roughness:.6});m.userData.sign=glow;const o=new THREE.Mesh(new THREE.PlaneGeometry(w,h),m);o.renderOrder=21;return o}

export function shore(k,ring,w=5,C=W.rock){const R=pairs(ring),A=area(R)>0?1:-1,n=R.length,N=R.map((p,i)=>{const a=R[(i+n-1)%n],b=R[(i+1)%n];let nx=(b[1]-a[1])*A,nz=-(b[0]-a[0])*A;const l=hypot(nx,nz)||1;return[nx/l,nz/l]});
  for(let i=0;i<n;i++){const j=(i+1)%n,a=R[i],b=R[j],o=(p,m,d)=>[p[0]+m[0]*d,p[1]+m[1]*d],c=o(a,N[i],w),d=o(b,N[j],w);const s=.85+((i*37)%10)*.03,CC=C.map(v=>v*s);const q=[[a[0],0,a[1]],[c[0],-3.4,c[1]],[d[0],-3.4,d[1]],[b[0],0,b[1]]];A>0?k.quad(q[3],q[2],q[1],q[0],CC):k.quad(q[0],q[1],q[2],q[3],CC)}}

// generic building from its outline
export function house(k,b,i){const R=pairs(b.p),A=abs(area(R)),metal=b.st===8||b.st===13,wc=b.w.map(v=>(v/255)**2.1),rc=b.r.map(v=>(v/255)**2.1),h=b.h;
  k.wall(R,0,h,wc,metal?3:A>90?1:5,i*.37);
  if(b.roof&&R.length===4){const e0=hypot(R[1][0]-R[0][0],R[1][1]-R[0][1]),e1=hypot(R[2][0]-R[1][0],R[2][1]-R[1][1]),Q=e0>=e1?R:[R[1],R[2],R[3],R[0]],hh=min(metal?4:3,min(e0,e1)*.14),m0=[(Q[0][0]+Q[3][0])/2,(Q[0][1]+Q[3][1])/2],m1=[(Q[1][0]+Q[2][0])/2,(Q[1][1]+Q[2][1])/2],P=(p,y)=>[p[0],y,p[1]];
    const up=(a,b,c,d)=>{const ny=(b[2]-a[2])*(d[0]-a[0])-(b[0]-a[0])*(d[2]-a[2]);ny>0?k.quad(a,b,c,d,rc,3,i):k.quad(b,a,d,c,rc,3,i)};up(P(Q[0],h),P(Q[1],h),P(m1,h+hh),P(m0,h+hh));up(P(Q[2],h),P(Q[3],h),P(m0,h+hh),P(m1,h+hh));
    for(const[a,c,m]of[[Q[3],Q[0],m0],[Q[1],Q[2],m1]]){k.tri(P(a,h),P(c,h),P(m,h+hh),wc);k.tri(P(c,h),P(a,h),P(m,h+hh),wc)}
  }else{k.flat(R,h-.5,rc);k.wall(R.map(p=>p),h-.02,h+.55,W.off);const r=rng(i+5);if(A>200){let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const p of R){x0=min(x0,p[0]);x1=max(x1,p[0]);z0=min(z0,p[1]);z1=max(z1,p[1])}
    const inn=(x,z)=>{let c=false;for(let i=0,j=R.length-1;i<R.length;j=i++)if((R[i][1]>z)!==(R[j][1]>z)&&x<(R[j][0]-R[i][0])*(z-R[i][1])/(R[j][1]-R[i][1])+R[i][0])c=!c;return c};
    for(let n=0;n<min(26,A/130);n++){const x=x0+r()*(x1-x0),z=z0+r()*(z1-z0),a=1+r()*1.6,c=1+r()*1.4;if([[a,c],[-a,c],[a,-c],[-a,-c]].every(o=>inn(x+o[0]*1.5,z+o[1]*1.5))){k.box(x-a,h-.5,z-c,x+a,h+.4+r(),z+c,W.off,0,W.steel);if(r()>.5)k.cyl(x,z,h+.4,h+1.5,.6,.6,W.dark,8)}}}}}

export function palms(spots){const r=rng(5);
  const t=new Kit(),G1=hex('#4f7a2c'),G2=hex('#6b8f35');for(let i=0;i<5;i++)t.cyl(i*i*.035,0,i*1.7,(i+1)*1.7,.24-i*.02,.22-i*.02,hex('#8d7a60'),6,0,false);for(let j=0;j<11;j++){const a=j*2.399,l=3.3+(j%3)*.5,up=.7-(j%4)*.35,c=cos(a),s=sin(a),x=.6,y=8.5;const P=(r,h,w)=>[[x+c*r-s*w,y+h,s*r+c*w],[x+c*r+s*w,y+h,s*r-c*w]];const A=P(.2,0,.12),B=P(l*.5,up,.62),C=P(l,up-1.7,.1),q=j%2?G1:G2;t.quad(A[0],B[0],B[1],A[1],q);t.quad(A[1],B[1],B[0],A[0],q);t.quad(B[0],C[0],C[1],B[1],q);t.quad(B[1],C[1],C[0],B[0],q)}
  const im=new THREE.InstancedMesh(t.geo(),bldMat,spots.length),M=new THREE.Matrix4(),Q=new THREE.Quaternion(),Y=new THREE.Vector3(0,1,0);spots.forEach((p,i)=>{Q.setFromAxisAngle(Y,r()*6.28);M.compose(new THREE.Vector3(p[0],0,p[1]),Q,new THREE.Vector3(p[2],p[2],p[2]));im.setMatrixAt(i,M)});im.castShadow=im.receiveShadow=true;im.renderOrder=20;im.frustumCulled=false;return im}

export const rand=rng;
export function lamps(P,C,Z){
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setAttribute('sz',new THREE.Float32BufferAttribute(Z,1));
  const m=new THREE.ShaderMaterial({uniforms:{night:U.night,px:U.px||(U.px={value:800})},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,vertexShader:'attribute vec3 color;attribute float sz;uniform float night,px;varying vec3 c;varying float k;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;float s=sz*px/-p.z*(.5+night);k=min(1.,s/2.);gl_PointSize=clamp(s,2.,40.);c=color;}',fragmentShader:'uniform float night;varying vec3 c;varying float k;void main(){float d=length(gl_PointCoord-.5)*2.;float a=exp(-d*d*5.)+exp(-d*d*30.);gl_FragColor=vec4(c*a*k*mix(.25,1.25,night),1.);}'});
  const o=new THREE.Points(g,m);o.frustumCulled=false;o.renderOrder=30;return o}
