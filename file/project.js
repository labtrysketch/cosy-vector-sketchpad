/* File menu: New (Ctrl/Cmd+Alt+N), Open… (Ctrl/Cmd+O), Save (Ctrl/Cmd+S), Save as… (Shift+Ctrl/Cmd+S),
   Import SVG…, Export SVG, Export PNG…. Project files are JSON (.cvs.json) holding the whole document plus any loaded fonts
   the text uses. Uses the File System Access API where the browser has it (Chrome / Edge desktop: Save writes
   back to the same file); everywhere else (iPad Safari, Firefox) Save downloads the file and Open uses a file
   picker. Also on the right-click menu (empty canvas) and in the top bar. */
(() => {
'use strict';
const { S, $ } = CVS;
const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
const K = (k, shift, alt) => isMac ? `${alt ? '⌥' : ''}${shift ? '⇧' : ''}⌘${k}` : `Ctrl+${alt ? 'Alt+' : ''}${shift ? 'Shift+' : ''}${k}`;
const fsa = () => typeof window.showSaveFilePicker === 'function' && typeof window.showOpenFilePicker === 'function' && window.self === window.top;
let handle = null;                       // the file Save writes back to (File System Access API only)
S.docName = 'cosy-vector-sketch';
const baseName = n => n.replace(/\.cvs\.json$|\.json$|\.svg$/i, '') || 'cosy-vector-sketch';

CVS.projectJSON = () => JSON.stringify(CVS.docData({ fonts: true }));
const download = (name, text, type) => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
};
CVS.saveProject = async (as = false) => {
  CVS.finishText?.();
  const text = CVS.projectJSON(), name = S.docName + '.cvs.json';
  if (fsa()) {
    try {
      if (!handle || as) handle = await window.showSaveFilePicker({ suggestedName: name, types: [{ description: 'Cosy Sketchpad project', accept: { 'application/json': ['.json'] } }] });
      const w = await handle.createWritable(); await w.write(text); await w.close();
      S.docName = baseName(handle.name); CVS.toast(`Saved ${handle.name} 💾`); CVS.status('Saved ' + handle.name); return true;
    } catch (e) { if (e.name === 'AbortError') return false; handle = null; /* not allowed here: download instead */ }
  }
  download(name, text, 'application/json'); CVS.toast(`Saved ${name} 💾`); CVS.status('Downloaded ' + name);
  return true;
};
/* open a project (.cvs.json / .json) or an SVG; text = file contents */
CVS.openText = async (text, name = '') => {
  const t = text.trimStart();
  if (t.startsWith('{')) {
    let d; try { d = JSON.parse(t); } catch (e) { throw new Error('this file is not a Sketchpad project'); }
    if (!CVS.isDoc(d)) throw new Error('this file is not a Sketchpad project');
    CVS.applyDoc(d); CVS.commit();        // one undo step, so opening by mistake can be undone
    if (name) S.docName = baseName(name);
    CVS.toast(`Opened ${name || 'project'} ✨`); return 'project';
  }
  if (/<svg[\s>]/i.test(t)) { const n = await CVS.importSVG(t); CVS.toast(`Imported ${n} object${n === 1 ? '' : 's'} from ${name || 'SVG'} ✨`); return 'svg'; }
  throw new Error('open a .cvs.json project or an .svg file');
};
const fileInput = () => {
  let i = $('openFile');
  if (!i) { i = document.createElement('input'); i.type = 'file'; i.id = 'openFile'; i.hidden = true; i.accept = '.json,.cvs.json,application/json,.svg,image/svg+xml'; document.body.appendChild(i);
    i.addEventListener('change', async () => { const f = i.files[0]; i.value = ''; if (f) await openFile(f, null); }); }
  return i;
};
const openFile = async (f, h) => {
  try { const kind = await CVS.openText(await f.text(), f.name); handle = kind === 'project' ? h : null; }
  catch (e) { CVS.toast('Could not open: ' + e.message); }
};
CVS.openProject = async () => {
  CVS.finishText?.();
  if (fsa()) {
    try {
      const [h] = await window.showOpenFilePicker({ types: [{ description: 'Sketchpad project or SVG', accept: { 'application/json': ['.json'], 'image/svg+xml': ['.svg'] } }] });
      return openFile(await h.getFile(), h);
    } catch (e) { if (e.name === 'AbortError') return; }
  }
  fileInput().click();
};
CVS.newDocument = (ask = true) => {
  if (ask && S.objs.length && !confirm('Start a new document?\n\nThis clears the canvas. (You can still Undo, and Save first if you want a copy.)')) return false;
  CVS.finishText?.();
  S.objs = []; S.sel.clear(); S.psel.clear(); S.lastOp = null; if (S.guides) S.guides.length = 0;
  if (S.layers) { S.layers = [{ id: 'L1', name: 'Layer 1', hidden: false, locked: false, open: true }]; S.activeLayer = 'L1'; }
  handle = null; S.docName = 'cosy-vector-sketch';
  CVS.setArtboard(CVS.DEFAULT_AB.w, CVS.DEFAULT_AB.h);
  CVS.commit(); CVS.fit(); CVS.toast('New document ✨'); return true;
};
CVS.exportSVGFile = () => { CVS.finishText?.(); download(S.docName + '.svg', CVS.exportSVG(), 'image/svg+xml'); CVS.toast('SVG exported 💾'); };

/* keyboard (capture: works even while a panel field has focus) */
document.addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey)) return;
  const k = e.code;
  if (k === 'KeyS' && !e.altKey) { e.preventDefault(); e.stopImmediatePropagation(); CVS.saveProject(e.shiftKey); }
  else if (k === 'KeyO' && !e.shiftKey && !e.altKey) { e.preventDefault(); e.stopImmediatePropagation(); CVS.openProject(); }
  else if (k === 'KeyN' && e.altKey) { e.preventDefault(); e.stopImmediatePropagation(); CVS.newDocument(); }
}, true);

