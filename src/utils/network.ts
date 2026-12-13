import NetInfo from '@react-native-community/netinfo';
import { Platform } from 'react-native';

// Use the OS connectivity signal. Avoid periodic HTTP probes and Wi-Fi identifiers.
let configured = false;
export async function isOffline(): Promise<boolean> {
  if (Platform.OS === 'web')
    return typeof navigator !== 'undefined' && navigator.onLine === false;
  try {
    if (!configured) {
      NetInfo.configure({
        reachabilityShouldRun: () => false,
        shouldFetchWiFiSSID: false,
      });
      configured = true;
    }
    const state = await NetInfo.fetch();
    return (
      state.isConnected === false ||
      state.type === 'none' ||
      (Platform.OS === 'android' && state.isInternetReachable === false)
    );
  } catch {
    // An unavailable network signal must not block the user's own link.
    return false;
  }
}
