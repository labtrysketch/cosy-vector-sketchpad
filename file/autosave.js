/* Autosave: the whole document (objects + layers, artboard, guides, fill/stroke + text style, view and any
   loaded fonts) is kept in IndexedDB — with localStorage as the fallback — after every change (debounced)
   and when the page closes. boot.js restores it instead of the demo heart; the heart only shows when nothing
   is saved. A small indicator in the top bar says "Saved", "Saving…" or "Not saved".
   CVS.docData() / CVS.applyDoc(doc) are also what project files (file/project.js) use. */
(() => {
'use strict';
const { S, $ } = CVS;
const DB = 'cosy-vector-sketchpad', STORE = 'kv', LS_KEY = 'cvs.doc.v1', VERSION = 1;
const DEBOUNCE = 400, MAX_WAIT = 3000;

/* ---------- document <-> data ---------- */
CVS.docData = ({ fonts = false } = {}) => {
  const d = { app: 'cosy-vector-sketchpad', version: VERSION, savedAt: Date.now(), ab: { ...S.ab }, objs: S.objs,
    layers: S.layers, activeLayer: S.activeLayer, guides: S.guides || [], style: { ...S.style }, fsActive: S.fsActive || 'fill', textStyle: S.textStyle ? { ...S.textStyle } : null,
    view: { ...S.view } };
  if (fonts) d.fonts = usedCustomFonts();
  return d;
};
const usedCustomFonts = () => { const used = new Set(S.objs.filter(o => o.text != null).map(o => o.font)); return (CVS.customFonts?.() || []).filter(f => used.has(f.name)); };
CVS.isDoc = d => d && typeof d === 'object' && Array.isArray(d.objs);
const okObj = o => o && typeof o.id === 'string' && Array.isArray(o.subs) && o.subs.every(s => s && Array.isArray(s.nodes) && s.nodes.every(n => n && isFinite(n.x) && isFinite(n.y)));
/* replace the current document with d (returns true when it was applied) */
CVS.applyDoc = (d, { boot = false } = {}) => {
  if (!CVS.isDoc(d)) return false;
  CVS.finishText?.();
  (d.fonts || []).forEach(f => { try { CVS.addFontData(f.name, f.fmt, f.b64); } catch (e) { console.warn('Font not restored: ' + f.name); } });
  S.objs = JSON.parse(JSON.stringify(d.objs)).filter(okObj);
  S.objs.forEach(o => { o.name = o.name || 'Path'; o.opacity = o.opacity ?? 1; o.sw = o.sw ?? 0; o.group = o.group || null; });
  CVS.bumpIds(S.objs);
  // layers (older saves have none: everything goes on one "Layer 1")
  if (Array.isArray(d.layers) && d.layers.length) { S.layers = JSON.parse(JSON.stringify(d.layers)).filter(l => l && l.id).map(l => ({ id: String(l.id), name: String(l.name || 'Layer'), hidden: !!l.hidden, locked: !!l.locked, open: l.open !== false })); S.activeLayer = d.activeLayer; }
  else if (S.layers) { S.layers = S.layers.slice(0, 1); S.layers[0].hidden = S.layers[0].locked = false; S.objs.forEach(o => o.layer = S.layers[0].id); S.activeLayer = S.layers[0].id; }
  CVS.normalizeLayers?.();
  S.sel.clear(); S.psel.clear(); S.lastOp = null;
  if (d.ab && d.ab.w > 0 && d.ab.h > 0) { S.ab = { w: +d.ab.w, h: +d.ab.h }; $('abW').value = S.ab.w; $('abH').value = S.ab.h; CVS.syncAbPreset(); }
  if (S.guides) { S.guides.length = 0; (d.guides || []).forEach(g => (g.axis === 'x' || g.axis === 'y') && isFinite(g.v) && S.guides.push({ axis: g.axis, v: +g.v })); }
  if (d.style) Object.assign(S.style, d.style);
  if (d.fsActive) S.fsActive = d.fsActive;
  if (d.textStyle && S.textStyle) Object.assign(S.textStyle, d.textStyle);
  if (d.view && [d.view.x, d.view.y, d.view.z].every(isFinite) && d.view.z > 0) Object.assign(S.view, d.view);
  $('strokeWidth').value = S.style.sw; $('opacity').value = Math.round(S.style.opacity * 100);
  // fonts used by text need to be loaded to edit it (drawing works without them: text is stored as outlines too)
  [...new Set(S.objs.filter(o => o.text != null).map(o => o.font))].forEach(n => CVS.loadFont?.(n).catch(() => {}));
  if (!boot) { CVS.applyView(); CVS.render(); }
  return true;
};

/* ---------- storage: IndexedDB first, localStorage fallback ---------- */
let dbp = null;
const openDB = () => dbp || (dbp = new Promise((res, rej) => {
  if (!window.indexedDB) return rej(new Error('no IndexedDB'));
  let r; try { r = indexedDB.open(DB, 1); } catch (e) { return rej(e); }
  r.onupgradeneeded = () => r.result.createObjectStore(STORE);
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error || new Error('IndexedDB blocked'));
  r.onblocked = () => rej(new Error('IndexedDB blocked'));
  setTimeout(() => rej(new Error('IndexedDB timed out')), 2500);
}));
const idb = (mode, fn) => openDB().then(db => new Promise((res, rej) => {
  const tx = db.transaction(STORE, mode), st = tx.objectStore(STORE), out = fn(st);
  tx.oncomplete = () => res(out && out.result); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error || new Error('aborted'));
}));
const lsGet = () => { try { const t = localStorage.getItem(LS_KEY); return t ? JSON.parse(t) : null; } catch (e) { return null; } };
const lsSet = d => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); return true; } catch (e) { return false; } };

