import { getLocalDateKey, type HydrationLog } from '../store/hydrationMath';
import { berries, monthly } from './catalog';

import { pick } from '../motion/deck';
export function gardenCalendar(date: Date, seed: number) {
  const y = date.getFullYear(),
    m = date.getMonth(),
    day = date.getDate();
  // Use calendar ordinals, so DST cannot move the Monday boundary.
  const ordinal = Date.UTC(y, m, day) / 86400000;
  return {
    month: m,
    day,
    days: new Date(y, m + 1, 0).getDate(),
    weekDay: ((date.getDay() + 6) % 7) + 1,
    tree: pick(monthly.length, seed, y * 12 + m),
    berryId: pick(
      berries.length,
      seed ^ 0x53697070,
      Math.floor((ordinal - 4) / 7),
    ),
  };
}
export function growth(
  date: Date,
  seed: number,
  logs: readonly HydrationLog[],
  goals: Record<string, number>,
  base: number,
  todayGoal: number,
) {
  const cal = gardenCalendar(date, seed);
  const totals = new Map<string, number>();
  const key = getLocalDateKey(date);
  for (const log of logs) {
    const day = getLocalDateKey(new Date(log.loggedAt));
    if (day <= key) totals.set(day, (totals.get(day) ?? 0) + log.hydrationMl);
  }
  const stamp = (offset: number) =>
    getLocalDateKey(new Date(date.getFullYear(), cal.month, cal.day - offset));
  // Midnight alone never kills a plant. Wait for an entire missed calendar day.
  const dormant = totals.size > 0 && !totals.has(key) && !totals.has(stamp(1));
  const week = Array.from({ length: 7 }, (_, index) => {
    const day = stamp(cal.weekDay - 1 - index);
    return Math.min(
      1,
      (totals.get(day) ?? 0) /
        Math.max(1, day === key ? todayGoal : (goals[day] ?? base)),
    );
  });
  let target = 0,
    progress = 0,
    health = 0.55;
  const past = new Map<string, number>();
  for (const [day, ml] of totals) {
    const fraction = Math.min(
      1,
      ml / Math.max(1, day === key ? todayGoal : (goals[day] ?? base)),
    );
    const month = day.slice(0, 7);
    if (month === key.slice(0, 7)) target += fraction / cal.days;
    else past.set(month, (past.get(month) ?? 0) + fraction);
  }
  for (let i = 0; i < cal.weekDay; i++) {
    const day = getLocalDateKey(
      new Date(date.getFullYear(), cal.month, cal.day - i),
    );
    const value = Math.min(
      1,
      (totals.get(day) ?? 0) /
        Math.max(1, i === 0 ? todayGoal : (goals[day] ?? base)),
    );
    progress += value / 7;
    if (i === 0) health = 0.55 + 0.45 * value;
  }
  const archive = Array.from(past, ([month, sum]) => {
    const [y, m] = month.split('-').map(Number);
    const old = gardenCalendar(new Date(y, m - 1, 1), seed);
    return {
      month,
      // Keep fruit names from the original 84-tree archive before this release.
      name: monthly[
        month < '2026-12' ? pick(84, seed, y * 12 + m - 1) : old.tree
      ],
      growth: Math.round((100 * sum) / old.days),
    };
  }).sort((a, b) => b.month.localeCompare(a.month));
  return {
    ...cal,
    target,
    progress,
    health: dormant ? 0.08 : health,
    dormant,
    stage: Math.min(
      4,
      Math.floor((4 * (totals.get(key) ?? 0)) / Math.max(1, todayGoal)),
    ),
    thirsty: (totals.get(key) ?? 0) * 2 <= todayGoal,
    reviving: totals.size > 1 && totals.has(key) && !totals.has(stamp(1)),
    week,
    ml: totals.get(key) ?? 0,
    archive,
  };
}
