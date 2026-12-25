// map.js - the navigation map (full screen) and the mini map in the flight HUD.
// Shows atolls, islands, resorts, airports (with runways), the plane and the chosen destination.
export function initMap(ctx) {
  const { world, airports, planePos, onPick, onFly, missionMarks, picture, datum, fleetMarks } = ctx;   // planePos() -> {X, Y, hdg}; airports() -> list
  const css = document.createElement('style');
  css.textContent = `
#mapView{position:fixed;inset:0;z-index:30;background:#0b4f8f;display:flex;flex-direction:column;color:#fff;font-family:"Barlow Condensed",sans-serif}
#mapView[hidden]{display:none}
#mapView .bar{display:flex;gap:8px;align-items:center;padding:max(10px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) 10px max(12px,env(safe-area-inset-left));background:rgba(8,26,40,.88)}
#mapView .bar h1{font:700 26px "Barlow Condensed",sans-serif;margin:0 10px 0 0}
#mapView .bar .sp{flex:1}
#mapView .fleet{position:absolute;top:10px;right:10px;max-height:70%;width:min(310px,48vw);overflow:auto;touch-action:pan-y;padding:10px;border-radius:14px;background:rgba(8,26,40,.94);font:600 16px system-ui}
#mapView .fleet[hidden]{display:none}
#mapView .fleet button{display:block;width:100%;text-align:left;margin:5px 0;padding:6px 9px;line-height:1.15}
#mapView .fleet small{display:block;font:500 12px system-ui;color:#c8dce5}
#mapView .fleet p{margin:3px 0 8px;font-size:12px;color:#d9e9ee}
#mapView .bar button[aria-pressed=true]{background:#227b95}
@media(max-width:580px){#mapView .bar h1{display:none}#mapView .bar button{padding:0 8px;font-size:14px}}
#mapView button{background:rgba(255,255,255,.14);color:#fff;border:0;border-radius:12px;min-height:44px;padding:0 14px;font:700 17px "Barlow Condensed",sans-serif}
#mapView button.go{background:#e2624c}
#mapView .stage{flex:1;position:relative;touch-action:none}
#mapView canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none}
#mapView .info{position:absolute;left:max(12px,env(safe-area-inset-left));bottom:max(14px,env(safe-area-inset-bottom));background:rgba(8,26,40,.88);border-radius:14px;padding:10px 14px;min-width:240px;font-size:17px}
#mapView .info b{font-size:22px;display:block}
#mapView .info[hidden]{display:none}
#miniMap{position:fixed;right:max(10px,env(safe-area-inset-right));top:calc(max(10px,env(safe-area-inset-top)) + 50px);width:150px;height:150px;border-radius:50%;border:3px solid rgba(255,255,255,.65);box-shadow:0 2px 10px rgba(0,0,0,.35);z-index:4;cursor:pointer}
#miniMap[hidden]{display:none}`;
  document.head.appendChild(css);
  const root = document.createElement('div'); root.id = 'mapView'; root.hidden = true;
  root.innerHTML = `<div class="bar"><h1>Map</h1><button id="mvPlane">Find my plane</button><button id="mvAll">Whole country</button><button id="mvFleet" aria-pressed="false">Fleet</button><span class="sp"></span><button class="go" id="mvClose">Close</button></div>
    <div class="stage" id="mvStage"><canvas id="mvCan"></canvas>
    <div class="fleet" id="mvFleetPanel" hidden><b>My fleet</b><p>Green: parked · Blue: flying · Orange: damaged · Gray: last known / home stand</p><div id="mvFleetList"></div></div>
    <div class="info" id="mvInfo" hidden><b id="mvName"></b><span id="mvSub"></span><div style="display:flex;gap:8px;margin-top:8px"><button class="go" id="mvFly">Fly there</button><button id="mvSet">Set destination</button></div></div></div>`;
  document.body.appendChild(root);
  const mini = document.createElement('canvas'); mini.id = 'miniMap'; mini.width = mini.height = 300; mini.hidden = true; document.body.appendChild(mini);
  const $ = id => root.querySelector('#' + id);
  const can = $('mvCan'), cx = can.getContext('2d');
  const v = { s: 0.02, cx: 0, cy: 0 };   // pixels per metre, world centre on screen
  let sel = null, dest = null, fleetSelected=null, fleetOn=false;
  // all the things to draw, precomputed
  const atolls = world ? world.atolls : [];
  const centre = r => r.reduce((s, [x, y]) => [s[0] + x, s[1] + y], [0, 0]).map(c => c / r.length);
  const resorts = [], villages = [];
  for (const A of atolls) for (const I of A.islands) { if (I.kind === 'resort') resorts.push({ name: I.name, c: centre(I.island), atoll: A.name }); if (I.kind === 'village') villages.push({ c: centre(I.island), atoll: A.name }); }
  const W = () => can.clientWidth, H = () => can.clientHeight;
  const toS = (X, Y) => [W() / 2 + (X - v.cx) * v.s, H() / 2 - (Y - v.cy) * v.s];
  const toW = (x, y) => [v.cx + (x - W() / 2) / v.s, v.cy - (y - H() / 2) / v.s];
  function ringPath(c, r, ox = 0, oy = 0, T = toS) { c.beginPath(); r.forEach(([x, y], i) => { const [a, b] = T(x + ox, y + oy); i ? c.lineTo(a, b) : c.moveTo(a, b); }); c.closePath(); }
  function rotRect(c, T, X, Y, hdg, L, Wd) {   // runway
    const h = hdg * Math.PI / 180, f = [Math.sin(h), Math.cos(h)], r = [Math.cos(h), -Math.sin(h)];
    c.beginPath(); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], i) => { const [x, y] = T(X + f[0] * a * L / 2 + r[0] * b * Wd / 2, Y + f[1] * a * L / 2 + r[1] * b * Wd / 2); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.closePath();
  }
  // the satellite picture of the country, the same one the world is made of. Nothing drawn by hand is needed on top of it.
  const photo = (c, w, h, X, Y, scale, k) => picture.draw(c, w, h, datum.X + X - w / 2 / scale, datum.Z - Y - h / 2 / scale, scale, k);
  let again = 0; const redraw = () => { if (!again && !root.hidden) again = requestAnimationFrame(() => { again = 0; if (!root.hidden) draw(); }); };
  picture?.on.add(redraw);
  function drawWorld(c, T, scale, opts = {}) {
    if (!picture) {
    // atolls: lagoon and reef rim
    for (const A of atolls) {
      ringPath(c, A.rim, 0, 0, T); c.fillStyle = 'rgba(64,200,210,0.45)'; c.fill(); c.strokeStyle = 'rgba(210,250,250,0.7)'; c.lineWidth = Math.max(1, 60 * scale); c.stroke();
      for (const I of A.islands) {
        ringPath(c, I.lagoon, 0, 0, T); c.fillStyle = 'rgba(140,235,220,0.55)'; c.fill();
        ringPath(c, I.island, 0, 0, T); c.fillStyle = I.kind === 'sandbank' ? '#f4ead0' : I.kind === 'village' ? '#e6d6a8' : '#5fae54'; c.fill();
        if (I.kind === 'resort' && scale > 0.01) { const [x, y] = T(...centre(I.island)); c.fillStyle = '#ff7eb6'; c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); }
      }
    }
    }
    // Actual Kandu water destinations, using the same real-metre datum as the runway coordinates.
    if(scale>.0004)for(const p of world?.sites||[]){const [x,y]=T(p.X,p.Y);if(x<-40||y<-40||x>c.canvas.width+40||y>c.canvas.height+40)continue;c.fillStyle='rgba(120,240,222,.9)';if(opts.labels&&scale>.004&&p.name&&!/airport/i.test(p.name)){c.font='600 14px "Barlow Condensed",sans-serif';c.textAlign='center';c.lineWidth=3;c.strokeStyle='rgba(8,26,40,.8)';c.strokeText(p.name,x,y-11);c.fillStyle='#d8fff8';c.fillText(p.name,x,y-11);}c.beginPath();c.arc(x,y,Math.max(1.5,Math.min(4,scale*20)),0,Math.PI*2);c.fill();}
    // airports
    for (const a of airports()) {
      if (a.F && !picture) { ringPath(c, a.F.lagoon, a.X, a.Y, T); c.fillStyle = 'rgba(140,235,220,0.55)'; c.fill(); ringPath(c, a.F.island, a.X, a.Y, T); c.fillStyle = '#5fae54'; c.fill();
        rotRect(c, T, a.X, a.Y, a.F.runway.heading, a.F.runway.length, Math.max(a.F.runway.width, 6 / Math.max(scale, 1e-4))); c.fillStyle = '#3a3e44'; c.fill(); }
      else if (picture) { if (scale < .02) { const L = a.F ? a.F.runway : { heading: 0, length: 3400 }; rotRect(c, T, a.X, a.Y, L.heading, L.length, 5 / Math.max(scale, 1e-4)); c.fillStyle = '#2d3238'; c.fill(); } }
      else { rotRect(c, T, a.X, a.Y, 0, 3400, Math.max(60, 6 / Math.max(scale, 1e-4))); c.fillStyle = '#3a3e44'; c.fill(); }
    }
    if (opts.labels) {
      c.textAlign = 'center'; c.textBaseline = 'middle';
      if (scale > 0.016) for (const A of atolls) { const [x, y] = T(A.cx, A.cy); c.font = '600 15px "Barlow Condensed",sans-serif'; c.fillStyle = 'rgba(255,255,255,0.7)'; c.fillText(A.name + ' Atoll', x, y); }
      if (scale > 0.03) for (const r of resorts) { const [x, y] = T(r.c[0], r.c[1]); c.font = '600 14px "Barlow Condensed",sans-serif'; c.fillStyle = '#ffd6ea'; c.fillText(r.name, x, y - 12); }
      if(fleetOn){let fm=null,fd=19/v.s;for(const m of marks()){const d=Math.hypot(m.X-X,m.Y-Y);if(d<fd){fd=d;fm=m;}}if(fm){showFleet(fm);pts.delete(e.pointerId);g0=null;return;}}
      for (const a of airports()) {
        const [x, y] = T(a.X, a.Y); const big = a.len >= 2400;
        c.fillStyle = sel && sel.name === a.name ? '#ffd23f' : '#fff'; c.beginPath(); c.arc(x, y, big ? 9 : 7, 0, 7); c.fill();
        c.strokeStyle = '#0b2233'; c.lineWidth = 2; c.stroke();
        c.fillStyle = '#0b2233'; c.font = '700 11px sans-serif'; c.fillText('✈', x, y + 0.5);
        c.font = '700 17px "Barlow Condensed",sans-serif'; c.lineWidth = 4; c.strokeStyle = 'rgba(8,26,40,0.85)'; c.strokeText(a.name, x, y - 18); c.fillStyle = '#fff'; c.fillText(a.name, x, y - 18);
        if (scale > 0.016) { c.font = '600 13px "Barlow Condensed",sans-serif'; c.strokeText(a.len + ' m runway', x, y + 18); c.fillStyle = '#cfe8ff'; c.fillText(a.len + ' m runway', x, y + 18); }
      }
    }
  }
  function drawPlane(c, x, y, hdg, size = 16) {
    c.save(); c.translate(x, y); c.rotate(hdg * Math.PI / 180); c.fillStyle = '#ffd23f'; c.strokeStyle = '#0b2233'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(0, -size); c.lineTo(size * 0.7, size * 0.7); c.lineTo(0, size * 0.35); c.lineTo(-size * 0.7, size * 0.7); c.closePath(); c.fill(); c.stroke(); c.restore();
  }
  const marks=()=>fleetMarks?.()||[];
  const status=m=>m.loaded?({parked:'Parked',moored:'Moored',taxiing:'Taxiing',airborne:'Flying',wrecked:'Wrecked',home:'Home stand'})[m.status]:m.status==='home'?'Home stand · not loaded':'Last known '+m.status+' · not loaded';
  const colour=m=>!m.loaded?'#b9c5d0':m.status==='wrecked'?'#ff9256':m.status==='airborne'||m.status==='taxiing'?'#6bdbff':'#71e8ac';
  function drawFleet(c,T,small=false){
    for(const m of marks()){
      if(m.active)continue;
      const [x,y]=T(m.X,m.Y);if(!small&&(x< -20||y< -20||x>W()+20||y>H()+20))continue;
      c.save();c.translate(x,y);c.rotate(m.hdg*Math.PI/180);c.fillStyle=colour(m);c.strokeStyle='#10213a';c.lineWidth=1.8;
      const r=small?5:8;c.beginPath();c.moveTo(0,-r);c.lineTo(r*.85,r*.7);c.lineTo(0,r*.3);c.lineTo(-r*.85,r*.7);c.closePath();c.fill();c.stroke();c.restore();
      if(!small&&fleetSelected===m.id){c.strokeStyle='#fff';c.lineWidth=2;c.beginPath();c.arc(x,y,14,0,Math.PI*2);c.stroke();}
    }
  }
  function showFleet(m,recenter=false){
    sel=null;fleetSelected=m.id;if(recenter){v.cx=m.X;v.cy=m.Y;v.s=Math.max(v.s,.025);}
    $('mvName').textContent=m.label;$('mvSub').textContent=status(m)+' · '+(Math.hypot(m.X-planePos().X,m.Y-planePos().Y)/1000).toFixed(1)+' km away';
    $('mvFly').hidden=$('mvSet').hidden=true;$('mvInfo').hidden=false;draw();
  }
  function fleetList(){
    if(!fleetOn)return;const list=$('mvFleetList');const existing=new Map([...list.children].map(b=>[b.dataset.id,b]));
    for(const m of marks()){
      let b=existing.get(m.id);if(!b){b=document.createElement('button');b.dataset.id=m.id;b.append(document.createElement('span'),document.createElement('small'));list.append(b);b.onclick=()=>{const v=marks().find(x=>x.id===b.dataset.id);if(v)showFleet(v,true);};}
      b.firstChild.textContent=m.label;b.lastChild.textContent=status(m);b.firstChild.style.color=colour(m);existing.delete(m.id);
    }
    for(const b of existing.values())b.remove();
  }
  function draw() {
    const dpr = Math.min(2, devicePixelRatio || 1), w = W(), h = H();
    if (can.width !== Math.round(w * dpr)||can.height!==Math.round(h*dpr)) { can.width = Math.round(w * dpr); can.height = Math.round(h * dpr); }
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, w, h);
    const g = cx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0a5aa0'); g.addColorStop(1, '#083f78'); cx.fillStyle = g; cx.fillRect(0, 0, w, h);
    if (picture) { if (photo(cx, w, h, v.cx, v.cy, v.s, dpr)) redraw(); cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.globalAlpha = 1; }
    drawWorld(cx, toS, v.s, { labels: true });
    const p = planePos(); const [px, py] = toS(p.X, p.Y);
    if (dest) { const [dx, dy] = toS(dest.X, dest.Y); cx.setLineDash([8, 8]); cx.strokeStyle = '#ffd23f'; cx.lineWidth = 3; cx.beginPath(); cx.moveTo(px, py); cx.lineTo(dx, dy); cx.stroke(); cx.setLineDash([]); }
    for (const m of (missionMarks ? missionMarks() : [])) { const [mx, my] = toS(m.X, m.Y); cx.fillStyle = m.color || '#ff5a3c'; cx.beginPath(); cx.arc(mx, my, 10, 0, 7); cx.fill(); cx.strokeStyle = '#fff'; cx.lineWidth = 3; cx.stroke();
      cx.font = '700 15px "Barlow Condensed",sans-serif'; cx.fillStyle = '#fff'; cx.textAlign = 'center'; cx.fillText(m.label || '', mx, my + 24); }
    if(fleetOn)drawFleet(cx,toS);
    drawPlane(cx, px, py, p.hdg, 16);
    // scale bar
    const km = v.s > 0.05 ? 1 : v.s > 0.01 ? 5 : 10; const L = km * 1000 * v.s;
    cx.fillStyle = '#fff'; cx.fillRect(w - 30 - L, h - 30, L, 4); cx.font = '600 15px "Barlow Condensed",sans-serif'; cx.textAlign = 'right'; cx.fillText(km + ' km', w - 30, h - 40);
  }
  function showInfo(a) {
    sel = a; fleetSelected=null;$('mvFly').hidden=$('mvSet').hidden=false; const p = planePos(); const dx = a.X - p.X, dy = a.Y - p.Y; let brg = Math.round(Math.atan2(dx, dy) * 180 / Math.PI); if (brg < 0) brg += 360;
    $('mvName').textContent = a.name + (a.icao ? '  ' + a.icao : '');
    $('mvSub').textContent = `${(Math.hypot(dx, dy) / 1000).toFixed(1)} km, heading ${String(brg).padStart(3, '0')}°  ·  ${a.len} m runway  ·  ${a.kind || ''}`;
    $('mvInfo').hidden = false; draw();
  }
  function fitAll() { const a=airports(),x=a.map(p=>p.X),y=a.map(p=>p.Y),x0=Math.min(...x),x1=Math.max(...x),y0=Math.min(...y),y1=Math.max(...y);v.cx=(x0+x1)/2;v.cy=(y0+y1)/2;v.s=Math.min(W()/(x1-x0+90000),H()/(y1-y0+90000));draw(); }
  function findPlane() { const p = planePos(); v.cx = p.X; v.cy = p.Y; v.s = Math.max(v.s, 0.02); draw(); }
  // touch: drag to slide, pinch to zoom, tap an airport
  const pts = new Map(); let g0 = null, moved = false;
  can.addEventListener('pointerdown', e => { can.setPointerCapture?.(e.pointerId); pts.set(e.pointerId, [e.offsetX, e.offsetY]); moved = false;
    if (pts.size === 2) { const [a, b] = [...pts.values()]; g0 = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), s: v.s, m: toW((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) }; } });
  can.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return; const old = pts.get(e.pointerId); pts.set(e.pointerId, [e.offsetX, e.offsetY]);
    if (pts.size === 1) { const dx = e.offsetX - old[0], dy = e.offsetY - old[1]; if (Math.abs(dx) + Math.abs(dy) > 1) moved = true; v.cx -= dx / v.s; v.cy += dy / v.s; draw(); }
    else if (g0 && pts.size === 2) { moved = true; const [a, b] = [...pts.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); v.s = Math.min(0.5, Math.max(0.00015, g0.s * d / g0.d));
      const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; v.cx = g0.m[0] - (m[0] - W() / 2) / v.s; v.cy = g0.m[1] + (m[1] - H() / 2) / v.s; draw(); }
  });
  const up = e => {
    if (pts.size === 1 && !moved) {   // a tap: nearest airport within reach
      const [X, Y] = toW(e.offsetX, e.offsetY); let best = null, bd = 30 / v.s;
      if(fleetOn){let fm=null,fd=19/v.s;for(const m of marks()){const d=Math.hypot(m.X-X,m.Y-Y);if(d<fd){fd=d;fm=m;}}if(fm){showFleet(fm);pts.delete(e.pointerId);g0=null;return;}}
      for (const a of airports()) { const d = Math.hypot(a.X - X, a.Y - Y); if (d < bd) { bd = d; best = a; } }
      if (best) showInfo(best); else { sel = null;fleetSelected=null; $('mvInfo').hidden = true; draw(); }
    }
    pts.delete(e.pointerId); if (pts.size < 2) g0 = null;
  };
  can.addEventListener('pointerup', up); can.addEventListener('pointercancel', e => { pts.delete(e.pointerId); g0 = null; });
  can.addEventListener('wheel', e => { e.preventDefault(); const k = e.deltaY < 0 ? 1.2 : 1 / 1.2; const m = toW(e.offsetX, e.offsetY); v.s = Math.min(0.5, Math.max(0.00015, v.s * k));
    v.cx = m[0] - (e.offsetX - W() / 2) / v.s; v.cy = m[1] + (e.offsetY - H() / 2) / v.s; draw(); }, { passive: false });
  $('mvFleet').onclick=()=>{fleetOn=!fleetOn;$('mvFleet').setAttribute('aria-pressed',fleetOn);$('mvFleetPanel').hidden=!fleetOn;if(!fleetOn&&fleetSelected){fleetSelected=null;$('mvInfo').hidden=true;}fleetList();draw();};
  $('mvClose').onclick = () => close(); $('mvPlane').onclick = findPlane; $('mvAll').onclick = fitAll;
  $('mvSet').onclick = () => { if (!sel) return; dest = sel; onPick && onPick(sel); draw(); };
  $('mvFly').onclick = () => { if (!sel) return; dest = sel; onPick && onPick(sel); onFly && onFly(sel); close(); };
  addEventListener('resize', () => { if (!root.hidden) draw(); });
  function open() { root.hidden = false; if (picture) picture.wide = true; requestAnimationFrame(() => { const p = planePos(); v.cx = p.X; v.cy = p.Y; v.s = 0.03; draw(); }); }
  function close() { root.hidden = true; picture?.release(); }
  // mini map: north up, centred on the plane, about 12 km across
  const mx = mini.getContext('2d');
  function drawMini() {
    if (mini.hidden) return;
    const p = planePos(), S = 300, sc = S / 14000, T = (X, Y) => [S / 2 + (X - p.X) * sc, S / 2 - (Y - p.Y) * sc];
    mx.save(); mx.clearRect(0, 0, S, S); mx.beginPath(); mx.arc(S / 2, S / 2, S / 2, 0, 7); mx.clip();
    mx.fillStyle = '#0a5aa0'; mx.fillRect(0, 0, S, S);
    if (picture) { photo(mx, S, S, p.X, p.Y, sc, 1); mx.setTransform(1, 0, 0, 1, 0, 0); mx.globalAlpha = 1; }
    drawWorld(mx, T, sc, {});
    if (dest) { const [dx, dy] = T(dest.X, dest.Y), ang = Math.atan2(dx - S / 2, -(dy - S / 2)); const r = Math.min(S / 2 - 18, Math.hypot(dx - S / 2, dy - S / 2));
      mx.save(); mx.translate(S / 2 + Math.sin(ang) * r, S / 2 - Math.cos(ang) * r); mx.fillStyle = '#ffd23f'; mx.beginPath(); mx.arc(0, 0, 9, 0, 7); mx.fill(); mx.restore(); }
    for (const m of (missionMarks ? missionMarks() : [])) { const [qx, qy] = T(m.X, m.Y), ang = Math.atan2(qx - S / 2, -(qy - S / 2)); const r = Math.min(S / 2 - 16, Math.hypot(qx - S / 2, qy - S / 2));
      mx.fillStyle = m.color || '#ff5a3c'; mx.beginPath(); mx.arc(S / 2 + Math.sin(ang) * r, S / 2 - Math.cos(ang) * r, 9, 0, 7); mx.fill(); }
    if(fleetOn)drawFleet(mx,T,true);
    drawPlane(mx, S / 2, S / 2, p.hdg, 18);
    mx.fillStyle = '#fff'; mx.font = '700 22px sans-serif'; mx.textAlign = 'center'; mx.fillText('N', S / 2, 26);
    mx.restore();
  }
  mini.onclick = () => open();
  return { open, close, drawMini, refreshFleet(){if(!root.hidden&&fleetOn){fleetList();if(fleetSelected){const m=marks().find(x=>x.id===fleetSelected);if(m){showFleet(m);return;}}draw();}}, setMini(on) { mini.hidden = !on; }, get dest() { return dest; }, setDest(a) { dest = a; }, get isOpen() { return !root.hidden; } };
}

