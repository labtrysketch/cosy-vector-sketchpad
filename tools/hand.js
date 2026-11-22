/* Hand (H): drag to pan. (Space-drag and middle mouse pan with any tool, handled by boot.js.) */
CVS.registerTool({
  id: 'hand', name: 'Hand', shortcut: 'h', shortcutLabel: 'H', order: 90, group: 'view',
  icon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 13V6a1.5 1.5 0 013 0v5M11 11V4.5a1.5 1.5 0 013 0V11M14 11V6a1.5 1.5 0 013 0v7c0 4-2.5 7-6 7-2.5 0-4-1.2-5.5-3.5L4 13.5a1.5 1.5 0 012.5-1.6L8 14"/></svg>',
  cursor: 'grab', hint: 'Drag to pan (or hold Space with any tool)',
  down(p, e) { CVS.panDrag(e); },
});
