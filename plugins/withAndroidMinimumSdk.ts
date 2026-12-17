import {
  withAppBuildGradle,
  type ConfigPlugin,
} from 'expo/config-plugins';

/** Sipp supports Android 14 (API 34) and newer only. */
const withAndroidMinimumSdk: ConfigPlugin = (config) =>
  withAppBuildGradle(config, (mod) => {
    if (mod.modResults.language !== 'groovy') return mod;
    const contents = mod.modResults.contents;
    mod.modResults.contents = contents.replace(
      /minSdkVersion\s+rootProject\.ext\.minSdkVersion/,
      'minSdkVersion 34',
    );
    return mod;
  });

export default withAndroidMinimumSdk;
