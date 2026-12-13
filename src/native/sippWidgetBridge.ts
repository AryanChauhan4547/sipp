import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';
import { useHydrationStore } from '../store/hydrationStore';
import { calculateHydration } from '../store/hydrationMath';
import { getDailyDrinkBreakdown } from '../store/summary';

const types = {
  water: 'Water',
  electrolytes: 'Electrolytes',
  tea: 'Tea',
} as const;
interface WidgetLog {
  id: string;
  drinkType: keyof typeof types;
  amountMl: number;
  timestamp: number;
}
interface WidgetModule {
  pending(): string;
  syncStateToWidgets(payload: string): void;
  nextReminder(): number;
  snooze(): number;
  clear(): void;
}
const bridge =
  Platform.OS === 'android'
    ? requireOptionalNativeModule<WidgetModule>('SippWidget')
    : null;
export const hasWidgetBridge = () => !!bridge;
export const getPendingReminderSnooze = () => bridge?.snooze() ?? 0;
export const widgetReminderTime = () => bridge?.nextReminder() ?? 0;
export const clearWidgets = () => bridge?.clear();

export function syncStateToWidgets(
  nextReminderEpochMs?: number,
  acknowledged: string[] = [],
  handledSnooze?: number,
) {
  if (!bridge) return;
  const s = useHydrationStore.getState();
  const day = getDailyDrinkBreakdown(s.logs, s.dayKey);
  bridge.syncStateToWidgets(
    JSON.stringify({
      todayDate: s.dayKey,
      totalIntakeMl: day.effectiveMl,
      pureWaterMl: day.mix.find((m) => m.type === 'Water')?.ml ?? 0,
      dailyGoalMl: s.dailyGoalMl,
      baseGoal: s.baseGoal,
      streakDays: s.getStreak(),
      enabled: s.liveEnabled,
      haptics: s.hapticsEnabled,
      smart: s.smartResetOnLog,
      reminders: s.reminders,
      nextReminderEpochMs,
      acknowledged,
      handledSnooze,
    }),
  );
}

// The receiver keeps each ID until MMKV has persisted the log. A crash before
// acknowledgement replays the same IDs, which importDrink safely ignores.
export function consumePendingWidgetLogs() {
  if (!bridge) return 0;
  const pending: WidgetLog[] = JSON.parse(bridge.pending());
  if (!pending.length) return 0;
  const state = useHydrationStore.getState();
  state.refreshDay();
  const accepted: string[] = [];
  for (const item of pending) {
    if (
      !Object.prototype.hasOwnProperty.call(types, item.drinkType) ||
      !item.id?.trim() ||
      !Number.isInteger(item.amountMl) ||
      item.amountMl < 1 ||
      item.amountMl > 3000 ||
      !Number.isFinite(new Date(item.timestamp).getTime())
    )
      continue;
    const drinkType = types[item.drinkType];
    state.importDrink({
      id: item.id,
      amountMl: item.amountMl,
      drinkType,
      loggedAt: new Date(item.timestamp).toISOString(),
      hydrationMl: calculateHydration(item.amountMl, drinkType),
    });
    accepted.push(item.id);
  }
  syncStateToWidgets(undefined, accepted);
  return accepted.length;
}

export function nextWidgetReminder(fallback: number, now = Date.now()) {
  const snooze = getPendingReminderSnooze();
  if (snooze > now) return snooze;
  const next = widgetReminderTime();
  return next > now ? next : fallback;
}
