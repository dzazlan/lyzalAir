// A lightweight friction-circle approximation. World velocity is not locked to heading.
export function surfaceGrip(name,water=false){
 if(water)return {rolling:.05,grip:.13};
 if(/asphalt|runway|taxi|concrete|pavement|apron|road|marking|causeway/i.test(name||''))return {rolling:.018,grip:.62};
 return {rolling:.075,grip:.36};
}
export function tireStep(vx,vz,yaw,forwardDelta,normalG,grip,dt){
 const sx=Math.sin(yaw),cz=Math.cos(yaw);
 let u=vx*sx+vz*cz,l=vx*cz-vz*sx;
 // Longitudinal braking consumes some of the available tire friction.
 const cap=Math.max(0,normalG)*grip*dt;
 const braking=Math.min(cap,Math.max(0,-forwardDelta*Math.sign(u)));
 const lateralCap=Math.sqrt(Math.max(0,cap*cap-braking*braking));
 const lDelta=Math.sign(l)*Math.min(Math.abs(l),lateralCap,Math.abs(l)*dt*5.5);
 u+=forwardDelta;l-=lDelta;
 return {x:sx*u+cz*l,z:cz*u-sx*l,slip:Math.abs(l),side:l};
}
