/* Cosy Vector Sketchpad — core: state, history, view, rendering, registry, shared helpers.
   Tools live in tools/*.js and duplicate features in duplicates/*.js; both register through
   CVS.registerTool(...) / CVS.registerDuplicate(...). manifest.js lists the files to load. */
(() => {
'use strict';
const G = window.VG, $ = id => document.getElementById(id);
const S = {
  objs: [], sel: new Set(), psel: new Set(), tool: null,
  view: { x: -80, y: -80, z: 0.3 }, ab: { w: 2000, h: 2000 },
  style: { fill: '#F4B6B9', stroke: '#6B4A3A', sw: 4, opacity: 1 },
  lastOp: null, dupType: null, drag: null, clip: null, pick: null, spaceDown: false,
};
let idc = 1, gidc = 1;
const CVS = window.CVS = { S, G, $, tools: [], dups: [] };

CVS.DEFAULT_AB = { w: 2000, h: 2000 };
CVS.AB_PRESETS = [
  { w: 2000, h: 2000, label: '2000×2000 (pattern)' },
  { w: 3600, h: 3600, label: '3600×3600 (premium print)' },
  { w: 1000, h: 1000, label: '1000×1000' },
  { w: 512, h: 512, label: '512×512 (icon)' },
  { w: 256, h: 256, label: '256×256 (icon)' },
];
CVS.syncAbPreset = () => {
  const sel = $('abPreset'); if (!sel) return;
  const key = Math.round(S.ab.w) + 'x' + Math.round(S.ab.h);
  const hit = CVS.AB_PRESETS.some(p => p.w + 'x' + p.h === key);
  if (hit) sel.value = key;
  else if ([...sel.options].some(o => o.value === 'custom')) sel.value = 'custom';
};
CVS.setArtboard = (w, h, { fit = false } = {}) => {
  S.ab = { w: Math.max(10, +w || CVS.DEFAULT_AB.w), h: Math.max(10, +h || CVS.DEFAULT_AB.h) };
  if ($('abW')) $('abW').value = S.ab.w;
  if ($('abH')) $('abH').value = S.ab.h;
  CVS.syncAbPreset();
  if (fit) CVS.fit(); else CVS.render();
};

/* ---------- small helpers ---------- */
CVS.toast = m => { const t = $('toast'); t.textContent = m; t.classList.add('show'); clearTimeout(CVS.toast.t); CVS.toast.t = setTimeout(() => t.classList.remove('show'), 2200); };
CVS.status = m => $('status').textContent = m;
CVS.byId = id => S.objs.find(o => o.id === id);
CVS.selObjs = () => S.objs.filter(o => S.sel.has(o.id));
CVS.newId = () => 'p' + (idc++);
CVS.newGroupId = () => 'g' + (gidc++);
/* after loading a saved document: make sure new ids never collide with the loaded ones */
CVS.bumpIds = objs => { for (const o of objs) { const m = /^p(\d+)$/.exec(o.id || ''), g = /^g(\d+)$/.exec(o.group || ''); if (m) idc = Math.max(idc, +m[1] + 1); if (g) gidc = Math.max(gidc, +g[1] + 1); } };
CVS.px = v => v / S.view.z;                       // screen px -> document units
CVS.num = id => parseFloat($(id).value) || 0;
CVS.makeObj = (subs, name, style = S.style) => ({ id: CVS.newId(), name: name || 'Path', subs, fill: style.fill, stroke: style.stroke, sw: style.sw, opacity: style.opacity, hidden: false, locked: false, group: null });
CVS.cloneObj = o => Object.assign(G.clone(o), { id: CVS.newId() });
CVS.attrs = o => `fill="${o.fill || 'none'}" stroke="${o.stroke || 'none'}" stroke-width="${o.sw}" opacity="${o.opacity}" fill-rule="${o.fillRule || 'nonzero'}" stroke-linejoin="round" stroke-linecap="round"`;
CVS.ptKey = (id, s, n) => `${id}:${s}:${n}`;
CVS.parseKey = k => { const [id, s, n] = k.split(':'); return { o: CVS.byId(id), s: +s, n: +n }; };
CVS.nodeAt = k => { const p = CVS.parseKey(k); return p.o?.subs[p.s]?.nodes[p.n]; };
/* hidden / locked, including the object's layer (panels/layers.js replaces these) */
CVS.hid = o => !!o.hidden;
CVS.lck = o => !!o.locked;
CVS.groupIds = o => o.group ? S.objs.filter(x => x.group === o.group && !CVS.hid(x) && !CVS.lck(x)).map(x => x.id) : [o.id];
CVS.editable = () => S.objs.filter(o => !CVS.hid(o) && !CVS.lck(o));

/* ---------- registry ---------- */
/* Tool: { id, name, icon (svg markup), shortcut ('v', 'Shift+C', ['+','=']), cursor, hint, order, group,
           showBBox, showPoints: 'selected'|'all', dupPreview, options(el), activate(), deactivate(),
           down(p, e, hit), hover(p, e), overlay() -> svg string, key(e) -> true if handled } */
CVS.registerTool = t => { CVS.tools.push(t); CVS.tools.sort((a, b) => (a.order || 99) - (b.order || 99)); };
/* Duplicate: { id, label, order, panel (html), mount(el), compute(src, bbox) -> {copies, centre?, radius?}, keepOriginalsInSelection } */
CVS.registerDuplicate = d => { CVS.dups.push(d); CVS.dups.sort((a, b) => (a.order || 99) - (b.order || 99)); };
CVS.tool = () => CVS.tools.find(t => t.id === S.tool);
/* Shortcut (non-tool keyboard action): { id, keys ('d', 'Shift+X', '/', or an array), run(e) } — same key syntax as tool shortcuts. */
CVS.shortcuts = [];
CVS.registerShortcut = s => { CVS.shortcuts.push(s); return s; };
/* Snapping hooks (rulers.js replaces these with guide snapping). snapPoint(p) -> p; snapMove(bbox, dx, dy) -> [dx, dy] */
CVS.snapPoint = p => p;
CVS.snapMove = (b, dx, dy) => [dx, dy];
/* Run once the toolbar/panels are built (boot.js), e.g. to add UI next to the toolbar. */
CVS.bootHooks = [];
/* Called on a canvas double-click (any tool): f(p, e, hit). Tools can also define dblclick(p, e, hit). */
CVS.dblHooks = [];
CVS.onBoot = f => { if (CVS.ready) f(); else CVS.bootHooks.push(f); };

/* ---------- history ---------- */
const undoS = [], redoS = [];
const snap = () => JSON.stringify({ objs: S.objs, sel: [...S.sel], layers: S.layers, al: S.activeLayer });
CVS.commit = () => { undoS.push(snap()); if (undoS.length > 150) undoS.shift(); redoS.length = 0; CVS.render(); };
const restore = s => { const d = JSON.parse(s); S.objs = d.objs; S.sel = new Set(d.sel); if (d.layers) S.layers = d.layers; if (d.al) S.activeLayer = d.al; S.psel.clear(); CVS.render(); };
CVS.undo = () => { if (undoS.length < 2) return; redoS.push(undoS.pop()); restore(undoS[undoS.length - 1]); };
CVS.redo = () => { if (!redoS.length) return; const s = redoS.pop(); undoS.push(s); restore(s); };
CVS.resetHistory = () => { undoS.length = 0; redoS.length = 0; undoS.push(snap()); };
CVS.canUndo = () => undoS.length > 1;
CVS.canRedo = () => redoS.length > 0;

/* ---------- shared edit actions (keyboard, menus and tools all call these) ---------- */
CVS.copy = () => { if (!S.sel.size) return; S.clip = CVS.selObjs().map(o => G.clone(o)); CVS.toast(`Copied ${S.clip.length}`); };
CVS.paste = (offset = true) => {
  if (!S.clip?.length) return;
  const c = S.clip.map(o => { const n = Object.assign(G.clone(o), { id: CVS.newId() }); if (offset) G.applyMat(n, G.T(20, 20)); return n; });
  S.objs.push(...c); S.sel = new Set(c.map(o => o.id)); S.psel.clear(); CVS.commit();
};
CVS.duplicate = () => { if (!S.sel.size) return; CVS.duplicateSel(); CVS.selObjs().forEach(o => G.applyMat(o, G.T(20, 20))); S.psel.clear(); CVS.commit(); };
CVS.deleteSelection = () => { if (!S.sel.size) return; S.objs = S.objs.filter(o => !S.sel.has(o.id)); S.sel.clear(); S.psel.clear(); CVS.commit(); };
CVS.selectAll = () => { S.sel = new Set(CVS.editable().map(o => o.id)); CVS.render(); };
CVS.hasGroupInSelection = () => CVS.selObjs().some(o => o.group);

/* ---------- view ---------- */
const svg = () => $('canvas');
CVS.applyView = () => {
  const r = svg().getBoundingClientRect(), v = S.view;
  svg().setAttribute('viewBox', `${v.x} ${v.y} ${r.width / v.z} ${r.height / v.z}`);
  $('zoomVal').textContent = Math.round(v.z * 100) + '%';
};
CVS.toDoc = e => { const r = svg().getBoundingClientRect(); return { x: (e.clientX - r.left) / S.view.z + S.view.x, y: (e.clientY - r.top) / S.view.z + S.view.y }; };
CVS.zoomAt = (f, cx, cy) => {
  const r = svg().getBoundingClientRect(); if (cx == null) { cx = r.left + r.width / 2; cy = r.top + r.height / 2; }
  const p = CVS.toDoc({ clientX: cx, clientY: cy });
  S.view.z = Math.max(0.05, Math.min(40, S.view.z * f));
  S.view.x = p.x - (cx - r.left) / S.view.z; S.view.y = p.y - (cy - r.top) / S.view.z;
  CVS.applyView(); CVS.render();
};
CVS.fit = () => {
  const r = svg().getBoundingClientRect(), pad = 40;
  S.view.z = Math.min((r.width - pad * 2) / S.ab.w, (r.height - pad * 2) / S.ab.h);
  S.view.x = -(r.width / S.view.z - S.ab.w) / 2; S.view.y = -(r.height / S.view.z - S.ab.h) / 2;
  CVS.applyView(); CVS.render();
};

/* ---------- rendering ---------- */
CVS.render = () => {
  $('artboard').setAttribute('width', S.ab.w); $('artboard').setAttribute('height', S.ab.h);
  const hw = CVS.px(10);
  $('objs').innerHTML = S.objs.filter(o => !CVS.hid(o)).map(o => {
    const d = G.toD(o.subs);
    // live text also gets an invisible box so you can click between the letters
    const tb = o.text != null && o.subs.length ? G.bbox([o]) : null, hit = tb ? `<rect x="${tb.x}" y="${tb.y}" width="${tb.w}" height="${tb.h}" fill="transparent" stroke="none"/>` : '';
    return `<g data-id="${o.id}"${CVS.lck(o) ? ' pointer-events="none"' : ''}${o.text != null ? ' data-text="1"' : ''}>${hit}<path d="${d}" ${CVS.attrs(o)}/><path d="${d}" fill="none" stroke="transparent" stroke-width="${hw}" pointer-events="stroke"/></g>`;
  }).join('');
  CVS.renderOverlay(); CVS.renderPreview(); CVS.renderPanels();
};
CVS.renderOverlay = () => {
  const px = CVS.px, tool = CVS.tool() || {}, sel = CVS.selObjs();
  let h = '';
  for (const o of sel) h += `<path d="${G.toD(o.subs)}" fill="none" stroke="#4FA3E0" stroke-width="${px(1.2)}" pointer-events="none"/>`;
  if (tool.showBBox && sel.length && !S.drag?.hideBBox) {
    const b = G.bbox(sel);
    if (b) {
      h += `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="none" stroke="#4FA3E0" stroke-width="${px(1)}" pointer-events="none"/>`;
      [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h]].forEach((c, i) => h += `<rect data-h="scale" data-c="${i}" x="${c[0] - px(5)}" y="${c[1] - px(5)}" width="${px(10)}" height="${px(10)}" fill="#fff" stroke="#4FA3E0" stroke-width="${px(1.5)}" style="cursor:nwse-resize"/>`);
      h += `<line x1="${b.cx}" y1="${b.y}" x2="${b.cx}" y2="${b.y - px(26)}" stroke="#4FA3E0" stroke-width="${px(1)}" pointer-events="none"/><circle data-h="rot" cx="${b.cx}" cy="${b.y - px(26)}" r="${px(6)}" fill="#A8C3A0" stroke="#fff" stroke-width="${px(1.5)}" style="cursor:grab"/>`;
    }
  }
  if (tool.showPoints) {
    const list = tool.showPoints === 'all' ? CVS.editable() : sel;
    for (const o of list) o.subs.forEach((sub, si) => sub.nodes.forEach((n, ni) => {
      const k = CVS.ptKey(o.id, si, ni), on = S.psel.has(k);
      if (on || tool.showAllHandles) for (const w of ['hin', 'hout']) if (n[w])
        h += `<line x1="${n.x}" y1="${n.y}" x2="${n[w][0]}" y2="${n[w][1]}" stroke="#4FA3E0" stroke-width="${px(1)}" pointer-events="none"/><circle data-hd="${k}:${w}" cx="${n[w][0]}" cy="${n[w][1]}" r="${px(4)}" fill="#4FA3E0" style="cursor:move"/>`;
      const r = px(on ? 4.5 : 4), fill = on ? '#4FA3E0' : '#fff';
      h += n.type === 'smooth'
        ? `<circle data-pt="${k}" cx="${n.x}" cy="${n.y}" r="${r}" fill="${fill}" stroke="#4FA3E0" stroke-width="${px(1.5)}"/>`
        : `<rect data-pt="${k}" x="${n.x - r}" y="${n.y - r}" width="${2 * r}" height="${2 * r}" fill="${fill}" stroke="#4FA3E0" stroke-width="${px(1.5)}"/>`;
    }));
  }
  if (tool.overlay) h += tool.overlay() || '';
  if (S.drag?.overlay) h += S.drag.overlay() || '';
  $('overlay').innerHTML = h;
};

/* ---------- shared editing helpers ---------- */
CVS.deletePoints = keys => {
  const by = {};
  keys.forEach(k => { const p = CVS.parseKey(k); if (!p.o) return; (by[p.o.id + ':' + p.s] = by[p.o.id + ':' + p.s] || { o: p.o, s: p.s, ns: [] }).ns.push(p.n); });
  for (const g of Object.values(by)) { const sub = g.o.subs[g.s]; g.ns.sort((a, b) => b - a).forEach(i => sub.nodes.splice(i, 1)); }
  S.objs.forEach(o => o.subs = o.subs.filter(s => s.nodes.length > 1).map(s => { if (s.nodes.length < 3) s.closed = false; return s; }));
  S.objs = S.objs.filter(o => o.subs.length);
  S.sel = new Set([...S.sel].filter(CVS.byId)); S.psel.clear();
};
CVS.convertPoints = (keys, type) => keys.forEach(k => {
  const p = CVS.parseKey(k), sub = p.o?.subs[p.s]; if (!sub) return; const n = sub.nodes[p.n];
  if (type === 'corner') { n.hin = n.hout = null; n.type = 'corner'; } else G.autoSmooth(sub, p.n);
});
CVS.duplicateSel = () => {
  const src = CVS.selObjs(); if (!src.length) return [];
  const top = Math.max(...src.map(o => S.objs.indexOf(o))), gmap = {};
  const copies = src.map(o => { const c = CVS.cloneObj(o); if (o.group) c.group = gmap[o.group] = gmap[o.group] || CVS.newGroupId(); return c; });
  S.objs.splice(top + 1, 0, ...copies); S.sel = new Set(copies.map(c => c.id));
  return copies;
};
/* drag helpers: tools call CVS.startDrag({move(p,e), up(p,e), overlay(), hideBBox}) */
CVS.startDrag = d => { S.drag = d; return d; };
CVS.marquee = (p, { points = false, add = false } = {}) => {
  const m = { x0: p.x, y0: p.y, x1: p.x, y1: p.y };
  CVS.startDrag({
    move(q) { m.x1 = q.x; m.y1 = q.y; CVS.renderOverlay(); },
    overlay() { const px = CVS.px; return `<rect x="${Math.min(m.x0, m.x1)}" y="${Math.min(m.y0, m.y1)}" width="${Math.abs(m.x1 - m.x0)}" height="${Math.abs(m.y1 - m.y0)}" fill="rgba(79,163,224,.08)" stroke="#4FA3E0" stroke-dasharray="${px(4)} ${px(3)}" stroke-width="${px(1)}" pointer-events="none"/>`; },
    up() {
      const x0 = Math.min(m.x0, m.x1), x1 = Math.max(m.x0, m.x1), y0 = Math.min(m.y0, m.y1), y1 = Math.max(m.y0, m.y1);
      if (points) {
        const touched = new Set();
        CVS.editable().forEach(o => o.subs.forEach((s, si) => s.nodes.forEach((n, ni) => { if (n.x >= x0 && n.x <= x1 && n.y >= y0 && n.y <= y1) { S.psel.add(CVS.ptKey(o.id, si, ni)); touched.add(o.id); } })));
        if (touched.size) S.sel = new Set([...(add ? S.sel : []), ...touched]); else if (!add) S.sel.clear();
      } else if (Math.abs(x1 - x0) * S.view.z > 3) {
        CVS.editable().forEach(o => { const b = G.bbox([o]); if (b && b.x <= x1 && b.x + b.w >= x0 && b.y <= y1 && b.y + b.h >= y0) CVS.groupIds(o).forEach(i => S.sel.add(i)); });
      }
      CVS.render();
    },
  });
  CVS.render();
};
/* Ask the user to click a point on the canvas (used by radial centre). */
CVS.pickPoint = (cb, msg) => { S.pick = cb; CVS.status(msg || 'Click on the canvas'); CVS.toast(msg || 'Click on the canvas'); };

/* ---------- transforms + transform again ---------- */
const opMatrix = (op, b) => { const o = op.ox != null ? [op.ox, op.oy] : [b.x + op.fx * b.w, b.y + op.fy * b.h];   /* ox/oy = fixed origin (Rotate/Scale tool centre point) */ return G.mul(G.T(op.dx, op.dy), G.mul(G.R(op.rot, o[0], o[1]), G.S(op.sx, op.sy, o[0], o[1]))); };
CVS.describeOp = op => `${op.copy ? 'copy + ' : ''}move ${Math.round(op.dx)},${Math.round(op.dy)}${op.rot ? ` rotate ${+op.rot.toFixed(1)}°` : ''}${op.sx !== 1 || op.sy !== 1 ? ` scale ${Math.round(op.sx * 100)}%×${Math.round(op.sy * 100)}%` : ''}`;
CVS.setLastOp = op => { S.lastOp = op; CVS.status('Recorded: ' + CVS.describeOp(op) + ' — Ctrl/Cmd+D repeats'); };
CVS.opMatrix = opMatrix;
CVS.runOp = (op, record = true) => {
  if (!S.sel.size) return;
  if (op.copy) CVS.duplicateSel();
  const b = G.bbox(CVS.selObjs()); if (!b) return;
  const m = opMatrix(op, b); CVS.selObjs().forEach(o => G.applyMat(o, m));
  if (record) S.lastOp = op;
  CVS.commit();
};
CVS.transformAgain = () => {
  if (!S.lastOp) return CVS.toast('Nothing to repeat yet — move, Alt-drag or use Transform first');
  if (!S.sel.size) return CVS.toast('Select something first');
  CVS.runOp(S.lastOp); CVS.status('Transform again ⟳ ' + CVS.describeOp(S.lastOp));
};

/* ---------- duplicate engine (preview + apply), features come from the registry ---------- */
CVS.dupResult = () => {
  const d = CVS.dups.find(x => x.id === S.dupType), src = CVS.selObjs();
  if (!d || !src.length) return null; const b = G.bbox(src); if (!b) return null;
  const r = d.compute(src, b); if (r) r.dup = d; return r;
};
CVS.renderPreview = () => {
  const el = $('preview'); el.innerHTML = '';
  const tool = CVS.tool() || {};
  if (!$('dupPreview').checked || !S.sel.size || S.drag || !tool.dupPreview) return;
  const r = CVS.dupResult(); if (!r) return;
  const px = CVS.px;
  let h = r.copies.map(o => { const d = G.toD(o.subs); return `<path d="${d}" ${CVS.attrs(o)} opacity="${0.45 * o.opacity}"/><path d="${d}" fill="none" stroke="#E58E96" stroke-width="${px(1)}" stroke-dasharray="${px(4)} ${px(3)}"/>`; }).join('');
  if (r.centre) { const [x, y] = r.centre, k = px(8); h += `<path d="M${x - k} ${y}H${x + k}M${x} ${y - k}V${y + k}" stroke="#E58E96" stroke-width="${px(2)}"/>`; if (r.radius) h += `<circle cx="${x}" cy="${y}" r="${r.radius}" fill="none" stroke="#E58E96" stroke-width="${px(1)}" stroke-dasharray="${px(2)} ${px(4)}"/>`; }
  el.innerHTML = h;
};
CVS.applyDup = () => {
  const r = CVS.dupResult(); if (!r) return CVS.toast('Select something first 🌸');
  const src = CVS.selObjs(), top = Math.max(...src.map(o => S.objs.indexOf(o)));
  S.objs.splice(top + 1, 0, ...r.copies);
  const all = r.dup.selectOnlyResult ? r.copies : [...src, ...r.copies];
  if ($('dupGroup').checked) { const g = CVS.newGroupId(); all.forEach(o => o.group = g); }
  S.sel = new Set(all.map(o => o.id)); S.psel.clear();
  CVS.commit(); CVS.toast(`Added ${r.copies.length} × ${r.dup.label.toLowerCase()} ✨`);
};

/* ---------- panels (properties / layers / style bar) ---------- */
let syncing = false;
CVS.renderPanels = () => {
  syncing = true;
  const sel = CVS.selObjs(), b = sel.length ? G.bbox(sel) : null;
  ['tX', 'tY', 'tW', 'tH'].forEach(id => { $(id).disabled = !b; if (!b) $(id).value = ''; });
  if (b) { $('tX').value = +b.x.toFixed(2); $('tY').value = +b.y.toFixed(2); $('tW').value = +b.w.toFixed(2); $('tH').value = +b.h.toFixed(2); }
  const st = sel[0];
  if (st) {
    $('fillNone').checked = !st.fill || st.fill === 'none'; if (st.fill && st.fill !== 'none') $('fillColor').value = st.fill;
    $('strokeNone').checked = !st.stroke || st.stroke === 'none'; if (st.stroke && st.stroke !== 'none') $('strokeColor').value = st.stroke;
    $('strokeWidth').value = st.sw; $('opacity').value = Math.round(st.opacity * 100);
  }
  const tool = CVS.tool(); if (tool?.refreshOptions) tool.refreshOptions();
  $('undoBtn').disabled = undoS.length < 2; $('redoBtn').disabled = !redoS.length;
  $('againBtn').disabled = !S.lastOp; $('againBtn').title = S.lastOp ? 'Ctrl/Cmd+D: ' + CVS.describeOp(S.lastOp) : 'Ctrl/Cmd+D';
  $('layers').innerHTML = [...S.objs].reverse().map(o => `<div class="layer${S.sel.has(o.id) ? ' sel' : ''}" data-lid="${o.id}">
    <span class="ic" data-act="eye" title="Show/hide">${o.hidden ? '◌' : '👁'}</span><span class="ic" data-act="lock" title="Lock">${o.locked ? '🔒' : '·'}</span>
    <span class="sw" style="background:${o.fill && o.fill !== 'none' ? o.fill : '#fff'};border-color:${o.stroke && o.stroke !== 'none' ? o.stroke : '#ccc'}"></span>
    <span class="nm" title="Double-click to rename">${o.group ? '▸ ' : ''}${o.name.replace(/</g, '&lt;')}</span></div>`).join('') || '<div class="layer"><span class="nm" style="opacity:.6">Nothing drawn yet</span></div>';
  syncing = false;
};
CVS.setStyle = (k, v) => { S.style[k] = v; if (syncing) return; if (S.sel.size) { CVS.selObjs().forEach(o => o[k] = v); CVS.commit(); } };
CVS.reorder = dir => {
  const ids = S.sel; if (!ids.size) return;
  const a = S.objs, order = dir > 0 ? [...a.keys()].reverse() : [...a.keys()];
  for (const i of order) { const j = i + dir; if (ids.has(a[i].id) && j >= 0 && j < a.length && !ids.has(a[j].id)) [a[i], a[j]] = [a[j], a[i]]; }
  CVS.commit();
};
CVS.group = () => { if (S.sel.size < 2) return CVS.toast('Select 2+ objects to group'); const g = CVS.newGroupId(); CVS.selObjs().forEach(o => o.group = g); CVS.commit(); CVS.toast('Grouped'); };
CVS.ungroup = () => { CVS.selObjs().forEach(o => o.group = null); CVS.commit(); CVS.toast('Ungrouped'); };

/* ---------- tool switching ---------- */
CVS.setTool = id => {
  const prev = CVS.tool(), next = CVS.tools.find(t => t.id === id); if (!next) return;
  if (prev && prev.deactivate) prev.deactivate();
  S.tool = id;
  $('toolName').textContent = `${next.name}${next.shortcutLabel ? ` (${next.shortcutLabel})` : ''}`;
  $('hint').textContent = next.hint || '';
  document.querySelectorAll('#toolbar button').forEach(b => b.classList.toggle('on', b.dataset.tool === id));
  $('canvas').style.cursor = next.cursor || 'default';
  const opt = $('toolOptions'); opt.innerHTML = ''; if (next.options) next.options(opt);
  if (!next.keepPointSelection) S.psel.clear();
  if (next.activate) next.activate();
  CVS.render();
};

/* ---------- import / export ---------- */
CVS.exportSVG = () => {
  let body = '', openG = null, openL = null;
  const esc = v => String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  for (const o of S.objs) {
    if (CVS.hid(o)) continue;
    const L = CVS.layerOf ? CVS.layerOf(o) : null;   // each layer becomes a <g data-cvs-layer="name">
    if (L !== openL) { if (openG) body += '</g>\n'; openG = null; if (openL) body += '</g>\n'; if (L) body += `<g id="layer-${esc(L.id)}" data-cvs-layer="${esc(L.name)}">\n`; openL = L; }
    if (o.group !== openG) { if (openG) body += '</g>\n'; if (o.group) body += `<g id="${o.group}">\n`; openG = o.group; }
    if (o.text != null && CVS.textToSVG) { body += CVS.textToSVG(o); continue; }
    body += `  <path id="${o.id}" data-name="${o.name.replace(/"/g, '&quot;')}" d="${G.toD(o.subs)}" fill="${o.fill || 'none'}" stroke="${o.stroke || 'none'}" stroke-width="${o.sw}"${o.opacity < 1 ? ` opacity="${o.opacity}"` : ''}${o.fillRule ? ` fill-rule="${o.fillRule}"` : ''} stroke-linejoin="round" stroke-linecap="round"/>\n`;
  }
  if (openG) body += '</g>\n';
  if (openL) body += '</g>\n';
  const defs = CVS.textExportDefs ? CVS.textExportDefs(S.objs) : '', meta = CVS.exportMetadata ? CVS.exportMetadata() : '';
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${S.ab.w}" height="${S.ab.h}" viewBox="0 0 ${S.ab.w} ${S.ab.h}">\n${meta}${defs}${body}</svg>\n`;
};
const toHex = c => { if (!c || c === 'none' || c.startsWith('url')) return 'none'; if (c.startsWith('#')) return c; const m = c.match(/\d+(\.\d+)?/g); if (!m) return c; if (m.length >= 4 && +m[3] === 0) return 'none'; return '#' + m.slice(0, 3).map(v => (+v).toString(16).padStart(2, '0')).join(''); };
CVS.importSVGText = text => {
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml'), root = doc.documentElement;
  if (root.nodeName.toLowerCase() !== 'svg') throw new Error('not an SVG');
  root.querySelectorAll('script,foreignObject').forEach(n => n.remove());
  const holder = document.createElement('div'); holder.style.cssText = 'position:absolute;left:-99999px;top:0;visibility:hidden';
  const live = document.importNode(root, true); holder.appendChild(live); document.body.appendChild(holder);
  const added = [];
  try {
    live.querySelectorAll('path,rect,circle,ellipse,line,polyline,polygon').forEach(el => {
      if (el.closest('defs,clipPath,mask,symbol,pattern')) return;
      const A = n => parseFloat(el.getAttribute(n)) || 0, tag = el.tagName.toLowerCase();
      let subs;
      if (tag === 'path') subs = G.parseD(el.getAttribute('d') || '');
      else if (tag === 'rect') subs = G.rectSubs(A('x'), A('y'), A('width'), A('height'));
      else if (tag === 'circle') subs = G.ellipseSubs(A('cx'), A('cy'), A('r'), A('r'));
      else if (tag === 'ellipse') subs = G.ellipseSubs(A('cx'), A('cy'), A('rx'), A('ry'));
      else if (tag === 'line') subs = [{ closed: false, nodes: [G.node(A('x1'), A('y1')), G.node(A('x2'), A('y2'))] }];
      else { const n = (el.getAttribute('points') || '').trim().split(/[\s,]+/).map(Number), nodes = []; for (let i = 0; i + 1 < n.length; i += 2) nodes.push(G.node(n[i], n[i + 1])); subs = [{ closed: tag === 'polygon', nodes }]; }
      if (!subs.length) return;
      const cs = getComputedStyle(el), ctm = el.getCTM(), rootCtm = live.getCTM();
      const o = CVS.makeObj(subs, el.getAttribute('id') || tag);
      if (ctm) { let m = [ctm.a, ctm.b, ctm.c, ctm.d, ctm.e, ctm.f]; if (rootCtm) { const r = rootCtm.inverse(); m = G.mul([r.a, r.b, r.c, r.d, r.e, r.f], m); } G.applyMat(o, m); }
      o.fill = toHex(cs.fill); o.stroke = toHex(cs.stroke); o.sw = parseFloat(cs.strokeWidth) || 0; o.opacity = (parseFloat(cs.opacity) || 1) * (parseFloat(cs.fillOpacity) || 1);
      if (cs.fillRule === 'evenodd') o.fillRule = 'evenodd';
      added.push(o);
    });
  } finally { holder.remove(); }
  S.objs.push(...added); S.sel = new Set(added.map(o => o.id)); CVS.commit();
  return added.length;
};
})();
