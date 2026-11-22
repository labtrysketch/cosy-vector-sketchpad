/* Pencil (N): freehand stroke, simplified (Ramer–Douglas–Peucker) and fitted with smooth bezier anchors.
   Smoothness 1–10 in the options bar. End near the start to close the shape. */
(() => {
let smooth = 5;
function rdp(pts, eps) {
  if (pts.length < 3) return pts.slice();
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(); let idx = -1, dmax = 0;
    const A = pts[a], B = pts[b], L = Math.hypot(B.x - A.x, B.y - A.y) || 1e-9;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((B.x - A.x) * (A.y - pts[i].y) - (A.x - pts[i].x) * (B.y - A.y)) / L; if (d > dmax) { dmax = d; idx = i; } }
    if (dmax > eps && idx > 0) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
CVS.pencilFit = (raw, tolDoc, closeDist) => {
  const G = CVS.G;
  let pts = raw.filter((p, i) => !i || Math.hypot(p.x - raw[i - 1].x, p.y - raw[i - 1].y) > tolDoc * 0.25);
  if (pts.length < 2) return null;
  const closed = pts.length > 4 && Math.hypot(pts[0].x - pts.at(-1).x, pts[0].y - pts.at(-1).y) < closeDist;
  let s;
  if (closed) { // RDP needs distinct endpoints: split the loop at the point farthest from the start
    let far = 0, fd = 0; pts.forEach((q, i) => { const d = Math.hypot(q.x - pts[0].x, q.y - pts[0].y); if (d > fd) { fd = d; far = i; } });
    s = rdp(pts.slice(0, far + 1), tolDoc).concat(rdp(pts.slice(far), tolDoc).slice(1));
  } else s = rdp(pts, tolDoc);
  if (closed && s.length > 3) s.pop();
  const sub = { closed: closed && s.length > 2, nodes: s.map(p => G.node(p.x, p.y)) };
  sub.nodes.forEach((n, i) => { if (sub.closed || (i > 0 && i < sub.nodes.length - 1)) G.autoSmooth(sub, i); });
  if (!sub.closed && sub.nodes.length > 1) { // ends: aim the single handle at the neighbour's handle
    const a = sub.nodes[0], b = sub.nodes[1], z = sub.nodes.at(-1), y = sub.nodes.at(-2);
    const t1 = b.hin || [b.x, b.y], t2 = y.hout || [y.x, y.y];
    a.hout = [a.x + (t1[0] - a.x) / 2, a.y + (t1[1] - a.y) / 2]; z.hin = [z.x + (t2[0] - z.x) / 2, z.y + (t2[1] - z.y) / 2];
  }
  return sub;
};
CVS.registerTool({
  id: 'pencil', name: 'Pencil', shortcut: 'n', shortcutLabel: 'N', order: 35, group: 'draw',
  icon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l1-5L16 4l4 4L9 19z"/><path d="M14 6l4 4"/></svg>',
  cursor: 'crosshair', dupPreview: false,
  hint: 'Drag to draw freehand · finish near the start to close · higher smoothness = fewer anchors · edit anchors with A',
  options(el) {
    el.innerHTML = `<label title="Higher = smoother, fewer anchor points">Smoothness <input type="range" id="pencilSmooth" min="1" max="10" step="1" value="${smooth}" style="width:90px"></label><span id="pencilSmoothVal">${smooth}</span>`;
    el.querySelector('#pencilSmooth').oninput = ev => { smooth = +ev.target.value; el.querySelector('#pencilSmoothVal').textContent = smooth; };
  },
  down(p) {
    const S = CVS.S, raw = [p];
    CVS.startDrag({
      move(q) { raw.push(q); CVS.renderOverlay(); },
      overlay() { return `<polyline points="${raw.map(r => r.x + ',' + r.y).join(' ')}" fill="none" stroke="${S.style.stroke === 'none' ? '#6B4A3A' : S.style.stroke}" stroke-width="${S.style.sw}" stroke-linecap="round" stroke-linejoin="round" opacity=".7" pointer-events="none"/>`; },
      up() {
        const sub = CVS.pencilFit(raw, CVS.px(0.6 + smooth * 0.9), CVS.px(14));
        if (!sub) return CVS.render();
        const o = CVS.makeObj([sub], 'Pencil path', { ...S.style, fill: sub.closed ? S.style.fill : 'none' });
        S.objs.push(o); S.sel = new Set([o.id]);
        CVS.status(`Pencil: ${raw.length} samples → ${sub.nodes.length} anchors${sub.closed ? ' (closed)' : ''}`); CVS.commit();
      },
    });
  },
});
})();
