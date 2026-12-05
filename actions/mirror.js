/* Mirror: Flip horizontal / Flip vertical and Mirror copy, as their own module.
   Buttons go in the Properties · Transform panel. The same actions are in
   Object ▾, the right-click menu, and on Shift+H / Shift+V (flip around the
   selection's own centre, one undo step). Mirror copy duplicates, flips the
   copy, and sits it beside the original (to the right, or below). */
(() => {
  'use strict';
  const { S, G, $ } = CVS;
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
  const K = k => isMac ? k.replace('Shift+', '⇧') : k;

  const hasSel = () => S.sel.size > 0;

  /* Flip around the selection's own centre. Mirror copy flips around the
     right edge (horizontal) or bottom edge (vertical) so the copy sits flush
     beside the original. One CVS.runOp = one undo step. */
  const flip = (axis, copy) => {
    if (!hasSel()) return CVS.toast('Select something first 🌸');
    const horiz = axis === 'h';
    const op = {
      dx: 0, dy: 0, rot: 0,
      sx: horiz ? -1 : 1, sy: horiz ? 1 : -1,
      fx: copy && horiz ? 1 : 0.5,
      fy: copy && !horiz ? 1 : 0.5,
      copy: !!copy,
    };
    CVS.runOp(op);
    CVS.status(copy
      ? (horiz ? 'Mirror copy — flipped copy placed to the right' : 'Mirror copy — flipped copy placed below')
      : (horiz ? 'Flipped horizontal' : 'Flipped vertical'));
  };

  CVS.flipHorizontal = () => flip('h', false);
  CVS.flipVertical = () => flip('v', false);
  CVS.mirrorCopyHorizontal = () => flip('h', true);
  CVS.mirrorCopyVertical = () => flip('v', true);

  const iconFlipH = '<path d="M12 3v18M5 8l-3 4 3 4M19 8l3 4-3 4M8 12H2M16 12h6"/>';
  const iconFlipV = '<path d="M3 12h18M8 5l4-3 4 3M8 19l4 3 4-3M12 8V2M12 16v6"/>';
  const iconCopyH = '<rect x="3" y="6" width="7" height="12" rx="1"/><path d="M14 6h5v12h-5M12 3v18"/>';
  const iconCopyV = '<rect x="6" y="3" width="12" height="7" rx="1"/><path d="M6 14v5h12v-5M3 12h18"/>';
  const sz = d => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;

  [
    { id: 'obj-flip-h', label: 'Flip horizontal', key: K('Shift+H'), enabled: hasSel, run: CVS.flipHorizontal },
    { id: 'obj-flip-v', label: 'Flip vertical', key: K('Shift+V'), enabled: hasSel, run: CVS.flipVertical },
    { id: 'obj-mirror-copy-h', label: 'Mirror copy horizontal', enabled: hasSel, run: CVS.mirrorCopyHorizontal },
    { id: 'obj-mirror-copy-v', label: 'Mirror copy vertical', enabled: hasSel, run: CVS.mirrorCopyVertical },
  ].forEach(CVS.registerObjectMenuItem);

  [
    { id: 'flip-h', section: 'arrange', order: 4, label: 'Flip horizontal', icon: sz(iconFlipH), shortcut: K('Shift+H'), when: c => c.sel > 0, enabled: c => c.sel > 0, run: CVS.flipHorizontal },
    { id: 'flip-v', section: 'arrange', order: 5, label: 'Flip vertical', icon: sz(iconFlipV), shortcut: K('Shift+V'), when: c => c.sel > 0, enabled: c => c.sel > 0, run: CVS.flipVertical },
    { id: 'mirror-copy-h', section: 'arrange', order: 6, label: 'Mirror copy horizontal', icon: sz(iconCopyH), when: c => c.sel > 0, enabled: c => c.sel > 0, run: CVS.mirrorCopyHorizontal },
    { id: 'mirror-copy-v', section: 'arrange', order: 7, label: 'Mirror copy vertical', icon: sz(iconCopyV), when: c => c.sel > 0, enabled: c => c.sel > 0, run: CVS.mirrorCopyVertical },
  ].forEach(CVS.registerMenuItem);

  CVS.registerShortcut({ id: 'flip-h', keys: 'Shift+H', run: () => CVS.flipHorizontal() });
  CVS.registerShortcut({ id: 'flip-v', keys: 'Shift+V', run: () => CVS.flipVertical() });

  const css = document.createElement('style');
  css.textContent = `
    .mirror-row { display: flex; gap: 6px; margin-top: 6px; flex-wrap: wrap; }
    .mirror-row button { flex: 1; font-size: 12.5px; padding: 5px 8px; }
    .mirror-row button:disabled { opacity: .45; }
    p.sub.mirror-label { margin: 10px 0 0; }
  `;
  document.head.appendChild(css);

  const sync = () => {
    const on = hasSel();
    ['flipH', 'flipV', 'mirrorCopyH', 'mirrorCopyV'].forEach(id => { const b = $(id); if (b) b.disabled = !on; });
  };

  CVS.onBoot(() => {
    const xywh = $('tX') && $('tX').closest('.grid4');
    if (!xywh || $('mirrorBtns')) return;
    const box = document.createElement('div');
    box.id = 'mirrorBtns';
    box.innerHTML = `
      <p class="sub mirror-label">Mirror</p>
      <div class="mirror-row">
        <button type="button" id="flipH" title="Flip the selection left-to-right around its centre (Shift+H)">Flip horizontal ⇋</button>
        <button type="button" id="flipV" title="Flip the selection top-to-bottom around its centre (Shift+V)">Flip vertical ⇵</button>
      </div>
      <div class="mirror-row">
        <button type="button" id="mirrorCopyH" title="Duplicate the selection, flip the copy left-to-right, and place it to the right of the original">Mirror copy ⇋</button>
        <button type="button" id="mirrorCopyV" title="Duplicate the selection, flip the copy top-to-bottom, and place it below the original">Mirror copy ⇵</button>
      </div>`;
    xywh.after(box);
    $('flipH').onclick = CVS.flipHorizontal;
    $('flipV').onclick = CVS.flipVertical;
    $('mirrorCopyH').onclick = CVS.mirrorCopyHorizontal;
    $('mirrorCopyV').onclick = CVS.mirrorCopyVertical;
    sync();
  });

  const render = CVS.render;
  CVS.render = (...a) => { const r = render(...a); sync(); return r; };
})();
