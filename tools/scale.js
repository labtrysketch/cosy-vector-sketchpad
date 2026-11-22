/* Scale (S): drag to scale the selection around its centre. Click / Alt-click sets the origin,
   Shift keeps proportions, Alt-drag scales a copy. Ctrl/Cmd+D repeats. */
CVS.registerTool({
  id: 'scale', name: 'Scale', shortcut: 's', shortcutLabel: 'S', order: 61, group: 'transform',
  icon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="10.5" width="10" height="10" rx="1"/><path d="M10 4h10v10" stroke-dasharray="2.5 2"/><path d="M12 12l7-7M14.5 5H19v4.5"/></svg>',
  cursor: 'crosshair', dupPreview: false,
  hint: 'Drag to scale · Alt/Option-click (or click) sets the origin · Shift keeps proportions · Alt-drag scales a copy · Ctrl/Cmd+D repeats',
  options(el) {
    el.innerHTML = '<label>Scale <input type="number" id="scPct" value="50" step="1" min="1">%</label><button id="scGo">Scale</button><button id="scCopy" class="primary">Copy</button><button id="scReset" title="Put the origin back in the middle of the selection">Reset origin</button>';
    const s = () => Math.max(0.01, CVS.num('scPct') / 100);
    el.querySelector('#scGo').onclick = () => CVS.xf.run({ sx: s(), sy: s() });
    el.querySelector('#scCopy').onclick = () => CVS.xf.run({ sx: s(), sy: s() }, true);
    el.querySelector('#scReset').onclick = CVS.xf.reset;
  },
  menu: [
    { id: 'sc-flip-h', order: 1, label: 'Flip horizontal', enabled: c => c.sel > 0, run: () => CVS.xf.run({ sx: -1 }) },
    { id: 'sc-flip-v', order: 2, label: 'Flip vertical', enabled: c => c.sel > 0, run: () => CVS.xf.run({ sy: -1 }) },
    { id: 'sc-reset', order: 3, label: 'Reset origin', enabled: () => CVS.xf.isCustom(), run: () => CVS.xf.reset() },
  ],
  overlay() { return CVS.S.drag ? '' : CVS.xf.overlay(); },
  down(p, e, hit) {
    const z = () => CVS.S.view.z, lim = v => Math.abs(v) < 0.01 ? 0.01 * (Math.sign(v) || 1) : v;
    CVS.xf.down(p, e, hit, (q, ev, o) => {
      const dx0 = p.x - o[0], dy0 = p.y - o[1];
      let sx = Math.abs(dx0) * z() > 4 ? (q.x - o[0]) / dx0 : 1, sy = Math.abs(dy0) * z() > 4 ? (q.y - o[1]) / dy0 : 1;
      if (ev.shiftKey) { const L2 = dx0 * dx0 + dy0 * dy0 || 1; sx = sy = ((q.x - o[0]) * dx0 + (q.y - o[1]) * dy0) / L2; }
      sx = lim(sx); sy = lim(sy);
      return { m: CVS.G.S(sx, sy, o[0], o[1]), op: { sx, sy }, label: `Scale ${Math.round(sx * 100)}% × ${Math.round(sy * 100)}%` };
    });
  },
});
