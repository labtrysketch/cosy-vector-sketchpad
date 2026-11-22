/* Symbols library panel (for stickers). Click a symbol to insert it in the middle of the view, or drag it onto
   the canvas. Each comes in as one editable path using the current fill and stroke.
   Symbols are plain vector paths drawn in a 100 × 100 box, registered from symbols/*.js:
     CVS.registerSymbol({ id, label, category, d: 'M… Z' | build: () => subs, rule: 'evenodd' | 'nonzero' })
   All symbols shipped here are original drawings made for this app (no icon fonts, no third-party artwork). */
(() => {
'use strict';
const { S, G, $ } = CVS;
const list = CVS.symbols = [];
const CATS = ['Arrows', 'Stars', 'Shapes', 'Things', 'Bubbles'];
CVS.registerSymbol = s => { list.push(s); return s; };
const subsOf = sym => sym.build ? sym.build() : G.parseD(sym.d);
const fitTo = (subs, cx, cy, size) => {
  const tmp = { subs: G.clone(subs) }, b = G.bbox([tmp]), k = size / Math.max(b.w, b.h);
  G.applyMat(tmp, G.mul(G.T(cx, cy), G.mul(G.S(k, k), G.T(-b.cx, -b.cy))));
  return tmp.subs;
};
/* insert a symbol centred on (cx, cy) in document units, `size` = its longer side */
CVS.insertSymbol = (id, cx, cy, size) => {
  const sym = list.find(s => s.id === id); if (!sym) return null;
  if (cx == null) { const r = $('canvas').getBoundingClientRect(); cx = S.view.x + r.width / 2 / S.view.z; cy = S.view.y + r.height / 2 / S.view.z; }
  size = size || Math.max(4, +($('symSize')?.value) || 120);
  const style = { ...S.style }; if (style.fill === 'none' && style.stroke === 'none') style.fill = CVS.DEFAULT_STYLE?.fill || '#F4B6B9';
  const o = CVS.makeObj(fitTo(subsOf(sym), cx, cy, size), sym.label, style);
  if (sym.rule) o.fillRule = sym.rule;
  S.objs.push(o); S.sel = new Set([o.id]); S.psel.clear(); CVS.commit();
  CVS.status(`Added ${sym.label} — it is an editable path`);
  return o;
};
const preview = sym => { const subs = fitTo(subsOf(sym), 50, 50, 84); return `<svg viewBox="0 0 100 100" width="30" height="30" aria-hidden="true"><path d="${G.toD(subs)}" fill="#F4B6B9" stroke="#6B4A3A" stroke-width="5" stroke-linejoin="round" fill-rule="${sym.rule || 'nonzero'}"/></svg>`; };

const panel = document.createElement('details'); panel.className = 'panel'; panel.id = 'symbolsPanel'; panel.open = true;
$('alignPanel') ? $('alignPanel').after(panel) : document.querySelector('.panels').appendChild(panel);
CVS.onBoot(() => {
  const cats = [...new Set([...CATS.filter(c => list.some(s => s.category === c)), ...list.map(s => s.category || 'More')])];
  panel.innerHTML = `<summary>Symbols</summary>
    <div class="sym-head"><span class="sub">Click to add · or drag onto the canvas</span><label>Size <input type="number" id="symSize" value="120" min="4" max="5000" step="10"></label></div>
    ${cats.map(c => `<div class="sym-cat">${c}</div><div class="sym-grid">${list.filter(s => (s.category || 'More') === c).map(s => `<button class="sym" data-sym="${s.id}" title="${s.label}">${preview(s)}</button>`).join('')}</div>`).join('')}`;
  let drag = null;
  panel.addEventListener('pointerdown', e => {
    const b = e.target.closest('[data-sym]'); if (!b || e.button !== 0) return;
    e.preventDefault(); drag = { id: b.dataset.sym, x: e.clientX, y: e.clientY, ghost: null, html: b.innerHTML };
  });
  document.addEventListener('pointermove', e => {
    if (!drag) return;
    if (!drag.ghost && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 5) { drag.ghost = document.createElement('div'); drag.ghost.className = 'sym-ghost'; drag.ghost.innerHTML = drag.html; document.body.appendChild(drag.ghost); }
    if (drag.ghost) { drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px'; const over = !!document.elementFromPoint(e.clientX, e.clientY)?.closest('#stage'); drag.ghost.classList.toggle('ok', over); }
  });
  document.addEventListener('pointerup', e => {
    if (!drag) return; const d = drag; drag = null;
    if (!d.ghost) { CVS.insertSymbol(d.id); return; }   // a plain click
    d.ghost.remove();
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (el?.closest('#stage') && !el.closest('.ruler,.ruler-corner')) { const p = CVS.toDoc(e); CVS.insertSymbol(d.id, p.x, p.y); }
  });
});
})();
