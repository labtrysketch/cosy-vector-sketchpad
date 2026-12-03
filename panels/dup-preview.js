/* Show duplicate preview: off by default. The Duplicate panel checkbox and Shift+P toggle a
   live preview of Linear / Grid / Radial / Step / Offset; the choice is kept in localStorage.
   Applying a duplicate still works exactly as before — CVS.applyDup does not consult this flag. */
(() => {
'use strict';
const { $ } = CVS;
const KEY = 'cvs.dupPreview';

const box = () => $('dupPreview');
const readSaved = () => { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } };
const writeSaved = on => { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) { /* private mode */ } };

CVS.dupPreviewOn = () => !!(box() && box().checked);
CVS.setDupPreview = (on, { silent = false } = {}) => {
  const el = box(), want = !!on;
  if (el) el.checked = want;
  writeSaved(want);
  CVS.renderPreview?.();
  if (!silent) {
    const msg = want ? 'Duplicate preview on' : 'Duplicate preview off';
    CVS.status(msg); CVS.toast?.(msg);
  }
};
CVS.toggleDupPreview = () => CVS.setDupPreview(!CVS.dupPreviewOn());

// Apply the saved (or default-off) state as soon as this file loads, so boot's first
// renderPreview already sees the right value and there is no flash of a preview.
const el = box();
if (el) {
  el.checked = readSaved();
  el.addEventListener('change', () => CVS.setDupPreview(el.checked, { silent: true }));
}

CVS.registerShortcut({ id: 'dup-preview', keys: 'Shift+P', run: () => CVS.toggleDupPreview() });
CVS.registerMenuItem({
  id: 'dup-preview', section: 'view', order: 4,
  label: 'Show duplicate preview', shortcut: 'Shift+P',
  checked: () => CVS.dupPreviewOn(),
  run: () => CVS.toggleDupPreview(),
});

CVS.onBoot(() => {
  const el = box(); if (!el) return;
  const lab = el.closest('label');
  if (lab) lab.title = 'Show a live preview of the Duplicate panel result (Shift+P). Off by default. Apply still works when this is off.';
  // Re-apply in case HTML was parsed with a stale checked state before this script ran
  if (el.checked !== readSaved()) CVS.setDupPreview(readSaved(), { silent: true });
});
})();
