/* Sticker Outline: one smooth, merged die-cut border around the selection (shapes, symbols, text, groups).
   How: draw the selection's silhouette (fills + strokes) into an offscreen canvas, fill its holes, grow it by the
   offset with an exact distance transform, round the inner corners (grow a bit more, then shrink back — a
   morphological "closing"; if parts are still separate it bridges them), trace the single outer edge, smooth it and
   fit it with Schneider bezier fitting (the Simplify Path code). Result: ONE closed, editable path, white fill
   with an optional thin stroke, placed on its own layer row directly behind the artwork.
   Right-click › Sticker outline…, Properties › 🏷 Sticker outline…, or Object ▸ Sticker outline… */
(() => {
'use strict';
const { S, G, $ } = CVS;
const DEF = { offset: 20, round: 12, fill: '#FFFFFF', strokeOn: true, stroke: '#D8C3B4', sw: 2 };
const opts = { ...DEF };
try { Object.assign(opts, JSON.parse(localStorage.getItem('cvs.sticker.v1') || '{}')); } catch (e) { /* defaults */ }
const saveOpts = () => { try { localStorage.setItem('cvs.sticker.v1', JSON.stringify(opts)); } catch (e) {} };

/* exact squared Euclidean distance transform (Felzenszwalb & Huttenlocher), f: 0 at sites, INF elsewhere */
const INF = 1e20;
function edt1(f, n, d, v, z) {
  let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
  for (let q = 1; q < n; q++) {
    let s; do { const p = v[k]; s = ((f[q] + q * q) - (f[p] + p * p)) / (2 * q - 2 * p); } while (s <= z[k] && --k >= 0);
    k++; v[k] = q; z[k] = s; z[k + 1] = INF;
  }
  k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const p = v[k]; d[q] = (q - p) * (q - p) + f[p]; }
}
function edt(sites, W, H) {   // sites: Uint8Array (1 = site); returns squared distance to the nearest site
  const out = new Float64Array(W * H), n = Math.max(W, H), f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let i = 0; i < W * H; i++) out[i] = sites[i] ? 0 : INF;
  for (let x = 0; x < W; x++) { for (let y = 0; y < H; y++) f[y] = out[y * W + x]; edt1(f, H, d, v, z); for (let y = 0; y < H; y++) out[y * W + x] = d[y]; }
  for (let y = 0; y < H; y++) { for (let x = 0; x < W; x++) f[x] = out[y * W + x]; edt1(f, W, d, v, z); for (let x = 0; x < W; x++) out[y * W + x] = d[x]; }
  return out;
}
const fillHoles = (m, W, H) => {   // background not reachable from the border becomes foreground
  const seen = new Uint8Array(W * H), st = [];
  const push = i => { if (!m[i] && !seen[i]) { seen[i] = 1; st.push(i); } };
  for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x); } for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); }
  while (st.length) { const i = st.pop(), x = i % W, y = (i / W) | 0; if (x > 0) push(i - 1); if (x < W - 1) push(i + 1); if (y > 0) push(i - W); if (y < H - 1) push(i + W); }
  for (let i = 0; i < W * H; i++) if (!seen[i]) m[i] = 1;
  return m;
};
const components = (m, W, H) => {
  const lab = new Int32Array(W * H); let n = 0;
  for (let s = 0; s < W * H; s++) if (m[s] && !lab[s]) {
    n++; const st = [s]; lab[s] = n;
    while (st.length) { const i = st.pop(), x = i % W, y = (i / W) | 0; for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) if (j >= 0 && m[j] && !lab[j]) { lab[j] = n; st.push(j); } }
  }
  return n;
};
/* Moore-neighbour trace of the outer boundary (pixel centres), clockwise */
function trace(m, W, H) {
  let s = -1; for (let i = 0; i < W * H; i++) if (m[i]) { s = i; break; } if (s < 0) return [];
  const DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1], at = (x, y) => x >= 0 && y >= 0 && x < W && y < H && m[y * W + x];
  const sx = s % W, sy = (s / W) | 0, pts = [[sx, sy]]; let x = sx, y = sy, dir = 7, guard = 0;
  do {
    let found = false;
    for (let k = 0; k < 8; k++) { const d = (dir + 6 + k) % 8, nx = x + DX[d], ny = y + DY[d]; if (at(nx, ny)) { x = nx; y = ny; dir = d; found = true; break; } }
    if (!found) break;
    if (x === sx && y === sy) break;
    pts.push([x, y]);
  } while (++guard < W * H * 2);
  return pts;
}
const smoothLoop = (P, r) => { const n = P.length, out = []; for (let i = 0; i < n; i++) { let sx = 0, sy = 0, sw = 0; for (let k = -r; k <= r; k++) { const w = r + 1 - Math.abs(k), q = P[(i + k + n) % n]; sx += q[0] * w; sy += q[1] * w; sw += w; } out.push([sx / sw, sy / sw]); } return out; };

