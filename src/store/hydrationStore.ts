import { defaults, type Preferences } from './smart';
import { createMMKV } from 'react-native-mmkv';
import { create } from 'zustand';
import {
  createJSONStorage,
  persist,
  type StateStorage,
} from 'zustand/middleware';
import {
  aggregateHistory,
  calculateHydration,
  calculateStreak,
  DRINK_TYPES,
  getDailyIntake,
  getLocalDateKey,
  shouldSendReminder,
  STREAK_REWARD_INTERVAL_DAYS,
  type DrinkType,
  type HydrationLog,
  type ReminderSettings,
  validateReminderSettings,
} from './hydrationMath';

const mmkv = createMMKV({ id: 'sipp-hydration' });

const mmkvStorage: StateStorage = {
  getItem: (name) => mmkv.getString(name) ?? null,
  setItem: (name, value) => mmkv.set(name, value),
  removeItem: (name) => {
    mmkv.remove(name);
  },
};

let cleanup: () => Promise<void> = async () => {};
export function registerResetCleanup(fn: () => Promise<void>) {
  cleanup = fn;
}

export interface HydrationState extends Preferences {
  gardenSeed: number;
  characterStart: string;
  gardenWeather: boolean;
  setGardenWeather: (enabled: boolean) => void;
  configure: (settings: Partial<Preferences>) => void;
  resetAllData: () => Promise<void>;
  boost: (key: 'heatBoost' | 'workoutBoost') => void;
  dailyGoalMl: number;
  logs: HydrationLog[];
  dayKey: string;
  earnedMilestones: number[];
  reminders: ReminderSettings;
  theme: 'light' | 'dark' | 'system';
  refreshDay: (date?: Date) => boolean;
  addDrink: (drinkType: DrinkType, amountMl: number, loggedAt?: Date) => string;
  importDrink: (log: HydrationLog) => void;
  deleteLog: (id: string) => void;
  undoLastLog: () => HydrationLog | undefined;
  setDailyGoal: (goalMl: number) => void;
  setReminderSettings: (settings: Partial<ReminderSettings>) => void;
  setTheme: (theme: HydrationState['theme']) => void;
  getTodayIntake: (date?: Date) => number;
  getStreak: (date?: Date) => number;
  getHistory: (endDate?: Date) => ReturnType<typeof aggregateHistory>;
  shouldSendReminder: (date?: Date) => boolean;
}

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  enabled: true,
  intervalMinutes: 60,
  quietHoursEnabled: true,
  quietHoursStart: '22:00',
  quietHoursEnd: '07:00',
  autoPauseAtGoal: true,
};

