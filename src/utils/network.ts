import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { Platform } from 'react-native';

export type NetworkLabel =
  'Wi-Fi' | 'Mobile Data' | 'Offline' | 'Online' | 'Unavailable';

// Only the display label reaches Settings. No SSID lookup or HTTP probes.
let configured = false;
function configure() {
  if (configured) return;
  NetInfo.configure({
    reachabilityShouldRun: () => false,
    shouldFetchWiFiSSID: false,
  });
  configured = true;
}

function label(state: NetInfoState): NetworkLabel {
  if (
    state.isConnected === false ||
    state.type === 'none' ||
    (Platform.OS === 'android' && state.isInternetReachable === false)
  )
    return 'Offline';
  if (state.type === 'wifi') return 'Wi-Fi';
  if (state.type === 'cellular') return 'Mobile Data';
  return state.isConnected ? 'Online' : 'Unavailable';
}
function webLabel(): NetworkLabel {
  if (typeof navigator === 'undefined' || typeof navigator.onLine !== 'boolean')
    return 'Unavailable';
  return navigator.onLine ? 'Online' : 'Offline';
}

export async function isOffline(): Promise<boolean> {
  if (Platform.OS === 'web') return webLabel() === 'Offline';
  try {
    configure();
    return label(await NetInfo.fetch()) === 'Offline';
  } catch {
    // An unavailable network signal must not block the user's own link.
    return false;
  }
}

// Subscribe only while the Settings screen is visible.
export function observeNetworkLabel(
  display: (status: NetworkLabel) => void,
): () => void {
  if (Platform.OS === 'web') {
    const update = () => display(webLabel());
    update();
    if (typeof window === 'undefined') return () => {};
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }
  try {
    configure();
    const stop = NetInfo.addEventListener((state) => display(label(state)));
    // Refresh the native cache after returning from system settings.
    void NetInfo.refresh().catch(() => {});
    return stop;
  } catch {
    display('Unavailable');
    return () => {};
  }
}
