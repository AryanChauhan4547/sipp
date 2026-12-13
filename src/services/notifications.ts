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
import { getFirstReminderTomorrow, isWithinQuietHours } from '../store/hydrationMath';
import { useHydrationStore } from '../store/hydrationStore';

export const REMINDER_CHANNEL_ID = 'sipp-hydration-reminders';
export const PROGRESS_CHANNEL_ID = 'sipp-hydration-progress';
export const PROGRESS_NOTIFICATION_ID = 'sipp-hydration-progress';
const REMINDER_ID_PREFIX = 'sipp-reminder-';
const SNOOZE_NOTIFICATION_ID = 'sipp-reminder-snooze';
const REMINDER_ACTION_ADD = 'sipp-add-250';
const REMINDER_ACTION_SNOOZE = 'sipp-snooze-15';

let refreshQueue: Promise<void> = Promise.resolve();

export async function ensureNotificationChannels(): Promise<void> {
  await notifee.createChannel({
    id: REMINDER_CHANNEL_ID,
    name: 'Hydration reminders',
    description: 'Timely reminders to log a drink.',
    importance: AndroidImportance.HIGH,
    sound: 'default',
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
  const settings = await notifee.requestPermission();
  return settings.authorizationStatus === AuthorizationStatus.AUTHORIZED ||
    settings.authorizationStatus === AuthorizationStatus.PROVISIONAL;
}

export async function getExactAlarmPermissionState(): Promise<boolean | null> {
  if (Platform.OS !== 'android') return null;
  const settings = await notifee.getNotificationSettings();
  if (settings.android.alarm === AndroidNotificationSetting.NOT_SUPPORTED) return null;
  return settings.android.alarm === AndroidNotificationSetting.ENABLED;
}

export async function openExactAlarmSettings(): Promise<void> {
  if (Platform.OS === 'android') await notifee.openAlarmPermissionSettings();
}

export function refreshHydrationNotifications(): Promise<void> {
  refreshQueue = refreshQueue
    .catch(() => undefined)
    .then(async () => {
      await ensureNotificationChannels();
      const state = useHydrationStore.getState();
      const intakeMl = state.getTodayIntake();
      await cancelScheduledReminders();

      const notificationSettings = await notifee.getNotificationSettings();
      const notificationsAllowed = notificationSettings.authorizationStatus === AuthorizationStatus.AUTHORIZED ||
        notificationSettings.authorizationStatus === AuthorizationStatus.PROVISIONAL;
      if (!notificationsAllowed || !state.onboardingCompleted) {
        await notifee.cancelNotification(PROGRESS_NOTIFICATION_ID);
        await cancelDisplayedReminders();
        return;
      }

      await updateProgressNotification(intakeMl, state.dailyGoalMl);

      if (!state.reminders.enabled) {
        await cancelDisplayedReminders();
        return;
      }

      if (state.reminders.autoPauseAtGoal && intakeMl >= state.dailyGoalMl) {
        await cancelDisplayedReminders();
        await scheduleFirstReminderTomorrow();
        return;
      }

      await scheduleNextReminder(Date.now() + state.reminders.intervalMinutes * 60_000);
    });
  return refreshQueue;
}

async function cancelScheduledReminders(includeSnooze = true): Promise<void> {
  const ids = await notifee.getTriggerNotificationIds();
  const reminderIds = ids.filter((id) =>
    id.startsWith(REMINDER_ID_PREFIX) && (includeSnooze || id !== SNOOZE_NOTIFICATION_ID),
  );
  if (reminderIds.length > 0) await notifee.cancelTriggerNotifications(reminderIds);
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

async function updateProgressNotification(intakeMl: number, goalMl: number): Promise<void> {
  if (intakeMl <= 0 || intakeMl >= goalMl) {
    await notifee.cancelNotification(PROGRESS_NOTIFICATION_ID);
    return;
  }
  const percentage = Math.min(100, Math.round((intakeMl / goalMl) * 100));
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
      progress: { max: goalMl, current: intakeMl, indeterminate: false },
    },
  });
}

async function scheduleNextReminder(earliestTimestamp: number): Promise<void> {
  const state = useHydrationStore.getState();
  const settings = state.reminders;
  const intakeMl = state.getTodayIntake();
  const goalMl = state.dailyGoalMl;
  if (!settings.enabled || (settings.autoPauseAtGoal && intakeMl >= goalMl)) return;

  const intervalMs = settings.intervalMinutes * 60_000;
  let timestamp = earliestTimestamp;
  for (let attempt = 0; attempt < 576; attempt += 1) {
    const candidate = new Date(timestamp);
    if (!isWithinQuietHours(settings, candidate) && !(settings.autoPauseAtGoal && intakeMl >= goalMl)) {
      const exactAlarmAllowed = await getExactAlarmPermissionState();
      const trigger = {
        type: TriggerType.TIMESTAMP,
        timestamp,
        ...(Platform.OS === 'android' && exactAlarmAllowed
          ? { alarmManager: { type: AlarmType.SET_EXACT_AND_ALLOW_WHILE_IDLE } }
          : {}),
      } as const;
      await notifee.createTriggerNotification(reminderNotification(), trigger);
      return;
    }
    timestamp += intervalMs;
  }
}

