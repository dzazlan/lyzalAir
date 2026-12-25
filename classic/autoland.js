// The autopilot's way to a runway: one path from where the plane is to the touchdown point, made of a turn, a straight line,
// a turn and a short final. It picks the runway end with the shortest way in, comes down along that path and slows down on it.
// Everything here is plain numbers (metres, radians, X east, Y north, courses clockwise from north), so it can be tested alone.
const TAU=Math.PI*2,G=9.81,T3=Math.tan(3*Math.PI/180),mod=a=>((a%TAU)+TAU)%TAU,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),cap=(x,a,b)=>Math.min(b,Math.max(a,x));
export const TURN=28*Math.PI/180;
export const turnRadius=v=>Math.max(v,30)*v/(1.2*G*Math.tan(TURN))*1.08;
/** The shortest turn–straight–turn from one pose to another. s: +1 right, -1 left. */
export function shortestWay(X,Y,trk,r1,tx,ty,crs,r2){
 let best=null;
 for(const s1 of [1,-1])for(const s2 of [1,-1]){
  const p1=s1*r1,p2=s2*r2,c1=[X+Math.cos(trk)*p1,Y-Math.sin(trk)*p1],c2=[tx+Math.cos(crs)*p2,ty-Math.sin(crs)*p2],vx=c2[0]-c1[0],vy=c2[1]-c1[1],d=Math.hypot(vx,vy),k=d>1e-6?(p2-p1)/d:9;
  if(Math.abs(k)>1)continue;
  const phi=Math.atan2(vx,vy),th=phi-Math.asin(k),l=d*Math.cos(phi-th);let a1=mod(s1*(th-trk)),a2=mod(s2*(crs-th));if(a1>TAU-.02)a1=0;if(a2>TAU-.02)a2=0;
  const len=r1*a1+l+r2*a2;if(!best||len<best.len)best={len,s1,s2,r1,r2,a1,a2,c1,c2,th,l,start:[c1[0]-Math.cos(th)*p1,c1[1]+Math.sin(th)*p1]};
 }
 return best;
}
/**
 * @param o {X,Y,trk,v,alt(above the runway),vref,ends:[{aimX,aimY,hdg}]}
 * @returns the way to land, or null
 */
export function planLanding({X,Y,trk,v,alt,vref,ends}){
 const vt=Math.max(vref*1.12,42),r1=turnRadius(Math.max(v,vref)),r2=turnRadius(vt)*1.07,D0=Math.max(1900,vref*39);let best=null;
 const slow=Math.max(0,(v*v-vref*vref)/(2*1.1));
 for(const end of ends){
  const crs=end.hdg*Math.PI/180,fx=Math.sin(crs),fy=Math.cos(crs);
  for(let k=0;k<14;k++){
   const D=D0+k*900,w=shortestWay(X,Y,trk,r1,end.aimX-fx*D,end.aimY-fy*D,crs,r2);if(!w)continue;
   const total=w.len+D;if(best&&total>=best.total)break;
   if(total<slow+D0*.7||alt>D0*T3+Math.max(0,total-D0)*.105)continue;   // room to slow down, and not steeper than 6 degrees
   best={end,crs,D,total,w,at:0,fx,fy,D0};break;
  }
 }
 return best;
}
/** Where the plane is on that way: metres left to the touchdown point, how far beside it (+ right), its course and its bend. */
export function follow(P,X,Y){
 const w=P.w;
 for(;;){
  if(P.at===0||P.at===2){
   const a=P.at===0,c=a?w.c1:w.c2,s=a?w.s1:w.s2,r=a?w.r1:w.r2,A=a?w.a1:w.a2,endCrs=a?w.th:P.crs,dx=X-c[0],dy=Y-c[1];
   const crs=Math.atan2(dx,dy)+s*Math.PI/2;   // course of the circle at this place
   const was=P.arc??A,left=was+wrap(s*(endCrs-crs)-was);P.arc=Math.min(left,A);   // counted down, so that a little too far is not a whole circle
   if(A<.005||left<.01){P.at++;P.arc=undefined;continue;}
   const e=s*(r-Math.hypot(dx,dy))*1;   // right of the path: for a right turn the centre is on the right
   return {left:left*r+(a?w.l+w.r2*w.a2:0)+P.D,side:e,crs:endCrs-s*left,bend:s/r,leg:a?'turn':'base'};
  }
  if(P.at===1){
   const fx=Math.sin(w.th),fy=Math.cos(w.th),dx=X-w.start[0],dy=Y-w.start[1],u=dx*fx+dy*fy;
   if(u>=w.l-1){P.at++;continue;}
   return {left:w.l-u+w.r2*w.a2+P.D,side:dx*fy-dy*fx,crs:w.th,bend:0,leg:'way'};
  }
  const dx=X-P.end.aimX,dy=Y-P.end.aimY;return {left:-(dx*P.fx+dy*P.fy),side:dx*P.fy-dy*P.fx,crs:P.crs,bend:0,leg:'final'};
 }
}
/** What the plane should do now. alt = wheels above the runway, cruise = the height for the long part, both in metres. */
export function guide(P,s,{v,gs,alt,vref,cruise,fast,maxVs}){
 const toFinal=s.left-P.D,out={};
 out.track=s.crs+cap(-s.side*(s.leg==='final'?.0065:.004),-.6,.6);
 out.bank=s.bend?Math.sign(s.bend)*Math.atan(v*v*Math.abs(s.bend)/(1.2*G)):0;
 // height: three degrees to the runway; from above, an even way down to where the short final begins
 const j=P.D0,line=s.left*T3;
 if(s.left>j+150&&alt>line+15){const rest=s.left-j*.9;out.vs=-Math.min(gs*(alt-j*.9*T3)/rest,16);}
 else if(s.left>j&&line>cruise)out.vs=cap((cruise-alt)*.14,-maxVs,maxVs);
 else out.vs=line<alt+25||s.left<j+3500?-gs*T3+(line-alt)*.16:cap((Math.min(line,cruise)-alt)*.14,-maxVs,maxVs);
 if(s.left<j+3500)out.vs=Math.min(out.vs,alt<line-20?1.5:out.vs);
 // speed: as fast as wanted until it must be slowed down for the last turn
 const slowAt=P.D+P.w.r2*P.w.a2*(P.at<3?1:0)+500,vt=toFinal>0&&s.left>P.D0+300?vref*1.1:vref;
 out.spd=Math.min(Math.max(fast,vt),Math.sqrt(vt*vt+2*.75*Math.max(0,s.left-slowAt)));
 out.brake=v>out.spd+7;
 out.flaps=s.left<P.D0+400?3:s.left<slowAt+1800?1:0;out.gear=s.left<P.D0+1500;
 return out;
}
export {T3,wrap};
