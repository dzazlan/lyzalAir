// Lines laid over the world while flying: the lane on the water, the way down to it, the taxi route, rings, names of places. Thin and white, and gone when the player turns them off.
// It is a 2D canvas above the picture. What the aircraft hides is cut out again, so the lines seem to lie behind it.
import * as THREE from './lib/three.module.js';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),ss=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)},SLOPE=Math.tan(3.5*Math.PI/180);
export function guide(ctx,cv,words){
  const x=cv.getContext('2d'),v=new THREE.Vector3,m=new THREE.Matrix4;let W=1,H=1,k=1,px=1,py=1,clean=true,shown=0;const G={lane:true,names:true};
  G.size=()=>{W=innerWidth;H=innerHeight;k=Math.min(devicePixelRatio||1,matchMedia('(pointer:coarse)').matches?1.6:2);cv.width=Math.round(W*k);cv.height=Math.round(H*k)};G.size();
  // a world point -> [x,y css px, metres away], or null behind the camera
  const P=(X,Y,Z)=>{v.set(X-ctx.org.X,Y,Z-ctx.org.Z).applyMatrix4(ctx.cam.matrixWorldInverse);const d=-v.z;return d<.5?null:[(v.x*px/d+1)*W/2,(1-v.y*py/d)*H/2,d]};
  // a line in the world: cut in pieces so that one that starts behind the camera is still drawn, and thinner far away
  const line=(X0,Y0,Z0,X1,Y1,Z1,w,a,n=12)=>{let p=P(X0,Y0,Z0);for(let i=1;i<=n;i++){const t=i/n,q=P(X0+(X1-X0)*t,Y0+(Y1-Y0)*t,Z0+(Z1-Z0)*t);if(p&&q&&!(p[0]<-W&&q[0]<-W)&&!(p[0]>2*W&&q[0]>2*W)){const d=Math.min(p[2],q[2]);x.globalAlpha=a*(1-ss(4000,9000,d)*.8);x.lineWidth=clamp(w*(180/(d+60)),.9,w);x.beginPath();x.moveTo(p[0],p[1]);x.lineTo(q[0],q[1]);x.stroke()}p=q}};
  const dot=(X,Y,Z,r,a)=>{const p=P(X,Y,Z);if(!p||p[0]<-9||p[0]>W+9||p[1]<-9||p[1]>H+9)return;const q=clamp(r*H/p[2],1.1,3.4);x.globalAlpha=a*(1-ss(5000,9000,p[2])*.7);x.beginPath();x.arc(p[0],p[1],q,0,6.29);x.fill()};
  const wid=new Map,tw=(f,t)=>{const id=f+t;let w=wid.get(id);if(w===undefined){w=x.measureText(t).width;wid.set(id,w)}return w};
  // the outline of the aircraft: surfaces (corners, then thickness) and tubes (two ends, thickness), metres in its own axes, measured on plane.js
  const PARTS=[[[0,1.15,-.6],[9.9,1.5,-.4],[9.9,1.5,1.4],[0,1.15,1.5],.3],[[0,1.15,-.6],[-9.9,1.5,-.4],[-9.9,1.5,1.4],[0,1.15,1.5],.3],[[-3.15,1.35,7.7],[3.15,1.35,7.7],[3.15,1.35,9.3],[-3.15,1.35,9.3],.2],[[0,.8,6.2],[0,3.64,8.5],[0,3.64,9.7],[0,.4,9.7],.24],
    [[0,.45,-5.2],[0,.5,4],1.8],[[0,.5,4],[0,.8,9.6],1.1],[[-1.95,-2.35,-5],[-1.95,-2.35,4.8],1.1],[[1.95,-2.35,-5],[1.95,-2.35,4.8],1.1],[[-2.75,.8,-2.4],[-2.75,.9,1],1],[[2.75,.8,-2.4],[2.75,.9,1],1]],b0=new THREE.Vector3;
  const cut=()=>{const c=ctx.game.cam,ac=ctx.ac;if(c==='cockpit'||c==='window'||c==='wing')return;x.globalCompositeOperation='destination-out';x.globalAlpha=1;x.lineCap=x.lineJoin='round';x.strokeStyle=x.fillStyle='#000';
    for(const q of ctx.game.outline||PARTS){let ok=true,d=0;const n=q.length-1;x.beginPath();for(let i=0;i<n;i++){b0.set(...q[i]).applyQuaternion(ac.q);const p=P(ac.X+b0.x,ac.Y+b0.y,ac.Z+b0.z);if(!p){ok=false;break}d+=p[2]/n;i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1])}if(!ok)continue;x.lineWidth=q[n]*py*H/2/d+1.5;if(n>2){x.closePath();x.fill()}x.stroke()}x.globalCompositeOperation='source-over'};
  // inside the cockpit the lines belong outside: only the upper part of the picture, above the panel, keeps them
  G.draw=(dt,vis)=>{const f=ctx.m.fly,n=f?.nav;shown+=((vis&&(G.lane||G.names)?1:0)-shown)*Math.min(1,dt*6);if(shown<.02){if(!clean){x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,cv.width,cv.height);clean=true;cv.hidden=true}return}
    if(clean){clean=false;cv.hidden=false}const e=ctx.cam.projectionMatrix.elements;px=e[0];py=e[5];x.setTransform(k,0,0,k,0,0);x.clearRect(0,0,W,H);x.lineCap='round';x.lineJoin='round';x.strokeStyle=x.fillStyle='#fff';x.shadowBlur=0;const ph=ctx.game.phase,ac=ctx.ac;
    if(G.lane&&n){const L=n.lane;
      if(L){const s=Math.sin(L.hdg),c=-Math.cos(L.hdg),h=L.len/2,far=Math.hypot(L.X-ac.X,L.Z-ac.Z),a=shown*(1-ss(9000,13000,far)),y=.35,rx=-c,rz=s;
        if(a>.01){for(let d=-h;d<h-1;d+=80)line(L.X+s*d,y,L.Z+c*d,L.X+s*Math.min(h,d+48),y,L.Z+c*Math.min(h,d+48),3,a*.9,2);
          for(const g of[-1,1]){const w=g*L.wid/2;line(L.X-s*h+rx*w,y,L.Z-c*h+rz*w,L.X+s*h+rx*w,y,L.Z+c*h+rz*w,1.6,a*.34,14);const q=g*h;line(L.X+s*q-rx*L.wid/2,y,L.Z+c*q-rz*L.wid/2,L.X+s*q+rx*L.wid/2,y,L.Z+c*q+rz*L.wid/2,2.6,a*.8,3)}
          // the way down: dots on the slope that ends at the aim point, each with a hair of a line to the water now and then to show its height
          if((ph==='approach'||ph==='landing'||ph==='cruise')&&L.aimX!==undefined){const ax=L.aimX,az=L.aimZ,r=L.wid*.32;line(ax-rx*r,y,az-rz*r,ax+rx*r,y,az+rz*r,4,a,3);const end=clamp(L.along??4000,300,6500);
            for(let d=120;d<end-90;d+=d<1200?90:180){const Y=d*SLOPE,b=a*ss(end-60,end-420,d);dot(ax-s*d,Y,az-c*d,1.1,b*.95);if(Math.round(d/90)%6===0)line(ax-s*d,0,az-c*d,ax-s*d,Y,az-c*d,1,b*.28,1)}}}}
      const p=n.path;if(p?.length>3&&ac.onWater){const st=9;for(let i=2;i<p.length;i+=2){const dx=p[i]-p[i-2],dz=p[i+1]-p[i-1],l=Math.hypot(dx,dz);for(let d=0;d<l;d+=st){const X=p[i-2]+dx*d/l,Z=p[i-1]+dz*d/l,q=Math.hypot(X-ac.X,Z-ac.Z);dot(X,.35,Z,.42,shown*.95*ss(5,16,q)*(1-ss(500,900,q)))}}}
      // only the next ring, and faintly the one after it: more would hide the lane
      let nth=0;if(n.rings)for(const r of n.rings){if(!r.on||nth>1)continue;nth++;const s=Math.sin(r.hdg),c=-Math.cos(r.hdg),d=Math.hypot(r.X-ac.X,r.Z-ac.Z);if(d>7000)continue;x.globalAlpha=shown*(nth===1?.95:.36)*(1-ss(4000,7000,d));x.beginPath();let on=false;for(let i=0;i<=40;i++){const t=i/40*6.2832,q=P(r.X-c*Math.cos(t)*r.r,r.Y+Math.sin(t)*r.r,r.Z+s*Math.cos(t)*r.r);if(!q){on=false;continue}on?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1]);on=true}x.lineWidth=clamp(r.r*7/(d+40)*2,1.2,3.4);x.stroke()}}
    cut();x.strokeStyle=x.fillStyle='#fff';
    // where one is going, and what lies around: a name on a thin stalk above the island
    if(G.names&&!ac.onWater&&ctx.sites){x.shadowColor='rgba(3,28,42,.7)';x.shadowBlur=5*k;x.textAlign='center';x.textBaseline='alphabetic';const box=[],to=ctx.game.to,L=[];for(const s of ctx.sites){const d=Math.hypot(s.X-ac.X,s.Z-ac.Z);if(s===to?d>1200:d<17000&&d>700&&s!==ctx.game.from)L.push([s===to?-1:d,s,d])}
      L.sort((a,b)=>a[0]-b[0]);let c=0;for(const[,s,d]of L){if(c>7)break;const on=s===to,p=P(s.X,3,s.Z);if(!p||p[0]<-40||p[0]>W+40||p[1]<40||p[1]>H)continue;const h=on?46:clamp(30-d/900,14,30),q=p[1]-h,f=(on?16:13.5)-(W<520?2:0);x.font=`${on?650:550} ${f}px "Instrument Sans",system-ui,sans-serif`;const t=s.title,w=tw(f,t)/2+4;if(box.some(b=>p[0]-w<b[2]&&p[0]+w>b[0]&&q-f<b[3]&&q+4>b[1]))continue;if(q-f-(on?20:0)<(G.clear?.bottom||0)&&p[0]+w>(G.clear?.left||0)&&p[0]-w<(G.clear?.right||0))continue;box.push([p[0]-w,q-f-(on?19:0),p[0]+w,q+4]);c++;
        x.globalAlpha=shown*(on?1:.82*(1-ss(9000,17000,d)));x.fillText(t,p[0],q);if(on){x.font=`500 ${W<520?11.5:13.5}px "Instrument Sans",system-ui,sans-serif`;x.fillText(words.dist(d),p[0],q-19)}x.lineWidth=1.2;x.beginPath();x.moveTo(p[0],q+5);x.lineTo(p[0],p[1]);x.stroke()}}
    x.shadowBlur=0;x.globalAlpha=1};
  return G}
