import { selected, selectedFace } from '../src/motion/selectedFace';
it('rotates only the chosen gallery IDs, with one stable face per local day', () => {
  const start = '2026-12-15';
  const deck = Array.from({ length: 438 }, (_, i) => {
    const day = new Date(Date.UTC(2026, 11, 15 + i)).toISOString().slice(0, 10);
    const face = selectedFace(day, 713, start);
    expect(selectedFace(day, 713, start)).toEqual(face);
    return face.collection + '-' + face.number;
  });
  expect(selected.length).toBe(219);
  expect(new Set(deck.slice(0, 219)).size).toBe(219);
  expect(new Set(deck.slice(219))).toEqual(new Set(deck.slice(0, 219)));
  expect(deck.slice(219)).not.toEqual(deck.slice(0, 219));
  expect(deck[218]).not.toBe(deck[219]);
  expect(deck).not.toContain('N-13');
  expect(deck).not.toContain('C-1');
  expect(deck).toContain('D-11');
  expect(deck).not.toContain("C-113");
  for (let i = 1; i <= 120; i++) expect(deck).toContain("D-" + i);
  expect(selected.filter(item=>item.collection==='N')).toHaveLength(29);
  expect(selected.filter(item=>item.collection==='C')).toHaveLength(70);
});
