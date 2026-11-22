/* Swatches panel: named colour sets. Lisa's Blues (robin's egg → indigo, one navy), the Mono Set (R, G, B, C, M, Y
   tints → shades, same 16-step light-to-dark layout as the blues), the Cosy pinks & browns,
   and My swatches (add the current colour; kept in localStorage).
   Click = fill · Shift+click = stroke (works on the selection and on the style for new shapes, one undo step,
   same as the Fill/Stroke widget). Hover shows the name. Right-click / Alt+click a custom swatch removes it.
   API: CVS.SWATCH_SETS, CVS.applySwatch(hex, 'fill'|'stroke'), CVS.addCustomSwatch(hex?), CVS.removeCustomSwatch(hex). */
(() => {
'use strict';
const { S, $ } = CVS;
const SETS = CVS.SWATCH_SETS = [
  { id: 'blues', name: 'Lisa’s Blues 💙', swatches: [
    ['Ice Blue', '#D6F0F5'], ['Powder Blue', '#B0E0E6'], ['Robin’s Egg', '#96DED1'], ['Tiffany Aqua', '#81D8D0'],
    ['Sky Blue', '#87CEEB'], ['Periwinkle', '#AAB8F0'], ['Cornflower', '#6495ED'], ['Dusty Blue', '#6C8EBF'],
    ['Cerulean', '#2A8FC4'], ['Denim', '#1560BD'], ['Sapphire', '#0F52BA'], ['Cobalt', '#0047AB'],
    ['Ultramarine', '#243DB5'], ['Indigo', '#3D3A9E'], ['Deep Indigo', '#2B2670'], ['Navy', '#1F2A5C'],
  ] },
  { id: 'cosy', name: 'Cosy pinks & browns', swatches: [
    ['Cream', '#FFF8EE'], ['White', '#FFFFFF'], ['Shell Pink', '#F7C6C8'], ['Blush', '#F4B6B9'], ['Rose', '#E58E96'],
    ['Butter', '#F2D06B'], ['Sage', '#A8C3A0'], ['Mint Sage', '#8CB8A8'], ['Oat', '#D8C3B4'], ['Latte', '#9C7B6A'], ['Cocoa', '#6B4A3A'],
  ] },
];
/* Mono Set: RGB + CMY. Laid out exactly like Lisa's Blues: 16 steps, lightest → darkest, 8 per line.
   Even HSL lightness steps (95 % → 20 %, every 5 %) at full saturation on the pure hue, so step 10 (L 50 %)
   is the pure primary itself (#FF0000, #00FF00, #0000FF, #00FFFF, #FF00FF, #FFFF00). */
const hsl = (h, l) => { const S = 1, L = l / 100, a = S * Math.min(L, 1 - L), f = n => { const k = (n + h / 30) % 12, c = L - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(c * 255).toString(16).padStart(2, '0'); }; return ('#' + f(0) + f(8) + f(4)).toUpperCase(); };
const STEPS = CVS.SWATCH_STEPS = Array.from({ length: SETS[0].swatches.length }, (_, i) => 95 - i * 5);   // same count as Lisa's Blues
SETS.splice(1, 0, { id: 'mono', name: 'Mono Set: RGB + CMY', groups: [['Red', 0], ['Green', 120], ['Blue', 240], ['Cyan', 180], ['Magenta', 300], ['Yellow', 60]].map(([n, h]) => ({
  name: n, hue: h, swatches: STEPS.map(l => [`${n} ${l === 50 ? '(pure)' : l + '%'}`, hsl(h, l)]) })) });
SETS.forEach(s => { if (s.groups) s.swatches = s.groups.flatMap(g => g.swatches); });
const LS = 'cvs.swatches.custom.v1', MAX = 32;
const norm = h => { h = String(h || '').trim().toUpperCase(); if (/^#[0-9A-F]{3}$/.test(h)) h = '#' + [...h.slice(1)].map(c => c + c).join(''); return /^#[0-9A-F]{6}$/.test(h) ? h : null; };
let custom = [];
try { custom = (JSON.parse(localStorage.getItem(LS) || '[]') || []).map(norm).filter(Boolean); } catch (e) { custom = []; }
const saveCustom = () => { try { localStorage.setItem(LS, JSON.stringify(custom)); } catch (e) {} };
const nameOf = hex => { for (const s of SETS) for (const [n, h] of s.swatches) if (h === hex) return n; return 'Custom ' + hex; };

CVS.applySwatch = (hex, which = 'fill') => {
  hex = norm(hex); if (!hex) return;
  const vals = { [which]: hex };
  // a stroke on something with no stroke width would be invisible: give it the current width
  if (which === 'stroke') { const w = S.style.sw || 2; if (!S.style.sw) vals.sw = w; if (S.sel.size) CVS.selObjs().forEach(o => { if (!o.sw) o.sw = w; }); }
  CVS.applyStyle(vals);
  CVS.status(`${which === 'fill' ? 'Fill' : 'Stroke'}: ${nameOf(hex)} ${hex}`);
};
const current = () => { const o = CVS.selObjs()[0], w = S.fsActive === 'stroke' ? 'stroke' : 'fill'; const v = o ? o[w] : S.style[w]; return norm(v) || norm(o ? o.fill : S.style.fill); };
CVS.addCustomSwatch = hex => {
  hex = norm(hex || current()); if (!hex) { CVS.toast('Pick a colour first (None can’t be a swatch)'); return false; }
  if (custom.includes(hex)) { CVS.toast(`${hex} is already in My swatches`); return false; }
  custom.push(hex); if (custom.length > MAX) custom.shift(); saveCustom(); draw(); CVS.toast(`Added ${hex} to My swatches 🎨`); return true;
};
CVS.removeCustomSwatch = hex => { hex = norm(hex); const n = custom.length; custom = custom.filter(h => h !== hex); if (custom.length !== n) { saveCustom(); draw(); CVS.status(`Removed ${hex}`); } };
CVS.customSwatches = () => custom.slice();

/* ---------- panel ---------- */
const css = document.createElement('style');
css.textContent = `#swatchPanel .sw-set{margin:4px 0 8px}
#swatchPanel .sw-name{font-size:12px;color:#9C7B6A;margin:2px 0 4px;display:flex;align-items:center;gap:6px}
#swatchPanel .sw-grid{display:grid;grid-template-columns:repeat(8,1fr);gap:5px}
#swatchPanel .sw{aspect-ratio:1;border-radius:8px;border:2px solid #fff;box-shadow:0 0 0 1.5px #EBD9CB;cursor:pointer;padding:0;position:relative;min-width:0}
#swatchPanel .sw:hover{transform:scale(1.12);box-shadow:0 0 0 2px #9C7B6A;z-index:1}
#swatchPanel .sw.is-fill{box-shadow:0 0 0 2.5px #6B4A3A}
#swatchPanel .sw.is-stroke::after{content:'';position:absolute;inset:3px;border-radius:5px;border:2px dashed rgba(255,255,255,.9);outline:1.5px solid rgba(107,74,58,.6)}
#swatchPanel .sw-row{margin:0 0 5px}
#swatchPanel .sw-rowname{font-size:11px;color:#B79F90;margin:0 0 2px}
#swatchPanel .sw-add{font-size:12px;padding:1px 8px;margin-left:auto}
#swatchPanel .sw-empty{grid-column:1/-1;font-size:12px;color:#B79F90}
#swatchPanel .sw-hint{font-size:12px;color:#6B4A3A;min-height:1.2em;margin-top:2px}
#swatchPanel .sw-hint i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:4px;vertical-align:-1px;box-shadow:0 0 0 1px #EBD9CB}`;
document.head.appendChild(css);
const panel = document.createElement('details'); panel.className = 'panel'; panel.id = 'swatchPanel'; panel.open = true;
const props = document.querySelector('.panels details'); props.after(panel);
const sw = (hex, name, set) => `<button class="sw" data-sw="${hex}" data-set="${set}" data-name="${name}" style="background:${hex}" title="${name} · ${hex}\nClick: fill · Shift+click: stroke${set === 'custom' ? ' · right-click: remove' : ''}" aria-label="${name} ${hex}"></button>`;
function draw() {
  panel.innerHTML = `<summary>Swatches</summary>
    ${SETS.map(s => `<div class="sw-set" data-swset="${s.id}"><div class="sw-name">${s.name}</div>${s.groups ? s.groups.map(g => `<div class="sw-row" data-swrow="${g.name}"><div class="sw-rowname">${g.name}</div><div class="sw-grid">${g.swatches.map(([n, h]) => sw(h, n, s.id)).join('')}</div></div>`).join('') : `<div class="sw-grid">${s.swatches.map(([n, h]) => sw(h, n, s.id)).join('')}</div>`}</div>`).join('')}
    <div class="sw-set" data-swset="custom"><div class="sw-name">My swatches <button class="sw-add" id="swAdd" title="Add the current ${'fill (or stroke, when it’s the active one)'} as a swatch">＋ Add current</button></div>
      <div class="sw-grid">${custom.map(h => sw(h, 'Custom ' + h, 'custom')).join('') || '<div class="sw-empty">Pick a colour, then ＋ Add current</div>'}</div></div>
    <div class="sw-hint" id="swHint">Click: fill · Shift+click: stroke</div>`;
  mark();
}
function mark() {
  const o = CVS.selObjs()[0], f = norm(o ? o.fill : S.style.fill), s = norm(o ? o.stroke : S.style.stroke);
  panel.querySelectorAll('.sw').forEach(b => { b.classList.toggle('is-fill', b.dataset.sw === f); b.classList.toggle('is-stroke', b.dataset.sw === s); });
}
panel.addEventListener('click', e => {
  if (e.target.closest('#swAdd')) { e.preventDefault(); return CVS.addCustomSwatch(); }
  const b = e.target.closest('.sw'); if (!b) return;
  if (e.altKey && b.dataset.set === 'custom') return CVS.removeCustomSwatch(b.dataset.sw);
  CVS.applySwatch(b.dataset.sw, e.shiftKey ? 'stroke' : 'fill');
});
panel.addEventListener('contextmenu', e => { const b = e.target.closest('.sw[data-set="custom"]'); if (b) { e.preventDefault(); e.stopPropagation(); CVS.removeCustomSwatch(b.dataset.sw); } });
panel.addEventListener('mouseover', e => { const b = e.target.closest('.sw'), h = $('swHint'); if (!h) return; h.innerHTML = b ? `<i style="background:${b.dataset.sw}"></i>${b.dataset.name || nameOf(b.dataset.sw)} · ${b.dataset.sw}` : 'Click: fill · Shift+click: stroke'; });
panel.addEventListener('mouseleave', () => { const h = $('swHint'); if (h) h.textContent = 'Click: fill · Shift+click: stroke'; });
draw();
const rp = CVS.renderPanels; CVS.renderPanels = (...a) => { rp(...a); mark(); };
})();
