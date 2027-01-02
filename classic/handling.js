// Original LyzalAir handling tuning (Phase 1). Game-design targets, not certified aircraft data.
export const STEP_HZ=60;
export const PHYS=Object.freeze({
  rollCurve:.9,pitchCurve:.4,rudderCurve:.45,deadzone:.035,
  response:{direct:0,smooth:.11,gentle:.20},
  rateResponse:4,levelRate:.48,levelBank:20,
  bankAssisted:45,bankManual:75,pitchUp:45,pitchDown:35,
  pitchRateProp:14,pitchRateJet:8,rotationRate:7,
  chaseTurn:.015,chaseHeight:.04,overspeedSeconds:1.8,
  topSpeed:{'ATR72-600':570,'ATR42-600':545,'Dash8-300':530,'Dash8-200':500,'Dash8-Amb':500,KingAir350:578,TwinOtter:330,A400M:800,An22:740,Tiltrotor:510,'Do228-MPA':410,A320:840,A321:840,Legacy650:850,'B737-10':840,'A330-200':880,'A350-1000':905,'B737-800':840,'B787-9':905},
});
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const D2R=Math.PI/180;
export function controlCurve(x,softness,deadzone=PHYS.deadzone){
  const n=clamp(Math.abs(x),0,1);if(n<=deadzone)return 0;
  const v=(n-deadzone)/(1-deadzone);
  return Math.sign(x)*((1-softness)*v+softness*v*v);
}
export function filterControls(state,raw,feel,dt){
  const tau=PHYS.response[feel]??PHYS.response.smooth,t=tau?-Math.expm1(-dt/tau):1;
  for(const axis of ['x','y','rud']){
    const v=clamp(raw[axis]||0,-1,1),soft=axis==='x'?PHYS.rollCurve:axis==='y'?PHYS.pitchCurve:PHYS.rudderCurve;
    const target=feel==='direct'?v:controlCurve(v,soft);
    state[axis]+=(target-state[axis])*t;if(Math.abs(state[axis])<.002)state[axis]=0;
  }
  return {...state,brake:raw.brake};
}
export function profile(spec,id){
  const model=spec.model||id,top=(PHYS.topSpeed[model]??(spec.jet?840:570))/3.6;
  const heavy=model==='A400M'||model==='An22';
  return {top,rotation:(model==='ATR72-600'?215:spec.vr*1.852)/3.6,
    shake:top+(spec.jet?35:40)/3.6,breakSpeed:top+(heavy?120:spec.jet?115:110)/3.6,
    gearWarn:spec.fixedGear?Infinity:Math.min(top*.76,((spec.jet||heavy)?420:330)/3.6),
    flapWarn:Math.min(top*.78,((spec.jet||heavy)?450:340)/3.6),
    acceleration:heavy?4.5:spec.jet?3.6:3.5,gUp:heavy?5:3,gDown:heavy?3:2,
    pitchRate:(spec.jet?PHYS.pitchRateJet:PHYS.pitchRateProp)*D2R,
    stall:(model==='ATR72-600'?150:heavy?180:spec.vs0*1.852)/3.6,
    fullLift:(model==='ATR72-600'?290:heavy?360:spec.vr*1.852*1.36)/3.6,
    rollRate:spec.roll*D2R,slowNose:8*D2R,gearDrag:spec.fixedGear?0:1.5,flapDrag:1.2,spoilerDrag:6,
    brake:2.8,reverse:1.2,ceiling:spec.jet?12500:heavy?10000:7800,wheelbase:spec.span*.42};
}
export const frameEase=(perFrame,dt)=>1-Math.pow(1-perFrame,dt*60);
export function speedState(p,speed,gear,flaps,exposure,dt){
  const buff=clamp((speed-p.shake)/(p.breakSpeed-p.shake),0,1);
  const time=speed>p.breakSpeed?exposure+dt:Math.max(0,exposure-dt*2);
  return {buff,time,fail:time>=PHYS.overspeedSeconds,warning:speed>p.shake?'OVERSPEED':gear&&speed>p.gearWarn?'GEAR SPEED':flaps>0&&speed>p.flapWarn?'FLAP SPEED':''};
}

