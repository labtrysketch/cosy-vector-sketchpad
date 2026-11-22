/* Simple shape symbols (original drawings, 100 × 100 box). */
(() => {
const G = CVS.G;
const circle = (cx, cy, r, rev) => { const s = G.ellipseSubs(cx, cy, r, r)[0]; if (rev) s.nodes.reverse().forEach(n => { const t = n.hin; n.hin = n.hout; n.hout = t; }); return s; };
CVS.symbolCircle = circle;
// flower: six round petals around a centre, drawn as one scalloped outline with the centre cut out
const flower = () => {
  const P = 6, R = 27, r = 16; let d = '';
  for (let i = 0; i <= P; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / P, x = 50 + R * Math.cos(a), y = 50 + R * Math.sin(a); d += i ? `A${r} ${r} 0 1 1 ${x.toFixed(3)} ${y.toFixed(3)}` : `M${x.toFixed(3)} ${y.toFixed(3)}`; }
  return [...G.parseD(d + 'Z'), circle(50, 50, 11)];
};
[
  { id: 'heart', label: 'Heart', d: 'M50 90C20 68 5 52 5 33C5 18 16 8 30 8C39 8 46 13 50 21C54 13 61 8 70 8C84 8 95 18 95 33C95 52 80 68 50 90Z' },
  { id: 'cog', label: 'Cog', build: () => CVS.shapes.find(s => s.id === 'gear').build(0, 0, 100, 100, { teeth: 8, depth: 22, toothW: 55, hole: 34 }) },
  { id: 'flower', label: 'Flower', build: flower, rule: 'evenodd' },
  { id: 'check', label: 'Checkmark', d: 'M6 54L20 40L38 58L80 16L94 30L38 86Z' },
  { id: 'checkbox', label: 'Checkbox', d: 'M20 6H80Q94 6 94 20V80Q94 94 80 94H20Q6 94 6 80V20Q6 6 20 6ZM24 16Q16 16 16 24V76Q16 84 24 84H76Q84 84 84 76V24Q84 16 76 16ZM26 52L34 44L44 54L68 30L76 38L44 70Z', rule: 'evenodd' },
  { id: 'bolt', label: 'Lightning bolt', d: 'M60 4L16 58H46L34 96L84 38H54L68 4Z' },
].forEach(s => CVS.registerSymbol(Object.assign({ category: 'Shapes' }, s)));
})();
