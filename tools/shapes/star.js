/* Star — a Shape tool shape (M). Points and inner radius (% of outer) in the options bar. */
CVS.registerShape({ id: 'star', label: 'Star', order: 50,
  icon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5l2.6 5.6 6 .7-4.5 4.1 1.2 6-5.3-3-5.3 3 1.2-6-4.5-4.1 6-.7z"/></svg>',
  options: [{ key: 'points', label: 'Points', min: 3, max: 64, step: 1 }, { key: 'inner', label: 'Inner', min: 5, max: 100, step: 5, suffix: '%' }],
  build(x, y, w, h, cfg) {
    const n = Math.round(Math.max(3, Math.min(64, cfg.points))), ri = Math.max(0.05, Math.min(1, cfg.inner / 100)), pts = [];
    for (let i = 0; i < 2 * n; i++) { const a = -Math.PI / 2 + i * Math.PI / n, r = i % 2 ? ri : 1; pts.push([r * Math.cos(a), r * Math.sin(a)]); }
    return [{ closed: true, nodes: CVS.fitPoints(pts, x, y, w, h) }];
  } });
