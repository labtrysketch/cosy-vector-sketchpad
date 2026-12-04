/* Stale-tab guard: shows the build number, and if the site has a newer build than the one this tab loaded,
   offers a one-click reload (Lisa's drawing is autosaved, so nothing is lost). */
(() => {
  const cur = window.CVS_BUILD; if (!cur) return;
  const tag = document.createElement('div'); tag.id = 'buildTag'; tag.textContent = 'build ' + cur; tag.title = 'The version of Cosy Vector Sketchpad this tab is running';
  tag.style.cssText = 'position:fixed;right:8px;bottom:3px;font:10px system-ui,sans-serif;opacity:.55;pointer-events:none;z-index:50';
  const pill = document.createElement('button'); pill.id = 'updatePill'; pill.hidden = true; pill.type = 'button';
  pill.style.cssText = 'position:fixed;right:12px;bottom:24px;z-index:60;padding:8px 14px;border-radius:18px;border:2px solid #E58E96;background:#fff;font:600 13px system-ui,sans-serif;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.18)';
  pill.textContent = '✨ New version ready — click to reload'; pill.onclick = () => location.reload();
  document.body.append(tag, pill);
  const check = async () => {
    try {
      const t = await (await fetch('build-info.js?x=' + Date.now(), { cache: 'no-store' })).text(), m = t.match(/CVS_BUILD\s*=\s*['"]([^'"]+)['"]/);
      if (m && m[1] !== cur) { pill.hidden = false; pill.title = 'This tab is on build ' + cur + '; the site is now on ' + m[1]; }
    } catch (e) { /* offline or file:// — nothing to compare */ }
  };
  CVS.checkForUpdate = check;
  setTimeout(check, 3000); setInterval(check, 5 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
})();
