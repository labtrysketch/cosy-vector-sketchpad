/* Snap lines to outline — extend or trim each selected straight line so its outer end
   lands exactly on the innermost enclosing closed path (the inner outline of a leaf).
   Select a leaf group, or a set of lines plus a closed shape, then run Object ▾ →
   Snap lines to outline, the button in the Petal composer, or Shift+L. One undo step. */
(() => {
'use strict';
const { S, G } = CVS;

const atNode = (n, h) => !h || Math.hypot(h[0] - n.x, h[1] - n.y) < 1e-6;
const isStraight = o => {
  if (!o || o.hidden || o.locked) return false;
  const s = o.subs && o.subs[0];
  return !!(s && o.subs.length === 1 && !s.closed && s.nodes.length === 2 && s.nodes.every(n => atNode(n, n.hin) && atNode(n, n.hout)));
};
const closedOf = o => (o.subs || []).filter(s => s.closed && s.nodes.length >= 3);
const polyOf = sub => {
  const p = G.flatten(sub, 80);
  if (p.length && (p[0].x !== p[p.length - 1].x || p[0].y !== p[p.length - 1].y)) p.push({ x: p[0].x, y: p[0].y });
  return p;
};
const area = pts => { let s = 0; for (let i = 0; i < pts.length - 1; i++) s += pts[i].x * pts[i + 1].y - pts[i + 1].x * pts[i].y; return s / 2; };
const inPoly = (pts, p) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / ((b.y - a.y) || 1e-12) + a.x) c = !c; } return c; };
const distSeg = (p, a, b) => {
  const ex = b.x - a.x, ey = b.y - a.y, L = ex * ex + ey * ey || 1, t = Math.max(0, Math.min(1, ((p.x - a.x) * ex + (p.y - a.y) * ey) / L));
  return Math.hypot(p.x - (a.x + t * ex), p.y - (a.y + t * ey));
};
const distPoly = (pts, p) => { let best = Infinity; for (let i = 0; i < pts.length - 1; i++) best = Math.min(best, distSeg(p, pts[i], pts[i + 1])); return best; };
const hitsOn = (pts, F, D) => {
  const hits = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], ex = b.x - a.x, ey = b.y - a.y, den = D.x * ey - D.y * ex; if (Math.abs(den) < 1e-12) continue;
    const rx = a.x - F.x, ry = a.y - F.y, t = (rx * ey - ry * ex) / den, u = (rx * D.y - ry * D.x) / den;
    if (u >= -1e-9 && u <= 1 + 1e-9) hits.push({ t, x: F.x + D.x * t, y: F.y + D.y * t });
  }
  hits.sort((a, b) => a.t - b.t); return hits;
};

/* the selection, plus every object that shares a group with something selected */
const pack = () => {
  const sel = CVS.selObjs().filter(o => !o.hidden);
  const gids = new Set(sel.map(o => o.group).filter(Boolean));
  return gids.size ? S.objs.filter(o => !o.hidden && (gids.has(o.group) || sel.includes(o))) : sel;
};
const canSnap = () => { const objs = pack(); return objs.some(isStraight) && objs.some(o => closedOf(o).length); };

const setPt = (n, x, y) => {
  const dx = x - n.x, dy = y - n.y; if (Math.hypot(dx, dy) < 1e-9) return false;
  if (n.hin) n.hin = [n.hin[0] + dx, n.hin[1] + dy];
  if (n.hout) n.hout = [n.hout[0] + dx, n.hout[1] + dy];
  n.x = x; n.y = y; return true;
};

CVS.snapLinesToOutline = () => {
  const objs = pack(), lines = objs.filter(isStraight), outlines = [];
  for (const o of objs) for (const s of closedOf(o)) { const poly = polyOf(s); if (poly.length > 3) outlines.push({ poly, area: area(poly) }); }
  if (!lines.length || !outlines.length) { CVS.toast('Select a leaf group, or some lines plus a closed outline'); return 0; }
  const bb = G.bbox(objs), sc = Math.max(3, Math.hypot(bb.w, bb.h) * 0.015);
  const enclosing = p => {
    const hit = outlines.filter(o => inPoly(o.poly, p));
    return hit.length ? hit.reduce((a, b) => Math.abs(a.area) <= Math.abs(b.area) ? a : b) : null;
  };
  let moved = 0;
  for (const line of lines) {
    const nds = line.subs[0].nodes, A = nds[0], B = nds[1], mid = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
    const env = enclosing(mid) || enclosing(A) || enclosing(B); if (!env) continue;
    const F = { x: A.x, y: A.y }, D = { x: B.x - A.x, y: B.y - A.y }, hits = hitsOn(env.poly, F, D);
    const hA = hits.filter(h => h.t < 0.5).pop(), hB = hits.find(h => h.t > 0.5);
    const others = lines.filter(l => l !== line);
    // "on another vein" allows a slightly extended midrib, so a start near the tip still counts after the midrib was shortened
    const near = p => others.some(l => {
      const P = l.subs[0].nodes[0], Q = l.subs[0].nodes[1], ex = Q.x - P.x, ey = Q.y - P.y, L = ex * ex + ey * ey || 1;
      const t = ((p.x - P.x) * ex + (p.y - P.y) * ey) / L; if (t < -0.2 || t > 1.2) return false;
      return Math.hypot(p.x - (P.x + t * ex), p.y - (P.y + t * ey)) < sc;
    });
    const dA = distPoly(env.poly, A), dB = distPoly(env.poly, B);
    const intA = inPoly(env.poly, A) ? dA : -dA, intB = inPoly(env.poly, B) ? dB : -dB;
    // a centre vein: both ends similarly deep inside, with an outline hit on each side → snap both
    const similar = hA && hB && Math.min(intA, intB) > sc && Math.min(intA, intB) / (Math.max(intA, intB) || 1) > 0.55;
    // an end that sits on another vein (the midrib) is never moved, even if both ends look 'similarly deep'
    const holdA = (near(A) && !near(B)) || (!similar && intA > intB);
    const holdB = (near(B) && !near(A)) || (!similar && intB > intA);
    let did = false;
    if (!holdA && hA && setPt(A, hA.x, hA.y)) did = true;
    if (!holdB && hB && setPt(B, hB.x, hB.y)) did = true;
    if (did) moved++;
  }
  if (moved) { CVS.commit(); CVS.toast(`Snapped ${moved} line${moved === 1 ? '' : 's'} to the outline`); CVS.status('Veins now meet the outline — Undo if you want them back'); }
  else CVS.toast('No lines needed snapping');
  return moved;
};

const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
CVS.registerObjectMenuItem({
  id: 'obj-snap-lines',
  label: 'Snap lines to outline',
  key: isMac ? '⇧L' : 'Shift+L',
  enabled: canSnap,
  run: () => CVS.snapLinesToOutline(),
});
CVS.registerShortcut({ id: 'snap-lines', keys: 'Shift+L', run: () => CVS.snapLinesToOutline() });
})();
