// paint.js - the Lyzal Air paint shop.
// Paint any plane: colours for the body, belly, stripe, tail fin, tail stabiliser, wings and engines,
// a name and registration, a free brush, a tail logo picture, a whole-side picture and stickers.
// The livery is a 1024 x 512 side-view texture (top half = left side with the nose at the left,
// bottom half = right side with the nose at the right) that the game projects onto the white paint.
// Designs are kept on this iPad (IndexedDB), one per plane.

const W = 1024, HH = 256;
const PALETTE = ['#ffffff', '#c9ced6', '#5b6470', '#111418', '#0a2c66', '#0a4aa3', '#1f86d6', '#38b7b4', '#0b8a5f', '#7ac943',
  '#ffd23f', '#ff8c1a', '#e8202a', '#c8174f', '#ff6fb1', '#7b3fbf', '#7a4a26'];
const REG = { 'A330-200': '8Q-LZA', 'A320': '8Q-LZB', 'ATR72-600': '8Q-LZC', 'ATR42-600': '8Q-LZD', 'Dash8-300': '8Q-LZE',
  'Dash8-200': '8Q-LZF', 'KingAir350': '8Q-LZG', 'TwinOtter': '8Q-LZH', 'Dash8-Amb': '8Q-AMB' };
const PARTS = [   // [key, label, can be switched off]
  ['body', 'Body', false], ['belly', 'Belly', true], ['stripe', 'Stripe', true], ['stripe2', 'Thin stripe', true],
  ['tail', 'Tail fin', true], ['hstab', 'Tail stabiliser', true], ['wings', 'Wings', true], ['engines', 'Engines', true]];

export const PRESETS = {
  lyzal: () => ({ preset: 'lyzal', body: '#ffffff' }),
  plain: () => ({ preset: 'plain', body: '#ffffff' }),
  ambulance: () => ({ preset: 'ambulance', body: '#ffffff', belly: '#d7141f', stripe: '#ffd23f', stripe2: '#d7141f', tail: '#d7141f',
    hstab: '#d7141f', engines: '#d7141f', title: 'AIR AMBULANCE', titleColor: '#d7141f', titleFont: 'bold', emblem: 'heart', small: 'Lyzal Air' }),
};

// ------------------------------------------------------------------ storage (IndexedDB, falls back to memory)
const DB = (() => {
  let dbp = null; const mem = {};
  const open = () => dbp || (dbp = new Promise(res => {
    try { const r = indexedDB.open('lzsim_paint', 1); r.onupgradeneeded = () => r.result.createObjectStore('d'); r.onsuccess = () => res(r.result); r.onerror = () => res(null); }
    catch (e) { res(null); }
  }));
  const tx = async (mode, fn) => { const db = await open(); if (!db) return null; return new Promise(res => { try { const t = db.transaction('d', mode); const q = fn(t.objectStore('d')); t.oncomplete = () => res(q && q.result); t.onerror = () => res(null); } catch (e) { res(null); } }); };
  return {
    get: async k => (await tx('readonly', s => s.get(k))) ?? mem[k] ?? null,
    set: async (k, v) => { mem[k] = v; await tx('readwrite', s => s.put(v, k)); },
    del: async k => { delete mem[k]; await tx('readwrite', s => s.delete(k)); },
  };
})();

const imgCache = new Map();
function loadImg(src) {
  if (!src) return Promise.resolve(null);
  if (imgCache.has(src)) return imgCache.get(src);
  const p = new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
  imgCache.set(src, p); return p;
}
// shrink an uploaded photo so designs stay small enough to keep
function fileToDataURL(file, max = 1024) {
  return new Promise(res => {
    const r = new FileReader();
    r.onload = async () => {
      const im = await loadImg(r.result); if (!im) return res(null);
      const k = Math.min(1, max / Math.max(im.width, im.height)); const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/png'));
    };
    r.onerror = () => res(null); r.readAsDataURL(file);
  });
}

// ------------------------------------------------------------------ composing the livery texture
// half 0 = left side (x = u), half 1 = right side (x = 1 - u); pictures and words are never mirrored
const X = (h, u) => (h ? 1 - u : u) * W, Yv = (h, v) => (h ? HH : 0) + v * HH;
function eachHalf(fn) { fn(0); fn(1); }

