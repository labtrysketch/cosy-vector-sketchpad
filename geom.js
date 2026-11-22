/* Vector geometry helpers for the Cosy Vector Sketchpad.
   A path object holds subs: [{closed, nodes:[{x,y,hin:[x,y]|null,hout:[x,y]|null,type:'corner'|'smooth'}]}]
   Handles are stored in absolute coordinates. */
(function (G) {
'use strict';
const K = 0.5522847498;
G.clone = o => JSON.parse(JSON.stringify(o));
G.node = (x, y, hin = null, hout = null, type = 'corner') => ({ x, y, hin, hout, type });

/* ---- matrices [a,b,c,d,e,f] : x' = a x + c y + e ; y' = b x + d y + f ---- */
G.I = () => [1, 0, 0, 1, 0, 0];
G.mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
G.T = (x, y) => [1, 0, 0, 1, x, y];
G.R = (deg, cx = 0, cy = 0) => { const r = deg * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); return G.mul(G.T(cx, cy), G.mul([c, s, -s, c, 0, 0], G.T(-cx, -cy))); };
G.S = (sx, sy, cx = 0, cy = 0) => G.mul(G.T(cx, cy), G.mul([sx, 0, 0, sy, 0, 0], G.T(-cx, -cy)));
G.ap = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
G.applyMat = (obj, m) => {
  for (const s of obj.subs) for (const n of s.nodes) {
    [n.x, n.y] = G.ap(m, n.x, n.y);
    if (n.hin) n.hin = G.ap(m, ...n.hin);
    if (n.hout) n.hout = G.ap(m, ...n.hout);
  }
  return obj;
};

/* ---- segments ---- */
G.segments = sub => {
  const out = [], n = sub.nodes.length;
  for (let i = 0; i < n - 1 + (sub.closed ? 1 : 0); i++) out.push([sub.nodes[i], sub.nodes[(i + 1) % n], i]);
  return out;
};
const isCurve = (a, b) => !!(a.hout || b.hin);
const ctrl = (a, b) => [[a.x, a.y], a.hout || [a.x, a.y], b.hin || [b.x, b.y], [b.x, b.y]];
G.bez = (p, t) => {
  const u = 1 - t;
  return [u * u * u * p[0][0] + 3 * u * u * t * p[1][0] + 3 * u * t * t * p[2][0] + t * t * t * p[3][0],
          u * u * u * p[0][1] + 3 * u * u * t * p[1][1] + 3 * u * t * t * p[2][1] + t * t * t * p[3][1]];
};
const f = n => Math.round(n * 1000) / 1000;
G.toD = subs => subs.map(s => {
  if (!s.nodes.length) return '';
  let d = `M${f(s.nodes[0].x)} ${f(s.nodes[0].y)}`;
  for (const [a, b] of G.segments(s)) {
    if (isCurve(a, b)) { const c = ctrl(a, b); d += `C${f(c[1][0])} ${f(c[1][1])} ${f(c[2][0])} ${f(c[2][1])} ${f(b.x)} ${f(b.y)}`; }
    else d += `L${f(b.x)} ${f(b.y)}`;
  }
  return d + (s.closed ? 'Z' : '');
}).join(' ');
G.bbox = objs => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x, y) => { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; };
  for (const o of objs) for (const s of o.subs) {
    s.nodes.forEach(n => add(n.x, n.y));
    for (const [a, b] of G.segments(s)) if (isCurve(a, b)) { const c = ctrl(a, b); for (let t = 0.05; t < 1; t += 0.05) add(...G.bez(c, t)); }
  }
  if (x0 === Infinity) return null;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
};

/* ---- shapes ---- */
G.rectSubs = (x, y, w, h) => [{ closed: true, nodes: [G.node(x, y), G.node(x + w, y), G.node(x + w, y + h), G.node(x, y + h)] }];
G.ellipseSubs = (cx, cy, rx, ry) => {
  const kx = rx * K, ky = ry * K;
  return [{ closed: true, nodes: [
    G.node(cx, cy - ry, [cx - kx, cy - ry], [cx + kx, cy - ry], 'smooth'),
    G.node(cx + rx, cy, [cx + rx, cy - ky], [cx + rx, cy + ky], 'smooth'),
    G.node(cx, cy + ry, [cx + kx, cy + ry], [cx - kx, cy + ry], 'smooth'),
    G.node(cx - rx, cy, [cx - rx, cy + ky], [cx - rx, cy - ky], 'smooth')] }];
};

