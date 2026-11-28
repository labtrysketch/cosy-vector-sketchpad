/* Export selection, export each object or layer (SVG + PNG in a zip), and
   “Select whole object”: select every shape that overlaps the clicked one, then group them.
   Items live in File ▾ and Object ▾, and on the right-click menu. */
(() => {
'use strict';
const { S, G, $ } = CVS;
const PAD = 8;
const PNG_SIDE = 2000;

const esc = v => String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const safe = (s, fallback) => (String(s || fallback).replace(/[^\w.\-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || fallback);
const download = (name, blob) => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
};
const strokePad = objs => Math.max(PAD, ...objs.map(o => (isFinite(o.sw) ? o.sw : 0) / 2 + 2));
const boxOf = o => {
  const b = G.bbox([o]); if (!b) return null;
  const p = (isFinite(o.sw) ? o.sw : 0) / 2;
  return { x: b.x - p, y: b.y - p, w: b.w + 2 * p, h: b.h + 2 * p };
};
const overlap = (a, b, pad) => a && b && !(a.x + a.w + pad < b.x || b.x + b.w + pad < a.x || a.y + a.h + pad < b.y || b.y + b.h + pad < a.y);

/* ---------- zip (store only, no CDN) ---------- */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); t[i] = c >>> 0; }
  return t;
})();
const crc32 = u8 => { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
const dosDateTime = d => {
  const time = ((d.getHours() & 31) << 11) | ((d.getMinutes() & 63) << 5) | ((Math.floor(d.getSeconds() / 2)) & 31);
  const date = (((d.getFullYear() - 1980) & 127) << 9) | (((d.getMonth() + 1) & 15) << 5) | (d.getDate() & 31);
  return { time, date };
};
CVS.makeZip = files => {
  const encoder = new TextEncoder(), locals = [], centrals = [];
  let offset = 0; const now = dosDateTime(new Date()); const used = Object.create(null);
  for (const f of files) {
    let name = f.name.replace(/\\/g, '/');
    if (used[name]) {
      const stem = name.replace(/(\.[^.]+)$/, ''), ext = (name.match(/(\.[^.]+)$/) || [''])[0];
      let n = 2; while (used[stem + '-' + n + ext]) n++; name = stem + '-' + n + ext;
    }
    used[name] = true;
    const nameBytes = encoder.encode(name), data = f.data, crc = crc32(data);
    const local = new Uint8Array(30 + nameBytes.length), v = new DataView(local.buffer);
    v.setUint32(0, 0x04034b50, true); v.setUint16(4, 20, true); v.setUint16(6, 0x0800, true);
    v.setUint16(10, now.time, true); v.setUint16(12, now.date, true);
    v.setUint32(14, crc, true); v.setUint32(18, data.length, true); v.setUint32(22, data.length, true);
    v.setUint16(26, nameBytes.length, true); local.set(nameBytes, 30);
    locals.push(local, data);
    const cen = new Uint8Array(46 + nameBytes.length), cv = new DataView(cen.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true);
    cv.setUint16(12, now.time, true); cv.setUint16(14, now.date, true);
    cv.setUint32(16, crc, true); cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true); cv.setUint32(42, offset, true); cen.set(nameBytes, 46);
    centrals.push(cen); offset += local.length + data.length;
  }
  const centralSize = centrals.reduce((s, c) => s + c.length, 0), end = new Uint8Array(22), ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true); ev.setUint32(16, offset, true);
  return new Blob(locals.concat(centrals, [end]), { type: 'application/zip' });
};

/* ---------- SVG / PNG for a set of objects ---------- */
const visible = objs => objs.filter(o => !CVS.hid(o));

CVS.svgForObjects = (objs, { pad } = {}) => {
  const list = visible(objs); if (!list.length) throw new Error('Nothing to export');
  const ids = new Set(list.map(o => o.id));
  const b = G.bbox(list); if (!b) throw new Error('Those shapes have no size');
  const p = pad != null ? pad : strokePad(list);
  const x = b.x - p, y = b.y - p, w = Math.max(1, b.w + 2 * p), h = Math.max(1, b.h + 2 * p);
  let body = '', openG = null, openL = null;
  for (const o of S.objs) {
    if (!ids.has(o.id) || CVS.hid(o)) continue;
    const L = CVS.layerOf ? CVS.layerOf(o) : null;
    if (L !== openL) { if (openG) body += '</g>\n'; openG = null; if (openL) body += '</g>\n'; if (L) body += `<g id="layer-${esc(L.id)}" data-cvs-layer="${esc(L.name)}">\n`; openL = L; }
    if (o.group !== openG) { if (openG) body += '</g>\n'; if (o.group) body += `<g id="${o.group}">\n`; openG = o.group; }
    if (o.text != null && CVS.textToSVG) { body += CVS.textToSVG(o); continue; }
    body += `  <path id="${esc(o.id)}" data-name="${esc(o.name)}" d="${G.toD(o.subs)}" fill="${o.fill || 'none'}" stroke="${o.stroke || 'none'}" stroke-width="${o.sw}"${o.opacity < 1 ? ` opacity="${o.opacity}"` : ''}${o.fillRule ? ` fill-rule="${o.fillRule}"` : ''} stroke-linejoin="round" stroke-linecap="round"/>\n`;
  }
  if (openG) body += '</g>\n';
  if (openL) body += '</g>\n';
  const defs = CVS.textExportDefs ? CVS.textExportDefs(list) : '';
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${+w.toFixed(2)}" height="${+h.toFixed(2)}" viewBox="${+x.toFixed(2)} ${+y.toFixed(2)} ${+w.toFixed(2)} ${+h.toFixed(2)}">\n${defs}${body}</svg>\n`;
};

