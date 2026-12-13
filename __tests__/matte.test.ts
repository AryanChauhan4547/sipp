import {
  completion,
  mood,
  getDailyDrinkBreakdown,
  permissionLabel,
} from '../src/store/summary';
import { calculateHydration, type DrinkType } from '../src/store/hydrationMath';
import { pourMl } from '../src/motion/springs';
test('moods respect the goal and temporary wink', () => {
  expect([0, 0.249, 0.25, 0.75, 0.999, 1, 1.1].map((n) => mood(n))).toEqual([
    'thirsty',
    'thirsty',
    'happy',
    'happy',
    'happy',
    'goal',
    'goal',
  ]);
  expect(mood(1, true)).toBe('playful');
});
test('mix uses local days, raw shares, net hydration and caffeine', () => {
  function entry(drinkType: DrinkType, day = 2) {
    return {
      id: drinkType + day,
      drinkType,
      amountMl: 250,
      hydrationMl: calculateHydration(250, drinkType),
      loggedAt: new Date(2026, 0, day, 0, 0).toISOString(),
    };
  }
  const logs = [
    entry('Milk'),
    entry('Tea'),
    entry('Coffee'),
    entry('Water', 3),
  ];
  const d = getDailyDrinkBreakdown(logs, '2026-01-02');
  expect(d).toMatchObject({ rawMl: 750, effectiveMl: 700, caffeineMg: 135 });
  expect(d.mix.reduce((a, r) => a + r.percent, 0)).toBe(100);
  expect(getDailyDrinkBreakdown(logs, '2026-01-03').rawMl).toBe(250);
  expect(
    getDailyDrinkBreakdown(logs, '2026-01-04').mix.every((m) => !m.percent),
  ).toBe(true);
});
test('unknown hardware is not treated as permission denial', () => {
  expect(
    [true, false, null].map((v) => permissionLabel(v, 'Allowed', 'Turn On')),
  ).toEqual(['Allowed', 'Turn On', 'Unavailable']);
  expect(permissionLabel(false, 'Unrestricted', 'Fix Now')).toBe('Fix Now');
});
test('pour accelerates independently of frame frequency', () => {
  expect(pourMl(0.3)).toBe(24);
  expect(pourMl(3) - pourMl(2)).toBe(300);
});
it('matches the reference volume, net hydration and goal percentage', () => {
  expect(completion(1850, 1895, 3000)).toBe(62);
  expect(completion(3000, 2600, 3000)).toBe(99);
  expect(completion(2900, 3010, 3000)).toBe(100);
});
