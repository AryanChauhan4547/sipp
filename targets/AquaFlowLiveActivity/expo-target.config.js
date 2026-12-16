module.exports = (config) => ({
  type: 'widget',
  name: 'AquaFlowLiveActivity',
  displayName: 'Sipp',
  bundleIdentifier: '.liveactivity',
  deploymentTarget: '16.1',
  entitlements: process.env.SIPP_PERSONAL_TEAM === '1' ? {} : {
    'com.apple.security.application-groups':
      config.ios?.entitlements?.['com.apple.security.application-groups'] ?? ['group.com.sipp.hydration'],
  },
});