// Adapted from the user's supplied arcade-realistic flight model. Its speed,
// lift ramp, spooled throttle, delayed flight path and drag are the active
// flight integrator. Contact handling is supplied by the existing simulation.
const G=9.81;
const ramp=(a,b,x)=>clamp((x-a)/(b-a),0,1);
const toward=(x,target,d)=>x+clamp(target-x,-d,d);
const ease=(x,target,rate,dt)=>x+(target-x)*(-Math.expm1(-rate*dt));
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
// Rolling backwards. u: speed along the nose, negative = backwards. The speed keeps its sign all the way: at its limit it stays there,
// and with the lever closed or the brake on it comes to rest; only reaching zero hands over to stepFlight.
export const BACK_TOP=8;
export function stepBack(u,input,throttle,s,dt){
  u=Math.min(0,u);
  const push=input.reverse&&throttle>.03?s.reverse*throttle:0;
  if(push&&!(input.brake>.05))return u<-BACK_TOP?Math.min(-BACK_TOP,u+s.brake*dt):Math.max(-BACK_TOP,u-push*dt);
  return Math.min(0,u+(.2+(input.surfaceDrag||0)+(input.brake||0)*s.brake+(input.reverse?0:s.acceleration*throttle))*dt);
}
export function stepFlight(p,input,s,dt){
  const v=Math.max(0,p.speed),f=clamp(input.flaps||0,0,1),gear=input.gear?1:0;
  // Keep the reference turboprop's 150 km/h stall target, and progressively
  // lower stall speed when flaps are extended. Aircraft use individual values.
  const stall=s.stall*(1-.15*f),lift=input.lostWing?0:ramp(stall,s.fullLift,v),grip=ramp(.35*stall,s.fullLift,v);
  const lost=input.lostWing,tail=input.lostTail;
  p.throttle=toward(p.throttle,clamp(input.throttle,0,1),.5*dt);
  p.stalled=!p.grounded&&(v<stall||lost);
  p.rollV=ease(p.rollV,input.roll*s.rollRate*grip,PHYS.rateResponse,dt);
  p.pitchV=ease(p.pitchV,input.pitch*s.pitchRate*grip,PHYS.rateResponse,dt);
  if(p.grounded){
    p.bank=ease(p.bank,0,6,dt);
    if(v>s.rotation*.88)p.pitch=clamp(p.pitch+p.pitchV*dt,0,10*D2R);
    if(input.pitch<=0)p.pitch=ease(p.pitch,0,1.5,dt);
    const steer=clamp(input.yaw-input.roll,-1,1)*40*D2R*(1-.9*ramp(3,40,v));
    // never sharper than the tyres can hold: about a quarter of the plane's weight sideways, less when it is wet
    const turn=Math.tan(steer)*v/Math.max(6,s.wheelbase),hold=(input.sideGrip??2.7)/Math.max(v,1.5);
    p.heading=wrap(p.heading+clamp(turn,-hold,hold)*dt);
  }else{
    if(lost){p.rollV=ease(p.rollV,(input.wingBias||1)*1.55,2,dt);p.bank=wrap(p.bank+p.rollV*dt);}
    else {
      const maxBank=(input.assist?PHYS.bankAssisted:PHYS.bankManual)*D2R;
      p.bank=clamp(p.bank+p.rollV*dt,-maxBank,maxBank);
      if(input.assist&&Math.abs(input.roll)<.025&&Math.abs(p.bank)<PHYS.levelBank*D2R)p.bank=ease(p.bank,0,PHYS.levelRate,dt);
    }
    p.pitch=clamp(p.pitch+(tail?-.30:p.pitchV)*dt,-PHYS.pitchDown*D2R,PHYS.pitchUp*D2R);
    p.heading=wrap(p.heading+(-1.2*G*Math.tan(clamp(p.bank,-1.2,1.2))/Math.max(v,30)+(tail?0:input.yaw*4*D2R*grip))*dt);
    if(p.stalled&&!lost)p.pitch=ease(p.pitch,-15*D2R,.6,dt);
  }
  const need=s.slowNose*(1-lift)+(input.damageLift||0),thin=ramp(s.ceiling+1000,s.ceiling,p.alt);
  let want=p.pitch-need;
  if(want>0)want*=thin;
  let lifted=false;
  if(p.grounded){p.climb=0;if(!lost&&v>=s.rotation*.97&&want>0){p.grounded=false;p.climb=want*.1;lifted=true;}}
  else{
    const target=lost?-68*D2R:p.stalled?-35*D2R:want;
    const rate=lost?1.4:p.stalled?.5:.6+1.2*lift;
    const next=ease(p.climb,target,rate,dt);
    const inv=G/Math.max(v,12);
    p.climb+=clamp(next-p.climb,-(s.gDown+1)*inv*dt,(s.gUp-1)*inv*dt);
  }
  const drag=s.acceleration*(v/s.top)**2*(1+gear*s.gearDrag+f*s.flapDrag+(input.spoiler||0)*s.spoilerDrag+(input.damageDrag||0));
  let a=s.acceleration*p.throttle*(input.engineFactor??1)-drag-G*Math.sin(p.climb);
  if(p.grounded){
    if(input.reverse)a-=s.acceleration*p.throttle+s.reverse*p.throttle;
    a-=(v>.05?(.10+(input.brake||0)*s.brake):0);
    a-=input.surfaceDrag||0;
  }
  p.speed=p.grounded&&input.brake>=.99&&v<.35?0:Math.max(0,v+a*dt);
  p.track=p.grounded?p.heading:wrap(p.track+wrap(p.heading-p.track)*(-Math.expm1(-dt*(.6+1.2*lift))));
  return {lift,lifted,stall,grip,flat:p.speed*Math.cos(p.climb),vertical:p.speed*Math.sin(p.climb)};
}
