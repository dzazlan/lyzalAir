// One shared shader; a single static ribbon mesh per island group.
// Shore-relative distance (metres) drives breaking waves moving landwards.
export const SURF_VERT = `
attribute float shoreDistance;
varying float vShore; varying vec3 vWorld;
void main(){vec4 w=modelMatrix*vec4(position,1.);vWorld=w.xyz;vShore=shoreDistance;gl_Position=projectionMatrix*viewMatrix*w;}
`;
export const SURF_FRAG = `
uniform float uTime,uNight;
varying float vShore; varying vec3 vWorld;
void main(){
 float dist=length(cameraPosition-vWorld);
 float fade=1.-smoothstep(1300.,4200.,dist);
 float phase=vShore*.40+uTime*1.70+sin(vWorld.x*.065+vWorld.z*.049)*.46;
 float ridge=.5+.5*cos(phase);
 float aa=clamp(fwidth(phase)*.22,.025,.21);
 float crest=smoothstep(.71-aa,.91+aa,ridge);
 float breakup=.65+.35*sin(vWorld.x*.28-vWorld.z*.19+uTime*.7);
 float shore=smoothstep(.8,4.,vShore)*(1.-smoothstep(26.,39.,vShore));
 float lace=.68+.32*sin(vWorld.x*.53+vWorld.z*.41+uTime*.32);
 float foam=max(crest*shore*breakup, .32*(1.-smoothstep(2.,7.,vShore))*lace)*fade;
 gl_FragColor=vec4(mix(vec3(.83,.98,.96),vec3(.12,.20,.27),uNight),foam*.88);
 #include <colorspace_fragment>
}
`;
export function shoreGeometry(T,rings,level,width=39){
 const pos=[],d=[],indices=[];
 for(const input of rings){
  const r=input.filter((p,i)=>!i||p[0]!==input[i-1][0]||p[1]!==input[i-1][1]);
  if(r.length>2&&r[0][0]===r.at(-1)[0]&&r[0][1]===r.at(-1)[1])r.pop();
  const n=r.length;if(n<3)continue;
  let area=0;for(let i=0;i<n;i++){const a=r[i],b=r[(i+1)%n];area+=a[0]*b[1]-b[0]*a[1];}
  const sign=area>=0?1:-1,base=pos.length/3;
  for(let i=0;i<n;i++){
   const a=r[(i+n-1)%n],b=r[i],c=r[(i+1)%n];
   const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,m=Math.hypot(c[0]-b[0],c[1]-b[1])||1;
   const nx=sign*((b[1]-a[1])/l+(c[1]-b[1])/m),ny=-sign*((b[0]-a[0])/l+(c[0]-b[0])/m),k=Math.hypot(nx,ny)||1;
   pos.push(b[0],level,-b[1],b[0]+nx/k*width,level,-(b[1]+ny/k*width));d.push(0,width);
   const j=base+i*2,q=base+((i+1)%n)*2;indices.push(j,q,j+1,q,q+1,j+1);
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('shoreDistance',new T.Float32BufferAttribute(d,1));g.setIndex(indices);g.computeBoundingSphere();return g;
}
export function surfFactory(T,state,level){
 const mat=new T.ShaderMaterial({name:'ShoreSurf80',uniforms:{uTime:state.uTime,uNight:state.uNight},vertexShader:SURF_VERT,fragmentShader:SURF_FRAG,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false});mat.forceSinglePass=true;
 return rings=>{const mesh=new T.Mesh(shoreGeometry(T,rings,level+.16),mat);mesh.renderOrder=3;return mesh;};
}