function fitImg(ctx, im, h, u0, u1, v0, v1, cover) {   // fit a picture in a box given in (u, v)
  const bx = Math.min(X(h, u0), X(h, u1)), bw = Math.abs(X(h, u1) - X(h, u0)), by = Yv(h, v0), bh = (v1 - v0) * HH;
  const k = cover ? Math.max(bw / im.width, bh / im.height) : Math.min(bw / im.width, bh / im.height);
  const w = im.width * k, hh = im.height * k;
  ctx.drawImage(im, bx + (bw - w) / 2, by + (bh - hh) / 2, w, hh);
}

function heartEmblem(ctx, cx, cy, r, ring, line) {   // round badge with a heartbeat line (no red cross: that emblem is protected)
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fillStyle = ring; ctx.fill();
  ctx.lineWidth = r * 0.16; ctx.strokeStyle = line; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const p = [[-0.75, 0.05], [-0.35, 0.05], [-0.2, -0.3], [0.0, 0.5], [0.18, -0.6], [0.34, 0.05], [0.75, 0.05]];
  ctx.beginPath(); p.forEach(([x, y], i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, cx + x * r, cy + y * r)); ctx.stroke(); ctx.restore();
}

let fontsReady = null;
async function compose(P, d, out) {
  if (!fontsReady) fontsReady = document.fonts ? Promise.all([document.fonts.load('40px Pacifico'), document.fonts.load('700 40px "Barlow Condensed"')]).catch(() => 0) : Promise.resolve();
  await Promise.race([fontsReady, new Promise(r => setTimeout(r, 2500))]);
  const c = out.getContext('2d'); const g = P.livInfo; const fh = g.fbot - g.ftop;
  c.clearRect(0, 0, W, 2 * HH);
  const fill = (col, path) => { if (!col) return; c.fillStyle = col; eachHalf(h => { c.beginPath(); path(h); c.fill(); }); };
  const rect = (u0, u1, v0, v1) => h => { const x0 = X(h, u0), x1 = X(h, u1); c.rect(Math.min(x0, x1), Yv(h, v0), Math.abs(x1 - x0), (v1 - v0) * HH); };
  // body and belly
  fill(d.body || '#ffffff', rect(0, 1, 0, 1));
  if (d.belly) fill(d.belly, h => {   // lower body, swept up a little at the nose
    const vb = g.ftop + 0.6 * fh; c.moveTo(X(h, 0), Yv(h, vb + 0.12 * fh));
    for (let k = 0; k <= 20; k++) { const u = k / 20; c.lineTo(X(h, u), Yv(h, vb + 0.12 * fh * Math.max(0, 1 - u / 0.12))); }
    c.lineTo(X(h, 1), Yv(h, 1)); c.lineTo(X(h, 0), Yv(h, 1)); c.closePath();
  });
  // stripes: along the window line, then sweeping up the fin
  const band = (col, a, b) => fill(col, h => {
    const u0 = Math.max(0.05, g.finU - 0.1), vt = g.finTop + 0.45 * (g.ftop - g.finTop);
    const cen = u => u < u0 ? 0 : (u - u0) / (1 - u0);
    const vAt = (u, f) => g.ftop + f * fh + (vt - (g.ftop + 0.5 * fh)) * cen(u);
    const n = 40; for (let k = 0; k <= n; k++) { const u = 0.015 + k / n * 0.985; (k ? c.lineTo : c.moveTo).call(c, X(h, u), Yv(h, vAt(u, a))); }
    for (let k = n; k >= 0; k--) { const u = 0.015 + k / n * 0.985; c.lineTo(X(h, u), Yv(h, vAt(u, b))); }
    c.closePath();
  });
  if (d.stripe) band(d.stripe, 0.53, 0.60);
  if (d.stripe2) band(d.stripe2, 0.625, 0.65);
  // tail fin colour: everything above the crown behind the fin's leading edge
  if (d.tail) fill(d.tail, rect(g.finU - 0.02, 1.01, -0.01, g.ftop + 0.04 * fh));
  // the original Lyzal Air artwork
  if (d.preset === 'lyzal' && P.livBaseImg) c.drawImage(P.livBaseImg, 0, 0, W, 2 * HH);
  // emblem, title, small title, registration
  if (d.emblem === 'heart') eachHalf(h => {
    const r = Math.min((g.ftop - g.finTop) * 0.3, (1 - g.finU) * 0.22) * HH;
    heartEmblem(c, X(h, g.finU + (1 - g.finU) * 0.55), Yv(h, g.finTop + (g.ftop - g.finTop) * 0.45), r, '#ffffff', d.tail || '#d7141f');
  });
  const text = (str, u, v, px, col, font) => { if (!str) return; c.fillStyle = col; c.font = font.replace('#', Math.round(px)); c.textAlign = 'center'; c.textBaseline = 'middle';
    eachHalf(h => { const maxW = W * 0.5; const w = c.measureText(str).width; c.save(); c.translate(X(h, u), Yv(h, v)); if (w > maxW) c.scale(maxW / w, 1); c.fillText(str, 0, 0); c.restore(); }); };
  const script = d.titleFont === 'bold' ? '700 #px "Barlow Condensed", Arial, sans-serif' : '#px Pacifico, "Brush Script MT", cursive';
  text(d.title, 0.42, g.ftop + 0.3 * fh, fh * HH * (d.titleFont === 'bold' ? 0.3 : 0.34), d.titleColor || '#c8174f', script);
  text(d.small, 0.16, g.ftop + 0.3 * fh, fh * HH * 0.17, '#0a2c66', '#px Pacifico, cursive');
  if (d.preset !== 'lyzal' || d.reg) text(d.reg ?? REG[P.id] ?? '', Math.max(0.5, g.finU - 0.07), g.ftop + 0.42 * fh, fh * HH * 0.11, d.regColor || '#1a50a8', '700 #px Arial, sans-serif');
  // pictures
  const tailImg = await loadImg(d.tailImg);
  if (tailImg) eachHalf(h => fitImg(c, tailImg, h, g.finU + (1 - g.finU) * 0.12, 0.985, g.finTop + 0.06 * (g.ftop - g.finTop), g.ftop - 0.02, false));
  const full = await loadImg(d.fullImg);
  if (full) eachHalf(h => fitImg(c, full, h, 0, 1, 0, 1, true));
  const paint = await loadImg(d.paint);
  if (paint) c.drawImage(paint, 0, 0, W, 2 * HH);
  for (const s of d.stickers || []) {
    const im = await loadImg(s.src); if (!im) continue;
    const w = s.w * W, hh = w * im.height / im.width;
    eachHalf(h => { if (s.side !== undefined && s.side !== h) return; c.drawImage(im, X(h, s.u) - w / 2, Yv(h, s.v) - hh / 2, w, hh); });
  }
}

