// Side-on photograph -> normalized fuselage and tail layers. The foreground
// mask is supplied by the paint shop's local background-removal routine.
export function analysePhoto(data,w,h){
 let minX=w,minY=h,maxX=-1,maxY=-1;const rows=new Uint32Array(h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(data[(y*w+x)*4+3]>140){
  minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);rows[y]++;
 }
 if(maxX-minX<10||maxY-minY<4)return null;
 const width=maxX-minX+1,height=maxY-minY+1;
 let bodyTop=-1,bodyBottom=-1,peak=0;for(let y=minY;y<=maxY;y++)peak=Math.max(peak,rows[y]);
 for(let y=minY;y<=maxY;y++)if(rows[y]>=Math.max(width*.34,peak*.60)){
  if(bodyTop<0)bodyTop=y;bodyBottom=y;
 }
 if(bodyTop<0||bodyBottom-bodyTop<3){bodyTop=minY+height*.30;bodyBottom=minY+height*.82;}
 let left=0,right=0;
 for(let y=minY;y<bodyTop;y++)for(let x=minX;x<=maxX;x++){
  if(data[(y*w+x)*4+3]<=140)continue;const u=(x-minX)/width;
  if(u<.35)left++;if(u>.65)right++;
 }
 const nose=left>right?'right':'left';
 return {minX,minY,maxX,maxY,width,height,bodyTop,bodyBottom:Math.min(maxY,bodyBottom+1),nose,
  confident:width>=height*2.1&&Math.max(left,right)>Math.min(left,right)*1.3&&!(minX===0&&maxX===w-1&&minY===0&&maxY===h-1)};
}
export function photoLayers(canvas,info,orientation='auto',both=false){
 const {width:w,height:h}=canvas,ctx=canvas.getContext('2d',{willReadFrequently:true});
 const a=analysePhoto(ctx.getImageData(0,0,w,h).data,w,h);if(!a)throw Error('No clear aircraft foreground. Try adjusting background removal.');
 const nose=orientation==='auto'?a.nose:orientation,correct=nose==='left'?0:1;
 const W=1024,H=256,result={analysis:a,layers:{}};
 for(const side of both?[0,1]:[correct]){
  const out=document.createElement('canvas');out.width=W;out.height=H;const x=out.getContext('2d');
  const top=info.ftop*H,bottom=info.fbot*H,finTop=info.finTop*H;
  x.imageSmoothingQuality='high';
  if(side!==correct){x.translate(W,0);x.scale(-1,1);}
  const bodyH=Math.max(1,a.bodyBottom-a.bodyTop);
  x.drawImage(canvas,a.minX,a.bodyTop,a.width,bodyH,0,top,W,Math.max(1,bottom-top));
  // The tail is separately aligned to the destination fin, rather than
  // stretching the whole aircraft photo to the bounding rectangle.
  const tailW=a.width*.36,tailX=nose==='left'?a.maxX-tailW+1:a.minX;
  const destW=Math.max(.1,1-info.finU)*W,destX=nose==='left'?W-destW:0;
  if(a.bodyTop>a.minY&&top>finTop)x.drawImage(canvas,tailX,a.minY,tailW,a.bodyTop-a.minY,destX,finTop,destW,top-finTop+1);
  result.layers[side]=out.toDataURL('image/png');
 }
 return result;
}
