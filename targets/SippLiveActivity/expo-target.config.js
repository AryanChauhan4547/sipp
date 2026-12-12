module.exports = {
  type: 'widget',
  name: 'SippLiveActivity',
  displayName: 'Sipp Live Activity',
  bundleIdentifier: '.sippliveactivity',
  deploymentTarget: '16.1',
  frameworks: ['ActivityKit', 'AppIntents', 'SwiftUI', 'WidgetKit'],
  entitlements: {
    'com.apple.security.application-groups': ['group.com.sipp.hydration'],
  },
};
