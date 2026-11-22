/* Pathfinder panel (Illustrator-style), self-contained module.
   Shape Modes: Unite, Minus Front, Intersect, Exclude.
   Pathfinders: Divide, Trim, Merge, Crop, Outline, Minus Back.
   Geometry: paper.js boolean ops (vendor/paper-core.min.js, MIT), which work directly on Bézier curves,
   so circles stay circles and compound paths (gear holes, letter counters) are respected.
   Operands: each selected object, and each group counts as ONE operand (like Illustrator).
   Undo / layers / autosave / Save-Open all come for free: results are ordinary path objects + one CVS.commit().
   API: CVS.pathfinder(op) with op in CVS.PATHFINDER_OPS; CVS.togglePathfinder(show?) shows / hides the panel.
   Shortcut: Shift+Ctrl/Cmd+F9 toggles the panel. Also in ◇ Object ▾ and the right-click menu. */
(() => {
'use strict';
const { S, G, $ } = CVS;
const EPS = 0.5;                       // px² — smaller pieces are slivers and get dropped
let scope = null;
const P = () => {
  if (!window.paper) throw new Error('paper.js not loaded');
  if (!scope) { scope = new paper.PaperScope(); scope.setup(new scope.Size(1, 1)); }
  scope.activate(); return scope;
};

/* ---------- conversion ---------- */
// our subs → paper CompoundPath (every sub closed, like Illustrator treats open paths in Pathfinder)
const toItem = (subs, fillRule = 'nonzero') => {
  const ps = P(), cp = new ps.CompoundPath({ insert: false });
  for (const s of subs) {
    if (s.nodes.length < 2) continue;
    const segs = s.nodes.map((n, i) => {
      const hin = n.hin ? new ps.Point(n.hin[0] - n.x, n.hin[1] - n.y) : null, hout = n.hout ? new ps.Point(n.hout[0] - n.x, n.hout[1] - n.y) : null;
      return new ps.Segment(new ps.Point(n.x, n.y), hin, hout);
    });
    cp.addChild(new ps.Path({ segments: segs, closed: true, insert: false }));
  }
  cp.fillRule = fillRule;
  return cp;
};
// paper item → our subs
const fromItem = item => {
  const paths = item.className === 'CompoundPath' ? item.children : [item];
  const subs = [];
  for (const p of paths) {
    if (!p.segments.length) continue;
    const nodes = p.segments.map(sg => {
      const x = sg.point.x, y = sg.point.y, hi = sg.handleIn, ho = sg.handleOut;
      const n = G.node(x, y, hi.isZero() ? null : [x + hi.x, y + hi.y]);
      n.hout = ho.isZero() ? null : [x + ho.x, y + ho.y];
      if (n.hin && n.hout) { const a = Math.atan2(-hi.y, -hi.x), b = Math.atan2(ho.y, ho.x); if (Math.abs(Math.sin(a - b)) < 0.02 && Math.cos(a - b) > 0) n.type = 'smooth'; }
      return n;
    });
    subs.push({ closed: p.closed, nodes });
  }
  return subs;
};
const opts = { insert: false };
const unite = items => items.reduce((a, b) => a ? a.unite(b, opts) : b, null);
// split a result into separate pieces: each outer contour with the holes directly inside it.
// Outer / hole is decided by nesting depth (not by direction, which paper's exclude leaves mixed),
// and every piece is re-oriented (outer clockwise, holes anticlockwise) so plain nonzero fill is right.
const parts = item => {
  if (!item) return [];
  const kids = (item.className === 'CompoundPath' ? item.children : [item]).filter(p => p.segments.length && Math.abs(p.area) >= EPS);
  if (!kids.length) return [];
  const info = kids.map(c => ({ c, a: Math.abs(c.area), pt: c.interiorPoint }));
  info.forEach(k => { k.enc = info.filter(o => o !== k && o.a > k.a && o.c.contains(k.pt)); k.depth = k.enc.length; });
  const outers = info.filter(k => k.depth % 2 === 0), ps = P();
  return outers.map(o => {
    const holes = info.filter(h => h.depth === o.depth + 1 && h.enc.includes(o));
    const cp = new ps.CompoundPath({ insert: false });
    const oc = o.c.clone(opts); oc.clockwise = true; cp.addChild(oc);
    holes.forEach(h => { const hc = h.c.clone(opts); hc.clockwise = false; cp.addChild(hc); });
    return cp;
  });
};
const area = it => parts(it).reduce((s, p) => s + Math.abs(p.area), 0);
const empty = it => !it || area(it) < EPS;
// one clean compound (all pieces, consistently oriented) for single-object results
const whole = it => { const ps = parts(it); if (ps.length <= 1) return ps[0] || null; const cp = new (P().CompoundPath)({ insert: false }); ps.forEach(p => cp.addChildren(p.removeChildren())); return cp; };

/* ---------- operands ---------- */
const operands = () => {
  const m = new Map();
  for (const o of S.objs) if (S.sel.has(o.id) && o.subs?.length) { const k = o.group || o.id; if (!m.has(k)) m.set(k, []); m.get(k).push(o); }
  return [...m.values()].map(objs => {
    const top = objs[objs.length - 1];
    const items = objs.map(o => toItem(o.subs, o.fillRule || 'nonzero')).filter(it => !empty(it));
    return { objs, top, item: items.length > 1 ? unite(items) : items[0] || null, idx: S.objs.indexOf(top) };
  }).filter(u => u.item).sort((a, b) => a.idx - b.idx);   // back → front
};
const styleOf = (o, over = {}) => Object.assign({ fill: o.fill, stroke: o.stroke, sw: o.sw, opacity: o.opacity }, over);
const NOSTROKE = { stroke: 'none', sw: 0 };

/* ---------- the 10 operations: each returns [{ item, style }], ref = whose place / layer the result takes ---------- */
const OPS = {
  unite: { label: 'Unite', group: 'mode', min: 2, run: us => { const f = us.at(-1); return { ref: f, out: [{ item: unite(us.map(u => u.item)), style: styleOf(f.top) }] }; } },
  minusFront: { label: 'Minus Front', group: 'mode', min: 2, run: us => { const b = us[0], fr = unite(us.slice(1).map(u => u.item)); return { ref: b, out: [{ item: b.item.subtract(fr, opts), style: styleOf(b.top) }] }; } },
  intersect: { label: 'Intersect', group: 'mode', min: 2, run: us => { const f = us.at(-1); return { ref: f, out: [{ item: us.slice(1).reduce((a, u) => a.intersect(u.item, opts), us[0].item), style: styleOf(f.top) }] }; } },
  exclude: { label: 'Exclude', group: 'mode', min: 2, run: us => { const f = us.at(-1); return { ref: f, out: [{ item: us.slice(1).reduce((a, u) => a.exclude(u.item, opts), us[0].item), style: styleOf(f.top) }] }; } },
  divide: { label: 'Divide', group: 'pf', min: 2, run: us => ({ ref: us.at(-1), grouped: true, out: divide(us) }) },
  trim: { label: 'Trim', group: 'pf', min: 2, run: us => ({ ref: us.at(-1), grouped: true, out: trim(us) }) },
  merge: { label: 'Merge', group: 'pf', min: 2, run: us => ({ ref: us.at(-1), grouped: true, out: merge(trim(us)) }) },
  crop: { label: 'Crop', group: 'pf', min: 2, run: us => { const t = us.at(-1); return { ref: t, grouped: true, out: us.slice(0, -1).flatMap(u => parts(u.item.intersect(t.item, opts)).map(item => ({ item, style: styleOf(u.top, NOSTROKE) }))) }; } },
  outline: { label: 'Outline', group: 'pf', min: 1, run: us => ({ ref: us.at(-1), grouped: true, out: outline(us) }) },
  minusBack: { label: 'Minus Back', group: 'pf', min: 2, run: us => { const f = us.at(-1), bk = unite(us.slice(0, -1).map(u => u.item)); return { ref: f, out: [{ item: f.item.subtract(bk, opts), style: styleOf(f.top) }] }; } },
};
CVS.PATHFINDER_OPS = Object.keys(OPS);
// Divide: every region bounded by the overlapping shapes becomes its own piece, coloured by the topmost shape over it
function divide(us) {
  let pieces = [];
  for (const u of us) {
    const next = [];
    for (const p of pieces) {
      const inn = p.item.intersect(u.item, opts), out = p.item.subtract(u.item, opts);
      parts(inn).forEach(item => next.push({ item, style: styleOf(u.top) }));
      parts(out).forEach(item => next.push({ item, style: p.style }));
    }
    const rest = pieces.length ? u.item.subtract(unite(pieces.map(p => p.item)), opts) : u.item;
    parts(rest).forEach(item => next.push({ item, style: styleOf(u.top) }));
    pieces = next;
  }
  return pieces;
}
// Trim: each shape minus everything in front of it; strokes removed
function trim(us) {
  const out = [];
  us.forEach((u, i) => {
    const front = us.slice(i + 1).map(v => v.item), vis = front.length ? u.item.subtract(unite(front), opts) : u.item;
    parts(vis).forEach(item => out.push({ item, style: styleOf(u.top, NOSTROKE) }));
  });
  return out;
}
// Merge: Trim, then unite pieces with the same fill that touch or overlap
function merge(pieces) {
  let changed = true;
  while (changed) {
    changed = false;
    outer: for (let i = 0; i < pieces.length; i++) for (let j = i + 1; j < pieces.length; j++) {
      const a = pieces[i], b = pieces[j];
      if (String(a.style.fill).toLowerCase() !== String(b.style.fill).toLowerCase() || a.style.opacity !== b.style.opacity) continue;
      if (!a.item.bounds.expand(1).intersects(b.item.bounds)) continue;
      const u = a.item.unite(b.item, opts), pu = parts(u);
      if (pu.length < parts(a.item).length + parts(b.item).length) {   // they touch: one piece now
        pieces.splice(j, 1); pieces[i] = { item: u, style: a.style }; changed = true; break outer;
      }
    }
  }
  return pieces;
}
// Outline: every outline cut where it crosses another shape's outline, as unfilled strokes in the shape's fill colour
function outline(us) {
  const out = [];
  const contours = u => u.item.className === 'CompoundPath' ? u.item.children : [u.item];
  us.forEach((u, i) => {
    const colour = u.top.fill && u.top.fill !== 'none' ? u.top.fill : (u.top.stroke !== 'none' ? u.top.stroke : '#6B4A3A');
    const others = us.filter((v, j) => j !== i).flatMap(contours).concat(contours(u));   // own contours too (self-crossing compounds)
    for (const c of contours(u)) {
      const L = c.length; if (L < 1e-3) continue;
      const offs = [...new Set(others.flatMap(o => (o === c ? c.getCrossings() : c.getIntersections(o)).map(l => { const x = +l.offset.toFixed(6); return x >= L - 1e-6 ? 0 : x; })))].filter(x => x >= 0).sort((a, b) => a - b);
      const p = c.clone(opts);
      if (!offs.length) { out.push({ item: p, style: { fill: 'none', stroke: colour, sw: 1, opacity: u.top.opacity } }); continue; }
      const last = offs.at(-1); p.splitAt(last);                       // opens the loop at the last cut
      const shifted = offs.slice(0, -1).map(x => x + (L - last)).sort((a, b) => b - a);
      const segs = []; for (const x of shifted) { const tail = p.splitAt(x); if (tail) segs.push(tail); } segs.push(p);
      segs.reverse().filter(s => s.length > 1e-3).forEach(item => out.push({ item, style: { fill: 'none', stroke: colour, sw: 1, opacity: u.top.opacity } }));
    }
  });
  return out;
}

/* ---------- apply ---------- */
CVS.pathfinder = op => {
  const def = OPS[op]; if (!def) return false;
  CVS.finishText?.();
  let us; try { us = operands(); } catch (e) { console.warn(e); CVS.toast('Pathfinder is still loading, try again'); return false; }
  if (us.length < def.min) { CVS.toast(def.min > 1 ? `Select 2 or more shapes for ${def.label} 🌸` : 'Select a shape first 🌸'); return false; }
  let res; try { res = def.run(us); } catch (e) { console.warn('Pathfinder', e); CVS.toast(`${def.label} couldn't work this one out 🙈`); return false; }
  const out = res.out.map(r => r.style.fill === 'none' ? r : { item: whole(r.item), style: r.style }).filter(r => r.item && (r.style.fill === 'none' ? r.item.length > 1e-3 : !empty(r.item)));
  const removed = new Set(us.flatMap(u => u.objs.map(o => o.id)));
  const refObj = res.ref.top, layer = refObj.layer, at0 = S.objs.indexOf(refObj);
  const at = at0 - S.objs.slice(0, at0).filter(o => removed.has(o.id)).length;
  const gid = res.grouped && out.length > 1 ? CVS.newGroupId() : null;
  const made = out.map((r, i) => {
    const o = CVS.makeObj(fromItem(r.item), out.length > 1 ? `${def.label} ${i + 1}` : def.label, r.style);
    if (layer) o.layer = layer; if (gid) o.group = gid; return o;
  }).filter(o => o.subs.length);
  S.objs = S.objs.filter(o => !removed.has(o.id));
  S.objs.splice(at, 0, ...made);
  S.sel = new Set(made.map(o => o.id)); S.psel?.clear();
  CVS.commit();
  CVS.toast(made.length ? `${def.label} ✨ ${made.length > 1 ? made.length + ' pieces' : ''}`.trim() : `${def.label}: nothing left over`);
  return made.length;
};

/* ---------- icons (two little overlapping shapes, cosy palette) ---------- */
const B = '#E8A0A6', F = '#8CB8A8', K = '#6B4A3A';
const sq = (x, y, fill, extra = '') => `<rect x="${x}" y="${y}" width="11" height="11" rx="2" fill="${fill}" stroke="${K}" stroke-width="1.2"${extra}/>`;
const ic = s => `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">${s}</svg>`;
const ICON = {
  unite: ic(`<path d="M4 4h9v5h7v11h-11v-5h-5z" fill="${F}" stroke="${K}" stroke-width="1.2" stroke-linejoin="round"/>`),
  minusFront: ic(`<path d="M4 4h11v5h-6v6h-5z" fill="${B}" stroke="${K}" stroke-width="1.2" stroke-linejoin="round"/><rect x="9" y="9" width="11" height="11" rx="1" fill="none" stroke="${K}" stroke-width="1" stroke-dasharray="2 1.5"/>`),
  intersect: ic(`<rect x="4" y="4" width="11" height="11" rx="1" fill="none" stroke="${K}" stroke-width="1" stroke-dasharray="2 1.5"/><rect x="9" y="9" width="11" height="11" rx="1" fill="none" stroke="${K}" stroke-width="1" stroke-dasharray="2 1.5"/><rect x="9" y="9" width="6" height="6" fill="${F}" stroke="${K}" stroke-width="1.2"/>`),
  exclude: ic(`<path d="M4 4h11v5h-6v6h-5zM15 9h5v11h-11v-5h6z" fill="${F}" stroke="${K}" stroke-width="1.2" stroke-linejoin="round"/>`),
  divide: ic(`${sq(4, 4, B)}${sq(9, 9, F)}<path d="M9 9h6v6h-6z" fill="#F2D06B" stroke="${K}" stroke-width="1.2"/>`),
  trim: ic(`<path d="M4 4h11v5h-6v6h-5z" fill="${B}"/><rect x="9" y="9" width="11" height="11" fill="${F}"/>`),
  merge: ic(`<path d="M4 4h11v5h5v11h-11v-5h-5z" fill="${F}"/><rect x="15" y="3" width="6" height="6" rx="1.5" fill="${B}"/>`),
  crop: ic(`<rect x="4" y="4" width="11" height="11" rx="1" fill="none" stroke="${K}" stroke-width="1" stroke-dasharray="2 1.5"/><rect x="9" y="9" width="6" height="6" fill="${B}"/><rect x="9" y="9" width="11" height="11" rx="1" fill="none" stroke="${K}" stroke-width="1.2"/>`),
  outline: ic(`<rect x="4" y="4" width="11" height="11" rx="1" fill="none" stroke="${B}" stroke-width="1.8"/><rect x="9" y="9" width="11" height="11" rx="1" fill="none" stroke="${F}" stroke-width="1.8"/>`),
  minusBack: ic(`<rect x="4" y="4" width="11" height="11" rx="1" fill="none" stroke="${K}" stroke-width="1" stroke-dasharray="2 1.5"/><path d="M15 9h5v11h-11v-5h6z" fill="${F}" stroke="${K}" stroke-width="1.2" stroke-linejoin="round"/>`),
};
const TIP = {
  unite: 'Unite: join into one shape (top object’s colours)', minusFront: 'Minus Front: cut the front shapes out of the back one',
  intersect: 'Intersect: keep only where they all overlap', exclude: 'Exclude: keep where they don’t overlap',
  divide: 'Divide: split every overlap into its own piece', trim: 'Trim: remove hidden parts (strokes removed)',
  merge: 'Merge: Trim, then join touching pieces of the same colour', crop: 'Crop: the top shape crops the artwork under it',
  outline: 'Outline: split into unfilled stroke segments', minusBack: 'Minus Back: cut the back shapes out of the front one',
};

/* ---------- panel ---------- */
const css = document.createElement('style');
css.textContent = `#pathfinderPanel .pf-label{font-size:12px;color:#9B7E6D;margin:6px 0 2px}
#pathfinderPanel .pf-row{display:flex;gap:4px;flex-wrap:wrap}
#pathfinderPanel .pf-row button{width:34px;height:30px;padding:0;display:flex;align-items:center;justify-content:center;border-radius:10px}
#pathfinderPanel .pf-row button:disabled{opacity:.4;cursor:default}
#pathfinderPanel .pf-row button:not(:disabled):hover{background:#FDEEEF}
#pathfinderPanel .pf-hint{font-size:12px;color:#9B7E6D;margin-top:6px;min-height:1em}`;
document.head.appendChild(css);
const panel = document.createElement('details'); panel.className = 'panel'; panel.id = 'pathfinderPanel'; panel.open = true;
const btn = k => `<button data-pf="${k}" title="${TIP[k]}" aria-label="${OPS[k].label}">${ICON[k]}</button>`;
panel.innerHTML = `<summary>Pathfinder</summary>
  <div class="pf-label">Shape Modes</div><div class="pf-row">${CVS.PATHFINDER_OPS.filter(k => OPS[k].group === 'mode').map(btn).join('')}</div>
  <div class="pf-label">Pathfinders</div><div class="pf-row">${CVS.PATHFINDER_OPS.filter(k => OPS[k].group === 'pf').map(btn).join('')}</div>
  <div class="pf-hint" id="pfHint">Select 2 or more shapes</div>`;
(document.getElementById('alignPanel') || document.querySelector('.panels details')).after(panel);
panel.addEventListener('click', e => { const b = e.target.closest('[data-pf]'); if (b && !b.disabled) CVS.pathfinder(b.dataset.pf); });
panel.addEventListener('mouseover', e => { const b = e.target.closest('[data-pf]'); $('pfHint').textContent = b ? OPS[b.dataset.pf].label : hintText(); });
panel.addEventListener('mouseleave', () => $('pfHint').textContent = hintText());
const unitCount = () => { const m = new Set(); for (const o of CVS.selObjs()) if (o.subs?.length) m.add(o.group || o.id); return m.size; };
const hintText = () => { const n = unitCount(); return n === 0 ? 'Select 2 or more shapes' : n === 1 ? '1 shape — select another (Outline works on 1)' : `${n} shapes selected`; };
const LS = 'cvs.pathfinder.hidden';
CVS.togglePathfinder = show => {
  const vis = show ?? panel.hidden; panel.hidden = !vis; if (vis) { panel.open = true; panel.scrollIntoView({ block: 'nearest' }); }
  try { localStorage.setItem(LS, vis ? '0' : '1'); } catch (e) {}
  return vis;
};
try { if (localStorage.getItem(LS) === '1') panel.hidden = true; } catch (e) {}
const rp = CVS.renderPanels;
CVS.renderPanels = (...a) => {
  rp(...a);
  const n = unitCount();
  panel.querySelectorAll('[data-pf]').forEach(b => b.disabled = n < OPS[b.dataset.pf].min);
  const h = $('pfHint'); if (h && !panel.matches(':hover')) h.textContent = hintText();
};

/* ---------- keyboard: Shift+Ctrl/Cmd+F9 toggles the panel ---------- */
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && e.key === 'F9') { e.preventDefault(); e.stopImmediatePropagation(); CVS.togglePathfinder(); }
}, true);
const mac = /Mac|iPhone|iPad/.test(navigator.platform), KEY = mac ? '⇧⌘F9' : 'Shift+Ctrl+F9';

/* ---------- Object ▾ menu + right-click ---------- */
const reg = () => {
  if (!CVS.registerObjectMenuItem) return;
  CVS.registerObjectMenuItem({ id: 'obj-pathfinder-panel', label: 'Pathfinder panel', get key() { return (panel.hidden ? '' : '✓ ') + KEY; }, run: () => CVS.togglePathfinder() });
  for (const k of CVS.PATHFINDER_OPS) CVS.registerObjectMenuItem({ id: 'obj-pf-' + k, label: `Pathfinder ▸ ${OPS[k].label}`, enabled: () => unitCount() >= OPS[k].min, run: () => CVS.pathfinder(k) });
};
reg();
['unite', 'minusFront', 'intersect', 'exclude', 'divide'].forEach((k, i) => CVS.registerMenuItem({ id: 'pf-' + k, section: 'path', order: 20 + i, label: OPS[k].label, icon: ICON[k].replace(/20/g, '16'), when: () => unitCount() >= 2, run: () => CVS.pathfinder(k) }));
})();
