/* Anchor Point / Convert (Shift+C): click toggles corner/smooth, drag from an anchor pulls symmetric handles, drag a handle to break it. */
CVS.registerTool({
  id: 'convert', name: 'Anchor Point', shortcut: 'Shift+C', shortcutLabel: 'Shift+C', order: 42, group: 'points',
  icon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 18L12 6l8 12"/><path d="M7 6h10" stroke-dasharray="2 2"/></svg>',
  cursor: 'default', showPoints: 'all', showAllHandles: true,
  hint: 'Click a point to toggle corner/smooth · drag from a point to pull handles · drag a handle to break it',
  down(p, e, hit) {
    const S = CVS.S, G = CVS.G;
    if (hit.hd) { const [id, s, n, w] = hit.hd.dataset.hd.split(':'); return CVS.handleDrag(CVS.ptKey(id, s, n), w, true); }
    if (!hit.pt) return;
    const key = hit.pt.dataset.pt; let moved = false;
    CVS.startDrag({
      move(q) { const n = CVS.nodeAt(key); if (!n || (!moved && Math.hypot(q.x - n.x, q.y - n.y) * S.view.z < 3)) return; n.hout = [q.x, q.y]; n.hin = [2 * n.x - q.x, 2 * n.y - q.y]; n.type = 'smooth'; moved = true; CVS.render(); },
      up() {
        if (!moved) { const k = CVS.parseKey(key), sub = k.o.subs[k.s], n = sub.nodes[k.n]; if (n.hin || n.hout) { n.hin = n.hout = null; n.type = 'corner'; } else G.autoSmooth(sub, k.n); }
        CVS.commit();
      },
    });
  },
});
