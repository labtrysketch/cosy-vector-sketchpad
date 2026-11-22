/* Rotate (R): drag to rotate the selection around its centre. Click / Alt-click sets the centre point,
   Shift snaps to 15°, Alt-drag rotates a copy. Ctrl/Cmd+D repeats (great for flowers and rings). */
CVS.registerTool({
  id: 'rotate', name: 'Rotate', shortcut: 'r', shortcutLabel: 'R', order: 60, group: 'transform',
  icon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12a7 7 0 11-2.1-5"/><path d="M17.5 3v4.2h-4.2"/></svg>',
  cursor: 'crosshair', dupPreview: false,
  hint: 'Drag to rotate · Alt/Option-click (or click) sets the centre · Shift = 15° steps · Alt-drag rotates a copy · Ctrl/Cmd+D repeats',
  options(el) {
    el.innerHTML = '<label>Angle <input type="number" id="rotAngle" value="45" step="1">°</label><button id="rotGo">Rotate</button><button id="rotCopy" class="primary">Copy</button><button id="rotReset" title="Put the centre point back in the middle of the selection">Reset centre</button>';
    el.querySelector('#rotGo').onclick = () => CVS.xf.run({ rot: CVS.num('rotAngle') });
    el.querySelector('#rotCopy').onclick = () => CVS.xf.run({ rot: CVS.num('rotAngle') }, true);
    el.querySelector('#rotReset').onclick = CVS.xf.reset;
  },
  menu: [
    { id: 'rot-90', order: 1, label: 'Rotate 90° clockwise', enabled: c => c.sel > 0, run: () => CVS.xf.run({ rot: 90 }) },
    { id: 'rot-m90', order: 2, label: 'Rotate 90° anticlockwise', enabled: c => c.sel > 0, run: () => CVS.xf.run({ rot: -90 }) },
    { id: 'rot-180', order: 3, label: 'Rotate 180°', enabled: c => c.sel > 0, run: () => CVS.xf.run({ rot: 180 }) },
    { id: 'rot-reset', order: 4, label: 'Reset centre point', enabled: () => CVS.xf.isCustom(), run: () => CVS.xf.reset() },
  ],
  overlay() { return CVS.S.drag ? '' : CVS.xf.overlay(); },
  down(p, e, hit) {
    CVS.xf.down(p, e, hit, (q, ev, o) => {
      let a = (Math.atan2(q.y - o[1], q.x - o[0]) - Math.atan2(p.y - o[1], p.x - o[0])) * 180 / Math.PI;
      a = ((a + 540) % 360) - 180; if (ev.shiftKey) a = Math.round(a / 15) * 15;
      const px = CVS.px;
      return { m: CVS.G.R(a, o[0], o[1]), op: { rot: a }, label: `Rotate ${+a.toFixed(1)}°`,
        overlay: `<line x1="${o[0]}" y1="${o[1]}" x2="${q.x}" y2="${q.y}" stroke="#4FA3E0" stroke-width="${px(1)}" stroke-dasharray="${px(4)} ${px(3)}" pointer-events="none"/>` };
    });
  },
});
