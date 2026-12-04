/* Section chips above the Ring patterns grid: All · Taj & domes · Petals & leaves · My petals · Dots & shapes.
   The grid is long, so the new shapes used to hide below the fold — this keeps them one click away. */
(() => {
const $ = CVS.$ || (id => document.getElementById(id)), grid = $('rpGrid'); if (!grid) return;
const SECTIONS = [['all', 'All'], ['taj', 'Taj & domes'], ['petals', 'Petals & leaves'], ['mine', 'My petals'], ['basic', 'Dots & shapes']];
const catOf = id => {
  const t = CVS.ringPatternList.find(s => s.id === id);
  if (t && t.cat) return t.cat;
  if (/^(taj-|onion-)/.test(id)) return 'taj';
  if (/^(almond|tip|leaf|hatch|parch|petal|tear)/.test(id)) return 'petals';
  return 'basic';
};
CVS.ringPatternCat = catOf;
let cur = 'all';
const bar = document.createElement('div'); bar.id = 'rpChips'; bar.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px;margin:6px 0';
bar.innerHTML = SECTIONS.map(([k, l]) => `<button type="button" class="rpChip" data-cat="${k}" style="padding:3px 8px;border-radius:12px;font-size:12px">${l}</button>`).join('');
const empty = document.createElement('p'); empty.id = 'rpEmpty'; empty.className = 'sub'; empty.hidden = true;
grid.parentNode.insertBefore(bar, grid); grid.parentNode.insertBefore(empty, grid);
const apply = () => {
  let shown = 0;
  grid.querySelectorAll('button[data-id]').forEach(b => { const on = cur === 'all' || catOf(b.dataset.id) === cur; b.style.display = on ? '' : 'none'; if (on) shown++; });
  bar.querySelectorAll('.rpChip').forEach(c => { const on = c.dataset.cat === cur; c.classList.toggle('on', on); c.style.fontWeight = on ? '700' : ''; c.style.outline = on ? '2px solid #5b8def' : ''; });
  empty.hidden = shown > 0;
  empty.textContent = cur === 'mine' && !shown ? 'Nothing saved yet — build a petal in the Petal composer below and press “Save as my tile”.' : '';
  grid.scrollTop = 0;
};
bar.onclick = e => { const b = e.target.closest('.rpChip'); if (!b) return; cur = b.dataset.cat; apply(); };
const refresh = CVS.refreshRingPatternGrid;
CVS.refreshRingPatternGrid = (...a) => { const r = refresh(...a); const st = grid.scrollTop; apply(); grid.scrollTop = st; return r; };
CVS.ringPatternSection = k => { if (k) { cur = k; apply(); } return cur; };
apply();
})();
