/* Radial array: Count items (including the original) around a centre; optional rotation of each copy. */
CVS.registerDuplicate({
  id: 'radial', label: 'Radial', order: 30,
  panel: `<div class="grid4"><label>Count <input type="number" id="radN" value="8" min="2" max="200"></label><label>Radius <input type="number" id="radR" value="150" min="0"></label><label>Start° <input type="number" id="radStart" value="0"></label></div>
    <label class="chk"><input type="checkbox" id="radRotate" checked> Rotate copies</label>
    <label class="chk"><input type="checkbox" id="radCustom"> Custom centre</label>
    <div class="grid4"><label>Centre X <input type="number" id="radCx" value="500"></label><label>Centre Y <input type="number" id="radCy" value="500"></label></div>
    <button id="radPick" class="wide">🎯 Pick centre on canvas</button>
    <p class="sub">Without a custom centre, the centre sits one radius below the selection, so the original stays at the top.</p>`,
  mount(el) {
    el.querySelector('#radPick').onclick = () => CVS.pickPoint(p => {
      CVS.$('radCustom').checked = true; CVS.$('radCx').value = Math.round(p.x); CVS.$('radCy').value = Math.round(p.y);
      CVS.status(`Radial centre set to ${Math.round(p.x)}, ${Math.round(p.y)}`); CVS.renderPreview();
    }, '🎯 Click on the canvas to set the radial centre');
  },
  compute(src, b) {
    const { G, num, $ } = CVS, out = [];
    const n = Math.max(2, Math.min(200, num('radN'))), rot = $('radRotate').checked, st = num('radStart');
    const [cx, cy] = $('radCustom').checked ? [num('radCx'), num('radCy')] : [b.cx, b.cy + num('radR')];
    for (let i = 1; i < n; i++) {
      let m = G.R(st + 360 * i / n, cx, cy);
      if (!rot) { const p = G.ap(m, b.cx, b.cy); m = G.T(p[0] - b.cx, p[1] - b.cy); }
      out.push(...src.map(o => Object.assign(G.applyMat(CVS.cloneObj(o), m), { name: o.name + ' copy' })));
    }
    return { copies: out, centre: [cx, cy], radius: Math.hypot(b.cx - cx, b.cy - cy) };
  },
});
