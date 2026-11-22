/* Align panel (+ right-click menu with 2+ objects selected).
   2+ objects: align to the selection's bounds. 1 object: align to the artboard.
   Distribute spaces 3+ objects with equal gaps (horizontally / vertically). Groups move as one unit. */
(() => {
'use strict';
const { S, G, $ } = CVS;
/* selection split into units: each group is one unit */
const units = () => { const m = new Map(); for (const o of CVS.selObjs()) { const k = o.group || o.id; if (!m.has(k)) m.set(k, []); m.get(k).push(o); } return [...m.values()].map(objs => ({ objs, b: G.bbox(objs) })).filter(u => u.b); };
const move = (u, dx, dy) => { if (Math.abs(dx) > 1e-9 || Math.abs(dy) > 1e-9) u.objs.forEach(o => G.applyMat(o, G.T(dx, dy))); };
CVS.align = how => {
  const us = units(); if (!us.length) return CVS.toast('Select something to align 🌸');
  const one = us.length === 1, T = one ? { x: 0, y: 0, w: S.ab.w, h: S.ab.h } : G.bbox(CVS.selObjs());
  for (const u of us) {
    const b = u.b;
    if (how === 'left') move(u, T.x - b.x, 0);
    else if (how === 'hcenter') move(u, T.x + T.w / 2 - (b.x + b.w / 2), 0);
    else if (how === 'right') move(u, T.x + T.w - (b.x + b.w), 0);
    else if (how === 'top') move(u, 0, T.y - b.y);
    else if (how === 'vcenter') move(u, 0, T.y + T.h / 2 - (b.y + b.h / 2));
    else if (how === 'bottom') move(u, 0, T.y + T.h - (b.y + b.h));
  }
  CVS.commit(); CVS.status(`Aligned ${LABEL[how].toLowerCase()}${one ? ' to the artboard' : ''}`);
};
CVS.distribute = axis => {
  const us = units(); if (us.length < 3) return CVS.toast('Select 3 or more objects to distribute');
  const X = axis === 'h', pos = b => X ? b.x : b.y, size = b => X ? b.w : b.h;
  us.sort((a, b) => pos(a.b) - pos(b.b));
  const first = us[0].b, last = us.reduce((m, u) => pos(u.b) + size(u.b) > pos(m.b) + size(m.b) ? u : m, us[0]).b;
  const span = pos(last) + size(last) - pos(first), total = us.reduce((s, u) => s + size(u.b), 0), gap = (span - total) / (us.length - 1);
  let at = pos(first);
  for (const u of us) { const d = at - pos(u.b); move(u, X ? d : 0, X ? 0 : d); at += size(u.b) + gap; }
  CVS.commit(); CVS.status(`Distributed ${X ? 'horizontally' : 'vertically'} — gap ${Math.round(gap)} px`);
};
const sz = s => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${s}</svg>`;
const ICON = {
  left: sz('<path d="M4 3v18"/><rect x="7" y="6" width="12" height="4" rx="1"/><rect x="7" y="14" width="7" height="4" rx="1"/>'),
  hcenter: sz('<path d="M12 3v18"/><rect x="5" y="6" width="14" height="4" rx="1"/><rect x="8" y="14" width="8" height="4" rx="1"/>'),
  right: sz('<path d="M20 3v18"/><rect x="5" y="6" width="12" height="4" rx="1"/><rect x="10" y="14" width="7" height="4" rx="1"/>'),
  top: sz('<path d="M3 4h18"/><rect x="6" y="7" width="4" height="12" rx="1"/><rect x="14" y="7" width="4" height="7" rx="1"/>'),
  vcenter: sz('<path d="M3 12h18"/><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="8" width="4" height="8" rx="1"/>'),
  bottom: sz('<path d="M3 20h18"/><rect x="6" y="5" width="4" height="12" rx="1"/><rect x="14" y="10" width="4" height="7" rx="1"/>'),
  dh: sz('<path d="M3 4v16M21 4v16"/><rect x="7" y="8" width="3" height="8" rx="1"/><rect x="14" y="8" width="3" height="8" rx="1"/>'),
  dv: sz('<path d="M4 3h16M4 21h16"/><rect x="8" y="7" width="8" height="3" rx="1"/><rect x="8" y="14" width="8" height="3" rx="1"/>'),
};
const LABEL = { left: 'Align left', hcenter: 'Align centre', right: 'Align right', top: 'Align top', vcenter: 'Align middle', bottom: 'Align bottom' };
// panel, inserted after Properties
const panel = document.createElement('details'); panel.className = 'panel'; panel.id = 'alignPanel'; panel.open = true;
panel.innerHTML = `<summary>Align</summary>
  <div class="align-row">${['left', 'hcenter', 'right', 'top', 'vcenter', 'bottom'].map(k => `<button data-align="${k}" title="${LABEL[k]}">${ICON[k]}</button>`).join('')}</div>
  <div class="align-row"><button data-dist="h" title="Distribute horizontally (equal gaps, 3+ objects)">${ICON.dh}</button><button data-dist="v" title="Distribute vertically (equal gaps, 3+ objects)">${ICON.dv}</button><span class="sub" id="alignTo">Select objects</span></div>`;
const props = document.querySelector('.panels details'); props.after(panel);
panel.addEventListener('click', e => { const a = e.target.closest('[data-align]'), d = e.target.closest('[data-dist]'); if (a) CVS.align(a.dataset.align); if (d) CVS.distribute(d.dataset.dist); });
const rp = CVS.renderPanels;
CVS.renderPanels = (...a) => {
  rp(...a);
  const n = units().length;
  panel.querySelectorAll('[data-align]').forEach(b => b.disabled = n < 1);
  panel.querySelectorAll('[data-dist]').forEach(b => b.disabled = n < 3);
  $('alignTo').textContent = n === 0 ? 'Select objects' : n === 1 ? 'Aligns to the artboard' : `Aligns ${n} to the selection`;
};
// right-click: 2+ objects
const many = c => c.sel >= 2;
Object.keys(LABEL).forEach((k, i) => CVS.registerMenuItem({ id: 'align-' + k, section: 'align', order: i + 1, label: LABEL[k], icon: ICON[k].replace(/18/g, '16'), when: many, run: () => CVS.align(k) }));
CVS.registerMenuItem({ id: 'dist-h', section: 'align', order: 7, label: 'Distribute horizontally', icon: ICON.dh.replace(/18/g, '16'), when: many, enabled: () => units().length >= 3, run: () => CVS.distribute('h') });
CVS.registerMenuItem({ id: 'dist-v', section: 'align', order: 8, label: 'Distribute vertically', icon: ICON.dv.replace(/18/g, '16'), when: many, enabled: () => units().length >= 3, run: () => CVS.distribute('v') });
})();
