/* Colouring page PDF export (panel above Duplicate). Vector PDF built with jsPDF (vendor/jspdf.umd.min.js, MIT) straight from
   the objects' Bézier paths (live text is already stored as outlines, so it exports too).
   Page: 8.5×11 in or 8.5×8.5 in. Margin 0.25 in (KDP-safe). Bleed option (+0.125 in each side) is OFF by default.
   Single-sided: a blank page after every design. Line weight: thin lines are raised to a minimum (default 0.5 pt), or set
   every line to one weight. "Line art" draws black outlines with white fills. Page list: add the current design as a page,
   reorder / remove, then export all pages as one PDF. Pages are kept in this browser (localStorage).
   API: CVS.buildColouringPDF(pages, opts) → jsPDF doc; CVS.pdfPages (array); CVS.exportPDF(all). */
(() => {
'use strict';
const { S, G, $ } = CVS;
const LS = 'cvs.pdfpages.v1', SET = 'cvs.pdfopts.v1', IN = 72;
const opts = { size: 'letter', bleed: false, single: false, lineArt: true, minPt: 0.5, uniformPt: 0, marginIn: 0.25 };
try { Object.assign(opts, JSON.parse(localStorage.getItem(SET) || '{}')); opts.bleed = false === opts.bleed ? false : !!opts.bleed; } catch (e) {}
let pages = []; try { pages = JSON.parse(localStorage.getItem(LS) || '[]'); if (!Array.isArray(pages)) pages = []; } catch (e) { pages = []; }
CVS.pdfPages = pages;
const persist = () => { try { localStorage.setItem(LS, JSON.stringify(pages)); } catch (e) { CVS.toast('Pages are too big to remember after a reload, but they work this session'); } try { localStorage.setItem(SET, JSON.stringify(opts)); } catch (e) {} };

const pageDims = o => { const bl = o.bleed ? 0.125 : 0, w = 8.5, h = o.size === 'square' ? 8.5 : 11; return { tw: w * IN, th: h * IN, bl: bl * IN, W: (w + 2 * bl) * IN, H: (h + 2 * bl) * IN }; };
const toOps = (o, X, Y) => {
  const ops = [];
  for (const sub of o.subs) {
    if (!sub.nodes.length) continue;
    const n0 = sub.nodes[0]; ops.push({ op: 'm', c: [X(n0.x), Y(n0.y)] });
    for (const [a, b] of G.segments(sub)) {
      if (a.hout || b.hin) { const c1 = a.hout || [a.x, a.y], c2 = b.hin || [b.x, b.y]; ops.push({ op: 'c', c: [X(c1[0]), Y(c1[1]), X(c2[0]), Y(c2[1]), X(b.x), Y(b.y)] }); }
      else ops.push({ op: 'l', c: [X(b.x), Y(b.y)] });
    }
    if (sub.closed) ops.push({ op: 'h' });
  }
  return ops;
};
const drawPage = (doc, pg, o, d) => {
  const m = o.marginIn * IN, aw = d.tw - 2 * m, ah = d.th - 2 * m, s = Math.min(aw / pg.ab.w, ah / pg.ab.h);
  const ox = d.bl + m + (aw - pg.ab.w * s) / 2, oy = d.bl + m + (ah - pg.ab.h * s) / 2, X = x => ox + x * s, Y = y => oy + y * s;
  doc.setFillColor('#FFFFFF'); doc.rect(0, 0, d.W, d.H, 'F');
  doc.saveGraphicsState(); doc.rect(ox, oy, pg.ab.w * s, pg.ab.h * s, null); doc.clip(); doc.discardPath();
  doc.setLineJoin('round'); doc.setLineCap('round');
  for (const ob of pg.objs) {
    if (!ob.subs || !ob.subs.length) continue;
    const hasStroke = o.lineArt || (ob.stroke && ob.stroke !== 'none'), hasFill = ob.fill && ob.fill !== 'none';
    let lw = Math.max(ob.sw || 0, 0) * s;
    if (o.lineArt) lw = Math.max(lw, o.minPt); else if (lw > 0) lw = Math.max(lw, o.minPt);
    if (o.uniformPt > 0 && hasStroke) lw = o.uniformPt;
    const stroke = hasStroke && lw > 0 && (o.lineArt || (ob.sw || 0) > 0);
    const ops = toOps(ob, X, Y); if (!ops.length) continue;
    const canFill = hasFill && ob.subs.some(sb => sb.closed);
    const even = ob.fillRule === 'evenodd' ? '*' : '';
    let style = null;
    if (stroke && canFill) style = 'DF' + even; else if (canFill) style = 'F' + even; else if (stroke) style = 'S';
    if (!style) continue;
    if (stroke) { doc.setDrawColor(o.lineArt ? '#000000' : ob.stroke); doc.setLineWidth(lw); }
    if (canFill) doc.setFillColor(o.lineArt ? '#FFFFFF' : ob.fill);
    if (!o.lineArt && ob.opacity != null && ob.opacity < 1) { try { doc.setGState(new doc.GState({ opacity: ob.opacity, 'stroke-opacity': ob.opacity })); } catch (e) {} }
    doc.path(ops, style);
    if (!o.lineArt && ob.opacity != null && ob.opacity < 1) { try { doc.setGState(new doc.GState({ opacity: 1, 'stroke-opacity': 1 })); } catch (e) {} }
  }
  doc.restoreGraphicsState();
};
CVS.buildColouringPDF = (list, o = {}) => {
  o = { ...opts, ...o }; const d = pageDims(o), { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'pt', format: [d.W, d.H], orientation: d.W > d.H ? 'l' : 'p', compress: true });
  doc.setProperties({ title: 'Colouring pages', creator: 'Cosy Vector Sketchpad' });
  list.forEach((pg, i) => { if (i) doc.addPage([d.W, d.H]); drawPage(doc, pg, o, d); if (o.single) doc.addPage([d.W, d.H]); });
  return doc;
};
const snapshot = () => ({ ab: { ...S.ab }, objs: G.clone(S.objs.filter(o => !CVS.hid(o))) });
const download = (doc, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(doc.output('blob')); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
CVS.exportPDF = (all) => {
  const list = all ? pages : [snapshot()]; if (!list.length) return CVS.toast('Add a page first with “Add current design as page”');
  if (!window.jspdf) return CVS.toast('PDF library did not load');
  const doc = CVS.buildColouringPDF(list), n = doc.getNumberOfPages();
  download(doc, (all ? 'colouring-pages' : S.docName) + '.pdf'); CVS.toast(`PDF saved: ${n} page${n === 1 ? '' : 's'} 📄`); return doc;
};

const panel = document.createElement('details'); panel.className = 'panel'; panel.id = 'pdfPanel';
panel.innerHTML = `<summary>📄 Colouring page PDF</summary>
  <div class="grid4" style="grid-template-columns:1fr"><label>Page size <select id="pdfSize"><option value="letter">8.5 × 11 in (portrait)</option><option value="square">8.5 × 8.5 in (square)</option></select></label></div>
  <div class="grid4"><label>Margin in <input type="number" id="pdfMargin" min="0" max="2" step="0.05"></label><label>Min line pt <input type="number" id="pdfMin" min="0.1" max="10" step="0.1"></label><label>All lines pt <input type="number" id="pdfUni" min="0" max="10" step="0.1" title="0 = keep each line's own weight"></label></div>
  <label class="chk"><input type="checkbox" id="pdfArt"> Line art (black lines, white fill)</label>
  <label class="chk"><input type="checkbox" id="pdfSingle"> Single-sided: blank page after each design</label>
  <label class="chk"><input type="checkbox" id="pdfBleed"> Add bleed (+0.125 in each side)</label>
  <div class="row2"><button id="pdfAdd">＋ Add current design as page</button></div>
  <div id="pdfList" class="sub" style="max-height:160px;overflow:auto"></div>
  <div class="row2"><button id="pdfOne">Export current design</button><button id="pdfAll" class="primary">Export all pages</button></div>
  <p class="sub">Vector PDF. Live text exports as outlines. Thin lines are raised to the minimum weight.</p>`;
($('dupTabs').closest('details')).before(panel);
const ui = () => { $('pdfSize').value = opts.size; $('pdfMargin').value = opts.marginIn; $('pdfMin').value = opts.minPt; $('pdfUni').value = opts.uniformPt; $('pdfArt').checked = opts.lineArt; $('pdfSingle').checked = opts.single; $('pdfBleed').checked = opts.bleed; };
const list = () => {
  $('pdfList').innerHTML = pages.length ? pages.map((p, i) => `<div class="row2" data-i="${i}" style="align-items:center;margin-top:3px"><span style="flex:3">${i + 1}. ${p.name.replace(/</g, '&lt;')} <small>(${p.objs.length} shapes)</small></span><button data-a="up" style="flex:0 0 28px">↑</button><button data-a="dn" style="flex:0 0 28px">↓</button><button data-a="rm" style="flex:0 0 28px">✕</button></div>`).join('') : 'No pages yet. Add the current design to start a book.';
};
ui(); list();
$('pdfList').onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; const i = +b.closest('[data-i]').dataset.i, a = b.dataset.a; if (a === 'rm') pages.splice(i, 1); else { const j = a === 'up' ? i - 1 : i + 1; if (j < 0 || j >= pages.length) return; [pages[i], pages[j]] = [pages[j], pages[i]]; } persist(); list(); };
$('pdfAdd').onclick = () => { if (!S.objs.some(o => !CVS.hid(o))) return CVS.toast('Nothing to add yet'); pages.push({ name: 'Page ' + (pages.length + 1), ...snapshot() }); persist(); list(); CVS.toast(`Added page ${pages.length}`); };
const rd = () => { opts.size = $('pdfSize').value; opts.marginIn = Math.max(0, +$('pdfMargin').value || 0); opts.minPt = Math.max(0.1, +$('pdfMin').value || 0.5); opts.uniformPt = Math.max(0, +$('pdfUni').value || 0); opts.lineArt = $('pdfArt').checked; opts.single = $('pdfSingle').checked; opts.bleed = $('pdfBleed').checked; persist(); };
['pdfSize', 'pdfMargin', 'pdfMin', 'pdfUni', 'pdfArt', 'pdfSingle', 'pdfBleed'].forEach(id => $(id).addEventListener('change', rd));
$('pdfOne').onclick = () => CVS.exportPDF(false); $('pdfAll').onclick = () => CVS.exportPDF(true);
CVS.pdfOpts = opts;
CVS.registerMenuItem({ id: 'pdf-export', section: 'view', order: 6, label: 'Export colouring page PDF', run: () => CVS.exportPDF(false) });
})();
