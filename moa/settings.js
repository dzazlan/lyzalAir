// The player's choices: kept in this browser, applied the moment they change.
const KEY='lyzal-tower-settings';
const coarse=matchMedia('(pointer:coarse)').matches;
export const SET={gfx:'med',fps:60,mirror:false,shadows:true,master:.8,music:.35,atc:.6,sea:.5,eng:.7,ui:.6,cam:1,zoom:1,auto:true,invert:false,land:'Ask',park:'Ask',wash:'Ask',radar:true,lang:'en',units:'ft',tags:true,light:'Live',wx:'By season',wide:null};
try{Object.assign(SET,JSON.parse(localStorage.getItem(KEY))||{})}catch{}
const hear=[];export const onSet=f=>hear.push(f);
export const put=(k,v)=>{SET[k]=v;try{localStorage.setItem(KEY,JSON.stringify(SET))}catch{}hear.forEach(f=>f(k,v))};
// numbers in the chosen units
const f0=n=>Math.round(n).toLocaleString('en-US');
export const U={wind:kt=>SET.units==='ft'?f0(kt)+' kt':f0(kt*1.852)+' km/h',speed:ms=>SET.units==='ft'?f0(ms*1.94384)+' kt':f0(ms*3.6)+' km/h',height:m=>SET.units==='ft'?f0(Math.round(m*3.28084/10)*10)+' ft':f0(m)+' m',length:m=>SET.units==='ft'?f0(m*3.28084)+' ft':f0(m)+' m',dist:nm=>SET.units==='ft'?f0(nm)+' nm':f0(nm*1.852)+' km'};
