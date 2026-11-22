/* Type on a Path (Shift+T) — the Type tool's path sibling, Illustrator-style.
   · Click any path (circle, ellipse, arc, pen path…) to type along it. The shape itself stays as it is; the text
     keeps its own copy of the path, so it bends exactly like a sticker word.
   · Click empty canvas (or the "Arc text" button) for an Arc text: an arch with an adjustable Bend (°), no path needed.
   · Font, size, fill and letter spacing are the Type controls; Align start / centre / end, Flip (other side of the
     path; for an arc it bends the other way) and Bend sit next to them (also on the right-click menu).
   · Drag the round handle to slide the text along its path. Double-click to retype; Create Outlines makes paths.
   Model: o.path = { subs } (local guide), o.tp = { at (0–1 along the path), align, flip, arc (bend° or null) }.
   Glyphs are laid out locally and the object's transform is recovered from its outlines (CVS.textMatrix), so
   moving / rotating / scaling with any tool carries over. */
(() => {
'use strict';
const { S, G, $ } = CVS;
S.tpStyle = { align: 'center', bend: 140 };

/* ---------- path helpers (local coordinates) ---------- */
// reversed direction; a closed path keeps its start point, so distance d becomes P − d
const revSub = sub => { const r = [...sub.nodes].reverse(); if (sub.closed) r.unshift(r.pop()); return { closed: sub.closed, nodes: r.map(n => ({ ...n, hin: n.hout, hout: n.hin })) }; };
const polyOf = sub => {
  const pts = G.flatten(sub, 24).map(p => [p.x, p.y]); if (sub.closed && pts.length) pts.push([...pts[0]]);
  const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, L, P: L.at(-1) || 0, closed: !!sub.closed };
};
const posAt = (poly, d) => {
  const { pts, L, P } = poly; if (pts.length < 2 || !P) return { x: pts[0]?.[0] || 0, y: pts[0]?.[1] || 0, a: 0 };
  const seg = i => { const a = pts[i], b = pts[i + 1]; return Math.atan2(b[1] - a[1], b[0] - a[0]); };
  if (poly.closed) d = ((d % P) + P) % P;
  else if (d < 0) { const a = seg(0); return { x: pts[0][0] + Math.cos(a) * d, y: pts[0][1] + Math.sin(a) * d, a }; }
  else if (d > P) { const n = pts.length - 2, a = seg(n), e = d - P; return { x: pts[n + 1][0] + Math.cos(a) * e, y: pts[n + 1][1] + Math.sin(a) * e, a }; }
  let lo = 0, hi = L.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m] <= d) lo = m; else hi = m; }
  while (lo < L.length - 2 && L[lo + 1] - L[lo] < 1e-9) lo++;
  const t = (d - L[lo]) / ((L[lo + 1] - L[lo]) || 1), a = pts[lo], b = pts[lo + 1];
  return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, a: seg(lo) };
};
const nearestD = (poly, x, y) => {
  let best = { d2: Infinity, s: 0 }; const { pts, L } = poly;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2)) : 0, qx = a[0] + dx * t, qy = a[1] + dy * t, d2 = (qx - x) ** 2 + (qy - y) ** 2;
    if (d2 < best.d2) best = { d2, s: L[i] + (L[i + 1] - L[i]) * t, a: Math.atan2(dy, dx) };
  }
  return best;
};
CVS.pathLength = sub => polyOf(sub).P;
/* an arch whose length is `len`, bending `bend`° (positive = arch up, negative = smile), chord centre at 0,0 */
const arcSubs = (len, bend) => {
  const phi = Math.min(340, Math.abs(bend)) * Math.PI / 180; len = Math.max(len, 1);
  if (phi < 1e-3) return [{ closed: false, nodes: [G.node(-len / 2, 0), G.node(len / 2, 0)] }];
  const R = len / phi, up = bend > 0, cy = (up ? 1 : -1) * R * Math.cos(phi / 2);
  const a0 = up ? -Math.PI / 2 - phi / 2 : Math.PI / 2 + phi / 2, n = Math.ceil(phi / (Math.PI / 2)), dA = (up ? 1 : -1) * phi / n, k = 4 / 3 * Math.tan(dA / 4) * R;
  const P = a => [R * Math.cos(a), cy + R * Math.sin(a)], T = a => [-Math.sin(a), Math.cos(a)];
  const nodes = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + dA * i, p = P(a), t = T(a);
    nodes.push(G.node(p[0], p[1], i > 0 ? [p[0] - k * t[0], p[1] - k * t[1]] : null, i < n ? [p[0] + k * t[0], p[1] + k * t[1]] : null, i > 0 && i < n ? 'smooth' : 'corner'));
  }
  return [{ closed: false, nodes }];
};
CVS.arcSubs = arcSubs;

