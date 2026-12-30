// A design made for one plane, laid out again for another: every plane has its nose, windows and tail fin elsewhere in the side picture.
const W = 1024, HH = 256;
export const landmarks = g => ({ ftop: g.ftop, fbot: g.fbot, finU: g.finU, finTop: g.finTop, low: g.low || 0, fin: g.fin || null });
/** Front and back edge of the fin at nine heights, tip first, read from the plane's outline (left side, W x HH). */
export function finShape(outline, g) {
  if (g.finU >= .99) return null; const x = outline.getContext('2d'), out = [];
  for (let i = 0; i < 9; i++) { const y = Math.max(0, Math.min(HH - 1, Math.round((g.finTop + (g.ftop - g.finTop) * (.06 + .88 * i / 8)) * HH))), a = x.getImageData(0, y, W, 1).data; let p = -1, q = -1; for (let k = Math.floor(g.finU * W) - 4; k < W; k++) if (a[k * 4 + 3] > 100) { if (p < 0) p = k; q = k; } out.push(p < 0 ? null : [p / W, q / W]); }
  return out.every(Boolean) ? out : null;
}
const edges = (g, v) => { const t = Math.max(0, Math.min(8, ((v - g.finTop) / (g.ftop - g.finTop) - .06) / .88 * 8)), i = Math.min(7, Math.floor(t)), f = t - i; return [0, 1].map(k => g.fin[i][k] + (g.fin[i + 1][k] - g.fin[i][k]) * f); };
// the places that have to meet: nose, front of the fin and end of the tail; tip of the fin, top and bottom of the body
function marks(a, b) {
  const fin = a.finU < .99 && b.finU < .99;
  const u = fin ? [[0, 0], [a.finU, b.finU], [1, 1]] : [[0, 0], [1, 1]];
  const v = [[0, 0]]; for (const [p, q] of [[a.finTop, b.finTop], [a.ftop, b.ftop], [a.fbot, b.fbot], [1, 1]]) { const l = v[v.length - 1]; if (p > l[0] + .015 && q > l[1] + .015) v.push([p, q]); else if (p >= 1) v[v.length - 1] = [1, 1]; }
  return { u, v, fin };
}
const at = (m, x) => { let i = 1; while (i < m.length - 1 && x > m[i][0]) i++; const [a, b] = m[i - 1], [c, d] = m[i]; return b + (x - a) * (d - b) / (c - a); };
const canvas = () => Object.assign(document.createElement('canvas'), { width: W, height: 2 * HH });
/** im: the two sides under each other (or one of them, half 0 or 1), as long and as high as the plane it was made for */
function warp(im, m, half = null) {
  const c = canvas(); if (half !== null) c.height = HH; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; const kx = im.width / W, ky = im.height / c.height;
  for (const h of half === null ? [0, 1] : [half]) for (let i = 1; i < m.u.length; i++) for (let j = 1; j < m.v.length; j++) {
    const [a, A] = m.u[i - 1], [b, B] = m.u[i], [p, P] = m.v[j - 1], [q, Q] = m.v[j], y0 = half === null ? h * HH : 0;
    if (!m.fin && Q <= m.v[1][1] && m.v.length > 3) continue;   // one of the two has no fin
    const X0 = Math.round(A * W), X1 = Math.round(B * W), Y0 = Math.round(P * HH), Y1 = Math.round(Q * HH);
    x.drawImage(im, (h ? 1 - b : a) * W * kx, (y0 + p * HH) * ky, (b - a) * W * kx, (q - p) * HH * ky, h ? W - X1 : X0, y0 + Y0, X1 - X0, Y1 - Y0);
  }
  return c;
}
// the painted artwork carries the registration of its own plane
function withoutReg(c, g) {
  const x = c.getContext('2d', { willReadFrequently: true }), u = Math.max(.5, g.finU - .07), v = g.ftop + .42 * (g.fbot - g.ftop);
  for (const h of [0, 1]) { const w = 66, t = 13, X = Math.round((h ? 1 - u : u) * W - w / 2 + (h ? 5 : -5)), Y = Math.round((h + v) * HH - t), d = x.getImageData(X, Y, w, 2 * t), a = d.data;
    const blue = (i, j) => { const k = (j * w + i) * 4; return i >= 0 && j >= 0 && i < w && j < 2 * t && a[k + 2] - a[k] > 14; }, seen = new Uint8Array(w * 2 * t);
    for (let j = 0; j < 2 * t; j++) for (let i = 0; i < w; i++) { if (seen[j * w + i] || !blue(i, j)) continue; const l = [[i, j]], all = []; let edge = false; seen[j * w + i] = 1;
      while (l.length) { const [p, q] = l.pop(); all.push(q * w + p); if (p === 0 || p === w - 1 || q === 0 || q === 2 * t - 1) edge = true; for (const [r, s] of [[p + 1, q], [p - 1, q], [p, q + 1], [p, q - 1]]) if (blue(r, s) && !seen[s * w + r]) { seen[s * w + r] = 1; l.push([r, s]); } }
      if (!edge) for (const k of all) a[k * 4] = a[k * 4 + 1] = a[k * 4 + 2] = 255; }
    x.putImageData(d, X, Y); }
  return c;
}
/** design made on a plane with the landmarks `from`, for one with the landmarks `to`. base: the target has Lyzal Air artwork of its own */
export async function fitDesign(d0, from, to, { loadImg, base = true, reg = '' }) {
  const d = JSON.parse(JSON.stringify(d0)); delete d.fit; const m = marks(from, to), png = c => c.toDataURL('image/png'), same = ['ftop', 'fbot', 'finU', 'finTop'].every(k => Math.abs(from[k] - to[k]) < .004);
  if (!same) {
    const im = d.paint && await loadImg(d.paint); if (im) d.paint = png(warp(im, m));
    if (d.extracted) for (const h of [0, 1]) { const e = d.extracted[h] && await loadImg(d.extracted[h]); if (e) d.extracted[h] = png(warp(e, m, h)); }
  }
  const body = (to.fbot - to.ftop) / (from.fbot - from.ftop), finK = m.fin ? Math.max(.4, Math.min(2.5, (to.ftop - to.finTop) / Math.max(.05, from.ftop - from.finTop))) : body;
  if (!same) d.items = (d.items || []).filter(it => m.fin || it.v > from.ftop - .02).map(it => { const onFin = m.fin && it.u > from.finU && it.v < from.ftop, k = onFin ? finK : body, n = { ...it, u: at(m.u, it.u), v: Math.max(.02, Math.min(.98, at(m.v, it.v) + (onFin ? 0 : (to.low || 0) - (from.low || 0)) * (to.fbot - to.ftop) * .6)) };
    if (n.type === 'text') n.size = Math.max(.02, Math.min(1.2, n.size * k)); else n.w = Math.max(.01, Math.min(1.4, n.w * k));
    if (onFin && from.fin && to.fin) { const [a, b] = edges(from, it.v), [p, q] = edges(to, n.v); n.u = p + Math.max(0, Math.min(1, (it.u - a) / Math.max(.01, b - a))) * (q - p); }   // as far from the edges of the fin as it was
    return n; });
  if (d.preset === 'lyzal' && !base && d.baseSrc) { const im = await loadImg(d.baseSrc); if (im) { const c = canvas(); c.getContext('2d').drawImage(im, 0, 0, W, 2 * HH); d.base = png(warp(withoutReg(c, from), m)); d.reg ??= reg; } }
  delete d.baseSrc; return d;
}
