import { selected, selectedFace } from '../src/motion/selectedFace';
it('rotates only the chosen gallery IDs, with one stable face per local day', () => {
  const start = '2026-12-15';
  const deck = Array.from({ length: 220 }, (_, i) => {
    const day = new Date(Date.UTC(2026, 11, 15 + i)).toISOString().slice(0, 10);
    const face = selectedFace(day, 713, start);
    expect(selectedFace(day, 713, start)).toEqual(face);
    return face.collection + '-' + face.number;
  });
  expect(selected.length).toBe(110);
  expect(new Set(deck.slice(0, 110)).size).toBe(110);
  expect(new Set(deck.slice(110))).toEqual(new Set(deck.slice(0, 110)));
  expect(deck.slice(110)).not.toEqual(deck.slice(0, 110));
  expect(deck[109]).not.toBe(deck[110]);
  expect(deck).not.toContain('N-13');
  expect(deck).not.toContain('C-1');
  expect(deck).not.toContain('D-11');
});
