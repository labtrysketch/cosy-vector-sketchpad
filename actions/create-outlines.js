/* Create Outlines (Shift+Ctrl/Cmd+O, right-click): turn live text into plain, editable paths (glyph outlines). */
(() => {
const { S } = CVS;
CVS.createOutlines = () => {
  const ts = CVS.selObjs().filter(CVS.isText); if (!ts.length) return CVS.toast('Select some text first');
  CVS.finishText?.();
  ts.forEach(o => { delete o.text; delete o.font; delete o.size; delete o.tm; delete o.path; delete o.tp; delete o.tracking; o.name = o.name.replace(/^(Path text|Text) /, 'Outlines '); });
  CVS.commit(); CVS.toast(`Created outlines for ${ts.length} text object${ts.length > 1 ? 's' : ''} ✨`);
};
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && e.key.toLowerCase() === 'o') { e.preventDefault(); e.stopImmediatePropagation(); CVS.createOutlines(); }
}, true);
const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? '⇧⌘O' : 'Shift+Ctrl+O';
CVS.registerMenuItem({ id: 'create-outlines', section: 'path', order: 5, label: 'Create outlines', shortcut: mod,
  icon: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 19L11 5h2l5 14M8.5 13h7"/></svg>',
  when: () => CVS.selObjs().some(CVS.isText), run: CVS.createOutlines });
})();
