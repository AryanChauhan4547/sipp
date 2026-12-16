import { DRINK_CATALOG, drinks } from '../theme/tokens';
export const DRINK_TYPES = Object.fromEntries(
  drinks.map((d) => [d, DRINK_CATALOG[d].factor]),
) as Record<keyof typeof DRINK_CATALOG, number>;
export const STREAK_REWARD_INTERVAL_DAYS = 30;

export type DrinkType = keyof typeof DRINK_TYPES;

export interface HydrationLog {
  id: string;
  drinkType: DrinkType;
  amountMl: number;
  hydrationMl: number;
  loggedAt: string;
}

export interface DailyHistory {
  date: string;
  intakeMl: number;
  goalMet: boolean;
}

export interface ReminderSettings {
  enabled: boolean;
  intervalMinutes: number;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  autoPauseAtGoal: boolean;
}

export function getLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function calculateHydration(
  amountMl: number,
  drinkType: DrinkType,
): number {
  if (!Number.isFinite(amountMl) || amountMl <= 0) {
    throw new RangeError('Drink amount must be a positive finite number.');
  }
  return Math.round(amountMl * DRINK_TYPES[drinkType]);
}

// Zustand replaces the log array on writes. Share one local-day index across
// screens and let obsolete snapshots be collected with their array.
type HistoryIndex = {
  zone: string;
  rows: Map<string, HydrationLog[]>;
  totals: Map<string, number>;
};
const snapshots = new WeakMap<readonly HydrationLog[], HistoryIndex>();
export function historyIndex(logs: readonly HydrationLog[]) {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const cached = snapshots.get(logs);
  if (cached && cached.zone === zone) return cached;
  const rows = new Map<string, HydrationLog[]>();
  const totals = new Map<string, number>();
  for (const log of logs) {
    const day = getLocalDateKey(new Date(log.loggedAt));
    const bucket = rows.get(day);
    if (bucket) bucket.push(log);
    else rows.set(day, [log]);
    totals.set(day, (totals.get(day) ?? 0) + log.hydrationMl);
  }
  const index = { zone, rows, totals };
  snapshots.set(logs, index);
  return index;
}

export function getDailyIntake(
  logs: readonly HydrationLog[],
  date: Date,
): number {
  return historyIndex(logs).totals.get(getLocalDateKey(date)) ?? 0;
}

export function aggregateHistory(
  logs: readonly HydrationLog[],
  dailyGoalMl: number,
  endDate: Date = new Date(),
  days = 30,
): DailyHistory[] {
  if (!Number.isInteger(days) || days < 1) {
    throw new RangeError('History length must be a positive integer.');
  }
  const { totals } = historyIndex(logs);

  const history: DailyHistory[] = [];
  const cursor = new Date(
    endDate.getFullYear(),
    endDate.getMonth(),
    endDate.getDate(),
  );
  cursor.setDate(cursor.getDate() - days + 1);
  for (let index = 0; index < days; index += 1) {
    const date = getLocalDateKey(cursor);
    const intakeMl = totals.get(date) ?? 0;
    history.push({ date, intakeMl, goalMet: intakeMl >= dailyGoalMl });
    cursor.setDate(cursor.getDate() + 1);
  }
  return history;
}

export function calculateStreak(
  logs: readonly HydrationLog[],
  dailyGoalMl: number,
  today: Date = new Date(),
  goals: Record<string, number> = {},
): number {
  const { totals } = historyIndex(logs);
  const cursor = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );
  if (
    (totals.get(getLocalDateKey(cursor)) ?? 0) <
    (goals[getLocalDateKey(cursor)] ?? dailyGoalMl)
  ) {
    cursor.setDate(cursor.getDate() - 1);
  }

  let streak = 0;
  while (
    (totals.get(getLocalDateKey(cursor)) ?? 0) >=
    (goals[getLocalDateKey(cursor)] ?? dailyGoalMl)
  ) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function parseTime(value: string): number {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) {
    throw new RangeError(`Invalid 24-hour time: ${value}`);
  }
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) {
    throw new RangeError(`Invalid 24-hour time: ${value}`);
  }
  return hours * 60 + minutes;
}

export function validateReminderSettings(settings: ReminderSettings): void {
  if (
    !Number.isInteger(settings.intervalMinutes) ||
    settings.intervalMinutes < 5 ||
    settings.intervalMinutes > 1440
  ) {
    throw new RangeError(
      'Reminder interval must be an integer between 5 and 1440 minutes.',
    );
  }
  parseTime(settings.quietHoursStart);
  parseTime(settings.quietHoursEnd);
}

export function isWithinQuietHours(
  settings: ReminderSettings,
  date: Date = new Date(),
): boolean {
  if (!settings.quietHoursEnabled) {
    return false;
  }
  const start = parseTime(settings.quietHoursStart);
  const end = parseTime(settings.quietHoursEnd);
  if (start === end) {
    return false;
  }
  const current = date.getHours() * 60 + date.getMinutes();
  return start < end
    ? current >= start && current < end
    : current >= start || current < end;
}

export function getFirstReminderTomorrow(
  settings: ReminderSettings,
  from: Date = new Date(),
): Date {
  validateReminderSettings(settings);
  const candidate = new Date(
    from.getFullYear(),
    from.getMonth(),
    from.getDate() + 1,
  );
  candidate.setMinutes(candidate.getMinutes() + settings.intervalMinutes);
  const attempts = Math.ceil((48 * 60) / settings.intervalMinutes);
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (!isWithinQuietHours(settings, candidate)) return candidate;
    candidate.setMinutes(candidate.getMinutes() + settings.intervalMinutes);
  }
  throw new RangeError('Could not find a reminder time outside quiet hours.');
}

export function shouldSendReminder(
  settings: ReminderSettings,
  intakeMl: number,
  dailyGoalMl: number,
  date: Date = new Date(),
): boolean {
  if (!settings.enabled || isWithinQuietHours(settings, date)) {
    return false;
  }
  if (settings.autoPauseAtGoal && intakeMl >= dailyGoalMl) {
    return false;
  }
  return true;
}