/* ---- point editing ---- */
G.nearestOnSub = (sub, px, py) => {
  let best = null;
  for (const [a, b, i] of G.segments(sub)) {
    const c = ctrl(a, b);
    let bt = 0, bd = Infinity;
    for (let k = 0; k <= 60; k++) { const t = k / 60, q = G.bez(c, t), d = (q[0] - px) ** 2 + (q[1] - py) ** 2; if (d < bd) { bd = d; bt = t; } }
    for (let step = 1 / 120; step > 1e-5; step /= 2) for (const t of [bt - step, bt + step]) {
      if (t < 0 || t > 1) continue; const q = G.bez(c, t), d = (q[0] - px) ** 2 + (q[1] - py) ** 2; if (d < bd) { bd = d; bt = t; }
    }
    if (!best || bd < best.d2) best = { i, t: bt, d2: bd, pt: G.bez(c, bt) };
  }
  return best;
};
/* Split segment i at t, keeping the curve's exact shape (de Casteljau). */
G.insertNode = (sub, i, t) => {
  const n = sub.nodes.length, a = sub.nodes[i], b = sub.nodes[(i + 1) % n];
  const lerp = (p, q) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  let nn;
  if (!isCurve(a, b)) { const p = lerp([a.x, a.y], [b.x, b.y]); nn = G.node(p[0], p[1]); }
  else {
    const [p0, p1, p2, p3] = ctrl(a, b);
    const p01 = lerp(p0, p1), p12 = lerp(p1, p2), p23 = lerp(p2, p3), p012 = lerp(p01, p12), p123 = lerp(p12, p23), m = lerp(p012, p123);
    a.hout = p01; b.hin = p23; nn = G.node(m[0], m[1], p012, p123, 'smooth');
  }
  sub.nodes.splice(i + 1, 0, nn);
  return i + 1;
};
G.autoSmooth = (sub, i) => {
  const n = sub.nodes.length, nd = sub.nodes[i];
  const prev = sub.nodes[(i - 1 + n) % n], next = sub.nodes[(i + 1) % n];
  const hasPrev = sub.closed || i > 0, hasNext = sub.closed || i < n - 1;
  let dx = (hasNext ? next.x : nd.x) - (hasPrev ? prev.x : nd.x), dy = (hasNext ? next.y : nd.y) - (hasPrev ? prev.y : nd.y);
  const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
  const lp = hasPrev ? Math.hypot(nd.x - prev.x, nd.y - prev.y) / 3 : 0, ln = hasNext ? Math.hypot(next.x - nd.x, next.y - nd.y) / 3 : 0;
  nd.hin = hasPrev ? [nd.x - dx * lp, nd.y - dy * lp] : null;
  nd.hout = hasNext ? [nd.x + dx * ln, nd.y + dy * ln] : null;
  nd.type = 'smooth';
};

