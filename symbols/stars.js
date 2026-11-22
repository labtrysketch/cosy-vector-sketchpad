/* Star + sparkle symbols (original drawings, 100 × 100 box). */
(() => {
const G = CVS.G;
const star = (n, ri, cx = 50, cy = 50, r = 48) => { const nodes = []; for (let i = 0; i < 2 * n; i++) { const a = -Math.PI / 2 + i * Math.PI / n, rr = i % 2 ? r * ri : r; nodes.push(G.node(cx + rr * Math.cos(a), cy + rr * Math.sin(a))); } return { closed: true, nodes }; };
// a 4-point sparkle with softly pinched (curved) sides
const sparkle = (cx, cy, r, pinch = 0.12) => G.parseD(`M${cx} ${cy - r}C${cx + r * pinch} ${cy - r * pinch} ${cx + r * pinch} ${cy - r * pinch} ${cx + r} ${cy}C${cx + r * pinch} ${cy + r * pinch} ${cx + r * pinch} ${cy + r * pinch} ${cx} ${cy + r}C${cx - r * pinch} ${cy + r * pinch} ${cx - r * pinch} ${cy + r * pinch} ${cx - r} ${cy}C${cx - r * pinch} ${cy - r * pinch} ${cx - r * pinch} ${cy - r * pinch} ${cx} ${cy - r}Z`)[0];
CVS.symbolStar = star; CVS.symbolSparkle = sparkle;
[
  { id: 'star', label: 'Star', build: () => [star(5, 0.45)] },
  { id: 'sparkle', label: 'Sparkle', build: () => [sparkle(50, 50, 48)] },
  { id: 'twinkle', label: 'Twinkle', build: () => [sparkle(40, 58, 38), sparkle(80, 18, 16, 0.14), sparkle(84, 72, 9, 0.16)] },
].forEach(s => CVS.registerSymbol(Object.assign({ category: 'Stars' }, s)));
})();
