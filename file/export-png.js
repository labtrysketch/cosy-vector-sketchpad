/* High-quality PNG export — File ▾ Export PNG… (Ctrl/Cmd+E).
   Renders the artboard (or the selection, tight bounds + padding) as a crisp bitmap by
   drawing the SVG at the target pixel size, not by upscaling a screenshot. Options: 1× / 2× / 4×
   or a custom width (up to 8000 px), transparent or white background, and an optional 300 DPI
   pHYs chunk so the file prints at the right size for Etsy and KDP. */
(() => {
'use strict';
const { S, G, $ } = CVS;
const MAX = 8000, LS = 'cvs.exportPng.v1';
const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
const KEY = isMac ? '⌘E' : 'Ctrl+E';

const loadPrefs = () => {
  try { return { scale: '2', width: 2000, bg: 'transparent', dpi: true, pad: 16, ...JSON.parse(localStorage.getItem(LS) || '{}') }; }
  catch (e) { return { scale: '2', width: 2000, bg: 'transparent', dpi: true, pad: 16 }; }
};
const savePrefs = p => { try { localStorage.setItem(LS, JSON.stringify(p)); } catch (e) {} };

const strokePad = objs => Math.max(8, ...objs.map(o => (isFinite(o.sw) ? o.sw : 0) / 2 + 2));
const visible = () => S.objs.filter(o => !CVS.hid(o));
const sourceBox = (scope, pad) => {
  if (scope === 'selection') {
    const list = CVS.selObjs().filter(o => !CVS.hid(o));
    if (!list.length) return null;
    const b = G.bbox(list); if (!b) return null;
    const p = pad != null ? Math.max(0, pad) : strokePad(list);
    return { x: b.x - p, y: b.y - p, w: Math.max(1, b.w + 2 * p), h: Math.max(1, b.h + 2 * p), objs: list, pad: p };
  }
  return { x: 0, y: 0, w: S.ab.w, h: S.ab.h, objs: visible(), pad: 0 };
};
const outSize = (box, { scale, width }) => {
  const srcW = box.w, srcH = box.h;
  let outW, outH;
  if (scale === 'custom') {
    outW = Math.max(1, Math.min(MAX, Math.round(+width || srcW)));
    outH = Math.max(1, Math.round(outW * srcH / srcW));
    if (outH > MAX) { outH = MAX; outW = Math.max(1, Math.round(outH * srcW / srcH)); }
  } else {
    const s = Math.max(1, +scale || 1);
    outW = Math.round(srcW * s); outH = Math.round(srcH * s);
    const long = Math.max(outW, outH);
    if (long > MAX) { const k = MAX / long; outW = Math.max(1, Math.round(outW * k)); outH = Math.max(1, Math.round(outH * k)); }
  }
  return { width: outW, height: outH };
};
const safeName = (s, fallback) => (String(s || fallback).replace(/[^\w.\-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || fallback);
const fileName = (scope, sizeOpts, box) => {
  const base = safeName(S.docName, 'cosy-vector-sketch');
  const tag = scope === 'selection' ? '-selection' : '';
  const { width: w } = outSize(box, sizeOpts);
  const scaleBit = sizeOpts.scale === 'custom' ? `-${w}px` : (sizeOpts.scale === '1' ? '' : `-${sizeOpts.scale}x`);
  return base + tag + scaleBit + '.png';
};

/* ---------- PNG helpers: 300 DPI pHYs chunk, and a small reader for tests ---------- */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); t[i] = c >>> 0; }
  return t;
})();
const crc32 = u8 => { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
const PPM = dpi => Math.round(dpi / 0.0254);          // 300 DPI → 11811 pixels / metre

CVS.pngWithDPI = (buf, dpi = 300) => {
  if (!dpi) return buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  const src = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  if (src.length < 33 || src[0] !== 0x89 || src[1] !== 0x50) return src;
  // skip if a pHYs chunk is already present (replace it)
  let i = 8, insertAt = -1, skipFrom = 0, skipTo = 0;
  while (i + 12 <= src.length) {
    const len = (src[i] << 24 | src[i + 1] << 16 | src[i + 2] << 8 | src[i + 3]) >>> 0;
    const type = String.fromCharCode(src[i + 4], src[i + 5], src[i + 6], src[i + 7]);
    if (type === 'IHDR') insertAt = i + 12 + len;
    if (type === 'pHYs') { skipFrom = i; skipTo = i + 12 + len; break; }
    if (type === 'IDAT' || type === 'IEND') break;
    i += 12 + len;
  }
  if (insertAt < 0) return src;
  const data = new Uint8Array(9), dv = new DataView(data.buffer), ppm = PPM(dpi);
  dv.setUint32(0, ppm); dv.setUint32(4, ppm); data[8] = 1;
  const type = new Uint8Array([0x70, 0x48, 0x59, 0x73]); // pHYs
  const crcSrc = new Uint8Array(13); crcSrc.set(type); crcSrc.set(data, 4);
  const chunk = new Uint8Array(21), cv = new DataView(chunk.buffer);
  cv.setUint32(0, 9); chunk.set(type, 4); chunk.set(data, 8); cv.setUint32(17, crc32(crcSrc));
  if (skipFrom) {                                               // replace existing pHYs
    const out = new Uint8Array(src.length - (skipTo - skipFrom) + chunk.length);
    out.set(src.subarray(0, skipFrom), 0); out.set(chunk, skipFrom); out.set(src.subarray(skipTo), skipFrom + chunk.length);
    return out;
  }
  const out = new Uint8Array(src.length + chunk.length);
  out.set(src.subarray(0, insertAt), 0); out.set(chunk, insertAt); out.set(src.subarray(insertAt), insertAt + chunk.length);
  return out;
};

CVS.pngInfo = buf => {
  const src = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  const info = { width: 0, height: 0, colorType: 0, dpi: 0, hasAlpha: false };
  if (src.length < 33 || src[0] !== 0x89) return info;
  let i = 8;
  while (i + 12 <= src.length) {
    const len = (src[i] << 24 | src[i + 1] << 16 | src[i + 2] << 8 | src[i + 3]) >>> 0;
    const type = String.fromCharCode(src[i + 4], src[i + 5], src[i + 6], src[i + 7]);
    const d = src.subarray(i + 8, i + 8 + len);
    if (type === 'IHDR' && len >= 13) {
      info.width = (d[0] << 24 | d[1] << 16 | d[2] << 8 | d[3]) >>> 0;
      info.height = (d[4] << 24 | d[5] << 16 | d[6] << 8 | d[7]) >>> 0;
      info.colorType = d[9]; info.hasAlpha = !!(info.colorType & 4);
    }
    if (type === 'pHYs' && len >= 9 && d[8] === 1) {
      const ppm = (d[0] << 24 | d[1] << 16 | d[2] << 8 | d[3]) >>> 0;
      info.dpi = Math.round(ppm * 0.0254);
    }
    if (type === 'IEND') break;
    i += 12 + len;
  }
  return info;
};

/* ---------- rasterise the SVG at the exact target size ---------- */
const svgFor = (scope, box) => {
  if (scope === 'selection') return CVS.svgForObjects(box.objs, { pad: box.pad });
  return CVS.exportSVG();
};

CVS.rasterizeSVG = (svgText, { width, height, background = 'transparent' } = {}) => new Promise((resolve, reject) => {
  const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
  const svg = doc.documentElement;
  if (!svg || svg.nodeName.toLowerCase() !== 'svg') return reject(new Error('Could not read the SVG'));
  const vb = (svg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
  const srcW = parseFloat(svg.getAttribute('width')) || vb[2] || 1;
  const srcH = parseFloat(svg.getAttribute('height')) || vb[3] || 1;
  const outW = Math.max(1, Math.round(width || srcW));
  const outH = Math.max(1, Math.round(height || srcH));
  // tell the browser to paint the SVG at the output pixel size (keeps strokes in proportion, no screenshot upscale)
  svg.setAttribute('width', String(outW));
  svg.setAttribute('height', String(outH));
  if (!svg.getAttribute('viewBox')) svg.setAttribute('viewBox', `0 0 ${srcW} ${srcH}`);
  const blob = new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.onload = () => {
    try {
      const canvas = document.createElement('canvas'); canvas.width = outW; canvas.height = outH;
      const ctx = canvas.getContext('2d', { alpha: background !== 'white' });
      if (!ctx) throw new Error('This browser would not give us a drawing canvas');
      if (background === 'white') { ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, outW, outH); }
      else { ctx.clearRect(0, 0, outW, outH); }
      ctx.imageSmoothingEnabled = true; if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, outW, outH);
      canvas.toBlob(b => {
        URL.revokeObjectURL(url);
        b ? resolve({ blob: b, width: outW, height: outH, canvas }) : reject(new Error('Could not make a PNG'));
      }, 'image/png');
    } catch (err) { URL.revokeObjectURL(url); reject(err); }
  };
  img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not rasterise the SVG')); };
  img.src = url;
});