export const useHydrationStore = create<HydrationState>()(
  persist(
    (set, get) => ({
      ...defaults,
      characterStart: getLocalDateKey(new Date()),
      gardenSeed: Math.floor(Math.random() * 0x100000000),
      gardenWeather: false,
      setGardenWeather: (gardenWeather) => set({ gardenWeather }),
      configure: (settings) => set(settings),
      resetAllData: async () => {
        set({
          ...defaults,
          characterStart: getLocalDateKey(new Date()),
          gardenSeed: Math.floor(Math.random() * 0x100000000),
          gardenWeather: false,
          dailyGoalMl: 3000,
          logs: [],
          earnedMilestones: [],
          theme: 'system',
          dayKey: getLocalDateKey(new Date()),
          reminders: { ...DEFAULT_REMINDER_SETTINGS, enabled: false },
        });
        mmkv.remove('sipp-hydration-v1');
        await cleanup();
      },
      boost: (key) => {
        get().refreshDay();
        const state = get();
        if (state[key]) return;
        const dailyGoalMl =
          state.dailyGoalMl + (key === 'heatBoost' ? 400 : 500);
        set({
          [key]: true,
          dailyGoalMl,
          goals: { ...state.goals, [state.dayKey]: dailyGoalMl },
        });
      },
      dailyGoalMl: 3000,
      logs: [],
      dayKey: getLocalDateKey(new Date()),
      earnedMilestones: [],
      reminders: DEFAULT_REMINDER_SETTINGS,
      theme: 'system',
      refreshDay: (date = new Date()) => {
        const state = get();
        const dayKey = getLocalDateKey(date);
        const earnedMilestones = addCompletedStreakMilestones(
          state.logs,
          state.dailyGoalMl,
          state.earnedMilestones,
          date,
          state.goals,
        );
        const rewardsChanged =
          earnedMilestones.length !== state.earnedMilestones.length ||
          earnedMilestones.some(
            (milestone, index) => milestone !== state.earnedMilestones[index],
          );
        if (state.dayKey === dayKey && !rewardsChanged) return false;
        set({
          dayKey,
          earnedMilestones,
          ...(state.dayKey !== dayKey
            ? {
                heatBoost: false,
                workoutBoost: false,
                dailyGoalMl: state.baseGoal,
              }
            : {}),
        });
        return true;
      },
      addDrink: (drinkType, amountMl, loggedAt = new Date()) => {
        get().refreshDay();
        const log: HydrationLog = {
          id: createLogId(),
          drinkType,
          amountMl,
          hydrationMl: calculateHydration(amountMl, drinkType),
          loggedAt: loggedAt.toISOString(),
        };
        set((state) => {
          const logs = [...state.logs, log];
          return {
            logs,
            goals: {
              ...state.goals,
              [getLocalDateKey(loggedAt)]:
                state.goals[getLocalDateKey(loggedAt)] ?? state.dailyGoalMl,
            },
            dayKey: getLocalDateKey(new Date()),
            earnedMilestones: addCompletedStreakMilestones(
              logs,
              state.dailyGoalMl,
              state.earnedMilestones,
              loggedAt,
              state.goals,
            ),
          };
        });
        return log.id;
      },
      importDrink: (incomingLog) => {
        get().refreshDay();
        if (
          !incomingLog.id.trim() ||
          !Number.isFinite(Date.parse(incomingLog.loggedAt))
        ) {
          throw new RangeError(
            'Imported hydration log requires an id and valid timestamp.',
          );
        }
        if (!(incomingLog.drinkType in DRINK_TYPES)) {
          throw new RangeError(
            'Imported hydration log has an unsupported drink type.',
          );
        }
        const amountMl = Math.round(incomingLog.amountMl);
        const hydrationMl = calculateHydration(amountMl, incomingLog.drinkType);
        const loggedAt = new Date(incomingLog.loggedAt);
        set((state) => {
          if (state.logs.some((log) => log.id === incomingLog.id)) return state;
          const logs = [
            ...state.logs,
            {
              ...incomingLog,
              amountMl,
              hydrationMl,
              loggedAt: loggedAt.toISOString(),
            },
          ];
          return {
            logs,
            goals: {
              ...state.goals,
              [getLocalDateKey(loggedAt)]:
                state.goals[getLocalDateKey(loggedAt)] ?? state.dailyGoalMl,
            },
            dayKey: getLocalDateKey(new Date()),
            earnedMilestones: addCompletedStreakMilestones(
              logs,
              state.dailyGoalMl,
              state.earnedMilestones,
              loggedAt,
              state.goals,
            ),
          };
        });
      },
      deleteLog: (id) =>
        set((state) => ({ logs: state.logs.filter((log) => log.id !== id) })),
      undoLastLog: () => {
        const logs = get().logs;
        const latest = logs.at(-1);
        if (!latest) {
          return undefined;
        }
        set({ logs: logs.slice(0, -1) });
        return latest;
      },
      setDailyGoal: (goalMl) => {
        if (!Number.isFinite(goalMl) || goalMl <= 0) {
          throw new RangeError(
            'Daily hydration goal must be a positive finite number.',
          );
        }
        const state = get(),
          baseGoal = Math.round(goalMl);
        const dailyGoalMl =
          baseGoal +
          (state.workoutBoost ? 500 : 0) +
          (state.heatBoost ? 400 : 0);
        set({
          baseGoal,
          dailyGoalMl,
          goals: { ...state.goals, [state.dayKey]: dailyGoalMl },
        });
      },
      setReminderSettings: (settings) =>
        set((state) => {
          const reminders = { ...state.reminders, ...settings };
          validateReminderSettings(reminders);
          return { reminders };
        }),
      setTheme: (theme) => set({ theme }),
      getTodayIntake: (date = new Date()) => getDailyIntake(get().logs, date),
      getStreak: (date = new Date()) =>
        calculateStreak(get().logs, get().baseGoal, date, get().goals),
      getHistory: (endDate = new Date()) =>
        aggregateHistory(get().logs, get().dailyGoalMl, endDate, 30),
      shouldSendReminder: (date = new Date()) => {
        const state = get();
        return shouldSendReminder(
          state.reminders,
          getDailyIntake(state.logs, date),
          state.dailyGoalMl,
          date,
        );
      },
    }),
    {
      name: 'sipp-hydration-v1',
      storage: createJSONStorage(() => mmkvStorage),
      version: 1,
      merge: (persisted, current) => {
        const saved = persisted as Partial<HydrationState> | undefined;
        return {
          ...current,
          ...saved,
          // Older installs stored weighted volumes. Preserve the measured serving.
          logs: saved?.logs?.map(log => ({ ...log, hydrationMl: log.amountMl })) ?? current.logs,
          baseGoal: saved?.baseGoal ?? saved?.dailyGoalMl ?? 3000,
          onboardingCompleted:
            saved?.onboardingCompleted ?? Boolean(saved?.logs?.length),
          reminders: {
            ...current.reminders,
            ...saved?.reminders,
            autoPauseAtGoal:
              saved?.reminders?.autoPauseAtGoal ??
              current.reminders.autoPauseAtGoal,
          },
        };
      },
      partialize: (state) => ({
        characterStart: state.characterStart,
        gardenSeed: state.gardenSeed,
        gardenWeather: state.gardenWeather,
        ...Object.fromEntries(
          Object.keys(defaults).map((k) => [k, state[k as keyof Preferences]]),
        ),
        dayKey: state.dayKey,
        dailyGoalMl: state.dailyGoalMl,
        logs: state.logs,
        earnedMilestones: state.earnedMilestones,
        reminders: state.reminders,
        theme: state.theme,
      }),
    },
  ),
);

export function persistGardenSeed() {
  useHydrationStore.setState({
    gardenSeed: useHydrationStore.getState().gardenSeed,
  });
}

let logSequence = 0;

function addCompletedStreakMilestones(
  logs: readonly HydrationLog[],
  dailyGoalMl: number,
  earnedMilestones: readonly number[],
  date: Date,
  goals: Record<string, number>,
): number[] {
  const completedStreak = calculateStreak(logs, dailyGoalMl, date, goals);
  const highestMilestone =
    Math.floor(completedStreak / STREAK_REWARD_INTERVAL_DAYS) *
    STREAK_REWARD_INTERVAL_DAYS;
  const milestones = new Set(earnedMilestones);
  for (
    let milestone = STREAK_REWARD_INTERVAL_DAYS;
    milestone <= highestMilestone;
    milestone += STREAK_REWARD_INTERVAL_DAYS
  ) {
    milestones.add(milestone);
  }
  return [...milestones].sort((left, right) => left - right);
}

function createLogId(): string {
  logSequence += 1;
  return `drink-${Date.now()}-${logSequence}`;
}
