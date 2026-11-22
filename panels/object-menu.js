/* Object ▾ menu in the top bar (next to File): the object/path actions in one place.
   CVS.registerObjectMenuItem({ id, label, key, enabled(), run() }) adds an entry. */
(() => {
'use strict';
const { S, $ } = CVS;
const items = CVS.objectMenuItems = [];
CVS.registerObjectMenuItem = it => { items.push(it); return it; };
const isMac = /Mac|iPhone|iPad/.test(navigator.platform), K = k => isMac ? k.replace('Ctrl+', '⌘').replace('Shift+', '⇧') : k;
const sel = () => S.sel.size > 0;
[
  { id: 'obj-sticker', label: 'Sticker outline…', enabled: sel, run: () => CVS.openStickerNearCanvas() },
  { id: 'obj-typepath', label: 'Type on a path', key: '⇧T', run: () => CVS.setTool('typepath') },
  { id: 'obj-arc', label: 'Arc text', run: () => { const r = $('canvas').getBoundingClientRect(); CVS.setTool('typepath'); CVS.arcText(CVS.toDoc({ clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 })).then(() => CVS.typeOptions()); } },
  { id: 'obj-outlines', label: 'Create outlines', key: K('Shift+Ctrl+O'), enabled: () => CVS.selObjs().some(CVS.isText), run: () => CVS.createOutlines() },
  { id: 'obj-simplify', label: 'Simplify path…', enabled: sel, run: () => $('simplifyBtn').click() },
  { id: 'obj-group', label: 'Group', key: K('Ctrl+G'), enabled: () => S.sel.size > 1, run: () => CVS.group() },
  { id: 'obj-ungroup', label: 'Ungroup', key: K('Shift+Ctrl+G'), enabled: () => CVS.hasGroupInSelection(), run: () => CVS.ungroup() },
  { id: 'obj-new-layer', label: 'New layer', run: () => CVS.addLayer() },
].forEach(CVS.registerObjectMenuItem);
CVS.onBoot(() => {
  const wrap = document.createElement('div'); wrap.className = 'filemenu';
  wrap.innerHTML = `<button id="objBtn" aria-haspopup="true" aria-expanded="false" title="Object & path actions">◇ Object ▾</button><div class="filemenu-list" id="objMenu" role="menu" hidden></div>`;
  $('undoBtn').before(wrap);
  const btn = $('objBtn'), list = $('objMenu');
  const close = () => { list.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
  btn.onclick = e => { e.stopPropagation(); if (!list.hidden) return close();
    list.innerHTML = items.map(i => `<button role="menuitem" data-obj="${i.id}"${i.enabled && !i.enabled() ? ' disabled' : ''}><span>${i.label}</span><kbd>${i.key || ''}</kbd></button>`).join('');
    list.hidden = false; btn.setAttribute('aria-expanded', 'true'); };
  list.onclick = e => { const b = e.target.closest('[data-obj]'); if (!b || b.disabled) return; close(); items.find(i => i.id === b.dataset.obj).run(); };
  document.addEventListener('pointerdown', e => { if (!wrap.contains(e.target)) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
});
})();
