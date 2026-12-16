import {
  type ConfigPlugin,
  withEntitlementsPlist,
  withInfoPlist,
} from 'expo/config-plugins';

const APP_GROUP_IDENTIFIER = 'group.com.sipp.hydration';

const withIosLiveActivity: ConfigPlugin = (config) => {
  config.experiments = {
    ...config.experiments,
    inlineModules: {
      ...config.experiments?.inlineModules,
      watchedDirectories: ['src/native'],
      xcodeProjectTargets: [
        config.name.replace(/[^A-Za-z0-9]/g, ''),
        'AquaFlowLiveActivity',
      ],
    },
  };

  const withLiveActivitiesEnabled = withInfoPlist(config, (modConfig) => {
    modConfig.modResults.NSSupportsLiveActivities = true;
    modConfig.modResults.NSSupportsLiveActivitiesFrequentUpdates = true;
    return modConfig;
  });

  if (process.env.SIPP_PERSONAL_TEAM === '1') return withLiveActivitiesEnabled;
  return withEntitlementsPlist(withLiveActivitiesEnabled, (modConfig) => {
    modConfig.modResults[
      'com.apple.developer.usernotifications.time-sensitive'
    ] = true;
    const configuredGroups =
      modConfig.modResults['com.apple.security.application-groups'];
    const groups = Array.isArray(configuredGroups)
      ? configuredGroups.filter(
          (group): group is string => typeof group === 'string',
        )
      : [];
    if (!groups.includes(APP_GROUP_IDENTIFIER)) {
      groups.push(APP_GROUP_IDENTIFIER);
    }
    modConfig.modResults['com.apple.security.application-groups'] = groups;
    return modConfig;
  });
};

export default withIosLiveActivity;
