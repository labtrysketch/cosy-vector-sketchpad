/* Petal composer — build a perfectly symmetric petal or leaf from a few choices, see it live, then
   Place it on the canvas (an editable group), Wrap it around a ring, or Save it as "my tile" in Ring patterns.
   Geometry comes from the Petal kit: the right half is built, the left half is its exact mirror. */
(() => {
const { S, G, $ } = CVS, K = CVS.petalKit, LIST = CVS.ringPatternList, LS = 'cvs.myPetals.v1';

/* ---------- My petals (saved tiles) ---------- */
let mine = [];
const loadLS = () => { try { const a = JSON.parse(localStorage.getItem(LS) || '[]'); return Array.isArray(a) ? a.filter(x => x && x.id && x.spec) : []; } catch (e) { return []; } };
const saveLS = () => { try { localStorage.setItem(LS, JSON.stringify(mine)); } catch (e) {} };
const tileOf = e => K.toTile(e.spec, e.id, e.label, 'mine');
const sync = () => {                              // keep the Ring patterns list in step with `mine`
  for (let i = LIST.length - 1; i >= 0; i--) if (LIST[i].cat === 'mine') LIST.splice(i, 1);
  const at = Math.max(0, LIST.findIndex(s => s.id === 'taj-ornate') + 1);
  LIST.splice(at, 0, ...mine.map(tileOf));
  CVS.RING_PATTERNS = LIST.map(s => s.id);
  CVS.refreshRingPatternGrid?.(); renderMine();
};
const uid = () => 'my-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
CVS.myPetals = {
  list: () => mine.slice(),
  add(spec, label) { const e = { id: uid(), label: (label || '').trim() || `My petal ${mine.length + 1}`, spec: K.clone(K.norm(spec)) }; mine.push(e); saveLS(); sync(); return e; },
  remove(id) { mine = mine.filter(e => e.id !== id); saveLS(); sync(); },
  merge(arr) { let n = 0; for (const e of Array.isArray(arr) ? arr : []) if (e && e.id && e.spec && !mine.some(m => m.id === e.id)) { mine.push({ id: String(e.id), label: String(e.label || 'My petal'), spec: K.clone(K.norm(e.spec)) }); n++; } if (n) { saveLS(); sync(); } return n; },
};
mine = loadLS();

/* saved with the project file, and restored when a project is opened */
const docData = CVS.docData;
CVS.docData = (...a) => { const d = docData(...a); if (mine.length) d.myPetals = K.clone(mine); return d; };
const applyDoc = CVS.applyDoc;
CVS.applyDoc = (d, ...a) => { const r = applyDoc(d, ...a); if (d && Array.isArray(d.myPetals)) CVS.myPetals.merge(d.myPetals); return r; };

/* ---------- panel ---------- */
const PRESETS = {
  'Taj petal': () => K.clone(CVS.TAJ_SPECS['taj-petal']),
  'Taj petal layered': () => K.clone(CVS.TAJ_SPECS['taj-layered']),
  'Taj petal ornate': () => K.clone(CVS.TAJ_SPECS['taj-ornate']),
  'Ornate leaf': () => ({ ...K.DEFAULT(), sil: 'leaf', sharp: 0.5, width: 1, layers: 1, spacing: 34, anchor: 0.45, deco: 'vein', hatch: 5, angle: 42, veinPad: 0.14, reach: true, gap: 0, dots: false, w: { outer: 11, inner: [8, 8, 8], lines: 5 } }),
  'Almond': () => ({ ...K.DEFAULT(), sil: 'almond', sharp: 0.5, layers: 1, spacing: 30 }),
  'Teardrop': () => ({ ...K.DEFAULT(), sil: 'teardrop', sharp: 0.5, layers: 0 }),
  'Round': () => ({ ...K.DEFAULT(), sil: 'round', sharp: 0, layers: 1, spacing: 40, deco: 'stripes', stripes: 8, dots: true }),
};
let spec = PRESETS['Taj petal ornate']();

const st = document.createElement('style');
st.textContent = `#petalComposerPanel [hidden]{display:none!important}
#petalComposerPanel .pcRow{display:flex;align-items:center;gap:6px;font-size:12.5px;margin:5px 0}
#petalComposerPanel .pcRow>span{min-width:96px}#petalComposerPanel .pcRow input[type=range]{flex:1;min-width:0}
#petalComposerPanel .pcRow output{min-width:34px;text-align:right;font-variant-numeric:tabular-nums}
#petalComposerPanel .pcRow select,#petalComposerPanel .pcRow input[type=text]{flex:1;min-width:0}
#petalComposerPanel .pcRow input[type=number]{width:62px}
#petalComposerPanel h4{margin:10px 0 2px;font-size:12px;letter-spacing:.04em;text-transform:uppercase;opacity:.7}
#pcPreview{height:250px;background:#FFF8F1;border:2px solid #F6E9DD;border-radius:12px;display:flex;align-items:center;justify-content:center;overflow:hidden}
#pcMine .pcMineRow{display:flex;align-items:center;gap:6px;font-size:12.5px;margin:3px 0}#pcMine .pcMineRow span{flex:1}`;
document.head.appendChild(st);

const rng = (id, label, min, max, val, step = 1) => `<label class="pcRow" id="${id}Row"><span>${label}</span><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}"><output id="${id}V"></output></label>`;
const panel = document.createElement('details'); panel.className = 'panel'; panel.id = 'petalComposerPanel';
panel.innerHTML = `<summary>🌿 Petal composer</summary>
  <p class="sub">Compose a petal, leaf or Taj dome. Everything is mirrored left-to-right by the app, so it is always perfectly symmetric.</p>
  <div id="pcPreview"></div>
  <label class="pcRow"><span>Start from</span><select id="pcPreset"><option value="">Choose a starting point…</option>${Object.keys(PRESETS).map(k => `<option>${k}</option>`).join('')}</select></label>
  <h4>Shape</h4>
  <label class="pcRow"><span>Silhouette</span><select id="pcSil">${Object.entries(K.SILS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}</select></label>
  ${rng('pcWidth', 'Shoulder width', 50, 150, 100)}
  ${rng('pcSharp', 'Tip sharpness', 0, 100, 60)}
  <h4>Inner outlines</h4>
  <label class="pcRow"><span>How many</span><select id="pcLayers"><option>0</option><option>1</option><option>2</option><option>3</option></select></label>
  ${rng('pcSpacing', 'Spacing', 10, 90, 42)}
  ${rng('pcAnchor', 'Shrink toward', 10, 90, 47)}
  <h4>Inside decoration</h4>
  <label class="pcRow"><span>Decoration</span><select id="pcDeco"><option value="none">None</option><option value="stripes">Radiating stripes</option><option value="vein">Centre vein + angled hatch (leaf)</option></select></label>
  ${rng('pcStripes', 'Stripes per side', 3, 16, 10)}
  ${rng('pcCover', 'Stripe reach', 30, 95, 68)}
  ${rng('pcHatch', 'Veins per side', 1, 16, 4)}
  ${rng('pcAngle', 'Vein angle°', 15, 80, 40)}
  ${rng('pcVeinPad', 'Start spacing', 4, 30, 14)}
  <label class="pcRow" id="pcReachRow"><span>Veins reach outline</span><input type="checkbox" id="pcReach" style="flex:0" checked> <small>touch the inner line</small></label>
  ${rng('pcGap', 'Gap to outline', 0, 30, 0)}
  <label class="pcRow"><span>Dots</span><input type="checkbox" id="pcDots" style="flex:0"> <small>big + small dot</small></label>
  ${rng('pcDotSize', 'Dot size %', 50, 180, 100)}
  <h4>Line weights (on a 500-tall petal)</h4>
  <div class="grid4"><label>Outer <input type="number" id="pcWOut" min="1" max="30" step="0.5"></label><label>Inner <input type="number" id="pcWIn" min="1" max="30" step="0.5"></label><label>Lines <input type="number" id="pcWLine" min="0.5" max="30" step="0.5"></label></div>
  <h4>Use it</h4>
  <div class="row2"><button class="primary" id="pcPlace" title="Adds the petal to the artboard as a group you can edit">Place on canvas</button><button id="pcWrap" title="Repeats the petal around the selected circle (or a new circle in the middle)">Wrap around ring</button></div>
  <label class="pcRow"><span>Placed size px</span><input type="number" id="pcPlaceH" min="40" max="4000" step="10" value="500"></label>
  <div class="grid4"><label>Count <input type="number" id="pcRCount" min="3" max="400" value="12"></label><label>Size % <input type="number" id="pcRSize" min="1" max="60" value="18"></label><label>Line <input type="number" id="pcRLine" min="0.5" max="20" step="0.5" value="2.5"></label></div>
  <label class="pcRow"><span>Side</span><select id="pcRSide"><option value="out">Outside the circle</option><option value="in">Inside the circle</option><option value="line">Centred on the line</option></select></label>
  <label class="chk"><input type="checkbox" id="pcRHalf"> Offset by half a step</label>
  <h4>Fix a leaf already on the canvas</h4>
  <p class="sub">Select a leaf group (or its veins and the inner outline), then snap the veins so they touch.</p>
  <button id="pcSnap" class="wide" title="Extend or trim each selected straight line so its outer end lands on the innermost outline">Snap lines to outline <kbd>⇧L</kbd></button>
  <h4>Save</h4>
  <label class="pcRow"><span>Name</span><input type="text" id="pcName" placeholder="My petal"></label>
  <button id="pcSave" class="wide">Save as my tile</button>
  <div id="pcMine"></div>`;
const ringPanel = $('ringPatternsPanel'); (ringPanel ? ringPanel : $('dupTabs').closest('details')).after(panel);
const g = id => $(id);

const readUI = () => {
  const p = spec, layersWas = p.layers, spWas = p.spacing, anWas = p.anchor, silWas = p.sil;
  p.sil = g('pcSil').value; p.width = +g('pcWidth').value / 100; p.sharp = +g('pcSharp').value / 100;
  p.layers = +g('pcLayers').value; p.spacing = +g('pcSpacing').value; p.anchor = +g('pcAnchor').value / 100;
  if (p.layers !== layersWas || p.spacing !== spWas || p.anchor !== anWas || p.sil !== silWas) p.layerScales = null;
  p.deco = g('pcDeco').value; p.stripes = +g('pcStripes').value; p.cover = +g('pcCover').value / 100; p.hatch = +g('pcHatch').value; p.angle = +g('pcAngle').value;
  p.veinPad = +g('pcVeinPad').value / 100; p.reach = g('pcReach').checked; p.gap = +g('pcGap').value;
  p.dots = g('pcDots').checked; p.dotSize = +g('pcDotSize').value / 100;
  const o = +g('pcWOut').value || 11, i = +g('pcWIn').value || 9, l = +g('pcWLine').value || 5;
  p.w = { outer: o, inner: [i, i, i], lines: l };
};
const writeUI = () => {
  const p = spec;
  g('pcSil').value = p.sil; g('pcWidth').value = Math.round(p.width * 100); g('pcSharp').value = Math.round(p.sharp * 100);
  g('pcLayers').value = p.layers; g('pcSpacing').value = p.spacing; g('pcAnchor').value = Math.round(p.anchor * 100);
  g('pcDeco').value = p.deco; g('pcStripes').value = p.stripes; g('pcCover').value = Math.round(p.cover * 100); g('pcHatch').value = p.hatch; g('pcAngle').value = p.angle;
  g('pcVeinPad').value = Math.round(p.veinPad * 100); g('pcReach').checked = p.reach !== false; g('pcGap').value = p.gap || 0;
  g('pcDots').checked = !!p.dots; g('pcDotSize').value = Math.round(p.dotSize * 100);
  g('pcWOut').value = p.w.outer; g('pcWIn').value = p.w.inner[0]; g('pcWLine').value = p.w.lines;
  paint();
};
const fmt = { pcWidth: v => v + '%', pcSharp: v => v + '%', pcSpacing: v => v, pcAnchor: v => v + '%', pcStripes: v => v, pcCover: v => v + '%', pcHatch: v => v, pcAngle: v => v + '°', pcVeinPad: v => v + '%', pcGap: v => v, pcDotSize: v => v + '%' };
const paint = () => {
  for (const id in fmt) g(id + 'V').textContent = fmt[id](g(id).value);
  const d = g('pcDeco').value, n = +g('pcLayers').value;
  g('pcSpacingRow').hidden = g('pcAnchorRow').hidden = n === 0;
  g('pcStripesRow').hidden = g('pcCoverRow').hidden = d !== 'stripes';
  const vein = d === 'vein';
  ['pcHatchRow','pcAngleRow','pcVeinPadRow','pcReachRow'].forEach(id => g(id).hidden = !vein);
  g('pcGapRow').hidden = !vein || !g('pcReach').checked;
  g('pcDotSizeRow').hidden = !g('pcDots').checked;
  g('pcPreview').innerHTML = K.previewSVG(spec);
};
panel.addEventListener('input', e => { if (e.target.id === 'pcPreset' || !/^pc(Sil|Width|Sharp|Layers|Spacing|Anchor|Deco|Stripes|Cover|Hatch|Angle|VeinPad|Reach|Gap|Dots|DotSize|WOut|WIn|WLine)$/.test(e.target.id)) return; readUI(); paint(); });
g('pcSil').addEventListener('change', () => {              // each silhouette starts at its own natural tip sharpness
  g('pcSharp').value = Math.round(K.SILS[g('pcSil').value].sharp * 100); readUI(); paint();
});
g('pcPreset').addEventListener('change', () => { const f = PRESETS[g('pcPreset').value]; if (f) { spec = f(); writeUI(); } g('pcPreset').value = ''; });

const ringOpts = () => ({ mode: 'count', count: +g('pcRCount').value || 12, size: +g('pcRSize').value || 18, sw: +g('pcRLine').value || 2.5, side: g('pcRSide').value, half: g('pcRHalf').checked });
const place = () => {
  const h = Math.max(40, +g('pcPlaceH').value || 500), out = K.place(spec, S.ab.w / 2, S.ab.h / 2, h);
  CVS.symIgnore?.(out); S.objs.push(...out); S.sel = new Set(out.map(o => o.id)); CVS.commit();
  CVS.toast('Petal placed 🌿'); CVS.status(`Petal placed as a group of ${out.length} shapes — ungroup or edit any piece`); return out;
};
const wrap = () => CVS.applyRingPattern('petal-composer', { ...ringOpts(), tile: K.toTile(spec, 'petal-composer', 'Petal') });
const save = () => { const e = CVS.myPetals.add(spec, g('pcName').value); g('pcName').value = ''; CVS.toast(`Saved “${e.label}” in Ring patterns → My petals ✨`); CVS.ringPatternSection?.('mine'); return e; };
g('pcPlace').onclick = place; g('pcWrap').onclick = wrap; g('pcSave').onclick = save;
  g('pcSnap').onclick = () => CVS.snapLinesToOutline?.();

function renderMine() {
  const box = g('pcMine'); if (!box) return;
  box.innerHTML = mine.length ? `<h4>My petals</h4>` + mine.map(e => `<div class="pcMineRow" data-id="${e.id}"><span>${e.label.replace(/</g, '&lt;')}</span><button data-act="edit">Edit</button><button data-act="del">Delete</button></div>`).join('') : '';
}
g('pcMine').onclick = e => {
  const b = e.target.closest('button[data-act]'); if (!b) return; const id = b.closest('.pcMineRow').dataset.id, it = mine.find(m => m.id === id); if (!it) return;
  if (b.dataset.act === 'del') CVS.myPetals.remove(id); else { spec = K.clone(K.norm(it.spec)); writeUI(); g('pcName').value = it.label; panel.open = true; }
};

CVS.petalComposer = { get spec() { return spec; }, setSpec(s) { spec = K.clone(K.norm(s)); writeUI(); }, place, wrap, save, panel };
sync(); writeUI();
})();
