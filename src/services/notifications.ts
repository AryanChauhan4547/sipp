import {
  syncStateToWidgets as syncWidget,
  clearWidgets,
  consumePendingWidgetLogs,
  getPendingReminderSnooze,
  nextWidgetReminder,
} from '../native/sippWidgetBridge';
import { liveActivityBridge } from '../native/liveActivity';
import notifee, {
  type Notification,
  AlarmType,
  AndroidCategory,
  AndroidImportance,
  AndroidNotificationSetting,
  AuthorizationStatus,
  EventType,
  TriggerType,
} from '@notifee/react-native';
import { createMMKV } from 'react-native-mmkv';
import { Platform, AppState } from 'react-native';
import {
  getFirstReminderTomorrow,
  isWithinQuietHours,
} from '../store/hydrationMath';
import { useHydrationStore } from '../store/hydrationStore';

export { hasWidgetBridge } from '../native/sippWidgetBridge';
export const REMINDER_CHANNEL_ID = 'sipp-hydration-reminders';
export const PROGRESS_CHANNEL_ID = 'sipp-hydration-progress';
export const PROGRESS_NOTIFICATION_ID = 'sipp-hydration-progress';
const reminderAlert = {
  importance: AndroidImportance.HIGH,
  sound: 'default',
  vibrationPattern: [10, 260, 140, 320],
};
const REMINDER_ID_PREFIX = 'sipp-reminder-';
const SNOOZE_NOTIFICATION_ID = 'sipp-reminder-snooze';
const REMINDER_ACTION_ADD = 'sipp-add-250';
const REMINDER_ACTION_SNOOZE = 'sipp-snooze-15';

export async function resetNativeData() {
  consent.remove('asked');
  liveActivityBridge.clearSharedData();
  clearWidgets();
  const results = await Promise.allSettled([
    liveActivityBridge.end(),
    refreshQueue.catch(() => {}).then(() => notifee.cancelAllNotifications()),
  ]);
  if (results.some((r) => r.status === 'rejected'))
    throw Error('Native cleanup failed');
}
let lastPermission: boolean | undefined;
let lastAlarmSetting: AndroidNotificationSetting | undefined;
let refreshQueue: Promise<void> = Promise.resolve();

export async function ensureNotificationChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await notifee.createChannel({
    id: REMINDER_CHANNEL_ID,
    name: 'Hydration reminders',
    description: 'Timely reminders to log a drink.',
    ...reminderAlert,
    vibration: true,
  });
  await notifee.createChannel({
    id: PROGRESS_CHANNEL_ID,
    name: 'Hydration progress',
    description: 'A quiet, ongoing summary of today’s intake.',
    importance: AndroidImportance.LOW,
    sound: undefined,
    vibration: false,
    lights: false,
  });
}

export async function requestReminderPermission(): Promise<boolean> {
  const settings = await notifee
    .requestPermission({ alert: true, sound: true })
    .catch(() => null);
  if (!settings) return false;
  return (
    settings.authorizationStatus === AuthorizationStatus.AUTHORIZED ||
    settings.authorizationStatus === AuthorizationStatus.PROVISIONAL
  );
}

// Keep the OS consent history separate from exported hydration preferences.
const consent = createMMKV({ id: 'sipp-reminder-consent' });
let asking = false;
export async function initializeReminderAccess() {
  if (Platform.OS === 'web' || asking || AppState.currentState !== 'active')
    return;
  const state = useHydrationStore.getState();
  if (
    !state.onboardingCompleted ||
    !state.reminders.enabled ||
    consent.getString('asked')
  )
    return;
  asking = true;
  try {
    await ensureNotificationChannels();
    const status = (await notifee.getNotificationSettings())
      .authorizationStatus;
    if (
      status === AuthorizationStatus.AUTHORIZED ||
      status === AuthorizationStatus.PROVISIONAL
    ) {
      consent.set('asked', 'yes');
      return;
    }
    const granted = await requestReminderPermission();
    consent.set('asked', 'yes');
    const current = useHydrationStore.getState();
    if (granted && current.reminders.enabled)
      current.setReminderSettings({ enabled: true });
  } finally {
    asking = false;
  }
}

export async function getExactAlarmPermissionState(): Promise<boolean | null> {
  if (Platform.OS !== 'android') return null;
  const settings = await notifee.getNotificationSettings();
  if (settings.android.alarm === AndroidNotificationSetting.NOT_SUPPORTED)
    return null;
  return settings.android.alarm === AndroidNotificationSetting.ENABLED;
}

