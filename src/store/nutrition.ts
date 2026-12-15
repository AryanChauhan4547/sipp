import type { DrinkType, HydrationLog } from './hydrationMath';
import { DRINK_CATALOG } from '../theme/tokens';

// sugarG measures added sugar, excluding naturally occurring lactose.
const nutrients = [
  'caffeineMg',
  'sugarG',
  'proteinG',
  'sodiumMg',
  'kcal',
] as const;
type Nutrition = Record<(typeof nutrients)[number], number>;

export function nutrition(type: DrinkType, rawMl: number): Nutrition {
  const d = DRINK_CATALOG[type];
  return {
    caffeineMg: (d.caffeineMg * rawMl) / 250,
    sugarG: (d.sugarG * rawMl) / 250,
    proteinG: (d.proteinG * rawMl) / 250,
    sodiumMg: (d.sodiumMg * rawMl) / 250,
    kcal: (d.kcal * rawMl) / 250,
  };
}

export function dailyNutrition(mix: readonly Nutrition[]) {
  const totals = nutrition('Water', 0);
  // Round only after aggregation.
  for (const key of nutrients)
    totals[key] =
      Math.round(mix.reduce((sum, m) => sum + m[key], 0) * 1000) / 1000;
  return {
    ...totals,
    highSugar: totals.sugarG > 30,
    highCaffeine: totals.caffeineMg > 300,
  };
}

export const displayAmount = (n: number) =>
  n > 0 && n < 1 ? '<1' : String(Math.round(n));

export function highlight(type: DrinkType, ml: number, preview = false) {
  const n = nutrition(type, ml);
  switch (type) {
    case 'Water':
      return DRINK_CATALOG.Water.tag;
    case 'soft_drink':
      return (
        (n.sugarG > 30 ? 'High sugar ~' : 'Added sugar ~') +
        displayAmount(n.sugarG) +
        ' g' +
        (preview ? ' · ~' + displayAmount(n.kcal) + ' kcal' : '')
      );
    case 'Milk':
      return 'Protein ~' + displayAmount(n.proteinG) + ' g' + (preview ? ' · ~' + displayAmount(n.kcal) + ' kcal' : '');
    case 'Electrolytes':
      return 'Sodium ~' + displayAmount(n.sodiumMg) + ' mg';
    case 'Tea':
    case 'Coffee':
      return 'Caffeine ~' + displayAmount(n.caffeineMg) + ' mg';
  }
}

export function hydrationCsv(logs: readonly HydrationLog[]) {
  return [
    ['loggedAt', 'drinkType', 'rawMl', 'effectiveMl', ...nutrients].join(','),
    ...logs.map((l) => {
      const n = nutrition(l.drinkType, l.amountMl);
      return [
        l.loggedAt,
        l.drinkType,
        l.amountMl,
        l.hydrationMl,
        ...nutrients.map((k) => n[k]),
      ].join(',');
    }),
  ].join('\r\n');
}
