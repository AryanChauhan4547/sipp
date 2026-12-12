const { withAndroidManifest, withEntitlementsPlist, withInfoPlist } = require('expo/config-plugins');

const REQUIRED_ANDROID_PERMISSIONS = [
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.SCHEDULE_EXACT_ALARM',
  'android.permission.FOREGROUND_SERVICE',
  'android.permission.FOREGROUND_SERVICE_SPECIAL_USE',
  'android.permission.VIBRATE',
  'android.permission.RECEIVE_BOOT_COMPLETED',
];

function withSippAndroidPermissions(config) {
  return withAndroidManifest(config, (modConfig) => {
    const manifest = modConfig.modResults.manifest;
    const permissions = manifest['uses-permission'] ?? [];
    const existing = new Set(permissions.map((permission) => permission.$['android:name']));
    for (const permission of REQUIRED_ANDROID_PERMISSIONS) {
      if (!existing.has(permission)) {
        permissions.push({ $: { 'android:name': permission } });
      }
    }
    manifest['uses-permission'] = permissions;
    return modConfig;
  });
}

function withSippLiveActivities(config) {
  return withInfoPlist(config, (modConfig) => {
    modConfig.modResults.NSSupportsLiveActivities = true;
    modConfig.modResults.NSSupportsLiveActivitiesFrequentUpdates = true;
    return modConfig;
  });
}

function withSippAppGroup(config) {
  return withEntitlementsPlist(config, (modConfig) => {
    const groups = modConfig.modResults['com.apple.security.application-groups'] ?? [];
    if (!groups.includes('group.com.sipp.hydration')) {
      groups.push('group.com.sipp.hydration');
    }
    modConfig.modResults['com.apple.security.application-groups'] = groups;
    return modConfig;
  });
}

module.exports = function withSippNative(config) {
  return withSippAppGroup(withSippLiveActivities(withSippAndroidPermissions(config)));
};
