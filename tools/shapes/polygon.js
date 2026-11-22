/* Polygon — a Shape tool shape (M). Regular polygon (point up) fitted to the drag box; Shift gives equal width/height. */
CVS.registerShape({ id: 'polygon', label: 'Polygon', order: 40,
  icon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5l8 5.8-3 9.2H7l-3-9.2z"/></svg>',
  options: [{ key: 'sides', label: 'Sides', min: 3, max: 64, step: 1 }],
  build(x, y, w, h, cfg) {
    const n = Math.round(Math.max(3, Math.min(64, cfg.sides))), pts = [];
    for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / n; pts.push([Math.cos(a), Math.sin(a)]); }
    return [{ closed: true, nodes: CVS.fitPoints(pts, x, y, w, h) }];
  } });
