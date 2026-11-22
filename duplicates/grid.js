/* Grid array: rows × cols (including the original), spaced by the selection size + gap. */
CVS.registerDuplicate({
  id: 'grid', label: 'Grid', order: 20,
  panel: `<div class="grid4"><label>Rows <input type="number" id="grR" value="3" min="1" max="50"></label><label>Cols <input type="number" id="grC" value="3" min="1" max="50"></label><label>Gap X <input type="number" id="grGx" value="20"></label><label>Gap Y <input type="number" id="grGy" value="20"></label></div>`,
  compute(src, b) {
    const { G, num } = CVS, out = [], R = Math.min(50, num('grR')), C = Math.min(50, num('grC')), sx = b.w + num('grGx'), sy = b.h + num('grGy');
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) if (r || c) out.push(...src.map(o => Object.assign(G.applyMat(CVS.cloneObj(o), G.T(c * sx, r * sy)), { name: o.name + ' copy' })));
    return { copies: out };
  },
});
