import {
  getLocalDateKey,
  type HydrationLog,
  DRINK_TYPES,
  type DrinkType,
} from './hydrationMath';
export const defaults = {
  onboardingCompleted: false,
  weightKg: 70,
  activity: 1,
  baseGoal: 3000,
  workoutBoost: false,
  heatBoost: false,
  goals: {} as Record<string, number>,
  caffeineHours: 7,
  smartResetOnLog: true,
  hapticsEnabled: true,
  soundEnabled: false,
  gyroEnabled: true,
  liveEnabled: true,
  vessels: ['Glass', 'Bottle', 'Gym Shaker', 'Desk Bottle'].map((label, i) => ({
    label,
    ml: [250, 500, 700, 1000][i],
    icon: ['◫', '▯', '◇', '▥'][i],
  })),
};
export type Preferences = typeof defaults;
const mins = (time: string) =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const span = (a: number, b: number) => (b - a + 1440) % 1440;
export function estimate(
  weight: number,
  activity: number,
  wake: string,
  sleep: string,
) {
  return Math.max(
    1000,
    Math.min(
      4000,
      Math.round(
        (weight * 30 +
          activity * 250 +
          (span(mins(wake), mins(sleep)) / 60 - 16) * 40) /
          100,
      ) * 100,
    ),
  );
}
export function getExpectedPaceMl(
  now: Date,
  wake: string,
  sleep: string,
  goal: number,
) {
  const m = now.getHours() * 60 + now.getMinutes(),
    w = mins(wake),
    s = mins(sleep);
  if (w === s) return 0;
  if (w < s && m < w) return 0;
  return Math.round(goal * Math.min(1, span(w, m) / span(w, s)));
}
export const caffeine = (l: HydrationLog) =>
  (l.amountMl *
    (l.drinkType === 'Coffee' ? 95 : l.drinkType === 'Tea' ? 40 : 0)) /
  250;
export function late(l: HydrationLog, sleep: string, hours: number) {
  const d = new Date(l.loggedAt);
  return (
    caffeine(l) > 0 &&
    span(d.getHours() * 60 + d.getMinutes(), mins(sleep)) <= hours * 60
  );
}
export function breakdown(logs: HydrationLog[]) {
  return (Object.keys(DRINK_TYPES) as DrinkType[]).map((type) => {
    const rows = logs.filter((l) => l.drinkType === type);
    return {
      type,
      ml: rows.reduce((n, l) => n + l.amountMl, 0),
      net: rows.reduce((n, l) => n + l.hydrationMl, 0),
    };
  });
}
export function challenges(
  logs: HydrationLog[],
  streak: number,
  sleep: string,
  hours: number,
  now = new Date(),
) {
  const consecutive = (
    ok: (rows: HydrationLog[]) => boolean,
    limit: number,
  ) => {
    let count = 0;
    const cursor = new Date(now);
    for (
      let i = 0;
      i <= limit && count < limit;
      i++, cursor.setDate(cursor.getDate() - 1)
    ) {
      const rows = logs.filter(
        (l) =>
          getLocalDateKey(new Date(l.loggedAt)) === getLocalDateKey(cursor),
      );
      if (rows.length && ok(rows)) count++;
      else if (i) break;
    }
    return count;
  };
  return [
    {
      name: 'Morning 500 ml Club',
      value: consecutive(
        (rows) =>
          rows.reduce(
            (n, l) =>
              n + (new Date(l.loggedAt).getHours() < 12 ? l.hydrationMl : 0),
            0,
          ) >= 500,
        7,
      ),
      max: 7,
    },
    { name: '7-Day Streak', value: Math.min(streak, 7), max: 7 },
    { name: 'Hydration Master', value: Math.min(streak, 14), max: 14 },
    {
      name: 'Zero Late Caffeine',
      value: consecutive((rows) => !rows.some((l) => late(l, sleep, hours)), 5),
      max: 5,
    },
  ];
}
