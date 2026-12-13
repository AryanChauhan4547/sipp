import notifee, { EventType } from '@notifee/react-native';
import {
  handleNotificationEvent,
  reconcileWidgets,
  requestReminderPermission,
  refreshHydrationNotifications,
} from '../src/services/notifications';
import { useHydrationStore as store } from '../src/store/hydrationStore';
jest.mock('react-native-mmkv', () => ({
  createMMKV: () => ({
    getString: jest.fn(),
    set: jest.fn(),
    remove: jest.fn(),
  }),
}));
jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));
jest.mock('expo', () => {
  const bridge = {
    pending: () => '[]',
    nextReminder: () => 0,
    snooze: jest.fn(() => 0),
    syncStateToWidgets: jest.fn(),
  };
  return {
    requireOptionalNativeModule: (name: string) =>
      name === 'SippWidget' ? bridge : null,
  };
});
jest.mock('@notifee/react-native', () => ({
  __esModule: true,
  default: {
    createChannel: jest.fn(),
    getTriggerNotificationIds: async () => [],
    getDisplayedNotifications: async () => [],
    cancelNotification: jest.fn(),
    requestPermission: jest.fn().mockRejectedValue(Error('denied')),
    getNotificationSettings: async () => ({
      authorizationStatus: 1,
      android: { alarm: 0 },
    }),
    displayNotification: jest.fn(),
    createTriggerNotification: jest.fn(),
  },
  EventType: { ACTION_PRESS: 2, DELIVERED: 3 },
  AndroidCategory: { REMINDER: 'reminder' },
  AndroidImportance: { LOW: 2, HIGH: 4 },
  TriggerType: { TIMESTAMP: 0 },
  AuthorizationStatus: { AUTHORIZED: 1 },
  AndroidNotificationSetting: { ENABLED: 1 },
}));
beforeEach(async () => {
  jest.useFakeTimers().setSystemTime(new Date(2026, 11, 13, 12));
  jest.clearAllMocks();
  await store.getState().resetAllData();
  store.getState().configure({ onboardingCompleted: true });
  store.getState().setReminderSettings({ enabled: true });
});
afterEach(() => {
  jest.useRealTimers();
});
it('logs from a background action and uses standard scheduling without alarm access', async () => {
  await handleNotificationEvent(EventType.ACTION_PRESS, {
    pressAction: { id: 'sipp-add-250' },
  });
  expect(store.getState().getTodayIntake()).toBe(250);
  expect(notifee.displayNotification).toHaveBeenCalled();
  expect(notifee.createTriggerNotification).toHaveBeenCalledWith(
    expect.objectContaining({
      android: expect.objectContaining({ actions: expect.any(Array) }),
    }),
    { type: 0, timestamp: Date.now() + 3600000 },
  );
});
it('snoozes for 15 minutes and resumes tomorrow after reaching goal', async () => {
  await handleNotificationEvent(EventType.ACTION_PRESS, {
    pressAction: { id: 'sipp-snooze-15' },
  });
  expect(notifee.createTriggerNotification).toHaveBeenLastCalledWith(
    expect.anything(),
    { type: 0, timestamp: Date.now() + 900000 },
  );
  store.getState().addDrink('Water', 3000);
  await refreshHydrationNotifications();
  expect(notifee.createTriggerNotification).toHaveBeenLastCalledWith(
    expect.anything(),
    { type: 0, timestamp: new Date(2026, 11, 14, 7).getTime() },
  );
  expect(await requestReminderPermission()).toBe(false);
});

it('schedules the widget snooze with Notifee and acknowledges it only after scheduling', async () => {
  const widget = jest
    .requireMock('expo')
    .requireOptionalNativeModule('SippWidget');
  const deferred = Date.now() + 2 * 3600000;
  widget.snooze.mockReturnValue(deferred);
  try {
    await reconcileWidgets();
    expect(notifee.createTriggerNotification).toHaveBeenCalledTimes(1);
    expect(notifee.createTriggerNotification).toHaveBeenCalledWith(
      expect.anything(),
      { type: 0, timestamp: deferred },
    );
    const calls = widget.syncStateToWidgets.mock.calls.map(([json]: [string]) =>
      JSON.parse(json),
    );
    expect(calls[0].handledSnooze).toBeUndefined();
    expect(calls.at(-1)).toMatchObject({
      handledSnooze: deferred,
      nextReminderEpochMs: deferred,
    });
  } finally {
    widget.snooze.mockReturnValue(0);
  }
});