CVS.pngFromSvg = (svgText, { longest = PNG_SIDE } = {}) => new Promise((resolve, reject) => {
  const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
  const svg = doc.documentElement;
  const vb = (svg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
  let w = parseFloat(svg.getAttribute('width')) || (vb[2] || 1);
  let h = parseFloat(svg.getAttribute('height')) || (vb[3] || 1);
  const scale = longest / Math.max(w, h, 1);
  const outW = Math.max(1, Math.round(w * scale)), outH = Math.max(1, Math.round(h * scale));
  if (!svg.getAttribute('width')) svg.setAttribute('width', String(w));
  if (!svg.getAttribute('height')) svg.setAttribute('height', String(h));
  const blob = new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.onload = () => {
    try {
      const canvas = document.createElement('canvas'); canvas.width = outW; canvas.height = outH;
      const ctx = canvas.getContext('2d'); ctx.clearRect(0, 0, outW, outH);
      ctx.drawImage(img, 0, 0, outW, outH);
      canvas.toBlob(b => { URL.revokeObjectURL(url); b ? resolve({ blob: b, width: outW, height: outH }) : reject(new Error('Could not make a PNG')); }, 'image/png');
    } catch (err) { URL.revokeObjectURL(url); reject(err); }
  };
  img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not rasterise the SVG')); };
  img.src = url;
});

const filesForUnit = async (name, objs) => {
  const svg = CVS.svgForObjects(objs);
  const png = await CVS.pngFromSvg(svg);
  const base = safe(name, 'piece');
  return [
    { name: base + '.svg', data: new TextEncoder().encode(svg) },
    { name: base + '.png', data: new Uint8Array(await png.blob.arrayBuffer()) }
  ];
};

const uniqueUnits = units => {
  const used = Object.create(null);
  return units.map(u => {
    let name = safe(u.name, 'piece');
    if (used[name]) { let n = 2; while (used[name + '-' + n]) n++; name = name + '-' + n; }
    used[name] = true;
    return { ...u, name };
  });
};

CVS.exportSelection = async () => {
  CVS.finishText?.();
  const objs = CVS.selObjs();
  if (!objs.length) return CVS.toast('Select a shape first, then Export selection');
  try {
    const zip = CVS.makeZip(await filesForUnit((S.docName || 'sketch') + '-selection', objs));
    download((S.docName || 'sketch') + '-selection.zip', zip);
    CVS.toast('Exported the selection (SVG + PNG) 💾');
  } catch (err) { CVS.toast('Could not export: ' + (err.message || err)); }
};

CVS.topLevelUnits = () => {
  const seen = new Set(), units = [];
  for (const o of S.objs) {
    if (CVS.hid(o)) continue;
    if (o.group) {
      if (seen.has(o.group)) continue;
      seen.add(o.group);
      const members = S.objs.filter(x => x.group === o.group && !CVS.hid(x));
      units.push({ name: members[0]?.name ? members[0].name + '-group' : o.group, objs: members });
    } else {
      units.push({ name: o.name || o.id, objs: [o] });
    }
  }
  return units;
};

CVS.layerUnits = () => {
  const layers = S.layers || [];
  const units = [];
  const listed = new Set();
  for (const l of layers) {
    const objs = S.objs.filter(o => o.layer === l.id && !CVS.hid(o));
    if (!objs.length) continue;
    listed.add(l.id);
    units.push({ name: l.name || l.id, objs });
  }
  const loose = S.objs.filter(o => !CVS.hid(o) && o.layer && !listed.has(o.layer));
  if (loose.length) units.push({ name: 'Other', objs: loose });
  if (!units.length) {
    const all = visible(S.objs);
    if (all.length) units.push({ name: 'Layer 1', objs: all });
  }
  return units;
};

const exportUnits = async (units, zipName, emptyMsg) => {
  CVS.finishText?.();
  const list = uniqueUnits(units.filter(u => u.objs && u.objs.length));
  if (!list.length) return CVS.toast(emptyMsg);
  try {
    const files = [];
    for (const u of list) files.push(...await filesForUnit(u.name, u.objs));
    download(zipName, CVS.makeZip(files));
    CVS.toast(`Exported ${list.length} piece${list.length === 1 ? '' : 's'} (SVG + PNG) 💾`);
  } catch (err) { CVS.toast('Could not export: ' + (err.message || err)); }
};

CVS.exportEachObject = () => exportUnits(CVS.topLevelUnits(), (S.docName || 'sketch') + '-objects.zip', 'Nothing to export yet');
CVS.exportEachLayer = () => exportUnits(CVS.layerUnits(), (S.docName || 'sketch') + '-layers.zip', 'Nothing to export yet');

/* ---------- select whole object (overlapping cluster, then group) ---------- */
CVS.objectAt = p => {
  const cand = [];
  for (const o of CVS.editable()) {
    const b = boxOf(o);
    if (b && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) cand.push(o);
  }
  return cand.at(-1) || null;
};

CVS.overlappingCluster = (seeds, pad = 6) => {
  const pool = CVS.editable();
  const boxes = new Map();
  for (const o of pool) boxes.set(o.id, boxOf(o));
  const sel = new Set((seeds || []).map(o => o.id));
  let changed = true;
  while (changed) {
    changed = false;
    for (const o of pool) {
      if (sel.has(o.id)) continue;
      const b = boxes.get(o.id); if (!b) continue;
      for (const id of sel) {
        if (overlap(boxes.get(id), b, pad)) { sel.add(o.id); changed = true; break; }
      }
    }
  }
  return pool.filter(o => sel.has(o.id));
};

CVS.selectWholeObject = (seeds) => {
  CVS.finishText?.();
  const start = seeds && seeds.length ? seeds : CVS.selObjs();
  if (!start.length) {
    CVS.status('Click a shape to select everything that overlaps it');
    CVS.toast('Click a shape to select the whole object');
    S.pick = p => {
      const hit = CVS.objectAt(p);
      if (!hit) { CVS.toast('No shape there — try clicking a snowflake'); return; }
      CVS.selectWholeObject([hit]);
    };
    return false;
  }
  const cluster = CVS.overlappingCluster(start);
  S.sel = new Set(cluster.map(o => o.id));
  S.psel.clear();
  if (cluster.length >= 2) {
    const already = cluster.every(o => o.group && o.group === cluster[0].group);
    if (!already) {
      const g = CVS.newGroupId();
      cluster.forEach(o => o.group = g);
      CVS.commit();
      CVS.toast(`Grouped ${cluster.length} overlapping shapes`);
    } else {
      CVS.render();
      CVS.toast(`Selected ${cluster.length} shapes in this group`);
    }
  } else {
    CVS.render();
    CVS.toast('Only one shape overlaps here');
  }
  return true;
};

/* ---------- menus ---------- */
const ic = s => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${s}</svg>`;
const hasArt = () => visible(S.objs).length > 0;
const hasSel = () => S.sel.size > 0;

if (CVS.registerMenuItem) {
  CVS.registerMenuItem({ id: 'select-whole', section: 'group', order: 3, label: 'Select whole object', icon: ic('<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="8" stroke-dasharray="3 2"/>'), enabled: c => hasSel() || !!c.obj, run: c => { if (c.obj && !S.sel.has(c.obj.id)) { S.sel = new Set([c.obj.id]); S.psel.clear(); } CVS.selectWholeObject(); } });
  CVS.registerMenuItem({ id: 'export-selection', section: 'file', order: 6, label: 'Export selection…', icon: ic('<rect x="4" y="6" width="10" height="12" rx="1"/><path d="M16 16v-5h5M16 16l5-5"/>'), enabled: hasSel, run: () => CVS.exportSelection() });
  CVS.registerMenuItem({ id: 'export-objects', section: 'file', order: 7, label: 'Export each object…', icon: ic('<rect x="3" y="4" width="7" height="7" rx="1"/><rect x="14" y="4" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M17 17v-3h3"/>'), enabled: hasArt, run: () => CVS.exportEachObject() });
  CVS.registerMenuItem({ id: 'export-layers', section: 'file', order: 8, label: 'Export each layer…', icon: ic('<rect x="4" y="5" width="16" height="4" rx="1"/><rect x="4" y="11" width="16" height="4" rx="1"/><rect x="4" y="17" width="16" height="4" rx="1"/>'), enabled: hasArt, run: () => CVS.exportEachLayer() });
}

CVS.onBoot(() => {
  if (CVS.registerObjectMenuItem) {
    CVS.registerObjectMenuItem({ id: 'obj-select-whole', label: 'Select whole object', enabled: () => hasSel() || hasArt(), run: () => CVS.selectWholeObject() });
    CVS.registerObjectMenuItem({ id: 'obj-export-sel', label: 'Export selection…', enabled: hasSel, run: () => CVS.exportSelection() });
    CVS.registerObjectMenuItem({ id: 'obj-export-objects', label: 'Export each object…', enabled: hasArt, run: () => CVS.exportEachObject() });
    CVS.registerObjectMenuItem({ id: 'obj-export-layers', label: 'Export each layer…', enabled: hasArt, run: () => CVS.exportEachLayer() });
  }
});
})();
