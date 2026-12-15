import {
  makeBackup,
  parseBackup,
  restoredState,
} from '../src/utils/hydrationBackup';
import { useHydrationStore as store } from '../src/store/hydrationStore';

jest.mock('react-native-mmkv', () => ({
  createMMKV: () => ({
    getString: jest.fn(),
    set: jest.fn(),
    remove: jest.fn(),
  }),
}));

const now = new Date(2026, 11, 13, 13);
function example() {
  const s = store.getState();
  return makeBackup(
    {
      ...s,
      dayKey: '2026-12-13',
      baseGoal: 2400,
      dailyGoalMl: 3300,
      heatBoost: true,
      workoutBoost: true,
      goals: { '2026-12-13': 3300, '2026-12-11': 2100 },
      earnedMilestones: [30],
      vessels: [{ label: 'Steel', ml: 625, icon: 'flask' }],
      reminders: {
        ...s.reminders,
        intervalMinutes: 120,
        quietHoursStart: '23:30',
      },
      gyroEnabled: false,
      hapticsEnabled: false,
      theme: 'dark',
      logs: [
        {
          id: 'a',
          drinkType: 'soft_drink',
          loggedAt: now.toISOString(),
          amountMl: 330,
          hydrationMl: 330,
        },
        {
          id: 'b',
          drinkType: 'Tea',
          loggedAt: now.toISOString(),
          amountMl: 250,
          hydrationMl: 250,
        },
      ],
    },
    now,
  );
}

test('round-trips Sipp data with nutrients in a dated file and preserves store methods', () => {
  const { filename, json } = example();
  expect(filename).toBe('sipp-backup-2026-12-13.json');
  const data = parseBackup(json);
  expect(data.logs[0]).toMatchObject({
    sugarG: 34.98,
    caffeineMg: 29.04,
    kcal: 145.2,
  });
  expect(data.logs[1].caffeineMg).toBe(51);
  const before = store.getState();
  expect(store.getState()).toBe(before);
  const changed = jest.fn();
  const unsubscribe = store.subscribe(changed);
  try {
    store.setState(restoredState(data, now));
    expect(changed).toHaveBeenCalledTimes(1);
    expect(store.getState().getTodayIntake(now)).toBe(580);
    expect(store.getState().getTodayIntake).toBe(before.getTodayIntake);
    expect(makeBackup(store.getState(), now).json).toBe(json);
  } finally {
    unsubscribe();
    store.setState(before);
  }
});

test('older dates clear temporary boosts and retain goals and preferences', () => {
  const d = restoredState(
    parseBackup(example().json),
    new Date(2026, 11, 14, 0, 1),
  );
  expect(d).toMatchObject({
    dayKey: '2026-12-14',
    dailyGoalMl: 2400,
    workoutBoost: false,
    heatBoost: false,
    goals: { '2026-12-13': 3300 },
    reminders: { intervalMinutes: 120 },
    vessels: [{ label: 'Steel', icon: 'flask', ml: 625 }],
    gyroEnabled: false,
    hapticsEnabled: false,
  });
});

test('rejects malformed, incompatible or inconsistent data before any state mutation', () => {
  const before = store.getState();
  const data = parseBackup(example().json);
  for (const bad of [
    { version: 99 },
    { format: 'other' },
    { logs: [data.logs[0], data.logs[0]] },
    { logs: [{ ...data.logs[0], drinkType: 'unknown' }] },
    { logs: [{ ...data.logs[0], sugarG: 0 }] },
    { logs: [{ ...data.logs[0], loggedAt: 'invalid' }] },
    { goals: { '2026-02-31': 500 } },
    { baseGoal: 0 },
    { dailyGoalMl: 2400 },
    { preferences: { ...data.preferences, gyroEnabled: 'false' } },
    { reminders: { ...data.reminders, quietHoursStart: '24:30' } },
    { vessels: [{ label: 'Huge', ml: 4000, icon: 'mug' }] },
    { resetAllData: 'override' },
  ])
    expect(() => parseBackup(JSON.stringify({ ...data, ...bad }))).toThrow();
  expect(() => parseBackup('{')).toThrow();
  expect(store.getState()).toBe(before);
});

test('imports historical v1 portions without carrying over weighted ml', () => {
  const data = JSON.parse(example().json);
  data.version = 1;
  Object.assign(data.logs[0], { hydrationMl: 231, sugarG: 35.64, caffeineMg: 33 });
  expect(parseBackup(JSON.stringify(data)).logs[0]).toMatchObject({
    amountMl: 330, hydrationMl: 330, sugarG: 34.98, caffeineMg: 29.04,
  });
});