/* ---------- layout ---------- */
const measure = (o, f) => {
  const text = (o.text || '').replace(/\n/g, ' '), sc = o.size / f.unitsPerEm, trk = (o.tracking || 0) / 1000 * o.size;
  const gl = f.stringToGlyphs(text), adv = [], w = [];
  gl.forEach((g, i) => { w.push((g.advanceWidth || 0) * sc); adv.push(w[i] + (gl[i + 1] ? f.getKerningValue(g, gl[i + 1]) * sc : 0) + (gl[i + 1] ? trk : 0)); });
  return { gl, adv, w, total: adv.reduce((a, b) => a + b, 0) };
};
const tpOf = o => ({ at: 0, align: 'start', flip: false, arc: null, ...(o.tp || {}) });
const guideLocal = (o, total) => { const tp = tpOf(o); return tp.arc != null ? arcSubs(total || o.size * 4, tp.arc) : (o.path?.subs || []).filter(s => s.nodes.length > 1).slice(0, 1); };
/* where the text starts on the (possibly flipped) path */
const placement = (o, f) => {
  const m = measure(o, f), tp = tpOf(o), base = guideLocal(o, m.total)[0];
  if (!base) return null;
  const sub = tp.flip && tp.arc == null ? revSub(base) : base, poly = polyOf(sub);
  const at = tp.arc != null ? 0.5 : Math.max(0, Math.min(1, tp.at)), A = (tp.flip && tp.arc == null ? 1 - at : at) * poly.P;
  const s0 = tp.align === 'center' ? A - m.total / 2 : tp.align === 'end' ? A - m.total : A;
  return { m, poly, s0, A, base };
};
CVS.pathTextLayout = (o, f) => {
  const pl = placement(o, f); if (!pl) return [];
  const { m, poly } = pl; let s = pl.s0; const out = [];
  m.gl.forEach((g, i) => {
    const q = posAt(poly, s + m.w[i] / 2), c = Math.cos(q.a), sn = Math.sin(q.a), hw = m.w[i] / 2;
    const X = (x, y) => q.x + (x - hw) * c - y * sn, Y = (x, y) => q.y + (x - hw) * sn + y * c;
    const cmds = g.getPath(0, 0, o.size).commands.map(k => {
      const r = { type: k.type };
      if ('x' in k) { r.x = X(k.x, k.y); r.y = Y(k.x, k.y); }
      if ('x1' in k) { r.x1 = X(k.x1, k.y1); r.y1 = Y(k.x1, k.y1); }
      if ('x2' in k) { r.x2 = X(k.x2, k.y2); r.y2 = Y(k.x2, k.y2); }
      return r;
    });
    out.push(...CVS.cmdsToSubs(cmds)); s += m.adv[i];
  });
  return out;
};
const xform = (subs, tm) => { const o = { subs: G.clone(subs) }; G.applyMat(o, tm); return o.subs; };
const inv = m => { const d = m[0] * m[3] - m[1] * m[2] || 1; return [m[3] / d, -m[1] / d, -m[2] / d, m[0] / d, (m[2] * m[5] - m[3] * m[4]) / d, (m[1] * m[4] - m[0] * m[5]) / d]; };
/* the guide path in document coordinates (or local) */
CVS.pathTextGuide = (o, doc = true) => {
  const f = CVS.fonts[o.font]?.font, total = f ? measure(o, f).total : o.size * 4, g = guideLocal(o, total);
  return doc ? xform(g, CVS.textMatrix(o)) : g;
};
const anchorDoc = o => {
  const f = CVS.fonts[o.font]?.font; if (!f) return null; const pl = placement(o, f); if (!pl) return null;
  const q = posAt(pl.poly, pl.A), [x, y] = G.ap(CVS.textMatrix(o), q.x, q.y); return { x, y };
};
CVS.isPathText = o => CVS.isText(o) && !!o.path;
const update = (o, tpChanges) => CVS.updateText(o, { tp: { ...tpOf(o), ...tpChanges } });

