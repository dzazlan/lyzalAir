// Touch steering: small accidental thumb offsets do nothing; deliberate turns
// build progressively. Speed-sensitive lock and fast centering keep the car
// tracking straight without adding any auto-driving or changing grip.
export function steerInput(current,raw,dt){
  const v=Math.max(-1,Math.min(1,raw||0)),a=Math.max(0,(Math.abs(v)-.13)/.87);
  const target=-Math.sign(v)*Math.pow(a,1.65);
  const out=current+(target-current)*(1-Math.exp(-(a>0?8:22)*Math.max(0,dt)));
  return a===0&&Math.abs(out)<.025?0:out;
}
export function steerLock(speed){
  const t=Math.min(1,Math.abs(speed)/26);
  return (38-27*t*(2-t))*Math.PI/180;
}
