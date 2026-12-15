import { dailyFace } from '../src/motion/faces';
import { dailyMotion, gesturePose, milestone } from '../src/motion/daily';
import { growth } from '../src/garden/growth';
import { gardenSky } from '../src/garden/weather';

test('five face bands follow the exact quarter thresholds', () => {
  expect(
    [0, 0.24999, 0.25, 0.49, 0.5, 0.7499, 0.75, 0.9999, 1, 1.2].map(milestone),
  ).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
});
test('120 different daily gesture and motif pairs before rotation', () => {
  const pairs = new Set<string>();
  for (let day = 0; day < 120; day++) {
    const key = new Date(Date.UTC(2026, 11, 1 + day))
      .toISOString()
      .slice(0, 10);
    const pair = dailyMotion(key, 345);
    pairs.add(JSON.stringify(pair));
    expect(gesturePose(pair.gesture, 0.23).every(Number.isFinite)).toBe(true);
  }
  expect(pairs.size).toBe(120);
});
test('garden rests after a full missed day and revives with a new log', () => {
  const day = (d: number) => new Date(2026, 11, d, 12);
  const entry = (d: number) => ({
    id: String(d),
    drinkType: 'Water' as const,
    amountMl: 500,
    hydrationMl: 500,
    loggedAt: day(d).toISOString(),
  });
  const inspect = (d: number, dates: number[]) =>
    growth(day(d), 123, dates.map(entry), {}, 3000, 3000);
  expect(inspect(1, []).target).toBe(0);
  expect(inspect(2, [1]).dormant).toBe(false);
  const bare = inspect(3, [1]);
  expect(bare.dormant).toBe(true);
  expect(bare.reviving).toBe(false);
  expect(inspect(3, [1, 3]).reviving).toBe(true);
  expect(inspect(3, [3]).reviving).toBe(false);
  expect(inspect(3, [2, 3]).reviving).toBe(false);
  expect(bare.target).toBe(inspect(1, [1]).target);
  expect(inspect(3, [1, 3]).dormant).toBe(false);
  expect(inspect(3, [1, 3]).week[3]).toBeCloseTo(1 / 6);
});
test('offline skies rotate without requesting location', () => {
  const at = (hour: number) => gardenSky(new Date(2026, 3, 5, hour), 45);
  expect(at(0)).toBe(at(3));
  expect(at(4)).not.toBe(at(3));
});
test('face geometry is stable for the local date and shuffled without repeats across leap day', () => {
  const faces = (seed: number) =>
    Array.from({ length: 120 }, (_, i) => {
      const key = new Date(Date.UTC(2027, 11, 31 + i))
        .toISOString()
        .slice(0, 10);
      return JSON.stringify(dailyFace(key, seed));
    });
  const deck = faces(71);
  expect(new Set(deck).size).toBe(120);
  expect(faces(71)).toEqual(deck);
  expect(faces(72)).not.toEqual(deck);
});