/* ---- flatten + offset path (approximate) ---- */
G.flatten = (sub, steps = 10) => {
  const pts = [];
  const push = (x, y, corner) => { const l = pts[pts.length - 1]; if (l && Math.abs(l.x - x) < 1e-6 && Math.abs(l.y - y) < 1e-6) { l.corner = l.corner || corner; return; } pts.push({ x, y, corner }); };
  const segs = G.segments(sub);
  if (!segs.length) return sub.nodes.map(n => ({ x: n.x, y: n.y, corner: true }));
  push(sub.nodes[0].x, sub.nodes[0].y, sub.nodes[0].type !== 'smooth');
  for (const [a, b] of segs) {
    if (isCurve(a, b)) { const c = ctrl(a, b); for (let k = 1; k < steps; k++) { const q = G.bez(c, k / steps); push(q[0], q[1], false); } }
    push(b.x, b.y, b.type !== 'smooth' || !isCurve(a, b));
  }
  if (sub.closed && pts.length > 1) { const a = pts[0], z = pts[pts.length - 1]; if (Math.hypot(a.x - z.x, a.y - z.y) < 1e-6) { a.corner = a.corner && z.corner; pts.pop(); } }
  return pts;
};
const area = pts => { let s = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += a.x * b.y - b.x * a.y; } return s / 2; };
function offsetPoly(pts, d, closed, miterLimit) {
  const n = pts.length, out = [];
  const edge = i => { const a = pts[i], b = pts[(i + 1) % n]; const L = Math.hypot(b.x - a.x, b.y - a.y) || 1; const nx = (b.y - a.y) / L, ny = -(b.x - a.x) / L; return { a: [a.x + nx * d, a.y + ny * d], b: [b.x + nx * d, b.y + ny * d], dir: [(b.x - a.x) / L, (b.y - a.y) / L] }; };
  const ne = closed ? n : n - 1, E = []; for (let i = 0; i < ne; i++) E.push(edge(i));
  for (let i = 0; i < n; i++) {
    const e1 = closed ? E[(i - 1 + n) % n] : E[i - 1], e2 = closed ? E[i] : E[i];
    const src = pts[i];
    if (!e1) { out.push({ x: e2.a[0], y: e2.a[1], corner: true }); continue; }
    if (!e2) { out.push({ x: e1.b[0], y: e1.b[1], corner: true }); continue; }
    const cr = e1.dir[0] * e2.dir[1] - e1.dir[1] * e2.dir[0];
    if (Math.abs(cr) < 1e-4) { out.push({ x: e2.a[0], y: e2.a[1], corner: src.corner }); continue; }
    // intersect the two offset lines
    const t = ((e2.a[0] - e1.a[0]) * e2.dir[1] - (e2.a[1] - e1.a[1]) * e2.dir[0]) / cr;
    const ix = e1.a[0] + e1.dir[0] * t, iy = e1.a[1] + e1.dir[1] * t;
    if (Math.hypot(ix - src.x, iy - src.y) > Math.abs(d) * miterLimit) { // bevel
      out.push({ x: e1.b[0], y: e1.b[1], corner: true }, { x: e2.a[0], y: e2.a[1], corner: true });
    } else out.push({ x: ix, y: iy, corner: src.corner });
  }
  return out;
}
G.offsetSub = (sub, d, miterLimit = 4) => {
  const pts = G.flatten(sub, 10);
  if (pts.length < 2) return G.clone(sub);
  let out = offsetPoly(pts, d, sub.closed, miterLimit);
  if (sub.closed) { // make positive distance mean "outward"
    const grows = Math.abs(area(out)) > Math.abs(area(pts));
    if (grows !== (d > 0)) out = offsetPoly(pts, -d, true, miterLimit);
  }
  const res = { closed: sub.closed, nodes: out.map(p => G.node(p.x, p.y)) };
  // smooth the points that came from curves (Catmull-Rom style handles)
  out.forEach((p, i) => { if (!p.corner) G.autoSmooth(res, i); });
  return res;
};

