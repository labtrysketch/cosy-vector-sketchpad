/* Petal kit — one geometry engine for every symmetric petal / leaf / Taj dome the app draws.
   The RIGHT half is built as exact cubic segments and the LEFT half is its exact mirror (x → -x, handles swapped),
   so nothing it makes can ever be lopsided. Used by the Taj petal tiles (ring-pattern-taj.js) and the Petal composer.
   Design space: the petal's base point is (0,0) on the ring and its tip is (0,-500); widths are in the same units. */
(() => {
'use strict';
const { G } = CVS, nd = G.node, H = 500;
const M = p => [-p[0], p[1]];                                   // mirror a point
const soft = (s, d) => Math.max(0.08, 1 + (d - s) * 1.6);       // tip sharpness → how far the tip handle reaches (1 = default shape)

const SILS = {
  taj:      { label: 'Taj / ogee dome', sharp: 0.6, pointBase: true },
  almond:   { label: 'Almond', sharp: 0.5, pointBase: true },
  teardrop: { label: 'Teardrop', sharp: 0.5, pointBase: false },
  leaf:     { label: 'Leaf', sharp: 0.5, pointBase: true },
  round:    { label: 'Round', sharp: 0, pointBase: false },
};

/* right half, tip → base, as cubic segments [P0,P1,P2,P3] */
const rightSegs = (sil, w, s) => {
  const k = soft(s, (SILS[sil] || SILS.taj).sharp);
  switch (sil) {
    case 'almond': return [[[0, -500], [80 * k * w, -390], [160 * w, -110], [0, 0]]];
    case 'teardrop': return [[[0, -500], [40 * k * w, -275], [350 * w, -25], [0, 0]]];
    case 'leaf': return [[[0, -500], [65 * k * w, -440], [150 * w, -350], [200 * w, -240]], [[200 * w, -240], [220 * w, -130], [100 * w, -20], [0, 0]]];
    case 'round': return [[[0, -500], [138 * w * Math.max(0.08, 1 - 0.85 * s), -500], [250 * w, -388], [250 * w, -250]], [[250 * w, -250], [250 * w, -112], [138 * w, 0], [0, 0]]];
    default: {   // taj — matches the three SVG designs exactly at width 1, sharpness 0.6
      const W = 196 * w, hs = 292, dx = Math.max(3, 35.28 * (1 + 2 * (0.6 - s)));
      return [[[0, -500], [dx, -500 + 70.72], [W, -(hs + 120.64)], [W, -hs]], [[W, -hs], [W, -hs * 0.56], [0.52 * W, -0.22 * hs], [0, 0]]];
    }
  }
};
const scaleSegs = (segs, sx, sy, ay) => segs.map(sg => sg.map(([x, y]) => [x * sx, ay + (y - ay) * sy]));

/* closed outline whose left half is the exact mirror of the right half */
const buildSub = (segs, sil, sharp) => {
  const n0 = segs.length, tipSmooth = sil === 'round' && sharp < 0.02, baseSmooth = !(SILS[sil] || SILS.taj).pointBase;
  const nodes = [nd(0, segs[0][0][1], M(segs[0][1]), segs[0][1], tipSmooth ? 'smooth' : 'corner')];
  for (let i = 0; i < n0; i++) {
    const last = i === n0 - 1, [, , p2, p3] = segs[i];
    nodes.push(nd(p3[0], p3[1], p2, last ? M(p2) : segs[i + 1][1], last ? (baseSmooth ? 'smooth' : 'corner') : 'smooth'));
  }
  for (let i = n0 - 2; i >= 0; i--) { const sg = segs[i], nx = segs[i + 1]; nodes.push(nd(-sg[3][0], sg[3][1], M(nx[1]), M(sg[2]), 'smooth')); }
  return { closed: true, nodes };
};
const halfPoly = (segs, N = 160) => {
  const out = [];
  segs.forEach((sg, j) => { for (let i = j ? 1 : 0; i <= N; i++) { const q = G.bez(sg, i / N); out.push({ x: q.x ?? q[0], y: q.y ?? q[1] }); } });
  return out;
};
const polyLen = poly => { const c = [0]; for (let i = 1; i < poly.length; i++) c.push(c[i - 1] + Math.hypot(poly[i].x - poly[i - 1].x, poly[i].y - poly[i - 1].y)); return c; };
const atLen = (poly, cum, s) => {
  let i = 1; while (i < poly.length - 1 && cum[i] < s) i++;
  const t = (s - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1); return { x: poly[i - 1].x + (poly[i].x - poly[i - 1].x) * t, y: poly[i - 1].y + (poly[i].y - poly[i - 1].y) * t };
};
/* first place the ray F + t·d crosses an open polyline beyond tMin */
const rayHit = (poly, F, d, tMin) => {
  let best = Infinity;
  for (let i = 0; i < poly.length - 1; i++) {
    const a = poly[i], b = poly[i + 1], ex = b.x - a.x, ey = b.y - a.y, den = d.x * ey - d.y * ex; if (Math.abs(den) < 1e-12) continue;
    const rx = a.x - F.x, ry = a.y - F.y, t = (rx * ey - ry * ex) / den, u = (rx * d.y - ry * d.x) / den;
    if (u >= -1e-9 && u <= 1 + 1e-9 && t > tMin && t < best) best = t;
  }
  return best;
};
const line = (a, b) => ({ closed: false, nodes: [nd(a[0], a[1]), nd(b[0], b[1])] });

const DEFAULT = () => ({
  sil: 'taj', width: 1, sharp: 0.6, layers: 0, spacing: 42, anchor: 0.47, layerScales: null,
  deco: 'none', stripes: 10, cover: 0.68, hatch: 4, angle: 40, veinPad: 0.14, reach: true, gap: 0,
  dots: false, dotSize: 1, dotY: 0.448,
  w: { outer: 11, inner: [9, 9, 9], lines: 5.5 },
});
const norm = spec => {
  const d = DEFAULT(), s = { ...d, ...(spec || {}), w: { ...d.w, ...((spec && spec.w) || {}) } };
  s.layers = Math.max(0, Math.min(3, Math.round(s.layers))); s.width = Math.max(0.3, s.width);
  s.hatch = Math.max(0, Math.round(s.hatch)); s.angle = +s.angle;
  if (s.reach == null) s.reach = true; s.gap = Math.max(0, +s.gap || 0);
  s.veinPad = Math.max(0, Math.min(0.45, s.veinPad == null ? 0.14 : +s.veinPad));
  return s;
};


/* Centre vein from tip to base of a closed outline, plus angled side veins.
   Each side vein is a ray from the midrib at `angle` that ends on the outline (minus `gap`),
   and the left side is the exact mirror of the right. Used by the composer and the leaf tiles. */
const polyOf = sub => {
  const p = G.flatten(sub, 80);
  if (sub.closed && p.length && (p[0].x !== p[p.length - 1].x || p[0].y !== p[p.length - 1].y)) p.push({ x: p[0].x, y: p[0].y });
  return p;
};
const axialEnds = sub => {
  const axial = sub.nodes.filter(n => Math.abs(n.x) < 1e-4);
  if (axial.length >= 2) {
    const tip = axial.reduce((a, b) => a.y < b.y ? a : b), base = axial.reduce((a, b) => a.y > b.y ? a : b);
    return { tip: [tip.x, tip.y], base: [base.x, base.y] };
  }
  const poly = polyOf(sub), ys = poly.map(p => p.y);
  return { tip: [0, Math.min(...ys)], base: [0, Math.max(...ys)] };
};
const leafVeins = (innerSub, specIn = {}) => {
  const sp = { hatch: 4, angle: 40, veinPad: 0.14, reach: true, gap: 0, ...specIn };
  const poly = polyOf(innerSub), { tip, base } = axialEnds(innerSub), out = [];
  out.push(line(tip, base));
  const n = Math.max(0, Math.round(sp.hatch)); if (!n) return out;
  const L = base[1] - tip[1], pad = sp.veinPad * L, span = Math.max(1e-6, L - 2 * pad);
  const a = sp.angle * Math.PI / 180, d = { x: Math.sin(a), y: -Math.cos(a) };
  for (let i = 0; i < n; i++) {
    const y0 = n === 1 ? (tip[1] + base[1]) / 2 : tip[1] + pad + span * i / (n - 1);
    const F = { x: tip[0], y: y0 }, tHit = rayHit(poly, F, d, 1e-6); if (!isFinite(tHit) || tHit < 1e-4) continue;
    const len = sp.reach ? Math.max(tHit * 0.12, tHit - (sp.gap || 0)) : tHit * 0.78;
    const A = [F.x, F.y], B = [F.x + d.x * len, F.y + d.y * len];
    out.push(line(A, B)); out.push(line(M(A), M(B)));
  }
  return out;
};

/* spec → pieces [{sub, kind:'outline'|'line'|'dot', layer, w}] in design units, plus Wmax (half width of the outer outline) */
const compose = specIn => {
  const sp = norm(specIn), sil = SILS[sp.sil] ? sp.sil : 'taj', outer = rightSegs(sil, sp.width, sp.sharp);
  const outerPoly = halfPoly(outer), Wmax = Math.max(...outerPoly.map(p => p.x)), ay = -sp.anchor * H;
  const contours = [outer];
  for (let k = 1; k <= sp.layers; k++) {
    const ls = sp.layerScales && sp.layerScales[k - 1];   // [sx, sy, anchor] — anchor optional (fraction of the height up from the base)
    const sx = ls ? ls[0] : Math.max(0.12, 1 - k * sp.spacing / Wmax), sy = ls ? ls[1] : Math.max(0.12, 1 - k * sp.spacing / (H / 2));
    contours.push(scaleSegs(outer, sx, sy, ls && ls[2] != null ? -ls[2] * H : ay));
  }
  const pieces = [], wIn = k => sp.w.inner[k - 1] ?? sp.w.inner[0];
  contours.forEach((segs, i) => pieces.push({ sub: buildSub(segs, sil, sp.sharp), kind: 'outline', layer: i, w: i ? wIn(i) : sp.w.outer }));
  const inner = contours[contours.length - 1], innerPoly = halfPoly(inner);

  if (sp.deco === 'stripes') {
    // fan of stripes from the focus, evenly spaced along the dome edge, each ending exactly on the next outline out
    const bandOuter = halfPoly(contours.length > 1 ? contours[contours.length - 2] : outer);
    const bandInner = contours.length > 1 ? innerPoly : halfPoly(scaleSegs(outer, 0.35, 0.35, ay));
    const F = { x: 0, y: -sp.dotY * H }, cum = polyLen(bandInner), n = Math.max(2, Math.round(sp.stripes));
    for (let i = 0; i < n; i++) {
      const P = atLen(bandInner, cum, cum[cum.length - 1] * sp.cover * i / (n - 1));
      const dist = Math.hypot(P.x - F.x, P.y - F.y), d = { x: (P.x - F.x) / dist, y: (P.y - F.y) / dist };
      const t = rayHit(bandOuter, F, d, dist + 1e-6); if (!isFinite(t)) continue;
      const Q = [F.x + d.x * t, F.y + d.y * t], A = [P.x, P.y];
      if (i === 0) { A[0] = 0; Q[0] = 0; pieces.push({ sub: line(A, Q), kind: 'line', layer: 0, w: sp.w.lines }); }
      else { pieces.push({ sub: line(A, Q), kind: 'line', layer: 0, w: sp.w.lines }); pieces.push({ sub: line(M(A), M(Q)), kind: 'line', layer: 0, w: sp.w.lines }); }
    }
  } else if (sp.deco === 'vein') {
    // centre vein tip-to-base of the innermost outline; side veins ray-cast to that outline (mirrored)
    const innerSub = pieces.filter(p => p.kind === 'outline').pop().sub;
    for (const v of leafVeins(innerSub, sp)) pieces.push({ sub: v, kind: 'line', layer: 0, w: sp.w.lines });
  }
  if (sp.dots) {
    const r1 = 0.05 * H * sp.dotSize, r2 = 0.017 * H * sp.dotSize;
    pieces.push({ sub: G.ellipseSubs(0, -sp.dotY * H, r1, r1)[0], kind: 'dot', layer: 0, w: 0 });
    pieces.push({ sub: G.ellipseSubs(0, -(sp.dotY - 0.128) * H, r2, r2)[0], kind: 'dot', layer: 0, w: 0 });
  }
  return { pieces, Wmax, spec: sp };
};

const clone = o => JSON.parse(JSON.stringify(o));
const unit = sub => { const o = { subs: G.clone([sub]) }; G.applyMat(o, G.S(1 / H, 1 / H, 0, 0)); return o.subs[0]; };

/* tile for the Ring patterns list: unit box, x along the circle, y 0 (base) → -1 (tip). Piece weights are relative to the outer outline */
const toTile = (specIn, id, label, cat) => {
  const spec = clone(norm(specIn)), c = compose(spec), ow = spec.w.outer || 1;
  return {
    id, label, cat, ar: Math.max(0.3, 2 * c.Wmax / H), spec, pv: { cnt: 2, s: 28, by: 31 },
    make: () => compose(spec).pieces.map(p => [unit(p.sub), `${p.kind === 'outline' ? 'o' : p.kind === 'dot' ? 'f' : 'l'}:${p.kind === 'dot' ? 0 : +(p.w / ow).toFixed(4)}`]),
  };
};

/* live preview markup (design units, white petal on a light page) */
const previewSVG = (specIn, o = {}) => {
  const c = compose(specIn), W = c.Wmax + 24, pad = 16;
  const paths = c.pieces.map(p => {
    const d = G.toD([p.sub]);
    return p.kind === 'dot' ? `<path d="${d}" fill="#000"/>` : `<path d="${d}" fill="${p.kind === 'outline' ? '#fff' : 'none'}" stroke="#000" stroke-width="${p.w}" stroke-linejoin="round" stroke-linecap="round"/>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-W} ${-H - pad} ${2 * W} ${H + 2 * pad}" width="${o.w || '100%'}" height="${o.h || '100%'}" preserveAspectRatio="xMidYMid meet">${paths}</svg>`;
};

/* absolute copies for the canvas: base point at (cx, cy+H/2 ...) — placed so the petal's box is centred on (cx, cy), `h` px tall */
const place = (specIn, cx, cy, h) => {
  const c = compose(specIn), k = h / H, gid = CVS.newGroupId(), out = [];
  for (const p of c.pieces) {
    const st = p.kind === 'outline' ? { fill: '#FFFFFF', stroke: '#000000', sw: +(p.w * k).toFixed(3), opacity: 1 }
      : p.kind === 'dot' ? { fill: '#000000', stroke: '#000000', sw: 0, opacity: 1 }
      : { fill: 'none', stroke: '#000000', sw: +(p.w * k).toFixed(3), opacity: 1 };
    const ob = CVS.makeObj(G.clone([p.sub]), p.kind === 'outline' ? (p.layer ? 'Petal inner outline' : 'Petal outline') : p.kind === 'dot' ? 'Petal dot' : 'Petal line', st);
    G.applyMat(ob, G.mul(G.T(cx, cy + h / 2), G.S(k, k, 0, 0))); ob.group = gid; out.push(ob);
  }
  return out;
};

CVS.petalKit = { SILS, DEFAULT, norm, compose, toTile, previewSVG, place, rightSegs, halfPoly, leafVeins, polyOf, rayHit, H, clone };
})();
