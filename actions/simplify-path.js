/* Simplify Path — reduce anchor count while keeping the shape.
   1. Split each sub-path at corner anchors (turn angle > cornerAngle) and at open ends.
   2. Sample each run densely (exact bezier evaluation, ~1 sample per 2px, 8–48 per segment).
   3. Refit each run with Schneider's least-squares cubic fitting (Graphics Gems, 1990):
      chord-length params → fit → Newton reparameterise → split at worst point (smooth tangent kept).
   4. Pick the error tolerance by bisection (log scale) so the anchor count lands nearest the target %.
   Corners keep their exact position and stay sharp; nearly straight fits become straight segments.
   Registered as a right-click menu item + a Properties-panel button; preview + Apply/Cancel popover. */
(() => {
'use strict';
const { S, G, $ } = CVS;
const DEFAULTS = { keep: 50, corner: 35 };
const opts = { ...DEFAULTS };

/* ---------- vector helpers ---------- */
const sub_ = (a, b) => [a[0] - b[0], a[1] - b[1]], add = (a, b) => [a[0] + b[0], a[1] + b[1]], mulv = (a, k) => [a[0] * k, a[1] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1], len = a => Math.hypot(a[0], a[1]), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const unit = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l]; };
const ctrlOf = (a, b) => [[a.x, a.y], a.hout || [a.x, a.y], b.hin || [b.x, b.y], [b.x, b.y]];
const bez = (c, t) => G.bez(c, t);
const bezD = (c, t) => { const u = 1 - t; return add(add(mulv(sub_(c[1], c[0]), 3 * u * u), mulv(sub_(c[2], c[1]), 6 * u * t)), mulv(sub_(c[3], c[2]), 3 * t * t)); };
const bezDD = (c, t) => add(mulv(add(sub_(c[2], mulv(c[1], 2)), c[0]), 6 * (1 - t)), mulv(add(sub_(c[3], mulv(c[2], 2)), c[1]), 6 * t));
const startTan = c => { for (const i of [1, 2, 3]) { const d = sub_(c[i], c[0]); if (len(d) > 1e-9) return unit(d); } return [1, 0]; };
const endTan = c => { for (const i of [2, 1, 0]) { const d = sub_(c[3], c[i]); if (len(d) > 1e-9) return unit(d); } return [1, 0]; };

/* ---------- Schneider curve fitting ---------- */
function chordParams(P) { const u = [0]; for (let i = 1; i < P.length; i++) u.push(u[i - 1] + dist(P[i], P[i - 1])); const L = u.at(-1) || 1; return u.map(v => v / L); }
function genBezier(P, u, t1, t2) {
  const p0 = P[0], p3 = P.at(-1); let C00 = 0, C01 = 0, C11 = 0, X0 = 0, X1 = 0;
  for (let i = 0; i < P.length; i++) {
    const t = u[i], s = 1 - t, b0 = s * s * s, b1 = 3 * s * s * t, b2 = 3 * s * t * t, b3 = t * t * t;
    const A1 = mulv(t1, b1), A2 = mulv(t2, b2);
    C00 += dot(A1, A1); C01 += dot(A1, A2); C11 += dot(A2, A2);
    const tmp = sub_(P[i], add(mulv(p0, b0 + b1), mulv(p3, b2 + b3)));
    X0 += dot(A1, tmp); X1 += dot(A2, tmp);
  }
  const det = C00 * C11 - C01 * C01, seg = dist(p0, p3);
  let a1 = Math.abs(det) > 1e-12 ? (X0 * C11 - X1 * C01) / det : 0, a2 = Math.abs(det) > 1e-12 ? (C00 * X1 - C01 * X0) / det : 0;
  if (a1 < seg * 1e-6 || a2 < seg * 1e-6 || a1 > seg * 3 || a2 > seg * 3) a1 = a2 = seg / 3;
  return [p0, add(p0, mulv(t1, a1)), add(p3, mulv(t2, a2)), p3];
}
function maxError(P, c, u) {
  let m = 0, at = Math.floor(P.length / 2);
  for (let i = 1; i < P.length - 1; i++) { const d = dist(bez(c, u[i]), P[i]); if (d > m) { m = d; at = i; } }
  return [m, at];
}
function reparam(P, c, u) {
  return u.map((t, i) => { const d = sub_(bez(c, t), P[i]), d1 = bezD(c, t), d2 = bezDD(c, t), den = dot(d1, d1) + dot(d, d2); return den ? Math.max(0, Math.min(1, t - dot(d, d1) / den)) : t; });
}
function fitCubic(P, t1, t2, tol, out, depth = 0) {
  if (P.length === 2) { const d = dist(P[0], P[1]) / 3; out.push([P[0], add(P[0], mulv(t1, d)), add(P[1], mulv(t2, d)), P[1]]); return; }
  let u = chordParams(P), c = genBezier(P, u, t1, t2), [err, split] = maxError(P, c, u);
  if (err < tol) { out.push(c); return; }
  if (err < tol * 4) for (let k = 0; k < 20; k++) {
    u = reparam(P, c, u); c = genBezier(P, u, t1, t2); [err, split] = maxError(P, c, u);
    if (err < tol) { out.push(c); return; }
  }
  if (depth > 40 || P.length < 3) { out.push(c); return; }
  split = Math.max(1, Math.min(P.length - 2, split));
  let tc = unit(sub_(P[split - 1], P[split + 1]));
  if (!len(sub_(P[split - 1], P[split + 1]))) tc = unit([-(P[split][1] - P[split - 1][1]), P[split][0] - P[split - 1][0]]);
  fitCubic(P.slice(0, split + 1), t1, tc, tol, out, depth + 1);
  fitCubic(P.slice(split), mulv(tc, -1), t2, tol, out, depth + 1);
}

