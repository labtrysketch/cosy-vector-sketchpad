/* Offset path: approximate parallel outline as a new path (positive = outward on closed shapes). */
CVS.registerDuplicate({
  id: 'offset', label: 'Offset', order: 50, selectOnlyResult: true,
  panel: `<div class="grid4"><label>Distance <input type="number" id="offD" value="12"></label><label>Miter limit <input type="number" id="offMiter" value="4" min="1" step="0.5"></label></div>
    <p class="sub">Negative distance goes inward. Approximate: curves are sampled, offset, then smoothed.</p>`,
  compute(src) {
    const { G, num } = CVS;
    return { copies: src.map(o => { const c = CVS.cloneObj(o); c.subs = o.subs.map(s => G.offsetSub(s, num('offD'), Math.max(1, num('offMiter')))); c.name = o.name + ' offset'; return c; }) };
  },
});
