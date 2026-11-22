/* Import / Open SVG as editable paths and live text.
   - SVGs exported from this app carry a <metadata id="cvs-doc"> copy of the objects; when the drawing in the
     file still matches it, objects come back exactly (names, groups, live text, fill rules).
   - Any other SVG: path / rect / circle / ellipse / line / polyline / polygon become paths and <text> becomes
     live text (bundled fonts, fonts embedded with @font-face, or Fredoka as a stand-in).
   CVS.importSVG(text) -> Promise<count>; CVS.importSVGText(text) -> count (fonts must already be loaded). */
(() => {
'use strict';
const { S, G } = CVS;
const LH = 1.25;
const toHex = c => { if (!c || c === 'none' || c.startsWith('url')) return 'none'; if (c.startsWith('#')) return c; const m = c.match(/\d+(\.\d+)?/g); if (!m) return c; if (m.length >= 4 && +m[3] === 0) return 'none'; return '#' + m.slice(0, 3).map(v => (+v).toString(16).padStart(2, '0')).join(''); };
const isLayerG = g => g.hasAttribute('data-cvs-layer') || g.getAttribute('inkscape:groupmode') === 'layer';
const unq = s => s.trim().replace(/^['"]|['"]$/g, '');

/* ---------- export side: the metadata copy ---------- */
CVS.exportMetadata = () => {
  const objs = S.objs.filter(o => !CVS.hid(o));
  const json = JSON.stringify({ app: 'cosy-vector-sketchpad', version: 1, objs, layers: S.layers }).replace(/]]>/g, ']]\\u003e');
  return `<metadata id="cvs-doc"><![CDATA[${json}]]></metadata>\n`;
};

/* ---------- helpers ---------- */
const parse = text => {
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml'), root = doc.documentElement;
  if (!root || root.nodeName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) throw new Error('not an SVG');
  return root;
};
const readMeta = root => { const m = root.querySelector('metadata#cvs-doc'); if (!m) return null; try { const d = JSON.parse(m.textContent); return d && Array.isArray(d.objs) ? d : null; } catch (e) { return null; } };
const embeddedFonts = root => {
  const out = {};
  root.querySelectorAll('style').forEach(st => {
    for (const m of st.textContent.matchAll(/@font-face\s*{([^}]*)}/g)) {
      const fam = /font-family\s*:\s*([^;]+)/.exec(m[1]), src = /url\(\s*['"]?data:([^;,]+)[^,]*;base64,([A-Za-z0-9+/=\s]+)['"]?\s*\)/.exec(m[1]);
      if (fam && src) out[unq(fam[1])] = { fmt: /otf/.test(src[1]) ? 'otf' : /woff/.test(src[1]) ? 'woff' : 'ttf', b64: src[2].replace(/\s+/g, '') };
    }
  });
  return out;
};
const textLines = el => { const ts = [...el.children].filter(c => c.tagName.toLowerCase() === 'tspan'); return ts.length ? ts.map(t => t.textContent) : [el.textContent]; };
/* which loaded / bundled font a font-family list refers to */
const resolveFont = (famList, dataFont, emb) => {
  const fams = [dataFont, ...String(famList || '').split(',').map(unq)].filter(Boolean);
  const names = () => [...new Set([...CVS.BUNDLED_FONTS, ...Object.keys(CVS.fonts)])];
  for (const f of fams) {
    const n = names().find(n => n === f || n.toLowerCase() === f.toLowerCase() || CVS.cssFontName(n) === f);
    if (n) return n;
  }
  for (const f of fams) if (emb[f]) {   // an embedded font we have not seen: register it under a readable name
    const nice = dataFont || f.replace(/^cvs-/, '').replace(/_/g, ' ');
    try { CVS.addFontData(nice, emb[f].fmt, emb[f].b64); return nice; } catch (e) { /* unreadable font */ }
  }
  return null;
};
const ensureFont = (name, emb) => {
  if (CVS.fonts[name]) return name;
  const e = emb[CVS.cssFontName(name)] || emb[name];
  if (e) { try { CVS.addFontData(name, e.fmt, e.b64); return name; } catch (err) { /* fall through */ } }
  return null;
};
const fallbackFont = () => CVS.fonts.Fredoka ? 'Fredoka' : Object.keys(CVS.fonts)[0];

/* ---------- import ---------- */
const fromMeta = (root, meta, emb) => {
  const els = {}; root.querySelectorAll('[id]').forEach(e => els[e.getAttribute('id')] = e);
  const shown = [...root.querySelectorAll('path,text')].filter(e => !e.closest('defs,metadata'));
  if (shown.length !== meta.objs.length) return null;
  for (const o of meta.objs) {
    const el = els[o.id]; if (!el || !Array.isArray(o.subs)) return null;
    if (o.text != null) { if (el.tagName.toLowerCase() !== 'text' || textLines(el).join('\n') !== (o.path ? o.text.replace(/\n/g, ' ') : o.text)) return null; }
    else if (el.tagName.toLowerCase() !== 'path' || el.getAttribute('d') !== G.toD(o.subs)) return null;
  }
  const gmap = {}, lmap = {};
  (meta.layers || []).forEach(l => { if (CVS.ensureLayer && meta.objs.some(o => o.layer === l.id)) lmap[l.id] = CVS.ensureLayer(l.name).id; });
  return meta.objs.map(src => {
    const o = Object.assign(JSON.parse(JSON.stringify(src)), { id: CVS.newId(), hidden: false, locked: !!src.locked });
    if (lmap[o.layer]) o.layer = lmap[o.layer]; else delete o.layer;   // unknown layer: the active one
    if (o.group) o.group = gmap[o.group] || (gmap[o.group] = CVS.newGroupId());
    if (o.text != null && !ensureFont(o.font, emb)) { const f = fallbackFont(); if (f) { CVS.updateText(o, { font: f }); } else { delete o.text; delete o.font; delete o.size; delete o.tm; } }
    return o;
  });
};
const generic = (root, emb) => {
  root.querySelectorAll('script,foreignObject').forEach(n => n.remove());
  const holder = document.createElement('div'); holder.style.cssText = 'position:absolute;left:-99999px;top:0;visibility:hidden';
  const live = document.importNode(root, true); holder.appendChild(live); document.body.appendChild(holder);
  const added = [], gmap = {};
  try {
    const rootCtm = live.getCTM(), rinv = rootCtm && rootCtm.inverse();
    const mat = el => { const c = el.getCTM(); if (!c) return null; let m = [c.a, c.b, c.c, c.d, c.e, c.f]; if (rinv) m = G.mul([rinv.a, rinv.b, rinv.c, rinv.d, rinv.e, rinv.f], m); return m; };
    const style = (o, el) => {
      const cs = getComputedStyle(el);
      o.fill = toHex(cs.fill); o.stroke = toHex(cs.stroke); o.sw = parseFloat(cs.strokeWidth) || 0; if (o.stroke === 'none') o.sw = o.sw || 0;
      o.opacity = (parseFloat(cs.opacity) || 1) * (parseFloat(cs.fillOpacity) || 1);
      if (cs.fillRule === 'evenodd') o.fillRule = 'evenodd';
      const nm = el.getAttribute('data-name') || el.getAttribute('id'); if (nm && o.text == null) o.name = nm;
      const g = el.parentElement?.closest('g[id]'); if (g && g !== live && el.parentElement.tagName.toLowerCase() === 'g' && !isLayerG(g)) o.group = gmap[g.id] || (gmap[g.id] = CVS.newGroupId());
      let lg = el.parentElement; while (lg && lg !== live && !(lg.tagName.toLowerCase() === 'g' && isLayerG(lg))) lg = lg.parentElement;
      if (lg === live) lg = null;
      if (lg && CVS.ensureLayer) o.layer = CVS.ensureLayer(lg.getAttribute('data-cvs-layer') || lg.getAttribute('inkscape:label') || lg.id || 'Imported').id;
    };
    live.querySelectorAll('path,rect,circle,ellipse,line,polyline,polygon,text').forEach(el => {
      if (el.closest('defs,clipPath,mask,symbol,pattern,metadata')) return;
      const A = n => parseFloat(el.getAttribute(n)) || 0, tag = el.tagName.toLowerCase();
      if (tag === 'text') {
        const lines = textLines(el), txt = lines.join('\n'); if (!txt.trim()) return;
        const cs = getComputedStyle(el), font = resolveFont(cs.fontFamily || el.getAttribute('font-family'), el.getAttribute('data-font'), emb) || fallbackFont();
        if (!font) return;
        const tpEl = [...el.children].find(c => c.tagName.toLowerCase() === 'textpath');
        if (tpEl && CVS.pathTextLayout) {   // <textPath>: live text on a copy of the referenced path
          const href = (tpEl.getAttribute('href') || tpEl.getAttributeNS('http://www.w3.org/1999/xlink', 'href') || tpEl.getAttribute('xlink:href') || '').replace(/^#/, '');
          const ref = href && [...live.querySelectorAll('path')].find(pe => pe.getAttribute('id') === href);
          const gs = ref ? G.parseD(ref.getAttribute('d') || '').filter(q => q.nodes.length > 1) : [];
          if (gs.length) {
            const size = parseFloat(cs.fontSize) || 16, so = tpEl.getAttribute('startOffset') || '0', P = CVS.pathLength(gs[0]) || 1;
            const anchor = tpEl.getAttribute('text-anchor') || el.getAttribute('text-anchor') || cs.textAnchor, ls = parseFloat(el.getAttribute('letter-spacing'));
            const o = CVS.makeObj([], 'Path text');
            Object.assign(o, { text: tpEl.textContent, font, size, tm: mat(el) || G.I(), tracking: isFinite(ls) ? ls / size * 1000 : 0, path: { subs: [gs[0]] },
              tp: { at: Math.max(0, Math.min(1, so.trim().endsWith('%') ? parseFloat(so) / 100 : (parseFloat(so) || 0) / P)), align: anchor === 'middle' ? 'center' : anchor === 'end' ? 'end' : 'start', flip: false, arc: null } });
            style(o, el); CVS.updateText(o, {});
            if (o.subs.length) added.push(o);
            return;
          }
        }
        const first = [...el.children].find(c => c.tagName.toLowerCase() === 'tspan');
        const x = parseFloat((first && first.getAttribute('x')) ?? el.getAttribute('x')) || 0, y = parseFloat((first && first.getAttribute('y')) ?? el.getAttribute('y')) || 0;
        const o = CVS.makeObj([], 'Text'), m = mat(el) || [1, 0, 0, 1, 0, 0];
        Object.assign(o, { text: txt, font, size: parseFloat(cs.fontSize) || 16, tm: G.mul(m, G.T(x, y)) });
        style(o, el); CVS.updateText(o, {});
        if (o.subs.length) added.push(o);
        return;
      }
      let subs;
      if (tag === 'path') subs = G.parseD(el.getAttribute('d') || '');
      else if (tag === 'rect') subs = G.rectSubs(A('x'), A('y'), A('width'), A('height'));
      else if (tag === 'circle') subs = G.ellipseSubs(A('cx'), A('cy'), A('r'), A('r'));
      else if (tag === 'ellipse') subs = G.ellipseSubs(A('cx'), A('cy'), A('rx'), A('ry'));
      else if (tag === 'line') subs = [{ closed: false, nodes: [G.node(A('x1'), A('y1')), G.node(A('x2'), A('y2'))] }];
      else { const n = (el.getAttribute('points') || '').trim().split(/[\s,]+/).map(Number), nodes = []; for (let i = 0; i + 1 < n.length; i += 2) nodes.push(G.node(n[i], n[i + 1])); subs = [{ closed: tag === 'polygon', nodes }]; }
      if (!subs.length) return;
      const o = CVS.makeObj(subs, tag), m = mat(el); if (m) G.applyMat(o, m);
      style(o, el); added.push(o);
    });
  } finally { holder.remove(); }
  return added;
};
CVS.importSVGText = text => {
  const root = parse(text), emb = embeddedFonts(root), meta = readMeta(root);
  const added = (meta && fromMeta(root, meta, emb)) || generic(root, emb);
  S.objs.push(...added); S.sel = new Set(added.map(o => o.id)); S.psel.clear(); CVS.commit();
  return added.length;
};
/* async version: loads the bundled fonts the SVG uses first, so text stays live */
CVS.importSVG = async text => {
  const root = parse(text), want = new Set(['Fredoka']), meta = readMeta(root);
  (meta?.objs || []).forEach(o => o.font && want.add(o.font));
  root.querySelectorAll('text').forEach(t => [t.getAttribute('data-font'), ...(t.getAttribute('font-family') || t.getAttribute('style') || '').replace(/^.*font-family\s*:/, '').split(/[,;]/).map(unq)].forEach(f => f && want.add(f)));
  for (const f of want) { const n = CVS.BUNDLED_FONTS.find(b => b.toLowerCase() === f.toLowerCase() || CVS.cssFontName(b) === f); if (n) { try { await CVS.loadFont(n); } catch (e) { /* offline: Fredoka stand-in */ } } }
  return CVS.importSVGText(text);
};
})();