/* ---------- analysis: corners, runs, samples ---------- */
function isCorner(sub, i, cornerDeg) {
  const n = sub.nodes.length;
  if (!sub.closed && (i === 0 || i === n - 1)) return true;
  const a = sub.nodes[(i - 1 + n) % n], b = sub.nodes[i], c = sub.nodes[(i + 1) % n];
  const tin = endTan(ctrlOf(a, b)), tout = startTan(ctrlOf(b, c));
  const ang = Math.acos(Math.max(-1, Math.min(1, dot(tin, tout)))) * 180 / Math.PI;
  return ang > cornerDeg;
}
function sampleSeg(c) {
  const L = dist(c[0], c[1]) + dist(c[1], c[2]) + dist(c[2], c[3]), k = Math.max(8, Math.min(48, Math.ceil(L / 2))), pts = [];
  for (let i = 1; i <= k; i++) pts.push(bez(c, i / k));
  return pts;
}
function analyse(sub, cornerDeg) {
  const n = sub.nodes.length, segs = G.segments(sub);
  const corners = sub.nodes.map((_, i) => isCorner(sub, i, cornerDeg));
  let starts = corners.map((c, i) => c ? i : -1).filter(i => i >= 0);
  const loop = sub.closed && !starts.length;
  if (loop) starts = [0];
  const runs = [];
  for (let r = 0; r < starts.length; r++) {
    const s0 = starts[r];
    let e0 = sub.closed ? starts[(r + 1) % starts.length] : starts[r + 1];
    if (e0 === undefined) break;                      // open path: last corner is the end
    const pts = [[sub.nodes[s0].x, sub.nodes[s0].y]];
    let i = s0, firstC = null, lastC = null, count = 0;
    do {
      const c = ctrlOf(sub.nodes[i], sub.nodes[(i + 1) % n]);
      if (!firstC) firstC = c; lastC = c; pts.push(...sampleSeg(c)); i = (i + 1) % n; count++;
    } while (i !== e0 && count <= n);
    if (loop && count < n) { /* single-loop: keep going all the way round */ }
    runs.push({ pts, t1: startTan(firstC), t2: mulv(endTan(lastC), -1), from: s0, to: e0, segCount: count });
  }
  return { runs, corners, loop, segs: segs.length };
}

