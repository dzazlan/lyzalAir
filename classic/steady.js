// Picture size on a tablet. It starts sharp, gives way only when the game is really slow for a while, and comes back within seconds.
// A single hitch (a new island arriving, a plane being unpacked) says nothing about speed and is left out.
export class SteadyBudget{
 constructor(lo=.72,hi=1.15){this.lo=lo;this.hi=hi;this.reset();}
 reset(){this.scale=1;this.ema=0;this.slow=0;this.fast=0;this.last=0;this.next=0;this.frames=0;this.fps=0;this.fallback=false;this.grace=6000;this.top=this.hi;this.topFor=0;}
 /** a new place: a few seconds that do not count */
 settle(ms=5000){this.grace=Math.max(this.grace,ms);this.ema=0;this.slow=this.fast=0;}
 target(requested){return requested;}
 observeCadence(){return false;}
 observeStall(){return false;}
 due(ts,target){const period=1000/target;if(!this.next||ts-this.next>period*3)this.next=ts;if(ts+1.5<this.next)return false;this.next+=period;return true;}
 sample(ts,target){
  const dt=this.last?ts-this.last:0;this.last=ts;this.frames++;if(dt<=0||dt>150)return false;
  this.ema=this.ema?this.ema+(dt-this.ema)*.06:dt;this.fps=1000/this.ema;
  if(this.grace>0){this.grace-=dt;return false;}
  if(this.topFor>0&&(this.topFor-=dt)<=0)this.top=this.hi;
  const want=1000/target,old=this.scale,set=v=>Math.round(Math.max(this.lo,Math.min(this.hi,v))*100)/100;
  if(this.ema>want*1.18){this.slow+=dt;this.fast=0;}else if(this.ema<want*1.06){this.fast+=dt;this.slow=0;}else this.slow=Math.max(0,this.slow-dt);
  if(this.slow>2500&&this.scale>this.lo){this.top=set(this.scale-.05);this.topFor=60000;this.scale=set(this.scale-.1);this.slow=0;this.ema=want;}
  else if(this.fast>4000&&this.scale+.05<=this.top+.001){this.scale=set(this.scale+.05);this.fast=0;}
  return old!==this.scale;
 }
}
