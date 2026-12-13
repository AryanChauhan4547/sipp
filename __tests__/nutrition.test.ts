import { getDailyDrinkBreakdown } from '../src/store/summary';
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
  expect(soda.hydrationMl).toBe(231);
  expect(caffeine(soda)).toBe(33);
  expect(highlight(soda.drinkType, 330, true)).toBe(
    'High Sugar 36 g · 139 kcal',
  );
  expect(hydrationCsv([soda])).toBe(
    'loggedAt,drinkType,rawMl,effectiveMl,caffeineMg,sugarG,proteinG,sodiumMg,kcal\r\n' +
      soda.loggedAt +
      ',soft_drink,330,231,33,35.64,0,19.8,138.6',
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
    caffeineMg: 108,
    sugarG: 37.64,
    proteinG: 4,
    sodiumMg: 219.8,
    kcal: 228.6,
    highSugar: true,
    highCaffeine: false,
  });
  expect(day.mix.find((m) => m.type === 'soft_drink')).toMatchObject({
    net: 231,
    ml: 330,
    sugarG: 35.64,
    caffeineMg: 33,
  });
  expect(getDailyDrinkBreakdown(logs, '2026-01-02')).toMatchObject({
    rawMl: 0,
    sugarG: 0,
    caffeineMg: 0,
    highSugar: false,
  });
});
test('thresholds are strict and evaluated before display rounding', () => {
  const exact = [
    nutrition('soft_drink', 250),
    nutrition('Electrolytes', 187.5),
    nutrition('Coffee', 700),
    nutrition('Tea', 50),
  ];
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
