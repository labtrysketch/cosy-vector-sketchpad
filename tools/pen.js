/* Pen (P): click = corner point, drag = smooth curve point, click the first point to close, Enter/Esc/double-click to finish. */
(() => {
let pen = null, hover = null;
const finish = close => {
  const o = pen && CVS.byId(pen);
  if (o) { const sub = o.subs[0]; if (close) sub.closed = true; if (sub.nodes.length < 2) CVS.S.objs = CVS.S.objs.filter(x => x !== o); }
  const had = !!pen; pen = null; hover = null; if (had) CVS.commit();
};
CVS.registerTool({
  id: 'pen', name: 'Pen', shortcut: 'p', shortcutLabel: 'P', order: 30, group: 'draw',
  icon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l6 9-6 9-6-9z"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/></svg>',
  cursor: 'crosshair', showPoints: 'selected', keepPointSelection: true,
  menu: [
    { id: 'pen-finish', order: 1, label: 'Finish path (open)', shortcut: 'Enter', enabled: () => !!pen, run: () => finish(false) },
    { id: 'pen-close', order: 2, label: 'Close path', enabled: () => !!pen && (CVS.byId(pen)?.subs[0].nodes.length || 0) > 2, run: () => finish(true) },
  ],
  hint: 'Click = corner · drag = curve · click the first point to close · Enter/Esc or double-click to finish',
  deactivate() { finish(false); },
  down(p) {
    const S = CVS.S, G = CVS.G; let o = pen && CVS.byId(pen);
    if (o) {
      const first = o.subs[0].nodes[0];
      if (o.subs[0].nodes.length > 2 && Math.hypot(first.x - p.x, first.y - p.y) * S.view.z < 9) {
        CVS.startDrag({ move(q) { if (Math.hypot(q.x - first.x, q.y - first.y) * S.view.z < 3) return; first.hin = [2 * first.x - q.x, 2 * first.y - q.y]; if (first.hout) first.hout = [q.x, q.y]; first.type = 'smooth'; CVS.render(); }, up() { finish(true); CVS.status('Path closed'); } });
        return;
      }
    } else {
      o = CVS.makeObj([{ closed: false, nodes: [] }], 'Pen path', { ...S.style, fill: 'none' });
      S.objs.push(o); pen = o.id; S.sel = new Set([o.id]);
    }
    const n = G.node(p.x, p.y); o.subs[0].nodes.push(n);
    S.psel = new Set([CVS.ptKey(o.id, 0, o.subs[0].nodes.length - 1)]);
    CVS.startDrag({ move(q) { if (Math.hypot(q.x - n.x, q.y - n.y) * S.view.z < 3) return; n.hout = [q.x, q.y]; n.hin = [2 * n.x - q.x, 2 * n.y - q.y]; n.type = 'smooth'; CVS.render(); }, up() { CVS.render(); } });
    CVS.render();
  },
  hover(p) { if (pen) { hover = p; CVS.renderOverlay(); } },
  overlay() {
    const o = pen && CVS.byId(pen), last = o?.subs[0].nodes.slice(-1)[0], px = CVS.px;
    return last && hover && !CVS.S.drag ? `<line x1="${last.x}" y1="${last.y}" x2="${hover.x}" y2="${hover.y}" stroke="#4FA3E0" stroke-dasharray="${px(3)} ${px(3)}" stroke-width="${px(1)}" pointer-events="none"/>` : '';
  },
  dblclick() { finish(false); },
  key(e) { if ((e.key === 'Enter' || e.key === 'Escape') && pen) { finish(false); return true; } },
});
})();