/* the outline subs for objs (null if nothing to outline) */
CVS.stickerOutlineSubs = (objs, o = opts) => {
  objs = objs.filter(x => !CVS.hid(x) && x.subs.some(s => s.nodes.length));
  if (!objs.length) return null;
  const b = G.bbox(objs); if (!b) return null;
  const maxSw = Math.max(0, ...objs.map(x => x.stroke && x.stroke !== 'none' ? x.sw : 0));
  const R = Math.max(0, +o.offset || 0), C0 = Math.max(0, +o.round || 0);
  let C = C0, result = null;
  for (let attempt = 0; attempt < 8 && !result; attempt++) {
    const margin = R + C + maxSw + 6, Wd = b.w + 2 * margin, Hd = b.h + 2 * margin;
    const k = Math.min(6, 900 / Math.max(Wd, Hd)), W = Math.ceil(Wd * k) + 2, H = Math.ceil(Hd * k) + 2;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.setTransform(k, 0, 0, k, (margin - b.x) * k, (margin - b.y) * k);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.fillStyle = '#000'; ctx.strokeStyle = '#000';
    for (const x of objs) {
      const all = new Path2D(G.toD(x.subs)), closed = x.subs.filter(s => s.closed);
      if (x.fill && x.fill !== 'none') ctx.fill(all, x.fillRule === 'evenodd' ? 'evenodd' : 'nonzero');
      else if (closed.length) ctx.fill(new Path2D(G.toD(closed)));
      const sw = x.stroke && x.stroke !== 'none' ? x.sw : 0; ctx.lineWidth = Math.max(sw, 1 / k); ctx.stroke(all);
    }
    const px = ctx.getImageData(0, 0, W, H).data, m = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) m[i] = px[i * 4 + 3] > 96 ? 1 : 0;
    fillHoles(m, W, H);
    // grow by R + C, then shrink by C (rounds inner corners)
    const dOut = edt(m, W, H), g = (R + C) * k, m1 = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) m1[i] = dOut[i] <= g * g ? 1 : 0;
    let m2 = m1;
    if (C > 0) { const bg = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) bg[i] = m1[i] ? 0 : 1; const dIn = edt(bg, W, H), c2 = (C * k) ** 2; m2 = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) m2[i] = m1[i] && dIn[i] > c2 ? 1 : 0; }
    // the edge pixels must stay background so the trace is closed
    for (let x = 0; x < W; x++) { m2[x] = 0; m2[(H - 1) * W + x] = 0; } for (let y = 0; y < H; y++) { m2[y * W] = 0; m2[y * W + W - 1] = 0; }
    fillHoles(m2, W, H);
    if (components(m2, W, H) > 1) { C = Math.max(C * 1.7, R, 8) + Math.max(b.w, b.h) * 0.04; continue; }   // bridge separate islands
    const pix = trace(m2, W, H); if (pix.length < 8) return null;
    const sm = smoothLoop(smoothLoop(pix, 3), 2), step = Math.max(1, Math.round(sm.length / 600));
    const doc = sm.filter((_, i) => i % step === 0).map(([x, y]) => [(x + 0.5) / k + b.x - margin, (y + 0.5) / k + b.y - margin]);
    const poly = { closed: true, nodes: doc.map(([x, y]) => G.node(x, y)) };
    const fitted = CVS.simplify.simplifySub(poly, Math.max(0.35, 0.9 / k), 70);
    fitted.nodes.forEach(n => { if (n.hin && n.hout) n.type = 'smooth'; });
    result = { subs: [fitted], bridged: C > C0 };
  }
  return result;
};

/* insert the outline behind the lowest selected object, on the same layer */
CVS.stickerOutline = (o = opts) => {
  const sel = CVS.selObjs(); if (!sel.length) { CVS.toast('Select the sticker art first'); return null; }
  const r = CVS.stickerOutlineSubs(sel, o); if (!r) { CVS.toast('Nothing to outline'); return null; }
  const out = CVS.makeObj(r.subs, 'Sticker outline', { fill: o.fill, stroke: o.strokeOn ? o.stroke : 'none', sw: o.strokeOn ? +o.sw : 0, opacity: 1 });
  const idx = Math.min(...sel.map(x => S.objs.indexOf(x))); out.layer = S.objs[idx].layer;
  S.objs.splice(idx, 0, out); S.sel = new Set([out.id]); S.psel.clear(); CVS.commit();
  CVS.toast(`Sticker outline added (${out.subs[0].nodes.length} points)${r.bridged ? ' · gaps bridged' : ''} ✨`);
  return out;
};

