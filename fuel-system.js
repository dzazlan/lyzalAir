// Game-scale twin-tank fuel model. Units are fictional normalized tank units;
// rates are tuned for short simulator sessions, not real aircraft data.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function createFuel(){return {tanks:[{level:1,leak:0,heat:0,fire:false},{level:1,leak:0,heat:0,fire:false}],feed:1,empty:false};}
export function fuelPercent(f){return f?Math.round((f.tanks[0].level+f.tanks[1].level)*50):100;}
export function damageFuel(f,key,damage,shock=0){
 if(!f)return;
 const indices=key==='body'?[0,1]:key==='wingL'||key==='engineL'?[0]:key==='wingR'||key==='engineR'?[1]:[];
 for(const i of indices){
  const tank=f.tanks[i],wing=key.startsWith('wing')||key==='body';
  if(damage>(wing?.40:.72)){
   tank.leak=Math.max(tank.leak,clamp((damage-(wing?.35:.67))*.060,.002,.05));
   tank.heat=clamp(tank.heat+Math.max(0,shock)*.12+(damage>.92?.35:0),0,1.2);
   if(wing&&damage>=.98&&shock>.5)tank.heat=Math.max(tank.heat,.91);
  }
 }
}
export function fuelStep(f,dt,{power=0,running=true,water=false,damaged=[0,0]}={}){
 let available=0;const damageEvents=[];
 for(let i=0;i<2;i++){
  const t=f.tanks[i];
  if(water){t.heat=0;t.fire=false;}else if(t.level>0&&t.leak>0){
   // Fire needs damage plus a leaking tank and a heat state. Shutdown
   // stops further heat but does not instantly extinguish an existing fire.
   t.heat=clamp(t.heat+dt*(running&&damaged[i]>.70?.10:-.045),0,1.2);
   if(t.heat>.82)t.fire=true;
  }
  const supply=t.level>.0001;
  t.level=Math.max(0,t.level-dt*((running&&supply?(.00010+.00038*clamp(power,0,1)):0)+t.leak+(t.fire?.013:0)));
  if(t.level===0){t.fire=false;t.heat=0;}
  if(t.level>.0001)available++;
  if(t.fire)damageEvents.push({key:i===0?'wingL':'wingR',amount:.017*dt});
 }
 f.feed=available===2?1:available===1?.72:0;f.empty=available===0;
 return damageEvents;
}
