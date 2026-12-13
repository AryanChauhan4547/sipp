import { AppRegistry, Platform } from 'react-native';
import notifee from '@notifee/react-native';
import {
  handleNotificationEvent,
  resetNativeData,
  reconcileWidgets,
} from './src/services/notifications';
import { registerResetCleanup } from './src/store/hydrationStore';
import 'expo-router/entry';

registerResetCleanup(resetNativeData);
notifee.onBackgroundEvent(({ type, detail }) =>
  handleNotificationEvent(type, detail),
);

if (Platform.OS === 'android')
  AppRegistry.registerHeadlessTask('SippWidgetRefresh', () => reconcileWidgets);
