/* Fonts for the Type tool. Bundled fonts live in fonts/<Name>.font.js (base64 so they load from file:// too) and
   are fetched on first use; "Load font…" adds TTF / OTF / WOFF files from your computer (kept for this session).
   Glyph outlines come from opentype.js (vendor/opentype.min.js, MIT). */
(() => {
'use strict';
const fonts = CVS.fonts = {};          // name -> { name, font, b64, fmt, bundled }
CVS.BUNDLED_FONTS = ['Fredoka', 'Baloo 2', 'Quicksand', 'Pacifico', 'Nunito'];
const waiting = {};
const b64ToBuf = b64 => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; };
const bufToB64 = buf => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
const MIME = { ttf: 'font/ttf', otf: 'font/otf', woff: 'font/woff' };
CVS.fontMime = fmt => MIME[fmt] || 'font/ttf';
CVS.cssFontName = name => 'cvs-' + name.replace(/[^\w-]+/g, '_');
function register(name, buf, b64, fmt, bundled) {
  const font = opentype.parse(buf);
  fonts[name] = { name, font, b64, fmt, bundled };
  try { const ff = new FontFace(CVS.cssFontName(name), buf); document.fonts.add(ff); ff.load().catch(() => {}); } catch (e) { /* the canvas still renders; only the edit box falls back */ }
  (waiting[name] || []).forEach(f => f(fonts[name])); delete waiting[name];
  return fonts[name];
}
/* called by fonts/*.font.js */
CVS.fontData = (name, fmt, b64) => register(name, b64ToBuf(b64), b64, fmt, true);
/* a font that came from a saved document / project file / SVG (base64) */
CVS.addFontData = (name, fmt, b64) => fonts[name] || register(name, b64ToBuf(b64), b64, fmt || 'ttf', false);
CVS.customFonts = () => Object.values(fonts).filter(f => !f.bundled).map(f => ({ name: f.name, fmt: f.fmt, b64: f.b64 }));
CVS.loadFont = name => new Promise((res, rej) => {
  if (fonts[name]) return res(fonts[name]);
  if (!CVS.BUNDLED_FONTS.includes(name)) return rej(new Error('Font not loaded: ' + name));
  (waiting[name] = waiting[name] || []).push(res);
  if (waiting[name].length > 1) return;
  const s = document.createElement('script'); s.src = `fonts/${name.replace(/\s+/g, '')}.font.js`;
  s.onerror = () => { delete waiting[name]; rej(new Error('Could not load ' + name)); };
  document.body.appendChild(s);
});
CVS.loadFontFile = async file => {
  const buf = await file.arrayBuffer(), sig = new Uint8Array(buf.slice(0, 4)), tag = String.fromCharCode(...sig);
  if (tag === 'wOF2') throw new Error('WOFF2 is not supported — use the TTF, OTF or WOFF version');
  const fmt = tag === 'wOFF' ? 'woff' : tag === 'OTTO' ? 'otf' : 'ttf';
  let font; try { font = opentype.parse(buf); } catch (e) { throw new Error('Not a font file I can read (' + e.message + ')'); }
  const n = font.names, fam = (n.fontFamily || n.fullName || {}).en || file.name.replace(/\.\w+$/, '');
  let name = fam, i = 2; while (fonts[name]) name = `${fam} (${i++})`;
  return register(name, buf, bufToB64(buf), fmt, false);
};
CVS.fontNames = () => [...CVS.BUNDLED_FONTS, ...Object.keys(fonts).filter(n => !CVS.BUNDLED_FONTS.includes(n))];
})();
