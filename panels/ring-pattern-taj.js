/* Lisa's three Taj petal designs as Ring patterns tiles — built by the Petal kit, so they are perfectly mirror-symmetric.
   Layers are scaled copies of the outer outline toward one shared anchor on the centre line, so they nest like her SVGs (each layer's scale + anchor was fitted to her middle and inner outlines). */
(() => {
const LIST = CVS.ringPatternList, K = CVS.petalKit;
const BASE = { sil: 'taj', width: 1, sharp: 0.6, w: { outer: 11, inner: [9, 9, 9], lines: 5.5 } };
const LAYERED = { ...BASE, layers: 2, anchor: 208 / 500, layerScales: [[0.7857, 0.8197, 0.4614], [0.449, 0.575, 0.3336]] };
CVS.TAJ_SPECS = {
  'taj-petal': { ...BASE, layers: 0 },
  'taj-layered': LAYERED,
  'taj-ornate': { ...LAYERED, deco: 'stripes', stripes: 10, cover: 0.68, dots: true, dotY: 0.448, dotSize: 1 },
};
const TILES = [
  K.toTile(CVS.TAJ_SPECS['taj-petal'], 'taj-petal', 'Taj petal', 'taj'),
  K.toTile(CVS.TAJ_SPECS['taj-layered'], 'taj-layered', 'Taj petal layered', 'taj'),
  K.toTile(CVS.TAJ_SPECS['taj-ornate'], 'taj-ornate', 'Taj petal ornate', 'taj'),
];
LIST.splice(0, 0, ...TILES);          // first in the list so they are the first thing Lisa sees
CVS.RING_PATTERNS = LIST.map(s => s.id);
CVS.refreshRingPatternGrid?.();
})();
