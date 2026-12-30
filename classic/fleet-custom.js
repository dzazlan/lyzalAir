// Independent fleet identity and parking rules. Model keys are not instance IDs.
export function fleetLabel(spec){return spec.label+(spec.fleetSerial?' · Fleet '+String(spec.fleetSerial).padStart(2,'0'):spec.visitor?' · '+spec.stand:'');}
export function fleetSpec(models,record){
 const base=models[record.model];if(!base)return null;
 return {...base,model:base.model||record.model,stand:record.stand,owned:true,fleetSerial:record.serial};
}
export function standFits(spec,stand){
 if(!stand)return false;
 if(spec.jet&&spec.span>24)return /^T1-[1-6]$/.test(stand.id)&&spec.span<=(stand.class==='E'?65:36);
 if(/^T2-|^SW-/.test(stand.id))return spec.span<=36;
 // The eastern apron has widely separated 100 m transport stands.
 return /^E-/.test(stand.id)&&spec.span<=43;
}
export function chooseFleetStand(layout,spec,occupied=new Set(),usable=()=>true){
 const ranked=s=>spec.jet&&spec.span>24?0:/^E-/.test(spec.stand||'')?(/^E-/.test(s.id)?0:1):/^T2-/.test(s.id)?0:/^SW-/.test(s.id)?1:2;
 return layout.stands.filter(s=>standFits(spec,s)&&!occupied.has(s.id)&&usable(s)).sort((a,b)=>ranked(a)-ranked(b))[0]||null;
}
export function fleetRecordList(value,models,layout=null,limit=16,occupied=new Set()){
 if(!Array.isArray(value))return [];
 const out=[],ids=new Set(),stands=new Set(occupied);
 for(const r of value){
  if(out.length>=limit)break;
  if(!r||!Object.hasOwn(models,r.model)||!Number.isSafeInteger(r.serial)||r.serial<1||r.serial>999999||r.id!=='OWN-'+r.serial||ids.has(r.id)||typeof r.stand!=='string'||stands.has(r.stand))continue;
  if(layout&&!standFits(models[r.model],layout.stands.find(s=>s.id===r.stand)))continue;
  ids.add(r.id);stands.add(r.stand);out.push({id:r.id,model:r.model,serial:r.serial,stand:r.stand});
 }
 return out;
}
