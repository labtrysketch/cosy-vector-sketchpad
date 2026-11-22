/* Delete Anchor Point (−): click an anchor to remove it. */
CVS.registerTool({
  id: 'del', name: 'Delete Anchor Point', shortcut: '-', shortcutLabel: '−', order: 41, group: 'points',
  icon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4l6 9-6 7-6-7z"/><path d="M15 6h6"/></svg>',
  cursor: 'not-allowed', showPoints: 'all', hint: 'Click a point to delete it',
  down(p, e, hit) { if (hit.pt) { CVS.deletePoints([hit.pt.dataset.pt]); CVS.commit(); CVS.status('Point deleted'); } },
});