/* ---------- SVG export: <textPath> along a flattened copy of the guide, starting where our text starts ---------- */
CVS.pathTextToSVG = o => {
  const f = CVS.fonts[o.font]?.font, esc = CVS.xmlEsc, tm = CVS.textMatrix(o).map(v => +v.toFixed(5)), id = 'tp-' + o.id;
  let d = '';
  if (f) { const pl = placement(o, f); if (pl) { const end = pl.s0 + pl.m.total + o.size, step = Math.max(0.5, o.size / 24), pts = [];
    for (let s = pl.s0; s <= end + 1e-9; s += step) { const q = posAt(pl.poly, s); pts.push(`${+q.x.toFixed(2)} ${+q.y.toFixed(2)}`); }
    d = 'M' + pts.join(' L'); } }
  const ls = o.tracking ? ` letter-spacing="${+(o.tracking / 1000 * o.size).toFixed(3)}"` : '';
  return `  <defs><path id="${id}" d="${d}"/></defs>\n  <text id="${o.id}" data-name="${esc(o.name)}" data-font="${esc(o.font)}" xmlns:xlink="http://www.w3.org/1999/xlink" transform="matrix(${tm.join(' ')})" font-family="'${CVS.cssFontName(o.font)}', '${esc(o.font)}'" font-size="${o.size}"${ls} fill="${o.fill || 'none'}" stroke="${o.stroke || 'none'}" stroke-width="${o.sw}"${o.opacity < 1 ? ` opacity="${o.opacity}"` : ''} xml:space="preserve"><textPath href="#${id}" xlink:href="#${id}">${esc(o.text.replace(/\n/g, ' '))}</textPath></text>\n`;
};

/* ---------- creating ---------- */
const textFill = under => { const f = S.style.fill !== 'none' ? S.style.fill : S.style.stroke !== 'none' ? S.style.stroke : '#6B4A3A'; return under && under.fill === f ? (S.style.stroke !== 'none' && S.style.stroke !== f ? S.style.stroke : '#6B4A3A') : f; };
const newText = (under, extra) => {
  const o = CVS.makeObj([], 'Path text', { ...S.style, fill: textFill(under), stroke: 'none' });
  return Object.assign(o, { text: '', font: S.textStyle.font, size: S.textStyle.size, tracking: S.textStyle.tracking || 0 }, extra);
};
CVS.typeOnPath = async (src, p) => {
  try { await CVS.loadFont(S.textStyle.font); } catch (err) { CVS.toast(err.message); return null; }
  const subs = src.subs.filter(s => s.nodes.length > 1); if (!subs.length) return null;
  let best = null; for (const sub of subs) { const poly = polyOf(sub), n = nearestD(poly, p.x, p.y); if (!best || n.d2 < best.n.d2) best = { sub, poly, n }; }
  const flip = Math.cos(best.n.a) < -1e-6;            // text reads upright where you clicked (so a circle's bottom goes inside)
  const o = newText(src, { tm: G.I(), path: { subs: [G.clone(best.sub)] }, tp: { at: best.poly.P ? best.n.s / best.poly.P : 0, align: S.tpStyle.align, flip, arc: null } });
  S.sel.clear(); CVS.editText(o, true); return o;
};
CVS.arcText = async (p, text = '') => {
  try { await CVS.loadFont(S.textStyle.font); } catch (err) { CVS.toast(err.message); return null; }
  const o = newText(null, { tm: G.T(p.x, p.y), path: { subs: [] }, tp: { at: 0.5, align: 'center', flip: false, arc: S.tpStyle.bend } });
  if (text) { CVS.updateText(o, { text }); S.objs.push(o); CVS.commit(); return o; }
  S.sel.clear(); CVS.editText(o, true); return o;
};

