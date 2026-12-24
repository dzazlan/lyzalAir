// Keeps the game going on a tablet. If the browser throws the picture away, or closed the page last time because memory ran out,
// the game starts again by itself one or two steps lighter, with the same plane and trip chosen.
const STEP = 'kandu.step', RUN = 'lyzal-run', BACK = 'lyzal-back', read = (s, k) => {try {return JSON.parse(s.getItem(k))} catch (e) {return null}}, write = (s, k, v) => {try {v === null ? s.removeItem(k) : s.setItem(k, JSON.stringify(v))} catch (e) {}};
const touch = matchMedia('(pointer:coarse)').matches, lighter = n => {const o = read(localStorage, STEP); write(localStorage, STEP, [Math.min(5, (Array.isArray(o) && o[0] > 0 ? o[0] : 0) + n), Date.now()])};
// a mark that is only there while the game runs in front: finding it at the start means that it did not end by itself
export function before() {
  if (!touch) return; const m = read(localStorage, RUN), back = read(sessionStorage, BACK);
  if (m && !back && Date.now() - m < 12e4) lighter(1);
  write(localStorage, RUN, null);
}
export function watch(canvas, ctx) {
  const mark = on => {if (touch) write(localStorage, RUN, on ? Date.now() : null)}; mark(!document.hidden); setInterval(() => {if (!document.hidden) mark(true)}, 20000);
  document.addEventListener('visibilitychange', () => {mark(!document.hidden); if (document.hidden && ctx.m.ui?.screen === 'flight' && !ctx.lyzal?.walking) ctx.m.ui.show('pause')}); addEventListener('pagehide', () => mark(false));
  setTimeout(() => write(sessionStorage, BACK, null), 12e4);   // two quiet minutes: a later loss may be mended again
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault(); if (ctx.lost) return; ctx.lost = true; mark(false); const n = (read(sessionStorage, BACK) || 0) + 1; write(sessionStorage, BACK, n); lighter(2);
    const d = document.createElement('div'), b = document.createElement('button'), p = document.createElement('p'); d.dataset.ui = '';
    d.style.cssText = 'position:fixed;inset:0;z-index:99;display:grid;place-content:center;gap:16px;justify-items:center;padding:24px;background:#06222e;color:#fff;font:600 19px/1.4 system-ui;text-align:center';
    p.textContent = n < 4 ? 'The iPad needed its memory back. Starting again with lighter graphics\u2026' : 'The iPad keeps running out of memory. Close other apps and tabs, then start again.';
    b.textContent = 'Start again'; b.style.cssText = 'min-height:56px;padding:0 28px;border:0;border-radius:14px;background:#f8c744;color:#152d3d;font:800 18px system-ui'; b.onclick = () => location.reload(); d.append(p, b); document.body.append(d);
    if (n < 4) setTimeout(() => location.reload(), 1800);
  });
}