CVS.loadSaved = async () => {
  let a = null, fonts = null;
  try { [a, fonts] = await idb('readonly', st => { const r1 = st.get('doc'), r2 = st.get('fonts'); return { get result() { return [r1.result, r2.result]; } }; }); } catch (e) { a = null; }
  const b = lsGet();
  let d = [a, b].filter(CVS.isDoc).sort((x, y) => (y.savedAt || 0) - (x.savedAt || 0))[0] || null;
  if (d && fonts && !d.fonts) d = { ...d, fonts: Object.values(fonts) };
  if (d) { lastJSON = JSON.stringify(strip(d)); state('saved', d.savedAt); }
  return d;
};

/* ---------- autosave loop ---------- */
let idbOK = false, timer = null, firstDirty = 0, lastJSON = null, saving = false, again = false, failed = false, fontKeys = '';
const strip = d => ({ ab: d.ab, objs: d.objs, layers: d.layers, activeLayer: d.activeLayer, guides: d.guides, style: d.style, fsActive: d.fsActive, textStyle: d.textStyle, view: d.view });
const state = (s, t) => {
  failed = s === 'failed';
  const el = $('saveState'); if (!el) return;
  el.dataset.state = s;
  el.textContent = s === 'saved' ? '✓ Saved' : s === 'saving' ? 'Saving…' : s === 'failed' ? '⚠ Not saved' : '';
  el.title = s === 'saved' ? `Autosaved in this browser${t ? ' at ' + new Date(t).toLocaleTimeString() : ''} — it comes back when you reload. Ctrl/Cmd+S saves a project file.`
    : s === 'failed' ? 'This browser would not let the drawing be stored (private mode or storage full?). Use Save (Ctrl/Cmd+S) to keep a project file.' : 'Saving…';
};
CVS.saveState = () => $('saveState')?.dataset.state || '';
CVS.saveNow = async () => {
  clearTimeout(timer); timer = null; firstDirty = 0;
  if (!CVS.ready) return;
  if (saving) { again = true; return; }
  const d = CVS.docData(), json = JSON.stringify(strip(d));
  if (json === lastJSON && !failed) return state('saved', d.savedAt);
  saving = true; state('saving');
  let ok = false;
  try {
    const fonts = CVS.customFonts?.() || [], fk = fonts.map(f => f.name).join('|');
    await idb('readwrite', st => { st.put(d, 'doc'); if (fk !== fontKeys) st.put(Object.fromEntries(fonts.map(f => [f.name, f])), 'fonts'); });
    fontKeys = fk; ok = idbOK = true;
  } catch (e) { idbOK = false; /* fall through to localStorage */ }
  // without IndexedDB the localStorage copy also carries the fonts the text uses (if they fit)
  if ((!idbOK && lsSet({ ...d, fonts: usedCustomFonts() })) || lsSet(d)) ok = true;           // the small JSON copy is also the beforeunload / no-IndexedDB fallback
  else { try { localStorage.removeItem(LS_KEY); } catch (e) {} }   // a stale copy must not win over IndexedDB
  saving = false;
  if (ok) { lastJSON = json; state('saved', d.savedAt); } else state('failed');
  if (again) { again = false; CVS.saveNow(); }
};
CVS.scheduleSave = () => {
  if (!CVS.ready) return;
  const now = Date.now(); if (!firstDirty) firstDirty = now;
  clearTimeout(timer);
  timer = setTimeout(CVS.saveNow, now - firstDirty > MAX_WAIT ? 0 : DEBOUNCE);
};
CVS.clearSaved = async () => { try { await idb('readwrite', st => { st.delete('doc'); st.delete('fonts'); }); } catch (e) {} try { localStorage.removeItem(LS_KEY); } catch (e) {} lastJSON = null; fontKeys = ''; };
// every change re-renders, so watching render catches edits, guides, styles and view changes alike
const render = CVS.render; CVS.render = (...a) => { const r = render(...a); CVS.scheduleSave(); return r; };
const applyView = CVS.applyView; CVS.applyView = (...a) => { const r = applyView(...a); CVS.scheduleSave(); return r; };

/* closing / reloading: write synchronously, and only warn when the drawing could not be stored */
window.addEventListener('beforeunload', e => {
  if (!CVS.ready) return;
  const d = CVS.docData(), json = JSON.stringify(strip(d));
  if (json === lastJSON && !failed) return;
  const fonts = CVS.customFonts?.() || [], fk = fonts.map(f => f.name).join('|');
  idb('readwrite', st => { st.put(d, 'doc'); if (fk !== fontKeys) st.put(Object.fromEntries(fonts.map(f => [f.name, f])), 'fonts'); }).catch(() => {});
  const ls = lsSet(idbOK ? d : { ...d, fonts: usedCustomFonts() }) || lsSet(d);
  if (ls) { lastJSON = json; return; }
  if (failed || !window.indexedDB) { e.preventDefault(); e.returnValue = ''; return ''; }
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') CVS.saveNow(); });
window.addEventListener('pagehide', () => CVS.saveNow());

CVS.onBoot(() => {
  const el = document.createElement('span'); el.id = 'saveState'; el.className = 'save-state'; el.setAttribute('aria-live', 'polite');
  const bar = document.querySelector('.appbar .grow'); bar.after(el);
  if (lastJSON) state('saved'); else CVS.scheduleSave();
});
})();
