/* Mandala ring tools: one-click, ring-by-ring buttons inside the Mandala maker panel (needs panels/mandala.js).
   A ring = a group of shapes (select any shape in it). Buttons work on the selected ring; "pattern" buttons on every ring.
   Start new mandala · Stamp ring (style library) · Duplicate ring · Grow / Shrink ring · Rotate 10° / 22.5° / 45° / half step ·
   Shrink / Grow pattern · Cleanup lines · Thicker / Thinner stroke.   All results are ordinary editable objects. */
(() => {
'use strict';
const { S, G, $ } = CVS, K = CVS.mandalaKit, st = CVS.mandalaState;
if (!K) return;
const GAP = 4, NAMES = { petals: 'Pointed petals', petals2: 'Petal + inner petal', roundpetals: 'Round petals', teardrops: 'Teardrops', diamonds: 'Diamonds', spikes: 'Spikes', scallops: 'Scallops', dots: 'Dots', dashes: 'Dashes' };
const isPat = o => !o.mcopy && (o.gen === 'mandala' || o.ring) && !o.guide;
const ringOf = () => {                                     // the selected ring: its whole group, or the selected shapes
  const sel = CVS.selObjs().filter(o => !o.mcopy); if (!sel.length) return null;
  const g = sel[0].group; return g ? S.objs.filter(o => o.group === g && !o.mcopy) : sel;
};
const needRing = () => { const r = ringOf(); if (!r) CVS.toast('Select a ring first (click any shape in it) 🌸'); return r; };
const radii = (objs, cx, cy) => { let lo = Infinity, hi = 0; for (const o of objs) for (const sub of o.subs) for (const n of G.flatten(sub, 8)) { const d = Math.hypot(n.x - cx, n.y - cy); lo = Math.min(lo, d); hi = Math.max(hi, d); } return [lo, hi]; };
const xf = (objs, M) => objs.forEach(o => G.applyMat(o, M));
const done = (msg) => { K.resync(); CVS.commit(); if (msg) CVS.status(msg); };
const R0 = () => Math.min(S.ab.w, S.ab.h) / 2 * 0.9;
const outer = () => { const [cx, cy] = K.centre(); const rs = S.objs.filter(o => o.ring && !o.guide && o.ring !== 'pattern'); return rs.length ? radii(rs, cx, cy)[1] : 0; };

const A = {
  start() {
    const [cx, cy] = K.centre(), R = R0(), n = st.n, objs = [], gid = CVS.newGroupId();
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i + 0.5) * 2 * Math.PI / n;
      const l = K.mk([{ closed: false, nodes: [G.node(cx, cy), G.node(cx + R * Math.cos(a), cy + R * Math.sin(a))] }], 'Guide line', { style: { fill: 'none', sw: 1 } }); l.guide = true; objs.push(l);
    }
    const c = K.mk(K.circ(cx, cy, R * 0.09), 'Centre circle'); c.group = gid; c.ring = 'centre'; objs.push(c);
    S.objs = S.objs.filter(o => o.gen !== 'mandala'); CVS.symIgnore(objs); S.objs.push(...objs); S.sel = new Set([c.id]); done(`New mandala: centre circle + ${n} guide lines`);
  },
  stamp() {
    const [cx, cy] = K.centre(), type = $('mrStyle').value, width = Math.max(6, +$('mrWidth').value || 70);
    const r0 = (outer() || R0() * 0.09) + GAP, r1 = r0 + width, gid = CVS.newGroupId();
    const { pieces, half } = K.ringPieces(type, st.n, r0, r1);
    const objs = K.repeat(pieces, st.n, cx, cy, $('mrHalf').checked ? !half : half, gid, $('mrBlack').checked, type);
    CVS.symIgnore(objs); S.objs.push(...objs); S.sel = new Set([objs[0].id]); done(`${NAMES[type]} ring: ${st.n} around, radius ${Math.round(r0)}–${Math.round(r1)}`);
  },
  dup() {
    const r = needRing(); if (!r) return; const [cx, cy] = K.centre(), [lo, hi] = radii(r, cx, cy);
    if (lo < 2) return CVS.toast('This ring is too close to the centre to copy outward');
    const f = (hi + GAP) / lo, gid = CVS.newGroupId(), copies = r.map(o => { const c = CVS.cloneObj(o); c.group = gid; delete c.mand; return G.applyMat(c, G.S(f, f, cx, cy)); });
    CVS.symIgnore(copies); S.objs.push(...copies); S.sel = new Set(copies.map(c => c.id)); done(`Ring copied outward (×${f.toFixed(2)})`);
  },
  scaleRing(f) { const r = needRing(); if (!r) return; const [cx, cy] = K.centre(); xf(r, G.S(f, f, cx, cy)); done(f > 1 ? 'Ring grown' : 'Ring shrunk'); },
  rotRing(deg) { const r = needRing(); if (!r) return; const [cx, cy] = K.centre(); xf(r, G.R(deg, cx, cy)); done(`Ring rotated ${+deg.toFixed(2)}°`); },
  scalePat(f) { const all = S.objs.filter(isPat); if (!all.length) return CVS.toast('No mandala shapes yet'); const [cx, cy] = K.centre(); xf(all, G.S(f, f, cx, cy)); done(f > 1 ? 'Pattern grown' : 'Pattern shrunk'); },
  cleanup() {
    const before = S.objs.length;
    S.objs = S.objs.filter(o => !o.guide && !(isPat(o) && (!o.subs.length || (G.bbox([o]) || { w: 0, h: 0 }).w + (G.bbox([o]) || { w: 0, h: 0 }).h < 0.5)));
    [...S.sel].forEach(i => CVS.byId(i) || S.sel.delete(i)); done(`Cleaned up ${before - S.objs.length} guide / empty lines`);
  },
  stroke(d) { const r = ringOf() || S.objs.filter(isPat); if (!r.length) return CVS.toast('Nothing to change yet'); r.forEach(o => { if (o.sw > 0 || d > 0) o.sw = Math.max(0.5, Math.min(24, +((o.sw || 0) + d).toFixed(2))); }); done(d > 0 ? 'Thicker lines' : 'Thinner lines'); },
};
CVS.mandalaRings = A;

