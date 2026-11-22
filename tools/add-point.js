/* Add Anchor Point (+): click on a path segment to split it exactly (keeps the curve shape). */
CVS.registerTool({
  id: 'add', name: 'Add Anchor Point', shortcut: ['+', '='], shortcutLabel: '+', order: 40, group: 'points',
  icon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4l6 9-6 7-6-7z"/><path d="M18 3v6M15 6h6"/></svg>',
  cursor: 'copy', showPoints: 'all', hint: 'Click on a path to add a point',
  down(p) {
    const S = CVS.S, G = CVS.G; let best = null;
    for (const o of CVS.editable()) o.subs.forEach((s, si) => { const r = G.nearestOnSub(s, p.x, p.y); if (r && (!best || r.d2 < best.r.d2)) best = { o, si, r }; });
    if (best && Math.sqrt(best.r.d2) * S.view.z < 10) {
      const ni = G.insertNode(best.o.subs[best.si], best.r.i, best.r.t);
      S.sel = new Set([best.o.id]); S.psel = new Set([CVS.ptKey(best.o.id, best.si, ni)]); CVS.commit(); CVS.status('Point added');
    } else CVS.toast('Click right on a path to add a point');
  },
});
