/* Type (T): click to place text (the click is the baseline start) and type straight onto the canvas.
   Click existing text to edit it (double-click text with the Selection tool works too).
   Esc, Ctrl/Cmd+Enter, clicking elsewhere or switching tools finishes. Options bar: font, size, fill.
   Text stays live (re-editable) and is drawn from the font's real glyph outlines, so it moves, rotates,
   scales and duplicates like any shape. Create Outlines (Shift+Ctrl/Cmd+O) turns it into plain paths. */
(() => {
'use strict';
const { S, G, $ } = CVS;
const LH = 1.25;
S.textStyle = { font: 'Fredoka', size: 72, tracking: 0 };

/* ---------- layout: text -> subs (local coords, first baseline at y = 0) ---------- */
const toSubs = cmds => {
  const subs = []; let s = null;
  const close = () => { if (s && s.nodes.length > 1) { const a = s.nodes[0], z = s.nodes[s.nodes.length - 1]; if (Math.abs(a.x - z.x) < 1e-6 && Math.abs(a.y - z.y) < 1e-6) { a.hin = z.hin; s.nodes.pop(); } } };
  for (const c of cmds) {
    if (c.type === 'M') { close(); s = { closed: false, nodes: [G.node(c.x, c.y)] }; subs.push(s); }
    else if (!s) continue;
    else if (c.type === 'L') s.nodes.push(G.node(c.x, c.y));
    else if (c.type === 'Q') { const p = s.nodes[s.nodes.length - 1]; p.hout = [p.x + 2 / 3 * (c.x1 - p.x), p.y + 2 / 3 * (c.y1 - p.y)]; s.nodes.push(G.node(c.x, c.y, [c.x + 2 / 3 * (c.x1 - c.x), c.y + 2 / 3 * (c.y1 - c.y)], null)); }
    else if (c.type === 'C') { const p = s.nodes[s.nodes.length - 1]; p.hout = [c.x1, c.y1]; s.nodes.push(G.node(c.x, c.y, [c.x2, c.y2], null)); }
    else if (c.type === 'Z') { close(); s.closed = true; }
  }
  close();
  return subs.filter(x => x.nodes.length > 1);
};
CVS.cmdsToSubs = toSubs;
CVS.textOpts = o => ({ kerning: true, tracking: o.tracking || 0 });   // tracking: 1/1000 em, like Illustrator
/* text on a path (tools/type-path.js) lays itself out along its guide; plain text goes line by line */
const layout = CVS.textLayout = o => {
  const f = CVS.fonts[o.font]?.font; if (!f) return [];
  if (o.path && CVS.pathTextLayout) return CVS.pathTextLayout(o, f);
  return o.text.split('\n').flatMap((ln, i) => ln ? toSubs(f.getPath(ln, 0, i * o.size * LH, o.size, CVS.textOpts(o)).commands) : []);
};
/* least-squares affine fit local -> current subs, so moves/rotations/scales made by any tool carry over */
const pts = subs => subs.flatMap(s => s.nodes.map(n => [n.x, n.y]));
const fit = (A, B) => {
  if (A.length < 3 || A.length !== B.length) return null;
  let m = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], rx = [0, 0, 0], ry = [0, 0, 0];
  A.forEach(([u, v], i) => { const r = [u, v, 1]; for (let a = 0; a < 3; a++) { for (let b = 0; b < 3; b++) m[a][b] += r[a] * r[b]; rx[a] += r[a] * B[i][0]; ry[a] += r[a] * B[i][1]; } });
  const det = M => M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) - M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) + M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]);
  const D = det(m); if (Math.abs(D) < 1e-9) return null;
  const solve = r => [0, 1, 2].map(k => det(m.map((row, i) => row.map((v, j) => j === k ? r[i] : v))) / D);
  const [a, c, e] = solve(rx), [b, d, f] = solve(ry);
  return [a, b, c, d, e, f];
};
CVS.textMatrix = o => fit(pts(layout(o)), pts(o.subs)) || o.tm;
/* change text / font / size of a text object in place, keeping its transform */
CVS.updateText = (o, changes) => {
  const tm = CVS.textMatrix(o); Object.assign(o, changes); o.tm = tm;
  o.subs = layout(o); o.subs.forEach(s => s.nodes.forEach(n => { [n.x, n.y] = G.ap(tm, n.x, n.y); if (n.hin) n.hin = G.ap(tm, ...n.hin); if (n.hout) n.hout = G.ap(tm, ...n.hout); }));
  o.name = (o.path ? 'Path text “' : 'Text “') + (o.text.replace(/\s+/g, ' ').trim().slice(0, 24) || '…') + '”';
};
CVS.isText = o => o && o.text != null;

