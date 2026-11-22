/* Everyday-thing symbols (original drawings, 100 × 100 box). Holes use the even-odd rule. */
[
  { id: 'lightbulb', label: 'Lightbulb', d: 'M50 4C29 4 15 20 15 39C15 52 22 60 29 67C32 70 34 73 34 78H66C66 73 68 70 71 67C78 60 85 52 85 39C85 20 71 4 50 4ZM34 82H66V88H34ZM38 91H62C62 95 57 98 50 98C43 98 38 95 38 91Z' },
  { id: 'cloud', label: 'Cloud', d: 'M27 82C13 82 4 72 4 60C4 48 13 39 25 39C27 25 38 14 53 14C67 14 78 23 81 37C91 38 97 47 97 58C97 71 88 82 74 82Z' },
  { id: 'raindrop', label: 'Raindrop', d: 'M50 3C50 3 17 43 17 65C17 84 32 97 50 97C68 97 83 84 83 65C83 43 50 3 50 3Z' },
  { id: 'clock', label: 'Clock', rule: 'evenodd', d: 'M94 50A44 44 0 1 1 6 50A44 44 0 1 1 94 50ZM86 50A36 36 0 1 0 14 50A36 36 0 1 0 86 50ZM46 22H54V47L70 58L65 64L46 52Z' },
  { id: 'battery', label: 'Battery', rule: 'evenodd', d: 'M14 24H78Q86 24 86 32V68Q86 76 78 76H14Q6 76 6 68V32Q6 24 14 24ZM86 38H90Q95 38 95 43V57Q95 62 90 62H86ZM18 33Q15 33 15 36V64Q15 67 18 67H74Q77 67 77 64V36Q77 33 74 33ZM22 40H54V60H22Z' },
  { id: 'compass', label: 'Compass', rule: 'evenodd', d: 'M94 50A44 44 0 1 1 6 50A44 44 0 1 1 94 50ZM86 50A36 36 0 1 0 14 50A36 36 0 1 0 86 50ZM50 18L60 50L50 82L40 50ZM50 45A5 5 0 1 0 50 55A5 5 0 1 0 50 45Z' },
].forEach(s => CVS.registerSymbol(Object.assign({ category: 'Things' }, s)));
[
  { id: 'speech', label: 'Speech bubble', d: 'M20 10H80C88 10 94 16 94 24V58C94 66 88 72 80 72H46L22 92L28 72H20C12 72 6 66 6 58V24C6 16 12 10 20 10Z' },
  { id: 'thought', label: 'Thought bubble', d: 'M30 66C15 66 7 57 7 47C7 37 15 30 25 31C27 18 38 9 51 9C63 9 72 16 75 27C86 26 94 35 94 46C94 57 85 66 73 66ZM37 80A7 7 0 1 1 23 80A7 7 0 1 1 37 80ZM20 93A4 4 0 1 1 12 93A4 4 0 1 1 20 93Z' },
].forEach(s => CVS.registerSymbol(Object.assign({ category: 'Bubbles' }, s)));
