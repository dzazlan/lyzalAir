import {fleetLabel} from './fleet-custom.js?v=6.2.0';
import * as T from './lib/three.module.min.js';
export function openHangar(fleet,selected,{all={},ensure=null}={}){
 const dialog=document.createElement('dialog');
 dialog.id='hangar';
 dialog.innerHTML=`<style>
 #hangar{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;box-sizing:border-box;background:transparent;border:0;padding:0;color:white;font:600 14px system-ui;touch-action:none;overflow:hidden}
 #hangar::backdrop{background:transparent}
 #hangar header,#hangar footer{position:absolute;left:0;right:0;display:flex;align-items:center;gap:8px;padding:18px;justify-content:center;flex-wrap:wrap}
 #hangar header{top:0;justify-content:space-between;background:linear-gradient(#04192c99,transparent)}
 #hangar footer{bottom:0;background:linear-gradient(transparent,#04192ca6);padding-bottom:max(22px,env(safe-area-inset-bottom))}
 #hangar button,#hangar select{appearance:auto;color:#f0fbff;background:#09223bea;border:1px solid #94c8dc66;border-radius:9px;padding:10px 13px;font:600 14px system-ui;cursor:pointer}
 #hangar button[aria-pressed=true]{color:#06233b;background:#74e6dd}
 #hangar small{width:100%;text-align:center;text-shadow:0 1px 4px #00182a;font-size:12px}
 #hangar select{max-width:68vw}
 </style><header><select aria-label="Aircraft"></select><button id="exitHangar">Back</button></header>
 <footer><small>Drag to look around &nbsp; / &nbsp; Scroll to zoom</small><button>Exterior</button><button>Flight deck</button><button>Cabin</button></footer>`;
 document.body.append(dialog);
 const start=document.getElementById('start'),select=dialog.querySelector('select');
 for(const id of ensure?new Set([...Object.keys(all),...Object.keys(fleet)]):Object.keys(fleet))select.add(new Option(fleetLabel(fleet[id]?.spec||all[id]),id));
 select.value=fleet[selected]?selected:Object.keys(fleet)[0];
 const stage=new T.Scene(),cam=new T.PerspectiveCamera(40,1,.025,500);
 stage.background=new T.Color(0x7da6bc);
 const key=new T.DirectionalLight(0xfff5ec,2.1),fill=new T.HemisphereLight(0xf1faff,0xb6c8e0,2.1);
 key.position.set(5,8,4);stage.add(key,fill);
 const floor=new T.Mesh(new T.PlaneGeometry(400,400),new T.MeshStandardMaterial({color:0x537589}));
 floor.rotation.x=-Math.PI/2;stage.add(floor);
 const shadow=new T.Mesh(new T.CircleGeometry(1,64),new T.MeshBasicMaterial({color:0x13283c,opacity:.22,transparent:true}));
 shadow.rotation.x=-Math.PI/2;stage.add(shadow);
 const group=new T.Group();stage.add(group);
 let aside=null;const size=new T.Vector2(),sheet=new T.ShaderMaterial({uniforms:{t:{value:null}},depthTest:false,depthWrite:false,vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 v;uniform sampler2D t;void main(){gl_FragColor=vec4(texture2D(t,v).rgb,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'}),flat=new T.Scene(),flatCam=new T.OrthographicCamera(-1,1,1,-1,0,1),quad=new T.Mesh(new T.PlaneGeometry(2,2),sheet);quad.frustumCulled=false;flat.add(quad);
 let P,mode=0,yaw,pitch,zoom,drag,dirty=true;
 const buttons=[...dialog.querySelectorAll('footer button')];
 function reset(i){
  mode=i;yaw=i===0?.91:0;pitch=i===0?.24:i===1?-.28:-.105;zoom=1;dirty=true;
  buttons.forEach((b,k)=>b.setAttribute('aria-pressed',String(k===mode)));
 }
 async function change(){
  const id=select.value;if(!fleet[id]&&ensure){group.clear();select.disabled=true;try{await ensure(id);}finally{select.disabled=false;}if(!fleet[id]||!dialog.isConnected)return;}
  group.clear();P=fleet[id];P.root.updateMatrixWorld(true);
  const inv=P.root.matrixWorld.clone().invert();
  P.root.traverse(m=>{
    if(!m.isMesh||m===P.stairs||m===P.stairs?.userData.rail)return;
    for(let n=m;n!==P.root;n=n.parent)if(n===P.stairs||(!n.visible&&!P.interior.includes(n)))return;
    const copy=new T.Mesh(m.geometry,m.material);copy.matrixAutoUpdate=false;
    copy.matrix.multiplyMatrices(inv,m.matrixWorld);group.add(copy);
  });
  floor.position.y=-P.gearH;shadow.position.y=-P.gearH+.012;
  shadow.scale.set(P.spec.span*.16,P.spec.span*.43,1);
  reset(mode);
 }
 buttons.forEach((b,i)=>b.onclick=()=>reset(i));select.onchange=change;
 dialog.onpointerdown=e=>{if(e.target===dialog){drag=e;dialog.setPointerCapture(e.pointerId)}};
 dialog.onpointermove=e=>{if(drag){yaw-=(e.clientX-drag.clientX)*.007;pitch=T.MathUtils.clamp(pitch+(e.clientY-drag.clientY)*.006,mode?-1.3:.035,1.4);drag=e;dirty=true}};
 dialog.onlostpointercapture=()=>drag=null;
 dialog.onwheel=e=>{if(e.target!==select){zoom=T.MathUtils.clamp(zoom*Math.exp(e.deltaY*.001),.35,1.9);dirty=true}};
 dialog.querySelector('#exitHangar').onclick=()=>dialog.close();
 dialog.onclose=()=>{
  start.style.visibility='';dialog.remove();
  for(const o of [floor,shadow,quad]){o.geometry.dispose();o.material.dispose()}aside?.dispose();
 };
 change();start.style.visibility='hidden';dialog.showModal();
 return {draw(renderer){
   if(!dialog.open)return false;
   if(cam.aspect!==innerWidth/innerHeight)dirty=true;
   if(!dirty)return true;
   dirty=false;cam.aspect=innerWidth/innerHeight;
   if(mode===0){
    cam.fov=39;
    const d=P.spec.span*zoom*Math.max(1.19,1.75/cam.aspect);
    cam.position.set(d*Math.sin(yaw)*Math.cos(pitch),d*Math.sin(pitch),d*Math.cos(yaw)*Math.cos(pitch));
    cam.lookAt(0,0,0);
   }else{
    cam.fov=Math.min(108,78*zoom);
    if(mode===1){
      const screen=P.root.getObjectByName('Cockpit_LiveDisplays');
      if(screen)cam.position.set(0,screen.position.y+.39,screen.position.z-Math.max(.73,(screen.geometry.parameters?.width||1)*.61));
      else cam.position.copy(P.seats[0].eye);
    }
    else{
     const seats=P.seats.slice(2).map(s=>s.p);
     const rear=seats.length?Math.min(...seats.map(s=>s.z)):-1;
     cam.position.set((P.modelId||P.id)==='A330-200'?.98:(P.modelId||P.id)==='TwinOtter'?.19:0,(seats[0]?.y??-.3)+(P.spec.jet?1.06:.79),rear+.15);
     if((P.modelId||P.id)==='Dash8-Amb')cam.position.set(0,.54,1.1);
     if((P.modelId||P.id)==='Do228-MPA')cam.position.set(.08,.38,-2.16);
    }
    cam.rotation.set(pitch,Math.PI+yaw,0,'YXZ');
   }
   cam.updateProjectionMatrix();{ // the screen itself keeps no depth here, so the picture is made aside and then laid on it
    const d=renderer.getDrawingBufferSize(size),old=renderer.getRenderTarget();
    if(!aside){aside=new T.WebGLRenderTarget(d.x,d.y,{type:T.HalfFloatType,samples:2});sheet.uniforms.t.value=aside.texture;}else if(aside.width!==d.x||aside.height!==d.y)aside.setSize(d.x,d.y);
    renderer.setRenderTarget(aside);renderer.clear();renderer.render(stage,cam);renderer.setRenderTarget(null);renderer.render(flat,flatCam);renderer.setRenderTarget(old);
  }return true;
 }};
}