const host = K.panel(), box = document.createElement('div');
box.innerHTML = `<p class="sub">Ring tools (select a ring = click any shape in it)</p>
  <button id="mrStart" class="wide">◎ Start new mandala (centre + guide lines)</button>
  <div class="grid4" style="grid-template-columns:1fr;margin-top:6px"><label>Ring style <select id="mrStyle">${K.RING_TYPES.map(t => `<option value="${t}">${NAMES[t]}</option>`).join('')}</select></label>
  <label>Ring width px <input type="number" id="mrWidth" value="70" min="6" step="5"></label></div>
  <label class="chk"><input type="checkbox" id="mrBlack"> Solid black shapes</label>
  <label class="chk"><input type="checkbox" id="mrHalf"> Offset half a step (sit between the last ring)</label>
  <button id="mrStamp" class="primary wide">＋ Stamp next ring outward</button>
  <div class="row2"><button id="mrDup">⧉ Duplicate ring</button><button id="mrGrow">Grow ring</button><button id="mrShrink">Shrink ring</button></div>
  <div class="row2"><button id="mrR10">↻ 10°</button><button id="mrR22">↻ 22.5°</button><button id="mrR45">↻ 45°</button><button id="mrRh">↻ ½ step</button></div>
  <div class="row2"><button id="mrPShrink">Shrink pattern</button><button id="mrPGrow">Grow pattern</button></div>
  <div class="row2"><button id="mrThick">Thicker stroke</button><button id="mrThin">Thinner stroke</button><button id="mrClean">Cleanup lines</button></div>`;
host.querySelector('#mdlBake').after(box);
const on = (id, fn) => $(id).onclick = fn;
on('mrStart', A.start); on('mrStamp', A.stamp); on('mrDup', A.dup);
on('mrGrow', () => A.scaleRing(1.1)); on('mrShrink', () => A.scaleRing(1 / 1.1));
on('mrR10', () => A.rotRing(10)); on('mrR22', () => A.rotRing(22.5)); on('mrR45', () => A.rotRing(45)); on('mrRh', () => A.rotRing(180 / st.n));
on('mrPShrink', () => A.scalePat(0.9)); on('mrPGrow', () => A.scalePat(1.1));
on('mrThick', () => A.stroke(0.5)); on('mrThin', () => A.stroke(-0.5)); on('mrClean', A.cleanup);
})();
