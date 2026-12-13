import { liveActivityBridge as bridge } from '../src/native/liveActivity';
import { useHydrationStore as store } from '../src/store/hydrationStore';
import { subscribeToLiveActivityUpdates } from '../src/services/liveActivitySync';
jest.mock('react-native-mmkv', () => ({
  createMMKV: () => ({
    getString: jest.fn(),
    set: jest.fn(),
    remove: jest.fn(),
  }),
}));
jest.mock('react-native', () => ({
  Platform: { OS: 'ios' },
  AppState: { addEventListener: () => ({ remove: jest.fn() }) },
}));
jest.mock('../src/native/liveActivity', () => ({
  liveActivityBridge: {
    prepare: jest.fn(async () => 123456),
    update: jest.fn(async () => false),
    start: jest.fn(),
    end: jest.fn(),
    getPendingLogs: jest.fn(() => []),
    acknowledgePendingLogs: jest.fn(),
  },
}));
const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
it('imports one intent, updates boosted widget goal and ends at target', async () => {
  await store.getState().resetAllData();
  store.getState().configure({ onboardingCompleted: true });
  jest.mocked(bridge.getPendingLogs).mockReturnValueOnce([
    {
      id: 'sip',
      drinkType: 'Water',
      amountMl: 250,
      loggedAt: new Date().toISOString(),
    },
  ]);
  const stop = subscribeToLiveActivityUpdates();
  try {
    await flush();
    expect(bridge.acknowledgePendingLogs).toHaveBeenCalledWith(['sip']);
    expect(bridge.start).toHaveBeenCalledWith({
      currentMl: 250,
      goalMl: 3000,
      nextReminderEpochMs: 123456,
    });
    store.getState().boost('heatBoost');
    await flush();
    expect(bridge.update).toHaveBeenLastCalledWith(
      expect.objectContaining({ goalMl: 3400 }),
    );
    store.getState().addDrink('Water', 3150);
    await flush();
    expect(bridge.end).toHaveBeenCalledTimes(1);
    expect(store.getState().logs).toHaveLength(2);
  } finally {
    stop();
  }
});
it('acknowledges a replay once and reconciles the exact drink volumes', async () => {
  await store.getState().resetAllData();
  store.getState().configure({ onboardingCompleted: true });
  const entry = {
    id: 'duplicate',
    drinkType: 'Water' as const,
    amountMl: 250,
    loggedAt: new Date().toISOString(),
  };
  jest
    .mocked(bridge.getPendingLogs)
    .mockReturnValueOnce([entry, entry])
    .mockReturnValueOnce([entry]);
  const stop = subscribeToLiveActivityUpdates();
  try {
    await flush();
    expect(store.getState().logs).toHaveLength(1);
    expect(bridge.acknowledgePendingLogs).toHaveBeenLastCalledWith([
      'duplicate',
    ]);
    expect(bridge.prepare).toHaveBeenLastCalledWith(
      expect.objectContaining({ Water: 250, current: 250, Milk: 0 }),
    );
    store.getState().configure({ liveEnabled: false });
    await flush();
    expect(bridge.end).toHaveBeenCalled();
  } finally {
    stop();
  }
});
