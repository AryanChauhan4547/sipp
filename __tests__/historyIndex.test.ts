import {
  aggregateHistory,
  getDailyIntake,
  getLocalDateKey,
  historyIndex,
  type HydrationLog,
} from '../src/store/hydrationMath';
import { getDailyDrinkBreakdown, getDrinkBreakdowns } from '../src/store/summary';

test('reuse local dates across reads and invalidate on append and undo', () => {
  const now = new Date(2026, 1, 22, 9);
  const key = getLocalDateKey(now);
  const entry: HydrationLog = {
    id: 'a', loggedAt: now.toISOString(), amountMl: 250,
    hydrationMl: 250, drinkType: 'Water',
  };
  const logs = [entry];
  const index = historyIndex(logs);
  const next = [...logs, { ...entry, id: 'b' }];
  expect(historyIndex(logs)).toBe(index);
  expect(getDailyIntake(next, now)).toBe(500);
  expect(aggregateHistory(logs, 500, now, 1)[0].intakeMl).toBe(250);
  expect(getDailyIntake(next.slice(0, 1), now)).toBe(250);
  getDailyDrinkBreakdown(next, key).rows.pop();
  expect(getDrinkBreakdowns(next, [key, '2026-02-20']).map(d => d.rawMl)).toEqual([500, 0]);
});
