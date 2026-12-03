/* Ornament maker (panel above Duplicate). Pick a silhouette, a cap trim and the inside decoration, press Make.
   Silhouettes: round bauble, tall teardrop (finial), diamond, onion, star/snowflake.
   Every ornament gets a cap (collar + ridges) and a hanging loop, optionally a bow.
   Decorations: symmetric fill (the Mandala engine, sized to fit inside the outline), horizontal bands with dot
   rows, or a starburst ring with dots on the tips. Black outline, white fill, closed shapes; all ordinary
   editable objects (made on top of whatever is there; "Replace previous" swaps the last ornament).
   API: CVS.makeOrnament({shape, trim, deco, segments, seed, size, replace}) → objects added. */
(() => {
'use strict';
const { S, G, $ } = CVS;
const nd = G.node, STYLE = { fill: '#FFFFFF', stroke: '#000000', sw: 3, opacity: 1 };
const SHAPES = { round: 'Round bauble', teardrop: 'Tall teardrop / finial', diamond: 'Diamond', onion: 'Onion', star: 'Star / snowflake' };
const DECOS = { symmetric: 'Symmetric fill (mandala)', bands: 'Horizontal bands', starburst: 'Starburst ring + dots' };
const mk = (subs, name, style) => Object.assign(CVS.makeObj(subs, name, { ...STYLE, ...(style || {}) }), { gen: 'ornament' });
const circ = (x, y, r) => G.ellipseSubs(x, y, r, r);
const lens = (x0, y0, x1, y1, w) => {
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L * w, ny = dx / L * w, P = (t, k) => [x0 + dx * t + nx * k, y0 + dy * t + ny * k];
  return [{ closed: true, nodes: [nd(x0, y0, P(0.3, -1), P(0.3, 1)), nd(x1, y1, P(0.7, 0.6), P(0.7, -0.6))] }];
};
const sym = (x0, y0, pts) => pts; // (kept for readability)

/* body outline in local coords (centre 0,0). returns {subs, top, bottom, dc (decoration centre y), W, H} */
const body = (shape, W) => {
  const w2 = W / 2;
  if (shape === 'round') return { subs: circ(0, 0, w2), top: -w2, H: W, dc: 0 };
  if (shape === 'star') {
    const pts = []; for (let i = 0; i < 16; i++) { const a = -Math.PI / 2 + i * Math.PI / 8, r = i % 2 ? 0.5 : 1; pts.push(nd(w2 * r * Math.cos(a), w2 * r * Math.sin(a))); }
    return { subs: [{ closed: true, nodes: pts }], top: -w2, H: W, dc: 0 };
  }
  if (shape === 'diamond') { const H = W * 1.45; return { subs: [{ closed: true, nodes: [nd(0, -H / 2), nd(w2, 0), nd(0, H / 2), nd(-w2, 0)] }], top: -H / 2, H, dc: 0 }; }
  const H = W * (shape === 'onion' ? 1.3 : 1.55), t = -H / 2;
  const f = shape === 'onion' ? { tx: 0.02, ty: 0.34, cx: 0.66, cy: 0.2, by: 0.1, ey: 0.36 } : { tx: 0.09, ty: 0.28, cx: 0.5, cy: 0.12, by: 0.12, ey: 0.34 };
  const nodes = [
    nd(0, t, [-W * f.tx, t + H * f.ty], [W * f.tx, t + H * f.ty]),
    nd(w2, H * f.by, [W * f.cx, -H * f.cy], [w2, H * f.ey], 'smooth'),
    nd(0, H / 2, [W * 0.3, H / 2], [-W * 0.3, H / 2], 'smooth'),
    nd(-w2, H * f.by, [-w2, H * f.ey], [-W * f.cx, -H * f.cy], 'smooth')];
  return { subs: [{ closed: true, nodes }], top: t, H, dc: shape === 'onion' ? H * 0.08 : H * 0.12 };
};
const flat = subs => G.flatten(subs[0], 24);
const inscribed = (subs, cy) => Math.min(...flat(subs).map(p => Math.hypot(p.x, p.y - cy)));
const extentAt = (pts, y) => {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a.y - y) * (b.y - y) <= 0 && a.y !== b.y) { const x = a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y); lo = Math.min(lo, x); hi = Math.max(hi, x); } }
  return lo === Infinity ? null : [lo, hi];
};

