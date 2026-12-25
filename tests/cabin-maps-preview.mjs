import {cabinStart,cabinMove} from '../classic/aircraft-preview-cabin.js';
import fs from 'node:fs';
const data=JSON.parse(fs.readFileSync(process.argv[2] || new URL('../classic/cabin-paths.json',import.meta.url),'utf8')),R=data.R;
for(const [id,m] of Object.entries(data.planes)){
 const a=new Uint8Array(m.w*m.h);let o=0;for(let i=0;i<m.m.length;i+=2){a.fill(m.m[i],o,o+m.m[i+1]);o+=m.m[i+1];}m.a=a;
 const api={map:()=>m,floor(m,x,z){let i=Math.round(x/R)-m.i,k=Math.round(z/R)-m.k;if(i<0||k<0||i>=m.w||k>=m.h)return null;const v=m.a[k*m.w+i];return v?m.y+(v-100)*.02:null;}};
 const p={modelId:id,seats:[{pilot:true,p:{x:0,z:(m.k+m.h*.5)*R}}]};
 const c=cabinStart(api,p,R);if(!c)throw Error(id);
 const first=c.feet.z;let end=[];
 for(const y of [-1,1]){
  for(let n=0;n<1500;n++)cabinMove(api,c,{x:0,y},Math.PI,1/30,R);
  const f=y<0?c.front:c.rear,cell=f.idx(c.feet.x,c.feet.z),remaining=f.dist[cell];
  end.push({z:c.feet.z.toFixed(2),remaining});
  if(remaining>3||!remaining||api.floor(m,c.feet.x,c.feet.z)===null)throw Error(id+' stuck '+JSON.stringify(end));
 }
 console.log(id,first.toFixed(2),end);
}