const downloadBlob = (name, blob) => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
};

/* opts: { scope, scale, width, bg, dpi, pad, download=true, filename }
   returns { blob, width, height, filename, bytes, info } */
CVS.exportPNG = async (opts = {}) => {
  CVS.finishText?.();
  const scope = opts.scope === 'selection' ? 'selection' : 'artboard';
  const box = sourceBox(scope, opts.pad);
  if (!box) throw new Error(scope === 'selection' ? 'Select a shape first, then Export PNG' : 'Nothing to export');
  const size = outSize(box, { scale: String(opts.scale ?? '1'), width: opts.width });
  if (size.width * size.height > MAX * MAX) throw new Error('That PNG would be too large');
  const svg = svgFor(scope, box);
  const raw = await CVS.rasterizeSVG(svg, { width: size.width, height: size.height, background: opts.bg || 'transparent' });
  const dpi = opts.dpi === false || opts.dpi === 0 ? 0 : (opts.dpi === true || opts.dpi == null ? 300 : +opts.dpi);
  const bytes = CVS.pngWithDPI(new Uint8Array(await raw.blob.arrayBuffer()), dpi);
  const blob = new Blob([bytes], { type: 'image/png' });
  const name = opts.filename || fileName(scope, { scale: String(opts.scale ?? '1'), width: opts.width }, box);
  if (opts.download !== false) downloadBlob(name, blob);
  return { blob, width: raw.width, height: raw.height, filename: name, bytes, info: CVS.pngInfo(bytes) };
};

