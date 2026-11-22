/* Rectangle — a Shape tool shape (M). */
CVS.registerShape({ id: 'rect', label: 'Rectangle', order: 10,
  icon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="6" width="16" height="12" rx="1.5"/></svg>',
  build: (x, y, w, h) => CVS.G.rectSubs(x, y, w, h) });
