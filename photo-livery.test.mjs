import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {analysePhoto,finProfile,isolatedTailLogo,letteringRegions,photoLayers} from './photo-livery.js';

// Pure raster analysis runs without a native canvas dependency.
const w=600,h=220;
function rect(data,l,t,r,b,color){for(let y=t;y<b;y++)for(let x=l;x<r;x++)data.set(color,(y*w+x)*4);}
const source=new Uint8ClampedArray(w*h*4);
rect(source,25,105,575,170,[245,245,245,255]);
rect(source,25,155,575,163,[5,60,130,255]);
for(let y=20;y<105;y++){
 const t=(y-20)/85;rect(source,Math.round(540-50*t),y,Math.round(567+8*t),y+1,[22,76,152,255]);
}
// Isolated, deliberately asymmetric L on the tail.
rect(source,539,59,543,81,[255,255,255,255]);rect(source,539,77,555,81,[255,255,255,255]);
// Three glyph-like shapes in a word separated by a word gap.
rect(source,140,120,145,146,[110,20,30,255]);rect(source,140,141,159,146,[110,20,30,255]);
rect(source,168,120,173,146,[110,20,30,255]);rect(source,168,120,186,125,[110,20,30,255]);rect(source,168,132,181,137,[110,20,30,255]);
rect(source,207,120,213,146,[110,20,30,255]);rect(source,207,120,225,125,[110,20,30,255]);
const a=analysePhoto(source,w,h);
assert.equal(a.nose,'left');assert.ok(a.confident);assert.equal(a.bodyTop,105);
const fin=finProfile(source,w,h,a.minY,a.bodyTop,330,w);
assert.equal(fin.top,20);assert.equal(fin.bottom,105);assert.ok(fin.spans[0].l>fin.spans[fin.spans.length-1].l);
const logo=isolatedTailLogo(source,w,fin);assert.ok(logo);assert.ok(logo.l<=539&&logo.r>=555&&logo.t<=59&&logo.b>=81);
const text=letteringRegions(source,w,h,a);
assert.ok(text.some(r=>r.l<=140&&r.r>=225&&r.t<=120&&r.b>=146),'whole word including gaps is grouped as one readable region');
assert.ok(!text.some(r=>r.r-r.l>500),'full-length cheatline is not treated as text');

// Real canvas tests are optional for contributors without the local native
// raster package. The game itself uses the browser's standard canvas API.
const require=createRequire(import.meta.url);
let createCanvas;try{({createCanvas}=require('@napi-rs/canvas'));}catch{}
if(createCanvas){
 globalThis.document={createElement:()=>createCanvas(1,1)};
 const input=createCanvas(w,h),ctx=input.getContext('2d'),id=ctx.createImageData(w,h);id.data.set(source);ctx.putImageData(id,0,0);
 const templates=[0,1].map(side=>{
  const c=createCanvas(1024,256),x=c.getContext('2d');if(side){x.translate(1024,0);x.scale(-1,1);}
  x.fillStyle='white';x.fillRect(0,140,1024,72);x.beginPath();x.moveTo(800,140);x.lineTo(935,12);x.lineTo(994,12);x.lineTo(1020,140);x.fill();return c;
 });
 const info={ftop:140/256,fbot:212/256,finTop:12/256,finU:800/1024};
 const result=photoLayers(input,info,'auto',true,{templates});
 assert.ok(result.tailAligned&&result.logoAligned);assert.deepEqual(Object.keys(result.layers),['0','1']);
 function coloredBounds(canvas,test,top,bottom){
  const x=canvas.getContext('2d'),d=x.getImageData(0,0,canvas.width,canvas.height).data;
  let l=canvas.width,r=0,t=bottom,b=top;
  for(let y=top;y<bottom;y++)for(let x=0;x<canvas.width;x++){
   const i=(y*canvas.width+x)*4;if(test(d,i)){l=Math.min(l,x);r=Math.max(r,x+1);t=Math.min(t,y);b=Math.max(b,y+1);}
  }
  return {l,r,t,b};
 }
 const red=(d,i)=>d[i+3]>200&&d[i]>75&&d[i]<160&&d[i+1]<50&&d[i+2]<70;
 const white=(d,i)=>d[i+3]>220&&d[i]>240&&d[i+1]>240&&d[i+2]>240;
 const leftBody=coloredBounds(result.previews[0],red,140,210),rightBody=coloredBounds(result.previews[1],red,140,210);
 assert.ok(leftBody.l<400&&rightBody.l>600,'title moves to corresponding fuselage position on both sides');
 // A narrow top stroke on the leftmost L and longer right-facing base on BOTH
 // sides. Mirroring would put the vertical stroke on the right of the word.
 for(const side of [0,1]){
  const c=result.previews[side],body=side?rightBody:leftBody,x=c.getContext('2d');
  const sample=(px,py)=>red(x.getImageData(Math.round(px),Math.round(py),1,1).data,0);
  assert.ok(sample(body.l+3,body.t+3),'first glyph retains its left vertical stroke');
  assert.ok(!sample(body.l+20,body.t+3),'L is not reversed or written backwards');
  const tail=coloredBounds(c,white,15,130);
  assert.ok(tail.r-tail.l>12&&tail.b-tail.t>12,'tail logo visible');
  const at=(px,py)=>white(x.getImageData(Math.round(px),Math.round(py),1,1).data,0);
  assert.ok(at(tail.l+2,tail.t+3),'tail logo retains left vertical');
  assert.ok(!at(tail.r-3,tail.t+3),'tail logo is not mirrored');
  const mask=templates[side].getContext('2d').getImageData(0,0,1024,256).data;
  for(let y=tail.t;y<tail.b;y++)for(let xx=tail.l;xx<tail.r;xx++)if(at(xx,y))assert.ok(mask[(y*1024+xx)*4+3]>100,'tail artwork stays within actual fin');
 }
 // A right-facing photo must also copy readable artwork, not swap sides.
 const reversed=createCanvas(w,h),rx=reversed.getContext('2d');rx.translate(w,0);rx.scale(-1,1);rx.drawImage(input,0,0);rx.resetTransform();
 // Source right-facing paint should itself read normally: restore the word.
 rx.clearRect(w-231,115,231-135,35);rx.drawImage(input,135,115,96,35,w-231,115,96,35);
 const rr=photoLayers(reversed,info,'auto',true,{templates});
 assert.equal(rr.analysis.nose,'right');assert.ok(rr.tailAligned);assert.deepEqual(Object.keys(rr.layers),['0','1']);
 const one=photoLayers(input,info,'left',false,{templates});assert.deepEqual(Object.keys(one.layers),['0']);
 const preview=photoLayers(input,info,'left',true,{templates,previewOnly:true,regions:[{l:125,r:240,t:115,b:152}]});
 assert.deepEqual(Object.keys(preview.layers),[]);assert.ok(preview.lettering.some(r=>r.l<=125&&r.r>=240));
 console.log('Photo livery: canvas raster, both directions, independent fin placement, readable letters, single-side and manual correction passed.');
}else console.log('Photo livery: pure analysis passed; native canvas not installed, raster tests skipped.');
