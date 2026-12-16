import { gardenCalendar, growth } from '../src/garden/growth';
import { berries, monthly } from '../src/garden/catalog';
import { weatherEffect } from '../src/garden/weather';
const date = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12);
const seed = 31415;
const calendar = (y: number, m: number, d: number) =>
  gardenCalendar(date(y, m, d), seed);
test('monthly and weekly decks are stable and independent', () => {
  expect(
    new Set(
      Array.from(
        { length: monthly.length },
        (_, m) => calendar(2026, m + 1, 1).tree,
      ),
    ).size,
  ).toBe(monthly.length);
  expect(
    new Set(
      Array.from(
        { length: berries.length },
        (_, w) => calendar(2026, 1, w * 7 + 1).berryId,
      ),
    ).size,
  ).toBe(berries.length);
  expect(calendar(2026, 12, 31).berryId).toBe(calendar(2027, 1, 1).berryId);
  expect(calendar(2026, 12, 31).tree).not.toBe(calendar(2027, 1, 1).tree);
  expect(calendar(2027, 1, 3).berryId).not.toBe(calendar(2027, 1, 4).berryId);
  expect(calendar(2027, 1, 4).weekDay).toBe(1);
  expect(calendar(2027, 1, 4).tree).toBe(calendar(2027, 1, 3).tree);
  expect(
    [
      calendar(2027, 2, 1),
      calendar(2028, 2, 1),
      calendar(2027, 4, 1),
      calendar(2027, 5, 1),
    ].map((c) => c.days),
  ).toEqual([28, 29, 30, 31]);
});
test('daily caps and boosted goals use net logs including cross-month weeks', () => {
  const logs = [date(2026, 12, 31), date(2027, 1, 1)].map((day, i) => ({
    id: String(i),
    loggedAt: day.toISOString(),
    drinkType: 'Water' as const,
    amountMl: 2000,
    hydrationMl: 2000,
  }));
  const now = date(2027, 1, 1);
  const data = growth(now, seed, logs, { '2026-12-31': 1000 }, 3000, 4000);
  expect(data.progress).toBeCloseTo(1.5 / 7);
  expect(data.target).toBeCloseTo(0.5 / 31);
  expect(data.archive[0].growth).toBe(3);
  expect(growth(now, seed, [], {}, 3000, 3000).progress).toBe(0);
});
test('all weather families including southern autumn', () => {
  const effect = (code: number) =>
    weatherEffect(
      { weather_code: code, temperature_2m: 20, wind_speed_10m: 4, is_day: 1 },
      3,
      true,
    );
  expect([0, 2, 45, 51, 61, 65, 71, 95, 99].map(effect)).toEqual([
    'Autumn',
    'Clouds',
    'Fog',
    'Drizzle',
    'Rain',
    'Heavy rain',
    'Snow',
    'Thunderstorm',
    'Hail',
  ]);
});
test('thirsty through exactly half of effective goal, independent from dormancy', () => {
  const today = date(2026, 12, 15);
  const check = (ml: number) =>
    growth(
      today,
      seed,
      ml
        ? [
            {
              id: '1',
              loggedAt: today.toISOString(),
              drinkType: 'Water',
              amountMl: ml,
              hydrationMl: ml,
            },
          ]
        : [],
      {},
      3000,
      3500,
    );
  expect([0, 1, 1749, 1750, 1751, 3500].map((ml) => check(ml).thirsty)).toEqual(
    [true, true, true, true, false, false],
  );
  expect(
    [0, 874, 875, 1749, 1750, 2624, 2625, 3499, 3500, 4000].map(
      (ml) => check(ml).stage,
    ),
  ).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
  expect(check(0).dormant).toBe(false);
  expect(new Set([...monthly, ...berries]).size).toBe(288);
});

test('garden labels respect measured conditions during a decorative event', () => {
  const { sceneWeather, observedLabel } =
    require('../src/garden/weather') as typeof import('../src/garden/weather');
  const event = { stage: 'Gathering', effect: 'Spring' } as NonNullable<
    import('../src/garden/events').GardenEvent
  >;
  expect(sceneWeather('Rain', event, 'Fog')).toBe('Rain');
  expect(sceneWeather(undefined, event, 'Fog')).toBe('Spring');
  expect(sceneWeather(undefined, null, 'Fog')).toBe('Fog');
  expect(
    observedLabel({
      weather_code: 48,
      is_day: 1,
      temperature_2m: 1,
      wind_speed_10m: 0,
    }),
  ).toBe('Rime fog');
});