export async function openExactAlarmSettings(): Promise<void> {
  if (Platform.OS === 'android') await notifee.openAlarmPermissionSettings();
}

export function refreshHydrationNotifications(keepTime = false): Promise<void> {
  refreshQueue = refreshQueue
    .catch(() => undefined)
    .then(async () => {
      const snooze = getPendingReminderSnooze();
      syncWidget();
      await ensureNotificationChannels();
      const state = useHydrationStore.getState();
      const intakeMl = state.getTodayIntake();
      const notificationSettings = await notifee.getNotificationSettings();
      const notificationsAllowed =
        notificationSettings.authorizationStatus ===
          AuthorizationStatus.AUTHORIZED ||
        notificationSettings.authorizationStatus ===
          AuthorizationStatus.PROVISIONAL;
      lastPermission = notificationsAllowed;
      lastAlarmSetting = notificationSettings.android.alarm;
      if (!notificationsAllowed || !state.onboardingCompleted) {
        await cancelScheduledReminders();
        syncWidget(0, [], snooze);
        await notifee.cancelNotification(PROGRESS_NOTIFICATION_ID);
        await cancelDisplayedReminders();
        return;
      }

      await updateProgressNotification(intakeMl, state.dailyGoalMl).catch(
        () => undefined,
      );

      if (!state.reminders.enabled) {
        await cancelScheduledReminders();
        syncWidget(0, [], snooze);
        await cancelDisplayedReminders();
        return;
      }

      if (state.reminders.autoPauseAtGoal && intakeMl >= state.dailyGoalMl) {
        await cancelDisplayedReminders();
        await scheduleFirstReminderTomorrow();
        return;
      }

      const fallback = Date.now() + state.reminders.intervalMinutes * 60000;
      const target = keepTime
        ? nextWidgetReminder(fallback)
        : snooze > Date.now()
          ? snooze
          : fallback;
      await scheduleNextReminder(target, undefined, snooze);
    });
  return refreshQueue;
}

async function cancelScheduledReminders(
  keep = new Set<string>(),
): Promise<void> {
  const ids = await notifee.getTriggerNotificationIds();
  const reminderIds = ids.filter(
    (id) => id.startsWith(REMINDER_ID_PREFIX) && !keep.has(id),
  );
  if (reminderIds.length > 0)
    await notifee.cancelTriggerNotifications(reminderIds);
}

async function cancelDisplayedReminders(): Promise<void> {
  const displayed = await notifee.getDisplayedNotifications();
  await Promise.all(
    displayed
      .map(({ id }) => id)
      .filter((id): id is string => Boolean(id?.startsWith(REMINDER_ID_PREFIX)))
      .map((id) => notifee.cancelNotification(id)),
  );
}

async function updateProgressNotification(
  intakeMl: number,
  goalMl: number,
): Promise<void> {
  if (Platform.OS !== 'android') return;
  if (!useHydrationStore.getState().liveEnabled || intakeMl <= 0) {
    await notifee.cancelNotification(PROGRESS_NOTIFICATION_ID);
    return;
  }
  const percentage =
    intakeMl >= goalMl
      ? 100
      : Math.min(99, Math.round((intakeMl / goalMl) * 100));
  await notifee.displayNotification({
    id: PROGRESS_NOTIFICATION_ID,
    title: 'Today’s hydration',
    body: `${intakeMl.toLocaleString()} of ${goalMl.toLocaleString()} ml · ${percentage}%`,
    android: {
      channelId: PROGRESS_CHANNEL_ID,
      ongoing: true,
      onlyAlertOnce: true,
      showTimestamp: false,
      pressAction: { id: 'open' },
      progress: {
        max: goalMl,
        current: Math.min(intakeMl, goalMl),
        indeterminate: false,
      },
    },
  });
}

async function scheduleAlert(
  notification: Notification,
  timestamp: number,
  exact: boolean,
) {
  const standard = { type: TriggerType.TIMESTAMP, timestamp } as const;
  if (exact) {
    try {
      await notifee.createTriggerNotification(notification, {
        ...standard,
        alarmManager: { type: AlarmType.SET_EXACT_AND_ALLOW_WHILE_IDLE },
      });
      return true;
    } catch {
      // Android can revoke alarm access between the check and the native call.
    }
  }
  await notifee.createTriggerNotification(notification, standard);
  return false;
}

