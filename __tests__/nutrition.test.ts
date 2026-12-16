import {
  getDailyDrinkBreakdown,
  getDrinkBreakdowns,
} from '../src/store/summary';
import {
  dailyNutrition,
  highlight,
  hydrationCsv,
  nutrition,
} from '../src/store/nutrition';
import { calculateHydration, type DrinkType } from '../src/store/hydrationMath';
import { defaultVessels, resolveVesselIcon } from '../src/store/vessels';
import { caffeine } from '../src/store/smart';

function entry(drinkType: DrinkType, amountMl: number) {
  return {
    id: drinkType,
    drinkType,
    amountMl,
    hydrationMl: calculateHydration(amountMl, drinkType),
    loggedAt: new Date(2026, 0, 1, 12).toISOString(),
  };
}
test('soft drink uses raw serving size in logs, preview and CSV', () => {
  const soda = entry('soft_drink', 330);
  expect(soda.hydrationMl).toBe(330);
  expect(caffeine(soda)).toBe(29.04);
  expect(highlight(soda.drinkType, 330, true)).toBe(
    'High sugar ~35 g · ~145 kcal',
  );
  expect(hydrationCsv([soda])).toBe(
    'loggedAt,drinkType,rawMl,effectiveMl,caffeineMg,sugarG,proteinG,sodiumMg,kcal\r\n' +
      soda.loggedAt +
      ',soft_drink,330,330,29.04,34.98,0,28.05,145.2',
  );
});
test('mix combines servings by drink on the selected day without rounding each log', () => {
  const logs = [
    entry('soft_drink', 100),
    entry('soft_drink', 230),
    entry('Coffee', 150),
    entry('Tea', 100),
    entry('Milk', 125),
    entry('Electrolytes', 125),
    entry('Water', 500),
  ];
  const day = getDailyDrinkBreakdown(logs, '2026-01-01');
  expect(day).toMatchObject({
    rawMl: 1330,
    caffeineMg: 110.04,
    sugarG: 42.23,
    proteinG: 4,
    sodiumMg: 115.8,
    kcal: 256.35,
    highSugar: true,
    highCaffeine: false,
  });
  expect(day.mix.find((m) => m.type === 'soft_drink')).toMatchObject({
    net: 330,
    ml: 330,
    sugarG: 34.98,
    caffeineMg: 29.04,
  });
  expect(getDailyDrinkBreakdown(logs, '2026-01-02')).toMatchObject({
    rawMl: 0,
    sugarG: 0,
    caffeineMg: 0,
    highSugar: false,
  });
});
test('thresholds are strict and evaluated before display rounding', () => {
  const exact = [{ ...nutrition('Water', 250), sugarG: 30, caffeineMg: 300 }];
  expect(dailyNutrition(exact)).toMatchObject({
    sugarG: 30,
    caffeineMg: 300,
    highSugar: false,
    highCaffeine: false,
  });
  expect(dailyNutrition([...exact, nutrition('soft_drink', 1)])).toMatchObject({
    highSugar: true,
    highCaffeine: true,
  });
});
test('vessel presets and legacy icons stay usable', () => {
  expect(defaultVessels.map((v) => v.ml)).toEqual([
    250, 500, 750, 1000, 150, 350, 600, 330,
  ]);
  expect(
    ['\u25EB', '\u25AF', '\u25C7', '\u25A5'].map(resolveVesselIcon),
  ).toEqual(['glass', 'bottle', 'shaker', 'desk']);
});

test.each([
  'Water',
  'Milk',
  'Electrolytes',
  'Tea',
  'Coffee',
  'soft_drink',
] as const)(
  '%s counts measured volume and scales every estimate with the serving',
  (type) => {
    const sample = nutrition(type, 250);
    for (const ml of [90, 150, 170, 250, 300, 330, 500]) {
      expect(calculateHydration(ml, type)).toBe(ml);
      const scaled = nutrition(type, ml);
      for (const key of Object.keys(sample) as Array<keyof typeof sample>) {
        expect(scaled[key]).toBeCloseTo((sample[key] * ml) / 250, 7);
      }
    }
  },
);

it('groups visible days once and preserves local midnight, empty days and log order', () => {
  const logs = [
    entry('Milk', 125),
    entry('Water', 250),
    entry('Tea', 150),
    entry('Coffee', 90),
  ].map((log, i) => ({
    ...log,
    loggedAt: new Date(2026, 0, 1, 0, [-1, 0, 1, 4500][i]).toISOString(),
  }));
  const days = ['2025-12-31', '2026-01-01', '2026-01-02'];
  const grouped = getDrinkBreakdowns(logs, days);
  expect(grouped).toEqual(days.map((d) => getDailyDrinkBreakdown(logs, d)));
  expect(grouped.map((g) => g.rawMl)).toEqual([125, 400, 0]);
});
