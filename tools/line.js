/* Line Segment (\): drag a straight line. Shift snaps to 45° steps, Alt draws from the centre. Snaps to guides. */
CVS.registerTool({
  id: 'line', name: 'Line Segment', shortcut: '\\', shortcutLabel: '\\', order: 37, group: 'draw',
  icon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19L19 5"/></svg>',
  cursor: 'crosshair', hint: 'Drag to draw a line · Shift = 45° steps · Alt = from centre',
  down(p) {
    const { S, G } = CVS; p = CVS.snapPoint(p); let a = p, b = p;
    CVS.startDrag({
      move(q, e) {
        if (!e.shiftKey) q = CVS.snapPoint(q);
        let dx = q.x - p.x, dy = q.y - p.y;
        if (e.shiftKey) { const L = Math.hypot(dx, dy), ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * Math.PI / 4; dx = Math.cos(ang) * L; dy = Math.sin(ang) * L; if (Math.abs(dx) < 1e-9) dx = 0; if (Math.abs(dy) < 1e-9) dy = 0; }
        a = e.altKey ? { x: p.x - dx, y: p.y - dy } : p; b = { x: p.x + dx, y: p.y + dy };
        const deg = -Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
        CVS.status(`Length ${Math.round(Math.hypot(b.x - a.x, b.y - a.y))} · angle ${+deg.toFixed(1)}°`); CVS.renderOverlay();
      },
      overlay() { const px = CVS.px, st = S.style.stroke !== 'none' ? S.style.stroke : '#4FA3E0'; return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${st}" stroke-width="${S.style.sw || px(1)}" stroke-linecap="round" opacity=".7" pointer-events="none"/>`; },
      up() {
        if (Math.hypot(b.x - a.x, b.y - a.y) * S.view.z < 2) return CVS.render();
        const stroke = S.style.stroke !== 'none' ? S.style.stroke : (S.style.fill !== 'none' ? S.style.fill : '#6B4A3A');
        const o = CVS.makeObj([{ closed: false, nodes: [G.node(a.x, a.y), G.node(b.x, b.y)] }], 'Line', { ...S.style, fill: 'none', stroke, sw: S.style.sw || 1 });
        S.objs.push(o); S.sel = new Set([o.id]); CVS.commit();
      },
    });
  },
});
