import { z } from 'zod';
import { calculateHydration, getLocalDateKey } from '../store/hydrationMath';
import type { HydrationState } from '../store/hydrationStore';
import { nutrition } from '../store/nutrition';
import { resolveVesselIcon, vesselKeys } from '../store/vessels';
import { drinks } from '../theme/tokens';

export const MAX_BACKUP_BYTES = 16 * 1024 * 1024;
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const goal = z.int().positive().max(10000);
const metric = z.number().nonnegative();
const fields = z
  .strictObject({
    id: z
      .string()
      .min(1)
      .max(256)
      .refine((id) => !!id.trim()),
    loggedAt: z.iso.datetime(),
    drinkType: z.enum(drinks),
    amountMl: z.int().positive().max(20000),
    hydrationMl: z.int().nonnegative(),
    caffeineMg: metric,
    sugarG: metric,
    proteinG: metric,
    sodiumMg: metric,
    kcal: metric,
  });
const entry = fields.refine((l) => {
    const expected = nutrition(l.drinkType, l.amountMl);
    return (
      l.hydrationMl === calculateHydration(l.amountMl, l.drinkType) &&
      l.caffeineMg === expected.caffeineMg &&
      l.sugarG === expected.sugarG &&
      l.proteinG === expected.proteinG &&
      l.sodiumMg === expected.sodiumMg &&
      l.kcal === expected.kcal
    );
  });

// Only allow Sipp fields. Methods, permissions and unrelated storage never enter the archive.
const schema = z
  .strictObject({
    format: z.literal('sipp-hydration'),
    version: z.literal(2),
    exportedAt: z.iso.datetime(),
    dayKey: z.iso.date(),
    logs: z
      .array(entry)
      .refine((rows) => new Set(rows.map((l) => l.id)).size === rows.length),
    baseGoal: goal,
    dailyGoalMl: z.int().positive().max(10900),
    goals: z.record(z.iso.date(), z.int().positive().max(10900)),
    workoutBoost: z.boolean(),
    heatBoost: z.boolean(),
    earnedMilestones: z.array(z.int().positive().multipleOf(30)),
    vessels: z.array(
      z.strictObject({
        label: z.string().trim().min(1).max(24),
        ml: z.int().min(1).max(3000),
        icon: z.enum(vesselKeys),
      }),
    ),
    reminders: z.strictObject({
      enabled: z.boolean(),
      intervalMinutes: z.int().min(5).max(1440),
      quietHoursEnabled: z.boolean(),
      quietHoursStart: time,
      quietHoursEnd: time,
      autoPauseAtGoal: z.boolean(),
    }),
    preferences: z.strictObject({
      theme: z.enum(['light', 'dark', 'system']),
      hapticsEnabled: z.boolean(),
      soundEnabled: z.boolean(),
      gyroEnabled: z.boolean(),
      liveEnabled: z.boolean(),
      smartResetOnLog: z.boolean(),
      caffeineHours: z.number().min(0).max(24),
      weightKg: z.number().positive().max(1000),
      activity: z.number().nonnegative().max(10),
    }),
  })
  .refine(
    (s) =>
      s.dailyGoalMl ===
      s.baseGoal + (s.workoutBoost ? 500 : 0) + (s.heatBoost ? 400 : 0),
  );
export type HydrationBackup = z.infer<typeof schema>;

export function makeBackup(s: HydrationState, now = new Date()) {
  const dayKey = getLocalDateKey(now),
    today = s.dayKey === dayKey;
  const data: HydrationBackup = {
    format: 'sipp-hydration',
    version: 2,
    exportedAt: now.toISOString(),
    dayKey,
    logs: s.logs.map(({ id, loggedAt, drinkType, amountMl, hydrationMl }) => ({
      id,
      loggedAt,
      drinkType,
      amountMl,
      hydrationMl,
      ...nutrition(drinkType, amountMl),
    })),
    baseGoal: s.baseGoal,
    dailyGoalMl: today ? s.dailyGoalMl : s.baseGoal,
    goals: s.goals,
    workoutBoost: today && s.workoutBoost,
    heatBoost: today && s.heatBoost,
    earnedMilestones: s.earnedMilestones,
    vessels: s.vessels.map(({ label, ml, icon }) => ({
      label,
      ml,
      icon: resolveVesselIcon(icon),
    })),
    reminders: s.reminders,
    preferences: {
      theme: s.theme,
      hapticsEnabled: s.hapticsEnabled,
      soundEnabled: s.soundEnabled,
      gyroEnabled: s.gyroEnabled,
      liveEnabled: s.liveEnabled,
      smartResetOnLog: s.smartResetOnLog,
      caffeineHours: s.caffeineHours,
      weightKg: s.weightKg,
      activity: s.activity,
    },
  };
  return {
    filename: 'sipp-backup-' + dayKey + '.json',
    json: JSON.stringify(schema.parse(data)),
  };
}

export function parseBackup(json: string): HydrationBackup {
  const input = JSON.parse(json);
  if (input?.version === 1 && Array.isArray(input.logs)) {
    // v1's derived fields are obsolete. Validate the original records first.
    input.logs = z.array(fields).parse(input.logs).map(log => ({
      ...log,
      hydrationMl: log.amountMl,
      ...nutrition(log.drinkType, log.amountMl),
    }));
    input.version = 2;
  }
  return schema.parse(input);
}

// Produce one store update, so subscribers never see a partially restored day.
export function restoredState(data: HydrationBackup, now = new Date()) {
  const dayKey = getLocalDateKey(now),
    sameDay = data.dayKey === dayKey;
  return {
    ...data.preferences,
    logs: data.logs.map(
      ({ id, drinkType, loggedAt, amountMl, hydrationMl }) => ({
        id,
        drinkType,
        loggedAt,
        amountMl,
        hydrationMl,
      }),
    ),
    reminders: data.reminders,
    vessels: data.vessels,
    dayKey,
    goals: data.goals,
    baseGoal: data.baseGoal,
    earnedMilestones: data.earnedMilestones,
    dailyGoalMl: sameDay ? data.dailyGoalMl : data.baseGoal,
    workoutBoost: sameDay && data.workoutBoost,
    heatBoost: sameDay && data.heatBoost,
  } satisfies Partial<HydrationState>;
}
