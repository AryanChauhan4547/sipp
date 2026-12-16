import { historyIndex, getLocalDateKey, type HydrationLog } from './hydrationMath';
import { nutrition, dailyNutrition } from './nutrition';
import { breakdown } from './smart';
export function mood(progress: number, playing = false) {
  'worklet';
  return playing
    ? 'playful'
    : progress >= 1
      ? 'goal'
      : progress >= 0.25
        ? 'happy'
        : 'thirsty';
}
export function getDailyDrinkBreakdown(
  logs: HydrationLog[],
  date: string = getLocalDateKey(new Date()),
) {
  return summarizeRows(historyIndex(logs).rows.get(date)?.slice() ?? []);
}

// Bucket visible dates in a single pass, keeping the original order within each day.
export function getDrinkBreakdowns(
  logs: readonly HydrationLog[],
  dates: string[],
) {
  const { rows } = historyIndex(logs);
  return dates.map((date) => summarizeRows(rows.get(date)?.slice() ?? []));
}

function summarizeRows(rows: HydrationLog[]) {
  const rawMl = rows.reduce((v, l) => v + l.amountMl, 0);
  const effectiveMl = rows.reduce((v, l) => v + l.hydrationMl, 0);
  const mix = breakdown(rows).map((r) => ({
    ...r,
    ...nutrition(r.type, r.ml),
    ratio: rawMl ? r.ml / rawMl : 0,
    percent: rawMl ? Math.floor((100 * r.ml) / rawMl) : 0,
  }));
  const missing = 100 - mix.reduce((a, r) => a + r.percent, 0);
  if (rawMl)
    [...mix]
      .sort((a, b) => (b.ratio - a.ratio) * 100 + a.percent - b.percent)
      .slice(0, missing)
      .forEach((r) => r.percent++);
  return {
    rawMl,
    effectiveMl,
    rows,
    mix,
    ...dailyNutrition(mix),
  };
}
export type Mix = ReturnType<typeof getDailyDrinkBreakdown>['mix'];
export function permissionLabel(
  on: boolean | null,
  allowed: string,
  off: string,
) {
  return on === null ? 'Unavailable' : on ? allowed : off;
}

// Avoid rounding up to 100% before the last ml.
export function completion(raw: number, net: number, goal: number) {
  'worklet';
  return net >= goal ? 100 : Math.min(99, Math.round((raw * 100) / goal));
}
