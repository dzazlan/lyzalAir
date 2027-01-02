import { lightPoints } from './plane-lights.js';
import {freeGates,gateCenter,isTerminalGate,runwayKey,taxiExit} from './airport-gates.js';
// traffic.js - other planes and boats around the player, so the islands feel busy.
// Planes: arrivals land on the nearest runway that suits them, departures take off and climb away, and overflights cross the sky.
// Boats: dhonis, speedboats and ferries sail between islands. Everything is spawned near the camera and removed when far away.
// Object3D.clone recursively JSON-stringifies userData. Player livery materials
// contain texture/canvas metadata, so this can synchronously encode images when
// an AI plane spawns. Copy only the visible exterior and small damage tags.
// The 737 remains a flyable model, but never appears as autonomous traffic.
export const AI_INTERNATIONAL_TYPES=Object.freeze(['A320','A330-200','B787-9']);
export const aiTrafficAllowed=model=>!/^(B737|A400M|An22|Tilt)/.test(model)&&model!=='Kandu';
const AI_INTERIOR=/^(Cabin_|Cockpit_|Lavatory|Galley|Cargo_Pallet|Boarding_Stairs)/;
export function cloneTrafficTree(source){
  if(source.name==="DistantAirframe")return null;
  if(source.userData.scar||source.userData.fx||source.isPoints||AI_INTERIOR.test(source.name))return null;
  const data=source.userData;
  let clone;source.userData={};
  try{clone=source.clone(false);}finally{source.userData=data;}
  clone.userData={};
  if(typeof data.section==='string')clone.userData.section=data.section;
  if(data.trim)clone.userData.trim=true;
  if(data.damageOriginal)clone.visible=data.damageOriginal.visible!==false;
  if(data.lodOriginal){clone.visible=true;delete clone.userData.lodOriginal;}
  if(clone.isMesh){clone.castShadow=true;clone.receiveShadow=false;}
  for(const child of source.children){const c=cloneTrafficTree(child);if(c)clone.add(c);}
  return clone;
}
export function initTraffic(ctx) {
  const { THREE, scene, planes, FLEET, MIN_RWY, ILS, AIRPORTS, places, groundAt, WATER_Y, camera, st, flyingPlane, LAYOUT } = ctx;
  const D2R = Math.PI / 180, KT = 1.9438;
  const counts = { planes: 4, boats: 8 };
  const W2T = (X, Y, h) => new THREE.Vector3(X, h, -Y);
  const yawOf = hdg => Math.PI - hdg * D2R;            // compass heading -> plane yaw (nose is local +Z)
  const INTERIOR = /^(Cabin_|Cockpit_|Lavatory|Galley|Cargo_Pallet|Boarding_Stairs)/;

  // ------------------------------------------------------------ a copy of a parked plane to fly around
  const pool = new Map();     // model id -> spare copies
  function makeCopy(id, any) {
    const P = planes[id] || ctx.templates?.[id]; if (!P || !any && !aiTrafficAllowed(P.modelId||P.spec.model||id)) return null;
    const spare = (pool.get(id) || []).pop(); if (spare) { spare.root.visible = true;spare.paintEpoch=(spare.paintEpoch||0)+1;ctx.paintAI?.(spare);return spare; }
    const root=cloneTrafficTree(P.root);if(!root)return null;root.visible=true;
    const mixer = new THREE.AnimationMixer(root); let spin = null, gear = null;
    const sa = P.actions[P.spec.spin]; if (sa) { spin = mixer.clipAction(sa.getClip()); spin.setLoop(THREE.LoopRepeat); spin.play(); spin.timeScale = 2.4; }
    const ga = P.actions.GearRetract; if (ga) { gear = mixer.clipAction(ga.getClip()); gear.setLoop(THREE.LoopOnce); gear.clampWhenFinished = true; gear.play(); gear.paused = true; gear.time = 0; }
    for (const n in P.actions) if (/_Open$/.test(n)) { /* doors stay shut */ }
    const lights = beaconLights(root, P);
    scene.add(root);
    const meshes=[];root.traverse(o=>{if(o.isMesh)meshes.push(o)});
    const copy={id,root,mixer,spin,gear,P,lights,meshes,spec:P.spec,gearH:P.gearH,noseZ:P.noseZ,paintEpoch:1,
      doorInfo:P.doorInfo,traffic:true,velocity:new THREE.Vector3(),react(v,amount){
        this.velocity.copy(v);
        const d=this.damage;
        if(d&&(this.collisionWreck||this.wrecked||d.wingL>=1||d.wingR>=1||d.tail>=1||d.engineL+d.engineR>=2||(this.grounded&&amount>.005))){
          this.impacted=true;
        }
      }};ctx.paintAI?.(copy);return copy;
  }
  function release(c, a) { c.paintEpoch=(c.paintEpoch||0)+1;ctx.clearAIPaint?.(c);ctx.repairAircraft(c);c.impacted=false;c.velocity.set(0,0,0);c.grounded=false; if (a && a.stand) taken.delete(a.stand); c.root.visible = false; if (!pool.has(c.id)) pool.set(c.id, []); const free=pool.get(c.id); if(free.length<1)free.push(c);else {c.mixer.stopAllAction();c.mixer.uncacheRoot(c.root);c.root.removeFromParent();for(const l of c.lights)l.sp.material.dispose();} }
  // small blinking nav / beacon / strobe glows so traffic shows at dusk and night
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  function sprite(color, s) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.scale.setScalar(s); return m; }
  function beaconLights(root, P) {
    const at = lightPoints(P, THREE), out = [];
    const add = (c, p, s, kind) => { const sp = sprite(c, s); sp.position.copy(p); root.add(sp); out.push({ sp, kind }); };
    add('#ff2a2a', at.left, 1, 'nav'); add('#2aff4a', at.right, 1, 'nav'); add('#ffffff', at.tail, .8, 'nav');
    add('#ff3030', at.top, 1.2, 'beacon'); add('#ffffff', at.left, 1.7, 'strobe'); add('#ffffff', at.right, 1.7, 'strobe');
    return out;
  }

  // ------------------------------------------------------------ runways near the player
  function runways() {
    const A = AIRPORTS();
    return ILS().map(L => { const ap = A.find(a => L.name.startsWith(a.name)); return ap ? { L, len: ap.len, ap } : null; }).filter(Boolean);   // ap.F has the apron for the small airports
  }
  const fitting = len => Object.keys(FLEET).filter(id => planes[id] && aiTrafficAllowed(planes[id].modelId||FLEET[id].model||id) && (MIN_RWY[id] || 0) <= len && id !== 'Dash8-Amb');

  // ------------------------------------------------------------ AI planes
  const ai = [];
  function playerPos() { return flyingPlane() ? st.pos : camera.position; }
  function busyRunway(R) {   // the player is on or right next to this runway
    const p = playerPos(), X = p.x, Y = -p.z, h = R.L.hdg * D2R, dx = X - R.L.thrX, dy = Y - R.L.thrY;
    const along = dx * Math.sin(h) + dy * Math.cos(h), cross = dx * Math.cos(h) - dy * Math.sin(h);
    return along > -4000 && along < R.len + 1500 && Math.abs(cross) < 250 && p.y - groundAt(p.x, p.z).y < 400;
  }
  const international=AI_INTERNATIONAL_TYPES;
  let visitorSeq=1,seeded=false;
  const allTypes=id=>planes[id]||ctx.templates?.[id];
  const occupied=()=>new Set([...Object.values(FLEET).map(f=>f.stand),...(ctx.occupiedStands?.()||[])]);
  const taken = new Set();
  function runwayTaken(R,except=null){
   return ai.some(a=>a!==except&&a.R&&runwayKey(a.R)===runwayKey(R)&&
    (a.mode==='arrive'||(a.mode==='depart'&&(!a.air||a.h-a.R.L.aimY3<160))||a.mode==='taxiOut'||(a.mode==='taxi'&&a.wp<2)));
  }
  function visitor(R,initial=false){
   const p=playerPos();if(!R||(!initial&&(busyRunway(R)||runwayTaken(R))))return false;
   if(ai.filter(a=>a.international).length>=Math.min(4,Math.max(1,counts.planes)))return false;
   for(let i=0;i<international.length;i++){
    const id=international[(visitorSeq+i)%international.length],P=allTypes(id);if(!P||R.len<(P.spec.minRunway||MIN_RWY[id]||1700))continue;
    const free=freeGates(LAYOUT,P.spec,taken,occupied());
    if(!free.length)continue;
    const S=initial?free[0]:free[(visitorSeq+i)%free.length],c=makeCopy(id);if(!c)continue;
    const h=R.L.hdg*D2R,fx=Math.sin(h),fy=Math.cos(h),dist=5000+Math.random()*1200;
    const a={c,R,international:true,stand:S.id,parkHdg:S.heading_deg,flightNo:'IA '+(410+visitorSeq%500),origin:['Colombo','Dubai','Doha','Singapore','Kuala Lumpur','Istanbul'][visitorSeq%6],
      mode:'arrive',X:R.L.aimX-fx*dist,Y:R.L.aimY-fy*dist,h:R.L.aimY3+c.gearH+Math.tan(3*D2R)*dist,hdg:R.L.hdg,v:P.spec.vs0*1.3/KT,vs:0,pitch:.03,bank:0,gearDown:true,t:0};
    c.flightNo=a.flightNo;c.origin=a.origin;taken.add(S.id);visitorSeq=(visitorSeq+i+1)%10000;
    if(initial){const pos=gateCenter(S,c.noseZ);a.X=pos.x;a.Y=-pos.z;a.h=groundAt(pos.x,pos.z).y+c.gearH;a.hdg=S.heading_deg;a.mode='parked';a.parkT=0;a.onGround=true;a.v=0;a.pitch=0;a.c.grounded=true;if(c.spin)c.spin.timeScale=0;}
    c.root.position.copy(W2T(a.X,a.Y,a.h));c.root.rotation.set(0,yawOf(a.hdg),0);c.root.updateMatrixWorld(true);
    ai.push(a);return true;
   }
   return false;
  }
  function spawnPlane() {
    const p = playerPos(), X = p.x, Y = -p.z;
    const rws = runways().map(R => ({ R, d: Math.hypot(R.L.thrX - X, R.L.thrY - Y) })).filter(o => o.d < 22000).sort((a, b) => a.d - b.d);
    const vr=rws.find(o=>/^Velana/.test(o.R.ap.name));
    if(vr&&Math.hypot(p.x+440,p.z-1400)<16000&&visitor(vr.R))return;
    const r = Math.random();
    if (rws.length && r < 0.7) {
      const R = rws[Math.floor(Math.random() * Math.min(3, rws.length))].R;
      if (busyRunway(R) || runwayTaken(R)) return;
      const ids = fitting(R.len).filter(id=>!/^Velana/.test(R.ap.name)||!FLEET[id].jet); if (!ids.length) return;
      const id = ids[Math.floor(Math.random() * ids.length)], c = makeCopy(id); if (!c) return;
      const s = FLEET[id], h = R.L.hdg * D2R, fx = Math.sin(h), fy = Math.cos(h), gy = R.L.aimY3;
      if (r < 0.38) {   // arrival: 12 km out on the extended centreline, 3 degrees
        const dist = 12000, ax = R.L.aimX - fx * dist, ay = R.L.aimY - fy * dist;
        ai.push({ c, mode: 'arrive', R, X: ax, Y: ay, h: gy + c.P.gearH + Math.tan(3 * D2R) * dist, hdg: R.L.hdg, v: s.vs0 * 1.3 / KT, vs: 0, pitch: 0.03, bank: 0, gearDown: true, t: 0 });
      } else {          // departure: lined up on the runway, rolling
        const a = { c, mode: 'depart', R, X: R.L.thrX + fx * 40, Y: R.L.thrY + fy * 40, h: gy + c.P.gearH, hdg: R.L.hdg, v: 3, vs: 0, pitch: 0, bank: 0, gearDown: true, t: 0, turn: (Math.random() - 0.5) * 140 };
        ai.push(a);
      }
    } else {            // overflight: cross the sky at a random height
      const ids = Object.keys(FLEET).filter(id => planes[id] && aiTrafficAllowed(planes[id].modelId||FLEET[id].model||id) && id !== 'Dash8-Amb'); const id = ids[Math.floor(Math.random() * ids.length)];
      const c = makeCopy(id); if (!c) return;
      const a0 = Math.random() * Math.PI * 2, d0 = 9000 + Math.random() * 3000, hdg = (a0 / D2R + 180 + (Math.random() - 0.5) * 60 + 360) % 360;
      const sea = FLEET[id].sea, alt = sea ? 250 + Math.random() * 300 : FLEET[id].jet ? 2500 + Math.random() * 4000 : 900 + Math.random() * 2000;
      ai.push({ c, mode: 'cruise', X: X + Math.sin(a0) * d0, Y: Y + Math.cos(a0) * d0, h: WATER_Y + alt, hdg, v: (FLEET[id].jet ? 230 : FLEET[id].sea ? 120 : 190) / KT, vs: 0, pitch: 0.02, bank: 0, gearDown: false, t: 0 });
    }
  }
  // ---- after landing: off the runway at the next exit, along the taxiway, into a free stand (Velana) or onto the apron
  function planTaxi(a) {
    const L = a.R.L, h = L.hdg * D2R, dirY = Math.cos(h), dirX = Math.sin(h), along = (x, y) => x * dirX + y * dirY, here = along(a.X, a.Y);
    const noseZ = a.c.P.noseZ;
    if (/^Velana/.test(a.R.ap.name) && LAYOUT && LAYOUT.taxi_nodes) {
      const ex=taxiExit(LAYOUT,L,a.X,a.Y);
      if(!ex)return;
      const used=occupied();
      const twY=ex[ex.length-1][1];
      const stands=LAYOUT.stands.filter(s=>a.international?s.id===a.stand:(!isTerminalGate(s.id)&&!used.has(s.id)&&!taken.has(s.id)&&s.x<0&&(s.class!=='C'||a.c.spec.span<36)))
        .sort((p,q)=>Math.abs(p.y-twY)-Math.abs(q.y-twY));
      const S=stands[0];if(!S)return;
      const sh = S.heading_deg * D2R, ox = S.x - Math.sin(sh) * noseZ, oy = S.y - Math.cos(sh) * noseZ;   // the plane's centre, one nose length behind the stand mark
      a.path = [[ex[0][0], ex[0][1]], ...ex.slice(1), [-188, twY], [-188, oy], [ox - Math.sin(sh) * 55, oy - Math.cos(sh) * 55], [ox, oy]];
      a.stand = S.id; taken.add(S.id); a.parkHdg = S.heading_deg;
    } else {   // smaller airports: off the runway towards the apron, then into a free slot
      const ap = a.R.ap.F && a.R.ap.F.apron; if (!ap) return;
      const k = ai.filter(o => o !== a && o.R && o.R.ap === a.R.ap && (o.mode === 'taxi' || o.mode === 'parked')).length; if (k >= 3) return;
      const F = a.R.ap.F, sx = F.origin_X + ap.c[0] + dirX * (k - 1) * 38, sy = F.origin_Y + ap.c[1] + dirY * (k - 1) * 38;   // apron is stored relative to the airport
      const ahead = [a.X + dirX * 60, a.Y + dirY * 60];
      a.path = [ahead, [sx, sy]]; a.parkHdg = (Math.atan2(sx - ahead[0], sy - ahead[1]) / D2R + 360) % 360;
    }
    a.wp = 0;
  }
  function prepareDeparture(a){
    const R=runways().filter(r=>/^Velana/.test(r.ap.name)).sort((p,q)=>Math.abs(p.L.thrY-a.Y)-Math.abs(q.L.thrY-a.Y))[0];
    if(!R||busyRunway(R)||runwayTaken(R,a))return false;
    if(ai.some(o=>o!==a&&o.R&&runwayKey(o.R)===runwayKey(R)&&['pushback','taxi','taxiOut'].includes(o.mode)))return false;
    const exit=Object.values(LAYOUT.taxi_nodes).map(p=>Math.abs(p[0][0])<30?p:p.slice().reverse())
      .sort((p,q)=>Math.abs(p[0][1]-R.L.thrY)-Math.abs(q[0][1]-R.L.thrY))[0];
    if(!exit)return false;
    a.R=R;a.mode='pushback';a.pushX=Math.min(-235,a.X+72);a.v=0;a.exit=exit;a.parkT=0;
    return true;
  }
  function setGear(a, down) { a.gearDown = down; }
  function gearStep(a, dt) {      // 0 = down, 1 = up; the clip is posed by hand
    const g = a.c.gear; if (!g) return; a.gp = a.gp === undefined ? (a.gearDown ? 0 : 1) : a.gp;
    a.gp += ((a.gearDown ? 0 : 1) - a.gp) > 0 ? Math.min(dt / 6, 1 - a.gp) : -Math.min(dt / 6, a.gp);
    g.paused = true; g.time = a.gp * g.getClip().duration;
  }
  function stepPlane(a, dt) {
    const s = a.c.spec; a.t += dt; let want = { hdg: a.hdg, vs: 0, v: a.v, pitch: 0.03 };
    if (a.mode === 'arrive') {
      const L = a.R.L, h = L.hdg * D2R, fx = Math.sin(h), fy = Math.cos(h), along = -((a.X - L.aimX) * fx + (a.Y - L.aimY) * fy);
      const cross = (a.X - L.aimX) * fy - (a.Y - L.aimY) * fx, ground = L.aimY3 + a.c.P.gearH;
      want.hdg = L.hdg - Math.max(-20, Math.min(20, cross * 0.02));
      if (!a.onGround) {
        const gs = ground + Math.max(0, along) * Math.tan(3 * D2R), hAgl = a.h - ground;
        want.vs = Math.max(-6, Math.min(1, (gs - a.h) * 0.4 - a.v * Math.tan(3 * D2R)));
        want.v = s.vs0 * (hAgl < 15 ? 1.12 : 1.3) / KT; want.pitch = hAgl < 12 ? 0.08 : 0.03;
        if (hAgl < 12) want.vs = -0.9;
        if (a.h <= ground + 0.05) { a.onGround = true; a.h = ground; }
      } else { want.vs = 0; a.h = groundAt(...(p => [p.x, p.z])(W2T(a.X, a.Y, 0))).y + a.c.P.gearH; a.v = Math.max(0, a.v - 2.2 * dt); want.v = a.v; want.pitch = 0;
        if (a.v < 13) { planTaxi(a); if (!a.path) return false; a.mode = 'taxi'; } }
    } else if (a.mode === 'depart') {
      const vr = s.vr / KT;
      if (!a.air) { a.v += (s.jet ? 2.0 : 2.6) * dt; want.v = a.v; want.pitch = a.v > vr * 0.95 ? Math.min(0.14, (a.pitch || 0) + 0.05 * dt) : 0; a.h = groundAt(...(p => [p.x, p.z])(W2T(a.X, a.Y, 0))).y + a.c.P.gearH;
        if (a.v > vr * 1.05) { a.air = true; a.vs = 1; } }
      else { want.v = Math.min(vr * 1.6, a.v + 1.2 * dt); want.vs = 8; want.pitch = 0.12; const agl = a.h - a.R.L.aimY3;
        if (agl > 25) setGear(a, false);
        if (agl > 180) want.hdg = a.R.L.hdg + a.turn; if (agl > 900) { want.vs = 2; want.pitch = 0.05; } }
    } else if(a.mode==='pushback'){
      a.v=Math.min(3,a.v+dt);a.X=Math.min(a.pushX,a.X+a.v*dt);
      a.h=groundAt(a.X,-a.Y).y+a.c.gearH;a.c.root.position.copy(W2T(a.X,a.Y,a.h));
      a.c.root.rotation.set(0,yawOf(a.hdg),0,'YXZ');a.c.mixer.update(dt);
      if(a.X>=a.pushX-.03){
        if(a.stand)taken.delete(a.stand);a.stand=null;
        const ex=a.exit,L=a.R.L,h=L.hdg*D2R,tw=ex[ex.length-1];
        a.path=[[-188,a.Y],[-188,tw[1]],...ex.slice(0,-1).reverse(),[L.thrX+Math.sin(h)*40,L.thrY+Math.cos(h)*40]];
        a.wp=0;a.mode='taxiOut';a.v=0;
      }
      return true;
    } else if (a.mode === 'taxi' || a.mode === 'taxiOut' || a.mode === 'parked') {
      a.h = groundAt(...(p => [p.x, p.z])(W2T(a.X, a.Y, 0))).y + a.c.P.gearH; want.pitch = 0; want.vs = 0; a.vs = 0;
      if(a.mode==='taxi'||a.mode==='taxiOut'){
        const P=a.path, target=P[a.wp],dx=target[0]-a.X,dy=target[1]-a.Y,d=Math.hypot(dx,dy),last=a.wp===P.length-1;
        const hdg=(Math.atan2(dx,dy)/D2R+360)%360,err=((hdg-a.hdg+540)%360)-180;
        // Follow actual taxiway nodes at walking speed on bends, then align to stop line.
        const speed=last?Math.min(6,Math.max(.8,d*.38)):Math.abs(err)>25?4:10;
        a.v=Math.min(speed,a.v+1.7*dt);a.hdg=(a.hdg+Math.max(-24,Math.min(24,err*2))*dt+360)%360;
        if(d<=Math.max(.2,a.v*dt)){
          a.X=target[0];a.Y=target[1];
          if(last){if(a.mode==='taxiOut'){a.mode='depart';a.hdg=a.R.L.hdg;a.onGround=false;a.air=false;a.turn=(Math.random()-.5)*110;a.v=2;}else{a.mode='parked';a.v=0;a.hdg=a.parkHdg;a.parkT=0;}}
          else a.wp++;
        }else{a.X+=dx/d*a.v*dt;a.Y+=dy/d*a.v*dt;}
        a.pitch=0;a.vs=0;a.bank=0;
      }else{
        a.v=0;want.v=0;want.hdg=a.hdg;
        // International visitors spend time at the gate. Leave once no player
        // is near the aircraft/jetway; removal is delayed until then.
        if(!a.claiming)a.parkT+=dt;
        if(a.international&&a.parkT>160&&a.c.root.position.distanceToSquared(playerPos())>Math.max(45,a.c.spec.span*.85)**2&&ai.filter(o=>o.mode!=='parked').length<counts.planes)prepareDeparture(a);
      }
      // Coordinates have already been integrated on the taxi route.
      const r=a.c.root;r.position.copy(W2T(a.X,a.Y,a.h));r.rotation.set(0,yawOf(a.hdg),0,'YXZ');
      gearStep(a,dt);if(a.c.spin)a.c.spin.timeScale=a.mode==='parked'?Math.max(0,a.c.spin.timeScale-dt*.4):1.2;a.c.mixer.update(dt);
      return Math.hypot(r.position.x-playerPos().x,r.position.z-playerPos().z)<26000||a.claiming;
    } else { want.vs = 0; }
    // follow the wanted heading with a gentle bank
    let dh = ((want.hdg - a.hdg + 540) % 360) - 180;
    const taxiing = a.mode === 'taxi' || a.mode === 'parked';
    const rate = taxiing ? Math.max(-28, Math.min(28, dh * 2.2)) * Math.min(1, a.v / 2) : Math.max(-3, Math.min(3, dh * 0.4));          // deg / s
    a.hdg = (a.hdg + rate * dt + 360) % 360; a.bank += ((a.onGround || taxiing || (a.mode === 'depart' && !a.air) ? 0 : -rate * 0.12) - a.bank) * Math.min(1, dt * 1.5);
    if (!taxiing) a.v += (want.v - a.v) * Math.min(1, dt * 0.5); a.vs += (want.vs - a.vs) * Math.min(1, dt * 0.8); a.pitch += (want.pitch - a.pitch) * Math.min(1, dt * 1.2);
    const hr = a.hdg * D2R; a.X += Math.sin(hr) * a.v * dt; a.Y += Math.cos(hr) * a.v * dt; if (!a.onGround && (a.mode !== 'depart' || a.air)) a.h += a.vs * dt;
    const r = a.c.root; r.position.copy(W2T(a.X, a.Y, a.h)); r.quaternion.setFromEuler(new THREE.Euler(-a.pitch, yawOf(a.hdg), a.bank, 'YXZ'));
    gearStep(a, dt); if (a.c.spin) a.c.spin.timeScale = a.mode === 'parked' ? Math.max(0, a.c.spin.timeScale - dt * 0.4) : a.mode === 'taxi' ? 1.2 : 2.4; a.c.mixer.update(dt);
    const p = playerPos(); if (Math.hypot(r.position.x - p.x, r.position.z - p.z) > 26000) return false;
    return true;
  }

  // ------------------------------------------------------------ boats
  const BMAT = { white: new THREE.MeshStandardMaterial({ color: '#f2f2ee', roughness: 0.6 }), wood: new THREE.MeshStandardMaterial({ color: '#8a5a32', roughness: 0.8 }),
    blue: new THREE.MeshStandardMaterial({ color: '#1f6fb8', roughness: 0.5 }), red: new THREE.MeshStandardMaterial({ color: '#c8322b', roughness: 0.6 }),
    dark: new THREE.MeshStandardMaterial({ color: '#20262c', roughness: 0.4 }), glass: new THREE.MeshStandardMaterial({ color: '#2b4d66', roughness: 0.1, metalness: 0.3 }),
    yellow: new THREE.MeshStandardMaterial({ color: '#f2c12e', roughness: 0.6 }), canvas: new THREE.MeshStandardMaterial({ color: '#e9e2cf', roughness: 0.9, side: THREE.DoubleSide }) };
  function hull(L, W, H, bowRise, mat) {      // a simple boat hull: pointed bow, flat transom, rising sheer at the bow
    const n = 10, pts = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n, z = (u - 0.5) * L, w = W / 2 * (u < 0.65 ? 1 : Math.cos((u - 0.65) / 0.35 * Math.PI / 2) * 0.96 + 0.04), sheer = H + bowRise * Math.pow(Math.max(0, u - 0.55) / 0.45, 2);
      pts.push([-w, sheer, z], [w, sheer, z], [-w * 0.55, 0, z], [w * 0.55, 0, z], [0, -H * 0.35, z]);
    }
    const v = []; for (const p of pts) v.push(...p);
    for (let i = 0; i < n; i++) { const a = i * 5, b = a + 5;
      idx.push(a, b, a + 2, b, b + 2, a + 2, a + 1, a + 3, b + 1, b + 1, a + 3, b + 3, a + 2, b + 2, a + 4, b + 2, b + 4, a + 4, a + 3, a + 4, b + 3, b + 3, a + 4, b + 4); }
    idx.push(0, 2, 1, 1, 2, 3, 2, 4, 3);     // transom
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.material.side = THREE.DoubleSide; return m;
  }
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; };
  const KINDS = {
    dhoni: () => { const g = new THREE.Group(); g.add(hull(11, 3.0, 1.0, 1.6, BMAT.wood)); g.add(box(2.6, 0.12, 6, BMAT.white, 0, 1.05, -1));
      const roof = box(2.8, 0.1, 5.5, BMAT.canvas, 0, 2.6, -1.2); g.add(roof); for (const x of [-1.25, 1.25]) for (const z of [-3.6, 1.2]) g.add(box(0.08, 1.5, 0.08, BMAT.wood, x, 1.85, z));
      g.add(box(0.9, 0.9, 1.1, BMAT.blue, 0, 1.5, -3.6)); return { g, L: 11, v: 4.5, wake: 0.6 }; },
    speed: () => { const g = new THREE.Group(); g.add(hull(8, 2.4, 0.8, 0.5, BMAT.white)); g.add(box(1.8, 0.7, 1.4, BMAT.glass, 0, 1.15, 0.6)); g.add(box(2.2, 0.08, 4.5, BMAT.blue, 0, 0.84, -0.8));
      g.add(box(0.5, 0.6, 0.4, BMAT.dark, -0.5, 0.6, -4.1)); g.add(box(0.5, 0.6, 0.4, BMAT.dark, 0.5, 0.6, -4.1)); return { g, L: 8, v: 12, wake: 1.0 }; },
    ferry: () => { const g = new THREE.Group(); g.add(hull(24, 6.5, 1.6, 1.0, BMAT.white)); g.add(box(5.6, 2.2, 13, BMAT.white, 0, 2.7, -1.5));
      g.add(box(5.7, 0.7, 12.6, BMAT.glass, 0, 3.0, -1.5)); g.add(box(4.4, 1.6, 4, BMAT.white, 0, 4.6, 1.5)); g.add(box(4.5, 0.5, 3.6, BMAT.glass, 0, 4.9, 1.6)); g.add(box(5.8, 0.25, 24, BMAT.red, 0, 1.2, 0));
      return { g, L: 24, v: 8, wake: 1.4 }; },
    fishing: () => { const g = new THREE.Group(); g.add(hull(14, 3.8, 1.2, 1.8, BMAT.yellow)); g.add(box(3.2, 1.8, 3, BMAT.white, 0, 2.0, -2.5)); g.add(box(0.15, 5, 0.15, BMAT.wood, 0, 3.6, 2.5));
      g.add(box(3.4, 0.2, 7, BMAT.blue, 0, 1.25, 1)); return { g, L: 14, v: 5, wake: 0.8 }; },
  };
  const wakeTex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d');
    for (let y = 0; y < 256; y++) { const f = 1 - y / 256; for (let x = 0; x < 64; x++) { const e = Math.abs(x - 32) / 32, edge = Math.exp(-Math.pow((e - (0.25 + 0.7 * y / 256)) * 9, 2)), core = Math.exp(-Math.pow(e * 6, 2)) * (1 - y / 120);
      const a = Math.max(0, Math.min(1, (edge * 0.85 + Math.max(0, core)) * f)); g.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`; g.fillRect(x, y, 1, 1); } }
    const t = new THREE.CanvasTexture(c); t.flipY = false; return t; })();   // narrow end of the V at the stern, spreading out behind
  const boats = [];
  function waterPoint(X, Y) { const p = W2T(X, Y, 0); return groundAt(p.x, p.z).water; }
  function clearLine(x0, y0, x1, y1) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 80); for (let i = 1; i < n; i++) if (!waterPoint(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n)) return false; return true; }
  function spawnBoat() {
    const p = camera.position, X = p.x, Y = -p.z;
    const P = places().filter(q => Math.hypot(q.X - X, q.Y - Y) < 6000);
    const pick = () => { if (P.length > 1 && Math.random() < 0.7) { const q = P[Math.floor(Math.random() * P.length)]; const a = Math.random() * 6.28; return [q.X + Math.cos(a) * 260, q.Y + Math.sin(a) * 260]; }
      const a = Math.random() * 6.28, d = 800 + Math.random() * 4500; return [X + Math.cos(a) * d, Y + Math.sin(a) * d]; };
    for (let tries = 0; tries < 1; tries++) {
      const [x0, y0] = pick(), [x1, y1] = pick(), len = Math.hypot(x1 - x0, y1 - y0);
      if (len < 700 || len > 7000 || !waterPoint(x0, y0) || !waterPoint(x1, y1) || !clearLine(x0, y0, x1, y1)) continue;
      const kinds = ['dhoni', 'dhoni', 'speed', 'speed', 'ferry', 'fishing'], k = kinds[Math.floor(Math.random() * kinds.length)], B = KINDS[k]();
      const wake = new THREE.Mesh(new THREE.PlaneGeometry(B.L * 1.6, B.L * 5), new THREE.MeshBasicMaterial({ map: wakeTex, transparent: true, depthWrite: false, opacity: 0.75 }));
      wake.rotation.x = -Math.PI / 2; wake.position.set(0, 0.06, -B.L * 2.9); wake.renderOrder = 3; B.g.add(wake);
      B.g.traverse(o => { if (o.isMesh && o !== wake) o.castShadow = true; });
      scene.add(B.g);
      boats.push({ B, x0, y0, x1, y1, len, d: Math.random() * len * 0.6, v: B.v * (0.8 + Math.random() * 0.4), t: Math.random() * 10, back: false });
      return;
    }
  }
  function releaseBoat(b){b.B.g.traverse(o=>{if(o.isMesh){o.geometry.dispose();if(o.material?.map===wakeTex)o.material.dispose();}});scene.remove(b.B.g);}
  function stepBoat(b, dt) {
    b.d += b.v * dt; b.t += dt;
    if (b.d >= b.len) { [b.x0, b.y0, b.x1, b.y1] = [b.x1, b.y1, b.x0, b.y0]; b.d = 0; }   // turn round and head back
    const u = b.d / b.len, X = b.x0 + (b.x1 - b.x0) * u, Y = b.y0 + (b.y1 - b.y0) * u, hdg = Math.atan2(b.x1 - b.x0, b.y1 - b.y0);
    const g = b.B.g; g.position.copy(W2T(X, Y, WATER_Y + 0.15 + Math.sin(b.t * 1.7) * 0.08));
    g.rotation.set(Math.sin(b.t * 1.3) * 0.02 - (b.B.v > 10 ? 0.05 : 0), Math.PI - hdg, Math.sin(b.t * 1.1) * 0.03, 'YXZ');
    const c = camera.position; return Math.hypot(g.position.x - c.x, g.position.z - c.z) < 8500;
  }

  // ------------------------------------------------------------ real players from the net (online.js). They wear the plane they fly if it is in memory here, else the one most like it: nothing is loaded for them.
  // They are no part of ai: nothing collides with them, nobody claims them at a gate
  const guests = new Map(); let look = 0;
  function standIn(id) {
    const has = k => planes[k] || ctx.templates?.[k]; if (has(id) && !/^(Tilt|Kandu)/.test(id)) return id;
    const want = FLEET[id] || { jet: true, span: 45 }; let best = null, d = 1e9;
    for (const k in FLEET) { if (!has(k) || k === 'Dash8-Amb' || !aiTrafficAllowed(FLEET[k].model || k)) continue; const e = (!!FLEET[k].jet !== !!want.jet ? 1000 : 0) + Math.abs(FLEET[k].span - want.span); if (e < d) { d = e; best = k; } }
    return best;
  }
  function dropGuest(id) { const g = guests.get(id); if (!g) return; guests.delete(id); release(g.c); }
  /** list: [{id, plane, body}], nearest first; most: how many are drawn */
  function setGuests(list, most) {
    const t = performance.now(), check = t > look, keep = new Set(); if (check) look = t + 2000;
    for (const p of list.slice(0, most)) { let g = guests.get(p.id);
      if (g && (g.plane !== p.plane || check && standIn(p.plane) !== g.c.id)) { dropGuest(p.id); g = null; }
      if (!g) { const use = standIn(p.plane), c = use && makeCopy(use, true); if (!c) continue; g = { c, plane: p.plane, gearDown: p.body.gear, gp: p.body.gear ? 0 : 1 }; guests.set(p.id, g); }
      g.s = p.body; keep.add(p.id); }
    for (const id of [...guests.keys()]) if (!keep.has(id)) dropGuest(id);
  }
  function stepGuest(g, dt, strobe, beacon) {
    const { c, s } = g, r = c.root, y = s.water ? WATER_Y + (c.P.waterH || c.gearH) : s.ground ? groundAt(s.x, s.z).y + c.gearH : s.y;
    r.position.set(s.x, y, s.z); r.quaternion.set(s.q[0], s.q[1], s.q[2], s.q[3]); r.updateMatrixWorld(true); c.velocity.set(s.v[0], s.v[1], s.v[2]); c.grounded = s.ground;
    g.gearDown = s.gear; gearStep(g, dt); if (c.spin) c.spin.timeScale = 2.4 * Math.min(1, s.n); c.mixer.update(dt);
    for (const l of c.lights) { l.sp.visible = s.n > 0 && (l.kind === 'nav' || (l.kind === 'beacon' && beacon) || (l.kind === 'strobe' && strobe && !s.ground)); l.sp.material.opacity = Math.min(1, .35 + env.night * 1.2); }
  }

  // ------------------------------------------------------------ tick
  let spawnT = 2, boatT = 0.5, shadowT=0, env = { night: 0, lights: true };
  function update(dt, envNow) {
    if (envNow) env = envNow;
    spawnT -= dt; boatT -= dt; shadowT-=dt;const shadowTick=shadowT<=0;if(shadowTick)shadowT=.5;
    const moving = ai.filter(a => a.mode !== 'parked');
    // Seed one already-arrived visitor near Velana; subsequent aircraft fly in.
    if(!seeded&&counts.planes>0&&Math.hypot(playerPos().x+440,playerPos().z-1400)<5000){
      const R=runways().find(r=>/^Velana/.test(r.ap.name));if(R&&visitor(R,true))seeded=true;
    }
    if (spawnT <= 0) { spawnT = 6 + Math.random() * 8; if (moving.length < counts.planes) spawnPlane(); }
    if (boatT <= 0) { boatT = 1.5; if (boats.length < counts.boats) spawnBoat(); }
    const t = performance.now() / 1000, strobe = (t % 1.3) < 0.07, beacon = Math.sin(t * 6.3) > 0.4;
    for (let i = ai.length - 1; i >= 0; i--) {
      const a = ai[i];
      const c=a.c;
      if(shadowTick){const near=c.root.position.distanceToSquared(camera.position)<350**2;if(c.nearShadow!==near){c.nearShadow=near;for(const m of c.meshes)m.castShadow=near;}}
      if(c.impacted){
        if(ctx.stepCollisionWreck?.(c,dt)){
          if(c.spin)c.spin.timeScale=0;
          for(const l of c.lights)l.sp.visible=false;
          if(c.root.position.distanceToSquared(playerPos())>3000**2){release(c,a);ai.splice(i,1)}
          continue;
        }
        const p=c.root.position,v=c.velocity;
        v.y-=9.81*dt;p.addScaledVector(v,dt);
        const ground=groundAt(p.x,p.z,Math.max(400,p.y+10));
        if(p.y<=ground.y+c.gearH){
          if(v.y<-20||ground.water){
            ctx.disassembleAircraft?.(c,v,ground.water);
            ctx.beginCollisionWreck?.(c,v);
            continue;
          }else if(v.y<-10){
            ctx.damagePart(c,'gear',1,v);c.wrecked=true;
            ctx.beginCollisionWreck?.(c,v);
            continue;
          }
          c.grounded=true;p.y=ground.y+c.gearH*(c.damage.gear>=1?.55:1);
          v.y=0;v.multiplyScalar(Math.exp(-dt*1.9));
        }else c.root.rotateZ(dt*(c.damage.wingR-c.damage.wingL)*.65);
        c.root.updateMatrixWorld(true);
        if(p.distanceToSquared(playerPos())>3000**2){release(c,a);ai.splice(i,1)}
        continue;
      }
      if (a.claiming) continue;
      if (!stepPlane(a, dt)) { release(a.c, a); ai.splice(i, 1); continue; }
      c.grounded=!!a.onGround||['parked','taxi','taxiOut','pushback'].includes(a.mode);
      const dir=a.mode==='pushback'?-1:1;c.velocity.set(Math.sin(a.hdg*D2R)*(a.v||0)*dir,c.grounded?0:(a.vs||0),-Math.cos(a.hdg*D2R)*(a.v||0)*dir);
      const k = 0.35 + env.night * 1.2, parked = a.mode === 'parked' && a.c.spin && a.c.spin.timeScale === 0;
      for (const l of a.c.lights) { const on = !parked && (l.kind === 'nav' || (l.kind === 'beacon' && beacon) || (l.kind === 'strobe' && strobe && !a.onGround && a.mode !== 'taxi')); l.sp.visible = on; l.sp.material.opacity = Math.min(1, k); }
    }
    for (const g of guests.values()) { if (shadowTick) { const near = g.c.root.position.distanceToSquared(camera.position) < 350 ** 2; if (g.c.nearShadow !== near) { g.c.nearShadow = near; for (const m of g.c.meshes) m.castShadow = near; } } stepGuest(g, dt, strobe, beacon); }
    for (let i = boats.length - 1; i >= 0; i--) if (!stepBoat(boats[i], dt)) { releaseBoat(boats[i]); boats.splice(i, 1); }
    if (counts.planes === 0) {seeded=false;for(let i=ai.length-1;i>=0;i--)if(!ai[i].claiming){const a=ai.splice(i,1)[0];release(a.c,a);}}
    else { let m = ai.filter(a => a.mode !== 'parked'); while (m.length > counts.planes) { const a = m.pop(); ai.splice(ai.indexOf(a), 1); release(a.c, a); }
      const pk = ai.filter(a => a.mode === 'parked'&&!a.claiming&&a.c.root.position.distanceToSquared(playerPos())>100**2).sort((p, q) => q.parkT - p.parkT); while (pk.length > Math.min(4,counts.planes+1)) { const a = pk.shift(); ai.splice(ai.indexOf(a), 1); release(a.c, a); } }
    while (counts.boats < boats.length) { releaseBoat(boats.pop()); }
  }
  return { update, setGuests, get guests() { return guests.size; }, get guestPlanes() { return [...guests.values()]; },
    async refreshPaint(type){await Promise.all(ai.filter(a=>(a.c.P.spec.model||a.c.P.id)===type).map(a=>{a.c.paintEpoch++;return ctx.paintAI?.(a.c);}));},
    parkedVisitors(){return ai.filter(a=>a.international&&a.mode==='parked'&&!a.c.impacted&&!a.c.wrecked);},
    hold(a){if(!ai.includes(a)||!a.international||a.mode!=='parked'||a.claiming||a.c.impacted)return false;a.claiming=true;return true;},
    cancelHold(a){a.claiming=false;},
    finishClaim(a){const i=ai.indexOf(a);if(i<0||!a.claiming)return false;ai.splice(i,1);release(a.c,a);return true;},
    setCounts(p, b) { counts.planes = p; counts.boats = b; }, get planes() { return ai; }, get boats() { return boats; } };
}
