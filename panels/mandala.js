/* Mandala maker (panel in the right-hand column, above Duplicate).
   1) Live symmetry: tick "Live symmetry", draw in one slice with ANY tool (pen, shapes, pencil…) and every
      object is repeated around the centre as locked copies that follow the original while you edit it.
      Segments + Mirror are in the panel. Guides show the slices (wedge = the slice to draw in) and rings.
      "Bake copies" turns the copies into ordinary editable objects.
   2) Generate: builds rings of petals, dots, spikes and scallops from a random seed — black outline, white
      fill, closed shapes — as a starting point (one group per ring).
   Hooks: it wraps CVS.render / CVS.renderOverlay / CVS.commit from this file only; core is untouched.
   API: CVS.mandalaBuild({n, seed, cx, cy, R, rings}) → objects (not added), CVS.mandalaGenerate(), CVS.symIgnore(objs). */
(() => {
'use strict';
const { S, G, $ } = CVS;
const LS = 'cvs.mandala.v1';
const st = { n: 12, mirror: false, guides: true, rings: 6, live: false, cx: null, cy: null, seed: 1, lock: false, replace: true };
try { const v = JSON.parse(localStorage.getItem(LS) || '{}'); for (const k of ['n', 'mirror', 'guides', 'rings', 'lock', 'replace']) if (v[k] != null) st[k] = v[k]; } catch (e) { /* defaults */ }
const save = () => { try { localStorage.setItem(LS, JSON.stringify({ n: st.n, mirror: st.mirror, guides: st.guides, rings: st.rings, lock: st.lock, replace: st.replace })); } catch (e) {} };
const centre = () => [st.cx ?? S.ab.w / 2, st.cy ?? S.ab.h / 2];
const rad = d => d * Math.PI / 180;

/* ---------- seeded random ---------- */
const mulberry32 = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/* ---------- little shape builders (local coords: centre at 0,0, slice points up = -y) ---------- */
const nd = G.node;
const lens = (x0, y0, x1, y1, w) => {
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L * w, ny = dx / L * w;
  const P = (t, k) => [x0 + dx * t + nx * k, y0 + dy * t + ny * k];
  return [{ closed: true, nodes: [nd(x0, y0, P(0.3, -1), P(0.3, 1)), nd(x1, y1, P(0.7, 0.6), P(0.7, -0.6))] }];
};
const dome = (hw, r0, r1) => {
  const h = r1 - r0, up = -r0 - h * 1.25;
  return [{ closed: true, nodes: [nd(-hw, -r0, null, [-hw * 1.15, up]), nd(hw, -r0, [hw * 1.15, up], null)] }];
};
const poly = pts => [{ closed: true, nodes: pts.map(p => nd(p[0], p[1])) }];
const circ = (x, y, r) => G.ellipseSubs(x, y, r, r);
const STYLE = { fill: '#FFFFFF', stroke: '#000000', sw: 3, opacity: 1 };
const mk = (subs, name, extra = {}) => Object.assign(CVS.makeObj(subs, name, { ...STYLE, ...(extra.style || {}) }), { gen: extra.gen || 'mandala' });

/* One ring = pieces drawn once in the top slice, then repeated n times (spikes are offset half a step). */
const RING_TYPES = ['petals', 'dots', 'spikes', 'scallops', 'petals2', 'teardrops', 'diamonds'];
const ringPieces = (type, n, r0, r1) => {
  const h = r1 - r0, s = Math.sin(Math.PI / n), out = []; let half = false;
  if (type === 'petals' || type === 'petals2') {
    const hw = Math.min((r0 + h * 0.4) * s * 0.95, h * 0.8);
    out.push(['Petal', lens(0, -r0, 0, -r1, hw)]);
    if (type === 'petals2') out.push(['Inner petal', lens(0, -(r0 + h * 0.15), 0, -(r1 - h * 0.3), hw * 0.45)]);
  } else if (type === 'dots') {
    const d = Math.max(1.5, Math.min(h * 0.28, (r0 + h / 2) * s * 0.7));
    out.push(['Dot', circ(0, -(r0 + h * 0.5), d)]);
    if (h > d * 5) out.push(['Small dot', circ(0, -(r0 + h * 0.18), d * 0.5)]);
    half = true;
  } else if (type === 'spikes') {
    const hw = Math.max(1.5, Math.min(r0 * s * 0.85, h * 0.4));
    out.push(['Spike', poly([[-hw, -r0], [0, -r1], [hw, -r0]])]); half = true;
  } else if (type === 'teardrops') {
    const w = Math.max(1.5, Math.min((r0 + h * 0.3) * s * 0.8, h * 0.45));
    out.push(['Teardrop', [{ closed: true, nodes: [nd(0, -r1, [-w * 0.15, -r1 + h * 0.45], [w * 0.15, -r1 + h * 0.45]), nd(0, -r0, [w * 1.4, -r0 - h * 0.05], [-w * 1.4, -r0 - h * 0.05])] }]]);
  } else if (type === 'diamonds') {
    const w = Math.max(1.5, Math.min((r0 + h * 0.5) * s * 0.85, h * 0.5)), m = (r0 + r1) / 2;
    out.push(['Diamond', poly([[0, -r0], [w, -m], [0, -r1], [-w, -m]])]);
  } else if (type === 'dashes') {
    const w = Math.max(1, Math.min((r0 + h / 2) * s * 0.25, h * 0.15));
    out.push(['Dash', poly([[-w, -r0 - h * 0.1], [w, -r0 - h * 0.1], [w, -r1 + h * 0.1], [-w, -r1 + h * 0.1]])]);
  } else if (type === 'roundpetals') {
    const w = Math.max(1.5, Math.min((r0 + h / 2) * s * 0.85, h * 0.5));
    out.push(['Round petal', G.ellipseSubs(0, -(r0 + r1) / 2, w, h / 2)]);
  } else {
    out.push(['Scallop', dome(Math.max(2, r0 * s * 0.96), r0, r1)]);
  }
  return { pieces: out, half };
};
const repeat = (pieces, n, cx, cy, half, gid, black, ringType) => {
  const out = [];
  for (let k = 0; k < n; k++) for (const [name, subs] of pieces) {
    const o = mk(G.clone(subs), name); o.group = gid; o.ring = ringType || true; if (black) o.fill = '#000000';
    G.applyMat(o, G.mul(G.T(cx, cy), G.R(k * 360 / n + (half ? 180 / n : 0))));
    out.push(o);
  }
  return out;
};
CVS.mandalaBuild = ({ n = 12, seed = 1, cx = 500, cy = 500, R = 450, rings } = {}) => {
  const rnd = mulberry32(seed | 0), out = [];
  const k = rings || 4 + Math.floor(rnd() * 3), b0 = R * 0.09;
  const th = Array.from({ length: k }, () => 0.8 + rnd() * 0.5), sum = th.reduce((a, b) => a + b, 0), b = [b0];
  th.forEach(t => b.push(b[b.length - 1] + (R - b0) * t / sum));
  // centre rosette
  { const gid = CVS.newGroupId(), pc = [['Centre petal', lens(0, -b0 * 0.2, 0, -b0 * 1.0, b0 * 0.45)]]; out.push(...repeat(pc, n, cx, cy, false, gid)); const c = mk(circ(cx, cy, b0 * 0.22), 'Centre'); c.group = gid; out.push(c); }
  let last = '';
  for (let i = 0; i < k; i++) {
    const opts = RING_TYPES.filter(t => t !== last); const type = opts[Math.floor(rnd() * opts.length)]; last = type;
    const gid = CVS.newGroupId(), r0 = b[i] + 2, r1 = b[i + 1] - 2, { pieces, half } = ringPieces(type, n, r0, r1);
    out.push(...repeat(pieces, n, cx, cy, half, gid, false, type));
    if (rnd() < 0.5 && i < k - 1) { const c = mk(circ(cx, cy, b[i + 1]), 'Ring line', { style: { fill: 'none', sw: 2.5 } }); c.group = gid; out.push(c); }
  }
  out.push(mk(circ(cx, cy, R), 'Outer ring', { style: { fill: 'none', sw: 5 } }));
  return out;
};
CVS.mandalaKit = { ringPieces, repeat, mk, circ, centre, lens, RING_TYPES: ['petals', 'petals2', 'roundpetals', 'teardrops', 'diamonds', 'spikes', 'scallops', 'dots', 'dashes'], panel: () => $('mandalaPanel'), resync: () => { lastKey = ''; } };
CVS.symIgnore = objs => objs.forEach(o => known.add(o.id));
CVS.mandalaGenerate = () => {
  if (!st.lock) st.seed = 1 + Math.floor(Math.random() * 99999);
  const [cx, cy] = centre(), R = Math.min(S.ab.w, S.ab.h) / 2 * 0.9;
  if (st.replace) { const gone = new Set(S.objs.filter(o => o.gen === 'mandala').map(o => o.id)); S.objs = S.objs.filter(o => !gone.has(o.id)); [...S.sel].forEach(i => gone.has(i) && S.sel.delete(i)); }
  const objs = CVS.mandalaBuild({ n: st.n, seed: st.seed, cx, cy, R });
  CVS.symIgnore(objs); S.objs.push(...objs); S.sel = new Set(); CVS.commit();
  CVS.toast(`Generated ${objs.length} shapes (seed ${st.seed}) ✿`); sync2(); return objs;
};

/* ---------- live symmetry ---------- */
const known = new Set();
let lastKey = '';
const copiesOf = o => {
  const [cx, cy] = centre(), step = 360 / st.n, out = [];
  for (let k = 0; k < st.n; k++) for (const mir of st.mirror ? [false, true] : [false]) {
    if (k === 0 && !mir) continue;
    const c = G.clone(o); c.id = `${o.id}_m${k}${mir ? 'r' : ''}`; c.mcopy = o.id; delete c.mand; delete c.gen; c.locked = true; c.name = o.name + ' ↻';
    let M = G.R(k * step, cx, cy); if (mir) M = G.mul(M, G.S(-1, 1, cx, cy));
    G.applyMat(c, M); out.push(c);
  }
  return out;
};
const sync = () => {
  if (!st.live) return;
  for (const o of S.objs) if (!o.mcopy && !known.has(o.id)) { o.mand = true; known.add(o.id); }
  const [cx, cy] = centre();
  const keyOf = () => JSON.stringify([st.n, st.mirror, cx, cy, S.objs.filter(o => o.mand && !o.mcopy).map(o => [o.id, o.subs, o.fill, o.stroke, o.sw, o.opacity, o.hidden, o.layer, o.fillRule, o.group]), S.objs.filter(o => o.mcopy).length]);
  const key = keyOf(); if (key === lastKey) return;
  const out = [];
  for (const o of S.objs) { if (o.mcopy) continue; out.push(o); if (o.mand) out.push(...copiesOf(o)); }
  S.objs = out; for (const i of [...S.sel]) if (!CVS.byId(i)) S.sel.delete(i);
  lastKey = keyOf();
};
const sync2 = () => { lastKey = ''; };
const render = CVS.render; CVS.render = (...a) => { sync(); return render(...a); };
const commit = CVS.commit; CVS.commit = (...a) => { sync(); return commit(...a); };
const applyDoc = CVS.applyDoc;
if (applyDoc) CVS.applyDoc = (d, o) => { if (st.live && !(o && o.boot)) setLive(false); return applyDoc(d, o); };

/* ---------- guides (overlay only, never exported) ---------- */
const guides = () => {
  const [cx, cy] = centre(), px = CVS.px, R = Math.min(S.ab.w, S.ab.h) / 2, n = st.n, step = 360 / n;
  const pt = (a, r) => [cx + r * Math.cos(rad(a)), cy + r * Math.sin(rad(a))];
  const a0 = -90 - step / 2, a1 = -90 + step / 2, p0 = pt(a0, R), p1 = pt(a1, R);
  let h = `<g pointer-events="none"><path d="M${cx} ${cy}L${p0[0]} ${p0[1]}A${R} ${R} 0 0 1 ${p1[0]} ${p1[1]}Z" fill="rgba(79,163,224,.10)" stroke="none"/>`;
  for (let i = 0; i < n; i++) { const e = pt(-90 + (i + 0.5) * step, R); h += `<line x1="${cx}" y1="${cy}" x2="${e[0]}" y2="${e[1]}" stroke="#4FA3E0" stroke-opacity=".7" stroke-width="${px(1.2)}"/>`; }
  if (st.mirror) for (let i = 0; i < n; i++) { const e = pt(-90 + i * step, R); h += `<line x1="${cx}" y1="${cy}" x2="${e[0]}" y2="${e[1]}" stroke="#E58E96" stroke-width="${px(1)}" stroke-dasharray="${px(5)} ${px(4)}"/>`; }
  for (let j = 1; j <= st.rings; j++) h += `<circle cx="${cx}" cy="${cy}" r="${R * j / st.rings}" fill="none" stroke="#4FA3E0" stroke-opacity=".45" stroke-width="${px(1)}" stroke-dasharray="${px(3)} ${px(4)}"/>`;
  const k = px(8); h += `<path d="M${cx - k} ${cy}H${cx + k}M${cx} ${cy - k}V${cy + k}" stroke="#E58E96" stroke-width="${px(2)}"/></g>`;
  return h;
};
const ro = CVS.renderOverlay; CVS.renderOverlay = (...a) => { const r = ro(...a); if (st.live && st.guides) $('overlay').insertAdjacentHTML('afterbegin', guides()); return r; };

/* ---------- panel ---------- */
const setLive = on => {
  st.live = !!on; if (on) { known.clear(); S.objs.forEach(o => known.add(o.id)); }
  lastKey = ''; const c = $('mdlLive'); if (c) c.checked = st.live;
  CVS.status(on ? `Live symmetry on: draw in the shaded slice, ${st.n} segments${st.mirror ? ' + mirror' : ''}` : 'Live symmetry off (copies stay put)');
  CVS.render();
};
CVS.setMandalaLive = setLive;
CVS.mandalaState = st;
const bake = () => {
  let n = 0; for (const o of S.objs) { if (o.mcopy) { delete o.mcopy; o.locked = false; o.name = o.name.replace(/ ↻$/, ''); n++; } if (o.mand) delete o.mand; }
  S.objs.forEach(o => known.add(o.id)); lastKey = ''; CVS.commit(); CVS.toast(n ? `Baked ${n} copies into normal objects` : 'No live copies to bake');
};
CVS.mandalaBake = bake;
const panel = document.createElement('details'); panel.className = 'panel'; panel.id = 'mandalaPanel';
panel.innerHTML = `<summary>✿ Mandala maker</summary>
  <label class="chk"><input type="checkbox" id="mdlLive"> Live symmetry (draw in one slice)</label>
  <div class="grid4"><label>Segments <input type="number" id="mdlN" min="2" max="64" step="1"></label><label>Rings (guide) <input type="number" id="mdlRings" min="1" max="20" step="1"></label></div>
  <label class="chk"><input type="checkbox" id="mdlMirror"> Mirror each slice</label>
  <label class="chk"><input type="checkbox" id="mdlGuides"> Show slice + ring guides</label>
  <div class="row2"><button id="mdlPick" title="Click the canvas to move the centre">🎯 Pick centre</button><button id="mdlReset">Centre on artboard</button></div>
  <p class="sub">Draw with any tool inside the shaded slice. Copies are locked and follow your drawing. <b>Bake</b> makes them normal objects.</p>
  <button id="mdlBake" class="wide">Bake copies into objects</button>
  <p class="sub">Generate a starting point</p>
  <div class="grid4"><label>Seed <input type="number" id="mdlSeed" min="1" step="1"></label><label class="chk" style="margin:0"><input type="checkbox" id="mdlLock"> Lock</label></div>
  <label class="chk"><input type="checkbox" id="mdlReplace"> Replace the last generated one</label>
  <button id="mdlGen" class="primary wide">✨ Generate mandala</button>`;
($('dupTabs').closest('details')).before(panel);
const sync_ui = () => { $('mdlLive').checked = st.live; $('mdlN').value = st.n; $('mdlRings').value = st.rings; $('mdlMirror').checked = st.mirror; $('mdlGuides').checked = st.guides; $('mdlSeed').value = st.seed; $('mdlLock').checked = st.lock; $('mdlReplace').checked = st.replace; };
sync_ui();
$('mdlLive').onchange = e => setLive(e.target.checked);
$('mdlN').onchange = e => { st.n = Math.max(2, Math.min(64, Math.round(+e.target.value) || 12)); e.target.value = st.n; save(); lastKey = ''; CVS.render(); };
$('mdlRings').onchange = e => { st.rings = Math.max(1, Math.min(20, Math.round(+e.target.value) || 6)); e.target.value = st.rings; save(); CVS.render(); };
$('mdlMirror').onchange = e => { st.mirror = e.target.checked; save(); lastKey = ''; CVS.render(); };
$('mdlGuides').onchange = e => { st.guides = e.target.checked; save(); CVS.render(); };
$('mdlPick').onclick = () => CVS.pickPoint(p => { st.cx = Math.round(p.x); st.cy = Math.round(p.y); lastKey = ''; CVS.status(`Mandala centre ${st.cx}, ${st.cy}`); CVS.render(); }, '🎯 Click the canvas to set the mandala centre');
$('mdlReset').onclick = () => { st.cx = st.cy = null; lastKey = ''; CVS.render(); };
$('mdlBake').onclick = bake;
$('mdlSeed').onchange = e => { st.seed = Math.max(1, Math.round(+e.target.value) || 1); };
$('mdlLock').onchange = e => { st.lock = e.target.checked; save(); };
$('mdlReplace').onchange = e => { st.replace = e.target.checked; save(); };
$('mdlGen').onclick = () => { CVS.mandalaGenerate(); $('mdlSeed').value = st.seed; };
CVS.registerMenuItem({ id: 'mandala-live', section: 'view', order: 5, label: 'Mandala live symmetry', checked: () => st.live, run: () => setLive(!st.live) });
})();
