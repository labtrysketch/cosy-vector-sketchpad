/* Rulers + guides. Ctrl/Cmd+R shows/hides the top and left rulers (px, 0 = artboard top-left).
   Drag out of a ruler to make a guide; move guides with the Selection tools, and drag one back onto its ruler to remove it.
   Guides snap shapes while drawing (Rectangle/Shape, Line, Pen-like tools) and while moving objects. */
(() => {
'use strict';
const { S, G, $ } = CVS;
const RS = 20, SNAP = 7;   // ruler thickness and snap distance in screen px
S.guides = S.guides || [];  // [{ axis: 'x'|'y', v }]  axis 'x' = vertical guide at x = v
let shown = false; try { shown = localStorage.getItem('cvs.rulers') === '1'; } catch (e) {}
const stage = $('stage'), svg = $('canvas');
const top = document.createElement('canvas'), left = document.createElement('canvas'), corner = document.createElement('div');
top.id = 'rulerTop'; left.id = 'rulerLeft'; corner.id = 'rulerCorner';
top.className = 'ruler ruler-top'; left.className = 'ruler ruler-left'; corner.className = 'ruler-corner';
top.title = left.title = 'Drag out a guide · drag a guide back here to remove it · Ctrl/Cmd+R hides rulers';
corner.title = 'Clear all guides'; corner.textContent = '⌗';
stage.append(top, left, corner);
const gEl = document.createElementNS('http://www.w3.org/2000/svg', 'g'); gEl.id = 'guides'; svg.insertBefore(gEl, $('overlay'));

const toScr = (axis, v) => axis === 'x' ? (v - S.view.x) * S.view.z : (v - S.view.y) * S.view.z;
function drawRuler(cv, horiz) {
  const r = stage.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  const len = horiz ? r.width : r.height;
  cv.width = (horiz ? len : RS) * dpr; cv.height = (horiz ? RS : len) * dpr;
  cv.style.width = (horiz ? len : RS) + 'px'; cv.style.height = (horiz ? RS : len) + 'px';
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.fillStyle = '#FFFDF9'; c.fillRect(0, 0, horiz ? len : RS, horiz ? RS : len);
  c.strokeStyle = '#E3CFC0'; c.fillStyle = '#9C7B6A'; c.lineWidth = 1; c.font = '9.5px Fredoka, sans-serif';
  const z = S.view.z, steps = [1, 2, 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000];
  const step = steps.find(s => s * z >= 60) || 10000, minor = step / (String(step)[0] === '2' ? 5 : step >= 10 ? 10 : 5);
  const v0 = horiz ? S.view.x : S.view.y, v1 = v0 + len / z;
  c.beginPath();
  for (let v = Math.floor(v0 / minor) * minor; v <= v1; v += minor) {
    const s = Math.round((v - v0) * z) + 0.5, major = Math.abs(v / step - Math.round(v / step)) < 1e-6, mid = !major && Math.abs((v / (step / 2)) - Math.round(v / (step / 2))) < 1e-6;
    const L = major ? RS : mid ? RS * 0.45 : RS * 0.25;
    if (horiz) { c.moveTo(s, RS); c.lineTo(s, RS - L); } else { c.moveTo(RS, s); c.lineTo(RS - L, s); }
    if (major) {
      const t = String(Math.round(v));
      if (horiz) c.fillText(t, s + 2.5, 9);
      else { c.save(); c.translate(9, s + 2.5); c.rotate(-Math.PI / 2); c.textAlign = 'right'; c.fillText(t, 0, 0); c.restore(); }
    }
  }
  c.stroke();
  c.strokeStyle = '#EBD9CB'; c.beginPath(); if (horiz) { c.moveTo(0, RS - 0.5); c.lineTo(len, RS - 0.5); } else { c.moveTo(RS - 0.5, 0); c.lineTo(RS - 0.5, len); } c.stroke();
  // guide markers
  c.fillStyle = '#3FB6C6';
  for (const g of S.guides) if ((g.axis === 'x') === horiz) { const s = toScr(g.axis, g.v); c.fillRect(horiz ? s - 1 : 0, horiz ? 0 : s - 1, horiz ? 2 : RS, horiz ? RS : 2); }
}
function renderGuides() {
  const px = CVS.px, big = 1e6;
  gEl.innerHTML = S.guides.map((g, i) => g.axis === 'x'
    ? `<line data-guide="${i}" x1="${g.v}" y1="${-big}" x2="${g.v}" y2="${big}" stroke="#3FB6C6" stroke-width="${px(1)}"/><line data-guide="${i}" x1="${g.v}" y1="${-big}" x2="${g.v}" y2="${big}" stroke="transparent" stroke-width="${px(9)}" style="cursor:ew-resize"/>`
    : `<line data-guide="${i}" x1="${-big}" y1="${g.v}" x2="${big}" y2="${g.v}" stroke="#3FB6C6" stroke-width="${px(1)}"/><line data-guide="${i}" x1="${-big}" y1="${g.v}" x2="${big}" y2="${g.v}" stroke="transparent" stroke-width="${px(9)}" style="cursor:ns-resize"/>`).join('');
}
function renderRulers() {
  [top, left, corner].forEach(el => el.hidden = !shown);
  stage.classList.toggle('has-rulers', shown);
  if (shown) { drawRuler(top, true); drawRuler(left, false); }
}
const av = CVS.applyView; CVS.applyView = (...a) => { av(...a); renderRulers(); renderGuides(); };
const rd = CVS.render; CVS.render = (...a) => { rd(...a); renderGuides(); if (shown) renderRulers(); };
CVS.rulersShown = () => shown;
CVS.toggleRulers = force => { shown = force == null ? !shown : !!force; try { localStorage.setItem('cvs.rulers', shown ? '1' : '0'); } catch (e) {} renderRulers(); CVS.status(shown ? 'Rulers on — drag from a ruler to make a guide' : 'Rulers off'); };
CVS.addGuide = (axis, v) => { S.guides.push({ axis, v }); CVS.render(); };
CVS.clearGuides = () => { S.guides.length = 0; CVS.render(); CVS.status('Guides cleared'); };

/* dragging guides: out of a ruler, or an existing guide; dropping on the ruler deletes it */
const overRuler = (axis, e) => { if (!shown) return false; const r = stage.getBoundingClientRect(); return axis === 'y' ? e.clientY - r.top < RS : e.clientX - r.left < RS; };
function dragGuide(g, e0, isNew) {
  const move = e => { const p = CVS.toDoc(e); g.v = Math.round((g.axis === 'x' ? p.x : p.y) * 100) / 100; CVS.status(`Guide ${g.axis === 'x' ? 'x' : 'y'} = ${Math.round(g.v)}${overRuler(g.axis, e) ? ' — release to remove' : ''}`); renderGuides(); renderRulers(); };
  const up = e => {
    document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up);
    if (overRuler(g.axis, e) || !shown && isNew) { const i = S.guides.indexOf(g); if (i >= 0) S.guides.splice(i, 1); CVS.status(isNew ? 'Guide cancelled' : 'Guide removed'); }
    CVS.render();
  };
  document.addEventListener('pointermove', move); document.addEventListener('pointerup', up);
  move(e0);
}
top.addEventListener('pointerdown', e => { e.preventDefault(); const g = { axis: 'y', v: 0 }; S.guides.push(g); dragGuide(g, e, true); });
left.addEventListener('pointerdown', e => { e.preventDefault(); const g = { axis: 'x', v: 0 }; S.guides.push(g); dragGuide(g, e, true); });
corner.addEventListener('click', CVS.clearGuides);
svg.addEventListener('pointerdown', e => {
  const t = e.target.closest?.('[data-guide]'); if (!t || e.button !== 0 || S.spaceDown) return;
  if (!['select', 'direct', 'free'].includes(S.tool)) return;   // drawing tools draw (and snap) on guides; selection tools move them
  e.stopImmediatePropagation(); e.preventDefault();
  dragGuide(S.guides[+t.dataset.guide], e, false);
}, true);

/* snapping */
const near = (axis, v) => { let best = null; for (const g of S.guides) if (g.axis === axis) { const d = Math.abs(g.v - v) * S.view.z; if (d <= SNAP && (!best || d < best.d)) best = { d, v: g.v }; } return best; };
CVS.snapPoint = p => { if (!S.guides.length) return p; const gx = near('x', p.x), gy = near('y', p.y); return (gx || gy) ? { x: gx ? gx.v : p.x, y: gy ? gy.v : p.y } : p; };
CVS.snapMove = (b, dx, dy) => {
  if (!S.guides.length) return [dx, dy];
  const pick = (axis, vals, d) => { let best = null; for (const v of vals) { const n = near(axis, v + d); if (n && (!best || n.d < best.d)) best = { d: n.d, off: n.v - (v + d) }; } return best ? d + best.off : d; };
  return [pick('x', [b.x, b.cx, b.x + b.w], dx), pick('y', [b.y, b.cy, b.y + b.h], dy)];
};

/* Ctrl/Cmd+R (before the browser's reload) */
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'r') { e.preventDefault(); e.stopImmediatePropagation(); CVS.toggleRulers(); }
}, true);
CVS.registerMenuItem({ id: 'rulers', section: 'view', order: 3, label: 'Show rulers', checked: () => shown, shortcut: (/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl+') + 'R', run: () => CVS.toggleRulers() });
CVS.registerMenuItem({ id: 'clear-guides', section: 'view', order: 4, label: 'Clear guides', enabled: () => S.guides.length > 0, run: CVS.clearGuides });
CVS.onBoot(() => { renderRulers(); renderGuides(); });
})();
