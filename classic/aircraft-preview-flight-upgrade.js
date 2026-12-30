// Lyzal Air 8.0: shared tuning for the new visual and damage systems.
export const UPGRADE=Object.freeze({
  lodNear:420,lodFar:650,gearSeconds:4,
  elevator:25*Math.PI/180,aileron:35*Math.PI/180,rudder:20*Math.PI/180,flap:45*Math.PI/180,spoiler:70*Math.PI/180,
  severeSink:20,severeSpeed:56,ditchSink:22.2,ditchSpeed:220/3.6,gearDelay:1.25,smallDebrisLife:30,
  fireIgnitionDamage:.62,fireSmokeSeconds:5,fireEngineSeconds:25,fireWingSeconds:30,extinguishers:2,
  maxEngineCut:.85,warningInterval:3
});
const ENGINES=['engineL','engineR'];
const engine=()=>({stage:0,time:0,spent:false,uses:UPGRADE.extinguishers,secured:false});
export function createFire(){return {engineL:engine(),engineR:engine(),uses:2*UPGRADE.extinguishers,wreck:false};}
// Stage 1 smoke; 2 engine fire; 3 wing fire; 4 spent/failed. A stopped
// engine can still burn. Detachment does not magically extinguish it.
export function igniteCrash(f,wet=false){
  if(wet)return;
  f.wreck=true;
  for(const key of ENGINES)Object.assign(f[key],{stage:2,time:0,spent:false,secured:true});
}
export function enginePower(f,damage={}){
  let total=0;
  for(const key of ENGINES){
    const e=f?.[key],d=damage[key]||0;
    total+=Math.max(0,1-d)*(e?.secured||e?.stage>=2?0:e?.stage===1?.5:1);
  }
  return total*.5;
}
export function fireLiftLoss(f){
  let loss=0;
  for(const key of ENGINES){const e=f?.[key];if(e?.stage===3)loss+=Math.min(1,e.time/UPGRADE.fireWingSeconds)*.12;}
  return loss;
}
export function stepFire(f,dt,{damage={},power=0,wet=false,damagePart=()=>{},notify=()=>{}}={}){
  for(const key of ENGINES){
    const e=f[key],wing='wing'+key.at(-1);
    if(wet){if(e.stage>0){e.stage=0;e.time=0;e.spent=true;e.secured=true;}continue;}
    if(!e.stage&&!e.spent&&(damage[key]||0)>=UPGRADE.fireIgnitionDamage&&(power>.18||(damage[key]||0)>=1)){
      e.stage=(damage[key]||0)>=1?2:1;e.time=0;if(e.stage===2)e.secured=true;notify(key,e.stage);
    }
    if(!e.stage||e.stage===4)continue;
    e.time+=dt;
    if(f.wreck){if(e.time>=55){e.stage=4;e.spent=true;}continue;}
    if(e.stage===1&&e.time>=UPGRADE.fireSmokeSeconds){e.stage=2;e.time=0;e.secured=true;notify(key,2);}
    else if(e.stage===2&&e.time>=UPGRADE.fireEngineSeconds){
      // A detached engine cannot spread fire to an intact wing.
      if((damage[key]||0)>=1){e.stage=4;e.spent=true;continue;}
      e.stage=3;e.time=0;notify(key,3);
    }
    else if(e.stage===3&&e.time>=UPGRADE.fireWingSeconds){e.stage=4;e.spent=true;damagePart(key,1);damagePart(wing,1);notify(key,4);}
  }
  return f;
}
export function extinguish(f,enginesOff){
  const key=ENGINES.find(k=>f[k].stage>=1&&f[k].stage<4&&f[k].uses>0);
  if(!key)return ENGINES.some(k=>f[k].stage>0&&f[k].stage<4)?'No extinguishers left for burning engine':'No active fire';
  if(!enginesOff)return 'Switch engines OFF first';
  const e=f[key];e.uses--;f.uses--;e.stage=0;e.time=0;e.spent=true;e.secured=true;return 'Fire extinguished';
}
export function impactCategory(sink,speed,upright,pitch,water,lateral=0){
  if(water)return sink<=UPGRADE.ditchSink&&speed<=UPGRADE.ditchSpeed&&upright>.86&&pitch>-.14&&pitch<.3?'ditch':'water-breakup';
  return sink>=UPGRADE.severeSink||lateral>=38||speed>UPGRADE.severeSpeed&&(upright<.7||Math.abs(pitch)>.45)?'breakup':'disabled';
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
