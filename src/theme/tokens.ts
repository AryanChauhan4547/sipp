export const matte = {
  background: '#FAFBF9',
  surface: '#FFFFFF',
  line: '#E7ECE9',
  ink: '#16232B',
  inkMuted: '#66757D',
  slate: '#273A46',
  radius: 18,
  allowed: ['#E4F0E8', '#2F6B45'],
  action: ['#FDF2E9', '#B05E27'],
} as const;
// Nutrition estimates are per 250 ml of the original drink. Sugar means added sugar.
const base = { caffeineMg: 0, sugarG: 0, proteinG: 0, sodiumMg: 0, kcal: 0 };
export const DRINK_CATALOG = {
  Water: {
    ...base,
    label: 'Water',
    color: '#4A8BAE',
    badge: '#DCEBF3',
    factor: 1,
    tag: 'Pure hydration',
  },
  Milk: {
    ...base,
    label: 'Milk',
    color: '#DFCEB9',
    badge: '#F4EDE3',
    factor: 1,
    proteinG: 8,
    sodiumMg: 103,
    kcal: 155,
  },
  Electrolytes: {
    ...base,
    label: 'Electrolytes',
    color: '#74A892',
    badge: '#E3F0EA',
    factor: 1,
    sugarG: 14.5,
    sodiumMg: 72.5,
    kcal: 62.5,
  },
  Coffee: {
    ...base,
    label: 'Coffee',
    color: '#BA7B57',
    badge: '#F5E6DD',
    factor: 1,
    caffeineMg: 101,
    kcal: 2,
  },
  Tea: {
    ...base,
    label: 'Tea',
    color: '#D6A566',
    badge: '#F6ECD9',
    factor: 1,
    caffeineMg: 51,
    kcal: 3,
  },
  soft_drink: {
    ...base,
    label: 'Soft Drink',
    color: '#C96D68',
    badge: '#F8E5E4',
    factor: 1,
    caffeineMg: 22,
    sugarG: 26.5,
    sodiumMg: 21.25,
    kcal: 110,
  },
} as const;
export const drinks = Object.keys(
  DRINK_CATALOG,
) as (keyof typeof DRINK_CATALOG)[];
export const waterGradient = ['#86B8D4', '#4A8BAE'];