/* ---------- tool ---------- */
const targets = () => { const e = CVS.editingText?.(); return (e ? [e] : CVS.selObjs()).filter(CVS.isPathText); };
const applyTP = ch => {
  const ts = targets();
  if (ch.align) S.tpStyle.align = ch.align; if (ch.bend != null) S.tpStyle.bend = ch.bend;
  ts.forEach(o => { const tp = tpOf(o), c = { ...ch }; if (c.bend != null) { if (tp.arc == null) return; c.arc = c.bend; } delete c.bend;
    if (c.flip === 'toggle') { if (tp.arc != null) { delete c.flip; c.arc = -tp.arc; } else c.flip = !tp.flip; } update(o, c); });
  if (CVS.editingText?.()) CVS.render(); else if (ts.length) CVS.commit();
  CVS.typeOptions();
};
CVS.pathTextSet = applyTP;
function options(el) {
  CVS.buildTypeOptions(el);
  const t = targets()[0], tp = t ? tpOf(t) : { align: S.tpStyle.align, arc: S.tpStyle.bend }, bend = t ? (tp.arc ?? S.tpStyle.bend) : S.tpStyle.bend;
  const span = document.createElement('span'); span.className = 'toolopts';
  span.innerHTML = `<span class="tp-seg" title="Align the text on its path">${[['start', '⇤'], ['center', '↔'], ['end', '⇥']].map(([a, i]) => `<button data-tpalign="${a}" class="${(t ? tp.align : S.tpStyle.align) === a ? 'on' : ''}" title="Align ${a === 'center' ? 'centre' : a}">${i}</button>`).join('')}</span>
    <button id="tpFlip" title="Flip to the other side of the path (inside / outside a circle)">⇅ Flip</button>
    <label title="How far Arc text bends (°); negative bends it the other way">Bend <input type="range" id="tpBend" min="-340" max="340" step="5" value="${bend}"${t && tp.arc == null ? ' disabled' : ''}><span id="tpBendVal">${bend}°</span></label>
    <button id="tpArc" title="Add Arc text in the middle of the view">⌒ Arc text</button>`;
  el.appendChild(span);
  span.querySelectorAll('[data-tpalign]').forEach(b => b.onclick = () => applyTP({ align: b.dataset.tpalign }));
  span.querySelector('#tpFlip').onclick = () => applyTP({ flip: 'toggle' });
  const bi = span.querySelector('#tpBend');
  bi.addEventListener('input', () => { span.querySelector('#tpBendVal').textContent = bi.value + '°'; const ts = targets(); S.tpStyle.bend = +bi.value; ts.forEach(o => tpOf(o).arc != null && update(o, { arc: +bi.value })); CVS.render(); });
  bi.addEventListener('change', () => { if (!CVS.editingText?.() && targets().length) CVS.commit(); });
  span.querySelector('#tpArc').onclick = () => { const r = $('canvas').getBoundingClientRect(); CVS.arcText(CVS.toDoc({ clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 })); };
}
const slide = (o, e) => {
  CVS.startDrag({
    move(q) { const f = CVS.fonts[o.font]?.font; if (!f) return; const pl = placement(o, f); if (!pl) return;
      const base = polyOf(pl.base), [lx, ly] = G.ap(inv(CVS.textMatrix(o)), q.x, q.y), n = nearestD(base, lx, ly);
      update(o, { at: base.P ? n.s / base.P : 0 }); CVS.render(); },
    up() { CVS.commit(); CVS.status('Text moved along its path'); },
  });
};
CVS.registerTool({
  id: 'typepath', name: 'Type on a Path', shortcut: 'Shift+T', shortcutLabel: '⇧T', order: 38.5, group: 'draw',
  icon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18c4-9 14-9 18 0" stroke-dasharray="2 2.5"/><path d="M8 13.5l1-5.5M6.5 8.8l5 1M14.5 8.2v6M12 8.6h5"/></svg>',
  cursor: 'text', hint: 'Click a path to type along it · click empty canvas for Arc text · drag the ● handle to slide · Flip, Align and Bend above',
  options, deactivate() { CVS.finishText(); },
  async down(p, e, hit) {
    if (hit.h?.dataset.h === 'tp-slide') { const o = CVS.byId(hit.h.dataset.tp); if (o) { if (CVS.editingText?.()) CVS.finishText(); S.sel = new Set([o.id]); return slide(o, e); } }
    const o0 = hit.obj && CVS.byId(hit.obj.dataset.id), ed = CVS.editingText?.();
    if (ed) { CVS.finishText(); if (o0 === ed || !o0) return; }
    if (CVS.isText(o0)) { await CVS.loadFont(o0.font).catch(() => {}); CVS.editText(o0, false); options($('toolOptions')); return; }
    if (o0 && !CVS.lck(o0)) { await CVS.typeOnPath(o0, p); options($('toolOptions')); return; }
    await CVS.arcText(CVS.snapPoint(p)); options($('toolOptions'));
  },
  overlay() {
    const px = CVS.px, list = [...new Set([...targets(), ...CVS.selObjs().filter(CVS.isPathText)])];
    return list.map(o => {
      let h = `<path d="${G.toD(CVS.pathTextGuide(o))}" fill="none" stroke="#E58E96" stroke-width="${px(1.5)}" stroke-dasharray="${px(5)} ${px(4)}" pointer-events="none"/>`;
      const a = tpOf(o).arc == null && anchorDoc(o);
      if (a) h += `<circle data-h="tp-slide" data-tp="${o.id}" cx="${a.x}" cy="${a.y}" r="${px(7)}" fill="#fff" stroke="#E58E96" stroke-width="${px(2.5)}" style="cursor:ew-resize"><title>Drag to slide the text along the path</title></circle>`;
      return h;
    }).join('');
  },
});

/* ---------- right-click ---------- */
const anyPT = () => targets().length > 0;
[['start', 'Align to path start'], ['center', 'Align to path centre'], ['end', 'Align to path end']].forEach(([a, label], i) =>
  CVS.registerMenuItem({ id: 'tp-align-' + a, section: 'path', order: 20 + i, label, when: anyPT, checked: () => targets().some(o => tpOf(o).align === a), run: () => applyTP({ align: a }) }));
CVS.registerMenuItem({ id: 'tp-flip', section: 'path', order: 19, label: 'Flip text to the other side', when: anyPT, run: () => applyTP({ flip: 'toggle' }) });
CVS.registerMenuItem({ id: 'tp-on-path', section: 'path', order: 18, label: 'Type on this path', when: c => c.obj && !CVS.isText(c.obj) && c.obj.subs.some(s => s.nodes.length > 1),
  run: c => { CVS.setTool('typepath'); CVS.typeOnPath(c.obj, c.p).then(() => CVS.typeOptions()); } });
CVS.registerMenuItem({ id: 'tp-arc-here', section: 'tool', order: 30, label: 'Arc text here', when: c => S.tool === 'typepath' && !c.obj, run: c => CVS.arcText(c.p).then(() => CVS.typeOptions()) });
})();
