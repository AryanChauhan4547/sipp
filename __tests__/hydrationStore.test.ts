import { DEFAULT_REMINDER_SETTINGS, useHydrationStore } from '../src/store/hydrationStore';

jest.mock('react-native-mmkv', () => ({
  createMMKV: () => ({
    getString: jest.fn(() => undefined),
    set: jest.fn(),
    remove: jest.fn(),
  }),
}));

describe('hydration store', () => {
  beforeEach(() => {
    useHydrationStore.setState({
      dailyGoalMl: 3000,
      logs: [],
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

    const removableId = useHydrationStore.getState().addDrink('Coffee', 200, timestamp);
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

    expect(useHydrationStore.getState().logs).toEqual([{ ...imported, hydrationMl: 275 }]);
  });

  it('updates goals, reminder intervals, theme, and exposes 30-day history and streaks', () => {
    const today = new Date(2026, 11, 12, 12);
    useHydrationStore.getState().setDailyGoal(500);
    useHydrationStore.getState().setReminderSettings({ intervalMinutes: 45, quietHoursEnabled: false });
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
    expect(() => useHydrationStore.getState().setDailyGoal(-50)).toThrow(RangeError);
    expect(useHydrationStore.getState().undoLastLog()).toBeUndefined();
  });
});
