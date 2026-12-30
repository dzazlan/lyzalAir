// The tiltrotor's own flight model for everything except flying as a plane. tilt 1 = rotors up (helicopter), 0 = rotors forward (plane; then
// handling.js flies it). Made to be calm: let go of the stick and it stops and stays; the middle of the lever keeps the height.
const G=9.81,D2R=Math.PI/180,clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),toward=(x,t,d)=>x+clamp(t-x,-d,d),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const HOVER={climb:7,sink:4,forward:18,back:6,side:9,turn:38*D2R,taxi:7,hold:.05,rate:1/7,push:4,slow:3.2};
/** Top speed with a load on the winch, m/s. */
export const CARRY=45;
/** The speed (m/s) at which the wing carries everything and the rotors can point straight ahead. */
export const wingSpeed=s=>s.fullLift*1.02;
/** What the lever asks for: climb rate in m/s. */
export function leverRate(L,agl=99){const h=HOVER,d=L-.5;if(Math.abs(d)<=h.hold)return 0;if(d>0)return (d-h.hold)/(.5-h.hold)*h.climb;return Math.max((d+h.hold)/(.5-h.hold)*(h.sink+clamp(agl-30,0,240)*.025),-(.7+agl*.16))}
/** m: tilt, goal, u (ahead), w (to the right), vy, heading, bank, pitch, agl, grounded. i: roll, pull, yaw, lever, power, brake, auto. */
export function stepTilt(m,i,s,dt){
 const h=HOVER,Vc=wingSpeed(s),A=i.auto,on=i.power>.05,out={lifted:false,plane:false};
 if(m.grounded){
  m.goal=1;m.tilt=toward(m.tilt,1,h.rate*dt);m.vy=0;m.w=0;m.bank=toward(m.bank,0,.4*dt);m.pitch=toward(m.pitch,0,.4*dt);
  const go=on&&!i.brake?clamp(-i.pull,-.4,1)*h.taxi:0;m.u=toward(m.u,go,(i.brake?4:Math.abs(go)<.1?1.6:1.8)*dt);
  m.heading=wrap(m.heading+clamp(i.yaw-i.roll,-1,1)*28*D2R*clamp(Math.abs(m.u)/2.5+(on?.35:0),0,1)*dt);
  if(on&&i.lever>.5+h.hold+.01&&m.tilt>.8){m.grounded=false;m.vy=.4;out.lifted=true}
  return out;
 }
 // how far the rotors may lean: the slower it is, the more they have to carry
 const carried=clamp(m.u/Vc,0,1),up=1-carried;
 m.tilt=clamp(m.goal?toward(m.tilt,Math.max(up,.06),h.rate*1.4*dt):toward(m.tilt,Math.min(m.tilt,up),h.rate*1.6*dt),0,1);
 if(i.loaded)m.tilt=Math.max(m.tilt,.3);      // with something on the hook the rotors keep carrying
 const T=m.tilt;
 let uT,wT,vT,lim;
 if(A){uT=A.u;wT=A.w;vT=A.vy;lim=2.4}
 else if(m.goal){uT=i.pull<0?-i.pull*h.forward:-i.pull*h.back;wT=i.roll*h.side*clamp(1.4-m.u/20,0,1);vT=leverRate(i.lever,m.agl);lim=m.u>uT?h.slow:2.6}
 else if(i.loaded){uT=i.pull>.1?22:CARRY;wT=0;vT=leverRate(i.lever,m.agl);lim=1.8}
 else{uT=Vc*1.2;wT=0;vT=Math.max(leverRate(i.lever,m.agl),m.agl<25?3:1)+Math.max(-1,i.pull*4*(1-T));lim=h.push*clamp(i.power*1.3,0,1)}
 if(vT>0&&i.strain)vT*=i.strain;
 if(i.steer&&m.goal&&!A&&Math.abs(i.roll)<.06&&Math.abs(i.pull)<.06){uT+=clamp(i.steer[0]*.45,-2.2,2.2);wT+=clamp(i.steer[1]*.45,-2.2,2.2)}   // over the thing it will lift
 if(i.minAgl&&on)vT=Math.max(vT,clamp((i.minAgl-m.agl)*.7,-4,3));
 if(i.water&&on)vT=Math.max(vT,clamp((5-m.agl)*.6,-4,3));      // it cannot float: over the sea it stays five metres up
 if(!on){vT=m.agl<14?-2.6:-7;if(!A)uT=Math.min(uT,m.u);lim=1.2}      // engines out: the falling air keeps the rotors turning, and it comes down gently
 const du=clamp((uT-m.u)*1.1,-lim,lim),dw=clamp((wT-m.w)*1.2,-3,3);
 m.u+=du*dt;m.w+=dw*dt;m.vy+=clamp((vT-m.vy)*1.6,-3.5,3.5)*dt;
 // leaning is only what the push needs; at speed it turns like a plane
 const fast=clamp((m.u-10)/25,0,1),bankT=A?clamp(dw*.05,-.12,.12):(i.roll*(9+19*fast)*D2R);
 m.bank+=(bankT-m.bank)*(1-Math.exp(-2.6*dt));m.pitch+=(clamp(-du*.045*T+m.vy*.006*(1-T)*4,-.16,.17)-m.pitch)*(1-Math.exp(-2.2*dt));
 const spin=A?clamp(A.turn*1.2,-.5,.5):i.yaw*h.turn*(1-.7*fast);
 m.turn=(m.turn||0)+(spin-(m.turn||0))*(1-Math.exp(-3*dt));m.heading=wrap(m.heading+(m.turn-fast*G*Math.tan(m.bank)/Math.max(m.u,14))*dt);
 if(!m.goal&&m.tilt<.03&&m.u>Vc*.97){m.tilt=0;out.plane=true}
 return out;
}
/** Where to go to come down on a spot. along: metres still ahead, side: metres right of the line, turn: heading error, agl: height. */
/** Carrying something to a place: x ahead-to-go in metres, turn: heading error, alt: height now, low: height to arrive at. */
export function haul(dist,turn,alt,low){const u=Math.min(CARRY,Math.sqrt(2*1.1*Math.max(0,dist-3))*.92)*Math.max(0,Math.cos(turn)),want=dist>900?130:low+(130-low)*clamp((dist-60)/840,0,1);return {u:Math.abs(turn)>.9&&dist>8?Math.min(u,6):u,w:0,vy:clamp((want-alt)*.3,-3.5,3.5),turn:dist<8?0:turn}}
export function toSpot(along,side,turn,agl){
 const near=Math.hypot(along,side),u=clamp(Math.sign(along)*Math.min(34,Math.sqrt(2*1.5*Math.abs(along)))*.9,-4,34);
 const high=clamp((along-60)*.075,0,300)+(near>6?9:0),vy=near<5?(agl>12?-2.2:-1.2):clamp((high-agl)*.35,-4,3);
 return {u:near<1.2?0:u,w:clamp(-side*.3,-5,5),vy,turn};
}