CVS.makeOrnament = (o = {}) => {
  const shape = o.shape || 'round', trim = o.trim || 'loop', deco = o.deco || 'symmetric', seg = Math.max(3, Math.min(32, o.segments || 8));
  const seed = o.seed || 1 + Math.floor(Math.random() * 99999), W = Math.min(Math.min(S.ab.w, S.ab.h) * ((o.size || 55) / 100), S.ab.h * 0.46, S.ab.w * 0.9);   // tall shapes + cap + loop must still fit the artboard
  const b = body(shape, W), capH = W * 0.13, capW = W * (shape === 'star' ? 0.16 : 0.22), loopRy = W * 0.15, loopRx = W * 0.115;
  const total = -b.top + b.H / 2 * 0 + 0; // body top is negative; full height = top .. bottom
  const bottom = shape === 'round' || shape === 'star' ? W / 2 : b.H / 2;
  const topAll = b.top - capH * 0.8 - loopRy * 1.6, height = bottom - topAll;
  const ox = S.ab.w / 2, oy = S.ab.h / 2 - (topAll + bottom) / 2;      // centre the whole ornament on the artboard
  const out = [], add = (obj, name) => { if (name) obj.name = name; G.applyMat(obj, G.T(ox, oy)); out.push(obj); return obj; };
  const gid = CVS.newGroupId();

  // hanging loop (behind the cap)
  const capTop = b.top - capH * 0.8, loopCy = capTop - loopRy * 0.62;
  const ring = mk([...G.ellipseSubs(0, loopCy, loopRx, loopRy), ...G.ellipseSubs(0, loopCy, loopRx * 0.6, loopRy * 0.62)], 'Hanging loop'); ring.fillRule = 'evenodd'; add(ring);
  // body
  add(mk(G.clone(b.subs), 'Ornament body ' + SHAPES[shape]));
  // decoration (absolute coords for the mandala engine)
  const ri = inscribed(b.subs, b.dc) * 0.88;
  const decoObjs = [];
  if (deco === 'symmetric') {
    CVS.mandalaBuild({ n: seg, seed, cx: ox, cy: oy + b.dc, R: ri }).forEach(x => { x.gen = 'ornament'; decoObjs.push(x); });
  } else if (deco === 'starburst') {
    const n = seg * 2, pts = []; for (let i = 0; i < 2 * n; i++) { const a = -Math.PI / 2 + i * Math.PI / n, r = (i % 2 ? 0.45 : 1) * ri * 0.6; pts.push(nd(r * Math.cos(a), b.dc + r * Math.sin(a))); }
    decoObjs.push(mk(circ(0, b.dc, ri), 'Ring', { fill: 'none', sw: 4 }), mk([{ closed: true, nodes: pts }], 'Starburst'));
    for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / n; decoObjs.push(mk(circ(ri * 0.84 * Math.cos(a), b.dc + ri * 0.84 * Math.sin(a), ri * 0.07), 'Tip dot')); }
    decoObjs.push(mk(circ(0, b.dc, ri * 0.1), 'Centre dot'));
    decoObjs.forEach(x => G.applyMat(x, G.T(ox, oy)));
  } else {
    const pts = flat(b.subs), y0 = b.top + b.H * 0.2, y1 = b.top + b.H * 0.88, bands = 5, gap = b.H * 0.012, bh = (y1 - y0) / bands;
    for (let i = 0; i < bands; i++) {
      const ya = y0 + i * bh + gap, yb = y0 + (i + 1) * bh - gap, L = [], Rr = [];
      for (let s = 0; s <= 12; s++) { const y = ya + (yb - ya) * s / 12, e = extentAt(pts, y); if (!e) continue; L.push(nd(e[0] * 0.93, y)); Rr.unshift(nd(e[1] * 0.93, y)); }
      if (L.length < 3) continue;
      if (i % 2 === 0) decoObjs.push(mk([{ closed: true, nodes: [...L, ...Rr] }], 'Band ' + (i + 1)));
      else {
        decoObjs.push(mk([{ closed: true, nodes: [...L, ...Rr] }], 'Band ' + (i + 1), { sw: 2 }));
        const ym = (ya + yb) / 2, e = extentAt(pts, ym), d = (yb - ya) * 0.2;
        if (e) { const wd = (e[1] - e[0]) * 0.8, cnt = Math.max(2, Math.floor(wd / (d * 3.2))); for (let j = 0; j < cnt; j++) decoObjs.push(mk(circ((e[0] + e[1]) / 2 - wd / 2 + wd * (j + 0.5) / cnt, ym, d), 'Band dot')); }
      }
    }
    decoObjs.forEach(x => G.applyMat(x, G.T(ox, oy)));
  }
  decoObjs.forEach(x => { if (!x.group) x.group = gid; out.push(x); });

  // cap: collar + body + two ridges (drawn over the body)
  const cb = b.top + capH * 0.2, ct = cb - capH;
  add(mk(G.rectSubs(-capW / 2, ct, capW, capH), 'Cap'));
  add(mk(G.rectSubs(-capW * 0.36, ct - capH * 0.38, capW * 0.72, capH * 0.38), 'Cap collar'));
  for (const f of [0.3, 0.62]) add(mk(G.rectSubs(-capW / 2, ct + capH * f, capW, capH * 0.12), 'Cap ridge'));
  if (trim === 'bow') {
    const ky = cb - capH * 0.15, L = W * 0.22, hgt = W * 0.13;
    add(mk(lens(0, ky, -L, ky - hgt, hgt * 0.55), 'Bow loop'));
    add(mk(lens(0, ky, L, ky - hgt, hgt * 0.55), 'Bow loop'));
    add(mk(lens(0, ky, -W * 0.12, ky + W * 0.2, W * 0.05), 'Bow tail'));
    add(mk(lens(0, ky, W * 0.12, ky + W * 0.2, W * 0.05), 'Bow tail'));
    add(mk(circ(0, ky, W * 0.04), 'Bow knot'));
  }
  if (o.replace !== false) { const gone = new Set(S.objs.filter(x => x.gen === 'ornament').map(x => x.id)); S.objs = S.objs.filter(x => !gone.has(x.id)); }
  CVS.symIgnore?.(out); S.objs.push(...out); S.sel = new Set(); CVS.commit();
  CVS.toast(`Ornament made: ${SHAPES[shape]}, ${DECOS[deco].toLowerCase()} 🎄`);
  return out;
};

