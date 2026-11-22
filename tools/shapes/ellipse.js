/* Ellipse — a Shape tool shape (M; L jumps straight to it). */
CVS.registerShape({ id: 'ellipse', label: 'Ellipse', order: 30,
  icon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="12" rx="8" ry="6.5"/></svg>',
  build: (x, y, w, h) => CVS.G.ellipseSubs(x + w / 2, y + h / 2, w / 2, h / 2) });
