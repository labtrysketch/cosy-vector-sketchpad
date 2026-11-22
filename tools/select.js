/* Selection tool (V): click/shift-click, drag to move, Alt-drag to copy, bbox scale + rotate, marquee. */
CVS.registerTool({
  id: 'select', name: 'Selection', shortcut: 'v', shortcutLabel: 'V', order: 10, group: 'select',
  icon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3l13 8-6 1.5L9 19z" fill="currentColor"/></svg>',
  cursor: 'default', showBBox: true, dupPreview: true,
  hint: 'Click to select · drag to move · Alt-drag to copy · Shift adds · corner handles scale · green handle rotates · Ctrl/Cmd+D repeats',
  options(el) { el.innerHTML = '<button id="optAgain" title="Ctrl/Cmd+D">⟳ Transform again</button>'; el.querySelector('#optAgain').onclick = CVS.transformAgain; },
  down(p, e, hit) {
    const { S, G } = CVS;
    if (hit.h) {
      const sel = CVS.selObjs(), b = G.bbox(sel), kind = hit.h.dataset.h, corner = +hit.h.dataset.c;
      const orig = sel.map(o => [o, G.clone(o.subs)]); let op = null;
      const apply = m => orig.forEach(([o, subs]) => { o.subs = G.clone(subs); G.applyMat(o, m); });
      CVS.startDrag({
        move(q, ev) {
          if (kind === 'scale') {
            const cs = [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h]];
            const opp = ev.altKey ? [b.cx, b.cy] : cs[(corner + 2) % 4], hp = cs[corner];
            let sx = (q.x - opp[0]) / ((hp[0] - opp[0]) || 1), sy = (q.y - opp[1]) / ((hp[1] - opp[1]) || 1);
            if (ev.shiftKey) { const s = Math.abs(sx) > Math.abs(sy) ? sx : sy; sx = Math.sign(sx || 1) * Math.abs(s); sy = Math.sign(sy || 1) * Math.abs(s); }
            apply(G.S(sx, sy, opp[0], opp[1]));
            op = { dx: 0, dy: 0, rot: 0, sx, sy, fx: (opp[0] - b.x) / (b.w || 1), fy: (opp[1] - b.y) / (b.h || 1), copy: false };
          } else {
            let a = (Math.atan2(q.y - b.cy, q.x - b.cx) - Math.atan2(p.y - b.cy, p.x - b.cx)) * 180 / Math.PI;
            if (ev.shiftKey) a = Math.round(a / 15) * 15;
            apply(G.R(a, b.cx, b.cy)); op = { dx: 0, dy: 0, rot: a, sx: 1, sy: 1, fx: 0.5, fy: 0.5, copy: false };
          }
          CVS.render();
        },
        up() { if (op) { CVS.setLastOp(op); CVS.commit(); } else CVS.render(); },
      });
      return;
    }
    if (hit.obj) {
      const o = CVS.byId(hit.obj.dataset.id), ids = CVS.groupIds(o);
      if (e.shiftKey) { if (S.sel.has(o.id)) { ids.forEach(i => S.sel.delete(i)); CVS.render(); return; } ids.forEach(i => S.sel.add(i)); }
      else if (!S.sel.has(o.id)) S.sel = new Set(ids);
      let orig = CVS.selObjs().map(o => [o, G.clone(o.subs)]), dup = false, dx = 0, dy = 0, moved = false; const b0 = G.bbox(CVS.selObjs());
      CVS.startDrag({
        move(q, ev) {
          dx = q.x - p.x; dy = q.y - p.y;
          if (ev.shiftKey) { if (Math.abs(dx) > 2 * Math.abs(dy)) dy = 0; else if (Math.abs(dy) > 2 * Math.abs(dx)) dx = 0; else { const m = (Math.abs(dx) + Math.abs(dy)) / 2; dx = Math.sign(dx) * m; dy = Math.sign(dy) * m; } }
          if (!ev.shiftKey && b0) [dx, dy] = CVS.snapMove(b0, dx, dy);
          if (e.altKey && !dup && Math.hypot(dx, dy) * S.view.z > 2) {
            orig.forEach(([o, subs]) => o.subs = G.clone(subs));
            CVS.duplicateSel(); dup = true; orig = CVS.selObjs().map(o => [o, G.clone(o.subs)]);
          }
          orig.forEach(([o, subs]) => { o.subs = G.clone(subs); G.applyMat(o, G.T(dx, dy)); });
          moved = true; CVS.render();
        },
        up() { if (moved) { CVS.setLastOp({ dx, dy, rot: 0, sx: 1, sy: 1, fx: 0.5, fy: 0.5, copy: dup }); CVS.commit(); } else CVS.render(); },
      });
      CVS.render(); return;
    }
    if (!e.shiftKey) S.sel.clear();
    CVS.marquee(p, { add: e.shiftKey });
  },
});
