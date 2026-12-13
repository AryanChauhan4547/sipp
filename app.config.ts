import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'Sipp',
  slug: 'sipp',
  version: '1.0.0',
  orientation: 'portrait',
  scheme: 'sipp',
  userInterfaceStyle: 'automatic',
  backgroundColor: '#F4F8F7',
  primaryColor: '#1C9B83',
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
    entitlements: {
      'com.apple.security.application-groups': ['group.com.sipp.hydration'],
    },
    infoPlist: {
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
    adaptiveIcon: {
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
      backgroundColor: '#E6F4EF',
    },
    permissions: [
      'android.permission.POST_NOTIFICATIONS',
      'android.permission.SCHEDULE_EXACT_ALARM',
      'android.permission.RECEIVE_BOOT_COMPLETED',
      'android.permission.VIBRATE',
      'android.permission.FOREGROUND_SERVICE',
    ],
  },
  plugins: [
    'expo-asset',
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
        backgroundColor: '#F4F8F7',
        dark: { backgroundColor: '#123431' },
      },
    ],
    './plugins/withIosLiveActivity',
    './plugins/withAndroidHydration',
  ],
};

export default config;
