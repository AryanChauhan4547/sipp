import type { HydrationLog } from '../store/hydrationMath';

export interface HealthSyncCapabilities {
  readonly provider: 'apple-health' | 'health-connect';
  readonly available: boolean;
  readonly canReadHydration: boolean;
  readonly canWriteHydration: boolean;
}

export interface HealthSyncService {
  getCapabilities(): Promise<HealthSyncCapabilities>;
  requestPermissions(): Promise<boolean>;
  writeHydrationLog(log: HydrationLog): Promise<void>;
}

export class UnsupportedHealthSyncService implements HealthSyncService {
  constructor(private readonly provider: HealthSyncCapabilities['provider']) {}

  async getCapabilities(): Promise<HealthSyncCapabilities> {
    return {
      provider: this.provider,
      available: false,
      canReadHydration: false,
      canWriteHydration: false,
    };
  }

  async requestPermissions(): Promise<boolean> {
    return false;
  }

  async writeHydrationLog(_log: HydrationLog): Promise<void> {
    throw new Error(`${this.provider} integration is not available in this build.`);
  }
}

export function createHealthSyncService(platform: 'ios' | 'android'): HealthSyncService {
  return new UnsupportedHealthSyncService(platform === 'ios' ? 'apple-health' : 'health-connect');
}
