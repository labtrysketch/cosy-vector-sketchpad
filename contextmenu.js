/* Right-click context menu with its own registry.
   CVS.registerMenuItem({ id, label, icon, shortcut, section, order, when(ctx), enabled(ctx), checked(ctx), run(ctx) })
   Tools can also contribute items through their registry entry:  menu: [ {...same fields...} ]
   (shown while that tool is active; add `always: true` to show it with any tool).
   ctx = { p (doc point), e, hit {obj,pt,hd,h}, tool, obj, pointKey, segment, sel, psel } */
(() => {
'use strict';
const { S, G, $ } = CVS;
const items = [];
const SECTIONS = ['tools', 'tool', 'point', 'path', 'style', 'edit', 'align', 'arrange', 'group', 'view', 'file'];
CVS.menuItems = items;
CVS.registerMenuItem = it => { items.push(it); return it; };

const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl+';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const sz = s => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${s}</svg>`;
const I = {
  undo: sz('<path d="M9 7L4 12l5 5"/><path d="M4 12h10a6 6 0 010 12"/>'), redo: sz('<path d="M15 7l5 5-5 5"/><path d="M20 12H10a6 6 0 000 12"/>'),
  copy: sz('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 00-1-1H5a1 1 0 00-1 1v10a1 1 0 001 1h3"/>'),
  paste: sz('<rect x="5" y="5" width="14" height="16" rx="2"/><path d="M9 5V3h6v2"/>'), dup: sz('<rect x="4" y="4" width="11" height="11" rx="2"/><rect x="9" y="9" width="11" height="11" rx="2"/>'),
  del: sz('<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>'), again: sz('<path d="M20 12a8 8 0 11-3-6.2"/><path d="M20 4v5h-5"/>'),
  up: sz('<path d="M12 19V5M6 11l6-6 6 6"/>'), down: sz('<path d="M12 5v14M6 13l6 6 6-6"/>'),
  group: sz('<rect x="3" y="3" width="18" height="18" rx="3" stroke-dasharray="3 2"/><rect x="7" y="7" width="5" height="5"/><circle cx="15" cy="15" r="2.5"/>'),
  ungroup: sz('<rect x="4" y="4" width="6" height="6"/><circle cx="16" cy="16" r="3"/>'), all: sz('<rect x="4" y="4" width="16" height="16" rx="2" stroke-dasharray="3 2"/>'),
  fit: sz('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  ptAdd: sz('<path d="M12 5l5 7-5 7-5-7z"/><path d="M19 3v5M16.5 5.5h5"/>'), ptDel: sz('<path d="M12 5l5 7-5 7-5-7z"/><path d="M16.5 5.5h5"/>'),
  corner: sz('<path d="M5 19L12 5l7 14"/>'), smooth: sz('<path d="M4 17c3-12 13-12 16 0"/>'),
};
CVS.menuIcons = I;

/* ---------- built-in items ---------- */
const sel = c => c.sel > 0;
[
  { id: 'undo', section: 'edit', order: 1, label: 'Undo', icon: I.undo, shortcut: mod + 'Z', enabled: CVS.canUndo, run: CVS.undo },
  { id: 'redo', section: 'edit', order: 2, label: 'Redo', icon: I.redo, shortcut: mod + 'Shift+Z', enabled: CVS.canRedo, run: CVS.redo },
  { id: 'copy', section: 'edit', order: 3, label: 'Copy', icon: I.copy, shortcut: mod + 'C', enabled: sel, run: CVS.copy },
  { id: 'paste', section: 'edit', order: 4, label: 'Paste', icon: I.paste, shortcut: mod + 'V', enabled: () => !!S.clip?.length, run: () => CVS.paste(true) },
  { id: 'paste-in-place', section: 'edit', order: 5, label: 'Paste in place', icon: I.paste, shortcut: mod + 'F', enabled: () => !!S.clip?.length, run: () => CVS.paste(false) },
  { id: 'duplicate', section: 'edit', order: 6, label: 'Duplicate', icon: I.dup, enabled: sel, run: CVS.duplicate },
  { id: 'delete', section: 'edit', order: 7, label: 'Delete', icon: I.del, shortcut: 'Del', enabled: sel, run: CVS.deleteSelection, when: c => !(c.tool?.id === 'direct' && c.psel) },
  { id: 'transform-again', section: 'arrange', order: 1, label: 'Transform again', icon: I.again, shortcut: mod + 'D', enabled: c => sel(c) && !!S.lastOp, run: CVS.transformAgain },
  { id: 'bring-forward', section: 'arrange', order: 2, label: 'Bring forward', icon: I.up, shortcut: mod + ']', enabled: sel, run: () => CVS.reorder(1) },
  { id: 'send-backward', section: 'arrange', order: 3, label: 'Send backward', icon: I.down, shortcut: mod + '[', enabled: sel, run: () => CVS.reorder(-1) },
  { id: 'group', section: 'group', order: 1, label: 'Group', icon: I.group, shortcut: mod + 'G', enabled: c => c.sel > 1, run: CVS.group },
  { id: 'ungroup', section: 'group', order: 2, label: 'Ungroup', icon: I.ungroup, shortcut: mod + 'Shift+G', enabled: () => CVS.hasGroupInSelection(), run: CVS.ungroup },
  { id: 'select-all', section: 'view', order: 1, label: 'Select all', icon: I.all, shortcut: mod + 'A', enabled: () => CVS.editable().length > 0, run: CVS.selectAll },
  { id: 'fit', section: 'view', order: 2, label: 'Fit view', icon: I.fit, shortcut: mod + '0', run: CVS.fit },
].forEach(CVS.registerMenuItem);

/* ---------- building the context ---------- */
function buildCtx(e) {
  const p = CVS.toDoc(e), t = e.target;
  const hit = { obj: t.closest?.('[data-id]'), pt: t.closest?.('[data-pt]'), hd: t.closest?.('[data-hd]'), h: t.closest?.('[data-h]') };
  const tool = CVS.tool();
  let segment = null;
  if (!hit.pt) {
    // prefer segments of already-selected paths, then any visible path
    const near = list => { let best = null; for (const o of list) o.subs.forEach((s, si) => { const r = G.nearestOnSub(s, p.x, p.y); if (r && (!best || r.d2 < best.r.d2)) best = { o, si, r }; }); return best && Math.sqrt(best.r.d2) * S.view.z < 10 ? best : null; };
    segment = near(CVS.selObjs()) || near(CVS.editable());
  }
  // right-clicking something unselected selects it first
  if (hit.pt) {
    const k = hit.pt.dataset.pt, o = CVS.parseKey(k).o;
    if (!S.psel.has(k)) S.psel = new Set([k]);
    if (o) S.sel.add(o.id);
  } else if (hit.obj) {
    const o = CVS.byId(hit.obj.dataset.id);
    if (o && !S.sel.has(o.id)) { S.sel = new Set(CVS.groupIds(o)); S.psel.clear(); }
  }
  CVS.render();
  return { p, e, hit, tool, obj: hit.obj && CVS.byId(hit.obj.dataset.id), pointKey: hit.pt?.dataset.pt || null, segment, sel: S.sel.size, psel: S.psel.size };
}

/* ---------- menu UI ---------- */
let el = null, focusables = [], fi = -1, restoreFocus = null;
const isOpen = () => !!el;
CVS.isContextMenuOpen = isOpen;
function close() {
  if (!el) return; el.remove(); el = null; focusables = []; fi = -1;
  document.removeEventListener('pointerdown', outside, true);
  if (restoreFocus && restoreFocus.focus) restoreFocus.focus({ preventScroll: true });
}
CVS.closeContextMenu = close;
const outside = e => { if (el && !el.contains(e.target)) { if (e.target.closest?.('#canvas')) { e.stopPropagation(); e.preventDefault(); } close(); } };  // a click-away on the canvas only closes the menu
function setFocus(i) {
  if (!focusables.length) return;
  fi = (i + focusables.length) % focusables.length;
  focusables.forEach((f, j) => f.classList.toggle('kbd', j === fi));
  focusables[fi].focus({ preventScroll: true });
}
function open(ctx, x, y) {
  close();
  restoreFocus = document.activeElement;
  el = document.createElement('div'); el.className = 'ctxmenu'; el.setAttribute('role', 'menu'); el.id = 'ctxmenu';
  // tools strip: every registered tool, icon + shortcut, current one marked
  const tools = CVS.tools.map(t => `<button class="ctx-tool${t.id === S.tool ? ' current' : ''}" role="menuitemradio" aria-checked="${t.id === S.tool}" data-tool="${t.id}" title="${esc(t.name)}${t.shortcutLabel ? ' (' + esc(t.shortcutLabel) + ')' : ''}">${t.icon || esc(t.name[0])}<small>${esc(t.shortcutLabel || '')}</small></button>`).join('');
  let html = `<div class="ctx-head">Tools <span>${esc(ctx.tool?.name || '')}</span></div><div class="ctx-tools">${tools}</div>`;
  // items: global registry + the active tool's own items (+ any tool item marked always)
  const toolItems = CVS.tools.flatMap(t => (t.menu || []).filter(m => m.always || t.id === S.tool).map(m => Object.assign({ section: 'tool' }, m)));
  const all = [...items, ...toolItems].filter(m => !m.when || m.when(ctx));
  const bySec = {};
  all.forEach(m => (bySec[m.section || 'more'] = bySec[m.section || 'more'] || []).push(m));
  const secs = Object.keys(bySec).sort((a, b) => ((SECTIONS.indexOf(a) + 1) || 99) - ((SECTIONS.indexOf(b) + 1) || 99));
  const run = {};
  for (const sname of secs) {
    html += '<div class="ctx-sep" role="separator"></div>';
    for (const m of bySec[sname].sort((a, b) => (a.order || 99) - (b.order || 99))) {
      const on = !m.enabled || m.enabled(ctx), lab = typeof m.label === 'function' ? m.label(ctx) : m.label;
      run[m.id] = m;
      html += `<button class="ctx-item${on ? '' : ' disabled'}${m.checked && m.checked(ctx) ? ' checked' : ''}" role="menuitem" data-item="${esc(m.id)}"${on ? '' : ' aria-disabled="true" tabindex="-1"'}><span class="ic">${(typeof m.icon === 'function' ? m.icon(ctx) : m.icon) || ''}</span><span class="lb">${esc(lab)}</span><span class="sc">${esc(m.shortcut || '')}</span></button>`;
    }
  }
  el.innerHTML = html;
  document.body.appendChild(el);
  // keep it inside the viewport
  const r = { width: el.offsetWidth, height: el.offsetHeight }, vw = window.innerWidth, vh = window.innerHeight, pad = 6;  // offset* ignores the open animation's scale
  let left = x, top = y;
  if (left + r.width > vw - pad) left = Math.max(pad, x - r.width);
  if (top + r.height > vh - pad) top = Math.max(pad, vh - pad - r.height);
  el.style.left = left + 'px'; el.style.top = top + 'px';
  if (r.height > vh - 2 * pad) { el.style.maxHeight = (vh - 2 * pad) + 'px'; el.style.overflowY = 'auto'; }
  focusables = [...el.querySelectorAll('.ctx-tool, .ctx-item:not(.disabled)')];
  el.addEventListener('click', ev => {
    const tb = ev.target.closest('[data-tool]'), it = ev.target.closest('[data-item]');
    if (tb) { close(); CVS.setTool(tb.dataset.tool); return; }
    if (it && !it.classList.contains('disabled')) { const m = run[it.dataset.item]; close(); m.run(ctx); }
  });
  el.addEventListener('contextmenu', ev => ev.preventDefault());
  el.addEventListener('pointermove', ev => { const f = ev.target.closest('.ctx-tool, .ctx-item:not(.disabled)'); const i = focusables.indexOf(f); if (i >= 0 && i !== fi) setFocus(i); });
  setTimeout(() => document.addEventListener('pointerdown', outside, true), 0);
  const first = focusables.findIndex(f => f.classList.contains('ctx-item')); setFocus(first >= 0 ? first : 0);
  return el;
}
CVS.openContextMenu = open;

// keyboard: captured before the app's shortcuts while the menu is open
document.addEventListener('keydown', e => {
  if (!el) return;
  const k = e.key, cur = focusables[fi], inTools = cur?.classList.contains('ctx-tool');
  const stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
  if (k === 'Escape') { stop(); close(); }
  else if (k === 'ArrowDown') { stop(); if (inTools) { const n = focusables.findIndex(f => f.classList.contains('ctx-item')); setFocus(n >= 0 ? n : fi + 1); } else setFocus(fi + 1); }
  else if (k === 'ArrowUp') { stop(); const prev = focusables[(fi - 1 + focusables.length) % focusables.length]; if (!inTools && prev?.classList.contains('ctx-tool')) setFocus(focusables.findIndex(f => f.dataset.tool === S.tool)); else setFocus(fi - 1); }
  else if (k === 'ArrowRight' && inTools) { stop(); const n = fi + 1; if (focusables[n]?.classList.contains('ctx-tool')) setFocus(n); }
  else if (k === 'ArrowLeft' && inTools) { stop(); if (fi > 0) setFocus(fi - 1); }
  else if (k === 'Home') { stop(); setFocus(0); } else if (k === 'End') { stop(); setFocus(focusables.length - 1); }
  else if (k === 'Enter' || k === ' ') { stop(); cur?.click(); }
  else if (k === 'Tab') { stop(); setFocus(fi + (e.shiftKey ? -1 : 1)); }
  else stop();   // swallow tool shortcuts while the menu is up
}, true);
['resize', 'blur'].forEach(ev => window.addEventListener(ev, close));
document.addEventListener('wheel', e => { if (el && !el.contains(e.target)) close(); }, { capture: true, passive: true });

// hook the canvas (exists before this file loads)
const svg = $('canvas');
svg.addEventListener('contextmenu', e => {
  e.preventDefault();
  if (S.drag) return;                       // ignore mid-drag
  open(buildCtx(e), e.clientX, e.clientY);
});
})();
