/* Ring pattern petals & leaves (adds tiles to the Ring patterns panel; needs panels/ring-patterns.js).
   New brush strips, each in outline and filled: pointed almond petal, teardrop petal tip, leaf with a
   centre vein, leaf with angled hatch veins, and pointed arch/scallop. All are ordinary editable
   shapes, rotated to face outward, and they use the existing Count / Size % / Line / Side controls.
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
];

const after = LIST.findIndex(s => s.id === 'tear-in-f');
LIST.splice(after >= 0 ? after + 1 : LIST.length, 0, ...NEWS);
CVS.RING_PATTERNS = LIST.map(s => s.id);
CVS.refreshRingPatternGrid?.();
const grid = document.getElementById('rpGrid');
if (grid) grid.style.maxHeight = '360px';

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