/* ---------- build a sub from fitted runs ---------- */
const straight = c => { const ch = sub_(c[3], c[0]), L = len(ch); if (L < 1e-9) return true; const nrm = [-ch[1] / L, ch[0] / L]; return Math.abs(dot(sub_(c[1], c[0]), nrm)) < L * 0.004 && Math.abs(dot(sub_(c[2], c[0]), nrm)) < L * 0.004; };
function buildSub(sub, an, fits) {
  const nodes = [];
  fits.forEach((curves, r) => {
    const run = an.runs[r];
    curves.forEach((c, k) => {
      const isStraight = straight(c);
      if (r === 0 && k === 0) nodes.push(G.node(c[0][0], c[0][1], null, null, an.corners[run.from] ? 'corner' : 'smooth'));
      const prev = nodes.at(-1); prev.hout = isStraight ? null : c[1];
      const endIsCorner = k === curves.length - 1 && an.corners[run.to];
      nodes.push(G.node(c[3][0], c[3][1], isStraight ? null : c[2], null, endIsCorner ? 'corner' : 'smooth'));
    });
  });
  if (sub.closed && nodes.length > 1) { const z = nodes.pop(); nodes[0].hin = z.hin; }
  nodes.forEach(n => { if (n.type === 'smooth' && !(n.hin && n.hout)) n.type = n.hin || n.hout ? 'smooth' : 'corner'; });
  return { closed: sub.closed, nodes };
}
function simplifySub(sub, tol, cornerDeg) {
  if (sub.nodes.length < 3) return G.clone(sub);
  const an = analyse(sub, cornerDeg);
  const fits = an.runs.map(r => { const out = []; fitCubic(r.pts, r.t1, r.t2, tol, out); return out; });
  const res = buildSub(sub, an, fits);
  /* Floor: closed shapes keep at least 4 anchors (so a circle stays round), never more than they started with. */
  const floor = sub.closed ? Math.min(4, sub.nodes.length) : 2;
  if (res.nodes.length < floor && tol > 1e-6) return simplifySub(sub, tol / 2, cornerDeg);
  return res;
}
/* Choose a tolerance so the total anchor count is as close as possible to target. */
function simplifyToTarget(subs, keepPct, cornerDeg) {
  const before = subs.reduce((a, s) => a + s.nodes.length, 0);
  const target = Math.max(1, Math.round(before * keepPct / 100));
  const bb = G.bbox([{ subs }]), diag = bb ? Math.hypot(bb.w, bb.h) || 1 : 1;
  const run = tol => { const r = subs.map(s => simplifySub(s, tol, cornerDeg)); return { subs: r, n: r.reduce((a, s) => a + s.nodes.length, 0), tol }; };
  let lo = Math.log(diag * 1e-5), hi = Math.log(diag * 0.5), best = null;
  for (let i = 0; i < 26; i++) {
    const mid = (lo + hi) / 2, r = run(Math.exp(mid));
    if (!best || Math.abs(r.n - target) < Math.abs(best.n - target) || (Math.abs(r.n - target) === Math.abs(best.n - target) && r.tol < best.tol)) best = r;
    if (r.n > target) lo = mid; else hi = mid;
  }
  if (best.n >= before) return { subs: subs.map(s => G.clone(s)), n: before, before, target, tol: 0, unchanged: true };
  return { ...best, before, target };
}
/* Deviation between two shapes: symmetric (Hausdorff-style) over dense samples, in document px. */
function densePts(subs, per = 60) { const pts = []; subs.forEach(s => { if (s.nodes.length) pts.push([s.nodes[0].x, s.nodes[0].y]); G.segments(s).forEach(([a, b]) => { const c = ctrlOf(a, b); for (let i = 1; i <= per; i++) pts.push(bez(c, i / per)); }); }); return pts; }
function distToPoly(p, Q) { let m = Infinity; for (let i = 0; i < Q.length - 1; i++) { const a = Q[i], b = Q[i + 1], ab = sub_(b, a), L2 = dot(ab, ab); let t = L2 ? dot(sub_(p, a), ab) / L2 : 0; t = Math.max(0, Math.min(1, t)); const d = dist(p, add(a, mulv(ab, t))); if (d < m) m = d; } return m; }
function measure(origSubs, newSubs) {
  const A = densePts(origSubs, 30), B = densePts(newSubs, 60), A2 = densePts(origSubs, 60), Bs = densePts(newSubs, 30);
  let max = 0, sum = 0; for (const p of A) { const d = distToPoly(p, B); max = Math.max(max, d); sum += d; }
  let max2 = 0; for (const p of Bs) max2 = Math.max(max2, distToPoly(p, A2));
  return { max: Math.max(max, max2), avg: sum / A.length };
}
CVS.simplify = { simplifySub, simplifyToTarget, measure, opts, DEFAULTS };

