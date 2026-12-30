// Coordinate bridge: classic flight-space is metres with north = -Z;
// The world's origin is displaced from the Velana runway centre.
// All distances remain in real metres: there is no inter-island scale factor.
export const SEA_OFFSET=1.78;
const radians=Math.PI/180;
const wrap=a=>(a%360+360)%360;
const angleDistance=(a,b)=>Math.abs((a-b+540)%360-180);
export function runwayDatum(runways){
 const r=runways.find(r=>r.icao==='VRMM');
 if(!r)throw Error('Missing Velana runway datum');
 return {X:(r.X0+r.X1)/2,Z:(r.Z0+r.Z1)/2,Y:SEA_OFFSET};
}
export function toWorld(x,y,z,datum){return {X:x+datum.X,Y:y+datum.Y,Z:z+datum.Z};}
export function fromWorld(X,Y,Z,datum){return {x:X-datum.X,y:Y-datum.Y,z:Z-datum.Z};}
export function runwayRecord(r,datum){
 const mx=(r.X0+r.X1)/2,mz=(r.Z0+r.Z1)/2, names=String(r.ref||'01/19').split('/');
 let heading=wrap(Math.atan2(r.X1-r.X0,-(r.Z1-r.Z0))/radians);
 if(angleDistance(heading,Number(names[0])*10)>90)heading=wrap(heading+180);
 const length=Math.hypot(r.X1-r.X0,r.Z1-r.Z0),width=r.wid;
 return {name:r.name.replace(/ International Airport| Airport/g,'').replace(/^Villa /,''),icao:r.icao,
  kind:width>=45?'international':'domestic',origin_X:mx-datum.X,origin_Y:datum.Z-mz,
  runway:{heading,length,width,names},source:r};
}
const rect=(x,y,w,l,h)=>{const s=Math.sin(h*radians),c=Math.cos(h*radians);return [[-w/2,-l/2],[w/2,-l/2],[w/2,l/2],[-w/2,l/2],[-w/2,-l/2]].map(([a,b])=>[x+a*c+b*s,y-a*s+b*c]);};
// Collision/visual runway meshes are generated from the runway endpoints, not from
// the compressed classic map. The regional apron is a bounded approximation;
// scenery of the world supplies the real coastline and terrain.
// seats: where terminal, tower and hangar stand, in the world's metres. Chosen beforehand on level ground clear of the real houses.
export function claimed(seats,runways){
 const list=[],mown=[];for(const r of runways){if(r.icao==='VRMM')continue;const s=seats?.[r.icao]||{};const l=Math.hypot(r.X1-r.X0,r.Z1-r.Z0),ux=(r.X1-r.X0)/l,uz=(r.Z1-r.Z0)/l,mx=(r.X0+r.X1)/2,mz=(r.Z0+r.Z1)/2;
  const add=([X,Z],a,b0,b1)=>{const u=(X-mx)*ux+(Z-mz)*uz,d=-(X-mx)*uz+(Z-mz)*ux;list.push({mx,mz,ux,uz,u,a,d0:Math.min(Math.abs(d),b0(Math.abs(d))),d1:b1(Math.abs(d)),s:Math.sign(d)});};
  // the strip along the runway and the ground up to the terminal are mown: short grass, no trees
  mown.push({X:mx,Z:mz,ux,uz,hl:l/2+75,hw:r.wid/2+72});
  if(!s.term)continue;const du=(s.term[0]-mx)*ux+(s.term[1]-mz)*uz,dd=-(s.term[0]-mx)*uz+(s.term[1]-mz)*ux,sd=Math.sign(dd),b=(Math.abs(dd)+26)/2;mown.push({X:mx+ux*du-uz*sd*b,Z:mz+uz*du+ux*sd*b,ux,uz,hl:105,hw:b+2});
  add(s.term,60,()=>r.wid/2,d=>d+16);if(s.tow)add(s.tow,10,d=>d-10,d=>d+10);if(s.han)add(s.han,32,d=>d-24,d=>d+26);}
 const inside=o=>(X,Z)=>{for(const q of o){const x=X-q.mx,z=Z-q.mz,u=x*q.ux+z*q.uz,d=(-x*q.uz+z*q.ux)*q.s;if(Math.abs(u-q.u)<q.a&&d>q.d0&&d<q.d1)return 1;}for(const q of mown){const x=X-q.X,z=Z-q.Z;if(Math.abs(x*q.ux+z*q.uz)<q.hl&&Math.abs(-x*q.uz+z*q.ux)<q.hw)return 2;}return 0;};
 return {near(X,Z,S){const o=list.filter(q=>q.mx>X-2500&&q.mx<X+S+2500&&q.mz>Z-2500&&q.mz<Z+S+2500);return o.length||mown.some(q=>q.X>X-2500&&q.X<X+S+2500&&q.Z>Z-2500&&q.Z<Z+S+2500)?inside(o):null;},mown};
}
export function regionalAirports(runways,datum,seats={}){
 return runways.filter(r=>r.icao!=='VRMM').map(r=>{
  const a=runwayRecord(r,datum),{heading:h,length:L,width:W}=a.runway,c=Math.cos(h*radians),s=Math.sin(h*radians),x=-c*(W/2+50),y=s*(W/2+50);
  const seat=seats[r.icao];
  if(seat?.term){
   const at=([X,Z])=>[X-datum.X-a.origin_X,datum.Z-Z-a.origin_Y],t=at(seat.term),off=t[0]*c-t[1]*s,side=Math.sign(off)||1,d=Math.abs(off),u=t[0]*s+t[1]*c;
   const place=(off,u)=>[off*c+u*s,-off*s+u*c],room=d-10-W/2,own=seat.apron&&at(seat.apron),AW=own?seat.apron[2]:Math.min(76,room),ac=own||place(side*(d-10-AW/2),u),gap=room-AW;   // apron: where the world has drawn one itself
  
   const link=gap>1?rect(...place(side*(W/2+gap/2),u),gap+4,24,h):rect(...place(side*(W/2+4),u),10,24,h);
   const w=seat.tow&&at(seat.tow),g=seat.han&&at(seat.han);
   return {...a,island:rect(0,0,W+80,L+100,h),lagoon:rect(0,0,W+200,L+240,h),veg:[],palms:[],houses:[],town:null,taxi:[link],apron:{c:ac,W:AW,L:own?seat.apron[3]:116},terminal:[...t,45,16,6.5],tower:w?[...w,6,6,13]:[...place(side*(d+2),u+40),6,6,13],hangar:g?[...g,44,38,11]:null};
  }
  const apron=rect(x,y,75,140,h),tx=-c*(W/2+97),ty=s*(W/2+97);
  return {...a,island:rect(0,0,W+80,L+100,h),lagoon:rect(0,0,W+200,L+240,h),veg:[],palms:[],houses:[],town:null,taxi:[rect(x/2,y/2,Math.abs(W/2+50)+16,20,h+90)],apron:{c:[x,y],W:75,L:140},terminal:[tx,ty,45,16,5],tower:[tx+s*70,ty+c*70,7,7,13],hangar:null};
 });
}
function classicAtoll(s){const a=s.atoll||'';if(a==='Kaafu')return s.Z<0?'North Male':'South Male';if(a==='Vaavu')return 'Felidhoo';if(a==='Meemu')return 'Mulaku';if(a.startsWith('Alifu'))return 'Ari';return a;}
export function worldSites(sites,datum){
 return sites.filter(s=>s.dock&&Number.isFinite(s.dock.X)&&Number.isFinite(s.dock.Z)).map(s=>({name:s.name,atoll:classicAtoll(s),type:s.kind==='resort'?'resort':'village',X:s.dock.X-datum.X,Y:datum.Z-s.dock.Z,heading:(s.dock.hdg||0)/radians}));
}
