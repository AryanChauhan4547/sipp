import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'Sipp',
  slug: 'sipp',
  experiments: { baseUrl: process.env.EXPO_PUBLIC_WEB_BASE || '' },
  owner: 'aryan4547s-team',
  extra: { personalTeam: process.env.SIPP_PERSONAL_TEAM === '1', eas: { projectId: '1f1ddb41-0bec-4bfe-8712-c064adba5148' } },
  version: '2.0.0',
  orientation: 'portrait',
  scheme: 'sipp',
  userInterfaceStyle: 'automatic',
  backgroundColor: '#FAFBF9',
  primaryColor: '#4A8BAE',
  icon: './assets/icon.png',
  ios: {
    appleTeamId: process.env.APPLE_TEAM_ID,
    bundleIdentifier: 'com.sipp.hydration',
    supportsTablet: false,
    privacyManifests: {
      NSPrivacyTracking: false,
      NSPrivacyTrackingDomains: [],
      NSPrivacyCollectedDataTypes: [],
      NSPrivacyAccessedAPITypes: [
        {
          NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryUserDefaults',
          NSPrivacyAccessedAPITypeReasons: ['CA92.1', '1C8F.1'],
        },
        {
          NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryFileTimestamp',
          NSPrivacyAccessedAPITypeReasons: ['C617.1'],
        },
      ],
    },
    entitlements: process.env.SIPP_PERSONAL_TEAM === '1' ? {} : {
      'com.apple.security.application-groups': ['group.com.sipp.hydration'],
    },
    infoPlist: {
      LSApplicationQueriesSchemes: ['gpay', 'phonepe', 'paytmmp'],
      NSHealthShareUsageDescription:
        'Sipp can read hydration data when you enable health syncing.',
      NSHealthUpdateUsageDescription:
        'Sipp can write hydration logs to your health app when you enable syncing.',
      NSMotionUsageDescription:
        'Sipp uses gentle device motion to make the hydration water move with your phone.',
    },
  },
  android: {
    package: 'com.sipp.hydration',
    versionCode: 2,
    adaptiveIcon: {
      foregroundImage: './assets/icon.png',
      backgroundColor: '#000000',
    },
    blockedPermissions: [
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
    ],
    permissions: [
      'android.permission.INTERNET',
      'android.permission.ACCESS_NETWORK_STATE',
      'android.permission.POST_NOTIFICATIONS',
      'android.permission.SCHEDULE_EXACT_ALARM',
      'android.permission.RECEIVE_BOOT_COMPLETED',
      'android.permission.VIBRATE',
      'android.permission.FOREGROUND_SERVICE',
    ],
  },
  plugins: [
    'expo-asset',
    [
      'expo-location',
      {
        locationWhenInUsePermission: 'Pip uses approximate location for local weather while Garden is open. Rounded coordinates are sent to Open-Meteo.',
        locationAlwaysPermission: false,
        locationAlwaysAndWhenInUsePermission: false,
        isIosReducedAccuracyByDefault: true,
        isAndroidForegroundServiceEnabled: false,
        motionUsagePermission: 'Sipp uses gentle device motion to make the hydration water move with your phone.',
      },
    ],
    'expo-sharing',
    [
      'expo-audio',
      {
        microphonePermission: false,
        recordAudioAndroid: false,
        enableBackgroundPlayback: false,
      },
    ],
    'expo-dev-client',
    'expo-router',
    '@bacons/apple-targets',
    [
      'expo-splash-screen',
      {
        image: './assets/splash-icon.png',
        imageWidth: 200,
        resizeMode: 'contain',
        backgroundColor: '#FAFBF9',
        dark: { backgroundColor: '#123431' },
      },
    ],
    './plugins/withIosLiveActivity.ts',
    './plugins/withIosReminderAlerts.ts',
    './plugins/withAndroidHydration.ts',
    './plugins/withSippAndroidWidgets.ts',
    './plugins/withAndroidMinimumSdk.ts',
  ],
};

export default config;
