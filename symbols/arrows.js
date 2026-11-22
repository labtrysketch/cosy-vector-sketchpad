/* Arrow symbols (original drawings, 100 × 100 box). */
[
  { id: 'arrow', label: 'Arrow', d: 'M8 40H58V20L94 50L58 80V60H8Z' },
  { id: 'arrow-curved', label: 'Curved arrow', d: 'M10 84C10 48 34 28 64 28V10L94 38L64 66V48C44 48 30 60 30 84Z' },
  { id: 'arrow-double', label: 'Double arrow', d: 'M6 50L32 22V40H68V22L94 50L68 78V60H32V78Z' },
  { id: 'arrow-circular', label: 'Circular arrow', d: 'M50 12A38 38 0 1 1 12 50L26 50A24 24 0 1 0 50 26L50 40L27 19L50 -2Z', rule: 'nonzero' },
].forEach(s => CVS.registerSymbol(Object.assign({ category: 'Arrows' }, s)));
