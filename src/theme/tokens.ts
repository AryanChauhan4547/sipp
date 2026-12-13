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
export const DRINK_CATALOG = {
  Water: { color: '#4A8BAE', badge: '#DCEBF3', factor: 1 },
  Milk: { color: '#DFCEB9', badge: '#F4EDE3', factor: 1.1 },
  Electrolytes: { color: '#74A892', badge: '#E3F0EA', factor: 1.2 },
  Coffee: { color: '#BA7B57', badge: '#F5E6DD', factor: 0.8 },
  Tea: { color: '#D6A566', badge: '#F6ECD9', factor: 0.9 },
} as const;
export const drinks = Object.keys(
  DRINK_CATALOG,
) as (keyof typeof DRINK_CATALOG)[];
export const waterGradient = ['#86B8D4', '#4A8BAE'];
