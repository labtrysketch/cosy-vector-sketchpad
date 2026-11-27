/* Boot: builds the toolbar and Duplicate panel from the registry, wires panels, pointer + keyboard dispatch. */
(() => {
'use strict';
const { S, G, $ } = CVS, svg = $('canvas');

/* toolbar */
let lastGroup = null; const tb = $('toolbar');
for (const t of CVS.tools) {
  if (lastGroup && t.group !== lastGroup) tb.appendChild(document.createElement('hr'));
  lastGroup = t.group;
  const b = document.createElement('button'); b.dataset.tool = t.id; b.innerHTML = t.icon || t.name[0];
  b.title = `${t.name}${t.shortcutLabel ? ` (${t.shortcutLabel})` : ''}${t.hint ? ' — ' + t.hint : ''}`;
  b.onclick = () => CVS.setTool(t.id); tb.appendChild(b);
}
/* duplicate panel */
const tabs = $('dupTabs'), panes = $('dupPanes');
CVS.dups.forEach((d, i) => {
  const b = document.createElement('button'); b.dataset.dup = d.id; b.textContent = d.label; tabs.appendChild(b);
  const p = document.createElement('div'); p.className = 'dup'; p.dataset.pane = d.id; p.innerHTML = d.panel; panes.appendChild(p);
  if (d.mount) d.mount(p);
  p.querySelectorAll('input').forEach(inp => inp.addEventListener('input', CVS.renderPreview));
});
const selectDup = id => { S.dupType = id; tabs.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.dup === id)); panes.querySelectorAll('.dup').forEach(p => p.hidden = p.dataset.pane !== id); CVS.renderPreview(); };
tabs.addEventListener('click', e => { if (e.target.dataset.dup) selectDup(e.target.dataset.dup); });
if (CVS.dups.length) selectDup(CVS.dups[0].id);
$('dupPreview').addEventListener('input', CVS.renderPreview);
$('dupApply').onclick = CVS.applyDup;

/* style bar + transform panel + layers */
$('fillColor').addEventListener('input', e => { $('fillNone').checked = false; CVS.setStyle('fill', e.target.value); });
$('fillNone').addEventListener('change', e => CVS.setStyle('fill', e.target.checked ? 'none' : $('fillColor').value));
$('strokeColor').addEventListener('input', e => { $('strokeNone').checked = false; CVS.setStyle('stroke', e.target.value); });
$('strokeNone').addEventListener('change', e => CVS.setStyle('stroke', e.target.checked ? 'none' : $('strokeColor').value));
$('strokeWidth').addEventListener('change', e => CVS.setStyle('sw', Math.max(0, +e.target.value)));
$('opacity').addEventListener('change', e => CVS.setStyle('opacity', Math.max(0, Math.min(1, e.target.value / 100))));
['tX', 'tY', 'tW', 'tH'].forEach(id => $(id).addEventListener('change', () => {
  const sel = CVS.selObjs(), b = G.bbox(sel); if (!b) return; const num = CVS.num;
  const sx = b.w ? Math.max(0.1, num('tW')) / b.w : 1, sy = b.h ? Math.max(0.1, num('tH')) / b.h : 1;
  const m = G.mul(G.T(num('tX') - b.x, num('tY') - b.y), G.S(sx, sy, b.x, b.y)); sel.forEach(o => G.applyMat(o, m)); CVS.commit();
}));
['abW', 'abH'].forEach(id => $(id).addEventListener('change', () => { CVS.setArtboard(CVS.num('abW'), CVS.num('abH')); }));
$('abPreset').addEventListener('change', () => {
  const v = $('abPreset').value; if (v === 'custom') return;
  const [w, h] = v.split('x').map(Number); CVS.setArtboard(w, h, { fit: true });
});
const panelOp = copy => { const s = CVS.num('trScale') / 100 || 1; CVS.runOp({ dx: CVS.num('trDx'), dy: CVS.num('trDy'), rot: CVS.num('trRot'), sx: s, sy: s, fx: 0.5, fy: 0.5, copy }); CVS.setLastOp(S.lastOp); };
$('trApply').onclick = () => panelOp(false); $('trCopy').onclick = () => panelOp(true); $('againBtn').onclick = CVS.transformAgain;
$('layers').addEventListener('click', e => {
  const row = e.target.closest('[data-lid]'); if (!row) return; const o = CVS.byId(row.dataset.lid), act = e.target.dataset.act;
  if (act === 'eye') { o.hidden = !o.hidden; S.sel.delete(o.id); return CVS.commit(); }
  if (act === 'lock') { o.locked = !o.locked; S.sel.delete(o.id); return CVS.commit(); }
  if (CVS.hid(o) || CVS.lck(o)) return;
  if (e.shiftKey) S.sel.has(o.id) ? S.sel.delete(o.id) : S.sel.add(o.id); else S.sel = new Set([o.id]);
  S.psel.clear(); CVS.render();
});
$('layers').addEventListener('dblclick', e => { const row = e.target.closest('[data-lid]'); if (!row) return; const o = CVS.byId(row.dataset.lid); const n = prompt('Rename', o.name); if (n) { o.name = n; CVS.commit(); } });
$('layerUp').onclick = () => CVS.reorder(1); $('layerDown').onclick = () => CVS.reorder(-1);
$('groupBtn').onclick = CVS.group; $('ungroupBtn').onclick = CVS.ungroup;
$('undoBtn').onclick = CVS.undo; $('redoBtn').onclick = CVS.redo;
$('zoomIn').onclick = () => CVS.zoomAt(1.25); $('zoomOut').onclick = () => CVS.zoomAt(0.8); $('zoomFit').onclick = CVS.fit;
$('exportSvg').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([CVS.exportSVG()], { type: 'image/svg+xml' })); a.download = 'cosy-vector-sketch.svg'; document.body.appendChild(a); a.click(); a.remove(); CVS.toast('SVG exported 💾'); };
$('importSvg').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const n = await (CVS.importSVG || CVS.importSVGText)(await f.text()); CVS.toast(`Imported ${n} object${n === 1 ? '' : 's'} ✨`); } catch (err) { CVS.toast('Import failed: ' + err.message); } });

