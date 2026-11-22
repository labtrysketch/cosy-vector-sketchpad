/* Layers panel (Illustrator-style). S.layers = [{ id, name, hidden, locked, open }] from bottom to top; every
   object has o.layer. S.objs stays the one z-ordered list and is kept sorted by layer (stable), so new art lands at
   the top of the active layer. The panel shows layers top-first: ▸ expand, 👁 hide, 🔒 lock, double-click to rename,
   drag a layer to reorder it, drag an object row onto another layer (or between objects), click an object to select
   it, click a layer to make it the active one (new drawings go there; selecting art also makes its layer active).
   "+" adds a layer, 🗑 deletes it (asks if it has art), and "Move selection to…" moves the selected objects.
   Hidden / locked layers hide / lock their objects (CVS.hid / CVS.lck). Layers are part of undo, autosave and files. */
(() => {
'use strict';
const { S, $ } = CVS;
let lidc = 1;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const newLayerId = () => { let id; do id = 'L' + (lidc++); while (S.layers?.some(l => l.id === id)); return id; };
S.layers = [{ id: newLayerId(), name: 'Layer 1', hidden: false, locked: false, open: true }];
S.activeLayer = S.layers[0].id;

const byId = id => S.layers.find(l => l.id === id);
CVS.layerOf = o => byId(o.layer) || null;
CVS.activeLayer = () => byId(S.activeLayer) || S.layers.at(-1);
CVS.hid = o => !!o.hidden || !!CVS.layerOf(o)?.hidden;
CVS.lck = o => !!o.locked || !!CVS.layerOf(o)?.locked;

/* make the data consistent: at least one layer, every object in a known layer, S.objs sorted by layer */
CVS.normalizeLayers = () => {
  if (!Array.isArray(S.layers) || !S.layers.length) S.layers = [{ id: newLayerId(), name: 'Layer 1', hidden: false, locked: false, open: true }];
  if (!byId(S.activeLayer)) S.activeLayer = S.layers.at(-1).id;
  const idx = new Map(S.layers.map((l, i) => [l.id, i]));
  let sorted = true, last = -1;
  for (const o of S.objs) { if (!idx.has(o.layer)) o.layer = S.activeLayer; const i = idx.get(o.layer); if (i < last) sorted = false; last = i; }
  if (!sorted) S.objs.sort((a, b) => idx.get(a.layer) - idx.get(b.layer));
  for (const l of S.layers) { const m = /^L(\d+)$/.exec(l.id); if (m) lidc = Math.max(lidc, +m[1] + 1); }
};
const commit = CVS.commit; CVS.commit = (...a) => { CVS.normalizeLayers(); return commit(...a); };
const render = CVS.render; CVS.render = (...a) => { CVS.normalizeLayers(); return render(...a); };

/* ---------- actions ---------- */
CVS.addLayer = (name, { above = S.activeLayer } = {}) => {
  const l = { id: newLayerId(), name: name || `Layer ${S.layers.length + 1}`, hidden: false, locked: false, open: true };
  const i = S.layers.findIndex(x => x.id === above); S.layers.splice(i < 0 ? S.layers.length : i + 1, 0, l);
  S.activeLayer = l.id; CVS.commit(); return l;
};
/* the layer called `name` (created on top when missing; no undo step: used by imports) */
CVS.ensureLayer = name => { let l = S.layers.find(x => x.name === name); if (!l) { l = { id: newLayerId(), name, hidden: false, locked: false, open: true }; S.layers.push(l); } return l; };
CVS.deleteLayer = (id = S.activeLayer, ask = true) => {
  if (S.layers.length < 2) { CVS.toast('A drawing needs at least one layer'); return false; }
  const l = byId(id); if (!l) return false;
  const n = S.objs.filter(o => o.layer === id).length;
  if (ask && n && !confirm(`Delete “${l.name}” and the ${n} object${n > 1 ? 's' : ''} on it?`)) return false;
  S.objs = S.objs.filter(o => o.layer !== id); S.objs.forEach(o => S.sel.has(o.id) || null);
  S.sel = new Set([...S.sel].filter(i => CVS.byId(i)));
  const k = S.layers.indexOf(l); S.layers.splice(k, 1);
  S.activeLayer = (S.layers[k] || S.layers[k - 1]).id; CVS.commit(); CVS.toast(`Deleted ${l.name}`); return true;
};
CVS.renameLayer = (id, name) => { const l = byId(id); if (l && name && name.trim()) { l.name = name.trim(); CVS.commit(); } };
CVS.toggleLayer = (id, key) => { const l = byId(id); if (!l) return; l[key] = !l[key]; if (key !== 'open') S.sel = new Set([...S.sel].filter(i => { const o = CVS.byId(i); return o && !CVS.hid(o) && !CVS.lck(o); })); key === 'open' ? CVS.render() : CVS.commit(); };
CVS.setActiveLayer = id => { if (!byId(id)) return; if (S.sel.size && CVS.selObjs().some(o => o.layer !== id)) { S.sel.clear(); S.activeLayer = id; return CVS.render(); } if (S.activeLayer !== id) { S.activeLayer = id; CVS.render(); } };
/* move a layer so it sits at position `to` (0 = bottom) */
CVS.moveLayer = (id, to) => { const l = byId(id); if (!l) return; S.layers.splice(S.layers.indexOf(l), 1); S.layers.splice(Math.max(0, Math.min(to, S.layers.length)), 0, l); CVS.commit(); };
CVS.moveSelectionToLayer = id => {
  const L = byId(id); if (!L || !S.sel.size) return 0;
  const objs = CVS.selObjs(); S.objs = S.objs.filter(o => !S.sel.has(o.id)).concat(objs);   // on top of the target layer
  objs.forEach(o => o.layer = id); S.activeLayer = id; CVS.commit(); CVS.toast(`Moved ${objs.length} to ${L.name}`); return objs.length;
};
/* drop object `oid` onto layer `lid`, above (or below) object `refId` when given */
CVS.moveObjectTo = (oid, lid, refId = null, below = false) => {
  const o = CVS.byId(oid); if (!o || !byId(lid)) return;
  const ids = o.group ? S.objs.filter(x => x.group === o.group).map(x => x.id) : [oid];
  const moving = S.objs.filter(x => ids.includes(x.id)); S.objs = S.objs.filter(x => !ids.includes(x.id));
  moving.forEach(x => x.layer = lid);
  let at = S.objs.length;
  if (refId && !ids.includes(refId)) { const r = S.objs.findIndex(x => x.id === refId); if (r >= 0) at = below ? r : r + 1; }
  else { const last = S.objs.map(x => x.layer).lastIndexOf(lid); if (last >= 0) at = last + 1; }
  S.objs.splice(at, 0, ...moving); S.activeLayer = lid; CVS.commit();
};

/* ---------- panel ---------- */
const svgI = d => `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const EYE = svgI('<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.6"/>'), EYE_OFF = svgI('<path d="M3 3l18 18M10.6 6.1A10 10 0 0112 6c6.5 0 10 6 10 6a17 17 0 01-3 3.6M6.3 7.7C3.6 9.4 2 12 2 12s3.5 6 10 6c1.5 0 2.9-.3 4.1-.8"/>');
const LOCK = svgI('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>'), UNLOCK = '<span class="lyr-dot">·</span>';
function panelHTML() {
  const al = CVS.activeLayer(), selLayers = new Set(CVS.selObjs().map(o => o.layer));
  const rows = [...S.layers].reverse().map(l => {
    const objs = S.objs.filter(o => o.layer === l.id).reverse(), active = l.id === al.id;
    const items = l.open ? objs.map(o => `<div class="layer lyr-obj${S.sel.has(o.id) ? ' sel' : ''}${CVS.hid(o) ? ' dim' : ''}" data-lid="${o.id}" data-drag="obj">
        <span class="ic" data-act="eye" title="Show/hide">${o.hidden ? EYE_OFF : EYE}</span><span class="ic" data-act="lock" title="Lock">${o.locked ? LOCK : UNLOCK}</span>
        <span class="sw" style="background:${o.fill && o.fill !== 'none' ? o.fill : '#fff'};border-color:${o.stroke && o.stroke !== 'none' ? o.stroke : '#ccc'}"></span>
        <span class="nm" title="Double-click to rename · drag to move">${o.group ? '▸ ' : ''}${esc(o.name)}</span>${S.sel.has(o.id) ? '<span class="lyr-selmark" title="Selected">■</span>' : ''}</div>`).join('') || '<div class="lyr-empty">Empty layer</div>' : '';
    return `<div class="lyr${active ? ' active' : ''}${l.hidden ? ' off' : ''}${l.locked ? ' locked' : ''}" data-layer="${l.id}">
      <div class="lyr-head" data-drag="layer" title="Click to make active (new drawings go here) · double-click to rename · drag to reorder">
        <span class="lyr-tw" data-lact="open" title="${l.open ? 'Collapse' : 'Expand'}">${l.open ? '▾' : '▸'}</span>
        <span class="ic" data-lact="eye" title="Show/hide layer">${l.hidden ? EYE_OFF : EYE}</span><span class="ic" data-lact="lock" title="Lock layer">${l.locked ? LOCK : UNLOCK}</span>
        <span class="lyr-name">${esc(l.name)}</span><span class="lyr-count">${objs.length}</span>
        ${selLayers.has(l.id) ? '<span class="lyr-selmark" title="Has selected art">■</span>' : ''}${active ? '<span class="lyr-active" title="Active layer: new drawings go here">✎</span>' : ''}
      </div><div class="lyr-objs">${items}</div></div>`;
  }).join('');
  return rows;
}
let dragging = false;
const paint = () => {
  if (dragging) return;
  const box = $('layers'); if (!box) return;
  box.classList.add('layers2'); box.innerHTML = panelHTML();
  const mv = $('layerMoveTo'); if (mv) {
    mv.innerHTML = `<option value="">Move selection to…</option>${[...S.layers].reverse().map(l => `<option value="${l.id}">${esc(l.name)}</option>`).join('')}`;
    mv.disabled = !S.sel.size;
  }
  const del = $('layerDel'); if (del) del.disabled = S.layers.length < 2;
};
const panels = CVS.renderPanels; CVS.renderPanels = (...a) => { panels(...a); if (S.sel.size) { const o = CVS.selObjs()[0]; if (o && byId(o.layer)) S.activeLayer = o.layer; } paint(); };

CVS.onBoot(() => {
  const box = $('layers');
  const bar = document.createElement('div'); bar.className = 'row2 lyr-bar';
  bar.innerHTML = `<button id="layerAdd" title="New layer (above the active one)">＋ Layer</button><button id="layerDel" title="Delete the active layer">🗑</button>
    <select id="layerMoveTo" title="Move the selected objects to a layer"></select>`;
  box.before(bar);
  $('layerAdd').onclick = () => CVS.addLayer();
  $('layerDel').onclick = () => CVS.deleteLayer();
  $('layerMoveTo').onchange = e => { const v = e.target.value; e.target.value = ''; if (v) CVS.moveSelectionToLayer(v); };
  // layer head clicks (object rows are handled in boot.js: select / eye / lock / rename)
  box.addEventListener('click', e => {
    if (justDragged) { justDragged = false; e.stopImmediatePropagation(); return; }
    const head = e.target.closest('.lyr-head'); if (!head) return;
    const id = head.parentElement.dataset.layer, act = e.target.closest('[data-lact]')?.dataset.lact;
    if (act === 'open' || act === 'eye' || act === 'lock') return CVS.toggleLayer(id, { open: 'open', eye: 'hidden', lock: 'locked' }[act]);
    if (S.sel.size && CVS.selObjs().some(o => o.layer !== id)) S.sel.clear();
    CVS.setActiveLayer(id);
  }, true);
  // on document: the first click may re-render the row, so find the head under the pointer
  document.addEventListener('dblclick', e => {
    const el = document.elementFromPoint(e.clientX, e.clientY); if (!el || !box.contains(el)) return;
    const head = el.closest('.lyr-head'); if (!head || el.closest('[data-lact]')) return;
    e.stopImmediatePropagation(); renameInline(head.parentElement.dataset.layer, head.querySelector('.lyr-name'));
  }, true);
  // pointer drag: layers onto layers, objects onto layers / between objects
  let justDragged = false;
  box.addEventListener('pointerdown', e => {
    if (e.button !== 0 || e.target.closest('[data-act],[data-lact],input')) return;
    const src = e.target.closest('[data-drag]'); if (!src) return;
    const kind = src.dataset.drag, id = kind === 'layer' ? src.parentElement.dataset.layer : src.dataset.lid;
    const x0 = e.clientX, y0 = e.clientY; let started = false, mark = null, target = null;
    const move = ev => {
      if (!started && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return;
      if (!started) { started = true; dragging = true; src.classList.add('lyr-dragging'); mark = document.createElement('div'); mark.className = 'lyr-dropline'; document.body.appendChild(mark); }
      target = dropTarget(kind, id, ev.clientX, ev.clientY);
      box.querySelectorAll('.lyr-drop').forEach(n => n.classList.remove('lyr-drop'));
      if (!target) { mark.style.display = 'none'; return; }
      const r = target.el.getBoundingClientRect();
      if (target.into) { target.el.classList.add('lyr-drop'); mark.style.display = 'none'; }
      else Object.assign(mark.style, { display: 'block', left: r.left + 'px', width: r.width + 'px', top: (target.below ? r.bottom : r.top) - 1 + 'px' });
    };
    const up = () => {
      document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up);
      if (!started) return;
      dragging = false; justDragged = true; setTimeout(() => justDragged = false, 50); mark?.remove();
      if (target) drop(kind, id, target); else CVS.render();
    };
    document.addEventListener('pointermove', move); document.addEventListener('pointerup', up);
  });
});
function dropTarget(kind, id, x, y) {
  const el = document.elementFromPoint(x, y); if (!el || !$('layers').contains(el)) return null;
  const head = el.closest('.lyr-head'), row = el.closest('.lyr-obj'), lyr = el.closest('.lyr');
  if (kind === 'layer') {
    if (!lyr || lyr.dataset.layer === id) return null;
    const h = lyr.querySelector('.lyr-head'), r = h.getBoundingClientRect();
    return { el: h, layer: lyr.dataset.layer, below: y > r.top + r.height / 2 };
  }
  if (row && row.dataset.lid !== id) { const r = row.getBoundingClientRect(); return { el: row, layer: lyr.dataset.layer, ref: row.dataset.lid, below: y > r.top + r.height / 2 }; }
  if (head || lyr) return { el: (head || lyr.querySelector('.lyr-head')), layer: lyr.dataset.layer, into: true };
  return null;
}
function drop(kind, id, t) {
  if (kind === 'layer') {
    const order = S.layers.filter(l => l.id !== id), ti = order.findIndex(l => l.id === t.layer);
    // the panel lists top first, so "below" in the panel = lower in the stack
    CVS.moveLayer(id, t.below ? ti : ti + 1);
  } else CVS.moveObjectTo(id, t.layer, t.ref || null, !!t.below);
}
function renameInline(id, span) {
  const l = byId(id); if (!l || !span) return;
  dragging = true;
  const inp = document.createElement('input'); inp.className = 'lyr-rename'; inp.value = l.name; span.replaceWith(inp); inp.focus(); inp.select();
  let done = false;
  const fin = ok => { if (done) return; done = true; dragging = false; if (ok) CVS.renameLayer(id, inp.value); else CVS.render(); };
  inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') fin(true); if (e.key === 'Escape') fin(false); });
  inp.addEventListener('blur', () => fin(true));
}

/* right-click */
CVS.registerMenuItem({ id: 'layer-new', section: 'arrange', order: 10, label: 'New layer', run: () => CVS.addLayer() });
CVS.registerMenuItem({ id: 'layer-move-sel', section: 'arrange', order: 11, label: () => `Move selection to ${nextLayerName()}`, when: c => c.sel > 0 && S.layers.length > 1, run: () => CVS.moveSelectionToLayer(nextLayer().id) });
const nextLayer = () => { const cur = CVS.selObjs()[0]?.layer || S.activeLayer, i = S.layers.findIndex(l => l.id === cur); return S.layers[(i + 1) % S.layers.length]; };
const nextLayerName = () => `“${nextLayer().name}”`;
})();
