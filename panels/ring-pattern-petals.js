/* Ring pattern petals & leaves (adds tiles to the Ring patterns panel; needs panels/ring-patterns.js).
   Brush strips: pointed almond petal, teardrop petal tip, leaf with a centre vein or angled hatch,
   pointed arch/scallop, and onion-dome (Taj / ogee) petals — outline, filled, double outline, dots,
   radial hatch in the outline band, and vertical hatch fill. All are ordinary editable shapes,
   rotated to face outward, and they use the existing Count / Size % / Line / Side controls.
   Also: if you click a pattern with nothing (or a non-circle) selected, wrap around a mandala guide
   ring when one is present, otherwise place a circle at the artboard centre and wrap around that. */
(() => {
'use strict';
const { S, G } = CVS, nd = G.node;
const LIST = CVS.ringPatternList;
if (!LIST) return;

const almond = () => ({ closed: true, nodes: [
  nd(0, 0, [-0.32, -0.22], [0.32, -0.22]),
  nd(0, -1, [0.16, -0.78], [-0.16, -0.78])
] });
const tip = () => ({ closed: true, nodes: [
  nd(0, 0, [-0.48, -0.02], [0.48, -0.02]),
  nd(0, -1, [0.1, -0.62], [-0.1, -0.62])
] });
const leaf = () => ({ closed: true, nodes: [
  nd(0, 0, [-0.2, -0.04], [0.2, -0.04]),
  nd(0.4, -0.48, [0.44, -0.26], [0.3, -0.7]),
  nd(0, -1, [0.13, -0.88], [-0.13, -0.88]),
  nd(-0.4, -0.48, [-0.3, -0.7], [-0.44, -0.26])
] });
const vein = () => ({ closed: false, nodes: [nd(0, -0.08), nd(0, -0.92)] });
const hatches = () => {
  const out = [];
  for (const t of [0.28, 0.46, 0.64]) {
    const y = -t, x = 0.28 * (1 - t * 0.55), dy = -0.14;
    out.push({ closed: false, nodes: [nd(0, y), nd(x, y + dy)] });
    out.push({ closed: false, nodes: [nd(0, y), nd(-x, y + dy)] });
  }
  return out;
};
const parch = () => ({ closed: true, nodes: [
  nd(-0.5, 0, null, [-0.42, -0.52]),
  nd(0, -1, [-0.2, -0.7], [0.2, -0.7]),
  nd(0.5, 0, [0.42, -0.52], null)
] });

/* Onion dome / ogee (Taj) petal: wide rounded shoulders, S-curve sides, a short sharp tip,
   and a slightly curved base that sits on the ring. Unit box: y=0 at the base, y=-1 at the tip. */
const onion = () => {
  const s = 0.86;
  return { closed: true, nodes: [
    nd(0, 0, [0.28 * s, 0], [-0.28 * s, 0], 'smooth'),
    nd(-0.48 * s, -0.27, [-0.52 * s, -0.08], [-0.50 * s, -0.42], 'smooth'),
    nd(-0.26 * s, -0.58, [-0.44 * s, -0.48], [-0.10 * s, -0.78], 'smooth'),
    nd(0, -1, [-0.055 * s, -0.88], [0.055 * s, -0.88]),
    nd(0.26 * s, -0.58, [0.10 * s, -0.78], [0.44 * s, -0.48], 'smooth'),
    nd(0.48 * s, -0.27, [0.50 * s, -0.42], [0.52 * s, -0.08], 'smooth')
  ] };
};
const onionInset = (m = 0.10) => {
  const src = onion(), sx = 1 - 2.05 * m, y0 = -m, ys = 1 - 2 * m;
  const map = (x, y) => [x * sx, y0 + y * ys], mp = p => p && map(p[0], p[1]);
  return { closed: true, nodes: src.nodes.map(n => {
    const [x, y] = map(n.x, n.y);
    return nd(x, y, n.hin && mp(n.hin), n.hout && mp(n.hout), n.type);
  }) };
};
const inPoly = (pts, x, y) => {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i].x, yi = pts[i].y, xj = pts[j].x, yj = pts[j].y;
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / ((yj - yi) || 1e-12) + xi) c = !c;
  }
  return c;
};
const lineHits = (pts, x1, y1, x2, y2) => {
  const hits = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const d = (x2 - x1) * (b.y - a.y) - (y2 - y1) * (b.x - a.x);
    if (Math.abs(d) < 1e-12) continue;
    const t = ((a.x - x1) * (b.y - a.y) - (a.y - y1) * (b.x - a.x)) / d;
    const u = ((a.x - x1) * (y2 - y1) - (a.y - y1) * (x2 - x1)) / d;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) hits.push(t);
  }
  return hits;
};
const clipLine = (region, x1, y1, x2, y2, extra) => {
  const hits = [0, 1, ...extra].sort((a, b) => a - b), segs = [];
  for (let i = 0; i < hits.length - 1; i++) {
    const a = hits[i], b = hits[i + 1]; if (b - a < 0.012) continue;
    const m = (a + b) / 2;
    if (region(x1 + (x2 - x1) * m, y1 + (y2 - y1) * m)) {
      segs.push({ closed: false, nodes: [nd(x1 + (x2 - x1) * a, y1 + (y2 - y1) * a), nd(x1 + (x2 - x1) * b, y1 + (y2 - y1) * b)] });
    }
  }
  return segs;
};
/* Radial / fan hatch clipped to the band between the outer and inset outlines. */
const onionBandHatch = (n = 15) => {
  const outer = onion(), inner = onionInset(), op = G.flatten(outer, 18), ip = G.flatten(inner, 18);
  const region = (x, y) => inPoly(op, x, y) && !inPoly(ip, x, y);
  const cx = 0, cy = -0.38, out = [];
  for (let i = 0; i < n; i++) {
    const phi = Math.PI * 0.85 - (i / (n - 1)) * Math.PI * 1.70;
    const x2 = cx + Math.cos(phi) * 1.6, y2 = cy + Math.sin(phi) * 1.6;
    const h = lineHits(op, cx, cy, x2, y2).concat(lineHits(ip, cx, cy, x2, y2));
    out.push(...clipLine(region, cx, cy, x2, y2, h));
  }
  return out;
};
/* Vertical hatch fill, clipped to the onion (wraps as lines along the petal). */
const onionVertHatch = (n = 8) => {
  const outer = onion(), op = G.flatten(outer, 18);
  const xmax = Math.max(...op.map(p => Math.abs(p.x)));
  const region = (x, y) => inPoly(op, x, y), out = [];
  for (let i = 0; i < n; i++) {
    const x = -xmax * 0.92 + (2 * xmax * 0.92) * (i + 0.5) / n;
    out.push(...clipLine(region, x, 0.08, x, -1.08, lineHits(op, x, 0.08, x, -1.08)));
  }
  return out;
};
const onionDots = () => [
  [onion(), 'o'], [onionInset(), 'o'],
  [G.ellipseSubs(0, -0.40, 0.11, 0.11)[0], 'f'],
  [G.ellipseSubs(0, -0.66, 0.042, 0.042)[0], 'f']
];
const onionBand = () => [[onion(), 'o'], [onionInset(), 'o'], ...onionBandHatch().map(h => [h, 'l'])];
const onionFill = () => [[onion(), 'o'], ...onionVertHatch().map(h => [h, 'l'])];


