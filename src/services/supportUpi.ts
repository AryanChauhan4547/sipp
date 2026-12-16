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
export type PayApp = (typeof payApps)[number];

export async function openSupportUpi(app: PayApp): Promise<void> {
  const query =
    'pa=' + encodeURIComponent(SUPPORT_UPI) + '&pn=Aryan%20Chauhan&cu=INR';
  if (Platform.OS === 'android') {
    const bridge = requireNativeModule<{
      openPayment: (pkg: string, query: string) => boolean;
    }>('SippWidget');
    if (!bridge.openPayment(app.package, query)) throw Error('App unavailable');
    return;
  }
  const url = app.scheme + '?' + query;
  if (Platform.OS === 'web') {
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
  if (!(await Linking.canOpenURL(url))) throw Error('App unavailable');
  await Linking.openURL(url);
}
