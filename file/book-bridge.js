/* Cosy Book Builder bridge — "Edit in Sketchpad" round trip.
   Cosy Book Builder opens this app with #book-builder and sends an SVG page; you draw, then press
   "Send back to Book Builder" (or File ▾ → Send back…) and the edited SVG replaces that page there.
   Only the Book Builder's own address (and localhost for testing) is trusted; nothing is uploaded anywhere. */
(() => {
'use strict';
const { S, $ } = CVS;
const TRUSTED = [/^https:\/\/cosy-book-builder\.vercel\.app$/, /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/];
const trusted = o => TRUSTED.some(r => r.test(o));
let job = null, bar = null;
const wanted = /book-builder/.test(location.hash) && !!window.opener;

const baseName = n => String(n || 'page').replace(/\.[a-z0-9]+$/i, '');
/* move the drawing so its viewBox starts at 0,0 and size the artboard to it (the Sketchpad exports 0,0,w,h) */
const prep = text => {
  const m = /<svg\b[^>]*>/i.exec(text); if (!m) throw new Error('not an SVG');
  const tag = m[0], at = n => { const r = new RegExp('\\s' + n + '\\s*=\\s*("([^"]*)"|\'([^\']*)\')', 'i').exec(tag); return r ? (r[2] ?? r[3]) : null; };
  let vb = (at('viewBox') || '').trim().split(/[\s,]+/).map(Number);
  if (!(vb.length === 4 && vb.every(isFinite) && vb[2] > 0 && vb[3] > 0)) { const w = parseFloat(at('width')), h = parseFloat(at('height')); if (!(w > 0 && h > 0)) throw new Error('the page has no size'); vb = [0, 0, w, h]; }
  let out = text;
  if (vb[0] || vb[1]) {
    const end = text.lastIndexOf('</svg>'), i = text.indexOf(tag) + tag.length;
    out = text.slice(0, i) + `<g transform="translate(${-vb[0]} ${-vb[1]})">` + text.slice(i, end) + '</g>' + text.slice(end);
  }
  return { text: out, w: vb[2], h: vb[3] };
};
const showBar = () => {
  if (!bar) {
    bar = document.createElement('div'); bar.id = 'bookBridgeBar';
    bar.innerHTML = `<span class="bb-t"></span><button type="button" class="primary" id="bbSend">Send back to Book Builder</button><button type="button" id="bbDl">Download SVG instead</button>`;
    const st = document.createElement('style');
    st.textContent = `#bookBridgeBar{position:fixed;left:50%;top:52px;transform:translateX(-50%);z-index:1100;display:flex;gap:8px;align-items:center;background:#fff;border:2px solid #E9C9B8;border-radius:999px;padding:6px 8px 6px 14px;box-shadow:0 6px 20px rgba(80,50,40,.2);font-size:13px;max-width:92vw}
#bookBridgeBar .bb-t{color:#6B4A3E;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:34vw}
#bookBridgeBar button{border-radius:999px;padding:5px 12px;cursor:pointer}`;
    document.head.appendChild(st); document.body.appendChild(bar);
    bar.querySelector('#bbSend').onclick = CVS.sendBackToBookBuilder;
    bar.querySelector('#bbDl').onclick = () => { CVS.finishText?.(); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([CVS.exportSVG()], { type: 'image/svg+xml' })); a.download = baseName(job ? job.name : S.docName) + '.svg'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); };
  }
  bar.querySelector('.bb-t').textContent = job ? `Editing “${job.name}” for Cosy Book Builder` : '';
  bar.hidden = !job;
};
CVS.sendBackToBookBuilder = () => {
  if (!job) { CVS.toast('Nothing from the Book Builder is open here.'); return false; }
  if (!window.opener || window.opener.closed) { CVS.toast('The Book Builder tab was closed. Use “Download SVG instead”, then Replace the page there.'); return false; }
  CVS.finishText?.();
  window.opener.postMessage({ type: 'cvs-save', id: job.id, name: job.name, svg: CVS.exportSVG() }, job.origin);
  CVS.toast('Sent back to the Book Builder ✨'); CVS.status('Sent “' + job.name + '” back to the Book Builder'); return true;
};
CVS.bookBridgeActive = () => !!job;

window.addEventListener('message', async e => {
  if (!window.opener || e.source !== window.opener || !trusted(e.origin)) return;
  const d = e.data || {}; if (d.type !== 'cbb-open' || typeof d.svg !== 'string') return;
  try {
    const p = prep(d.svg);
    CVS.newDocument(false); CVS.setArtboard(p.w, p.h);
    await CVS.openText(p.text, d.name || 'page.svg');
    S.docName = baseName(d.name); CVS.fit();
    job = { id: String(d.id), name: String(d.name || 'page.svg'), origin: e.origin }; showBar();
    CVS.toast('Opened “' + job.name + '” — draw, then Send back ✨'); CVS.status('Editing ' + job.name);
  } catch (err) { CVS.toast('Could not open that page: ' + (err.message || err)); }
});
CVS.registerFileMenuItem({ id: 'file-send-book', label: 'Send back to Book Builder', key: '', run: () => CVS.sendBackToBookBuilder() }, 'file-batch-png');

/* tell the Book Builder we are ready (it answers with the page) */
if (wanted) {
  let tries = 0;
  const ping = () => { try { window.opener.postMessage({ type: 'cvs-ready' }, '*'); } catch (e) {} if (!job && ++tries < 6) setTimeout(ping, 1200); };
  setTimeout(ping, 700);
}
})();
