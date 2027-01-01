// Maldives time, and a weather that follows the season: north-east monsoon December to April, south-west May to November. Not a live report.
export const mvt=()=>new Date(Date.now()+5*36e5);                 // read with the getUTC functions
export const hour=()=>{const d=mvt();return d.getUTCHours()+d.getUTCMinutes()/60};
export const clock=()=>{const d=mvt();return String(d.getUTCHours()).padStart(2,'0')+':'+String(d.getUTCMinutes()).padStart(2,'0')};
const rnd=(n,k)=>{const x=Math.sin(n*12.9898+k*78.233)*43758.5453;return x-Math.floor(x)};
export function weather(mode){const d=mvt(),m=d.getUTCMonth(),n=Math.floor(Date.now()/24e5),ne=m>10||m<4,sw=m>3&&m<11;
  const from=ne?50+rnd(n,1)*40-20:265+rnd(n,1)*50-25,kt=(ne?8:11)+rnd(n,2)*(ne?5:8),p=ne?(m<4&&m>0||m===0?.08:.2):sw?.28:.2;
  const rain=mode==='Rain'||mode==='By season'&&rnd(n,3)<p;return{rain,from:Math.round(from/10)*10,kt:Math.round(kt+(rain?4:0))}}
