// Fictional volcanic island, deliberately separate from mapped Maldives geography.
export const HIGHLAND={x:75000,z:75000,radius:4800,peak:880};
const sat=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{x=sat(x);return x*x*(3-2*x);};
export function highlandHeight(x,z,water=-1.78){
 const u=x/HIGHLAND.radius,v=z/HIGHLAND.radius,a=Math.atan2(v,u);
 const coast=Math.hypot(u,v)/(.84+.09*Math.sin(a*3+.4)+.045*Math.sin(a*7));
 const land=smooth((1-coast)*5);
 const ridge=Math.exp(-((u+.22)**2/.12+(v+.05)**2/.47));
 const peak=Math.exp(-((u-.24)**2/.05+(v+.30)**2/.12));
 const folds=.5+.5*Math.sin(u*29+Math.sin(v*16)*1.4);
 const relief=land*(53+ridge*620+peak*390+folds*(34+ridge*100)+32*Math.sin(v*11+u*7));
 return water-8+land*12+relief;
}
export function buildHighland(T,water=-1.78,segments=112){
 const d=HIGHLAND.radius*2,g=new T.PlaneGeometry(d,d,segments,segments);g.rotateX(-Math.PI/2);
 const p=g.attributes.position,col=new Float32Array(p.count*3);
 const beach=new T.Color('#e8d5ad'),sea=new T.Color('#3e99a2'),grass=new T.Color('#527f49'),forest=new T.Color('#284f39'),rock=new T.Color('#77766b'),summit=new T.Color('#bbb5a3'),c=new T.Color();
 for(let i=0;i<p.count;i++){
   const x=p.getX(i),z=p.getZ(i),h=highlandHeight(x,z,water),slope=Math.hypot(highlandHeight(x+18,z,water)-h,highlandHeight(x,z+18,water)-h)/18;
   p.setY(i,h);const variety=.5+.5*Math.sin(x*.003+Math.sin(z*.004)*2);
   c.copy(h<water+3?sea:beach).lerp(grass,smooth((h-water-5)/38));
   c.lerp(forest, smooth((h-48)/175)*variety*.78);
   c.lerp(rock,smooth((slope-.38)/.65)*smooth((h-30)/110));
   c.lerp(summit,smooth((h-550)/260)*.8);
   c.multiplyScalar(.91+.13*Math.sin(x*.018+Math.cos(z*.012)));c.toArray(col,i*3);
 }
 p.needsUpdate=true;g.setAttribute('color',new T.BufferAttribute(col,3));g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();g.computeBoundsTree?.();
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.94,name:'Highland_Terrain'});
 const m=new T.Mesh(g,mat);m.position.set(HIGHLAND.x,0,HIGHLAND.z);m.name='Fictional highland training island';m.receiveShadow=true;m.updateMatrixWorld(true);return m;
}
