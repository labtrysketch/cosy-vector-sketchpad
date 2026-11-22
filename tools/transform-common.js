/* Shared by Rotate (R) and Scale (S): a movable reference point ("origin") and drag-to-transform.
   - The origin defaults to the selection's centre; click (or Alt-click) sets it, and it stays put
     until the selection changes (Alt-copies keep it, so you can rotate copies around one point).
   - Drag transforms the selection, Alt-drag transforms a copy; the result is recorded for Ctrl/Cmd+D. */
(() => {
const { S, G } = CVS;
let origin = null, key = '';
const selKey = () => [...S.sel].sort().join(',');
const xf = CVS.xf = {
  isCustom: () => !!origin && key === selKey(),
  origin() { const b = G.bbox(CVS.selObjs()); if (!b) return null; return xf.isCustom() ? origin.slice() : [b.cx, b.cy]; },
  setOrigin(p) { origin = [p.x, p.y]; key = selKey(); CVS.render(); CVS.status(`Reference point set to ${Math.round(p.x)}, ${Math.round(p.y)}`); },
  reset() { origin = null; CVS.render(); CVS.status('Reference point reset to the centre'); },
  overlay() {
    const o = xf.origin(); if (!o) return ''; const px = CVS.px, r = px(7), [x, y] = o;
    return `<g pointer-events="none"><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#4FA3E0" stroke-width="${px(1.6)}"/><path d="M${x - r * 1.7} ${y}H${x - r * .4}M${x + r * .4} ${y}H${x + r * 1.7}M${x} ${y - r * 1.7}V${y - r * .4}M${x} ${y + r * .4}V${y + r * 1.7}" stroke="#4FA3E0" stroke-width="${px(1.6)}"/></g>`;
  },
  /* fn(q, ev, o, p) -> { m, op, label, overlay } */
  down(p, e, hit, fn) {
    if (!S.sel.size) {
      if (hit.obj) { S.sel = new Set(CVS.groupIds(CVS.byId(hit.obj.dataset.id))); CVS.render(); CVS.status('Selected — now drag to transform, or click to set the reference point'); }
      else CVS.toast('Select something first 🌸');
      return;
    }
    const b0 = G.bbox(CVS.selObjs()), o = xf.origin(), custom = xf.isCustom();
    let orig = CVS.selObjs().map(x => [x, G.clone(x.subs)]), dup = false, res = null;
    CVS.startDrag({
      hideBBox: true,
      move(q, ev) {
        if (!res && Math.hypot(q.x - p.x, q.y - p.y) * S.view.z < 3) return;
        if (e.altKey && !dup) { orig.forEach(([x, s]) => x.subs = G.clone(s)); CVS.duplicateSel(); dup = true; if (custom) key = selKey(); orig = CVS.selObjs().map(x => [x, G.clone(x.subs)]); }
        const r = fn(q, ev, o, p); if (!r) return; res = r;
        orig.forEach(([x, s]) => { x.subs = G.clone(s); G.applyMat(x, r.m); });
        CVS.status(r.label + (dup ? ' (copy)' : '')); CVS.render();
      },
      overlay() { return xf.overlay() + (res?.overlay || ''); },
      up() {
        if (!res) { xf.setOrigin(p); return; }   // a click (no drag) sets the reference point
        const op = Object.assign({ dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, fx: (o[0] - b0.x) / (b0.w || 1), fy: (o[1] - b0.y) / (b0.h || 1), copy: dup }, res.op);
        if (custom) { op.ox = o[0]; op.oy = o[1]; }
        CVS.setLastOp(op); CVS.commit();
      },
    });
  },
  /* run a typed-in transform from the options bar / menu around the current origin */
  run(part, copy) {
    if (!S.sel.size) return CVS.toast('Select something first 🌸');
    const b = G.bbox(CVS.selObjs()), o = xf.origin(), custom = xf.isCustom();
    const op = Object.assign({ dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, fx: (o[0] - b.x) / (b.w || 1), fy: (o[1] - b.y) / (b.h || 1), copy: !!copy }, part);
    if (custom) { op.ox = o[0]; op.oy = o[1]; }
    CVS.runOp(op); if (copy && custom) key = selKey(); CVS.setLastOp(op); CVS.render();
  },
};
})();