async function scheduleNextReminder(
  timestamp: number,
  id?: string,
  handledSnooze = getPendingReminderSnooze(),
) {
  const state = useHydrationStore.getState();
  if (!state.onboardingCompleted || !state.reminders.enabled) return;
  if (
    state.reminders.autoPauseAtGoal &&
    state.getTodayIntake() >= state.dailyGoalMl
  ) {
    timestamp = getFirstReminderTomorrow(state.reminders).getTime();
  }
  // Queue a horizon of native alarms. JS delivery callbacks may never run
  // when Android evicts the app, so a single chained trigger is insufficient.
  const times: number[] = [];
  for (let slot = 0; slot < 24; slot++) {
    let skipped = 0;
    while (isWithinQuietHours(state.reminders, new Date(timestamp))) {
      if (++skipped > 1500) throw Error('No reminder window');
      timestamp += 60000;
    }
    times.push(timestamp);
    timestamp += state.reminders.intervalMinutes * 60000;
  }
  let exact = await getExactAlarmPermissionState().catch(() => false);

  for (const [index, at] of times.entries()) {
    const key = index === 0 && id ? id : REMINDER_ID_PREFIX + at;
    const notification = reminderNotification(key);
    exact = await scheduleAlert(notification, at, !!exact);
    if (index === 0) {
      // Only retire the old schedule after its replacement has been accepted.
      await cancelScheduledReminders(
        new Set(
          times.map((t, i) => (i === 0 && id ? id : REMINDER_ID_PREFIX + t)),
        ),
      );
      syncWidget(at, [], handledSnooze);
    }
  }
}
async function scheduleFirstReminderTomorrow() {
  await scheduleNextReminder(
    getFirstReminderTomorrow(useHydrationStore.getState().reminders).getTime(),
  );
}
async function scheduleSnooze() {
  refreshQueue = refreshQueue
    .catch(() => undefined)
    .then(() =>
      scheduleNextReminder(Date.now() + 15 * 60000, SNOOZE_NOTIFICATION_ID),
    );
  await refreshQueue;
}

function reminderNotification(id = `${REMINDER_ID_PREFIX}${Date.now()}`) {
  return {
    id,
    title: 'Time for a sip 💧',
    body: 'Log a drink to keep your hydration on track.',
    data: { kind: 'hydration-reminder' },
    android: {
      ...reminderAlert,
      channelId: REMINDER_CHANNEL_ID,
      category: AndroidCategory.REMINDER,
      pressAction: { id: 'open' },
      actions: [
        { title: '+250 ml', pressAction: { id: REMINDER_ACTION_ADD } },
        { title: 'Snooze 15m', pressAction: { id: REMINDER_ACTION_SNOOZE } },
      ],
      autoCancel: true,
    },
  };
}

// A preview uses the real alert channel but never advances the reminder schedule.
export async function testReminder(delayed = false): Promise<void> {
  await ensureNotificationChannels();
  const preview: Notification = {
    id: delayed ? 'sipp-lock-preview' : 'sipp-preview',
    title: 'Sipp · Test reminder',
    body: 'This is how your hydration reminders will sound.',
    android: {
      ...reminderAlert,
      channelId: REMINDER_CHANNEL_ID,
      category: AndroidCategory.REMINDER,
      pressAction: { id: 'open' },
      autoCancel: true,
    },
    ios: {
      sound: Platform.OS === 'ios' ? 'sipp-water.wav' : 'default',
      foregroundPresentationOptions: { sound: true, banner: true, list: true },
    },
  };
  if (!delayed) {
    await notifee.displayNotification(preview);
    return;
  }
  const exact = await getExactAlarmPermissionState().catch(() => false);
  await scheduleAlert(preview, Date.now() + 30000, !!exact);
}

