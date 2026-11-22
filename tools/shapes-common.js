/* Helper for drag-to-draw shape tools: Shift = equal sides, Alt = from centre. build(x,y,w,h) -> subs. */
CVS.shapeTool = def => CVS.registerTool(Object.assign({
  cursor: 'crosshair', group: 'shapes', dupPreview: false,
  hint: 'Drag to draw · Shift = equal sides · Alt = from centre · becomes an editable path',
  down(p) {
    const S = CVS.S; p = CVS.snapPoint(p); let subs = null, W = 0, H = 0;
    CVS.startDrag({
      move(q, e) {
        q = CVS.snapPoint(q);
        let w = q.x - p.x, h = q.y - p.y;
        if (e.shiftKey) { const s = Math.max(Math.abs(w), Math.abs(h)); w = Math.sign(w || 1) * s; h = Math.sign(h || 1) * s; }
        let x, y;
        if (e.altKey) { W = 2 * Math.abs(w); H = 2 * Math.abs(h); x = p.x - Math.abs(w); y = p.y - Math.abs(h); }
        else { W = Math.abs(w); H = Math.abs(h); x = Math.min(p.x, p.x + w); y = Math.min(p.y, p.y + h); }
        subs = def.build(x, y, W, H, e); CVS.renderOverlay(); CVS.status(`${Math.round(W)} × ${Math.round(H)}`);
      },
      overlay() { return subs ? `<path d="${CVS.G.toD(subs)}" ${CVS.attrs(S.style)} opacity=".6" pointer-events="none"/>` : ''; },
      up() {
        if (!subs || W < 2 || H < 2) return CVS.render();
        const o = CVS.makeObj(subs, def.objName ? def.objName() : def.name); S.objs.push(o); S.sel = new Set([o.id]); CVS.commit();
      },
    });
  },
}, def));
