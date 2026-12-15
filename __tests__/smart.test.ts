import {
  getExpectedPaceMl,
  caffeine,
  late,
  challenges,
  breakdown,
} from '../src/store/smart';
it('computes pace across midnight', () => {
  expect(
    getExpectedPaceMl(new Date(2026, 1, 2, 0), '20:00', '04:00', 3000),
  ).toBe(1500);
});
it('tracks caffeine, cutoff and separate net totals', () => {
  const now = new Date(2026, 1, 2, 15);
  const log = {
    id: 'a',
    loggedAt: now.toISOString(),
    drinkType: 'Coffee' as const,
    amountMl: 250,
    hydrationMl: 250,
  };
  expect(caffeine(log)).toBe(101);
  expect(late(log, '22:00', 7)).toBe(true);
  expect(late(log, '22:00', 6)).toBe(false);
  expect(breakdown([log])).toContainEqual({
    type: 'Coffee',
    ml: 250,
    net: 250,
  });
  expect(challenges([log], 7, '22:00', 7, now).map((c) => c.value)).toEqual([
    0, 7, 7, 0,
  ]);
});