/* pointer dispatch */
CVS.panDrag = e => { const sx = e.clientX, sy = e.clientY, vx = S.view.x, vy = S.view.y; CVS.startDrag({ pan: true, move(q, ev) { S.view.x = vx - (ev.clientX - sx) / S.view.z; S.view.y = vy - (ev.clientY - sy) / S.view.z; CVS.applyView(); }, up() { CVS.render(); } }); };
svg.addEventListener('pointerdown', e => {
  if (e.button === 2 || (e.ctrlKey && /Mac/.test(navigator.platform))) return;   // right button / Mac Ctrl-click = context menu (contextmenu.js)
  const p = CVS.toDoc(e), t = e.target; svg.setPointerCapture(e.pointerId);
  if (S.spaceDown || e.button === 1) return CVS.panDrag(e);
  if (S.pick) { const cb = S.pick; S.pick = null; cb(p); return; }
  const hit = { obj: t.closest('[data-id]'), pt: t.closest('[data-pt]'), hd: t.closest('[data-hd]'), h: t.closest('[data-h]') };
  const tool = CVS.tool(); if (tool?.down) tool.down(p, e, hit);
  // double-click: detected here because redrawing under the pointer swallows the browser's dblclick
  const now = performance.now(), dbl = lastDown && now - lastDown.t < 450 && Math.hypot(e.clientX - lastDown.x, e.clientY - lastDown.y) < 6;
  lastDown = dbl ? null : { t: now, x: e.clientX, y: e.clientY };
  if (dbl) { tool?.dblclick?.(p, e, hit); CVS.dblHooks.forEach(f => f(p, e, hit)); }
});
let lastDown = null;
svg.addEventListener('pointermove', e => {
  const p = CVS.toDoc(e);
  if (S.drag) S.drag.move?.(p, e); else CVS.tool()?.hover?.(p, e);
});
const end = e => { if (!S.drag) return; const d = S.drag; S.drag = null; d.up?.(CVS.toDoc(e), e); };
svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
svg.addEventListener('wheel', e => {
  e.preventDefault();
  if (e.shiftKey && !(e.ctrlKey || e.metaKey || e.altKey)) { S.view.x += e.deltaY / S.view.z; CVS.applyView(); CVS.render(); }
  else CVS.zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY);
}, { passive: false });