export async function handleNotificationEvent(
  type: EventType,
  detail: {
    notification?: { id?: string; data?: Record<string, unknown>; remote?: unknown };
    pressAction?: { id?: string };
  },
): Promise<void> {
  if (Platform.OS === 'ios') {
    const note = detail.notification;
    const tap = note?.data?.sippWaterTap;
    if (
      type === EventType.PRESS &&
      !note?.remote &&
      /^sipp-reminder-ios-\d+$/.test(note?.id ?? '') &&
      typeof tap === 'string' &&
      /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(tap)
    ) {
      // Schedule slots repeat. The UUID belongs to one delivered reminder.
      useHydrationStore.getState().importDrink({
        id: 'ios-reminder-' + tap,
        drinkType: 'Water',
        amountMl: 250,
        hydrationMl: 250,
        loggedAt: new Date().toISOString(),
      });
    }
    return;
  }
  if (
    type !== EventType.ACTION_PRESS &&
    !(
      type === EventType.DELIVERED &&
      detail.notification?.id?.startsWith(REMINDER_ID_PREFIX)
    )
  )
    return;
  consumePendingWidgetLogs();
  const current = useHydrationStore.getState();
  if (!current.onboardingCompleted) return;
  current.refreshDay();
  syncWidget();
  if (type === EventType.DELIVERED) {
    const state = useHydrationStore.getState();
    if (state.reminders.enabled) {
      await refreshQueue.catch(() => undefined);
      const now = Date.now();
      const pending = (await notifee.getTriggerNotificationIds())
        .filter((key) => key.startsWith(REMINDER_ID_PREFIX))
        .map((key) => Number(key.slice(REMINDER_ID_PREFIX.length)))
        .filter((t) => t > now)
        .sort((a, b) => a - b);
      if (pending.length) syncWidget(pending[0]);
      if (pending.length < 6) await refreshHydrationNotifications(true);
    }
    return;
  }

  const actionId = detail.pressAction?.id;
  const notificationId = detail.notification?.id;

  if (actionId === REMINDER_ACTION_ADD) {
    current.addDrink('Water', 250);
    syncWidget();
    if (notificationId) await notifee.cancelNotification(notificationId);
    if (
      !current.smartResetOnLog &&
      current.getTodayIntake() < useHydrationStore.getState().dailyGoalMl
    ) {
      await updateProgressNotification(
        current.getTodayIntake(),
        current.dailyGoalMl,
      );
    } else await refreshHydrationNotifications();
    return;
  }

  if (actionId === REMINDER_ACTION_SNOOZE) {
    if (notificationId) await notifee.cancelNotification(notificationId);
    await scheduleSnooze();
  }
}

export async function reconcileWidgets(checkSchedule = false) {
  if (Platform.OS !== 'android') return;
  const count = consumePendingWidgetLogs();
  // A permission granted via system Settings does not change the persisted toggle.
  const { authorizationStatus, android } =
    await notifee.getNotificationSettings();
  const allowed =
    authorizationStatus === AuthorizationStatus.AUTHORIZED ||
    authorizationStatus === AuthorizationStatus.PROVISIONAL;
  if (
    count ||
    getPendingReminderSnooze() ||
    (lastPermission !== undefined && allowed !== lastPermission) ||
    (allowed &&
      lastAlarmSetting !== undefined &&
      lastAlarmSetting !== android.alarm) ||
    (checkSchedule &&
      allowed &&
      useHydrationStore.getState().reminders.enabled &&
      !(await notifee.getTriggerNotificationIds()).some((id) =>
        id.startsWith(REMINDER_ID_PREFIX),
      ))
  )
    await refreshHydrationNotifications(true);
}

export function subscribeToHydrationNotificationUpdates(): () => void {
  if (Platform.OS !== 'android') return () => {};
  void refreshHydrationNotifications(true).catch(() => {});
  return useHydrationStore.subscribe((s, prev) => {
    if (
      s.liveEnabled === prev.liveEnabled &&
      s.onboardingCompleted === prev.onboardingCompleted &&
      s.reminders === prev.reminders &&
      s.dailyGoalMl === prev.dailyGoalMl &&
      s.dayKey === prev.dayKey
    ) {
      if (s.logs === prev.logs) {
        if (
          s.smartResetOnLog !== prev.smartResetOnLog ||
          s.hapticsEnabled !== prev.hapticsEnabled
        )
          syncWidget();
        return;
      }
      if (
        !s.smartResetOnLog &&
        s.logs.length > prev.logs.length &&
        s.getTodayIntake() < s.dailyGoalMl
      ) {
        syncWidget();
        void updateProgressNotification(
          s.getTodayIntake(),
          s.dailyGoalMl,
        ).catch(() => {});
        return;
      }
    }
    void refreshHydrationNotifications(
      s.logs.at(-1)?.id.startsWith('widget-') &&
        s.reminders === prev.reminders &&
        s.logs.length > prev.logs.length,
    ).catch(() => {});
  });
}

export function subscribeToForegroundNotificationActions(): () => void {
  return notifee.onForegroundEvent(async ({ type, detail }) => {
    await handleNotificationEvent(type, detail);
  });
}