const leafPieces = (filled, hatch) => {
  const body = filled ? 'f' : 'o', line = filled ? 'w' : 'l';
  const parts = [[leaf(), body], [vein(), line]];
  if (hatch) for (const h of hatches()) parts.push([h, line]);
  return parts;
};

const NEWS = [
  { id: 'almond-o', label: 'Pointed petals (outline)', ar: 0.62, make: () => [[almond(), 'o']] },
  { id: 'almond-f', label: 'Pointed petals (filled)', ar: 0.62, make: () => [[almond(), 'f']] },
  { id: 'tip-o', label: 'Petal tips (outline)', ar: 0.58, make: () => [[tip(), 'o']] },
  { id: 'tip-f', label: 'Petal tips (filled)', ar: 0.58, make: () => [[tip(), 'f']] },
  { id: 'leaf-o', label: 'Leaves with vein (outline)', ar: 0.78, make: () => leafPieces(false, false) },
  { id: 'leaf-f', label: 'Leaves with vein (filled)', ar: 0.78, make: () => leafPieces(true, false) },
  { id: 'hatch-o', label: 'Leaves with hatch (outline)', ar: 0.78, make: () => leafPieces(false, true) },
  { id: 'hatch-f', label: 'Leaves with hatch (filled)', ar: 0.78, make: () => leafPieces(true, true) },
  { id: 'parch-o', label: 'Pointed arches (outline)', ar: 1, make: () => [[parch(), 'o']] },
  { id: 'parch-f', label: 'Pointed arches (filled)', ar: 1, make: () => [[parch(), 'f']] },
  { id: 'onion-o', label: 'Onion domes (outline)', ar: 0.83, make: () => [[onion(), 'o']] },
  { id: 'onion-f', label: 'Onion domes (filled)', ar: 0.83, make: () => [[onion(), 'f']] },
  { id: 'onion-dbl', label: 'Onion dome double outline', ar: 0.83, make: () => [[onion(), 'o'], [onionInset(), 'o']] },
  { id: 'onion-dots', label: 'Onion dome with dots', ar: 0.83, make: () => onionDots() },
  { id: 'onion-band', label: 'Onion dome with band hatch', ar: 0.83, make: () => onionBand() },
  { id: 'onion-hatch', label: 'Onion dome with hatch fill', ar: 0.83, make: () => onionFill() },
];

