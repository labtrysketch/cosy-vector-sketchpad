/* Ring Patterns (scrollable panel above Duplicate): ~28 original "brush strips". Select a circle or ring (an object about as
   wide as tall: ellipse, ornament bauble, mandala ring…), click a swatch, and the shape is repeated around it as separate,
   editable vector shapes (one group). Controls: Count or Spacing, Size (% of the radius), Outside / Inside / On the line,
   half-step offset, line width, "Replace the last pattern on this circle".
   Cells are drawn in a unit box (x along the circle, y from 0 at the base to -1 at the tip) and flipped for "Inside".
   API: CVS.RING_PATTERNS (list), CVS.applyRingPattern(id, cfg) → objects added. Black outline + white fill, or solid black. */
(() => {
'use strict';
const { S, G, $ } = CVS, nd = G.node;
const P = pts => ({ closed: true, nodes: pts.map(p => nd(p[0], p[1])) });
const circ = (x, y, r) => G.ellipseSubs(x, y, r, r)[0];
const flipY = sub => ({ closed: sub.closed, nodes: sub.nodes.map(n => ({ ...n, y: -1 - n.y, hin: n.hin && [n.hin[0], -1 - n.hin[1]], hout: n.hout && [n.hout[0], -1 - n.hout[1]] })).reverse().map(n => ({ ...n, hin: n.hout, hout: n.hin })) });
const tear = () => ({ closed: true, nodes: [nd(0, -1, [-0.08, -0.55], [0.08, -0.55]), nd(0, 0, [0.7, -0.05], [-0.7, -0.05])] });
const sparkle = () => { const pts = []; for (let i = 0; i < 8; i++) { const a = -Math.PI / 2 + i * Math.PI / 4, r = i % 2 ? 0.14 : 0.5; pts.push([r * Math.cos(a), -0.5 + r * Math.sin(a)]); } return P(pts); };
/* base shapes: [id, label, aspect (width/height), [subs…]]; each gets an outline and a filled variant unless 'mixed' */
const BASE = [
  ['dot-s', 'Small dots', 1, () => [circ(0, -0.5, 0.2)]],
  ['dot-l', 'Large dots', 1, () => [circ(0, -0.5, 0.5)]],
  ['scallop', 'Scallops', 1, () => [{ closed: true, nodes: [nd(-0.5, 0, null, [-0.58, -1.25]), nd(0.5, 0, [0.58, -1.25], null)] }]],
  ['tear-out', 'Teardrops out', 0.6, () => [tear()]],
  ['tear-in', 'Teardrops in', 0.6, () => [flipY(tear())]],
  ['tri', 'Triangles', 1, () => [P([[-0.5, 0], [0.5, 0], [0, -1]])]],
  ['saw', 'Sawtooth', 1, () => [P([[-0.5, 0], [0.5, 0], [0.5, -1]])]],
  ['diamond', 'Diamonds', 0.7, () => [P([[0, 0], [0.35, -0.5], [0, -1], [-0.35, -0.5]])]],
  ['dash', 'Dashes', 0.22, () => [P([[-0.11, 0], [0.11, 0], [0.11, -1], [-0.11, -1]])]],
  ['bar', 'Bars', 1, () => [P([[-0.5, 0], [0.5, 0], [0.5, -0.25], [-0.5, -0.25]])]],
  ['petal', 'Petals', 0.4, () => [{ closed: true, nodes: [nd(0, 0, [-0.3, -0.3], [0.3, -0.3]), nd(0, -1, [0.18, -0.7], [-0.18, -0.7])] }]],
  ['sparkle', 'Sparkles', 1, () => [sparkle()]],
  ['dots2', 'Double dots', 0.44, () => [circ(0, -0.25, 0.22), circ(0, -0.75, 0.22)]],
];
const MIXED = [
  ['bead', 'Beads', 1, () => [[circ(0, -0.5, 0.5), 'o'], [circ(0, -0.5, 0.14), 'f']]],
  ['dotdash', 'Dot + dash', 0.4, () => [[P([[-0.09, -0.42], [0.09, -0.42], [0.09, -1], [-0.09, -1]]), 'o'], [circ(0, -0.2, 0.2), 'f']]],
];
const LIST = [];
for (const [id, label, ar, f] of BASE) for (const mode of ['o', 'f']) LIST.push({ id: id + '-' + mode, label: label + (mode === 'o' ? ' (outline)' : ' (filled)'), ar, make: () => f().map(s => [s, mode]) });
for (const [id, label, ar, f] of MIXED) LIST.push({ id, label, ar, make: f });
CVS.RING_PATTERNS = LIST.map(s => s.id);

const cfg = { mode: 'count', count: 24, spacing: 40, size: 10, sw: 2.5, side: 'out', half: false, replace: true, style: LIST[0].id };
const STYLE = (m, sw) => {
  const [b, k] = String(m).split(':'), w = k == null ? sw : +(sw * k).toFixed(3);   // "o:0.5" = outline at half the Line weight
  return b === 'f' ? { fill: '#000000', stroke: '#000000', sw: w, opacity: 1 }
    : b === 'l' ? { fill: 'none', stroke: '#000000', sw: w, opacity: 1 }
    : b === 'w' ? { fill: 'none', stroke: '#FFFFFF', sw: w, opacity: 1 }
    : { fill: '#FFFFFF', stroke: '#000000', sw: w, opacity: 1 };
};

CVS.applyRingPattern = (id, o = {}) => {
  const c = { ...cfg, ...o }, style = o.tile || LIST.find(s => s.id === id); if (!style) return null;
  let sel = CVS.selObjs().filter(x => !x.mcopy);
  let b = sel.length ? G.bbox(sel) : null;
  const round = b && Math.abs(b.w - b.h) <= 0.08 * Math.max(b.w, b.h);
  if (!round) { const fb = CVS.resolveRingPatternTarget?.(); if (fb) { sel = [fb]; b = G.bbox(sel); } }
  const hint = 'Draw a circle with the oval tool and click it, then pick a pattern';
  if (!sel.length || !b || Math.abs(b.w - b.h) > 0.08 * Math.max(b.w, b.h)) { CVS.toast(hint); return null; }
  const cx = b.cx, cy = b.cy, r = (b.w + b.h) / 4, tag = sel[0].id;
  const n = c.mode === 'spacing' ? Math.max(3, Math.round(2 * Math.PI * r / Math.max(2, c.spacing))) : Math.max(3, Math.min(400, Math.round(c.count)));
  const sp = 2 * Math.PI * r / n, size = r * c.size / 100, s = Math.min(size, sp * 0.92 / style.ar);
  const rb = c.side === 'line' ? r - s / 2 : r, sy = c.side === 'in' ? -s : s, off = c.half ? 180 / n : 0, gid = CVS.newGroupId(), out = [];
  const pieces = style.make();
  for (let k = 0; k < n; k++) for (const [subs, m] of pieces) {
    const ob = CVS.makeObj(G.clone([subs]), style.label.replace(/ \(.*/, ''), STYLE(m, c.sw));
    G.applyMat(ob, G.mul(G.T(cx, cy), G.mul(G.R(k * 360 / n + off), G.mul(G.T(0, -rb), G.S(s, sy, 0, 0)))));
    ob.group = gid; ob.ring = 'pattern'; ob.patFor = tag; out.push(ob);
  }
  if (c.replace) { const gone = new Set(S.objs.filter(x => x.patFor === tag).map(x => x.id)); S.objs = S.objs.filter(x => !gone.has(x.id)); }
  CVS.symIgnore?.(out); S.objs.push(...out); CVS.commit();
  CVS.status(`${style.label}: ${n} around the circle`); return out;
};

/* swatch strips */
const swatch = st => {
  const pv = st.pv || {}, s = pv.s || 22, by = pv.by || 29, gap = st.ar * s * 1.35 + 6, W = 110, items = [];
  const cnt = pv.cnt || 4, x0 = (W - gap * (cnt - 1)) / 2;
  for (let i = 0; i < cnt; i++) for (const [subs, m] of st.make()) {
    const [b, k] = String(m).split(':'), o = { subs: G.clone([subs]) }; G.applyMat(o, G.mul(G.T(x0 + i * gap, by), G.S(s, s, 0, 0)));
    const fill = b === 'f' ? '#000' : (b === 'l' || b === 'w' ? 'none' : '#fff'), stroke = b === 'w' ? '#fff' : '#000';
    items.push(`<path d="${G.toD(o.subs)}" fill="${fill}" stroke="${stroke}" stroke-width="${+(1.3 * (k == null ? 1 : k)).toFixed(3)}" stroke-linejoin="round" stroke-linecap="round"/>`);
  }
  return `<svg viewBox="0 0 ${W} 34" width="100%" height="34">${items.join('')}</svg>`;
};
const panel = document.createElement('details'); panel.className = 'panel'; panel.id = 'ringPatternsPanel';
panel.innerHTML = `<summary>◌ Ring patterns</summary>
  <p class="sub">Click a pattern to wrap it around the selected circle, a mandala guide ring, or a new circle in the centre. Or draw a circle with the oval tool (hold Shift), click it, then pick a pattern.</p>
  <div id="rpGrid" style="max-height:230px;overflow-y:auto;display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:2px;border:2px solid #F6E9DD;border-radius:12px;background:#fff"></div>
  <div class="grid4" style="margin-top:8px">
    <label>By <select id="rpMode"><option value="count">Count</option><option value="spacing">Spacing</option></select></label>
    <label><span id="rpNumLbl">Count</span> <input type="number" id="rpNum" min="3" max="400" step="1" value="24"></label>
    <label>Size % <input type="number" id="rpSize" min="1" max="60" step="1" value="10"></label>
    <label>Line <input type="number" id="rpSw" min="0.5" max="20" step="0.5" value="2.5"></label>
  </div>
  <label class="chk" style="margin-top:6px">Side <select id="rpSide" style="margin-left:6px"><option value="out">Outside the circle</option><option value="in">Inside the circle</option><option value="line">Centred on the line</option></select></label>
  <label class="chk"><input type="checkbox" id="rpHalf"> Offset by half a step</label>
  <label class="chk"><input type="checkbox" id="rpReplace" checked> Replace the last pattern on this circle</label>`;
($('dupTabs').closest('details')).before(panel);
const grid = $('rpGrid');
grid.innerHTML = LIST.map(st => `<button data-id="${st.id}" title="${st.label}" style="padding:2px;border-radius:10px;border-width:2px">${swatch(st)}</button>`).join('');
const mark = () => grid.querySelectorAll('button').forEach(b => b.style.borderColor = b.dataset.id === cfg.style ? '#E58E96' : '#EBD9CB');
mark();
const refreshGrid = () => {
  grid.innerHTML = LIST.map(st => `<button data-id="${st.id}" title="${st.label}" style="padding:2px;border-radius:10px;border-width:2px">${swatch(st)}</button>`).join('');
  mark();
};
grid.onclick = e => { const b = e.target.closest('button'); if (!b) return; cfg.style = b.dataset.id; mark(); CVS.applyRingPattern(cfg.style); };
const read = () => {
  cfg.mode = $('rpMode').value; const v = +$('rpNum').value;
  if (cfg.mode === 'count') cfg.count = v || 24; else cfg.spacing = v || 40;
  cfg.size = +$('rpSize').value || 10; cfg.sw = +$('rpSw').value || 2.5; cfg.side = $('rpSide').value; cfg.half = $('rpHalf').checked; cfg.replace = $('rpReplace').checked;
};
$('rpMode').onchange = () => { const m = $('rpMode').value; $('rpNumLbl').textContent = m === 'count' ? 'Count' : 'Gap px'; $('rpNum').value = m === 'count' ? cfg.count : cfg.spacing; read(); };
['rpNum', 'rpSize', 'rpSw', 'rpSide', 'rpHalf', 'rpReplace'].forEach(id => $(id).addEventListener('change', () => { read(); if (CVS.selObjs()[0] && S.objs.some(o => o.patFor === CVS.selObjs()[0].id)) CVS.applyRingPattern(cfg.style, {}); }));
CVS.ringPatternCfg = cfg;
CVS.ringPatternList = LIST;
CVS.ringPatternStyle = STYLE;
CVS.refreshRingPatternGrid = refreshGrid;
})();
