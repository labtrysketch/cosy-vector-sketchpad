/* Selection-box green ball: it is the rotate handle (Selection tool, tools/select.js).
   Dragging already rotates around the selection centre, Shift snaps to 15°, one undo
   step. This module only swaps the hover cursor from "grab" to a rotate cursor, the
   way Illustrator and Affinity do it. */
(() => {
  'use strict';
  const ROT_CURSOR = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M5 12a7 7 0 0112.5-4.3" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M5 12a7 7 0 0112.5-4.3" fill="none" stroke="#6B4A3A" stroke-width="1.8" stroke-linecap="round"/><path d="M19.5 4v5h-5" fill="none" stroke="#6B4A3A" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>')}") 12 12, alias`;
  const paint = () => {
    document.querySelectorAll('#canvas circle[data-h="rot"]').forEach(el => { el.style.cursor = ROT_CURSOR; });
  };
  const render = CVS.render;
  CVS.render = (...a) => { const r = render(...a); paint(); return r; };
  CVS.onBoot(paint);
})();
