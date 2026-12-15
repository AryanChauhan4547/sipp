export const names =
  'Sprout|Peach|Bunny|Starry|Berry|Cloud|Kitten|Blossom|Sunny|Honey|Moon|Cherry|Panda|Mint|Marshmallow|Frost|Tulip|Mango|Teddy|Daisy|Apple|Pearl|Robin|Maple|Melon|Plum|Clover|Bubble|Butterfly|Cocoa'.split(
    '|',
  );
const colors = [
  '#61b582',
  '#ff986e',
  '#fc9eb7',
  '#ffbd40',
  '#a274cf',
  '#89bddc',
  '#efad80',
  '#ec7ca3',
  '#ffa43d',
  '#f6bf47',
  '#a18ad7',
  '#e75567',
  '#374d66',
  '#4eb995',
  '#efb4cc',
  '#7fc4ff',
  '#f87799',
  '#f9ae40',
  '#ad775c',
  '#fdb846',
  '#d95759',
  '#bb9ad8',
  '#e26f44',
  '#e68640',
  '#6db580',
  '#9a63a5',
  '#56b87d',
  '#749fea',
  '#a184df',
  '#95695c',
];
const oval = (x: number, y: number, a: number, b: number, c: string) =>
  '<ellipse cx="' +
  x +
  '" cy="' +
  y +
  '" rx="' +
  a +
  '" ry="' +
  b +
  '" fill="' +
  c +
  '"/>';
const path = (d: string, c: string, w = 0) =>
  '<path d="' +
  d +
  '" ' +
  (w
    ? 'fill="none" stroke="' +
      c +
      '" stroke-linecap="round" stroke-width="' +
      w +
      '"'
    : 'fill="' + c + '"') +
  '/>';
const spin = (n: number, part: string) =>
  Array.from(
    { length: n },
    (_, i) => '<g transform="rotate(' + (360 * i) / n + ')">' + part + '</g>',
  ).join('');
const ink = '#23445b',
  star = 'M0 -12L3 -4L12 -3L5 3L7 12L0 7L-7 12L-5 3L-12 -3L-3 -4Z';
export function accessory(i: number) {
  const c = colors[i],
    leaf = path('M0 1Q-16 0 -13 -12Q1 -12 0 1M0 1Q15 1 13 -12Q0 -12 0 1', c),
    flower = spin(5, oval(0, -7, 4, 6, c)) + oval(0, 0, 4, 4, '#fff3a6'),
    ball = oval(0, 0, 10, 10, c) + oval(-3, -3, 3, 2, '#ffffffaa'),
    fruit = ball + path('M0 -9Q1 -17 10 -15Q9 -8 0 -9', '#55aa70'),
    ears = [2, 6, 12, 18].includes(i);
  let charm = [
    leaf,
    fruit,
    '',
    path(star, c),
    spin(3, oval(0, -5, 6, 6, c)),
    oval(0, 1, 15, 6, 'white') + oval(0, -4, 8, 8, 'white'),
    '',
    flower,
    spin(8, path('M0 -10V-14', c, 2.4)) + ball,
    ball + path('M-9 -3H9M-8 4H8', ink, 3),
    path('M5 -12A12 12 0 1 0 12 5Q-4 5 5 -12', c),
    path('M-7 3L0 -11L7 3', '#59a469', 2) +
      oval(-7, 4, 6, 6, c) +
      oval(7, 4, 6, 6, c),
    '',
    leaf,
    oval(-7, 0, 7, 10, c) + oval(7, 0, 7, 10, c) + oval(0, 0, 4, 4, 'white'),
    spin(6, path('M0 0V-12M-4 -9L0 -6L4 -9', c, 2)),
    path('M-10 -11L-4 -6L0 -13L5 -6L10 -11Q11 13 0 10Q-11 13 -10 -11', c),
    oval(0, 0, 8, 12, c),
    '',
    flower,
    fruit,
    spin(6, oval(0, -9, 3.8, 3.8, c)),
    path('M-12 0Q0 -15 9 -2L16 -1L8 3Q0 15 -12 0', c) +
      oval(4, -2, 1.6, 1.6, ink),
    spin(5, path('M0 0L-4 -8L0 -14L4 -8Z', c)),
    path('M-13 -4H13Q0 24 -13 -4', c) + path('M-9 -2H9Q0 15 -9 -2', '#fa8b91'),
    fruit,
    spin(4, oval(0, -6, 5, 6, c)),
    ball + oval(10, -11, 5, 5, c),
    oval(-7, -3, 7, 8, c) + oval(7, -3, 7, 8, c) + oval(0, 3, 3, 8, ink),
    path('M-10 -8H9V7Q0 14 -10 7Z', c) + path('M10 -5Q21 0 10 4', c, 3),
  ][i];
  let a = '';
  for (const s of [-1, 1])
    if (ears)
      a +=
        '<g transform="translate(' +
        s * 23 +
        ' -71) rotate(' +
        s * 23 +
        ')">' +
        (i === 6
          ? path('M-11 8L0 -17L11 8Z', c)
          : oval(0, 0, 10, i === 2 ? 22 : 11, c)) +
        oval(0, 0, 5, i === 2 ? 16 : 6, '#ffd3c7') +
        '</g>';

  const svg = (parts: string) =>
    '<svg xmlns="http://www.w3.org/2000/svg" width="140" height="150" viewBox="-70 -125 140 150">' +
    parts +
    '</svg>';
  return {
    back: svg(a),
    front: svg(
      '<g transform="translate(' +
        (i % 2 ? 19 : -19) +
        ' -78)">' +
        charm +
        '</g>',
    ),
  };
}
