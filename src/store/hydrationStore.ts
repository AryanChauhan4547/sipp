import { createMMKV } from 'react-native-mmkv';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import {
  aggregateHistory,
  calculateHydration,
  calculateStreak,
  DRINK_TYPES,
  getDailyIntake,
  shouldSendReminder,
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

export interface HydrationState {
  dailyGoalMl: number;
  logs: HydrationLog[];
  reminders: ReminderSettings;
  theme: 'light' | 'dark' | 'system';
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
      dailyGoalMl: 3000,
      logs: [],
      reminders: DEFAULT_REMINDER_SETTINGS,
      theme: 'system',
      addDrink: (drinkType, amountMl, loggedAt = new Date()) => {
        const log: HydrationLog = {
          id: createLogId(),
          drinkType,
          amountMl,
          hydrationMl: calculateHydration(amountMl, drinkType),
          loggedAt: loggedAt.toISOString(),
        };
        set((state) => ({ logs: [...state.logs, log] }));
        return log.id;
      },
      importDrink: (incomingLog) => {
        if (!incomingLog.id.trim() || !Number.isFinite(Date.parse(incomingLog.loggedAt))) {
          throw new RangeError('Imported hydration log requires an id and valid timestamp.');
        }
        if (!(incomingLog.drinkType in DRINK_TYPES)) {
          throw new RangeError('Imported hydration log has an unsupported drink type.');
        }
        const amountMl = Math.round(incomingLog.amountMl);
        const hydrationMl = calculateHydration(amountMl, incomingLog.drinkType);
        set((state) => {
          if (state.logs.some((log) => log.id === incomingLog.id)) return state;
          return {
            logs: [...state.logs, {
              ...incomingLog,
              amountMl,
              hydrationMl,
              loggedAt: new Date(incomingLog.loggedAt).toISOString(),
            }],
          };
        });
      },
      deleteLog: (id) => set((state) => ({ logs: state.logs.filter((log) => log.id !== id) })),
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
          throw new RangeError('Daily hydration goal must be a positive finite number.');
        }
        set({ dailyGoalMl: Math.round(goalMl) });
      },
      setReminderSettings: (settings) =>
        set((state) => {
          const reminders = { ...state.reminders, ...settings };
          validateReminderSettings(reminders);
          return { reminders };
        }),
      setTheme: (theme) => set({ theme }),
      getTodayIntake: (date = new Date()) => getDailyIntake(get().logs, date),
      getStreak: (date = new Date()) => calculateStreak(get().logs, get().dailyGoalMl, date),
      getHistory: (endDate = new Date()) =>
        aggregateHistory(get().logs, get().dailyGoalMl, endDate, 30),
      shouldSendReminder: (date = new Date()) => {
        const state = get();
        return shouldSendReminder(state.reminders, getDailyIntake(state.logs, date), state.dailyGoalMl, date);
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
          reminders: {
            ...current.reminders,
            ...saved?.reminders,
            autoPauseAtGoal: saved?.reminders?.autoPauseAtGoal ?? current.reminders.autoPauseAtGoal,
          },
        };
      },
      partialize: (state) => ({
        dailyGoalMl: state.dailyGoalMl,
        logs: state.logs,
        reminders: state.reminders,
        theme: state.theme,
      }),
    },
  ),
);

let logSequence = 0;
function createLogId(): string {
  logSequence += 1;
  return `drink-${Date.now()}-${logSequence}`;
}
