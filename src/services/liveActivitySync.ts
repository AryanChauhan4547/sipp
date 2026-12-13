import { getDailyDrinkBreakdown } from '../store/summary';
import { AppState, Platform, type AppStateStatus } from 'react-native';
import {
  liveActivityBridge,
  type LiveActivitySnapshot,
} from '../native/liveActivity';
import { useHydrationStore } from '../store/hydrationStore';

export function subscribeToLiveActivityUpdates(): () => void {
  if (Platform.OS !== 'ios') return () => undefined;

  let synchronization = Promise.resolve();
  const enqueueSynchronization = (manual = false): void => {
    synchronization = synchronization

      .then(async () => {
        if (!useHydrationStore.getState().onboardingCompleted) return;
        if (importPendingHydrationLogs()) return;
        await synchronizeActivity(manual);
      })
      .catch((error: unknown) =>
        console.warn('Sipp Live Activity sync failed', error),
      );
  };

  const unsubscribeStore = useHydrationStore.subscribe(
    (state, previousState) => {
      if (
        state.liveEnabled !== previousState.liveEnabled ||
        state.logs !== previousState.logs ||
        state.dayKey !== previousState.dayKey ||
        state.dailyGoalMl !== previousState.dailyGoalMl ||
        state.onboardingCompleted !== previousState.onboardingCompleted ||
        state.smartResetOnLog !== previousState.smartResetOnLog ||
        state.reminders !== previousState.reminders
      ) {
        const last = state.logs.at(-1);
        enqueueSynchronization(
          state.logs.length > previousState.logs.length &&
            !last?.id.startsWith('app-intent-'),
        );
      }
    },
  );

  const appStateSubscription = AppState.addEventListener(
    'change',
    (state: AppStateStatus) => {
      if (state === 'active') enqueueSynchronization();
    },
  );

  enqueueSynchronization();
  return () => {
    unsubscribeStore();
    appStateSubscription.remove();
  };
}

async function synchronizeActivity(manual: boolean): Promise<void> {
  const state = useHydrationStore.getState();
  const currentMl = state.getTodayIntake();
  const r = state.reminders;
  const minutes = (value: string) =>
    Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
  const nextReminderEpochMs = await liveActivityBridge.prepare({
    current: currentMl,
    live: Number(state.liveEnabled),
    ...Object.fromEntries(
      getDailyDrinkBreakdown(state.logs, state.dayKey).mix.map((m) => [
        m.type,
        m.ml,
      ]),
    ),
    goal: state.dailyGoalMl,
    baseGoal: state.baseGoal,
    interval: r.intervalMinutes,
    wake: minutes(r.quietHoursEnd),
    sleep: minutes(r.quietHoursStart),
    pause: Number(r.autoPauseAtGoal),
    enabled: Number(r.enabled),
    quiet: Number(r.quietHoursEnabled),
    smart: Number(state.smartResetOnLog),
    manual: Number(manual),
  });
  if (!useHydrationStore.getState().onboardingCompleted) {
    liveActivityBridge.clearSharedData();
    return;
  }
  const snapshot: LiveActivitySnapshot = {
    currentMl,
    goalMl: state.dailyGoalMl,
    nextReminderEpochMs,
  };

  const updated = await liveActivityBridge.update(snapshot);
  if (!state.liveEnabled || currentMl <= 0 || currentMl >= state.dailyGoalMl) {
    await liveActivityBridge.end();
    return;
  }

  if (!updated) await liveActivityBridge.start(snapshot);
}

function importPendingHydrationLogs(): boolean {
  const pendingLogs = [
    ...new Map(
      liveActivityBridge.getPendingLogs().map((entry) => [entry.id, entry]),
    ).values(),
  ];
  if (pendingLogs.length === 0) return false;

  const store = useHydrationStore.getState();
  for (const pendingLog of pendingLogs) {
    store.importDrink({
      id: `app-intent-${pendingLog.id}`,
      drinkType: pendingLog.drinkType,
      amountMl: pendingLog.amountMl,
      hydrationMl: pendingLog.amountMl,
      loggedAt: pendingLog.loggedAt,
    });
  }
  liveActivityBridge.acknowledgePendingLogs(
    pendingLogs.map((entry) => entry.id),
  );
  return store.logs !== useHydrationStore.getState().logs;
}