// ------------------------------------------------------------------ the shop
export function initPaint(ctx) {
  const { THREE, planes, FLEET, view, toast } = ctx;
  const designs = {};   // id -> design (null = original Lyzal Air)
  let P = null, side = 0, tool = 'brush', brushCol = '#e8202a', brushSize = 14, both = true, stickerW = 0.08, pendingSticker = null;
  let open = false, prevMode = 'walk', spin = true, saveT = 0, dirty = false;
  const undo = [];
  const paintLayer = document.createElement('canvas'); paintLayer.width = W; paintLayer.height = 2 * HH;
  const pl = paintLayer.getContext('2d', { willReadFrequently: true });

  // ---- per-plane texture, material clones for the parts that are not on the side projection
  function texOf(P) {
    if (!P.livCanvas) {
      P.livCanvas = document.createElement('canvas'); P.livCanvas.width = W; P.livCanvas.height = 2 * HH;
      const t = new THREE.CanvasTexture(P.livCanvas); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; P.livCanvasTex = t;
    }
    return P.livCanvasTex;
  }
  const PART_RE = { wings: /^(Wing|Aileron|Flap|Slat|Spoiler|Winglet|Sharklet)/, hstab: /^(Stabilizer_H|Elevator|HStab|Tailplane)/, engines: /^(Nacelle|Engine|Cowl|Pylon|Inlet)/ };
  function partMeshes(P, key) {
    P.partMeshes = P.partMeshes || {};
    if (P.partMeshes[key]) return P.partMeshes[key];
    const out = [];
    P.root.traverse(o => {
      if (!o.isMesh || !o.material || !/^(Livery_White|DefaultWhite)$/.test(o.material.name || (o.userData.plainMat && o.userData.plainMat.name) || '')) return;
      let n = o; while (n && n !== P.root) { if (PART_RE[key].test(n.name)) { out.push(o); break; } n = n.parent; }
    });
    return (P.partMeshes[key] = out);
  }
  function applyParts(P, d) {
    for (const key of ['wings', 'hstab', 'engines']) {
      const col = d && d[key];
      for (const o of partMeshes(P, key)) {
        if (!o.userData.partOrig) o.userData.partOrig = o.material;
        if (col) { if (!o.userData.partMat) o.userData.partMat = o.userData.partOrig.clone(); o.userData.partMat.color.set(col); o.material = o.userData.partMat; }
        else o.material = o.userData.partOrig;
      }
    }
  }
  async function apply(P, d) {
    if (!P.livU) return;
    if (!d) { P.livU.value = P.livTexOrig; applyParts(P, null); return; }
    await compose(P, d, P.livCanvas || (texOf(P), P.livCanvas));
    const t = texOf(P); t.needsUpdate = true; P.livU.value = t; applyParts(P, d);
  }

  // ---- silhouette of the painted skin, for the preview
  function template(P, h) {
    P.livTpl = P.livTpl || [];
    if (P.livTpl[h]) return P.livTpl[h];
    const c = document.createElement('canvas'); c.width = W; c.height = HH; const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.beginPath();
    for (const o of P.livMeshes || []) {
      const a = o.geometry.attributes.liv; if (!a) continue;
      const idx = o.geometry.index, n = idx ? idx.count : a.count;
      for (let i = 0; i < n; i += 3) {
        const t = [0, 1, 2].map(k => idx ? idx.getX(i + k) : i + k);
        if (t.some(j => (a.getZ(j) >= 0 ? 0 : 1) !== h || a.getW(j) < 0.5)) continue;
        t.forEach((j, k) => { const u = a.getX(j), v = Math.min(1, Math.max(0, a.getY(j))); const px = (h ? 1 - u : u) * W, py = v * HH; k ? x.lineTo(px, py) : x.moveTo(px, py); });
        x.closePath();
      }
    }
    x.fill();
    return (P.livTpl[h] = c);
  }

  // ---- UI
  const css = document.createElement('style');
  css.textContent = `
body.painting>*:not(#c):not(#paint):not(#toast):not(script):not(style){visibility:hidden!important}
#paint{position:fixed;inset:0;z-index:20;pointer-events:none;font-family:inherit}
#paint[hidden]{display:none}
#paint .pp{pointer-events:auto;position:absolute;left:0;top:0;bottom:0;width:min(470px,48vw);overflow-y:auto;-webkit-overflow-scrolling:touch;
  background:rgba(8,26,40,.92);backdrop-filter:blur(8px);padding:max(12px,env(safe-area-inset-top)) 14px 40px max(14px,env(safe-area-inset-left));color:#fff;box-shadow:4px 0 20px rgba(0,0,0,.35)}
#paint h1{font:700 30px "Barlow Condensed",sans-serif;margin:0}
#paint h2{font:700 19px "Barlow Condensed",sans-serif;margin:14px 0 6px;opacity:.9;letter-spacing:.3px}
#paint .ph{display:flex;align-items:center;justify-content:space-between;gap:8px}
#paint button{background:rgba(255,255,255,.12);border-radius:12px;min-height:44px;padding:0 12px;font:700 16px "Barlow Condensed",sans-serif}
#paint button[aria-pressed=true]{background:#e2624c}
#paint .go{background:#e2624c;font-size:20px;padding:0 20px}
#paint .chips{display:flex;flex-wrap:wrap;gap:6px}
#paint .sw{display:flex;flex-wrap:wrap;gap:5px;align-items:center}
#paint .sw b{width:30px;height:30px;border-radius:50%;border:2px solid rgba(255,255,255,.5);display:inline-block;cursor:pointer}
#paint .sw b.on{outline:3px solid #ffd23f;outline-offset:1px}
#paint input[type=color]{width:42px;height:34px;border:0;background:none;padding:0}
#paint input[type=text]{background:rgba(255,255,255,.12);border:0;border-radius:10px;color:#fff;font:600 18px inherit;height:42px;padding:0 10px;width:100%}
#paint input[type=range]{width:100%;height:34px}
#paint .part{display:grid;grid-template-columns:96px 1fr;gap:6px;align-items:center;margin:6px 0}
#paint .part span{font:700 16px "Barlow Condensed",sans-serif}
#paint .off{font-size:13px!important;min-height:30px!important;padding:0 8px!important}
#paint .pv{position:relative;background:#30404c;border-radius:12px;padding:6px;margin-top:6px}
#paint canvas#pCan{width:100%;display:block;border-radius:8px;touch-action:none;background:#22303a}
#paint .file{position:relative;overflow:hidden}
#paint .file input{position:absolute;inset:0;opacity:0;font-size:40px}
#paint .note{font-size:14px;opacity:.75;margin:4px 0}
#paint .cam{pointer-events:auto;position:absolute;right:max(12px,env(safe-area-inset-right));bottom:max(14px,env(safe-area-inset-bottom));display:flex;gap:6px}
#paint .cam button{background:rgba(8,26,40,.75);width:54px;min-height:54px;font-size:22px}
#paint .saved{font-size:14px;opacity:.7}`;
  document.head.appendChild(css);
  const root = document.createElement('div'); root.id = 'paint'; root.hidden = true;
  const sw = (id) => `<div class="sw" id="${id}">${PALETTE.map(c => `<b data-c="${c}" style="background:${c}"></b>`).join('')}<input type="color" value="#ffffff"></div>`;
  root.innerHTML = `<div class="pp">
    <div class="ph"><h1>Paint shop</h1><span class="saved" id="pSaved"></span><button class="go" id="pDone">Done</button></div>
    <div class="chips" id="pPlanes"></div>
    <h2>Start from</h2>
    <div class="chips" id="pPresets"><button data-p="lyzal">Lyzal Air</button><button data-p="plain">All white</button><button data-p="ambulance">Air ambulance</button></div>
    <h2>Draw on the plane</h2>
    <div class="chips"><button data-side="0">Left side</button><button data-side="1">Right side</button><button id="pBoth">Both sides the same</button></div>
    <div class="pv"><canvas id="pCan" width="1024" height="256"></canvas></div>
    <div class="chips" style="margin-top:6px"><button data-tool="brush">Brush</button><button data-tool="erase">Rubber</button><button data-tool="sticker">Sticker</button><button id="pUndo">Undo</button><button id="pClear">Clear drawing</button></div>
    <div class="part"><span>Brush size</span><input type="range" id="pSize" min="3" max="80" value="14"></div>
    <div class="part"><span>Brush colour</span>${sw('pBrush')}</div>
    <h2>Colours</h2>
    <div id="pParts">${PARTS.map(([k, l, o]) => `<div class="part"><span>${l}${o ? `<br><button class="off" data-off="${k}">None</button>` : ''}</span>${sw('pc_' + k)}</div>`).join('')}</div>
    <h2>Name on the plane</h2>
    <input type="text" id="pTitle" maxlength="28" placeholder="Type a name">
    <div class="chips" style="margin-top:6px"><button data-font="script">Curly</button><button data-font="bold">BIG LETTERS</button></div>
    <div class="part"><span>Name colour</span>${sw('pTitleCol')}</div>
    <div class="part"><span>Registration</span><input type="text" id="pReg" maxlength="10"></div>
    <h2>Pictures</h2>
    <p class="note">Pick a photo or drawing from this iPad.</p>
    <div class="chips">
      <label class="file"><button tabindex="-1">Tail logo</button><input type="file" accept="image/*" id="fTail"></label>
      <label class="file"><button tabindex="-1">Whole side picture</button><input type="file" accept="image/*" id="fFull"></label>
      <label class="file"><button tabindex="-1">Sticker</button><input type="file" accept="image/*" id="fSticker"></label>
    </div>
    <div class="part"><span>Sticker size</span><input type="range" id="pStW" min="2" max="40" value="8"></div>
    <div class="chips"><button id="xTail">Remove tail logo</button><button id="xFull">Remove side picture</button><button id="xSticker">Remove last sticker</button></div>
    <h2>&nbsp;</h2>
    <div class="chips"><button id="pReset">Back to Lyzal Air paint</button></div>
  </div>
  <div class="cam"><button id="pSpin" aria-pressed="true" title="Spin">&#x21bb;</button><button id="pIn">+</button><button id="pOut">&minus;</button></div>`;
  document.body.appendChild(root);
  const $ = id => root.querySelector('#' + id);
  const can = $('pCan'), cx = can.getContext('2d');

  const cur = () => designs[P.id] || PRESETS.lyzal();
  function edit(fn) {   // change the design of the current plane
    const d = designs[P.id] ? designs[P.id] : (designs[P.id] = PRESETS.lyzal());
    fn(d); dirty = true; refresh(); scheduleSave();
  }
  function scheduleSave() { clearTimeout(saveT); $('pSaved').textContent = ''; saveT = setTimeout(save, 700); }
  async function save() {
    if (!P) return; const d = designs[P.id];
    if (d) { d.paint = paintEmpty() ? null : paintLayer.toDataURL('image/png'); await DB.set('d_' + P.id, d); } else await DB.del('d_' + P.id);
    $('pSaved').textContent = 'Saved'; dirty = false;
  }
  function paintEmpty() { const a = pl.getImageData(0, 0, W, 2 * HH).data; for (let i = 3; i < a.length; i += 16) if (a[i]) return false; return true; }

  let raf = 0;
  function refresh() { if (raf) return; raf = requestAnimationFrame(async () => { raf = 0; await redraw(); }); }
  async function redraw() {
    if (!P) return;
    const d = designs[P.id];
    if (d) { await compose(P, Object.assign({}, d, { paint: null }), P.livCanvas || (texOf(P), P.livCanvas)); P.livCanvas.getContext('2d').drawImage(paintLayer, 0, 0); texOf(P).needsUpdate = true; P.livU.value = texOf(P); applyParts(P, d); }
    else { P.livU.value = P.livTexOrig; applyParts(P, null); }
    drawPreview(); syncUI();
  }
  function drawPreview() {
    const tpl = template(P, side);
    cx.clearRect(0, 0, W, HH);
    // outline: the silhouette in dark, nudged around, then the paint clipped to it
    const tmp = drawPreview.tmp || (drawPreview.tmp = Object.assign(document.createElement('canvas'), { width: W, height: HH })); const t = tmp.getContext('2d');
    t.globalCompositeOperation = 'source-over'; t.clearRect(0, 0, W, HH);
    const src = designs[P.id] ? P.livCanvas : (P.livBaseImg || null);
    t.fillStyle = '#ffffff'; t.fillRect(0, 0, W, HH);
    if (src) t.drawImage(src, 0, side * HH, W, HH, 0, 0, W, HH);
    t.globalCompositeOperation = 'destination-in'; t.drawImage(tpl, 0, 0);
    cx.globalAlpha = 0.9; for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) { cx.filter = 'none'; cx.drawImage(tpl, dx, dy); }
    cx.globalCompositeOperation = 'source-in'; cx.fillStyle = '#05121c'; cx.fillRect(0, 0, W, HH); cx.globalCompositeOperation = 'source-over'; cx.globalAlpha = 1;
    cx.drawImage(tmp, 0, 0);
  }
  function syncUI() {
    const d = cur();
    root.querySelectorAll('#pPlanes button').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === P.id));
    root.querySelectorAll('[data-side]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.side === side));
    root.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tool === tool));
    root.querySelectorAll('[data-font]').forEach(b => b.setAttribute('aria-pressed', (d.titleFont || 'script') === b.dataset.font));
    root.querySelectorAll('[data-p]').forEach(b => b.setAttribute('aria-pressed', designs[P.id] ? d.preset === b.dataset.p && !d.custom : b.dataset.p === 'lyzal'));
    $('pBoth').setAttribute('aria-pressed', both); $('pSpin').setAttribute('aria-pressed', spin);
    for (const [k] of PARTS) markSw('pc_' + k, d[k] || (k === 'body' ? '#ffffff' : null));
    root.querySelectorAll('[data-off]').forEach(b => b.setAttribute('aria-pressed', !d[b.dataset.off]));
    markSw('pBrush', brushCol); markSw('pTitleCol', d.titleColor || '#c8174f');
    if (document.activeElement !== $('pTitle')) $('pTitle').value = d.title || '';
    if (document.activeElement !== $('pReg')) $('pReg').value = d.reg ?? (d.preset === 'lyzal' ? '' : REG[P.id] || '');
    $('pReg').placeholder = REG[P.id] || '';
  }
  function markSw(id, col) { const el = $(id); el.querySelectorAll('b').forEach(b => b.classList.toggle('on', !!col && b.dataset.c.toLowerCase() === col.toLowerCase())); if (col) el.querySelector('input').value = col; }

  // swatch rows
  root.addEventListener('click', e => {
    const b = e.target.closest('.sw b'); if (!b) return; pick(b.closest('.sw').id, b.dataset.c);
  });
  root.addEventListener('input', e => { if (e.target.type === 'color') pick(e.target.closest('.sw').id, e.target.value); });
  function pick(id, col) {
    if (id === 'pBrush') { brushCol = col; if (tool === 'erase' || tool === 'sticker') tool = 'brush'; syncUI(); return; }
    if (id === 'pTitleCol') return edit(d => { d.titleColor = col; d.custom = true; });
    const k = id.slice(3); edit(d => { d[k] = col; d.custom = true; });
  }
  root.querySelectorAll('[data-off]').forEach(b => b.onclick = () => edit(d => { d[b.dataset.off] = null; d.custom = true; }));
  $('pPlanes').innerHTML = Object.keys(FLEET).map(id => `<button data-id="${id}">${FLEET[id].label.replace('Airbus ', '').replace(' floatplane', '')}</button>`).join('');
  $('pPlanes').onclick = async e => { const b = e.target.closest('[data-id]'); if (b) { if (dirty) await save(); select(planes[b.dataset.id]); } };
  $('pPresets').onclick = e => { const b = e.target.closest('[data-p]'); if (!b) return;
    pushUndo(); pl.clearRect(0, 0, W, 2 * HH);
    if (b.dataset.p === 'lyzal' && P.spec.livery !== 'ambulance') { designs[P.id] = null; dirty = true; refresh(); scheduleSave(); return; }
    designs[P.id] = PRESETS[b.dataset.p](); dirty = true; refresh(); scheduleSave(); };
  root.querySelectorAll('[data-side]').forEach(b => b.onclick = () => { side = +b.dataset.side; drawPreview(); syncUI(); });
  root.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => { tool = b.dataset.tool; if (tool === 'sticker' && !pendingSticker) toast('Pick a sticker picture first\n(Pictures > Sticker)', 1800); syncUI(); });
  root.querySelectorAll('[data-font]').forEach(b => b.onclick = () => edit(d => { d.titleFont = b.dataset.font; d.custom = true; }));
  $('pBoth').onclick = () => { both = !both; syncUI(); };
  $('pSize').oninput = e => brushSize = +e.target.value;
  $('pStW').oninput = e => { stickerW = e.target.value / 100; };
  $('pTitle').oninput = e => edit(d => { d.title = e.target.value; d.custom = true; });
  $('pReg').oninput = e => edit(d => { d.reg = e.target.value.toUpperCase(); d.custom = true; });
  $('pUndo').onclick = () => { const s = undo.pop(); if (s) { pl.putImageData(s, 0, 0); edit(() => {}); } };
  $('pClear').onclick = () => { pushUndo(); pl.clearRect(0, 0, W, 2 * HH); edit(() => {}); };
  $('pReset').onclick = () => { pushUndo(); pl.clearRect(0, 0, W, 2 * HH); designs[P.id] = P.spec.livery ? PRESETS[P.spec.livery]() : null; dirty = true; refresh(); scheduleSave(); };
  const upload = (inp, fn, max) => inp.onchange = async () => { const f = inp.files && inp.files[0]; inp.value = ''; if (!f) return; const url = await fileToDataURL(f, max); if (!url) return toast('That picture would not open', 1500); fn(url); };
  upload($('fTail'), url => edit(d => { d.tailImg = url; d.custom = true; }), 512);
  upload($('fFull'), url => edit(d => { d.fullImg = url; d.custom = true; }), 1024);
  upload($('fSticker'), url => { pendingSticker = url; tool = 'sticker'; syncUI(); toast('Now tap the plane picture\nto stick it on', 1800); }, 384);
  $('xTail').onclick = () => edit(d => { d.tailImg = null; });
  $('xFull').onclick = () => edit(d => { d.fullImg = null; });
  $('xSticker').onclick = () => edit(d => { (d.stickers || []).pop(); });
  $('pSpin').onclick = () => { spin = !spin; syncUI(); };
  $('pIn').onclick = () => { view.dist = Math.max(P.spec.span * 0.35, view.dist * 0.85); };
  $('pOut').onclick = () => { view.dist = Math.min(P.spec.span * 3, view.dist * 1.18); };
  $('pDone').onclick = () => close();

  // drawing on the preview
  function pushUndo() { undo.push(pl.getImageData(0, 0, W, 2 * HH)); if (undo.length > 20) undo.shift(); }
  let drawing = null;
  const toTex = e => { const r = can.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * HH]; };
  function stroke(a, b) {
    const seg = (x0, y0, x1, y1) => { pl.beginPath(); pl.moveTo(x0, y0); pl.lineTo(x1, y1); pl.stroke(); };
    pl.save(); pl.lineCap = pl.lineJoin = 'round'; pl.lineWidth = brushSize; pl.strokeStyle = brushCol;
    pl.globalCompositeOperation = tool === 'erase' ? 'destination-out' : 'source-over';
    const o = side * HH; pl.beginPath(); pl.rect(0, o, W, HH); pl.clip();   // keep each side in its own half
    seg(a[0], a[1] + o, b[0], b[1] + o); pl.restore();
    if (both) { pl.save(); pl.lineCap = pl.lineJoin = 'round'; pl.lineWidth = brushSize; pl.strokeStyle = brushCol; pl.globalCompositeOperation = tool === 'erase' ? 'destination-out' : 'source-over';
      const o2 = (1 - side) * HH; pl.beginPath(); pl.rect(0, o2, W, HH); pl.clip(); seg(W - a[0], a[1] + o2, W - b[0], b[1] + o2); pl.restore(); }
  }
  can.addEventListener('pointerdown', e => {
    e.preventDefault(); try { can.setPointerCapture(e.pointerId); } catch (_) {} const p = toTex(e);
    if (!designs[P.id]) designs[P.id] = PRESETS.lyzal();
    if (tool === 'sticker') {
      if (!pendingSticker) return toast('Pick a sticker picture first\n(Pictures > Sticker)', 1800);
      const u = side ? 1 - p[0] / W : p[0] / W, v = p[1] / HH;
      edit(d => { (d.stickers = d.stickers || []).push({ src: pendingSticker, u, v, w: stickerW, side: both ? undefined : side }); d.custom = true; }); return;
    }
    pushUndo(); drawing = p; stroke(p, [p[0] + 0.01, p[1]]); refresh();
  });
  can.addEventListener('pointermove', e => { if (!drawing) return; const p = toTex(e); stroke(drawing, p); drawing = p; refresh(); });
  const end = () => { if (drawing) { drawing = null; if (designs[P.id]) designs[P.id].custom = true; dirty = true; scheduleSave(); } };
  can.addEventListener('pointerup', end); can.addEventListener('pointercancel', end);

  async function select(p) {
    P = p; undo.length = 0; pl.clearRect(0, 0, W, 2 * HH);
    const d = designs[P.id]; const im = d && await loadImg(d.paint); if (im) pl.drawImage(im, 0, 0, W, 2 * HH);
    view.dist = P.spec.span * 1.6; view.pitch = 0.22; dirty = false; $('pSaved').textContent = '';
    await redraw();
  }

  // ---- camera: slow orbit round the plane, the picture shifted right of the panel
  function camera(cam, dt) {
    if (!P) return;
    if (spin) view.yaw += dt * 0.12;
    const c = P.root.position, el = Math.max(-0.05, Math.min(1.2, view.pitch)), r = view.dist;
    cam.position.set(c.x + Math.sin(view.yaw) * Math.cos(el) * r, c.y + P.spec.span * 0.04 + Math.sin(el) * r, c.z + Math.cos(view.yaw) * Math.cos(el) * r);
    cam.lookAt(c.x, c.y + P.spec.span * 0.04, c.z); cam.fov = 45; cam.near = 0.3;
    const w = innerWidth, h = innerHeight, pw = root.querySelector('.pp').offsetWidth;
    cam.setViewOffset(w, h, -pw / 2, 0, w, h); cam.updateProjectionMatrix();
  }
  async function openShop(id) {
    if (open) return; open = true; prevMode = view.mode; ctx.onOpen && ctx.onOpen();
    root.hidden = false; document.body.classList.add('painting'); view.mode = 'paint';
    await select(planes[id] || planes[Object.keys(planes)[0]]);
  }
  async function close() {
    if (!open) return; if (dirty) await save(); open = false; root.hidden = true; document.body.classList.remove('painting');
    ctx.camera.clearViewOffset(); ctx.camera.updateProjectionMatrix(); view.mode = prevMode; view.yaw = 0; view.pitch = prevMode === 'chase' ? 0.15 : 0;
    ctx.onClose && ctx.onClose();
  }
  // load every saved design (and the ready-made liveries) when the game starts
  async function restoreAll() {
    for (const id of Object.keys(planes)) {
      const p = planes[id]; let d = await DB.get('d_' + id);
      if (!d && p.spec.livery) d = PRESETS[p.spec.livery]();
      designs[id] = d || null;
      if (d) await apply(p, d);
    }
  }
  return { open: openShop, close, camera, restoreAll, get isOpen() { return open; }, get plane() { return P; }, designs };
}
