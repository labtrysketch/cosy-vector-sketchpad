/* Shape tool (M): one toolbar button for every drag-to-draw shape, with a picker in the options bar
   (and in the right-click menu). The last shape picked (and its settings) is remembered in localStorage.
   L jumps straight to the Ellipse, Illustrator-style, without changing the remembered shape.
   Shapes register themselves from tools/shapes/*.js:
     CVS.registerShape({ id, label, icon, order, build(x, y, w, h, settings) -> subs, options: [{ key, label, min, max, step, suffix }] }) */
(() => {
'use strict';
const KEY = 'cvs.shape.v1';
const shapes = CVS.shapes = [];
let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { saved = {}; }
const st = CVS.shapeState = { kind: saved.kind || 'rect', cfg: Object.assign({ radius: 20, sides: 6, points: 5, inner: 50 }, saved.cfg || {}) };
let current = st.kind, pending = null;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* private mode */ } };
const shape = id => shapes.find(s => s.id === id) || shapes[0];
CVS.registerShape = s => { if (s.defaults) for (const k in s.defaults) if (st.cfg[k] == null) st.cfg[k] = s.defaults[k]; shapes.push(s); shapes.sort((a, b) => (a.order || 99) - (b.order || 99)); return s; };

const esc = s => String(s).replace(/"/g, '&quot;');
const btn = () => document.querySelector('#toolbar [data-tool="shape"]');
const syncName = () => { if (CVS.S.tool === 'shape') CVS.$('toolName').textContent = `Shape (M) · ${shape(current).label}`; };
const syncButton = () => { syncName(); const b = btn(), sh = shape(current); const t = CVS.tools.find(x => x.id === 'shape'); if (t && sh) t.icon = sh.icon;   // context-menu tool strip follows too
  if (b && sh) { b.innerHTML = sh.icon; b.title = `Shape (M) — ${sh.label}. pick the shape in the options bar`; } };
function renderOptions(el) {
  el = el || CVS.$('toolOptions'); const sh = shape(current);
  el.innerHTML = `<span class="shape-pick" role="radiogroup" aria-label="Shape">${shapes.map(s => `<button data-shape="${s.id}" class="${s.id === current ? 'on' : ''}" title="${esc(s.label)}" role="radio" aria-checked="${s.id === current}">${s.icon}</button>`).join('')}</span>`
    + (sh.options || []).map(o => `<label>${o.label} <input type="number" data-cfg="${o.key}" value="${st.cfg[o.key]}" min="${o.min}" max="${o.max}" step="${o.step || 1}">${o.suffix || ''}</label>`).join('');
  el.querySelectorAll('[data-shape]').forEach(b => b.onclick = () => CVS.pickShape(b.dataset.shape));
  el.querySelectorAll('[data-cfg]').forEach(inp => inp.addEventListener('input', () => { const o = sh.options.find(x => x.key === inp.dataset.cfg), v = +inp.value; if (Number.isFinite(v)) { st.cfg[o.key] = Math.max(o.min, Math.min(o.max, v)); save(); } }));
}
/* pick a shape from the picker / menu: it becomes the remembered one */
CVS.pickShape = id => {
  if (!shapes.some(s => s.id === id)) return;
  current = st.kind = id; save();
  if (CVS.S.tool !== 'shape') CVS.setTool('shape'); else { renderOptions(); syncButton(); }
  CVS.status(`Shape: ${shape(id).label}`);
};
CVS.currentShape = () => current;
/* Scale unit-circle points so their bounding box fills x,y,w,h exactly (shared by polygon + star). */
CVS.fitPoints = (pts, x, y, w, h) => {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), sw = (Math.max(...xs) - x0) || 1, sh = (Math.max(...ys) - y0) || 1;
  return pts.map(p => CVS.G.node(x + (p[0] - x0) / sw * w, y + (p[1] - y0) / sh * h));
};

CVS.shapeTool({
  id: 'shape', name: 'Shape', shortcut: 'm', shortcutLabel: 'M', order: 50,
  icon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="6" width="16" height="12" rx="1.5"/></svg>',
  hint: 'Drag to draw · Shift = equal sides · Alt = from centre · pick the shape in the bar above · becomes an editable path',
  objName: () => shape(current).label,
  build: (x, y, w, h) => shape(current).build(x, y, w, h, st.cfg),
  activate() { current = pending || st.kind; pending = null; renderOptions(); syncButton(); },
  options(el) { renderOptions(el); },
});
// one right-click item per shape (added at boot so every shape file has registered)
CVS.onBoot(() => {
  const tool = CVS.tools.find(t => t.id === 'shape');
  tool.menu = shapes.map((s, i) => ({ id: 'shape-' + s.id, section: 'tool', order: i + 1, label: s.label, icon: s.icon.replace(/width="20" height="20"/, 'width="16" height="16"'), checked: () => current === s.id, run: () => CVS.pickShape(s.id) }));
  syncButton();
});
// L = Ellipse (one-off, Illustrator's key); M returns to the remembered shape
CVS.registerShortcut({ id: 'shape-ellipse', keys: 'l', run: () => { pending = 'ellipse'; CVS.setTool('shape'); } });
})();
