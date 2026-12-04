/* Batch PNG export — File ▾ Batch export PNGs… 
   Pick several SVG files (or a whole folder) and get one zip of crisp PNGs at 300 DPI.
   Each SVG is drawn at the exact output size (vector → pixels, no upscaling). Two sizing modes:
     • Fit on a page: every PNG is the same page size (e.g. 8 × 10 in = 2400 × 3000 px), drawing centred inside margins.
     • Natural shape: each PNG keeps its own shape, longest side set in pixels.
   Reuses CVS.rasterizeSVG, CVS.pngWithDPI, CVS.pngInfo (file/export-png.js) and CVS.makeZip (file/export-pieces.js). */
(() => {
'use strict';
const { $ } = CVS;
const LS = 'cvs.batchPng.v1', MAXPX = 8000, DPI = 300;
const PAGES = [['8x10', '8 × 10 in (KDP, default)', 8, 10], ['8.5x11', '8.5 × 11 in', 8.5, 11], ['6x9', '6 × 9 in', 6, 9], ['8.5x8.5', '8.5 × 8.5 in (square)', 8.5, 8.5], ['5x8', '5 × 8 in', 5, 8], ['custom', 'Custom…', 8, 10]];
const loadPrefs = () => { const d = { mode: 'page', page: '8x10', cw: 8, ch: 10, margin: 0.5, long: 3000, bg: 'white' }; try { return { ...d, ...JSON.parse(localStorage.getItem(LS) || '{}') }; } catch (e) { return d; } };
const savePrefs = p => { try { localStorage.setItem(LS, JSON.stringify(p)); } catch (e) {} };
const stem = n => n.replace(/\.[a-z0-9]+$/i, '');
const natural = (a, b) => stem(a).localeCompare(stem(b), undefined, { numeric: true, sensitivity: 'base' }) || a.localeCompare(b);
const safe = s => (String(s).replace(/[^\w.\-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'drawing');

/* the drawing's own box: viewBox, else width/height */
const readBox = root => {
  const vb = (root.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
  if (vb.length === 4 && vb.every(isFinite) && vb[2] > 0 && vb[3] > 0) return { x: vb[0], y: vb[1], w: vb[2], h: vb[3] };
  const w = parseFloat(root.getAttribute('width')), h = parseFloat(root.getAttribute('height'));
  return w > 0 && h > 0 ? { x: 0, y: 0, w, h } : null;
};
/* -> { svg (text for rasterizeSVG), width, height } */
CVS.batchPlan = (text, opt) => {
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml'), root = doc.documentElement;
  if (!root || root.nodeName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) throw new Error('not a readable SVG');
  root.querySelectorAll('script,foreignObject').forEach(n => n.remove());
  const b = readBox(root); if (!b) throw new Error('the SVG has no size (no viewBox or width/height)');
  let W, H, vb;
  if (opt.mode === 'natural') {
    const k = Math.min(MAXPX, Math.max(16, +opt.long || 3000)) / Math.max(b.w, b.h);
    W = Math.max(1, Math.round(b.w * k)); H = Math.max(1, Math.round(b.h * k)); vb = [b.x, b.y, b.w, b.h];
  } else {
    W = Math.round(opt.pageW * DPI); H = Math.round(opt.pageH * DPI);
    if (W > MAXPX || H > MAXPX) throw new Error('that page would be larger than ' + MAXPX + ' px');
    const m = Math.max(0, +opt.margin || 0) * DPI, s = Math.min((W - 2 * m) / b.w, (H - 2 * m) / b.h);   // pixels per drawing unit
    const vw = W / s, vh = H / s; vb = [b.x + b.w / 2 - vw / 2, b.y + b.h / 2 - vh / 2, vw, vh];
  }
  root.setAttribute('viewBox', vb.join(' ')); root.removeAttribute('width'); root.removeAttribute('height');
  root.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  return { svg: new XMLSerializer().serializeToString(root), width: W, height: H };
};

/* files: [{name, text}]; opt: {mode, pageW, pageH, margin, long, bg, dpi}; onProgress(i, n, name)
   -> { blob (zip), files:[{name,width,height}], failed:[{name,error}] } */
CVS.batchExportPNG = async (files, opt, onProgress) => {
  const list = [...files].sort((a, b) => natural(a.name, b.name)), out = [], done = [], failed = [], used = new Set();
  for (let i = 0; i < list.length; i++) {
    const f = list[i]; if (onProgress) onProgress(i + 1, list.length, f.name);
    try {
      const plan = CVS.batchPlan(f.text, opt);
      const raw = await CVS.rasterizeSVG(plan.svg, { width: plan.width, height: plan.height, background: opt.bg === 'transparent' ? 'transparent' : 'white' });
      const bytes = CVS.pngWithDPI(new Uint8Array(await raw.blob.arrayBuffer()), opt.dpi === false ? 0 : DPI);
      let name = safe(stem(f.name)) + '.png'; for (let n = 2; used.has(name); n++) name = safe(stem(f.name)) + '-' + n + '.png';
      used.add(name); out.push({ name, data: bytes }); done.push({ name, width: raw.width, height: raw.height });
    } catch (e) { failed.push({ name: f.name, error: e.message || String(e) }); }
    await new Promise(r => setTimeout(r, 0));
  }
  if (!out.length) throw new Error(failed.length ? 'None of the files could be exported: ' + failed[0].error : 'No files to export');
  return { blob: CVS.makeZip(out), files: done, failed };
};

/* ---------- dialog ---------- */
let pop = null, scrim = null, picked = [];
const close = () => { pop?.remove(); scrim?.remove(); pop = scrim = null; };
const readFiles = async fl => {
  const svgs = [...fl].filter(f => /\.svg$/i.test(f.name) || f.type === 'image/svg+xml'), out = [];
  for (const f of svgs) out.push({ name: f.name, text: await f.text() });
  return { out, skipped: fl.length - svgs.length };
};
const openDialog = () => {
  close(); picked = []; const p = loadPrefs();
  scrim = document.createElement('div'); scrim.id = 'batchPngScrim';
  pop = document.createElement('div'); pop.className = 'simplify-pop'; pop.id = 'batchPngPop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Batch export PNGs');
  pop.innerHTML = `<div class="sp-title">Batch export PNGs</div>
    <p class="sub" style="margin:0 0 8px">Pick several SVG files (or a folder). You get one zip of sharp PNGs at 300 DPI, named after each SVG.</p>
    <div class="bp-pick"><label class="btn">Choose SVG files…<input type="file" id="bpFiles" accept=".svg,image/svg+xml" multiple hidden></label>
      <label class="btn">Choose a folder…<input type="file" id="bpFolder" webkitdirectory directory multiple hidden></label></div>
    <div class="sp-stats" id="bpList">No files chosen yet.</div>
    <label class="sp-row">Size <select id="bpMode"><option value="page">Fit on a page (same size for all)</option><option value="natural">Keep each drawing’s shape</option></select></label>
    <label class="sp-row" id="bpPageRow">Page <select id="bpPage">${PAGES.map(x => `<option value="${x[0]}">${x[1]}</option>`).join('')}</select></label>
    <label class="sp-row" id="bpCustomRow" hidden>Custom <span><input type="number" id="bpCw" min="1" max="26" step="0.01" style="width:64px"> × <input type="number" id="bpCh" min="1" max="26" step="0.01" style="width:64px"> in</span></label>
    <label class="sp-row" id="bpMarginRow">Margin <span><input type="number" id="bpMargin" min="0" max="3" step="0.05" style="width:72px"> in</span></label>
    <label class="sp-row" id="bpLongRow" hidden>Longest side <span><input type="number" id="bpLong" min="16" max="${MAXPX}" step="50" style="width:88px"> px</span></label>
    <label class="sp-row">Background <select id="bpBg"><option value="white">White</option><option value="transparent">Transparent</option></select></label>
    <div class="sp-stats" id="bpStats"></div>
    <div class="sp-btns"><button type="button" id="bpCancel">Cancel</button><button type="button" class="primary" id="bpGo" disabled>Export zip</button></div>`;
  const st = document.getElementById('batchPngStyle') || document.createElement('style'); st.id = 'batchPngStyle';
  st.textContent = `#batchPngScrim{position:fixed;inset:0;background:rgba(80,50,40,.18);z-index:1190}
#batchPngPop{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:1200;width:380px;max-height:90vh;overflow:auto}
#batchPngPop [hidden]{display:none!important}
#batchPngPop .bp-pick{display:flex;gap:8px;margin:4px 0 8px}
#batchPngPop #bpList{max-height:120px;overflow:auto;margin-bottom:8px;font-size:12px}
#batchPngPop .sp-row select{flex:1;min-width:0;max-width:230px}`;
  document.head.appendChild(st); document.body.append(scrim, pop);
  const g = id => pop.querySelector('#' + id);
  g('bpMode').value = p.mode === 'natural' ? 'natural' : 'page'; g('bpPage').value = PAGES.some(x => x[0] === p.page) ? p.page : '8x10';
  g('bpCw').value = p.cw; g('bpCh').value = p.ch; g('bpMargin').value = p.margin; g('bpLong').value = p.long; g('bpBg').value = p.bg === 'transparent' ? 'transparent' : 'white';
  const cur = () => {
    const pg = PAGES.find(x => x[0] === g('bpPage').value), cust = g('bpPage').value === 'custom';
    return { mode: g('bpMode').value, page: g('bpPage').value, cw: +g('bpCw').value || 8, ch: +g('bpCh').value || 10, pageW: cust ? +g('bpCw').value || 8 : pg[2], pageH: cust ? +g('bpCh').value || 10 : pg[3], margin: +g('bpMargin').value, long: +g('bpLong').value || 3000, bg: g('bpBg').value };
  };
  const paint = () => {
    const c = cur(), page = c.mode === 'page';
    g('bpPageRow').hidden = !page; g('bpMarginRow').hidden = !page; g('bpCustomRow').hidden = !(page && c.page === 'custom'); g('bpLongRow').hidden = page;
    g('bpStats').innerHTML = page ? `Each PNG: <strong>${Math.round(c.pageW * DPI)} × ${Math.round(c.pageH * DPI)} px</strong> = ${c.pageW} × ${c.pageH} in at 300 DPI` : `Each PNG: longest side <strong>${c.long} px</strong> (${(c.long / DPI).toFixed(1)} in at 300 DPI)`;
    g('bpGo').disabled = !picked.length;
  };
  const setFiles = async fl => {
    const { out, skipped } = await readFiles(fl); picked = out.sort((a, b) => natural(a.name, b.name));
    g('bpList').innerHTML = picked.length ? `<strong>${picked.length} SVG${picked.length === 1 ? '' : 's'}</strong>${skipped ? ` <span>(${skipped} other file${skipped === 1 ? '' : 's'} skipped)</span>` : ''}<br>` + picked.map(f => f.name.replace(/[<>&]/g, '')).join('<br>') : 'No SVG files found in that choice.';
    paint();
  };
  g('bpFiles').onchange = e => { const f = [...e.target.files]; e.target.value = ''; setFiles(f); };
  g('bpFolder').onchange = e => { const f = [...e.target.files]; e.target.value = ''; setFiles(f); };
  pop.addEventListener('input', paint); pop.addEventListener('change', paint); paint();
  g('bpCancel').onclick = close; scrim.onclick = close;
  pop.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); close(); } });
  g('bpGo').onclick = async () => {
    const c = cur(); savePrefs(c); const btn = g('bpGo'); btn.disabled = true;
    try {
      const r = await CVS.batchExportPNG(picked, c, (i, n, name) => { btn.textContent = `Exporting ${i} of ${n}…`; });
      const a = document.createElement('a'); a.href = URL.createObjectURL(r.blob); a.download = 'png-300dpi-' + r.files.length + 'files.zip'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      CVS.toast(`Saved ${r.files.length} PNG${r.files.length === 1 ? '' : 's'} in a zip 💾` + (r.failed.length ? ` (${r.failed.length} skipped)` : ''));
      CVS.status(r.failed.length ? 'Could not export: ' + r.failed.map(f => f.name + ' (' + f.error + ')').join('; ') : `Exported ${r.files.length} PNGs at 300 DPI`);
      close();
    } catch (err) { btn.disabled = false; btn.textContent = 'Export zip'; CVS.toast('Could not export: ' + (err.message || err)); }
  };
};
CVS.openBatchExportPng = openDialog;
CVS.registerFileMenuItem({ id: 'file-batch-png', label: 'Batch export PNGs…', key: '', run: openDialog }, 'file-export-png');
})();
