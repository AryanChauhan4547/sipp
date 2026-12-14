import {
  syncStateToWidgets as syncWidget,
  clearWidgets,
  consumePendingWidgetLogs,
  getPendingReminderSnooze,
  nextWidgetReminder,
} from '../native/sippWidgetBridge';
import { liveActivityBridge } from '../native/liveActivity';
import notifee, {
  AlarmType,
  AndroidCategory,
  AndroidImportance,
  AndroidNotificationSetting,
  AuthorizationStatus,
  EventType,
  TriggerType,
} from '@notifee/react-native';
import { Platform } from 'react-native';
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
      await cancelScheduledReminders();

      const notificationSettings = await notifee.getNotificationSettings();
      const notificationsAllowed =
        notificationSettings.authorizationStatus ===
          AuthorizationStatus.AUTHORIZED ||
        notificationSettings.authorizationStatus ===
          AuthorizationStatus.PROVISIONAL;
      lastPermission = notificationsAllowed;
      if (!notificationsAllowed || !state.onboardingCompleted) {
        syncWidget(0, [], snooze);
        await notifee.cancelNotification(PROGRESS_NOTIFICATION_ID);
        await cancelDisplayedReminders();
        return;
      }

      await updateProgressNotification(intakeMl, state.dailyGoalMl);

      if (!state.reminders.enabled) {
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

async function cancelScheduledReminders(includeSnooze = true): Promise<void> {
  const ids = await notifee.getTriggerNotificationIds();
  const reminderIds = ids.filter(
    (id) =>
      id.startsWith(REMINDER_ID_PREFIX) &&
      (includeSnooze || id !== SNOOZE_NOTIFICATION_ID),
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
  for (let i = 0; i < 1440; i++, timestamp += 60000) {
    if (isWithinQuietHours(state.reminders, new Date(timestamp))) continue;
    const notification = reminderNotification(
      id ?? REMINDER_ID_PREFIX + timestamp,
    );
    const standard = { type: TriggerType.TIMESTAMP, timestamp } as const;
    if (await getExactAlarmPermissionState().catch(() => false)) {
      try {
        await notifee.createTriggerNotification(notification, {
          ...standard,
          alarmManager: { type: AlarmType.SET_EXACT_AND_ALLOW_WHILE_IDLE },
        });
        syncWidget(timestamp, [], handledSnooze);
        return;
      } catch {
        /* Access may have been revoked between checking and scheduling. */
      }
    }
    await notifee.createTriggerNotification(notification, standard);
    syncWidget(timestamp, [], handledSnooze);
    return;
  }
}
async function scheduleFirstReminderTomorrow() {
  await scheduleNextReminder(
    getFirstReminderTomorrow(useHydrationStore.getState().reminders).getTime(),
  );
}
async function scheduleSnooze() {
  await cancelScheduledReminders();
  await scheduleNextReminder(Date.now() + 15 * 60000, SNOOZE_NOTIFICATION_ID);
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
export async function testReminder(): Promise<void> {
  await ensureNotificationChannels();
  await notifee.displayNotification({
    id: 'sipp-preview',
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
      sound: 'default',
      foregroundPresentationOptions: { sound: true, banner: true, list: true },
    },
  });
}

export async function handleNotificationEvent(
  type: EventType,
  detail: { notification?: { id?: string }; pressAction?: { id?: string } },
): Promise<void> {
  if (Platform.OS === 'ios') return;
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
      const fallback = Date.now() + state.reminders.intervalMinutes * 60000;
      await scheduleNextReminder(nextWidgetReminder(fallback));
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

export async function reconcileWidgets() {
  if (Platform.OS !== 'android') return;
  const count = consumePendingWidgetLogs();
  // A permission granted via system Settings does not change the persisted toggle.
  const { authorizationStatus } = await notifee.getNotificationSettings();
  const allowed =
    authorizationStatus === AuthorizationStatus.AUTHORIZED ||
    authorizationStatus === AuthorizationStatus.PROVISIONAL;
  if (
    count ||
    getPendingReminderSnooze() ||
    (lastPermission !== undefined && allowed !== lastPermission)
  )
    await refreshHydrationNotifications(true);
}

export function subscribeToHydrationNotificationUpdates(): () => void {
  if (Platform.OS === 'ios') return () => {};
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
