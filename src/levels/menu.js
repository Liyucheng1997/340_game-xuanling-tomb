// Title-screen diorama: a sealed coffin among four everlasting lamps.
export default {
  id: 'menu',
  map: [
    '###########',
    '#*********#',
    '#*A*****B*#',
    '#*********#',
    '#****Z****#',
    '#****Y****#',
    '#*********#',
    '#*C*****D*#',
    '#*********#',
    '###########',
  ],
  floors: { '*': { h: 8, style: 'stars' } },
  legend: {
    A: { type: 'lampTree', floor: '*', kind: 'ghost', branches: 6 },
    B: { type: 'lampTree', floor: '*', kind: 'ghost', branches: 6 },
    C: { type: 'lampTree', floor: '*', kind: 'ghost', branches: 6 },
    D: { type: 'lampTree', floor: '*', kind: 'ghost', branches: 6 },
    Z: { type: 'coffin', floor: '*', style: 'black', star: '玄陵', content: 'empty', oz: 1 },
    Y: { type: 'candles', floor: '*', oz: 1.2 },
  },
  start: { c: 5, r: 7 },
};
