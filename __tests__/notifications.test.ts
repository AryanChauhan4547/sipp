import notifee, { EventType } from '@notifee/react-native';
import {
  initializeReminderAccess,
  handleNotificationEvent,
  REMINDER_CHANNEL_ID,
  PROGRESS_CHANNEL_ID,
  testReminder,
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
jest.mock('react-native', () => ({
  AppState: { currentState: 'active' },
  Platform: { OS: 'android' },
}));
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
    getNotificationSettings: jest.fn(async () => ({
      authorizationStatus: 1,
      android: { alarm: 0 },
    })),
    displayNotification: jest.fn(),
    createTriggerNotification: jest.fn(),
  },
  AlarmType: { SET_EXACT_AND_ALLOW_WHILE_IDLE: 3 },
  EventType: { PRESS: 1, ACTION_PRESS: 2, DELIVERED: 3 },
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
  expect(notifee.createTriggerNotification).toHaveBeenNthCalledWith(
    1,
    expect.anything(),
    { type: 0, timestamp: Date.now() + 900000 },
  );
  store.getState().addDrink('Water', 3000);
  await refreshHydrationNotifications();
  expect(notifee.createTriggerNotification).toHaveBeenNthCalledWith(
    25,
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
    expect(notifee.createTriggerNotification).toHaveBeenCalledTimes(24);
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

it('uses the audible, vibrating channel for reminders and snoozes only', async () => {
  store.getState().addDrink('Water', 250);
  await refreshHydrationNotifications();
  await handleNotificationEvent(EventType.ACTION_PRESS, {
    pressAction: { id: 'sipp-snooze-15' },
  });
  const alert = {
    importance: 4,
    sound: 'default',
    vibrationPattern: [10, 260, 140, 320],
  };
  expect(notifee.createChannel).toHaveBeenCalledWith(
    expect.objectContaining({
      ...alert,
      id: REMINDER_CHANNEL_ID,
      vibration: true,
    }),
  );
  expect(notifee.createChannel).toHaveBeenCalledWith(
    expect.objectContaining({
      id: PROGRESS_CHANNEL_ID,
      vibration: false,
      sound: undefined,
    }),
  );
  expect(notifee.createTriggerNotification).toHaveBeenCalledTimes(48);
  for (const [n] of jest.mocked(notifee.createTriggerNotification).mock.calls) {
    expect(n.android).toMatchObject({
      ...alert,
      channelId: REMINDER_CHANNEL_ID,
    });
  }
  expect(
    jest.mocked(notifee.displayNotification).mock.calls[0][0].android,
  ).toMatchObject({ channelId: PROGRESS_CHANNEL_ID, onlyAlertOnce: true });
});

it('previews the same channel without adding logs or rescheduling reminders', async () => {
  await testReminder();
  const preview = jest.mocked(notifee.displayNotification).mock.calls[0][0];
  expect(preview.android).toMatchObject({
    channelId: REMINDER_CHANNEL_ID,
    sound: 'default',
  });
  expect(preview.ios?.sound).toEqual('default');
  await handleNotificationEvent(EventType.DELIVERED, { notification: preview });
  expect(store.getState().logs).toEqual([]);
  expect(notifee.createTriggerNotification).not.toHaveBeenCalled();
});

it('restores scheduling once when permission is granted outside Sipp', async () => {
  const status = await notifee.getNotificationSettings();
  jest.mocked(notifee.getNotificationSettings).mockResolvedValueOnce({
    ...status,
    authorizationStatus: 0,
  });
  await refreshHydrationNotifications();
  expect(notifee.createTriggerNotification).not.toHaveBeenCalled();
  await reconcileWidgets();
  await reconcileWidgets();
  expect(notifee.createTriggerNotification).toHaveBeenCalledTimes(24);
});

it('asks on first active launch with reminders enabled and no authorization', async () => {
  const settings = await notifee.getNotificationSettings();
  jest
    .mocked(notifee.getNotificationSettings)
    .mockResolvedValueOnce({ ...settings, authorizationStatus: 0 });
  await Promise.all([initializeReminderAccess(), initializeReminderAccess()]);
  expect(notifee.requestPermission).toHaveBeenCalledTimes(1);
});
it('preloads alerts beyond midnight without a JS delivery event and skips sleep', async () => {
  await refreshHydrationNotifications();
  const times = jest
    .mocked(notifee.createTriggerNotification)
    .mock.calls.map(
      ([, t]) => new Date((t as { timestamp: number }).timestamp),
    );
  expect(new Set(times.map((t) => +t)).size).toBe(24);
  expect(times.every((t) => t.getHours() >= 7 && t.getHours() < 22)).toBe(true);
  expect(times[9]).toEqual(new Date(2026, 11, 14, 7));
});
it('falls back to standard triggers when exact access goes away', async () => {
  const settings = await notifee.getNotificationSettings();
  jest
    .mocked(notifee.getNotificationSettings)
    .mockResolvedValueOnce(settings)
    .mockResolvedValueOnce({
      ...settings,
      android: { ...settings.android, alarm: 1 },
    });
  jest
    .mocked(notifee.createTriggerNotification)
    .mockRejectedValueOnce(new Error('access revoked'));
  await refreshHydrationNotifications();
  expect(notifee.createTriggerNotification).toHaveBeenNthCalledWith(
    1,
    expect.anything(),
    expect.objectContaining({ alarmManager: { type: 3 } }),
  );
  expect(notifee.createTriggerNotification).toHaveBeenNthCalledWith(
    2,
    expect.anything(),
    { type: 0, timestamp: Date.now() + 3600000 },
  );
});

it('uses the audible channel for a standalone lock-screen test without advancing the queue', async () => {
  await testReminder(true);
  expect(notifee.createTriggerNotification).toHaveBeenCalledWith(
    expect.objectContaining({
      id: 'sipp-lock-preview',
      android: expect.objectContaining({
        sound: 'default',
        channelId: REMINDER_CHANNEL_ID,
      }),
      ios: expect.objectContaining({ sound: 'default' }),
    }),
    { type: 0, timestamp: Date.now() + 30000 },
  );
  await handleNotificationEvent(EventType.DELIVERED, {
    notification: { id: 'sipp-lock-preview' },
  });
  expect(notifee.createTriggerNotification).toHaveBeenCalledTimes(1);
});

it('repairs missing native triggers when the phone returns to Sipp', async () => {
  await refreshHydrationNotifications();
  jest.mocked(notifee.createTriggerNotification).mockClear();
  await reconcileWidgets(true);
  expect(notifee.createTriggerNotification).toHaveBeenCalledTimes(24);
});

it('uses the water sound for both iOS reminder previews', async () => {
  const { Platform } = jest.requireMock('react-native');
  const original = Platform.OS;
  try {
    Platform.OS = 'ios';
    await testReminder(false);
    await testReminder(true);
    const alert = expect.objectContaining({
      ios: expect.objectContaining({
        sound: 'sipp-water.wav',
        foregroundPresentationOptions: { sound: true, banner: true, list: true },
      }),
    });
    expect(notifee.displayNotification).toHaveBeenCalledWith(alert);
    expect(notifee.createTriggerNotification).toHaveBeenCalledWith(
      alert,
      expect.objectContaining({ timestamp: Date.now() + 30000 }),
    );
  } finally {
    Platform.OS = original;
  }
});

it('logs one water per tapped local iOS reminder, even when a slot is reused', async () => {
  const { Platform } = jest.requireMock('react-native');
  const original = Platform.OS;
  try {
    Platform.OS = 'ios';
    const notification = {
      id: 'sipp-reminder-ios-0',
      data: { sippWaterTap: '201fd598-f481-4786-a31f-0123456789ab' },
    };
    await handleNotificationEvent(EventType.DELIVERED, { notification });
    await handleNotificationEvent(EventType.PRESS, {
      notification: { ...notification, id: 'sipp-lock-preview' },
    });
    await handleNotificationEvent(EventType.PRESS, {
      notification: { ...notification, remote: {} },
    });
    expect(store.getState().logs).toHaveLength(0);
    await handleNotificationEvent(EventType.PRESS, { notification });
    await handleNotificationEvent(EventType.PRESS, { notification });
    expect(store.getState().getTodayIntake()).toBe(250);
    notification.data.sippWaterTap = '3e03ab30-00a1-40ba-8df2-0123456789ab';
    await handleNotificationEvent(EventType.PRESS, { notification });
    expect(store.getState().getTodayIntake()).toBe(500);
  } finally {
    Platform.OS = original;
  }
});
