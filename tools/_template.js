/* TEMPLATE — copy to tools/my-tool.js, edit, then add 'tools/my-tool.js' to manifest.js.
   (This file is not loaded.) Every field except id/name/down is optional. */
CVS.registerTool({
  id: 'mytool',                 // unique id
  name: 'My Tool',              // shown in the options bar + tooltip
  shortcut: 'y',                // 'y', 'Shift+Y', or ['y', 'u']
  shortcutLabel: 'Y',
  order: 60,                    // position in the left toolbar
  group: 'shapes',              // a divider is drawn between groups
  icon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="7"/></svg>',
  cursor: 'crosshair',
  hint: 'What the tool does — shown bottom-left of the canvas',
  showBBox: false,              // show the scale/rotate box for the selection
  showPoints: false,            // 'selected' | 'all' — show anchors
  dupPreview: false,            // show Duplicate-panel live preview while active
  options(el) { el.innerHTML = '<label>Size <input type="number" id="myToolSize" value="50"></label>'; },  // options bar UI
  activate() {}, deactivate() {},
  down(p, e, hit) {             // p = document coords; hit = {obj, pt, hd, h} elements under the pointer
    CVS.startDrag({
      move(q, ev) { /* live feedback; call CVS.renderOverlay() */ },
      overlay() { return ''; },  // extra SVG markup drawn while dragging
      up(q, ev) {
        const r = +CVS.$('myToolSize').value;
        const o = CVS.makeObj(CVS.G.ellipseSubs(q.x, q.y, r, r), 'My shape');
        CVS.S.objs.push(o); CVS.S.sel = new Set([o.id]); CVS.commit();   // commit = render + undo step
      },
    });
  },
  key(e) { return false; },     // return true if you handled a key
});