/* keyboard: global shortcuts, then the active tool, then tool shortcuts from the registry */
// punctuation keys are also matched by physical key, so Shift+` (which types ~) works on any layout
const CODES = { '`': 'Backquote', '~': 'Backquote', '\\': 'Backslash', '|': 'Backslash', '/': 'Slash', '?': 'Slash' };
const matches = (spec, e) => [].concat(spec || []).some(s => {
  if (s.startsWith('Shift+')) { const k = s.slice(6); return e.shiftKey && (e.key.toLowerCase() === k.toLowerCase() || (CODES[k] && e.code === CODES[k])); }
  if (CODES[s]) return !e.shiftKey && (e.key === s || e.code === CODES[s]);
  if (/^[a-z]$/i.test(s)) return !e.shiftKey && e.key.toLowerCase() === s.toLowerCase();
  return e.key === s;
});
document.addEventListener('keydown', e => {
  const ae = document.activeElement;
  if (/INPUT|SELECT|TEXTAREA/.test(ae.tagName) && !['checkbox', 'range', 'button'].includes(ae.type)) return;
  const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
  if (e.code === 'Space') { if (!S.spaceDown) { S.spaceDown = true; svg.style.cursor = 'grab'; } e.preventDefault(); return; }
  if (mod) {
    const act = { z: () => e.shiftKey ? CVS.redo() : CVS.undo(), y: CVS.redo, d: CVS.transformAgain, g: () => e.shiftKey ? CVS.ungroup() : CVS.group(),
      a: CVS.selectAll, c: CVS.copy, v: () => CVS.paste(true), f: () => CVS.paste(false), ']': () => CVS.reorder(1), '[': () => CVS.reorder(-1), '0': CVS.fit, '1': () => CVS.zoomAt(1 / S.view.z),
      '=': () => CVS.zoomAt(1.25), '+': () => CVS.zoomAt(1.25), '-': () => CVS.zoomAt(0.8) }[k];
    if (act) { e.preventDefault(); act(); }
    return;
  }
  const tool = CVS.tool();
  if (tool?.key && tool.key(e)) { e.preventDefault(); return; }
  if (e.key === 'Escape' || e.key === 'Enter') { if (S.pick) { S.pick = null; CVS.status('Cancelled'); return; } S.sel.clear(); S.psel.clear(); return CVS.render(); }
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); CVS.deleteSelection(); return; }
  if (e.key.startsWith('Arrow') && S.sel.size) {
    e.preventDefault(); const st = e.shiftKey ? 10 : 1;
    CVS.runOp({ dx: e.key === 'ArrowLeft' ? -st : e.key === 'ArrowRight' ? st : 0, dy: e.key === 'ArrowUp' ? -st : e.key === 'ArrowDown' ? st : 0, rot: 0, sx: 1, sy: 1, fx: .5, fy: .5, copy: false });
    return;
  }
  if (e.altKey) return;
  // tool shortcuts + action shortcuts (CVS.registerShortcut); Shift+ combos are tried first
  const all = [...CVS.tools.map(t => ({ keys: t.shortcut, run: () => CVS.setTool(t.id) })), ...CVS.shortcuts];
  const shifted = a => [].concat(a.keys || []).some(s => s.startsWith('Shift+'));
  const hitK = all.sort((a, b) => shifted(b) - shifted(a)).find(a => matches(a.keys, e)); if (hitK) { e.preventDefault(); hitK.run(e); }
});
document.addEventListener('keyup', e => { if (e.code === 'Space') { S.spaceDown = false; svg.style.cursor = CVS.tool()?.cursor || 'default'; } });
window.addEventListener('resize', () => { CVS.applyView(); CVS.render(); });
// the canvas also changes size when the tool-options bar wraps or panels grow: keep the viewBox in step
if (window.ResizeObserver) { let rq = 0; new ResizeObserver(() => { cancelAnimationFrame(rq); rq = requestAnimationFrame(() => CVS.applyView()); }).observe(document.getElementById('canvas')); }

/* restore the autosaved document (file/autosave.js); the little demo heart only appears when nothing is saved */
CVS.demoDoc = () => {
  const o = CVS.makeObj(G.parseD('M500 640 C430 590 360 540 360 470 C360 420 400 390 440 390 C470 390 490 410 500 430 C510 410 530 390 560 390 C600 390 640 420 640 470 C640 540 570 590 500 640 Z'), 'Heart');
  // the path was drawn for a 1000×1000 board; scale it with the current artboard so it stays centred
  const sx = (S.ab.w || 1000) / 1000, sy = (S.ab.h || 1000) / 1000;
  if (sx !== 1 || sy !== 1) G.applyMat(o, G.S(sx, sy, 0, 0));
  S.objs.push(o);
};
const start = doc => {
  let restored = false;
  if (doc && CVS.applyDoc) { try { restored = CVS.applyDoc(doc, { boot: true }); } catch (err) { console.warn('Could not restore the saved drawing', err); S.objs = []; } }
  if (!restored) CVS.demoDoc();
  CVS.resetHistory(); CVS.setTool('select'); if (!restored || !doc.view) CVS.fit(); else { CVS.applyView(); CVS.render(); }
  CVS.restored = restored;
  CVS.ready = true;
  CVS.bootHooks.forEach(f => f());
};
(CVS.loadSaved ? CVS.loadSaved() : Promise.resolve(null)).then(start, err => { console.warn('Autosave unavailable', err); start(null); });
})();
