/* Curvature (Shift+~): Illustrator-style. Click to place points and the path bends smoothly through all of them
   (handles are calculated for you). Alt-click places a corner point, double-click a point toggles corner/smooth,
   drag a point to reshape, click a segment to insert a point, click the first point to close,
   Backspace removes the last point, Enter/Esc finishes. */
(() => {
const { S, G } = CVS;
let cur = null, hover = null, lastDown = null;
const obj = () => cur && CVS.byId(cur);
/* recompute handles: smooth points get auto tangents, open ends take a natural (half-length) handle */
const resmooth = CVS.curvatureSmooth = s => {
  const ns = s.nodes, n = ns.length;
  ns.forEach((nd, i) => { if (nd.type === 'corner' || n < 3) { nd.hin = nd.hout = null; } else G.autoSmooth(s, i); });
  if (!s.closed && n >= 3) {
    const end = (i, j, w) => { const nd = ns[i], nb = ns[j], h = nb[w]; nd.hin = nd.hout = null; if (nd.type === 'corner' || !h) return; const hh = [nd.x + (h[0] - nd.x) * 0.5, nd.y + (h[1] - nd.y) * 0.5]; if (i === 0) nd.hout = hh; else nd.hin = hh; };
    end(0, 1, 'hin'); end(n - 1, n - 2, 'hout');
  }
  if (n < 3) ns.forEach(nd => { if (nd.type !== 'corner') nd.type = 'smooth'; });
};
const nearNode = (s, p, tol = 9) => { let bi = -1, bd = Infinity; s.nodes.forEach((n, i) => { const d = Math.hypot(n.x - p.x, n.y - p.y) * S.view.z; if (d < tol && d < bd) { bd = d; bi = i; } }); return bi; };
const finish = close => {
  const o = obj();
  if (o) { const s = o.subs[0]; if (close && s.nodes.length > 2) { s.closed = true; resmooth(s); } if (s.nodes.length < 2) S.objs = S.objs.filter(x => x !== o); }
  const had = !!cur; cur = null; hover = null; if (had) CVS.commit();
};
const toggle = (o, si, i) => { const s = o.subs[si], n = s.nodes[i]; n.type = n.type === 'corner' ? 'smooth' : 'corner'; resmooth(s); };
const toggleAt = p => {
  const list = obj() ? [obj()] : CVS.selObjs().filter(x => !x.text);
  for (const o of list) for (let si = 0; si < o.subs.length; si++) { const i = nearNode(o.subs[si], p); if (i >= 0) { toggle(o, si, i); if (o.id !== cur) CVS.commit(); else CVS.render(); CVS.status(`Point is now ${o.subs[si].nodes[i].type}`); return true; } }
  return false;
};
CVS.registerTool({
  id: 'curvature', name: 'Curvature', shortcut: ['Shift+~', 'Shift+`'], shortcutLabel: 'Shift+~', order: 32, group: 'draw',
  icon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 18C7 6 17 6 20 18"/><circle cx="4" cy="18" r="1.6" fill="currentColor"/><circle cx="12" cy="9" r="1.6" fill="currentColor"/><circle cx="20" cy="18" r="1.6" fill="currentColor"/></svg>',
  cursor: 'crosshair', showPoints: 'selected', keepPointSelection: true,
  hint: 'Click points — the curve flows through them · Alt-click = corner · double-click a point = corner/smooth · drag points to reshape · click the first point to close · Enter/Esc finishes',
  menu: [
    { id: 'cv-finish', order: 1, label: 'Finish path (open)', shortcut: 'Enter', enabled: () => !!cur, run: () => finish(false) },
    { id: 'cv-close', order: 2, label: 'Close path', enabled: () => (obj()?.subs[0].nodes.length || 0) > 2, run: () => finish(true) },
    { id: 'cv-toggle', order: 3, label: 'Toggle corner / smooth', when: c => !!c.pointKey, run: c => { const k = CVS.parseKey(c.pointKey); if (k.o) { toggle(k.o, k.s, k.n); CVS.commit(); } } },
    { id: 'cv-undo-pt', order: 4, label: 'Remove last point', shortcut: '⌫', enabled: () => (obj()?.subs[0].nodes.length || 0) > 1, run: () => { const s = obj().subs[0]; s.nodes.pop(); resmooth(s); CVS.render(); } },
  ],
  deactivate() { finish(false); },
  down(p, e) {
    // our own double-click test (the browser's dblclick is unreliable here because the overlay redraws under the pointer)
    const now = performance.now(), dbl = lastDown && now - lastDown.t < 400 && Math.hypot(p.x - lastDown.x, p.y - lastDown.y) * S.view.z < 6;
    lastDown = dbl ? null : { t: now, x: p.x, y: p.y };
    if (dbl && toggleAt(p)) return;
    let o = obj();
    // reshape: drag any point of the path being drawn (or of a selected path)
    const targets = o ? [o] : CVS.selObjs().filter(x => !x.text);
    for (const t of targets) for (let si = 0; si < t.subs.length; si++) {
      const s = t.subs[si], i = nearNode(s, p);
      if (i < 0) continue;
      const n = s.nodes[i]; let moved = false;
      S.psel = new Set([CVS.ptKey(t.id, si, i)]);
      CVS.startDrag({
        move(q) { if (!moved && Math.hypot(q.x - p.x, q.y - p.y) * S.view.z < 3) return; moved = true; q = CVS.snapPoint(q); n.x = q.x; n.y = q.y; resmooth(s); CVS.render(); },
        up() { if (!moved && t === o && i === 0 && s.nodes.length > 2 && !s.closed) { finish(true); CVS.status('Path closed'); return; } if (moved && t !== o) CVS.commit(); else CVS.render(); },
      });
      CVS.render(); return;
    }
    if (o) {   // click on a segment of the path in progress = insert a point there
      const s = o.subs[0], r = s.nodes.length > 1 && G.nearestOnSub(s, p.x, p.y);
      if (r && Math.sqrt(r.d2) * S.view.z < 6) { const ni = G.insertNode(s, r.i, r.t); s.nodes[ni].type = 'smooth'; resmooth(s); S.psel = new Set([CVS.ptKey(o.id, 0, ni)]); CVS.render(); return; }
    } else {
      o = CVS.makeObj([{ closed: false, nodes: [] }], 'Curvature path', { ...S.style, fill: 'none' });
      S.objs.push(o); cur = o.id; S.sel = new Set([o.id]);
    }
    p = CVS.snapPoint(p);
    const s = o.subs[0], n = G.node(p.x, p.y, null, null, e.altKey ? 'corner' : 'smooth');
    s.nodes.push(n); resmooth(s);
    S.psel = new Set([CVS.ptKey(o.id, 0, s.nodes.length - 1)]);
    CVS.startDrag({ move(q) { if (Math.hypot(q.x - p.x, q.y - p.y) * S.view.z < 3) return; q = CVS.snapPoint(q); n.x = q.x; n.y = q.y; resmooth(s); CVS.render(); }, up() { CVS.render(); } });
    CVS.render();
  },
  hover(p) { if (cur) { hover = p; CVS.renderOverlay(); } },
  overlay() {
    const o = obj(); if (!o || !hover || S.drag) return '';
    const s = G.clone(o.subs[0]); if (!s.nodes.length || nearNode(s, hover) >= 0) return '';
    s.nodes.push(G.node(hover.x, hover.y, null, null, 'smooth')); resmooth(s);
    const px = CVS.px, segs = { closed: false, nodes: s.nodes.slice(-3) };
    return `<path d="${G.toD([segs])}" fill="none" stroke="#4FA3E0" stroke-width="${px(1.2)}" stroke-dasharray="${px(4)} ${px(3)}" pointer-events="none"/>`;
  },
  key(e) {
    if ((e.key === 'Enter' || e.key === 'Escape') && cur) { finish(false); return true; }
    if ((e.key === 'Backspace' || e.key === 'Delete') && cur) { const s = obj().subs[0]; s.nodes.pop(); if (!s.nodes.length) { S.objs = S.objs.filter(x => x.id !== cur); cur = null; S.sel.clear(); } else resmooth(s); S.psel.clear(); CVS.render(); return true; }
  },
});
})();
