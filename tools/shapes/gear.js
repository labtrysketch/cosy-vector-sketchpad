/* Gear / cog — a Shape tool shape (M). Teeth, tooth depth, tooth width and an optional centre hole.
   Comes out as one clean path: straight-flanked teeth, plus (with a hole) a second, reversed subpath
   so the middle is cut out (a compound path that stays hollow with either fill rule). */
CVS.registerShape({ id: 'gear', label: 'Gear', order: 60,
  icon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M10.6 3h2.8l.5 2.4 1.6.7 2-1.4 2 2-1.4 2 .7 1.6 2.4.5v2.8l-2.4.5-.7 1.6 1.4 2-2 2-2-1.4-1.6.7-.5 2.4h-2.8l-.5-2.4-1.6-.7-2 1.4-2-2 1.4-2-.7-1.6L3 13.4v-2.8l2.4-.5.7-1.6-1.4-2 2-2 2 1.4 1.6-.7z"/><circle cx="12" cy="12" r="3"/></svg>',
  options: [
    { key: 'teeth', label: 'Teeth', min: 3, max: 120, step: 1 },
    { key: 'depth', label: 'Depth', min: 2, max: 60, step: 1, suffix: '%' },
    { key: 'toothW', label: 'Tooth', min: 10, max: 90, step: 5, suffix: '%' },
    { key: 'hole', label: 'Hole', min: 0, max: 90, step: 5, suffix: '%' },
  ],
  defaults: { teeth: 12, depth: 18, toothW: 45, hole: 30 },
  build(x, y, w, h, cfg) {
    const G = CVS.G, N = Math.round(Math.max(3, Math.min(120, cfg.teeth ?? 12)));
    const R = 1, r = 1 - Math.max(0.02, Math.min(0.6, (cfg.depth ?? 18) / 100)), P = 2 * Math.PI / N;
    const tw = P * Math.max(0.1, Math.min(0.9, (cfg.toothW ?? 45) / 100)) * 0.75;   // angular width at the tip
    const bw = Math.min(P * 0.96, tw + P * 0.25);                                   // ...and at the root (tapered flanks)
    const out = [];
    for (let i = 0; i < N; i++) {
      const a = -Math.PI / 2 + i * P;
      [[r, a - bw / 2], [R, a - tw / 2], [R, a + tw / 2], [r, a + bw / 2]].forEach(([rr, t]) => out.push([rr * Math.cos(t), rr * Math.sin(t)]));
    }
    // map unit coords into the drag box using the outline's real extents
    const xs = out.map(p => p[0]), ys = out.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), sx = w / ((Math.max(...xs) - x0) || 1), sy = h / ((Math.max(...ys) - y0) || 1);
    const M = (u, v) => [x + (u - x0) * sx, y + (v - y0) * sy];
    const subs = [{ closed: true, nodes: out.map(p => G.node(...M(p[0], p[1]))) }];
    const hole = Math.max(0, Math.min(0.9, (cfg.hole ?? 0) / 100)) * r;
    if (hole > 0.01) {
      const [cx, cy] = M(0, 0), e = G.ellipseSubs(cx, cy, hole * sx, hole * sy)[0];
      e.nodes.reverse().forEach(n => { const t = n.hin; n.hin = n.hout; n.hout = t; });   // opposite winding = cut-out
      subs.push(e);
    }
    return subs;
  } });
