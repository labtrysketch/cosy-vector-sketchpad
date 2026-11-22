/* Rounded Rectangle — a Shape tool shape (M). Corner radius from the options bar (clamped to half the short side). */
CVS.registerShape({ id: 'rrect', label: 'Rounded Rectangle', order: 20,
  icon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="6" width="16" height="12" rx="4.5"/></svg>',
  options: [{ key: 'radius', label: 'Radius', min: 0, max: 2000, step: 1 }],
  build(x, y, w, h, cfg) {
    const G = CVS.G, r = Math.max(0, Math.min(cfg.radius, w / 2, h / 2));
    if (r < 0.01) return G.rectSubs(x, y, w, h);
    const k = r * 0.5523, N = (px, py, hin, hout) => G.node(px, py, hin, hout, 'corner');
    const X0 = x, X1 = x + w, Y0 = y, Y1 = y + h;
    // clockwise from the top edge; each corner is a quarter-circle Bézier between two points
    return [{ closed: true, nodes: [
      N(X0 + r, Y0, [X0 + r - k, Y0], null), N(X1 - r, Y0, null, [X1 - r + k, Y0]),
      N(X1, Y0 + r, [X1, Y0 + r - k], null), N(X1, Y1 - r, null, [X1, Y1 - r + k]),
      N(X1 - r, Y1, [X1 - r + k, Y1], null), N(X0 + r, Y1, null, [X0 + r - k, Y1]),
      N(X0, Y1 - r, [X0, Y1 - r + k], null), N(X0, Y0 + r, null, [X0, Y0 + r - k]),
    ] }];
  } });