async function scheduleFirstReminderTomorrow(): Promise<void> {
  const state = useHydrationStore.getState();
  if (!state.reminders.enabled) return;
  const timestamp = getFirstReminderTomorrow(state.reminders).getTime();
  const exactAlarmAllowed = await getExactAlarmPermissionState();
  const trigger = {
    type: TriggerType.TIMESTAMP,
    timestamp,
    ...(Platform.OS === 'android' && exactAlarmAllowed
      ? { alarmManager: { type: AlarmType.SET_EXACT_AND_ALLOW_WHILE_IDLE } }
      : {}),
  } as const;
  await notifee.createTriggerNotification(reminderNotification(), trigger);
}

async function scheduleSnooze(): Promise<void> {
  const state = useHydrationStore.getState();
  const earliest = Date.now() + 15 * 60_000;
  if (!state.reminders.enabled || (state.reminders.autoPauseAtGoal && state.getTodayIntake() >= state.dailyGoalMl)) return;
  let timestamp = earliest;
  for (let minute = 0; minute < 24 * 60; minute += 1, timestamp += 60_000) {
    if (state.shouldSendReminder(new Date(timestamp))) {
      const exactAlarmAllowed = await getExactAlarmPermissionState();
      const trigger = {
        type: TriggerType.TIMESTAMP,
        timestamp,
        ...(Platform.OS === 'android' && exactAlarmAllowed
          ? { alarmManager: { type: AlarmType.SET_EXACT_AND_ALLOW_WHILE_IDLE } }
          : {}),
      } as const;
      await notifee.createTriggerNotification(reminderNotification(SNOOZE_NOTIFICATION_ID), trigger);
      return;
    }
  }
}

function reminderNotification(id = `${REMINDER_ID_PREFIX}${Date.now()}`) {
  return {
    id,
    title: 'Time for a sip 💧',
    body: 'Log a drink to keep your hydration on track.',
    data: { kind: 'hydration-reminder' },
    android: {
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

async function handleNotificationEvent(type: EventType, detail: { notification?: { id?: string }; pressAction?: { id?: string } }): Promise<void> {
  if (type === EventType.DELIVERED && detail.notification?.id?.startsWith(REMINDER_ID_PREFIX)) {
    const state = useHydrationStore.getState();
    if (state.reminders.enabled && !(state.reminders.autoPauseAtGoal && state.getTodayIntake() >= state.dailyGoalMl)) {
      await scheduleNextReminder(Date.now() + state.reminders.intervalMinutes * 60_000);
    }
    return;
  }

  if (type !== EventType.ACTION_PRESS) return;
  const actionId = detail.pressAction?.id;
  const notificationId = detail.notification?.id;

  if (actionId === REMINDER_ACTION_ADD) {
    useHydrationStore.getState().addDrink('Water', 250);
    if (notificationId) await notifee.cancelNotification(notificationId);
    await refreshHydrationNotifications();
    return;
  }

  if (actionId === REMINDER_ACTION_SNOOZE) {
    if (notificationId) await notifee.cancelNotification(notificationId);
    await scheduleSnooze();
  }
}

notifee.onBackgroundEvent(async ({ type, detail }) => {
  await handleNotificationEvent(type, detail);
});

export function subscribeToHydrationNotificationUpdates(): () => void {
  void refreshHydrationNotifications().catch(()=>{});
  return useHydrationStore.subscribe((s,prev) => {
    if(s.reminders===prev.reminders&&s.dailyGoalMl===prev.dailyGoalMl&&s.dayKey===prev.dayKey){
      if(s.logs===prev.logs)return
      if(!s.smartResetOnLog&&s.logs.length>prev.logs.length&&s.getTodayIntake()<s.dailyGoalMl){
        void updateProgressNotification(s.getTodayIntake(),s.dailyGoalMl).catch(()=>{})
        return
      }
    }
    void refreshHydrationNotifications().catch(()=>{});
  });
}

export function subscribeToForegroundNotificationActions(): () => void {
  return notifee.onForegroundEvent(async ({ type, detail }) => {
    await handleNotificationEvent(type, detail);
  });
}
