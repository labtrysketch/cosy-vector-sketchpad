/* Fill & Stroke widget (bottom of the toolbar), Illustrator-style:
   X = toggle which swatch is active (on top) · Shift+X = swap fill and stroke · D = default (#F4B6B9 / #6B4A3A)
   / = set the active one to None. Click the active swatch (or double-click either) to pick a colour.
   Works on the selection and on the style used for new shapes. */
(() => {
'use strict';
const { S, $ } = CVS;
const DEF = CVS.DEFAULT_STYLE = { fill: '#F4B6B9', stroke: '#6B4A3A' };
S.fsActive = 'fill';
const cur = () => { const o = CVS.selObjs()[0]; return o ? { fill: o.fill || 'none', stroke: o.stroke || 'none' } : { fill: S.style.fill, stroke: S.style.stroke }; };
/* set several style keys at once: one undo step */
CVS.applyStyle = vals => {
  Object.assign(S.style, vals);
  if (S.sel.size) { CVS.selObjs().forEach(o => Object.assign(o, vals)); CVS.commit(); } else CVS.renderPanels();
};
CVS.setActiveSwatch = which => { S.fsActive = which; refresh(); CVS.status(`${which === 'fill' ? 'Fill' : 'Stroke'} is active (X toggles)`); };
CVS.toggleActiveSwatch = () => CVS.setActiveSwatch(S.fsActive === 'fill' ? 'stroke' : 'fill');
CVS.defaultFillStroke = () => { CVS.applyStyle({ ...DEF }); CVS.status('Default fill and stroke'); };
CVS.swapFillStroke = () => {
  const t = S.style.fill; S.style.fill = S.style.stroke; S.style.stroke = t;
  if (S.sel.size) { CVS.selObjs().forEach(o => { const f = o.fill; o.fill = o.stroke; o.stroke = f; }); CVS.commit(); } else CVS.renderPanels();
  CVS.status('Swapped fill and stroke');
};
CVS.setActiveNone = () => { CVS.applyStyle({ [S.fsActive]: 'none' }); CVS.status(`${S.fsActive === 'fill' ? 'Fill' : 'Stroke'}: none`); };

const NONE_BG = 'linear-gradient(to top right, #fff calc(50% - 1.5px), #E0484F calc(50% - 1.5px), #E0484F calc(50% + 1.5px), #fff calc(50% + 1.5px))';
function refresh() {
  const w = $('fsWidget'); if (!w) return;
  const c = cur(), f = w.querySelector('.fsw-fill'), s = w.querySelector('.fsw-stroke');
  f.style.background = c.fill === 'none' ? NONE_BG : c.fill; f.dataset.none = c.fill === 'none';
  s.style.background = c.stroke === 'none' ? NONE_BG : c.stroke; s.dataset.none = c.stroke === 'none';
  w.classList.toggle('stroke-active', S.fsActive === 'stroke');
  f.setAttribute('aria-pressed', S.fsActive === 'fill'); s.setAttribute('aria-pressed', S.fsActive === 'stroke');
  // with nothing selected keep the control bar in step with the style for new shapes
  if (!S.sel.size) {
    $('fillNone').checked = S.style.fill === 'none'; if (S.style.fill !== 'none') $('fillColor').value = S.style.fill;
    $('strokeNone').checked = S.style.stroke === 'none'; if (S.style.stroke !== 'none') $('strokeColor').value = S.style.stroke;
  }
}
CVS.refreshFillStroke = refresh;
const panels = CVS.renderPanels; CVS.renderPanels = (...a) => { panels(...a); refresh(); };

CVS.onBoot(() => {
  const w = document.createElement('div'); w.id = 'fsWidget'; w.className = 'fsw';
  w.innerHTML = `<div class="fsw-sq">
      <div class="fsw-stroke" role="button" tabindex="-1" title="Stroke — click to make active, click again for a colour (X toggles)"><i></i></div>
      <div class="fsw-fill" role="button" tabindex="-1" title="Fill — click to make active, click again for a colour (X toggles)"></div>
    </div>
    <div class="fsw-row">
      <span class="fsw-btn" id="fswDefault" role="button" title="Default fill and stroke (D)"><svg viewBox="0 0 12 12" width="12" height="12"><rect x="0.5" y="0.5" width="7" height="7" fill="#F4B6B9" stroke="#6B4A3A"/><rect x="4.5" y="4.5" width="7" height="7" fill="none" stroke="#6B4A3A" stroke-width="1.6"/></svg></span>
      <span class="fsw-btn" id="fswSwap" role="button" title="Swap fill and stroke (Shift+X)">⇄</span>
      <span class="fsw-btn" id="fswNone" role="button" title="None (/)"><svg viewBox="0 0 12 12" width="12" height="12"><rect x="0.5" y="0.5" width="11" height="11" fill="#fff" stroke="#9C7B6A"/><path d="M1 11L11 1" stroke="#E0484F" stroke-width="1.6"/></svg></span>
    </div>`;
  $('toolbar').appendChild(w);
  const pick = which => { const inp = $(which === 'fill' ? 'fillColor' : 'strokeColor'); inp.value = (cur()[which] !== 'none' && cur()[which]) || DEF[which]; inp.click(); };
  w.querySelector('.fsw-fill').onclick = () => S.fsActive === 'fill' ? pick('fill') : CVS.setActiveSwatch('fill');
  w.querySelector('.fsw-stroke').onclick = () => S.fsActive === 'stroke' ? pick('stroke') : CVS.setActiveSwatch('stroke');
  w.querySelector('.fsw-fill').ondblclick = () => pick('fill'); w.querySelector('.fsw-stroke').ondblclick = () => pick('stroke');
  $('fswDefault').onclick = CVS.defaultFillStroke; $('fswSwap').onclick = CVS.swapFillStroke; $('fswNone').onclick = CVS.setActiveNone;
  refresh();
});

CVS.registerShortcut({ id: 'fs-default', keys: 'd', run: CVS.defaultFillStroke });
CVS.registerShortcut({ id: 'fs-swap', keys: 'Shift+X', run: CVS.swapFillStroke });
CVS.registerShortcut({ id: 'fs-toggle', keys: 'x', run: CVS.toggleActiveSwatch });
CVS.registerShortcut({ id: 'fs-none', keys: '/', run: CVS.setActiveNone });

const sz = s => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${s}</svg>`;
[
  { id: 'fs-swap', section: 'style', order: 1, label: 'Swap fill and stroke', icon: sz('<path d="M7 4l-3 3 3 3M4 7h11a4 4 0 014 4M17 20l3-3-3-3M20 17H9a4 4 0 01-4-4"/>'), shortcut: 'Shift+X', run: CVS.swapFillStroke },
  { id: 'fs-default', section: 'style', order: 2, label: 'Default fill and stroke', icon: sz('<rect x="3" y="3" width="11" height="11" fill="#F4B6B9"/><rect x="10" y="10" width="11" height="11"/>'), shortcut: 'D', run: CVS.defaultFillStroke },
  { id: 'fs-none', section: 'style', order: 3, label: () => `${S.fsActive === 'fill' ? 'Fill' : 'Stroke'}: none`, icon: sz('<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M5 19L19 5" stroke="#E0484F"/>'), shortcut: '/', run: CVS.setActiveNone },
].forEach(CVS.registerMenuItem);
})();