const panel = document.createElement('details'); panel.className = 'panel'; panel.id = 'ornamentPanel';
const opts = o => Object.entries(o).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
panel.innerHTML = `<summary>🎄 Ornament maker</summary>
  <div class="grid4" style="grid-template-columns:1fr"><label>Shape <select id="ornShape">${opts(SHAPES)}</select></label>
  <label>Cap trim <select id="ornTrim"><option value="loop">Cap + hanging loop</option><option value="bow">Cap + loop + bow</option></select></label>
  <label>Inside <select id="ornDeco">${opts(DECOS)}</select></label></div>
  <div class="grid4"><label>Segments <input type="number" id="ornSeg" value="8" min="3" max="32"></label><label>Size % <input type="number" id="ornSize" value="55" min="20" max="90" step="5"></label><label>Seed <input type="number" id="ornSeed" value="" placeholder="random" min="1"></label></div>
  <label class="chk"><input type="checkbox" id="ornReplace" checked> Replace the last ornament</label>
  <button id="ornMake" class="primary wide">🎄 Make ornament</button>
  <p class="sub">Black outline on white, all closed shapes. Ungroup / edit any piece afterwards.</p>`;
($('dupTabs').closest('details')).before(panel);
$('ornMake').onclick = () => CVS.makeOrnament({ shape: $('ornShape').value, trim: $('ornTrim').value, deco: $('ornDeco').value, segments: +$('ornSeg').value, size: +$('ornSize').value, seed: +$('ornSeed').value || undefined, replace: $('ornReplace').checked });
CVS.ORNAMENT_SHAPES = Object.keys(SHAPES); CVS.ORNAMENT_DECOS = Object.keys(DECOS);
})();
