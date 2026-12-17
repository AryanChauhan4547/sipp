import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

export interface LiveActivitySnapshot {
  currentMl: number;
  goalMl: number;
  nextReminderEpochMs: number | null;
}

export interface PendingHydrationLog {
  id: string;
  drinkType: 'Water' | 'Milk' | 'Electrolytes' | 'Tea' | 'Coffee';
  amountMl: number;
  loggedAt: string;
}

interface SippLiveActivityNativeModule {
  playCue?(name: string): boolean;
  prepare(options: Record<string, number>): Promise<number | null>;
  isAvailable(): Promise<boolean>;
  timeSensitive(): Promise<boolean>;
  start(
    currentMl: number,
    goalMl: number,
    nextReminderEpochMs: number | null,
  ): Promise<string | null>;
  update(
    currentMl: number,
    goalMl: number,
    nextReminderEpochMs: number | null,
  ): Promise<boolean>;
  clearSharedData(): void;
  end(): Promise<void>;
  getPendingHydrationLogs(): string;
  acknowledgePendingHydrationLogs(ids: string[]): void;
}

const nativeModule =
  Platform.OS === 'ios'
    ? requireOptionalNativeModule<SippLiveActivityNativeModule>(
        'SippLiveActivity',
      )
    : null;

export const playNativeCue = (name: string) => nativeModule?.playCue?.(name) ?? false;

export const liveActivityBridge = {
  timeSensitive: async () =>
    nativeModule ? nativeModule.timeSensitive().catch(() => null) : null,
  prepare: async (options: Record<string, number>) =>
    nativeModule ? nativeModule.prepare(options) : null,
  isAvailable: async (): Promise<boolean> => {
    if (!nativeModule) return false;
    try {
      return await nativeModule.isAvailable();
    } catch {
      return false;
    }
  },

  start: async (snapshot: LiveActivitySnapshot): Promise<string | null> => {
    if (!nativeModule) return null;
    return nativeModule.start(
      snapshot.currentMl,
      snapshot.goalMl,
      snapshot.nextReminderEpochMs,
    );
  },

  update: async (snapshot: LiveActivitySnapshot): Promise<boolean> => {
    if (!nativeModule) return false;
    return nativeModule.update(
      snapshot.currentMl,
      snapshot.goalMl,
      snapshot.nextReminderEpochMs,
    );
  },

  clearSharedData: () => nativeModule?.clearSharedData(),
  end: async (): Promise<void> => {
    if (nativeModule) await nativeModule.end();
  },

  getPendingLogs: (): PendingHydrationLog[] => {
    if (!nativeModule) return [];
    let decoded: unknown;
    try {
      decoded = JSON.parse(nativeModule.getPendingHydrationLogs()) as unknown;
    } catch {
      return [];
    }
    if (!Array.isArray(decoded)) return [];
    return decoded
      .map((item) =>
        item && typeof item === 'object' && 'timestamp' in item
          ? { ...item, loggedAt: item.timestamp }
          : item,
      )
      .filter(isPendingHydrationLog);
  },

  acknowledgePendingLogs: (ids: string[]): void => {
    nativeModule?.acknowledgePendingHydrationLogs(ids);
  },
};

function isPendingHydrationLog(value: unknown): value is PendingHydrationLog {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    ['Water', 'Milk', 'Electrolytes', 'Tea', 'Coffee'].includes(
      String(candidate.drinkType),
    ) &&
    typeof candidate.amountMl === 'number' &&
    Number.isFinite(candidate.amountMl) &&
    candidate.amountMl > 0 &&
    typeof candidate.loggedAt === 'string' &&
    Number.isFinite(Date.parse(candidate.loggedAt))
  );
}