/* ---------- popover with live preview ---------- */
let pop = null, timer = null;
function pvLayer() { let g = $('stickerPv'); if (!g) { g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.id = 'stickerPv'; g.setAttribute('pointer-events', 'none'); $('objs').before(g); } return g; }
const preview = () => { clearTimeout(timer); timer = setTimeout(() => { if (!pop) return; const r = CVS.stickerOutlineSubs(CVS.selObjs(), opts); pvLayer().innerHTML = r ? `<path d="${G.toD(r.subs)}" fill="${opts.fill}" stroke="${opts.strokeOn ? opts.stroke : '#E58E96'}" stroke-width="${opts.strokeOn ? opts.sw : CVS.px(1.5)}"${opts.strokeOn ? '' : ` stroke-dasharray="${CVS.px(5)} ${CVS.px(4)}"`} opacity=".95"/>` : ''; }, 90); };
const close = () => { if (!pop) return; pop.remove(); pop = null; pvLayer().innerHTML = ''; document.removeEventListener('keydown', keys, true); };
const keys = e => { if (!pop) return; if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); } else if (e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); apply(); } };
const apply = () => { if (!pop) return; saveOpts(); close(); CVS.stickerOutline(opts); };
CVS.openStickerOutline = (x, y) => {
  close(); if (!S.sel.size) return CVS.toast('Select the sticker art first');
  pop = document.createElement('div'); pop.className = 'simplify-pop sticker-pop'; pop.id = 'stickerPop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Sticker outline');
  pop.innerHTML = `<div class="sp-title">🏷 Sticker outline</div>
    <label class="sp-row" title="How far the border sits from the artwork">Offset <input type="number" id="soOffset" min="0" max="400" step="1" value="${opts.offset}"> px</label>
    <label class="sp-row" title="Rounds the inside corners of the border">Corner rounding <input type="number" id="soRound" min="0" max="400" step="1" value="${opts.round}"> px</label>
    <label class="sp-row">Fill <input type="color" id="soFill" value="${opts.fill}"></label>
    <label class="sp-row"><input type="checkbox" id="soStrokeOn"${opts.strokeOn ? ' checked' : ''}> Thin stroke <input type="color" id="soStroke" value="${opts.stroke}"> <input type="number" id="soSw" min="0" max="40" step="0.5" value="${opts.sw}"></label>
    <div class="sp-stats">One merged, smooth path behind the art.</div>
    <div class="sp-btns"><button id="soCancel">Cancel</button><button id="soApply" class="primary">Add outline</button></div>`;
  document.body.appendChild(pop);
  const r = pop.getBoundingClientRect(), pad = 8;
  pop.style.left = Math.max(pad, Math.min(x, innerWidth - r.width - pad)) + 'px'; pop.style.top = Math.max(pad, Math.min(y, innerHeight - r.height - pad)) + 'px';
  const bind = (id, key, conv) => pop.querySelector(id).addEventListener('input', e => { opts[key] = conv(e.target); preview(); });
  bind('#soOffset', 'offset', t => Math.max(0, +t.value || 0)); bind('#soRound', 'round', t => Math.max(0, +t.value || 0));
  bind('#soFill', 'fill', t => t.value); bind('#soStroke', 'stroke', t => t.value); bind('#soSw', 'sw', t => Math.max(0, +t.value || 0)); bind('#soStrokeOn', 'strokeOn', t => t.checked);
  pop.querySelector('#soCancel').onclick = close; pop.querySelector('#soApply').onclick = apply;
  document.addEventListener('keydown', keys, true);
  preview(); return pop;
};
CVS.stickerOpts = opts;
const nearCanvas = () => { const r = $('canvas').getBoundingClientRect(); CVS.openStickerOutline(r.right - 300, r.top + 14); };
CVS.registerMenuItem({ id: 'sticker-outline', section: 'path', order: 2, label: 'Sticker outline…',
  icon: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c5 0 9 3.5 9 8.5S17 21 12 21 3 16.5 3 11.5 7 3 12 3z" stroke-dasharray="3 2.2"/><path d="M12 8l1.2 2.6 2.8.3-2.1 1.9.6 2.8L12 14.2 9.5 15.6l.6-2.8L8 10.9l2.8-.3z"/></svg>',
  enabled: c => c.sel > 0, run: c => CVS.openStickerOutline(c.e.clientX + 12, c.e.clientY - 20) });
const row = document.createElement('div'); row.className = 'row2';
row.innerHTML = '<button id="stickerBtn" title="A merged die-cut border around the selection">🏷 Sticker outline…</button>';
$('simplifyBtn').parentElement.after(row); row.querySelector('button').onclick = nearCanvas;
CVS.openStickerNearCanvas = nearCanvas;
})();
