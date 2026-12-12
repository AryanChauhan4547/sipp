import {
  aggregateHistory,
  calculateHydration,
  calculateStreak,
  getDailyIntake,
  getFirstReminderTomorrow,
  getLocalDateKey,
  isWithinQuietHours,
  type HydrationLog,
  type ReminderSettings,
} from '../src/store/hydrationMath';

function log(id: string, amount: number, date: Date): HydrationLog {
  return {
    id,
    drinkType: 'Water',
    amountMl: amount,
    hydrationMl: amount,
    loggedAt: date.toISOString(),
  };
}

describe('hydration math', () => {
  it('applies each drink hydration multiplier and rounds to whole millilitres', () => {
    expect(calculateHydration(250, 'Water')).toBe(250);
    expect(calculateHydration(250, 'Milk')).toBe(275);
    expect(calculateHydration(250, 'Electrolytes')).toBe(300);
    expect(calculateHydration(250, 'Tea')).toBe(225);
    expect(calculateHydration(250, 'Coffee')).toBe(200);
    expect(calculateHydration(101, 'Tea')).toBe(91);
  });

  it('rejects non-positive or non-finite drink amounts', () => {
    expect(() => calculateHydration(0, 'Water')).toThrow(RangeError);
    expect(() => calculateHydration(Number.NaN, 'Water')).toThrow(RangeError);
  });

  it('rolls daily totals over at local midnight', () => {
    const beforeMidnight = new Date(2026, 11, 11, 23, 59);
    const afterMidnight = new Date(2026, 11, 12, 0, 1);
    const logs = [log('before', 400, beforeMidnight), log('after', 250, afterMidnight)];
    expect(getLocalDateKey(beforeMidnight)).not.toBe(getLocalDateKey(afterMidnight));
    expect(getDailyIntake(logs, beforeMidnight)).toBe(400);
    expect(getDailyIntake(logs, afterMidnight)).toBe(250);
  });

  it('counts consecutive completed goal days and resumes after an unfinished current day', () => {
    const today = new Date(2026, 11, 12, 12);
    const logs = [
      log('day-10', 100, new Date(2026, 11, 10, 12)),
      log('day-11', 100, new Date(2026, 11, 11, 12)),
      log('day-12', 100, new Date(2026, 11, 12, 12)),
    ];
    expect(calculateStreak(logs, 100, today)).toBe(3);
    expect(calculateStreak(logs.slice(0, 2), 100, today)).toBe(2);
    expect(calculateStreak([logs[0]!], 100, today)).toBe(0);
  });

  it('returns a chronological 30-day history including empty days', () => {
    const endDate = new Date(2026, 11, 12, 12);
    const history = aggregateHistory([log('today', 3200, endDate)], 3000, endDate);
    expect(history).toHaveLength(30);
    expect(history[0]?.date).toBe(getLocalDateKey(new Date(2026, 10, 13, 12)));
    expect(history.at(-1)).toEqual({ date: '2026-12-12', intakeMl: 3200, goalMet: true });
    expect(history[0]?.intakeMl).toBe(0);
  });

  it('handles quiet hours within a day and across midnight with an exclusive end', () => {
    const settings: ReminderSettings = {
      enabled: true,
      intervalMinutes: 60,
      quietHoursEnabled: true,
      quietHoursStart: '22:00',
      quietHoursEnd: '07:00',
      autoPauseAtGoal: true,
    };
    expect(isWithinQuietHours(settings, new Date(2026, 11, 12, 22, 0))).toBe(true);
    expect(isWithinQuietHours(settings, new Date(2026, 11, 12, 6, 59))).toBe(true);
    expect(isWithinQuietHours(settings, new Date(2026, 11, 12, 7, 0))).toBe(false);
    expect(isWithinQuietHours({ ...settings, quietHoursStart: '13:00', quietHoursEnd: '15:00' }, new Date(2026, 11, 12, 14, 30))).toBe(true);
    expect(isWithinQuietHours({ ...settings, quietHoursEnabled: false }, new Date(2026, 11, 12, 23, 0))).toBe(false);
  });

  it('resumes a goal-paused reminder on the next day outside quiet hours', () => {
    const settings: ReminderSettings = {
      enabled: true,
      intervalMinutes: 60,
      quietHoursEnabled: true,
      quietHoursStart: '22:00',
      quietHoursEnd: '07:00',
      autoPauseAtGoal: true,
    };
    const next = getFirstReminderTomorrow(settings, new Date(2026, 11, 12, 18));
    expect(getLocalDateKey(next)).toBe('2026-12-13');
    expect(next.getHours()).toBe(7);
    expect(next.getMinutes()).toBe(0);

    const noQuietHours = getFirstReminderTomorrow({ ...settings, quietHoursEnabled: false }, new Date(2026, 11, 12, 18));
    expect(noQuietHours.getHours()).toBe(1);
  });
});