CVS.exportPngSize = (scope, opts, pad) => { const box = sourceBox(scope, pad); return box ? { box, ...outSize(box, opts), filename: fileName(scope, opts, box) } : null; };

/* ---------- dialog ---------- */
let pop = null, scrim = null;
const close = () => { pop?.remove(); scrim?.remove(); pop = scrim = null; };
const inch = (px, dpi) => (px / (dpi || 300)).toFixed(2).replace(/\.?0+$/, '');

const openDialog = () => {
  close();
  const prefs = loadPrefs();
  const hasSel = CVS.selObjs().some(o => !CVS.hid(o));
  if (prefs.scope === 'selection' && !hasSel) prefs.scope = 'artboard';
  if (hasSel && !prefs.scope) prefs.scope = 'selection';
  const scope0 = prefs.scope === 'selection' && hasSel ? 'selection' : 'artboard';

  scrim = document.createElement('div'); scrim.id = 'pngExportScrim';
  pop = document.createElement('div'); pop.className = 'simplify-pop'; pop.id = 'pngExportPop';
  pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Export PNG');
  pop.innerHTML = `<div class="sp-title">Export PNG</div>
    <p class="sub" style="margin:0 0 8px">A high-quality picture of the artboard or the selection, drawn from the vectors so lines stay crisp.</p>
    <label class="sp-row">What <select id="pngScope">
      <option value="artboard">Whole artboard</option>
      <option value="selection"${hasSel ? '' : ' disabled'}>Selection only</option>
    </select></label>
    <label class="sp-row" id="pngPadRow" hidden>Padding <span><input type="number" id="pngPad" min="0" max="200" step="1" value="${prefs.pad}" style="width:72px"> px</span></label>
    <label class="sp-row">Size <select id="pngScale">
      <option value="1">1× (artboard pixels)</option>
      <option value="2">2×</option>
      <option value="4">4×</option>
      <option value="custom">Custom width…</option>
    </select></label>
    <label class="sp-row" id="pngWidthRow" hidden>Width <span><input type="number" id="pngWidth" min="1" max="${MAX}" step="1" value="${prefs.width}" style="width:88px"> px</span></label>
    <label class="sp-row">Background <select id="pngBg">
      <option value="transparent">Transparent</option>
      <option value="white">White</option>
    </select></label>
    <label class="chk" style="margin:8px 0"><input type="checkbox" id="pngDpi"${prefs.dpi === false ? '' : ' checked'}> 300 DPI <small>(prints at the right size on Etsy and KDP)</small></label>
    <div class="sp-stats" id="pngStats"></div>
    <div class="sp-btns"><button type="button" id="pngCancel">Cancel</button><button type="button" class="primary" id="pngGo">Export PNG</button></div>`;

  const st = document.getElementById('pngExportStyle') || document.createElement('style');
  st.id = 'pngExportStyle';
  st.textContent = `#pngExportScrim{position:fixed;inset:0;background:rgba(80,50,40,.18);z-index:1190}
#pngExportPop{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:1200;width:340px}
#pngExportPop [hidden]{display:none!important}
#pngExportPop .sp-row select{flex:1;min-width:0;max-width:200px}
#pngExportPop .sp-stats{font-variant-numeric:tabular-nums}`;
  document.head.appendChild(st);
  document.body.append(scrim, pop);

  const g = id => pop.querySelector('#' + id);
  g('pngScope').value = scope0;
  g('pngScale').value = ['1', '2', '4', 'custom'].includes(String(prefs.scale)) ? String(prefs.scale) : '2';
  g('pngBg').value = prefs.bg === 'white' ? 'white' : 'transparent';

  const current = () => ({
    scope: g('pngScope').value,
    scale: g('pngScale').value,
    width: +g('pngWidth').value || 2000,
    bg: g('pngBg').value,
    dpi: g('pngDpi').checked,
    pad: +g('pngPad').value,
  });
  const paint = () => {
    const c = current();
    g('pngWidthRow').hidden = c.scale !== 'custom';
    g('pngPadRow').hidden = c.scope !== 'selection';
    const sz = CVS.exportPngSize(c.scope, { scale: c.scale, width: c.width }, c.scope === 'selection' ? c.pad : undefined);
    const el = g('pngStats');
    if (!sz) { el.textContent = 'Select a shape to export just the selection.'; return; }
    const dpi = c.dpi ? 300 : 0;
    const print = dpi ? ` · ${inch(sz.width, dpi)} × ${inch(sz.height, dpi)} in at 300 DPI` : '';
    const src = `${Math.round(sz.box.w)} × ${Math.round(sz.box.h)} px source`;
    el.innerHTML = `<strong>${sz.width.toLocaleString()} × ${sz.height.toLocaleString()} px</strong><br><span>${src}${print}</span><br><span>${sz.filename}</span>`;
  };
  pop.addEventListener('input', paint); pop.addEventListener('change', paint); paint();

  const go = async () => {
    const c = current(); savePrefs(c);
    const btn = g('pngGo'); btn.disabled = true; btn.textContent = 'Exporting…';
    try {
      const r = await CVS.exportPNG({ ...c, dpi: c.dpi ? 300 : 0 });
      CVS.toast(`PNG saved: ${r.width} × ${r.height} px 💾`);
      CVS.status(`Exported ${r.filename} (${r.width} × ${r.height} px)`);
      close();
    } catch (err) {
      btn.disabled = false; btn.textContent = 'Export PNG';
      CVS.toast('Could not export: ' + (err.message || err));
    }
  };
  g('pngGo').onclick = go;
  g('pngCancel').onclick = close;
  scrim.onclick = close;
  pop.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA' && e.target.id !== 'pngCancel') { e.preventDefault(); go(); }
  });
  setTimeout(() => g('pngGo').focus(), 0);
};

CVS.openExportPng = openDialog;

const ic = s => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${s}</svg>`;
CVS.registerFileMenuItem({ id: 'file-export-png', label: 'Export PNG…', key: KEY, run: openDialog }, 'file-export');
CVS.registerMenuItem({
  id: 'file-export-png', section: 'file', order: 4.5,
  label: 'Export PNG…', shortcut: KEY,
  icon: ic('<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M8 15l3-3 2 2 2-3 3 4"/>'),
  run: openDialog,
});
document.addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
  if (e.code !== 'KeyE' && e.key.toLowerCase() !== 'e') return;
  if (pop) return;                                      // the dialog is already open
  e.preventDefault(); e.stopImmediatePropagation();
  openDialog();
}, true);
})();