/* ---- SVG path data parser (M L H V C S Q T A Z, abs + rel) ---- */
function arcToCubics(x1, y1, rx, ry, phi, fa, fs, x2, y2) {
  if (!rx || !ry) return [[x1, y1, x2, y2, x2, y2]];
  rx = Math.abs(rx); ry = Math.abs(ry);
  const r = phi * Math.PI / 180, cs = Math.cos(r), sn = Math.sin(r);
  const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2, x1p = cs * dx + sn * dy, y1p = -sn * dx + cs * dy;
  let lam = x1p * x1p / (rx * rx) + y1p * y1p / (ry * ry); if (lam > 1) { rx *= Math.sqrt(lam); ry *= Math.sqrt(lam); }
  const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p, den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  let co = Math.sqrt(Math.max(0, num / den)); if (fa === fs) co = -co;
  const cxp = co * rx * y1p / ry, cyp = -co * ry * x1p / rx;
  const cx = cs * cxp - sn * cyp + (x1 + x2) / 2, cy = sn * cxp + cs * cyp + (y1 + y2) / 2;
  const ang = (ux, uy, vx, vy) => { const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy); return a; };
  let t1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry), dt = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (!fs && dt > 0) dt -= 2 * Math.PI; if (fs && dt < 0) dt += 2 * Math.PI;
  const segs = Math.ceil(Math.abs(dt) / (Math.PI / 2)), out = [], dd = dt / segs, k = 4 / 3 * Math.tan(dd / 4);
  const pt = t => [cx + rx * Math.cos(t) * cs - ry * Math.sin(t) * sn, cy + rx * Math.cos(t) * sn + ry * Math.sin(t) * cs];
  const dv = t => [-rx * Math.sin(t) * cs - ry * Math.cos(t) * sn, -rx * Math.sin(t) * sn + ry * Math.cos(t) * cs];
  for (let i = 0; i < segs; i++) {
    const a = t1 + i * dd, b = a + dd, p0 = pt(a), p3 = pt(b), d0 = dv(a), d3 = dv(b);
    out.push([p0[0] + k * d0[0], p0[1] + k * d0[1], p3[0] - k * d3[0], p3[1] - k * d3[1], p3[0], p3[1]]);
  }
  return out;
}
G.parseD = d => {
  const tok = d.match(/[MmLlHhVvCcSsQqTtAaZz]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) || [];
  const subs = []; let sub = null, i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0, lc = null, lq = null;
  const num = () => parseFloat(tok[i++]);
  const last = () => sub.nodes[sub.nodes.length - 1];
  const start = (nx, ny) => { sub = { closed: false, nodes: [G.node(nx, ny)] }; subs.push(sub); sx = nx; sy = ny; };
  const line = (nx, ny) => { if (!sub) start(x, y); sub.nodes.push(G.node(nx, ny)); };
  const cubic = (c1x, c1y, c2x, c2y, nx, ny) => { if (!sub) start(x, y); last().hout = [c1x, c1y]; sub.nodes.push(G.node(nx, ny, [c2x, c2y])); };
  while (i < tok.length) {
    if (/[a-z]/i.test(tok[i])) cmd = tok[i++];
    const rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase(), ox = rel ? x : 0, oy = rel ? y : 0;
    if (C === 'Z') { if (sub) { sub.closed = true; const a = sub.nodes[0], z = last(); if (sub.nodes.length > 1 && Math.abs(a.x - z.x) < 1e-6 && Math.abs(a.y - z.y) < 1e-6) { a.hin = z.hin; sub.nodes.pop(); } } x = sx; y = sy; sub = null; lc = lq = null; continue; }
    if (i >= tok.length || /[a-z]/i.test(tok[i])) { i++; continue; }
    if (C === 'M') { x = ox + num(); y = oy + num(); start(x, y); cmd = rel ? 'l' : 'L'; lc = lq = null; continue; }
    if (C === 'L') { x = ox + num(); y = oy + num(); line(x, y); lc = lq = null; }
    else if (C === 'H') { x = ox + num(); line(x, y); lc = lq = null; }
    else if (C === 'V') { y = oy + num(); line(x, y); lc = lq = null; }
    else if (C === 'C') { const a = [ox + num(), oy + num(), ox + num(), oy + num(), ox + num(), oy + num()]; cubic(...a); lc = [a[2], a[3]]; x = a[4]; y = a[5]; lq = null; }
    else if (C === 'S') { const r = lc ? [2 * x - lc[0], 2 * y - lc[1]] : [x, y]; const a = [ox + num(), oy + num(), ox + num(), oy + num()]; cubic(r[0], r[1], ...a); lc = [a[0], a[1]]; x = a[2]; y = a[3]; lq = null; }
    else if (C === 'Q' || C === 'T') {
      const q = C === 'Q' ? [ox + num(), oy + num()] : (lq ? [2 * x - lq[0], 2 * y - lq[1]] : [x, y]);
      const nx = ox + num(), ny = oy + num();
      cubic(x + 2 / 3 * (q[0] - x), y + 2 / 3 * (q[1] - y), nx + 2 / 3 * (q[0] - nx), ny + 2 / 3 * (q[1] - ny), nx, ny);
      lq = q; lc = null; x = nx; y = ny;
    } else if (C === 'A') {
      const rx = num(), ry = num(), ph = num(), fa = num(), fs = num(), nx = ox + num(), ny = oy + num();
      for (const c of arcToCubics(x, y, rx, ry, ph, fa, fs, nx, ny)) cubic(...c);
      x = nx; y = ny; lc = lq = null;
    } else i++;
  }
  // mark nodes whose handles are collinear as smooth
  subs.forEach(s => s.nodes.forEach(n => {
    if (n.hin && n.hout) { const a = Math.atan2(n.y - n.hin[1], n.x - n.hin[0]), b = Math.atan2(n.hout[1] - n.y, n.hout[0] - n.x); if (Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < 0.03) n.type = 'smooth'; }
  }));
  return subs.filter(s => s.nodes.length);
};
})(window.VG = {});
