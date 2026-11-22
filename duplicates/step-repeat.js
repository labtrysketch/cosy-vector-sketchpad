/* Step & repeat: each copy is the previous one moved, rotated and scaled around its own centre, with an opacity change. */
CVS.registerDuplicate({
  id: 'step', label: 'Step', order: 40,
  panel: `<div class="grid4"><label>Copies <input type="number" id="stN" value="6" min="1" max="200"></label><label>dX <input type="number" id="stDx" value="40"></label><label>dY <input type="number" id="stDy" value="0"></label><label>Rotate° <input type="number" id="stRot" value="15"></label><label>Scale % <input type="number" id="stScale" value="90"></label><label>Opacity Δ% <input type="number" id="stOp" value="-10"></label></div>
    <p class="sub">Each copy is transformed from the previous one (around its own centre).</p>`,
  compute(src) {
    const { G, num } = CVS, out = []; let prev = src.map(o => G.clone(o));
    for (let i = 1; i <= Math.min(200, num('stN')); i++) {
      const pb = G.bbox(prev), s = num('stScale') / 100;
      const m = G.mul(G.T(num('stDx'), num('stDy')), G.mul(G.R(num('stRot'), pb.cx, pb.cy), G.S(s, s, pb.cx, pb.cy)));
      prev = prev.map((o, j) => { const c = G.applyMat(CVS.cloneObj(o), m); c.name = src[j].name + ' step ' + i; c.opacity = Math.max(0, Math.min(1, +(c.opacity + num('stOp') / 100).toFixed(3))); return c; });
      out.push(...prev.map(o => G.clone(o)));
    }
    return { copies: out };
  },
});
