import { ActionSheetIOS, Linking, Platform } from 'react-native';
import { SUPPORT_UPI } from '../config/links';

const query =
  'pa=' + encodeURIComponent(SUPPORT_UPI) + '&pn=Aryan%20Chauhan&cu=INR';
const generic = 'upi://pay?' + query;

export async function openSupportUpi(): Promise<void> {
  if (Platform.OS === 'web') {
    window.location.assign(generic);
    return;
  }
  if (Platform.OS !== 'ios') {
    await Linking.openURL(generic);
    return;
  }
  const apps = [
    { name: 'Google Pay', url: 'gpay://upi/pay?' + query },
    { name: 'PhonePe', url: 'phonepe://pay?' + query },
    { name: 'Paytm', url: 'paytmmp://pay?' + query },
  ];
  const available = await Promise.all(
    apps.map((app) => Linking.canOpenURL(app.url).catch(() => false)),
  );
  const installed = apps.filter((_, index) => available[index]);
  if (installed.length < 2) {
    await Linking.openURL(installed[0]?.url ?? generic);
    return;
  }
  const index = await new Promise<number>((resolve) => {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: 'Choose a UPI app',
        options: [...installed.map((app) => app.name), 'Cancel'],
        cancelButtonIndex: installed.length,
      },
      resolve,
    );
  });
  if (installed[index]) await Linking.openURL(installed[index].url);
}
