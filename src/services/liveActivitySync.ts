import { AppState, Platform, type AppStateStatus } from 'react-native';
import { liveActivityBridge, type LiveActivitySnapshot } from '../native/liveActivity';
import { useHydrationStore } from '../store/hydrationStore';
import { isWithinQuietHours } from '../store/hydrationMath';

export function subscribeToLiveActivityUpdates(): () => void {
  if (Platform.OS !== 'ios') return () => undefined;

  let synchronization = Promise.resolve();
  const enqueueSynchronization = (): void => {
    synchronization = synchronization
      .catch((error: unknown) => console.warn('AquaFlow Live Activity sync failed.', error))
      .then(async () => {
        await importPendingHydrationLogs();
        await synchronizeActivity();
      });
  };

  const unsubscribeStore = useHydrationStore.subscribe((state, previousState) => {
    if (
      state.logs !== previousState.logs
      || state.dayKey !== previousState.dayKey
      || state.dailyGoalMl !== previousState.dailyGoalMl
      || state.reminders !== previousState.reminders
    ) {
      enqueueSynchronization();
    }
  });

  const appStateSubscription = AppState.addEventListener('change', (state: AppStateStatus) => {
    if (state === 'active') enqueueSynchronization();
  });

  enqueueSynchronization();
  return () => {
    unsubscribeStore();
    appStateSubscription.remove();
  };
}

async function synchronizeActivity(): Promise<void> {
  const state = useHydrationStore.getState();
  const currentMl = state.getTodayIntake();
  const nextReminderAt = findNextReminderAt(state.reminders, currentMl, state.dailyGoalMl);
  const snapshot: LiveActivitySnapshot = {
    currentMl,
    goalMl: state.dailyGoalMl,
    nextReminderEpochMs: nextReminderAt?.getTime() ?? null,
  };

  if (currentMl <= 0) {
    await liveActivityBridge.end();
    return;
  }

  const updated = await liveActivityBridge.update(snapshot);
  if (!updated) await liveActivityBridge.start(snapshot);
}

function findNextReminderAt(
  reminders: ReturnType<typeof useHydrationStore.getState>['reminders'],
  currentMl: number,
  goalMl: number,
  from = new Date(),
): Date | undefined {
  if (!reminders.enabled || (reminders.autoPauseAtGoal && currentMl >= goalMl)) return undefined;

  const candidate = new Date(from);
  const searchLimit = Math.ceil((48 * 60) / reminders.intervalMinutes);
  for (let index = 0; index < searchLimit; index += 1) {
    candidate.setMinutes(candidate.getMinutes() + reminders.intervalMinutes);
    if (!isWithinQuietHours(reminders, candidate)) return candidate;
  }
  return undefined;
}

async function importPendingHydrationLogs(): Promise<void> {
  const pendingLogs = liveActivityBridge.getPendingLogs();
  if (pendingLogs.length === 0) return;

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
  liveActivityBridge.acknowledgePendingLogs(pendingLogs.map((entry) => entry.id));
}