const after = LIST.findIndex(s => s.id === 'tear-in-f');
LIST.splice(after >= 0 ? after + 1 : LIST.length, 0, ...NEWS);
CVS.RING_PATTERNS = LIST.map(s => s.id);
CVS.refreshRingPatternGrid?.();
const grid = document.getElementById('rpGrid');
if (grid) grid.style.maxHeight = '420px';

const almostEq = (a, b, pad) => Math.abs(a - b) < pad;
const bboxR = o => { const b = G.bbox([o]); return b ? (b.w + b.h) / 4 : 0; };
const isGuide = o => o && !o.mcopy && o.ring === 'pattern-guide';

const hasMandalaGuide = () => {
  const st = CVS.mandalaState;
  if (!st) return false;
  if (st.live) return true;
  return S.objs.some(o => !o.mcopy && (o.gen === 'mandala' || (o.ring && o.ring !== 'pattern' && o.ring !== 'pattern-guide')));
};

const artworkRadius = (cx, cy) => {
  let hi = 0;
  for (const o of S.objs) {
    if (o.mcopy || isGuide(o) || o.ring === 'pattern') continue;
    if (!(o.gen === 'mandala' || o.ring)) continue;
    for (const sub of o.subs) for (const n of G.flatten(sub, 8)) hi = Math.max(hi, Math.hypot(n.x - cx, n.y - cy));
  }
  return hi;
};

const makeGuideCircle = (cx, cy, r) => {
  const ob = CVS.makeObj(G.ellipseSubs(cx, cy, r, r), 'Ring guide', { fill: 'none', stroke: '#4FA3E0', sw: 1.5, opacity: 0.85 });
  ob.ring = 'pattern-guide';
  CVS.symIgnore?.([ob]);
  S.objs.push(ob);
  S.sel = new Set([ob.id]);
  return ob;
};

const reuseGuide = (cx, cy, r, pad) => {
  const hit = S.objs.find(o => isGuide(o) && (() => {
    const b = G.bbox([o]);
    return b && Math.hypot(b.cx - cx, b.cy - cy) < pad && almostEq((b.w + b.h) / 4, r, pad);
  })());
  if (hit) { S.sel = new Set([hit.id]); return hit; }
  return makeGuideCircle(cx, cy, r);
};

CVS.resolveRingPatternTarget = () => {
  if (hasMandalaGuide() && CVS.mandalaKit) {
    const [cx, cy] = CVS.mandalaKit.centre();
    const R = Math.min(S.ab.w, S.ab.h) / 2;
    const k = Math.max(1, CVS.mandalaState.rings || 6);
    const rings = Array.from({ length: k }, (_, j) => R * (j + 1) / k);
    const pad = Math.max(8, R * 0.02);
    const used = S.objs.filter(isGuide).map(bboxR);
    const occupied = artworkRadius(cx, cy);
    const isUsed = r => used.some(u => almostEq(u, r, pad));
    const pick = rings.find(r => r > occupied + pad && !isUsed(r))
      || rings.filter(r => !isUsed(r)).pop()
      || rings[rings.length - 1];
    return reuseGuide(cx, cy, pick, pad);
  }
  const cx = S.ab.w / 2, cy = S.ab.h / 2, r = Math.min(S.ab.w, S.ab.h) * 0.35;
  const pad = Math.max(8, r * 0.02);
  const existing = S.objs.find(o => isGuide(o) && (() => {
    const b = G.bbox([o]);
    return b && Math.hypot(b.cx - cx, b.cy - cy) < pad;
  })());
  if (existing) { S.sel = new Set([existing.id]); return existing; }
  return makeGuideCircle(cx, cy, r);
};
})();
