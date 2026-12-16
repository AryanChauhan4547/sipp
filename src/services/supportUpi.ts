import { requireNativeModule } from 'expo';
import { Linking, Platform } from 'react-native';
import { SUPPORT_UPI } from '../config/links';

export const payApps = [
  {
    name: 'Google Pay',
    scheme: 'gpay://upi/pay',
    package: 'com.google.android.apps.nbu.paisa.user',
  },
  { name: 'PhonePe', scheme: 'phonepe://pay', package: 'com.phonepe.app' },
  { name: 'Paytm', scheme: 'paytmmp://pay', package: 'net.one97.paytm' },
] as const;

export async function openSupportUpi(webIndex = 0): Promise<void> {
  const query =
    'pa=' + encodeURIComponent(SUPPORT_UPI) + '&pn=Aryan%20Chauhan&cu=INR';
  if (Platform.OS === 'android') {
    const bridge = requireNativeModule<{
      openPayment: (pkg: string, query: string) => boolean;
    }>('SippWidget');
    for (const app of payApps) {
      if (bridge.openPayment(app.package, query)) return;
    }
    throw Error('App unavailable');
  }
  if (Platform.OS === 'web') {
    const app = payApps[webIndex];
    if (!app || !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent))
      throw Error('App unavailable');
    const url = app.scheme + '?' + query;
    window.location.assign(
      /Android/i.test(navigator.userAgent)
        ? 'intent://pay?' +
            query +
            '#Intent;scheme=upi;package=' +
            app.package +
            ';end'
        : url,
    );
    return;
  }
  for (const app of payApps) {
    const url = app.scheme + '?' + query;
    try {
      if (await Linking.canOpenURL(url)) {
        await Linking.openURL(url);
        return;
      }
    } catch {
      // A registered handler may disappear between lookup and launch.
    }
  }
  throw Error('App unavailable');
}