/* ---------- inline editor ---------- */
let ed = null;   // { o, ta, isNew, index }
const placeEditor = () => {
  if (!ed) return; const { o, ta } = ed, f = CVS.fonts[o.font]?.font; if (!f) return;
  if (o.path) return placePathEditor(o, ta);
  const tm = o.subs.length ? CVS.textMatrix(o) : o.tm, sc = Math.hypot(tm[0], tm[1]) || 1, ang = Math.atan2(tm[1], tm[0]) * 180 / Math.PI;
  const asc = f.ascender / f.unitsPerEm * o.size, desc = -f.descender / f.unitsPerEm * o.size, half = (o.size * LH - asc - desc) / 2;
  const [x, y] = G.ap(tm, 0, -asc - half), z = S.view.z, px = sc * z;
  const lines = ta.value.split('\n'), w = Math.max(...lines.map(l => f.getAdvanceWidth(l || ' ', o.size, CVS.textOpts(o))));
  Object.assign(ta.style, { left: (x - S.view.x) * z + 'px', top: (y - S.view.y) * z + 'px', fontFamily: `'${CVS.cssFontName(o.font)}', sans-serif`, fontSize: o.size * px + 'px', lineHeight: o.size * LH * px + 'px',
    width: w * px + Math.max(24, o.size * px) + 'px', height: lines.length * o.size * LH * px + 'px', transform: `rotate(${ang}deg)` });
};
/* text on a path: a small edit box just above the text (the canvas shows the text bending live) */
const placePathEditor = (o, ta) => {
  const g = CVS.pathTextGuide ? CVS.pathTextGuide(o, true) : null, b = G.bbox([{ subs: o.subs.length ? o.subs : (g || []) }]) || { x: o.tm[4], y: o.tm[5], w: 0 };
  const z = S.view.z, st = $('stage').getBoundingClientRect();
  const left = Math.max(4, Math.min((b.x + b.w / 2 - S.view.x) * z - 140, st.width - 290)), top = Math.max(4, (b.y - S.view.y) * z - 48);
  ta.classList.add('tp-edit'); ta.placeholder = 'Type along the path…';
  Object.assign(ta.style, { left: left + 'px', top: top + 'px', width: '280px', height: '34px', fontFamily: `'${CVS.cssFontName(o.font)}', sans-serif`, fontSize: '18px', lineHeight: '30px', transform: 'none' });
};
const showObj = () => { const { o } = ed, i = S.objs.indexOf(o), has = o.text.trim().length > 0; if (has && i < 0) S.objs.splice(Math.min(ed.index, S.objs.length), 0, o); else if (!has && i >= 0) { ed.index = i; S.objs.splice(i, 1); } };
CVS.editText = (o, isNew) => {
  CVS.finishText();
  const ta = document.createElement('textarea'); ta.className = 'type-edit'; ta.id = 'typeEdit'; ta.spellcheck = false; ta.value = o.text;
  ta.setAttribute('wrap', 'off'); ta.setAttribute('aria-label', 'Text');
  $('stage').appendChild(ta);
  ed = { o, ta, isNew, index: S.objs.includes(o) ? S.objs.indexOf(o) : S.objs.length };   // new text goes on top
  if (S.objs.includes(o)) S.sel = new Set([o.id]);
  ta.addEventListener('input', () => { CVS.updateText(o, { text: ta.value }); showObj(); S.sel = new Set(S.objs.includes(o) ? [o.id] : []); CVS.render(); placeEditor(); });
  ta.addEventListener('keydown', e => { if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey || o.path))) { e.preventDefault(); e.stopPropagation(); CVS.finishText(); } });
  placeEditor(); setTimeout(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }, 0);
  CVS.render(); CVS.status(isNew ? 'Type your text · Esc to finish' : 'Editing text · Esc to finish');
};
CVS.editingText = () => ed && ed.o;
CVS.finishText = () => {
  if (!ed) return; const { o, ta, isNew } = ed; ed = null; ta.remove();
  const i = S.objs.indexOf(o);
  if (!o.text.trim()) { if (i >= 0) S.objs.splice(i, 1); S.sel.delete(o.id); if (!isNew) CVS.commit(); else CVS.render(); return; }
  S.sel = new Set([o.id]); CVS.commit(); CVS.status('Text placed — it stays editable; Shift+Ctrl/Cmd+O creates outlines');
};
const av = CVS.applyView; CVS.applyView = (...a) => { av(...a); placeEditor(); };

