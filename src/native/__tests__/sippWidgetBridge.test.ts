import { useHydrationStore as store } from '../../store/hydrationStore';
import {
  consumePendingWidgetLogs,
  nextWidgetReminder,
  getPendingReminderSnooze,
  syncStateToWidgets,
} from '../sippWidgetBridge';
import { redirectSystemPath } from '../../app/+native-intent';

jest.mock('react-native-mmkv', () => ({
  createMMKV: () => ({
    getString: jest.fn(),
    set: jest.fn(),
    remove: jest.fn(),
  }),
}));
jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));
jest.mock('expo', () => ({
  requireOptionalNativeModule: () => jest.requireMock('widget-mock'),
}));
jest.mock(
  'widget-mock',
  () => ({
    pending: jest.fn(() => '[]'),
    syncStateToWidgets: jest.fn(),
    nextReminder: jest.fn(() => 0),
    snooze: jest.fn(() => 0),
    clear: jest.fn(),
  }),
  { virtual: true },
);
const native = jest.requireMock('widget-mock') as Record<string, jest.Mock>;
const last = () => JSON.parse(native.syncStateToWidgets.mock.calls.at(-1)[0]);
beforeEach(async () => {
  jest.useFakeTimers().setSystemTime(new Date(2026, 11, 13, 12));
  jest.clearAllMocks();
  native.pending.mockReturnValue('[]');
  native.snooze.mockReturnValue(0);
  native.nextReminder.mockReturnValue(0);
  await store.getState().resetAllData();
});
afterEach(() => {
  jest.useRealTimers();
});

it('acknowledges replayed taps without double counting hydration or water', () => {
  const logs = ['water', 'tea', 'electrolytes'].map((drinkType, i) => ({
    id: 'widget-' + i,
    drinkType,
    amountMl: 250,
    timestamp: Date.now(),
  }));
  native.pending.mockReturnValue(JSON.stringify(logs));
  consumePendingWidgetLogs();
  consumePendingWidgetLogs();
  expect(store.getState().logs.map((l) => l.drinkType)).toEqual([
    'Water',
    'Tea',
    'Electrolytes',
  ]);
  expect(last()).toMatchObject({
    totalIntakeMl: 750,
    pureWaterMl: 250,
    acknowledged: logs.map((l) => l.id),
  });
});

it('restores yesterday’s taps without carrying over daily boosts or totals', () => {
  store.getState().boost('workoutBoost');
  const timestamp = Date.now();
  jest.setSystemTime(new Date(2026, 11, 14, 0, 1));
  native.pending.mockReturnValue(
    JSON.stringify([
      { id: 'widget-y', amountMl: 250, drinkType: 'water', timestamp },
    ]),
  );
  consumePendingWidgetLogs();
  expect(store.getState().getTodayIntake(new Date(timestamp))).toBe(250);
  expect(last()).toMatchObject({
    totalIntakeMl: 0,
    pureWaterMl: 0,
    dailyGoalMl: 3000,
    todayDate: '2026-12-14',
  });
});

it('preserves a one-hour snooze through reconciliation and drops expired times', () => {
  const next = Date.now() + 1800000,
    deferred = next + 3600000;
  native.nextReminder.mockReturnValue(next);
  expect(nextWidgetReminder(next + 1)).toBe(next);
  native.snooze.mockReturnValue(deferred);
  expect(getPendingReminderSnooze()).toBe(deferred);
  expect(nextWidgetReminder(next)).toBe(deferred);
  syncStateToWidgets(deferred, [], deferred);
  expect(last()).toMatchObject({
    handledSnooze: deferred,
    nextReminderEpochMs: deferred,
  });
  expect(nextWidgetReminder(deferred + 60000, deferred + 1)).toBe(
    deferred + 60000,
  );
});
it.each(['ios', 'web'])('skips the Android bridge on %s', (os) => {
  jest.isolateModules(() => {
    const platform = jest.requireMock('react-native').Platform;
    platform.OS = os;
    const mod = jest.requireActual<typeof import('../sippWidgetBridge')>(
      '../sippWidgetBridge',
    );
    mod.syncStateToWidgets();
    expect(mod.consumePendingWidgetLogs()).toBe(0);
    expect(mod.getPendingReminderSnooze()).toBe(0);
    platform.OS = 'android';
    expect(native.syncStateToWidgets).not.toHaveBeenCalled();
  });
});
it('routes only explicit app links to Today and Custom drink', () => {
  expect(redirectSystemPath({ path: 'sipp://home', initial: true })).toBe('/');
  expect(
    redirectSystemPath({ path: 'sipp://custom-log', initial: false }),
  ).toBe('/?customLog=1');
  expect(redirectSystemPath({ path: '/settings', initial: false })).toBe(
    '/settings',
  );
});
