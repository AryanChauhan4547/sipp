import NetInfo from '@react-native-community/netinfo';
import { Platform } from 'react-native';
import { isOffline, observeNetworkLabel } from '../src/utils/network';

jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));
jest.mock('@react-native-community/netinfo', () => ({
  configure: jest.fn(),
  addEventListener: jest.fn(),
  fetch: jest.fn(),
  refresh: jest.fn(async () => undefined),
}));

test('shows only the live connection label and detaches on leaving Settings', () => {
  const display = jest.fn(),
    stop = jest.fn();
  jest.mocked(NetInfo.addEventListener).mockReturnValueOnce(stop);
  const unsubscribe = observeNetworkLabel(display);
  expect(NetInfo.configure).toHaveBeenCalledWith(
    expect.objectContaining({ shouldFetchWiFiSSID: false }),
  );
  const listener = jest.mocked(NetInfo.addEventListener).mock.calls[0][0];
  for (const [type, isConnected] of [
    ['wifi', true],
    ['cellular', true],
    ['none', false],
    ['unknown', null],
    ['ethernet', true],
  ] as const) {
    listener({
      type,
      isConnected,
      isInternetReachable: isConnected,
      details: null,
    } as Parameters<typeof listener>[0]);
  }
  expect(display.mock.calls).toEqual([
    ['Wi-Fi'],
    ['Mobile Data'],
    ['Offline'],
    ['Unavailable'],
    ['Online'],
  ]);
  expect(NetInfo.refresh).toHaveBeenCalledTimes(1);
  unsubscribe();
  expect(stop).toHaveBeenCalledTimes(1);
});

test('Android without internet reports offline, failed lookups leave support links available', async () => {
  jest
    .mocked(NetInfo.fetch)
    .mockResolvedValueOnce({
      type: 'wifi',
      isConnected: true,
      isInternetReachable: false,
    } as Awaited<ReturnType<typeof NetInfo.fetch>>)
    .mockRejectedValueOnce(new Error('unavailable'));
  expect(await isOffline()).toBe(true);
  expect(await isOffline()).toBe(false);
});

test('a connected iPhone can open support when HTTP probing is off', async () => {
  const original = Platform.OS;
  try {
    Platform.OS = 'ios';
    jest
      .mocked(NetInfo.fetch)
      .mockResolvedValueOnce({
        type: 'cellular',
        isConnected: true,
        isInternetReachable: false,
      } as Awaited<ReturnType<typeof NetInfo.fetch>>);
    expect(await isOffline()).toBe(false);
  } finally {
    Platform.OS = original;
  }
});
