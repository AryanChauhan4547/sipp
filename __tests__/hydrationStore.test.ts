import {
  registerResetCleanup,
  DEFAULT_REMINDER_SETTINGS,
  useHydrationStore,
} from '../src/store/hydrationStore';
import { getLocalDateKey } from '../src/store/hydrationMath';

jest.mock('react-native-mmkv', () => ({
  createMMKV: () => ({
    getString: jest.fn(() => undefined),
    set: jest.fn(),
    remove: jest.fn(),
  }),
}));

describe('hydration store', () => {
  beforeEach(() => {
    useHydrationStore.getState().resetAllData();
    useHydrationStore.setState({
      dailyGoalMl: 3000,
      logs: [],
      dayKey: getLocalDateKey(new Date()),
      earnedMilestones: [],
      reminders: DEFAULT_REMINDER_SETTINGS,
      theme: 'system',
    });
  });

  it('starts with a 3000 ml goal and configured drink reminders', () => {
    const state = useHydrationStore.getState();
    expect(state.dailyGoalMl).toBe(3000);
    expect(state.reminders).toEqual({
      enabled: true,
      intervalMinutes: 60,
      quietHoursEnabled: true,
      quietHoursStart: '22:00',
      quietHoursEnd: '07:00',
      autoPauseAtGoal: true,
    });
  });

  it('adds timestamped, multiplier-adjusted logs and supports undo and delete', () => {
    const timestamp = new Date(2026, 11, 12, 9, 30);
    const id = useHydrationStore.getState().addDrink('Milk', 250, timestamp);
    const saved = useHydrationStore.getState().logs[0];
    expect(saved).toMatchObject({
      id,
      drinkType: 'Milk',
      amountMl: 250,
      hydrationMl: 275,
      loggedAt: timestamp.toISOString(),
    });
    expect(useHydrationStore.getState().getTodayIntake(timestamp)).toBe(275);
    expect(useHydrationStore.getState().undoLastLog()).toEqual(saved);
    expect(useHydrationStore.getState().logs).toHaveLength(0);

    const removableId = useHydrationStore
      .getState()
      .addDrink('Coffee', 200, timestamp);
    useHydrationStore.getState().deleteLog(removableId);
    expect(useHydrationStore.getState().logs).toHaveLength(0);
  });

  it('imports shared quick-log events idempotently and recalculates hydration', () => {
    const imported = {
      id: 'app-intent-quick-log-1',
      drinkType: 'Milk' as const,
      amountMl: 250,
      hydrationMl: 250,
      loggedAt: new Date(2026, 11, 12, 10).toISOString(),
    };
    useHydrationStore.getState().importDrink(imported);
    useHydrationStore.getState().importDrink(imported);

    expect(useHydrationStore.getState().logs).toEqual([
      { ...imported, hydrationMl: 275 },
    ]);
  });

  it('updates goals, reminder intervals, theme, and exposes 30-day history and streaks', () => {
    const today = new Date(2026, 11, 12, 12);
    useHydrationStore.getState().setDailyGoal(500);
    useHydrationStore
      .getState()
      .setReminderSettings({ intervalMinutes: 45, quietHoursEnabled: false });
    useHydrationStore.getState().setTheme('dark');
    useHydrationStore.getState().addDrink('Water', 500, today);
    const state = useHydrationStore.getState();

    expect(state.dailyGoalMl).toBe(500);
    expect(state.reminders.intervalMinutes).toBe(45);
    expect(state.reminders.quietHoursEnabled).toBe(false);
    expect(state.theme).toBe('dark');
    expect(state.getStreak(today)).toBe(1);
    expect(state.getHistory(today)).toHaveLength(30);
  });

  it('rejects an invalid daily target and safely undoes an empty log', () => {
    expect(() => useHydrationStore.getState().setDailyGoal(-50)).toThrow(
      RangeError,
    );
    expect(useHydrationStore.getState().undoLastLog()).toBeUndefined();
  });

  it('refreshes the local day without deleting yesterday and awards a 30-day streak gift', () => {
    const yesterday = new Date(2026, 11, 11, 23, 55);
    const afterMidnight = new Date(2026, 11, 12, 0, 5);
    useHydrationStore.getState().addDrink('Water', 250, yesterday);
    useHydrationStore.getState().refreshDay(yesterday);

    expect(useHydrationStore.getState().getTodayIntake(yesterday)).toBe(250);
    expect(useHydrationStore.getState().getTodayIntake(afterMidnight)).toBe(0);
    expect(useHydrationStore.getState().refreshDay(afterMidnight)).toBe(true);
    expect(useHydrationStore.getState().dayKey).toBe(
      getLocalDateKey(afterMidnight),
    );
    expect(useHydrationStore.getState().logs).toHaveLength(1);

    useHydrationStore.getState().setDailyGoal(100);
    const firstGoalDay = new Date(2026, 10, 13, 12);
    const streakLogs = Array.from({ length: 30 }, (_, index) => {
      const loggedAt = new Date(firstGoalDay);
      loggedAt.setDate(loggedAt.getDate() + index);
      return {
        id: `streak-${index}`,
        drinkType: 'Water' as const,
        amountMl: 100,
        hydrationMl: 100,
        loggedAt: loggedAt.toISOString(),
      };
    });
    useHydrationStore.setState({
      logs: streakLogs,
      goals: {},
      earnedMilestones: [],
    });
    expect(
      useHydrationStore.getState().refreshDay(new Date(2026, 11, 12, 13)),
    ).toBe(true);
    expect(useHydrationStore.getState().earnedMilestones).toEqual([30]);
  });
});

it('applies each boost once and clears both on rollover', () => {
  const s = useHydrationStore.getState();
  s.resetAllData();
  s.boost('heatBoost');
  s.boost('heatBoost');
  s.boost('workoutBoost');
  expect(useHydrationStore.getState().dailyGoalMl).toBe(3900);
  s.refreshDay(new Date(Date.now() + 86400000));
  expect(useHydrationStore.getState()).toMatchObject({
    dailyGoalMl: 3000,
    workoutBoost: false,
    heatBoost: false,
  });
});

it('resets the profile, boosts, rewards and logs and runs native cleanup', async () => {
  const cleanup = jest.fn(async () => {});
  registerResetCleanup(cleanup);
  const state = useHydrationStore.getState();
  useHydrationStore.setState({
    onboardingCompleted: true,
    earnedMilestones: [30],
    soundEnabled: true,
  });
  state.addDrink('Water', 250);
  state.boost('heatBoost');
  await state.resetAllData();
  expect(cleanup).toHaveBeenCalledTimes(1);
  expect(useHydrationStore.getState()).toMatchObject({
    onboardingCompleted: false,
    dailyGoalMl: 3000,
    logs: [],
    earnedMilestones: [],
    heatBoost: false,
    workoutBoost: false,
    goals: {},
    soundEnabled: false,
  });
  expect(useHydrationStore.getState().getStreak()).toBe(0);
});
