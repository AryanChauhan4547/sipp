const { withEntitlementsPlist, withInfoPlist } = require('expo/config-plugins');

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
  return withSippAppGroup(withSippLiveActivities(config));
};
