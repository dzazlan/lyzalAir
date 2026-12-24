// Lyzal Air 8.0: shared tuning for the new visual and damage systems.
export const UPGRADE=Object.freeze({
  lodNear:420,lodFar:650,gearSeconds:4,
  elevator:25*Math.PI/180,aileron:35*Math.PI/180,rudder:20*Math.PI/180,flap:45*Math.PI/180,spoiler:70*Math.PI/180,
  severeSink:11,severeSpeed:42,ditchSink:4.5,ditchSpeed:55,gearDelay:1.1,smallDebrisLife:18,
  fireIgnitionDamage:.62,fireSmokeSeconds:5,fireEngineSeconds:12,fireWingSeconds:18,extinguishers:2,
  maxEngineCut:.85,warningInterval:3
});
export function createFire(){return {engineL:{stage:0,time:0,spent:false},engineR:{stage:0,time:0,spent:false},uses:UPGRADE.extinguishers};}
// Stages: 0 clear, 1 smoke, 2 engine fire, 3 wing fire, 4 failed/extinguished.
export function stepFire(f,dt,{damage={},power=0,wet=false,damagePart=()=>{},notify=()=>{}}={}){
  for(const key of ['engineL','engineR']){
    const e=f[key],wing='wing'+key.at(-1);
    if(wet){e.stage=0;e.time=0;e.spent=true;continue;}
    if((damage[key]||0)>=1){e.stage=0;e.time=0;e.spent=true;continue;}
    if(!e.stage&&!e.spent&&(damage[key]||0)>=UPGRADE.fireIgnitionDamage&&power>.18){e.stage=1;e.time=0;notify(key,1);}
    if(!e.stage||e.stage===4)continue;
    e.time+=dt;
    if(e.stage===1&&e.time>=UPGRADE.fireSmokeSeconds){e.stage=2;e.time=0;notify(key,2);}
    else if(e.stage===2&&e.time>=UPGRADE.fireEngineSeconds){e.stage=3;e.time=0;notify(key,3);}
    else if(e.stage===3&&e.time>=UPGRADE.fireWingSeconds){e.stage=4;e.spent=true;damagePart(key,1);damagePart(wing,1);notify(key,4);}
    else if(e.stage>=2&&power>.05)damagePart(key,dt*.004*power);
  }
  return f;
}
export function extinguish(f,enginesOff){
  const key=['engineL','engineR'].find(k=>f[k].stage>0&&f[k].stage<4);
  if(!key)return 'No active fire';
  if(!f.uses)return 'No extinguishers left';
  if(!enginesOff)return 'Switch engines OFF first';
  f.uses--;f[key].stage=0;f[key].time=0;f[key].spent=true;return 'Fire extinguished';
}
export function impactCategory(sink,speed,upright,pitch,water){
  if(water)return sink<=UPGRADE.ditchSink&&speed<=UPGRADE.ditchSpeed&&upright>.86&&pitch>-.14&&pitch<.3?'ditch':'water-breakup';
  return sink>=UPGRADE.severeSink||(speed>UPGRADE.severeSpeed&&(upright<.7||Math.abs(pitch)>.45))?'breakup':'disabled';
}
// Keep the real model at close range. Far parked aircraft use an original,
// compact silhouette derived from each model's own dimensions.
export function makeAirframeLOD(T,P,box){
  const g=new T.Group(),s=P.spec,len=box.max.z-box.min.z,mid=(box.max.z+box.min.z)/2,rad=Math.max(.55,Math.min(s.span*.09,(box.max.y+P.gearH)*.23));
  const white=new T.MeshStandardMaterial({color:0xf3f6f8,roughness:.5}),dark=new T.MeshStandardMaterial({color:0x245875,roughness:.6}),rubber=new T.MeshStandardMaterial({color:0x202a30});
  const add=(geo,mat,x,y,z)=>{const m=new T.Mesh(geo,mat);m.position.set(x,y,z);g.add(m);return m;};
  const body=add(new T.SphereGeometry(1,12,8),white,0,.1,mid);body.scale.set(rad,rad,len*.5);
  const wg=add(new T.BoxGeometry(s.span,.16,Math.max(1,len*.19)),white,0,s.jet?-.45:rad*.75,mid);
  const tail=add(new T.BoxGeometry(s.span*.32,.13,len*.10),white,0,s.jet?.65:rad*2.2,box.min.z+len*.15);
  const fin=add(new T.BoxGeometry(.15,rad*2.2,len*.14),dark,0,rad*1.25,box.min.z+len*.16);fin.rotation.x=-.35;
  for(const side of [-1,1]){
    const nac=add(new T.SphereGeometry(1,8,5),white,side*s.span*.18,wg.position.y-rad*.45,mid+len*.08);nac.scale.set(rad*.48,rad*.48,len*.09);
    const wheel=add(new T.SphereGeometry(rad*.24,8,5),rubber,side*rad*.65,-P.gearH+rad*.22,mid-len*.05);wheel.scale.z=.65;
  }
  g.name='DistantAirframe';g.visible=false;P.root.add(g);return g;
}
export function applyAirframeLOD(P,far){
  if(!P.lod||P.lod.visible===far)return;
  if(far){P.lodHidden=[];P.root.traverse(m=>{if(m.isMesh&&m.visible&&!P.lod.children.includes(m)){P.lodHidden.push(m);m.userData.lodOriginal=true;m.visible=false;}});}
  else{for(const m of P.lodHidden||[]){delete m.userData.lodOriginal;if(!m.userData.damageOriginal)m.visible=true;}P.lodHidden=[];P.interiorVisible=undefined;}
  P.lod.visible=far;
}
