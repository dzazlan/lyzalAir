import {aiTrafficAllowed} from './traffic.js?v=12.4.0';
import {photoLayers} from './photo-livery.js?v=6.1.0';
import {drawSkinSilhouette} from './livery-geometry.js?v=6.2.0';
import {fleetLabel} from './fleet-custom.js?v=10.25.0';
import {fitDesign,landmarks as marksOf,finShape} from './livery-copy.js?v=10.24.0';
// paint.js - the Lyzal Air paint shop.
// Paint any plane: colours for the body, belly, stripe, tail fin, tail stabiliser, wings and engines,
// a name and registration, a free brush, a tail logo picture, a whole-side picture and stickers.
// The livery is a 1024 x 512 side-view texture (top half = left side with the nose at the left,
// bottom half = right side with the nose at the right) that the game projects onto the white paint.
// Designs are kept on this iPad (IndexedDB), one per plane.

const W = 1024, HH = 256;
const PALETTE = ['#ffffff', '#c9ced6', '#5b6470', '#111418', '#0a2c66', '#0a4aa3', '#1f86d6', '#38b7b4', '#0b8a5f', '#7ac943',
  '#ffd23f', '#ff8c1a', '#e8202a', '#c8174f', '#ff6fb1', '#7b3fbf', '#7a4a26'];
const REG = { 'Kandu': '8Q-KDU', 'A330-200': '8Q-LZA', 'A350-1000': '8Q-LZX', 'A320': '8Q-LZB', 'A321': '8Q-LZK', 'Legacy650': '8Q-LZV', 'B737-10': '8Q-LZN', 'ATR72-600': '8Q-LZC', 'ATR42-600': '8Q-LZD', 'Dash8-300': '8Q-LZE',
  'Dash8-200': '8Q-LZF', 'KingAir350': '8Q-LZG', 'TwinOtter': '8Q-LZH', 'Dash8-Amb': '8Q-AMB', 'A400M': '8Q-LZP', 'An22': '8Q-LZ22', 'Tiltrotor': '8Q-LZT', 'Do228-MPA': '8Q-CG1' };
const PARTS = [   // [key, label, can be switched off]
  ['body', 'Body', false], ['belly', 'Belly', true], ['stripe', 'Stripe', true], ['stripe2', 'Thin stripe', true],
  ['tail', 'Tail fin', true], ['hstab', 'Tail stabiliser', true], ['wings', 'Wings', true], ['engines', 'Engines', true]];

