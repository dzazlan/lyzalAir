// v5 renderer budget: no device sniffing beyond touch and screen dimensions.
// Simulation time is independent of render cadence.
export const PROFILES = {
  low:    {pr:1,    shadows:false,map:512, isl:[3500,18000],apt:6000, water:0,cloud:.55, fps:60,pixels:1350000},
  medium: {pr:1.35, shadows:true,map:1024,isl:[6000,26000],apt:9000, water:1,cloud:.8, fps:30,pixels:2100000},
  high:   {pr:1.75, shadows:true,map:1536,isl:[8500,30000],apt:10500,water:2,cloud:1, fps:60,pixels:3500000},
  ultra:  {pr:2.0,  shadows:true,map:2048,isl:[10000,34000],apt:12500,water:2,cloud:1,fps:60,pixels:4500000}
};
// On a touch device, spend GPU time on better sustained 30 FPS rather than
// repeatedly forcing a 60 FPS high/ultra cadence and lowering resolution.
export function targetFPS(profile,touch=false){return touch?30:profile.fps;}
export function pixelRatio(profile, width, height, dpr, scale=1, touch=false) {
  const limit=touch?Math.min(profile.pixels,1250000):profile.pixels;
  const base=Math.min(dpr,profile.pr,Math.sqrt(limit/Math.max(1,width*height)));
  // Protect CSS-pixel sharpness where the existing pixel budget permits it.
  return Math.max(.3,touch?Math.max(Math.min(1,base),base*scale):base*scale);
}
export class RenderBudget {
  constructor(){this.reset();}
  reset(){this.scale=1;this.ema=0;this.slow=0;this.fast=0;this.last=0;this.next=0;this.frames=0;this.fps=0;this.fallback=false;this.debt=0;}
  target(requested,touch){return touch&&this.fallback?Math.min(30,requested):requested;}
  // A sustained 60 FPS overload on a tablet opts into a steadier 30 FPS
  // cadence until the player selects a new graphics preset. No per-frame toggling.
  observeCadence(dt,requested,touch){
    if(!touch||requested!==60||this.fallback)return false;
    this.debt=(this.scale<=.75&&this.ema>20)?this.debt+Math.min(100,dt):Math.max(0,this.debt-dt*2);
    if(this.debt>2500){this.fallback=true;this.ema=0;this.slow=this.fast=0;this.next=0;return true;}return false;
  }
  observeStall(dt,touch){
    if(!touch||dt<300)return false;
    const old=this.scale;this.scale=Math.max(.55,Math.round((this.scale-(dt>=1000?.25:.15))*100)/100);this.fast=this.slow=0;return old!==this.scale;
  }
  due(ts,target){
    const period=1000/target;
    if(!this.next||ts-this.next>period*3)this.next=ts;
    if(ts+1.5<this.next)return false;
    this.next+=period;
    return true;
  }
  sample(ts,target){
    const dt=this.last?ts-this.last:0;this.last=ts;this.frames++;
    if(dt<=0||dt>300){this.ema=0;this.slow=this.fast=0;return false;}
    this.ema=this.ema ? this.ema+(dt-this.ema)*.08 : dt;
    this.fps=1000/this.ema;
    const targetMs=1000/target, old=this.scale;
    if(this.ema>targetMs*1.20){this.slow+=dt;this.fast=0;}
    else if(this.ema<targetMs*1.07){this.fast+=dt;this.slow=0;}
    else this.fast=this.slow=0;
    if(this.slow>1700&&this.scale>.55){this.scale=Math.max(.55,Math.round((this.scale-.10)*100)/100);this.slow=this.fast=0;}
    if(this.fast>15000&&this.scale<1){this.scale=Math.min(1,Math.round((this.scale+.05)*100)/100);this.slow=this.fast=0;}
    return old!==this.scale;
  }
}
