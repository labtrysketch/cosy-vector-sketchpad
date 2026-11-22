/* Direct Selection (A): select/drag anchors and bezier handles, marquee points, Alt-drag a handle to break it. */
CVS.registerTool({
  id: 'direct', name: 'Direct Selection', shortcut: 'a', shortcutLabel: 'A', order: 20, group: 'select',
  icon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3l13 8-6 1.5L9 19z"/></svg>',
  cursor: 'default', showPoints: 'selected', keepPointSelection: true,
  // right-click menu items (shown while this tool is active) — see contextmenu.js
  menu: [
    { id: 'pt-add', section: 'point', order: 1, label: 'Add point here', icon: () => CVS.menuIcons.ptAdd,
      when: c => !c.pointKey, enabled: c => !!c.segment,
      run: c => { const s = c.segment, ni = CVS.G.insertNode(s.o.subs[s.si], s.r.i, s.r.t); CVS.S.sel = new Set([s.o.id]); CVS.S.psel = new Set([CVS.ptKey(s.o.id, s.si, ni)]); CVS.commit(); } },
    { id: 'pt-delete', section: 'point', order: 2, label: c => c.psel > 1 ? `Delete ${c.psel} points` : 'Delete point', icon: () => CVS.menuIcons.ptDel, shortcut: 'Del', enabled: c => c.psel > 0,
      run: () => { CVS.deletePoints([...CVS.S.psel]); CVS.commit(); } },
    { id: 'pt-corner', section: 'point', order: 3, label: 'Make corner', icon: () => CVS.menuIcons.corner, enabled: c => c.psel > 0,
      checked: () => [...CVS.S.psel].every(k => CVS.nodeAt(k)?.type === 'corner'), run: () => { CVS.convertPoints([...CVS.S.psel], 'corner'); CVS.commit(); } },
    { id: 'pt-smooth', section: 'point', order: 4, label: 'Make smooth', icon: () => CVS.menuIcons.smooth, enabled: c => c.psel > 0,
      checked: () => [...CVS.S.psel].every(k => CVS.nodeAt(k)?.type === 'smooth'), run: () => { CVS.convertPoints([...CVS.S.psel], 'smooth'); CVS.commit(); } },
    { id: 'pt-delete-path', section: 'edit', order: 7, label: 'Delete whole path', icon: () => CVS.menuIcons.del, enabled: c => c.sel > 0, run: CVS.deleteSelection },
  ],
  hint: 'Click a point or drag a box around points · drag handles (smooth points stay smooth) · Alt-drag a handle to break it',
  options(el) {
    el.innerHTML = '<span id="pointBtns"><button id="toCorner" title="Convert selected points to corner">◇ Corner</button> <button id="toSmooth" title="Convert selected points to smooth">○ Smooth</button> <button id="delPts" title="Delete selected points">− Point</button></span>';
    el.querySelector('#toCorner').onclick = () => { CVS.convertPoints([...CVS.S.psel], 'corner'); CVS.commit(); };
    el.querySelector('#toSmooth').onclick = () => { CVS.convertPoints([...CVS.S.psel], 'smooth'); CVS.commit(); };
    el.querySelector('#delPts').onclick = () => { CVS.deletePoints([...CVS.S.psel]); CVS.commit(); };
  },
  refreshOptions() { const b = document.getElementById('pointBtns'); if (b) b.style.visibility = CVS.S.psel.size ? 'visible' : 'hidden'; },
  down(p, e, hit) {
    const { S, G } = CVS;
    if (hit.hd) { const [id, s, n, w] = hit.hd.dataset.hd.split(':'); return CVS.handleDrag(CVS.ptKey(id, s, n), w, e.altKey); }
    if (hit.pt) {
      const k = hit.pt.dataset.pt;
      if (e.shiftKey) S.psel.has(k) ? S.psel.delete(k) : S.psel.add(k);
      else if (!S.psel.has(k)) S.psel = new Set([k]);
      return this.pointsDrag(p, e.shiftKey ? null : k);
    }
    if (hit.obj) {
      const o = CVS.byId(hit.obj.dataset.id);
      if (!e.shiftKey) { S.sel = new Set([o.id]); S.psel.clear(); } else S.sel.add(o.id);
      o.subs.forEach((s, si) => s.nodes.forEach((n, ni) => S.psel.add(CVS.ptKey(o.id, si, ni))));
      return this.pointsDrag(p, null);
    }
    if (!e.shiftKey) S.psel.clear();
    CVS.marquee(p, { points: true, add: e.shiftKey });
  },
  pointsDrag(p, clickKey) {
    const { S, G } = CVS; let moved = false;
    const orig = [...S.psel].map(k => { const n = CVS.nodeAt(k); return n && [n, G.clone(n)]; }).filter(Boolean);
    CVS.startDrag({
      move(q) {
        const dx = q.x - p.x, dy = q.y - p.y;
        orig.forEach(([n, o]) => { n.x = o.x + dx; n.y = o.y + dy; n.hin = o.hin && [o.hin[0] + dx, o.hin[1] + dy]; n.hout = o.hout && [o.hout[0] + dx, o.hout[1] + dy]; });
        moved = true; CVS.render();
      },
      up() { if (moved) CVS.commit(); else { if (clickKey) S.psel = new Set([clickKey]); CVS.render(); } },
    });
    CVS.render();
  },
  key(e) {
    const S = CVS.S;
    if ((e.key === 'Delete' || e.key === 'Backspace') && S.psel.size) { CVS.deletePoints([...S.psel]); CVS.commit(); return true; }
    if (e.key.startsWith('Arrow') && S.psel.size) {
      const st = e.shiftKey ? 10 : 1, dx = e.key === 'ArrowLeft' ? -st : e.key === 'ArrowRight' ? st : 0, dy = e.key === 'ArrowUp' ? -st : e.key === 'ArrowDown' ? st : 0;
      [...S.psel].forEach(k => { const n = CVS.nodeAt(k); if (!n) return; n.x += dx; n.y += dy; if (n.hin) { n.hin[0] += dx; n.hin[1] += dy; } if (n.hout) { n.hout[0] += dx; n.hout[1] += dy; } });
      CVS.commit(); return true;
    }
  },
});
/* Shared handle drag (used by Direct Selection and Convert). */
CVS.handleDrag = (key, w, breakIt) => {
  let moved = false;
  CVS.startDrag({
    move(q, ev) {
      const n = CVS.nodeAt(key); if (!n) return;
      n[w] = [q.x, q.y];
      const other = w === 'hin' ? 'hout' : 'hin';
      if (breakIt || ev.altKey) n.type = 'corner';
      else if (n.type === 'smooth' && n[other]) { const L = Math.hypot(n[other][0] - n.x, n[other][1] - n.y), d = Math.hypot(q.x - n.x, q.y - n.y) || 1; n[other] = [n.x - (q.x - n.x) / d * L, n.y - (q.y - n.y) / d * L]; }
      moved = true; CVS.render();
    },
    up() { moved ? CVS.commit() : CVS.render(); },
  });
};
