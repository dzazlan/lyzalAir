// Coordinate bridge: classic flight-space is metres with north = -Z;
// Kandu's world origin is displaced from the Velana runway centre.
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
export function toKandu(x,y,z,datum){return {X:x+datum.X,Y:y+datum.Y,Z:z+datum.Z};}
export function fromKandu(X,Y,Z,datum){return {x:X-datum.X,y:Y-datum.Y,z:Z-datum.Z};}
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
// Collision/visual runway meshes are generated from Kandu endpoints, not from
// the compressed classic map. The regional apron is a bounded approximation;
// scenery from Kandu chart streaming supplies the real coastline and terrain.
export function regionalAirports(runways,datum){
 return runways.filter(r=>r.icao!=='VRMM').map(r=>{
  const a=runwayRecord(r,datum),{heading:h,length:L,width:W}=a.runway,c=Math.cos(h*radians),s=Math.sin(h*radians),x=-c*(W/2+50),y=s*(W/2+50);
  const apron=rect(x,y,75,140,h),tx=-c*(W/2+97),ty=s*(W/2+97);
  return {...a,island:rect(0,0,W+80,L+100,h),lagoon:rect(0,0,W+200,L+240,h),veg:[],palms:[],houses:[],town:null,taxi:[rect(x/2,y/2,Math.abs(W/2+50)+16,20,h+90)],apron:{c:[x,y],W:75,L:140},terminal:[tx,ty,45,16,5],tower:[tx+s*70,ty+c*70,7,7,13],hangar:null};
 });
}
function classicAtoll(s){const a=s.atoll||'';if(a==='Kaafu')return s.Z<0?'North Male':'South Male';if(a==='Vaavu')return 'Felidhoo';if(a==='Meemu')return 'Mulaku';if(a.startsWith('Alifu'))return 'Ari';return a;}
export function worldSites(sites,datum){
 return sites.filter(s=>s.dock&&Number.isFinite(s.dock.X)&&Number.isFinite(s.dock.Z)).map(s=>({name:s.name,atoll:classicAtoll(s),type:s.kind==='resort'?'resort':'village',X:s.dock.X-datum.X,Y:datum.Z-s.dock.Z,heading:(s.dock.hdg||0)/radians}));
}