/* apply font / size / fill from the options bar */
const applyToText = async vals => {
  Object.assign(S.textStyle, vals.font ? { font: vals.font } : {}, vals.size ? { size: vals.size } : {}, vals.tracking != null ? { tracking: vals.tracking } : {});
  if (vals.font) { try { await CVS.loadFont(vals.font); } catch (e) { return CVS.toast(e.message); } }
  const targets = ed ? [ed.o] : CVS.selObjs().filter(CVS.isText);
  targets.forEach(o => { if (vals.fill) o.fill = vals.fill; if (vals.font || vals.size || vals.tracking != null) CVS.updateText(o, vals.font ? { font: vals.font } : vals.size ? { size: vals.size } : { tracking: vals.tracking }); });
  if (vals.fill) CVS.applyStyle({ fill: vals.fill });
  if (ed) { CVS.render(); placeEditor(); ed.ta.focus(); } else if (targets.length && (vals.font || vals.size || vals.tracking != null)) CVS.commit();
};
function options(el) {
  const sel = (ed ? [ed.o] : CVS.selObjs().filter(CVS.isText))[0], font = sel?.font || S.textStyle.font, size = sel?.size || S.textStyle.size, tracking = sel ? sel.tracking || 0 : S.textStyle.tracking || 0;
  const fill = sel?.fill && sel.fill !== 'none' ? sel.fill : (S.style.fill !== 'none' ? S.style.fill : '#6B4A3A');
  el.innerHTML = `<label>Font <select id="typeFont">${CVS.fontNames().map(n => `<option value="${n.replace(/"/g, '&quot;')}"${n === font ? ' selected' : ''} style="font-family:'${CVS.cssFontName(n)}'">${n.replace(/</g, '&lt;')}</option>`).join('')}<option value="__load">Load font…</option></select></label>
    <label>Size <input type="number" id="typeSize" value="${+size.toFixed(2)}" min="1" max="2000" step="1"></label>
    <label>Fill <input type="color" id="typeFill" value="${fill}"></label>
    <label title="Letter spacing (tracking), in 1/1000 em like Illustrator">Spacing <input type="number" id="typeTracking" value="${tracking}" min="-500" max="2000" step="10"></label>
    <input type="file" id="typeFontFile" accept=".ttf,.otf,.woff,font/ttf,font/otf,font/woff" hidden>`;
  const fs = el.querySelector('#typeFont'), file = el.querySelector('#typeFontFile');
  fs.onchange = () => { if (fs.value === '__load') { fs.value = font; file.click(); return; } applyToText({ font: fs.value }); };
  file.onchange = async () => { const f = file.files[0]; file.value = ''; if (!f) return; try { const r = await CVS.loadFontFile(f); CVS.toast(`Loaded “${r.name}” ✨`); await applyToText({ font: r.name }); options(el); } catch (e) { CVS.toast(e.message); } };
  el.querySelector('#typeSize').addEventListener('change', e => { const v = Math.max(1, +e.target.value || 0); if (v) applyToText({ size: v }); });
  el.querySelector('#typeFill').addEventListener('input', e => applyToText({ fill: e.target.value }));
  el.querySelector('#typeTracking').addEventListener('change', e => applyToText({ tracking: Math.max(-500, Math.min(2000, +e.target.value || 0)) }));
}
CVS.buildTypeOptions = options; CVS.applyToText = applyToText;
CVS.typeOptions = () => { if (S.tool === 'type') options($('toolOptions')); else if (S.tool === 'typepath') CVS.tool().options($('toolOptions')); };

CVS.registerTool({
  id: 'type', name: 'Type', shortcut: 't', shortcutLabel: 'T', order: 38, group: 'draw',
  icon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5 6V4.5h14V6M12 4.5v15M9 19.5h6"/></svg>',
  cursor: 'text', hint: 'Click to type · click text to edit it · Esc finishes · font, size and fill above · Shift+Ctrl/Cmd+O = Create Outlines',
  options, deactivate() { CVS.finishText(); },
  async down(p, e, hit) {
    const o0 = hit.obj && CVS.byId(hit.obj.dataset.id);
    if (ed) { const was = ed.o; CVS.finishText(); if (o0 === was) return; }
    if (CVS.isText(o0)) { await CVS.loadFont(o0.font).catch(() => {}); CVS.editText(o0, false); options($('toolOptions')); return; }
    try { await CVS.loadFont(S.textStyle.font); } catch (err) { return CVS.toast(err.message); }
    p = CVS.snapPoint(p);
    const fill = S.style.fill !== 'none' ? S.style.fill : (S.style.stroke !== 'none' ? S.style.stroke : '#6B4A3A');
    const o = CVS.makeObj([], 'Text', { ...S.style, fill, stroke: 'none' });
    Object.assign(o, { text: '', font: S.textStyle.font, size: S.textStyle.size, tm: [1, 0, 0, 1, p.x, p.y] });
    S.sel.clear(); CVS.editText(o, true);
  },
});
// double-click text with the Selection / Free Transform tool to edit it
CVS.dblHooks.push((p, e, hit) => {
  if (!['select', 'free', 'direct'].includes(S.tool)) return;
  const o = hit.obj && CVS.byId(hit.obj.dataset.id);
  if (CVS.isText(o)) { S.drag = null; CVS.setTool(o.path && CVS.tools.some(t => t.id === 'typepath') ? 'typepath' : 'type'); CVS.loadFont(o.font).then(() => { CVS.editText(o, false); CVS.typeOptions(); }).catch(err => CVS.toast(err.message)); }
});
CVS.onBoot(() => { CVS.loadFont(S.textStyle.font).then(CVS.typeOptions).catch(() => {}); });

/* ---------- SVG export: live text as <text> with the font embedded ---------- */
const xmlEsc = CVS.xmlEsc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
CVS.textToSVG = o => {
  if (o.path && CVS.pathTextToSVG) return CVS.pathTextToSVG(o);
  const tm = CVS.textMatrix(o).map(v => +v.toFixed(5)), fam = CVS.cssFontName(o.font);
  const spans = o.text.split('\n').map((ln, i) => `<tspan x="0" y="${+(i * o.size * LH).toFixed(3)}">${xmlEsc(ln)}</tspan>`).join('');
  return `  <text id="${o.id}" data-name="${xmlEsc(o.name)}" data-font="${xmlEsc(o.font)}" transform="matrix(${tm.join(' ')})" font-family="'${fam}', '${xmlEsc(o.font)}'" font-size="${o.size}"${o.tracking ? ` letter-spacing="${+(o.tracking / 1000 * o.size).toFixed(3)}"` : ''} fill="${o.fill || 'none'}" stroke="${o.stroke || 'none'}" stroke-width="${o.sw}"${o.opacity < 1 ? ` opacity="${o.opacity}"` : ''} xml:space="preserve">${spans}</text>\n`;
};
CVS.textExportDefs = objs => {
  const used = [...new Set(objs.filter(o => CVS.isText(o) && !CVS.hid(o)).map(o => o.font))].filter(n => CVS.fonts[n]);
  if (!used.length) return '';
  return `<defs><style>\n${used.map(n => { const f = CVS.fonts[n]; return `@font-face{font-family:'${CVS.cssFontName(n)}';src:url(data:${CVS.fontMime(f.fmt)};base64,${f.b64})}`; }).join('\n')}\n</style></defs>\n`;
};
})();
