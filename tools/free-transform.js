/* Free Transform (E): a box with 8 handles around the selection.
   Corner / edge handles scale (Shift keeps proportions, Alt scales from the centre),
   drag just outside a corner to rotate (Shift = 15° steps), drag inside to move (Alt-drag copies).
   Click another object to select it, drag on empty canvas to marquee-select. Everything repeats with Ctrl/Cmd+D. */
(() => {
const { S, G } = CVS;
const ROT_CURSOR = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M5 12a7 7 0 0112.5-4.3" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M5 12a7 7 0 0112.5-4.3" fill="none" stroke="#6B4A3A" stroke-width="1.8" stroke-linecap="round"/><path d="M19.5 4v5h-5" fill="none" stroke="#6B4A3A" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>')}") 12 12, alias`;
const CURS = ['nwse-resize', 'ns-resize', 'nesw-resize', 'ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize', 'ew-resize'];
const handles = b => [[b.x, b.y], [b.cx, b.y], [b.x + b.w, b.y], [b.x + b.w, b.cy], [b.x + b.w, b.y + b.h], [b.cx, b.y + b.h], [b.x, b.y + b.h], [b.x, b.cy]];
/* which part of the box is under p: {kind:'scale', i} | {kind:'rotate', i} | {kind:'move'} | null */
const zone = CVS.ftZone = p => {
  const b = S.sel.size && G.bbox(CVS.selObjs()); if (!b) return null;
  const t = CVS.px(7), far = CVS.px(26), H = handles(b);
  for (const i of [0, 2, 4, 6, 1, 3, 5, 7]) if (Math.abs(p.x - H[i][0]) <= t && Math.abs(p.y - H[i][1]) <= t) return { kind: 'scale', i, b, H };
  const inside = p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
  if (!inside) for (const i of [0, 2, 4, 6]) if (Math.hypot(p.x - H[i][0], p.y - H[i][1]) <= far) return { kind: 'rotate', i, b, H };
  if (p.x >= b.x - t && p.x <= b.x + b.w + t && p.y >= b.y - t && p.y <= b.y + b.h + t) return { kind: 'move', b, H };
  return null;
};
let hoverZone = null;
CVS.registerTool({
  id: 'free', name: 'Free Transform', shortcut: 'e', shortcutLabel: 'E', order: 62, group: 'transform',
  icon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="5" width="14" height="14" stroke-dasharray="3 2.2"/><rect x="3" y="3" width="4" height="4" fill="#fff"/><rect x="17" y="3" width="4" height="4" fill="#fff"/><rect x="3" y="17" width="4" height="4" fill="#fff"/><rect x="17" y="17" width="4" height="4" fill="#fff"/></svg>',
  cursor: 'default', dupPreview: false,
  hint: 'Drag corner/edge handles to scale (Shift = keep proportions, Alt = from centre) · drag just outside a corner to rotate (Shift = 15°) · drag inside to move (Alt = copy)',
  overlay() {
    if (S.drag && !S.drag.ft) return '';
    const b = S.sel.size && G.bbox(CVS.selObjs()); if (!b) return '';
    const px = CVS.px, r = px(4.5);
    let h = `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="none" stroke="#4FA3E0" stroke-width="${px(1.2)}" pointer-events="none"/>`;
    handles(b).forEach(([x, y], i) => h += `<rect data-ft="${i}" x="${x - r}" y="${y - r}" width="${2 * r}" height="${2 * r}" fill="${hoverZone?.kind === 'scale' && hoverZone.i === i ? '#4FA3E0' : '#fff'}" stroke="#4FA3E0" stroke-width="${px(1.5)}" pointer-events="none"/>`);
    h += `<circle cx="${b.cx}" cy="${b.cy}" r="${px(3)}" fill="none" stroke="#4FA3E0" stroke-width="${px(1.2)}" pointer-events="none"/>`;
    return h;
  },
  hover(p) {
    const z = zone(p), svg = CVS.$('canvas');
    svg.style.cursor = !z ? 'default' : z.kind === 'scale' ? CURS[z.i] : z.kind === 'rotate' ? ROT_CURSOR : 'move';
    if ((z?.kind + z?.i) !== (hoverZone?.kind + hoverZone?.i)) { hoverZone = z; CVS.renderOverlay(); }
  },
  deactivate() { hoverZone = null; },
  down(p, e, hit) {
    let z = zone(p);
    if (!z && hit.obj) {   // pick up another object, then it can be moved straight away
      const o = CVS.byId(hit.obj.dataset.id);
      if (e.shiftKey) CVS.groupIds(o).forEach(i => S.sel.add(i)); else S.sel = new Set(CVS.groupIds(o));
      S.psel.clear(); CVS.render(); z = zone(p);
    }
    if (!z) { if (!e.shiftKey) S.sel.clear(); CVS.marquee(p, { add: e.shiftKey }); return; }
    const b = z.b, H = z.H;
    let orig = CVS.selObjs().map(o => [o, G.clone(o.subs)]), dup = false, op = null;
    const apply = m => orig.forEach(([o, s]) => { o.subs = G.clone(s); G.applyMat(o, m); });
    CVS.startDrag({
      ft: true,
      move(q, ev) {
        if (!op && Math.hypot(q.x - p.x, q.y - p.y) * S.view.z < 2) return;
        let m;
        if (z.kind === 'scale') {
          const i = z.i, corner = i % 2 === 0, hp = H[i], opp = ev.altKey ? [b.cx, b.cy] : H[(i + 4) % 8];
          const useX = corner || i === 3 || i === 7, useY = corner || i === 1 || i === 5;
          let sx = useX ? (q.x - opp[0]) / ((hp[0] - opp[0]) || 1) : 1, sy = useY ? (q.y - opp[1]) / ((hp[1] - opp[1]) || 1) : 1;
          if (ev.shiftKey) {
            if (corner) { const s = Math.abs(sx) > Math.abs(sy) ? sx : sy; sx = Math.sign(sx || 1) * Math.abs(s); sy = Math.sign(sy || 1) * Math.abs(s); }
            else if (useX) sy = Math.abs(sx); else sx = Math.abs(sy);
          }
          const lim = v => Math.abs(v) < 0.005 ? 0.005 * (Math.sign(v) || 1) : v; sx = lim(sx); sy = lim(sy);
          m = G.S(sx, sy, opp[0], opp[1]);
          op = { dx: 0, dy: 0, rot: 0, sx, sy, fx: (opp[0] - b.x) / (b.w || 1), fy: (opp[1] - b.y) / (b.h || 1), copy: false };
          CVS.status(`Scale ${Math.round(sx * 100)}% × ${Math.round(sy * 100)}%`);
        } else if (z.kind === 'rotate') {
          let a = (Math.atan2(q.y - b.cy, q.x - b.cx) - Math.atan2(p.y - b.cy, p.x - b.cx)) * 180 / Math.PI;
          a = ((a + 540) % 360) - 180; if (ev.shiftKey) a = Math.round(a / 15) * 15;
          m = G.R(a, b.cx, b.cy); op = { dx: 0, dy: 0, rot: a, sx: 1, sy: 1, fx: 0.5, fy: 0.5, copy: false };
          CVS.status(`Rotate ${+a.toFixed(1)}°`);
        } else {
          let dx = q.x - p.x, dy = q.y - p.y;
          if (ev.shiftKey) { if (Math.abs(dx) > 2 * Math.abs(dy)) dy = 0; else if (Math.abs(dy) > 2 * Math.abs(dx)) dx = 0; else { const k = (Math.abs(dx) + Math.abs(dy)) / 2; dx = Math.sign(dx) * k; dy = Math.sign(dy) * k; } }
          else [dx, dy] = CVS.snapMove(b, dx, dy);
          if (ev.altKey && !dup) { orig.forEach(([o, s]) => o.subs = G.clone(s)); CVS.duplicateSel(); dup = true; orig = CVS.selObjs().map(o => [o, G.clone(o.subs)]); }
          m = G.T(dx, dy); op = { dx, dy, rot: 0, sx: 1, sy: 1, fx: 0.5, fy: 0.5, copy: dup };
          CVS.status(`Move ${Math.round(dx)}, ${Math.round(dy)}`);
        }
        apply(m); CVS.render();
      },
      up() { if (op) { CVS.setLastOp(op); CVS.commit(); } else CVS.render(); },
    });
  },
});
})();
