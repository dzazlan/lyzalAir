export const WEATHER = Object.freeze({
  dry:{wet:0,snow:0,wind:0,label:'Fair'},
  rain:{wet:.75,snow:0,wind:0,label:'Tropical rain'},
  storm:{wet:1,snow:0,wind:8,label:'Thunderstorm'},
  snow:{wet:.25,snow:1,wind:0,label:'Snow (fantasy)'}
});
export function createWeather(saved){
  return {mode:Object.hasOwn(WEATHER,saved)?saved:'dry',wet:0,snow:0,wind:0};
}
export function stepWeather(w,dt){
  const p=WEATHER[w.mode]||WEATHER.dry;
  dt=Math.max(0,Math.min(.1,dt||0));
  for(const k of ['wet','snow','wind']) w[k]+=(p[k]-w[k])*(1-Math.exp(-dt*(k==='wind'?.7:k==='snow'?.16:.28)));
}
export const weatherGrip=(w,water=false)=>water?1:Math.max(.45,1-.25*w.wet-.43*w.snow);
const valid=m=>m&&Number.isFinite(m.X)&&Number.isFinite(m.Y)&&Math.abs(m.X)<2e6&&Math.abs(m.Y)<2e6&&Number.isFinite(m.hdg)&&['parked','airborne','taxiing','wrecked','moored','home'].includes(m.status);
export function fleetTracker(saved,write){
  const entries=new Map();
  if(Array.isArray(saved))for(const m of saved.slice(0,32))if(m&&typeof m.id==='string'&&valid(m))entries.set(m.id,m);
  let dirty=false;
  return {
    get:id=>entries.get(id),
    update(m){if(!valid(m)||typeof m.id!=='string')return;const old=entries.get(m.id);
      if(old&&Math.hypot(m.X-old.X,m.Y-old.Y)<1&&Math.abs(m.hdg-old.hdg)<3&&old.status===m.status)return;
      if(entries.size>=32&&!entries.has(m.id))return;
      entries.set(m.id,{id:m.id,X:m.X,Y:m.Y,hdg:m.hdg,status:m.status,updated:Date.now()});dirty=true;},
    prune(ids){for(const k of entries.keys())if(!ids.has(k)){entries.delete(k);dirty=true;}},
    save(){if(dirty){write([...entries.values()]);dirty=false;}}
  };
}
// One capped 2D backing store. No new scene objects, shadow maps or 3D particle targets.
export function makeSnow(){
  let c=null,g=null,lastW=0,lastH=0,live=false;
  const N=144,x=new Float32Array(N),y=new Float32Array(N),s=new Float32Array(N);
  for(let i=0;i<N;i++){x[i]=Math.random();y[i]=Math.random();s[i]=.45+Math.random();}
  return (dt,strength,visible,fps,wind)=>{
    if(!visible||strength<.025){if(live){c.hidden=true;live=false;}return;}
    if(!c){c=document.createElement('canvas');c.id='weatherSnow';c.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:1';document.body.append(c);g=c.getContext('2d');if(!g)return;}
    if(!g)return;
    const ratio=Math.min(1,640/innerWidth,480/innerHeight),w=Math.max(1,Math.round(innerWidth*ratio)),h=Math.max(1,Math.round(innerHeight*ratio));
    if(w!==lastW||h!==lastH){c.width=lastW=w;c.height=lastH=h;}
    c.hidden=false;live=true;g.clearRect(0,0,w,h);g.fillStyle='white';g.globalAlpha=Math.min(.85,.8*strength);
    const n=fps>0&&fps<27?72:N;g.beginPath();
    for(let i=0;i<n;i++){x[i]=(x[i]+dt*(.015+wind*.0015)*s[i]+1)%1;y[i]=(y[i]+dt*.13*s[i])%1;const r=.6+s[i]*.85;g.moveTo(x[i]*w+r,y[i]*h);g.arc(x[i]*w,y[i]*h,r,0,Math.PI*2);}
    g.fill();
  };
}
// Quiet filtered procedural ambience, connected to the existing master mute/limiter.
export function makeRainAudio(){
  let source=null,gain=null,filter=null;
  return (ctx,master,amount,inside)=>{
    if(!ctx||!master)return;
    if(amount>.015&&!source){const b=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),a=b.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
      source=ctx.createBufferSource();source.buffer=b;source.loop=true;filter=ctx.createBiquadFilter();filter.type='lowpass';gain=ctx.createGain();gain.gain.value=0;source.connect(filter);filter.connect(gain);gain.connect(master);source.start();
    }
    if(source){gain.gain.setTargetAtTime(amount*(inside?.035:.07),ctx.currentTime,.18);filter.frequency.setTargetAtTime(inside?500:1600,ctx.currentTime,.2);
      if(amount<=0&&gain.gain.value<.002){source.stop();source.disconnect();filter.disconnect();gain.disconnect();source=gain=filter=null;}}
  };
}