export const PRESETS = {
  lyzal: () => ({ preset: 'lyzal', body: '#ffffff' }),
  plain: () => ({ preset: 'plain', body: '#ffffff' }),
  ambulance: () => ({ preset: 'ambulance', body: '#ffffff', belly: '#d7141f', stripe: '#ffd23f', stripe2: '#d7141f', tail: '#d7141f',
    hstab: '#d7141f', engines: '#d7141f', title: 'AIR AMBULANCE', titleColor: '#d7141f', titleFont: 'bold', emblem: 'heart', small: 'Lyzal Air' }),
  cargo: () => ({ preset: 'cargo', body: '#8d969c', belly: '#737c82', tail: '#737c82', hstab: '#8d969c', wings: '#8d969c', engines: '#7d868c',
    title: 'LYZAL CARGO', titleColor: '#1d2a33', titleFont: 'bold', small: 'Lyzal Air' }),
  antei: () => ({ preset: 'antei', body: '#f1f4f6', belly: '#aeb7bd', stripe: '#1560a8', tail: '#1560a8', hstab: '#c9d0d5', wings: '#c9d0d5', engines: '#f1f4f6',
    title: 'LYZAL CARGO', titleColor: '#1560a8', titleFont: 'bold', small: 'Lyzal Air' }),
  tilt: () => ({ preset: 'tilt', body: '#ffffff', belly: '#0a4aa3', stripe: '#35c7c8', tail: '#0a4aa3', hstab: '#0a4aa3', engines: '#0a4aa3', title: 'Lyzal Air', titleColor: '#0a2c66' }),
  military: () => ({ preset: 'military', body: '#6f7a6a', belly: '#5d6759', tail: '#5d6759', hstab: '#6f7a6a', wings: '#6f7a6a', engines: '#636e5e',
    title: 'LYZAL AIR CORPS', titleColor: '#1f261c', titleFont: 'bold', small: 'Lyzal Air' }),
  coastguard: () => ({ preset: 'coastguard', body: '#ffffff', stripe: '#d7141f', stripe2: '#14306e', tail: '#d7141f', hstab: '#ffffff',
    title: 'COAST GUARD', titleColor: '#14306e', titleFont: 'bold', small: 'Lyzal Air' }),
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
    get: async k => (k === 'd_Kandu' ? await tx('readonly', s => s.get('d_Floatplane')) : null) ?? (await tx('readonly', s => s.get(k))) ?? mem[k] ?? null,
    set: async (k, v) => { mem[k] = v; if (k === 'd_Kandu') await tx('readwrite', s => s.delete('d_Floatplane')); await tx('readwrite', s => s.put(v, k)); },
    del: async k => { delete mem[k]; if (k === 'd_Kandu') await tx('readwrite', s => s.delete('d_Floatplane')); await tx('readwrite', s => s.delete(k)); },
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
async function compose(P, d, out, paintSrc) {
  if (!fontsReady) fontsReady = document.fonts ? Promise.all([document.fonts.load('40px Pacifico'), document.fonts.load('700 40px "Barlow Condensed"')]).catch(() => 0) : Promise.resolve();
  await Promise.race([fontsReady, new Promise(r => setTimeout(r, 2500))]);
  const c = out.getContext('2d'); const g = P.livInfo; const fh = g.fbot - g.ftop, low = g.low || 0, ts = low ? .72 : 1;
  c.clearRect(0, 0, W, 2 * HH);
  const fill = (col, path) => { if (!col) return; c.fillStyle = col; eachHalf(h => { c.beginPath(); path(h); c.fill(); }); };
  const rect = (u0, u1, v0, v1) => h => { const x0 = X(h, u0), x1 = X(h, u1); c.rect(Math.min(x0, x1), Yv(h, v0), Math.abs(x1 - x0), (v1 - v0) * HH); };
  // body and belly
  fill(d.body || '#ffffff', rect(0, 1, 0, 1));
  if (d.belly) fill(d.belly, h => {   // lower body, swept up a little at the nose
    const vb = g.ftop + (0.6 + low) * fh; c.moveTo(X(h, 0), Yv(h, vb + 0.12 * fh));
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
  if (d.stripe) band(d.stripe, 0.53 + low, 0.60 + low);
  if (d.stripe2) band(d.stripe2, 0.625 + low, 0.65 + low);
  // tail fin colour: everything above the crown behind the fin's leading edge
  if (d.tail && g.finU < 1) fill(d.tail, rect(g.finU - 0.02, 1.01, -0.01, g.ftop + 0.04 * fh));
  // the original Lyzal Air artwork
  if (d.preset === 'lyzal' && P.livBaseImg) c.drawImage(P.livBaseImg, 0, 0, W, 2 * HH);
  else if (d.preset === 'lyzal' && d.base) { const b = await loadImg(d.base); if (b) c.drawImage(b, 0, 0, W, 2 * HH); }   // artwork that came with a copied design
  // emblem, title, small title, registration
  if (d.emblem === 'heart' && g.finU < 1) eachHalf(h => {
    const r = Math.min((g.ftop - g.finTop) * 0.3, (1 - g.finU) * 0.22) * HH;
    heartEmblem(c, X(h, g.finU + (1 - g.finU) * 0.55), Yv(h, g.finTop + (g.ftop - g.finTop) * 0.45), r, '#ffffff', d.tail || '#d7141f');
  });
  const text = (str, u, v, px, col, font) => { if (!str) return; c.fillStyle = col; c.font = font.replace('#', Math.round(px)); c.textAlign = 'center'; c.textBaseline = 'middle';
    eachHalf(h => { const maxW = W * 0.5; const w = c.measureText(str).width; c.save(); c.translate(X(h, u), Yv(h, v)); if (w > maxW) c.scale(maxW / w, 1); c.fillText(str, 0, 0); c.restore(); }); };
  const script = d.titleFont === 'bold' ? '700 #px "Barlow Condensed", Arial, sans-serif' : '#px Pacifico, "Brush Script MT", cursive';
  const high = P.modelId === 'A400M' || P.modelId === 'An22';   // its wing hides the middle of the body: the title goes ahead of it
  text(d.title, high ? 0.3 : 0.42, g.ftop + (0.3 + low) * fh, (high ? 0.66 : 1) * ts * fh * HH * (d.titleFont === 'bold' ? 0.3 : 0.34), d.titleColor || '#c8174f', script);
  text(d.small, 0.16, g.ftop + (0.3 + low) * fh, ts * fh * HH * 0.17, '#0a2c66', '#px Pacifico, cursive');
  if (d.preset !== 'lyzal' || d.reg) text(d.reg ?? REG[P.id] ?? '', Math.max(0.5, g.finU - 0.07), g.ftop + (0.42 + low * .6) * fh, fh * HH * 0.11, d.regColor || '#1a50a8', '700 #px Arial, sans-serif');
  // pictures under the drawing
  const tailImg = await loadImg(d.tailImg);
  if (tailImg && g.finU < 1) eachHalf(h => fitImg(c, tailImg, h, g.finU + (1 - g.finU) * 0.12, 0.985, g.finTop + 0.06 * (g.ftop - g.finTop), g.ftop - 0.02, false));
  const full = await loadImg(d.fullImg);
  if (full) { c.save(); c.globalAlpha = d.fullAlpha ?? 1; eachHalf(h => fitImg(c, full, h, 0, 1, 0, 1, true)); c.restore(); }
  // Photo extraction layers use the model's own silhouette; they stay editable
  // underneath the brush and sticker objects. A second side photo can replace
  // the automatically corrected approximation without altering the other side.
  for(let h=0;h<2;h++){const extracted=await loadImg(d.extracted?.[h]);if(extracted)c.drawImage(extracted,0,h*HH,W,HH);}
  // the brush drawing
  const paint = paintSrc || await loadImg(d.paint);
  if (paint) c.drawImage(paint, 0, 0, W, 2 * HH);
  // stickers and words, on top of the drawing
  for (const it of itemsOf(d)) await drawItem(c, it);
}
export function itemsOf(d) {   // older designs kept stickers apart
  if (d.stickers && d.stickers.length) { d.items = (d.items || []).concat(d.stickers.map(s => ({ type: 'img', src: s.src, u: s.u, v: s.v, w: s.w, side: s.side }))); d.stickers = []; }
  return d.items || (d.items = []);
}
export const FONTS = { script: '#px Pacifico, "Brush Script MT", cursive', bold: '700 #px "Barlow Condensed", Arial, sans-serif',
  round: '700 #px "Arial Rounded MT Bold", "Trebuchet MS", sans-serif', serif: '700 #px Georgia, serif' };
// the box an item covers on one half, in texture pixels (centre, width, height)
export function itemBox(c, it, h, im) {
  const cx = X(h, it.u), cy = Yv(h, it.v);
  if (it.type === 'text') { const px = it.size * HH; c.font = FONTS[it.font || 'bold'].replace('#', Math.round(px)); const w = Math.max(10, c.measureText(it.text || ' ').width); return { cx, cy, w, h: px * 1.15 }; }
  const w = it.w * W; return { cx, cy, w, h: im ? w * im.height / im.width : w };
}
async function drawItem(c, it, only) {
  const im = it.type === 'img' ? await loadImg(it.src) : null; if (it.type === 'img' && !im) return;
  eachHalf(h => {
    if (it.side !== undefined && it.side !== h) return; if (only !== undefined && only !== h) return;
    const b = itemBox(c, it, h, im); c.save(); c.translate(b.cx, b.cy); if (it.rot) c.rotate(it.rot * (h ? -1 : 1));
    if (it.type === 'text') {
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = FONTS[it.font || 'bold'].replace('#', Math.round(it.size * HH));
      if (it.outline) { c.lineWidth = Math.max(2, it.size * HH * 0.12); c.strokeStyle = it.outline; c.lineJoin = 'round'; c.strokeText(it.text, 0, 0); }
      c.fillStyle = it.color || '#111'; c.fillText(it.text, 0, 0);
    } else c.drawImage(im, -b.w / 2, -b.h / 2, b.w, b.h);
    c.restore();
  });
}
// cut out the background of a photo: flood fill from the edges through colours close to the edge colour
export function removeBackground(im, tol = 40, max = 768) {
  const k = Math.min(1, max / Math.max(im.width, im.height)); const cw = Math.max(1, Math.round(im.width * k)), ch = Math.max(1, Math.round(im.height * k));
  const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch; const x = cv.getContext('2d', { willReadFrequently: true });
  x.drawImage(im, 0, 0, cw, ch); const id = x.getImageData(0, 0, cw, ch), a = id.data;
  // edge colours: the most common few around the border are the background
  const bins = new Map(); const key = i => ((a[i] >> 4) << 8) | ((a[i + 1] >> 4) << 4) | (a[i + 2] >> 4);
  const border = []; for (let xx = 0; xx < cw; xx++) border.push(xx, (ch - 1) * cw + xx); for (let yy = 0; yy < ch; yy++) border.push(yy * cw, yy * cw + cw - 1);
  for (const p of border) { const i = p * 4; if (a[i + 3] < 20) continue; const kk = key(i); bins.set(kk, (bins.get(kk) || 0) + 1); }
  const top = [...bins.entries()].sort((p, q) => q[1] - p[1]).slice(0, 3).filter(e => e[1] > border.length * 0.06).map(e => e[0]);
  const refs = top.map(kk => { let r = 0, g = 0, b = 0, n = 0; for (const p of border) { const i = p * 4; if (key(i) === kk) { r += a[i]; g += a[i + 1]; b += a[i + 2]; n++; } } return [r / n, g / n, b / n]; });
  if (!refs.length) return cv;
  const near = i => refs.some(([r, g, b]) => Math.hypot(a[i] - r, a[i + 1] - g, a[i + 2] - b) < tol * 1.7);
  const bg = new Uint8Array(cw * ch); const q = [];
  for (const p of border) if (!bg[p] && (a[p * 4 + 3] < 20 || near(p * 4))) { bg[p] = 1; q.push(p); }
  while (q.length) { const p = q.pop(), px = p % cw, py = (p - px) / cw;
    for (const n of [px > 0 ? p - 1 : -1, px < cw - 1 ? p + 1 : -1, py > 0 ? p - cw : -1, py < ch - 1 ? p + cw : -1])
      if (n >= 0 && !bg[n] && (a[n * 4 + 3] < 20 || near(n * 4))) { bg[n] = 1; q.push(n); } }
  for (let p = 0; p < cw * ch; p++) {
    if (bg[p]) { a[p * 4 + 3] = 0; continue; }
    const px = p % cw;   // soft edge next to the removed area
    if ((px > 0 && bg[p - 1]) || (px < cw - 1 && bg[p + 1]) || (p >= cw && bg[p - cw]) || (p < cw * (ch - 1) && bg[p + cw])) a[p * 4 + 3] = Math.round(a[p * 4 + 3] * 0.55);
  }
  x.putImageData(id, 0, 0); return cv;
}

// ------------------------------------------------------------------ the shop
export function initPaint(ctx) {
  const { THREE, planes, FLEET, view, toast } = ctx;
  const designs = {};   // id -> design (null = original Lyzal Air)
  let P = null, side = 0, tool = 'brush', brushCol = '#e8202a', brushSize = 14, both = true;
  let fleetBusy=false;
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
    if (P.paintParts) return P.paintParts(d);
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
    await P.paintReady?.();
    await compose(P, d, P.livCanvas || (texOf(P), P.livCanvas));
    const t = texOf(P); t.needsUpdate = true; P.livU.value = t; applyParts(P, d);
  }

  // ---- silhouette of the painted skin, for the preview
  function template(P, h) {
    P.livTpl = P.livTpl || [];
    if (P.livTpl[h]) return P.livTpl[h];
    const c = document.createElement('canvas'); c.width = W; c.height = HH; const x = c.getContext('2d');
    drawSkinSilhouette(x,P.livMeshes||[],h,W,HH);
    return (P.livTpl[h] = c);
  }

  // ---- the rest of the plane (wings, tail stabiliser, engines, props, wheels) for the editor, in their colours
  const CTX_PARTS = [['hstab', /^(Stabilizer_H|Elevator|HStab|Tailplane)/, '#e6e9ee'], ['wings', /^(Wing|Aileron|Flap|Slat|Spoiler|Winglet|Sharklet)/, '#e6e9ee'],
    ['engines', /^(Nacelle|Engine|Cowl|Pylon|Inlet)/, '#d5dae0'], ['dark', /^(Prop|Spinner|Gear|Wheel|Tire|Tyre|Strut|Float|Ski)/, '#3a4048']];
  function contextParts(P, h) {
    P.livCtx = P.livCtx || [];
    if (P.livCtx[h]) return P.livCtx[h];
    const box = P.livBox; if (!box) return null;
    const L = box.zmax - box.zmin, H = box.ymax - box.ymin, liv = new Set(P.livMeshes || []), v = new THREE.Vector3(), tris = { hstab: [], wings: [], engines: [], dark: [] };
    let vmin = 0, vmax = 1;
    P.root.updateMatrixWorld(true); const inv = P.root.matrixWorld.clone().invert(), M = new THREE.Matrix4();
    P.root.traverse(o => {
      if (!o.isMesh || liv.has(o) || !o.visible) return;
      let n = o, cat = null; while (n && n !== P.root && !cat) { for (const [k, re] of CTX_PARTS) if (re.test(n.name)) { cat = k; break; } n = n.parent; }
      if (!cat) return;
      const pos = o.geometry.attributes.position, idx = o.geometry.index, cnt = idx ? idx.count : pos.count;
      M.multiplyMatrices(inv, o.matrixWorld); const mm = M.clone();
      const pt = i => { v.fromBufferAttribute(pos, i).applyMatrix4(mm); return [(box.zmax - v.z) / L, (box.ymax - v.y) / H, v.x]; };
      for (let i = 0; i < cnt; i += 3) {
        const t = [0, 1, 2].map(k => pt(idx ? idx.getX(i + k) : i + k));
        if ((t[0][2] + t[1][2] + t[2][2]) / 3 * (h ? -1 : 1) < -0.8) continue;   // the far wing hides behind the body
        tris[cat].push(t); for (const q of t) { vmin = Math.min(vmin, q[1]); vmax = Math.max(vmax, q[1]); }
      }
    });
    vmin = Math.max(-1.5, vmin); vmax = Math.min(2.5, vmax);
    const cv = document.createElement('canvas'); cv.width = W; cv.height = Math.ceil((vmax - vmin) * HH); const x = cv.getContext('2d');
    const paths = {};
    for (const k of Object.keys(tris)) {
      const p = new Path2D();
      for (const t of tris[k]) { t.forEach((q, j) => { const px = (h ? 1 - q[0] : q[0]) * W, py = (q[1] - vmin) * HH; j ? p.lineTo(px, py) : p.moveTo(px, py); }); p.closePath(); }
      paths[k] = p;
    }
    return (P.livCtx[h] = { cv, x, paths, y0: vmin * HH });
  }
  function drawContext(c, h, alpha = 1, only) {   // draws into c in half-texture pixels (y may go above 0 / below HH)
    const k = contextParts(P, h); if (!k) return; const d = cur(); const { x, cv, paths } = k;
    x.clearRect(0, 0, cv.width, cv.height);
    for (const [key, , def] of CTX_PARTS) { if (!paths[key] || (only && !only.includes(key))) continue; x.fillStyle = key === 'dark' ? def : (d[key] || def); x.fill(paths[key]); }
    x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(0, 0, cv.width, cv.height); x.globalCompositeOperation = 'source-over';
    if (alpha === 'outline') {   // just the edge line, so it can sit over the paint
      const o = k.ol || (k.ol = Object.assign(document.createElement('canvas'), { width: cv.width, height: cv.height })), ox = o.getContext('2d');
      ox.clearRect(0, 0, o.width, o.height); for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) ox.drawImage(cv, dx, dy);
      ox.globalCompositeOperation = 'destination-out'; ox.drawImage(cv, 0, 0); ox.globalCompositeOperation = 'source-in'; ox.fillStyle = '#1b2733'; ox.fillRect(0, 0, o.width, o.height); ox.globalCompositeOperation = 'source-over';
      c.save(); c.globalAlpha = 0.7; c.drawImage(o, 0, k.y0); c.restore(); return;
    }
    c.save(); c.globalAlpha = alpha; c.drawImage(cv, 0, k.y0); c.restore();
  }

  // ---- UI
  const root = document.createElement('div'); root.id = 'paint'; root.hidden = true;
  const sw = (id) => `<div class="sw" id="${id}">${PALETTE.map(c => `<b data-c="${c}" style="background:${c}"></b>`).join('')}<input type="color" value="#ffffff" aria-label="Another colour"></div>`;
  const ic = n => `style="--ic:var(--m-${n})"`, LOOKS = { lyzal: ['Lyzal Air', '#fff 0 62%,#38b7b4 0 74%,#0a4aa3 0'], plain: ['All white', '#fff,#e3e8ec'], ambulance: ['Air ambulance', '#fff 0 55%,#ffd23f 0 64%,#d7141f 0'], cargo: ['Cargo grey', '#8d969c 0 66%,#737c82 0'], antei: ['Blue freighter', '#f1f4f6 0 48%,#1560a8 0 60%,#aeb7bd 0'], military: ['Military', '#6f7a6a 0 66%,#5d6759 0'], coastguard: ['Coast guard', '#fff 0 48%,#d7141f 0 66%,#14306e 0 76%,#fff 0'] };
  // five pages: what plane, a ready-made look, colours, the name, photographs. The side view above them opens the drawing board
  root.innerHTML = `<div class="pp">
    <div class="ph"><div><h1>Paint shop</h1><p><span id="pWho"></span><span class="saved" id="pSaved"></span></p></div><button class="go" id="pDone">Done</button></div>
    <div class="pv" id="pOpenBig"><canvas id="pCan" width="1024" height="256"></canvas><button class="big ic" ${ic('brush')}>Draw, write and add pictures</button></div>
    <div class="tabs" id="pTabs">${[['plane', 'Plane', 'plane'], ['look', 'Design', 'layers'], ['colours', 'Colours', 'drop'], ['name', 'Name', 'text'], ['photos', 'Photos', 'photo']].map(([k, l, i]) => `<button class="ic" data-tab="${k}" ${ic(i)}>${l}</button>`).join('')}</div>
    <div class="pane" data-pane="plane">
      <h2>Which plane?</h2>
      <div class="two" id="pPlanes"></div>
      <h2>Add another plane to your fleet</h2>
      <select id="pFleetModel" aria-label="Aircraft model"></select>
      <div class="two" style="margin-top:8px"><button class="ic" id="pAddAircraft" ${ic('plus')}>Add this model</button><button class="ic" id="pDuplicateAircraft" ${ic('copy')}>Copy my plane</button></div>
      <p class="note" id="pFleetStatus"></p>
      <button class="danger ic" id="pRemoveAircraft" style="--ic:var(--m-trash);margin-top:10px" hidden>Remove this plane</button>
    </div>
    <div class="pane" data-pane="look">
      <h2>My designs</h2>
      <div class="two"><button class="ic" id="pKeep" ${ic('star')}>Save this design</button><button class="ic" id="pCopy" ${ic('copy')}>Copy to other planes</button></div>
      <div class="two" id="pMine"></div>
      <p class="note" id="pMineNote"></p>
      <h2>Start from a ready design</h2>
      <div class="two" id="pPresets">${Object.entries(LOOKS).map(([k, [l, g]]) => `<button data-p="${k}"><i style="background:linear-gradient(105deg,${g})"></i>${l}</button>`).join('')}</div>
      <p class="note">A ready design replaces what you have painted. Then change it as you like.</p>
      <button class="ic" id="pReset" style="--ic:var(--m-undo);margin-top:14px">Back to Lyzal Air paint</button>
      <div id="pAiOptions"><h2>Other planes at the airport</h2><div class="two"><button id="pAiApply">Give them this design</button><button id="pAiClear">Their own paint</button></div></div>
      <p class="note" id="pAiNote">All computer-flown planes of this model get the saved design.</p>
    </div>
    <div class="pane" data-pane="colours">
      <h2>What do you want to paint?</h2>
      <div class="seg" id="pPartTabs">${PARTS.map(([k, l]) => `<button data-part="${k}"><i></i>${l}</button>`).join('')}</div>
      <div id="pParts">${PARTS.map(([k, l, o]) => `<div class="part pal" data-pal="${k}"><h2>${l} colour</h2>${sw('pc_' + k)}${o ? `<button class="off" data-off="${k}">No ${l.toLowerCase()} colour</button>` : ''}</div>`).join('')}</div>
    </div>
    <div class="pane" data-pane="name">
      <h2>Name on the plane</h2>
      <input type="text" id="pTitle" maxlength="28" placeholder="Type a name">
      <div class="seg" style="margin-top:10px"><button data-font="script">Curly</button><button data-font="bold">BIG LETTERS</button></div>
      <h2>Name colour</h2>${sw('pTitleCol')}
      <h2>Registration at the tail</h2>
      <input type="text" id="pReg" maxlength="10">
    </div>
    <div class="pane" data-pane="photos">
      <h2>Copy the paint from a photo of a plane</h2>
      <p class="note">Take a photo straight from the side. The game finds the nose and the tail and puts the paint on your plane.</p>
      <div class="two" style="margin-top:10px"><label class="file"><button class="ic" tabindex="-1" ${ic('photo')}>Choose photo</button><input type="file" accept="image/*" id="fExtract"></label><button id="xExtract">Remove it</button></div>
      <h2>Cover the whole side with a picture</h2>
      <p class="note">It goes under your drawing.</p>
      <div class="two" style="margin-top:10px"><label class="file"><button class="ic" tabindex="-1" ${ic('photo')}>Choose picture</button><input type="file" accept="image/*" id="fFull"></label><button id="xFull">Remove it</button></div>
      <div class="rng" style="margin-top:6px"><span>Strength</span><input type="range" id="pFullA" min="10" max="100" value="100"></div>
    </div>
  </div>
  <div class="cam"><button class="ic only" id="pSpin" aria-pressed="true" aria-label="Turn round slowly" ${ic('spin')}></button><button class="ic only" id="pOut" aria-label="Further away" ${ic('minus')}></button><button class="ic only" id="pIn" aria-label="Closer" ${ic('plus')}></button></div>
  <div id="pfull" hidden>
    <div class="bar">
      <h1>Drawing board</h1>
      <div class="seg"><button data-side="0">Left side</button><button data-side="1">Right side</button></div><button class="tog" id="pBoth">Both sides the same</button>
      <span class="sp"></span>
      <button class="ic" id="pUndo" ${ic('undo')}><span class="t">Undo</span></button><div class="seg"><button class="ic only" id="eOut" aria-label="Smaller" ${ic('minus')}></button><button class="ic only" id="eFit" aria-label="Whole plane" ${ic('fit')}></button><button class="ic only" id="eIn" aria-label="Bigger" ${ic('plus')}></button></div>
      <button class="go" id="eDone">Done</button>
    </div>
    <div class="stage" id="eStage"><canvas id="eCan"></canvas><div class="hint" id="eHint"></div></div>
    <div class="bar bottom">
      <div class="ctx">
        <div class="seg"><button class="ic" data-tool="brush" ${ic('brush')}>Brush</button><button class="ic" data-tool="erase" ${ic('rubber')}>Rubber</button><button class="ic" data-tool="move" ${ic('move')}>Move and size</button></div>
        <button class="ic" id="eAddText" ${ic('words')}>Add words</button><label class="file"><button class="ic" tabindex="-1" ${ic('photo')}>Add picture</button><input type="file" accept="image/*" id="fPic"></label>
        <span class="sp"></span><button class="ic danger" id="pClear" ${ic('trash')}>Clear drawing</button>
      </div>
      <div class="ctx" id="eBrushRow">
        <div class="rng"><span>Brush size</span><input type="range" id="pSize" min="2" max="90" value="14"></div>${sw('pBrush')}
      </div>
      <div class="ctx" id="eItemRow" hidden>
        <div class="rng"><span>Size</span><input type="range" id="eSize" min="0" max="1000" value="300"></div>
        <div class="rng"><span>Turn</span><input type="range" id="eRot" min="-180" max="180" value="0"></div>
        <button id="eEditText">Change words</button><button id="eSides">Both sides</button><button class="ic" id="eFront" ${ic('front')}>To front</button><button class="ic danger" id="eDel" ${ic('trash')}>Delete</button>
      </div>
      <div class="ctx" id="eTextRow" hidden>${sw('eTextCol')}<button class="sel" id="eOutline">Outline</button></div>
    </div>
  </div>
  <div class="dlg" id="pFleetBusy" hidden><div role="status"><h1>Preparing the plane</h1><p>Loading the model and finding a parking place.</p></div></div>
  <div class="dlg" id="pKeepDlg" hidden><div>
    <h1 id="kHead">Save this design</h1>
    <canvas id="kPic" width="1024" height="256"></canvas>
    <input type="text" id="kName" maxlength="24" placeholder="Name of the design" aria-label="Name of the design">
    <div class="two" id="kUse" style="margin-top:12px"><button class="ic go" id="kHere" ${ic('drop')}>Put on this plane</button><button class="ic" id="kOthers" ${ic('copy')}>Put on other planes</button></div>
    <div class="end"><button class="ic danger" id="kDel" ${ic('trash')}>Delete</button><span style="flex:1"></span><button id="kCancel">Cancel</button><button class="go" id="kOk">Save</button></div>
  </div></div>
  <div class="dlg" id="pCopyDlg" hidden><div>
    <h1 id="cHead">Copy to other planes</h1>
    <p class="note">Each plane keeps its own registration. A design it has now is replaced.</p>
    <div class="three" id="cList"></div>
    <div class="end"><button id="cAll">Choose all</button><span style="flex:1"></span><button id="cCancel">Cancel</button><button class="go" id="cOk">Copy</button></div>
  </div></div>
  <div class="dlg" id="pTextDlg" hidden><div>
    <h1>Add words</h1>
    <input type="text" id="tIn" maxlength="40" placeholder="Type here">
    <div class="seg"><button data-tf="bold">BIG LETTERS</button><button data-tf="script">Curly</button><button data-tf="round">Rounded</button><button data-tf="serif">Fancy</button></div>
    ${sw('tCol')}
    <div class="end"><button id="tCancel">Cancel</button><button class="go" id="tOk">Put on the plane</button></div>
  </div></div>
  <div class="dlg" id="pPicDlg" hidden><div>
    <h1>Your picture</h1>
    <div class="chk" style="padding:8px"><canvas id="pPicCan"></canvas></div>
    <div class="sws" style="margin-top:12px"><button class="tog" id="picBg">Remove background</button></div>
    <div class="rng" id="picTolRow" hidden><span>How much</span><input type="range" id="picTol" min="5" max="120" value="40"></div>
    <div id="picExtractOptions" hidden>
      <p class="note" id="picExtractHint">Use a full side-on photo with a simple background. Adjust removal strength if needed.</p>
      <label class="lab">Nose points<select id="picNose"><option value="auto">Find out by itself</option><option value="left">Left</option><option value="right">Right</option></select></label>
      <label class="lab">Paint<select id="picSides"><option value="both">Both sides, words readable</option><option value="one">Photo side only</option></select></label>
      <div class="two" style="margin-top:10px"><button class="sel" id="picMark" aria-pressed="false">Mark missed words</button><button id="picClearMarks">Clear boxes</button></div>
      <p class="note" id="picMarkHint" hidden>Drag a box around the whole missed name or logo on the photo above.</p>
      <div class="photoPreviews">
        <div id="picSide0"><small>Nose left</small><div class="chk"><canvas id="picPreview0"></canvas></div></div>
        <div id="picSide1"><small>Nose right</small><div class="chk"><canvas id="picPreview1"></canvas></div></div>
      </div>
      <button class="go" data-as="extract" style="width:100%">Paint my plane like this</button>
    </div>
    <h2>Use the picture as</h2>
    <div class="chips"><button class="go" data-as="sticker">Sticker</button><button data-as="tail">Tail logo</button><button data-as="full">Whole side</button><span style="flex:1"></span><button id="picCancel">Cancel</button></div>
  </div></div>`;
  document.body.appendChild(root);
  const $ = id => root.querySelector('#' + id);
  for(const [id,spec] of Object.entries(ctx.fleetModels||FLEET))$('pFleetModel').add(new Option(spec.label,id));
  const can = $('pCan'), cx = can.getContext('2d');
  const eCan = $('eCan'), ex = eCan.getContext('2d');
  let sel = null, big = false;
  const ev = { s: 1, ox: 0, oy: 0 };   // big editor view: screen = tex * s + o

  // the Kandu comes in its own white paint, all others in Lyzal Air colours
  const own = () => P.modelId === 'Kandu', first = () => own() ? PRESETS.plain() : PRESETS.lyzal(), cur = () => designs[P.id] || first();
  function ensure() { return designs[P.id] || (designs[P.id] = first()); }
  function edit(fn) {   // change the design of the current plane
    const d = ensure(); fn(d); dirty = true; refresh(); scheduleSave();
  }
  function scheduleSave() { clearTimeout(saveT); $('pSaved').textContent = ''; saveT = setTimeout(save, 700); }
  async function save() {
    clearTimeout(saveT);if (!P) return; const d = designs[P.id];
    if (d) { d.paint = paintEmpty() ? null : paintLayer.toDataURL('image/png'); await DB.set('d_' + P.id, d); } else await DB.del('d_' + P.id);
    $('pSaved').textContent = 'Saved'; dirty = false;
  }
  function paintEmpty() { const a = pl.getImageData(0, 0, W, 2 * HH).data; for (let i = 3; i < a.length; i += 16) if (a[i]) return false; return true; }

  let raf = 0;
  function refresh() { if (raf) return; raf = requestAnimationFrame(async () => { raf = 0; await redraw(); }); }
  async function redraw() {
    if (!P) return;
    const target=P,d=designs[target.id];
    if (d) { await compose(target,d,target.livCanvas || (texOf(target),target.livCanvas),paintLayer);if(P!==target||!target.prop&&!planes[target.id])return;texOf(target).needsUpdate=true;target.livU.value=texOf(target);applyParts(target,d); }
    else { target.livU.value=target.livTexOrig;applyParts(target,null); }
    drawPreview(); if (big) drawBig(); syncUI();
  }
  function drawPreview() {
    const tpl = template(P, side);
    cx.clearRect(0, 0, W, HH);
    const tmp = drawPreview.tmp || (drawPreview.tmp = Object.assign(document.createElement('canvas'), { width: W, height: HH })); const t = tmp.getContext('2d');
    t.globalCompositeOperation = 'source-over'; t.clearRect(0, 0, W, HH);
    const src = designs[P.id] ? P.livCanvas : (P.modelId === 'Kandu' ? null : P.livBaseImg || null);
    t.fillStyle = '#ffffff'; t.fillRect(0, 0, W, HH);
    if (src) t.drawImage(src, 0, side * HH, W, HH, 0, 0, W, HH);
    t.globalCompositeOperation = 'destination-in'; t.drawImage(tpl, 0, 0);
    const ol = drawPreview.ol || (drawPreview.ol = Object.assign(document.createElement('canvas'), { width: W, height: HH })); const o = ol.getContext('2d');
    o.clearRect(0, 0, W, HH); for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) o.drawImage(tpl, dx, dy);
    o.globalCompositeOperation = 'source-in'; o.fillStyle = '#05121c'; o.fillRect(0, 0, W, HH); o.globalCompositeOperation = 'source-over';
    drawPreview.skin = tmp; drawPreview.outline = ol;
    drawContext(cx, side); cx.drawImage(ol, 0, 0); cx.drawImage(tmp, 0, 0);
  }
  // ---- the big editor
  function sizeBig() {
    const r = $('eStage').getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    eCan.width = Math.round(r.width * dpr); eCan.height = Math.round(r.height * dpr); ex.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function fitBig() {
    const r = $('eStage').getBoundingClientRect(), g = P.livInfo;
    const k = contextParts(P, side); const top = k ? Math.min(0, k.y0) : 0, bot = k ? Math.max(HH, k.y0 + k.cv.height) : HH;
    ev.s = Math.min(r.width * 0.98 / W, r.height * 0.94 / (bot - top));
    ev.ox = (r.width - W * ev.s) / 2; ev.oy = r.height / 2 - (top + bot) / 2 * ev.s;
  }
  function drawBig() {
    const r = $('eStage').getBoundingClientRect();
    ex.clearRect(0, 0, r.width, r.height);
    ex.save(); ex.translate(ev.ox, ev.oy); ex.scale(ev.s, ev.s); ex.imageSmoothingQuality = 'high';
    ex.fillStyle = '#22303a'; ex.fillRect(0, 0, W, HH);
    ex.fillStyle = 'rgba(255,255,255,0.04)'; ex.fillRect(0, 0, W, HH);
    drawContext(ex, side);
    const d = designs[P.id];
    if (d) { ex.save(); ex.globalAlpha = 0.35; ex.translate(0, -side * HH); for (const it of itemsOf(d)) drawItemNow(ex, it, side); ex.restore(); }
    if (drawPreview.outline) { ex.drawImage(drawPreview.outline, 0, 0); ex.drawImage(drawPreview.skin, 0, 0); }
    drawContext(ex, side, 'outline', ['wings', 'engines', 'dark']); drawContext(ex, side, 1, ['hstab']);
    { const g = P.livInfo, X0 = u => (side ? 1 - u : u) * W, fs = 15 / ev.s;   // where things are
      ex.save(); ex.font = `700 ${fs}px "Barlow Condensed", sans-serif`; ex.fillStyle = 'rgba(255,255,255,0.75)'; ex.textAlign = 'center'; ex.textBaseline = 'bottom';
      ex.fillText('TAIL FIN \u2193', X0(g.finU + (1 - g.finU) * 0.55), Math.min(-4 / ev.s, Math.max(0, g.finTop) * HH - 6 / ev.s) + (k0 => k0)(0));
      ex.fillText((side ? '' : '\u2190 ') + 'NOSE' + (side ? ' \u2192' : ''), X0(0.04), g.ftop * HH - 8 / ev.s); ex.restore(); }
    if (sel && d && itemsOf(d).includes(sel) && (sel.side === undefined || sel.side === side)) {
      const b = boxOf(sel); ex.save(); ex.translate(b.cx, b.cy); if (sel.rot) ex.rotate(sel.rot * (side ? -1 : 1));
      ex.lineWidth = 2 / ev.s; ex.strokeStyle = '#ffd23f'; ex.setLineDash([6 / ev.s, 4 / ev.s]); ex.strokeRect(-b.w / 2 - 4 / ev.s, -b.h / 2 - 4 / ev.s, b.w + 8 / ev.s, b.h + 8 / ev.s);
      ex.setLineDash([]); ex.fillStyle = '#ffd23f'; const hs = 14 / ev.s; ex.beginPath(); ex.arc(b.w / 2 + 4 / ev.s, b.h / 2 + 4 / ev.s, hs, 0, 7); ex.fill();
      ex.fillStyle = '#16232d'; ex.font = `${Math.round(16 / ev.s)}px sans-serif`; ex.textAlign = 'center'; ex.textBaseline = 'middle'; ex.fillText('⤢', b.w / 2 + 4 / ev.s, b.h / 2 + 4 / ev.s);
      ex.restore();
    }
    ex.restore();
  }
  const imgDims = new Map();
  function drawItemNow(c, it, h) {   // the editor's quick copy (pictures already loaded)
    if (it.side !== undefined && it.side !== h) return; const im = it.type === 'img' ? imgDims.get(it.src) : null; if (it.type === 'img' && !im) return;
    const b = itemBox(c, it, h, im); c.save(); c.translate(b.cx, b.cy); if (it.rot) c.rotate(it.rot * (h ? -1 : 1));
    if (it.type === 'text') { c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = FONTS[it.font || 'bold'].replace('#', Math.round(it.size * HH)); c.fillStyle = it.color || '#111'; c.fillText(it.text, 0, 0); }
    else c.drawImage(im, -b.w / 2, -b.h / 2, b.w, b.h);
    c.restore();
  }
  function boxOf(it) {   // item box on the current side, in half-texture pixels
    const im = it.type === 'img' ? imgDims.get(it.src) : null;
    if (it.type === 'img' && !im) loadImg(it.src).then(i => { if (i) { imgDims.set(it.src, i); refresh(); } });
    const b = itemBox(cx, it, side, im); b.cy -= side * HH; return b;
  }
  function hitItem(tx, ty) {
    const d = designs[P.id]; if (!d) return null; const list = itemsOf(d);
    for (let i = list.length - 1; i >= 0; i--) {
      const it = list[i]; if (it.side !== undefined && it.side !== side) continue;
      const b = boxOf(it); const pad = 10 / ev.s;
      if (Math.abs(tx - b.cx) < b.w / 2 + pad && Math.abs(ty - b.cy) < b.h / 2 + pad) return it;
    }
    return null;
  }
  function onHandle(it, tx, ty) { const b = boxOf(it); return Math.hypot(tx - (b.cx + b.w / 2), ty - (b.cy + b.h / 2)) < 26 / ev.s; }
  async function openBig() {
    big = true; $('pfull').hidden = false; await new Promise(r => requestAnimationFrame(r)); sizeBig(); fitBig(); syncUI(); drawBig();
    $('eHint').textContent = 'Two fingers: zoom and slide the picture'; setTimeout(() => $('eHint').textContent = '', 3500);
  }
  function closeBig() { big = false; $('pfull').hidden = true; sel = null; syncUI(); }
  addEventListener('resize', () => { if (big) { sizeBig(); drawBig(); } });

  let tab = 'plane', part = 'body';
  function syncTabs() {   // which page is open, which part gets the colour
    const d = cur(); if ($('pc_' + part).closest('.part').hidden) part = 'body';
    root.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === tab)); root.querySelectorAll('[data-pane]').forEach(e => e.hidden = e.dataset.pane !== tab);
    root.querySelectorAll('[data-pal]').forEach(e => e.classList.toggle('on', e.dataset.pal === part));
    root.querySelectorAll('[data-part]').forEach(b => { const k = b.dataset.part, c = d[k] || (k === 'body' ? '#ffffff' : ''); b.hidden = $('pc_' + k).closest('.part').hidden; b.setAttribute('aria-pressed', k === part); b.firstElementChild.style.background = c; });
    $('pWho').textContent = fleetLabel(P.spec);
  }
  $('pTabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; syncTabs(); } };
  $('pPartTabs').onclick = e => { const b = e.target.closest('[data-part]'); if (b) { part = b.dataset.part; syncTabs(); } };
  function syncUI() {
    const d = cur();
    $('pFleetStatus').textContent=Object.values(planes).filter(p=>p.spec.owned).length+' / '+(ctx.fleetLimit||0)+' extra planes · parked at '+P.spec.stand;
    $('pDuplicateAircraft').hidden=!!P.prop;for(const k of ['tail','hstab','wings','engines']){const e=$('pc_'+k)?.closest('.part');if(e)e.hidden=!!P.prop;}$('pReset').textContent=P.modelId==='Kandu'?'Back to Kandu paint':'Back to Lyzal Air paint';
    $('pRemoveAircraft').hidden=!P.spec.owned;
    $('pAiOptions').hidden=$('pAiNote').hidden=!aiTrafficAllowed(P.modelId||P.spec.model||P.id);
    root.querySelectorAll('#pPlanes button').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === P.id));
    root.querySelectorAll('[data-side]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.side === side));
    root.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tool === tool));
    root.querySelectorAll('[data-font]').forEach(b => b.setAttribute('aria-pressed', (d.titleFont || 'script') === b.dataset.font));
    root.querySelectorAll('[data-p]').forEach(b => b.setAttribute('aria-pressed', designs[P.id] ? d.preset === b.dataset.p && !d.custom : !own() && b.dataset.p === 'lyzal'));
    $('pBoth').setAttribute('aria-pressed', both); $('pSpin').setAttribute('aria-pressed', spin);
    for (const [k] of PARTS) markSw('pc_' + k, d[k] || (k === 'body' ? '#ffffff' : null));
    root.querySelectorAll('[data-off]').forEach(b => b.setAttribute('aria-pressed', !d[b.dataset.off]));
    markSw('pBrush', brushCol); markSw('pTitleCol', d.titleColor || '#c8174f');
    if (document.activeElement !== $('pTitle')) $('pTitle').value = d.title || '';
    if (document.activeElement !== $('pReg')) $('pReg').value = d.reg ?? (d.preset === 'lyzal' ? '' : REG[P.id] || '');
    $('pReg').placeholder = REG[P.id] || '';
    $('pFullA').value = Math.round((d.fullAlpha ?? 1) * 100);
    syncTabs();
    const hasSel = !!sel && (tool === 'move' || true) && designs[P.id] && itemsOf(designs[P.id]).includes(sel);
    if (!hasSel) sel = null;
    $('eItemRow').hidden = !sel; $('eTextRow').hidden = !(sel && sel.type === 'text'); $('eBrushRow').hidden = !!sel || !(tool === 'brush' || tool === 'erase');
    if (sel) {
      const v = sel.type === 'text' ? sel.size : sel.w, lo = sel.type === 'text' ? 0.03 : 0.02, hi = sel.type === 'text' ? 0.9 : 1.0;
      if (document.activeElement !== $('eSize')) $('eSize').value = Math.round(Math.log(v / lo) / Math.log(hi / lo) * 1000);
      if (document.activeElement !== $('eRot')) $('eRot').value = Math.round((sel.rot || 0) * 180 / Math.PI);
      $('eEditText').hidden = sel.type !== 'text';
      $('eSides').textContent = sel.side === undefined ? 'Both sides' : 'Only this side';
      if (sel.type === 'text') { markSw('eTextCol', sel.color || '#111418'); $('eOutline').setAttribute('aria-pressed', !!sel.outline); }
    }
  }
  function markSw(id, col) { const el = $(id); el.querySelectorAll('b').forEach(b => b.classList.toggle('on', !!col && b.dataset.c.toLowerCase() === col.toLowerCase())); if (col) el.querySelector('input').value = col; }

  // swatch rows
  root.addEventListener('click', e => {
    const b = e.target.closest('.sw b'); if (!b) return; pick(b.closest('.sw').id, b.dataset.c);
  });
  root.addEventListener('input', e => { if (e.target.type === 'color') pick(e.target.closest('.sw').id, e.target.value); });
  let tCol = '#111418';
  function pick(id, col) {
    if (id === 'pBrush') { brushCol = col; if (tool !== 'brush') tool = 'brush'; sel = null; syncUI(); return; }
    if (id === 'tCol') { tCol = col; markSw('tCol', col); return; }
    if (id === 'eTextCol') { if (sel) { pushUndo(); edit(() => { sel.color = col; }); } return; }
    if (id === 'pTitleCol') return edit(d => { d.titleColor = col; d.custom = true; });
    const k = id.slice(3); edit(d => { d[k] = col; d.custom = true; });
  }
  root.querySelectorAll('[data-off]').forEach(b => b.onclick = () => edit(d => { d[b.dataset.off] = null; d.custom = true; }));
  function aircraftButtons(){
    $('pPlanes').replaceChildren(...Object.values(planes).filter(p=>p.livU).concat(ctx.ensure?Object.keys(FLEET).filter(id=>!planes[id]).map(id=>({id,spec:FLEET[id]})):[]).concat(ctx.van?.()||[]).map(p=>{
      const b=document.createElement('button');b.dataset.id=p.id;b.textContent=fleetLabel(p.spec).replace('Airbus ','').replace(' floatplane','');return b;
    }));
  }
  $('pPlanes').onclick = async e => { const b = e.target.closest('[data-id]'); if (b&&!fleetBusy) { if (dirty) await save(); await select(planes[b.dataset.id] || await ctx.ensure?.(b.dataset.id)); } };
  async function addFleetAircraft(copy=false){
    if(fleetBusy||!ctx.spawnAircraft||!P||copy&&P.prop)return;
    fleetBusy=true;$('pFleetBusy').hidden=false;root.querySelector('.pp').inert=true;
    try{
      if(dirty)await save();
      const old=P,model=copy?(old.modelId||old.spec.model||old.id):$('pFleetModel').value;
      const design=copy&&designs[old.id]?JSON.parse(JSON.stringify(designs[old.id])):null;
      const created=await ctx.spawnAircraft(model);
      if(copy){
        // A null design is the source's original aircraft texture, not the
        // plain-paint default of a newly created fleet entry.
        designs[created.id]=design||PRESETS.lyzal();
        await DB.set('d_'+created.id,designs[created.id]);await apply(created,designs[created.id]);
      }else await restorePlane(created);
      await select(created);toast(fleetLabel(created.spec)+(created.spec.fixedFloat?' tied up in the seaplane lagoon':' parked at '+created.spec.stand),2400);
    }catch(e){toast(e.message||'Could not add aircraft',3200);}
    finally{fleetBusy=false;$('pFleetBusy').hidden=true;root.querySelector('.pp').inert=false;}
  }
  $('pAddAircraft').onclick=()=>addFleetAircraft(false);
  $('pDuplicateAircraft').onclick=()=>addFleetAircraft(true);
  $('pRemoveAircraft').onclick=async()=>{
    if(fleetBusy||!P?.spec.owned||!ctx.removeAircraft)return;
    if(!confirm('Remove '+fleetLabel(P.spec)+' and its saved livery?'))return;
    fleetBusy=true;
    try{
      if(dirty)await save();const old=P;ctx.removeAircraft(old);
      delete designs[old.id];await DB.del('d_'+old.id);
      await select(planes[old.modelId]||await ctx.ensure?.(old.modelId)||Object.values(planes).find(p=>p.livU));
      toast('Aircraft removed; parking stand released',2200);
    }catch(e){toast(e.message,2600);}finally{fleetBusy=false;}
  };
  const landmarks = p => { p.livInfo.fin ??= finShape(template(p, 0), p.livInfo); return marksOf(p.livInfo); };
  // ---- my designs: kept with the plane they were made on, laid out again for each plane they are put on
  const MAX_KEPT = 24; let kept = null, keptOpen = null, copyFrom = null;
  const keptList = async () => kept ??= await DB.get('lib') || [];
  function basePicture(p) { const im = p.livBaseImg; if (!im) return null; const c = document.createElement('canvas'); c.width = W; c.height = 2 * HH; c.getContext('2d').drawImage(im, 0, 0, W, 2 * HH); return c.toDataURL('image/png'); }
  async function currentDesign() {   // what is on the plane now, with all that is needed to put it on another
    if (dirty) await save(); const d = JSON.parse(JSON.stringify(designs[P.id] || first())); delete d.reg; if (d.preset === 'lyzal' && !d.base) d.baseSrc = basePicture(P); if (d.base) { d.baseSrc = d.base; delete d.base; }
    return { d, from: landmarks(P), id: P.id };
  }
  async function oldReg(id) { const d = id in designs ? designs[id] : await DB.get('d_' + id); return d?.reg; }
  async function putOn(id, src) {
    const p = planes[id] || (id === 'CrewVan' ? ctx.van?.() : null), reg = await oldReg(id); let d = JSON.parse(JSON.stringify(src.d)); if (reg) d.reg = reg; else delete d.reg;
    if (!p) { d.fit = src.from; await DB.set('d_' + id, d); return; }   // not loaded now: laid out when it comes
    d = await fitted(p, d, src.from); designs[p.id] = d; if (d) await DB.set('d_' + p.id, d); else await DB.del('d_' + p.id); await apply(p, d);
  }
  async function fitted(p, d, from) {
    await p.paintReady?.().catch(() => {}); d = await fitDesign(d, from, landmarks(p), { loadImg, base: !!p.livBaseImg, reg: REG[p.id] || '' });
    return d.preset === 'lyzal' && !d.custom && !d.paint && !d.items?.length && !d.extracted && !d.fullImg && !d.tailImg && !d.reg && !p.spec.livery && !p.spec.owned && !p.prop && p.modelId !== 'Kandu' ? null : d;
  }
  async function putOnAll(ids, src) {
    if (fleetBusy) return; fleetBusy = true; const here = ids.includes(P.id); let n = 0;
    try { for (const id of ids) { await putOn(id, src); n++; await new Promise(r => setTimeout(r, 0)); } toast(n === 1 ? 'The design is on the plane' : 'The design is on ' + n + ' planes', 2200); }
    catch (e) { console.warn('Copy design', e); toast('The design could not be copied', 2200); } finally { fleetBusy = false; if (here) await select(P); syncUI(); }
  }
  async function showKept() {
    const l = await keptList(); $('pMine').replaceChildren(...l.map(k => { const b = document.createElement('button'), i = document.createElement('img'); b.dataset.kept = k.id; i.src = k.pic; i.alt = ''; b.append(i, k.name); return b; }));
    $('pMineNote').textContent = l.length ? 'Tap one to use it on any plane.' : 'Save a design here to use it on any plane later.'; $('pKeep').disabled = l.length >= MAX_KEPT;
  }
  function keepDialog(k) {   // k: a kept design, or nothing to keep a new one
    keptOpen = k || null; $('kHead').textContent = k ? 'My design' : 'Save this design'; $('kUse').hidden = $('kDel').hidden = !k; $('kName').value = k ? k.name : designs[P.id]?.title || 'Design ' + ((kept?.length || 0) + 1);
    const c = $('kPic'), x = c.getContext('2d'); x.clearRect(0, 0, W, HH); if (k) loadImg(k.pic).then(i => i && x.drawImage(i, 0, 0, W, HH)); else x.drawImage(can, 0, 0); $('pKeepDlg').hidden = false;
  }
  $('pKeep').onclick = async () => { await keptList(); keepDialog(); };
  $('pMine').onclick = e => { const b = e.target.closest('[data-kept]'); if (b) keepDialog(kept.find(k => k.id === b.dataset.kept)); };
  $('kCancel').onclick = () => { $('pKeepDlg').hidden = true; };
  $('kName').addEventListener('keydown', e => { if (e.key === 'Enter') $('kOk').click(); });
  $('kOk').onclick = async () => {
    const name = $('kName').value.trim() || 'My design'; $('pKeepDlg').hidden = true; await keptList();
    if (keptOpen) keptOpen.name = name;
    else { const c = document.createElement('canvas'); c.width = 384; c.height = 96; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(can, 0, 0, 384, 96); const id = 'k' + Date.now().toString(36), src = await currentDesign(); await DB.set('lib_' + id, src); kept.unshift({ id, name, pic: c.toDataURL('image/png') }); c.width = 0; }
    await DB.set('lib', kept); await showKept(); toast('Saved in My designs', 1500);
  };
  $('kDel').onclick = async () => { if (!keptOpen || !confirm('Delete the design "' + keptOpen.name + '"? Planes that have it keep it.')) return; $('pKeepDlg').hidden = true; await DB.del('lib_' + keptOpen.id); kept.splice(kept.indexOf(keptOpen), 1); await DB.set('lib', kept); await showKept(); };
  $('kHere').onclick = async () => { const src = await DB.get('lib_' + keptOpen.id); $('pKeepDlg').hidden = true; if (src) await putOnAll([P.id], src); };
  $('kOthers').onclick = async () => { const src = await DB.get('lib_' + keptOpen.id); $('pKeepDlg').hidden = true; if (src) await copyDialog(src, keptOpen.name); };
  $('pCopy').onclick = async () => copyDialog(await currentDesign(), '');
  async function copyDialog(src, name) {
    copyFrom = src; const l = Object.values(planes).filter(p => p.livU).concat(Object.keys(FLEET).filter(id => !planes[id]).map(id => ({ id, spec: FLEET[id] }))).concat(ctx.van?.() || []).filter(p => p.id !== P.id), has = await Promise.all(l.map(async p => p.id in designs ? designs[p.id]?.custom || designs[p.id]?.items?.length || designs[p.id]?.paint : (await DB.get('d_' + p.id))?.preset));
    const order = [...Object.keys(FLEET)], rank = p => { const i = order.indexOf(p.id); return i < 0 ? 99 : i; }; const all = l.map((p, i) => [p, has[i]]).sort((a, b) => rank(a[0]) - rank(b[0]));
    $('cList').replaceChildren(...all.map(([p, own]) => { const b = document.createElement('button'), i = document.createElement('span'), t = document.createElement('b'); b.dataset.id = p.id; b.setAttribute('aria-pressed', 'false'); i.className = 'plane-thumb'; i.style.cssText = ctx.thumb?.(p.modelId || p.spec.model || p.id) || 'background-image:none'; t.textContent = fleetLabel(p.spec).replace('Airbus ', ''); b.append(i, t); if (own) { const s = document.createElement('small'); s.textContent = 'Has a design'; b.append(s); } return b; }));
    $('cHead').textContent = name ? 'Put "' + name + '" on' : 'Copy to other planes'; syncCopy(); $('pCopyDlg').hidden = false;
  }
  const chosenCopies = () => [...$('cList').querySelectorAll('[aria-pressed=true]')].map(b => b.dataset.id);
  function syncCopy() { const n = chosenCopies().length; $('cOk').disabled = !n; $('cOk').textContent = n ? 'Copy to ' + n : 'Copy'; $('cAll').textContent = n === $('cList').children.length ? 'Choose none' : 'Choose all'; }
  $('cList').onclick = e => { const b = e.target.closest('[data-id]'); if (!b) return; b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); syncCopy(); };
  $('cAll').onclick = () => { const on = chosenCopies().length !== $('cList').children.length; for (const b of $('cList').children) b.setAttribute('aria-pressed', String(on)); syncCopy(); };
  $('cCancel').onclick = () => { $('pCopyDlg').hidden = true; copyFrom = null; };
  $('cOk').onclick = async () => { const ids = chosenCopies(), src = copyFrom; $('pCopyDlg').hidden = true; copyFrom = null; if (ids.length && src) await putOnAll(ids, src); };
  $('pPresets').onclick = e => { const b = e.target.closest('[data-p]'); if (!b) return;
    pushUndo(); pl.clearRect(0, 0, W, 2 * HH); sel = null;
    if (b.dataset.p === 'lyzal' && !P.spec.livery && !own()) { designs[P.id] = null; dirty = true; refresh(); scheduleSave(); return; }
    designs[P.id] = PRESETS[b.dataset.p](); dirty = true; refresh(); scheduleSave(); };
  root.querySelectorAll('[data-side]').forEach(b => b.onclick = () => { side = +b.dataset.side; sel = null; refresh(); });
  root.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => { tool = b.dataset.tool; if (tool !== 'move') sel = null; syncUI(); drawBig();
    if (tool === 'move') { $('eHint').textContent = 'Tap words or a picture, drag to move, drag the yellow dot to resize'; setTimeout(() => $('eHint').textContent = '', 3500); } });
  root.querySelectorAll('[data-font]').forEach(b => b.onclick = () => edit(d => { d.titleFont = b.dataset.font; d.custom = true; }));
  $('pBoth').onclick = () => { both = !both; syncUI(); };
  $('pSize').oninput = e => brushSize = +e.target.value;
  $('pTitle').oninput = e => edit(d => { d.title = e.target.value; d.custom = true; });
  $('pReg').oninput = e => edit(d => { d.reg = e.target.value.toUpperCase(); d.custom = true; });
  $('pFullA').oninput = e => edit(d => { d.fullAlpha = e.target.value / 100; });
  $('pUndo').onclick = () => { const s = undo.pop(); if (!s) return; pl.putImageData(s.paint, 0, 0); const d = ensure(); d.items = JSON.parse(s.items);d.extracted=s.extracted; sel = null; edit(() => {}); };
  $('pClear').onclick = () => { pushUndo(); pl.clearRect(0, 0, W, 2 * HH); edit(() => {}); };
  $('pReset').onclick = () => { pushUndo(); pl.clearRect(0, 0, W, 2 * HH); sel = null; designs[P.id] = P.spec.livery ? PRESETS[P.spec.livery]() : null; dirty = true; refresh(); scheduleSave(); };
  $('pOpenBig').onclick = () => openBig();
  $('eDone').onclick = () => closeBig();
  $('xFull').onclick = () => edit(d => { d.fullImg = null; });
  $('pSpin').onclick = () => { spin = !spin; syncUI(); };
  $('pIn').onclick = () => { view.dist = Math.max(P.spec.span * 0.35, view.dist * 0.85); };
  $('pOut').onclick = () => { view.dist = Math.min(P.spec.span * 3, view.dist * 1.18); };
  $('pDone').onclick = () => {if(!fleetBusy)close();};
  const zoomAt = (k, sx, sy) => { const r = $('eStage').getBoundingClientRect(); sx ??= r.width / 2; sy ??= r.height / 2;
    const ns = Math.max(r.width * 0.5 / W, Math.min(12, ev.s * k)); ev.ox = sx - (sx - ev.ox) * ns / ev.s; ev.oy = sy - (sy - ev.oy) * ns / ev.s; ev.s = ns; drawBig(); };
  $('eIn').onclick = () => zoomAt(1.4); $('eOut').onclick = () => zoomAt(1 / 1.4); $('eFit').onclick = () => { fitBig(); drawBig(); };

  // ---- items: size, turn, sides, order, delete
  $('eSize').oninput = e => { if (!sel) return; const t = e.target.value / 1000;
    const lo = sel.type === 'text' ? 0.03 : 0.02, hi = sel.type === 'text' ? 0.9 : 1.0, v = lo * Math.pow(hi / lo, t);
    if (sel.type === 'text') sel.size = v; else sel.w = v; edit(() => {}); };
  $('eSize').onpointerdown = () => pushUndo();
  $('eRot').oninput = e => { if (!sel) return; sel.rot = e.target.value * Math.PI / 180; edit(() => {}); };
  $('eRot').onpointerdown = () => pushUndo();
  $('eSides').onclick = () => { if (!sel) return; pushUndo(); edit(() => { sel.side = sel.side === undefined ? side : undefined; }); };
  $('eFront').onclick = () => { if (!sel) return; pushUndo(); edit(d => { const l = itemsOf(d); l.splice(l.indexOf(sel), 1); l.push(sel); }); };
  $('eDel').onclick = () => { if (!sel) return; pushUndo(); edit(d => { const l = itemsOf(d); l.splice(l.indexOf(sel), 1); }); sel = null; };
  $('eOutline').onclick = () => { if (!sel) return; pushUndo(); edit(() => { sel.outline = sel.outline ? null : (sel.color === '#ffffff' ? '#111418' : '#ffffff'); }); };

  // ---- words dialog
  let textFor = null, textAt = null, tFont = 'bold';
  function openText(item, at) {
    textFor = item; textAt = at; $('tIn').value = item ? item.text : ''; tFont = item ? item.font || 'bold' : tFont; tCol = item ? item.color || '#111418' : tCol;
    root.querySelectorAll('[data-tf]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tf === tFont)); markSw('tCol', tCol);
    $('pTextDlg').hidden = false; setTimeout(() => $('tIn').focus(), 50);
  }
  root.querySelectorAll('[data-tf]').forEach(b => b.onclick = () => { tFont = b.dataset.tf; root.querySelectorAll('[data-tf]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
  $('tCancel').onclick = () => $('pTextDlg').hidden = true;
  $('tOk').onclick = () => {
    const txt = $('tIn').value.trim(); $('pTextDlg').hidden = true; if (!txt) return; pushUndo();
    if (textFor) edit(() => { textFor.text = txt; textFor.font = tFont; textFor.color = tCol; });
    else { const it = { type: 'text', text: txt, font: tFont, color: tCol, size: 0.14, u: textAt.u, v: textAt.v, side: both ? undefined : side };
      edit(d => { itemsOf(d).push(it); d.custom = true; }); sel = it; tool = 'move'; }
  };
  $('tIn').addEventListener('keydown', e => { if (e.key === 'Enter') $('tOk').click(); });
  $('eAddText').onclick = () => { const c = viewCentre(); openText(null, c); };
  $('eEditText').onclick = () => { if (sel && sel.type === 'text') openText(sel); };
  function viewCentre() { const r = $('eStage').getBoundingClientRect(); const tx = (r.width / 2 - ev.ox) / ev.s, ty = (r.height / 2 - ev.oy) / ev.s, g = P.livInfo, fh = g.fbot - g.ftop;
    return { u: Math.min(0.9, Math.max(0.08, side ? 1 - tx / W : tx / W)), v: Math.min(g.fbot - 0.2 * fh, Math.max(g.ftop + 0.25 * fh, ty / HH)) }; }

  // ---- picture dialog (optional background removal)
  let picImg = null, picOut = null, picBg = false, extracting=false;
  let picRegions=[],picDrag=null,picMarking=false,picAnalysis=null;
  function setPicMarking(on){
    picMarking=on;picDrag=null;$('picMark').setAttribute('aria-pressed',on);
    $('picMarkHint').hidden=!on;$('pPicCan').classList.toggle('marking',on);drawPicPhoto();
  }
  const picOptions=()=>({templates:[template(P,0),template(P,1)],regions:picRegions});
  function drawPicPhoto(){
    if(!picOut)return;
    const pc=$('pPicCan');pc.width=picOut.width;pc.height=picOut.height;
    const x=pc.getContext('2d');x.drawImage(picOut,0,0);
    x.strokeStyle='#16c9ef';x.lineWidth=Math.max(1,pc.width/350);
    for(const r of [...picRegions,...(picDrag?[picDrag.box]:[])])x.strokeRect(r.l,r.t,r.r-r.l,r.b-r.t);
  }
  function renderAlignment(){
    if(!extracting||!picOut)return;
    try{
      const result=photoLayers(picOut,P.livInfo,$('picNose').value,$('picSides').value==='both',{...picOptions(),previewOnly:true});
      picAnalysis=result.analysis;
      const state=result.tailAligned?(result.logoAligned?'Tail logo fitted separately.':'Tail fitted to the model outline.'):'Tail not detected. Try a cleaner side photo.';
      const confidence=picAnalysis.confident?'':' Low-confidence outline; check nose direction and background removal.';
      $('picExtractHint').textContent=state+(result.lettering.length?' '+result.lettering.length+' lettering / graphic regions corrected.':' No distinct body lettering found; mark missed words if needed.')+confidence+' Check both previews before applying.';
      for(let h=0;h<2;h++){
        const cv=result.previews[h],p=$('picPreview'+h);$('picSide'+h).hidden=!cv;
        if(cv){p.width=cv.width;p.height=cv.height;const x=p.getContext('2d');x.drawImage(cv,0,0);x.globalCompositeOperation='destination-in';x.drawImage(template(P,h),0,0);x.globalCompositeOperation='source-over';}
      }
    }catch(e){
      picAnalysis=null;$('picExtractHint').textContent=e.message;
      for(let h=0;h<2;h++)$('picSide'+h).hidden=true;
    }
  }
  async function openPic(url,auto=false) {
    picImg = await loadImg(url); if (!picImg) return toast('That picture would not open', 1500);
    extracting=auto;picBg=auto;picRegions=[];picDrag=null;picAnalysis=null;setPicMarking(false);$('picExtractOptions').hidden=!auto;$('picNose').value='auto';$('picSides').value='both';
    $('picBg').setAttribute('aria-pressed',picBg);$('picTolRow').hidden=!picBg;renderPic();$('pPicDlg').hidden=false;
  }
  function renderPic() {
    picOut = picBg ? removeBackground(picImg, +$('picTol').value) : (() => { const k = Math.min(1, 768 / Math.max(picImg.width, picImg.height)); const c = document.createElement('canvas');
      c.width = Math.round(picImg.width * k); c.height = Math.round(picImg.height * k); c.getContext('2d').drawImage(picImg, 0, 0, c.width, c.height); return c; })();
    drawPicPhoto();renderAlignment();
  }
  $('picNose').onchange=renderAlignment;$('picSides').onchange=renderAlignment;
  $('picMark').onclick=()=>setPicMarking(!picMarking);
  $('picClearMarks').onclick=()=>{picRegions=[];drawPicPhoto();renderAlignment();};
  const photoPoint=e=>{const c=$('pPicCan'),r=c.getBoundingClientRect();return {x:Math.max(0,Math.min(c.width,(e.clientX-r.left)*c.width/r.width)),y:Math.max(0,Math.min(c.height,(e.clientY-r.top)*c.height/r.height))};};
  $('pPicCan').onpointerdown=e=>{
    if(!picMarking||!picAnalysis||picDrag)return;
    e.preventDefault();const p=photoPoint(e);picDrag={id:e.pointerId,start:p,box:{l:p.x,r:p.x,t:p.y,b:p.y}};$('pPicCan').setPointerCapture(e.pointerId);
  };
  $('pPicCan').onpointermove=e=>{
    if(!picDrag||picDrag.id!==e.pointerId)return;const p=photoPoint(e),a=picDrag.start;
    picDrag.box={l:Math.floor(Math.min(p.x,a.x)),r:Math.ceil(Math.max(p.x,a.x)),t:Math.floor(Math.min(p.y,a.y)),b:Math.ceil(Math.max(p.y,a.y))};drawPicPhoto();
  };
  $('pPicCan').onpointerup=e=>{
    if(!picDrag||picDrag.id!==e.pointerId)return;
    const a=picDrag.box;picDrag=null;if(a.r-a.l>3&&a.b-a.t>3)picRegions.push(a);setPicMarking(false);renderAlignment();
  };
  $('pPicCan').onpointercancel=()=>{picDrag=null;drawPicPhoto();};
  $('picBg').onclick = () => { picBg = !picBg; $('picBg').setAttribute('aria-pressed', picBg); $('picTolRow').hidden = !picBg; renderPic(); };
  let tolT = 0; $('picTol').oninput = () => { clearTimeout(tolT); tolT = setTimeout(renderPic, 120); };
  $('picCancel').onclick = () => $('pPicDlg').hidden = true;
  root.querySelectorAll('[data-as]').forEach(b => b.onclick = () => {
    if(b.dataset.as==='extract'){
      try{
        const result=photoLayers(picOut,P.livInfo,$('picNose').value,$('picSides').value==='both',picOptions());
        pushUndo();edit(d=>{d.extracted={...d.extracted,...result.layers};d.custom=true;});
        $('pPicDlg').hidden=true;toast(result.tailAligned?'Photo livery aligned. Refine it in the editor if needed.':'Body imported; tail not detected. Try a clearer side-on photo.',2400);
      }catch(e){toast(e.message,2600);}return;
    }
    const url = picOut.toDataURL('image/png'); $('pPicDlg').hidden = true; pushUndo();
    if (b.dataset.as === 'full') return edit(d => { d.fullImg = url; d.custom = true; });
    const g = P.livInfo, aspect = picOut.height / picOut.width;
    let it;
    if (b.dataset.as === 'tail') {
      const fh = (g.ftop - Math.max(0, g.finTop)) * 0.75, fw = (1 - g.finU) * 0.6;
      const w = Math.min(fw, fh * HH / aspect / W);
      it = { type: 'img', src: url, u: g.finU + (1 - g.finU) * 0.55, v: Math.max(0, g.finTop) + (g.ftop - Math.max(0, g.finTop)) * 0.5, w, side: undefined };
    } else { const c = big ? viewCentre() : { u: 0.4, v: g.ftop + 0.4 * (g.fbot - g.ftop) }; it = { type: 'img', src: url, u: c.u, v: c.v, w: Math.min(0.25, 0.3 * (g.fbot - g.ftop) * HH / aspect / W * 2), side: both ? undefined : side }; }
    edit(d => { itemsOf(d).push(it); d.custom = true; }); sel = it; tool = 'move';
    if (!big) openBig();
  });
  const upload = (inp, fn) => inp.onchange = async () => { const f = inp.files && inp.files[0]; inp.value = ''; if (!f) return; const url = await fileToDataURL(f, 1400); if (!url) return toast('That picture would not open', 1500); fn(url); };
  upload($('fPic'), url => openPic(url));
  upload($('fFull'), url => openPic(url));
  upload($('fExtract'), url => openPic(url,true));
  $('xExtract').onclick=()=>{pushUndo();edit(d=>{delete d.extracted;});};

  // ---- touching the big editor
  function pushUndo() { undo.push({ paint: pl.getImageData(0, 0, W, 2 * HH), items: JSON.stringify(designs[P.id] ? itemsOf(designs[P.id]) : []),extracted:designs[P.id]?.extracted }); if (undo.length > 20) undo.shift(); }
  function stroke(a, b) {
    const seg = (x0, y0, x1, y1) => { pl.beginPath(); pl.moveTo(x0, y0); pl.lineTo(x1, y1); pl.stroke(); };
    const one = (off, mirror) => { pl.save(); pl.lineCap = pl.lineJoin = 'round'; pl.lineWidth = brushSize; pl.strokeStyle = brushCol;
      pl.globalCompositeOperation = tool === 'erase' ? 'destination-out' : 'source-over'; pl.beginPath(); pl.rect(0, off, W, HH); pl.clip();
      if (mirror) seg(W - a[0], a[1] + off, W - b[0], b[1] + off); else seg(a[0], a[1] + off, b[0], b[1] + off); pl.restore(); };
    one(side * HH, false); if (both) one((1 - side) * HH, true);
  }
  const pts = new Map(); let gesture = null, act = null;
  const toTex = (x, y) => [(x - ev.ox) / ev.s, (y - ev.oy) / ev.s];
  const local = e => { const r = eCan.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  eCan.addEventListener('pointerdown', e => {
    e.preventDefault(); try { eCan.setPointerCapture(e.pointerId); } catch (_) {}
    pts.set(e.pointerId, local(e));
    if (pts.size === 2) {   // pinch: zoom and slide; undo a stroke that just started
      if (act && act.kind === 'draw' && act.snap) { pl.putImageData(act.snap.paint, 0, 0); undo.pop(); refresh(); }
      const [p1, p2] = [...pts.values()]; gesture = { d: Math.hypot(p1[0] - p2[0], p1[1] - p2[1]), m: [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2], s: ev.s, ox: ev.ox, oy: ev.oy }; act = null; return;
    }
    if (pts.size > 2) return;
    const [x, y] = local(e), [tx, ty] = toTex(x, y);
    ensure();
    if (tool === 'brush' || tool === 'erase') { pushUndo(); act = { kind: 'draw', last: [tx, ty], snap: undo[undo.length - 1] }; stroke([tx, ty], [tx + 0.01, ty]); refresh(); return; }
    if (tool === 'move') {
      if (sel && onHandle(sel, tx, ty)) { pushUndo(); const b = boxOf(sel); act = { kind: 'size', c: [b.cx, b.cy], d0: Math.hypot(tx - b.cx, ty - b.cy), v0: sel.type === 'text' ? sel.size : sel.w }; return; }
      const it = hitItem(tx, ty);
      if (it) { sel = it; pushUndo(); act = { kind: 'drag', it, du: (side ? 1 - tx / W : tx / W) - it.u, dv: ty / HH - it.v }; syncUI(); drawBig(); return; }
      sel = null; syncUI(); act = { kind: 'pan', x, y, ox: ev.ox, oy: ev.oy }; drawBig(); return;
    }
  });
  eCan.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, local(e));
    if (gesture && pts.size >= 2) {
      const [p1, p2] = [...pts.values()]; const d = Math.hypot(p1[0] - p2[0], p1[1] - p2[1]), m = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
      const r = $('eStage').getBoundingClientRect(); const ns = Math.max(r.width * 0.5 / W, Math.min(12, gesture.s * d / gesture.d));
      ev.ox = m[0] - (gesture.m[0] - gesture.ox) * ns / gesture.s; ev.oy = m[1] - (gesture.m[1] - gesture.oy) * ns / gesture.s; ev.s = ns; drawBig(); return;
    }
    if (!act) return; const [x, y] = local(e), [tx, ty] = toTex(x, y);
    if (act.kind === 'draw') { stroke(act.last, [tx, ty]); act.last = [tx, ty]; refresh(); }
    else if (act.kind === 'drag') { act.it.u = (side ? 1 - tx / W : tx / W) - act.du; act.it.v = ty / HH - act.dv; refresh(); }
    else if (act.kind === 'size') { const k = Math.max(0.1, Math.hypot(tx - act.c[0], ty - act.c[1]) / Math.max(1, act.d0));
      if (sel.type === 'text') sel.size = Math.min(1.2, Math.max(0.02, act.v0 * k)); else sel.w = Math.min(1.4, Math.max(0.01, act.v0 * k)); refresh(); }
    else if (act.kind === 'pan') { ev.ox = act.ox + x - act.x; ev.oy = act.oy + y - act.y; drawBig(); }
  });
  const up = e => {
    pts.delete(e.pointerId); if (pts.size < 2) gesture = null;
    if (act && act.kind !== 'pan') { const d = designs[P.id]; if (d) d.custom = true; dirty = true; scheduleSave(); }
    if (pts.size === 0) act = null;
  };
  eCan.addEventListener('pointerup', up); eCan.addEventListener('pointercancel', up);
  eCan.addEventListener('wheel', e => { e.preventDefault(); const [x, y] = local(e); zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, x, y); }, { passive: false });

  async function select(p) {
    if(!p?.livU)return;await p.paintReady?.().catch(()=>{});P = p;const model=p.modelId||p.spec.model||p.id;if((ctx.fleetModels||FLEET)[model])$('pFleetModel').value=model;aircraftButtons();undo.length = 0; sel = null; pl.clearRect(0, 0, W, 2 * HH);
    const d = designs[P.id]; const im = d && await loadImg(d.paint);if(P!==p)return; if (im) pl.drawImage(im, 0, 0, W, 2 * HH);
    view.dist = P.spec.span * (P.prop ? 1.35 : 1.6); view.pitch = 0.22; dirty = false; $('pSaved').textContent = '';
    await redraw();
  }

  // ---- camera: slow orbit round the plane, the picture shifted right of the panel
  function camera(cam, dt) {
    if (!P) return;
    if (spin) view.yaw += dt * 0.12;
    const c = P.root.position, el = Math.max(-0.05, Math.min(1.2, view.pitch)), r = view.dist;
    cam.position.set(c.x + Math.sin(view.yaw) * Math.cos(el) * r, c.y + P.spec.span * 0.04 + Math.sin(el) * r, c.z + Math.cos(view.yaw) * Math.cos(el) * r);
    cam.lookAt(c.x, c.y + P.spec.span * 0.04, c.z); cam.fov = 45; cam.near = 0.3;
    const w = innerWidth, h = innerHeight, pp = root.querySelector('.pp'), pw = pp.offsetWidth, low = pw > w * .8;   // on a phone the panel is at the bottom
    cam.setViewOffset(w, h, low ? 0 : -pw / 2, low ? pp.offsetHeight / 2 : 0, w, h); cam.updateProjectionMatrix();
  }
  async function openShop(id) {
    if (open) return; open = true; prevMode = view.mode; ctx.onOpen && ctx.onOpen();
    root.hidden = false; document.body.classList.add('painting'); view.mode = 'paint'; showKept().catch(() => {});
    await select(planes[id] || await ctx.ensure?.(id) || planes[Object.keys(planes)[0]]);
  }
  async function close() {
    if (!open) return; if (big) closeBig(); if (dirty) await save(); open = false; root.hidden = true; document.body.classList.remove('painting');
    for (const k of ['tmp', 'ol']) if (drawPreview[k]) { drawPreview[k].width = 0; drawPreview[k] = null; } eCan.width = 1; drawPreview.skin = drawPreview.outline = null; for (const p of [P, ...Object.values(planes)]) p.livTpl = null;
    ctx.camera.clearViewOffset(); ctx.camera.updateProjectionMatrix(); view.mode = prevMode; view.yaw = 0; view.pitch = prevMode === 'chase' ? 0.15 : 0;
    ctx.onClose && ctx.onClose();
  }
  // load every saved design (and the ready-made liveries) when the game starts
  const aiTextures=new Map(),aiDesigns=new Map();
  const typeOf=p=>p.spec.model||p.id;
  async function aiTexture(source){
    const type=typeOf(source);
    if(aiTextures.has(type))return aiTextures.get(type);
    const promise=(async()=>{
      const d=aiDesigns.has(type)?aiDesigns.get(type):await DB.get('ai_'+type);
      if(!d||!source.livInfo)return null;
      const canvas=document.createElement('canvas');canvas.width=W;canvas.height=HH*2;await compose(source,d,canvas);
      const t=new THREE.CanvasTexture(canvas);t.flipY=false;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=2;
      return t;
    })();aiTextures.set(type,promise);return promise;
  }
  async function setAIPaint(clear=false){
    const p=P;if(!p?.livInfo||!aiTrafficAllowed(typeOf(p)))return;const type=typeOf(p);
    if(dirty)await save();
    const d=clear?null:JSON.parse(JSON.stringify(designs[p.id]||PRESETS.lyzal()));
    if(d)await DB.set('ai_'+type,d);else await DB.del('ai_'+type);
    aiDesigns.set(type,d);const old=aiTextures.get(type);aiTextures.delete(type);
    await ctx.onAIPaint?.(type);
    if(old){const previous=await old;previous?.dispose();}
    toast(clear?'AI aircraft restored to default paint':'This livery is saved for AI '+p.spec.label+' flights',2400);
  }
  $('pAiApply').onclick=()=>setAIPaint(false).catch(e=>toast('Could not save AI paint',1800));
  $('pAiClear').onclick=()=>setAIPaint(true).catch(e=>toast('Could not reset AI paint',1800));
  async function restorePlane(p){
    let d=await DB.get('d_'+p.id);
    if(d?.fit){d=await fitted(p,d,d.fit);if(d)await DB.set('d_'+p.id,d);else await DB.del('d_'+p.id);}   // copied to it while it was away
    if(!d&&p.spec.visitor)d=await DB.get('ai_'+typeOf(p));
    if(!d&&p.spec.owned)d={...PRESETS.plain(),reg:'8Q-F'+String(p.spec.fleetSerial).padStart(2,'0')};
    if(!d&&p.spec.livery)d=PRESETS[p.spec.livery]();
    designs[p.id]=d||null;if(d)await apply(p,d);
  }
  async function restoreAll(){for(const p of Object.values(planes))await restorePlane(p);await restoreVan();}
  async function restoreVan(){const p=ctx.van?.();if(p&&await DB.get('d_'+p.id))await restorePlane(p);}
  return { open: openShop, close, camera, restoreAll, restorePlane, restoreVan, aiTexture, get isOpen() { return open; }, get plane() { return P; }, designs, openBig, openText, openPic, get sel() { return sel; }, ev };
}