/* ---------- popover with live ghost preview ---------- */
let pop = null, targets = [], results = new Map();
const pathObjs = () => CVS.selObjs().filter(o => o.subs.some(s => s.nodes.length > 2));
function pvLayer() { let g = $('simplifyPv'); if (!g) { g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.id = 'simplifyPv'; g.setAttribute('pointer-events', 'none'); $('overlay').before(g); } return g; }
function recompute() {
  results.clear(); let before = 0, after = 0, mx = 0, sumAvg = 0;
  for (const o of targets) {
    const r = simplifyToTarget(o.subs, opts.keep, opts.corner); results.set(o.id, r);
    const m = measure(o.subs, r.subs); mx = Math.max(mx, m.max); sumAvg += m.avg; before += r.before; after += r.n;
  }
  const px = CVS.px;
  pvLayer().innerHTML = targets.map(o => {
    const r = results.get(o.id); const d = G.toD(r.subs);
    let h = `<path d="${d}" fill="none" stroke="#E58E96" stroke-width="${px(2.2)}" stroke-dasharray="${px(6)} ${px(3)}"/>`;
    r.subs.forEach(s => s.nodes.forEach(n => h += n.type === 'corner' ? `<rect x="${n.x - px(3.5)}" y="${n.y - px(3.5)}" width="${px(7)}" height="${px(7)}" fill="#E58E96"/>` : `<circle cx="${n.x}" cy="${n.y}" r="${px(3.5)}" fill="#E58E96"/>`));
    return h;
  }).join('');
  const st = { before, after, max: mx, avg: targets.length ? sumAvg / targets.length : 0 };
  if (pop) pop.querySelector('.sp-stats').innerHTML = `Before <b>${before}</b> points → After <b>${after}</b> points<br><span>max deviation ${st.max.toFixed(2)} px · avg ${st.avg.toFixed(2)} px</span>`;
  CVS.simplify.last = st;
  return st;
}
function closePop() { if (!pop) return; pop.remove(); pop = null; targets = []; pvLayer().innerHTML = ''; document.removeEventListener('keydown', popKeys, true); }
function apply() {
  if (!pop) return;
  let n = 0; for (const o of targets) { const r = results.get(o.id); if (r && !r.unchanged) { o.subs = r.subs; n++; } }
  const st = CVS.simplify.last; closePop(); S.psel.clear(); CVS.commit();
  CVS.toast(n ? `Simplified: ${st.before} → ${st.after} points ✨` : 'Already as simple as it gets 🌸'); CVS.status(`Simplify: ${st.before} → ${st.after} points, max deviation ${st.max.toFixed(2)} px`);
}
const popKeys = e => { if (!pop) return; if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); closePop(); } else if (e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); apply(); } };
function open(x, y) {
  closePop(); targets = pathObjs();
  if (!targets.length) return CVS.toast('Select a path with 3+ points first');
  pop = document.createElement('div'); pop.className = 'simplify-pop'; pop.id = 'simplifyPop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Simplify path');
  pop.innerHTML = `<div class="sp-title">✂ Simplify path</div>
    <label class="sp-row" title="Roughly what share of the anchor points to keep">Keep <input type="range" id="spKeep" min="5" max="95" step="1" value="${opts.keep}"><span id="spKeepVal">${opts.keep}%</span></label>
    <label class="sp-row" title="Points that turn more sharply than this stay as sharp corners">Corner angle <input type="number" id="spCorner" min="1" max="179" value="${opts.corner}">°</label>
    <div class="sp-stats"></div>
    <div class="sp-btns"><button id="spCancel">Cancel</button><button id="spApply" class="primary">Apply</button></div>`;
  document.body.appendChild(pop);
  const r = pop.getBoundingClientRect(), pad = 8;
  pop.style.left = Math.max(pad, Math.min(x, innerWidth - r.width - pad)) + 'px'; pop.style.top = Math.max(pad, Math.min(y, innerHeight - r.height - pad)) + 'px';
  pop.querySelector('#spKeep').addEventListener('input', e => { opts.keep = +e.target.value; pop.querySelector('#spKeepVal').textContent = opts.keep + '%'; recompute(); });
  pop.querySelector('#spCorner').addEventListener('input', e => { opts.corner = Math.max(1, Math.min(179, +e.target.value || DEFAULTS.corner)); recompute(); });
  pop.querySelector('#spCancel').onclick = closePop; pop.querySelector('#spApply').onclick = apply;
  document.addEventListener('keydown', popKeys, true);
  recompute(); pop.querySelector('#spApply').focus({ preventScroll: true });
  return pop;
}
CVS.simplify.open = open; CVS.simplify.close = closePop; CVS.simplify.apply = apply;
const openNearCanvas = () => { const r = $('canvas').getBoundingClientRect(); open(r.right - 290, r.top + 14); };

/* right-click menu item */
CVS.registerMenuItem({ id: 'simplify', section: 'path', order: 1, label: 'Simplify path…',
  icon: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 17c2-6 4-6 6-2s4 4 6-2 4-6 6-2"/><circle cx="3" cy="17" r="1.5" fill="currentColor"/><circle cx="12" cy="15" r="1.5" fill="currentColor"/><circle cx="21" cy="13" r="1.5" fill="currentColor"/></svg>',
  enabled: () => pathObjs().length > 0, run: c => open(c.e.clientX + 12, c.e.clientY - 20) });
/* Properties panel button */
const btn = document.createElement('div'); btn.className = 'row2';
btn.innerHTML = '<button id="simplifyBtn" title="Reduce anchor points on the selected path(s)">✂ Simplify path…</button>';
$('againBtn').parentElement.after(btn); btn.querySelector('button').onclick = openNearCanvas;
})();