/* top bar: File menu */
const ITEMS = [
  { id: 'file-new', label: 'New document…', key: K('N', false, true), run: () => CVS.newDocument() },
  { id: 'file-open', label: 'Open…', key: K('O'), run: () => CVS.openProject() },
  { id: 'file-save', label: 'Save', key: K('S'), run: () => CVS.saveProject(false) },
  { id: 'file-save-as', label: 'Save as…', key: K('S', true), run: () => CVS.saveProject(true) },
  { id: 'file-import', label: 'Import SVG…', key: '', run: () => $('importSvg').click() },
  { id: 'file-export', label: 'Export SVG', key: '', run: () => CVS.exportSVGFile() },
  { id: 'file-export-sel', label: 'Export selection…', key: '', run: () => CVS.exportSelection() },
  { id: 'file-export-objects', label: 'Export each object…', key: '', run: () => CVS.exportEachObject() },
  { id: 'file-export-layers', label: 'Export each layer…', key: '', run: () => CVS.exportEachLayer() },
];
CVS.fileMenuItems = ITEMS;
CVS.registerFileMenuItem = (it, afterId) => {
  const i = afterId ? ITEMS.findIndex(x => x.id === afterId) : -1;
  ITEMS.splice(i >= 0 ? i + 1 : ITEMS.length, 0, it);
  const list = $('fileMenu');
  if (list) {
    const html = `<button role="menuitem" data-file="${it.id}"><span>${it.label}</span><kbd>${it.key || ''}</kbd></button>`;
    const after = afterId && list.querySelector(`[data-file="${afterId}"]`);
    if (after) after.insertAdjacentHTML('afterend', html); else list.insertAdjacentHTML('beforeend', html);
  }
  return it;
};
CVS.onBoot(() => {
  const wrap = document.createElement('div'); wrap.className = 'filemenu';
  wrap.innerHTML = `<button id="fileBtn" aria-haspopup="true" aria-expanded="false" title="New, open, save">📁 File ▾</button>
    <div class="filemenu-list" id="fileMenu" role="menu" hidden>${ITEMS.map(i => `<button role="menuitem" data-file="${i.id}"><span>${i.label}</span><kbd>${i.key}</kbd></button>`).join('')}</div>`;
  $('undoBtn').before(wrap);
  const btn = $('fileBtn'), list = $('fileMenu');
  const close = () => { list.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
  btn.onclick = e => { e.stopPropagation(); list.hidden = !list.hidden; btn.setAttribute('aria-expanded', String(!list.hidden)); };
  list.onclick = e => { const b = e.target.closest('[data-file]'); if (!b) return; close(); ITEMS.find(i => i.id === b.dataset.file).run(); };
  document.addEventListener('pointerdown', e => { if (!wrap.contains(e.target)) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  $('exportSvg').onclick = CVS.exportSVGFile;
});

/* right-click (on empty canvas) */
const ic = s => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${s}</svg>`;
const empty = c => !c.obj && !c.sel;   // empty canvas with nothing selected (keeps object menus short)
[
  { id: 'file-save', order: 1, label: 'Save project', shortcut: K('S'), icon: ic('<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>'), run: () => CVS.saveProject(false) },
  { id: 'file-open', order: 2, label: 'Open…', shortcut: K('O'), icon: ic('<path d="M3 7h6l2 2h10v10H3z"/>'), run: () => CVS.openProject() },
  { id: 'file-import', order: 3, label: 'Import SVG…', icon: ic('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'), run: () => $('importSvg').click() },
  { id: 'file-export', order: 4, label: 'Export SVG', icon: ic('<path d="M12 15V4M7 9l5-5 5 5M5 20h14"/>'), run: () => CVS.exportSVGFile() },
  { id: 'file-new', order: 5, label: 'New document…', shortcut: K('N', false, true), icon: ic('<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>'), run: () => CVS.newDocument() },
].forEach(it => CVS.registerMenuItem({ ...it, section: 'file', when: empty }));
})();
