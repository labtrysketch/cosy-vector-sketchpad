/* Linear array: N copies, each shifted by (dX, dY) more than the last. */
CVS.registerDuplicate({
  id: 'linear', label: 'Linear', order: 10,
  panel: `<div class="grid4"><label>Copies <input type="number" id="linN" value="4" min="1" max="200"></label><label>dX <input type="number" id="linDx" value="60"></label><label>dY <input type="number" id="linDy" value="0"></label></div>`,
  compute(src) {
    const { G, num } = CVS, out = [];
    for (let i = 1; i <= Math.min(200, num('linN')); i++) out.push(...src.map(o => Object.assign(G.applyMat(CVS.cloneObj(o), G.T(i * num('linDx'), i * num('linDy'))), { name: o.name + ' copy' })));
    return { copies: out };
  },
});
